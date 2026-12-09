/** Typographie et icônes d'un composant : un cas positif et un négatif par contrôle. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLaTypographie, controlerLaTypographieParEtapes,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index';
import { phraseDInformation } from '../src/controles/phrasesDesConstats';
import { aplatirLesMorceaux } from '../src/referentiel/carte';
import { frequencesDuChamp, valeurUnanimeHorsContribution } from '../src/controles/typographie';
import * as typographie from '../src/controles/typographie';

test('C67 : la règle modifiable propose l’exposition dans les quatre variants de Tuile', () => {
  const r = releve(['a', 'b', 'c', 'd'].map((id) => variant(id, [icone({ id: `icone-${id}`, instanceDe: { cle: 'icone', nom: 'Fleche', distante: false, pilotee: null, exposee: false, declareUnEchange: true } })])));
  const constats = typographie.adapterLesExpositionsIcones(r, controlerLaTypographie(r, catalogue), [{ iconName: 'icon', policy: 'modifiable' }]);
  const c = constats.find((c) => c.code === 'C67')!;
  assert.equal(c.type, 'corriger');
  assert.equal(c.limite, undefined);
  assert.equal(c.correction?.sorte, 'exposition-instance');
  assert.deepEqual(c.correction?.cible.layers, ['icone-a', 'icone-b', 'icone-c', 'icone-d']);
});

test('C67 : strict ne demande aucune exposition, sans règle l’information reste', () => {
  const r = releve([variant('a', [icone({ instanceDe: { cle: 'icone', nom: 'Icon', distante: false, pilotee: null, exposee: false, declareUnEchange: true } })])]);
  const constats = controlerLaTypographie(r, catalogue);
  assert.equal(typographie.adapterLesExpositionsIcones(r, constats, [{ iconName: 'icon', policy: 'strict' }]).filter((c) => c.code === 'C67').length, 0);
  assert.equal(typographie.adapterLesExpositionsIcones(r, constats, []).find((c) => c.code === 'C67')?.type, 'info');
});

test('C67 : une icône déjà exposée ne reçoit aucune correction', () => {
  const r = releve([variant('a', [icone({ instanceDe: { cle: 'icone', nom: 'Fleche', distante: false, pilotee: null, exposee: true, declareUnEchange: true } })])]);
  assert.equal(typographie.adapterLesExpositionsIcones(r, controlerLaTypographie(r, catalogue), [{ iconName: 'icon', policy: 'modifiable' }]).filter((c) => c.code === 'C67').length, 0);
});

const dims = { x: 0, y: 0, largeur: 20, hauteur: 20 };
const liaison = (champ: string, nom: string, collection: string): LiaisonLue =>
  ({ champ, porteur: 'x', variable: { id: nom, cle: `k:${nom}`, nom, collection, distante: false } });
/** Le token de premier plan du composant `x-alert` : celui que le fill d'une icône suit (Q-F6-1). */
const PREMIER_PLAN = 'x-alert/color/foreground';
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  variables: [{ cle: `k:${PREMIER_PLAN}`, nom: PREMIER_PLAN, collection: 'components', type: 'COLOR', etat: 'presente' }],
  collections: [
    { cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' },
    { cle: 'typography', nom: 'typography', role: 'typography', modes: [], etat: 'lue' },
    { cle: 'layout', nom: 'layout', role: 'layout', modes: [], etat: 'lue' },
    { cle: 'theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
    { cle: 'primitives', nom: 'primitives', role: 'primitives', modes: [], etat: 'lue' },
  ],
};
function texte(style: string | null, liaisons: LiaisonLue[] = []): LayerLu {
  return {
    id: `t${Math.random()}`, nom: 'message', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims,
    peintures: [], liaisons: [], valeursEnDur: [],
    texte: { style, plages: [{ debut: 0, fin: 3, fontSize: 14, fontWeight: 400, peintures: [], liaisons }] },
  };
}
function icone(over: Partial<LayerLu> = {}, liaisons: LiaisonLue[] = [liaison('fills', PREMIER_PLAN, 'components')]): LayerLu {
  return {
    id: `i${Math.random()}`, nom: 'icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims,
    peintures: [], liaisons, valeursEnDur: [], instanceDe: { cle: 'c', nom: 'Icon', distante: true, pilotee: null }, ...over,
  };
}
const variant = (nom: string, layers: LayerLu[]): VariantLu => ({ id: nom, nom, valeurs: { Severity: nom }, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[], proprietes: ReleveDeComposant['proprietes'] = []): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'x-alert' }, proprietes, variants,
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const code = (r: ReleveDeComposant, c: string, limite = false) =>
  controlerLaTypographie(r, catalogue).filter((x) => x.code === c && !!x.limite === limite);
const bien = (): LiaisonLue[] => [liaison('fontSize', 'body/small/font-size', 'typography')];

test('la typographie par étapes conserve les constats ordonnés et cède par layer', () => {
  const layers = Array.from({ length: 90 }, (_, i) => ({ ...texte(null), id: `t-${i}`, nom: `message-${i}` }));
  const r = releve([variant('a', layers)]);
  const calcul = controlerLaTypographieParEtapes(r, catalogue);
  let etapes = 0;
  let resultat = calcul.next();
  while (!resultat.done) { etapes += 1; resultat = calcul.next(); }
  assert.ok(etapes >= 90);
  assert.deepEqual(resultat.value, controlerLaTypographie(r, catalogue));
});

test('C64 : un texte sans style ni variables est signalé, un texte avec style passe', () => {
  const mauvais = code(releve([variant('a', [texte(null)])]), 'C64');
  assert.equal(mauvais[0].faits.motif, 'sans-style-ni-variables');
  assert.equal(code(releve([variant('a', [texte('Body/Small')])]), 'C64').length, 0);
  assert.equal(code(releve([variant('a', [texte(null, bien())])]), 'C64').length, 0);
});

test('C64 : un style différent de celui des autres variants unanimes est signalé, sans unanimité rien', () => {
  const trois = [variant('a', [texte('Body/Small')]), variant('b', [texte('Body/Small')]), variant('c', [texte('Body/Large')])];
  const c = code(releve(trois), 'C64');
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].variants, ['c']);
  assert.equal(c[0].faits.styleAttendu, 'Body/Small');
  assert.equal(c[0].faits.styleLu, 'Body/Large');
  const partages = [variant('a', [texte('Body/Small')]), variant('b', [texte('Body/Large')]), variant('c', [texte('Body/Medium')])];
  assert.equal(code(releve(partages), 'C64').length, 0);
});

/** Un variant à deux axes, dont `Size` (Small, Large) : l'axe de taille que C64 reconnaît. */
const enTaille = (taille: string, etat: string, layers: LayerLu[]): VariantLu =>
  ({ id: `${taille}-${etat}`, nom: `Size=${taille}, State=${etat}`, valeurs: { Size: taille, State: etat }, layers, modesEffectifs: {} });
const axeDeTaille: ReleveDeComposant['proprietes'] = [
  { nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' },
  { nom: 'State', type: 'VARIANT', valeurs: ['default', 'hover', 'pressed', 'disabled'], defaut: 'default' },
];

test('C64 : avec un axe de taille, les styles se comparent dans une même valeur de taille (Q-F6-2)', () => {
  const etats = ['default', 'hover', 'pressed', 'disabled'];
  const grandsDifferents = [
    ...etats.map((e) => enTaille('Small', e, [texte('Body/Small')])),
    ...etats.map((e) => enTaille('Large', e, [texte('Body/Large')])),
  ];
  assert.equal(code(releve(grandsDifferents, axeDeTaille), 'C64').length, 0, 'le style propre à une taille ne se signale pas');
  const unEcart = grandsDifferents.map((v, rang) => (rang === 5 ? enTaille('Large', 'hover', [texte('Body/Small')]) : v));
  const constats = code(releve(unEcart, axeDeTaille), 'C64');
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].variants, ['Size=Large, State=hover']);
  assert.equal(constats[0].faits.styleAttendu, 'Body/Large');
  // Sans axe de taille, la comparaison reste globale : deux styles voisins ne sont pas unanimes.
  const sansAxe = unEcart.map((v) => ({ ...v, valeurs: { State: v.valeurs.State } }));
  assert.equal(code(releve(sansAxe, axeDeTaille.slice(1)), 'C64').length, 0);
});

test('C64 : deux layers de même nom d’un variant se comparent chacun à son rang (N-44)', () => {
  const deux = (premier: string, second: string): LayerLu[] => [texte(premier), texte(second)];
  const permute = [variant('a', deux('Mono', 'Serif')), variant('b', deux('Mono', 'Serif')), variant('c', deux('Mono', 'Serif')), variant('d', deux('Serif', 'Mono'))];
  const constats = code(releve(permute), 'C64');
  assert.deepEqual(constats.map((c) => [c.faits.styleAttendu, c.faits.styleLu, c.variants]), [['Mono', 'Serif', ['d']], ['Serif', 'Mono', ['d']]]);
  const unanimes = [variant('a', deux('Mono', 'Serif')), variant('b', deux('Mono', 'Serif')), variant('c', deux('Mono', 'Serif'))];
  assert.equal(code(releve(unanimes), 'C64').length, 0);
});

test('C64 : un texte à plusieurs text styles reçoit l’information styles-mixtes, ni sans-style ni style-different (N-43)', () => {
  const mixte = texte(null);
  mixte.texte!.stylesMixtes = true;
  const r = releve([variant('a', [texte('Body/Small')]), variant('b', [texte('Body/Small')]), variant('c', [texte('Body/Small')]), variant('d', [mixte])]);
  const constats = code(r, 'C64');
  assert.equal(constats.length, 1);
  assert.equal(constats[0].type, 'info');
  assert.equal(constats[0].faits.motif, 'styles-mixtes');
  assert.deepEqual(constats[0].variants, ['d']);
  // Un texte sans style, mixte ou non, ne pèse pas sur l'unanimité des autres.
  const sansStyle = releve([variant('a', [texte('Body/Small')]), variant('b', [texte('Body/Small')]), variant('c', [texte('Body/Large')]), variant('d', [texte(null)])]);
  assert.deepEqual(code(sansStyle, 'C64').map((c) => c.faits.motif), ['style-different', 'sans-style-ni-variables']);
});

test('C65 : les huit champs de typographie se jugent comme la taille et la graisse (Q-F6-7)', () => {
  for (const champ of ['lineHeight', 'letterSpacing', 'fontFamily', 'fontStyle', 'paragraphSpacing', 'paragraphIndent']) {
    // La référence range la famille de police dans primitives : sa mauvaise collection est typography.
    const fautive = champ === 'fontFamily' ? 'typography' : 'primitives';
    const mauvais = code(releve([variant('a', [texte('S', [liaison(champ, 'dimension/14', fautive)])])]), 'C65');
    assert.deepEqual(mauvais.map((c) => [c.faits.motif, c.faits.champ]), [['mauvaise-collection', champ]], champ);
    const lie = (): LiaisonLue[] => [liaison(champ, 'body/small/x', champ === 'fontFamily' ? 'primitives' : 'typography')];
    const manque = code(releve([variant('a', [texte('S', lie())]), variant('b', [texte('S', lie())]), variant('c', [texte('S')])]), 'C65');
    assert.deepEqual(manque.map((c) => [c.faits.motif, c.faits.champ, c.variants]), [['sans-liaison-comme-les-autres', champ, ['c']]], champ);
  }
});

test('C65 : une taille liée à une autre collection est signalée, une liaison de typographie passe', () => {
  const mauvais = code(releve([variant('a', [texte('S', [liaison('fontSize', 'dimension/14', 'primitives')])])]), 'C65');
  assert.equal(mauvais[0].faits.collectionAttendue, 'typography');
  assert.equal(code(releve([variant('a', [texte('S', bien())])]), 'C65').length, 0);
});

test('C65 : une valeur sans liaison alors que les autres variants en ont une est signalée', () => {
  const r = releve([variant('a', [texte('S', bien())]), variant('b', [texte('S', bien())]), variant('c', [texte('S')])]);
  const c = code(r, 'C65');
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].variants, ['c']);
  assert.equal(code(releve([variant('a', [texte('S')]), variant('b', [texte('S')]), variant('c', [texte('S')])]), 'C65').length, 0);
});

test('C66 : une icône qui n\'est pas une instance d\'Icon est signalée, une instance d\'Icon passe', () => {
  const mauvais = code(releve([variant('a', [icone({ type: 'VECTOR', instanceDe: undefined })])]), 'C66');
  assert.ok(mauvais.some((c) => c.faits.motif === 'pas-une-instance'));
  assert.equal(code(releve([variant('a', [icone()])]), 'C66').length, 0);
});

test('C66 : une couleur hors des tokens de premier plan du composant est signalée, la taille ne se juge plus par une liaison', () => {
  const l = [liaison('width', 'sizing/md', 'layout'), liaison('fills', 'background/default', 'theme')];
  const c = code(releve([variant('a', [icone({}, l)])]), 'C66').map((x) => x.faits.motif);
  assert.deepEqual(c, ['couleur-hors-premier-plan']);
  assert.ok(code(releve([variant('a', [icone({}, [])])]), 'C66').some((x) => x.faits.motif === 'couleur-sans-variable'));
});

test('C67 : une icône pilotée par une propriété absente est signalée, sinon la limite est dite', () => {
  const pilotee = icone({ instanceDe: { cle: 'c', nom: 'Info', distante: true, pilotee: 'Icon' } });
  const absente = code(releve([variant('a', [pilotee])]), 'C67');
  assert.equal(absente[0].faits.motif, 'propriete-absente');
  assert.equal(absente[0].type, 'verifier');
  const declaree = releve([variant('a', [pilotee])], [{ nom: 'Icon', type: 'INSTANCE_SWAP', defaut: 'x' }]);
  assert.equal(code(declaree, 'C67').length, 0);
  const limite = code(declaree, 'C67', true);
  assert.equal(limite[0].type, 'info');
  assert.equal(limite[0].faits.cause, 'icones-permises-non-lues');
  assert.equal(code(releve([variant('a', [icone()])]), 'C67', true)[0].faits.cause, 'icone-non-pilotee');
});

const instanceDIcone = (faits: { exposee?: boolean; declareUnEchange?: boolean }): LayerLu =>
  icone({ instanceDe: { cle: 'c', nom: 'Icon', distante: false, pilotee: null, ...faits } });

test('C67 : une icône que l’hôte ne pilote pas mais que son composant échange, exposée sur l’hôte, ne reçoit aucun constat', () => {
  const rapport = releve([variant('a', [instanceDIcone({ exposee: true, declareUnEchange: true })])]);
  assert.deepEqual(code(rapport, 'C67'), []);
  assert.deepEqual(code(rapport, 'C67', true), []);
});

test('C67 : la même icône non exposée dit comment l’exposer, une seule fois par calque', () => {
  const rapport = releve([variant('a', [instanceDIcone({ exposee: false, declareUnEchange: true })]), variant('b', [instanceDIcone({ exposee: false, declareUnEchange: true })])]);
  const limites = code(rapport, 'C67', true);
  assert.equal(limites.length, 1);
  assert.equal(limites[0].type, 'info');
  assert.deepEqual(limites[0].faits, { calque: 'icon', cause: 'exposition-manquante' });
  assert.equal(limites[0].variants.length, 2);
  const phrase = aplatirLesMorceaux(phraseDInformation(limites[0], { composant: 'x-alert', variants: [], layers: new Map() }).quoi);
  assert.equal(phrase, 'Le choix de l’icône du layer icon n’est pas proposé sur les instances du composant. Dans Properties, cliquez sur « + », puis sur « Nested instances », et cochez icon.');
});

test('C67 : un variant exposé et un autre non gardent chacun leur cause', () => {
  const rapport = releve([variant('a', [instanceDIcone({ exposee: true, declareUnEchange: true })]), variant('b', [instanceDIcone({ exposee: false, declareUnEchange: true })])]);
  const limites = code(rapport, 'C67', true);
  assert.deepEqual(limites.map((c) => [c.faits.cause, c.variants]), [['exposition-manquante', ['b']]]);
});

test('C67 : sans exposition lue, ou sans propriété d’échange au composant, la cause reste « icone-non-pilotee »', () => {
  for (const faits of [{}, { declareUnEchange: true }, { exposee: false }, { exposee: true }, { exposee: false, declareUnEchange: false }, { exposee: true, declareUnEchange: false }]) {
    const limites = code(releve([variant('a', [instanceDIcone(faits)])]), 'C67', true);
    assert.deepEqual(limites.map((c) => c.faits.cause), ['icone-non-pilotee'], JSON.stringify(faits));
  }
});

test("D1, D29 : une instance d'IconButton ou un dessin seul, icônes probables, ne reçoivent ni C66 ni C67 ; Icon les reçoit", () => {
  const sansLiaison = (instanceDe: NonNullable<LayerLu['instanceDe']>) => icone({ instanceDe }, []);
  const bouton = sansLiaison({ cle: 'c', nom: 'IconButton', distante: true, pilotee: null });
  const rapport = releve([variant('a', [bouton])]);
  assert.deepEqual(code(rapport, 'C66'), []);
  assert.deepEqual(code(rapport, 'C67', true), []);
  const lib = releve([variant('a', [sansLiaison({ cle: 'c', nom: 'Icon', distante: true, pilotee: null })])]);
  assert.ok(code(lib, 'C66').length > 0);
  assert.ok(code(lib, 'C67', true).length > 0);
  // Un logo ou la pointe d'un Tooltip est un composant fait d'un seul tracé : le dessin seul est un indice, pas une preuve d'icône (D1).
  const dessin = releve([variant('a', [sansLiaison({ cle: 'c', nom: 'Logo', distante: true, pilotee: null, dessin: true })])]);
  assert.deepEqual(code(dessin, 'C66'), []);
  assert.deepEqual(code(dessin, 'C67', true), []);
  assert.deepEqual(code(dessin, 'C67'), []);
});

test('C65 : un texte ne se compare qu’aux textes de même identité, pas à tous ceux qui portent son nom (D16)', () => {
  const sous = (parent: string, liaisons: LiaisonLue[] = []): LayerLu => ({ ...texte('S', liaisons), id: `l-${parent}-${Math.random()}`, nom: 'Label', parent });
  const cadre = (id: string, nom: string): LayerLu => ({ ...icone({ nom, type: 'FRAME', instanceDe: undefined }, []), id, parent: 'r' });
  const racine: LayerLu = { ...cadre('r', 'Root'), parent: null };
  const entete = cadre('h', 'Header');
  const pied = cadre('f', 'Footer');
  const lie = (parent: string): LayerLu => sous(parent, bien());
  const de = (nom: string, layers: LayerLu[]): VariantLu => variant(nom, [racine, entete, pied, ...layers]);
  // Quatre variants lient leur Label sous Header ; le variant d a en plus un Label sans liaison sous Footer, qui n'a aucun homologue.
  const r = releve([de('a', [lie('h')]), de('b', [lie('h')]), de('c', [lie('h')]), de('d', [lie('h'), sous('f')])]);
  assert.deepEqual(code(r, 'C65'), [], 'le Label de Footer n’est comparé à aucun autre');
  // Garde : le Label délié sous Header reste signalé, avec la même majorité de variants.
  const delie = releve([de('a', [lie('h')]), de('b', [lie('h')]), de('c', [lie('h')]), de('d', [sous('h')])]);
  const c = code(delie, 'C65');
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].variants, ['d']);
  assert.equal(c[0].faits.motif, 'sans-liaison-comme-les-autres');
});

/* ---------- fréquences hors contribution courante (4.3) ---------- */

function draine<T>(calcul: Generator<void, T>): T {
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Règle d'avant les fréquences : les autres sources, une à une. */
function unanimeDeReference<V>(valeurs: V[], indice: number): V | undefined {
  const autres = valeurs.filter((_, i) => i !== indice);
  if (autres.length < 2) return undefined;
  const distinctes = new Set(autres);
  return distinctes.size === 1 ? [...distinctes][0] : undefined;
}

test('la valeur unanime hors contribution égale la recherche parmi les autres, absence, null et valeur', () => {
  const univers: (string | null)[] = [null, 'A', 'B'];
  const suites: (string | null)[][] = [[]];
  for (let longueur = 1; longueur <= 5; longueur += 1) {
    for (const suite of suites.filter((s) => s.length === longueur - 1)) for (const v of univers) suites.push([...suite, v]);
  }
  for (const valeurs of suites) {
    const frequences = draine(frequencesDuChamp(valeurs, (v) => v));
    for (let i = 0; i < valeurs.length; i += 1) {
      assert.deepEqual(valeurUnanimeHorsContribution(frequences, valeurs[i]), unanimeDeReference(valeurs, i), JSON.stringify([valeurs, i]));
    }
  }
  const nulle = draine(frequencesDuChamp([null, null, null], (v) => v));
  assert.equal(valeurUnanimeHorsContribution(nulle, null), null, 'null unanime reste une valeur');
  const deux = draine(frequencesDuChamp(['A', 'A'], (v) => v));
  assert.equal(valeurUnanimeHorsContribution(deux, 'A'), undefined, 'un seul autre ne suffit pas');
});

test('les fréquences écartent les sources non retenues et cèdent toutes les 256 sources', () => {
  const sources = Array.from({ length: 600 }, (_, i) => ({ i, pair: i % 2 === 0 }));
  const calcul = frequencesDuChamp(sources, (s) => s.pair, (s) => s.i < 500);
  let cessions = 0;
  let etape = calcul.next();
  while (!etape.done) { cessions += 1; etape = calcul.next(); }
  assert.equal(cessions, 2);
  assert.equal(etape.value.total, 500);
  assert.equal(etape.value.parValeur.get(true), 250);
});

function mesurer(taille: number): { styles: number; liaisons: number } {
  const compteurs = { styles: 0, liaisons: 0 };
  const layers = Array.from({ length: taille }, (_, i): LayerLu => {
    const l = texte(i === 0 ? 'Body/Large' : 'Body/Small');
    const style = l.texte!.style;
    Object.defineProperty(l.texte, 'style', { get() { compteurs.styles += 1; return style; } });
    const liaisons = l.liaisons;
    Object.defineProperty(l, 'liaisons', { get() { compteurs.liaisons += 1; return liaisons; } });
    return l;
  });
  const variants = layers.map((l, i) => variant(`v${i}`, [l]));
  const constats = controlerLaTypographie(releve(variants), catalogue);
  assert.deepEqual(constats.filter((c) => c.faits.motif === 'style-different').map((c) => c.variants), [['v0']]);
  return compteurs;
}

test('lire un champ des autres sources croît linéairement avec leur nombre', () => {
  const petit = mesurer(100);
  const grand = mesurer(400);
  assert.ok(grand.styles < 400 * 8, `lectures de style : ${grand.styles}`);
  assert.ok(grand.styles / petit.styles < 5, `style ${petit.styles} -> ${grand.styles}`);
  assert.ok(grand.liaisons < 400 * 32, `lectures de liaisons : ${grand.liaisons}`);
  assert.ok(grand.liaisons / petit.liaisons < 5, `liaisons ${petit.liaisons} -> ${grand.liaisons}`);
});

test('C64 et C65 : sources sans texte, styles null et exclusions comme avant, sur des dispositions tirées au hasard', () => {
  let graine = 7;
  const alea = (n: number) => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine % n; };
  for (let essai = 0; essai < 300; essai += 1) {
    const noms = ['message', 'titre'];
    const variants: VariantLu[] = [];
    const sources: { nom: string; variant: string; sansTexte: boolean; style: string | null; lie: { fontSize: boolean; fontWeight: boolean } }[] = [];
    for (let v = 0; v < 1 + alea(7); v += 1) {
      const layers: LayerLu[] = [];
      for (const nom of noms) {
        if (alea(4) === 0) continue;
        const sansTexte = alea(5) === 0;
        const style = [null, 'A', 'B'][alea(3)];
        const lie = { fontSize: alea(2) === 0, fontWeight: alea(2) === 0 };
        const l = texte(style, [
          ...(lie.fontSize ? [liaison('fontSize', 'body/size', 'typography')] : []),
          ...(lie.fontWeight ? [liaison('fontWeight', 'body/weight', 'typography')] : []),
        ]);
        l.nom = nom;
        if (sansTexte) delete l.texte;
        layers.push(l);
        sources.push({ nom, variant: `v${v}`, sansTexte, style, lie });
      }
      variants.push(variant(`v${v}`, layers));
    }
    const attendus: string[] = [];
    for (const s of sources) {
      const memeNom = sources.filter((o) => o.nom === s.nom && o !== s);
      if (!s.sansTexte) {
        // Un texte sans style ne vote pas ; sans variable, il reçoit seulement sans-style-ni-variables.
        const unanime = unanimeDeReference(memeNom.filter((o) => !o.sansTexte && o.style !== null).map((o) => o.style), -1);
        const sansStyleNiVariable = s.style === null && !s.lie.fontSize && !s.lie.fontWeight;
        if (unanime && s.style !== unanime && !sansStyleNiVariable) attendus.push(`C64:${s.nom}:style:${unanime}:${s.style ?? 'aucun'}|${s.variant}`);
      }
      for (const champ of ['fontSize', 'fontWeight'] as const) {
        if (!s.sansTexte && s.lie[champ]) continue;
        if (unanimeDeReference(memeNom.map((o) => (!o.sansTexte && o.lie[champ] ? 'liee' : null)), -1) === 'liee') {
          attendus.push(`C65:${s.nom}:${champ}:sans-liaison|${s.variant}`);
        }
      }
    }
    const obtenus = controlerLaTypographie(releve(variants), catalogue)
      .filter((c) => c.faits.motif === 'style-different' || c.faits.motif === 'sans-liaison-comme-les-autres')
      .flatMap((c) => c.variants.map((v) => `${c.id}|${v}`));
    assert.deepEqual(obtenus.sort(), attendus.sort(), `essai ${essai}`);
  }
});
