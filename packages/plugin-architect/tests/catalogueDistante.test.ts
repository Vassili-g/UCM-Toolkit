/** `catalogueDuFichier` marque `distante` les variables de library, que C82 ne vise jamais en création. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { avecLesFondsDElevation, catalogueDuFichier, lireLeCatalogueDeLibrary } from '../src/catalogue';
import { alias, constructeur, couleur } from './fixtures';

test('une variable distante porte distante, une variable locale ne porte rien', () => {
  const fichier = constructeur();
  fichier.collection('c-brands', 'brands', ['Marque A'], { distante: true });
  fichier.collection('c-theme', 'theme', ['light']);
  fichier.variable('v-distante', 'c-brands', 'primary/light/500', 'COLOR', {});
  fichier.variable('v-locale', 'c-theme', 'primary/solid/default', 'COLOR', { light: alias('v-distante') });
  const catalogue = catalogueDuFichier(fichier.releve(), 'ucm');
  const parNom = new Map(catalogue.variables.map((variable) => [variable.nom, variable]));
  assert.equal(parNom.get('primary/light/500')?.distante, true);
  assert.equal(parNom.get('primary/solid/default')?.distante, undefined);
  assert.equal('distante' in (parNom.get('primary/solid/default') ?? {}), false);
});

for (const seconde of ['#445566', '#112233']) {
  test(`deux copies de même clé gardent leur identité et leur couleur (${seconde})`, () => {
    const fichier = constructeur();
    fichier.collection('c', 'theme', ['Light']);
    const premiere = 'VariableID:marine/1:1';
    const autre = 'VariableID:marine/1:2';
    fichier.variable(premiere, 'c', 'Marine/500', 'COLOR', { Light: couleur('#112233') }, { cle: 'marine', distante: true });
    fichier.variable(autre, 'c', 'Marine/500', 'COLOR', { Light: couleur(seconde) }, { cle: 'marine', distante: true });
    fichier.variable('page', 'c', 'elevation/page', 'COLOR', { Light: alias(premiere) });
    fichier.variable('carte', 'c', 'elevation/raised', 'COLOR', { Light: alias(autre) });
    const catalogue = catalogueDuFichier(fichier.releve(), 'ucm');
    assert.deepEqual(catalogue.variables.map(v => v.cle), [premiere, autre, 'cle-page', 'cle-carte']);
    assert.deepEqual(avecLesFondsDElevation(catalogue).fondsDElevation, {
      'c:Light': { page: (couleur('#112233') as { couleur: unknown }).couleur, carte: (couleur(seconde) as { couleur: unknown }).couleur },
    });
  });
}

test('une seule copie conserve le catalogue entier', () => {
  const fichier = constructeur();
  fichier.collection('c', 'theme', ['Light']);
  fichier.variable('VariableID:marine/1:1', 'c', 'Marine/500', 'COLOR', { Light: couleur('#112233') }, { cle: 'marine', distante: true });
  fichier.variable('page', 'c', 'elevation/page', 'COLOR', { Light: alias('VariableID:marine/1:1') });
  assert.deepEqual(catalogueDuFichier(fichier.releve(), 'ucm'), {
    version: 1, library: null,
    collections: [{ cle: 'c', nom: 'theme', role: 'theme', modes: [{ id: 'c:Light', nom: 'Light' }], modeParDefaut: 'c:Light', etat: 'lue' }],
    variables: [
      { cle: 'marine', nom: 'Marine/500', collection: 'c', type: 'COLOR', etat: 'presente', distante: true, scopes: ['ALL_SCOPES'], valeurs: { 'c:Light': { valeur: (couleur('#112233') as { couleur: unknown }).couleur } } },
      { cle: 'cle-page', nom: 'elevation/page', collection: 'c', type: 'COLOR', etat: 'presente', scopes: ['ALL_SCOPES'], valeurs: { 'c:Light': { alias: 'marine' } } },
    ],
  });
});

test('une library sans copie conserve ses clés publiées', async () => {
  const lecture = await lireLeCatalogueDeLibrary({ teamLibrary: {
    async getAvailableLibraryVariableCollectionsAsync() { return [{ key: 'c', name: 'theme', libraryName: 'Bureau' }]; },
    async getVariablesInLibraryCollectionAsync() { return [{ key: 'marine', name: 'Marine/500', resolvedType: 'COLOR' }]; },
  } }, 'Bureau');
  assert.deepEqual(lecture, { etat: 'lu', catalogue: {
    version: 1, library: { nom: 'Bureau', cle: 'Bureau' },
    collections: [{ cle: 'c', nom: 'theme', role: 'theme', modes: [], etat: 'lue' }],
    variables: [{ cle: 'marine', nom: 'Marine/500', collection: 'c', type: 'COLOR', etat: 'non-chargee' }],
  } });
});
