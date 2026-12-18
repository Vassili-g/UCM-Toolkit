/**
 * C49 sur le fond d'un layer (ni la page ni la carte) : le geste dit où agir. « Réglez la palette dans UCM Palettes » ne vaut que pour une
 * paire que le thème garantit ; une paire hors garantie se corrige dans le dessin, en liant le layer à la variable que la table `GARANTIES`
 * fait tenir sur ce fond, ou à une autre couleur quand elle n'en nomme aucune. Cas réel : l'icône d'une pièce `.Puce` liée à
 * `Info/Vivid/Solid/default` sur le fond `Info/Vivid/Surface/default`. Composant inventé : Puce.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLAccessibilite, type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index';
import { phraseDeConstat } from '../src/controles/phrasesDesConstats';
import { aplatirLesMorceaux } from '../src/referentiel/carte';
import { enTeteDuCatalogueDeTest } from './aides/catalogueDeTest';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const solide = (v: number) => ({ champ: 'fills' as const, indice: 0, type: 'SOLID' as const, visible: true, opacite: 1, blendMode: 'NORMAL' as const, couleur: gris(v) });
const dims = (largeur: number, hauteur: number) => ({ x: 0, y: 0, largeur, hauteur });
const lien = (cle: string, porteur: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur, variable: { id: cle, cle, nom: cle, collection: 'cc', distante: false } });

/** Le thème porte le fond (blanc) et le premier plan (gris à 3,2:1) ; le composant les alias par `puce/fill` et `puce/icon`. */
function catalogue(premier: string, fond: string): CatalogueDeReference {
  const valeurs = (v: number) => ({ l: { valeur: gris(v) }, d: { valeur: gris(v) } });
  return {
    ...enTeteDuCatalogueDeTest(),
    variables: [
      { cle: 'tp', nom: premier, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(0.58) },
      { cle: 'tf', nom: fond, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(1) },
      { cle: 'icone', nom: 'Puce/icon', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tp' } } },
      { cle: 'fond', nom: 'Puce/fill', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tf' } } },
    ],
  };
}

/** Le variant : un cadre peint et lié au fond, une instance d'icône et le tracé `Vector` qu'elle porte. `iconeLiee` : la clé liée au tracé. */
function releve(iconeLiee: string): ReleveDeComposant {
  const racine: LayerLu = { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(24, 24), peintures: [solide(1)], liaisons: [lien('fond', 'r')], valeursEnDur: [] };
  const instance: LayerLu = {
    id: 'i', nom: 'circle-info', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [], liaisons: [], valeursEnDur: [],
    instanceDe: { cle: 'a', nom: 'circle-info', distante: true, pilotee: null, dessin: true },
  };
  const trace: LayerLu = { id: 'trace', nom: 'Vector', type: 'VECTOR', parent: 'i', visible: true, opacite: 1, dimensions: dims(12, 12), peintures: [solide(0.58)], liaisons: [lien(iconeLiee, 'trace')], valeursEnDur: [] };
  const variant: VariantLu = { id: 'v', nom: 'State=Default', valeurs: {}, layers: [racine, instance], modesEffectifs: {}, dansInstances: [trace] };
  return { version: 1, jeu: { cle: 'k', id: '1', nom: 'Puce' }, proprietes: [], variants: [variant], lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
}

function geste(constat: Constat): string {
  const phrase = phraseDeConstat(constat, { composant: 'Puce', variants: [{ id: 'v', nom: 'State=Default' }], layers: new Map([['trace', 'Vector']]) });
  assert.ok(phrase?.geste, 'le constat a un geste');
  return aplatirLesMorceaux(phrase.geste);
}

function c49(releveDuTest: ReleveDeComposant, cat: CatalogueDeReference): Constat {
  const constats = controlerLAccessibilite(releveDuTest, cat, { niveau: 'AA' }).filter((c) => c.code === 'C49' && !c.limite);
  assert.equal(constats.length, 1, `constats C49 : ${constats.length}`);
  assert.equal(constats[0].faits.usage, 'icone');
  return constats[0];
}

test('paire hors garantie, token du composant : le geste lie le token à la variable que la garantie 3 tient sur ce fond', () => {
  const constat = c49(releve('icone'), catalogue('Info/Vivid/Solid/default', 'Info/Vivid/Surface/default'));
  assert.equal(constat.faits.paireGarantie, 'non');
  assert.equal(constat.faits.variableProposee, 'Info/Vivid/Surface/foreground');
  assert.equal(geste(constat), 'Liez le token `icon` à `Info/Vivid/Surface/foreground`');
});

test('paire hors garantie, layer lié au thème : le geste lie le layer, et la variable suit l’écriture du fichier', () => {
  const constat = c49(releve('tp'), catalogue('Info/Vivid/Solid/default', 'Info/Vivid/Surface/default'));
  assert.equal(constat.faits.tokenDuLayer, undefined);
  assert.equal(geste(constat), 'Liez le layer à `Info/Vivid/Surface/foreground`');
});

test('paire hors garantie sur un fond de solid : la variable proposée est solid/foreground de la même palette', () => {
  const constat = c49(releve('icone'), catalogue('Info/Vivid/Surface/foreground', 'Info/Vivid/Solid/default'));
  assert.equal(constat.faits.paireGarantie, 'non');
  assert.equal(geste(constat), 'Liez le token `icon` à `Info/Vivid/Solid/foreground`');
});

test('paire garantie par la palette : le geste reste « Réglez la palette dans UCM Palettes »', () => {
  const constat = c49(releve('icone'), catalogue('Info/Vivid/Surface/foreground', 'Info/Vivid/Surface/default'));
  assert.equal(constat.faits.paireGarantie, 'oui');
  assert.equal(geste(constat), 'Réglez la palette dans UCM Palettes');
});

test('paire hors garantie sans variable garantie sur le fond : le geste dit de choisir une couleur, sans renvoyer à Palettes', () => {
  const constat = c49(releve('icone'), catalogue('Info/Vivid/Solid/default', 'Info/Vivid/Surface/pressed'));
  assert.equal(constat.faits.paireGarantie, 'non');
  assert.equal(constat.faits.variableProposee, undefined);
  assert.equal(geste(constat), 'Choisissez une couleur qui atteint le seuil sur ce fond');
});
