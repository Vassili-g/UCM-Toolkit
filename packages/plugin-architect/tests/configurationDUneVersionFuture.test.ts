/**
 * Ce qu'une version plus récente d'Architect a rangé dans le document survit à une écriture de celle-ci : règles d'alias, choix de paires, dossiers
 * de composants, choix des jeux, constats ignorés et leurs notes (audit architect-ecriture-018 et 019). Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { choisirPourUnePaire, choisirUnDossier, cocherLesEspaces } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { lireLeChoixDesJeuxRange, lireLesChoixDePairesRanges, lireLesReglesRangees, rangerLeChoixDesJeux, rangerLesChoixDePaires, rangerLesDossiersDeComposants, rangerLesRegles } from '../src/ecriture/configuration';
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
