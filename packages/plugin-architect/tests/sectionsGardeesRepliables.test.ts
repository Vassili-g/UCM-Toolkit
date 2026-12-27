/** Les gardés restent repliés au montage et conservent le choix après une lecture. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { monterLePanneauDAlert } from './outils/panneauDeTest';
import { monterAFaire } from '../src/ui/structure/aFaire';
import { GROUPES, lireLesConstats } from '../src/ui/structure/lecture';
import type { Constat } from '../src/messages/commun';
poserLeDom();
const constat = (id: string): Constat => ({ id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits: { genre: 'alias-entre-groupes', variable: 'Interface/Sombre/fond', cle: id, cible: 'Interface/Clair/fond', collection: 'Interface', groupeA: 'Clair', groupeB: 'Sombre', groupe: 'Sombre', autreGroupe: 'Clair' } });
const gardes = [constat('g1'), constat('g2')];
const section = (racine: ElementDeTest) => racine.querySelectorAll('.section-element').find(e => e.dataset.element === 'gardes');
function verifier(racine: ElementDeTest, redessiner: () => void) {
  let s = section(racine);
  assert.ok(s);
  let bande = comme(s.querySelector('.bande-element'));
  assert.equal(bande.getAttribute('aria-expanded'), 'false');
  assert.equal(comme(bande.querySelector('.nombre')).textContent, '2');
  assert.equal(s.querySelectorAll('.carte-constat').length, 0);
  bande.clic();
  s = section(racine)!;
  assert.equal(s.querySelectorAll('.carte-constat').length, 2);
  redessiner();
  s = section(racine)!;
  bande = comme(s.querySelector('.bande-element'));
  assert.equal(bande.getAttribute('aria-expanded'), 'true');
  assert.equal(s.querySelectorAll('.carte-constat').length, 2);
}
test('Composant, deux gardés repliés puis ouverts après redessin', () => {
  const b = monterLePanneauDAlert([constat('a1')], { tous: [...gardes, constat('a1')], ignores: gardes.map(c => c.id), gardes: gardes.map(c => c.id) });
  verifier(b.racine, () => b.panneau.mettreAJour());
});
test('Composant, aucun gardé ne crée de section', () => {
  assert.equal(section(monterLePanneauDAlert([constat('a1')]).racine), undefined);
});
test('Structure, deux gardés repliés puis ouverts après lecture', () => {
  const racine = document.createElement('div');
  const hotes = Object.fromEntries(GROUPES.map(g => [g, document.createElement('div')])) as never;
  const panneau = monterAFaire(hotes, racine, null, { ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {} });
  const lus = lireLesConstats(gardes, { nom: () => null, cle: () => null }, true);
  const poser = () => panneau.poser(lireLesConstats([constat('a1')], { nom: () => null, cle: () => null }), { constats: [], roles: [], gardes: lus });
  poser();
  verifier(comme(racine), poser);
  panneau.poser([], { constats: [], roles: [], gardes: [] });
  assert.equal(section(comme(racine)), undefined);
});
