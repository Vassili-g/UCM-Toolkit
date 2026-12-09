/**
 * La page `CONSTATS-UCM.html` commitée correspond à ce que le générateur écrit aujourd'hui, elle est autonome, et chaque code du
 * catalogue qui a une phrase y a sa carte. La génération rend les cartes des trois plugins par leurs conversions : elle dure
 * quelques secondes, donc elle se fait une fois par fichier de test.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { CODES_DES_CONSTATS, phraseDeConstat } from '@ucm-kit/core/controles';

import { CHEMIN_DES_CONSTATS, donneesDesConstats, genererConstats } from '../docs/inventaire/constats/generer-constats';

const racine = path.resolve(__dirname, '..');
const sansRetourChariot = (texte: string): string => texte.replace(/\r\n/g, '\n');

let page: string | undefined;
const generee = (): string => (page ??= genererConstats());

test('la page des constats commitée est à jour', () => {
  const commitee = sansRetourChariot(readFileSync(CHEMIN_DES_CONSTATS, 'utf8'));
  assert.ok(commitee === generee(), "La vue n'est plus à jour. Lancez `npm run vues`.");
});

test('la page des constats est autonome : ni ressource chargée, ni adresse', () => {
  const texte = generee();
  assert.deepEqual(texte.match(/\bsrc=(?!\\?"data:)|<link|@import/g), null);
  assert.deepEqual([...texte.matchAll(/url\((?!#|data:|"data:)[^)]{0,20}/g)].map((trouve) => trouve[0]), [], 'une feuille de style charge une ressource');
  assert.deepEqual([...new Set([...texte.matchAll(/https?:\/\/[^"' )<\\]*/g)].map((trouve) => trouve[0]))].filter((adresse) => decodeURIComponent(adresse) !== 'http://www.w3.org/2000/svg'), []);
});

test("l'inventaire renvoie vers la page des constats", () => {
  assert.ok(readFileSync(path.join(racine, 'docs', 'inventaire', 'gabarit.html'), 'utf8').includes('href="CONSTATS-UCM.html"'));
  assert.ok(readFileSync(path.join(racine, 'INVENTAIRE-UCM.html'), 'utf8').includes('href="CONSTATS-UCM.html"'));
});

test('aucune carte de la page ne cite un objet deux fois ni ne s’écarte des règles de la carte', () => {
  assert.deepEqual(donneesDesConstats().anomalies, []);
});

/** L'instantané des phrases du kit : un cas porte un constat et le contexte où il se lit. */
interface Instantane {
  readonly contextes: Record<string, { composant: string; variants: { id: string; nom: string }[]; layers: [string, string][] }>;
  readonly cas: readonly { contexte: string; constat: Parameters<typeof phraseDeConstat>[0] }[];
}

test('aucun code du catalogue qui a une phrase ne manque à la page des constats', () => {
  const instantane = JSON.parse(readFileSync(path.join(racine, 'packages', 'kit', 'tests', 'fixtures', 'phrases-des-constats.json'), 'utf8')) as Instantane;
  const catalogue = new Set<string>(CODES_DES_CONSTATS.map(({ code }) => code));
  const avecPhrase = new Set<string>();
  for (const { contexte, constat } of instantane.cas) {
    if (!catalogue.has(constat.code)) continue;
    const { composant, variants, layers } = instantane.contextes[contexte];
    if (constat.type === 'info' || phraseDeConstat(constat, { composant, variants, layers: new Map(layers) }) !== null) avecPhrase.add(constat.code);
  }
  assert.ok(avecPhrase.size > 40, `l'instantané ne donne plus que ${avecPhrase.size} codes à phrase`);
  const donnees = donneesDesConstats();
  const surLaPage = new Set(donnees.plugins.flatMap((plugin) => plugin.cartes.flatMap((carte) => (carte.code === undefined ? [] : [carte.code]))));
  assert.deepEqual([...avecPhrase].filter((code) => !surLaPage.has(code)).sort(), [], 'ces codes ont une phrase et pas de carte');
  const sansCarte = new Set(donnees.sansCarte.map(({ code }) => code));
  for (const { code } of CODES_DES_CONSTATS) {
    assert.ok(surLaPage.has(code) || sansCarte.has(code), `${code} n'a ni carte ni raison de manquer sur la page`);
    assert.ok(!(surLaPage.has(code) && sansCarte.has(code)), `${code} a une carte et se dit sans carte`);
  }
});
