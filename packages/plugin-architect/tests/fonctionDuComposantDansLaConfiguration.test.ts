/** P46, lot 5.15-F1 : la section « Fonction de {composant} » de l'onglet Composants, sur un composant Bouton inventé. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import type { MessageDeConfiguration } from '../src/messages/configuration';

poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
const modules = Promise.all([import('../src/ui/nomenclature/configuration'), import('../src/ui/nomenclature/frontiere')]);

const collections = [{ nom: 'Tokens', library: null, cochee: false, groupes: [] }];
const choix = { cle: 'bouton', nom: 'Bouton', unites: ['Tokens'] };
const proposees = {
  proprietes: [{ nom: 'Etat', valeurs: ['repos', 'clavier', 'inactif'] }, { nom: 'Taille', valeurs: ['petit', 'grand'] }],
  calques: ['halo', 'Bouton', 'contour'],
  placees: [],
};
const sansFocus = { ...proposees, calques: [] };

async function banc() {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  const envoyer = (donnees: object = {}) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', collections, composant: choix, composants: [choix], choixDuFichier: [], fonction: sansFocus, ...donnees } as MessageDeConfiguration);
  const section = () => configuration.querySelector('[aria-labelledby="onglet-composants"]')!.querySelectorAll('.config-liste').find((e) => e.querySelector('select'))!;
  const liste = (nom: string) => configuration.querySelectorAll('select').find((e) => e.getAttribute('aria-label') === nom)!;
  const bascule = () => configuration.querySelectorAll('.bascule').find((e) => e.getAttribute('aria-label') === 'Le designer clique sur ce composant')!;
  const choisir = (nom: string, valeur: string) => { const l = liste(nom); l.value = valeur; l.dispatchEvent(new Event('change')); };
  return { configuration, envoyer, section, liste, bascule, choisir };
}

test('5.15-F1 : la section nomme le composant, dit son aide et montre la bascule et les quatre listes à « À choisir »', async () => {
  const b = await banc(); b.envoyer();
  const texte = b.configuration.textContent;
  assert.ok(texte.includes('Fonction de Bouton'));
  assert.ok(texte.includes('Architect a besoin de savoir à quoi servent les propriétés et les layers de Bouton pour mesurer son focus, sa taille de clic et ses contrastes. Choisissez chaque réponse dans les listes. Architect ne déduit aucune réponse des noms.'));
  assert.deepEqual(b.bascule().querySelectorAll('button').map((e) => [e.textContent, e.getAttribute('aria-pressed')]), [['Oui', 'false'], ['Non', 'false']]);
  for (const nom of ['Propriété des états', 'Valeur du focus', 'Valeur désactivée', 'Anneau du focus']) assert.equal(b.liste(nom).value, '', nom);
  assert.deepEqual(b.liste('Propriété des états').children.map((e) => e.textContent), ['À choisir', 'Etat', 'Taille', 'Aucune']);
});

test('5.15-F1 : les listes dépendantes sont inactives tant que leur parent n’a pas de réponse', async () => {
  const b = await banc(); b.envoyer();
  assert.equal(b.liste('Propriété des états').disabled, false);
  for (const nom of ['Valeur du focus', 'Valeur désactivée', 'Anneau du focus']) assert.equal(b.liste(nom).disabled, true, nom);
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: 'Etat' } } });
  assert.equal(b.liste('Valeur du focus').disabled, false);
  assert.equal(b.liste('Valeur désactivée').disabled, false);
  assert.equal(b.liste('Anneau du focus').disabled, true);
  assert.deepEqual(b.liste('Valeur du focus').children.map((e) => e.textContent), ['À choisir', 'repos', 'clavier', 'inactif', 'Aucune']);
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: null } } });
  assert.equal(b.liste('Valeur du focus').disabled, true);
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier' } }, fonction: proposees });
  assert.equal(b.liste('Anneau du focus').disabled, false);
});

test('5.15-F1 : l’anneau propose d’abord les calques propres aux variantes du focus, puis « Aucun anneau »', async () => {
  const b = await banc();
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier', anneauDuFocus: 'halo' } }, fonction: proposees });
  assert.deepEqual(b.liste('Anneau du focus').children.map((e) => e.textContent), ['À choisir', 'halo', 'Bouton', 'contour', 'Aucun anneau']);
  assert.equal(b.liste('Anneau du focus').value, 'halo');
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier', anneauDuFocus: null } }, fonction: proposees });
  assert.equal(b.liste('Anneau du focus').children.find((e) => e.value === b.liste('Anneau du focus').value)?.textContent, 'Aucun anneau');
});

test('5.15-F1 : chaque réponse part au sandbox, « Aucune » en null et « À choisir » sans réponse', async () => {
  const b = await banc();
  b.envoyer({ composant: { ...choix, fonction: { proprieteDesEtats: 'Etat', valeurDuFocus: 'clavier' } }, fonction: proposees });
  const base = { type: 'ranger-fonction', composant: 'bouton', nom: 'Bouton' };
  b.bascule().querySelectorAll('button')[0].clic();
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'interactif', reponse: true });
  b.bascule().querySelectorAll('button')[1].clic();
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'interactif', reponse: false });
  b.choisir('Propriété des états', 'Taille');
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'proprieteDesEtats', reponse: 'Taille' });
  b.choisir('Valeur désactivée', 'inactif');
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'valeurDesactivee', reponse: 'inactif' });
  b.choisir('Valeur désactivée', '\u0000');
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'valeurDesactivee', reponse: null });
  b.choisir('Valeur du focus', '');
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'valeurDuFocus' });
  b.choisir('Anneau du focus', 'halo');
  assert.deepEqual(envoyes.at(-1), { ...base, champ: 'anneauDuFocus', reponse: 'halo' });
});

test('5.15-F1 : la bascule montre la réponse rangée, et la section se tait hors structure libre ou sans composant', async () => {
  const b = await banc();
  b.envoyer({ composant: { ...choix, fonction: { interactif: false } } });
  assert.deepEqual(b.bascule().querySelectorAll('button').map((e) => e.getAttribute('aria-pressed')), ['false', 'true']);
  // La section est le troisième ancêtre de la liste : ligne, liste de réponses, section.
  const cachee = () => (b.liste('Propriété des états') as unknown as { parent: { parent: { parent: { hidden: boolean } } } }).parent.parent.parent.hidden;
  assert.equal(cachee(), false);
  b.envoyer({ collections: undefined, fonction: undefined });
  assert.equal(cachee(), true);
  b.envoyer();
  assert.equal(cachee(), false);
  b.envoyer({ composant: null, fonction: undefined });
  assert.equal(cachee(), true);
});

// ---- 5.15-F2 : les icônes et composants placés ----
const lignesPlacees = (b: Awaited<ReturnType<typeof banc>>) => b.configuration.querySelectorAll('.config-ligne').filter((e) => e.querySelector('.bascule') && e.querySelector('code'));
const basculePlacee = (b: Awaited<ReturnType<typeof banc>>, cle: string) => lignesPlacees(b).find((e) => e.querySelector('code')!.textContent === cle)!.querySelector('.bascule')!;
const placees = [
  { cle: 'icone-gauche', sorte: 'icone' as const, composants: ['Icone/fleche'], variantes: 2, distante: false },
  { cle: 'Roue', sorte: 'piece' as const, composants: ['Roue'], variantes: 12, distante: false },
];
const proposeesAvecPlacees = { proprietes: [{ nom: 'Etat', valeurs: ['repos', 'survol'] }], calques: [], placees };

test('5.15-F2 : l’intertitre et une ligne par composant placé, avec son détail et sa bascule sans réponse', async () => {
  const b = await banc(); b.envoyer({ fonction: proposeesAvecPlacees });
  assert.ok(b.configuration.textContent.includes('Icônes et composants placés dans Bouton'));
  assert.deepEqual(lignesPlacees(b).map((e) => e.querySelector('code')!.textContent), ['icone-gauche', 'Roue']);
  assert.ok(lignesPlacees(b)[0].textContent.includes('Instance de Icone/fleche'));
  assert.ok(lignesPlacees(b)[1].textContent.includes('Composant de ce fichier, 12 variantes de Bouton le contiennent'));
  for (const cle of ['icone-gauche', 'Roue']) {
    assert.deepEqual(basculePlacee(b, cle).querySelectorAll('button').map((e) => [e.textContent, e.getAttribute('aria-pressed')]), [['Couleur de Bouton', 'false'], ['Sa couleur', 'false']], cle);
  }
});

test('5.15-F2 : la bascule montre la réponse rangée, et chaque clic part au sandbox', async () => {
  const b = await banc();
  b.envoyer({ composant: { ...choix, fonction: { couleursDesPieces: { 'icone-gauche': 'composant', Roue: 'sienne' } } }, fonction: proposeesAvecPlacees });
  assert.deepEqual(basculePlacee(b, 'icone-gauche').querySelectorAll('button').map((e) => e.getAttribute('aria-pressed')), ['true', 'false']);
  assert.deepEqual(basculePlacee(b, 'Roue').querySelectorAll('button').map((e) => e.getAttribute('aria-pressed')), ['false', 'true']);
  const base = { type: 'ranger-couleur-de-piece', composant: 'bouton', nom: 'Bouton' };
  basculePlacee(b, 'icone-gauche').querySelectorAll('button')[1].clic();
  assert.deepEqual(envoyes.at(-1), { ...base, piece: 'icone-gauche', reponse: 'sienne' });
  basculePlacee(b, 'Roue').querySelectorAll('button')[0].clic();
  assert.deepEqual(envoyes.at(-1), { ...base, piece: 'Roue', reponse: 'composant' });
});

test('5.15-F2 : sans composant placé, ni intertitre ni ligne ; hors structure libre, la section se tait', async () => {
  const b = await banc();
  b.envoyer({ fonction: { ...proposeesAvecPlacees, placees: [] } });
  assert.equal(lignesPlacees(b).length, 0);
  assert.ok(!b.configuration.textContent.includes('Icônes et composants placés dans'));
  b.envoyer({ collections: undefined, fonction: undefined });
  assert.ok(!b.configuration.textContent.includes('Icônes et composants placés dans') || lignesPlacees(b).length === 0);
});

test('5.15-F2 : une icône échangée garde une seule ligne et la dit dans son détail', async () => {
  const b = await banc();
  b.envoyer({ fonction: { ...proposeesAvecPlacees, placees: [{ ...placees[0], composants: ['Icone/fleche', 'Icone/croix'] }] } });
  assert.equal(lignesPlacees(b).length, 1);
  assert.ok(lignesPlacees(b)[0].textContent.includes('Instance de Icone/fleche, Icone/croix'));
});
