/**
 * Hors structure UCM (déclaration absente ou libre), une analyse s'exécute mais ne garde que les constats de
 * `CONSTATS_DE_LA_STRUCTURE_LIBRE` : le message dit `architecture: 'libre'` et les collections des tokens du composant. Aucun sceau ne part. En structure UCM, rien ne change.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CONSTATS_DE_LA_STRUCTURE_LIBRE } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { analyserDocument } from './generateur/analyserDocument';
import { fichierDeTest } from './outils/sceauDeTest';

const DECLARATIONS: ReadonlyArray<[string, string]> = [['sans déclaration', ''], ['déclarée libre', texteDeLArchitectureDuFichier(false)]];

test('en structure libre, l’analyse corrige une marge et un arrondi de même valeur par leurs scopes', async () => {
  const document = baliseAction();
  const modele = document.variables.find((v) => v.id === 'l|radius/sm')!;
  assert.ok(modele);
  for (const variable of document.variables) if (variable.resolvedType === 'FLOAT') variable.scopes = [];
  const modes = Object.keys(modele.valuesByMode);
  const valeurs = Object.fromEntries(modes.map((mode) => [mode, 4]));
  const marge = { ...modele, id: 'marge-libre', key: 'cle-marge-libre', name: 'BaliseAction/alef', scopes: ['GAP'], valuesByMode: valeurs };
  document.variables.push(marge);
  document.collections.find((c) => c.id === marge.variableCollectionId)!.variableIds.push(marge.id);
  modele.name = 'BaliseAction/bet'; modele.scopes = ['CORNER_RADIUS']; modele.valuesByMode = valeurs;
  const racine = document.noeuds.find((n) => n.id === 'v')!;
  racine.props.paddingLeft = 4;
  racine.props.cornerRadius = 4;
  racine.props.boundVariables = {};
  const resultat = await analyserDocument(document, { declaration: texteDeLArchitectureDuFichier(false) });
  for (const [champ, cle] of [['paddingLeft', marge.key], ['cornerRadius', modele.key]]) {
    const c = resultat.constats.find((c) => c.code === 'C29' && c.layers.includes(racine.id) && c.faits.champ === champ);
    assert.ok(c, champ);
    assert.equal(c.correction?.apres.cle, cle);
    assert.equal(c.question, undefined);
  }
});

async function analyser(declaration: string, avecTokensDuComposant = false, collectionsDuComposant?: readonly string[]) {
  const fichier = fichierDeTest({ declaration });
  const messages: any[] = [];
  const document = baliseAction();
  if (avecTokensDuComposant) {
    for (const variable of document.variables) {
      if (variable.id === 'labo-depart' || variable.id === 'labo-arrivee' || variable.id === 'l|radius/sm') variable.name = `BaliseAction/${variable.name}`;
    }
  }
  const resultat = await analyserDocument(document, { declaration, sceau: fichier.rangement, messages, ...(collectionsDuComposant ? { collectionsDuComposant } : {}) });
  return { messages, resultat, fichier };
}

test('en structure UCM, l’analyse garde d’autres constats que ceux de la structure libre (témoin du filtre)', async () => {
  const { messages } = await analyser(texteDeLArchitectureDuFichier(true));
  const final = messages.find(({ type }) => type === 'analyse');
  assert.ok(final.constats.some(({ code }: { code: string }) => !CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code as never)), 'le document de test porte un constat hors de la liste');
  assert.equal(final.architecture, 'ucm');
});

for (const [nom, declaration] of DECLARATIONS) {
  test(`${nom} : l’analyse ne garde que les constats de la structure libre et le dit`, async () => {
    const { messages } = await analyser(declaration);
    const final = messages.find(({ type }) => type === 'analyse');
    assert.ok(final, 'l’analyse s’exécute');
    assert.equal(final.architecture, 'libre');
    const enUcm = (await analyser(texteDeLArchitectureDuFichier(true))).messages.find(({ type }) => type === 'analyse');
    assert.ok(final.constats.length < enUcm.constats.length, 'le filtre retire des constats que la structure UCM garde');
    for (const { code } of final.constats) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code), `${code} ne devrait pas rester`);
    const provisoire = messages.find(({ type }) => type === 'analyse-provisoire');
    for (const { code } of provisoire?.constats ?? []) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code), `${code} ne devrait pas partir en provisoire`);
  });

  test(`${nom} : aucun message sceau ne part et rien ne s’écrit`, async () => {
    const { messages, fichier } = await analyser(declaration);
    assert.deepEqual(messages.filter(({ type }) => type === 'sceau'), []);
    assert.equal(fichier.sceau(), '');
    assert.deepEqual(fichier.journal, []);
  });
}

test('en structure libre, le message dit les collections qui portent les tokens du composant ; en structure UCM, il n’en dit aucune', async () => {
  const libre = (await analyser(texteDeLArchitectureDuFichier(false), true)).messages.find(({ type }) => type === 'analyse');
  assert.equal(libre.sansTokens, false, 'le document de test porte des tokens du composant');
  assert.deepEqual(libre.collectionsDesTokens, ['layout', 'components'], 'ordre du catalogue, sans doublon');
  const ucm = (await analyser(texteDeLArchitectureDuFichier(true), true)).messages.find(({ type }) => type === 'analyse');
  assert.equal('collectionsDesTokens' in ucm, false);
});

test('en structure libre, l’analyse lit les tokens dans les seules collections cochées ; en structure UCM, le choix rangé ne change rien', async () => {
  const libre = texteDeLArchitectureDuFichier(false);
  const choisie = (await analyser(libre, true, ['layout'])).messages.find(({ type }) => type === 'analyse');
  assert.deepEqual(choisie.collectionsDesTokens, ['layout'], 'la collection non cochée n’est plus lue');
  const perime = (await analyser(libre, true, ['inexistante'])).messages.find(({ type }) => type === 'analyse');
  assert.equal(perime.sansTokens, false, 'un choix dont aucun nom ne désigne une collection lue est ignoré');
  assert.deepEqual(perime.collectionsDesTokens, ['layout', 'components'], 'la règle 1 vaut seule');
  const catalogue = (await analyser(libre, true, ['layout'])).resultat.catalogue;
  assert.deepEqual(catalogue.collectionsDuComposant, ['layout']);
  const ucm = await analyser(texteDeLArchitectureDuFichier(true), true, ['layout']);
  assert.equal('collectionsDesTokens' in ucm.messages.find(({ type }) => type === 'analyse'), false);
  assert.equal(ucm.resultat.catalogue.collectionsDuComposant, undefined);
  const sansChoix = (await analyser(libre, true)).resultat.catalogue;
  assert.equal(sansChoix.collectionsDuComposant, undefined, 'sans choix rangé, le catalogue ne porte rien');
});
