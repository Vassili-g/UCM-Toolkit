/**
 * P60, lot 4.1 : la vue qu'un constat du mode Tokens ouvre dans le tableau. Elle garde le lieu de départ, le rend à sa fermeture et suit
 * le relevé ; la liste des constats ne change pas. Chaque variable a une clé différente de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { cleDeGroupe } from '../src/groupes';
import { creerApplication, type Zone } from '../src/ui/application';
import { collectionDuFiltre, etatInitial, FILTRES_PAR_DEFAUT, poserReleve, variablesAffichees, type Filtres } from '../src/ui/etat';
import type { Designation, VariableDesignee } from '../src/ui/tokens/designation';
import { lieuDeDesignation } from '../src/ui/vueDuConstat';
import { constructeur, couleur, nombre } from './fixtures';

interface Declaree {
  readonly id: string;
  readonly collection: string;
  readonly nom: string;
  readonly nombre?: boolean;
}

const BASE: readonly Declaree[] = [
  { id: 'v:a', collection: 'C1', nom: 'fond/neutre/a' },
  { id: 'v:b', collection: 'C1', nom: 'fond/neutre/b' },
  { id: 'v:n', collection: 'C1', nom: 'taille/n', nombre: true },
  { id: 'v:t', collection: 'C2', nom: 'texte/t' },
  { id: 'v:u', collection: 'C2', nom: 'texte/u' },
];

function releve(variables: readonly Declaree[] = BASE, collections: Record<string, string[]> = { C1: ['Clair', 'Sombre'], C2: ['Valeur'] }, revision = 1) {
  const c = constructeur('Vue');
  for (const [id, modes] of Object.entries(collections)) c.collection(id, `collection ${id}`, modes);
  for (const declaree of variables) {
    if (!collections[declaree.collection]) continue;
    const valeur = declaree.nombre ? nombre(4) : couleur('#FFFFFF');
    const valeurs = Object.fromEntries(collections[declaree.collection].map((mode) => [mode, valeur]));
    c.variable(declaree.id, declaree.collection, declaree.nom, declaree.nombre ? 'FLOAT' : 'COLOR', valeurs, { cle: `cle:${declaree.id}` });
  }
  return c.releve(revision);
}

function banc() {
  const etat = etatInitial();
  poserReleve(etat, releve());
  const rendus: Zone[][] = [];
  const montrees: string[] = [];
  const annonces: string[] = [];
  const app = creerApplication(etat, () => ({
    rendre: (zones: readonly Zone[]) => rendus.push([...zones]),
    montrerDansLaTable: (variable: string) => montrees.push(variable),
    direAuLecteur: (texte: string) => annonces.push(texte),
  }) as never);
  return { etat, app, rendus, montrees, annonces };
}

const designee = (id: string | null, collection: string, nom: string, modes: string[] = []): VariableDesignee => ({ id, collection, nom, modes });
const de = (...variables: VariableDesignee[]): Designation => ({ sorte: 'variables', variables });
const dossier = (collection: string, groupe: string[], modes: string[] = []): Designation => ({ sorte: 'dossier', collection, groupe, modes });

const A = designee('v:a', 'C1', 'fond/neutre/a');
const B = designee('v:b', 'C1', 'fond/neutre/b');
const N = designee('v:n', 'C1', 'taille/n');
const T = designee('v:t', 'C2', 'texte/t');

const affichees = (etat: ReturnType<typeof banc>['etat']): string[] => variablesAffichees(etat, () => '').map(({ id }) => id);
const FILTRES: Filtres = { type: 'FLOAT', nature: 'directe', provenance: 'locale' };

/** Le designer est dans `taille` avec des filtres et une recherche. */
function auDepart() {
  const monte = banc();
  monte.app.ouvrirGroupe('C1', ['taille']);
  monte.app.filtrer(FILTRES);
  monte.app.rechercher('fond');
  monte.rendus.length = 0;
  return { ...monte, depart: monte.etat.position };
}

// ---------- Ouvrir et fermer ----------

test('rappeler la même carte ferme la vue', () => {
  const { etat, app, depart } = auDepart();
  app.voir('constat:1', de(A));
  app.voir('constat:1', de(A));
  assert.equal(etat.vue, null);
  assert.deepEqual(etat.position, depart);
});

test('ouvrir A puis B puis fermer rend le lieu de départ, sa recherche et ses filtres', () => {
  const { etat, app, depart } = auDepart();
  app.voir('constat:A', de(A));
  app.voir('constat:B', de(T));
  assert.equal(etat.vue?.carte, 'constat:B');
  assert.deepEqual(etat.vue?.avant, depart);
  assert.equal(etat.position.collection, 'C2');
  app.fermerLaVue();
  assert.equal(etat.vue, null);
  assert.deepEqual(etat.position, depart);
});

test('la fermeture garde la fiche comme elle est à ce moment', () => {
  const { etat, app } = banc();
  app.inspecter('v:n');
  app.voir('constat:1', de(A));
  assert.equal(etat.position.inspectee, null);
  app.fermerLaVue();
  assert.equal(etat.position.inspectee, null);
  app.voir('constat:1', de(A));
  app.inspecter('v:b');
  app.fermerLaVue();
  assert.equal(etat.position.inspectee, 'v:b');
});

test('P60 6.3 : la fermeture rend au champ de recherche la marque du lien qui l’a rempli', () => {
  const { app } = banc();
  app.rechercherParLien('terme:fond');
  app.voir('constat:A', de(A));
  app.voir('constat:B', de(T));
  app.fermerLaVue();
  assert.equal(app.rechercheParLien, true);
});

test('sans vue, fermer ne fait rien', () => {
  const { etat, app, rendus } = auDepart();
  const avant = etat.position;
  app.fermerLaVue();
  assert.equal(etat.position, avant);
  assert.deepEqual(rendus, []);
});

test('à l’ouverture, recherche, filtres, fiche et lien reviennent à leur défaut', () => {
  const { etat, app, rendus } = auDepart();
  app.inspecter('v:n');
  app.rechercheParLien = true;
  rendus.length = 0;
  app.voir('constat:1', de(A));
  assert.deepEqual(etat.position, { collection: 'C1', groupe: ['fond', 'neutre'], recherche: '', filtres: FILTRES_PAR_DEFAUT, inspectee: null });
  assert.equal(app.rechercheParLien, false);
  assert.ok(rendus.every((zones) => !zones.includes('barre')));
});

test('ni l’ouverture ni la fermeture ne rendent la barre', () => {
  const { app, rendus } = banc();
  app.voir('constat:1', de(A));
  app.fermerLaVue();
  assert.equal(rendus.length, 2);
  for (const zones of rendus) assert.deepEqual(zones, ['arbre', 'table', 'fiche', 'vue']);
});

// ---------- Le lieu ----------

test('le lieu d’une désignation', () => {
  const { etat } = banc();
  const lieu = (designation: Designation) => lieuDeDesignation(designation, etat.index!);
  assert.deepEqual(lieu(dossier('C2', ['texte'])), { collection: 'C2', groupe: ['texte'], liste: false });
  assert.deepEqual(lieu(de(A)), { collection: 'C1', groupe: ['fond', 'neutre'], liste: false });
  assert.deepEqual(lieu(de(designee(null, 'C1', 'fond/neutre/x'), designee(null, 'C1', 'fond/neutre/y'))), { collection: 'C1', groupe: ['fond', 'neutre'], liste: false });
  assert.deepEqual(lieu(de(designee(null, 'C1', 'fond/vif/x'))), { collection: 'C1', groupe: ['fond'], liste: false });
  assert.deepEqual(lieu(de(designee(null, 'C1', 'neuf/x'))), { collection: 'C1', groupe: [], liste: false });
  assert.deepEqual(lieu(de(designee(null, 'C1', 'fond/x'), designee(null, 'C1', 'taille/y'))), { collection: 'C1', groupe: [], liste: true });
  assert.deepEqual(lieu(de(designee(null, 'C1', 'neuf/x'), designee(null, 'C2', 'neuf/x'))), { collection: 'C1', groupe: [], liste: true });
  assert.deepEqual(lieu(de(A, B)), { collection: 'C1', groupe: [], liste: true });
  assert.deepEqual(lieu(de(T, A)), { collection: 'C2', groupe: [], liste: true });
  assert.deepEqual(lieu(de(A, designee(null, 'C1', 'fond/neutre/x'))), { collection: 'C1', groupe: [], liste: true });
});

test('une liste de deux collections montre les variables désignées, dans l’ordre du relevé, sans les absentes', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(T, designee(null, 'C1', 'fond/x'), B, N));
  assert.deepEqual(affichees(etat), ['v:b', 'v:n', 'v:t']);
  app.filtrer({ type: 'COLOR' });
  assert.deepEqual(affichees(etat), ['v:b', 'v:t']);
  app.fermerLaVue();
  assert.deepEqual(etat.position.filtres, FILTRES_PAR_DEFAUT);
});

test('hors d’une liste, les variables affichées sont celles du lieu', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(A));
  assert.deepEqual(affichees(etat), ['v:a', 'v:b']);
  app.voir('constat:2', dossier('C2', ['texte']));
  assert.deepEqual(affichees(etat), ['v:t', 'v:u']);
});

test('sans vue, les variables affichées ne changent pas', () => {
  const { etat, app } = banc();
  const temoin = banc();
  app.voir('constat:1', de(T, B));
  app.fermerLaVue();
  assert.deepEqual(affichees(etat), affichees(temoin.etat));
  app.voir('constat:1', de(T, B));
  app.ouvrirGroupe('C1', []);
  assert.deepEqual(affichees(etat), ['v:a', 'v:b', 'v:n']);
});

test('voir déplie les ancêtres du lieu et laisse le focus à la carte : le tableau défile de lui-même', () => {
  const { etat, app, montrees } = banc();
  const cles = [cleDeGroupe('C2', []), cleDeGroupe('C2', ['texte'])];
  for (const cle of cles) etat.replies.add(cle);
  app.voir('constat:1', de(designee(null, 'C2', 'texte/x'), T));
  assert.equal(etat.replies.has(cles[0]), false);
  app.voir('constat:2', dossier('C2', ['texte']));
  assert.equal(etat.replies.has(cles[1]), false);
  // `montrerDansLaTable` pose le focus sur la ligne : une vue ne l'appelle pas.
  assert.deepEqual(montrees, []);
});

test('l’ouverture et la fermeture s’annoncent', () => {
  const { app, annonces } = banc();
  app.voir('constat:1', de({ ...A, modes: ['C1:Sombre'] }));
  app.voir('constat:2', de({ ...A, modes: ['C1:Clair', 'C1:Sombre'] }));
  app.voir('constat:3', de(A));
  app.voir('constat:4', de(T, B, N));
  app.voir('constat:5', dossier('C1', ['fond'], ['C1:Clair']));
  app.voir('constat:6', dossier('C2', []));
  app.voir('constat:6', dossier('C2', []));
  assert.deepEqual(annonces, [
    'Le tableau montre la variable fond/neutre/a, en Sombre.',
    'Le tableau montre la variable fond/neutre/a, en Clair et Sombre.',
    'Le tableau montre la variable fond/neutre/a.',
    'Le tableau montre 3 variables.',
    'Le tableau montre le dossier fond, en Clair.',
    'Le tableau montre la collection collection C2.',
    'Le tableau d’avant est affiché.',
  ]);
});

test('l’annonce des variables à créer les nomme sous leur dossier, ou les compte', () => {
  const { app, annonces } = banc();
  app.voir('constat:1', de(designee(null, 'C1', 'fond/vif/x')));
  app.voir('constat:2', de(designee(null, 'C1', 'fond/neutre/x'), designee(null, 'C1', 'fond/neutre/y')));
  app.voir('constat:3', de(designee(null, 'C1', 'fond/neutre/x'), designee(null, 'C2', 'texte/y')));
  app.voir('constat:4', de(T, designee(null, 'C1', 'fond/neutre/x')));
  assert.deepEqual(annonces, [
    'Le tableau montre le dossier fond. La variable vif/x est à créer.',
    'Le tableau montre le dossier fond/neutre. 2 variables sont à créer.',
    'Le tableau montre 2 dossiers. 2 variables sont à créer.',
    'Le tableau montre 2 variables. La variable fond/neutre/x est à créer.',
  ]);
});

test('un nouveau lieu efface l’annonce de la vue qu’il ferme, et rien sans vue', () => {
  const { app, annonces } = banc();
  app.ouvrirGroupe('C1', []);
  app.rechercher('a');
  assert.deepEqual(annonces, []);
  for (const geste of [() => app.ouvrirGroupe('C2', []), () => app.rechercher('a'), () => app.suivre('cle:v:t')]) {
    app.voir('constat:1', de(A));
    geste();
    assert.equal(annonces.pop(), '');
  }
});

// ---------- Les gestes ----------

test('ouvrirGroupe et suivre ferment la vue en gardant le nouveau lieu', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(A));
  app.ouvrirGroupe('C2', ['texte']);
  assert.equal(etat.vue, null);
  assert.equal(etat.position.collection, 'C2');
  assert.deepEqual(etat.position.groupe, ['texte']);
  app.voir('constat:1', de(A));
  app.suivre('cle:v:t');
  assert.equal(etat.vue, null);
  assert.equal(etat.position.collection, 'C2');
  assert.equal(etat.position.inspectee, 'v:t');
});

for (const [geste, texteAttendu, chercher] of [
  ['rechercher', 'u', (app: ReturnType<typeof banc>['app']) => app.rechercher('u')],
  ['rechercher vide', '', (app: ReturnType<typeof banc>['app']) => app.rechercher('')],
  ['rechercherParLien', 'u', (app: ReturnType<typeof banc>['app']) => app.rechercherParLien('u')],
  ['rechercherLeTerme', 'terme:u', (app: ReturnType<typeof banc>['app']) => app.rechercherLeTerme('u', ['u'])],
] as const) {
  test(`${geste} ferme la vue, rend le lieu d’avant sous la recherche et garde les filtres courants`, () => {
    const { etat, app } = auDepart();
    app.voir('constat:1', de(T));
    app.filtrer({ type: 'COLOR' });
    chercher(app);
    assert.equal(etat.vue, null);
    assert.equal(etat.position.collection, 'C1');
    assert.deepEqual(etat.position.groupe, ['taille']);
    assert.equal(etat.position.recherche, texteAttendu);
    assert.deepEqual(etat.position.filtres, { ...FILTRES_PAR_DEFAUT, type: 'COLOR' });
  });
}

test('les autres gestes gardent la vue', () => {
  Object.assign(globalThis, { parent: { postMessage: () => {} } });
  const { etat, app } = banc();
  app.voir('constat:1', de(T, B));
  app.choisirMode('C1', 'C1:Sombre');
  app.filtrer({ type: 'COLOR' });
  app.inspecter('v:b');
  app.fermerLaFiche();
  app.basculerRepli(cleDeGroupe('C1', []));
  app.replierLesAutres();
  app.changerDisposition(etat.disposition);
  app.actualiser();
  assert.equal(etat.vue?.carte, 'constat:1');
});

test('le filtre de la barre latérale ne bouge ni à l’ouverture, ni pendant, ni à la fermeture', () => {
  const { etat, app } = banc();
  app.ouvrirGroupe('C1', ['taille']);
  assert.equal(collectionDuFiltre(etat), 'C1');
  app.voir('constat:1', de(T));
  assert.equal(etat.filtreDeLaBarre, true);
  assert.equal(collectionDuFiltre(etat), 'C1');
  app.fermerLaVue();
  assert.equal(etat.filtreDeLaBarre, true);
  assert.equal(collectionDuFiltre(etat), 'C1');
  app.rechercher('t');
  app.voir('constat:1', de(T));
  assert.equal(collectionDuFiltre(etat), null);
});

// ---------- Le relevé change ----------

test('une variable renommée change de dossier, une variable disparue sort', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(A));
  app.filtrer({ type: 'COLOR' });
  poserReleve(etat, releve([{ id: 'v:a', collection: 'C1', nom: 'surface/a' }, ...BASE.slice(1)], undefined, 2));
  assert.deepEqual(etat.vue?.designation, de(designee('v:a', 'C1', 'surface/a')));
  assert.deepEqual(etat.position.groupe, ['surface']);
  assert.equal(etat.position.filtres.type, 'COLOR');
  app.voir('constat:2', de(T, B));
  poserReleve(etat, releve(BASE.filter(({ id }) => id !== 'v:b'), undefined, 3));
  assert.deepEqual(etat.vue?.designation, de(T));
  assert.deepEqual(etat.position.groupe, ['texte']);
});

test('un mode disparu sort de la vue', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(designee('v:a', 'C1', 'fond/neutre/a', ['C1:Clair', 'C1:Sombre'])));
  poserReleve(etat, releve(BASE, { C1: ['Clair'], C2: ['Valeur'] }, 2));
  assert.deepEqual(etat.vue?.designation, de(designee('v:a', 'C1', 'fond/neutre/a', ['C1:Clair'])));
  app.voir('constat:2', dossier('C1', ['fond'], ['C1:Clair']));
  poserReleve(etat, releve(BASE, { C1: ['Autre'], C2: ['Valeur'] }, 3));
  assert.deepEqual(etat.vue?.designation, dossier('C1', ['fond']));
});

test('une variable absente prend l’identifiant de celle qui porte son nom exact dans sa collection', () => {
  const { etat, app } = banc();
  app.voir('constat:1', de(designee(null, 'C1', 'fond/neutre/c')));
  poserReleve(etat, releve([...BASE, { id: 'v:autre', collection: 'C2', nom: 'fond/neutre/c' }, { id: 'v:proche', collection: 'C1', nom: 'fond/neutre/C' }], undefined, 2));
  assert.deepEqual(etat.vue?.designation, de(designee(null, 'C1', 'fond/neutre/c')));
  poserReleve(etat, releve([...BASE, { id: 'v:c', collection: 'C1', nom: 'fond/neutre/c' }], undefined, 3));
  assert.deepEqual(etat.vue?.designation, de(designee('v:c', 'C1', 'fond/neutre/c')));
});

for (const [cas, designation, variables, collections] of [
  ['la collection d’un dossier disparaît', dossier('C2', []), BASE, { C1: ['Clair', 'Sombre'] }],
  ['le dossier disparaît', dossier('C2', ['texte']), BASE.filter(({ collection }) => collection !== 'C2'), undefined],
  ['aucune variable ne reste', de(T), BASE.filter(({ id }) => id !== 'v:t'), undefined],
  ['la collection d’une variable absente disparaît', de(designee(null, 'C2', 'texte/x')), BASE, { C1: ['Clair', 'Sombre'] }],
] as const) {
  test(`la vue se ferme quand ${cas}, et le lieu d’avant revient`, () => {
    const { etat, app, depart } = auDepart();
    app.voir('constat:1', designation);
    poserReleve(etat, releve(variables, collections as Record<string, string[]> | undefined, 2));
    assert.equal(etat.vue, null);
    assert.deepEqual(etat.position, depart);
  });
}

test('le lieu d’avant se valide comme la position quand sa collection disparaît', () => {
  const { etat, app } = banc();
  app.ouvrirGroupe('C2', ['texte']);
  app.voir('constat:1', de(A));
  poserReleve(etat, releve(BASE, { C1: ['Clair', 'Sombre'] }, 2));
  assert.equal(etat.vue?.avant.collection, 'C1');
  assert.deepEqual(etat.vue?.avant.groupe, []);
  app.fermerLaVue();
  assert.equal(etat.position.collection, 'C1');
  assert.deepEqual(etat.position.groupe, []);
});

// ---------- Une désignation plus ancienne que le relevé ----------

/** Une carte calcule sa désignation à sa création et reste active pendant une analyse : le relevé a pu changer avant l'appui. */
test('P60 6.3 : voir relit dans le relevé courant une désignation calculée sur le précédent', () => {
  const { etat, app } = banc();
  poserReleve(etat, releve([...BASE.filter(({ id }) => id !== 'v:b'), { id: 'v:c', collection: 'C1', nom: 'fond/neutre/c' }, { id: 'v:b', collection: 'C1', nom: 'bord/b' }], undefined, 2));
  app.voir('correction:1', de(designee(null, 'C1', 'fond/neutre/c')));
  assert.deepEqual(etat.vue?.designation, de(designee('v:c', 'C1', 'fond/neutre/c')), 'la variable créée depuis n’est plus à créer');
  app.voir('constat:1', de(B));
  assert.deepEqual(etat.vue?.designation, de(designee('v:b', 'C1', 'bord/b')), 'la variable renommée se montre sous son nom d’aujourd’hui');
  assert.deepEqual(etat.position.groupe, ['bord']);
});

test('P60 6.3 : une carte dont les variables ont toutes quitté le fichier n’ouvre rien, ferme la vue d’une autre et le dit', () => {
  const { etat, app, annonces } = banc();
  app.ouvrirGroupe('C1', ['taille']);
  const depart = etat.position;
  app.voir('constat:1', de(T));
  poserReleve(etat, releve(BASE.filter(({ id }) => id !== 'v:a'), undefined, 2));
  app.voir('constat:2', de(A));
  assert.equal(etat.vue, null);
  assert.deepEqual(etat.position, depart);
  assert.equal(annonces.at(-1), 'Les variables du constat ne sont plus dans le fichier. Le tableau d’avant est affiché.');
});
