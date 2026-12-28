/** P58, 11.5 : une carte réunit les défauts d'un composant quand il en a au moins deux ; les autres constats gardent leur regroupement. Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { rangerLesAlias, type Constat } from '../src/controles/index.js';

const CORRECTION = { corrections: [{ id: 'k', sorte: 'alias-de-mode' as const, cible: {}, avant: null, apres: { nom: 'x' }, aRelire: { regle: '', avant: null } }] };
const constat = (id: string, faits: Constat['faits'], plus: Partial<Constat> = {}): Constat => ({ id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits, ...plus });
const attendu = (variable: string, faits: Constat['faits'] = {}, plus: Partial<Constat> = {}) =>
  constat(`attendu ${variable}`, { genre: 'alias-attendu', collection: 'Ambiance', sorte: 'couleur', cibles: 'Teintes', variable, modes: 'Jour', ...faits }, plus);
const entre = (chemin: string, faits: Constat['faits'] = {}) =>
  constat(`entre ${chemin}`, { genre: 'alias-entre-groupes', collection: 'Teinte', groupeA: 'jour', groupeB: 'nuit', groupe: 'nuit', autreGroupe: 'jour', sorte: 'couleur', variable: `Teinte/${chemin}`, exception: `alias:${chemin}`, renduIdentique: 'non', ...faits }, CORRECTION);
const DOSSIERS = [{ collection: 'Ambiance', dossier: 'pieces' }, { collection: 'Teinte', dossier: 'nuit/pieces' }];
const forme = (constats: Constat[], dossiers = DOSSIERS) => rangerLesAlias(constats, dossiers)
  .map(({ composant, defauts }) => [composant?.nom ?? null, ...defauts.map(({ etat, constats: membres }) => `${etat} ${membres.length}`)]);

test('12.1 les corrections sans effet de plusieurs règles et dossiers se rangent par collection et sorte', () => {
  const constats = [attendu('pieces/banniere/fond', { renduIdentique: 'oui' }, CORRECTION), attendu('gris/a', { renduIdentique: 'oui', cibles: 'Autres' }, CORRECTION), entre('nuit/autre/b', { collection: 'Ambiance', renduIdentique: 'oui' }), attendu('hors/c', { collection: 'Autre', renduIdentique: 'oui' }, CORRECTION), attendu('choix', {}, { question: { id: 'q', candidats: [] } })];
  assert.deepEqual(forme(constats), [[null, 'question 1'], [null, 'correction 3'], [null, 'correction 1']]);
});

test('12.1 les absences se rangent par collection, sorte et raison du lien manquant', () => {
  const constats = [attendu('a', { sansCandidate: 'aucune' }), attendu('b', { cibles: 'Autre', sansCandidate: 'lecture-partielle' }), attendu('c', { modes: '', modesAilleurs: 'Jour', collectionsCitees: 'Autres' }), attendu('d', { genre: 'mode-croise' }), entre('nuit/autre/e', { sansCorrection: 1 }), entre('nuit/autre/f', { autreGroupe: 'soir', groupeA: 'soir' })].map((c) => (c.faits.genre === 'alias-entre-groupes' ? { ...c, correction: undefined, corrections: undefined } : c));
  // Audit constats-d-alias-lisibles-002 : un lien vers un autre mode ou un autre groupe a son titre et son geste à lui.
  assert.deepEqual(forme(constats), [[null, 'corriger 2'], [null, 'corriger 1'], [null, 'corriger 1'], [null, 'corriger 1'], [null, 'corriger 1']]);
});

test('hors composant, une variable saisie ne partage pas la carte d’une variable qui a aussi un lien (audit constats-d-alias-lisibles-012)', () => {
  const constats = [attendu('a', { sansCandidate: 'aucune', modesAilleurs: 'Nuit', collectionsCitees: 'Autres' }), attendu('b', { sansCandidate: 'aucune' }), attendu('c', { sansCandidate: 'aucune' })];
  assert.deepEqual(forme(constats), [[null, 'corriger 1'], [null, 'corriger 2']]);
});

test('dans un composant, les liens vers deux autres groupes font deux défauts (audit constats-d-alias-lisibles-001)', () => {
  const constats = [entre('nuit/pieces/banniere/fond'), entre('nuit/pieces/banniere/bord', { groupeA: 'contraste', autreGroupe: 'contraste' }), entre('nuit/pieces/banniere/texte')];
  assert.deepEqual(forme(constats), [['banniere', 'question 2', 'question 1']]);
});

test('12.4 les couleurs blanches d’un seul mode forment leur défaut hors composant avant tout calcul d’effet, et une blanche sans effet reste une correction', () => {
  const blanc = (r: number) => JSON.stringify({ r, g: 1, b: 1, a: 1 });
  const reprise = (variable: string, r: number, renduIdentique: string) => attendu(variable, { memeQueLesAutresModes: 'oui', valeurAvant: blanc(r), renduIdentique }, CORRECTION);
  const constats = [reprise('pieces/banniere/a', 1, 'non'), reprise('pieces/banniere/b', 1, 'non'), reprise('pieces/banniere/c', 0, 'non'), reprise('pieces/banniere/d', 1, 'oui')];
  assert.deepEqual(forme(constats, []), [[null, 'question 2'], [null, 'question 1'], [null, 'correction 1']]);
});

test('un composant à deux défauts a une carte, question d’abord, puis à corriger, puis correction', () => {
  const constats = [
    attendu('pieces/banniere/fond', { renduIdentique: 'oui' }, CORRECTION), attendu('pieces/banniere/trait'), entre('nuit/pieces/banniere/texte'), entre('nuit/pieces/Banniere/signe'),
  ];
  assert.deepEqual(forme(constats), [['banniere', 'question 2', 'corriger 1', 'correction 1']]);
  assert.deepEqual(rangerLesAlias(constats, DOSSIERS)[0].composant!.collections, ['Ambiance', 'Teinte']);
});

test('sans dossier coché, aucune carte ne nomme de composant et chacune a un seul défaut', () => {
  const cartes = rangerLesAlias([attendu('pieces/banniere/fond', { renduIdentique: 'oui' }, CORRECTION), attendu('pieces/banniere/trait'), entre('nuit/pieces/banniere/texte')]);
  assert.equal(cartes.length, 3);
  assert.ok(cartes.every(({ composant, defauts }) => composant === undefined && defauts.length === 1));
});

test('les composants dont le seul défaut n’a pas de correction rejoignent la carte de leur règle', () => {
  assert.deepEqual(forme([attendu('pieces/banniere/fond'), attendu('pieces/puce/fond'), attendu('gris/fond')]), [[null, 'corriger 3']]);
  assert.deepEqual(forme([attendu('pieces/banniere/fond'), attendu('pieces/banniere/trait')]), [['banniere', 'corriger 2']]);
});

test('un composant à un seul défaut avec réponse garde une carte à son nom', () => {
  assert.deepEqual(forme([entre('nuit/pieces/banniere/texte'), entre('nuit/pieces/banniere/fond'), entre('nuit/pieces/puce/fond')]), [['banniere', 'question 2'], ['puce', 'question 1']]);
});

test('une variable posée dans le dossier coché n’est d’aucun composant', () => {
  assert.deepEqual(forme([attendu('pieces/commun'), attendu('pieces/banniere/fond', { renduIdentique: 'oui' }, CORRECTION)]), [[null, 'corriger 1'], ['banniere', 'correction 1']]);
});

test('le dossier hors règle d’un composant est un de ses défauts', () => {
  const dossier = constat('dossier', { genre: 'dossier-hors-regle', collection: 'Ambiance', cibles: 'Teintes', dossier: 'pieces/banniere/marge' });
  assert.deepEqual(forme([dossier, attendu('pieces/banniere/fond')]), [['banniere', 'question 1', 'corriger 1']]);
});

test('reprendre les liens des autres modes est une seule question, avec les variables dont la couleur ne change pas', () => {
  const reprise = { memeQueLesAutresModes: 'oui' };
  const constats = [
    attendu('pieces/puce/a', { ...reprise, renduIdentique: 'oui' }, CORRECTION), attendu('pieces/puce/b', { ...reprise, renduIdentique: 'non' }, CORRECTION),
    attendu('pieces/puce/c', { ...reprise, renduIdentique: 'oui', modes: 'Nuit' }, CORRECTION),
  ];
  assert.deepEqual(forme(constats), [['puce', 'question 2', 'correction 1']]);
});

test('hors composant, une correction qui change l’écran ne partage pas la carte de celles qui ne changent rien', () => {
  const constats = [attendu('gris/a', { renduIdentique: 'oui' }, CORRECTION), attendu('gris/b', { renduIdentique: 'non' }, CORRECTION), attendu('gris/c', { renduIdentique: 'oui', parDossierDeMode: 'oui' }, CORRECTION)];
  assert.deepEqual(forme(constats), [[null, 'question 1'], [null, 'correction 2']]);
});

test('chaque constat est dans une carte et une seule ; un écart gardé n’y est pas', () => {
  const constats = [attendu('pieces/banniere/fond'), attendu('gris/a'), entre('nuit/pieces/banniere/texte'), entre('nuit/pieces/banniere/voile', { garde: 'oui' }), attendu('gris/b', {}, { question: { id: 'q', candidats: [] } })];
  const ranges = rangerLesAlias(constats, DOSSIERS).flatMap(({ defauts }) => defauts.flatMap(({ constats: membres }) => membres.map(({ id }) => id)));
  assert.deepEqual([...ranges].sort(), constats.map(({ id }) => id).filter((id) => !id.includes('voile')).sort());
});

test('un mode dont le nom porte « , » compte pour un seul mode : la couleur blanche garde son défaut', () => {
  const blanc = (r: number) => JSON.stringify({ r, g: 1, b: 1, a: 1 });
  const reprise = (variable: string, r: number): Constat => ({
    id: variable, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
    faits: { genre: 'alias-attendu', collection: 'Ambiance', sorte: 'couleur', cibles: 'Teintes', variable, modes: 'Dark, HC', nombreDeModes: 1, memeQueLesAutresModes: 'oui', valeurAvant: blanc(r), renduIdentique: 'non' },
    corrections: [{ id: 'k', sorte: 'alias-de-mode' as const, cible: {}, avant: null, apres: { nom: 'x' }, aRelire: { regle: '', avant: null } }],
  });
  assert.equal(rangerLesAlias([reprise('pieces/a', 1), reprise('pieces/c', 0)], []).flatMap(({ defauts }) => defauts).length, 2);
});

test('dans un composant, les couleurs blanches d’un mode gardent leur défaut, et une correction sans effet rejoint la question des autres', () => {
  const reprise = (nom: string, r: number, renduIdentique = 'non') => attendu(`pieces/puce/${nom}`, { nombreDeModes: 1, memeQueLesAutresModes: 'oui', valeurAvant: JSON.stringify({ r, g: 1, b: 1, a: 1 }), renduIdentique }, CORRECTION);
  assert.deepEqual(forme([reprise('a', 1), reprise('b', 1), reprise('c', 0)]), [['puce', 'question 2', 'question 1']]);
  assert.deepEqual(forme([reprise('a', 1), reprise('b', 1), reprise('c', 0), reprise('d', 0, 'oui')]), [['puce', 'question 2', 'question 2']]);
});
