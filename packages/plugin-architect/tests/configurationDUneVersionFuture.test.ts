/**
 * Ce qu'une version plus récente d'Architect a rangé dans le document survit à une écriture de celle-ci : règles d'alias, choix de paires, dossiers
 * de composants, choix des jeux, constats ignorés et leurs notes (audit architect-ecriture-018, 019, 021 à 023). Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fonctionAvecLaCouleur, fonctionAvecLaReponse, choisirPourUnePaire, choisirUnDossier, cocherLesEspaces } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { lireLesCollectionsRangees, lireLesChoixDesComposants, rangerLesCollections, lireLeChoixDesJeuxRange, lireLesChoixDePairesRanges, lireLesReglesRangees, rangerLeChoixDesJeux, rangerLeChoixDuComposant, rangerLesChoixDePaires, rangerLesDossiersDeComposants, rangerLesRegles } from '../src/ecriture/configuration';
import { ignorerUnRole } from '../src/ecriture/ignores';
import { atelierDEcriture } from './figmaDeTest';

type Cle = keyof typeof CLES_D_ARCHITECT;
function banc(cle: Cle, range: unknown) {
  const { api } = atelierDEcriture();
  const lire = (autre: Cle = cle): unknown => JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT[autre]) || 'null');
  api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT[cle], JSON.stringify(range));
  return { api: api as never, lire, poser: (autre: Cle, valeur: unknown) => api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT[autre], JSON.stringify(valeur)) };
}

const REGLE = { source: 'Marque', cible: 'Teintes', type: 'COLOR' as const };
const PAIRE = { collection: 'Teintes', a: 'clair', b: 'sombre', choix: 'fusionner', exceptions: [] };

test('une liste rangée dans une enveloppe inconnue refuse l’écriture et reste entière', () => {
  const avant = { version: 2, regles: [REGLE] };
  const { api, lire } = banc('reglesDAlias', avant);
  assert.equal(rangerLesRegles(api, [REGLE]), false);
  assert.deepEqual(lire(), avant);
});

test('un champ inconnu suit sa règle, et part avec elle', () => {
  const { api, lire } = banc('reglesDAlias', [{ ...REGLE, futur: { garde: true } }]);
  assert.equal(rangerLesRegles(api, choisirUnDossier(lireLesReglesRangees(api), 'Marque', 'COLOR', 'texte', 'voulu')), true);
  assert.deepEqual(lire(), [{ ...REGLE, dossiers: [{ dossier: 'texte', choix: 'voulu' }], futur: { garde: true } }]);
  assert.equal(rangerLesRegles(api, []), true);
  assert.equal(lire(), null);
});

test('une paire au choix inconnu reste quand une autre se règle, et refuse d’être remplacée', () => {
  const { api, lire } = banc('pairesDeGroupes', [PAIRE]);
  assert.equal(rangerLesChoixDePaires(api, choisirPourUnePaire(lireLesChoixDePairesRanges(api), 'Teintes', 'jour', 'nuit', 'comparer')), true);
  assert.deepEqual((lire() as { choix: string }[]).map(({ choix }) => choix), ['comparer', 'fusionner']);
  const avant = lire();
  assert.equal(rangerLesChoixDePaires(api, choisirPourUnePaire(lireLesChoixDePairesRanges(api), 'Teintes', 'sombre', 'clair', 'comparer')), false);
  assert.deepEqual(lire(), avant);
});

test('un dossier de composants au format inconnu reste rangé', () => {
  const { api, lire } = banc('dossiersDeComposants', [{ motif: 'pieces/*' }]);
  assert.equal(rangerLesDossiersDeComposants(api, [{ collection: 'Teintes', dossier: 'pieces' }]), true);
  assert.deepEqual(lire(), [{ collection: 'Teintes', dossier: 'pieces' }, { motif: 'pieces/*' }]);
});

test('le choix des jeux garde une propriété, une exception et un champ inconnus', () => {
  const { api, lire } = banc('jeuxDeStyles', { champs: ['taille', 'casse'], espaces: false, exceptions: [{ axe: 'x' }], futur: 1 });
  assert.equal(rangerLeChoixDesJeux(api, cocherLesEspaces(lireLeChoixDesJeuxRange(api), true)), true);
  assert.deepEqual(lire(), { champs: ['taille', 'casse'], espaces: true, exceptions: [{ axe: 'x' }], futur: 1 });
});

test('ignorer un rôle garde l’entrée et la note qu’Architect ne lit pas', () => {
  const { api, lire, poser } = banc('ignorer', ['C1:a', { id: 'C2:b' }]);
  poser('justificationsDesIgnores', { 'C2:b': { texte: 'Futur.', date: 1767225600000 } });
  const resultat = ignorerUnRole(api, 'surface/subtle', 'Raison.');
  assert.equal(resultat.ecrit, true);
  assert.deepEqual(lire(), ['C1:a', 'role-ucm:surface/subtle', { id: 'C2:b' }]);
  assert.deepEqual((lire('justificationsDesIgnores') as Record<string, unknown>)['C2:b'], { texte: 'Futur.', date: 1767225600000 });
});

test('cocher les espaces garde une association de mode inconnue et les champs inconnus d’une association lue', () => {
  const inconnue = { dossier: 'jour', collection: 'Teintes', mode: { id: 'm1' } };
  const lue = { dossier: 'nuit', collection: 'Teintes', mode: 'Sombre', futur: 1 };
  const { api, lire } = banc('jeuxDeStyles', { champs: ['taille'], espaces: false, exceptions: [{ style: 'Titre', champ: 'taille', note: 'x' }], modesDesDossiers: [inconnue, lue] });
  assert.equal(rangerLeChoixDesJeux(api, cocherLesEspaces(lireLeChoixDesJeuxRange(api), true)), true);
  assert.deepEqual(lire(), { champs: ['taille'], espaces: true, exceptions: [{ style: 'Titre', champ: 'taille', note: 'x' }], modesDesDossiers: [lue, inconnue] });
  const avant = lire();
  assert.equal(rangerLeChoixDesJeux(api, { ...lireLeChoixDesJeuxRange(api), modesDesDossiers: [{ dossier: 'jour', collection: 'Teintes', mode: 'Clair' }] }), false);
  assert.deepEqual(lire(), avant);
});

test('changer les collections d’un composant garde les champs inconnus de sa fonction, de ses mots et de ses mots décoratifs', () => {
  const fonction = { interactif: true, navigation: { cible: 'page' } };
  const { api, lire } = banc('collectionsParComposant', [{ cle: 'b', nom: 'Bouton', unites: ['a'], mots: { Taille: { petit: 'small', grand: { mot: 'large' } }, Futur: 1 }, decoratifs: ['ombre', { mot: 'halo' }], fonction }]);
  assert.equal(rangerLeChoixDuComposant(api, 'b', { nom: 'Bouton', unites: ['z'], mots: { Taille: { petit: 'sm' } } }), true);
  assert.deepEqual(lire(), [{ cle: 'b', nom: 'Bouton', unites: ['z'], mots: { Taille: { petit: 'sm', grand: { mot: 'large' } }, Futur: 1 }, decoratifs: ['ombre', { mot: 'halo' }], fonction }]);
  assert.equal(rangerLeChoixDuComposant(api, 'b', { nom: 'Bouton', unites: ['z'], fonction: { interactif: false } }), true);
  assert.deepEqual((lire() as { fonction: unknown }[])[0].fonction, { interactif: false, navigation: { cible: 'page' } });
});

test('ignorer un rôle garde les champs inconnus de la note d’un autre constat', () => {
  const { api, lire, poser } = banc('ignorer', ['C1:a']);
  const note = { texte: 'Choix.', date: '2026-12-01T00:00:00.000Z', auteur: { id: 'd1' } };
  poser('justificationsDesIgnores', { 'C1:a': note });
  assert.equal(ignorerUnRole(api, 'surface/subtle', 'Raison.').ecrit, true);
  assert.deepEqual((lire('justificationsDesIgnores') as Record<string, unknown>)['C1:a'], note);
});

for (const [nom, contenu] of [
  ['la réponse de dossier inconnue', { dossiers: [{ dossier: 'texte', choix: 'voulu' }, { dossier: 'fond', choix: 'deleguer' }] }],
  ['le champ inconnu d’une association de mode', { modesDesDossiers: [{ dossier: 'texte', mode: 'clair', collection: 'X' }] }],
] as const) test(`décocher une autre règle d’alias garde ${nom}`, () => {
  const avant = { ...REGLE, ...contenu };
  const b = banc('reglesDAlias', [avant, { source: 'Autre', cible: 'Teintes', type: null }]);
  assert.equal(rangerLesRegles(b.api, lireLesReglesRangees(b.api).filter((regle) => regle.source !== 'Autre')), true);
  assert.deepEqual(b.lire(), [avant]);
});

test('ajouter une exception à une paire garde l’exception d’un format inconnu', () => {
  const inconnue = { variable: 'y', mode: 'm' };
  const b = banc('pairesDeGroupes', [{ ...PAIRE, choix: 'comparer', exceptions: ['x', inconnue] }]);
  const lues = lireLesChoixDePairesRanges(b.api);
  assert.equal(rangerLesChoixDePaires(b.api, lues.map((paire) => ({ ...paire, exceptions: [...paire.exceptions, 'z'] }))), true);
  assert.deepEqual((b.lire() as { exceptions: unknown[] }[])[0].exceptions, ['x', 'z', inconnue]);
});

for (const range of ['["Teintes","Tail', '{"version":2,"noms":["Teintes"]}', '[{"nom":"Teintes","mode":"clair"}]', 'null']) {
  test(`cocher une collection refuse de remplacer le choix illisible ${range}`, () => {
    const { api } = atelierDEcriture();
    api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant, range);
    assert.equal(rangerLesCollections(api as never, ['Marque']), false);
    assert.equal(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant), range);
    assert.deepEqual(lireLesCollectionsRangees(api as never), []);
  });
}

test('répondre à une question de fonction garde une réponse de couleur inconnue', () => {
  const brut = [{ cle: 'btn', nom: 'Bouton', unites: ['Teintes'], fonction: { interactif: true, couleursDesPieces: { 'icone:gauche': 'composant', puce: 'degrade' } } }];
  const b = banc('collectionsParComposant', brut);
  const courant = lireLesChoixDesComposants(b.api)[0];
  assert.equal(rangerLeChoixDuComposant(b.api, 'btn', { ...courant, fonction: fonctionAvecLaReponse(courant.fonction, 'proprieteDesEtats', 'State')! }), true);
  assert.deepEqual((b.lire() as typeof brut)[0].fonction, { interactif: true, proprieteDesEtats: 'State', couleursDesPieces: { 'icone:gauche': 'composant', puce: 'degrade' } });
  assert.equal(rangerLeChoixDuComposant(b.api, 'btn', { ...courant, fonction: fonctionAvecLaCouleur(courant.fonction, 'icone:gauche', 'sienne')! }), true);
  assert.deepEqual((b.lire() as typeof brut)[0].fonction.couleursDesPieces, { 'icone:gauche': 'sienne', puce: 'degrade' });
});

test('retirer la dernière réponse de dossier lisible garde la réponse rangée par une version plus récente', () => {
  const future = { dossier: 'fond', choix: 'deleguer' };
  const b = banc('reglesDAlias', [{ ...REGLE, dossiers: [{ dossier: 'texte', choix: 'voulu' }, future] }]);
  const lues = lireLesReglesRangees(b.api);
  assert.equal(rangerLesRegles(b.api, choisirUnDossier(lues, 'Marque', 'COLOR', 'texte', null)), true);
  assert.deepEqual(b.lire(), [{ ...REGLE, dossiers: [future] }]);
});
