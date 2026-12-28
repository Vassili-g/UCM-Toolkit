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

test('12.1 quatre modes de valeurs 4, 8, 12, 12 donnent trois entrées dans leur ordre', () => {
  const lu = catalogue([]);
  lu.collections[0].modes = ['A', 'B', 'C', 'D'].map(id => ({ id, nom: id }));
  lu.variables.push({ cle: 'mesure', nom: 'mesure', collection: 'Teinte', type: 'FLOAT', etat: 'presente', valeurs: Object.fromEntries([4, 8, 12, 12].map((valeur, i) => [['A', 'B', 'C', 'D'][i], { valeur }])) });
  const constat = { id: 'mesure', code: 'C63' as const, type: 'corriger' as const, famille: 'liaisons' as const, variants: [], layers: [], faits: { genre: 'alias-attendu', cle: 'mesure', collection: 'Teinte', idsDesModes: 'A\nB\nC\nD' } };
  poserLesEffetsDAlias(lu, [constat]);
  assert.deepEqual(JSON.parse(String((constat.faits as Record<string, unknown>).valeursParMode)), [{ modes: ['A'], valeur: '4' }, { modes: ['B'], valeur: '8' }, { modes: ['C', 'D'], valeur: '12' }]);
});

test('12.1 un alias entre groupes sans correction garde les valeurs de tous ses modes jugés', () => {
  const texte = effets(fichier().filter(v => v.nom !== 'nuit/ton/encre')).find(c => c.faits.cle === 'nuit/bloc/texte')!;
  assert.equal(texte.corrections, undefined);
  assert.deepEqual(JSON.parse(String(texte.faits.valeursParMode)), [{ modes: ['Lune', 'Mer'], valeur: '#FFFFFF' }, { modes: ['Bois'], valeur: '#AF9974' }]);
});

test('12.1 une même valeur reliée à deux cibles garde deux entrées', () => {
  const lu = catalogue(fichier());
  const constats = controlerLesPairesDeGroupes(lu, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  const texte = constats[0];
  texte.corrections![1].apres.cle = 'nuit/ton/fond';
  poserLesEffetsDAlias(lu, constats);
  assert.deepEqual(JSON.parse(String(texte.faits.valeursParMode)), [{ modes: ['Lune'], valeur: '#FFFFFF' }, { modes: ['Mer'], valeur: '#FFFFFF' }, { modes: ['Bois'], valeur: '#AF9974' }]);
});

test('12.1 quatre couleurs sans scope ne prouvent aucune paire ni réponse partielle', () => {
  const autres = ['anneau', 'trait'].map(nom => variable(`nuit/bloc/${nom}`, ['#AF9974', '#AF9974', '#AF9974']));
  const constats = effets([...fichier(), ...autres]);
  assert.ok(constats.every(constat => lireLesContrastes(constat).length === 0 && constat.faits.partielle === undefined));
  const scopes = effets([...fichier([['TEXT_FILL'], ['FRAME_FILL']]), ...autres.map(v => ({ ...v, scopes: ['STROKE_COLOR'] }))]);
  assert.equal(lireLesContrastes(scopes[0])[0].sensConnu, true);
  assert.equal(scopes[0].faits.partielle, 'garder');
});

test('12.1 cinq couleurs sans scope ne gardent que les pertes à vérifier', () => {
  const autres = ['anneau', 'trait', 'accent'].map(nom => variable(`nuit/bloc/${nom}`, ['#888888', '#888888', '#888888']));
  const constats = effets([...fichier(), ...autres]);
  const pertes = JSON.parse(String(constats[0].faits.pertesAVerifier));
  assert.ok(pertes.length > 0);
  assert.ok(pertes.every((p: { lignes: { etat: string }[] }) => p.lignes.every(ligne => ligne.etat === 'perte')));
  assert.deepEqual(lireLesContrastes(constats[0]), []);
  assert.ok(constats.every(c => c.faits.partielle === undefined));
});

test('12.1 une perte sans scope de 11,9 à 2,3 disparaît si son homologue déclaré est illisible', () => {
  const uniforme = (nom: string, couleur: string) => variable(nom, MODES.map(() => couleur));
  const variables = [uniforme('jour/ton/encre', '#FFFFFF'), uniforme('nuit/ton/encre', '#6D6D6D'),
    variable('nuit/bloc/encre', 'jour/ton/encre'), uniforme('nuit/bloc/fond', '#373737'),
    ...['a', 'b', 'c'].map(nom => uniforme(`nuit/bloc/${nom}`, '#999999'))];
  const juger = (opposes: VariableDuCatalogue[]) => {
    const lu = catalogue([...variables, ...opposes]);
    const constats = controlerLesPairesDeGroupes(lu, [paire]).filter(c => c.faits.genre === 'alias-entre-groupes');
    poserLesEffetsDAlias(lu, constats, [], undefined, [paire]);
    return JSON.parse(String(constats[0].faits.pertesAVerifier ?? '[]')) as { encre: string; fond: string; lignes: { etat: string; avant: { contraste: number }; apres: { contraste: number } }[] }[];
  };
  const perte = (paires: ReturnType<typeof juger>) => paires.find(p => [p.encre, p.fond].includes('nuit/bloc/encre') && [p.encre, p.fond].includes('nuit/bloc/fond'));
  assert.deepEqual(perte(juger([]))?.lignes.map(l => [l.etat, l.avant.contraste, l.apres.contraste]), MODES.map(() => ['perte', 11.9, 2.3]));
  assert.equal(perte(juger([uniforme('jour/bloc/encre', '#888888'), uniforme('jour/bloc/fond', '#888888')])), undefined);
  assert.ok(perte(juger([uniforme('jour/bloc/encre', '#FFFFFF'), uniforme('jour/bloc/fond', '#373737')])));
});

test('12.1 seuls les modes jugés donnent une valeur et une cible différente sépare deux valeurs identiques', () => {
  const lu = catalogue(fichier());
  const constats = controlerLesPairesDeGroupes(lu, [paire]).filter(c => c.faits.genre === 'alias-entre-groupes');
  const texte = constats[0];
  texte.corrections = texte.corrections!.filter(c => c.cible.mode !== 'Mer');
  texte.corrections.find(c => c.cible.mode === 'Bois')!.apres.cle = 'nuit/ton/fond';
  texte.faits.idsDesModes = 'Lune\nBois';
  poserLesEffetsDAlias(lu, constats);
  assert.deepEqual(JSON.parse(String(texte.faits.valeursParMode)), [{ modes: ['Lune'], valeur: '#FFFFFF' }, { modes: ['Bois'], valeur: '#AF9974' }]);
});
