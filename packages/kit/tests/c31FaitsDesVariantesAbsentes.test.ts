/** C31 regroupe les combinaisons absentes en structure libre. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerOublis, phraseDeConstat, type ReleveDeComposant } from '../src/controles/index.js';

import { aplatirLesMorceaux } from '../src/referentiel/carte.js';

const axes = { Teinte: ['Bleu', 'Vert', 'Rouge', 'Gris'], Forme: ['Plate', 'Ronde'], Etat: ['Repos', 'Survol', 'Presse'] };
function analyser(absent: (valeurs: Record<string, string>) => boolean, libre = true, dimensions: Record<string, string[]> = axes) {
  const toutes = Object.entries(dimensions).reduce<Record<string, string>[]>((debut, [nom, valeurs]) => debut.flatMap(v => valeurs.map(valeur => ({ ...v, [nom]: valeur }))), [{}]);
  const releve: ReleveDeComposant = {
    version: 1, jeu: { cle: 'puce', id: 'puce', nom: 'Puce' }, espaceDeCouleur: 'srgb',
    proprietes: Object.entries(dimensions).map(([nom, valeurs]) => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0] })),
    variants: toutes.filter(v => !absent(v)).map((valeurs, i) => ({ id: `v${i}`, nom: String(i), valeurs, layers: [], modesEffectifs: {} })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  };
  return controlerOublis(releve, { version: 1, library: null, collections: [], variables: [], ...(libre ? { architecture: 'libre' as const } : {}) }).filter(c => c.code === 'C31');
}
const groupe = (v: Record<string, string>) => ['Bleu', 'Vert'].includes(v.Teinte) && v.Forme === 'Ronde';
test('Bleu et Vert sans Ronde forment un fait de six combinaisons', () => {
  const constats = analyser(groupe);
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.combinaisonsAbsentes, 6);
  assert.equal(constats[0].faits.proprietesFixees, 'Teinte = Bleu ou Vert et Forme = Ronde');
  const phrase = phraseDeConstat(constats[0], { composant: 'Puce', variants: [], layers: new Map() });
  assert.equal(aplatirLesMorceaux(phrase!.quoi), 'Aucune variante ne combine Teinte = Bleu ou Vert et Forme = Ronde (6 combinaisons).');
  assert.deepEqual(analyser(groupe), constats);
});
test('une combinaison isolée garde sa phrase', () => {
  const [constat] = analyser(v => v.Teinte === 'Rouge' && v.Forme === 'Ronde' && v.Etat === 'Survol');
  assert.equal(constat.id, 'C31:Teinte=Rouge,Forme=Ronde,Etat=Survol');
  assert.equal(constat.faits.proprietesFixees, undefined);
});
test('un groupe et une combinaison isolée donnent deux faits', () => {
  assert.equal(analyser(v => (v.Teinte === 'Bleu' && v.Forme === 'Ronde') || (v.Teinte === 'Gris' && v.Forme === 'Plate' && v.Etat === 'Presse')).length, 2);
});
test('UCM conserve six cartes', () => { assert.equal(analyser(groupe, false).length, 6); });
test('le plafond compte les faits isolés du damier', () => {
  const valeurs = Array.from({ length: 16 }, (_, i) => String(i));
  const constats = analyser(v => (Number(v.Teinte) + Number(v.Forme) + Number(v.Etat)) % 16 === 0, true, { Teinte: valeurs, Forme: valeurs, Etat: valeurs });
  assert.equal(constats.length, 201);
  assert.equal(constats[200].faits.autres, 56);
});


test('trois proprietes fixees se lisent sans ambiguite', () => {
  const [constat] = analyser(v => groupe(v) && v.Etat === 'Repos');
  const phrase = phraseDeConstat(constat, { composant: 'Puce', variants: [], layers: new Map() });
  assert.equal(aplatirLesMorceaux(phrase!.quoi), 'Aucune variante ne combine Teinte = Bleu ou Vert, Forme = Ronde et Etat = Repos (2 combinaisons).');
});
test('le damier de douze proprietes finit sous deux secondes', (t) => {
  const dimensions = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Axe${i}`, ['0', '1']]));
  const debut = performance.now();
  const constats = analyser(v => Object.values(v).reduce((somme, valeur) => somme + Number(valeur), 0) % 2 === 0, true, dimensions);
  const duree = performance.now() - debut;
  assert.equal(constats.length, 201);
  assert.equal(constats[200].faits.autres, 1848);
  t.diagnostic(`${duree.toFixed(1)} ms`);
  assert.ok(duree < 2000, `${duree} ms`);
});
