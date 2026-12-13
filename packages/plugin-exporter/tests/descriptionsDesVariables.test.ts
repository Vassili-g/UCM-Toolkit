/** Les descriptions de variables dans les feuilles publiées et leur comparaison entre publications. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import type { TokenDeDocument } from '@ucm-kit/core/format';
import { indexerTokensDtcg } from '@ucm-kit/core/lecteurs/navigateur';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { collection, fichierDeVariables, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { avecLaMarqueDuFormat3 } from './aides/marqueDuFormat3';

function publication(description?: string) {
  const groupe = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const fond = variable(groupe, 'fond', 'fond', 'FLOAT', [8, 16]);
  if (description !== undefined) Object.assign(fond, { description });
  return JSON.parse(construireLesTokens(lectureDuFichier(avecDesCles({
    collections: [groupe], variables: [fond], textStyles: [],
  }))).content);
}

test('la description se publie entre le type et les extensions', () => {
  const feuille = publication('Fond des cartes').theme.fond;
  assert.equal(feuille.$description, 'Fond des cartes');
  assert.deepEqual(Object.keys(feuille), ['$value', '$type', '$description', '$extensions']);
  assert.equal(publication('  Fond des cartes  ').theme.fond.$description, '  Fond des cartes  ');
});

test('une variable sans propriété description ne publie pas de description', () => {
  assert.equal('$description' in publication().theme.fond, false);
});

for (const description of ['', ' \t\n ']) {
  test(`une description ${description === '' ? 'vide' : 'faite d’espaces'} ne se publie pas`, () => {
    assert.equal('$description' in publication(description).theme.fond, false);
  });
}

test('retirer les descriptions retrouve les octets du format 3 hors marque de version', () => {
  const fichier = fichierDeVariables();
  for (const variable of fichier.variables) Object.assign(variable, { description: 'Description inventée' });
  const arbre = JSON.parse(construireLesTokens(lectureDuFichier(fichier)).content);
  const feuilles = indexerTokensDtcg(arbre);
  assert.ok(feuilles.size > 50);
  assert.ok([...feuilles.values()].every((feuille) => (feuille as TokenDeDocument).$description === 'Description inventée'));
  const sansDescriptions = JSON.parse(JSON.stringify(arbre, (cle, valeur) => cle === '$description' ? undefined : valeur));
  const contenu = avecLaMarqueDuFormat3(serializeJson(new Map(Object.entries(sansDescriptions))));
  assert.equal(Buffer.byteLength(contenu), 6663);
  assert.equal(createHash('sha256').update(contenu).digest('hex'), '68c14ba64dd5d692152551207924a03a85de1c8d35fce5c72aa83875ffeba9a3');
});

test('deux publications dont seule la description change donnent une feuille modifiée', () => {
  const avant = aplatirLesTokens(publication('Fond des cartes'));
  const apres = aplatirLesTokens(publication('Fond des panneaux'));
  const changements = comparerLesTokens(avant, apres);
  assert.equal(changements.length, 1);
  assert.equal(changements[0].nature, 'modifiee');
  assert.equal(changements[0].apres?.p, 'theme.fond');
  assert.deepEqual(avant.f[0].v, apres.f[0].v);
});
