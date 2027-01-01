import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUnMode, cocherUneExtension, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { alias, collection, collectionDistante, extension, rgba, variable, variableDistante } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';

const ILLISIBLE = 'VariableID:disparue-key/9';

function lecture() {
  const theme = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const socle = collectionDistante('socle', 'Socle', ['Clair'], 'socle-key');
  const brand = variableDistante(socle, 'VariableID:brand/1', 'brand', 'COLOR', [rgba(1, 0, 0, 1)], 'brand-key');
  const fond = variable(theme, 'fond', 'fond', 'COLOR', [alias(brand.id), alias(ILLISIBLE)]);
  return lectureDuFichier(avecDesCles({ collections: [theme], variables: [fond], textStyles: [] }), {
    collectionsDistantes: [socle], variablesDistantes: [brand], variablesIllisibles: new Set([ILLISIBLE]),
  });
}

test('un alias illisible que seul un mode exclu atteint ne bloque pas', () => {
  const l = lecture();
  const releve = releverLesCollections(l);
  const etat = cocherUnMode(rapprocherLeChoix(releve, null), 'theme', 'Sombre', false, releve);
  const contenu = construireLesTokens(l, etat).content;
  assert.equal(JSON.parse(contenu).theme.fond.$extensions['com.ucm.modes'], undefined, 'le mode Sombre n’est pas publié');
  assert.deepEqual(vueDuChoix(l, etat).blocages, []);
});

test('témoin : le même alias bloque quand le mode Sombre est publié', () => {
  const l = lecture();
  const releve = releverLesCollections(l);
  const etat = rapprocherLeChoix(releve, null);
  assert.equal(vueDuChoix(l, etat).blocages.length, 1);
});

function avecUneExtensionIllisible() {
  const theme = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const socle = collectionDistante('socle', 'Socle', ['Clair'], 'socle-key');
  const brand = variableDistante(socle, 'VariableID:brand/1', 'brand', 'COLOR', [rgba(1, 0, 0, 1)], 'brand-key');
  const fond = variable(theme, 'fond', 'color/fond', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)]);
  const marque = extension('marque', 'Marque B', theme, theme, { fond: { '0': alias(brand.id), '1': alias(ILLISIBLE) } });
  const l = lectureDuFichier(avecDesCles({ collections: [theme, marque], variables: [fond], textStyles: [] }), {
    collectionsDistantes: [socle], variablesDistantes: [brand], variablesIllisibles: new Set([ILLISIBLE]),
  });
  const releve = releverLesCollections(l);
  return { l, releve, choix: rapprocherLeChoix(releve, null) };
}

test('témoin : la surcharge d’une extension publiée atteint la cible illisible', () => {
  const { l, choix } = avecUneExtensionIllisible();
  assert.equal(vueDuChoix(l, choix).blocages[0]?.cibleId, ILLISIBLE);
});

for (const exclusion of ['mode', 'extension'] as const) {
  test(`une surcharge dont le ${exclusion} est exclu ne bloque pas`, () => {
    const { l, releve, choix } = avecUneExtensionIllisible();
    const filtre = exclusion === 'mode'
      ? cocherUnMode(choix, 'theme', 'Sombre', false, releve)
      : cocherUneExtension(choix, 'theme', 'Marque B', false, releve);
    assert.ok(!construireLesTokens(l, filtre).content.includes(ILLISIBLE));
    assert.deepEqual(vueDuChoix(l, filtre).blocages, []);
  });
}

test('une library cochée signale la cible illisible de chacun de ses modes publiés', () => {
  const theme = collection('theme', 'Theme', ['Valeur']);
  const socle = collectionDistante('socle', 'Socle', ['Clair', 'Sombre'], 'socle-key');
  const brand = variableDistante(socle, 'VariableID:brand/1', 'brand', 'COLOR', [rgba(1, 0, 0, 1), alias(ILLISIBLE)], 'brand-key');
  const fond = variable(theme, 'fond', 'color/fond', 'COLOR', [alias(brand.id)]);
  const l = lectureDuFichier(avecDesCles({ collections: [theme], variables: [fond], textStyles: [] }), {
    collectionsDistantes: [socle], variablesDistantes: [brand], variablesIllisibles: new Set([ILLISIBLE]),
  });
  const choix = rapprocherLeChoix(releverLesCollections(l), null);
  assert.deepEqual(vueDuChoix(l, choix).blocages, []);
  const coche = cocherUneLibrary(choix, 'socle-key', true);
  assert.ok(vueDuChoix(l, coche).blocages.some((blocage) =>
    blocage.genre === 'variable-de-library-illisible' && blocage.cibleId === ILLISIBLE));
});
