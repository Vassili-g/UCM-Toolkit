import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, type CatalogueDeReference, type ChoixDePaire } from '../src/controles/index.js';
const choix: ChoixDePaire = { collection: 'Thème', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };
const catalogue = (a: string[], b: string[]): CatalogueDeReference => ({ version: 1, library: null, architecture: 'libre', collections: [{ cle: 'theme', nom: 'Thème', role: null, modes: [], etat: 'lue' }], variables: [a, b].flatMap((noms, i) => noms.map(nom => ({ cle: `${i}:${nom}`, nom: `${i === 0 ? 'clair' : 'sombre'}/${nom}`, collection: 'theme', type: 'COLOR', etat: 'presente' as const }))) });
const c = catalogue(['onglet/principal/actif/fond', 'onglet/principal/actif/texte', 'onglet/principal/actif/survol-fermable/fond', 'onglet/secondaire/actif-vrai/fond', 'onglet/secondaire/actif-vrai/texte', 'onglet/secondaire/actif-faux/fond', 'onglet/secondaire/actif-faux/texte', 'base/fond'], ['onglet/principal/actif/fond', 'onglet/principal/actif/texte', 'onglet/principal/actif/survol-action/fond', 'onglet/secondaire/actif/fond', 'onglet/secondaire/actif/texte', 'onglet/secondaire/inactif/fond', 'onglet/secondaire/inactif/texte', 'base/fond', 'base/texte']);
const lire = (exceptions: string[] = [], gardes = false) => controlerLesPairesDeGroupes(c, [{ ...choix, exceptions }], { gardes });
test('trois dossiers dans l’ordre du catalogue et leurs candidats sans choix', () => {
 const dossiers = lire().filter(x => x.faits.genre === 'dossier-d-un-seul-cote');
 assert.deepEqual(dossiers.map(x => [x.faits.dossier, x.faits.nombre]), [['Thème/clair/onglet/principal/actif/survol-fermable', 1], ['Thème/clair/onglet/secondaire/actif-vrai', 2], ['Thème/clair/onglet/secondaire/actif-faux', 2]]);
 assert.equal(dossiers[0].faits.candidats, 'Thème/sombre/onglet/principal/actif/survol-action');
 assert.equal(dossiers[1].faits.candidats, 'Thème/sombre/onglet/secondaire/actif\nThème/sombre/onglet/secondaire/inactif');
 assert.equal(dossiers[2].faits.candidats, dossiers[1].faits.candidats);
});
test('les variables absorbées disparaissent', () => { assert.deepEqual(lire().filter(x => x.faits.genre === 'nom-d-un-seul-cote').map(x => x.faits.nom), ['base/texte']); });
test('Garder absorbe encore les variables et rend la marque sur demande', () => {
 const exceptions = ['dossier:clair/onglet/secondaire/actif-faux'];
 assert.equal(lire(exceptions).length, 3);
 assert.equal(lire(exceptions, true).find(x => x.faits.exception === exceptions[0])?.faits.garde, 'oui');
});
test('seul le dossier le plus haut est rendu, sans candidat', () => { const r = controlerLesPairesDeGroupes(catalogue(['neuf/sous/fond', 'base/fond'], ['base/fond']), [choix]); assert.equal(r.length, 1); assert.equal(r[0].faits.dossier, 'Thème/clair/neuf'); assert.equal(r[0].faits.candidats, ''); });
test('une feuille absente conserve son constat', () => { const r = controlerLesPairesDeGroupes(catalogue(['base/fond'], ['base/fond', 'base/texte']), [choix]); assert.equal(r.length, 1); assert.equal(r[0].faits.genre, 'nom-d-un-seul-cote'); assert.equal(r[0].faits.nom, 'base/texte'); });
