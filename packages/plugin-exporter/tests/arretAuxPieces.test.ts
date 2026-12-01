/**
 * Le parcours de l'hôte s'arrête à une pièce (P22, case 5.2a, forme §2.3) : le slot `piece` ne porte que le placement de l'instance.
 * La forme 15.0 reste interne (`extracted.structuresEn15`) ; le contrat publié garde la 14.0, qui descend dans la pièce.
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChildStructure } from '@ucm-kit/core/format';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, composantDuBanc } from './aides/documentDuBanc';

const VOIR = 'Voir#1:0';
const CADRE = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };

const analyser = analyserLeDocument;

type Analyse = Awaited<ReturnType<typeof analyser>>;

/** La structure 15.0 du variant de ce nodeId : l'hôte s'y arrête aux pièces. */
function en15(analyse: Analyse, nodeId: string) {
  const { matrix, extracted } = analyse.interne.pourLaPublication;
  const entree = matrix.variants.find(({ component }) => component.id === nodeId);
  assert.ok(entree, `variant ${nodeId}`);
  const structure = extracted.structuresEn15.get(entree.component);
  assert.ok(structure, `structure 15.0 de ${nodeId}`);
  return structure;
}

/** Les enfants de chaque variant dans le contrat publié (14.0), par identifiant de variant. */
function enfantsPublies(contrat: any): Record<string, ChildStructure[] | undefined> {
  return Object.fromEntries(contrat.variants.map((v: any) => [v.nodeId, contrat.viewStructures[contrat.variantViews[v.view].structure].children]));
}

function toutes(enfants: readonly ChildStructure[] = []): ChildStructure[] {
  return enfants.flatMap((entree) => [entree, ...toutes(entree.children)]);
}

/** Pose un cadre auto layout entre chaque variant et sa pièce. */
function sousUnCadre(doc: DocumentGenere): DocumentGenere {
  for (const [variant, pose] of [['v', 'pose'], ['v-bis', 'pose-bis']]) {
    const racine = calqueDe(doc, variant);
    const cadre = poserUnCalque(doc, variant, { id: `enveloppe-${variant}`, type: 'FRAME', name: 'Enveloppe', props: { ...CADRE } });
    racine.children = racine.children.filter((id) => id !== pose);
    cadre.children.push(pose);
    calqueDe(doc, pose).parent = cadre.id;
  }
  return doc;
}

/** La visibilité de la pièce de `v` suit une prop booléenne de l'hôte. */
function masqueeParUneProp(doc: DocumentGenere): DocumentGenere {
  calqueDe(doc, 'jeu').props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: true };
  Object.assign(calqueDe(doc, 'pose').props, { visible: false, componentPropertyReferences: { visible: VOIR } });
  return doc;
}

/** La pièce de `v-bis` est masquée sans aucune prop. */
function masqueeEnDur(doc: DocumentGenere): DocumentGenere {
  calqueDe(doc, 'pose-bis').props.visible = false;
  return doc;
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

test('le contrat publié garde la 14.0 : les descendants de la pièce restent les slots de l’hôte', async () => {
  const CADRE_TEXTE = [{ slot: 'cadre', figmaLayer: 'Cadre', optional: true }, { slot: 'label', figmaLayer: 'Texte' }];
  const cellule = (extra: object) => ({ slot: 'cellule', figmaLayer: '.Cellule', layout: 'flex-row', children: CADRE_TEXTE, ...extra });

  const boite = await analyser(dessinerLaboratoire('boite'));
  assert.equal(boite.contrat.meta.contractVersion, '14.0');
  assert.deepEqual(enfantsPublies(boite.contrat), {
    v: [cellule({ rotation: '12deg', opacity: '{components.laboratoire.opacite}', bounds: { maxWidth: '{components.laboratoire.borne}' } })],
    'v-bis': [cellule({ rotation: '4deg', opacity: '{components.laboratoire.maitre}' })],
  });

  const slotHote = await analyser(dessinerLaboratoire('slot-hote'));
  assert.deepEqual(enfantsPublies(slotHote.contrat), {
    v: [{ slot: 'contenu', figmaLayer: 'Contenu', visibilityProp: 'voir', optional: true }],
    'v-bis': undefined,
  });

  const cadre = await analyser(sousUnCadre(dessinerLaboratoire('boite')));
  assert.deepEqual(enfantsPublies(cadre.contrat), {
    v: [{
      slot: 'label', figmaLayer: 'Enveloppe', layout: 'flex-row',
      children: [cellule({ rotation: '12deg', opacity: '{components.laboratoire.opacite}', bounds: { maxWidth: '{components.laboratoire.borne}' } })],
    }],
    'v-bis': [{ slot: 'label', figmaLayer: 'Enveloppe', layout: 'flex-row', children: [cellule({ rotation: '4deg', opacity: '{components.laboratoire.maitre}' })] }],
  });

  const prop = await analyser(masqueeEnDur(masqueeParUneProp(dessinerLaboratoire('boite'))));
  assert.deepEqual(enfantsPublies(prop.contrat), {
    v: [cellule({ rotation: '12deg', opacity: '{components.laboratoire.opacite}', visibilityProp: 'voir', optional: true, bounds: { maxWidth: '{components.laboratoire.borne}' } })],
    'v-bis': undefined,
  });

  const imbrique = await analyser(dessinerLaboratoire('imbrique'));
  assert.deepEqual(enfantsPublies(imbrique.contrat).v, [cellule({ children: [...CADRE_TEXTE, { slot: 'perle', figmaLayer: '.Perle', optional: true }] })]);

  const icones = await analyser(dessinerLaboratoire('icones'));
  assert.deepEqual(icones.contrat.composes, [{ component: 'Signe', figmaLayer: 'Glyphe' }, { component: 'Signe', figmaLayer: 'Glyphe' }]);
  assert.deepEqual(enfantsPublies(icones.contrat).v?.map(({ slot, children }) => [slot, children?.map((c) => c.slot)]), [['cellule', ['glyphe']], ['cellule-2', ['glyphe']]]);

  const placees = await analyser(placee(dessinerLaboratoire('boite')));
  assert.deepEqual(enfantsPublies(placees.contrat).v, [cellule({ alignSelf: 'stretch', rotation: '12deg', opacity: '{components.laboratoire.opacite}', size: { width: '{components.laboratoire.largeur}' }, bounds: { maxWidth: '{components.laboratoire.borne}' } })]);

  const tailles = await analyser(dessinerLaboratoire('deux-tailles'));
  assert.deepEqual(enfantsPublies(tailles.contrat).v, [
    { slot: 'cellule', figmaLayer: '.Cellule', optional: true },
    { slot: 'voile', figmaLayer: '.Voile', optional: true },
  ]);
});

test('aucune clé piece ne sort dans le contrat publié', async () => {
  for (const dessin of ['boite', 'slot-hote', 'icones', 'imbrique', 'deux-tailles'] as DessinLaboratoire[]) {
    const { contrat } = await analyser(dessinerLaboratoire(dessin));
    assert.equal(/"piece"/.test(JSON.stringify(contrat)), false, dessin);
    assert.equal(contrat.pieces, undefined, dessin);
  }
});
