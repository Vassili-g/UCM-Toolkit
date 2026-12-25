/** Pertes des pièces et des occurrences, portée des liaisons et des textes sur tracé. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { assemblerEn15 } from '../src/composant/contract/assemblageDesPieces';
import { buildMeta } from '../src/composant/contract/publication';
import { pertesDuContrat } from '../src/composant/contract/pertesDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { construireStressTest } from './generateur/casStressTest';
import { mixte } from './generateur/modele';
import { calqueDe, idDeCopie, poserUnCalque } from './generateur/capacites';
import type { Contract } from '@ucm-kit/core/format';

for (const cible of ['aucune', 'propre-piece', 'autre-jeu'] as const) {
  test(`CHANGE_TO d’une instance imbriquée, cible ${cible}`, async () => {
    const doc = dessinerLaboratoire('imbrique');
    if (cible !== 'aucune') {
      calqueDe(doc, idDeCopie('pose', 'interieur-0')).props.reactions = [{
        trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', destinationId: cible === 'propre-piece' ? 'perle-1' : 'cellule-1', transition: null }],
      }];
    }
    await analyserLeDessin(doc, async ({ interne, contrat }) => {
      const analyses = [...interne.pourLaPublication.pieces.values()];
      const proprietaires = [{ analyse: interne, conflitsDeRole: [] }, ...analyses.map((analyse) => ({
        cle: Object.entries((contrat as Contract).pieces ?? {}).find(([, entree]) => entree.nodeId === analyse.pourLaPublication.componentSet.id)![0],
        analyse, conflitsDeRole: [],
      }))];
      const resultat = pertesDuContrat({ contrat, proprietaires, tokensDApercu: new Map(), apercusEnDur: new Set() });
      const reactions = resultat.diagnostics.filter((d) => d.figma?.property === 'reactions');
      // Une seule perte, au renvoi imbriqué : le renvoi parent ne relève pas la racine d'une pièce qu'il pose (défaut H1 de 10.4h).
      assert.deepEqual(reactions.map((d) => d.contractPath), cible === 'aucune' ? [] : ['variants[0].pieces[0].pieces[0]']);
      if (cible !== 'aucune') {
        assert.ok(reactions.every((d) => d.code === 'UCM_PORTABLE_PROJECTION_WARNING'));
        assert.equal(resultat.partiel, true);
      }
    });
  });
}

test('la visibilité propre à une pièce non exposée ne produit pas de faux avertissement chez son hôte', async () => {
  const { contrat, interne } = await analyserLeDessin(dessinerLaboratoire('valeurs'));
  assert.equal(contrat.pieces.Cellule.props.voir.type, 'boolean');
  assert.ok(Object.values(contrat.propertyBindingDefinitions).some((b: any) => b.prop === 'voir' && b.target === 'visible'));
  assert.equal(interne.warnings.filter((w) => /s.en sert pour la visibilité, mais le contrat ne la publie pas/.test(w)).length, 0);
});

test('un texte sur tracé dans un cadre sans variable conserve les pertes de ses calques', async () => {
  const { document } = construireStressTest(24);
  const parent = calqueDe(document, 'c-Small-False');
  const texte = calqueDe(document, 'texte-chemin');
  const cadre = poserUnCalque(document, parent.id, { id: 'cadre-trace', type: 'FRAME', name: 'Cadre du tracé', props: { layoutMode: 'HORIZONTAL', fills: [], boundVariables: {} } });
  parent.children = parent.children.filter((id) => id !== texte.id);
  texte.parent = cadre.id;
  texte.props.fills = [];
  texte.props.boundVariables = {};
  cadre.children.push(texte.id);
  poserUnCalque(document, cadre.id, { id: 'reflet', type: 'RECTANGLE', name: 'Reflet', props: { fills: [], boundVariables: {}, relativeTransform: [[-1, 0, 20], [0, 1, 0]] } });
  const { contrat } = await analyserLeDessin(document);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.contractPath?.startsWith('pieces.Cellule.variants'));
  for (const propriete of ['vectorPaths', 'textPathStartData', 'relativeTransform']) {
    assert.ok(pertes.some((d: any) => d.figma?.property === propriete), propriete);
  }
});

test('une valeur préférée interne sur un échange propre de l’hôte reçoit sa perte', async () => {
  const { document } = construireStressTest(18);
  calqueDe(document, 'jeu').props.componentPropertyDefinitions['Badge#1:0'] = { type: 'INSTANCE_SWAP', defaultValue: 'signe-a', preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-puce' }] };
  const { contrat } = await analyserLeDessin(document);
  assert.ok(contrat.meta.diagnostics.some((d: any) => d.contractPath === 'props.badge' && d.message.includes('.Puce')));
});

test('le coût des valeurs préférées ne suit pas leur nombre', async () => {
  // Le nombre de fois où l'assemblage parcourt les composants posés : chaque parcours relit leurs champs dans Figma.
  const parcoursPour = async (nombre: number): Promise<number> => {
    const { document } = construireStressTest(18);
    const inconnues = Array.from({ length: nombre }, (_, rang) => ({ type: 'COMPONENT', key: `cle-inconnue-${rang}` }));
    calqueDe(document, 'jeu').props.componentPropertyDefinitions['Badge#1:0'] = { type: 'INSTANCE_SWAP', defaultValue: 'signe-a', preferredValues: [...inconnues, { type: 'COMPONENT_SET', key: 'cle-puce' }] };
    return analyserLeDessin(document, async ({ interne }) => {
      let parcours = 0;
      for (const analyse of [interne, ...interne.pourLaPublication.pieces.values()]) {
        const maitres = analyse.pourLaPublication.mainByInstanceId as Map<string, ComponentNode>;
        const valeurs = maitres.values.bind(maitres);
        maitres.values = () => { parcours += 1; return valeurs(); };
      }
      const contrat = await assemblerEn15(interne, buildMeta(interne.pourLaPublication.componentSet));
      assert.ok(contrat.meta.diagnostics?.some((d) => d.contractPath === 'props.badge' && d.message.includes('.Puce')));
      return parcours;
    });
  };
  assert.equal(await parcoursPour(500), await parcoursPour(1));
});

test('les côtés sans variable d’un contour sans couleur liée gardent une perte regroupée', async () => {
  const { document } = construireStressTest(25);
  for (const noeud of document.noeuds.filter((n) => n.type === 'COMPONENT' && n.parent === 'cellule')) {
    Object.assign(noeud.props, { strokes: [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: {} }], strokeWeight: mixte(), individualStrokeWeights: true, strokeTopWeight: 0, strokeRightWeight: 3, strokeBottomWeight: 2, strokeLeftWeight: 1 });
  }
  const { contrat } = await analyserLeDessin(document);
  const perte = contrat.meta.diagnostics.find((d: any) => d.contractPath === 'pieces.Cellule.variants' && d.figma?.property === 'strokeWeight' && d.slotPath?.length === 0);
  assert.ok(perte);
  assert.match(perte.message, /Dans 4 variantes\.$/);
});

test('le texte sur tracé garde son contenu indicatif et son style de texte', async () => {
  const { document } = construireStressTest(24);
  calqueDe(document, 'texte-chemin').props.characters = 'Texte inventé sur une courbe';
  const { contrat } = await analyserLeDessin(document);
  const variant = contrat.pieces.Cellule.variants.find((v: any) => v.nodeId === 'c-Small-False');
  const sample = contrat.samples[variant.sample];
  assert.ok(sample.text.some((t: any) => t.value === 'Texte inventé sur une courbe'));
  const vue = contrat.variantViews[variant.view];
  assert.deepEqual(contrat.viewTypographies[vue.typography].map((t: any) => t.slotPath), [['label'], ['label-2']]);
});
