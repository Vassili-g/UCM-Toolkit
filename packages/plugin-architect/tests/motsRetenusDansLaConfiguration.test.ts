/** Les mots retenus dans la Configuration des deux structures. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rangerLeChoixDuComposant, lireLeChoixDuComposant, lireLesChoixDesComposants, rangerLesCollections } from '../src/ecriture/configuration';
import { traiter } from '../src/sandbox/configuration';
import { commencerUneAnalyse, retenirLesCorrections, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import type { Correction, ReleveDeComposant } from '@ucm-kit/core/controles';
import { segmentDeValeurLibre } from '../../kit/src/controles/nommage';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import type { MessageDeConfiguration } from '../src/messages/configuration';
import { atelierDEcriture } from './figmaDeTest';

const choix = { cle: 'cle-stress', nom: 'StressTest', unites: [], mots: { '.Cellule/Selected': { true: 'Selected' } }, decoratifs: ['nominatif'] };
function banc(analyse = true) {
  reinitialiserLAnalyse();
  const a = atelierDEcriture();
  const envoyes: { type: string }[] = [];
  const contexte = { figma: a.api, envoyer: (m: { type: string }) => envoyes.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  rangerLeChoixDuComposant(contexte.figma, choix.cle, choix);
  const analyser = () => retenirLesCorrections(commencerUneAnalyse(choix.cle, [], contexte), [], { jeu: { cle: choix.cle, nom: choix.nom }, variants: [], proprietes: [] } as unknown as ReleveDeComposant);
  if (analyse) analyser();
  const configuration = () => envoyes.filter(m => m.type === 'configuration').at(-1) as Extract<MessageDeConfiguration, { type: 'configuration' }>;
  return { contexte, envoyes, configuration, analyser };
}
test('UCM transmet les mots du composant sans collections ni variantes', async () => {
  const b = banc(); await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.configuration().composant, choix);
  for (const champ of ['collections', 'variantes', 'composants', 'choixDuFichier']) assert.equal(champ in b.configuration(), false);
});
test('UCM garde la même library avec ou sans choix propre du composant', async () => {
  const b = banc();
  Object.assign(b.contexte.figma, { teamLibrary: {
    async getAvailableLibraryVariableCollectionsAsync() { return [{ key: 'a', name: 'Tokens', libraryName: 'Atelier' }, { key: 'b', name: 'Autres', libraryName: 'Studio' }]; },
    async getVariablesInLibraryCollectionAsync(cle: string) { return [{ key: cle, name: 'StressTest/Selected/background', resolvedType: 'COLOR' }]; },
  } });
  rangerLeChoixDuComposant(b.contexte.figma, choix.cle, null);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  const avant = b.configuration().library;
  rangerLeChoixDuComposant(b.contexte.figma, choix.cle, { ...choix, unites: ['Tokens'] });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.configuration().library, avant);
});
test('sans analyse UCM ne transmet aucun composant', async () => {
  const b = banc(false); await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.ok(b.configuration().composant == null);
});
test('retirer un mot de description garde les mots et périme seulement un changement', async () => {
  const b = banc();
  const demande = { type: 'retirer-mot-decoratif', composant: choix.cle, nom: choix.nom, mot: 'nominatif' } as const;
  await traiter(demande, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.contexte.figma), [{ cle: choix.cle, nom: choix.nom, unites: [], mots: choix.mots }]);
  assert.equal(b.envoyes.filter(m => m.type === 'perime').length, 1);
  b.analyser(); b.envoyes.length = 0;
  await traiter(demande, b.contexte);
  assert.equal(b.envoyes.filter(m => m.type === 'perime').length, 0);
});
test('retirer le mot de variante UCM garde les mots de description', async () => {
  const b = banc();
  await traiter({ type: 'ranger-mot', composant: choix.cle, nom: choix.nom, propriete: '.Cellule/Selected', valeur: 'true', mot: '' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.contexte.figma)[0], { cle: choix.cle, nom: choix.nom, unites: [], decoratifs: choix.decoratifs });
});
poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
async function ecran() {
  const { monterConfiguration } = await import('../src/ui/nomenclature/configuration');
  const { creerFrontiere } = await import('../src/ui/nomenclature/frontiere');
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  const envoyer = (donnees: object) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', ...donnees } as MessageDeConfiguration);
  const onglet = () => configuration.querySelectorAll('[role="tab"]').find(e => e.textContent === 'Composants')!;
  return { configuration, envoyer, onglet };
}
test('UCM montre les mots et leurs boutons sans les collections', async () => {
  const b = await ecran(); b.envoyer({ composant: choix });
  assert.equal(b.onglet().hidden, false);
  assert.ok(b.configuration.textContent.includes('.Cellule/Selected = true'));
  assert.ok(b.configuration.textContent.includes('Mots de description'));
  assert.equal(b.configuration.querySelector('#collections-des-tokens')!.hidden, true);
  const panneau = b.configuration.querySelector('[aria-labelledby="onglet-composants"]')!;
  assert.equal(panneau.children.filter(e => !e.hidden).length, 1);
  const retirerSelected = b.configuration.querySelectorAll('button').find(e => e.getAttribute('aria-label') === 'Retirer le mot Selected')!;
  retirerSelected.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-mot', composant: choix.cle, nom: choix.nom, propriete: '.Cellule/Selected', valeur: 'true', mot: '' });
  const bouton = b.configuration.querySelectorAll('button').find(e => e.getAttribute('aria-label') === 'Retirer le mot nominatif')!;
  bouton.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'retirer-mot-decoratif', composant: choix.cle, nom: choix.nom, mot: 'nominatif' });
  b.envoyer({}); assert.equal(b.onglet().hidden, true);
  b.envoyer({ composant: { ...choix, mots: { Etat: { absent: null } }, decoratifs: [] } }); assert.equal(b.onglet().hidden, true);
});
test('libre conserve les listes et montre la description même sans variantes', async () => {
  const b = await ecran();
  b.envoyer({ collections: [], composant: choix, variantes: [{ nom: 'Etat', valeurs: [{ nom: 'actif', memeNom: false, mots: ['selected'] }] }] });
  assert.ok(b.configuration.querySelector('select[aria-label="Mot des tokens pour actif"]'));
  assert.ok(b.configuration.textContent.includes('Mots de description'));
  b.envoyer({ collections: [], composant: choix, variantes: [] });
  const panneau = b.configuration.querySelector('[aria-labelledby="onglet-composants"]')!;
  assert.equal(panneau.children.find(e => e.textContent.includes('Variantes de StressTest'))!.hidden, false);
  b.envoyer({ collections: [], composant: { ...choix, decoratifs: [] }, variantes: [] });
  assert.equal(b.configuration.textContent.includes('Mots de description'), false);
});

for (const demande of [
  { type: 'ranger-mot', composant: 'cle-alert', nom: 'Alert', propriete: 'Severity', valeur: 'success', mot: 'positive' },
  { type: 'ranger-fonction', composant: 'cle-alert', nom: 'Alert', champ: 'proprieteDesEtats', reponse: 'Etat' },
  { type: 'ranger-couleur-de-piece', composant: 'cle-alert', nom: 'Alert', piece: 'Icone', reponse: 'sienne' },
] as const) test(`${demande.type} sur un composant sans choix propre garde les collections choisies pour le fichier`, async () => {
  const b = banc();
  assert.equal(rangerLesCollections(b.contexte.figma, ['Btn']), true);
  await traiter(demande, b.contexte);
  assert.ok(lireLesChoixDesComposants(b.contexte.figma).some(({ cle }) => cle === 'cle-alert'), 'le choix du composant est rangé');
  assert.deepEqual(lireLeChoixDuComposant(b.contexte.figma, 'cle-alert'), ['Btn']);
});

const renommerSm: Correction = {
  id: 'C10:valeur', sorte: 'nom-de-valeur', cible: { layer: 'jeu', champ: 'Size' },
  avant: 'sm', apres: { nom: 'Small' }, aRelire: { regle: 'valeurs', avant: 'sm' },
};

function jeuDeTailles() {
  const a = atelierDEcriture();
  const jeu = a.jeuDeVariants('jeu', ['Size=sm', 'Size=md', 'Size=lg']);
  jeu.key = 'cle-bouton';
  jeu.name = 'Button';
  return { a, jeu };
}

test('Le lot qui renomme sm en Small range le mot validé sous la valeur résultante', async () => {
  const { a } = jeuDeTailles();
  const mot: Correction = {
    id: 'C32:mot', sorte: 'mot-de-variante', cible: { layer: 'jeu', champ: 'mots' },
    avant: 'compact', apres: { nom: 'Size = sm', cle: 'Size sm' }, aRelire: { regle: 'mot déclaré', avant: 'compact' },
  };
  const resultat = await ecrireLeLot([renommerSm, mot], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, [renommerSm.id, mot.id]);
  const mots = lireLesChoixDesComposants(a.api)[0]?.mots;
  assert.equal(segmentDeValeurLibre('compact', 'Size', 'Small', mots), true, JSON.stringify(mots));
});

test('Renommer sm en Small déplace sous Small le mot déjà rangé pour sm, sans perdre celui de Small', async () => {
  const { a, jeu } = jeuDeTailles();
  assert.equal(rangerLeChoixDuComposant(a.api, 'cle-bouton', { nom: 'Button', unites: [], mots: { Size: { sm: 'compact', md: 'moyen' } } }), true);
  const resultat = await ecrireLeLot([renommerSm], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, [renommerSm.id]);
  assert.deepEqual((jeu.children as { name: string }[]).map((variant) => variant.name), ['Size=Small', 'Size=md', 'Size=lg']);
  assert.deepEqual(lireLesChoixDesComposants(a.api)[0]?.mots, { Size: { md: 'moyen', Small: 'compact' } });
});
