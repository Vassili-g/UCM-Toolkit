/** Contraste et accessibilité d'un composant : un cas positif et un négatif par contrôle. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BORNE_DE_COMBINAISONS, PROFONDEUR_D_ALIAS, controlerLAccessibilite, controlerLAccessibiliteParEtapes,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index';
import { collectionDuCatalogue, variableDuCatalogue } from '../src/controles/catalogue';
import { layersVisiblesDuVariant, liaisonsPropres } from '../src/controles/releve';
import { couleurDeLiaison, fondEffectif, fondsPeintsSous, pileDePeintures, type Combinaison } from '../src/controles/accessibilite';
import { composer } from '../src/emplois/couleur';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const solide = (champ: 'fills' | 'strokes', couleur: { r: number; g: number; b: number; a: number }, opacite = 1): PeintureLue =>
  ({ champ, indice: 0, type: 'SOLID', visible: true, opacite, blendMode: 'NORMAL', couleur });
const dims = (largeur = 100, hauteur = 48, x = 0) => ({ x, y: 0, largeur, hauteur });

function racine(fond: PeintureLue[] = [solide('fills', gris(1))], d = dims()): LayerLu {
  return { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: d, peintures: fond, liaisons: [], valeursEnDur: [] };
}
function texte(couleur: PeintureLue[], fontSize = 14, fontWeight = 400, id = 't'): LayerLu {
  return {
    id, nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
    texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize, fontWeight, peintures: couleur, liaisons: [] }] },
  };
}
function variant(nom: string, layers: LayerLu[], valeurs: Record<string, string> = {}): VariantLu {
  return { id: nom, nom, valeurs, layers, modesEffectifs: {} };
}
function releve(variants: VariantLu[], etats: string[] = []): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'x-button' },
    proprietes: etats.length ? [{ nom: 'State', type: 'VARIANT', valeurs: etats, defaut: etats[0] }] : [],
    variants, lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}
const catalogueVide: CatalogueDeReference = { version: 1, library: null, collections: [], variables: [] };
const cc = (releveDuTest: ReleveDeComposant, niveau: 'AA' | 'AAA' = 'AA', catalogue = catalogueVide) =>
  controlerLAccessibilite(releveDuTest, catalogue, { niveau });
const parCode = (constats: ReturnType<typeof cc>, code: string) => constats.filter((c) => c.code === code && !c.limite);

test('E9.12 : le mode de fusion et le flou du layer ou du fond empêchent le rapport', () => {
  for (const porteur of ['texte', 'ancetre', 'fond', 'frere']) {
    for (const cause of ['mode-de-fusion', 'flou-arriere-plan']) {
      const fond = racine();
      const parent = { ...racine([]), id: 'p', parent: 'r' };
      const t = { ...texte([solide('fills', gris(0.6))]), parent: 'p' };
      const frere = { ...racine(), id: 'f', parent: 'p', type: 'RECTANGLE' };
      const layer = porteur === 'texte' ? t : porteur === 'ancetre' ? parent : porteur === 'frere' ? frere : fond;
      Object.assign(layer, cause === 'mode-de-fusion' ? { blendMode: 'MULTIPLY' } : { flouArrierePlan: true });
      const constats = cc(releve([variant('a', [fond, parent, ...(porteur === 'frere' ? [frere] : []), t])]));
      assert.deepEqual(constats.filter((c) => c.code === 'C49').map((c) => c.faits.cause), [cause], `${porteur}, ${cause}`);
      assert.ok(constats.every((c) => c.faits.rapport === undefined));
    }
  }
  for (const blendMode of ['NORMAL', 'PASS_THROUGH', undefined]) {
    const t = Object.assign(texte([solide('fills', gris(0.6))]), { blendMode, flouArrierePlan: false });
    assert.equal(parCode(cc(releve([variant('a', [racine(), t])])), 'C49').length, 1);
  }
  const horsDuFond = Object.assign(racine(), { flouArrierePlan: true, blendMode: 'MULTIPLY' });
  const fondOpaque = { ...racine(), id: 'p', parent: 'r' };
  const t = { ...texte([solide('fills', gris(0.6))]), parent: 'p' };
  assert.equal(parCode(cc(releve([variant('a', [horsDuFond, fondOpaque, t])])), 'C49').length, 1);
});

test('le contraste par étapes conserve les rapports et cède au sein d’un variant', () => {
  const layers = [racine(), ...Array.from({ length: 90 }, (_, i) => texte([solide('fills', gris(0.6))], 14, 400, `t-${i}`))];
  const r = releve([variant('a', layers)]);
  const calcul = controlerLAccessibiliteParEtapes(r, catalogueVide, { niveau: 'AA' });
  let etapes = 0;
  let resultat = calcul.next();
  while (!resultat.done) { etapes += 1; resultat = calcul.next(); }
  assert.ok(etapes >= 90);
  assert.deepEqual(resultat.value, cc(r));
});

test('C49 : un texte gris clair sur blanc manque de contraste, un texte noir passe', () => {
  const mauvais = cc(releve([variant('a', [racine(), texte([solide('fills', gris(0.6))])])]));
  const c = parCode(mauvais, 'C49').find((x) => x.faits.usage === 'texte');
  assert.ok(c);
  assert.equal(c.faits.seuil, 4.5);
  assert.ok(Number(c.faits.rapport) < 4.5);
  assert.equal(parCode(cc(releve([variant('a', [racine(), texte([solide('fills', gris(0))])])])), 'C49').length, 0);
});

test('la construction des cibles cède avant de lire toutes les plages de texte', () => {
  const layer = texte([solide('fills', gris(0.6))]);
  let plagesLues = 0;
  const plages: NonNullable<LayerLu['texte']>['plages'] = Array.from({ length: 256 }, (_, rang) => ({
    debut: rang, fin: rang + 1, fontSize: 14, fontWeight: 400, peintures: [], liaisons: [],
  }));
  for (const plage of plages) Object.defineProperty(plage, 'peintures', { enumerable: true, get: () => { plagesLues += 1; return [solide('fills', gris(0.6))]; } });
  layer.texte!.plages = plages;
  const r = releve([variant('a', [racine(), layer])]);
  const calcul = controlerLAccessibiliteParEtapes(r, catalogueVide, { niveau: 'AA' });
  for (let i = 0; i < 10; i += 1) assert.equal(calcul.next().done, false);
  assert.ok(plagesLues > 0 && plagesLues < 256, `${plagesLues} plages lues`);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  assert.deepEqual(etape.value, cc(r));
});

test('les contrôles finaux par étapes conservent les groupes et leur ordre', () => {
  const anneau: LayerLu = {
    id: 'anneau', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1,
    dimensions: dims(), peintures: [solide('strokes', gris(0))], strokeWeight: 1, liaisons: [], valeursEnDur: [],
  };
  const petitTexte = texte([solide('fills', gris(0))], 11);
  const r = releve([
    variant('disabled', [racine()], { State: 'disabled' }),
    variant('a', [racine(undefined, dims(20, 20)), petitTexte], { State: 'focus' }),
    variant('b', [racine(undefined, dims(36, 36)), { ...petitTexte, id: 'tb' }, anneau], { State: 'focus' }),
    variant('c', [racine(undefined, dims(20, 20)), { ...petitTexte, id: 'tc' }], { State: 'focus' }),
  ], ['default', 'hover', 'focus', 'disabled']);
  const attendu = [
    { id: 'C53', code: 'C53', type: 'info', famille: 'contraste', variants: ['disabled'], layers: [], faits: { variantsExclus: 1, ecriture: 'State=disabled' } },
    {
      id: 'C52:20x20:24', code: 'C52', type: 'corriger', famille: 'contraste', variants: ['a', 'c'], layers: ['r', 'r'],
      faits: { largeur: 20, hauteur: 20, seuil: 24 },
    },
    {
      id: 'C52:36x36:44', code: 'C52', type: 'verifier', famille: 'contraste', variants: ['b'], layers: ['r'],
      faits: { largeur: 36, hauteur: 36, seuil: 44 },
    },
    {
      id: 'C49:taille:Label:11', code: 'C49', type: 'verifier', famille: 'contraste', variants: ['a', 'b', 'c'], layers: ['t', 'tb', 'tc'],
      faits: { calque: 'Label', fontSize: 11, seuil: 12 },
    },
    {
      id: 'C50:sans-anneau', code: 'C50', type: 'corriger', famille: 'contraste', variants: ['a', 'c'], layers: ['r', 'r'],
      faits: { anneauVisible: 0, variantsEnFocus: 2, calque: 'Root' },
    },
    {
      id: 'C51:Focus ring:1', code: 'C51', type: 'verifier', famille: 'contraste', variants: ['b'], layers: ['anneau'],
      faits: { calque: 'Focus ring', strokeWeight: 1, epaisseurRecommandee: 2, espaceRecommande: 2 },
    },
  ];
  const calcul = controlerLAccessibiliteParEtapes(r, catalogueVide, { niveau: 'AA' });
  let resultat = calcul.next();
  while (!resultat.done) resultat = calcul.next();
  assert.deepEqual(resultat.value, attendu);
  assert.deepEqual(cc(r), attendu);
});

test('le produit des modes conserve l’ordre effectif et les faits de contraste', () => {
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages[0].liaisons = ['c1', 'c2'].map((collection, indice) => ({
    champ: 'fills', indice, porteur: 't', variable: { id: collection, cle: collection, nom: collection, collection, distante: false },
  }));
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: ['c1', 'c2'].map((cle) => ({
      cle, nom: cle, role: null, etat: 'lue', modes: [{ id: 'm0', nom: 'M0' }, { id: 'm1', nom: 'M1' }],
    })),
    variables: ['c1', 'c2'].map((cle) => ({
      cle, nom: cle, collection: cle, type: 'COLOR', etat: 'presente', valeurs: { m0: { valeur: gris(0) }, m1: { valeur: gris(1) } },
    })),
  };
  const v = variant('a', [racine(), t]);
  v.modesEffectifs = { c1: 'm1', c2: 'm1' };
  const r = releve([v]);
  const attendu = [{
    id: 'C49:Label:texte', code: 'C49', type: 'corriger', famille: 'contraste', variants: ['a'], layers: ['t'],
    faits: {
      usage: 'texte', champ: 'fills', calque: 'Label', rapport: 1, seuil: 4.5, niveau: 'AA',
      mode: 'c1 en M1, c2 en M1', autresModes: 1, premierPlan: '#FFFFFF', fond: '#FFFFFF',
      rapports: JSON.stringify([
        ['c1 en M1, c2 en M1', 1], ['c1 en M1, c2 en M0', 1],
        ['c1 en M0, c2 en M1', 21], ['c1 en M0, c2 en M0', 21],
      ]),
    },
  }];
  const calcul = controlerLAccessibiliteParEtapes(r, catalogue, { niveau: 'AA' });
  let resultat = calcul.next();
  while (!resultat.done) resultat = calcul.next();
  assert.deepEqual(resultat.value, attendu);
  assert.deepEqual(cc(r, 'AA', catalogue), attendu);
});

test('seuils sans arrondi : un grand texte à 3,9:1 passe en AA et échoue en AAA', () => {
  // Gris 0.6 sur blanc : environ 2,85:1 ; on cherche un gris proche de 3,9:1.
  const lum = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  let v = 0;
  while ((1.05) / (lum(v) + 0.05) > 3.9) v += 0.0005;
  const layers = [racine(), texte([solide('fills', gris(v))], 24, 400)];
  assert.equal(parCode(cc(releve([variant('a', layers)]), 'AA'), 'C49').length, 0);
  const aaa = parCode(cc(releve([variant('a', layers)]), 'AAA'), 'C49');
  assert.equal(aaa.length, 1);
  assert.equal(aaa[0].faits.seuil, 4.5);
  assert.equal(aaa[0].faits.usage, 'grand-texte');
});

test('un rapport juste sous le seuil échoue : pas d arrondi à deux décimales', () => {
  // 4,499 afficherait 4,50 une fois arrondi ; ici on vérifie qu un gris à 4,49:1 échoue.
  const lum = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  let v = 0;
  while ((1.05) / (lum(v) + 0.05) > 4.49) v += 0.0001;
  const constats = parCode(cc(releve([variant('a', [racine(), texte([solide('fills', gris(v))])])])), 'C49');
  assert.equal(constats.length, 1);
});

test('texte mixte : une mesure par plage', () => {
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages.push({ debut: 5, fin: 9, fontSize: 14, fontWeight: 400, peintures: [solide('fills', gris(0.7))], liaisons: [] });
  const constats = parCode(cc(releve([variant('a', [racine(), t])])), 'C49');
  assert.equal(constats.length, 1);
  assert.equal(constats[0].id, 'C49:Label:texte');
  assert.equal(constats[0].faits.premierPlan, '#B3B3B3', 'la plage qui échoue donne le rapport');
});

test('fond composé : une peinture translucide du parent se compose sur la première peinture opaque', () => {
  const grand = racine([solide('fills', gris(1)), solide('fills', gris(0), 0.5)]);
  // Fond effectif gris moyen (~0,5) ; un texte noir passe, un texte gris moyen échoue.
  assert.equal(parCode(cc(releve([variant('a', [grand, texte([solide('fills', gris(0))])])])), 'C49').length, 0);
  assert.equal(parCode(cc(releve([variant('a', [grand, texte([solide('fills', gris(0.5))])])])), 'C49').length, 1);
});

test('limites : fond indéterminé, dégradé, image, peinture superposée non unie', () => {
  const cas: [string, PeintureLue[], string][] = [
    ['fond-indetermine', [], 'fond-indetermine'],
    ['degrade', [{ ...solide('fills', gris(1)), type: 'GRADIENT_LINEAR' }], 'degrade'],
    ['image', [{ ...solide('fills', gris(1)), type: 'IMAGE' }], 'image'],
    ['superposee', [{ ...solide('fills', gris(1)), type: 'GRADIENT_LINEAR' }, solide('fills', gris(0), 0.5)], 'peinture-superposee'],
  ];
  for (const [, fond, cause] of cas) {
    const constats = cc(releve([variant('a', [racine(fond), texte([solide('fills', gris(0.9))])])]));
    const limite = constats.find((c) => c.limite && c.faits.cause === cause);
    assert.ok(limite, cause);
    assert.equal(limite.type, 'info');
    assert.equal(parCode(constats, 'C49').length, 0, cause);
  }
});

test('modes : le pire mode est rapporté, un mode illisible est une limite', () => {
  const liaison = (champ: 'fills') => ({ champ, indice: 0, porteur: 't', variable: { id: 'v', cle: 'vk', nom: 'texte', collection: 'ck', distante: false } });
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages[0].liaisons = [liaison('fills')];
  const cat = (valeurs: Record<string, { valeur: unknown }>, etat: 'presente' | 'non-chargee' = 'presente'): CatalogueDeReference => ({
    version: 1, library: null,
    collections: [{ cle: 'ck', nom: 'theme', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] }],
    variables: [{ cle: 'vk', nom: 'texte', collection: 'ck', type: 'COLOR', etat, valeurs }],
  });
  const v = variant('a', [racine(), t]);
  v.modesEffectifs = { ck: 'l' };
  const constats = cc(releve([v]), 'AA', cat({ l: { valeur: gris(0) }, d: { valeur: gris(0.8) } }));
  const c = parCode(constats, 'C49')[0];
  assert.ok(c);
  assert.equal(c.faits.mode, 'theme en Dark');
  const illisible = cc(releve([v]), 'AA', cat({ l: { valeur: gris(0) } }));
  const limite = illisible.find((x) => x.limite && x.faits.cause === 'mode-illisible');
  assert.ok(limite);
  assert.equal(limite.faits.raison, 'valeur-de-mode-absente');
  assert.equal(limite.faits.variable, 'texte');
  assert.equal(limite.faits.cleVariable, 'vk');
  assert.equal(limite.faits.modeVariable, 'Dark');

  const catalogueAvecAlias = cat({ l: { valeur: gris(0) }, d: { valeur: gris(0) } });
  catalogueAvecAlias.variables[0].valeurs!.d = { alias: 'cible-absente' };
  const alias = cc(releve([v]), 'AA', catalogueAvecAlias).find((x) => x.limite && x.faits.cause === 'mode-illisible');
  assert.ok(alias);
  assert.equal(alias.faits.raison, 'variable-inaccessible');
  assert.equal(alias.faits.cleVariable, 'cible-absente');
  assert.equal(alias.faits.variable, undefined);
  assert.equal(alias.faits.variableLiee, 'texte');
  const nonChargee = cc(releve([v]), 'AA', cat({}, 'non-chargee'));
  assert.ok(nonChargee.find((x) => x.limite && x.faits.cause === 'mode-illisible'));
});

test('C50 distingue l’absence de fond opaque derrière un contour', () => {
  const contour: LayerLu = {
    id: 'b', nom: 'Bord', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(),
    peintures: [solide('strokes', gris(0))], strokeWeight: 1, liaisons: [], valeursEnDur: [],
  };
  const limite = cc(releve([variant('a', [racine([]), contour])])).find((x) => x.code === 'C50' && x.limite);
  assert.ok(limite);
  assert.equal(limite.faits.cause, 'fond-indetermine');
  assert.equal(limite.faits.raison, 'fond-sans-opacite');
});

test('C50 : un stroke sous 3:1 est signalé, un stroke sombre passe', () => {
  const bouton = (c: number): LayerLu => ({
    id: 'b', nom: 'Border', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(c))],
    strokeWeight: 1, liaisons: [], valeursEnDur: [],
  });
  const faible = parCode(cc(releve([variant('a', [racine(), bouton(0.85)])])), 'C50');
  assert.equal(faible.length, 1);
  assert.equal(faible[0].faits.usage, 'stroke');
  assert.equal(parCode(cc(releve([variant('a', [racine(), bouton(0.2)])])), 'C50').length, 0);
});

test('C50 : un variant en focus sans anneau visible est signalé, avec un anneau il ne l est pas', () => {
  const anneau: LayerLu = {
    id: 'f', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0))],
    strokeWeight: 2, liaisons: [], valeursEnDur: [],
  };
  const sans = cc(releve([variant('f', [racine()], { State: 'focus' })], ['default', 'focus']));
  assert.ok(sans.find((c) => c.id === 'C50:sans-anneau'));
  const avec = cc(releve([variant('f', [racine(), anneau], { State: 'focus' })], ['default', 'focus']));
  assert.equal(avec.find((c) => c.id === 'C50:sans-anneau'), undefined);
});

/** Une instance `.Ring` dont le contour se peint sous sa frontière : seule la liaison de la surcharge le dit (D20). */
function anneauDansUneInstance(surcharge: { peintures?: PeintureLue[]; strokeWeight?: number }): LayerLu {
  return {
    id: 'ring', nom: '.Ring', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [], valeursEnDur: [],
    liaisons: [{
      champ: 'strokes', indice: 0, porteur: 'ring', provenance: 'instance',
      surcharge: { id: 'Iring;stroke', nom: 'Ring', type: 'RECTANGLE', ...surcharge },
      variable: { id: 'v', cle: 'v', nom: 'ring', collection: 'c', distante: false },
    }],
  };
}

test('C50 : un anneau peint dans une instance se voit par la peinture que la surcharge relève (D20)', () => {
  const peint = cc(releve([variant('f', [racine(), anneauDansUneInstance({ peintures: [solide('strokes', gris(0))], strokeWeight: 2 })], { State: 'focus' })], ['default', 'focus']));
  assert.equal(peint.find((c) => c.id === 'C50:sans-anneau'), undefined);
  const masque = cc(releve([variant('f', [racine(), anneauDansUneInstance({ peintures: [{ ...solide('strokes', gris(0)), visible: false }] })], { State: 'focus' })], ['default', 'focus']));
  assert.ok(masque.find((c) => c.id === 'C50:sans-anneau'), 'une peinture masquée ne fait pas d’anneau');
  const vide = cc(releve([variant('f', [racine(), anneauDansUneInstance({ peintures: [] })], { State: 'focus' })], ['default', 'focus']));
  assert.ok(vide.find((c) => c.id === 'C50:sans-anneau'), 'un calque sans peinture ne fait pas d’anneau');
});

test('C50 : une peinture de surcharge non lue ne dit pas l’anneau absent (D20)', () => {
  const constats = cc(releve([variant('f', [racine(), anneauDansUneInstance({})], { State: 'focus' })], ['default', 'focus']));
  assert.equal(constats.find((c) => c.id === 'C50:sans-anneau'), undefined);
});

test('C51 : un anneau de 1 px s écarte de la recommandation, un anneau de 2 px non', () => {
  const anneau = (poids: number): LayerLu => ({
    id: 'f', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0))],
    strokeWeight: poids, liaisons: [], valeursEnDur: [],
  });
  const un = parCode(cc(releve([variant('f', [racine(), anneau(1)], { State: 'focus' })], ['focus'])), 'C51');
  assert.equal(un.length, 1);
  assert.equal(un[0].type, 'verifier');
  assert.equal(un[0].faits.strokeWeight, 1);
  assert.equal(parCode(cc(releve([variant('f', [racine(), anneau(2)], { State: 'focus' })], ['focus'])), 'C51').length, 0);
});

test('C52 : cible sous 24 px en constat, sous 44 px en recommandation, seulement si le composant est interactif', () => {
  const etats = ['default', 'hover', 'pressed'];
  const v = (h: number, l = 100) => variant(`h${h}`, [racine([solide('fills', gris(1))], dims(l, h))], { State: 'default' });
  const petit = parCode(cc(releve([v(20, 20)], etats)), 'C52');
  assert.equal(petit.length, 1);
  assert.equal(petit[0].type, 'corriger');
  assert.equal(petit[0].faits.seuil, 24);
  const moyen = parCode(cc(releve([v(36)], etats)), 'C52');
  assert.equal(moyen[0].type, 'verifier');
  assert.equal(moyen[0].faits.seuil, 44);
  assert.equal(parCode(cc(releve([v(48)], etats)), 'C52').length, 0);
  assert.equal(parCode(cc(releve([v(20, 20)], ['default', 'disabled'])), 'C52').length, 0);
});

test('C53 : les variants disabled ne sont pas mesurés et sont comptés', () => {
  const clair = [racine(), texte([solide('fills', gris(0.9))])];
  const constats = cc(releve([variant('d1', clair, { State: 'disabled' }), variant('d2', clair, { State: 'disabled' }), variant('ok', [racine(), texte([solide('fills', gris(0))])], { State: 'default' })], ['default', 'disabled']));
  const c53 = constats.find((c) => c.code === 'C53');
  assert.ok(c53);
  assert.equal(c53.type, 'info');
  assert.equal(c53.faits.variantsExclus, 2);
  assert.equal(parCode(constats, 'C49').length, 0);
  assert.equal(cc(releve([variant('ok', clair, { State: 'default' })], ['default'])).find((c) => c.code === 'C53'), undefined);
});

test('texte sous 12 px : recommandation, un texte de 12 px ne déclenche rien', () => {
  const petit = cc(releve([variant('a', [racine(), texte([solide('fills', gris(0))], 11)])])).find((c) => c.id.startsWith('C49:taille'));
  assert.ok(petit);
  assert.equal(petit.type, 'verifier');
  assert.equal(petit.faits.fontSize, 11);
  assert.equal(cc(releve([variant('a', [racine(), texte([solide('fills', gris(0))], 12)])])).find((c) => c.id.startsWith('C49:taille')), undefined);
});

test('borne : au-delà, un constat d information compte les combinaisons non mesurées', () => {
  const modes = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, nom: `M${i}` }));
  const collection = (cle: string) => ({ cle, nom: cle, role: null, etat: 'lue' as const, modes });
  const cat: CatalogueDeReference = {
    version: 1, library: null,
    collections: ['c1', 'c2', 'c3'].map(collection),
    variables: ['c1', 'c2', 'c3'].map((c) => ({
      cle: `v${c}`, nom: `v${c}`, collection: c, type: 'COLOR' as const, etat: 'presente' as const,
      valeurs: Object.fromEntries(modes.map((m, rang) => [m.id, { valeur: gris(rang / 1000) }])),
    })),
  };
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages[0].liaisons = ['c1', 'c2', 'c3'].map((c, i) => ({
    champ: 'fills', indice: i, porteur: 't', variable: { id: c, cle: `v${c}`, nom: `v${c}`, collection: c, distante: false },
  }));
  const variants = Array.from({ length: 6 }, (_, i) => variant(`v${i}`, [racine(), { ...t, id: `t${i}` }]));
  const constats = cc(releve(variants), 'AA', cat);
  const borne = constats.find((c) => c.id === 'C49:borne');
  assert.ok(borne);
  assert.equal(borne.type, 'info');
  assert.equal(borne.faits.borne, BORNE_DE_COMBINAISONS);
  assert.equal(borne.faits.combinaisonsNonMesurees, 6000 - BORNE_DE_COMBINAISONS);
});

test('faits du contraste : premier plan, fond et rapports de chaque mode ; une limite ne les porte pas', () => {
  const liaison = { champ: 'fills' as const, indice: 0, porteur: 't', variable: { id: 'v', cle: 'vk', nom: 'texte', collection: 'ck', distante: false } };
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages[0].liaisons = [liaison];
  const cat: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'ck', nom: 'theme', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] }],
    variables: [{ cle: 'vk', nom: 'texte', collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris(0) }, d: { valeur: gris(1) } } }],
  };
  const v = variant('a', [racine(), t]);
  v.modesEffectifs = { ck: 'l' };
  const c = parCode(cc(releve([v]), 'AA', cat), 'C49')[0];
  assert.equal(c.faits.premierPlan, '#FFFFFF');
  assert.equal(c.faits.fond, '#FFFFFF');
  assert.equal(c.faits.rapport, 1);
  const rapports = JSON.parse(String(c.faits.rapports)) as [string, number][];
  assert.deepEqual(rapports.map(([e]) => e), ['theme en Light', 'theme en Dark']);
  assert.ok(rapports[0][1] > 20);

  const limite = cc(releve([variant('a', [racine([{ ...solide('fills', gris(1)), type: 'GRADIENT_LINEAR' }]), texte([solide('fills', gris(0.9))])])])).find((x) => x.limite);
  assert.ok(limite);
  assert.equal(limite.faits.premierPlan, undefined);
  assert.equal(limite.faits.fond, undefined);
  assert.equal(limite.faits.rapports, undefined);
});

test('regroupement : C49, C50, C51 et les limites forment un constat par groupe, sans variant dans l id', () => {
  const clair = (id: string) => texte([solide('fills', gris(0.6))], 14, 400, id);
  const bord = (id: string): LayerLu => ({
    id, nom: 'Border', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0.85))],
    strokeWeight: 1, liaisons: [], valeursEnDur: [],
  });
  const anneau = (id: string): LayerLu => ({ ...bord(id), nom: 'Focus ring', peintures: [solide('strokes', gris(0))] });
  const degrade = racine([{ ...solide('fills', gris(1)), type: 'GRADIENT_LINEAR' }]);
  const vs = ['a', 'b'].map((n) => variant(n, [racine(), clair(`t${n}`), bord(`b${n}`), anneau(`f${n}`)], { State: 'focus' }));
  const constats = cc(releve([...vs, variant('c', [degrade, clair('tc')], { State: 'focus' }), variant('d', [degrade, clair('td')], { State: 'focus' })], ['focus']));
  for (const code of ['C49', 'C50']) {
    const groupes = parCode(constats, code).filter((x) => x.id !== 'C50:sans-anneau');
    const attendus = code === 'C49' ? 1 : 1;
    assert.equal(groupes.length, attendus, code);
    assert.deepEqual(groupes[0].variants, ['a', 'b']);
    assert.equal(groupes[0].layers.length, 2);
    assert.ok(!groupes[0].id.includes(':a') && !groupes[0].id.endsWith(':b'));
  }
  const limites = constats.filter((x) => x.limite && x.code === 'C49');
  assert.equal(limites.length, 1);
  assert.deepEqual(limites[0].variants, ['c', 'd']);
  const fins = parCode(cc(releve(['a', 'b'].map((n) => variant(n, [racine(), { ...anneau(`f${n}`), strokeWeight: 1 }], { State: 'focus' })), ['focus'])), 'C51');
  assert.equal(fins.length, 1);
  assert.deepEqual(fins[0].variants, ['a', 'b']);
  // Négatif : un seul variant reste un constat simple ; un verdict différent ne se regroupe pas.
  const seul = parCode(cc(releve([vs[0]])), 'C49');
  assert.deepEqual(seul[0].variants, ['a']);
  const deux = parCode(cc(releve([variant('a', [racine(), clair('x')]), variant('b', [racine(), texte([solide('fills', gris(0.6))], 24, 400, 'y')])])), 'C49');
  assert.equal(deux.length, 2);
});

test('C50 sans anneau : layers porte la racine de chaque variant concerné', () => {
  const vs = ['f1', 'f2'].map((n) => variant(n, [{ ...racine(), id: `r${n}` }], { State: 'focus' }));
  const c = cc(releve(vs, ['focus'])).find((x) => x.id === 'C50:sans-anneau');
  assert.ok(c);
  assert.deepEqual(c.layers, ['rf1', 'rf2']);
  assert.equal(c.faits.calque, 'Root');
  const anneau: LayerLu = {
    id: 'f', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0))],
    strokeWeight: 2, liaisons: [], valeursEnDur: [],
  };
  assert.equal(cc(releve([variant('f', [racine(), anneau], { State: 'focus' })], ['focus'])).find((x) => x.id === 'C50:sans-anneau'), undefined);
});

/* ---------- préfixe des combinaisons de modes (4.4) ---------- */

/** Une collection par entrée de `tailles`, de `tailles[i]` modes ; la variable de c1 porte la couleur du texte, les autres sont atteintes sans être lues. */
function fixtureDeModes(tailles: number[], onLitLeNom?: () => void) {
  const collections = tailles.map((n, i) => ({
    cle: `c${i + 1}`, nom: `c${i + 1}`, role: null, etat: 'lue' as const,
    modes: Array.from({ length: n }, (_, m) => {
      const mode = { id: `m${m}`, nom: `M${m}` };
      if (onLitLeNom) Object.defineProperty(mode, 'nom', { enumerable: true, get() { onLitLeNom(); return `M${m}`; } });
      return mode;
    }),
  }));
  const cat: CatalogueDeReference = {
    version: 1, library: null, collections,
    variables: collections.map((c, i) => ({
      cle: `v${c.cle}`, nom: `v${c.cle}`, collection: c.cle, type: 'COLOR' as const, etat: 'presente' as const,
      valeurs: Object.fromEntries(c.modes.map((m, rang) => [m.id, { valeur: gris(i === 0 && m.id === 'm4' ? 0.97 : 0.9 + rang / 10_000) }])),
    })),
  };
  const t = texte([solide('fills', gris(0))]);
  t.texte!.plages[0].liaisons = collections.map((c, i) => ({
    champ: 'fills', indice: i, porteur: 't', variable: { id: c.cle, cle: `v${c.cle}`, nom: `v${c.cle}`, collection: c.cle, distante: false },
  }));
  return { cat, t, collections };
}

/** Le produit d'avant : chaque niveau matérialisé, le mode effectif de chaque collection en tête. */
function produitDeReference(tailles: number[], effectifs: Record<string, string>): string[] {
  let etiquettes = [''];
  tailles.forEach((n, i) => {
    const cle = `c${i + 1}`;
    const modes = Array.from({ length: n }, (_, m) => `m${m}`).sort((a, b) => Number(b === effectifs[cle]) - Number(a === effectifs[cle]));
    etiquettes = etiquettes.flatMap((e) => modes.map((m) => [e, `${cle} en M${m.slice(1)}`].filter(Boolean).join(', ')));
  });
  return etiquettes;
}

test('C49 : le préfixe de 5 000 combinaisons garde l\'ordre du produit, le mode effectif en tête, et le premier pire cas', () => {
  const tailles = [9, 9, 9, 9];
  const { cat, t } = fixtureDeModes(tailles);
  const effectifs = { c1: 'm2', c2: 'm3' };
  const variants = [0, 1].map((i) => ({ ...variant(`v${i}`, [racine(), { ...t, id: `t${i}` }]), modesEffectifs: effectifs }));
  const constats = cc(releve(variants), 'AA', cat);
  const reference = produitDeReference(tailles, effectifs);
  assert.equal(reference.length, 6561);
  const texteC49 = constats.find((c) => c.code === 'C49' && c.faits.usage === 'texte')!;
  assert.deepEqual(texteC49.variants, ['v0']);
  const rapports = JSON.parse(String(texteC49.faits.rapports)) as [string, number][];
  assert.deepEqual(rapports.map(([e]) => e), reference.slice(0, BORNE_DE_COMBINAISONS));
  assert.equal(texteC49.faits.mode, reference.find((e) => e.startsWith('c1 en M4')), 'le premier des pires cas');
  assert.equal(texteC49.faits.autresModes, BORNE_DE_COMBINAISONS - 1);
  const borne = constats.find((c) => c.id === 'C49:borne')!;
  assert.equal(borne.faits.combinaisonsMesurees, BORNE_DE_COMBINAISONS);
  assert.equal(borne.faits.combinaisonsNonMesurees, 2 * 6561 - BORNE_DE_COMBINAISONS);
});

test('C49 : la borne coupe le troisième variant au milieu de son produit', () => {
  const { cat, t } = fixtureDeModes([10, 10, 20]);
  const variants = [0, 1, 2].map((i) => variant(`v${i}`, [racine(), { ...t, id: `t${i}` }]));
  const constats = cc(releve(variants), 'AA', cat);
  const texteC49 = constats.find((c) => c.code === 'C49' && c.faits.usage === 'texte')!;
  assert.deepEqual(texteC49.variants, ['v0', 'v1', 'v2']);
  const borne = constats.find((c) => c.id === 'C49:borne')!;
  assert.equal(borne.faits.combinaisonsMesurees, BORNE_DE_COMBINAISONS);
  assert.equal(borne.faits.combinaisonsNonMesurees, 1000);
  const exact = cc(releve([variants[0], variants[1]]), 'AA', cat);
  assert.equal(exact.find((c) => c.id === 'C49:borne'), undefined, 'deux variants de 2 000 tiennent sous la borne');
});

test('C49 : l\'espace suit le préfixe retenu, pas le produit des modes', () => {
  const mesure = (tailles: number[]) => {
    let nomsLus = 0;
    const { cat, t } = fixtureDeModes(tailles, () => { nomsLus += 1; });
    const r = releve([variant('v0', [racine(), t])]);
    const calcul = controlerLAccessibiliteParEtapes(r, cat, { niveau: 'AA' });
    let etapes = 0;
    let etape = calcul.next();
    while (!etape.done) { etapes += 1; etape = calcul.next(); }
    const borne = etape.value.find((c) => c.id === 'C49:borne')!;
    return { nomsLus, etapes, nonMesurees: borne.faits.combinaisonsNonMesurees };
  };
  const moyen = mesure([10, 10, 10, 10, 10, 10]);
  const grand = mesure([10, 10, 10, 10, 10, 10, 10, 10]);
  assert.equal(moyen.nomsLus, BORNE_DE_COMBINAISONS * 6, 'un nom lu par collection et par combinaison produite');
  assert.equal(grand.nomsLus, BORNE_DE_COMBINAISONS * 8);
  assert.equal(moyen.nonMesurees, 1_000_000 - BORNE_DE_COMBINAISONS);
  assert.equal(grand.nonMesurees, 100_000_000 - BORNE_DE_COMBINAISONS);
  assert.ok(grand.etapes < BORNE_DE_COMBINAISONS * 4, `${grand.etapes} étapes`);
  assert.ok(grand.etapes < moyen.etapes * 1.2, `${moyen.etapes} puis ${grand.etapes} étapes pour un produit cent fois plus grand`);
});

/* ---------- cardinalité au-delà des entiers exacts (4.5) ---------- */

/** Le constat de borne d'un composant dont chaque variant atteint `collections` collections de `modes` modes. */
function bornePour(collections: number, modes: number, nombreDeVariants = 1) {
  const { cat, t } = fixtureDeModes(Array.from({ length: collections }, () => modes));
  const variants = Array.from({ length: nombreDeVariants }, (_, i) => variant(`v${i}`, [racine(), { ...t, id: `t${i}` }]));
  return cc(releve(variants), 'AA', cat).find((c) => c.id === 'C49:borne')!;
}

test('C49 : un compte exact reste un nombre, jusqu\'à 2^53 combinaisons', () => {
  assert.equal(bornePour(40, 2).faits.combinaisonsNonMesurees, 2 ** 40 - BORNE_DE_COMBINAISONS);
  assert.equal(bornePour(53, 2).faits.combinaisonsNonMesurees, 2 ** 53 - BORNE_DE_COMBINAISONS);
});

test('C49 : au-delà de 2^53 − 1, le compte est la chaîne exacte de ses chiffres, jamais un nombre arrondi', () => {
  assert.equal(bornePour(54, 2).faits.combinaisonsNonMesurees, '18014398509476984');
  assert.equal(bornePour(34, 3).faits.combinaisonsNonMesurees, '16677181699661569', '3^34 − 5000, impair donc non représentable en flottant');
});

test('C49 : la somme de plusieurs variants est exacte, même quand chacun tient dans un nombre exact', () => {
  assert.equal(bornePour(33, 3, 3).faits.combinaisonsNonMesurees, '16677181699661569');
});

test('C49 : un produit au-delà de la plage des flottants garde tous ses chiffres', () => {
  const attendu = '11505236063118821809467553221049758295155052665230762065499525194094891251552061640493342548634082305351687288311769174890162545204122663839542235560926343960177145179191391057683342054479750023644997308933440369205641643669917624414330439074612943178454432683813523087356623740062701843509462805095950344776824';
  const faits = bornePour(1030, 2).faits;
  assert.equal(faits.combinaisonsNonMesurees, attendu, '2^1030 − 5000');
  assert.equal(faits.combinaisonsMesurees, BORNE_DE_COMBINAISONS);
});

/* ---------- mémoire des résolutions d'alias (4.6) ---------- */

type Valeurs = NonNullable<CatalogueDeReference['variables'][number]['valeurs']>;
const rouge = (r: number) => ({ valeur: { r, g: 0, b: 0, a: 1 } });

/** La résolution d'avant la mémoire, sur les mêmes catalogues. */
function couleurDeReference(catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string, profondeur = 0): unknown {
  if (profondeur > PROFONDEUR_D_ALIAS) return 'mode-illisible';
  const variable = variableDuCatalogue(catalogue, cle);
  if (variable === 'absente' || variable.etat !== 'presente' || !variable.valeurs) return 'mode-illisible';
  const collection = collectionDuCatalogue(catalogue, variable.collection);
  if (collection === 'absente' || collection.etat !== 'lue') return 'mode-illisible';
  const brut = variant.modesEffectifs[collection.cle] ?? variant.modesEffectifs[collection.nom];
  const effectif = brut === undefined ? null : collection.modes.find((m) => m.id === brut || m.nom === brut)?.id ?? null;
  const modeId = combinaison.modes.get(collection.cle) ?? effectif ?? collection.modes[0]?.id;
  const valeur = modeId !== undefined ? variable.valeurs[modeId] : undefined;
  if (!valeur) return 'mode-illisible';
  if ('alias' in valeur) return couleurDeReference(catalogue, variant, combinaison, valeur.alias, profondeur + 1);
  const c = valeur.valeur as { r?: unknown; g?: unknown; b?: unknown; a?: unknown } | null;
  if (!c || typeof c !== 'object' || typeof c.r !== 'number' || typeof c.g !== 'number' || typeof c.b !== 'number') return 'mode-illisible';
  return { r: c.r, g: c.g, b: c.b, a: typeof c.a === 'number' ? c.a : 1 };
}

function catalogueDAlias(): CatalogueDeReference {
  const modes = (...ids: string[]) => ids.map((id) => ({ id, nom: `Mode ${id}` }));
  const v = (cle: string, collection: string, valeurs: Valeurs | undefined, over: Partial<CatalogueDeReference['variables'][number]> = {}) =>
    ({ cle, nom: `${cle}-nom`, collection, type: 'COLOR' as const, etat: 'presente' as const, ...(valeurs ? { valeurs } : {}), ...over });
  const chaine = Array.from({ length: 13 }, (_, i) => v(`k${i}`, 'C', { c1: i === 12 ? rouge(0.5) : { alias: `k${i + 1}` } }));
  return {
    version: 1, library: null,
    collections: [
      { cle: 'A', nom: 'A', role: null, etat: 'lue', modes: modes('a1', 'a2') },
      { cle: 'B', nom: 'B', role: null, etat: 'lue', modes: modes('b1', 'b2') },
      { cle: 'C', nom: 'C', role: null, etat: 'lue', modes: modes('c1') },
      { cle: 'D', nom: 'D', role: null, etat: 'inaccessible', modes: modes('d1') },
      { cle: 'E', nom: 'E', role: null, etat: 'lue', modes: [] },
    ],
    variables: [
      v('x', 'A', { a1: { alias: 'y' }, a2: rouge(0.2) }),
      v('y', 'B', { b1: { alias: 'z' }, b2: { alias: 'x' } }),
      v('z', 'C', { c1: rouge(0.4) }),
      v('w', 'A', { a1: { alias: 'nope' }, a2: { alias: 'nc' } }),
      v('nc', 'C', { c1: rouge(0.1) }, { etat: 'non-chargee' }),
      v('soi', 'C', { c1: { alias: 'soi' } }),
      v('d', 'D', { d1: rouge(0.3) }),
      v('e', 'E', { e1: rouge(0.3) }),
      v('texte', 'C', { c1: { valeur: 'rouge' } }),
      v('vide', 'C', undefined),
      v('parNom', 'A', { a1: { alias: 'z-nom' }, a2: { alias: 'x-nom' } }),
      ...chaine,
    ],
  };
}

function combinaisonsDeTest(): Combinaison[] {
  const resultat: Combinaison[] = [];
  for (const a of [undefined, 'a1', 'a2']) for (const b of [undefined, 'b1', 'b2']) for (const c of [undefined, 'c1']) {
    const modes = new Map<string, string>();
    if (a) modes.set('A', a);
    if (b) modes.set('B', b);
    if (c) modes.set('C', c);
    resultat.push({ modes, etiquette: [a, b, c].join('/') });
  }
  return resultat;
}

const variantsDeTest = (): VariantLu[] => ([{}, { A: 'a2' }, { B: 'Mode b2', A: 'a2' }, { C: 'inconnu' }] as Record<string, string>[]).map((modesEffectifs, i) => ({ ...variant(`v${i}`, []), modesEffectifs }));

test('la couleur d\'une liaison égale la résolution d\'avant : alias, chaînes, cycles, profondeur, absents, non chargés, contextes', () => {
  const cles = [...catalogueDAlias().variables.map((v) => v.cle), 'nope', 'y-nom', 'x-nom'];
  for (const sens of [1, -1]) {
    const dans = <T>(liste: T[]) => (sens === 1 ? liste : [...liste].reverse());
    const catalogue = catalogueDAlias();
    for (const profondeur of dans([0, 1, 5, 10, 11])) {
      for (const variantCourant of dans(variantsDeTest())) {
        for (const combinaison of dans(combinaisonsDeTest())) {
          for (const cle of dans(cles)) {
            assert.deepEqual(
              couleurDeLiaison(catalogue, variantCourant, combinaison, cle, profondeur),
              couleurDeReference(catalogue, variantCourant, combinaison, cle, profondeur),
              `${cle} profondeur ${profondeur} ${combinaison.etiquette} ${variantCourant.nom}`,
            );
          }
        }
      }
    }
  }
});

test('la mémoire des couleurs suit les tableaux du catalogue : un tableau remplacé ou allongé est relu', () => {
  const catalogue = catalogueDAlias();
  const combinaison = combinaisonsDeTest()[0];
  const [libre] = variantsDeTest();
  assert.deepEqual(couleurDeLiaison(catalogue, libre, combinaison, 'z'), { r: 0.4, g: 0, b: 0, a: 1 });
  catalogue.variables = catalogue.variables.map((v) => (v.cle === 'z' ? { ...v, valeurs: { c1: rouge(0.9) } } : v));
  assert.deepEqual(couleurDeLiaison(catalogue, libre, combinaison, 'z'), { r: 0.9, g: 0, b: 0, a: 1 });
  catalogue.variables.push({ cle: 'z2', nom: 'z2', collection: 'C', type: 'COLOR', etat: 'presente', valeurs: { c1: rouge(0.7) } });
  assert.deepEqual(couleurDeLiaison(catalogue, libre, combinaison, 'z2'), { r: 0.7, g: 0, b: 0, a: 1 });
  const autre = catalogueDAlias();
  assert.deepEqual(couleurDeLiaison(autre, libre, combinaison, 'z'), { r: 0.4, g: 0, b: 0, a: 1 }, 'deux catalogues ne partagent rien');
  assert.ok(Object.isFrozen(couleurDeLiaison(autre, libre, combinaison, 'z')));
});

test('la mesure du contraste lit chaque variable une fois par contexte de modes, pas une fois par combinaison', () => {
  const lectures = { memoire: 0, reference: 0 };
  const compter = (cle: keyof typeof lectures) => {
    const catalogue = catalogueDAlias();
    catalogue.variables = catalogue.variables.map((v) => {
      if (!v.valeurs) return v;
      const { valeurs } = v;
      const compte = { ...v };
      Object.defineProperty(compte, 'valeurs', { enumerable: true, get() { lectures[cle] += 1; return valeurs; } });
      return compte;
    });
    return catalogue;
  };
  const memoire = compter('memoire');
  const reference = compter('reference');
  for (const variantCourant of variantsDeTest()) for (const combinaison of combinaisonsDeTest()) for (let rang = 0; rang < 20; rang++) {
    couleurDeLiaison(memoire, variantCourant, combinaison, 'x');
    couleurDeReference(reference, variantCourant, combinaison, 'x');
  }
  assert.ok(lectures.reference > 1000, `${lectures.reference} lectures sans mémoire`);
  assert.ok(lectures.memoire < 60, `${lectures.memoire} lectures avec la mémoire`);
});

/* ---------- fonds et visibilité mutualisés (4.7) ---------- */

/** Le fond d'avant la mémoire : les layers indexés à chaque appel, la chaîne des ancêtres relue. */
function fondDeReference(variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison): unknown {
  const parId = new Map(variant.layers.map((l) => [l.id, l]));
  const couches: { r: number; g: number; b: number; a: number }[] = [];
  let courant = layer.parent ? parId.get(layer.parent) : undefined;
  while (courant) {
    if (courant.visible) {
      const fills = courant.peintures.filter((p) => p.champ === 'fills');
      const pile = pileDePeintures(fills, liaisonsPropres(courant), courant.opacite, catalogue, variant, combinaison);
      if ('limite' in pile) return pile;
      couches.push(...pile.couches);
      if (pile.couches.some((c) => c.a >= 1 - 1e-9)) break;
    }
    courant = courant.parent ? parId.get(courant.parent) : undefined;
  }
  return composer(couches, null) ?? { limite: 'fond-indetermine' };
}

function catalogueDeFonds(): CatalogueDeReference {
  const modes = (...ids: string[]) => ids.map((id) => ({ id, nom: `Mode ${id}` }));
  const v = (cle: string, collection: string, valeurs: Valeurs) =>
    ({ cle, nom: cle, collection, type: 'COLOR' as const, etat: 'presente' as const, valeurs });
  return {
    version: 1, library: null,
    collections: [
      { cle: 'A', nom: 'A', role: null, etat: 'lue', modes: modes('a1', 'a2') },
      { cle: 'B', nom: 'B', role: null, etat: 'lue', modes: modes('b1', 'b2') },
      { cle: 'Z', nom: 'Z', role: null, etat: 'lue', modes: modes('z1', 'z2') },
    ],
    variables: [
      v('xa', 'A', { a1: rouge(1), a2: rouge(0.2) }),
      v('yb', 'B', { b1: { valeur: { r: 0.9, g: 0.9, b: 0.9, a: 0.5 } }, b2: { alias: 'xa' } }),
      v('zz', 'Z', { z1: rouge(0.1), z2: rouge(0.8) }),
    ],
  };
}

type OptionsDArbre = { opaciteM?: number; parentM?: string | null; visibleM?: boolean; intermediaire?: boolean };

/** R (liée à A) porte M (liée à B, semi-transparente) qui porte le texte T ; S est un autre texte sous R. */
function arbreDeFonds(options: OptionsDArbre = {}): VariantLu {
  const { opaciteM = 0.6, parentM = 'R', visibleM = true, intermediaire = false } = options;
  const lie = (porteur: string, cle: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur, variable: { id: cle, cle, nom: cle, collection: 'x', distante: false } });
  const base = { type: 'FRAME', visible: true, opacite: 1, dimensions: dims(), valeursEnDur: [] as LayerLu['valeursEnDur'] };
  const racineLiee: LayerLu = { ...base, id: 'R', nom: 'Root', parent: null, peintures: [solide('fills', gris(1))], liaisons: [lie('R', 'xa')] };
  const layers: LayerLu[] = [
    racineLiee,
    { ...base, id: 'M', nom: 'Mid', parent: intermediaire ? 'F' : parentM, visible: visibleM, opacite: opaciteM, dimensions: dims(100, 48, parentM === null ? 500 : 0), peintures: [solide('fills', gris(0.5), 0.5)], liaisons: [lie('M', 'yb')] },
    { ...texte([solide('fills', gris(0))], 14, 400, 'T'), parent: 'M' },
    { ...texte([solide('fills', gris(0))], 14, 400, 'S'), parent: 'R', dimensions: { x: 500, y: 0, largeur: 40, hauteur: 16 } },
  ];
  if (intermediaire) layers.push({ ...base, id: 'F', nom: 'Frame', parent: 'R', peintures: [], liaisons: [] });
  return variant('v', layers);
}

const combinaisonsDeFonds = (): Combinaison[] => {
  const resultat: Combinaison[] = [];
  for (const a of ['a1', 'a2', undefined]) for (const b of ['b1', 'b2']) for (const z of ['z1', 'z2']) {
    const modes = new Map<string, string>();
    if (a) modes.set('A', a);
    modes.set('B', b);
    modes.set('Z', z);
    resultat.push({ modes, etiquette: `${a}/${b}/${z}` });
  }
  return resultat;
};

test('le fond égale celui d\'avant dans deux contextes qui ne diffèrent que par un mode, un ancêtre, une opacité ou une visibilité', () => {
  const catalogue = catalogueDeFonds();
  const variantes: [string, VariantLu][] = [
    ['base', arbreDeFonds()],
    ['opacité', arbreDeFonds({ opaciteM: 0.4 })],
    ['ancêtre intermédiaire', arbreDeFonds({ intermediaire: true })],
    ['sans racine', arbreDeFonds({ parentM: null })],
    ['parent inconnu', arbreDeFonds({ parentM: 'absent' })],
    ['ancêtre masqué', arbreDeFonds({ visibleM: false })],
  ];
  const fondsDeLaBase = new Set<string>();
  for (const sens of [1, -1]) {
    const combos = sens === 1 ? combinaisonsDeFonds() : [...combinaisonsDeFonds()].reverse();
    for (const [nom, v] of sens === 1 ? variantes : [...variantes].reverse()) {
      for (const layerId of ['T', 'S', 'M', 'R']) {
        const layer = v.layers.find((l) => l.id === layerId)!;
        for (const combinaison of combos) {
          const attendu = fondDeReference(v, layer, catalogue, combinaison);
          assert.deepEqual(fondEffectif(v, layer, catalogue, combinaison), attendu, `${nom} ${layerId} ${combinaison.etiquette}`);
          if (nom === 'base' && layerId === 'T') fondsDeLaBase.add(JSON.stringify(attendu));
        }
      }
    }
  }
  assert.ok(fondsDeLaBase.size >= 3, 'les modes changent le fond du texte');
});

test('deux combinaisons qui s\'accordent sur les modes des ancêtres partagent un fond, une qui en change un non', () => {
  const catalogue = catalogueDeFonds();
  const v = arbreDeFonds();
  const texteT = v.layers.find((l) => l.id === 'T')!;
  const combinaison = (a: string, b: string, z: string): Combinaison => ({ modes: new Map([['A', a], ['B', b], ['Z', z]]), etiquette: '' });
  const un = fondEffectif(v, texteT, catalogue, combinaison('a1', 'b1', 'z1'));
  assert.equal(fondEffectif(v, texteT, catalogue, combinaison('a1', 'b1', 'z2')), un, 'Z n\'est lue par aucun ancêtre');
  assert.notDeepEqual(fondEffectif(v, texteT, catalogue, combinaison('a2', 'b1', 'z1')), un, 'A est lue par la racine');
  assert.notDeepEqual(fondEffectif(v, texteT, catalogue, combinaison('a1', 'b2', 'z1')), un, 'B est lue par M');
  assert.ok(Object.isFrozen(un));
});

test('la mémoire des fonds suit le tableau des layers et le catalogue', () => {
  const catalogue = catalogueDeFonds();
  const v = arbreDeFonds();
  const texteT = v.layers.find((l) => l.id === 'T')!;
  const combinaison: Combinaison = { modes: new Map([['A', 'a1'], ['B', 'b1']]), etiquette: '' };
  const avant = fondEffectif(v, texteT, catalogue, combinaison);
  v.layers = v.layers.map((l) => (l.id === 'M' ? { ...l, opacite: 0.1 } : l));
  assert.deepEqual(fondEffectif(v, texteT, catalogue, combinaison), fondDeReference(v, texteT, catalogue, combinaison));
  assert.notDeepEqual(fondEffectif(v, texteT, catalogue, combinaison), avant, 'une opacité différente change le fond');
  v.layers.push({ ...v.layers[0], id: 'R2', parent: null, peintures: [solide('fills', gris(0))], liaisons: [] });
  v.layers = [...v.layers.slice(0, 1), { ...v.layers[1], parent: 'R2' }, ...v.layers.slice(2)];
  assert.deepEqual(fondEffectif(v, texteT, catalogue, combinaison), fondDeReference(v, texteT, catalogue, combinaison));
  const autre = catalogueDeFonds();
  autre.variables = autre.variables.map((x) => (x.cle === 'xa' ? { ...x, valeurs: { a1: rouge(0.3), a2: rouge(0.3) } } : x));
  assert.deepEqual(fondEffectif(v, texteT, autre, combinaison), fondDeReference(v, texteT, autre, combinaison), 'un autre catalogue relit');
});

test('le fond lit les ancêtres une fois par contexte de modes, pas une fois par cible et par combinaison', () => {
  const lectures = { memoire: 0, reference: 0 };
  const compter = (cle: keyof typeof lectures) => {
    const v = arbreDeFonds();
    for (const ancetre of v.layers.filter((l) => l.id === 'M' || l.id === 'R')) {
      const { peintures } = ancetre;
      Object.defineProperty(ancetre, 'peintures', { enumerable: true, get() { lectures[cle] += 1; return peintures; } });
    }
    return v;
  };
  const catalogue = catalogueDeFonds();
  const memoire = compter('memoire');
  const reference = compter('reference');
  for (const combinaison of combinaisonsDeFonds()) for (let rang = 0; rang < 20; rang++) {
    for (const id of ['T', 'S']) {
      fondEffectif(memoire, memoire.layers.find((l) => l.id === id)!, catalogue, combinaison);
      fondDeReference(reference, reference.layers.find((l) => l.id === id)!, catalogue, combinaison);
    }
  }
  assert.ok(lectures.reference > 500, `${lectures.reference} lectures sans mémoire`);
  assert.ok(lectures.memoire <= 16, `${lectures.memoire} lectures avec la mémoire`);
});

test('les layers visibles se calculent une fois par variant pour tous les contrôles d\'accessibilité', () => {
  let lectures = 0;
  const layers = [racine(), ...Array.from({ length: 200 }, (_, i) => texte([solide('fills', gris(0))], 14, 400, `t${i}`))];
  for (const layer of layers) {
    const { visible } = layer;
    Object.defineProperty(layer, 'visible', { enumerable: true, get() { lectures += 1; return visible; } });
  }
  cc(releve([variant('a', layers)]));
  assert.ok(lectures <= 2 * layers.length, `${lectures} lectures de visibilité pour ${layers.length} layers`);
});

/* ---------- Fonds d'élévation et sévérité selon les garanties (K4) ---------- */

const luminance = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
/** Le gris, plus clair que `fond`, dont le rapport sur `fond` atteint tout juste `cible`. */
function grisAuRapport(fond: number, cible: number): number {
  let v = fond;
  while ((luminance(v) + 0.05) / (luminance(fond) + 0.05) < cible) v += 0.0001;
  return v;
}

function themeAvecFonds(variableDuTheme: string, trait: number, fonds: Partial<CatalogueDeReference> = {}): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [
      { cle: 'ck', nom: 'theme', role: 'theme', etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] },
      { cle: 'cc', nom: 'components', role: 'components', etat: 'lue', modes: [{ id: 'm', nom: 'Mode 1' }] },
    ],
    variables: [
      { cle: 'tv', nom: variableDuTheme, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris(0) }, d: { valeur: gris(trait) } } },
      { cle: 'jeton', nom: 'button/border', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tv' } } },
    ],
    ...fonds,
  };
}
const FONDS_SOMBRES = { l: { page: gris(1), carte: gris(1) }, d: { page: gris(0.1), carte: gris(0.2) } };

function varianteAvecTrait(cleLiee: string, nombreDeTraits = 1): VariantLu {
  const traits: LayerLu[] = Array.from({ length: nombreDeTraits }, (_, i) => ({
    id: `b${i}`, nom: `Border ${i}`, type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0))],
    strokeWeight: 1, valeursEnDur: [],
    liaisons: [{ champ: 'strokes', indice: 0, porteur: `b${i}`, variable: { id: 'v', cle: cleLiee, nom: 'x', collection: 'c', distante: false } }],
  }));
  const v = variant('a', [racine([]), ...traits]);
  v.modesEffectifs = { ck: 'd' };
  return v;
}
const sur = (constats: ReturnType<typeof cc>, fond: string) => parCode(constats, 'C50').filter((c) => c.faits.fondNomme === fond);

test('C50 : page/border à 2,7:1 sur la page en Dark est à corriger, sur la carte aussi (G6 porte la carte)', () => {
  const trait = grisAuRapport(0.1, 2.7);
  const catalogue = themeAvecFonds('page/border', trait, { fondsDElevation: FONDS_SOMBRES });
  const constats = cc(releve([varianteAvecTrait('jeton')]), 'AA', catalogue);
  const page = sur(constats, 'page');
  assert.equal(page.length, 1);
  assert.equal(page[0].type, 'corriger');
  assert.equal(page[0].faits.variableDuTheme, 'page/border');
  assert.equal(page[0].faits.garanti, 'oui');
  assert.match(String(page[0].faits.mode), /theme en Dark/);
  assert.ok(Number(page[0].faits.rapport) >= 2.6 && Number(page[0].faits.rapport) < 3);
  const carte = sur(constats, 'carte');
  assert.equal(carte.length, 1);
  assert.equal(carte[0].type, 'corriger');
  assert.equal(carte[0].faits.garanti, 'oui');
  assert.equal(constats.find((c) => c.limite && c.faits.cause === 'fond-indetermine'), undefined);
});

test('C50 : page/divider à 2,4:1 sur la carte en Dark est à vérifier, aucune garantie ne le couvre', () => {
  const trait = grisAuRapport(0.2, 2.4);
  const catalogue = themeAvecFonds('page/divider', trait, { fondsDElevation: FONDS_SOMBRES });
  const constats = cc(releve([varianteAvecTrait('tv')]), 'AA', catalogue);
  const carte = sur(constats, 'carte');
  assert.equal(carte.length, 1);
  assert.equal(carte[0].type, 'verifier');
  assert.equal(carte[0].faits.variableDuTheme, 'page/divider');
  assert.equal(carte[0].faits.garanti, 'non');
  assert.ok(Number(carte[0].faits.rapport) >= 2.3 && Number(carte[0].faits.rapport) < 2.5);
  for (const c of parCode(constats, 'C50')) assert.equal(c.type, 'verifier');
});

test('C50 : une variable hors du thème se vérifie, même sur la page', () => {
  const trait = grisAuRapport(0.1, 2.7);
  const catalogue = themeAvecFonds('page/border', trait, { fondsDElevation: FONDS_SOMBRES });
  catalogue.variables.push({ cle: 'libre', nom: 'trait', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: gris(trait) } } });
  const constats = cc(releve([varianteAvecTrait('libre')]), 'AA', catalogue);
  const page = sur(constats, 'page');
  assert.equal(page.length, 1);
  assert.equal(page[0].type, 'verifier');
  assert.equal(page[0].faits.variableDuTheme, '');
});

test('C50 : sans fonds d\'élévation, la page Figma sert de repli, à vérifier, avec un seul constat fond-de-repli', () => {
  const trait = grisAuRapport(0.1, 2.7);
  const catalogue = themeAvecFonds('page/border', trait, { fondDeLaPageFigma: gris(0.1) });
  const constats = cc(releve([varianteAvecTrait('jeton', 2)]), 'AA', catalogue);
  const mesures = parCode(constats, 'C50');
  assert.equal(mesures.length, 2);
  for (const c of mesures) {
    assert.equal(c.type, 'verifier');
    assert.equal(c.faits.fondNomme, 'page-figma');
    assert.equal(c.faits.garanti, 'non');
  }
  const replis = constats.filter((c) => c.limite && c.faits.cause === 'fond-de-repli');
  assert.equal(replis.length, 1);
  assert.equal(replis[0].type, 'info');
  assert.deepEqual(replis[0].layers.sort(), ['b0', 'b1']);
});

test('C50 : sans fonds d\'élévation ni page Figma, le fond reste indéterminé et rien n\'est mesuré', () => {
  const catalogue = themeAvecFonds('page/border', grisAuRapport(0.1, 2.7));
  const constats = cc(releve([varianteAvecTrait('jeton')]), 'AA', catalogue);
  assert.equal(parCode(constats, 'C50').length, 0);
  assert.ok(constats.find((c) => c.limite && c.faits.cause === 'fond-indetermine'));
  assert.equal(constats.find((c) => c.faits.cause === 'fond-de-repli'), undefined);
});

test('C52 : un jeu dont les états s’écrivent Default, Hovered et Press est interactif', () => {
  const v = variant('petit', [racine([solide('fills', gris(1))], dims(20, 20))], { State: 'Default' });
  const constats = parCode(cc(releve([v], ['Default', 'Hovered', 'Press'])), 'C52');
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.seuil, 24);
  assert.equal(parCode(cc(releve([v], ['Default', 'Disabled'])), 'C52').length, 0);
});

test('C50 : un contour SOLID visible d’opacité nulle ne se mesure pas', () => {
  const bord = (opacite: number): LayerLu => ({
    id: 'b', nom: 'Border', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0.85), opacite)],
    strokeWeight: 1, liaisons: [], valeursEnDur: [],
  });
  assert.equal(parCode(cc(releve([variant('a', [racine(), bord(1)])])), 'C50').length, 1);
  assert.equal(parCode(cc(releve([variant('a', [racine(), bord(0)])])), 'C50').length, 0);
});

test('C50 : un anneau dont le contour est d’opacité nulle ne compte pas comme anneau visible', () => {
  const anneau = (opacite: number): LayerLu => ({
    id: 'f', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0), opacite)],
    strokeWeight: 2, liaisons: [], valeursEnDur: [],
  });
  const sansAnneau = (opacite: number) => cc(releve([variant('f', [racine(), anneau(opacite)], { State: 'focus' })], ['default', 'focus'])).find((c) => c.id === 'C50:sans-anneau');
  assert.equal(sansAnneau(1), undefined);
  assert.ok(sansAnneau(0));
});

/* ---------- E9.1 et E9.5 : fonds translucides, valeurs hors gamme ---------- */

const limiteDe = (constats: ReturnType<typeof cc>) => constats.filter((c) => c.limite).map((c) => `${c.code}:${String(c.faits.cause)}`);
const texteSurRacineNue = (couleur: { r: number; g: number; b: number; a: number }) => releve([variant('a', [racine([]), texte([solide('fills', couleur)])])]);

test('E9.1 : un fond de page Figma ou d’élévation d’alpha inférieur à 1 donne fond-indetermine, jamais un fond forcé opaque', () => {
  const noir = gris(0);
  const r = texteSurRacineNue(noir);
  const opaque = cc(r, 'AA', { ...catalogueVide, fondDeLaPageFigma: gris(1) });
  assert.deepEqual(limiteDe(opaque), ['C49:fond-de-repli']);
  assert.deepEqual(limiteDe(cc(r, 'AA', { ...catalogueVide, fondDeLaPageFigma: { ...gris(1), a: 0.5 } })), ['C49:fond-indetermine']);
  const theme = themeAvecFonds('page/border', 0.5, { fondsDElevation: { l: { page: gris(1), carte: gris(1) }, d: { page: { ...gris(0.1), a: 0.5 }, carte: gris(0.2) } } });
  const enDark = releve([{ ...variant('a', [racine([]), texte([solide('fills', noir)])]), modesEffectifs: { ck: 'd' } }]);
  assert.deepEqual(limiteDe(cc(enDark, 'AA', theme)), ['C49:fond-indetermine']);
  assert.equal(parCode(cc(enDark, 'AA', theme), 'C49').length, 0);
});

test('E9.1 : la composition garde les flottants, un seul arrondi à 8 bits a lieu à la fin', () => {
  const composee = composer([{ r: 0.31, g: 0.31, b: 0.31, a: 0.5 }], { r: 0.1, g: 0.1, b: 0.1, a: 1 });
  assert.ok(composee);
  assert.equal(composee.r, 0.31 * 0.5 + 0.1 * 0.5);
  assert.notEqual(Math.round(composee.r * 255) / 255, composee.r, 'aucun arrondi intermédiaire');
});

test('E9.5 : un canal ou un alpha hors de [0, 1], ou NaN, donne couleur-hors-gamut et aucun verdict', () => {
  const hors: [string, { r: number; g: number; b: number; a: number }][] = [
    ['canal à 1,2', { r: 1.2, g: 0, b: 0, a: 1 }], ['canal à -0,1', { r: 0, g: -0.1, b: 0, a: 1 }], ['canal NaN', { r: 0, g: 0, b: Number.NaN, a: 1 }],
    ['alpha à 1,5', { r: 0, g: 0, b: 0, a: 1.5 }], ['alpha à -0,2', { r: 0, g: 0, b: 0, a: -0.2 }], ['alpha NaN', { r: 0, g: 0, b: 0, a: Number.NaN }],
  ];
  for (const [quoi, couleur] of hors) {
    const constats = cc(texteSurRacineNue(couleur), 'AA', { ...catalogueVide, fondDeLaPageFigma: gris(1) });
    assert.deepEqual(limiteDe(constats), ['C49:couleur-hors-gamut'], quoi);
    assert.equal(parCode(constats, 'C49').length, 0, quoi);
  }
  // Les bornes elles-mêmes tiennent dans [0, 1].
  const sain = cc(releve([variant('a', [racine(), texte([solide('fills', { r: 0, g: 1, b: 0, a: 1 })])])]));
  assert.equal(limiteDe(sain).length, 0);
});

test('E9.5 : une couleur hors gamme sur le fond d’un ancêtre donne la limite sur le texte', () => {
  const r = releve([variant('a', [racine([solide('fills', { r: 2, g: 0, b: 0, a: 1 })]), texte([solide('fills', gris(0))])])]);
  assert.deepEqual(limiteDe(cc(r)), ['C49:couleur-hors-gamut']);
});

/* ---------- E9.2 à E9.4, E9.6, E9.7 et E9.11 : opacités, grand texte, fonds, modes, garanties, identifiants ---------- */

const cadreSansPeinture = (id: string, parent: string | null, opacite = 1, visible = true): LayerLu =>
  ({ id, nom: id, type: 'FRAME', parent, visible, opacite, dimensions: dims(), peintures: [], liaisons: [], valeursEnDur: [] });
const texteDans = (parent: string, couleur: PeintureLue[] = [solide('fills', gris(0))], id = 't'): LayerLu => ({ ...texte(couleur, 14, 400, id), parent });

test('E9.2 : l’opacité d’un ancêtre s’applique au texte qu’il contient, celle du grand-parent aussi', () => {
  const sous = (opacites: number[]) => {
    const chaine = opacites.map((o, i) => cadreSansPeinture(`p${i}`, i === 0 ? 'r' : `p${i - 1}`, o));
    return parCode(cc(releve([variant('a', [racine(), ...chaine, texteDans(`p${opacites.length - 1}`)])])), 'C49');
  };
  assert.equal(sous([1]).length, 0, 'un texte noir opaque passe');
  const [parent] = sous([0.5]);
  assert.equal(parent.faits.premierPlan, '#808080', 'noir à 50 % sur blanc');
  assert.equal(parent.type, 'corriger');
  assert.equal(sous([0.5, 1])[0].faits.premierPlan, '#808080', 'le grand-parent à 50 %');
  assert.equal(sous([0.5, 0.5])[0].faits.premierPlan, '#BFBFBF', 'le produit des opacités, 25 %');
});

test('E9.2 : un layer d’alpha effectif nul n’est pas mesuré et ne donne ni verdict ni limite', () => {
  const clair = [solide('fills', gris(0.9))];
  const mesures = (layers: LayerLu[]) => cc(releve([variant('a', [racine(), ...layers])])).filter((c) => c.code === 'C49' && !c.id.startsWith('C49:taille'));
  assert.equal(mesures([texteDans('r', clair)]).length, 1, 'le texte clair échoue');
  assert.deepEqual(mesures([cadreSansPeinture('p', 'r', 0), texteDans('p', clair)]), [], 'parent à 0');
  assert.deepEqual(mesures([cadreSansPeinture('g', 'r', 0), cadreSansPeinture('p', 'g'), texteDans('p', clair)]), [], 'grand-parent à 0');
  assert.deepEqual(mesures([{ ...texteDans('r', clair), opacite: 0 }]), [], 'layer à 0');
  assert.deepEqual(mesures([texteDans('r', [solide('fills', { ...gris(0.9), a: 0 })])]), [], 'alpha de la couleur à 0');
  assert.deepEqual(mesures([texteDans('r', [])]), [], 'plage sans peinture');
  assert.deepEqual(
    mesures([texteDans('r', [{ ...solide('fills', gris(0.9)), type: 'GRADIENT_LINEAR' }]), { ...texteDans('r', clair, 'u'), opacite: 0 }]).map((c) => c.faits.cause),
    ['degrade'], 'seul le layer visible garde sa limite',
  );
});

test('E9.2 : un anneau d’opacité 0 ou de couleur d’alpha 0 ne compte pas comme anneau', () => {
  const anneau = (o: { opacite?: number; alpha?: number }): LayerLu => ({
    id: 'f', nom: 'Focus ring', type: 'RECTANGLE', parent: 'r', visible: true, opacite: o.opacite ?? 1, dimensions: dims(),
    peintures: [solide('strokes', { ...gris(0), a: o.alpha ?? 1 })], strokeWeight: 2, liaisons: [], valeursEnDur: [],
  });
  const sansAnneau = (o: { opacite?: number; alpha?: number }) =>
    cc(releve([variant('f', [racine(), anneau(o)], { State: 'focus' })], ['default', 'focus'])).find((c) => c.id === 'C50:sans-anneau');
  assert.equal(sansAnneau({}), undefined);
  assert.ok(sansAnneau({ opacite: 0 }));
  assert.ok(sansAnneau({ alpha: 0 }));
});

test('E9.3 : le grand texte gras commence à 14 pt (56/3 px) en graisse 700, 18,66 px reste un petit texte', () => {
  const lumiere = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  let v = 0;
  while (1.05 / (lumiere(v) + 0.05) > 3.5) v += 0.0005;
  const seuil = (taille: number, graisse: number) =>
    parCode(cc(releve([variant('a', [racine(), texte([solide('fills', gris(v))], taille, graisse)])])), 'C49')[0]?.faits.seuil;
  assert.equal(seuil(18.66, 700), 4.5);
  assert.equal(seuil(18.664, 900), 4.5);
  assert.equal(seuil(56 / 3, 700), undefined, 'grand texte à 3,5:1 passe le seuil de 3');
  assert.equal(seuil(18.67, 700), undefined);
  assert.equal(seuil(56 / 3, 699), 4.5);
  assert.equal(seuil(23.99, 400), 4.5);
  assert.equal(seuil(24, 400), undefined);
});

test('E9.4 : un layer visible sous un parent visible sous un grand-parent masqué n’est pas visible', () => {
  const v = variant('a', [racine(), cadreSansPeinture('g', 'r', 1, false), cadreSansPeinture('p', 'g'), texteDans('p', [solide('fills', gris(0.9))])]);
  assert.deepEqual(layersVisiblesDuVariant(v).map((l) => l.id), ['r']);
  assert.deepEqual(parCode(cc(releve([v])), 'C49'), [], 'aucun constat sur un texte masqué par un ancêtre');
  const ordreInverse = variant('b', [racine(), cadreSansPeinture('p', 'g'), cadreSansPeinture('g', 'r', 1, false), texteDans('p', [solide('fills', gris(0.9))])]);
  assert.deepEqual(layersVisiblesDuVariant(ordreInverse).map((l) => l.id), ['r']);
});

const fondFrere = (largeur: number, o: { couleur?: PeintureLue[]; type?: string; visible?: boolean; x?: number } = {}): LayerLu => ({
  id: 'fond', nom: 'Fond', type: o.type ?? 'RECTANGLE', parent: 'r', visible: o.visible ?? true, opacite: 1,
  dimensions: { x: o.x ?? 0, y: 0, largeur, hauteur: 48 }, peintures: o.couleur ?? [solide('fills', gris(0.1))], liaisons: [], valeursEnDur: [],
});
const texteBlanc = (): LayerLu => ({ ...texte([solide('fills', gris(1))]), parent: 'r', dimensions: { x: 12, y: 16, largeur: 24, hauteur: 16 } });
const sansFond = { ...catalogueVide, fondDeLaPageFigma: gris(1) };

test('E9.4 : un frère plus bas qui couvre la boîte du texte est son fond', () => {
  const sur = (layers: LayerLu[]) => cc(releve([variant('a', [racine([]), ...layers])]), 'AA', sansFond);
  const clair = [solide('fills', gris(0.9))];
  assert.deepEqual(parCode(sur([fondFrere(48), texteBlanc()]), 'C49'), [], 'blanc sur un frère sombre passe');
  const sur_clair = parCode(sur([fondFrere(48, { couleur: clair }), texteBlanc()]), 'C49');
  assert.equal(sur_clair.length, 1, 'blanc sur un frère clair échoue');
  assert.equal(sur_clair[0].faits.fond, '#E6E6E6');
  assert.equal(sur_clair[0].faits.fondNomme, undefined, 'le fond est celui du frère, pas la page Figma');
  assert.equal(parCode(sur([texteBlanc(), fondFrere(48, { couleur: clair })]), 'C49')[0].faits.fondNomme, 'page-figma', 'un frère au-dessus ne sert pas de fond');
  assert.equal(parCode(sur([fondFrere(48, { couleur: clair, visible: false }), texteBlanc()]), 'C49')[0].faits.fondNomme, 'page-figma', 'un frère masqué ne sert pas de fond');
  assert.equal(parCode(sur([fondFrere(20, { couleur: clair, type: 'VECTOR' }), texteBlanc()]), 'C49')[0].faits.fondNomme, 'page-figma', 'un vecteur dont la boîte ne contient pas celle du texte n’est pas un fond');
  assert.equal(parCode(sur([fondFrere(48, { couleur: clair, x: 100 }), texteBlanc()]), 'C49')[0].faits.fondNomme, 'page-figma', 'un frère à côté ne couvre rien');
});

test('E9.4 : un frère qui ne couvre le texte qu’en partie laisse le fond indéterminé, sans repli sur la page Figma', () => {
  const constats = cc(releve([variant('a', [racine([]), fondFrere(20, { couleur: [solide('fills', gris(0.9))] }), texteBlanc()])]), 'AA', sansFond);
  assert.equal(parCode(constats, 'C49').length, 0);
  assert.ok(constats.some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine' && c.faits.calque === 'Label'));
});

/** Le cas du Badge de la chasse (C9) : une ellipse noire de 100 x 100 sous un texte, posé sur le fond blanc de la racine. */
const ellipseSous = (texteNoir: LayerLu['dimensions'], forme: Partial<LayerLu> = {}): ReleveDeComposant => {
  const ellipse: LayerLu = {
    id: 'cercle', nom: 'Circle', type: 'ELLIPSE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 100 },
    peintures: [solide('fills', gris(0))], liaisons: [], valeursEnDur: [], ...forme,
  };
  return releve([variant('a', [racine([solide('fills', gris(1))], dims(100, 100)), ellipse, { ...texte([solide('fills', gris(0))]), dimensions: texteNoir }])]);
};

test('D17 : un texte noir hors du disque d’une ellipse noire ne donne aucun constat C49, seulement une limite', () => {
  const constats = cc(ellipseSous({ x: 0, y: 0, largeur: 8, hauteur: 8 }));
  assert.deepEqual(constats.filter((c) => c.code === 'C49' && c.type === 'corriger'), []);
  assert.equal(parCode(constats, 'C49').length, 0, 'pas de rapport 1 mesuré sur la boîte de l’ellipse');
  assert.ok(constats.some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine' && c.faits.calque === 'Label'));
});

test('D17 : un texte au centre de l’ellipse se mesure sur l’ellipse', () => {
  const [c] = parCode(cc(ellipseSous({ x: 40, y: 40, largeur: 20, hauteur: 16 })), 'C49');
  assert.equal(c.faits.rapport, 1, 'noir sur noir');
  assert.equal(c.faits.fond, '#000000');
  assert.equal(c.faits.fondNomme, undefined, 'le fond est celui de l’ellipse, pas la page');
});

test('D17 : une ellipse couvre une boîte seulement si ses quatre coins sont dans la forme', () => {
  const limite = (dimensions: LayerLu['dimensions']) => cc(ellipseSous(dimensions)).some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine');
  assert.equal(limite({ x: 30, y: 30, largeur: 40, hauteur: 40 }), false, 'le carré inscrit dans le disque est couvert');
  assert.equal(limite({ x: 10, y: 10, largeur: 80, hauteur: 80 }), true, 'un coin du carré dépasse le disque');
});

test('D17 : une boîte qui touche un coin arrondi n’est couverte que si elle reste dans la forme arrondie', () => {
  const rectangle = (rayons?: LayerLu['rayons']): Partial<LayerLu> => ({ type: 'RECTANGLE', ...(rayons ? { rayons } : {}) });
  const limite = (dimensions: LayerLu['dimensions'], forme: Partial<LayerLu>) =>
    cc(ellipseSous(dimensions, forme)).some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine');
  const aucuneLimite = (dimensions: LayerLu['dimensions'], forme: Partial<LayerLu>) => !limite(dimensions, forme);
  const boite = (x: number, y: number): LayerLu['dimensions'] => ({ x, y, largeur: 8, hauteur: 8 });
  assert.ok(aucuneLimite(boite(0, 0), rectangle()), 'coins droits : le texte du coin est sur le fond');
  assert.ok(aucuneLimite(boite(0, 0), rectangle([0, 0, 0, 0])));
  assert.ok(limite(boite(0, 0), rectangle([20, 20, 20, 20])), 'le coin du texte est hors de l’arrondi de 20 px');
  assert.ok(limite(boite(4, 4), rectangle([20, 20, 20, 20])), 'à (4,4), le coin est à 22,6 px du centre de l’arc de 20 px');
  assert.ok(aucuneLimite(boite(6, 6), rectangle([20, 20, 20, 20])), 'à (6,6), le coin est à 19,8 px du centre de l’arc : dans la forme');
  assert.ok(limite(boite(92, 92), rectangle([0, 0, 20, 0])), 'le coin bas droit est arrondi');
  assert.ok(aucuneLimite(boite(92, 92), rectangle([20, 20, 0, 20])), 'les autres coins arrondis ne touchent pas le texte');
});

test('D17 : un tracé dont la boîte contient celle du texte est un fond sans preuve, une icône à côté n’en est pas un', () => {
  const sans = (dimensions: LayerLu['dimensions']) => cc(ellipseSous({ x: 40, y: 40, largeur: 20, hauteur: 16 }, { type: 'VECTOR', dimensions }));
  const contenu = sans({ x: 0, y: 0, largeur: 100, hauteur: 100 });
  assert.equal(parCode(contenu, 'C49').length, 0);
  assert.ok(contenu.some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine'));
  assert.ok(!sans({ x: 45, y: 45, largeur: 10, hauteur: 8 }).some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine'), 'un tracé plus petit que le texte n’est pas un fond');
});

test('D17 : un texte sans aucun fond peint garde ses constats d’avant', () => {
  const sansEllipse = releve([variant('a', [racine([solide('fills', gris(1))], dims(100, 100)), texte([solide('fills', gris(0.9))])])]);
  const [c] = parCode(cc(sansEllipse), 'C49');
  assert.equal(c.type, 'corriger');
  assert.equal(c.faits.fond, '#FFFFFF');
  assert.equal(cc(sansEllipse).filter((x) => x.limite).length, 0);
});

test('E9.4 : un frère translucide se compose sur la page Figma', () => {
  const constats = cc(releve([variant('a', [racine([]), fondFrere(48, { couleur: [solide('fills', gris(0), 0.5)] }), texteBlanc()])]), 'AA', sansFond);
  const [c] = parCode(constats, 'C49');
  assert.equal(c.faits.fond, '#808080', 'noir à 50 % sur la page blanche');
  assert.equal(c.faits.fondNomme, 'page-figma');
});

const themeADeuxModes = (): CatalogueDeReference => ({
  ...catalogueVide,
  collections: [{ cle: 'ck', nom: 'theme', role: 'theme', etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] }],
  fondsDElevation: { l: { page: gris(1), carte: gris(1) }, d: { page: gris(0), carte: gris(0.1) } },
});

test('E9.6 : le repli mesure chaque mode du thème, même pour un texte en dur', () => {
  const catalogue = themeADeuxModes();
  const constats = cc(releve([variant('a', [racine([]), texteDans('r', [solide('fills', gris(0.1))])])]), 'AA', catalogue);
  const mesures = parCode(constats, 'C49');
  assert.deepEqual(mesures.map((c) => c.faits.fondNomme).sort(), ['carte', 'page']);
  for (const c of mesures) assert.match(String(c.faits.mode), /theme en Dark/, 'le texte sombre échoue sur les fonds sombres');
  assert.equal(mesures[0].faits.autresModes, 0);
});

test('E9.6 : une cible mesurée sur un fond opaque n’hérite pas des modes du thème du repli', () => {
  const catalogue = themeADeuxModes();
  const cadre: LayerLu = { ...racine([solide('fills', gris(1))]), id: 'cadre', parent: null, peintures: [solide('fills', gris(1)), solide('strokes', gris(0.9))], strokeWeight: 1 };
  const t: LayerLu = { ...texte([solide('fills', gris(0.9))]), parent: 'cadre' };
  const mesures = parCode(cc(releve([variant('a', [cadre, t])]), 'AA', catalogue), 'C49');
  assert.equal(mesures.length, 1);
  assert.equal(mesures[0].faits.mode, '', 'le texte sur fond opaque ne dépend d’aucun mode');
});

test('R-2 : seules les collections dont le mode varie entre les modes mesurés sont nommées', () => {
  const unMode = [{ id: 'x', nom: 'Mode 1' }];
  const catalogue: CatalogueDeReference = {
    ...catalogueVide,
    collections: [
      { cle: 'prims', nom: 'Primitives', role: null, etat: 'lue', modes: unMode },
      { cle: 'ck', nom: 'Theme', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] },
      { cle: 'util', nom: 'Utility', role: null, etat: 'lue', modes: unMode },
    ],
    variables: [
      { cle: 'w', nom: 'w', collection: 'prims', type: 'COLOR', etat: 'presente', valeurs: { x: { valeur: gris(0.8) } } },
      { cle: 'u', nom: 'u', collection: 'util', type: 'COLOR', etat: 'presente', valeurs: { x: { alias: 'w' } } },
      { cle: 'v', nom: 'v', collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: { l: { alias: 'u' }, d: { valeur: gris(0.9) } } },
    ],
  };
  const t = texte([solide('fills', gris(0.9))]);
  t.texte!.plages[0].liaisons = [{ champ: 'fills', indice: 0, porteur: 't', variable: { id: 'v', cle: 'v', nom: 'v', collection: 'ck', distante: false } }];
  const [c49] = parCode(cc(releve([variant('a', [racine(), t])]), 'AA', catalogue), 'C49');
  assert.match(String(c49.faits.mode), /^Theme en (Light|Dark)$/, 'trois collections à un seul mode ne sont pas nommées');
  const rapports = JSON.parse(String(c49.faits.rapports)) as [string, number][];
  assert.deepEqual(rapports.map(([etiquette]) => etiquette).sort(), ['Theme en Dark', 'Theme en Light']);
});

test('E9.6 : au-delà de la borne, le constat dit le nombre de variants non mesurés', () => {
  const { cat, t } = fixtureDeModes([10, 10, 20]);
  const variants = [0, 1, 2].map((i) => variant(`v${i}`, [racine(), { ...t, id: `t${i}` }]));
  const borne = cc(releve(variants), 'AA', cat).find((c) => c.id === 'C49:borne')!;
  assert.equal(borne.faits.variantsNonMesures, 1, 'le troisième variant est coupé au milieu');
  assert.equal(cc(releve([variants[0], variants[1]]), 'AA', cat).find((c) => c.id === 'C49:borne'), undefined);
});

test('E9.6 : une collection dont aucun mode ne change une valeur lue sort du produit des modes', () => {
  const modes = [{ id: 'm0', nom: 'M0' }, { id: 'm1', nom: 'M1' }, { id: 'm2', nom: 'M2' }];
  type Valeurs3 = Record<string, { valeur: ReturnType<typeof gris> }>;
  const catalogue = (valeurs: Valeurs3): CatalogueDeReference => ({
    ...catalogueVide,
    collections: [{ cle: 'c', nom: 'c', role: null, etat: 'lue', modes }],
    variables: [{ cle: 'v', nom: 'v', collection: 'c', type: 'COLOR', etat: 'presente', valeurs }],
  });
  const t = texte([solide('fills', gris(0.9))]);
  t.texte!.plages[0].liaisons = [{ champ: 'fills', indice: 0, porteur: 't', variable: { id: 'v', cle: 'v', nom: 'v', collection: 'c', distante: false } }];
  const mesure = (valeurs: Valeurs3) => parCode(cc(releve([variant('a', [racine(), t])]), 'AA', catalogue(valeurs)), 'C49')[0].faits;
  const constant = mesure({ m0: { valeur: gris(0.9) }, m1: { valeur: gris(0.9) }, m2: { valeur: gris(0.9) } });
  assert.equal(constant.autresModes, 0);
  assert.equal(constant.mode, '');
  const variable = mesure({ m0: { valeur: gris(0.9) }, m1: { valeur: gris(0.8) }, m2: { valeur: gris(0.9) } });
  assert.equal(variable.autresModes, 2);
  assert.match(String(variable.mode), /^c en /);
});

test('E9.7 : la garantie du thème ne couvre que le même type de seuil et le niveau demandé', () => {
  const catalogue = themeAvecFonds('surface/foreground', grisAuRapport(0.1, 2.7), { fondsDElevation: FONDS_SOMBRES });
  const lie = { champ: 'fills', indice: 0, porteur: 'u', variable: { id: 'v', cle: 'jeton', nom: 'x', collection: 'c', distante: false } };
  const types = (niveau: 'AA' | 'AAA', usage: 'texte' | 'contour') => {
    const t: LayerLu = usage === 'texte'
      ? {
        ...texte([solide('fills', gris(0))], 14, 400, 'u'), parent: 'r',
        texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', gris(0))], liaisons: [lie] }] },
      }
      : {
        id: 'u', nom: 'Bord', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures: [solide('strokes', gris(0))],
        strokeWeight: 1, valeursEnDur: [], liaisons: [{ ...lie, champ: 'strokes' }],
      };
    const v = variant('a', [racine([]), t]);
    v.modesEffectifs = { ck: 'd' };
    return cc(releve([v]), niveau, catalogue).filter((c) => c.faits.fondNomme === 'page').map((c) => c.type);
  };
  assert.deepEqual(types('AA', 'texte'), ['corriger'], 'texte AA : même type de seuil, même niveau');
  assert.deepEqual(types('AAA', 'texte'), ['verifier'], 'texte AAA : la garantie vise AA');
  assert.deepEqual(types('AA', 'contour'), ['verifier'], 'contour : la garantie de surface/foreground vise le texte');
});

test('E9.11 : l’identifiant d’un constat de contraste ne porte ni la plage ni le niveau', () => {
  const t = texte([solide('fills', gris(0.9))]);
  t.texte!.plages.push({ debut: 5, fin: 9, fontSize: 14, fontWeight: 400, peintures: [solide('fills', gris(0.8))], liaisons: [] });
  const aa = parCode(cc(releve([variant('a', [racine(), t])]), 'AA'), 'C49');
  assert.deepEqual(aa.map((c) => c.id), ['C49:Label:texte'], 'deux plages de même usage, un seul constat');
  assert.equal(aa[0].faits.premierPlan, '#E6E6E6', 'celui de la plage la plus faible');
  const longue = { ...t, texte: { ...t.texte!, plages: [{ ...t.texte!.plages[0], fin: 12 }] } };
  assert.equal(parCode(cc(releve([variant('a', [racine(), longue])]), 'AA'), 'C49')[0].id, 'C49:Label:texte');
  assert.equal(parCode(cc(releve([variant('a', [racine(), t])]), 'AAA'), 'C49')[0].id, 'C49:Label:texte');
  const degrade = texte([{ ...solide('fills', gris(0.9)), type: 'GRADIENT_LINEAR' }]);
  assert.equal(cc(releve([variant('a', [racine(), degrade])])).find((c) => c.limite)!.id, 'C49:Label:texte:limite:degrade');
});

test('E9.11 : une plage vide ne donne ni constat de contraste ni constat de taille', () => {
  const t = texte([solide('fills', gris(0.9))], 8);
  t.texte!.plages = [{ ...t.texte!.plages[0], debut: 5, fin: 5 }];
  assert.deepEqual(cc(releve([variant('a', [racine(), t])])), []);
});

/* ---------- E9.8 et E9.9 : contours et anneaux ---------- */

const champ = (id: string, peintures: PeintureLue[], extra: Partial<LayerLu> = {}): LayerLu =>
  ({ id, nom: 'Champ', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(), peintures, strokeWeight: 1, liaisons: [], valeursEnDur: [], ...extra });
const contoursMesures = (layers: LayerLu[]) => parCode(cc(releve([variant('a', [racine(), ...layers])])), 'C50').filter((c) => c.faits.usage === 'stroke');

test('E9.8 : un contour sous 3:1 reste muet quand le remplissage du layer atteint 3:1', () => {
  const contour = solide('strokes', gris(0.72));
  assert.equal(contoursMesures([champ('c', [contour])]).length, 1, 'sans remplissage');
  assert.equal(contoursMesures([champ('c', [solide('fills', gris(0.25)), contour])]).length, 0, 'remplissage à plus de 3:1');
  assert.equal(contoursMesures([champ('c', [{ ...solide('fills', gris(0.25)), visible: false }, contour])]).length, 1, 'remplissage masqué');
  assert.equal(contoursMesures([champ('c', [solide('fills', gris(0.72)), contour])]).length, 1, 'remplissage sous 3:1');
  assert.equal(contoursMesures([champ('c', [{ ...solide('fills', gris(0.25)), type: 'GRADIENT_LINEAR' }, contour])]).length, 1, 'remplissage incalculable');
});

test('E9.9 : un anneau rempli sans contour se mesure sur son remplissage et C51 ne le juge pas', () => {
  const anneau = (peintures: PeintureLue[], strokeWeight?: number): LayerLu =>
    champ('f', peintures, { nom: 'Focus ring', type: 'ELLIPSE', ...(strokeWeight === undefined ? {} : { strokeWeight }) });
  const enFocus = (layer: LayerLu) => cc(releve([variant('f', [racine(), layer], { State: 'focus' })], ['default', 'focus']));
  const clair = enFocus(anneau([solide('fills', gris(0.72))]));
  assert.equal(parCode(clair, 'C50').filter((c) => c.faits.usage === 'anneau').length, 1);
  assert.equal(parCode(enFocus(anneau([solide('fills', gris(0))])), 'C50').length, 0);
  assert.equal(enFocus(anneau([solide('fills', gris(0))], 0)).filter((c) => c.code === 'C51').length, 0, 'épaisseur 0 sans contour');
  assert.equal(enFocus(anneau([solide('strokes', gris(0))], 0)).filter((c) => c.code === 'C51').length, 1, 'un contour visible garde son épaisseur jugée');
});

test('E9.9 : une instance d’anneau sans peinture propre est un anneau quand un descendant se peint', () => {
  const instance = champ('i', [], { nom: '.Ring', type: 'INSTANCE', strokeWeight: undefined });
  const dedans = champ('d', [solide('strokes', gris(0))], { nom: 'Contour', parent: 'i', strokeWeight: 2 });
  const sansAnneau = (layers: LayerLu[]) =>
    cc(releve([variant('f', [racine(), ...layers], { State: 'focus' })], ['default', 'focus'])).find((c) => c.id === 'C50:sans-anneau');
  assert.equal(sansAnneau([instance, dedans]), undefined);
  assert.ok(sansAnneau([instance, { ...dedans, visible: false }]), 'descendant masqué');
  assert.ok(sansAnneau([instance, { ...dedans, parent: 'r' }]), 'peinture hors de l’instance');
});

/* ---------- E9.10, E9.12, E9.13 : désactivés, mode de fusion, lecture partielle ---------- */

const texteFaible = (id = 't') => texte([solide('fills', gris(0.72))], 14, 400, id);

test('E9.10 : disabled, disable, Disabled=True et Enabled=False sont exclus, Inactive, read-only et dimmed restent mesurés', () => {
  const c53 = (valeurs: Record<string, string>) => {
    const constats = cc(releve([variant('v', [racine(), texteFaible()], valeurs)], ['default', 'hover']));
    return { exclu: constats.some((c) => c.code === 'C53'), mesure: parCode(constats, 'C49').length === 1, ecriture: constats.find((c) => c.code === 'C53')?.faits.ecriture };
  };
  for (const valeurs of [{ State: 'disabled' }, { State: 'Disable' }, { Disabled: 'True' }, { Enabled: 'False' }] as Record<string, string>[]) {
    assert.deepEqual([c53(valeurs).exclu, c53(valeurs).mesure], [true, false], JSON.stringify(valeurs));
  }
  assert.equal(c53({ Disabled: 'True' }).ecriture, 'Disabled=True');
  for (const valeurs of [{ State: 'Inactive' }, { State: 'read-only' }, { State: 'dimmed' }, { Disabled: 'False' }, { Enabled: 'True' }] as Record<string, string>[]) {
    assert.deepEqual([c53(valeurs).exclu, c53(valeurs).mesure], [false, true], JSON.stringify(valeurs));
  }
});

test('E9.10 : plusieurs écritures de la désactivation donnent la plus répandue, quel que soit l’ordre des variants (P8)', () => {
  const desactive = (id: string, valeurs: Record<string, string>) => variant(id, [racine(), texteFaible(`t-${id}`)], valeurs);
  const variants = [desactive('a', { State: 'disabled' }), desactive('b', { State: 'Disabled' }), desactive('c', { State: 'Disabled' })];
  const ecriture = (liste: ReturnType<typeof variant>[]) => cc(releve(liste, ['default', 'hover'])).find((c) => c.code === 'C53')?.faits.ecriture;
  assert.equal(ecriture(variants), 'State=Disabled');
  assert.equal(ecriture([...variants].reverse()), 'State=Disabled');
  // À égalité, l'ordre alphabétique décide.
  assert.equal(ecriture([desactive('d', { State: 'disabled' }), desactive('e', { State: 'Disabled' })]), 'State=Disabled');
  assert.equal(ecriture([desactive('e', { State: 'Disabled' }), desactive('d', { State: 'disabled' })]), 'State=Disabled');
});

test('E9.10 : un texte sous 12 px se juge encore dans un variant désactivé, sa cible ne se juge pas', () => {
  const petit = texte([solide('fills', gris(0))], 11);
  const constats = cc(releve([variant('v', [racine(undefined, dims(20, 20)), petit], { Disabled: 'True' }), variant('w', [racine()], { Disabled: 'False' })], ['default', 'hover']));
  assert.equal(constats.filter((c) => c.id === 'C49:taille:Label:11').length, 1);
  assert.equal(constats.filter((c) => c.code === 'C52').length, 0);
});

test('E9.10 : Survol se lit comme une interaction, donc l’axe État de Défaut et Survol est interactif', () => {
  const v = variant('v', [racine(undefined, dims(20, 20))], { État: 'Défaut' });
  const r = releve([v]);
  r.proprietes.push({ nom: 'État', type: 'VARIANT', valeurs: ['Défaut', 'Survol'], defaut: 'Défaut' });
  assert.equal(parCode(cc(r), 'C52').length, 1);
});

test('E9.12 : un mode de fusion donne la cause mode-de-fusion, des remplissages superposés priment sur le dégradé', () => {
  const causes = (peintures: PeintureLue[]) => limiteDe(cc(releve([variant('a', [racine(), texte(peintures)])])));
  assert.deepEqual(causes([{ ...solide('fills', gris(0)), blendMode: 'MULTIPLY' }]), ['C49:mode-de-fusion']);
  const degrade = { ...solide('fills', gris(0)), type: 'GRADIENT_LINEAR' };
  assert.deepEqual(causes([degrade]), ['C49:degrade']);
  assert.deepEqual(causes([solide('fills', gris(0), 0.5), { ...degrade, indice: 1 }]), ['C49:peinture-superposee'], 'dégradé sur un solide translucide');
  assert.deepEqual(causes([degrade, { ...degrade, indice: 1 }]), ['C49:peinture-superposee'], 'deux dégradés');
  assert.deepEqual(causes([{ ...degrade, visible: false }, { ...degrade, indice: 1 }]), ['C49:degrade'], 'un dégradé masqué ne superpose rien');
});

test('E9.13 : un cycle de parent termine, de la visibilité aux fonds', () => {
  const a: LayerLu = { ...racine(), id: 'a', parent: 'b', peintures: [solide('fills', { ...gris(1), a: 0.5 })] };
  const b: LayerLu = { ...racine(), id: 'b', nom: 'B', parent: 'a', peintures: [] };
  const t: LayerLu = { ...texteFaible('t'), parent: 'a' };
  assert.doesNotThrow(() => cc(releve([variant('a', [a, b, t])])));
});

test('E9.13 : C49 et C50 ne jugent pas ce que le relevé dit ne pas avoir lu', () => {
  const lire = (manquees: { layer?: string; champ?: string; motif: string }[], layers: LayerLu[], nonLus: string[] = []) => {
    const r = releve([variant('a', layers)]);
    r.lecture.manquees.push(...manquees);
    r.lecture.variantsNonLus.push(...nonLus);
    return cc(r).filter((c) => c.code === 'C49' || c.code === 'C50');
  };
  const contour = champ('c', [solide('strokes', gris(0.72))]);
  assert.equal(lire([], [racine(), texteFaible()]).length, 1);
  assert.equal(lire([{ layer: 't', champ: 'fills', motif: 'x' }], [racine(), texteFaible()]).length, 0, 'fills du texte');
  assert.equal(lire([{ layer: 't', champ: 'texte', motif: 'x' }], [racine(), texteFaible()]).length, 0, 'texte illisible');
  assert.equal(lire([{ layer: 'r', champ: 'fills', motif: 'x' }], [racine(), texteFaible()]).length, 0, 'fills du fond');
  for (const champ of ['blendMode', 'effects']) {
    for (const layer of ['r', 't']) {
      assert.equal(lire([{ layer, champ, motif: 'x' }], [racine(), texteFaible()]).length, 0, `${champ} de ${layer} illisible`);
    }
  }
  assert.equal(lire([], [racine(), contour]).length, 1);
  assert.equal(lire([{ layer: 'c', champ: 'strokes', motif: 'x' }], [racine(), contour]).length, 0, 'strokes du contour');
  assert.equal(lire([], [racine(), texteFaible()], ['a']).length, 0, 'variant non lu');
  const petit = texte([solide('fills', gris(0))], 11);
  assert.equal(lire([{ layer: 't', champ: 'texte', motif: 'x' }], [racine(), petit]).length, 0, 'taille d’un texte illisible');
});

test('E9.13 : un anneau dont les peintures n’ont pas été lues n’est pas déclaré absent', () => {
  const anneau = champ('f', [], { nom: 'Focus ring', strokeWeight: 2 });
  const sansAnneau = (manquees: { layer?: string; champ?: string; motif: string }[]) => {
    const r = releve([variant('f', [racine(), anneau], { State: 'focus' })], ['default', 'focus']);
    r.lecture.manquees.push(...manquees);
    return cc(r).some((c) => c.id === 'C50:sans-anneau');
  };
  assert.equal(sansAnneau([]), true);
  assert.equal(sansAnneau([{ layer: 'f', champ: 'strokes', motif: 'x' }]), false);
});

/* ---------- D18 : modes posés sur un calque ---------- */

/** Une collection `t` (Light, Dark) et deux variables : `bg` blanc puis noir, `fg` selon `premierPlan` (clair, sombre). */
function catalogueDeModesLocaux(premierPlan: [number, number]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [{ cle: 't', nom: 't', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] }],
    variables: [
      { cle: 'bg', nom: 'bg', collection: 't', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris(1) }, d: { valeur: gris(0) } } },
      { cle: 'fg', nom: 'fg', collection: 't', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris(premierPlan[0]) }, d: { valeur: gris(premierPlan[1]) } } },
    ],
  };
}
const lie = (variable: string, porteur: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur, variable: { id: variable, cle: variable, nom: variable, collection: 't', distante: false } });
function fondLie(id: string, parent: string | null, modes?: Record<string, string>): LayerLu {
  return { ...racine([solide('fills', gris(0.5))]), id, parent, type: 'RECTANGLE', liaisons: [lie('bg', id)], ...(modes ? { modesExplicites: modes } : {}) };
}
function texteLie(id: string, parent: string, modes?: Record<string, string>): LayerLu {
  const t = texte([solide('fills', gris(0.5))], 14, 400, id);
  t.parent = parent;
  t.texte!.plages[0].liaisons = [lie('fg', id)];
  return { ...t, ...(modes ? { modesExplicites: modes } : {}) };
}
const racineSansFond = (): LayerLu => racine([]);
const echecsDeContraste = (r: ReleveDeComposant, catalogue: CatalogueDeReference) => cc(r, 'AA', catalogue).filter((c) => c.code === 'C49' && c.type === 'corriger');

test('D18 : un fond forcé en Dark et un texte forcé en Light se mesurent chacun dans son mode', () => {
  const r = releve([variant('a', [racineSansFond(), fondLie('p', 'r', { t: 'Dark' }), texteLie('t', 'r', { t: 'Light' })])]);
  assert.deepEqual(echecsDeContraste(r, catalogueDeModesLocaux([1, 0])), []);
});

test('D18 : sans mode forcé, les mêmes layers gardent leurs combinaisons et leur constat', () => {
  const r = releve([variant('a', [racineSansFond(), fondLie('p', 'r'), texteLie('t', 'r')])]);
  const [constat] = echecsDeContraste(r, catalogueDeModesLocaux([1, 0]));
  assert.equal(constat.faits.rapport, 1);
  assert.equal(constat.faits.autresModes, 1);
  assert.deepEqual(JSON.parse(String(constat.faits.rapports)), [['t en Light', 1], ['t en Dark', 1]]);
});

test('D18 : un mode forcé sur un ancêtre s’applique à ses enfants', () => {
  const groupe: LayerLu = { ...fondLie('g', 'r', { t: 'Dark' }), type: 'FRAME' };
  const r = releve([variant('a', [racineSansFond(), groupe, texteLie('t', 'g')])]);
  // Le texte est blanc dans les deux modes et le groupe est noir en Dark : sans héritage, la combinaison Light donnerait blanc sur blanc.
  assert.deepEqual(echecsDeContraste(r, catalogueDeModesLocaux([1, 1])), []);
});

test('D18 : un mode forcé que le catalogue ne connaît pas laisse le layer suivre le variant', () => {
  const r = releve([variant('a', [racineSansFond(), fondLie('p', 'r', { t: 'Inconnu' }), texteLie('t', 'r', { absente: 'Light' })])]);
  const [constat] = echecsDeContraste(r, catalogueDeModesLocaux([1, 0]));
  assert.deepEqual(JSON.parse(String(constat.faits.rapports)), [['t en Light', 1], ['t en Dark', 1]]);
});

/* ---------- Restes de la recette du Button (L10) ---------- */

test('D17 : un rayon dont la lecture est refusée donne une couverture inconnue, pas des coins droits', () => {
  const sousLeTexte = (forme: Partial<LayerLu>, texteNoir: LayerLu['dimensions']) => {
    const r = ellipseSous(texteNoir, { type: 'RECTANGLE', ...forme });
    const [, frere, t] = r.variants[0].layers;
    return { constats: cc(r), couvre: fondsPeintsSous(r.variants[0], t).filter((fond) => fond.layer === frere).map((fond) => fond.couvre) };
  };
  const coin = { x: 0, y: 0, largeur: 8, hauteur: 8 };
  const refuse = sousLeTexte({ rayonsIllisibles: true }, coin);
  assert.deepEqual(refuse.couvre, ['inconnue']);
  assert.equal(parCode(refuse.constats, 'C49').length, 0, 'aucun rapport mesuré sur un fond sans preuve');
  assert.ok(refuse.constats.some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine' && c.faits.calque === 'Label'));
  // Gardes : un rayon lu à zéro, ou absent sans refus, garde ses coins droits ; une boîte hors de la forme ne change pas.
  assert.deepEqual(sousLeTexte({ rayons: [0, 0, 0, 0] }, coin).couvre, ['tout']);
  assert.deepEqual(sousLeTexte({}, coin).couvre, ['tout']);
  assert.equal(parCode(sousLeTexte({}, coin).constats, 'C49')[0].faits.rapport, 1, 'noir sur noir, comme avant');
  assert.deepEqual(sousLeTexte({ rayonsIllisibles: true }, { x: 90, y: 0, largeur: 20, hauteur: 8 }).couvre, ['partie']);
});

/** Un fond lié à `bg` (blanc en Light, transparent en Dark), un thème à deux modes dont la page est blanche en Light et noire en Dark. */
function catalogueDuRepliForce(): CatalogueDeReference {
  const theme = themeADeuxModes();
  return {
    ...theme,
    collections: [...theme.collections, { cle: 't', nom: 't', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] }],
    variables: [{ cle: 'bg', nom: 'bg', collection: 't', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris(1) }, d: { valeur: { r: 0, g: 0, b: 0, a: 0 } } } }],
  };
}

test('D18 : le repli du thème se juge dans les modes que le layer subit, forcés par son fond ou par lui-même', () => {
  const surLePlan = (modesDuFond?: Record<string, string>, modesDuTexte?: Record<string, string>) => {
    const v = variant('a', [racine([]), fondLie('g', 'r', modesDuFond), { ...texte([solide('fills', gris(1))]), parent: 'g', ...(modesDuTexte ? { modesExplicites: modesDuTexte } : {}) }]);
    v.modesEffectifs = { ck: 'd' };
    return cc(releve([v]), 'AA', catalogueDuRepliForce());
  };
  // Le fond lié, forcé en Dark, est transparent : la page du thème sert, et chaque mode du thème se mesure, Light compris.
  const force = surLePlan({ t: 'Dark' }).filter((c) => c.code === 'C49' && !c.limite);
  assert.deepEqual(force.map((c) => c.faits.fondNomme).sort(), ['carte', 'page']);
  assert.ok(force.some((c) => c.faits.fondNomme === 'page' && /theme en Light/.test(String(c.faits.mode))), 'le texte blanc échoue sur la page claire');
  // Garde : sans mode forcé, le fond reste celui de Light (blanc opaque), le repli ne sert pas et le thème n'entre pas dans les modes.
  const libre = surLePlan().filter((c) => c.code === 'C49' && !c.limite);
  assert.deepEqual(libre.map((c) => c.faits.fondNomme), [undefined]);
  assert.equal(libre[0].faits.fond, '#FFFFFF');
  assert.doesNotMatch(String(libre[0].faits.mode), /theme/);
  // Garde : un mode forcé par le texte seul ne change pas le fond de son ancêtre, qui reste blanc.
  const texteSeul = surLePlan(undefined, { t: 'Dark' }).filter((c) => c.code === 'C49' && !c.limite);
  assert.deepEqual(texteSeul.map((c) => [c.faits.fondNomme, c.faits.fond]), [[undefined, '#FFFFFF']]);
});

test('D18 : le contour d’un fond forcé se juge dans les modes du layer, pour son remplissage comme pour la variable du thème', () => {
  const catalogue = themeAvecFonds('page/border', grisAuRapport(0.1, 2.7), { fondsDElevation: FONDS_SOMBRES });
  // `jeton` passe par `mid` : en Light il vise la variable du thème, en Dark il porte une couleur.
  catalogue.collections.push({ cle: 't', nom: 't', role: null, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] });
  catalogue.variables.push({ cle: 'mid', nom: 'mid', collection: 't', type: 'COLOR', etat: 'presente', valeurs: { l: { alias: 'tv' }, d: { valeur: gris(0) } } });
  catalogue.variables.find((v) => v.cle === 'jeton')!.valeurs = { m: { alias: 'mid' } };
  const mesure = (force: string) => {
    const v = varianteAvecTrait('jeton');
    v.modesEffectifs = { ck: 'd', t: 'd' };
    v.layers[1].modesExplicites = { t: force };
    return cc(releve([v]), 'AA', catalogue).filter((c) => c.code === 'C50' && c.faits.fondNomme === 'page');
  };
  const [clair] = mesure('Light');
  assert.equal(clair.faits.variableDuTheme, 'page/border', 'le layer force Light : sa chaîne atteint le thème, malgré le Dark du variant');
  assert.match(String(clair.faits.mode), /theme en Dark/);
  const [sombre] = mesure('Dark');
  assert.equal(sombre.faits.variableDuTheme, '', 'forcé en Dark, la chaîne ne touche pas le thème');
  assert.equal(sombre.faits.garanti, 'non');
});

test('C51 : l’épaisseur d’un anneau peint sous une instance se lit sur la surcharge (D20)', () => {
  const c51 = (anneau: LayerLu) => parCode(cc(releve([variant('f', [racine(), anneau], { State: 'focus' })], ['default', 'focus'])), 'C51');
  const [fin] = c51(anneauDansUneInstance({ peintures: [solide('strokes', gris(0))], strokeWeight: 1 }));
  assert.equal(fin.id, 'C51:.Ring:1');
  assert.equal(fin.faits.strokeWeight, 1);
  assert.equal(fin.faits.calque, '.Ring');
  assert.deepEqual(c51(anneauDansUneInstance({ peintures: [solide('strokes', gris(0))], strokeWeight: 2 })), [], 'l’épaisseur recommandée ne se signale pas');
  assert.deepEqual(c51(anneauDansUneInstance({ peintures: [{ ...solide('strokes', gris(0)), visible: false }], strokeWeight: 1 })), [], 'un contour masqué n’a pas d’épaisseur à juger');
  assert.deepEqual(c51(anneauDansUneInstance({ peintures: [solide('strokes', gris(0))] })), [], 'une épaisseur non lue n’est pas jugée');
  assert.deepEqual(c51(anneauDansUneInstance({ strokeWeight: 1 })), [], 'des peintures non lues ne disent pas le contour visible');
  // Garde : un anneau qui a son propre contour visible garde son épaisseur, la surcharge ne s'y ajoute pas.
  const propre: LayerLu = { ...anneauDansUneInstance({ peintures: [solide('strokes', gris(0))], strokeWeight: 3 }), peintures: [solide('strokes', gris(0))], strokeWeight: 1 };
  assert.deepEqual(c51(propre).map((c) => c.faits.strokeWeight), [1]);
});

/** Le cas E1 : le texte est dans un cadre sans fond (`c`), et `Surface`, frère de ce cadre, peint sous toute la boîte du texte. */
const cadreDuTexte = (): LayerLu => ({ ...cadreSansPeinture('c', 'r'), dimensions: dims(100, 48) });
const texteDuCadre = (): LayerLu => ({ ...texteDans('c', [solide('fills', gris(1))]), dimensions: { x: 12, y: 16, largeur: 24, hauteur: 16 } });
const surfaceDuCadre = (o: { couleur?: PeintureLue[]; largeur?: number; type?: string } = {}): LayerLu =>
  ({ ...fondFrere(o.largeur ?? 100, { couleur: o.couleur ?? [solide('fills', gris(0.1))], type: o.type }), id: 'surface', nom: 'Surface' });
const echecsDuCadre = (layers: LayerLu[]) => cc(releve([variant('a', [racine([]), ...layers])]), 'AA', sansFond);

test('D30 : le frère d’un ancêtre, plus bas que lui, peint le fond du texte', () => {
  const constats = echecsDuCadre([surfaceDuCadre(), cadreDuTexte(), texteDuCadre()]);
  assert.deepEqual(constats.filter((c) => c.code === 'C49'), [], 'blanc sur une surface sombre passe, sans fond de repli');
  const clair = echecsDuCadre([surfaceDuCadre({ couleur: [solide('fills', gris(0.9))] }), cadreDuTexte(), texteDuCadre()]);
  const c49 = parCode(clair, 'C49');
  assert.equal(c49.length, 1, 'blanc sur une surface claire échoue');
  assert.equal(c49[0].faits.fond, '#E6E6E6');
  assert.equal(c49[0].faits.fondNomme, undefined, 'le fond est celui de la surface, pas la page Figma');
});

test('D30 : le frère d’un ancêtre placé au-dessus de l’ancêtre ne compte pas', () => {
  const c49 = parCode(echecsDuCadre([cadreDuTexte(), texteDuCadre(), surfaceDuCadre({ couleur: [solide('fills', gris(0.9))] })]), 'C49');
  assert.equal(c49[0].faits.fondNomme, 'page-figma');
  assert.deepEqual(fondsPeintsSous(variant('a', [racine([]), cadreDuTexte(), texteDuCadre(), surfaceDuCadre()]), texteDuCadre()).map((f) => f.layer.id), []);
});

test('D30 : le frère d’un ancêtre qui ne couvre qu’une partie de la boîte du texte donne une limite', () => {
  const constats = echecsDuCadre([surfaceDuCadre({ largeur: 20, couleur: [solide('fills', gris(0.9))] }), cadreDuTexte(), texteDuCadre()]);
  assert.equal(parCode(constats, 'C49').length, 0);
  assert.ok(constats.some((c) => c.limite && c.code === 'C49' && c.faits.cause === 'fond-indetermine' && c.faits.calque === 'Label'));
  const coinDuTexte: LayerLu = { ...texteDuCadre(), dimensions: { x: 0, y: 0, largeur: 24, hauteur: 16 } };
  const ellipse = echecsDuCadre([surfaceDuCadre({ type: 'ELLIPSE', couleur: [solide('fills', gris(0.9))] }), cadreDuTexte(), coinDuTexte]);
  assert.equal(parCode(ellipse, 'C49').length, 0, 'une ellipse qui laisse un coin du texte hors du disque');
});

test('D30 : la couverture se mesure sur la boîte du texte, pas sur celle de l’ancêtre', () => {
  const cadreLarge = { ...cadreDuTexte(), dimensions: dims(200, 48) };
  const surface = surfaceDuCadre({ largeur: 100, couleur: [solide('fills', gris(0.9))] });
  assert.equal(parCode(echecsDuCadre([surface, cadreLarge, texteDuCadre()]), 'C49')[0].faits.fond, '#E6E6E6', 'la surface couvre le texte, pas le cadre');
});

/* ---------- Relecture globale : modes du calque mesuré, lectures manquées ---------- */

test('D18 : les modes forcés par le calque mesuré, ou par son ancêtre, ne descendent pas dans le fond des autres ancêtres', () => {
  // La racine peint `bg` (blanc en Light, noir en Dark). Le cadre `f`, sans fond, force Dark ; le texte lie `fg` (noir en Light, blanc en Dark).
  const racineLiee: LayerLu = { ...racine([solide('fills', gris(0.5))]), liaisons: [lie('bg', 'r')] };
  const cadre: LayerLu = { ...racine([]), id: 'f', nom: 'Cadre', parent: 'r', modesExplicites: { t: 'Dark' } };
  const r = releve([variant('a', [racineLiee, cadre, texteLie('t', 'f')])]);
  const catalogue = catalogueDeModesLocaux([0, 1]);
  // En Light, le texte forcé en Dark est blanc sur la racine blanche : 1 pour 1. Le fond de la racine se lit dans le mode du variant.
  const [constat] = echecsDeContraste(r, catalogue);
  assert.equal(constat.faits.rapport, 1);
  assert.match(String(constat.faits.mode), /t en Light/);
  // `fondEffectif` rend, pour la combinaison du variant, le fond de la racine dans le mode de cette combinaison.
  const v = r.variants[0];
  const texteMesure = v.layers[2];
  assert.deepEqual(fondEffectif(v, texteMesure, catalogue, { modes: new Map([['t', 'l']]), etiquette: 'Light' }), gris(1));
  assert.deepEqual(fondEffectif(v, texteMesure, catalogue, { modes: new Map([['t', 'd']]), etiquette: 'Dark' }), gris(0));
});

test('D18 : le fond d’un frère se lit dans les modes de ce frère, pas dans ceux du texte', () => {
  const frere = fondLie('p', 'r', { t: 'Light' });
  const r = releve([variant('a', [racineSansFond(), frere, texteLie('t', 'r', { t: 'Dark' })])]);
  // Fond blanc (frère forcé en Light), texte blanc (forcé en Dark) : échec dans les deux combinaisons du produit.
  const [constat] = echecsDeContraste(r, catalogueDeModesLocaux([0, 1]));
  assert.equal(constat.faits.rapport, 1);
});

/** Un texte blanc sur une racine blanche : sans lecture du fond, le texte échouerait. */
function sousUnFrereNonLu(layers: LayerLu[], manquees: { layer: string; champ: string; motif: string }[]) {
  const r = releve([variant('a', layers)]);
  r.lecture.manquees.push(...manquees);
  return cc(r, 'AA', sansFond).filter((c) => c.code === 'C49' && c.faits.calque === 'Label');
}
const causesDeLimite = (constats: ReturnType<typeof cc>) => constats.filter((c) => c.limite).map((c) => c.faits.cause);

test('E9.13 : un frère plus bas dont les fills n’ont pas été lus donne une limite, jamais une mesure ni un silence', () => {
  const frere = fondFrere(100, { couleur: [] });
  const manquee = [{ layer: 'fond', champ: 'fills', motif: 'x' }];
  const lu = sousUnFrereNonLu([racine(), frere, texteBlanc()], manquee);
  assert.deepEqual(causesDeLimite(lu), ['fond-indetermine']);
  assert.equal(lu.filter((c) => !c.limite).length, 0, 'aucun rapport mesuré sur le fond de la racine');
  // Gardes : le même texte, sans lecture manquée, échoue ; un frère au-dessus, masqué ou à côté ne dit rien du fond.
  assert.equal(sousUnFrereNonLu([racine(), frere, texteBlanc()], []).filter((c) => !c.limite).length, 1);
  assert.deepEqual(causesDeLimite(sousUnFrereNonLu([racine(), texteBlanc(), frere], manquee)), [], 'au-dessus');
  assert.deepEqual(causesDeLimite(sousUnFrereNonLu([racine(), { ...frere, visible: false }, texteBlanc()], manquee)), [], 'masqué');
  assert.deepEqual(causesDeLimite(sousUnFrereNonLu([racine(), fondFrere(100, { couleur: [], x: 100 }), texteBlanc()], manquee)), [], 'à côté');
});

test('E9.13 : le frère non lu d’un ancêtre, plus bas que lui, donne la même limite', () => {
  const surface = surfaceDuCadre({ couleur: [] });
  const manquee = [{ layer: 'surface', champ: 'fills', motif: 'x' }];
  const lu = sousUnFrereNonLu([racine(), surface, cadreDuTexte(), texteDuCadre()], manquee);
  assert.deepEqual(causesDeLimite(lu), ['fond-indetermine']);
  assert.equal(lu.filter((c) => !c.limite).length, 0);
  assert.deepEqual(causesDeLimite(sousUnFrereNonLu([racine(), cadreDuTexte(), texteDuCadre(), surface], manquee)), [], 'au-dessus de l’ancêtre');
});

test('E9.13 : des modes illisibles sur le calque ou un ancêtre, avec une couleur liée, donnent une limite', () => {
  const racineLiee: LayerLu = { ...racine([solide('fills', gris(0.5))]), liaisons: [lie('bg', 'r')] };
  const cadre: LayerLu = { ...racine([]), id: 'f', nom: 'Cadre', parent: 'r' };
  const sansLecture = (layer: string, layers = [racineLiee, cadre, texteLie('t', 'f')]) => {
    const r = releve([variant('a', layers)]);
    r.lecture.manquees.push({ layer, champ: 'explicitVariableModes', motif: 'x' });
    return cc(r, 'AA', catalogueDeModesLocaux([0, 1])).filter((c) => c.code === 'C49');
  };
  for (const layer of ['f', 't']) {
    const constats = sansLecture(layer);
    assert.deepEqual(causesDeLimite(constats), ['mode-illisible'], layer);
    assert.equal(constats.filter((c) => !c.limite).length, 0, `${layer} : aucune mesure dans un mode que le calque ne subit peut-être pas`);
  }
  // Gardes : la racine ne pose pas de mode (ses modes sont ceux du variant) ; sans couleur liée, le mode ne change rien.
  assert.deepEqual(causesDeLimite(sansLecture('r')), []);
  const enDur = [racine(), cadre, { ...texte([solide('fills', gris(0.72))]), parent: 'f' }];
  assert.deepEqual(causesDeLimite(sansLecture('f', enDur)), [], 'peintures écrites en dur');
  assert.equal(sansLecture('f', enDur).filter((c) => !c.limite).length, 1, 'le texte clair se mesure');
});

test('E9.13 : une instance dont le budget de lecture est épuisé donne une limite sur l’instance, les autres calques se mesurent', () => {
  const instance: LayerLu = { ...champ('i', [], { nom: 'Slot', type: 'INSTANCE', strokeWeight: undefined }), instanceDe: { cle: 'c', nom: 'Slot', distante: false, pilotee: null } };
  const r = releve([variant('a', [racine(), instance, texteFaible()])]);
  r.lecture.manquees.push({ layer: 'i', champ: 'calques', motif: 'x' });
  const constats = cc(r).filter((c) => c.code === 'C49');
  const limites = constats.filter((c) => c.limite);
  assert.deepEqual(limites.map((c) => [c.faits.cause, c.faits.calque, c.layers]), [['calques-non-lus', 'Slot', ['i']]]);
  assert.equal(constats.filter((c) => !c.limite && c.faits.calque === 'Label').length, 1, 'le texte de l’hôte reste mesuré');
  // Garde : sans lecture manquée, l'instance ne dit rien.
  assert.deepEqual(cc(releve([variant('a', [racine(), instance, texteFaible()])])).filter((c) => c.limite), []);
});

test('E9.13 : un calque dont les fills n’ont pas été lus sous une instance ne fait pas sauter les autres calques de cette instance', () => {
  const enveloppe: LayerLu = { ...champ('e', [], { nom: '.sizeWrapperButton', type: 'INSTANCE', strokeWeight: undefined }), instanceDe: { cle: 'c', nom: '.sizeWrapperButton', distante: false, pilotee: null } };
  const sous = (id: string, x: number): LayerLu => ({ ...texte([solide('fills', gris(0.72))], 14, 400, id), parent: 'e', nom: id, dimensions: { x, y: 0, largeur: 30, hauteur: 16 } });
  const v: VariantLu = { ...variant('a', [racine(), enveloppe]), dansInstances: [sous('premier', 0), sous('second', 40)] };
  const r = releve([v]);
  r.lecture.manquees.push({ layer: 'premier', champ: 'fills', motif: 'x' });
  const mesures = cc(r).filter((c) => c.code === 'C49' && !c.limite);
  assert.deepEqual(mesures.map((c) => c.faits.calque), ['second']);
});
