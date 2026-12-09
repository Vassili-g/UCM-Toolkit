/** Relevé des collections sur des fichiers inventés, sans runtime Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireLesTokens } from '../src/tokens/exportTokens';
import type { LectureDesVariables } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, extension, fichierDeVariables, variable, variableDistante } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';

function lectureDuFichier(fichier: FichierDeVariables, distant: Partial<LectureDesVariables> = {}): LectureDesVariables {
  return {
    collections: fichier.collections, variables: fichier.variables,
    document: { name: 'Fichier inventé', documentColorProfile: 'SRGB' },
    liaisonsDesTextStyles: { parFontFamily: new Set(), parAutreChampDeChaine: new Set() },
    stylesDeTexteIllisibles: false, variablesDistantes: [], collectionsDistantes: [],
    variablesIllisibles: new Set(), collectionsDistantesIllisibles: new Set(), ...distant,
  };
}

async function relever(lecture: LectureDesVariables, exportees?: ReadonlySet<string>) {
  return (await import('../src/tokens/collections')).releverLesCollections(lecture, exportees);
}

function petitFichier() {
  const locale = collection('locale', '{$Color}/Theme', ['Clair', 'Sombre'], 'Sombre');
  Object.assign(locale, { key: 'locale-key' });
  const autre = collection('autre', 'Components', ['Clair']);
  const cible = variable(locale, 'cible', 'Fond Bleu/base', 'FLOAT', [1, 2]);
  const soeur = variable(locale, 'soeur', 'Fond Bleu/secondaire', 'FLOAT', [alias(cible.id), 3]);
  const interne = variable(locale, 'interne', 'Texte/normal', 'FLOAT', [alias(cible.id), alias(cible.id)]);
  const externe = variable(autre, 'externe', 'Bouton/fond', 'FLOAT', [alias(cible.id)]);
  const racine = variable(locale, 'racine', 'simple', 'FLOAT', [4, 5]);
  const etendue = extension('etendue', 'Marque douce', locale, locale);
  const descendante = extension('descendante', 'Marque vive', etendue, locale);
  return lectureDuFichier({ collections: [locale, autre, etendue, descendante], variables: [cible, soeur, interne, externe, racine], textStyles: [] });
}

const champs = {
  id: 'locale', key: 'locale-key', nom: '{$Color}/Theme', prefixe: 'color.theme',
  modes: [{ modeId: 'locale:0', name: 'Clair' }, { modeId: 'locale:1', name: 'Sombre' }],
  modeParDefaut: 'locale:1', nombreDeVariables: 4,
};
for (const [champ, attendu] of Object.entries(champs)) {
  test(`la collection locale conserve son champ ${champ}`, async () => {
    const resultat = await relever(petitFichier());
    assert.deepEqual(resultat.collections[0][champ as keyof typeof champs], attendu);
  });
}

test('les extensions et leurs descendantes restent sous leur collection racine', async () => {
  const resultat = await relever(petitFichier());
  assert.equal(resultat.collections.length, 2);
  assert.deepEqual(resultat.collections[0].extensions, [{
    id: 'etendue', nom: 'Marque douce', parentId: 'locale',
    descendantes: [{ id: 'descendante', nom: 'Marque vive', parentId: 'etendue', descendantes: [] }],
  }]);
});

test('un dossier porte le segment du choix et son nom Figma', async () => {
  const resultat = await relever(petitFichier());
  assert.deepEqual(resultat.collections[0].dossiers.map(({ segment, nom }) => ({ segment, nom })), [
    { segment: 'fond-bleu', nom: 'Fond Bleu' }, { segment: 'texte', nom: 'Texte' },
  ]);
});

test('le compte des dossiers laisse les variables sans dossier dans le total de la collection', async () => {
  const resultat = await relever(petitFichier());
  assert.deepEqual(resultat.collections[0].dossiers.map(({ nombreDeVariables }) => nombreDeVariables), [2, 1]);
});

test('les citations comptent les variables des autres dossiers ou collections une seule fois', async () => {
  const resultat = await relever(petitFichier());
  assert.deepEqual(resultat.collections[0].dossiers.map(({ nombreDeVariablesQuiCitent }) => nombreDeVariablesQuiCitent), [2, 0]);
});

test('un nom de variable qui répète le préfixe garde le dossier relatif au token', async () => {
  const lecture = petitFichier();
  Object.assign(lecture.variables[0], { name: 'Color/Theme/Fond Bleu/base' });
  const resultat = await relever(lecture);
  assert.equal(resultat.collections[0].dossiers[0].segment, 'fond-bleu');
  assert.equal(resultat.collections[0].dossiers[0].nombreDeVariables, 2);
});

test('les deux alias locaux sans cible ne bloquent pas', async () => {
  const resultat = await relever(lectureDuFichier(fichierDeVariables()));
  const orphelins = resultat.constats.filter((constat) => constat.genre === 'alias-sans-cible'
    && constat.variables.some(({ id }) => id === 'couleur-orpheline' || id === 'poids-orphelin'));
  assert.equal(orphelins.length, 2);
  assert.ok(orphelins.every((constat) => !constat.bloquant));
  assert.ok(resultat.constats.every((constat) => !constat.bloquant));
});

test('le compte des alias sans cible égale celui du constat actuel', async () => {
  const lecture = lectureDuFichier(fichierDeVariables());
  const sortie = construireLesTokens(lecture);
  const resultat = await relever(lecture);
  const attendus = sortie.warnings.filter((phrase) => phrase.includes('elle cite une variable introuvable.')
    || phrase.includes('que le fichier de tokens ne publie pas.'));
  assert.equal(resultat.constats.filter((constat) => constat.genre === 'alias-sans-cible').length, attendus.length);
});

test('une cible illisible citée seulement par la collection exclue ne bloque rien sur la fixture de taille', async () => {
  const { fichier, collectionsDistantes, variablesDistantes, cibleIllisibleId } = fichierDeTaille({ cibleIllisible: true });
  const lecture = lectureDuFichier(fichier, { collectionsDistantes, variablesDistantes, variablesIllisibles: new Set([cibleIllisibleId]) });
  const exportees = new Set(fichier.variables.filter((entree) => entree.variableCollectionId !== 'components').map(({ id }) => id));
  assert.ok((await relever(lecture, exportees)).constats.every((constat) => !constat.bloquant));
  assert.ok((await relever(lecture)).constats.some((constat) => constat.bloquant));
});

function fichierAvecLibrary() {
  const locale = collection('locale', 'Theme inventé', ['Clair']);
  const distante = collectionDistante('distante', 'Collection partagée', ['Clair', 'Sombre'], 'distante-key');
  const cible = variableDistante(distante, 'VariableID:cible/1', 'Fond/base', 'FLOAT', [alias('VariableID:absente/1'), 5], 'cible-key');
  const source = variable(locale, 'source', 'Bouton/fond', 'FLOAT', [alias(cible.id)]);
  return lectureDuFichier({ collections: [locale], variables: [source], textStyles: [] }, {
    collectionsDistantes: [distante], variablesDistantes: [cible], variablesIllisibles: new Set(['VariableID:absente/1']),
  });
}

test('une cible illisible derrière une variable de library nomme la variable locale et sa collection', async () => {
  const resultat = await relever(fichierAvecLibrary());
  assert.deepEqual(resultat.constats, [{
    genre: 'variable-de-library-illisible', cibleId: 'VariableID:absente/1', bloquant: true,
    variables: [{ id: 'source', nom: 'Bouton/fond', collectionId: 'locale', collectionNom: 'Theme inventé' }],
  }]);
});

for (const [champ, attendu] of Object.entries({
  key: 'distante-key', nom: 'Collection partagée',
  modes: [{ modeId: 'distante:0', name: 'Clair' }, { modeId: 'distante:1', name: 'Sombre' }], nombreDeVariables: 1,
})) {
  test(`la collection de library porte son champ ${champ}`, async () => {
    const resultat = await relever(fichierAvecLibrary());
    assert.deepEqual(resultat.libraries[0][champ as 'key' | 'nom' | 'modes' | 'nombreDeVariables'], attendu);
  });
}

test('les libraries gardent leur carte et un compte nul quand aucune valeur exportée ne les atteint', async () => {
  const resultat = await relever(fichierAvecLibrary(), new Set());
  assert.equal(resultat.libraries[0].nombreDeVariables, 0);
  assert.deepEqual(resultat.constats, []);
});

test('la fixture de taille compte les variables distantes distinctes et les chaînes', async () => {
  const { fichier, collectionsDistantes, variablesDistantes } = fichierDeTaille();
  const resultat = await relever(lectureDuFichier(fichier, { collectionsDistantes, variablesDistantes }));
  assert.deepEqual(resultat.libraries.map(({ key, nombreDeVariables }) => ({ key, nombreDeVariables })), [
    { key: 'socle-partage-key', nombreDeVariables: 3 }, { key: 'design-system-v3-key', nombreDeVariables: 10 },
  ]);
});

test('une collection distante illisible bloque seulement les origines exportées qui l’atteignent', async () => {
  const lecture = fichierAvecLibrary();
  lecture.collectionsDistantes = [];
  lecture.collectionsDistantesIllisibles = new Set(['distante']);
  const resultat = await relever(lecture);
  assert.deepEqual(resultat.libraries, []);
  assert.equal(resultat.constats[0].genre, 'collection-de-library-illisible');
  assert.equal(resultat.constats[0].cibleId, 'distante');
  assert.equal(resultat.constats[0].variables[0].nom, 'Bouton/fond');
  assert.deepEqual((await relever(lecture, new Set())).constats, []);
});

test('une cible illisible dans un autre mode distant ne bloque pas la valeur exportée', async () => {
  const lecture = fichierAvecLibrary();
  Object.assign(lecture.variablesDistantes[0], { valuesByMode: { 'distante:0': 3, 'distante:1': alias('VariableID:absente/1') } });
  assert.deepEqual((await relever(lecture)).constats, []);
});

test('le mode distant par défaut sert quand aucun nom de mode ne correspond', async () => {
  const lecture = fichierAvecLibrary();
  Object.assign(lecture.collections[0], { modes: [{ modeId: 'locale:0', name: 'Unique' }] });
  assert.ok((await relever(lecture)).constats.some((constat) => constat.bloquant));
});

test('les couleurs composées et les surcharges atteignent aussi leurs libraries', async () => {
  const lecture = fichierAvecLibrary();
  Object.assign(lecture.variables[0], { valuesByMode: { 'locale:0': { color: { r: 0, g: 0, b: 0, a: 1 }, opacity: alias('VariableID:cible/1') } } });
  assert.equal((await relever(lecture)).libraries[0].nombreDeVariables, 1);
  Object.assign(lecture.variables[0], { valuesByMode: { 'locale:0': 3 } });
  lecture.collections.push(extension('etendue', 'Marque douce', lecture.collections[0], lecture.collections[0], { source: { '0': alias('VariableID:cible/1') } }));
  const resultat = await relever(lecture);
  assert.equal(resultat.libraries[0].nombreDeVariables, 1);
  assert.equal(resultat.constats[0].variables[0].id, 'source');
});

test('les chaînes cycliques restent bornées et les origines sont dédupliquées', async () => {
  const lecture = fichierAvecLibrary();
  const distante = lecture.collectionsDistantes[0];
  const seconde = variableDistante(distante, 'VariableID:seconde/1', 'Fond/second', 'FLOAT', [alias('VariableID:cible/1')], 'seconde-key');
  lecture.variablesDistantes.push(seconde);
  Object.assign(lecture.variablesDistantes[0], { valuesByMode: { 'distante:0': alias(seconde.id) } });
  const resultat = await relever(lecture);
  assert.equal(resultat.libraries[0].nombreDeVariables, 2);
  assert.deepEqual(resultat.constats, []);
});

test('le relevé se rejoue sans modifier la lecture', async () => {
  const lecture = petitFichier();
  const avant = structuredClone(lecture);
  assert.deepEqual(await relever(lecture), await relever(lecture));
  assert.deepEqual(lecture, avant);
});

// Relevé 0.4 de P23 : le fichier réel cite deux versions d'une même collection de library, de même `key`, aux modes différents.
test('deux collections distantes de même key forment une seule library, nommée par la version la plus atteinte', async () => {
  const locale = collection('locale', 'Theme inventé', ['Clair']);
  const ancienne = collectionDistante('ancienne', 'Collection partagée', ['Mode 1'], 'partagee-key');
  const actuelle = collectionDistante('actuelle', 'Collection partagée', ['Valeur'], 'partagee-key');
  const vieille = variableDistante(ancienne, 'VariableID:vieille/1', 'Fond/vieux', 'FLOAT', [1], 'vieille-key');
  const fond = variableDistante(actuelle, 'VariableID:fond/1', 'Fond/base', 'FLOAT', [2], 'fond-key');
  const texte = variableDistante(actuelle, 'VariableID:texte/1', 'Texte/base', 'FLOAT', [3], 'texte-key');
  const sources = [vieille, fond, texte].map((cible, rang) => variable(locale, `source-${rang}`, `Bouton/${rang}`, 'FLOAT', [alias(cible.id)]));
  const fichier: FichierDeVariables = { collections: [locale], variables: sources, textStyles: [] };
  const resultat = await relever(lectureDuFichier(fichier, {
    collectionsDistantes: [ancienne, actuelle], variablesDistantes: [vieille, fond, texte],
  }));
  assert.deepEqual(resultat.libraries, [{
    key: 'partagee-key', nom: 'Collection partagée', modes: [{ modeId: 'actuelle:0', name: 'Valeur' }], nombreDeVariables: 3,
  }]);
});
