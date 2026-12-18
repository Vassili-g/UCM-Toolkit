import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, type CatalogueDeReference, type ChoixDePaire } from '../src/controles/index.js';
const choix: ChoixDePaire = { collection: 'Thème', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };
const catalogue = (a: string[], b: string[]): CatalogueDeReference => ({ version: 1, library: null, architecture: 'libre', collections: [{ cle: 'theme', nom: 'Thème', role: null, modes: [], etat: 'lue' }], variables: [a, b].flatMap((noms, i) => noms.map(nom => ({ cle: `${i}:${nom}`, nom: `${i === 0 ? 'clair' : 'sombre'}/${nom}`, collection: 'theme', type: 'COLOR', etat: 'presente' as const }))) });
const c = catalogue(['onglet/principal/actif/fond', 'onglet/principal/actif/texte', 'onglet/principal/actif/survol-fermable/fond', 'onglet/secondaire/actif-vrai/fond', 'onglet/secondaire/actif-vrai/texte', 'onglet/secondaire/actif-faux/fond', 'onglet/secondaire/actif-faux/texte', 'base/fond'], ['onglet/principal/actif/fond', 'onglet/principal/actif/texte', 'onglet/principal/actif/survol-action/fond', 'onglet/secondaire/actif/fond', 'onglet/secondaire/actif/texte', 'onglet/secondaire/inactif/fond', 'onglet/secondaire/inactif/texte', 'base/fond', 'base/texte']);
const lire = (exceptions: string[] = [], gardes = false) => controlerLesPairesDeGroupes(c, [{ ...choix, exceptions }], { gardes });
test('deux cartes dans l’ordre du catalogue et leurs candidats sans choix', () => {
 const dossiers = lire().filter(x => x.faits.genre === 'dossier-d-un-seul-cote');
 assert.deepEqual(dossiers.map(x => [x.faits.dossiers, x.faits.nombre]), [['Thème/clair/onglet/principal/actif/survol-fermable', 1], ['Thème/clair/onglet/secondaire/actif-vrai\nThème/clair/onglet/secondaire/actif-faux', 4]]);
 assert.equal(dossiers[0].faits.candidats, 'Thème/sombre/onglet/principal/actif/survol-action');
 assert.equal(dossiers[1].faits.candidats, 'Thème/sombre/onglet/secondaire/actif\nThème/sombre/onglet/secondaire/inactif');

});
test('les variables absorbées disparaissent', () => { assert.deepEqual(lire().filter(x => x.faits.genre === 'nom-d-un-seul-cote').map(x => x.faits.nom), ['base/texte']); });
test('Garder absorbe encore les variables et rend la marque sur demande', () => {
 const exceptions = ['dossiers:clair/onglet/secondaire/actif-faux|clair/onglet/secondaire/actif-vrai'];
 assert.equal(lire(exceptions).length, 2);
 assert.equal(lire(exceptions, true).find(x => x.faits.exception === exceptions[0])?.faits.garde, 'oui');
});
test('seul le dossier le plus haut est rendu, sans candidat', () => { const r = controlerLesPairesDeGroupes(catalogue(['neuf/sous/fond', 'base/fond'], ['base/fond']), [choix]); assert.equal(r.length, 1); assert.equal(r[0].faits.dossiers, 'Thème/clair/neuf'); assert.equal(r[0].faits.candidats, ''); });
test('une feuille absente conserve son constat', () => { const r = controlerLesPairesDeGroupes(catalogue(['base/fond'], ['base/fond', 'base/texte']), [choix]); assert.equal(r.length, 1); assert.equal(r[0].faits.genre, 'nom-d-un-seul-cote'); assert.equal(r[0].faits.nom, 'base/texte'); });

test('les répétitions fusionnent seulement avec les mêmes candidats', () => {
 const a = ['x/p/neuf/fond', 'x/q/neuf/fond'];
 const cartes = (b: string[]) => controlerLesPairesDeGroupes(catalogue(a, b), [choix]);
 const fusion = cartes(['x/p/autre/fond', 'x/q/autre/fond']);
 assert.equal(fusion.length, 1);
 assert.equal(fusion[0].faits.dossiers, 'Thème/clair/x/p/neuf\nThème/clair/x/q/neuf');
 assert.equal(fusion[0].faits.candidats, 'Thème/sombre/x/p/autre\nThème/sombre/x/q/autre');
 assert.equal(fusion[0].faits.nombre, 2);
 assert.equal(cartes(['x/p/autre/fond', 'x/q/divergent/fond']).length, 2);
});
