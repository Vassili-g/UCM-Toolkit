/**
 * P46, lot 5.15-F1 : la fonction du composant (clic, propriété des états, valeur du focus, valeur désactivée, anneau) se range dans le choix
 * du composant, se relit, périme l'analyse quand elle change, et la configuration propose les listes qu'elle remplit. Composant Bouton inventé.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import type { ReleveDeComposant } from '@ucm-kit/core/controles';

import { lireLesChoixDesComposants } from '../src/ecriture/configuration';
import type { PluginMessage } from '../src/messages';
import { catalogueDeFigma, commencerUneAnalyse, curseurDeLAnalyse, journalDesChangements, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';

const CLE_COLLECTIONS = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.collectionsParComposant}`;

function banc(donnees = new Map<string, string>()) {
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync() { return undefined; }, async setAsync() {} },
    root: {
      getSharedPluginData(espace: string, cle: string) { return donnees.get(`${espace}/${cle}`) ?? ''; },
      setSharedPluginData(espace: string, cle: string, valeur: string) { donnees.set(`${espace}/${cle}`, valeur); },
    },
    currentPage: {},
    variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [] },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const derniere = () => envoyes.filter((m) => m.type === 'configuration').at(-1) as Extract<PluginMessage, { type: 'configuration' }>;
  return { contexte, donnees, derniere, figma: figma as unknown as PluginAPI, envoyes };
}

const layer = (id: string, nom: string, parent: string | null) => ({ id, nom, type: 'FRAME', parent, liaisons: [], peintures: [] });
const bouton = {
  version: 1, jeu: { cle: 'bouton', id: 'jeu', nom: 'Bouton' },
  proprietes: [
    { nom: 'Etat', type: 'VARIANT', valeurs: ['repos', 'clavier', 'inactif'], defaut: 'repos' },
    { nom: 'Taille', type: 'VARIANT', valeurs: ['petit', 'grand'], defaut: 'petit' },
  ],
  variants: [
    { id: 'a', nom: 'Etat=repos, Taille=petit', valeurs: { Etat: 'repos', Taille: 'petit' }, layers: [layer('a1', 'Bouton', null), layer('a2', 'contour', 'a1')], modesEffectifs: {} },
    { id: 'b', nom: 'Etat=clavier, Taille=petit', valeurs: { Etat: 'clavier', Taille: 'petit' }, layers: [layer('b1', 'Bouton', null), layer('b2', 'contour', 'b1'), layer('b3', 'halo', 'b1')], modesEffectifs: {} },
  ],
} as unknown as ReleveDeComposant;

const fonction = (b: ReturnType<typeof banc>) => lireLesChoixDesComposants(b.figma).find((c) => c.cle === 'bouton')?.fonction;
const demande = (champ: 'interactif' | 'proprieteDesEtats' | 'valeurDuFocus' | 'valeurDesactivee' | 'anneauDuFocus', reponse?: boolean | string | null) =>
  ({ type: 'ranger-fonction' as const, composant: 'bouton', nom: 'Bouton', champ, ...(reponse === undefined ? {} : { reponse }) });

async function changements(b: ReturnType<typeof banc>, message: Parameters<typeof traiter>[0]) {
  reinitialiserLAnalyse();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (m) => { envoyes.push(m); b.envoyes.push(m); } };
  const identite = commencerUneAnalyse('jeu', ['n'], contexte);
  await traiter(message, contexte);
  const entrees = journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture');
  return { perimes: envoyes.filter((m) => m.type === 'perime').length, entrees: entrees.map((entree) => entree.origine) };
}

test('5.15-F1 : la fonction se range dans le choix du composant, se relit et se complète champ par champ', async () => {
  const b = banc();
  await traiter(demande('interactif', true), b.contexte);
  await traiter(demande('proprieteDesEtats', 'Etat'), b.contexte);
  await traiter(demande('valeurDuFocus', 'clavier'), b.contexte);
  await traiter(demande('valeurDesactivee', 'inactif'), b.contexte);
  await traiter(demande('anneauDuFocus', 'halo'), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{
    cle: 'bouton', nom: 'Bouton', unites: [],
    fonction: { interactif: true, proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier', valeurDesactivee: 'inactif', anneauDuFocus: 'halo' },
  }]);
  await traiter(demande('anneauDuFocus', null), b.contexte);
  await traiter(demande('interactif', false), b.contexte);
  assert.deepEqual(fonction(b), { interactif: false, proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier', valeurDesactivee: 'inactif', anneauDuFocus: null });
  reinitialiserLAnalyse();
});

test('5.15-F1 : « À choisir » ne se range pas, et retire une réponse déjà rangée', async () => {
  const b = banc();
  await traiter(demande('proprieteDesEtats'), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), []);
  assert.equal(b.donnees.has(CLE_COLLECTIONS), false);
  await traiter(demande('proprieteDesEtats', 'Etat'), b.contexte);
  await traiter(demande('valeurDesactivee', 'inactif'), b.contexte);
  await traiter(demande('valeurDesactivee'), b.contexte);
  assert.deepEqual(fonction(b), { proprieteDesEtats: 'Etat' });
  reinitialiserLAnalyse();
});

test('5.15-F1 : changer la propriété des états efface ses valeurs et l’anneau, changer le focus efface l’anneau', async () => {
  const b = banc();
  for (const [champ, reponse] of [['proprieteDesEtats', 'Etat'], ['valeurDuFocus', 'clavier'], ['valeurDesactivee', 'inactif'], ['anneauDuFocus', 'halo']] as const) await traiter(demande(champ, reponse), b.contexte);
  await traiter(demande('valeurDuFocus', 'repos'), b.contexte);
  assert.deepEqual(fonction(b), { proprieteDesEtats: 'Etat', valeurDuFocus: 'repos', valeurDesactivee: 'inactif' });
  await traiter(demande('proprieteDesEtats', 'Taille'), b.contexte);
  assert.deepEqual(fonction(b), { proprieteDesEtats: 'Taille' });
  await traiter(demande('proprieteDesEtats', null), b.contexte);
  assert.deepEqual(fonction(b), { proprieteDesEtats: null });
  reinitialiserLAnalyse();
});

test('5.15-F1 : les autres champs du choix (unités, mots, décoratifs) restent intacts, et la fonction survit à leurs rangements', async () => {
  const brut = JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: ['Tokens/button'], mots: { Etat: { clavier: 'focus' } }, decoratifs: ['fond'] }]);
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  await traiter(demande('interactif', true), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{ cle: 'bouton', nom: 'Bouton', unites: ['Tokens/button'], mots: { Etat: { clavier: 'focus' } }, decoratifs: ['fond'], fonction: { interactif: true } }]);
  await traiter({ type: 'ranger-collections', composant: 'bouton', nom: 'Bouton', noms: ['Tokens/bouton'] }, b.contexte);
  await traiter({ type: 'ranger-mot', composant: 'bouton', nom: 'Bouton', propriete: 'Etat', valeur: 'inactif', mot: 'disabled' }, b.contexte);
  await traiter({ type: 'retirer-mot-decoratif', composant: 'bouton', nom: 'Bouton', mot: 'fond' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{
    cle: 'bouton', nom: 'Bouton', unites: ['Tokens/bouton'], mots: { Etat: { clavier: 'focus', inactif: 'disabled' } }, fonction: { interactif: true },
  }]);
  reinitialiserLAnalyse();
});

test('5.15-F1 : un contenu rangé illisible ou orphelin est ignoré champ par champ', async () => {
  const brut = JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: [], fonction: { interactif: 'oui', valeurDuFocus: 'clavier', anneauDuFocus: 'halo', proprieteDesEtats: '' } }]);
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{ cle: 'bouton', nom: 'Bouton', unites: [] }]);
});

test('5.15-F1 : un changement effectif périme l’analyse, la même réponse ou « À choisir » sans choix ne la périme pas', async () => {
  assert.deepEqual(await changements(banc(), demande('interactif', true)), { perimes: 1, entrees: ['configuration'] });
  const deja = banc(new Map([[CLE_COLLECTIONS, JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: [], fonction: { interactif: true } }])]]));
  assert.deepEqual(await changements(deja, demande('interactif', true)), { perimes: 0, entrees: [] });
  assert.deepEqual(await changements(deja, demande('interactif', false)), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(banc(), demande('valeurDuFocus')), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

test('5.15-F1 : la configuration porte la fonction rangée et propose les propriétés, puis les calques du focus choisi', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const identite = commencerUneAnalyse('bouton', [], b.contexte); retenirLesCorrections(identite, [], bouton);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().fonction, { proprietes: [{ nom: 'Etat', valeurs: ['repos', 'clavier', 'inactif'] }, { nom: 'Taille', valeurs: ['petit', 'grand'] }], calques: [], placees: [] });
  assert.equal(b.derniere().composant?.fonction, undefined);
  await traiter(demande('proprieteDesEtats', 'Etat'), b.contexte);
  await traiter(demande('valeurDuFocus', 'clavier'), b.contexte);
  assert.deepEqual(b.derniere().composant?.fonction, { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier' });
  assert.deepEqual(b.derniere().fonction?.calques, ['halo', 'Bouton', 'contour']);
  reinitialiserLAnalyse();
});

test('5.15-F1 : le catalogue de l’analyse porte la fonction du composant analysé seulement', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await traiter(demande('interactif', true), b.contexte);
  assert.deepEqual((await catalogueDeFigma(bouton, { leve: false }, b.contexte)).fonctionDuComposant, { interactif: true });
  const autre = { ...bouton, jeu: { ...bouton.jeu, cle: 'carte' } } as ReleveDeComposant;
  assert.equal((await catalogueDeFigma(autre, { leve: false }, b.contexte)).fonctionDuComposant, undefined);
  reinitialiserLAnalyse();
});

// ---- 5.15-F2 : la couleur des icônes et composants placés ----
const layerDeBouton = layer;
const instance = (id: string, nom: string, composant: string, parent: string) =>
  ({ id, nom, type: 'INSTANCE', parent, liaisons: [], peintures: [], instanceDe: { cle: composant, nom: composant, distante: false, pilotee: null } });
const boutonAvecDesPieces = {
  version: 1, jeu: { cle: 'bouton', id: 'jeu', nom: 'Bouton' },
  proprietes: [{ nom: 'Etat', type: 'VARIANT', valeurs: ['repos', 'survol'], defaut: 'repos' }],
  variants: ['repos', 'survol'].map((etat) => ({
    id: etat, nom: `Etat=${etat}`, valeurs: { Etat: etat }, modesEffectifs: {},
    layers: [layerDeBouton(`${etat}:r`, 'Bouton', null), instance(`${etat}:i`, 'icone-gauche', 'Icone/fleche', `${etat}:r`), instance(`${etat}:w`, 'roue-avant', 'Roue', `${etat}:r`)],
  })),
} as unknown as ReleveDeComposant;

const demandeDeCouleur = (piece: string, reponse?: 'composant' | 'sienne') => ({ type: 'ranger-couleur-de-piece' as const, composant: 'bouton', nom: 'Bouton', piece, ...(reponse === undefined ? {} : { reponse }) });

test('5.15-F2 : les réponses se rangent dans la fonction du choix, se relisent et se changent une ligne à la fois', async () => {
  const b = banc();
  await traiter(demandeDeCouleur('icone-gauche', 'composant'), b.contexte);
  await traiter(demandeDeCouleur('Roue', 'sienne'), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{ cle: 'bouton', nom: 'Bouton', unites: [], fonction: { couleursDesPieces: { 'icone-gauche': 'composant', Roue: 'sienne' } } }]);
  await traiter(demandeDeCouleur('Roue', 'composant'), b.contexte);
  await traiter(demandeDeCouleur('icone-gauche'), b.contexte);
  assert.deepEqual(fonction(b), { couleursDesPieces: { Roue: 'composant' } });
  await traiter(demandeDeCouleur('Roue'), b.contexte);
  assert.equal(fonction(b), undefined);
  reinitialiserLAnalyse();
});

test('5.15-F2 : les champs de F1, les unités, les mots et les décoratifs restent intacts', async () => {
  const brut = JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: ['Tokens/button'], mots: { Etat: { survol: 'hover' } }, decoratifs: ['fond'], fonction: { interactif: true, proprieteDesEtats: 'Etat', valeurDuFocus: 'survol' } }]);
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  await traiter(demandeDeCouleur('icone-gauche', 'composant'), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{
    cle: 'bouton', nom: 'Bouton', unites: ['Tokens/button'], mots: { Etat: { survol: 'hover' } }, decoratifs: ['fond'],
    fonction: { interactif: true, proprieteDesEtats: 'Etat', valeurDuFocus: 'survol', couleursDesPieces: { 'icone-gauche': 'composant' } },
  }]);
  await traiter({ type: 'ranger-fonction', composant: 'bouton', nom: 'Bouton', champ: 'proprieteDesEtats', reponse: 'Etat' }, b.contexte);
  await traiter({ type: 'ranger-fonction', composant: 'bouton', nom: 'Bouton', champ: 'proprieteDesEtats', reponse: 'Taille' }, b.contexte);
  await traiter({ type: 'ranger-collections', composant: 'bouton', nom: 'Bouton', noms: ['Tokens/bouton'] }, b.contexte);
  assert.deepEqual(fonction(b), { proprieteDesEtats: 'Taille', interactif: true, couleursDesPieces: { 'icone-gauche': 'composant' } }, 'changer la propriété des états efface le focus, jamais les couleurs');
  reinitialiserLAnalyse();
});

test('5.15-F2 : une réponse absente, vide ou illisible n’est pas rangée', async () => {
  const b = banc();
  await traiter(demandeDeCouleur('icone-gauche'), b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), []);
  assert.equal(b.donnees.has(CLE_COLLECTIONS), false);
  const brut = JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: [], fonction: { couleursDesPieces: { a: 'composant', b: 'inconnue', '': 'sienne' } } }]);
  assert.deepEqual(fonction(banc(new Map([[CLE_COLLECTIONS, brut]]))), { couleursDesPieces: { a: 'composant' } });
  reinitialiserLAnalyse();
});

test('5.15-F2 : un changement effectif périme l’analyse, la même réponse ou « sans réponse » sans choix ne la périme pas', async () => {
  assert.deepEqual(await changements(banc(), demandeDeCouleur('icone-gauche', 'composant')), { perimes: 1, entrees: ['configuration'] });
  const deja = banc(new Map([[CLE_COLLECTIONS, JSON.stringify([{ cle: 'bouton', nom: 'Bouton', unites: [], fonction: { couleursDesPieces: { 'icone-gauche': 'composant' } } }])]]));
  assert.deepEqual(await changements(deja, demandeDeCouleur('icone-gauche', 'composant')), { perimes: 0, entrees: [] });
  assert.deepEqual(await changements(deja, demandeDeCouleur('icone-gauche', 'sienne')), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(banc(), demandeDeCouleur('icone-gauche')), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

test('5.15-F2 : la configuration porte les réponses rangées et liste les icônes et pièces placées', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const identite = commencerUneAnalyse('bouton', [], b.contexte); retenirLesCorrections(identite, [], boutonAvecDesPieces);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().fonction?.placees, [
    { cle: 'icone-gauche', sorte: 'icone', composants: ['Icone/fleche'], variantes: 2, distante: false },
    { cle: 'Roue', sorte: 'piece', composants: ['Roue'], variantes: 2, distante: false },
  ]);
  await traiter(demandeDeCouleur('icone-gauche', 'composant'), b.contexte);
  assert.deepEqual(b.derniere().composant?.fonction, { couleursDesPieces: { 'icone-gauche': 'composant' } });
  reinitialiserLAnalyse();
});

test('5.15-F2 : le catalogue de l’analyse porte les réponses du composant analysé seulement', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await traiter(demandeDeCouleur('Roue', 'composant'), b.contexte);
  assert.deepEqual((await catalogueDeFigma(boutonAvecDesPieces, { leve: false }, b.contexte)).fonctionDuComposant, { couleursDesPieces: { Roue: 'composant' } });
  const autre = { ...boutonAvecDesPieces, jeu: { ...boutonAvecDesPieces.jeu, cle: 'carte' } } as ReleveDeComposant;
  assert.equal((await catalogueDeFigma(autre, { leve: false }, b.contexte)).fonctionDuComposant, undefined);
  reinitialiserLAnalyse();
});

test('une entrée de forme future (Card) survit au rangement des collections de Button', async () => {
  const brut = JSON.stringify([
    { cle: '1:1', nom: 'Button', unites: ['a'] },
    { cle: '2:2', nom: 'Card', unites: { parCollection: ['b'] }, version: 2 },
  ]);
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  await traiter({ type: 'ranger-collections', composant: '1:1', nom: 'Button', noms: ['z'] }, b.contexte);
  const apres = b.donnees.get(CLE_COLLECTIONS) ?? '';
  reinitialiserLAnalyse();
  assert.ok(apres.includes('"2:2"'), `l'entrée de Card a disparu : ${apres}`);
});

test('un contenu tronqué n\'est pas remplacé par le seul choix du nouveau composant', async () => {
  const brut = '[{"cle":"1:1","nom":"Button","unites":["a"]},{"cle":"2:2","nom":"Ca';
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  await traiter({ type: 'ranger-collections', composant: '3:3', nom: 'Chip', noms: ['c'] }, b.contexte);
  const apres = b.donnees.get(CLE_COLLECTIONS) ?? '';
  reinitialiserLAnalyse();
  assert.ok(apres.includes('"1:1"'), `les choix de Button ont disparu : ${apres}`);
});

test('un champ inconnu de Button survit au rangement de ses propres collections', async () => {
  const b = banc(new Map([[CLE_COLLECTIONS, JSON.stringify([{ cle: '1:1', nom: 'Button', unites: ['a'], nouveau: { z: 1 } }])]]));
  await traiter({ type: 'ranger-collections', composant: '1:1', nom: 'Button', noms: ['z'] }, b.contexte);
  reinitialiserLAnalyse();
  assert.deepEqual(JSON.parse(b.donnees.get(CLE_COLLECTIONS) ?? ''), [{ cle: '1:1', nom: 'Button', unites: ['z'], nouveau: { z: 1 } }]);
});

test('une entrée de forme future ne se remplace pas, mais se retire', async () => {
  const brut = JSON.stringify([{ cle: '2:2', nom: 'Card', unites: { parCollection: ['b'] }, version: 2 }]);
  const b = banc(new Map([[CLE_COLLECTIONS, brut]]));
  await traiter({ type: 'ranger-collections', composant: '2:2', nom: 'Card', noms: ['z'] }, b.contexte);
  assert.equal(b.donnees.get(CLE_COLLECTIONS), brut);
  await traiter({ type: 'retirer-choix-composant', composant: '2:2' }, b.contexte);
  reinitialiserLAnalyse();
  assert.equal(b.donnees.get(CLE_COLLECTIONS), '');
});

test('un composant autonome sans propriété VARIANT reçoit la fonction à configurer', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const autonome = {
    version: 1, jeu: { cle: 'bouton', id: 'bouton', nom: 'Bouton' }, proprietes: [],
    variants: [{ id: 'bouton', nom: 'Bouton', valeurs: {}, layers: [layer('a1', 'Bouton', null), layer('a2', 'contour', 'a1')], modesEffectifs: {} }],
  } as unknown as ReleveDeComposant;
  const identite = commencerUneAnalyse('bouton', [], b.contexte); retenirLesCorrections(identite, [], autonome);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().composant?.nom, 'Bouton');
  assert.deepEqual(b.derniere().fonction?.proprietes, []);
  reinitialiserLAnalyse();
});

for (const fonction of [
  { couleursDesPieces: { 'icone-gauche': 'composant', Roue: 'teinte' } },
  { interactif: { clic: true }, proprieteDesEtats: 'Etat' },
]) {
  test(`retirer un mot décoratif conserve la fonction rangée par une version plus récente ${JSON.stringify(fonction)}`, async () => {
    reinitialiserLAnalyse();
    const choix = { cle: 'bouton', nom: 'Bouton', unites: ['Tokens'], decoratifs: ['fond', 'nominatif'], fonction };
    const b = banc(new Map([[CLE_COLLECTIONS, JSON.stringify([choix])]]));
    await traiter({ type: 'retirer-mot-decoratif', composant: 'bouton', nom: 'Bouton', mot: 'fond' }, b.contexte);
    const apres = JSON.parse(b.donnees.get(CLE_COLLECTIONS) ?? 'null')[0];
    assert.deepEqual(apres.decoratifs, ['nominatif']);
    assert.deepEqual(apres.fonction, fonction);
    reinitialiserLAnalyse();
  });
}
