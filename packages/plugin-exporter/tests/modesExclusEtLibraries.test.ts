import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUnMode, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { alias, collection, collectionDistante, rgba, variable, variableDistante } from './fichierDeVariables';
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
