/**
 * Fabriques du faux `figma` partagées par les tests qui passent par
 * l'assemblage complet du contrat.
 *
 * `handleExportComponent` applique les lois à chaque contrat produit : un
 * fichier de test qui l'importe y soumet ses scénarios sans rien ajouter.
 */
import exporterLeComposant from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import {
  verifierLaSerialisation,
  verifierLeLecteur,
  verifierLeSchema,
  verifierLesLois,
} from '../lois';
import { verifierLaLocalisationDesDiagnostics } from '../loiDeLocalisation.test';
import { verifierLesPartiesDesDiagnostics } from '../loiDesParties.test';
import { verifierLaParite } from './parite';

/**
 * Les noms de calques du composant que le scénario courant a monté.
 *
 * Relevés depuis le faux `figma`, donc depuis ce que le moteur a réellement
 * parcouru : une liste écrite à la main vieillirait avec les scénarios.
 */
function nomsDeCalquesDuComposant(): Set<string> {
  const noms = new Set<string>();
  const visiter = (node: any): void => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.name === 'string') noms.add(node.name);
    for (const enfant of Array.isArray(node.children) ? node.children : []) visiter(enfant);
  };
  for (const selection of (globalThis as any).figma?.currentPage?.selection ?? []) {
    visiter(selection);
  }
  return noms;
}

/**
 * Chaque contrat que le moteur fabrique ici passe d'abord par les lois de
 * forme et par le banc de parité, avant que le test ne regarde ce qui
 * l'intéresse.
 *
 * C'est le seul endroit du repository où ces lois portent sur du code : le
 * corpus est gelé et ne bouge qu'au réexport, si bien qu'une régression du
 * moteur ne s'y verrait jamais. Ici, elle échoue au scénario qui la produit.
 */
export async function handleExportComponent() {
  const resultat = await exporterLeComposant();
  const contrat = JSON.parse(resultat.content);
  verifierLesLois(contrat, 'sortie du moteur');
  verifierLaLocalisationDesDiagnostics(
    resultat.warnings,
    resultat.localisations,
    resultat.localisationsDeclarees,
    nomsDeCalquesDuComposant(),
    'sortie du moteur',
  );
  verifierLesPartiesDesDiagnostics(resultat.warnings, resultat.parties, 'sortie du moteur');
  verifierLeSchema(contrat, 'sortie du moteur');
  verifierLeLecteur(contrat, 'sortie du moteur');
  verifierLaSerialisation(resultat.content, 'sortie du moteur');
  await verifierLaParite(resultat, 'sortie du moteur');
  return resultat;
}

let compteur = 0;

/** Node Figma minimal, avec le `findAll` récursif de l'API et un parent chaîné. */
export function node(type: string, name: string, children: any[] = [], extra: any = {}): any {
  const self: any = {
    type,
    id: `${name}-${(compteur += 1)}`,
    name,
    visible: true,
    boundVariables: {},
    children,
    ...extra,
  };
  self.findAll = (predicat: (candidat: any) => boolean = () => true) => {
    const trouves: any[] = [];
    const parcourir = (nodes: any[]) => {
      for (const enfant of nodes) {
        if (predicat(enfant)) trouves.push(enfant);
        parcourir(enfant.children ?? []);
      }
    };
    parcourir(children);
    return trouves;
  };
  self.findOne = (predicat: (candidat: any) => boolean) => self.findAll(predicat)[0] ?? null;
  for (const enfant of children) enfant.parent = self;
  return self;
}

/** Le component set dont chaque règle est une instance. */
const setDeRegles = { type: 'COMPONENT_SET', name: '.ruleItem' };

/**
 * Une règle telle que Figma la porte : une instance de `.ruleItem` dont un
 * calque nomme le tag, et dont les autres portent le texte et la cible.
 */
export function regle(tag: string, calques: any[]) {
  return node('INSTANCE', 'Règle', [
    node('FRAME', 'rule-ids', [node('TEXT', tag, [], { characters: tag })]),
    ...calques,
  ], {
    variantProperties: { Type: tag },
    componentProperties: {},
    getMainComponentAsync: async () => ({ name: `Type=${tag}`, parent: setDeRegles }),
  });
}

/**
 * Le conteneur de règles d'un composant : une instance de `.componentRules`
 * dont le calque « component-name » écrit le nom documenté.
 */
export function conteneurDeRegles(nom: string, regles: any[] = []) {
  return node('INSTANCE', '.componentRules', [
    node('FRAME', 'component-name-wrap', [node('TEXT', 'component-name', [], { characters: nom })]),
    ...regles,
  ]);
}

/** Un hôte de quatre layers et deux pièces à trois variants de deux layers, sur une autre page. */
export function monterUnHoteAvecPieces(options: {
  ordre?: readonly string[];
  unSeulVariant?: boolean;
  referencePiece?: number;
  homonymes?: boolean;
  pieceImbriquee?: boolean;
  chargerLaPage?: () => Promise<void>;
  lireLesEnfants?: (nom: string, rang: number, lecture: number) => void;
} = {}) {
  const avant = (globalThis as any).figma;
  const lectures = { collections: 0, variables: 0, nomsDeVariable: 0, noms: 0, maitres: new Map<string, number>(), pages: [] as string[] };
  let chargee = false;
  const pieces = new Map<string, any>();
  const maitres = new Map<string, any[]>();
  for (const nom of options.pieceImbriquee ? ['C', 'B', 'A'] : ['B', 'A']) {
    const variants = ['Un', 'Deux', 'Trois'].map((valeur, rang) => {
      const enfants = nom === 'B' && rang === 2 && options.pieceImbriquee
        ? [node('INSTANCE', 'Interieur', [], { componentProperties: {}, getMainComponentAsync: async () => pieces.get('C').defaultVariant })]
        : [node('FRAME', `Contenu${valeur}`, [], { layoutMode: 'HORIZONTAL' })];
      const variant = node('COMPONENT', `Choix=${valeur}`, enfants, {
        layoutMode: 'HORIZONTAL', variantProperties: { Choix: valeur },
      });
      let lecturesDesEnfants = 0;
      Object.defineProperty(variant, 'children', { get() {
        if (!chargee) throw new Error('page non chargée');
        options.lireLesEnfants?.(nom, rang, ++lecturesDesEnfants);
        return enfants;
      } });
      return variant;
    });
    const jeu = node('COMPONENT_SET', `.${options.homonymes ? 'B' : nom}`, variants, {
      componentPropertyDefinitions: { Choix: { type: 'VARIANT', variantOptions: ['Un', 'Deux', 'Trois'], defaultValue: 'Un' } },
      defaultVariant: variants[options.referencePiece ?? 0],
    });
    const enfants = jeu.children;
    Object.defineProperty(jeu, 'children', { get() { if (!chargee) throw new Error('page non chargée'); return enfants; } });
    pieces.set(nom, jeu);
    maitres.set(nom, variants);
  }
  const ordre = options.ordre ?? ['B', 'B'];
  const occurrences = ordre.map((nom, rang) => {
    const maitre = pieces.get(nom).defaultVariant;
    // Deux occurrences de B visent deux maîtres du même set.
    const cible = rang === 1 && nom === 'B' ? maitres.get(nom)![1] : maitre;
    const instance = node('INSTANCE', `Pose${rang}`, [], { componentProperties: {}, getMainComponentAsync: async () => {
      lectures.maitres.set(instance.id, (lectures.maitres.get(instance.id) ?? 0) + 1);
      return cible;
    } });
    return instance;
  });
  const poses = options.unSeulVariant ? [occurrences] : occurrences.map((pose) => [pose]);
  const variants = poses.map((enfants, rang) => node('COMPONENT', `Version=V${rang}`, enfants, {
    layoutMode: 'HORIZONTAL', variantProperties: { Version: `V${rang}` },
  }));
  const hote = node('COMPONENT_SET', 'Hote', variants, {
    key: 'hote', defaultVariant: variants[0],
    componentPropertyDefinitions: { Version: { type: 'VARIANT', variantOptions: variants.map((_: any, rang: number) => `V${rang}`), defaultValue: 'V0' } },
  });
  const page = node('PAGE', 'Hote', [hote], { selection: [hote] });
  const pageDesPieces = node('PAGE', 'Pieces', [...pieces.values()], { loadAsync: async () => {
    lectures.pages.push('pieces');
    await options.chargerLaPage?.();
    chargee = true;
  } });
  const trouver = pageDesPieces.findAll;
  pageDesPieces.findAllWithCriteria = ({ types }: { types: string[] }) => {
    if (types.includes('TEXT')) lectures.noms += 1;
    return trouver((candidat: any) => types.includes(candidat.type));
  };
  const inutile = node('PAGE', 'Inutile', [], { loadAsync: async () => { lectures.pages.push('inutile'); } });
  const document = node('DOCUMENT', 'Document', [page, pageDesPieces, inutile]);
  (globalThis as any).figma = {
    root: document, currentPage: page, fileKey: 'invente', mixed: Symbol('mixed'),
    variables: {
      getLocalVariableCollectionsAsync: async () => { lectures.collections += 1; return [{ id: 'tokens', name: 'Tokens' }]; },
      getLocalVariablesAsync: async () => { lectures.variables += 1; return [{
        id: 'gap', variableCollectionId: 'tokens', get name() { lectures.nomsDeVariable += 1; return 'sizes/gap'; },
      }]; },
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => null,
    },
    getStyleByIdAsync: async () => null,
    getNodeByIdAsync: async () => null,
  };
  return { hote, pieces, page, lectures, restaurer: () => { (globalThis as any).figma = avant; } };
}
