/**
 * « Garder » : C87, C88 et C92 portent `gardable` quand la couleur est liée à un token, que le contrat publie comme une couleur réelle
 * (FORMAT.md, « Couleurs d'une pièce »), et jamais quand elle est en dur, car une peinture libre n'entre pas dans le contrat.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsDesCouleursDInstance, constatsDesCouleursDesPieces, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant } from '../src/controles/index.js';

const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const noir: PeintureLue = { ...gris, couleur: { r: 0, g: 0, b: 0, a: 1 } };
const lien = (nom: string, collection = 'components'): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: `id-${nom}`, cle: `cle-${nom}`, nom, collection, distante: false } });

const emplacement = (plus: Partial<PeintureDInstance> = {}): PeintureDInstance => ({
  calque: { id: 'trace-p', nom: 'Vector', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: gris, liaison: lien('Icon/color/icon') }, attendue: { peinture: gris, liaison: lien('Icon/color/icon') }, inchangee: true, ...plus,
});
const instance = (plus: Partial<LayerLu>): LayerLu => ({
  id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 },
  peintures: [], liaisons: [], valeursEnDur: [], sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, ...plus,
});
const releve = (layers: LayerLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'pastille', id: 'jeu', nom: 'Pastille' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: layers.length, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{ id: 'v0', nom: 'Default', valeurs: { State: 'Default' }, modesEffectifs: {}, layers }],
});
const constatsDe = (plus: Partial<PeintureDInstance>) => constatsDesCouleursDInstance(releve([instance({ peinturesDInstance: [emplacement(plus)] })]), 'components');

test('C92 : une icône qui garde le token de son composant est gardable, une icône peinte à la main ne l’est pas', () => {
  const [lie] = constatsDe({});
  assert.equal(lie.code, 'C92');
  assert.equal(lie.gardable, true);
  const [enDur] = constatsDe({ posee: { peinture: noir, liaison: null }, attendue: { peinture: noir, liaison: null } });
  assert.equal(enDur.code, 'C92');
  assert.equal(enDur.faits.token, undefined);
  assert.equal(enDur.gardable, undefined);
});

test('C88 : une couleur liée à un autre token est gardable, une couleur en dur ne l’est pas', () => {
  const [lie] = constatsDe({ posee: { peinture: noir, liaison: lien('Autre/color/fond') } });
  assert.equal(lie.code, 'C88');
  assert.equal(lie.faits.origine, 'autre-composant');
  assert.equal(lie.gardable, true);
  const [horsComposant] = constatsDe({ posee: { peinture: noir, liaison: lien('color/fond', 'theme') } });
  assert.equal(horsComposant.faits.origine, 'hors-composant');
  assert.equal(horsComposant.gardable, true);
  const [enDur] = constatsDe({ posee: { peinture: noir, liaison: null } });
  assert.equal(enDur.code, 'C88');
  assert.equal(enDur.faits.origine, 'en-dur');
  assert.equal(enDur.gardable, undefined);
});

function pieces(liaison: LiaisonLue | null) {
  const layer: LayerLu = {
    id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 },
    peintures: [], valeursEnDur: [], liaisons: liaison === null ? [] : [{ ...liaison, porteur: 'fond' }],
  };
  const releveDeLaPiece: ReleveDeComposant = {
    version: 1, jeu: { cle: 'h', id: 'h', nom: 'Hublot' }, proprietes: [], variants: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    wrappers: [{ id: 'piece', cle: 'piece', nom: '.Volet', proprietes: [], variants: [{ id: 'v', nom: '.Volet', valeurs: {}, modesEffectifs: {}, liaisons: [], layers: [layer] }] }],
  };
  return releveDeLaPiece;
}

test('C87 : une couleur de pièce liée à une variable est gardable, une peinture en dur ou de style ne l’est pas', () => {
  const lieeAUneVariable = lien('gris/300', 'primitives');
  const [lie] = constatsDesCouleursDesPieces(pieces(lieeAUneVariable), [{ variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict: 'anomalie' }], 'components');
  assert.equal(lie.code, 'C87');
  assert.equal(lie.gardable, true);
  const [enDur] = constatsDesCouleursDesPieces(pieces(null), [{ variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'libre:0.5,0.5,0.5@1', verdict: 'anomalie', enDur: true, indice: 0 }], 'components');
  assert.equal(enDur.faits.origine, 'en-dur');
  assert.equal(enDur.gardable, undefined);
  const [style] = constatsDesCouleursDesPieces(pieces({ ...lieeAUneVariable, provenance: 'style' }), [{ variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict: 'anomalie' }], 'components');
  assert.equal(style.faits.origine, 'style');
  assert.equal(style.gardable, undefined);
});
