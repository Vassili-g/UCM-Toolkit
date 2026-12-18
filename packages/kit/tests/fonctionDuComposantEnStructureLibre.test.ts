/**
 * P46, lot 5.15-F1 : en structure libre, le designer déclare la fonction du composant (clic, propriété des états, valeur du focus,
 * valeur désactivée, calque de l'anneau) et C50, C52 et C53 jugent sur ses choix. Composant Bouton inventé : propriété Etat
 * (repos, survol, clavier, inactif), propriété Taille (petit, grand), calques halo et contour. La structure UCM ne lit pas la déclaration.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSTATS_DE_LA_STRUCTURE_LIBRE, controlerLAccessibilite, fonctionAConfigurer, phraseDeConstat, phraseDInformation,
  type CatalogueDeReference, type Constat, type FonctionDuComposant, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const peinture = (champ: 'fills' | 'strokes', couleur = gris(0)): PeintureLue =>
  ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const ETATS = ['repos', 'survol', 'clavier', 'inactif'];
const TAILLES = ['petit', 'grand'];
const COTE = { petit: 20, grand: 48 } as const;

interface Options { sansHalo?: readonly string[]; texte?: boolean }

/** Un variant du Bouton : une racine peinte en blanc, un contour, un halo dans les variants au clavier, un texte gris clair. */
function variant(etat: string, taille: 'petit' | 'grand', { sansHalo = [], texte = false }: Options = {}): VariantLu {
  const nom = `Etat=${etat}, Taille=${taille}`;
  const dimensions = { x: 0, y: 0, largeur: COTE[taille], hauteur: COTE[taille] };
  const base = { visible: true, opacite: 1, dimensions, liaisons: [], valeursEnDur: [] };
  const layers: LayerLu[] = [
    { ...base, id: `${nom}:r`, nom: 'Bouton', type: 'FRAME', parent: null, peintures: [peinture('fills', gris(1))] },
    { ...base, id: `${nom}:contour`, nom: 'contour', type: 'RECTANGLE', parent: `${nom}:r`, peintures: [peinture('strokes')] },
  ];
  if (etat === 'clavier' && !sansHalo.includes(nom)) layers.push({ ...base, id: `${nom}:halo`, nom: 'halo', type: 'RECTANGLE', parent: `${nom}:r`, peintures: [peinture('strokes')] });
  if (texte) {
    layers.push({
      ...base, id: `${nom}:t`, nom: 'Libellé', type: 'TEXT', parent: `${nom}:r`, peintures: [],
      texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [peinture('fills', gris(0.6))], liaisons: [] }] },
    });
  }
  return { id: nom, nom, valeurs: { Etat: etat, Taille: taille }, layers, modesEffectifs: {} };
}

function bouton(options: Options = {}): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'bouton', id: '1', nom: 'Bouton' },
    proprietes: [
      { nom: 'Etat', type: 'VARIANT', valeurs: ETATS, defaut: 'repos' },
      { nom: 'Taille', type: 'VARIANT', valeurs: TAILLES, defaut: 'petit' },
    ],
    variants: ETATS.flatMap((etat) => TAILLES.map((taille) => variant(etat, taille as 'petit' | 'grand', options))),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const catalogue = (libre: boolean, fonction?: FonctionDuComposant): CatalogueDeReference =>
  ({ version: 1, library: null, ...(libre ? { architecture: 'libre' as const } : {}), ...(fonction ? { fonctionDuComposant: fonction } : {}), collections: [], variables: [] });
const analyser = (releve: ReleveDeComposant, libre: boolean, fonction?: FonctionDuComposant) => controlerLAccessibilite(releve, catalogue(libre, fonction), { niveau: 'AA' });
const duCode = (constats: readonly Constat[], code: string) => constats.filter((constat) => constat.code === code);
const FOCUS: FonctionDuComposant = { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier', anneauDuFocus: 'halo' };
const contexteDePhrase = { composant: 'Bouton', variants: [], layers: new Map(), citer: (mention: unknown) => JSON.stringify(mention) } as unknown as Parameters<typeof phraseDeConstat>[1];

test('C50, C52 et C53 sont des constats de la structure libre', () => {
  for (const code of ['C50', 'C52', 'C53']) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code as never), code);
});

test('C52 : « Oui » mesure la zone cliquable, « Non » ou sans réponse ne mesure rien', () => {
  const releve = bouton();
  const [petit] = duCode(analyser(releve, true, { interactif: true }), 'C52');
  assert.ok(petit, 'les variants de 20 px donnent C52');
  assert.equal(petit.type, 'corriger');
  assert.deepEqual(petit.faits, { largeur: 20, hauteur: 20, seuil: 24 });
  assert.equal(petit.variants.length, 4);
  assert.deepEqual(duCode(analyser(releve, true, { interactif: false }), 'C52'), []);
  assert.deepEqual(duCode(analyser(releve, true), 'C52'), []);
  assert.deepEqual(duCode(analyser(releve, true, {}), 'C52'), []);
});

test('la structure UCM ne lit pas la déclaration : ses constats ne changent pas', () => {
  const releve = bouton({ texte: true });
  const declaration: FonctionDuComposant = { ...FOCUS, interactif: true, valeurDesactivee: 'inactif' };
  assert.deepEqual(analyser(releve, false, declaration), analyser(releve, false));
});

test('C50 : une variante du focus sans le calque choisi donne la carte « Le layer halo manque », une variante qui l’a ne donne rien', () => {
  const releve = bouton({ sansHalo: ['Etat=clavier, Taille=grand'] });
  const constats = analyser(releve, true, FOCUS);
  const [c50, ...autres] = duCode(constats, 'C50');
  assert.deepEqual(autres, []);
  assert.equal(c50.id, 'C50:sans-anneau');
  assert.equal(c50.type, 'corriger');
  assert.deepEqual(c50.variants, ['Etat=clavier, Taille=grand']);
  assert.equal(c50.faits.anneauDuFocus, 'halo');
  const phrase = phraseDeConstat(c50, contexteDePhrase);
  assert.ok(phrase, 'la phrase se rend');
  const texte = JSON.stringify([phrase.quoi, phrase.geste]);
  assert.match(texte, /manque dans cette variante/);
  assert.match(texte, /halo/);
  assert.match(texte, /Vous avez choisi halo comme anneau du focus de Bouton\./);
  assert.match(texte, /Ajoutez l’anneau à cette variante dans Figma/);
  assert.doesNotMatch(texte, /n’a pas d’anneau visible/);
});

test('C50 : « Aucun anneau », un anneau à choisir ou aucune valeur du focus ne jugent rien, et sans déclaration non plus', () => {
  const releve = bouton({ sansHalo: ['Etat=clavier, Taille=grand'] });
  assert.deepEqual(duCode(analyser(releve, true, { ...FOCUS, anneauDuFocus: null }), 'C50'), []);
  assert.deepEqual(duCode(analyser(releve, true, { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier' }), 'C50'), []);
  assert.deepEqual(duCode(analyser(releve, true, { proprieteDesEtats: 'Etat', anneauDuFocus: 'halo' }), 'C50'), []);
  assert.deepEqual(duCode(analyser(releve, true, { proprieteDesEtats: 'Etat', valeurDuFocus: null, anneauDuFocus: 'halo' }), 'C50'), []);
  assert.deepEqual(duCode(analyser(releve, true, { proprieteDesEtats: null }), 'C50'), []);
  assert.deepEqual(duCode(analyser(releve, true), 'C50'), []);
});

test('C50 : une valeur du focus que le composant n’a pas ne juge aucune variante', () => {
  assert.deepEqual(duCode(analyser(bouton(), true, { ...FOCUS, valeurDuFocus: 'inconnue' }), 'C50'), []);
});

test('C53 : les variantes désactivées choisies sortent du contraste et de C52, et C53 les nomme', () => {
  const releve = bouton({ texte: true });
  const declaration: FonctionDuComposant = { interactif: true, proprieteDesEtats: 'Etat', valeurDesactivee: 'inactif' };
  const sans = analyser(releve, true, { interactif: true });
  assert.deepEqual(duCode(sans, 'C53'), []);
  const avec = analyser(releve, true, declaration);
  const [c53, ...autres] = duCode(avec, 'C53');
  assert.deepEqual(autres, []);
  assert.equal(c53.type, 'info');
  assert.deepEqual(c53.variants, ['Etat=inactif, Taille=petit', 'Etat=inactif, Taille=grand']);
  assert.equal(c53.faits.variantsExclus, 2);
  assert.equal(c53.faits.ecriture, 'Etat=inactif');
  assert.match(JSON.stringify(phraseDInformation(c53, contexteDePhrase).quoi), /désactivées/);
  for (const code of ['C49', 'C52']) {
    const nomsSans = duCode(sans, code).flatMap((constat) => constat.variants);
    const nomsAvec = duCode(avec, code).flatMap((constat) => constat.variants);
    assert.ok(nomsSans.some((nom) => nom.includes('inactif')), `${code} mesure les variantes inactives sans déclaration`);
    assert.ok(nomsAvec.length > 0 && !nomsAvec.some((nom) => nom.includes('inactif')), `${code} ne mesure plus les variantes désactivées`);
  }
});

test('C53 : sans valeur désactivée, ou avec « Aucune », toutes les variantes se mesurent', () => {
  const releve = bouton({ texte: true });
  const reference = analyser(releve, true);
  assert.deepEqual(analyser(releve, true, { proprieteDesEtats: 'Etat' }), reference);
  assert.deepEqual(analyser(releve, true, { proprieteDesEtats: 'Etat', valeurDesactivee: null }), reference);
  assert.deepEqual(analyser(releve, true, { valeurDesactivee: 'inactif' }), reference);
});

test('fonctionAConfigurer : les propriétés de variante avec leurs valeurs, puis les calques du focus, propres au focus en premier', () => {
  const releve = bouton({ texte: true });
  assert.deepEqual(fonctionAConfigurer(releve, undefined), {
    proprietes: [{ nom: 'Etat', valeurs: ETATS }, { nom: 'Taille', valeurs: TAILLES }], calques: [], placees: [],
  });
  assert.deepEqual(fonctionAConfigurer(releve, { proprieteDesEtats: 'Etat' }).calques, []);
  assert.deepEqual(fonctionAConfigurer(releve, { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier' }).calques, ['halo', 'Bouton', 'contour']);
  assert.deepEqual(fonctionAConfigurer(releve, { proprieteDesEtats: 'Etat', valeurDuFocus: null }).calques, []);
  assert.deepEqual(fonctionAConfigurer(releve, { valeurDuFocus: 'clavier' }).calques, []);
});

test('C50 : hors UCM, le contraste de l’anneau déclaré se mesure, et seul lui', () => {
  const releve = bouton();
  const pale = (layer: LayerLu): LayerLu => ({ ...layer, strokeWeight: 2, peintures: [peinture('strokes', gris(0.95))] });
  const avecUnHaloPale: ReleveDeComposant = { ...releve, variants: releve.variants.map((v) => ({ ...v, layers: v.layers.map((layer) => (layer.nom === 'halo' || layer.nom === 'contour' ? pale(layer) : layer)) })) };
  const mesures = duCode(analyser(avecUnHaloPale, true, FOCUS), 'C50').filter((constat) => constat.id !== 'C50:sans-anneau');
  assert.ok(mesures.length > 0, 'le halo pâle déclaré anneau donne C50');
  assert.ok(mesures.every((constat) => constat.layers.every((id) => id.endsWith(':halo'))), 'le contour, non déclaré, ne se mesure pas');
  assert.deepEqual(duCode(analyser(avecUnHaloPale, true), 'C50'), [], 'sans déclaration, rien');
});
