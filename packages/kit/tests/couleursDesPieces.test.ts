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

/** Le même banc, où le Halo de la pièce garde une couleur peinte à la main : aucune liaison, un jugement d'origine `en-dur`. */
function bancEnDur(): { releve: ReleveDeComposant; couleur: CouleurDePieceJugee } {
  const { releve } = banc();
  releve.wrappers![0].variants[0].layers![0].liaisons = [];
  return { releve, couleur: { variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'libre:0.5,0.5,0.5@1', verdict: 'anomalie', enDur: true, indice: 0 } };
}

test('P41 2.3 : une peinture en dur jugée en anomalie reçoit C87 d’origine en-dur, sans liaison, et le constat ne publie pas la signature', () => {
  const { releve, couleur } = bancEnDur();
  const constats = constatsDesCouleursDesPieces(releve, [couleur, structuredClone(couleur)], 'components');
  assert.equal(constats.length, 1, 'la même peinture répétée par plusieurs occurrences ne donne qu’un constat');
  assert.equal(constats[0].id, 'C87:v:fond:fills:0');
  assert.deepEqual(constats[0].layers, ['fond']);
  assert.deepEqual(constats[0].faits, { piece: '.Volet', hote: 'Hublot', variante: '.Volet', calque: 'Fond', champ: 'fills', indice: 0, origine: 'en-dur' });
});

test('P41 2.3 : une peinture en dur de deux indices donne deux constats, un contour son propre emplacement', () => {
  const { releve, couleur } = bancEnDur();
  const constats = constatsDesCouleursDesPieces(releve, [couleur, { ...couleur, indice: 1 }, { ...couleur, champ: 'strokes' }], 'components');
  assert.deepEqual(constats.map(({ faits }) => [faits.champ, faits.indice]), [['fills', 0], ['fills', 1], ['strokes', 0]]);
});

test('P41 2.3 : une peinture en dur d’aperçu ou réelle ne reçoit aucun constat', () => {
  const { releve, couleur } = bancEnDur();
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [{ ...couleur, verdict: 'apercu' }, { ...couleur, verdict: 'reelle' }], 'components'), []);
});

test('P41 2.3 : une peinture en dur sans indice, sur un calque inconnu ou sous une liaison du relevé au même emplacement ne fabrique aucun constat', () => {
  const { releve, couleur } = bancEnDur();
  const { indice: _indice, ...sansIndice } = couleur;
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [sansIndice], 'components'), []);
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [{ ...couleur, noeuds: ['inconnu'] }], 'components'), []);
  const liee = banc().releve;
  assert.deepEqual(constatsDesCouleursDesPieces(liee, [couleur], 'components'), [], 'le relevé lit une liaison à ce champ et à cet indice');
});

test('P41 2.3 : sans dossier désigné, une peinture en dur ne reçoit aucun constat (F17)', () => {
  const { releve, couleur } = bancEnDur();
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [couleur], undefined), []);
});

test('P41 2.3 : une pièce interne analysée seule ne reçoit aucun C87 sur ses sous-pièces, liées ou en dur', () => {
  const { releve, couleur } = bancEnDur();
  releve.jeu.nom = '.enveloppeHublot';
  assert.deepEqual(constatsDesCouleursDesPieces(releve, [couleur], 'components'), []);
  const liee = banc();
  liee.releve.jeu.nom = '.enveloppeHublot';
  assert.deepEqual(constatsDesCouleursDesPieces(liee.releve, [liee.couleur], 'components'), []);
  liee.releve.jeu.nom = 'Hublot';
  assert.equal(constatsDesCouleursDesPieces(liee.releve, [liee.couleur], 'components').length, 1, 'le même relevé sous le nom de son hôte garde son constat');
});
