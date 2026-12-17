/** Le refus de publication indique le style dont les variables manquent au dépôt. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireAvantEcriture } from '../src/depot';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const taille = 'typography.label.large.fontsize';
const hauteur = 'typography.label.large.lineheight';
const texte = (figmaName = 'label/large') => ({ figmaName, tokens: { fontSize: `{${taille}}`, lineHeight: `{${hauteur}}` } });

async function refus(contrat: object, tokens = '{}', enVol = false) {
  const branche = 'ucm-exporter/export-tokens-20260916-100000';
  const lecture = await lireAvantEcriture(
    forgeEnMemoire({ main: { 'tokens.json': tokens }, ...(enVol ? { [branche]: { 'tokens.json': '{}' } } : {}) },
      enVol ? [{ branche, url: null, creeeLe: null }] : []),
    { kind: 'component', filename: 'Badge.contract.json', content: JSON.stringify({ contractVersion: '15.0', ...contrat }), warnings: [] },
    { avecTokens: true },
  );
  assert.ok(lecture.refus);
  return lecture.refus;
}

test('un style de texte nomme ses deux variables absentes et renvoie à Architect', async () => {
  const message = await refus({ textStyles: { label: texte() } });
  assert.match(message, /style de texte « label\/large »/);
  for (const chemin of [taille, hauteur]) assert.ok(message.includes(`\`${chemin}\``));
  assert.match(message, /Ouvrez UCM Architect sur le fichier du composant/);
  assert.match(message, /mode Tokens.*catégorie Textes/);
  assert.match(message, /Architect propose de relier le style aux variables actuelles/);
  assert.match(message, /Relancez ensuite l'analyse/);
  assert.doesNotMatch(message, /publiez d'abord les tokens/);
});

test('une variable de calque hors style garde le refus actuel', async () => {
  assert.equal(await refus({ tokens: { radius: '{layout.radius.old}' } }),
    "Le composant utilise 1 variable absente des tokens du dépôt : `layout.radius.old`. Si elle est nouvelle, publiez d'abord les tokens. Sinon, remplacez-la par une variable actuelle dans Figma, puis relancez l'analyse.");
});

test('le refus des styles précède celui des variables de calques', async () => {
  const message = await refus({ tokens: { radius: '{layout.radius.old}' }, textStyles: { label: texte() } });
  assert.ok(message.indexOf('style de texte « label/large »') >= 0);
  assert.ok(message.indexOf('style de texte « label/large »') < message.indexOf('Le composant utilise 1 variable'));
  assert.match(message, /Le composant utilise 1 variable absente des tokens du dépôt : `layout.radius.old`/);
  assert.match(message, /Si elle est nouvelle, publiez d'abord les tokens/);
});

test("un style d'effet dont la couleur manque renvoie à Ombres", async () => {
  const message = await refus({ effectStyles: { raised: { figmaName: 'elevation/raised', effects: [{ type: 'drop-shadow', color: '{theme.shadow.old}' }] } } });
  assert.match(message, /style d'effet « elevation\/raised »/);
  assert.match(message, /^Le style d'effet « elevation\/raised » utilise une variable absente du dépôt/);
  assert.match(message, /`theme.shadow.old`/);
  assert.match(message, /mode Tokens.*catégorie Ombres/);
  assert.doesNotMatch(message, /publiez d'abord les tokens/);
});

test('quatre styles concernés donnent trois noms puis « et 1 autre »', async () => {
  const message = await refus({ textStyles: Object.fromEntries(['alpha', 'beta', 'gamma', 'delta'].map((nom) => [nom, texte(nom)])) });
  for (const nom of ['alpha', 'beta', 'gamma']) assert.ok(message.includes(`« ${nom} »`));
  assert.doesNotMatch(message, /« delta »/);
  assert.match(message, /^4 styles utilisent des variables absentes du dépôt/);
  assert.match(message, /et 1 autre/);
});

test('une variable citée par un style et un calque compte avec le style même avec une demande ouverte', async () => {
  const message = await refus({ textStyles: { label: texte() }, tokens: { size: `{${taille}}` } }, '{}', true);
  assert.match(message, /style de texte « label\/large »/);
  assert.doesNotMatch(message, /Le composant utilise|publiez d'abord les tokens/);
});

test("une variable de style dont la collection est exclue garde le geste de la collection, sans renvoi à Architect", async () => {
  const message = await refus({ textStyles: { label: texte() } }, JSON.stringify({
    $extensions: { 'com.ucm.selection': { collections: [{ prefixe: 'typography', exportee: false }] } },
  }));
  assert.doesNotMatch(message, /UCM Architect|style de texte « label\/large »/);
  assert.match(message, /collection non exportée « typography »/);
  assert.match(message, /Dans le mode Tokens d'UCM Exporter, cochez la collection « typography », puis republiez les tokens\./);
});
