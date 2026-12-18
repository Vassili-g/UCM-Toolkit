/**
 * C50 d'un contour : le geste nomme le token lié au contour (`faits.tokenDuContour`), et non le token `border` que le contour n'a peut-être
 * pas. Un contour sans liaison n'a pas de token à régler : le geste demande une autre couleur. Cas réel (P22, n° 18) : un contour lié à un
 * token autre que `border` recevait « Réglez le token de border ». Composant inventé : Puce.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLAccessibilite, type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index';
import { phraseDeConstat } from '../src/controles/phrasesDesConstats';
import { aplatirLesMorceaux } from '../src/referentiel/carte';
import { enTeteDuCatalogueDeTest } from './aides/catalogueDeTest';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const peinture = (champ: 'fills' | 'strokes', v: number) => ({ champ, indice: 0, type: 'SOLID' as const, visible: true, opacite: 1, blendMode: 'NORMAL' as const, couleur: gris(v) });
const dims = (largeur: number, hauteur: number) => ({ x: 0, y: 0, largeur, hauteur });
const lien = (champ: 'fills' | 'strokes', cle: string, porteur: string): LiaisonLue => ({ champ, indice: 0, porteur, variable: { id: cle, cle, nom: cle, collection: 'cc', distante: false } });

/** Le thème porte un blanc et un gris clair ; le composant les alias par `Puce/fill` et `Puce/outline`. */
function catalogue(): CatalogueDeReference {
  const valeurs = (v: number) => ({ l: { valeur: gris(v) }, d: { valeur: gris(v) } });
  return {
    ...enTeteDuCatalogueDeTest(),
    variables: [
      { cle: 'blanc', nom: 'Neutral/Surface/default', collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(1) },
      { cle: 'clair', nom: 'Neutral/Border/subtle', collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(0.85) },
      { cle: 'fond', nom: 'Puce/fill', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'blanc' } } },
      { cle: 'contour', nom: 'Puce/outline', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'clair' } } },
    ],
  };
}

/** Le variant : un cadre blanc lié à `Puce/fill`, et un cadre `Card` blanc dont le contour gris clair est lié à `contourLie`, ou à rien. */
function releve(contourLie: string | null): ReleveDeComposant {
  const racine: LayerLu = { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(64, 32), peintures: [peinture('fills', 1)], liaisons: [lien('fills', 'fond', 'r')], valeursEnDur: [] };
  const carte: LayerLu = {
    id: 'c', nom: 'Card', type: 'FRAME', parent: 'r', visible: true, opacite: 1, dimensions: dims(48, 24), strokeWeight: 1,
    peintures: [peinture('fills', 1), peinture('strokes', 0.85)],
    liaisons: [lien('fills', 'fond', 'c'), ...(contourLie === null ? [] : [lien('strokes', contourLie, 'c')])], valeursEnDur: [],
  };
  const variant: VariantLu = { id: 'v', nom: 'State=Default', valeurs: {}, layers: [racine, carte], modesEffectifs: {} };
  return { version: 1, jeu: { cle: 'k', id: '1', nom: 'Puce' }, proprietes: [], variants: [variant], lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
}

function c50(releveDuTest: ReleveDeComposant): Constat {
  const constats = controlerLAccessibilite(releveDuTest, catalogue(), { niveau: 'AA' }).filter((c) => c.code === 'C50' && !c.limite);
  assert.equal(constats.length, 1, `constats C50 : ${constats.length}`);
  assert.equal(constats[0].faits.usage, 'stroke');
  return constats[0];
}

function geste(constat: Constat): string {
  const phrase = phraseDeConstat(constat, { composant: 'Puce', variants: [{ id: 'v', nom: 'State=Default' }], layers: new Map([['c', 'Card']]) });
  assert.ok(phrase?.geste, 'le constat a un geste');
  return aplatirLesMorceaux(phrase.geste);
}

test('contour lié à un token du composant : le constat le nomme et le geste dit de le régler', () => {
  const constat = c50(releve('contour'));
  assert.equal(constat.faits.tokenDuContour, 'Puce/outline');
  assert.equal(geste(constat), 'Réglez le token `outline` dans le fichier des tokens');
});

test('contour lié directement au thème : le geste nomme la variable du thème', () => {
  const constat = c50(releve('clair'));
  assert.equal(constat.faits.tokenDuContour, 'Neutral/Border/subtle');
  assert.equal(geste(constat), 'Réglez le token `Neutral/Border/subtle` dans le fichier des tokens');
});

test('contour sans liaison : aucun token nommé, le geste demande une autre couleur', () => {
  const constat = c50(releve(null));
  assert.equal(constat.faits.tokenDuContour, undefined);
  assert.equal(geste(constat), 'Choisissez une couleur qui atteint le seuil sur ce fond');
});

test('constat plus ancien, sans le fait : le geste ne nomme aucun token qu’il ne connaît pas', () => {
  const ancien: Constat = { id: 'C50:stroke', code: 'C50', type: 'corriger', famille: 'contraste', variants: ['v'], layers: ['c'], faits: { usage: 'stroke', champ: 'strokes', calque: 'Card' } };
  assert.equal(geste(ancien), 'Choisissez une couleur qui atteint le seuil sur ce fond');
});
