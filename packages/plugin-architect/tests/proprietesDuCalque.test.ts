/**
 * Les propriétés du calque que le relevé lit pour le nommage (P37) : `texte.autoRename`, `references` (les références de propriété
 * du calque, avec leur suffixe `#…`) et `autoLayout`. Le relevé les pose sur les calques propres de l'hôte et des maîtres locaux de
 * pièces ; un champ que Figma ne rend pas ou refuse reste absent, jamais une valeur par défaut.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';

import type { NoeudLu } from '../src/consommateurs';
import { lireLeReleve } from '../src/releveDuComposant';
import { atelierDeCalques, portDeTest } from './figmaDeTest';

const boite = (x: number, largeur = 40, hauteur = 16) => ({ x, y: 0, width: largeur, height: hauteur });

/** Un composant `Carte` à un variant, dont `fabriquer` donne les enfants. */
function carte(fabriquer: (a: ReturnType<typeof atelierDeCalques>) => NoeudLu[], options: { reglesTrouvees?: boolean } = {}) {
  const a = atelierDeCalques();
  const variant = a.calque('v', 'COMPONENT', { name: 'State=Default', absoluteBoundingBox: boite(0, 200, 80), variantProperties: { State: 'Default' }, fills: [] }, fabriquer(a));
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Carte', key: 'cle-carte', defaultVariant: variant, componentPropertyDefinitions: { State: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default'] } } }, [variant]);
  return { a, jeu, port: a.port(portDeTest([], []).port), reglesTrouvees: options.reglesTrouvees };
}

/** Un calque dont `champs` garde ses accesseurs : un `get` qui lève reste un accesseur. */
const avec = (base: Record<string, unknown>, champs: Record<string, unknown>): Record<string, unknown> => Object.defineProperties({ ...base }, Object.getOwnPropertyDescriptors(champs));

const segments = () => [{ start: 0, end: 3, fontSize: 14, fontWeight: 400, fills: [], boundVariables: {}, textStyleId: '' }];
const texte = (a: ReturnType<typeof atelierDeCalques>, id: string, champs: Record<string, unknown> = {}) => a.calque(id, 'TEXT', avec({
  name: id, characters: 'Abc', fontSize: 14, fontWeight: 400, textStyleId: '', fills: [], absoluteBoundingBox: boite(4), getStyledTextSegments: segments,
}, champs));

async function relever(monde: ReturnType<typeof carte>): Promise<ReleveDeComposant> {
  const issue = await lireLeReleve(monde.port, monde.jeu, monde.reglesTrouvees ? { reglesTrouvees: () => true } : {});
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('relevé attendu');
  return issue.releve;
}
const layerDe = (releve: ReleveDeComposant, id: string): LayerLu => {
  const layer = releve.variants[0].layers.find((candidat) => candidat.id === id);
  assert.ok(layer, `le calque ${id} est relevé`);
  return layer;
};

test('autoRename d’un texte : vrai, faux et absent donnent trois relevés distincts', async () => {
  const releve = await relever(carte((a) => [
    texte(a, 'auto', { autoRename: true }),
    texte(a, 'fige', { autoRename: false }),
    texte(a, 'inconnu'),
  ]));
  assert.equal(layerDe(releve, 'auto').texte?.autoRename, true);
  assert.equal(layerDe(releve, 'fige').texte?.autoRename, false);
  const inconnu = layerDe(releve, 'inconnu').texte;
  assert.ok(inconnu, 'le texte est relevé');
  assert.equal('autoRename' in inconnu, false, 'un autoRename que Figma ne rend pas reste absent');
});

test('un texte piloté par Label#234:0 porte la référence entière, et un texte libre n’en porte aucune', async () => {
  const releve = await relever(carte((a) => [
    texte(a, 'pilote', { componentPropertyReferences: { characters: 'Label#234:0' } }),
    texte(a, 'libre', { componentPropertyReferences: {} }),
    texte(a, 'sans'),
  ]));
  assert.deepEqual(layerDe(releve, 'pilote').references, { characters: 'Label#234:0' });
  assert.equal('references' in layerDe(releve, 'libre'), false, 'un objet vide n’est pas une référence');
  assert.equal('references' in layerDe(releve, 'sans'), false);
});

test('un calque masqué par Show icon#12:3 porte references.visible, et les trois références se copient ensemble', async () => {
  const releve = await relever(carte((a) => [
    a.calque('icone', 'FRAME', { name: 'Icone', absoluteBoundingBox: boite(0, 16, 16), componentPropertyReferences: { visible: 'Show icon#12:3' } }, []),
    a.calque('tout', 'FRAME', { name: 'Tout', absoluteBoundingBox: boite(20, 16, 16), componentPropertyReferences: { characters: 'A#1:0', visible: 'B#2:0', mainComponent: 'C#3:0' } }, []),
  ]));
  assert.deepEqual(layerDe(releve, 'icone').references, { visible: 'Show icon#12:3' });
  assert.deepEqual(layerDe(releve, 'tout').references, { characters: 'A#1:0', visible: 'B#2:0', mainComponent: 'C#3:0' });
});

test('autoLayout : vrai pour un cadre horizontal, faux sans auto layout, absent quand le calque n’a pas de layoutMode', async () => {
  const releve = await relever(carte((a) => [
    a.calque('ligne', 'FRAME', { name: 'Ligne', absoluteBoundingBox: boite(0), layoutMode: 'HORIZONTAL' }, []),
    a.calque('libre', 'FRAME', { name: 'Libre', absoluteBoundingBox: boite(0), layoutMode: 'NONE' }, []),
    a.calque('forme', 'RECTANGLE', { name: 'Forme', absoluteBoundingBox: boite(0), fills: [] }),
  ]));
  assert.equal(layerDe(releve, 'ligne').autoLayout, true);
  assert.equal(layerDe(releve, 'libre').autoLayout, false);
  assert.equal('autoLayout' in layerDe(releve, 'forme'), false);
});

test('une lecture refusée de componentPropertyReferences laisse references absent, sans emporter le calque', async () => {
  const releve = await relever(carte((a) => [
    texte(a, 'refuse', { get componentPropertyReferences(): unknown { throw new Error('Figma refuse'); } }),
  ]));
  const layer = layerDe(releve, 'refuse');
  assert.equal('references' in layer, false);
  assert.ok(layer.texte, 'le reste du calque se lit');
  assert.ok(releve.lecture.manquees.some(({ layer: id, champ }) => id === 'refuse' && champ === 'componentPropertyReferences'), 'la lecture manquée est consignée');
});

test('un calque lu sous une instance de pièce ne porte pas ces champs au titre de l’hôte, celui du maître local de la pièce les porte', async () => {
  const a = atelierDeCalques();
  const proprietes = { autoRename: true, componentPropertyReferences: { characters: 'Label#234:0' } };
  const interne = texte(a, 'maitre-texte', proprietes);
  const variantDePiece = a.calque('piece-v', 'COMPONENT', { name: 'Size=Small', key: 'cle-piece-v', absoluteBoundingBox: boite(0, 100, 20), layoutMode: 'HORIZONTAL' }, [interne]);
  const piece = a.calque('piece', 'COMPONENT_SET', {
    name: '.Fourreau', key: 'cle-piece', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small'] } },
  }, [variantDePiece]);
  const dedans = texte(a, 'Ipose;texte', proprietes);
  const pose = a.calque('pose', 'INSTANCE', {
    name: '.Fourreau', absoluteBoundingBox: boite(0, 100, 20), variantProperties: {}, componentPropertyReferences: { visible: 'Show#1:0' }, overrides: [], layoutMode: 'HORIZONTAL',
    getMainComponentAsync: async () => variantDePiece,
  }, [dedans]);
  const variant = a.calque('v', 'COMPONENT', { name: 'State=Default', absoluteBoundingBox: boite(0, 200, 80), variantProperties: { State: 'Default' }, fills: [] }, [pose]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Carte', key: 'cle-carte', defaultVariant: variant, componentPropertyDefinitions: { State: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default'] } } }, [variant]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu, {});
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const { releve } = issue;

  const sousLInstance = releve.variants[0].dansInstances?.find(({ id }) => id === 'Ipose;texte');
  assert.ok(sousLInstance, 'le texte sous l’instance est relevé pour C49');
  assert.equal('references' in sousLInstance, false);
  assert.equal(sousLInstance.texte !== undefined && 'autoRename' in sousLInstance.texte, false);
  assert.equal('autoLayout' in sousLInstance, false);
  assert.deepEqual(layerDe(releve, 'pose').references, { visible: 'Show#1:0' }, 'l’instance porte ses propres références, comme un calque de l’hôte');
  assert.equal(layerDe(releve, 'pose').autoLayout, true);

  const layersDeLaPiece = releve.wrappers?.[0]?.variants[0]?.layers ?? [];
  const maitre = layersDeLaPiece.find(({ id }) => id === 'maitre-texte');
  assert.ok(maitre, 'le maître local de la pièce est relevé');
  assert.deepEqual(maitre.references, { characters: 'Label#234:0' });
  assert.equal(maitre.texte?.autoRename, true);
  assert.equal(layersDeLaPiece.find(({ id }) => id === 'piece-v')?.autoLayout, true);
  assert.equal(piece.id, 'piece');
});
