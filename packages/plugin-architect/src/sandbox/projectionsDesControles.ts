/**
 * Ce que chaque famille de contrôles du kit lit du relevé et du catalogue. La reprise d'une famille compare cette part
 * des données, pas les données entières : une peinture changée ne rejoue pas le nommage.
 *
 * Un gabarit liste des chemins ; `*` désigne tout indice de liste ou toute clé d'objet. Un chemin qui s'arrête garde tout
 * ce qu'il porte dessous. La projection garde la forme de ce qu'elle traverse (longueur des listes, clés des objets
 * énumérés, présence d'un champ), parce que la famille la lit aussi.
 *
 * Le gabarit s'établit sur le code du kit (`packages/kit/src/controles/`) : un champ qu'une branche rare lit y figure
 * même si la fixture ne l'atteint pas. Un champ lu et absent d'un gabarit fait reprendre à tort un résultat périmé ;
 * `tests/projectionsDesControles.test.ts` l'attrape par l'enregistrement des accès et par des perturbations.
 */
import type { CatalogueDeReference, ContexteDHote, ReleveDeComposant } from '@ucm-kit/core/controles';

import type { NiveauDAccessibilite } from '../messages/configuration';

export type Gabarit = readonly string[];

export const FAMILLES_DE_CONTROLES = [
  'controle-nommage', 'controle-mapping', 'controle-couches', 'controle-oublis', 'controle-accessibilite', 'controle-typographie',
  'controle-theme', 'controle-structure',
] as const;

export type NomDeFamille = (typeof FAMILLES_DE_CONTROLES)[number];

/** Les familles que seule une architecture déclarée UCM lance. */
export const FAMILLES_UCM: readonly NomDeFamille[] = ['controle-theme', 'controle-structure'];

/** Ce que le jugement lit en plus du relevé et du catalogue. */
export interface ParametresDesControles {
  readonly niveau: NiveauDAccessibilite;
  /** Le contexte d'hôte d'une pièce interne analysée seule (P41, lot 3.2) : la typographie le lit pour C66 de couleur. */
  readonly hote?: ContexteDHote;
}

/** Les champs `champs` sous `racine`, un chemin chacun. */
const sous = (racine: string, ...champs: string[]): string[] => champs.map((champ) => `${racine}.${champ}`);

const PROPRIETES = sous('releve.proprietes.*', 'nom', 'type', 'valeurs');
/**
 * Les collections et la structure du catalogue : `architecture` change la recherche des tokens du composant (kit, `tokensDuComposant`),
 * et les mots déclarés valent une valeur de variant dans un nom lu librement, dans les deux structures (P55).
 */
const COLLECTIONS = [...sous('catalogue.collections.*', 'cle', 'nom', 'role'), 'catalogue.architecture', 'catalogue.motsDesVariants', 'catalogue.collectionsDuComposant'];
/**
 * Les pièces que `tokensDuComposant` lit en structure UCM (P55, 3.2) : un segment du nom qui nomme une pièce de l'hôte ouvre les valeurs de ses propriétés de
 * variante, soit le nom du jeu, le nom, le type et les valeurs déclarées de chaque propriété, puis les valeurs que les variants de la pièce portent.
 */
const PIECES_LUES = [...sous('releve.wrappers.*', 'nom'), ...sous('releve.wrappers.*.proprietes.*', 'nom', 'type', 'valeurs'), 'releve.wrappers.*.variants.*.valeurs'];
const LAYERS = 'releve.variants.*.layers.*';
/** Les calques que le relevé lit sous les instances (D31) : l'accessibilité en lit les champs, le thème les `id`. */
const SOUS_LES_INSTANCES = 'releve.variants.*.dansInstances.*';
const LIAISONS_DU_LAYER = `${LAYERS}.liaisons.*`;
const LIAISONS_DE_PLAGE = `${LAYERS}.texte.plages.*.liaisons.*`;
const ALIAS = 'valeurs.*.alias';
/** L'opacité d'une couleur composée, lue avec l'alias ou la valeur qu'elle accompagne. */
const OPACITE = 'valeurs.*.opacite';

/** Ce que la mesure de contraste lit d'un layer, de l'hôte ou lu sous une instance ; `estUneIconeJugee` lit les quatre faits de `instanceDe`. */
const CHAMPS_DE_CALQUE_MESURE = [
  'id', 'nom', 'type', 'parent', 'visible', 'opacite', 'blendMode', 'flouArrierePlan', 'strokeWeight', 'dimensions.largeur', 'dimensions.hauteur', 'dimensions.x', 'dimensions.y',
  'rayons', 'rayonsIllisibles', 'modesExplicites', 'peintures', 'instanceDe.nom', 'instanceDe.pilotee', 'instanceDe.dessin', 'instanceDe.visibilitePar',
];
const CHAMPS_DE_PLAGE_MESUREE = ['debut', 'fin', 'fontSize', 'fontWeight', 'peintures'];

/** Les champs lus sur les liaisons d'un layer, puis sur celles de ses plages de texte. */
const liaisons = (duLayer: string[], dePlage: string[]): string[] => [...sous(LIAISONS_DU_LAYER, ...duLayer), ...sous(LIAISONS_DE_PLAGE, ...dePlage)];

/** Ce que les contrôles de structure lisent d'un variant : l'hôte et chaque maître de pièce passent par le même chemin. */
function variantsDeStructure(variant: string): string[] {
  const layers = `${variant}.layers.*`;
  return [
    ...sous(variant, 'id', 'valeurs', 'modesEffectifs'),
    // `liaisonSansEffet` : C86 ne juge pas une épaisseur ou un rayon qui ne dessine rien, que C93 retire.
    ...sous(layers, 'id', 'nom', 'parent', 'modesExplicites', 'dimensions.largeur', 'dimensions.hauteur', 'strokeWeight', 'rayons', 'texte.plages.*.debut', 'texte.plages.*.fin', 'texte.plages.*.fontSize', 'texte.plages.*.fontWeight', 'texte.plages.*.peintures', 'peintures', 'effetVisible', 'decoupe'),
    ...sous(`${variant}.dansInstances.*`, 'id', 'parent', 'modesExplicites', 'liaisons.*.variable.cle', 'texte.plages.*.liaisons.*.variable.cle'),
    `${layers}.texte.plages.*.liaisons.*.variable.cle`,
    ...sous(`${layers}.liaisons.*`, 'champ', 'indice', 'plage', 'porteur', 'provenance', 'illisible', 'surcharge.id', 'surcharge.nom', 'surcharge.peintures', 'surcharge.strokeWeight', 'variable.id', 'variable.cle', 'variable.nom', 'variable.distante', 'variable.collectionCle'),
  ];
}

export const GABARITS: Readonly<Record<NomDeFamille, Gabarit>> = {
  'controle-nommage': [
    'releve.jeu.nom', 'releve.jeu.cle', ...PROPRIETES, ...PIECES_LUES,
    ...sous('releve.variants.*', 'id', 'valeurs'),
    // C63 compare le dossier du thème que l'alias vise au style du token.
    ...COLLECTIONS, ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', ALIAS),
  ],
  // `liaisonARetirer` (C93) lit les peintures, l'effet, la découpe, les lectures manquées et l'état illisible de chaque liaison.
  'controle-mapping': [
    'releve.jeu.nom', ...sous('releve.lecture.manquees.*', 'layer', 'champ'), ...PROPRIETES, ...PIECES_LUES,
    // C15 et C21 jugent la valeur d'une pièce sur l'instance qui la pose : la clé du wrapper retrouve son jeu, `instanceDe.valeurs` donne ses valeurs (`variantDuCalque`).
    'releve.wrappers.*.cle', ...sous(LAYERS, 'instanceDe.cle', 'instanceDe.valeurs'),
    ...sous('releve.variants.*', 'id', 'valeurs'),
    ...sous(LAYERS, 'id', 'nom', 'type', 'parent', 'sorte', 'instanceDe.nom', 'instanceDe.pilotee', 'instanceDe.dessin', 'instanceDe.visibilitePar', 'peintures.*.champ', 'peintures.*.visible', 'peintures.*.opacite', 'peintures.*.opacity', 'effetVisible', 'decoupe'),
    ...sous(LIAISONS_DU_LAYER, 'champ', 'indice', 'plage', 'provenance', 'surcharge', 'illisible', 'variable.cle', 'variable.nom'),
    ...COLLECTIONS, 'catalogue.collections.*.etat', ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'etat', 'scopes', ALIAS, OPACITE),
  ],
  'controle-couches': [
    'releve.jeu.nom', ...sous('releve.lecture.manquees.*', 'layer', 'champ'), ...PROPRIETES, ...PIECES_LUES,
    // Les corrections de C15 et de C25 jugent la valeur d'une pièce sur l'instance qui la pose (`variantDuCalque`).
    'releve.wrappers.*.cle', ...sous(LAYERS, 'instanceDe.cle', 'instanceDe.valeurs'),
    ...sous('releve.variants.*', 'id', 'nom', 'valeurs'),
    // C93 et le tri de C80 : ce que `liaisonSansEffet` lit du dessin du layer (contour, remplissage, effet, découpe) et des peintures non lues.
    ...sous(LAYERS, 'id', 'nom', 'parent', 'sorte', 'instanceDe.nom', 'peintures.*.champ', 'peintures.*.indice', 'peintures.*.visible', 'peintures.*.opacite', 'peintures.*.opacity', 'effetVisible', 'decoupe'),
    // C81 : la plage du texte visé qui répond à celle du modèle (`plageVisee`).
    ...sous(LAYERS, 'texte.plages.*.debut', 'texte.plages.*.fin'),
    ...sous(LIAISONS_DU_LAYER, 'champ', 'indice', 'plage', 'provenance', 'illisible', 'surcharge.id', 'surcharge.nom', 'variable.cle', 'variable.nom'),
    // C20 : le remplaçant d'un alias lit la valeur de la primitive visée et de chaque variable de layout, et les libraries activées pour dire si le token est distant.
    ...COLLECTIONS, ...sous('catalogue.collections.*', 'modes', 'etat', 'lectureEnPartie'), 'catalogue.librariesActives', ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'etat', 'distante', 'valeurs'),
  ],
  'controle-oublis': [
    'releve.jeu.nom', 'releve.jeu.cle', 'releve.lecture.variantsNonLus', 'releve.lecture.layersNonLus', ...PROPRIETES,
    ...sous('releve.variants.*', 'id', 'nom', 'valeurs'),
    ...sous(LAYERS, 'id', 'nom', 'instanceDe.cle'),
    ...liaisons(['variable.cle', 'champ', 'illisible'], ['champ', 'illisible']),
    ...sous('releve.wrappers.*', 'id', 'cle', 'nom', 'expose'),
    ...sous('releve.wrappers.*.proprietes.*', 'nom', 'type', 'valeurs'),
    'releve.wrappers.*.variants.*.valeurs', ...sous('releve.wrappers.*.variants.*.liaisons.*', 'variable.cle', 'champ', 'illisible'),
    // C32 : un token inutilisé d'une library nomme cette library, lue dans les libraries activées ; un mot déclaré décoratif n'est pas demandé (P55).
    ...COLLECTIONS, 'catalogue.motsDecoratifs', 'catalogue.collections.*.etat', 'catalogue.librariesActives', ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'distante'),
  ],
  'controle-accessibilite': [
    // `releve.jeu.nom` : une pièce interne sans hôte établi n'a aucune cible de contraste (P41, lot 2.2).
    'niveau', 'releve.jeu.nom', 'releve.lecture.variantsNonLus', ...sous('releve.lecture.manquees.*', 'layer', 'champ'), ...PROPRIETES,
    ...sous('releve.variants.*', 'id', 'nom', 'valeurs', 'modesEffectifs'),
    ...sous(LAYERS, ...CHAMPS_DE_CALQUE_MESURE),
    ...liaisons(['champ', 'indice', 'surcharge.id', 'surcharge.peintures', 'surcharge.strokeWeight', 'illisible', 'variable.cle', 'variable.nom'], ['champ', 'indice', 'illisible', 'variable.cle', 'variable.nom']),
    ...sous(`${LAYERS}.texte.plages.*`, ...CHAMPS_DE_PLAGE_MESUREE),
    ...sous(SOUS_LES_INSTANCES, ...CHAMPS_DE_CALQUE_MESURE),
    ...sous(`${SOUS_LES_INSTANCES}.liaisons.*`, 'champ', 'indice', 'illisible', 'variable.cle', 'variable.nom'),
    ...sous(`${SOUS_LES_INSTANCES}.texte.plages.*`, ...CHAMPS_DE_PLAGE_MESUREE),
    ...sous(`${SOUS_LES_INSTANCES}.texte.plages.*.liaisons.*`, 'champ', 'indice', 'illisible', 'variable.cle', 'variable.nom'),
    // En structure libre (`catalogue.architecture`), le contraste d'un texte lit tous les modes, celui par défaut d'abord, et ne remplace aucun fond (P46, 5.5 ; P58, 13.2).
    ...sous('catalogue.collections.*', 'cle', 'nom', 'role', 'etat', 'modes', 'modeParDefaut'), ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'etat', 'valeurs'),
    'catalogue.architecture', 'catalogue.fondsDElevation', 'catalogue.fondDeLaPageFigma',
    // La fonction du composant déclarée en structure libre : clic de C52, focus et anneau de C50, valeur désactivée de C53 (P46, 5.15).
    'catalogue.fonctionDuComposant',
  ],
  'controle-typographie': [
    // Le contexte d'hôte : statut, hôte et dossier décident de C66 de couleur d'une pièce.
    'releve.jeu.nom', 'hote.statut', 'hote.hote', 'hote.dossier', ...sous('releve.lecture.manquees.*', 'layer', 'champ'), ...PROPRIETES, ...PIECES_LUES, ...sous('releve.variants.*', 'id', 'nom', 'valeurs'),
    ...sous(LAYERS, 'id', 'nom', 'type', 'parent', 'visible', 'peintures.*.champ', 'peintures.*.visible', 'peintures.*.opacite', 'peintures.*.opacity', 'instanceDe.nom', 'instanceDe.distante', 'instanceDe.pilotee', 'instanceDe.valeurs', 'instanceDe.dessin', 'instanceDe.visibilitePar', 'instanceDe.exposee', 'instanceDe.declareUnEchange', 'texte.style', 'texte.stylesMixtes'),
    ...liaisons(['champ', 'illisible', 'provenance', 'variable.cle', 'variable.nom', 'variable.collection'], ['champ', 'illisible', 'provenance', 'variable.cle', 'variable.nom', 'variable.collection']),
    ...COLLECTIONS, ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'etat'),
  ],
  'controle-theme': [
    // C59 juge sa proposition au niveau de l'analyse (D-T2-3).
    'niveau', 'releve.jeu.nom', 'releve.variants.*.id',
    // La preuve du fond que C59 partage avec C49 mémorise ses fonds par variant, avec les calques lus sous les instances : leur nombre, pas leur contenu.
    `${SOUS_LES_INSTANCES}.*.id`,
    ...sous(LAYERS, 'id', 'nom', 'type', 'sorte', 'parent', 'visible', 'opacite', 'dimensions.x', 'dimensions.y', 'dimensions.largeur', 'dimensions.hauteur', 'rayons', 'rayonsIllisibles', 'blendMode', 'flouArrierePlan', 'modesExplicites', 'instanceDe', 'peintures.*.champ', 'peintures.*.visible', 'peintures.*.opacite', 'peintures.*.opacity', 'peintures.*.indice', 'peintures.*.type', 'peintures.*.couleur', 'peintures.*.blendMode'),
    ...sous(`${LAYERS}.texte.plages.*`, ...CHAMPS_DE_PLAGE_MESUREE),
    ...liaisons(['champ', 'indice', 'plage', 'provenance', 'surcharge', 'illisible', 'variable.cle'], ['champ', 'indice', 'plage', 'provenance', 'surcharge', 'variable.cle']),
    ...COLLECTIONS, 'catalogue.collections.*.etat', 'catalogue.collections.*.modes', ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'etat', ALIAS, OPACITE, 'valeurs.*.valeur'),
  ],
  'controle-structure': [
    'releve.jeu.nom', 'releve.jeu.cle', ...PROPRIETES,
    ...sous('releve.wrappers.*', 'nom'), ...sous('releve.wrappers.*.proprietes.*', 'nom', 'type', 'valeurs'),
    // C86 : les liaisons que chaque layer pose, dans les variants de l'hôte et dans ceux de ses pièces internes (`variantsDuReleve`), et les libraries activées.
    ...variantsDeStructure('releve.variants.*'),
    ...variantsDeStructure('releve.wrappers.*.variants.*'), 'releve.wrappers.*.variants.*.nom',
    ...sous('releve.lecture.manquees.*', 'layer', 'champ'),
    'catalogue.librariesActives', 'catalogue.architecture', 'catalogue.motsDesVariants',
    ...sous('catalogue.collections.*', 'cle', 'nom', 'role', 'etat', 'modes'),
    ...sous('catalogue.variables.*', 'cle', 'nom', 'collection', 'type', 'etat', 'distante', 'valeurs'),
  ],
};

interface Noeud {
  complet: boolean;
  /** `*` est le seul enfant d'un nœud qui l'a. */
  readonly enfants: Map<string, Noeud>;
}

function arbreDe(gabarit: Gabarit): Noeud {
  const racine: Noeud = { complet: false, enfants: new Map() };
  for (const chemin of gabarit) {
    let noeud = racine;
    for (const segment of chemin.split('.')) {
      if (noeud.complet) break;
      let enfant = noeud.enfants.get(segment);
      if (!enfant) {
        const aUneEtoile = noeud.enfants.has('*');
        if (noeud.enfants.size > 0 && (segment === '*') !== aUneEtoile) throw new Error(`Gabarit : « * » et un nom partagent le chemin ${chemin}.`);
        enfant = { complet: false, enfants: new Map() };
        noeud.enfants.set(segment, enfant);
      }
      noeud = enfant;
    }
    noeud.complet = true;
  }
  return racine;
}

const arbres = new Map<Gabarit, Noeud>();

function extraire(valeur: unknown, noeud: Noeud): unknown {
  if (noeud.complet || noeud.enfants.size === 0 || typeof valeur !== 'object' || valeur === null) return valeur;
  const tous = noeud.enfants.get('*');
  if (Array.isArray(valeur)) return tous ? valeur.map((element) => extraire(element, tous)) : valeur;
  const source = valeur as Record<string, unknown>;
  const projetee: Record<string, unknown> = {};
  if (tous) {
    for (const cle of Object.keys(source)) projetee[cle] = extraire(source[cle], tous);
    return projetee;
  }
  for (const [cle, enfant] of noeud.enfants) {
    if (Object.prototype.hasOwnProperty.call(source, cle)) projetee[cle] = extraire(source[cle], enfant);
  }
  return projetee;
}

/** La part de `source` que le gabarit désigne, avec la forme de ce qu'il traverse. Pure : deux sources égales sur le gabarit rendent des valeurs égales. */
export function projeter(source: unknown, gabarit: Gabarit): unknown {
  let arbre = arbres.get(gabarit);
  if (!arbre) {
    arbre = arbreDe(gabarit);
    arbres.set(gabarit, arbre);
  }
  return extraire(source, arbre);
}

function entreesDe(famille: NomDeFamille, releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles): unknown {
  return projeter({ releve, catalogue, niveau: parametres.niveau, hote: parametres.hote }, GABARITS[famille]);
}

export const entreesDeNommage = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-nommage', releve, catalogue, parametres);
export const entreesDeMapping = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-mapping', releve, catalogue, parametres);
export const entreesDeCouches = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-couches', releve, catalogue, parametres);
export const entreesDeOublis = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-oublis', releve, catalogue, parametres);
export const entreesDeAccessibilite = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-accessibilite', releve, catalogue, parametres);
export const entreesDeTypographie = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-typographie', releve, catalogue, parametres);
export const entreesDeTheme = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-theme', releve, catalogue, parametres);
export const entreesDeStructure = (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => entreesDe('controle-structure', releve, catalogue, parametres);

/** Les projections par famille, dans l'ordre de `FAMILLES_DE_CONTROLES`. */
export const PROJECTIONS: Readonly<Record<NomDeFamille, (releve: ReleveDeComposant, catalogue: CatalogueDeReference, parametres: ParametresDesControles) => unknown>> = {
  'controle-nommage': entreesDeNommage,
  'controle-mapping': entreesDeMapping,
  'controle-couches': entreesDeCouches,
  'controle-oublis': entreesDeOublis,
  'controle-accessibilite': entreesDeAccessibilite,
  'controle-typographie': entreesDeTypographie,
  'controle-theme': entreesDeTheme,
  'controle-structure': entreesDeStructure,
};
