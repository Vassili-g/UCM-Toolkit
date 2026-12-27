/** P58, 11.3 et 11.4 : ce que les corrections d'alias changent à l'écran, mode par mode, et la réponse partielle. Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, lireLesContrastes, lireLesRendus, poserLesEffetsDAlias, type CatalogueDeReference, type ChoixDePaire, type VariableDuCatalogue } from '../src/controles/index.js';

const MODES = ['Lune', 'Mer', 'Bois'];
const hexa = (code: string) => { const n = (i: number) => parseInt(code.slice(i, i + 2), 16) / 255; return { r: n(1), g: n(3), b: n(5), a: 1 }; };
/** Une couleur saisie par mode, ou un alias pour tous. */
const variable = (nom: string, valeurs: readonly string[] | string, scopes?: string[]): VariableDuCatalogue => ({
  cle: nom, nom, collection: 'Teinte', type: 'COLOR', etat: 'presente', ...(scopes ? { scopes } : {}),
  valeurs: Object.fromEntries(MODES.map((mode, i) => [mode, typeof valeurs === 'string' ? { alias: valeurs } : { valeur: hexa(valeurs[i]) }])),
});
const paire: ChoixDePaire = { collection: 'Teinte', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };
const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference =>
  ({ version: 1, architecture: 'libre', library: null, collections: [{ cle: 'Teinte', nom: 'Teinte', role: null, etat: 'lue', modes: MODES.map((id) => ({ id, nom: id })) }], variables });
function effets(variables: VariableDuCatalogue[]) {
  const lu = catalogue(variables);
  const constats = controlerLesPairesDeGroupes(lu, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  poserLesEffetsDAlias(lu, constats);
  return constats;
}

/** Le texte et le fond de nuit citent jour. Relier les deux corrige Lune et Mer, et rend Bois illisible : seul le fond doit changer. */
const fichier = (scopes: readonly string[][] = []) => [
  variable('jour/ton/encre', ['#FFFFFF', '#FFFFFF', '#AF9974']), variable('nuit/ton/encre', ['#FFFFFF', '#FFFFFF', '#202939']),
  variable('jour/ton/fond', ['#FFFFFF', '#FFFFFF', '#202939']), variable('nuit/ton/fond', ['#202939', '#202939', '#202939']),
  variable('nuit/bloc/texte', 'jour/ton/encre', scopes[0]), variable('nuit/bloc/fond', 'jour/ton/fond', scopes[1]),
];

test('chaque mode donne ses couleurs, son contraste, et dit si la correction le gagne ou le perd', () => {
  const [texte, fond] = effets(fichier());
  assert.deepEqual(lireLesContrastes(texte).map(({ encre, fond: dessous, lignes }) => [encre, dessous, ...lignes.map(({ mode, etat, avant, apres, partielle }) => [mode, etat, avant.contraste, apres.contraste, partielle!.contraste])]), [
    ['nuit/bloc/texte', 'nuit/bloc/fond', ['Lune', 'gain', 1, 14.6, 14.6], ['Mer', 'gain', 1, 14.6, 14.6], ['Bois', 'perte', 5.3, 1, 5.3]],
  ]);
  assert.deepEqual(lireLesContrastes(fond), []);
});

test('la réponse partielle garde le lien dont la correction rend Bois illisible', () => {
  assert.deepEqual(effets(fichier()).map(({ faits }) => [faits.cle, faits.partielle]), [['nuit/bloc/texte', 'garder'], ['nuit/bloc/fond', 'relier']]);
});

test('sans perte, ou quand tout se perd, il n’y a pas de réponse partielle', () => {
  const gagnant = fichier().map((v) => (v.nom === 'nuit/ton/encre' ? variable(v.nom, ['#FFFFFF', '#FFFFFF', '#AF9974']) : v));
  assert.ok(effets(gagnant).every(({ faits }) => faits.partielle === undefined));
  const perdant = [variable('jour/ton/encre', ['#FFFFFF', '#FFFFFF', '#FFFFFF']), variable('nuit/ton/encre', ['#202939', '#202939', '#202939']), variable('nuit/bloc/texte', 'jour/ton/encre'), variable('nuit/bloc/fond', ['#202939', '#202939', '#202939'])];
  const [constat, ...autres] = effets(perdant);
  assert.equal(autres.length, 0);
  assert.equal(constat.faits.partielle, undefined);
  assert.deepEqual(lireLesContrastes(constat)[0].lignes.map(({ etat, partielle }) => [etat, partielle]), MODES.map(() => ['perte', undefined]));
});

test('les scopes disent quel est le texte, et écartent une paire qui n’en a pas', () => {
  const [texte] = effets(fichier([['FRAME_FILL'], ['TEXT_FILL']]));
  assert.deepEqual(lireLesContrastes(texte).map(({ encre, fond, sensConnu }) => [encre, fond, sensConnu]), [['nuit/bloc/fond', 'nuit/bloc/texte', true]]);
  const constats = effets(fichier([['TEXT_FILL'], ['TEXT_FILL']]));
  assert.ok(constats.every((constat) => lireLesContrastes(constat).length === 0 && constat.faits.partielle === undefined));
});

test('deux couleurs lisibles dans une minorité de modes ne sont pas un texte sur son fond', () => {
  const textes = [
    variable('jour/ton/encre', ['#202939', '#202939', '#FFFFFF']), variable('nuit/ton/encre', ['#202939', '#202939', '#202939']),
    variable('nuit/bloc/texte', 'jour/ton/encre'), variable('nuit/bloc/titre', ['#202939', '#202939', '#202939']),
  ];
  assert.deepEqual(effets(textes).map(lireLesContrastes), [[]]);
});

test('les rendus ne gardent que les modes où la couleur change', () => {
  const [texte] = effets(fichier());
  assert.deepEqual(Object.values(lireLesRendus(texte)).flat(), [{ mode: 'Bois', avant: '#AF9974', apres: '#202939' }, ...['Lune', 'Mer'].map((mode) => ({ mode, avant: '#FFFFFF', apres: '#FFFFFF' }))].sort((a, b) => MODES.indexOf(a.mode) - MODES.indexOf(b.mode)));
});
