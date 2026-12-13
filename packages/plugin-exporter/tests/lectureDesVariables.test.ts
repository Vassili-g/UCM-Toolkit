import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as moteur from '../src/tokens/exportTokens';
import { releverLesCollections } from '../src/tokens/collections';
import {
  alias, collection, collectionDistante, extension, fichierDeVariables, rgba, variable, variableDistante,
} from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecLaMarqueDuFormat3 } from './aides/marqueDuFormat3';

type OptionsDeLecture = {
  variablesDistantes?: Variable[];
  collectionsDistantes?: VariableCollection[];
  refuserVariable?: boolean;
  refuserCollection?: boolean;
  refuserStyles?: boolean;
};

async function dansFigma<T>(
  fichier: FichierDeVariables,
  action: (appels: { variables: string[]; collections: string[]; imports: string[] }) => T | Promise<T>,
  options: OptionsDeLecture = {},
): Promise<T> {
  const precedent = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  const appels = { variables: [] as string[], collections: [] as string[], imports: [] as string[] };
  Object.defineProperty(globalThis, 'figma', { configurable: true, value: {
    root: { documentColorProfile: 'LEGACY', name: 'Fichier inventé' },
    getLocalTextStylesAsync: async () => {
      if (options.refuserStyles) throw new Error('Styles illisibles');
      return fichier.textStyles;
    },
    variables: {
      getLocalVariableCollectionsAsync: async () => fichier.collections,
      getLocalVariablesAsync: async () => fichier.variables,
      getVariableByIdAsync: async (id: string) => {
        appels.variables.push(id);
        if (options.refuserVariable) throw new Error('Variable illisible');
        return options.variablesDistantes?.find((entree) => entree.id === id) ?? null;
      },
      getVariableCollectionByIdAsync: async (id: string) => {
        appels.collections.push(id);
        if (options.refuserCollection) throw new Error('Collection illisible');
        return options.collectionsDistantes?.find((entree) => entree.id === id) ?? null;
      },
      importVariableByKeyAsync: async (key: string) => {
        appels.imports.push(key);
        throw new Error('Un export ne doit pas importer de variable');
      },
    },
  } });
  try {
    return await action(appels);
  } finally {
    if (precedent) Object.defineProperty(globalThis, 'figma', precedent);
    else Reflect.deleteProperty(globalThis, 'figma');
  }
}

function empreinte(contenu: string): string {
  return createHash('sha256').update(contenu, 'utf8').digest('hex');
}

/** Témoins du format 3, comparés hors marque de version. */
const capturesDuFormat3 = [
  {
    nom: 'fichierDeVariables', creer: () => ({ fichier: fichierDeVariables() }), octets: 6671,
    contenu: '7cdb8e9631cc31637d4d672c18865fe72e60fd07dbb4bede40885f8229ff97f7',
    bilan: '313cbeac37ac930f7bfbb892693c8ab68cf684a6eab0b67e37696949ca6e9da2',
  },
  {
    nom: '3 000 variables', creer: fichierDeTaille, octets: 579987,
    contenu: 'e749863895dbbfc28ab13558da4dd997945279d40b41e2f2df1b7e1e74f6e994',
    bilan: '68fed6194f955941ca8c77c78cc9b2a12d7617a2d501bf12558e73566a39c61a',
  },
];

// Mesure Node sur cette fixture : 362,0 ms pour la lecture et le relevé.
test('la lecture puis le relevé des 3 000 variables prennent moins de 2 s dans Node', async (t) => {
  const { fichier, ...options } = fichierDeTaille();
  await dansFigma(fichier, async () => {
    const debut = performance.now();
    const lecture = await moteur.lireLesVariables();
    const releve = releverLesCollections(lecture);
    const duree = performance.now() - debut;
    t.diagnostic(`Lecture et relevé dans Node : ${duree.toFixed(1)} ms`);
    assert.ok(releve.collections.length > 0);
    assert.ok(duree < 2_000, `${duree.toFixed(1)} ms`);
  }, options);
});

for (const attendu of capturesDuFormat3) {
  test(`la sortie de ${attendu.nom} garde les octets du format 3 hors marque de version`, async () => {
    const { fichier, ...options } = attendu.creer();
    const sortie = await dansFigma(fichier, () => moteur.handleExportTokens(), options);
    const contenu = avecLaMarqueDuFormat3(sortie.content);
    const mesure = {
      octets: Buffer.byteLength(contenu, 'utf8'),
      contenu: empreinte(contenu),
      bilan: empreinte(JSON.stringify({ ...sortie, content: contenu, parties: [...sortie.parties] })),
    };
    assert.deepEqual(mesure, { octets: attendu.octets, contenu: attendu.contenu, bilan: attendu.bilan });
  });
}

test('la lecture conserve les variables locales, les liaisons et le document', async () => {
  const fichier = fichierDeVariables();
  const lecture = await dansFigma(fichier, () => moteur.lireLesVariables());
  assert.deepEqual(lecture.collections, fichier.collections);
  assert.deepEqual(lecture.variables, fichier.variables);
  assert.deepEqual(lecture.document, { documentColorProfile: 'LEGACY', name: 'Fichier inventé' });
  assert.deepEqual(lecture.liaisonsDesTextStyles.parFontFamily, new Set(['famille', 'famille-conflit']));
  assert.deepEqual(lecture.liaisonsDesTextStyles.parAutreChampDeChaine, new Set(['bold', 'famille-conflit']));
  assert.equal(lecture.stylesDeTexteIllisibles, false);
});

test('la lecture suit les chaînes distantes et garde les collections dans des champs séparés', async () => {
  const { fichier, variablesDistantes, collectionsDistantes } = fichierDeTaille();
  await dansFigma(fichier, async (appels) => {
    const lecture = await moteur.lireLesVariables();
    assert.deepEqual(new Set(lecture.variablesDistantes.map((entree) => entree.id)), new Set(variablesDistantes.map((entree) => entree.id)));
    assert.deepEqual(new Set(lecture.collectionsDistantes.map((entree) => entree.id)), new Set(collectionsDistantes.map((entree) => entree.id)));
    assert.equal(lecture.variables.length, 3000);
    assert.equal(appels.variables.length, 13);
    assert.equal(appels.collections.length, 2);
    assert.deepEqual(appels.imports, []);
  }, { variablesDistantes, collectionsDistantes });
});

function fichierDistant() {
  const locale = collection('locale', 'theme', ['clair', 'sombre']);
  const distante = collectionDistante('distante', 'theme', ['clair', 'sombre'], 'collection-key');
  Object.assign(distante, { defaultModeId: distante.modes[1].modeId });
  const cible = variableDistante(distante, 'VariableID:cible/1', 'opacity/valeur', 'FLOAT', [0.2, 0.8], 'cible-key', ['OPACITY']);
  const source = variable(locale, 'source', 'dimensions/valeur', 'FLOAT', [alias(cible.id), alias(cible.id)], ['WIDTH_HEIGHT']);
  const fichier: FichierDeVariables = { collections: [locale], variables: [source], textStyles: [] };
  return { fichier, distante, cible };
}

test('la lecture distante garde les modes et le défaut sans importer la variable', async () => {
  const { fichier, distante, cible } = fichierDistant();
  await dansFigma(fichier, async (appels) => {
    const lecture = await moteur.lireLesVariables();
    assert.deepEqual(lecture.variablesDistantes, [cible]);
    assert.deepEqual(lecture.collectionsDistantes, [distante]);
    assert.deepEqual(lecture.collectionsDistantes[0].modes, distante.modes);
    assert.equal(lecture.collectionsDistantes[0].defaultModeId, distante.modes[1].modeId);
    assert.deepEqual(appels.variables, [cible.id]);
    assert.deepEqual(appels.collections, [distante.id]);
    assert.deepEqual(appels.imports, []);
    const lectureLocale = { ...lecture, variablesDistantes: [], collectionsDistantes: [] };
    // La library lue donne sa valeur à l'alias (P23, 1.7) ; sans elle, l'alias reste sans valeur.
    const arbre = JSON.parse(moteur.construireLesTokens(lecture).content);
    assert.equal(arbre.theme.dimensions.valeur.$type, 'number');
    assert.equal(arbre.theme.dimensions.valeur.$value, 0.002);
    assert.deepEqual(arbre.theme.dimensions.valeur.$extensions['com.ucm.modes'], { clair: 0.002, sombre: 0.008 });
    const sansLibrary = JSON.parse(moteur.construireLesTokens(lectureLocale).content);
    assert.equal(sansLibrary.theme.dimensions.valeur.$type, 'dimension');
    assert.equal(sansLibrary.theme.dimensions.valeur.$value, null);
  }, { variablesDistantes: [cible], collectionsDistantes: [distante] });
});

for (const refuserCollection of [false, true]) {
  test(`une collection distante illisible est marquée (${refuserCollection ? 'rejet' : 'null'})`, async () => {
    const { fichier, distante, cible } = fichierDistant();
    await dansFigma(fichier, async (appels) => {
      const lecture = await moteur.lireLesVariables();
      assert.deepEqual(lecture.variablesDistantes, [cible]);
      assert.deepEqual(lecture.collectionsDistantes, []);
      assert.deepEqual(lecture.collectionsDistantesIllisibles, new Set([distante.id]));
      assert.deepEqual(appels.collections, [distante.id]);
      assert.doesNotThrow(() => moteur.construireLesTokens(lecture));
    }, { variablesDistantes: [cible], refuserCollection });
  });
}

for (const refuserVariable of [false, true]) {
  test(`une cible illisible garde son identifiant (${refuserVariable ? 'rejet' : 'null'})`, async () => {
    const { fichier, cible } = fichierDistant();
    const lecture = await dansFigma(fichier, () => moteur.lireLesVariables(), { refuserVariable });
    assert.deepEqual(lecture.variablesIllisibles, new Set([cible.id]));
    assert.deepEqual(lecture.variablesDistantes, []);
    assert.deepEqual(lecture.collectionsDistantes, []);
    assert.doesNotThrow(() => moteur.construireLesTokens(lecture));
  });
}

test('la construction se rejoue sans figma et conserve le constat des styles illisibles', async () => {
  const fichier = fichierDeVariables();
  const lecture = await dansFigma(fichier, () => moteur.lireLesVariables(), { refuserStyles: true });
  const sortie = await dansFigma(fichier, () => moteur.handleExportTokens(), { refuserStyles: true });
  const precedent = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  Reflect.deleteProperty(globalThis, 'figma');
  try {
    assert.equal('figma' in globalThis, false);
    assert.deepEqual(moteur.construireLesTokens(lecture, undefined), sortie);
    assert.deepEqual(moteur.construireLesTokens(lecture, undefined), sortie);
    assert.equal(lecture.stylesDeTexteIllisibles, true);
    assert.equal(sortie.warnings.filter((phrase) => phrase.includes('ses styles de texte')).length, 1);
  } finally {
    if (precedent) Object.defineProperty(globalThis, 'figma', precedent);
  }
});

test('les alias des surcharges et des deux côtés d’une couleur composée sont lus', async () => {
  const locale = collection('locale', 'theme', ['clair']);
  const distante = collectionDistante('distante', 'library', ['clair'], 'collection-key');
  const couleur = variableDistante(distante, 'VariableID:couleur/1', 'color/fond', 'COLOR', [rgba(1, 0, 0, 1)], 'couleur-key');
  const opacite = variableDistante(distante, 'VariableID:opacite/1', 'opacity/fond', 'FLOAT', [50], 'opacite-key');
  const surcharge = variableDistante(distante, 'VariableID:surcharge/1', 'color/surcharge', 'COLOR', [rgba(0, 0, 1, 1)], 'surcharge-key');
  const source = variable(locale, 'source', 'color/fond', 'COLOR', [{ color: alias(couleur.id), opacity: alias(opacite.id) } as unknown as VariableValue]);
  const etendue = extension('extension', 'theme étendu', locale, locale, { source: { '0': alias(surcharge.id) } });
  const fichier = { collections: [locale, etendue], variables: [source], textStyles: [] };
  const variablesDistantes = [couleur, opacite, surcharge];
  const lecture = await dansFigma(fichier, () => moteur.lireLesVariables(), { variablesDistantes, collectionsDistantes: [distante] });
  assert.deepEqual(new Set(lecture.variablesDistantes.map((entree) => entree.id)), new Set(variablesDistantes.map((entree) => entree.id)));
});

test('une chaîne distante cyclique ne relit pas ses variables', async () => {
  const { fichier, distante, cible } = fichierDistant();
  const suite = variableDistante(distante, 'VariableID:suite/1', 'opacity/suite', 'FLOAT', [alias(cible.id), 0.8], 'suite-key');
  Object.assign(cible, { valuesByMode: { [distante.modes[0].modeId]: alias(suite.id) } });
  await dansFigma(fichier, async (appels) => {
    const lecture = await moteur.lireLesVariables();
    assert.equal(lecture.variablesDistantes.length, 2);
    assert.deepEqual(appels.variables, [cible.id, suite.id]);
    assert.deepEqual(appels.collections, [distante.id]);
  }, { variablesDistantes: [cible, suite], collectionsDistantes: [distante] });
});

// Relevé 0.4 de P23 : Figma rend encore une variable locale supprimée, avec `remote` faux et sa collection locale.
test('une variable locale supprimée encore lisible reste un alias sans cible, pas une variable de library', async () => {
  const locale = collection('locale', 'theme', ['clair']);
  const supprimee = variable(locale, 'VariableID:9:9', 'color/ancienne', 'FLOAT', [alias('VariableID:suite/1')]);
  (locale.variableIds as string[]).pop();
  const source = variable(locale, 'source', 'color/fond', 'FLOAT', [alias(supprimee.id)]);
  const fichier: FichierDeVariables = { collections: [locale], variables: [source], textStyles: [] };
  await dansFigma(fichier, async (appels) => {
    const lecture = await moteur.lireLesVariables();
    assert.deepEqual(lecture.variablesDistantes, []);
    assert.deepEqual(appels.variables, [supprimee.id]);
    assert.deepEqual(appels.collections, []);
    const { constats, libraries } = releverLesCollections(lecture);
    assert.deepEqual(libraries, []);
    assert.deepEqual(constats.map(({ genre, cibleId, bloquant }) => ({ genre, cibleId, bloquant })), [
      { genre: 'alias-sans-cible', cibleId: supprimee.id, bloquant: false },
    ]);
  }, { variablesDistantes: [supprimee] });
});
