/**
 * P46, lot 5.7-D : comparer deux groupes d'une même collection en structure libre (`Mode/clair` et `Mode/sombre`). Les paires se proposent
 * d'après les noms de leurs variables ; sans choix « Comparer », rien ne se juge ; une paire comparée donne un constat par alias qui passe
 * d'un groupe à l'autre et un constat par nom présent d'un seul côté. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerLesPairesDeGroupes, estUnEcartGarde, lireLesChoixDePaires, retirerUneException, pairesDeGroupesAProposer, texteDesChoixDePaires,
  type CatalogueDeReference, type ChoixDePaire, type VariableDuCatalogue,
} from '../src/controles/index.js';

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const clair = { id: 'clair', nom: 'clair' };
const sombre = { id: 'sombre', nom: 'sombre' };
const collection = (cle: string, modes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle, nom: cle, role: null, modes, etat: 'lue' as const });
const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs'] = { m: { valeur: BLEU } }): VariableDuCatalogue =>
  ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });
const libre = (collections: CatalogueDeReference['collections'], variables: VariableDuCatalogue[]): CatalogueDeReference =>
  ({ version: 1, library: null, architecture: 'libre', collections, variables });

/** `nombre` variables `groupe/n01`…, la collection Mode ; `plus` ajoute des variables au groupe. */
const groupe = (collectionCle: string, nom: string, nombre: number, ...plus: string[]): VariableDuCatalogue[] =>
  [...Array.from({ length: nombre }, (_, rang) => `n${String(rang + 1).padStart(2, '0')}`), ...plus]
    .map((nomRelatif) => variable(`${collectionCle}:${nom}/${nomRelatif}`, `${nom}/${nomRelatif}`, collectionCle));

const paire = { collection: 'Mode', a: 'clair', b: 'sombre' };
const comparer: ChoixDePaire = { ...paire, choix: 'comparer', exceptions: [] };

// ---------- La proposition ----------

const profilDeScopes = () => libre([collection('c')], ['g1', 'g2'].flatMap((g, i) =>
  groupe('c', g, 20).map(v => ({ ...v, scopes: [i === 0 ? 'ALL_FILLS' : 'STROKE_COLOR'] }))));

test('des emplois déclarés différents sur chaque chemin commun écartent la paire', () => {
  assert.deepEqual(pairesDeGroupesAProposer(profilDeScopes()), []);
});

test('un seul chemin commun de scopes égaux conserve la paire', () => {
  const c = profilDeScopes();
  c.variables[20].scopes = ['ALL_FILLS'];
  assert.equal(pairesDeGroupesAProposer(c).length, 1);
});

test('des scopes absents, vides ou universels conservent la paire', () => {
  for (const scopes of [undefined, [], ['ALL_SCOPES']]) {
    const c = profilDeScopes();
    c.variables[20].scopes = scopes;
    assert.equal(pairesDeGroupesAProposer(c).length, 1);
  }
});

test('ALL_FILLS et ses trois remplissages déclarent les mêmes emplois', () => {
  const c = profilDeScopes();
  c.variables[20].scopes = ['TEXT_FILL', 'FRAME_FILL', 'SHAPE_FILL'];
  assert.equal(pairesDeGroupesAProposer(c).length, 1);
});

test('renommer tous les segments conserve le verdict des scopes', () => {
  for (const scopesLus of [true, false]) {
    const c = profilDeScopes();
    if (!scopesLus) for (const v of c.variables) delete v.scopes;
    const renomme = { ...c, variables: c.variables.map(v => ({ ...v, nom: v.nom.split('/').map(s => `z${s}`).join('/') })) };
    assert.equal(pairesDeGroupesAProposer(c).length, scopesLus ? 0 : 1);
    assert.equal(pairesDeGroupesAProposer(renomme).length, pairesDeGroupesAProposer(c).length);
  }
});

test('un choix rangé conserve une paire aux emplois déclarés différents', () => {
  assert.equal(pairesDeGroupesAProposer(profilDeScopes(), undefined, [
    { collection: 'c', a: 'g1', b: 'g2', choix: 'comparer', exceptions: [] },
  ]).length, 1);
});

test('deux groupes frères aux noms presque identiques se proposent, avec leurs noms en commun sur l’union', () => {
  const c = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 25), ...groupe('Mode', 'sombre', 24, 'extra')]);
  assert.deepEqual(pairesDeGroupesAProposer(c), [{ ...paire, communs: 24, union: 26 }]);
});

test('un groupe de 19 variables ne se propose pas, un groupe de 20 oui', () => {
  const petit = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 19), ...groupe('Mode', 'sombre', 19)]);
  assert.deepEqual(pairesDeGroupesAProposer(petit), []);
  const juste = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 20), ...groupe('Mode', 'sombre', 20)]);
  assert.deepEqual(pairesDeGroupesAProposer(juste), [{ ...paire, communs: 20, union: 20 }]);
});

test('sous 80 % de noms en commun, aucune proposition', () => {
  const c = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 25), ...groupe('Mode', 'sombre', 20, 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7')]);
  assert.deepEqual(pairesDeGroupesAProposer(c), []);
});

test('cinq groupes frères qui partagent leurs noms forment une grappe : aucune proposition ; quatre se proposent', () => {
  const noms = ['button', 'card', 'alert', 'badge', 'chip'];
  const cinq = libre([collection('Composants')], noms.flatMap((nom) => groupe('Composants', nom, 25)));
  assert.deepEqual(pairesDeGroupesAProposer(cinq), []);
  const quatre = libre([collection('Composants')], noms.slice(0, 4).flatMap((nom) => groupe('Composants', nom, 25)));
  assert.equal(pairesDeGroupesAProposer(quatre).length, 6);
});

test('des groupes de parents différents ne se comparent pas, un groupe plus profond se propose sous son parent', () => {
  const c = libre([collection('Layout')], [...groupe('Layout', 'desktop/clair', 22), ...groupe('Layout', 'mobile/clair', 22), ...groupe('Layout', 'desktop/sombre', 22)]);
  assert.deepEqual(pairesDeGroupesAProposer(c).map(({ collection: nom, a, b }) => [nom, a, b]), [['Layout', 'desktop/clair', 'desktop/sombre']]);
});

test('la proposition se limite aux collections données ; une collection d’un autre nom ne se mêle pas', () => {
  const c = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 25), ...groupe('Mode', 'sombre', 25)]);
  assert.deepEqual(pairesDeGroupesAProposer(c, new Set(['Layout'])), []);
  assert.equal(pairesDeGroupesAProposer(c, new Set(['Mode'])).length, 1);
});

test('un choix rangé dont les deux groupes existent se montre même quand la règle ne le propose plus', () => {
  const c = libre([collection('Mode', [clair, sombre])], [...groupe('Mode', 'clair', 5), ...groupe('Mode', 'sombre', 5, 'x')]);
  assert.deepEqual(pairesDeGroupesAProposer(c), []);
  assert.deepEqual(pairesDeGroupesAProposer(c, undefined, [comparer]), [{ ...paire, communs: 5, union: 6 }]);
  assert.deepEqual(pairesDeGroupesAProposer(c, undefined, [{ ...comparer, b: 'disparu' }]), []);
});

// ---------- Les constats ----------

const mode = () => libre([collection('Mode')], [
  variable('c-primaire', 'clair/primaire', 'Mode'),
  variable('s-primaire', 'sombre/primaire', 'Mode'),
  variable('c-debut', 'clair/degrade/debut', 'Mode'),
  variable('s-debut', 'sombre/degrade/debut', 'Mode', { m: { alias: 'c-primaire' } }),
  variable('c-puce', 'clair/puce/non-choisie', 'Mode'),
  variable('s-puce', 'sombre/puce/inactive', 'Mode'),
]);
const jugees = (c: CatalogueDeReference, choix: readonly ChoixDePaire[]) => controlerLesPairesDeGroupes(c, choix);

test('une paire comparée donne la carte de l’alias qui passe d’un groupe à l’autre', () => {
  const [carte] = jugees(mode(), [comparer]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  assert.deepEqual([carte.code, carte.type, carte.famille], ['C63', 'verifier', 'liaisons']);
  assert.deepEqual(
    [carte.faits.variable, carte.faits.cle, carte.faits.groupe, carte.faits.autreGroupe, carte.faits.cible, carte.faits.exception, carte.faits.collection, carte.faits.groupeA, carte.faits.groupeB],
    ['Mode/sombre/degrade/debut', 's-debut', 'sombre', 'clair', 'Mode/clair/primaire', 'alias:sombre/degrade/debut', 'Mode', 'clair', 'sombre'],
  );
  assert.equal(carte.correction, undefined);
  assert.deepEqual(carte.corrections?.map(({ cible, apres }) => [cible, apres.cle]), [[{ variable: 's-debut', mode: 'm' }, 's-primaire']]);
});

test('un nom présent d’un seul côté donne une carte avec le nom le plus proche, dans le même dossier de l’autre groupe', () => {
  const noms = jugees(mode(), [comparer]).filter(({ faits }) => faits.genre === 'nom-d-un-seul-cote');
  const sombreSeul = noms.find(({ faits }) => faits.cle === 's-puce')!;
  assert.deepEqual(
    [sombreSeul.type, sombreSeul.faits.variable, sombreSeul.faits.groupe, sombreSeul.faits.autreGroupe, sombreSeul.faits.nom, sombreSeul.faits.proche, sombreSeul.faits.exception],
    ['verifier', 'Mode/sombre/puce/inactive', 'sombre', 'clair', 'puce/inactive', 'Mode/clair/puce/non-choisie', 'nom:sombre/puce/inactive'],
  );
  const clairSeul = noms.find(({ faits }) => faits.cle === 'c-puce')!;
  assert.equal(clairSeul.faits.proche, 'Mode/sombre/puce/inactive');
});

test('deux dossiers sans feuille commune rendent une carte avec candidat', () => {
  const c = libre([collection('Mode')], [variable('c-a', 'clair/a/un', 'Mode'), variable('s-b', 'sombre/b/deux', 'Mode')]);
  const cartes = jugees(c, [comparer]);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].faits.dossiers, 'Mode/clair/a');
  assert.equal(cartes[0].faits.candidats, 'Mode/sombre/b');
});

test('un dossier renommé absorbe les cartes de ses feuilles', () => {
  const c = libre([collection('Mode')], [
    variable('s-1', 'sombre/puce/primaire/survol-action/fond', 'Mode'), variable('c-1', 'clair/puce/primaire/survol-fermable/fond', 'Mode'),
    variable('c-2', 'clair/puce/secondaire/survol-fermable/fond', 'Mode'),
  ]);
  const cartes = jugees(c, [comparer]);
  assert.equal(cartes.length, 2);
  assert.ok(cartes.every(({ faits }) => faits.genre === 'dossier-d-un-seul-cote'));
});

test('deux dossiers candidats restent sans choix de correspondance', () => {
  const c = libre([collection('Mode')], [
    variable('s-1', 'sombre/puce/non-choisie/fond', 'Mode'), variable('c-1', 'clair/puce/choisie-non/fond', 'Mode'), variable('c-2', 'clair/puce/choisie-oui/fond', 'Mode'),
  ]);
  const cartes = jugees(c, [comparer]);
  assert.equal(cartes.length, 1);
  assert.ok(cartes.every(({ faits }) => faits.candidats === 'Mode/sombre/puce/non-choisie' && faits.proche === undefined));
});

test('le nom le plus proche est celui dont le dernier segment a la plus petite distance d’édition, puis l’ordre alphabétique', () => {
  const c = libre([collection('Mode')], [
    variable('s-1', 'sombre/puce/inactive', 'Mode'), variable('c-1', 'clair/puce/actif', 'Mode'), variable('c-2', 'clair/puce/inactif', 'Mode'), variable('c-3', 'clair/puce/inactivee', 'Mode'),
  ]);
  const carte = jugees(c, [comparer]).find(({ faits }) => faits.cle === 's-1')!;
  assert.equal(carte.faits.proche, 'Mode/clair/puce/inactivee');
});

test('une exception rangée retire sa carte, une autre carte reste', () => {
  const avec = jugees(mode(), [{ ...comparer, exceptions: ['alias:sombre/degrade/debut', 'nom:sombre/puce/inactive'] }]);
  assert.equal(avec.some(({ faits }) => faits.genre === 'alias-entre-groupes'), false);
  assert.equal(avec.some(({ faits }) => faits.cle === 's-puce'), false);
  assert.equal(avec.some(({ faits }) => faits.cle === 'c-puce'), true);
});

test('« Indépendants », sans choix, une paire dont un groupe a disparu et la structure UCM ne jugent rien', () => {
  assert.deepEqual(jugees(mode(), [{ ...comparer, choix: 'independants' }]), []);
  assert.deepEqual(jugees(mode(), []), []);
  assert.deepEqual(jugees(mode(), [{ ...comparer, b: 'disparu', exceptions: ['nom:x'] }]), []);
  const ucm: CatalogueDeReference = { ...mode() };
  delete ucm.architecture;
  assert.deepEqual(jugees(ucm, [comparer]), []);
});

test('un alias vers une variable de la même collection hors de l’autre groupe ne donne pas de carte', () => {
  const c = libre([collection('Mode')], [
    variable('c-a', 'clair/a', 'Mode'), variable('s-a', 'sombre/a', 'Mode', { m: { alias: 'c-a' } }), variable('t', 'autre/t', 'Mode'), variable('s-b', 'sombre/b', 'Mode', { m: { alias: 't' } }),
    variable('c-b', 'clair/b', 'Mode'),
  ]);
  assert.deepEqual(jugees(c, [comparer]).filter(({ faits }) => faits.genre === 'alias-entre-groupes').map(({ faits }) => faits.cle), ['s-a']);
});

// ---------- Le rangement ----------

test('les choix rangés se relisent : forme invalide écartée, paire triée, doublon unique, texte trié', () => {
  const brut = [
    { collection: 'Mode', a: 'sombre', b: 'clair', choix: 'comparer', exceptions: ['nom:z', 'alias:y', 'nom:z', 4] },
    { collection: 'Mode', a: 'clair', b: 'sombre', choix: 'independants', exceptions: [] },
    { collection: 'Mode', a: 'x', b: 'x', choix: 'comparer', exceptions: [] },
    { collection: 'Mode', a: 'x', b: 'y', choix: 'peut-etre', exceptions: [] },
    { collection: '', a: 'x', b: 'y', choix: 'comparer' },
    { collection: 'Layout', a: 'desktop', b: 'mobile', choix: 'independants' },
    7,
  ];
  assert.deepEqual(lireLesChoixDePaires(brut), [
    { collection: 'Layout', a: 'desktop', b: 'mobile', choix: 'independants', exceptions: [] },
    { collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: ['alias:y', 'nom:z'] },
  ]);
  assert.deepEqual(lireLesChoixDePaires('pas un tableau'), []);
  assert.equal(texteDesChoixDePaires([]), '');
  assert.equal(texteDesChoixDePaires([comparer]), JSON.stringify([comparer]));
});

// ---------- Les écarts gardés (5.17) ----------

test('avec « gardes », une exception rangée rend le constat qu’elle retire, marqué gardé ; sans elle, rien ne change', () => {
  const rangees = [{ ...comparer, exceptions: ['alias:sombre/degrade/debut', 'nom:sombre/puce/inactive'] }];
  const sans = controlerLesPairesDeGroupes(mode(), rangees);
  const avec = controlerLesPairesDeGroupes(mode(), rangees, { gardes: true });
  assert.deepEqual(avec.filter((constat) => !estUnEcartGarde(constat)), sans);
  assert.deepEqual(avec.filter(estUnEcartGarde).map(({ faits }) => [faits.genre, faits.cle, faits.garde]), [
    ['alias-entre-groupes', 's-debut', 'oui'], ['nom-d-un-seul-cote', 's-puce', 'oui'],
  ]);
  const aFaire = controlerLesPairesDeGroupes(mode(), [comparer], { gardes: true });
  assert.equal(aFaire.some(estUnEcartGarde), false);
  assert.deepEqual(aFaire, controlerLesPairesDeGroupes(mode(), [comparer]));
});

test('une exception dont l’écart a disparu ne rend rien, même avec « gardes »', () => {
  const rangees = [{ ...comparer, exceptions: ['alias:sombre/ancien/chemin', 'nom:sombre/disparu'] }];
  assert.deepEqual(controlerLesPairesDeGroupes(mode(), rangees, { gardes: true }), controlerLesPairesDeGroupes(mode(), [comparer]));
});

test('retirer une exception la retire de sa paire seulement, et la carte revient', () => {
  const rangees = [{ ...comparer, exceptions: ['alias:sombre/degrade/debut', 'nom:sombre/puce/inactive'] }];
  const apres = retirerUneException(rangees, 'Mode', 'sombre', 'clair', 'nom:sombre/puce/inactive');
  assert.deepEqual(apres[0].exceptions, ['alias:sombre/degrade/debut']);
  assert.equal(controlerLesPairesDeGroupes(mode(), apres).some(({ faits }) => faits.cle === 's-puce'), true);
  assert.deepEqual(retirerUneException(rangees, 'Mode', 'clair', 'sombre', 'nom:inconnue'), lireLesChoixDePaires(rangees));
  assert.deepEqual(retirerUneException(rangees, 'Autre', 'clair', 'sombre', 'nom:sombre/puce/inactive'), lireLesChoixDePaires(rangees));
});

test('une paire supérieure écarte les sœurs sauf choix rangé', () => {
 const variables = ['clair', 'sombre'].flatMap(cote => ['principal', 'secondaire'].flatMap(dossier => groupe('Thème', cote + '/onglet/' + dossier, 20)));
 const c = libre([collection('Thème')], variables);
 assert.deepEqual(pairesDeGroupesAProposer(c).map(({a,b}) => [a,b]), [['clair','sombre']]);
 const rangee: ChoixDePaire = { collection: 'Thème', a: 'clair/onglet/principal', b: 'clair/onglet/secondaire', choix: 'comparer', exceptions: [] };
 assert.equal(pairesDeGroupesAProposer(c, undefined, [rangee]).length, 2);
 assert.equal(pairesDeGroupesAProposer(libre(c.collections, variables.filter(v => v.nom.startsWith('clair/')))).length, 1);
});
