/**
 * Le parcours de l'hôte s'arrête à une pièce (P22, case 5.2a, forme §2.3) : le slot `piece` ne porte que le placement de l'instance.
 * La forme 15.0 est celle du contrat publié (`extracted.structuresEn15`, assemblée par `assemblerEn15`).
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChildStructure } from '@ucm-kit/core/format';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, assemblerEnVerifiant, composantDuBanc, en15, masqueeEnDur, masqueeParUneProp, sousUnCadre } from './aides/documentDuBanc';

const analyser = analyserLeDocument;

/** Les enfants de chaque variant dans le contrat publié, par identifiant de variant. */
function enfantsPublies(contrat: any): Record<string, ChildStructure[] | undefined> {
  return Object.fromEntries(contrat.variants.map((v: any) => [v.nodeId, contrat.viewStructures[contrat.variantViews[v.view].structure].children]));
}

function toutes(enfants: readonly ChildStructure[] = []): ChildStructure[] {
  return enfants.flatMap((entree) => [entree, ...toutes(entree.children)]);
}

/** La pièce de `v` a une largeur figée liée à une variable et s'étire en hauteur. */
function placee(doc: DocumentGenere): DocumentGenere {
  Object.assign(calqueDe(doc, 'pose').props, { layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FILL' });
  return doc;
}

const BOITE_V = {
  slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule',
  rotation: '12deg', opacity: '{components.laboratoire.opacite}', bounds: { maxWidth: '{components.laboratoire.borne}' },
};
const BOITE_V_BIS = {
  slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule',
  rotation: '4deg', opacity: '{components.laboratoire.maitre}',
};

test('F9-boite : une pièce de set devient un slot piece qui ne porte que sa boîte', async () => {
  const analyse = await analyser(dessinerLaboratoire('boite'));
  assert.deepEqual(en15(analyse, 'v').children, [BOITE_V]);
  assert.deepEqual(en15(analyse, 'v-bis').children, [BOITE_V_BIS], 'l’opacité de v-bis vient du maître : l’instance la porte telle que Figma la donne');
});

test('le slot piece n’emporte ni flux intérieur, ni enfants, ni dépendances de la pièce', async () => {
  const analyse = await analyser(dessinerLaboratoire('icones'));
  const slots = en15(analyse, 'v').children ?? [];
  assert.deepEqual(slots.map(({ slot, piece }) => [slot, piece]), [['cellule', 'Cellule'], ['cellule-2', 'Cellule']]);
  for (const entree of toutes(en15(analyse, 'v').children)) {
    for (const champ of ['children', 'composes', 'layout', 'gap', 'padding', 'radius', 'justifyContent', 'alignItems']) {
      assert.equal(champ in entree, false, `${entree.slot} ne porte pas ${champ}`);
    }
  }
});

test('les descendants d’une pièce de pièce restent hors du parcours de l’hôte', async () => {
  const analyse = await analyser(dessinerLaboratoire('imbrique'));
  assert.deepEqual(toutes(en15(analyse, 'v').children).map(({ slot }) => slot), ['cellule']);
});

test('une pièce COMPONENT seule se traite comme une pièce de set', async () => {
  const doc = dessinerLaboratoire('slot-hote');
  assert.equal(calqueDe(doc, 'cellule-0').type, 'COMPONENT');
  assert.equal(calqueDe(doc, 'cellule-0').parent, 'bibliotheque', 'aucun jeu autour de la pièce');
  const analyse = await analyser(doc);
  const [contenu] = en15(analyse, 'v').children ?? [];
  assert.deepEqual(contenu.children, [{ slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' }]);
});

test('F11-D6-slot-hote : le SLOT masqué par une prop contient toujours sa pièce', async () => {
  const analyse = await analyser(dessinerLaboratoire('slot-hote'));
  const [contenu] = en15(analyse, 'v').children ?? [];
  assert.equal(contenu.slot, 'contenu');
  assert.equal(contenu.visibilityProp, 'voir');
  assert.equal(contenu.optional, true);
  assert.equal(contenu.children?.length, 1);
  assert.equal(contenu.children?.[0].piece, 'Cellule');
  assert.equal(contenu.children?.[0].visibilityProp, undefined, 'la prop du SLOT n’est pas répétée sur la pièce');
  assert.equal(en15(analyse, 'v-bis').children?.length ?? 0, 0, 'v-bis ne pose rien');
});

test('une pièce posée sous un cadre de l’hôte garde son chemin sous ce cadre', async () => {
  const analyse = await analyser(sousUnCadre(dessinerLaboratoire('boite')));
  const [cadre] = en15(analyse, 'v').children ?? [];
  assert.equal(cadre.slot, 'enveloppe', 'le texte de la pièce ne nomme plus le cadre « label »');
  assert.equal(cadre.layout, 'flex-row');
  assert.deepEqual(cadre.children, [BOITE_V]);
  assert.deepEqual(en15(analyse, 'v-bis').children?.[0].children, [BOITE_V_BIS]);
});

test('une pièce masquée par une prop de l’hôte reste un slot, une pièce masquée sans prop est élaguée', async () => {
  const analyse = await analyser(masqueeEnDur(masqueeParUneProp(dessinerLaboratoire('boite'))));
  assert.deepEqual(en15(analyse, 'v').children, [{ ...BOITE_V, visibilityProp: 'voir', optional: true }]);
  assert.equal(en15(analyse, 'v-bis').children?.length ?? 0, 0);
});

test('le slot piece porte l’alignement et la taille figée de l’instance, seuls ou avec son opacité', async () => {
  const analyse = await analyser(placee(dessinerLaboratoire('boite')));
  assert.deepEqual(en15(analyse, 'v').children, [{ ...BOITE_V, alignSelf: 'stretch', size: { width: '{components.laboratoire.largeur}' } }]);
});

test('un hôte sans pièce a la même structure dans les deux formes', async () => {
  const analyse = await analyser(composantDuBanc(['texte']));
  const { extracted } = analyse.interne.pourLaPublication;
  for (const variant of extracted.variants) {
    const composant = analyse.interne.pourLaPublication.matrix.variants.find(({ component }) => component.id === variant.nodeId)!.component;
    assert.deepEqual(extracted.structuresEn15.get(composant), variant.structure);
  }
});

test('le contrat publié s’arrête aux pièces : ses slots sont ceux de la forme 15.0, et il est le contrat assemblé', async () => {
  const boite = await assemblerEnVerifiant(dessinerLaboratoire('boite'), 'boite');
  assert.equal(boite.contrat.meta.contractVersion, '15.0');
  assert.deepEqual(enfantsPublies(boite.contrat), { v: [BOITE_V], 'v-bis': [BOITE_V_BIS] });

  const slotHote = await assemblerEnVerifiant(dessinerLaboratoire('slot-hote'), 'slot-hote');
  assert.deepEqual(enfantsPublies(slotHote.contrat), {
    v: [{
      slot: 'contenu', figmaLayer: 'Contenu', visibilityProp: 'voir', optional: true, layout: 'flex-row',
      children: [{ slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' }],
    }],
    'v-bis': undefined,
  });

  const cadre = await assemblerEnVerifiant(sousUnCadre(dessinerLaboratoire('boite')), 'cadre');
  assert.deepEqual(enfantsPublies(cadre.contrat), {
    v: [{ slot: 'enveloppe', figmaLayer: 'Enveloppe', layout: 'flex-row', children: [BOITE_V] }],
    'v-bis': [{ slot: 'enveloppe', figmaLayer: 'Enveloppe', layout: 'flex-row', children: [BOITE_V_BIS] }],
  });

  const prop = await assemblerEnVerifiant(masqueeEnDur(masqueeParUneProp(dessinerLaboratoire('boite'))), 'prop');
  assert.deepEqual(enfantsPublies(prop.contrat), { v: [{ ...BOITE_V, visibilityProp: 'voir', optional: true }], 'v-bis': undefined });

  // Le slot de l'hôte ne descend pas dans la pièce : la pièce imbriquée est dans l'entrée de la pièce.
  const imbrique = await assemblerEnVerifiant(dessinerLaboratoire('imbrique'), 'imbrique');
  assert.deepEqual(enfantsPublies(imbrique.contrat).v, [{ slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' }]);
  assert.deepEqual(Object.keys(imbrique.contrat.pieces), ['Cellule', 'Perle']);

  const icones = await assemblerEnVerifiant(dessinerLaboratoire('icones'), 'icones');
  assert.deepEqual(enfantsPublies(icones.contrat).v?.map(({ slot, children }) => [slot, children?.map((c) => c.slot)]), [['cellule', undefined], ['cellule-2', undefined]]);
  assert.equal(icones.contrat.composes, undefined, 'les dépendances sont celles de la pièce');
  assert.ok(icones.contrat.pieces.Cellule.composes?.length > 0);

  const placees = await assemblerEnVerifiant(placee(dessinerLaboratoire('boite')), 'placee');
  assert.deepEqual(enfantsPublies(placees.contrat).v, [{ ...BOITE_V, alignSelf: 'stretch', size: { width: '{components.laboratoire.largeur}' } }]);

  const tailles = await assemblerEnVerifiant(dessinerLaboratoire('deux-tailles'), 'deux-tailles');
  assert.deepEqual(enfantsPublies(tailles.contrat).v, [
    { slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' },
    { slot: 'voile', figmaLayer: '.Voile', piece: 'Voile' },
  ]);
});

test('le contrat publié porte les clés piece et pieces', async () => {
  for (const dessin of ['boite', 'slot-hote', 'icones', 'imbrique', 'deux-tailles'] as DessinLaboratoire[]) {
    const { contrat } = await analyser(dessinerLaboratoire(dessin));
    assert.equal(/"piece"/.test(JSON.stringify(contrat)), true, dessin);
    assert.ok(contrat.pieces, dessin);
  }
});
