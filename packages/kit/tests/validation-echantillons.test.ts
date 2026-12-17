/** Chaque adresse d'échantillon est jugée dans la vue de son propriétaire. */
import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error Le lecteur interne est du JavaScript sans déclaration.
import { cheminsRefusesDesEchantillonsDePieces, validerAdressesDEchantillons } from '../src/lecteurs/validation-echantillons.mjs';
// @ts-expect-error Les fabriques du banc sont du JavaScript sans déclaration.
import { boite, contratDeBase15 } from './banc/contrats-15.mjs';

function banc() {
  const contrat: any = contratDeBase15();
  contrat.pieces.Volet.props.label = { type: 'string' };
  contrat.variants[0].sample = 's';
  contrat.samples = { s: { pieces: [{ slotPath: ['volet'], args: { label: 'Texte' } }] } };
  const renvoi = contrat.variants[0].pieces[0];
  const index = { renvois: [{ renvoi, cle: 'Volet', proprietaire: contrat, vue: { structure: contrat.viewStructures.p } }], facade: () => contrat.pieces.Volet };
  return { contrat, index, ecart: contrat.samples.s.pieces[0] };
}

test('un écart TEXT vide est adressable', () => {
  const { contrat, index, ecart } = banc();
  ecart.args.label = '';
  assert.deepEqual(cheminsRefusesDesEchantillonsDePieces(contrat, index), []);
});

const mutations: Array<[string, (b: ReturnType<typeof banc>) => void, string]> = [
  ['liste étrangère', (b) => { b.contrat.samples.s.pieces = {}; }, 'samples.s.pieces'],
  ['entrée nulle', (b) => { b.contrat.samples.s.pieces = [null]; }, 'samples.s.pieces[0]'],
  ['pièce inconnue', (b) => { b.ecart.slotPath = ['absente']; }, 'samples.s.pieces[0].slotPath'],
  ['adresse répétée', (b) => { b.contrat.samples.s.pieces.push(structuredClone(b.ecart)); }, 'samples.s.pieces[1].slotPath'],
  ['écart vide', (b) => { delete b.ecart.args; }, 'samples.s.pieces[0]'],
  ['args étranger', (b) => { b.ecart.args = []; }, 'samples.s.pieces[0].args'],
  ['prop inconnue', (b) => { b.ecart.args = { absente: 'Texte' }; }, 'samples.s.pieces[0].args.absente'],
  ['valeur numérique', (b) => { b.ecart.args.label = 0; }, 'samples.s.pieces[0].args.label'],
  ['prop booléenne', (b) => { b.ecart.args = { visible: 'false' }; }, 'samples.s.pieces[0].args.visible'],
  ['prop exposée', (b) => { b.contrat.props.label = { type: 'string', source: { slotPath: ['volet'], prop: 'label' } }; }, 'samples.s.pieces[0].args.label'],
  ['text étranger', (b) => { b.ecart.text = {}; }, 'samples.s.pieces[0].text'],
  ['texte nul', (b) => { b.ecart.text = [null]; }, 'samples.s.pieces[0].text[0]'],
  ['valeur de texte étrangère', (b) => { b.ecart.text = [{ slotPath: ['texte'], value: false }]; }, 'samples.s.pieces[0].text[0].value'],
  ['chemin de texte étranger', (b) => { b.ecart.text = [{ slotPath: 'texte', value: '' }]; }, 'samples.s.pieces[0].text[0].slotPath'],
  ['texte hors de la vue', (b) => { b.ecart.text = [{ slotPath: ['absent'], value: '' }]; }, 'samples.s.pieces[0].text[0].slotPath'],
  ['composes étranger', (b) => { b.ecart.composes = {}; }, 'samples.s.pieces[0].composes'],
  ['dépendance nulle', (b) => { b.ecart.composes = [null]; }, 'samples.s.pieces[0].composes[0]'],
  ['chemin de dépendance étranger', (b) => { b.ecart.composes = [{ slotPath: 2 }]; }, 'samples.s.pieces[0].composes[0].slotPath'],
  ['dépendance hors de la vue', (b) => { b.ecart.composes = [{ slotPath: ['absent'] }]; }, 'samples.s.pieces[0].composes[0].slotPath'],
  ['pièce imbriquée inconnue', (b) => { b.ecart.pieces = [{ slotPath: ['absente'], args: { label: '' } }]; }, 'samples.s.pieces[0].pieces[0].slotPath'],
];

for (const [nom, muter, attendu] of mutations) {
  test(`refus d’un échantillon de pièce, ${nom}`, () => {
    const b = banc();
    assert.deepEqual(cheminsRefusesDesEchantillonsDePieces(b.contrat, b.index), []);
    muter(b);
    assert.ok(cheminsRefusesDesEchantillonsDePieces(b.contrat, b.index).includes(attendu));
  });
}

function graphe() {
  const { contrat } = banc();
  delete contrat.samples.s.pieces;
  contrat.viewStructures.h = boite([{ slot: 'signe', composes: 'Signe' }, { slot: 'label' }]);
  contrat.viewComposes = { c: [{ component: 'Signe', figmaLayer: 'Signe' }] };
  contrat.variantViews.h.composes = 'c';
  contrat.samples.s = { composes: [{ component: 'Signe', figmaLayer: 'Signe', slotPath: ['signe'], args: { choix: 'a' } }], text: [{ slotPath: ['label'], value: '' }] };
  const dependance: any = { props: { choix: { type: 'enum', values: ['a'] }, voir: { type: 'boolean' }, libre: { type: 'slot' } }, icons: { lune: { figmaName: 'Lune' } }, composes: [] };
  return { contrat, dependance, instance: contrat.samples.s.composes[0] };
}

function messages(b: ReturnType<typeof graphe>): string[] {
  const erreurs: string[] = [];
  validerAdressesDEchantillons([{ chemin: 'Hublot', contrat: b.contrat }], new Map([['Signe', [{ contrat: b.dependance }]]]), (_: string, message: string) => erreurs.push(message));
  return erreurs;
}

const mutationsDuGraphe: Array<[string, (b: ReturnType<typeof graphe>) => void]> = [
  ['prop inconnue', (b) => { b.instance.args = { absente: '' }; }],
  ['slot en args', (b) => { b.instance.args = { libre: '' }; }],
  ['booléen vers enum', (b) => { b.instance.args.choix = true; }],
  ['texte vers booléen', (b) => { b.instance.args = { voir: 'true' }; }],
  ['enum hors domaine', (b) => { b.instance.args.choix = 'b'; }],
  ['remplacement inconnu', (b) => { b.instance.swaps = [{ masterPath: ['Absente'], component: 'Etoile' }]; }],
  ['remplacement ambigu', (b) => { b.instance.swaps = [{ masterPath: ['Lune'], component: 'Etoile' }]; b.dependance.icons.bis = { figmaName: 'Lune' }; }],
  ['dépendance imbriquée absente', (b) => { b.instance.composes = [{ component: 'Perle', figmaLayer: 'Perle' }]; }],
  ['dépendance imbriquée répétée', (b) => { b.dependance.composes = [{ component: 'Perle', figmaLayer: 'Perle' }]; b.instance.composes = [...b.dependance.composes, ...b.dependance.composes]; }],
  ['racine inconnue', (b) => { b.instance.figmaLayer = 'Autre'; }],
  ['slot absent', (b) => { b.instance.slotPath = ['absent']; }],
  ['slot ambigu', (b) => { b.contrat.viewStructures.h.children.push({ slot: 'signe', composes: 'Signe' }); }],
  ['slot d’un autre composant', (b) => { b.contrat.viewStructures.h.children[0].composes = 'Autre'; }],
  ['texte sans slot', (b) => { b.contrat.samples.s.text[0].slotPath = ['absent']; }],
];

for (const [nom, muter] of mutationsDuGraphe) {
  test(`refus d’une adresse du graphe, ${nom}`, () => {
    const b = graphe();
    assert.deepEqual(messages(b), []);
    muter(b);
    assert.ok(messages(b).length > 0);
  });
}

// Le dernier segment d'un `masterPath` est le nom d'un calque du maître de la dépendance. `figmaName` nomme le glyphe que l'icône affiche
// (F21) : la jointure passe par le calque du slot que `icons.<clé>.slot` désigne dans la vue de la dépendance.
function grapheAvecUnCalqueDeGlyphe() {
  const b = graphe();
  b.dependance.structure = boite([{ slot: 'icon', figmaLayer: 'glyph' }, { slot: 'label', figmaLayer: 'label' }]);
  b.dependance.icons = { glyph: { policy: 'modifiable', figmaName: 'Lune', slot: 'icon' } };
  b.instance.swaps = [{ masterPath: ['glyph'], component: 'Lune' }];
  return b;
}

test('un remplacement se joint au calque du slot de l’icône, non à son glyphe', () => {
  const b = grapheAvecUnCalqueDeGlyphe();
  assert.deepEqual(messages(b), []);
});

test('un remplacement qui cite le glyphe au lieu du calque ne joint aucune icône', () => {
  const b = grapheAvecUnCalqueDeGlyphe();
  b.instance.swaps = [{ masterPath: ['Lune'], component: 'Lune' }];
  assert.equal(messages(b).length, 1);
  assert.match(messages(b)[0], /ne joint aucune icône/);
});

test('les définitions par glyphe d’un même calque comptent pour une seule icône', () => {
  const b = grapheAvecUnCalqueDeGlyphe();
  b.dependance.icons = {
    lune: { policy: 'modifiable', figmaName: 'Lune', slot: 'icon', variants: [{ forme: 'a' }] },
    etoile: { policy: 'modifiable', figmaName: 'Etoile', slot: 'icon', variants: [{ forme: 'b' }] },
  };
  assert.deepEqual(messages(b), []);
});

test('deux calques distincts qui portent le même nom de glyphe restent deux icônes pour un même remplacement', () => {
  const b = grapheAvecUnCalqueDeGlyphe();
  b.dependance.structure = boite([{ slot: 'gauche', figmaLayer: 'glyph' }, { slot: 'droite', figmaLayer: 'glyph' }]);
  b.dependance.icons = {
    gauche: { policy: 'modifiable', figmaName: 'Lune', slot: 'gauche' },
    droite: { policy: 'modifiable', figmaName: 'Lune', slot: 'droite' },
  };
  assert.match(messages(b)[0] ?? '', /joint 2 icônes/);
});

test('le texte d’une variante de pièce se juge dans la vue de cette pièce', () => {
  const b = graphe();
  b.contrat.pieces.Volet.variants[0].sample = 'piece';
  b.contrat.samples.piece = { text: [{ slotPath: ['texte'], value: '' }] };
  assert.deepEqual(messages(b), []);
  b.contrat.samples.piece.text[0].slotPath = ['absent'];
  assert.equal(messages(b).length, 1);
});

test('la 14.0 ne lit pas une extension pieces comme des propriétaires', () => {
  const b = graphe();
  b.contrat.meta.contractVersion = '14.0';
  b.contrat.pieces.Volet.variants[0].sample = 'piece';
  b.contrat.samples.piece = { text: [{ slotPath: ['absent'], value: '' }] };
  assert.deepEqual(messages(b), []);
});

test('les dépendances d’une variante de pièce se jugent dans sa propre vue', () => {
  const b = graphe();
  b.contrat.pieces.Volet.variants[0].sample = 'piece';
  b.contrat.viewStructures.p.children.push({ slot: 'signe', composes: 'Signe' });
  b.contrat.variantViews.p.composes = 'c';
  b.contrat.samples.piece = { composes: [structuredClone(b.instance)] };
  assert.deepEqual(messages(b), []);
  b.contrat.samples.piece.composes[0].slotPath = ['texte'];
  assert.equal(messages(b).length, 1);
});

test('une dépendance dans un écart de pièce garde la validation de ses args', () => {
  const b = graphe();
  b.contrat.viewStructures.h.children.push({ slot: 'volet', piece: 'Volet' });
  b.contrat.viewStructures.p.children.push({ slot: 'signe', composes: 'Signe' });
  b.contrat.samples.s.pieces = [{ slotPath: ['volet'], composes: [structuredClone(b.instance)] }];
  assert.deepEqual(messages(b), []);
  b.contrat.samples.s.pieces[0].composes[0].args.choix = 'hors-domaine';
  assert.equal(messages(b).length, 1);
});

test('les messages suivent l’ordre des échantillons du catalogue', () => {
  const b = graphe();
  b.instance.args = { premiere: '' };
  b.contrat.samples.second = { composes: [{ ...structuredClone(b.instance), args: { seconde: '' } }] };
  const erreurs = messages(b);
  assert.equal(erreurs.length, 2);
  assert.match(erreurs[0], /premiere/);
  assert.match(erreurs[1], /seconde/);
});
