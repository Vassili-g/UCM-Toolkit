/** Le relevé d'un jeu de variants : propriétés, layers, liaisons et porteurs, textes, instances, budget, annulation, lecture seule. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLaTypographie } from '@ucm-kit/core/controles';

import { ouvrirLaMesure, fermerLaMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { liaisonsDuNoeud, liaisonsDuNoeudCooperatives } from '../src/consommateurs';
import { extractStructure } from 'ucm-plugin-socle/src/composant/contract/extractStructure';
import { localisationsDe, partiesDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { VariableNameResolver } from 'ucm-plugin-socle/src/composant/variables';
import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { creerMemoireDeChamps } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { lireLeReleve } from '../src/releveDuComposant';
import { creerContexteCooperatif } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';
import { sorteDeLImbrique } from '@ucm-kit/core/referentiel';
import { releverLesFaitsDUnImbrique } from 'ucm-plugin-socle/src/composant/contract/componentTree';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const boite = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

test('E9.12 : chaque layer relève son mode de fusion et seulement le flou d’arrière-plan visible', async () => {
  const a = atelierDeCalques();
  const enfants = [
    a.calque('flou', 'FRAME', { blendMode: 'MULTIPLY', effects: [{ type: 'BACKGROUND_BLUR', visible: true }] }),
    a.calque('masque', 'FRAME', { blendMode: 'NORMAL', effects: [{ type: 'BACKGROUND_BLUR', visible: false }] }),
    a.calque('autre', 'FRAME', { blendMode: 'PASS_THROUGH', effects: [{ type: 'LAYER_BLUR', visible: true }] }),
  ];
  const jeu = a.calque('variant', 'COMPONENT', { blendMode: 'PASS_THROUGH', effects: [] }, enfants);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.map((layer) => ({
    id: layer.id, blendMode: Reflect.get(layer, 'blendMode'), flouArrierePlan: Reflect.get(layer, 'flouArrierePlan'),
  })), [
    { id: 'variant', blendMode: 'PASS_THROUGH', flouArrierePlan: false },
    { id: 'flou', blendMode: 'MULTIPLY', flouArrierePlan: true },
    { id: 'masque', blendMode: 'NORMAL', flouArrierePlan: false },
    { id: 'autre', blendMode: 'PASS_THROUGH', flouArrierePlan: false },
  ]);
});

test('D17 : chaque layer relève ses rayons de coin (haut gauche, haut droit, bas droit, bas gauche), liés ou non', async () => {
  const a = atelierDeCalques();
  const enfants = [
    a.calque('commun', 'RECTANGLE', { cornerRadius: 8 }),
    a.calque('lie', 'RECTANGLE', { cornerRadius: 12, boundVariables: { topLeftRadius: alias('taille') } }),
    a.calque('coins', 'RECTANGLE', { cornerRadius: Symbol('mixed'), topLeftRadius: 1, topRightRadius: 2, bottomLeftRadius: 3, bottomRightRadius: 4 }),
    a.calque('ellipse', 'ELLIPSE', {}),
  ];
  const jeu = a.calque('variant', 'COMPONENT', {}, enfants);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.map((layer) => [layer.id, layer.rayons]), [
    ['variant', undefined], ['commun', [8, 8, 8, 8]], ['lie', [12, 12, 12, 12]], ['coins', [1, 2, 4, 3]], ['ellipse', undefined],
  ]);
});

test('D17 : un rayon dont la lecture est refusée marque le layer, un layer sans coin ne le marque pas', async () => {
  const a = atelierDeCalques();
  const enfants = [
    a.calque('refuse', 'RECTANGLE', { get cornerRadius() { throw new Error('rayon refusé'); } }),
    a.calque('lu', 'RECTANGLE', { cornerRadius: 8 }),
    a.calque('ellipse', 'ELLIPSE', {}),
  ];
  const jeu = a.calque('variant', 'COMPONENT', {}, enfants);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.map((layer) => [layer.id, layer.rayons, layer.rayonsIllisibles]), [
    ['variant', undefined, undefined], ['refuse', undefined, true], ['lu', [8, 8, 8, 8], undefined], ['ellipse', undefined, undefined],
  ]);
  assert.ok(issue.releve.lecture.manquees.some(({ layer, champ }) => layer === 'refuse' && champ === 'cornerRadius'));
});

test('E9.12 : les effets et le mode de fusion refusés restent des lectures manquées', async () => {
  const a = atelierDeCalques();
  const variant = a.calque('variant', 'COMPONENT', {
    get blendMode() { throw new Error('mode refusé'); },
    get effects() { throw new Error('effets refusés'); },
  });
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), variant);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.variants[0].layers[0].blendMode, undefined);
  assert.equal(issue.releve.variants[0].layers[0].flouArrierePlan, undefined);
  assert.ok(issue.releve.lecture.manquees.some(({ champ }) => champ === 'blendMode'));
  assert.ok(issue.releve.lecture.manquees.some(({ champ }) => champ === 'effects'));
});

test('le relevé lit la propriété Size de chaque instance, et C66 ne la compare pas à la taille du variant hôte', async () => {
  const a = atelierDeCalques();
  const maitre = a.calque('maitre', 'COMPONENT', { name: 'Size=Small', key: 'cle-small' });
  a.calque('jeu-icone', 'COMPONENT_SET', { name: 'Icon', key: 'cle-icon' }, [maitre]);
  const instances = ['Small', 'Medium'].map((Size) => a.calque(`icone-${Size}`, 'INSTANCE', {
    name: `Icon ${Size}`, getMainComponentAsync: async () => maitre,
    variantProperties: { Size }, absoluteBoundingBox: boite(0, 0, 16, 16),
  }));
  const variant = a.calque('variant', 'COMPONENT', { name: 'Size=Small', variantProperties: { Size: 'Small' } }, instances);
  const jeu = a.calque('jeu', 'COMPONENT_SET', {
    name: 'Button', key: 'cle-button',
    componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Medium'] } },
  }, [variant]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.slice(1).map((layer) => layer.instanceDe?.valeurs), [{ Size: 'Small' }, { Size: 'Medium' }]);
  const constats = controlerLaTypographie(issue.releve, { version: 1, library: null, variables: [], collections: [] });
  assert.deepEqual(constats.filter((constat) => constat.code === 'C66' && constat.faits.motif !== 'couleur-sans-variable'), []);
});

test('une taille d’instance illisible conserve son maître sans juger sa taille', async () => {
  const a = atelierDeCalques();
  const maitre = a.calque('maitre', 'COMPONENT', { name: 'Icon', key: 'cle-icon' });
  const instance = a.calque('icone', 'INSTANCE', {
    name: 'Icon', getMainComponentAsync: async () => maitre,
    get variantProperties() { throw new Error('taille illisible'); },
  });
  const variant = a.calque('variant', 'COMPONENT', {}, [instance]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), variant);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers[1].instanceDe, { cle: 'cle-icon', nom: 'Icon', distante: false, pilotee: null, dessin: false, visibilitePar: null });
  assert.ok(issue.releve.lecture.manquees.some(({ layer, champ, motif }) => layer === 'icone' && champ === 'variantProperties' && motif === 'taille illisible'));
});

test('90 petits variants partagent le budget et gardent le même relevé avec ou sans cessions', async () => {
  const a = atelierDeCalques();
  const variants = Array.from({ length: 90 }, (_, rang) => a.calque(`v-${rang}`, 'COMPONENT', { absoluteBoundingBox: boite(0, 0, 10, 10) }));
  const jeu = a.calque('jeu', 'COMPONENT_SET', {}, variants);
  const { port } = portDeTest([], []);
  const reference = await lireLeReleve(a.port(port), jeu, { cooperation: creerContexteCooperatif({ horloge: () => 0 }) });
  let horloge = 0;
  let faits = 0;
  const cessions: number[] = [];
  const courant = await lireLeReleve(a.port(port), jeu, {
    progresser: (fait) => { faits = fait; },
    cooperation: creerContexteCooperatif({
      horloge: () => horloge++, budgetDeCalculMs: 25,
      respirer: async () => { cessions.push(faits); },
    }),
  });
  assert.ok(cessions.length > 0);
  assert.equal(cessions[0], 0);
  assert.ok(cessions.some((fait) => fait > 0 && fait < 90), JSON.stringify(cessions));
  assert.deepEqual(courant, reference);
});

test('une annulation pendant le parcours profond arrête avant de lire les layers', async () => {
  const a = atelierDeCalques();
  let visites = 0;
  let dimensionsLues = 0;
  let racine = a.calque('feuille', 'FRAME', { get absoluteBoundingBox() { dimensionsLues += 1; return boite(0, 0, 1, 1); } });
  for (let rang = 0; rang < 1500; rang += 1) {
    const enfant = racine;
    racine = a.calque(`niveau-${rang}`, rang === 1499 ? 'COMPONENT' : 'FRAME', {
      get children() { visites += 1; return [enfant]; },
    }, [enfant]);
  }
  const { port } = portDeTest([], []);
  const jeton = { leve: false };
  let horloge = 0;
  const issue = await lireLeReleve(a.port(port), racine, {
    jeton,
    cooperation: creerContexteCooperatif({
      jeton, horloge: () => horloge++, budgetDeCalculMs: 25,
      respirer: async () => { jeton.leve = true; },
    }),
  });
  assert.deepEqual(issue, { statut: 'annule' });
  assert.ok(visites > 0 && visites < 1500, `${visites} visites`);
  assert.equal(dimensionsLues, 0);
});

function variables() {
  return portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['fond', 'taille'])],
    [variableFigma('fond', 'c', 'carte/fond', 'COLOR', { 'c:Valeur': { r: 1, g: 0, b: 0, a: 1 } }), variableFigma('taille', 'c', 'texte/taille', 'FLOAT', { 'c:Valeur': 14 })],
  );
}

/** Six variants `Taille × Etat` de trois layers : racine à fond dégradé, texte à deux plages, instance surchargée. */
function jeuFactice() {
  const a = atelierDeCalques();
  const variants = ['S', 'M', 'L'].flatMap((taille) =>
    ['Repos', 'Survol'].map((etat) => {
      const cle = `${taille}${etat}`;
      const interne = a.calque(`interne-${cle}`, 'RECTANGLE', { fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias('fond') } }] });
      const instance = a.calque(
        `inst-${cle}`,
        'INSTANCE',
        {
          name: 'Icone',
          absoluteBoundingBox: boite(0, 0, 16, 16),
          overrides: [{ id: `interne-${cle}`, overriddenFields: ['fills'] }],
          componentPropertyReferences: { mainComponent: 'Icone#1:0' },
          getMainComponentAsync: async () => ({ id: 'maitre', name: 'Icone', type: 'COMPONENT', key: 'cle-icone', remote: true, parent: null }),
        },
        [interne],
      );
      const texte = a.calque(`texte-${cle}`, 'TEXT', {
        absoluteBoundingBox: boite(4, 4, 40, 12),
        textStyleId: '',
        fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
        getStyledTextSegments: () => [
          { start: 0, end: 3, fontSize: 14, fontWeight: 400, fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }], boundVariables: { fontSize: alias('taille') }, textStyleId: '' },
          { start: 3, end: 6, fontSize: 16, fontWeight: 700, fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }], boundVariables: {}, textStyleId: '' },
        ],
      });
      return a.calque(`v-${cle}`, 'COMPONENT', {
        name: `Taille=${taille}, Etat=${etat}`,
        absoluteBoundingBox: boite(0, 0, 120, 40),
        opacity: 0.5,
        layoutMode: 'HORIZONTAL',
        paddingLeft: 8,
        paddingRight: 8,
        paddingTop: 4,
        paddingBottom: 4,
        itemSpacing: 6,
        cornerRadius: 4,
        resolvedVariableModes: { c: 'c:Valeur' },
        fills: [{ type: 'GRADIENT_LINEAR', opacity: 0.8, blendMode: 'MULTIPLY', gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }] }],
        boundVariables: { paddingLeft: alias('taille') },
      }, [texte, instance]);
    }),
  );
  const jeu = a.calque('jeu', 'COMPONENT_SET', {
    name: 'Button',
    key: 'cle-jeu',
    defaultVariant: variants[0],
    componentPropertyDefinitions: {
      Taille: { type: 'VARIANT', defaultValue: 'S', variantOptions: ['S', 'M', 'L'] },
      Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos', 'Survol'] },
      'Avec icone#1:2': { type: 'BOOLEAN', defaultValue: true },
    },
  }, variants);
  return { a, jeu, variants };
}

test('le relevé lit tous les variants, les propriétés et les faits de chaque layer', async () => {
  const { a, jeu } = jeuFactice();
  const { port } = variables();
  const issue = await lireLeReleve(a.port(port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const { releve } = issue;

  assert.deepEqual(releve.jeu, { cle: 'cle-jeu', id: 'jeu', nom: 'Button' });
  assert.equal(releve.espaceDeCouleur, 'srgb');
  assert.deepEqual(releve.proprietes.map((p) => [p.nom, p.type, p.valeurs, p.defaut]), [
    ['Taille', 'VARIANT', ['S', 'M', 'L'], 'S'],
    ['Etat', 'VARIANT', ['Repos', 'Survol'], 'Repos'],
    ['Avec icone#1:2', 'BOOLEAN', undefined, true],
  ]);
  assert.equal(releve.variants.length, 6);
  assert.deepEqual(releve.variants[3].valeurs, { Taille: 'M', Etat: 'Survol' });
  assert.deepEqual(releve.lecture, { layersLus: 18, layersNonLus: 0, variantsNonLus: [], manquees: [], emplacementsLus: true });
  assert.deepEqual(releve.variants[0].modesEffectifs, { Composants: 'Valeur' });

  const [racine, texte, instance] = releve.variants[0].layers;
  assert.deepEqual([racine.parent, texte.parent, instance.parent], [null, 'v-SRepos', 'v-SRepos']);
  assert.equal(racine.opacite, 0.5);
  assert.deepEqual(racine.dimensions, { x: 0, y: 0, largeur: 120, hauteur: 40 });
  assert.deepEqual(racine.peintures, [{ champ: 'fills', indice: 0, type: 'GRADIENT_LINEAR', visible: true, opacite: 0.8, blendMode: 'MULTIPLY' }]);
  assert.deepEqual(racine.liaisons.map((l) => [l.champ, l.porteur, l.variable.cle, l.variable.nom, l.variable.collection, l.variable.distante]), [['paddingLeft', 'v-SRepos', 'cle-taille', 'texte/taille', 'Composants', false]]);
  assert.deepEqual(racine.valeursEnDur.map((v) => v.champ), ['paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'cornerRadius', 'width', 'height']);

  assert.deepEqual(texte.peintures, [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } }]);
  assert.deepEqual(texte.texte?.plages.map((p) => [p.debut, p.fin, p.fontSize, p.fontWeight, p.liaisons.length, p.peintures[0].couleur?.r]), [[0, 3, 14, 400, 1, 1], [3, 6, 16, 700, 0, 1]]);
  assert.deepEqual(texte.texte?.plages[0].liaisons[0], { champ: 'fontSize', plage: { debut: 0, fin: 3 }, porteur: 'texte-SRepos', variable: texte.liaisons[0].variable });
  assert.equal(texte.texte?.style, null);

  assert.deepEqual(instance.instanceDe, { cle: 'cle-icone', nom: 'Icone', distante: true, pilotee: 'Icone#1:0', dessin: false, visibilitePar: null });
  assert.deepEqual(instance.liaisons.map((l) => [l.champ, l.indice, l.porteur, l.variable.nom]), [['fills', 0, 'inst-SRepos', 'carte/fond']]);
});

test('l’épaisseur d’un layer sans contour visible n’est pas une valeur en dur', async () => {
  const a = atelierDeCalques();
  const contour = { type: 'SOLID', color: { r: 0, g: 0, b: 0 } };
  const sansContour = a.calque('sans', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [], strokeWeight: 1 });
  const masque = a.calque('masque', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [{ ...contour, visible: false }], strokeWeight: 1 });
  const visible = a.calque('visible', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [contour], strokeWeight: 1 });
  const lie = a.calque('lie', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [contour], strokeWeight: 1, boundVariables: { strokeTopWeight: alias('taille') } });
  const variant = a.calque('v', 'COMPONENT', { name: 'Etat=Repos', absoluteBoundingBox: boite(0, 0, 40, 10), strokes: [], strokeWeight: 1 }, [sansContour, masque, visible, lie]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Alert', key: 'cle', defaultVariant: variant, componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos'] } } }, [variant]);
  const issue = await lireLeReleve(a.port(variables().port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const epaisseurs = issue.releve.variants[0].layers.filter((layer) => layer.valeursEnDur.some((valeur) => valeur.champ === 'strokeWeight')).map((layer) => layer.id);
  assert.deepEqual(epaisseurs, ['visible']);
});

test('un gap Auto garde son itemSpacing sans effet : le relevé n’en fait pas une valeur en dur', async () => {
  const a = atelierDeCalques();
  const rangee = (id: string, champs: Record<string, unknown>) => a.calque(id, 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), layoutMode: 'HORIZONTAL', itemSpacing: 10, ...champs });
  const auto = rangee('auto', { primaryAxisAlignItems: 'SPACE_BETWEEN' });
  const fixe = rangee('fixe', { primaryAxisAlignItems: 'MIN' });
  const grille = a.calque('grille', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), layoutMode: 'GRID', itemSpacing: 10 });
  const variant = a.calque('v', 'COMPONENT', { name: 'Etat=Repos', absoluteBoundingBox: boite(0, 0, 40, 10) }, [auto, fixe, grille]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Alert', key: 'cle', defaultVariant: variant, componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos'] } } }, [variant]);
  const issue = await lireLeReleve(a.port(variables().port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const avecGap = issue.releve.variants[0].layers.filter((layer) => layer.valeursEnDur.some((valeur) => valeur.champ === 'itemSpacing')).map((layer) => layer.id);
  assert.deepEqual(avecGap, ['fixe']);
});

test('un budget qui coupe au quatrième variant compte les layers non lus', async () => {
  const { a, jeu } = jeuFactice();
  const { port } = variables();
  const issue = await lireLeReleve(a.port(port), jeu, { budgetDeLayers: 10 });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.variants.length, 3);
  assert.deepEqual(issue.releve.lecture, {
    layersLus: 9,
    layersNonLus: 9,
    variantsNonLus: ['Taille=M, Etat=Survol', 'Taille=L, Etat=Repos', 'Taille=L, Etat=Survol'],
    manquees: [],
    emplacementsLus: true,
  });
});

test('deux acquisitions indépendantes gardent les textes à plages et instances surchargées', async () => {
  const { a, jeu } = jeuFactice();
  const premierPort = variables();
  const premier = await lireLeReleve(a.port(premierPort.port), jeu);
  const secondPort = variables();
  const second = await lireLeReleve(a.port(secondPort.port), jeu);
  assert.deepEqual(second, premier);
});

test('retirer puis ajouter un variant change le préfixe admis par le budget', async () => {
  const { a, jeu, variants } = jeuFactice();
  const avant = await lireLeReleve(a.port(variables().port), jeu, { budgetDeLayers: 1 });
  assert.equal(avant.statut, 'lu');
  if (avant.statut !== 'lu') return;
  assert.deepEqual(avant.releve.variants.map(({ id }) => id), [variants[0].id]);
  assert.equal(avant.releve.lecture.variantsNonLus.length, 5);

  const varianteAjoutee = a.calque('v-ajoute', 'COMPONENT', {
    name: 'Taille=XL, Etat=Repos', absoluteBoundingBox: boite(0, 0, 120, 40),
  });
  const setModifie = a.calque('jeu-modifie', 'COMPONENT_SET', {
    name: 'Button', key: 'cle-jeu', defaultVariant: variants[0],
    componentPropertyDefinitions: { Taille: { type: 'VARIANT', defaultValue: 'S', variantOptions: ['S', 'XL'] } },
  }, [variants[0], varianteAjoutee]);
  const modifie = await lireLeReleve(a.port(variables().port), setModifie, { budgetDeLayers: 1 });
  assert.equal(modifie.statut, 'lu');
  if (modifie.statut !== 'lu') return;
  assert.deepEqual(modifie.releve.variants.map(({ id }) => id), [variants[0].id]);
  assert.deepEqual(modifie.releve.lecture.variantsNonLus, ['Taille=XL, Etat=Repos']);
  assert.equal(modifie.releve.lecture.layersLus, avant.releve.lecture.layersLus);
  assert.ok(modifie.releve.lecture.layersNonLus < avant.releve.lecture.layersNonLus);
});

test('un identifiant refusé à la première acquisition est relu à la suivante', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', {
    absoluteBoundingBox: boite(0, 0, 10, 10),
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias('fond') } }],
  });
  const variant = a.calque('v', 'COMPONENT', { name: 'Etat=Repos', absoluteBoundingBox: boite(0, 0, 10, 10) }, [fond]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', {
    name: 'Alert', key: 'cle-jeu', defaultVariant: variant,
    componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos'] } },
  }, [variant]);
  const lectureRefusee = portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['fond'])],
    [variableFigma('fond', 'c', 'carte/fond', 'COLOR', { 'c:Valeur': { r: 1, g: 0, b: 0, a: 1 } })],
    [], [], { refusees: new Set(['fond']) },
  );
  const premiere = await lireLeReleve(a.port(lectureRefusee.port), jeu);
  assert.equal(premiere.statut, 'lu');
  if (premiere.statut !== 'lu') return;
  assert.ok(premiere.releve.lecture.manquees.some(({ layer, motif }) => layer === 'fond' && motif === 'Accès refusé à la bibliothèque'));

  const lectureRetablie = portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['fond'])],
    [variableFigma('fond', 'c', 'carte/fond', 'COLOR', { 'c:Valeur': { r: 1, g: 0, b: 0, a: 1 } })],
  );
  const seconde = await lireLeReleve(a.port(lectureRetablie.port), jeu);
  assert.equal(seconde.statut, 'lu');
  if (seconde.statut !== 'lu') return;
  assert.deepEqual(seconde.releve.lecture.manquees, []);
  assert.equal(seconde.releve.variants[0].layers.find(({ id }) => id === 'fond')?.liaisons[0].variable.cle, 'cle-fond');
  assert.equal(lectureRefusee.appels.get('fond'), 1);
  assert.equal(lectureRetablie.appels.get('fond'), 1);
});

test('un budget plus petit que le premier variant le lit quand même', async () => {
  const { a, jeu } = jeuFactice();
  const { port } = variables();
  const issue = await lireLeReleve(a.port(port), jeu, { budgetDeLayers: 1 });
  assert.equal(issue.statut === 'lu' && issue.releve.variants.length, 1);
});

test('un jeton levé rend « annulé » ; une variable illisible est une lecture manquée et reste une liaison illisible', async () => {
  const { a, jeu } = jeuFactice();
  const { port } = variables();
  assert.deepEqual(await lireLeReleve(a.port(port), jeu, { jeton: { leve: true } }), { statut: 'annule' });

  const { port: vide } = portDeTest([], []);
  const issue = await lireLeReleve(a.port(vide), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut === 'lu') {
    assert.ok(issue.releve.lecture.manquees.length > 0);
    assert.ok(issue.releve.lecture.manquees.every((m) => m.motif === 'variable illisible'));
    const liaisons = issue.releve.variants[0].layers[0].liaisons;
    assert.ok(liaisons.length > 0);
    assert.ok(liaisons.every((liaison) => liaison.illisible === true && liaison.variable.cle === ''));
  }
});

test('un calque hors de tout composant n’a pas de relevé, et la lecture n’écrit rien', async () => {
  const { a, variants } = jeuFactice();
  const libre = a.calque('libre', 'FRAME');
  const { port } = variables();
  assert.deepEqual(await lireLeReleve(a.port(port), libre), { statut: 'sans-sujet' });
  const depuisUnVariant = await lireLeReleve(a.port(port), variants[2]);
  assert.equal(depuisUnVariant.statut === 'lu' && depuisUnVariant.releve.variants.length, 6);
  assert.ok(a.journal.every((appel) => ['getStyledTextSegments', 'getMainComponentAsync', 'pause', 'getNodeByIdAsync', 'getStyleByIdAsync'].includes(appel)));
});

test('la mesure du relevé compte ses propriétés et ses pauses existantes sans changer les faits', async () => {
  const a = atelierDeCalques();
  const enfants = Array.from({ length: 401 }, (_, rang) => a.calque(`n${rang}`, 'FRAME', { absoluteBoundingBox: boite(0, 0, 1, 1) }));
  const racine = a.calque('racine', 'COMPONENT', { absoluteBoundingBox: boite(0, 0, 1, 1) }, enfants);
  const port = a.port(variables().port);
  const reference = await lireLeReleve(port, racine);
  let horloge = 0;
  ouvrirLaMesure();
  const courant = await lireLeReleve(port, racine, {
    cooperation: creerContexteCooperatif({ horloge: () => horloge += 25, budgetDeCalculMs: 25, respirer: () => port.pause() }),
  });
  const trace = fermerLaMesure('');
  assert.deepEqual(courant, reference);
  assert.ok((trace?.compteurs.proprietesDuReleve ?? 0) > 401);
  assert.ok((trace?.compteurs.cessionsArchitect ?? 0) > 401);
});

for (const source of ['variantProperties', 'nom'] as const) {
  test(`les valeurs de variant gardent les clés propres et les doublons depuis ${source}`, async () => {
    const a = atelierDeCalques();
    const paires = [['__proto__', 'premier'], ['constructor', 'constructeur'], ['Etat', 'Repos'], ['__proto__', 'dernier']];
    const variant = a.calque('v', 'COMPONENT', {
      absoluteBoundingBox: boite(0, 0, 10, 10),
      name: paires.map(([nom, valeur]) => `${nom}=${valeur}`).join(', '),
      ...(source === 'variantProperties' ? { variantProperties: Object.fromEntries(paires) } : {}),
    });
    const jeu = a.calque('jeu', 'COMPONENT_SET', {}, [variant]);
    const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
    assert.equal(issue.statut, 'lu');
    if (issue.statut !== 'lu') return;
    assert.deepEqual(issue.releve.variants[0].valeurs, Object.fromEntries(paires));
    assert.equal(Object.getPrototypeOf(issue.releve.variants[0].valeurs), Object.prototype);
    assert.deepEqual(Object.getOwnPropertyDescriptor(issue.releve.variants[0].valeurs, '__proto__'), {
      value: 'dernier', enumerable: true, configurable: true, writable: true,
    });
  });
}

for (const nombre of [128, 256]) for (const passe of ['fills', 'strokes', 'champs surchargés', 'peintures de plage', 'valeurs de variant', 'propriétés', 'options', 'modes de collection', 'styles de plages', 'enfants du jeu', 'enfants du variant'] as const) {
  test(`le relevé cède et s'annule pendant la passe ${passe} sur ${nombre} entrées sans changer sa sortie`, async () => {
    const a = atelierDeCalques();
    let travail = 0;
    const valeur = (rang: number) => ({ toString() { travail += 1; return String(rang); } });
    const peintures = Array.from({ length: nombre }, () => ({
      get type() { travail += 1; return 'SOLID'; }, color: { r: 0, g: 0, b: 0 }, visible: false,
    }));
    const champs: Record<string, unknown> = { absoluteBoundingBox: boite(0, 0, 10, 10) };
    if (passe === 'champs surchargés') {
      const surcharges: string[] = new Array(nombre);
      for (let rang = 0; rang < nombre; rang += 1) Object.defineProperty(surcharges, rang, { get() { travail += 1; return 'fills'; } });
      champs.overrides = [{ id: 'contenu', overriddenFields: surcharges }];
    }
    const definitions: Record<string, unknown> = {};
    let collections = [] as ReturnType<typeof collectionFigma>[];
    if (passe === 'fills' || passe === 'strokes') champs[passe] = peintures;
    if (passe === 'valeurs de variant') {
      const propres = {};
      for (let rang = 0; rang < nombre; rang += 1) Object.defineProperty(propres, `Axe${rang}`, { enumerable: true, get() { travail += 1; return String(rang); } });
      champs.variantProperties = propres;
    }
    if (passe === 'propriétés') for (let rang = 0; rang < nombre; rang += 1) Object.defineProperty(definitions, `Axe${rang}`, { enumerable: true, get() { travail += 1; return { type: 'TEXT', defaultValue: String(rang) }; } });
    if (passe === 'options') definitions.Etat = { type: 'VARIANT', defaultValue: '0', variantOptions: Array.from({ length: nombre }, (_, rang) => valeur(rang)) };
    if (passe === 'modes de collection') {
      champs.resolvedVariableModes = { c: 'm0' };
      collections = [{ ...collectionFigma('c', 'Composants', ['Repos'], []), modes: Array.from({ length: nombre }, (_, rang) => ({ modeId: `m${rang}`, get name() { travail += 1; return `Mode${rang}`; } })) }];
    }
    const texte = passe === 'peintures de plage' || passe === 'styles de plages';
    if (texte) champs.getStyledTextSegments = (demandes: string[]) => {
      if (!demandes.includes('fontSize')) return [];
      if (passe === 'peintures de plage') return [{ start: 0, end: 1, fills: peintures }];
      return Array.from({ length: nombre }, (_, rang) => ({ start: rang, end: rang + 1, get textStyleId() { travail += 1; return ''; } }));
    };
    const enfant = a.calque('contenu', texte ? 'TEXT' : passe === 'champs surchargés' ? 'INSTANCE' : 'FRAME', champs);
    const variant = a.calque('v', 'COMPONENT', passe === 'valeurs de variant' || passe === 'modes de collection' ? champs : { absoluteBoundingBox: boite(0, 0, 10, 10) }, passe === 'valeurs de variant' ? [] : passe === 'enfants du variant' ? Array.from({ length: nombre }, (_, rang) => a.calque(`frere-${rang}`, 'FRAME', { absoluteBoundingBox: boite(0, 0, 1, 1), get children() { travail += 1; return []; } })) : [enfant]);
    const enfants = passe === 'enfants du jeu' ? Array.from({ length: nombre }, (_, rang) => a.calque(`ignore-${rang}`, 'FRAME', { get type() { travail += 1; return 'FRAME'; } })).concat([variant]) : [variant];
    const jeu = a.calque('jeu', 'COMPONENT_SET', { componentPropertyDefinitions: definitions }, enfants);
    const port = a.port(portDeTest(collections, []).port);
    const reference = await lireLeReleve(port, jeu, { cooperation: creerContexteCooperatif({ horloge: () => 0 }) });
    assert.equal(reference.statut, 'lu');
    const total = travail;
    assert.ok(total >= nombre, `${passe}: ${total}`);
    travail = 0;
    let precedent = 0;
    const cessions: number[] = [];
    const courant = await lireLeReleve(port, jeu, {
      cooperation: creerContexteCooperatif({ horloge: () => travail, budgetDeCalculMs: 25, respirer: async () => {
        cessions.push(travail);
        assert.ok(travail - precedent <= 26, `${passe}: ${travail - precedent} lectures entre cessions`);
        precedent = travail;
      } }),
    });
    assert.ok(cessions.length > 0);
    assert.ok(cessions[0] < total);
    assert.deepEqual(courant, reference);
    travail = 0;
    const jeton = { leve: false };
    const issue = await lireLeReleve(port, jeu, {
      cooperation: creerContexteCooperatif({ jeton, horloge: () => travail, budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; } }),
    });
    assert.deepEqual(issue, { statut: 'annule' });
    assert.ok(travail >= 25 && travail <= 26 && travail < total, `${passe}: ${travail}/${total}`);
  });
}

for (const nombre of [128, 256]) test(`les valeurs tirées du nom cèdent pendant leur découpage sur ${nombre} entrées`, async () => {
  const a = atelierDeCalques();
  let dansLesValeurs = false;
  const paires = Array.from({ length: nombre }, (_, rang) => [`Axe${rang}`, String(rang)]);
  const variant = a.calque('v', 'COMPONENT', {
    absoluteBoundingBox: boite(0, 0, 10, 10),
    name: paires.map(([nom, valeur]) => `${nom}=${valeur}`).join(', '),
    get variantProperties() { dansLesValeurs = true; return undefined; },
  });
  const jeu = a.calque('jeu', 'COMPONENT_SET', {}, [variant]);
  const port = a.port(portDeTest([], []).port);
  const reference = await lireLeReleve(port, jeu, { cooperation: creerContexteCooperatif({ horloge: () => 0 }) });
  assert.equal(reference.statut, 'lu');
  if (reference.statut !== 'lu') return;
  assert.deepEqual(reference.releve.variants[0].valeurs, Object.fromEntries(paires));
  dansLesValeurs = false;
  let horloge = 0;
  const jeton = { leve: false };
  const issue = await lireLeReleve(port, jeu, {
    cooperation: creerContexteCooperatif({ jeton, horloge: () => dansLesValeurs ? horloge++ : 0, budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; } }),
  });
  assert.deepEqual(issue, { statut: 'annule' });
  assert.equal(horloge, 26);
});

for (const nombre of [128, 256]) for (const passe of ['alias', 'arrêts', 'effets', 'grilles', 'plages'] as const) {
  test(`les liaisons gardent leur ordre et cèdent pendant les ${passe} sur ${nombre} entrées`, async () => {
    let travail = 0;
    const lie = () => ({ get boundVariables() { travail += 1; return { color: alias('fond') }; } });
    // Un arrêt de dégradé de Figma porte toujours sa couleur ; la copie des peintures refuse un arrêt qui n'en a pas.
    const arret = () => Object.defineProperty({ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }, 'boundVariables', { enumerable: true, get() { travail += 1; return { color: alias('fond') }; } });
    const champs: Record<string, unknown> = {};
    if (passe === 'alias') champs.boundVariables = { componentProperties: Object.fromEntries(Array.from({ length: nombre }, (_, rang) => [String(rang), { get type() { travail += 1; return 'VARIABLE_ALIAS'; }, id: `v${rang}` }])) };
    if (passe === 'arrêts') champs.fills = [{ type: 'GRADIENT_LINEAR', gradientStops: Array.from({ length: nombre }, arret) }];
    if (passe === 'effets') champs.effects = Array.from({ length: nombre }, lie);
    if (passe === 'grilles') champs.layoutGrids = Array.from({ length: nombre }, lie);
    if (passe === 'plages') champs.getStyledTextSegments = () => Array.from({ length: nombre }, (_, rang) => ({ start: rang, end: rang + 1, boundVariables: { color: alias('fond') }, get fills() { travail += 1; return []; } }));
    const a = atelierDeCalques();
    const noeud = a.calque('contenu', passe === 'plages' ? 'TEXT' : 'FRAME', champs);
    const reference = liaisonsDuNoeud(noeud);
    travail = 0;
    const cessions: number[] = [];
    const courant = await liaisonsDuNoeudCooperatives(noeud, creerContexteCooperatif({ horloge: () => travail, budgetDeCalculMs: 25, respirer: async () => { cessions.push(travail); } }));
    assert.deepEqual(courant, reference);
    assert.equal(courant.length, nombre);
    assert.ok(cessions.length > 0 && cessions[0] < nombre, `${passe}: ${cessions}`);
    travail = 0;
    const jeton = { leve: false };
    const variant = a.calque('v', 'COMPONENT', { absoluteBoundingBox: boite(0, 0, 10, 10) }, [noeud]);
    const issue = await lireLeReleve(a.port(variables().port), variant, {
      cooperation: creerContexteCooperatif({ jeton, horloge: () => travail, budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; } }),
    });
    assert.deepEqual(issue, { statut: 'annule' });
    assert.ok(travail >= 25 && travail < nombre, `${passe}: ${travail}`);
  });
}

/** Un composant `.Ring` (le maître), et l'hôte qui en pose une instance : l'anneau, son épaisseur et deux points. */
function anneauDansUnHote(options: { nom?: string; maitre?: 'lu' | 'perdu'; rayon?: boolean } = {}) {
  const a = atelierDeCalques();
  const solide = (variable: string) => [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(variable) } }];
  const rayon = options.rayon ? { cornerRadius: alias('rayon') } : {};
  const cadre = a.calque('point', 'ELLIPSE', { absoluteBoundingBox: boite(0, 0, 4, 4), boundVariables: { strokeWeight: alias('epaisseur') } });
  const autre = a.calque('autre-point', 'ELLIPSE', { absoluteBoundingBox: boite(8, 8, 4, 4), boundVariables: { strokeWeight: alias('epaisseur') } });
  const maitre = a.calque('ring', 'COMPONENT', {
    name: options.nom ?? '.Ring', key: 'cle-ring', remote: false,
    absoluteBoundingBox: boite(0, 0, 16, 16),
    boundVariables: { strokeWeight: alias('epaisseur'), ...rayon },
    fills: solide('couleur-ring'),
  }, [cadre, autre]);
  a.calque('Iring-inst;point', 'ELLIPSE', { boundVariables: { strokeWeight: alias('epaisseur') } });
  a.calque('Iring-inst;autre-point', 'ELLIPSE', { boundVariables: { strokeWeight: alias('epaisseur-hote') } });
  const instance = a.calque('ring-inst', 'INSTANCE', {
    name: 'Anneau',
    absoluteBoundingBox: boite(0, 0, 16, 16),
    boundVariables: { strokeWeight: alias('epaisseur'), ...rayon },
    fills: solide('couleur-hote'),
    overrides: [
      { id: 'ring-inst', overriddenFields: ['fills'] },
      { id: 'Iring-inst;point', overriddenFields: ['boundVariables'] },
      { id: 'Iring-inst;autre-point', overriddenFields: ['boundVariables'] },
    ],
    getMainComponentAsync: async () => (options.maitre === 'perdu' ? null : maitre),
  });
  const variant = a.calque('v', 'COMPONENT', { name: 'Etat=Repos', absoluteBoundingBox: boite(0, 0, 40, 40) }, [instance]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Avatar', key: 'cle-avatar', defaultVariant: variant, componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos'] } } }, [variant]);
  const { port } = portDeTest(
    [collectionFigma('c', 'layout', ['Valeur'], ['epaisseur', 'epaisseur-hote', 'rayon', 'couleur-ring', 'couleur-hote'])],
    ['epaisseur', 'epaisseur-hote', 'rayon'].map((id) => variableFigma(id, 'c', `ring/${id}`, 'FLOAT', { 'c:Valeur': 2 }))
      .concat(['couleur-ring', 'couleur-hote'].map((id) => variableFigma(id, 'c', `couleur/${id}`, 'COLOR', { 'c:Valeur': { r: 1, g: 0, b: 0, a: 1 } }))),
  );
  return { a, jeu, instance, port: a.port(port) };
}

async function layerDeLAnneau(options: Parameters<typeof anneauDansUnHote>[0] = {}, reglesTrouvees?: () => boolean) {
  const { jeu, port } = anneauDansUnHote(options);
  const issue = await lireLeReleve(port, jeu, reglesTrouvees ? { reglesTrouvees } : {});
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('relevé attendu');
  assert.deepEqual(issue.releve.lecture.manquees, []);
  const layer = issue.releve.variants[0].layers.find(({ id }) => id === 'ring-inst');
  if (!layer) throw new Error('layer attendu');
  return layer;
}

const provenances = (layer: { liaisons: ReadonlyArray<{ champ: string; surcharge?: { id: string }; provenance?: string }> }) =>
  layer.liaisons.map((liaison) => [liaison.surcharge?.id ?? null, liaison.champ, liaison.provenance]);

test('une pièce interne est une pièce interne ; ses liaisons viennent du composant principal, sauf la couleur que l’hôte surcharge', async () => {
  const layer = await layerDeLAnneau();
  assert.equal(layer.sorte, 'piece-interne');
  assert.deepEqual(provenances(layer), [
    [null, 'strokeWeight', 'composant-principal'],
    [null, 'fills', 'instance'],
    ['Iring-inst;point', 'strokeWeight', 'composant-principal'],
    ['Iring-inst;autre-point', 'strokeWeight', 'instance'],
  ]);
});

test('une pièce interne dont le rayon est lié reste une pièce et garde la provenance', async () => {
  const layer = await layerDeLAnneau({ rayon: true });
  assert.equal(layer.sorte, 'piece-interne');
  assert.deepEqual(provenances(layer).filter(([, champ]) => champ === 'cornerRadius'), [[null, 'cornerRadius', 'composant-principal']]);
});

test('une instance dont le composant a ses règles est une dépendance, et ses liaisons marquent leur origine comme celles des autres sortes (D20)', async () => {
  const layer = await layerDeLAnneau({ nom: 'Avatar' }, () => true);
  assert.equal(layer.sorte, 'dependance');
  assert.deepEqual(provenances(layer), [
    [null, 'strokeWeight', 'composant-principal'],
    [null, 'fills', 'instance'],
    ['Iring-inst;point', 'strokeWeight', 'composant-principal'],
    ['Iring-inst;autre-point', 'strokeWeight', 'instance'],
  ]);
});

test('un composant sans préfixe ni règles est un détail', async () => {
  assert.equal((await layerDeLAnneau({ nom: 'Icone' })).sorte, 'detail');
  assert.equal((await layerDeLAnneau({ nom: 'Icone', rayon: true })).sorte, 'detail');
});

test('les règles et les dimensions ne changent pas une pièce préfixée', async () => {
  assert.equal((await layerDeLAnneau({ nom: '.Puce', rayon: true }, () => true)).sorte, 'piece-interne');
});

test('socle et Architect classent les mêmes instances avec le même prédicat', async () => {
  for (const nom of ['.Fourreau', '_Puce', 'Signe', 'Contenu']) {
    for (const regles of [false, true]) {
      const { jeu, instance, port } = anneauDansUnHote({ nom, rayon: true });
      const issue = await lireLeReleve(port, jeu, { reglesTrouvees: () => regles });
      assert.equal(issue.statut, 'lu');
      if (issue.statut !== 'lu') continue;
      const composed = regles ? new Map([[instance.id, { component: nom, figmaLayer: instance.name }]]) : new Map();
      const { faits } = await releverLesFaitsDUnImbrique(instance as unknown as InstanceNode, composed);
      assert.equal(issue.releve.variants[0].layers.find(({ id }) => id === instance.id)?.sorte, sorteDeLImbrique(faits), nom);
    }
  }
});

test('un maître qui ne se lit pas ne donne ni sorte ni provenance', async () => {
  const { jeu, port } = anneauDansUnHote({ maitre: 'perdu' });
  const issue = await lireLeReleve(port, jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const layer = issue.releve.variants[0].layers.find(({ id }) => id === 'ring-inst');
  assert.equal(layer?.sorte, undefined);
  assert.ok(layer?.liaisons.every((liaison) => liaison.provenance === undefined));
});

test('une règle qui ne se lit pas reste une lecture manquée : l’instance garde ses liaisons sans sorte', async () => {
  const { jeu, port } = anneauDansUnHote();
  const issue = await lireLeReleve(port, jeu, { reglesTrouvees: () => { throw new Error('page illisible'); } });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const layer = issue.releve.variants[0].layers.find(({ id }) => id === 'ring-inst');
  assert.equal(layer?.sorte, undefined);
  assert.deepEqual(issue.releve.lecture.manquees, [{ layer: 'ring-inst', champ: 'sorte', motif: 'page illisible' }]);
});

test('un composant principal se lit une fois par demande, quel que soit le nombre de variants qui le posent', async () => {
  const a = atelierDeCalques();
  const lectures = { maitre: 0, point: 0 };
  const point = a.calque('point', 'ELLIPSE', { get boundVariables() { lectures.point += 1; return { strokeWeight: alias('epaisseur') }; } });
  const maitre = a.calque('ring', 'COMPONENT', { name: '.Ring', key: 'cle-ring', remote: false, get boundVariables() { lectures.maitre += 1; return { strokeWeight: alias('epaisseur') }; } }, [point]);
  const variants = [0, 1, 2].map((rang) => {
    a.calque(`Iinst-${rang};point`, 'ELLIPSE', { boundVariables: { strokeWeight: alias('epaisseur') } });
    const instance = a.calque(`inst-${rang}`, 'INSTANCE', {
      absoluteBoundingBox: boite(0, 0, 16, 16),
      boundVariables: { strokeWeight: alias('epaisseur') },
      overrides: [{ id: `Iinst-${rang};point`, overriddenFields: ['boundVariables'] }],
      getMainComponentAsync: async () => maitre,
    });
    return a.calque(`v-${rang}`, 'COMPONENT', { name: `Taille=${rang}`, absoluteBoundingBox: boite(0, 0, 40, 40) }, [instance]);
  });
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Avatar', key: 'cle-avatar', defaultVariant: variants[0] }, variants);
  const { port } = portDeTest([], []);
  // Le relevé d'une pièce et la comparaison de ses liaisons lisent chacun le maître : la mémoire de champs de la demande les réunit, comme dans l'analyse.
  const issue = await lireLeReleve(a.port(port), jeu, { champs: creerMemoireDeChamps() });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.ok(issue.releve.variants.every(({ layers }) => layers[1].liaisons.every((liaison) => liaison.provenance === 'composant-principal')));
  assert.deepEqual(lectures, { maitre: 1, point: 1 });
});

interface WrapperDeTest {
  id: string;
  tailles: string[];
  /** Le maître de l'instance n'est pas un variant d'un jeu. */
  seul?: boolean;
  distant?: boolean;
  /** La lecture des variants du jeu lève. */
  illisible?: boolean;
  /** Ajoute des champs au variant `Medium`, que l'instance a pour maître. */
  champsDuMaitre?: Record<string, unknown>;
  sansDimensionLiee?: boolean;
}

/** Un hôte à deux variants, qui posent chacun une instance de chaque wrapper : son rayon lié en fait un wrapper de dimensions. */
function hoteAvecWrappers(wrappers: WrapperDeTest[]) {
  const a = atelierDeCalques();
  const identifiants = ['rayon'];
  const maitres = wrappers.map((wrapper) => {
    const variants = wrapper.tailles.map((taille) => {
      const identifiant = `gap-${wrapper.id}-${taille}`;
      identifiants.push(identifiant);
      const contenu = a.calque(`${wrapper.id}-${taille}-contenu`, 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), boundVariables: { itemSpacing: alias(identifiant) } });
      return a.calque(`${wrapper.id}-${taille}`, 'COMPONENT', {
        name: `Size=${taille}`, key: `cle-${wrapper.id}-${taille}`, remote: wrapper.distant === true, absoluteBoundingBox: boite(0, 0, 10, 10),
        ...(taille === 'Medium' ? wrapper.champsDuMaitre : {}),
      }, [contenu]);
    });
    const maitre = variants[Math.min(1, variants.length - 1)];
    if (!wrapper.seul) {
      const champs: Record<string, unknown> = {
        name: `.${wrapper.id}`, key: `cle-${wrapper.id}`,
        componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: wrapper.tailles[0], variantOptions: wrapper.tailles } },
      };
      if (wrapper.illisible) Object.defineProperty(champs, 'children', { enumerable: true, get() { throw new Error('jeu illisible'); } });
      a.calque(`jeu-${wrapper.id}`, 'COMPONENT_SET', champs, variants);
    }
    return maitre;
  });
  const variantsDeLHote = ['Repos', 'Survol'].map((etat) => a.calque(`hote-${etat}`, 'COMPONENT', { name: `Etat=${etat}`, absoluteBoundingBox: boite(0, 0, 100, 40) },
    wrappers.map((wrapper, rang) => a.calque(`inst-${wrapper.id}-${etat}`, 'INSTANCE', {
      absoluteBoundingBox: boite(0, 0, 16, 16),
      boundVariables: wrapper.sansDimensionLiee ? {} : { cornerRadius: alias('rayon') },
      getMainComponentAsync: async () => maitres[rang],
    }))));
  const jeu = a.calque('hote', 'COMPONENT_SET', {
    name: 'Button', key: 'cle-button', defaultVariant: variantsDeLHote[0],
    componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos', 'Survol'] } },
  }, variantsDeLHote);
  const { port } = portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], identifiants)],
    identifiants.map((identifiant) => variableFigma(identifiant, 'c', identifiant === 'rayon' ? 'Button/radius' : `Button/Size/${identifiant.split('-').pop()}/gap`, 'FLOAT', { 'c:Valeur': 4 })),
  );
  return { jeu, port: a.port(port) };
}

async function releveAvecWrappers(wrappers: WrapperDeTest[], options: Parameters<typeof lireLeReleve>[2] = {}) {
  const { jeu, port } = hoteAvecWrappers(wrappers);
  const issue = await lireLeReleve(port, jeu, options);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('relevé attendu');
  return issue.releve;
}

const liaisonsDuWrapper = (releve: Awaited<ReturnType<typeof releveAvecWrappers>>, rang = 0) =>
  releve.wrappers?.[rang].variants.map(({ valeurs, liaisons }) => [valeurs.Size, liaisons.map(({ champ, variable }) => `${champ}:${variable.nom}`)]);

test('les dessins internes d’une pièce sans dimension liée restent relevés pour les contrôles C30', async () => {
  const releve = await releveAvecWrappers([{ id: 'fourreau', tailles: ['Small', 'Medium'], sansDimensionLiee: true }]);
  assert.ok(releve.variants.every(({ layers }) => layers[1].sorte === 'piece-interne'));
  assert.deepEqual(liaisonsDuWrapper(releve), [
    ['Small', ['itemSpacing:Button/Size/Small/gap']],
    ['Medium', ['itemSpacing:Button/Size/Medium/gap']],
  ]);
});

test('un wrapper de dimensions posé dans les variants est lu en entier : axes, variants, liaisons des layers', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium', 'Large'] }]);
  assert.equal(releve.wrappers?.length, 1);
  const wrapper = releve.wrappers![0];
  assert.deepEqual([wrapper.id, wrapper.cle, wrapper.nom], ['jeu-sizeWrapper', 'cle-sizeWrapper', '.sizeWrapper']);
  assert.deepEqual(wrapper.proprietes, [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Medium', 'Large'], defaut: 'Small' }]);
  assert.deepEqual(liaisonsDuWrapper(releve), [
    ['Small', ['itemSpacing:Button/Size/Small/gap']],
    ['Medium', ['itemSpacing:Button/Size/Medium/gap']],
    ['Large', ['itemSpacing:Button/Size/Large/gap']],
  ]);
  assert.deepEqual(wrapper.variants.map(({ id }) => id), ['sizeWrapper-Small', 'sizeWrapper-Medium', 'sizeWrapper-Large']);
  assert.equal(releve.variants.length, 2);
  assert.deepEqual(releve.lecture.manquees, []);
});

test('les layers d’un wrapper comptent dans layersLus', async () => {
  const sans = await releveAvecWrappers([]);
  const avec = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium', 'Large'] }]);
  assert.equal(avec.lecture.layersLus - sans.lecture.layersLus, 2 + 6, 'deux instances de plus dans les variants de l’hôte, six layers de wrapper');
});

test('un composant seul sans préfixe reste un détail et ne donne aucune entrée de pièce', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Medium'], seul: true }]);
  assert.equal(releve.wrappers, undefined);
  assert.deepEqual(releve.lecture.manquees, []);
});

test('un wrapper distant se lit comme un wrapper local', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium'], distant: true }]);
  assert.deepEqual(liaisonsDuWrapper(releve)?.map(([taille]) => taille), ['Small', 'Medium']);
});

test('deux wrappers de jeux différents sont lus dans l’ordre de première rencontre, une fois chacun', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium'] }, { id: 'tallWrapper', tailles: ['Tall', 'Medium'] }]);
  assert.deepEqual(releve.wrappers?.map(({ nom }) => nom), ['.sizeWrapper', '.tallWrapper']);
  assert.deepEqual(liaisonsDuWrapper(releve, 1)?.map(([taille]) => taille), ['Tall', 'Medium']);
});

test('une pièce qui dépasse le budget garde le préfixe de ses variants, et le relevé de l’hôte reste entier', async () => {
  const wrappers = [{ id: 'sizeWrapper', tailles: ['Small', 'Medium', 'Large'] }];
  const complet = await releveAvecWrappers(wrappers);
  const hote = complet.lecture.layersLus - 6;
  const serre = await releveAvecWrappers(wrappers, { budgetDeLayers: hote + 5 });
  assert.equal(serre.wrappers?.[0].variants.length, 2);
  assert.equal(serre.lecture.layersLus, hote + 4);
  assert.equal(serre.lecture.layersNonLus, 2);
  assert.deepEqual(serre.lecture.variantsNonLus, ['Size=Large']);
  assert.equal(serre.variants.length, 2);
  assert.deepEqual(serre.lecture.manquees, []);
  const juste = await releveAvecWrappers(wrappers, { budgetDeLayers: hote + 6 });
  assert.equal(juste.wrappers?.length, 1);
  assert.equal(juste.lecture.layersLus, hote + 6);
});

test('un jeu de wrapper dont la lecture lève est retiré avec une lecture manquée ; les autres restent', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium'], illisible: true }, { id: 'tallWrapper', tailles: ['Tall', 'Medium'] }]);
  assert.deepEqual(releve.wrappers?.map(({ nom }) => nom), ['.tallWrapper']);
  assert.deepEqual(releve.lecture.manquees, [{ layer: 'jeu-sizeWrapper', champ: 'wrapper', motif: 'jeu illisible' }]);
  assert.equal(releve.lecture.layersNonLus, 'inconnu');
});

test('un relevé dont l’hôte est coupé compte les variants restants des pièces rencontrées sans les lire', async () => {
  const releve = await releveAvecWrappers([{ id: 'sizeWrapper', tailles: ['Small', 'Medium'] }], { budgetDeLayers: 2 });
  assert.deepEqual(releve.lecture.variantsNonLus, ['Etat=Survol', 'Size=Small', 'Size=Medium']);
  assert.equal(releve.lecture.layersNonLus, 6);
  assert.equal(releve.wrappers, undefined);
  assert.deepEqual(releve.lecture.manquees, []);
});

test('une annulation pendant la lecture d’un wrapper rend « annulé », jamais une lecture manquée', async () => {
  let dansLeWrapper = false;
  const paires = Array.from({ length: 128 }, (_, rang) => `Axe${rang}=${rang}`).join(', ');
  const { jeu, port } = hoteAvecWrappers([{
    id: 'sizeWrapper', tailles: ['Small', 'Medium'],
    champsDuMaitre: { name: paires, get variantProperties() { dansLeWrapper = true; return undefined; } },
  }]);
  let horloge = 0;
  const jeton = { leve: false };
  const issue = await lireLeReleve(port, jeu, {
    jeton,
    cooperation: creerContexteCooperatif({ jeton, horloge: () => (dansLeWrapper ? horloge++ : 0), budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; } }),
  });
  assert.deepEqual(issue, { statut: 'annule' });
  assert.ok(horloge > 0);
});

test('D18 : le relevé range sur le layer les modes qu’il pose, par nom de collection, et rien pour les autres', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', { resolvedVariableModes: { t: 'm1' }, explicitVariableModes: { t: 'm1' } });
  const texte = a.calque('texte', 'TEXT', { resolvedVariableModes: { t: 'm0' }, explicitVariableModes: { t: 'm0' } });
  const libre = a.calque('libre', 'FRAME', { resolvedVariableModes: { t: 'm0' }, explicitVariableModes: {} });
  const jeu = a.calque('variant', 'COMPONENT', { resolvedVariableModes: { t: 'm0' } }, [fond, texte, libre]);
  const collection = { ...collectionFigma('t', 'Thème', [], []), modes: [{ modeId: 'm0', name: 'Light' }, { modeId: 'm1', name: 'Dark' }], defaultModeId: 'm0' };
  const issue = await lireLeReleve(a.port(portDeTest([collection], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.map((layer) => [layer.id, layer.modesExplicites]), [
    ['variant', undefined], ['fond', { Thème: 'Dark' }], ['texte', { Thème: 'Light' }], ['libre', undefined],
  ]);
  assert.deepEqual(issue.releve.variants[0].modesEffectifs, { Thème: 'Light' });
});

test('D18 : deux collections homonymes gardent chacune leur mode, rangé par identifiant', async () => {
  const a = atelierDeCalques();
  const deux = a.calque('deux', 'RECTANGLE', { explicitVariableModes: { c0: 'c0:dark', c1: 'c1:light' } });
  const seul = a.calque('seul', 'RECTANGLE', { explicitVariableModes: { c1: 'c1:dark' } });
  const jeu = a.calque('variant', 'COMPONENT', { resolvedVariableModes: { c0: 'c0:dark', c1: 'c1:light' } }, [deux, seul]);
  const collection = (id: string) => ({
    ...collectionFigma(id, 'Theme', [], []), modes: [{ modeId: `${id}:light`, name: 'Light' }, { modeId: `${id}:dark`, name: 'Dark' }], defaultModeId: `${id}:light`,
  });
  const issue = await lireLeReleve(a.port(portDeTest([collection('c0'), collection('c1')], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const [variant] = issue.releve.variants;
  assert.deepEqual(variant.modesEffectifs, { c0: 'Dark', c1: 'Light' });
  assert.deepEqual(variant.layers.slice(1).map(({ modesExplicites }) => modesExplicites), [{ c0: 'Dark', c1: 'Light' }, { c1: 'Dark' }]);
});

test('D18 : une collection nommée __proto__ garde le mode lu', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', { explicitVariableModes: { t: 'm1' } });
  const jeu = a.calque('variant', 'COMPONENT', { resolvedVariableModes: { t: 'm1' } }, [fond]);
  const collection = { ...collectionFigma('t', '__proto__', [], []), modes: [{ modeId: 'm0', name: 'Light' }, { modeId: 'm1', name: 'Dark' }], defaultModeId: 'm0' };
  const issue = await lireLeReleve(a.port(portDeTest([collection], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(Object.entries(issue.releve.variants[0].modesEffectifs), [['__proto__', 'Dark']]);
  assert.deepEqual(Object.entries(issue.releve.variants[0].layers[1].modesExplicites ?? {}), [['__proto__', 'Dark']]);
});

test('D18 : une lecture des modes explicites qui lève laisse le champ absent et se consigne', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', { get explicitVariableModes() { throw new Error('modes refusés'); } });
  const jeu = a.calque('variant', 'COMPONENT', {}, [fond]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.variants[0].layers[1].modesExplicites, undefined);
  assert.ok(issue.releve.lecture.manquees.some(({ layer, champ }) => layer === 'fond' && champ === 'explicitVariableModes'));
});

test('un dessin interne de pièce garde son constat C30 après extraction', async () => {
  const a = atelierDeCalques({ recherches: true });
  const maitre = a.calque('fourreau', 'COMPONENT', { name: '.Fourreau', key: 'cle-fourreau' });
  const piece = a.calque('piece', 'INSTANCE', {
    name: '.Fourreau', layoutMode: 'HORIZONTAL', getMainComponentAsync: async () => maitre,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    cornerRadius: 6, boundVariables: {},
  });
  const racine = a.calque('hote', 'COMPONENT', {
    name: 'Hote', layoutMode: 'HORIZONTAL',
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    boundVariables: {},
  }, [piece]) as unknown as ComponentNode;
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), racine as unknown as Parameters<typeof lireLeReleve>[1]);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.wrappers?.[0].variants[0].layers?.[0].id, maitre.id);
  const { warnings } = await extractStructure(
    { axes: [], variants: [{ values: {}, component: racine }] }, [], null, racine, new VariableNameResolver(),
  );
  const constats = constatsDuMoteur({ warnings, localisations: localisationsDe(warnings), parties: partiesDe(warnings) });
  assert.ok(constats.some((constat) => constat.code === 'C30' && constat.layers.includes('piece')));
});

test('un getter absoluteBoundingBox qui lève : manquée consignée, relevé partiel conservé', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', {
    fills: [],
    get absoluteBoundingBox(): never { throw new Error('lecture refusée de absoluteBoundingBox'); },
  });
  const racine = a.calque('racine', 'COMPONENT', {
    name: 'Button',
    absoluteBoundingBox: { x: 0, y: 0, width: 120, height: 40 },
  }, [fond]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), racine);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const manquees = issue.releve.lecture.manquees.filter((m) => m.champ === 'dimensions' && m.layer === 'fond');
  assert.equal(manquees.length, 1);
  const layer = issue.releve.variants[0].layers.find((l) => l.id === 'fond');
  assert.ok(layer);
  assert.deepEqual(layer.valeursEnDur.filter((v) => v.champ === 'width' || v.champ === 'height'), []);
});

test('D18 : deux collections homonymes découvertes au variant suivant reprennent par identifiant les modes déjà lus', async () => {
  const a = atelierDeCalques();
  const fond = a.calque('fond', 'RECTANGLE', { explicitVariableModes: { c0: 'c0:dark' } });
  const v0 = a.calque('v0', 'COMPONENT', { resolvedVariableModes: { c0: 'c0:light' } }, [fond]);
  const v1 = a.calque('v1', 'COMPONENT', { resolvedVariableModes: { c1: 'c1:light' } });
  const jeu = a.calque('jeu', 'COMPONENT_SET', {}, [v0, v1]);
  const collection = (id: string) => ({
    ...collectionFigma(id, 'Theme', [], []), modes: [{ modeId: `${id}:light`, name: 'Light' }, { modeId: `${id}:dark`, name: 'Dark' }], defaultModeId: `${id}:light`,
  });
  const issue = await lireLeReleve(a.port(portDeTest([collection('c1'), collection('c0')], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const [r0, r1] = issue.releve.variants;
  assert.deepEqual(r0.modesEffectifs, { c0: 'Light' });
  assert.deepEqual(r1.modesEffectifs, { c1: 'Light' });
  assert.deepEqual(r0.layers.find((l) => l.id === 'fond')?.modesExplicites, { c0: 'Dark' });
});

test('une surcharge de strokeTopWeight sans variable est gardée dans taillesDInstance', async () => {
  const a = atelierDeCalques();
  const interne = a.calque('interne', 'FRAME', {
    name: 'Cadre', strokeWeight: Symbol('mixed'), strokeTopWeight: 3,
    absoluteBoundingBox: boite(0, 0, 100, 20),
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
  });
  const maitre = a.calque('maitre', 'COMPONENT', { name: 'Autre', key: 'autre', componentPropertyDefinitions: {} });
  const instance = a.calque('instance', 'INSTANCE', {
    name: 'Autre', absoluteBoundingBox: boite(0, 0, 100, 20), getMainComponentAsync: async () => maitre,
    overrides: [{ id: 'interne', overriddenFields: ['strokeTopWeight'] }],
  }, [interne]);
  const composant = a.calque('composant', 'COMPONENT', { absoluteBoundingBox: boite(0, 0, 100, 20) }, [instance]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), composant);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const lue = issue.releve.variants[0].layers.find((l) => l.id === 'instance')!;
  assert.deepEqual(lue.taillesDInstance?.map(({ champ, valeur }) => ({ champ, valeur })), [{ champ: 'strokeTopWeight', valeur: 3 }]);
});

test('un refus de resolvedVariableModes est consigné en manquée sans rejeter le relevé', async () => {
  const a = atelierDeCalques();
  const composant = a.calque('composant', 'COMPONENT', {
    absoluteBoundingBox: boite(0, 0, 100, 20),
    get resolvedVariableModes() { throw new Error('modes refusés'); },
  });
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), composant);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.ok(issue.releve.lecture.manquees.some((m) => m.champ === 'resolvedVariableModes' && /modes refusés/.test(m.motif)));
});

test('[RES-01] (architect-releve-018) trois collections dont une porte le nom de l\'identifiant d\'une homonyme gardent chacune leur mode', async () => {
  const a = atelierDeCalques();
  const idA = 'VariableCollectionId:1:1';
  const idB = 'VariableCollectionId:1:2';
  const idC = 'VariableCollectionId:1:3';
  const collection = (id: string, nom: string) => ({
    ...collectionFigma(id, nom, [], []),
    modes: [{ modeId: `${id}:light`, name: 'Light' }, { modeId: `${id}:dark`, name: 'Dark' }],
    defaultModeId: `${id}:light`,
  });
  const effectifs = { [idA]: `${idA}:dark`, [idB]: `${idB}:light`, [idC]: `${idC}:light` };
  const boite = { x: 0, y: 0, width: 10, height: 10 };
  const fond = a.calque('fond', 'RECTANGLE', { absoluteBoundingBox: boite, explicitVariableModes: effectifs });
  const sujet = a.calque('variant', 'COMPONENT', { absoluteBoundingBox: boite, resolvedVariableModes: effectifs }, [fond]);
  const issue = await lireLeReleve(a.port(portDeTest([
    collection(idA, 'Theme'), collection(idB, 'Theme'), collection(idC, idA),
  ], []).port), sujet);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const variant = issue.releve.variants[0];
  assert.equal(Object.keys(variant.modesEffectifs).length, 3, 'trois collections, trois entrées');
  assert.equal(variant.modesEffectifs[idA], 'Dark', 'la collection 1:1 est en Dark');
  assert.equal(variant.layers[1].modesExplicites?.[idA], 'Dark');
});
