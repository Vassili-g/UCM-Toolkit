/**
 * Le parcours de l'empreinte du composant sur des nœuds Figma factices : `BaliseAction` (deux variantes) et sa pièce interne `.anneau`.
 * Chaque propriété de la liste fermée du kit, retouchée seule, change l'empreinte ; chaque exclusion, retouchée seule, ne la change pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CHAMPS_DE_MISE_EN_PAGE_HACHES, CHAMPS_DE_POSITION, CHAMPS_DE_SEGMENT_HACHES, CHAMPS_DE_TAILLE, CHAMPS_OBJETS_DE_LA_FORME, CHAMPS_OBJETS_DE_TOUT_CALQUE,
  CHAMPS_OBJETS_DU_CADRE, CHAMPS_SCALAIRES_DE_LA_FORME, CHAMPS_SCALAIRES_DE_TOUT_CALQUE, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_SCALAIRES_DU_TEXTE,
  empreinteDuComposant,
} from '@ucm-kit/core/protocoles';
import { CHAMPS_DE_MISE_EN_PAGE } from '../src/composant/analyse/acquisition';
import { projeterLeComposant } from '../src/sceau/projectionDuComposant';

type Brut = Record<string, any>;

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const cession = { cederSiBesoin: () => undefined };

const DEFAUTS: Record<string, unknown> = {
  visible: true, opacity: 1, blendMode: 'PASS_THROUGH', isMask: false, rotation: 0, effectStyleId: '',
  layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', layoutAlign: 'INHERIT', layoutGrow: 0, layoutPositioning: 'AUTO',
  minWidth: null, maxWidth: null, minHeight: null, maxHeight: null,
  x: 10, y: 20, width: 24, height: 24,
  layoutMode: 'NONE', layoutWrap: 'NO_WRAP', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN', counterAxisSpacing: null, itemSpacing: 0,
  paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
  cornerRadius: 0, topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0,
  strokeWeight: 1, strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1,
  clipsContent: true, strokeAlign: 'INSIDE',
  characters: 'Valider', textAlignHorizontal: 'LEFT', textAlignVertical: 'CENTER', textAutoResize: 'NONE', textTruncation: 'DISABLED', textStyleId: '',
  strokeCap: 'NONE', strokeJoin: 'MITER', booleanOperation: 'UNION',
  effects: [{ type: 'DROP_SHADOW', radius: 4, color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 2 }, boundVariables: {} }],
  explicitVariableModes: { 'VariableCollectionId:1': 'mode-1' },
  constraints: { horizontal: 'MIN', vertical: 'MIN' },
  dashPattern: [4, 2],
  layoutGrids: [{ pattern: 'GRID', sectionSize: 8, visible: true, boundVariables: {} }],
  vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 10' }],
};

const toutesLesListes = [
  ...CHAMPS_SCALAIRES_DE_TOUT_CALQUE, ...CHAMPS_OBJETS_DE_TOUT_CALQUE, ...CHAMPS_DE_POSITION, ...CHAMPS_DE_TAILLE,
  ...CHAMPS_SCALAIRES_DU_CADRE, ...CHAMPS_OBJETS_DU_CADRE, ...CHAMPS_SCALAIRES_DU_TEXTE, ...CHAMPS_SCALAIRES_DE_LA_FORME, ...CHAMPS_OBJETS_DE_LA_FORME,
];

function proprietes(...listes: readonly (readonly string[])[]): Brut {
  return Object.fromEntries(listes.flat().map((champ) => [champ, structuredClone(DEFAUTS[champ])]));
}

const COMMUNS = [...CHAMPS_SCALAIRES_DE_TOUT_CALQUE, ...CHAMPS_OBJETS_DE_TOUT_CALQUE, ...CHAMPS_DE_POSITION, ...CHAMPS_DE_TAILLE];
const peinture = (r: number, variable?: string): Brut => ({
  type: 'SOLID', color: { r, g: 0.5, b: 0.25 }, opacity: 1, visible: true, blendMode: 'NORMAL',
  ...(variable ? { boundVariables: { color: alias(variable) } } : {}),
});

/** Les champs qu'une lecture a demandés à un nœud factice, pour vérifier ce que le parcours ne lit pas. */
interface Modele {
  [nom: string]: any;
  lus: Set<string>;
  figma: { skipInvisibleInstanceChildren: boolean; getNodeByIdAsync(id: string): Promise<object | null> };
}

function fabrique(prefixe = ''): Modele {
  const lus = new Set<string>();
  const noeuds = new Map<string, Brut>();
  const lusParNoeud = new Map<Brut, Set<string>>();
  let compteur = 0;
  function noeud(brut: Brut, enfants: Brut[] = []): Brut {
    const id = `${prefixe}${++compteur}:${compteur}`;
    const propres = new Set<string>();
    const cible: Brut = { id, ...brut, ...(enfants.length ? { children: enfants } : {}) };
    const proxy: Brut = new Proxy(cible, {
      get(objet, cle, recepteur) {
        if (typeof cle === 'string') { lus.add(cle); propres.add(cle); }
        return Reflect.get(objet, cle, recepteur);
      },
    });
    for (const enfant of enfants) enfant.parent = proxy;
    noeuds.set(id, proxy);
    lusParNoeud.set(proxy, propres);
    return proxy;
  }

  const etiquette = noeud({ type: 'TEXT', name: 'Etiquette', characters: 'interne', fills: [peinture(0.1)] });
  const disque = noeud({ type: 'RECTANGLE', name: 'Disque', fills: [peinture(0.3, 'VariableID:k/7')], visible: true });
  const iconeParDefaut = noeud({ type: 'COMPONENT', name: 'Icone', key: 'K-icone' });

  const cercle = noeud({ type: 'ELLIPSE', name: 'Cercle', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DE_LA_FORME, CHAMPS_OBJETS_DE_LA_FORME), fills: [peinture(0.8)], strokes: [] });
  const anneauVariante = noeud({
    type: 'COMPONENT', name: 'Size=Small', key: 'K-anneau-small', variantProperties: { Size: 'Small' },
    ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE), fills: [], strokes: [],
  }, [cercle]);
  const anneauSet = noeud({
    type: 'COMPONENT_SET', name: '.anneau', key: 'K-anneau', description: 'Anneau', documentationLinks: [],
    componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small'] } },
    defaultVariant: anneauVariante,
  }, [anneauVariante]);

  const libelle = noeud({
    type: 'TEXT', name: 'Libellé', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_TEXTE),
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', textAutoResize: 'WIDTH_AND_HEIGHT',
    componentPropertyReferences: { characters: 'Libellé#12:3' },
    boundVariables: {},
    segments: [{
      start: 0, end: 7, fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14, fontWeight: 400, lineHeight: { unit: 'AUTO' },
      letterSpacing: { unit: 'PERCENT', value: 0 }, textCase: 'ORIGINAL', textDecoration: 'NONE', textStyleId: '',
      fills: [peinture(0.1, 'VariableID:k/9')], boundVariables: {},
    }],
    getStyledTextSegments(champs: string[]) {
      return this.segments.map((segment: Brut) => ({ start: segment.start, end: segment.end, ...Object.fromEntries(champs.map((champ) => [champ, segment[champ]])) }));
    },
    fills: [peinture(0.1)], strokes: [],
  });
  const ancre = noeud({
    type: 'INSTANCE', name: 'Anneau', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE), fills: [], strokes: [],
    componentProperties: {
      'Visible#4:0': { type: 'BOOLEAN', value: true },
      'Icone#4:1': { type: 'INSTANCE_SWAP', value: iconeParDefaut.id },
    },
    getMainComponentAsync: async () => anneauVariante,
  }, [disque, etiquette]);
  ancre.overrides = [{ id: disque.id, overriddenFields: ['fills'] }, { id: ancre.id, overriddenFields: ['paddingLeft'] }];
  ancre.paddingLeft = 6;

  const fond = noeud({
    type: 'RECTANGLE', name: 'Fond', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DE_LA_FORME, CHAMPS_OBJETS_DE_LA_FORME),
    visible: false, layoutPositioning: 'ABSOLUTE', fills: [peinture(0.2, 'VariableID:k/1')], strokes: [peinture(0)],
    boundVariables: {},
  });
  const pastille = noeud({
    type: 'ELLIPSE', name: 'Pastille', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DE_LA_FORME, CHAMPS_OBJETS_DE_LA_FORME),
    fills: [peinture(0.5)], strokes: [], boundVariables: {},
  });
  const cadre = noeud({
    type: 'FRAME', name: 'Cadre', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE),
    fills: [{
      type: 'GRADIENT_LINEAR', gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 }, boundVariables: { color: alias('VariableID:k/4') } }],
      gradientTransform: [[1, 0, 0], [0, 1, 0]],
    }, { type: 'IMAGE', scaleMode: 'FILL', imageHash: 'abc' }],
    strokes: [], boundVariables: {},
  }, [pastille]);
  const trait = noeud({
    type: 'VECTOR', name: 'Trait', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DE_LA_FORME, CHAMPS_OBJETS_DE_LA_FORME), fills: [], strokes: [peinture(0.4)],
  });
  const groupe = noeud({ type: 'GROUP', name: 'Groupe', ...proprietes(COMMUNS) }, [trait]);

  const defaut = noeud({
    type: 'COMPONENT', name: 'State=Default', key: 'K-balise-default', variantProperties: { State: 'Default' },
    description: 'Variante', ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE),
    layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', paddingLeft: 12, itemSpacing: 8,
    fills: [peinture(0.2, 'VariableID:k/1')], strokes: [], boundVariables: { paddingLeft: alias('VariableID:k/3') },
    absoluteTransform: [[1, 0, 0], [0, 1, 0]], absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 40 }, absoluteRenderBounds: null,
    resolvedVariableModes: { c: 'm' },
    getPluginData: () => '', getSharedPluginData: () => '',
  }, [libelle, ancre, fond, cadre, groupe]);
  const survol = noeud({
    type: 'COMPONENT', name: 'State=Hover', key: 'K-balise-hover', variantProperties: { State: 'Hover' },
    ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE), layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG',
    fills: [peinture(0.9, 'VariableID:k/1')], strokes: [],
  });
  const set = noeud({
    type: 'COMPONENT_SET', name: 'BaliseAction', key: 'K-balise', description: 'Une balise', documentationLinks: [{ uri: 'https://exemple.test' }],
    x: 500, y: 700, width: 400, height: 200,
    absoluteTransform: [[1, 0, 500], [0, 1, 700]], absoluteBoundingBox: { x: 500, y: 700, width: 400, height: 200 },
    componentPropertyDefinitions: {
      'Libellé#12:3': { type: 'TEXT', defaultValue: 'Valider' },
      State: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] },
    },
    defaultVariant: defaut,
  }, [defaut, survol]);

  return {
    lus, set, defaut, survol, libelle, ancre, disque, etiquette, fond, cadre, pastille, groupe, trait, cercle, anneauSet, anneauVariante, iconeParDefaut,
    lusDe: (n: Brut) => lusParNoeud.get(n)!,
    figma: { skipInvisibleInstanceChildren: true, getNodeByIdAsync: async (id: string) => noeuds.get(id) ?? null },
  } as Modele;
}

async function empreinte(m: Modele = fabrique(), racine: Brut = m.set): Promise<string> {
  return empreinteDuComposant(await projeterLeComposant(racine, m.figma, cession));
}

/** Une valeur retouchée à un endroit : un nombre de plus, un texte allongé, un booléen inversé, le premier élément d'une liste ou d'un objet. */
function retoucher(valeur: unknown): unknown {
  if (typeof valeur === 'number') return valeur + 3;
  if (typeof valeur === 'string') return `${valeur}Z`;
  if (typeof valeur === 'boolean') return !valeur;
  if (valeur === null || valeur === undefined) return 5;
  if (Array.isArray(valeur)) return valeur.length ? [retoucher(valeur[0]), ...valeur.slice(1)] : [1];
  const [premiere, ...suite] = Object.entries(valeur as Brut);
  return premiere ? Object.fromEntries([[premiere[0], retoucher(premiere[1])], ...suite]) : { ajout: 1 };
}

const bumper = (n: Brut, champ: string) => { n[champ] = retoucher(n[champ]); };

test('la liste des champs de mise en page du kit est celle du socle, et chaque champ listé a une valeur d’essai', () => {
  assert.deepEqual([...CHAMPS_DE_MISE_EN_PAGE_HACHES], [...CHAMPS_DE_MISE_EN_PAGE]);
  assert.deepEqual(toutesLesListes.filter((champ) => !(champ in DEFAUTS)), []);
});

test('(1) deux lectures du même BaliseAction donnent la même empreinte, quels que soient les identifiants des nœuds', async () => {
  const premiere = await empreinte(fabrique());
  assert.match(premiere, /^[a-f0-9]{64}$/);
  assert.equal(await empreinte(fabrique()), premiere);
  assert.equal(await empreinte(fabrique('copie-')), premiere);
});

const retouches: [string, (m: Modele) => void][] = [
  // Tout calque.
  ...[...CHAMPS_SCALAIRES_DE_TOUT_CALQUE, ...CHAMPS_OBJETS_DE_TOUT_CALQUE, ...CHAMPS_DE_POSITION, ...CHAMPS_DE_TAILLE].map((champ): [string, (m: Modele) => void] =>
    [`tout calque, ${champ}`, (m) => bumper(m.pastille, champ)]),
  // Cadre.
  ...[...CHAMPS_SCALAIRES_DU_CADRE, ...CHAMPS_OBJETS_DU_CADRE].map((champ): [string, (m: Modele) => void] => [`cadre, ${champ}`, (m) => bumper(m.cadre, champ)]),
  // Texte.
  ...CHAMPS_SCALAIRES_DU_TEXTE.map((champ): [string, (m: Modele) => void] => [`texte, ${champ}`, (m) => bumper(m.libelle, champ)]),
  ...CHAMPS_DE_SEGMENT_HACHES.map((champ): [string, (m: Modele) => void] => [`segment, ${champ}`, (m) => bumper(m.libelle.segments[0], champ)]),
  ['segment, découpe', (m) => { m.libelle.segments = [{ ...m.libelle.segments[0], end: 3 }, { ...m.libelle.segments[0], start: 3, end: 7, fontSize: 16 }]; }],
  ['segment, liaison de la couleur', (m) => { m.libelle.segments[0].fills[0].boundVariables.color.id = 'VariableID:k/10'; }],
  ['segment, liaison d’une propriété', (m) => { m.libelle.segments[0].boundVariables = { fontSize: alias('VariableID:k/11') }; }],
  // Vecteur, forme.
  ...[...CHAMPS_SCALAIRES_DE_LA_FORME, ...CHAMPS_OBJETS_DE_LA_FORME].map((champ): [string, (m: Modele) => void] => [`forme, ${champ}`, (m) => bumper(m.trait, champ)]),
  ['tracé, données', (m) => { m.trait.vectorPaths = [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 11' }]; }],
  // Le cas de la recette 5.5.
  ['un padding de 0 à 15 sans token', (m) => { m.cadre.paddingLeft = 15; }],
  ['une couleur liée passée en hex brut', (m) => { delete m.fond.fills[0].boundVariables; }],
  ['une couleur liée passée en hex brut, valeur identique', (m) => { m.defaut.fills = [peinture(0.2)]; }],
  ['un token remplacé par un autre', (m) => { m.fond.fills[0].boundVariables.color.id = 'VariableID:k/2'; }],
  ['un scalaire lié devient libre', (m) => { m.defaut.boundVariables = {}; }],
  ['un scalaire lié change de token', (m) => { m.defaut.boundVariables = { paddingLeft: alias('VariableID:k/99') }; }],
  // Peintures.
  ['contour, couleur d’un cran sur 255', (m) => { m.fond.strokes[0].color.r = 1 / 255; }],
  ['contour, opacité', (m) => { m.fond.strokes[0].opacity = 0.5; }],
  ['contour, visibilité', (m) => { m.fond.strokes[0].visible = false; }],
  ['contour, mode de fusion', (m) => { m.fond.strokes[0].blendMode = 'MULTIPLY'; }],
  ['un contour de plus', (m) => { m.fond.strokes.push(peinture(0.7)); }],
  ['un remplissage de moins', (m) => { m.defaut.fills = []; }],
  ['dégradé, position d’un arrêt', (m) => { m.cadre.fills[0].gradientStops[0].position = 0.1; }],
  ['dégradé, couleur d’un arrêt', (m) => { m.cadre.fills[0].gradientStops[0].color.r = 0.5; }],
  ['dégradé, liaison d’un arrêt', (m) => { m.cadre.fills[0].gradientStops[1].boundVariables.color.id = 'VariableID:k/5'; }],
  ['dégradé, transformation', (m) => { m.cadre.fills[0].gradientTransform = [[0, 1, 0], [1, 0, 0]]; }],
  ['image, mode d’échelle', (m) => { m.cadre.fills[1].scaleMode = 'FIT'; }],
  // Nom, structure, jeu.
  ['un calque renommé', (m) => { m.libelle.name = 'Titre'; }],
  ['un calque masqué retouché', (m) => { m.fond.fills = [peinture(0.2, 'VariableID:k/2')]; }],
  ['un calque masqué, visibilité', (m) => { m.fond.visible = true; }],
  ['un texte d’exemple changé', (m) => { m.libelle.characters = 'Confirmer'; }],
  ['le rang de deux calques', (m) => { m.defaut.children = [m.ancre, m.libelle, m.fond, m.cadre, m.groupe]; }],
  ['un calque de plus', (m) => { m.cadre.children = [...m.cadre.children, m.cercle]; }],
  ['une variante renommée', (m) => { m.survol.name = 'State=Pressed'; }],
  ['la propriété de variante d’une variante', (m) => { m.survol.variantProperties = { State: 'Pressed' }; }],
  ['l’ordre des variantes', (m) => { m.set.children = [m.survol, m.defaut]; }],
  ['une variante de moins', (m) => { m.set.children = [m.defaut]; }],
  ['la variante par défaut', (m) => { m.set.defaultVariant = m.survol; }],
  ['le nom du jeu', (m) => { m.set.name = 'BaliseAction2'; }],
  ['la valeur par défaut d’une propriété', (m) => { m.set.componentPropertyDefinitions['Libellé#12:3'].defaultValue = 'Envoyer'; }],
  ['les options d’une propriété de variante', (m) => { m.set.componentPropertyDefinitions.State.variantOptions = ['Default', 'Hover', 'Focus']; }],
  ['le type d’une propriété', (m) => { m.set.componentPropertyDefinitions['Libellé#12:3'].type = 'BOOLEAN'; }],
  ['une propriété de plus', (m) => { m.set.componentPropertyDefinitions.Taille = { type: 'VARIANT', defaultValue: 'M', variantOptions: ['M'] }; }],
  ['une propriété renommée', (m) => {
    m.set.componentPropertyDefinitions = { 'Titre#12:3': m.set.componentPropertyDefinitions['Libellé#12:3'], State: m.set.componentPropertyDefinitions.State };
  }],
  ['la propriété que pilote un texte', (m) => { m.libelle.componentPropertyReferences = { characters: 'Titre#12:3' }; }],
  ['une liaison de variable sur un calque', (m) => { m.pastille.boundVariables = { opacity: alias('VariableID:k/20') }; }],
  // Instances et pièces.
  ['le composant principal d’une instance', (m) => { m.ancre.getMainComponentAsync = async () => m.survol; }],
  ['une propriété de composant de l’instance', (m) => { m.ancre.componentProperties['Visible#4:0'].value = false; }],
  ['la propriété que l’instance échange', (m) => { m.ancre.componentProperties['Icone#4:1'].value = m.anneauVariante.id; }],
  ['une propriété de composant de l’instance renommée', (m) => {
    m.ancre.componentProperties = { 'Montrer#4:0': m.ancre.componentProperties['Visible#4:0'], 'Icone#4:1': m.ancre.componentProperties['Icone#4:1'] };
  }],
  ['un override direct de l’instance', (m) => { m.disque.fills = [{ ...peinture(0.3, 'VariableID:k/7'), opacity: 0.5 }]; }],
  ['un override direct de l’instance, liaison', (m) => { m.disque.fills = [peinture(0.3, 'VariableID:k/8')]; }],
  ['un override sur l’instance elle-même', (m) => { m.ancre.paddingLeft = 7; }],
  ['un override de plus', (m) => { m.ancre.overrides = [...m.ancre.overrides, { id: m.etiquette.id, overriddenFields: ['characters'] }]; }],
  ['une retouche dans la pièce .anneau', (m) => { m.cercle.fills = [peinture(0.81)]; }],
  ['une retouche du jeu de la pièce .anneau', (m) => { m.anneauSet.componentPropertyDefinitions.Size.variantOptions = ['Small', 'Large']; }],
  ['le nom de la pièce .anneau', (m) => { m.anneauSet.name = '.anneau2'; }],
];

test('(2) chaque propriété de la liste, retouchée seule, change l’empreinte', async () => {
  const reference = await empreinte();
  const inchangees: string[] = [];
  for (const [nom, retouche] of retouches) {
    const m = fabrique();
    retouche(m);
    const lue = await empreinte(m);
    if (lue === reference) inchangees.push(nom);
  }
  assert.deepEqual(inchangees, []);
  assert.ok(retouches.length > 100, `${retouches.length} retouches`);
});

const exclusions: [string, (m: Modele) => void][] = [
  ['le déplacement du jeu sur la page', (m) => { m.set.x = 1; m.set.y = 2; m.set.absoluteTransform = [[1, 0, 1], [0, 1, 2]]; m.set.absoluteBoundingBox = { x: 1, y: 2, width: 400, height: 200 }; }],
  ['la taille du jeu', (m) => { m.set.width = 999; m.set.height = 111; }],
  ['la position d’une variante', (m) => { m.defaut.x = 300; m.defaut.y = 400; }],
  ['la taille d’une variante HUG', (m) => { m.defaut.width = 321; m.defaut.height = 123; }],
  ['la taille d’un texte en taille automatique', (m) => { m.libelle.width = 77; m.libelle.height = 33; }],
  ['la position d’un enfant d’auto layout', (m) => { m.libelle.x = 99; m.libelle.y = 98; }],
  ['la position absolue calculée', (m) => { m.defaut.absoluteTransform = [[1, 0, 9], [0, 1, 9]]; m.defaut.absoluteBoundingBox = { x: 9, y: 9, width: 1, height: 1 }; m.defaut.absoluteRenderBounds = { x: 1 }; }],
  ['les modes résolus', (m) => { m.defaut.resolvedVariableModes = { c: 'autre' }; }],
  ['la description et les liens de documentation du jeu', (m) => { m.set.description = 'Autre'; m.set.documentationLinks = [{ uri: 'https://autre.test' }]; }],
  ['la description d’une variante', (m) => { m.defaut.description = 'Autre variante'; }],
  ['la couleur de repli d’un remplissage lié', (m) => { m.defaut.fills[0].color.r = 0.9; m.fond.fills[0].color = { r: 0.9, g: 0.1, b: 0.1 }; }],
  ['la valeur résolue d’un scalaire lié', (m) => { m.defaut.paddingLeft = 40; }],
  ['la couleur de repli d’un arrêt de dégradé lié', (m) => { m.cadre.fills[0].gradientStops[1].color = { r: 0.2, g: 0.2, b: 0.2, a: 1 }; }],
  ['la couleur de repli d’un segment lié', (m) => { m.libelle.segments[0].fills[0].color.r = 0.7; }],
  ['une couleur à 1/1000 de cran', (m) => { m.fond.strokes[0].color.r = 0.0004; }],
  ['un entier lu avec le bruit de Figma', (m) => { m.pastille.cornerRadius = 0.000001; m.pastille.width = 24.0000001; m.defaut.itemSpacing = 7.999999; }],
  ['le suffixe d’une propriété de composant', (m) => {
    m.set.componentPropertyDefinitions = { 'Libellé#99:1': m.set.componentPropertyDefinitions['Libellé#12:3'], State: m.set.componentPropertyDefinitions.State };
    m.libelle.componentPropertyReferences = { characters: 'Libellé#99:1' };
    m.ancre.componentProperties = { 'Visible#8:8': m.ancre.componentProperties['Visible#4:0'], 'Icone#4:1': m.ancre.componentProperties['Icone#4:1'] };
  }],
  ['les identifiants des calques', (m) => { for (const n of [m.defaut, m.libelle, m.fond, m.cadre, m.pastille, m.survol]) n.id = `x-${n.id}`; }],
  ['le contenu intérieur non surchargé de l’instance', (m) => { m.etiquette.characters = 'autre'; m.etiquette.fills = [peinture(0.99)]; }],
  ['le contenu intérieur d’un composant de l’instance, sa description', (m) => { m.anneauVariante.description = 'x'; }],
];

test('(3) chaque exclusion, retouchée seule, ne change pas l’empreinte', async () => {
  const reference = await empreinte();
  const changees: string[] = [];
  for (const [nom, retouche] of exclusions) {
    const m = fabrique();
    retouche(m);
    if (await empreinte(m) !== reference) changees.push(nom);
  }
  assert.deepEqual(changees, []);
});

test('la taille d’un calque fixe compte, celle d’un calque HUG ou FILL non', async () => {
  const reference = await empreinte();
  const m = fabrique();
  m.pastille.width = 99;
  assert.notEqual(await empreinte(m), reference);
  const n = fabrique();
  n.pastille.layoutSizingHorizontal = 'HUG';
  const avant = await empreinte(n);
  n.pastille.width = 12;
  assert.equal(await empreinte(n), avant);
});

test('la position d’un enfant compte hors auto layout et sous ABSOLUTE', async () => {
  const m = fabrique();
  const reference = await empreinte(m);
  m.pastille.x = 55;
  assert.notEqual(await empreinte(m), reference);
  const n = fabrique();
  const absolue = await empreinte(n);
  n.fond.x = 55;
  assert.notEqual(await empreinte(n), absolue);
});

test('(5) un calque masqué retouché change l’empreinte, et le contenu d’une pièce interne aussi', async () => {
  const reference = await empreinte();
  const masque = fabrique();
  assert.equal(masque.fond.visible, false);
  masque.fond.strokes[0].color.g = 0.3;
  assert.notEqual(await empreinte(masque), reference);
  const piece = fabrique();
  piece.cercle.cornerRadius = 8;
  assert.notEqual(await empreinte(piece), reference);
});

test('(5) skipInvisibleInstanceChildren vaut false pendant le parcours et reprend sa valeur, même quand le parcours lève', async () => {
  const m = fabrique();
  const vus: boolean[] = [];
  m.ancre.getMainComponentAsync = async () => { vus.push(m.figma.skipInvisibleInstanceChildren); return m.anneauVariante; };
  await empreinte(m);
  assert.deepEqual([...new Set(vus)], [false]);
  assert.equal(m.figma.skipInvisibleInstanceChildren, true);

  m.figma.skipInvisibleInstanceChildren = false;
  await empreinte(m);
  assert.equal(m.figma.skipInvisibleInstanceChildren, false);

  m.figma.skipInvisibleInstanceChildren = true;
  let appels = 0;
  await assert.rejects(projeterLeComposant(m.set, m.figma, { cederSiBesoin: () => { if (++appels === 4) throw new Error('annulé'); } }), /annulé/);
  assert.equal(m.figma.skipInvisibleInstanceChildren, true);
});

test('le parcours cède la main entre les calques', async () => {
  const m = fabrique();
  let cessions = 0;
  await projeterLeComposant(m.set, m.figma, { cederSiBesoin: () => { cessions++; } });
  assert.ok(cessions >= 10, `${cessions} cessions`);
});

test('le parcours ne lit ni données de plugin, ni description, ni positions de page, ni modes résolus', async () => {
  const m = fabrique();
  await empreinte(m);
  const interdits = ['description', 'documentationLinks', 'absoluteTransform', 'absoluteBoundingBox', 'absoluteRenderBounds', 'resolvedVariableModes',
    'getPluginData', 'getSharedPluginData', 'getPluginDataKeys', 'getSharedPluginDataKeys', 'relaunchData', 'getRelaunchData'];
  assert.deepEqual(interdits.filter((nom) => m.lus.has(nom)), []);
});

test('une instance se projette par son principal, ses propriétés et ses overrides, jamais par son contenu', async () => {
  const m = fabrique();
  const projection = await projeterLeComposant(m.set, m.figma, cession);
  const instance = projection.variantes[0].enfants!.find((enfant) => enfant.type === 'INSTANCE')!;
  assert.equal(instance.instance!.principal, 'K-anneau-small');
  assert.deepEqual(instance.instance!.surcharges.map((surcharge) => surcharge.chemin), ['0:Disque', '']);
  assert.equal(instance.instance!.proprietes['Icone#4:1'].value, 'K-icone');
  assert.equal(instance.enfants, undefined);
  assert.deepEqual([...m.lusDe(m.etiquette)], []);
  assert.deepEqual(Object.keys(projection.pieces!), ['K-anneau']);
  assert.ok(!JSON.stringify(projection).includes(m.disque.id), 'aucun identifiant de nœud dans la projection');
  assert.ok(!JSON.stringify(projection).includes(m.fond.id));
});

test('un composant autonome se projette sans jeu de variantes', async () => {
  const m = fabrique();
  const projection = await projeterLeComposant(m.anneauVariante, m.figma, cession);
  assert.equal(projection.variantes.length, 1);
  assert.equal(projection.variantes[0].nom, 'Size=Small');
  await assert.rejects(projeterLeComposant(m.cadre, m.figma, cession), /component set ou un composant/i);
});

test('la marque visible du sceau, posée à côté du jeu, n’entre pas dans le parcours', async () => {
  const m = fabrique();
  const page = { type: 'PAGE', name: 'Page', children: [] as Brut[] };
  const temoin = { type: 'FRAME', name: 'Pas encore validé pour l’export', fills: [peinture(0.5)], parent: page };
  page.children = [m.set, temoin];
  m.set.parent = page;
  const avec = await empreinte(m);
  temoin.fills = [peinture(0.6)];
  m.set.setRelaunchData = () => undefined;
  assert.equal(await empreinte(m), avec);
  assert.equal(await empreinte(fabrique()), avec);
});

test('mesure : 200 variantes de dix calques', async () => {
  const m = fabrique();
  const variantes: Brut[] = [];
  for (let rang = 0; rang < 200; rang++) {
    const enfants = Array.from({ length: 10 }, (_, calque) => ({
      id: `v${rang}-c${calque}`, type: calque % 3 === 0 ? 'TEXT' : 'RECTANGLE', name: `Calque ${calque}`,
      ...proprietes(COMMUNS, calque % 3 === 0 ? CHAMPS_SCALAIRES_DU_TEXTE : CHAMPS_SCALAIRES_DE_LA_FORME, calque % 3 === 0 ? [] : CHAMPS_OBJETS_DE_LA_FORME),
      fills: [peinture(0.3, 'VariableID:k/1')], strokes: [],
      boundVariables: {}, segments: [{ start: 0, end: 7, fontSize: 14 }],
      getStyledTextSegments(champs: string[]) { return this.segments.map((s: Brut) => ({ start: s.start, end: s.end, ...Object.fromEntries(champs.map((champ) => [champ, s[champ]])) })); },
    }));
    const variante: Brut = {
      id: `v${rang}`, type: 'COMPONENT', name: `State=${rang}`, variantProperties: { State: String(rang) },
      ...proprietes(COMMUNS, CHAMPS_SCALAIRES_DU_CADRE, CHAMPS_OBJETS_DU_CADRE), fills: [], strokes: [], children: enfants,
    };
    for (const enfant of enfants) (enfant as Brut).parent = variante;
    variantes.push(variante);
  }
  const grand: Brut = { id: 'g', type: 'COMPONENT_SET', name: 'Grand', componentPropertyDefinitions: {}, children: variantes };
  const debut = performance.now();
  const projection = await projeterLeComposant(grand, m.figma, cession);
  const parcours = performance.now() - debut;
  const mi = performance.now();
  const hachee = empreinteDuComposant(projection);
  const hachage = performance.now() - mi;
  console.log(`mesure : parcours ${parcours.toFixed(0)} ms, hachage ${hachage.toFixed(0)} ms, ${hachee.slice(0, 8)}`);
  assert.equal(projection.variantes.length, 200);
  assert.ok(parcours + hachage < 30_000);
});
