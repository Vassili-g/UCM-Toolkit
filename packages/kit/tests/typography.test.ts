/**
 * La table « nom de graisse → poids » est une autorité unique : ce test
 * la tient, et il tient surtout ce qu'elle refuse de faire.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { chasseDuStyle, estStyleItalique, nomsDeGraisseConnus, poidsDeGraisse } from '../src/format/typography.js';

test('un nom de graisse Figma se traduit en poids CSS', () => {
  assert.equal(poidsDeGraisse('Regular'), 400);
  assert.equal(poidsDeGraisse('SemiBold'), 600);
  assert.equal(poidsDeGraisse('Bold'), 700);
});

test('la casse et les séparateurs ne comptent pas', () => {
  // Figma écrit « SemiBold », un designer écrit « Semi Bold », un export
  // d'ailleurs écrit « semi-bold » : les trois nomment la même graisse.
  const attendu = poidsDeGraisse('SemiBold');
  for (const ecriture of ['semibold', 'Semi Bold', 'semi-bold', 'SEMI_BOLD']) {
    assert.equal(poidsDeGraisse(ecriture), attendu, ecriture);
  }
});

test('les deux conventions de nom d’une même graisse tombent au même endroit', () => {
  // Selon les fontes, Figma produit `ExtraLight` ou `UltraLight`.
  assert.equal(poidsDeGraisse('ExtraLight'), poidsDeGraisse('UltraLight'));
  assert.equal(poidsDeGraisse('ExtraBold'), poidsDeGraisse('UltraBold'));
  assert.equal(poidsDeGraisse('SemiBold'), poidsDeGraisse('DemiBold'));
  assert.equal(poidsDeGraisse('Black'), poidsDeGraisse('Heavy'));
});

test('un nom inconnu rend null, et ne se replie jamais sur « normal »', () => {
  // Replier sur 400 ferait disparaître l'information : le design system emploie
  // un vocabulaire que cette table ne couvre pas, et c'est à l'appelant d'en
  // décider, le preset garde la valeur telle quelle, un autre avertira.
  assert.equal(poidsDeGraisse('Chunky'), null);
  assert.equal(poidsDeGraisse(''), null);
  assert.equal(poidsDeGraisse(undefined), null);
  assert.equal(poidsDeGraisse(600), null);
});

test('poidsDeGraisse lit la graisse sans ses mots italiques', () => {
  const attendus: [string, number][] = [
    ['Bold Italic', 700], ['SemiBoldItalic', 600], ['Light Italic', 300], ['Regular Italic', 400],
    ['Italic', 400], ['Oblique', 400], ['Bold Oblique', 700], ['bold-italique', 700],
  ];
  for (const [nom, poids] of attendus) assert.equal(poidsDeGraisse(nom), poids, nom);
  assert.equal(poidsDeGraisse('Chunky Italic'), null);
  assert.equal(poidsDeGraisse(' '), null);
});

test('la table est déclarée sous sa forme normalisée', () => {
  // Une clé écrite « Semi Bold » dans la table ne serait jamais atteinte : la
  // comparaison normalise le nom reçu, pas les clés.
  for (const nom of nomsDeGraisseConnus()) {
    assert.match(nom, /^[a-z0-9]+$/, nom);
    assert.equal(typeof poidsDeGraisse(nom), 'number', nom);
  }
  assert.ok(nomsDeGraisseConnus().length > 0, 'la table est vide');
});

test('estStyleItalique trouve Italic ou Oblique dans un style de police qui porte aussi la graisse', () => {
  // Figma écrit la graisse et l'italique dans le même nom : « Bold Italic ».
  for (const nom of ['Italic', 'Bold Italic', 'SemiBoldItalic', 'Light Oblique', 'Gras Italique']) {
    assert.equal(estStyleItalique(nom), true, nom);
  }
  for (const nom of ['Regular', 'Bold', '', undefined, 42]) {
    assert.equal(estStyleItalique(nom), false, String(nom));
  }
});

test('les noms courants des fonderies et les mots de chasse donnent une graisse', () => {
  const attendus: [string, number][] = [
    ['Hairline', 100], ['Semilight', 350], ['Semi Light', 350], ['Roman', 400], ['Book Oblique', 400],
    ['ExtraBlack', 950], ['Extra Black', 950], ['Condensed Bold', 700], ['Condensed Medium', 500],
    ['SemiCondensed ExtraBold Italic', 800], ['Wide Light', 300],
    ['Extra Compressed Light', 300], ['Ultra Narrow Bold', 700], ['Semi Extended Medium', 500], ['ExtraWide Black', 900], ['Extra Light', 200],
  ];
  for (const [nom, poids] of attendus) assert.equal(poidsDeGraisse(nom), poids, nom);
  assert.equal(poidsDeGraisse('Condensed Chunky'), null);
  assert.equal(poidsDeGraisse('Condensed'), null, 'un nom fait des seuls mots de chasse ne nomme aucune graisse');
});

test('chasseDuStyle donne le mot-clé CSS de font-stretch', () => {
  const attendus: [unknown, string | null][] = [
    ['Condensed Bold', 'condensed'], ['SemiCondensed ExtraBold Italic', 'semi-condensed'], ['Ultra Condensed Light', 'ultra-condensed'],
    ['Bold Extended', 'expanded'], ['Extra Compressed Light', 'extra-condensed'], ['Ultra Wide Bold', 'ultra-expanded'], ['ExtraLight Narrow', 'condensed'], ['Wide', 'expanded'], ['Bold', null], ['Italic', null], [undefined, null],
  ];
  for (const [nom, chasse] of attendus) assert.equal(chasseDuStyle(nom), chasse, String(nom));
});

test('un nom que tout objet JavaScript porte n’est pas une graisse', () => {
  for (const nom of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__']) assert.equal(poidsDeGraisse(nom), null, nom);
});
