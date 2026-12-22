/**
 * P53, lot 2.1 : le mode Tokens range C96 (un champ de style lié à une variable absente des collections du fichier) dans Textes et
 * Ombres, montre une case par correction, et Appliquer relie le champ du style à la variable locale. Les styles, collections et
 * variables sont inventés ; le faux Figma est l'atelier d'écriture, avec des styles de texte et d'effet qui journalisent leurs écritures.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesStyles, type CatalogueDeReference, type Constat, type Correction, type LiaisonDeStyle, type StyleLocalLu } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { lireLesStylesLocaux, type PortDesStyles } from '../src/lectureDesStyles';
import type { PluginMessage } from '../src/messages';
import type { Contexte } from '../src/sandbox/contexte';
import { estDeStructure, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { carteDeStyleLie, partiesQuiChangent } from '../src/ui/structure/carte';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { atelierDEcriture, collectionFigma, variableFigma, type VariableDEcriture } from './figmaDeTest';
import { casesDeLignes } from './outils/casesDeLignes';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const MODE = 'C:typo:Defaut';

const NOM_DISTANT = 'typography/label/large/fontsize';
const NOM_LOCAL = 'typography/label/large/font-size';
const NOM_DU_FLOU = 'shadow/soft/blur';

/** Le catalogue que lit l'analyse : la collection `typography` et ses variables locales, dont la valeur par défaut est celle du mode Defaut. */
const catalogueDe = (variables: { cle: string; nom: string; valeur: number }[]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'C:typo', nom: 'typography', role: 'typography', modes: [{ id: MODE, nom: 'Defaut' }], modeParDefaut: MODE, etat: 'lue' }],
  variables: variables.map(({ cle, nom, valeur }) => ({ cle, nom, collection: 'C:typo', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { [MODE]: { valeur } } })),
});

const liee = (champ: string, nom: string, id: string): LiaisonDeStyle =>
  ({ champ, variable: { id, cle: `cle-${id}`, nom, collection: 'typography', type: 'FLOAT', distante: true } });

// ---------- Le rangement et les cases, sur des constats du kit ----------

const texteLie: StyleLocalLu = {
  sorte: 'texte', id: 'S:1', nom: 'Libelle/Grand', taille: 24, interligne: { unite: 'PIXELS', valeur: 30 }, espacement: { unite: 'PIXELS', valeur: 0.5 },
  liees: ['fontSize', 'lineHeight', 'letterSpacing'],
  liaisons: [
    liee('fontSize', 'typography/label/large/fontsize', 'a1'),
    liee('lineHeight', 'typography/label/large/lineheight', 'a2'),
    liee('letterSpacing', 'typography/label/large/spacing', 'a3'),
  ],
};
const ombreLiee: StyleLocalLu = {
  sorte: 'ombre', id: 'S:2', nom: 'Elevation/Douce',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0, a: 0.2 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['radius'], liaisons: [liee('radius', NOM_DU_FLOU, 'b1')] }],
};
/** Taille égale (24), interligne différent (28 contre 30), aucun espacement local ; le flou local vaut 8, comme le flou du style. */
const catalogueDesCartes = catalogueDe([
  { cle: 'k-taille', nom: 'typography/label/large/fontsize', valeur: 24 },
  { cle: 'k-interligne', nom: 'typography/label/large/lineheight', valeur: 28 },
  { cle: 'k-flou', nom: NOM_DU_FLOU, valeur: 8 },
]);
const constatsDeStyles = (architecture: 'ucm' | 'libre'): Constat[] =>
  controlerLesStyles({ styles: [texteLie, ombreLiee], catalogue: catalogueDesCartes, architecture }).filter(({ code }) => code === 'C96');
const correctionsDe = (constats: readonly Constat[]): Correction[] => constats.flatMap((constat) => (constat.correction ? [constat.correction] : []));

for (const architecture of ['ucm', 'libre'] as const) {
  test(`(1) en structure ${architecture === 'ucm' ? 'UCM' : 'libre'}, un C96 de texte se range dans Textes et un C96 d’ombre dans Ombres`, () => {
    const constats = constatsDeStyles(architecture);
    assert.equal(constats.length, 4);
    const categories = lireLesCategories({ nomenclature: null, constats, corrections: correctionsDe(constats), noms: SANS_NOMS, partielle: false });
    const nombre = (id: string) => categories.find((categorie) => categorie.id === id)?.nombre;
    assert.equal(nombre('textes'), 1, 'les trois champs du même style de texte se regroupent sous une carte');
    assert.equal(nombre('ombres'), 1);
    assert.deepEqual(categories.filter(({ id }) => id !== 'textes' && id !== 'ombres').map(({ nombre: n }) => n), Array(categories.length - 2).fill(0));
  });
}

function rendreLesCartes(constats: readonly Constat[]) {
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {} });
  rendu.poser(lireLesCorrections(correctionsDe(constats), SANS_NOMS, constats));
  return { hotes, rendu };
}

test('(2) une correction à valeurs égales arrive cochée, une à valeurs différentes décochée, une carte sans correction n’a aucune case', () => {
  const constats = constatsDeStyles('ucm');
  const [taille, interligne, espacement] = ['fontSize', 'lineHeight', 'letterSpacing'].map((champ) => constats.find(({ id }) => id === `C96:S:1:${champ}`)!);
  assert.equal(taille.faits.valeurs, 'egales');
  assert.equal(interligne.faits.valeurs, 'differentes');
  assert.equal(espacement.correction, undefined);
  const { hotes, rendu } = rendreLesCartes(constats);
  assert.deepEqual([...rendu.idsCoches()].sort(), [taille.id, 'C96:S:2:radius:1'].sort(), 'la taille et le flou, égaux, arrivent cochés');
  const cases = casesDeLignes(hotes.textes);
  assert.equal(cases.length, 2, 'deux corrections dans la carte du texte, l’espacement sans proposition n’a pas de case');
  assert.deepEqual(cases.map((caseACocher) => caseACocher.checked), [true, false]);
  assert.equal(casesDeLignes(hotes.ombres).length, 1);
  assert.equal(rendu.nombre(), 3, 'le pied commun compte les trois corrections');
  rendu.toutDecocher();
  assert.deepEqual(rendu.idsCoches(), []);
  rendu.toutCocher('textes');
  assert.deepEqual([...rendu.idsCoches()].sort(), [taille.id, interligne.id].sort(), '« Tout cocher » d’une catégorie compte ses lignes, pas la carte sans proposition');
});

test('la carte nomme le style, le champ, la variable liée et la variable proposée, avec leurs valeurs ou leur absence', () => {
  const constats = constatsDeStyles('ucm');
  const lecture = lireLesCorrections(correctionsDe(constats), SANS_NOMS, constats);
  assert.equal(lecture.styles.length, 2);
  const [texte] = lecture.styles;
  const carte = carteDeStyleLie(texte, { cochees: new Set(), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  const dit = JSON.stringify(carte);
  assert.match(dit, /Libelle \/ Grand/);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), '3 propriétés de ce style sont liées à des variables qui ne sont pas dans les collections du fichier.');
  assert.match(dit, /Taille/);
  assert.match(dit, /Même valeur\./);
  assert.match(dit, /24 px/);
  assert.match(dit, /28 px/);
  assert.match(dit, /Aucune variable locale de même nom\./);
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Reliez la propriété sans proposition à une variable locale, dans le panneau du style de Figma.');
});

test('dans une même collection, la ligne ne garde que la fin du nom qui change, et dit la provenance d’un nom identique', () => {
  assert.deepEqual(partiesQuiChangent({ nom: 'Display/Large/FontSize', collection: 'Typography' }, { nom: 'Display/Large/font-size', collection: 'Typography' }), { avant: 'FontSize', apres: 'font-size' });
  assert.deepEqual(partiesQuiChangent({ nom: 'FontFamily/base', collection: 'Primitives' }, { nom: 'FontFamily/base', collection: 'Primitives' }), { avant: 'FontFamily/base', apres: 'FontFamily/base' });
  assert.deepEqual(partiesQuiChangent({ nom: 'a/b', collection: 'x' }, { nom: 'a/b/c', collection: 'x' }), { avant: 'b', apres: 'b/c' });
  assert.equal(partiesQuiChangent({ nom: 'a/b', collection: 'x' }, { nom: 'a/b', collection: 'y' }), null);

  const champ = (id: string, nom: string, liee: string, proposee: string, collection = 'Typography') =>
    ({ id, nom, liee: { nom: liee, collection }, valeur: '96 px', candidats: 1, proposee: { nom: proposee, collection, egale: true } });
  const carte = carteDeStyleLie({
    sorte: 'styles', cle: 'C96:S:1', categorie: 'textes', style: 'Display/Large', estUneOmbre: false, type: 'corriger',
    champs: [champ('t', 'Taille', 'Display/Large/FontSize', 'Display/Large/font-size'), champ('f', 'Famille de police', 'FontFamily/base', 'FontFamily/base', 'Primitives')],
    lignes: [{ id: 't', cocheeParDefaut: true }, { id: 'f', cocheeParDefaut: true }],
  }, { cochees: new Set(), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'valeurs') return assert.fail('encart de valeurs attendu');
  const [taille, famille] = carte.encart.lignes;
  assert.equal(aplatirLesMorceaux(taille.avant), 'FontSize 96 px');
  assert.equal(aplatirLesMorceaux(taille.apres), 'font-size Même valeur.');
  assert.equal(aplatirLesMorceaux(famille.avant), 'FontFamily/base hors du fichier 96 px');
  assert.equal(aplatirLesMorceaux(famille.apres), 'FontFamily/base dans ce fichier Même valeur.');
});

// ---------- L'écriture, sur un faux Figma ----------

interface StyleDeTest { id: string; name: string; boundVariables?: Record<string, unknown>; effects?: Record<string, unknown>[]; [cle: string]: unknown }

/** Un fichier où le style de texte `S:1` lie la taille distante `V:old-size` et le style d'ombre `S:2` lie le flou distant `V:old-blur` de son premier effet. */
function monde({ libre = false, locales }: { libre?: boolean; locales?: VariableDEcriture[] } = {}) {
  const nomLocal = libre ? NOM_DISTANT : NOM_LOCAL;
  const a = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(!libre),
    locales: locales ?? [
      { id: 'V:size', key: 'k-size', name: nomLocal, collection: 'C:typo', type: 'FLOAT', scopes: [], valuesByMode: { [MODE]: 24 } },
      { id: 'V:blur', key: 'k-blur', name: NOM_DU_FLOU, collection: 'C:typo', type: 'FLOAT', scopes: [], valuesByMode: { [MODE]: 8 } },
    ],
    lisibles: [
      { id: 'V:old-size', key: 'cle-V:old-size', name: NOM_DISTANT, remote: true, type: 'FLOAT' },
      { id: 'V:old-blur', key: 'cle-V:old-blur', name: NOM_DU_FLOU, remote: true, type: 'FLOAT' },
    ],
    collections: [{ id: 'C:typo', name: 'typography', modes: ['Defaut'] }],
  });
  const ecritures: string[] = [];
  const texte: StyleDeTest = {
    id: 'S:1', name: 'Libelle/Grand', fontName: { family: 'Famille X', style: 'Bold' }, fontSize: 24, boundVariables: { fontSize: alias('V:old-size') },
    setBoundVariable(champ: string, variable: VariableDEcriture) {
      ecritures.push(`style:${champ}:${variable.key}`);
      this.boundVariables = { ...this.boundVariables, [champ]: alias(variable.id) };
    },
  };
  const second = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.4 }, offset: { x: 0, y: 8 }, radius: 16, spread: 0, boundVariables: {} };
  let effets: Record<string, unknown>[] = [
    { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 4 }, radius: 8, spread: 4, boundVariables: { radius: alias('V:old-blur') } },
    second,
  ];
  const ombre: StyleDeTest = { id: 'S:2', name: 'Elevation/Douce' };
  Object.defineProperty(ombre, 'effects', { enumerable: true, get: () => effets, set: (suivants: Record<string, unknown>[]) => { ecritures.push('effets'); effets = suivants; } });
  let styles = new Map<string, StyleDeTest>([[texte.id, texte], [ombre.id, ombre]]);
  const distantes = new Map([
    ['V:old-size', variableFigma('V:old-size', 'C:remote', NOM_DISTANT, 'FLOAT', {}, true)],
    ['V:old-blur', variableFigma('V:old-blur', 'C:remote', NOM_DU_FLOU, 'FLOAT', {}, true)],
    // Les variables locales se lisent aussi : une fois le style relié, la relecture les trouve dans le catalogue par leur clé.
    ['V:size', { ...variableFigma('V:size', 'C:typo', nomLocal, 'FLOAT', {}), key: 'k-size' }],
    ['V:blur', { ...variableFigma('V:blur', 'C:typo', NOM_DU_FLOU, 'FLOAT', {}), key: 'k-blur' }],
  ]);
  const portDesStyles = {
    getLocalTextStylesAsync: async () => [texte],
    getLocalEffectStylesAsync: async () => [ombre],
    variables: {
      getVariableByIdAsync: async (id: string) => distantes.get(id) ?? null,
      getVariableCollectionByIdAsync: async (id: string) => collectionFigma(id, 'typography', ['Defaut'], [], id === 'C:remote'),
    },
  } as unknown as PortDesStyles;
  const api = { ...a.api, getStyleByIdAsync: async (id: string) => styles.get(id) ?? null } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  const catalogue = catalogueDe([{ cle: 'k-size', nom: nomLocal, valeur: 24 }, { cle: 'k-blur', nom: NOM_DU_FLOU, valeur: 8 }]);
  const acces: Acces = {
    catalogue: async () => (libre ? null : catalogue),
    reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { api, stockage, nomsLus }),
    rangement: () => { throw new Error('aucun rangement attendu'); },
    horsUcm: () => libre,
    styles: () => lireLesStylesLocaux(portDesStyles),
    catalogueLibre: async () => catalogue,
  };
  const messages: PluginMessage[] = [];
  const contexte = { figma: {}, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const traiter = traiterAvec(acces);
  return {
    a, api, stockage, texte, ombre, second, ecritures, messages, effets: () => effets,
    supprimerLesStyles: () => { styles = new Map(); },
    async lire(demande: number) {
      oublierLaLectureGardee();
      await traiter({ type: 'lire-structure', demande }, contexte);
      const lue = messages.at(-1);
      assert.ok(lue?.type === 'structure');
      return lue.constats.filter(({ code }) => code === 'C96');
    },
    async appliquer(demande: number, ids: string[]) {
      await traiter({ type: 'appliquer-structure', demande, ids }, contexte);
      const rendu = messages.at(-1);
      assert.ok(rendu?.type === 'structure-appliquee');
      return rendu;
    },
  };
}

const liaisonDeLaTaille = (plus: Partial<Correction> = {}): Correction => ({
  id: 'C96:S:1:fontSize', sorte: 'liaison', cible: { style: 'S:1', champ: 'fontSize' }, avant: NOM_DISTANT,
  apres: { cle: 'k-size', nom: NOM_LOCAL, collection: 'typography' }, aRelire: { regle: 'C96', avant: 'V:old-size' }, ...plus,
});

for (const libre of [false, true]) {
  test(`(3) ${libre ? 'en structure libre' : 'en structure UCM'}, Appliquer relie la taille du style de texte à la variable locale, et la relecture ne rend plus de C96`, async () => {
    const m = monde({ libre });
    const [avant, ...autres] = (await m.lire(1)).filter(({ id }) => id === 'C96:S:1:fontSize');
    assert.equal(autres.length, 0);
    assert.equal(avant.correction?.apres.cle, 'k-size');
    const rendu = await m.appliquer(2, [avant.id]);
    assert.equal(rendu.ecrites, 1);
    assert.deepEqual(rendu.sautees, []);
    assert.deepEqual(m.ecritures, ['style:fontSize:k-size'], 'setBoundVariable est appelé une fois, sur la taille');
    assert.deepEqual(m.texte.boundVariables, { fontSize: alias('V:size') });
    assert.equal(m.a.journal.filter((ligne) => ligne === 'commitUndo').length, 1, 'un seul point d’annulation');
    assert.deepEqual((await m.lire(3)).filter(({ id }) => id === 'C96:S:1:fontSize'), []);
  });
}

test('(4) Appliquer sur une ombre lie le flou de l’effet visé, réécrit les effets et laisse les autres effets tels quels', async () => {
  const m = monde();
  const [constat] = (await m.lire(1)).filter(({ id }) => id === 'C96:S:2:radius:1');
  assert.deepEqual(constat.correction?.cible, { style: 'S:2', champ: 'radius', indice: 1 });
  const rendu = await m.appliquer(2, [constat.id]);
  assert.equal(rendu.ecrites, 1);
  assert.deepEqual(m.a.journal.filter((ligne) => ligne.startsWith('effet:')), ['effet:k-blur']);
  assert.deepEqual(m.ecritures, ['effets']);
  const [premier, second] = m.effets();
  assert.deepEqual(premier.boundVariables, { radius: alias('V:blur') });
  assert.equal(premier.spread, 4, 'l’ombre garde son spread');
  assert.equal(second, m.second, 'le second effet est le même objet');
  assert.deepEqual((await m.lire(3)).filter(({ id }) => id === 'C96:S:2:radius:1'), []);
});

test('(5) une liaison changée entre l’analyse et Appliquer saute la correction en objet-change, sans écrire', async () => {
  const m = monde();
  const [constat] = (await m.lire(1)).filter(({ id }) => id === 'C96:S:1:fontSize');
  m.texte.boundVariables = { fontSize: alias('V:autre') };
  const rendu = await m.appliquer(2, [constat.id]);
  assert.equal(rendu.ecrites, 0);
  assert.deepEqual(rendu.sautees, [{ id: constat.id, motif: 'objet-change' }]);
  assert.deepEqual(m.ecritures, []);
  assert.deepEqual(m.texte.boundVariables, { fontSize: alias('V:autre') });
});

test('(5) une ombre dont la liaison a changé saute aussi, sans réécrire les effets', async () => {
  const m = monde();
  const [constat] = (await m.lire(1)).filter(({ id }) => id === 'C96:S:2:radius:1');
  m.effets()[0].boundVariables = { radius: alias('V:autre') };
  const rendu = await m.appliquer(2, [constat.id]);
  assert.deepEqual(rendu.sautees, [{ id: constat.id, motif: 'objet-change' }]);
  assert.deepEqual(m.ecritures, []);
});

test('(6) un style supprimé saute la correction en objet-change', async () => {
  const m = monde();
  const [constat] = (await m.lire(1)).filter(({ id }) => id === 'C96:S:1:fontSize');
  m.supprimerLesStyles();
  const rendu = await m.appliquer(2, [constat.id]);
  assert.deepEqual(rendu.sautees, [{ id: constat.id, motif: 'objet-change' }]);
  assert.deepEqual(m.ecritures, []);
});

test('(6) une variable proposée absente, ou d’un autre type, saute la correction en objet-change', async () => {
  const absente = monde({ locales: [] });
  const sansVariable = await ecrireLaStructure([liaisonDeLaTaille()], { api: absente.api, stockage: absente.stockage });
  assert.deepEqual(sansVariable, { ecrites: [], sautees: [{ id: 'C96:S:1:fontSize', motif: 'objet-change' }], sansAnnulation: [] });
  const texte = monde({ locales: [{ id: 'V:size', key: 'k-size', name: NOM_LOCAL, collection: 'C:typo', type: 'STRING', scopes: [], valuesByMode: {} }] });
  const autreType = await ecrireLaStructure([liaisonDeLaTaille()], { api: texte.api, stockage: texte.stockage });
  assert.deepEqual(autreType.sautees, [{ id: 'C96:S:1:fontSize', motif: 'objet-change' }]);
  assert.deepEqual(texte.ecritures, []);
});

test('l’annulation du lot remet la variable liée avant dans le style', async () => {
  const m = monde();
  const ecrit = await ecrireLaStructure([liaisonDeLaTaille()], { api: m.api, stockage: m.stockage });
  assert.deepEqual(ecrit.ecrites, ['C96:S:1:fontSize']);
  assert.deepEqual(m.texte.boundVariables, { fontSize: alias('V:size') });
  const resultat = await annulerLeDernierLotDeStructure({ api: m.api, stockage: m.stockage });
  assert.equal(resultat.journal, 'lu');
  assert.deepEqual(resultat.sautees, []);
  assert.equal(resultat.defaites, 1);
  assert.deepEqual(m.texte.boundVariables, { fontSize: alias('V:old-size') });
});

test('Appliquer du mode Tokens retient la liaison d’un style, jamais celle d’un layer du mode Composant', () => {
  assert.equal(estDeStructure(liaisonDeLaTaille()), true);
  assert.equal(estDeStructure(liaisonDeLaTaille({ cible: { layer: '1:1', champ: 'fontSize' } })), false);
});

// ---------- La galerie ----------

test('l’état de galerie des styles liés à des variables absentes montre une correction cochée, une décochée et un champ sans proposition', () => {
  const { ETATS } = require('../galerie/etats.cjs') as { ETATS: { id: string; atteinte?: readonly { message?: PluginMessage }[] }[] };
  const etat = ETATS.find(({ id }) => id === 't-style-lie-perime');
  assert.ok(etat);
  const reponse = etat.atteinte?.find(({ message }) => message?.type === 'structure')?.message;
  assert.ok(reponse?.type === 'structure');
  assert.deepEqual(reponse.constats.map(({ id, faits }) => [id, faits.valeurs ?? null]), [
    ['C96:style:titre-lie:fontSize', 'egales'], ['C96:style:titre-lie:lineHeight', 'differentes'], ['C96:style:titre-lie:letterSpacing', null],
  ]);
  assert.deepEqual(reponse.corrections.map(({ id }) => id), ['C96:style:titre-lie:fontSize', 'C96:style:titre-lie:lineHeight']);
});
