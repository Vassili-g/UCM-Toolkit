/** C25 et C29 d'un calque interne d'une instance masquée disent que le calque est masqué. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import { structureLibre } from './aides/structuresLibres.js';

function instanceMasquee() {
  const jeu = structureLibre('A');
  jeu.layer.type = 'INSTANCE';
  jeu.layer.visible = false;
  return jeu;
}
const juger = (jeu: ReturnType<typeof instanceMasquee>) => proposerLesCorrections(jeu.releve, jeu.catalogue, []).filter((c) => c.variants.includes(jeu.variant.id));

test('témoin : la peinture propre de l’instance masquée porte masque=layer', () => {
  const jeu = instanceMasquee();
  Object.assign(jeu.layer, { champsSurcharges: ['fills'] });
  jeu.couleur('cadre').scopes = ['FRAME_FILL'];
  const c = juger(jeu).find((c) => c.code === 'C25' && c.layers.includes(jeu.layer.id));
  assert.equal(c?.faits.masque, 'layer');
});

test('C25 d’un calque surchargé sous une instance masquée dit que le calque est masqué', () => {
  const jeu = instanceMasquee();
  jeu.couleur('a').scopes = ['SHAPE_FILL'];
  jeu.layer.peinturesDInstance = [{ calque: { id: 'trace', nom: 'Trait', type: 'VECTOR' }, champ: 'fills', indice: 0,
    posee: { peinture: { ...jeu.layer.peintures[0] }, liaison: null }, attendue: null }];
  const c = juger(jeu).find((c) => c.code === 'C25' && c.layers.includes('trace'));
  assert.ok(c, 'le C25 interne existe');
  assert.ok(c.faits.masque === 'ancetre' || c.faits.masque === 'layer', 'le constat doit dire que le calque est masqué');
});

test('C29 d’une taille surchargée sous une instance masquée dit que le calque est masqué', () => {
  const jeu = instanceMasquee();
  jeu.taille('marge', 8).scopes = ['ALL_SCOPES'];
  Object.assign(jeu.layer, { taillesDInstance: [{ calque: { id: 'interne', nom: 'Pli', type: 'FRAME', peintures: [], effetVisible: false, decoupe: false }, champ: 'paddingLeft', valeur: 8 }] });
  const c = juger(jeu).find((c) => c.code === 'C29' && c.layers.includes('interne'));
  assert.ok(c, 'le C29 interne existe');
  assert.ok(c.faits.masque === 'ancetre' || c.faits.masque === 'layer', 'le constat doit dire que le calque est masqué');
});
