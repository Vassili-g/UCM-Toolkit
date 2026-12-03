/** Les constats de couleur dédoublonnent les occurrences au même emplacement. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsDesCouleursDesPieces, verdictDeLaCouleur } from '../src/controles/couleursDesPieces';
import type { CouleurDePieceJugee, ReleveDeComposant } from '../src/controles';

function banc(): { releve: ReleveDeComposant; couleur: CouleurDePieceJugee } {
  return {
    releve: {
      version: 1, jeu: { cle: 'h', id: 'h', nom: 'Hublot' }, proprietes: [], variants: [], espaceDeCouleur: 'srgb',
      lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
      wrappers: [{ id: 'piece', cle: 'piece', nom: '.Volet', proprietes: [], variants: [{
        id: 'v', nom: '.Volet', valeurs: {}, modesEffectifs: {}, liaisons: [], layers: [{
          id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1,
          dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 }, peintures: [], valeursEnDur: [],
          liaisons: [{ champ: 'fills', indice: 0, porteur: 'fond', variable: {
            id: 'gris', cle: 'gris', nom: 'gris/300', collection: 'primitives', distante: false,
          } }],
        }],
      }] }],
    },
    couleur: { variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict: 'anomalie' },
  };
}

test('une pièce sans couleur ne reçoit aucun constat', () => {
  const { releve } = banc();
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [], 'components'), []);
});

test('la même couleur répétée par plusieurs occurrences produit un constat par emplacement', () => {
  const { releve, couleur } = banc();
  const constats = constatsDesCouleursDesPieces(releve, [couleur, structuredClone(couleur)], 'components');
  assert.equal(constats.length, 1);
  assert.equal(constats[0].id, 'C87:v:fond:fills:0');
  assert.equal(constats[0].faits.origine, 'sans-token');
});

test('une liaison absente ou illisible ne fabrique pas un emplacement', () => {
  const { releve, couleur } = banc();
  const layer = releve.wrappers![0].variants[0].layers![0];
  layer.liaisons[0].illisible = true;
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [couleur], 'components'), []);
  layer.liaisons = [];
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [couleur], 'components'), []);
});

test('un rôle inconnu du token ne change pas la propriété de sa couleur', () => {
  const question = { token: 'components.hublot.color.inconnu', hote: 'Hublot', dossier: 'components', emplacement: 'fond', affichantes: [] };
  assert.equal(verdictDeLaCouleur(question), 'reelle');
  assert.equal(verdictDeLaCouleur({ ...question, token: 'theme.color.inconnu' }), 'anomalie');
  assert.equal(verdictDeLaCouleur({ ...question, token: 'theme.color.inconnu', dossier: undefined }), 'reelle');
});
