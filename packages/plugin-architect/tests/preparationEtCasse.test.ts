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
    const publiees = new Map([[cheminComplet(publie, collection), [cle]]]);
    const rendu = liaisonsDeLaPreparation(preparation(prepare), releve, publiees);
    assert.deepEqual(rendu.enAttente, []);
    assert.deepEqual(rendu.corrections.map((correction) => [correction.sorte, correction.apres]), [['liaison', { cle, nom: cheminComplet(publie, collection) }]]);
  });
}

// Deux variables publiées de même forme : aucune n'est liée.
test('deux chemins publiés de même forme ne donnent aucune liaison et une entrée ambiguë', () => {
  const collection = catalogue.collections[0];
  const publiees = new Map([[cheminComplet('Button/color/background', collection), ['v-1']], [cheminComplet('button/Color/background', collection), ['v-2']]]);
  const rendu = liaisonsDeLaPreparation(preparation('components/button/color/background'), releve, publiees);
  assert.deepEqual(rendu.corrections, []);
  assert.deepEqual(rendu.enAttente.map(({ variable, layer, ambigue }) => [variable, layer, ambigue]), [['components/button/color/background', 'l1', true]]);
});

test('un seul chemin publié de cette forme garde sa liaison, sans entrée ambiguë', () => {
  const collection = catalogue.collections[0];
  const publiees = new Map([[cheminComplet('Button/color/background', collection), ['v-1']], [cheminComplet('Button/color/border', collection), ['v-2']]]);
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

/** Le fichier des tokens et la library lue pour un composant Alert à un seul variant : le thème de la library porte `nomsDuTheme`, le fichier des tokens `locales`. */
interface MondeDeLEcriture {
  readonly nomsDuTheme: readonly string[];
  readonly locales: VariableDEcriture[];
  readonly reponses?: Readonly<Record<string, string>>;
}

const NOMS_DU_THEME = ['danger/soft/surface/default', 'danger/soft/surface/foreground', 'danger/soft/surface/border', 'danger/soft/solid/default'];

/** La library lue, dont la variable `t<rang>` porte le nom de même rang. */
const libraryDuTheme = (noms: readonly string[]): CatalogueDeReference => ({
  version: 1, library: { nom: 'UCM', cle: 'lib' },
  collections: [
    { cle: 'c-theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
    { cle: 'c-layout', nom: 'layout', role: 'layout', modes: [], etat: 'lue' },
    { cle: 'c-composants', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
  ],
  variables: noms.map((nom, rang) => ({ cle: `t${rang}`, nom, collection: 'c-theme', type: 'COLOR' as const, etat: 'presente' as const })),
});

const calqueDeLAlert: LayerLu = {
  id: 'l1', nom: 'container', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } }], liaisons: [], valeursEnDur: [],
};
const releveDeLAlert: ReleveDeComposant = {
  version: 1, jeu: { cle: 'jeu-1', id: 'jeu', nom: 'Alert' },
  proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
  variants: [{ id: 'jeu-v0', nom: 'Palette=danger, Style=soft', valeurs: { Palette: 'danger', Style: 'soft' }, modesEffectifs: {}, layers: [calqueDeLAlert] }],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

/**
 * Préparer, ranger, créer dans le fichier des tokens, relire la préparation dans le fichier des composants, puis appliquer, avec les vraies
 * fonctions et des ports Figma doublés : le parcours de P31 3.31 (5) et 3.32 (4).
 */
async function parcourirLaPreparation({ nomsDuTheme, locales, reponses = {} }: MondeDeLEcriture) {
  reinitialiserLAnalyse();
  const library = libraryDuTheme(nomsDuTheme);
  // Le fichier des tokens : ses identifiants ne sont pas ceux de la library.
  const tokens = mondeDeCreation({ locales });
  const { contexte, messages } = contexteDeTest();
  let analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
  retenirLesCorrections(analyse, [], releveDeLAlert);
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

  await traiter({ type: 'preparer', analyse, reponses: { 'dossier:soft': 'surface', ...reponses }, ranger: true }, contexte);
  const plan = dernier('plan-de-preparation');
  const rangee = messages.some((message) => message.type === 'preparations') ? dernier('preparations').preparations[0] : undefined;
  if (!rangee) return { plan, rangee, tokens, dernier };

  await traiter({ type: 'creer-variables', preparation: rangee.id }, contexte);
  const creee = tokens.a.locales().find((locale) => locale.name === 'alert/color/danger/soft/background') as unknown as VariableDEcriture;

  // L'écriture périme l'analyse, et le designer rouvre le fichier des composants : une nouvelle analyse retient le même relevé.
  reinitialiserLAnalyse();
  analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
  retenirLesCorrections(analyse, [], releveDeLAlert);
  // Le fichier des composants : le calque du relevé, et la variable créée comme seule variable que la library publie.
  const composants = atelierDEcriture({ importables: [{ id: 'V:publiee', key: creee.key, name: creee.name }] });
  const variant = (composants.jeuDeVariants('jeu', ['Palette=danger, Style=soft']).children as Record<string, unknown>[])[0];
  const calque = composants.layer('l1', 'FRAME', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] }, variant);
  await traiter({ type: 'lier-preparation', analyse, preparation: rangee.id }, contexte);
  const liaisons = dernier('liaisons-preparees');
  const ecritures = ecrituresDeFigma({ liaisons: composants.api as unknown as ApiDeLiaisons });
  await traiterLesCorrections(ecritures)({ type: 'appliquer-corrections', analyse, ids: liaisons.corrections.map(({ id }) => id) }, contexte);
  return { plan, rangee, tokens, dernier, creee, composants, calque, liaisons, bilan: dernier('corrections-appliquees') };
}

test('P31 3.31 (5) : un choix exact dans un catalogue sans doublon traverse la création, le retour et Appliquer jusqu’à la variable créée', async () => {
  const locales = [cibleLocale('V:1', 'danger/soft/surface/default', THEME), cibleLocale('V:2', 'danger/soft/surface/foreground', THEME)];
  const parcours = await parcourirLaPreparation({ nomsDuTheme: NOMS_DU_THEME, locales });
  const { rangee, tokens, dernier, creee, composants, calque, liaisons, bilan } = parcours;
  assert.deepEqual(rangee!.variables.map(({ nom, cibles }) => [nom, cibles]), [[FOND, { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }]]);
  assert.deepEqual([dernier('variables-creees').refus, dernier('variables-creees').creees], [null, 1]);
  assert.deepEqual(creee!.valuesByMode, { [`${COMPOSANTS}:Light`]: alias('V:1'), [`${COMPOSANTS}:Dark`]: alias('V:1') }, 'la création vise la cible choisie, pas son voisin');
  assert.equal(liaisons!.refus, null);
  assert.deepEqual(liaisons!.corrections.map(({ cible, apres }) => [cible.layer, cible.champ, apres.cle, apres.nom]), [['l1', 'fills', creee!.key, FOND]]);
  assert.deepEqual([bilan!.ecrites, bilan!.sautees], [1, []]);
  assert.deepEqual(composants!.journal.filter((ligne) => ligne.startsWith('import:') || ligne.startsWith('peinture:')), [`import:${creee!.key}`, `peinture:${creee!.key}`]);
  assert.deepEqual(((calque!.fills as Array<{ boundVariables: { color?: unknown } }>)[0]).boundVariables.color, alias('V:publiee'));
  assert.equal(tokens.a.locales().length, 3);
});

// P31, 3.32 (B2) : la recherche se fait sans casse, la clé et le nom réel retenus restent jusqu'à l'écriture.
const MAJUSCULES = 'danger/soft/surface/default'.split('/').map((segment) => `${segment[0].toUpperCase()}${segment.slice(1)}`).join('/');

test('P31 3.32 (4) : une réponse par clé traverse Créer, le retour et Appliquer sous le nom réel de la variable choisie', async () => {
  // La library et le fichier des tokens portent deux variables que la casse seule distingue.
  const locales = () => [cibleLocale('V:1', 'danger/soft/surface/default', THEME), cibleLocale('V:3', MAJUSCULES, THEME)];
  const nomsDuTheme = [...NOMS_DU_THEME, MAJUSCULES];
  const sansReponse = await parcourirLaPreparation({ nomsDuTheme, locales: locales() });
  assert.equal(sansReponse.rangee, undefined, 'deux clés pour une forme : rien n’est rangé tant que le designer n’a pas choisi');
  assert.deepEqual(sansReponse.plan.plan?.questions.find(({ id }) => id === `cible:${FOND}`)?.candidats,
    [{ cle: 't4', collection: 'theme', nom: `theme/${MAJUSCULES}` }, { cle: 't0', collection: 'theme', nom: 'theme/danger/soft/surface/default' }]);

  const { rangee, creee, liaisons, bilan, composants, calque, dernier } = await parcourirLaPreparation({ nomsDuTheme, locales: locales(), reponses: { [`cible:${FOND}`]: 't4' } });
  assert.deepEqual(rangee!.variables.map(({ nom, cibles }) => [nom, cibles]), [[FOND, { Light: `theme/${MAJUSCULES}`, Dark: `theme/${MAJUSCULES}` }]], 'le plan range le nom réel de la variable choisie');
  assert.deepEqual([dernier('variables-creees').refus, dernier('variables-creees').creees], [null, 1]);
  assert.deepEqual(creee!.valuesByMode, { [`${COMPOSANTS}:Light`]: alias('V:3'), [`${COMPOSANTS}:Dark`]: alias('V:3') }, 'la création vise la variable écrite en capitales, pas sa jumelle');
  assert.deepEqual(liaisons!.corrections.map(({ apres }) => [apres.cle, apres.nom]), [[creee!.key, FOND]]);
  assert.deepEqual([bilan!.ecrites, bilan!.sautees], [1, []]);
  assert.deepEqual(((calque!.fills as Array<{ boundVariables: { color?: unknown } }>)[0]).boundVariables.color, alias('V:publiee'));
  assert.deepEqual(composants!.journal.filter((ligne) => ligne.startsWith('import:')), [`import:${creee!.key}`]);
});

test('P31 3.32 (5) : une cible renommée entre le plan et Créer fait sauter la création, sans variable écrite', async () => {
  const prep = preparationDuFond();
  const cibles = { Light: `theme/${MAJUSCULES}`, Dark: `theme/${MAJUSCULES}` };
  const planifiee: PreparationRangee = { ...prep, variables: [{ ...prep.variables[0], cibles }] };
  // Le fichier porte encore la variable, sous le nom que le plan a lu : elle est liée.
  const intacte = mondeDeCreation({ locales: [cibleLocale('V:3', MAJUSCULES, THEME)] });
  assert.deepEqual([(await intacte.creer(planifiee)).creees, intacte.a.journal.filter((ligne) => ligne.startsWith('creer:')).length], [1, 1]);
  // Le designer l'a renommée en minuscules depuis : la recherche exacte ne la retrouve plus.
  const renommee = mondeDeCreation({ locales: [cibleLocale('V:3', 'danger/soft/surface/default', THEME)] });
  const rendu = await renommee.creer(planifiee);
  assert.deepEqual(rendu.echecs, [{ nom: FOND, motif: 'cible-introuvable' }]);
  assert.deepEqual([rendu.creees, renommee.a.journal.filter((ligne) => ligne.startsWith('creer:'))], [0, []]);
});

test('P31 3.32 (3) : une variable du composant déjà là sous une autre casse est réemployée, deux variables que la casse distingue ne se départagent pas', async () => {
  const modes = (cible: string) => ({ [`${COMPOSANTS}:Light`]: alias(cible), [`${COMPOSANTS}:Dark`]: alias(cible) });
  const existante = { ...cibleLocale('V:2', 'Alert/Color/Danger/Soft/Background', COMPOSANTS), valuesByMode: modes('V:1') };
  const cible = cibleLocale('V:1', 'danger/soft/surface/default', THEME);
  const seule = mondeDeCreation({ locales: [cible, existante] });
  const rendu = await seule.creer();
  assert.deepEqual([rendu.refus, rendu.creees, rendu.gardees, rendu.echecs], [null, 0, 1, []]);
  assert.equal(rendu.etats[FOND], 'existe-identique');
  assert.deepEqual(seule.a.journal.filter((ligne) => ligne.startsWith('creer:')), [], 'aucun doublon sous la casse du plan');

  const jumelle = { ...cibleLocale('V:4', 'alert/color/danger/soft/background', COMPOSANTS), valuesByMode: modes('V:1') };
  const deux = mondeDeCreation({ locales: [cible, existante, jumelle] });
  const ambigu = await deux.creer();
  assert.deepEqual([ambigu.echecs, ambigu.creees], [[{ nom: FOND, motif: 'variable-ambigue' }], 0]);

  // Le retour lie la variable publiée sous sa casse, et garde son nom réel.
  const publiees = variablesPubliees({
    ...libraryDuTheme(NOMS_DU_THEME),
    variables: [{ cle: 'k-existante', nom: 'Alert/Color/Danger/Soft/Background', collection: 'c-composants', type: 'COLOR', etat: 'non-chargee' }],
  });
  const lie = liaisonsDeLaPreparation(preparationDuFond(), releveDeLAlert, publiees);
  assert.deepEqual(lie.corrections.map(({ apres }) => [apres.cle, apres.nom]), [['k-existante', 'components/Alert/Color/Danger/Soft/Background']]);
});

test('P31 3.32 : les chemins publiés se donnent avec une liste de clés, jamais une chaîne', () => {
  type Publiees = Parameters<typeof liaisonsDeLaPreparation>[2];
  // @ts-expect-error une clé seule s'écrit comme liste : une chaîne se lirait lettre à lettre.
  const chaine: Publiees = new Map([['components/button/color/background', 'v-1']]);
  const liste: Publiees = new Map([['components/button/color/background', ['v-1']]]);
  assert.equal(liste.size, chaine.size);
});
