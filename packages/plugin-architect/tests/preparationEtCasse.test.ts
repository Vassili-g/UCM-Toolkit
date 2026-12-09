/**
 * P2 (P27, 5.2) : la préparation reconnaît un composant et sa variable publiée quelle que soit la casse que le designer a écrite.
 * P31, 3.31 (B1) : les clés candidates d'un même chemin circulent du catalogue au retour, et la création refuse deux collections de référence de même rôle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, LayerLu, ReleveDeComposant, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { cheminComplet } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import type { PortDeRegles } from '../src/ecriture/journal';
import type { ApiDeLiaisons } from '../src/ecriture/liaisons';
import { creerLesVariables, type ApiDeVariables } from '../src/ecriture/variables';
import type { PluginMessage } from '../src/messages';
import { CLE_DES_PREPARATIONS, liaisonsDeLaPreparation, type PreparationRangee } from '../src/preparations';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { ecrituresDeFigma, traiterAvec as traiterLesCorrections } from '../src/sandbox/corrections';
import { clesAChargerPourLeJeu, traiterAvec, variablesPubliees, type Acces } from '../src/sandbox/preparation';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const variable = (cle: string, nom: string, collection: string): VariableDuCatalogue => ({ cle, nom, collection, type: 'COLOR', etat: 'non-chargee', distante: true });

const catalogue: CatalogueDeReference = {
  version: 1,
  library: { nom: 'UCM', cle: 'lib' },
  collections: [
    { cle: 'c-composants', nom: 'components', role: 'components', modes: [], etat: 'lue' },
    { cle: 'c-tailles', nom: 'layout', role: 'layout', modes: [], etat: 'lue' },
    { cle: 'c-couleurs', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
  ],
  variables: [
    variable('v-button', 'Button/color/background', 'c-composants'),
    variable('v-icon-button', 'IconButton/color/background', 'c-composants'),
    variable('v-text-field', 'Text Field/color/border', 'c-composants'),
    variable('v-badge', 'components/Badge/color/background', 'c-composants'),
    variable('v-taille', 'radius/md', 'c-tailles'),
    variable('v-couleur', 'danger/soft/surface/default', 'c-couleurs'),
  ],
};

const JEUX = [
  { jeu: 'Button', cle: 'v-button' },
  { jeu: 'Icon Button', cle: 'v-icon-button' },
  { jeu: 'Text Field', cle: 'v-text-field' },
  { jeu: 'Badge', cle: 'v-badge' },
] as const;

for (const { jeu, cle } of JEUX) {
  test(`P2 : la préparation de « ${jeu} » charge sa variable et les tailles, et aucune variable d’un autre composant`, () => {
    assert.deepEqual(clesAChargerPourLeJeu(catalogue, jeu), [cle, 'v-taille']);
  });
}

test('P2 : un jeu écrit autrement que ses variables charge les mêmes variables', () => {
  assert.deepEqual(clesAChargerPourLeJeu(catalogue, 'TEXT FIELD'), ['v-text-field', 'v-taille']);
  assert.deepEqual(clesAChargerPourLeJeu(catalogue, 'iconbutton'), ['v-icon-button', 'v-taille']);
  assert.deepEqual(clesAChargerPourLeJeu(catalogue, 'Inconnu'), ['v-taille']);
});

const layer: LayerLu = {
  id: 'l1', nom: 'l1', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 10, hauteur: 10 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } }],
  liaisons: [], valeursEnDur: [],
};
const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 'jeu-1', id: 'jeu-1', nom: 'Composant' }, proprietes: [],
  variants: [{ id: 'v1', nom: 'v1', valeurs: {}, modesEffectifs: {}, layers: [layer] }],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};
const preparation = (nom: string): PreparationRangee => ({
  id: 'prep-1', creeLe: '2026-10-23T10:00:00.000Z',
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu-1', nom: 'Composant' } },
  variables: [{ nom, type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default' }, layers: [{ id: 'l1', variant: 'v1', champ: 'fills', indice: 0 }] }],
  regles: [],
});

// La préparation écrit les chemins sous leur forme reconnue ; la library publie la casse du designer.
const CHEMINS = [
  { prepare: 'components/button/color/background', publie: 'Button/color/background', cle: 'v-button' },
  { prepare: 'components/icon-button/color/background', publie: 'IconButton/color/background', cle: 'v-icon-button' },
  { prepare: 'components/text-field/color/border', publie: 'Text Field/color/border', cle: 'v-text-field' },
  { prepare: 'components/badge/color/background', publie: 'components/Badge/color/background', cle: 'v-badge' },
] as const;

for (const { prepare, publie, cle } of CHEMINS) {
  test(`P2 : la liaison de « ${prepare} » trouve la variable publiée « ${publie} »`, () => {
    const collection = catalogue.collections[0];
    const publiees = new Map([[cheminComplet(publie, collection), cle]]);
    const rendu = liaisonsDeLaPreparation(preparation(prepare), releve, publiees);
    assert.deepEqual(rendu.enAttente, []);
    assert.deepEqual(rendu.corrections.map((correction) => [correction.sorte, correction.apres]), [['liaison', { cle, nom: prepare }]]);
  });
}

// Deux variables publiées de même forme : aucune n'est liée.
test('deux chemins publiés de même forme ne donnent aucune liaison et une entrée ambiguë', () => {
  const collection = catalogue.collections[0];
  const publiees = new Map([[cheminComplet('Button/color/background', collection), 'v-1'], [cheminComplet('button/Color/background', collection), 'v-2']]);
  const rendu = liaisonsDeLaPreparation(preparation('components/button/color/background'), releve, publiees);
  assert.deepEqual(rendu.corrections, []);
  assert.deepEqual(rendu.enAttente.map(({ variable, layer, ambigue }) => [variable, layer, ambigue]), [['components/button/color/background', 'l1', true]]);
});

test('un seul chemin publié de cette forme garde sa liaison, sans entrée ambiguë', () => {
  const collection = catalogue.collections[0];
  const publiees = new Map([[cheminComplet('Button/color/background', collection), 'v-1'], [cheminComplet('Button/color/border', collection), 'v-2']]);
  const rendu = liaisonsDeLaPreparation(preparation('components/button/color/background'), releve, publiees);
  assert.deepEqual(rendu.enAttente, []);
  assert.deepEqual(rendu.corrections.map((correction) => correction.apres.cle), ['v-1']);
});


// P31, 3.31 (B1)

/** Un contexte de sandbox : un `clientStorage` en mémoire (rempli par `initial`), un fichier déclaré UCM, les messages envoyés. */
function contexteDeTest(initial: [string, unknown][] = []): { contexte: Contexte; messages: PluginMessage[] } {
  const stockage = new Map<string, unknown>(initial);
  const messages: PluginMessage[] = [];
  const declaration = (espace: string, cle: string): string => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '');
  const figma = {
    clientStorage: { getAsync: async (cle: string) => stockage.get(cle), setAsync: async (cle: string, valeur: unknown) => { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: declaration },
  };
  return { contexte: { figma: figma as unknown as PluginAPI, envoyer: (message) => { messages.push(message); }, surveillerLeDocument() {} }, messages };
}

const deuxComposants = (ordre: 'direct' | 'inverse'): CatalogueDeReference => {
  const variables = [variable('k-a', 'Button/color/background', 'c-1'), variable('k-b', 'Button/color/background', 'c-2')];
  return {
    ...catalogue,
    collections: [
      ...catalogue.collections.filter((collection) => collection.role !== 'components'),
      { cle: 'c-1', nom: 'components', role: 'components', modes: [], etat: 'lue' },
      { cle: 'c-2', nom: 'Components 2', role: 'components', modes: [], etat: 'lue' },
    ],
    variables: ordre === 'direct' ? variables : variables.reverse(),
  };
};

test('P31 3.31 (3) : le catalogue, le message et le retour gardent les deux clés d’un même chemin, quel que soit leur ordre', async () => {
  for (const ordre of ['direct', 'inverse'] as const) {
    const publiees = variablesPubliees(deuxComposants(ordre));
    assert.deepEqual([...publiees], [['components/Button/color/background', ['k-a', 'k-b']]], `${ordre} : une entrée par chemin, deux clés rangées par clé`);

    // Le retour : aucune liaison, une entrée ambiguë qui nomme les deux clés.
    const rendu = liaisonsDeLaPreparation(preparation('components/button/color/background'), releve, publiees);
    assert.deepEqual(rendu.corrections, []);
    assert.deepEqual(rendu.enAttente.map(({ ambigue, cles }) => [ambigue, cles]), [[true, ['k-a', 'k-b']]]);

    // Le message : le sandbox rend ce que le retour a calculé.
    reinitialiserLAnalyse();
    const { contexte, messages } = contexteDeTest([[CLE_DES_PREPARATIONS, [preparation('components/button/color/background')]]]);
    const analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
    retenirLesCorrections(analyse, [], releve);
    const acces: Acces = {
      catalogue: async () => deuxComposants(ordre), publiees: async () => variablesPubliees(deuxComposants(ordre)),
      creer: async () => { throw new Error('hors sujet'); }, renommer: async () => ({ ecrites: [], sautees: [] }),
      fichier: () => ({ nom: 'Composants', cle: 'abc' }), identifiant: () => 'prep-1', maintenant: () => '2026-12-09T10:00:00.000Z',
    };
    await traiterAvec(acces)({ type: 'lier-preparation', analyse, preparation: 'prep-1' }, contexte);
    const liaisons = messages.filter((message) => message.type === 'liaisons-preparees').at(-1) as Extract<PluginMessage, { type: 'liaisons-preparees' }>;
    assert.equal(liaisons.refus, null);
    assert.deepEqual(liaisons.corrections, []);
    assert.deepEqual(liaisons.enAttente.map(({ ambigue, cles }) => [ambigue, cles]), [[true, ['k-a', 'k-b']]]);
  }
});

const THEME = 'C:1';
const LAYOUT = 'C:2';
const COMPOSANTS = 'C:3';
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const cibleLocale = (id: string, nom: string, collection: string, type = 'COLOR'): VariableDEcriture => ({ id, key: `k-${id}`, name: nom, valuesByMode: {}, collection, type });
const COLLECTIONS_LOCALES = [
  { id: THEME, name: 'theme', modes: ['light'] },
  { id: LAYOUT, name: 'layout', modes: ['default'] },
  { id: COMPOSANTS, name: 'components', modes: ['Light', 'Dark'] },
];
const FOND = 'components/alert/color/danger/soft/background';
const preparationDuFond = (): PreparationRangee => ({
  id: 'prep-1', creeLe: '2026-12-09T10:00:00.000Z', regles: [],
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu-1', nom: 'Alert' } },
  variables: [{ nom: FOND, type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }, layers: [{ id: 'l1', variant: 'jeu-v0', champ: 'fills', indice: 0 }] }],
});

function mondeDeCreation(options: { collections?: typeof COLLECTIONS_LOCALES; locales?: VariableDEcriture[] } = {}) {
  const a = atelierDEcriture({
    collections: options.collections ?? COLLECTIONS_LOCALES,
    locales: options.locales ?? [cibleLocale('V:1', 'danger/soft/surface/default', THEME)],
  });
  const donnees = new Map<string, string>();
  const stockage: PortDeRegles = {
    cles: () => [...donnees.keys()], lire: (cle) => donnees.get(cle) ?? '', ecrire: (cle, valeur) => { donnees.set(cle, valeur); }, effacer: (cle) => { donnees.delete(cle); },
  };
  let rang = 0;
  const creer = (prep = preparationDuFond()) => creerLesVariables(prep, { api: a.api as unknown as ApiDeVariables, stockage, heure: () => 'h', lot: () => `lot${rang++}` });
  return { a, creer, donnees };
}

test('P31 3.31 (4) : deux collections de référence de même rôle empêchent toute création, rien ne s’écrit', async () => {
  for (const [role, deuxieme] of [['theme', 'Theme'], ['layout', 'Layout']] as const) {
    const m = mondeDeCreation({ collections: [...COLLECTIONS_LOCALES, { id: 'C:9', name: deuxieme, modes: ['light'] }] });
    const rendu = await m.creer();
    assert.equal(rendu.refus, 'collections-en-double', role);
    assert.deepEqual([rendu.creees, rendu.remplacees, rendu.gardees], [0, 0, 0]);
    assert.deepEqual(m.a.journal.filter((ligne) => ligne.startsWith('creer:') || ligne === 'commitUndo' || ligne.startsWith('mode:')), [], role);
    assert.equal(m.donnees.size, 0, `${role} : aucun journal de structure`);
  }
});

test('P31 3.31 (4) : deux variables locales de même chemin font échouer la variable concernée, sans choisir la première', async () => {
  // `theme/danger/soft/surface/default` et `danger/soft/surface/default` se lisent comme le même chemin complet.
  const m = mondeDeCreation({ locales: [cibleLocale('V:1', 'danger/soft/surface/default', THEME), cibleLocale('V:2', 'theme/danger/soft/surface/default', THEME)] });
  const rendu = await m.creer();
  assert.equal(rendu.refus, null);
  assert.deepEqual(rendu.echecs, [{ nom: FOND, motif: 'cible-ambigue' }]);
  assert.deepEqual(m.a.journal.filter((ligne) => ligne.startsWith('creer:')), []);
});

test('P31 3.31 (5) : un choix exact dans un catalogue sans doublon traverse la création, le retour et Appliquer jusqu’à la variable créée', async () => {
  reinitialiserLAnalyse();
  // La library lue : le thème porte deux cibles voisines, seule `surface/default` est celle du fond.
  const library: CatalogueDeReference = {
    version: 1, library: { nom: 'UCM', cle: 'lib' },
    collections: [
      { cle: 'c-theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
      { cle: 'c-layout', nom: 'layout', role: 'layout', modes: [], etat: 'lue' },
      { cle: 'c-composants', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
    ],
    variables: ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin, rang) => ({
      cle: `t${rang}`, nom: `danger/soft/${fin}`, collection: 'c-theme', type: 'COLOR' as const, etat: 'presente' as const,
    })),
  };
  const fond: LayerLu = {
    id: 'l1', nom: 'container', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
    peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } }], liaisons: [], valeursEnDur: [],
  };
  const composant: ReleveDeComposant = {
    version: 1, jeu: { cle: 'jeu-1', id: 'jeu', nom: 'Alert' },
    proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
    variants: [{ id: 'jeu-v0', nom: 'Palette=danger, Style=soft', valeurs: { Palette: 'danger', Style: 'soft' }, modesEffectifs: {}, layers: [fond] }],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
  // Le fichier des tokens : la cible du fond et son voisin, sous des identifiants distincts de ceux de la library.
  const tokens = mondeDeCreation({ locales: [cibleLocale('V:1', 'danger/soft/surface/default', THEME), cibleLocale('V:2', 'danger/soft/surface/foreground', THEME)] });
  const { contexte, messages } = contexteDeTest();
  let analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
  retenirLesCorrections(analyse, [], composant);
  const publieesDuFichier = (): CatalogueDeReference => ({
    ...library,
    variables: [...library.variables, ...tokens.a.locales()
      .filter((locale) => (locale as unknown as { variableCollectionId: string }).variableCollectionId === COMPOSANTS)
      .map((locale) => ({ cle: (locale as unknown as { key: string }).key, nom: locale.name, collection: 'c-composants', type: 'COLOR' as const, etat: 'non-chargee' as const }))],
  });
  const acces: Acces = {
    catalogue: async () => library, publiees: async () => variablesPubliees(publieesDuFichier()),
    creer: (prep) => tokens.creer(prep),
    renommer: async () => ({ ecrites: [], sautees: [] }),
    fichier: () => ({ nom: 'Composants', cle: 'abc' }), identifiant: () => 'prep-1', maintenant: () => '2026-12-09T10:00:00.000Z',
  };
  const traiter = traiterAvec(acces);
  const dernier = <T extends PluginMessage['type']>(type: T) => messages.filter((message) => message.type === type).at(-1) as Extract<PluginMessage, { type: T }>;

  await traiter({ type: 'preparer', analyse, reponses: { 'dossier:soft': 'surface' }, ranger: true }, contexte);
  const rangee = dernier('preparations').preparations[0];
  assert.deepEqual(rangee.variables.map(({ nom, cibles }) => [nom, cibles]), [[FOND, { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }]]);

  await traiter({ type: 'creer-variables', preparation: rangee.id }, contexte);
  assert.deepEqual([dernier('variables-creees').refus, dernier('variables-creees').creees], [null, 1]);
  const creee = tokens.a.locales().find((locale) => locale.name === 'alert/color/danger/soft/background') as unknown as VariableDEcriture;
  assert.deepEqual(creee.valuesByMode, { [`${COMPOSANTS}:Light`]: alias('V:1'), [`${COMPOSANTS}:Dark`]: alias('V:1') }, 'la création vise la cible choisie, pas son voisin');

  // L'écriture périme l'analyse, et le designer rouvre le fichier des composants : une nouvelle analyse retient le même relevé.
  reinitialiserLAnalyse();
  analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
  retenirLesCorrections(analyse, [], composant);
  // Le fichier des composants : le calque du relevé, et la variable créée comme seule variable que la library publie.
  const composants = atelierDEcriture({ importables: [{ id: 'V:publiee', key: creee.key, name: creee.name }] });
  const variant = (composants.jeuDeVariants('jeu', ['Palette=danger, Style=soft']).children as Record<string, unknown>[])[0];
  const calque = composants.layer('l1', 'FRAME', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] }, variant);
  await traiter({ type: 'lier-preparation', analyse, preparation: rangee.id }, contexte);
  const liaisons = dernier('liaisons-preparees');
  assert.equal(liaisons.refus, null);
  assert.deepEqual(liaisons.corrections.map(({ cible, apres }) => [cible.layer, cible.champ, apres.cle, apres.nom]), [['l1', 'fills', creee.key, FOND]]);

  const ecritures = ecrituresDeFigma({ liaisons: composants.api as unknown as ApiDeLiaisons });
  await traiterLesCorrections(ecritures)({ type: 'appliquer-corrections', analyse, ids: liaisons.corrections.map(({ id }) => id) }, contexte);
  const bilan = dernier('corrections-appliquees');
  assert.deepEqual([bilan.ecrites, bilan.sautees], [1, []]);
  assert.deepEqual(composants.journal.filter((ligne) => ligne.startsWith('import:') || ligne.startsWith('peinture:')), [`import:${creee.key}`, `peinture:${creee.key}`]);
  assert.deepEqual(((calque.fills as Array<{ boundVariables: { color?: unknown } }>)[0]).boundVariables.color, alias('V:publiee'));
});
