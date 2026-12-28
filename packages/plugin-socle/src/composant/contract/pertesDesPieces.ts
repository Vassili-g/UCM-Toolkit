/**
 * Les pertes du contrat 15.0 d'un hôte à pièces (FORME-CONTRAT-15, §2.11), rangées dans `meta.diagnostics`.
 *
 * Ce fichier est l'autorité du regroupement : une perte de maître (hôte ou pièce) se publie une fois pour une classe de variantes, ou
 * une fois par variante, et aucun autre module ne décide de ce découpage.
 *
 * Trois sources, un seul rangement :
 * - les canaux de messages de chaque propriétaire (`warnings`, `projectionWarnings`, `localisations`, `parties`) : le message dit où
 *   regarder par les nodes qu'il cite, et ce que le contrat perd par `propriete` ; jamais par son texte, sauf pour réunir deux
 *   constats de même phrase au même endroit ;
 * - les pertes que les renvois portent (`pertes` d'un `SLOT` rempli, `pertesDeValeur`, `pertesDePeinture`), qui ne passent par aucun
 *   canal de messages ;
 * - les pertes que seul le contrat assemblé décide : un échange non nommé (F10), une valeur préférée qui désigne une pièce (A04b), et
 *   les deux pertes d'état, que le kit refuse (`refusDesPieces`, point 14) tant qu'elles manquent.
 *
 * Classe d'une perte de maître : le même propriétaire, la même propriété de l'API (ou la même phrase, sans propriété), la même
 * adresse. Une classe qui touche au moins deux variantes, et exactement les variantes du propriétaire dont la vue contient l'adresse
 * (`variantesDeLaPerteRegroupee`, la règle de la validation), se publie une fois, à `variants` ou `pieces.<P>.variants`. Sinon
 * chaque variante porte la sienne, à son chemin.
 *
 * Une pièce que chaque emploi étire dans les deux axes en position absolue (un anneau de focus) tire sa taille de l'hôte : ses deux
 * avertissements de racine sans auto layout (taille sans variable, gap et padding) ne se publient pas (`pieceEtireeParSonHote`).
 *
 * Ce que le moteur ne publie pas : un constat de l'hôte qui ne vise que des calques d'une pièce (la pièce a le sien), le rôle
 * contradictoire d'une couleur d'aperçu (D2), et le constat « un même token peint deux rôles » du relevé de l'hôte, que ce module refait sur
 * les seules couleurs publiées de chaque propriétaire.
 */
import { aplatir, sansI } from './renvoisDesPieces';
import { CODE_APPARIEMENT_AMBIGU, CODE_SELECTION_NON_UNIQUE } from '@ucm-kit/core/format';
import type { ChildStructure, Contract, ContractDiagnostic, ContractProp, ContractVariant, PieceReference } from '@ucm-kit/core/format';
import { pertesDEtatAttendues, variantesDeLaPerteRegroupee } from '@ucm-kit/core/lecteurs/navigateur';
import type { ResultatInterne } from '../analyse/resultat';
import { champDuNoeud } from './porteeDAnalyse';
import { REGISTRE_DES_PERTES } from './unsupportedProperties';
import { fieldLabel } from './nodeBindings';
import { componentOwner } from './composedComponents';
import { estUnePieceInterne } from './imbriques';
import { constatsIdentifiesDuMoteur } from './cleDUnConstatDuMoteur';
import type { PointACorriger } from './localisation';
import { calquesDePublication, phraseDe, pointDe, sujetSansNode } from './localisation';
import type { RenvoiDePiece } from './renvoisDesPieces';

type Analyse = ResultatInterne;

const PERTE = 'UCM_PORTABLE_PROJECTION_WARNING';
const NOTE = 'UCM_EXPORT_NOTICE';

const CODE_CONTENU_DE_PIECE = 'contenu-de-piece';
const CODE_MODE_FORCE = 'mode-force';
const CODE_VALEUR_PREFEREE_INTERNE = 'valeur-preferee-interne';
const CODE_ECHANGE_NON_NOMME = 'echange-non-nomme';

/** Les pertes assemblées que les lecteurs des plugins doivent signaler avant la publication. */
export const CODES_DES_PERTES_DES_PIECES = [
  CODE_SELECTION_NON_UNIQUE, CODE_APPARIEMENT_AMBIGU,
  CODE_CONTENU_DE_PIECE, CODE_MODE_FORCE, CODE_VALEUR_PREFEREE_INTERNE, CODE_ECHANGE_NON_NOMME, PERTE,
] as const;
export type CodeDePerteDePiece = typeof CODES_DES_PERTES_DES_PIECES[number];

const PERTES_DES_PROPRIETES: Readonly<Record<string, CodeDePerteDePiece>> = {
  explicitVariableModes: CODE_MODE_FORCE,
};

export type PointDePerteDePiece = {
  perte: CodeDePerteDePiece;
  phrase: string;
  point: PointACorriger;
  variants: string[];
  layers: string[];
};

// Ces étiquettes restent internes. Le diagnostic publié garde sa forme.
const origineDesPertes = new WeakMap<ContractDiagnostic, { perte: CodeDePerteDePiece; nodes?: string[] }>();
const adressesDesPertes = new WeakMap<ContractDiagnostic, readonly string[]>();
function avecAdresse(diagnostic: ContractDiagnostic, adresse: readonly string[]): ContractDiagnostic {
  adressesDesPertes.set(diagnostic, adresse);
  return diagnostic;
}
function etiqueter(diagnostic: ContractDiagnostic, perte: CodeDePerteDePiece, nodes?: string[]): ContractDiagnostic {
  origineDesPertes.set(diagnostic, { perte, nodes });
  return diagnostic;
}

/** Un propriétaire à relever : l'hôte (`cle` absente) ou une pièce citée. */
export type ProprietaireDePertes = {
  cle?: string;
  analyse: Analyse;
  /** Un token qui peint deux rôles dans ses couleurs publiées, avec la phrase de son constat. */
  conflitsDeRole: readonly { readonly message: string; readonly token: string }[];
};

export type EntreesDesPertes = {
  /** Le contrat assemblé, sans `meta.diagnostics` : les vues servent à décider les classes et les deux pertes d'état. */
  contrat: Contract;
  proprietaires: readonly ProprietaireDePertes[];
  /** Les tokens que le jugement des couleurs tient pour d'aperçu, par clé de pièce. */
  tokensDApercu: ReadonlyMap<string, ReadonlySet<string>>;
  /** Les calques de pièce dont chaque peinture libre est d'aperçu, `nodeId|champ` : leur perte de couleur non transmise ne se publie pas. */
  apercusEnDur: ReadonlySet<string>;
};

/** Un constat de l'hôte ou d'une pièce, avant son rangement. */
type Constat15 = {
  lectureRefusee?: true;
  message: string;
  code: typeof PERTE | typeof NOTE;
  propriete?: string;
  /** Le type d'effet de Figma que la propriété décrit (`NOISE`) : deux effets de types différents ne se regroupent pas. */
  effet?: string;
  /** Où il se lit : le rang de la variante et l'adresse du calque. Vide pour un constat du propriétaire entier. */
  cellules: Array<{ rang: number; slotPath: string[] }>;
  /** L'adresse propre du constat (`props.format`), relative au propriétaire. */
  contractPath?: string;
};

/** Une classe de pertes de maître : les variantes qui portent la même perte à la même adresse. */
type Classe = { propriete?: string; effet?: string; lectureRefusee?: true; message: string; slotPath: string[]; rangs: Set<number> };

const adresseDe = (slotPath: readonly string[]): string => JSON.stringify(slotPath);

/** Ce que le contrat omet d'un contour ou d'un coin, et le geste du designer : aucune de ces propriétés ne se règle par une variable. */
const TEXTES_DE_CONTOUR: Readonly<Record<string, string>> = {
  opacity: 'Le contrat transmet la couleur de ce fill ou stroke à pleine opacité. Remettez son opacité à 100 % si la transparence n’est pas nécessaire, puis réexportez.',
  blendMode: 'Le contrat omet le blend mode de ce fill ou stroke, rendu en normal. Repassez-le en blend mode « Normal » si sa fusion n’est pas nécessaire, puis réexportez.',
  explicitVariableModes: 'Le contrat omet le mode de variables que ce layer impose à son contenu. Retirez le mode de variables imposé s’il n’est pas nécessaire, puis réexportez.',
};

/**
 * Le réglage d'un effet que le contrat n'écrit pas du tout (lot 5.11d), par champ de l'API. Table à part : `opacity` ou `radius`
 * d'un calque ne sont pas ceux d'un effet. Le type de l'effet se dit devant l'adresse ; `type` désigne l'effet lui-même.
 */
const REGLAGES_D_EFFET: Readonly<Record<string, string>> = {
  type: '',
  color: 'sa couleur',
  blendMode: 'son blend mode',
  noiseSize: 'la taille de son grain',
  noiseSizeVector: 'la taille de son grain sur chaque axe',
  density: 'sa densité',
  noiseType: 'son nombre de couleurs (« Mono », « Duo » ou « Multi »)',
  secondaryColor: 'sa seconde couleur',
  opacity: 'son opacité',
  radius: 'son rayon',
  clipToShape: 'sa découpe à la forme du layer',
  lightIntensity: 'l’intensité de sa lumière',
  lightAngle: 'l’angle de sa lumière',
  refraction: 'sa réfraction',
  depth: 'sa profondeur',
  dispersion: 'sa dispersion',
  id: 'le shader qu’il emploie',
  properties: 'les réglages de son shader',
  blurType: 'sa progression',
  startRadius: 'le rayon de départ du flou',
  startOffset: 'le point de départ du flou',
  endOffset: 'le point d’arrivée du flou',
  boundVariables: 'les variables liées à ses réglages',
};

/** La phrase d'un champ d'effet omis : le contrat omet l'effet entier, l'occurrence l'ajoute ou le change. */
function texteDEffet(propriete: string, occurrence: boolean): string {
  const reglage = REGLAGES_D_EFFET[propriete] ?? 'ce réglage';
  if (occurrence) {
    return `Cette instance ajoute ou change cet effet, que le contrat omet${reglage ? ` avec ${reglage}` : ''}. `
      + 'Retirez l’effet de cette instance s’il n’est pas nécessaire, puis réexportez.';
  }
  return `Le contrat omet cet effet${reglage ? `, et avec lui ${reglage}` : ''}. Retirez l’effet s’il n’est pas nécessaire, puis réexportez.`;
}

/** Les phrases par propriété de l'API : ce que le contrat omet à l'adresse nommée. */
function texteDeLaPropriete(propriete: string, calque: string | undefined, effet?: string): string {
  if (effet) return texteDEffet(propriete, calque !== undefined);
  if (propriete === 'strokeWeight') {
    return `${calque ? 'Cette instance change' : 'Le contrat omet'} la largeur du stroke. Reliez-la à une variable, puis réexportez.`;
  }
  return REGISTRE_DES_PERTES[propriete]?.texteDePerte ?? TEXTES_DE_CONTOUR[propriete] ?? `Le contrat omet cette propriété. Reliez-la à une variable, puis réexportez.`;
}

/** La phrase d'une perte qui nomme une propriété de l'API : la propriété, le type d'effet qu'elle décrit s'il y en a un, l'adresse, ce qui manque. */
export function phraseDeLaPropriete(propriete: string, slotPath: readonly string[], occurrence = false, effet?: string, lectureRefusee = false): string {
  const reglage = effet ? `${effet}, ${REGLAGES_D_EFFET[propriete] || 'effet'}` : fieldLabel(propriete);
  if (lectureRefusee) return `${reglage} est illisible au chemin du layer ${adresseDe(slotPath)}. Le contrat ne transmet pas ce réglage. Vérifiez ce réglage dans Figma, puis réexportez.`;
  return `${reglage} n’est pas transmis au chemin du layer ${adresseDe(slotPath)}. ${texteDeLaPropriete(propriete, occurrence ? 'occurrence' : undefined, effet)}`;
}

/** Le nombre de variantes d'une perte regroupée, au singulier près : la validation lit « Dans N variantes. » à la fin. */
const dansN = (nombre: number): string => `Dans ${nombre} variantes.`;

/** Vrai si ce node vit dans le contenu d'une pièce posée : celle-ci en porte la perte. */
function dansUnePieceDe(piecesPosees: readonly string[]): (id: string) => boolean {
  return (id) => {
    const nu = sansI(id);
    return piecesPosees.some((piece) => nu.startsWith(`${piece};`));
  };
}

/** Les enfants de structure de tout le catalogue, de l'hôte comme des pièces, descendants compris. */
function enfantsDuCatalogue(contrat: Contract): ChildStructure[] {
  const enfants: ChildStructure[] = [];
  const parcourir = (liste: readonly ChildStructure[] | undefined) => {
    for (const enfant of liste ?? []) {
      enfants.push(enfant);
      parcourir(enfant.children);
    }
  };
  for (const structure of Object.values(contrat.viewStructures ?? {})) parcourir(structure.children);
  return enfants;
}

/** Vrai si la pièce est posée au moins une fois, et chaque fois en position absolue étirée dans les deux axes : sa taille se déduit de l'hôte. */
function pieceEtireeParSonHote(contrat: Contract, piece: string): boolean {
  const emplois = enfantsDuCatalogue(contrat).filter((enfant) => enfant.piece === piece);
  return emplois.length > 0 && emplois.every((enfant) => enfant.position === 'absolute'
    && enfant.constraints?.horizontal === 'stretch' && enfant.constraints?.vertical === 'stretch');
}


/** Les constats d'un propriétaire, dans l'ordre de ses messages. */
function releverLesConstats(
  proprietaire: ProprietaireDePertes,
  contrat: Contract,
  tokensDApercu: ReadonlySet<string>,
  apercusEnDur: ReadonlySet<string>,
): Constat15[] {
  const { analyse, cle } = proprietaire;
  const { matrix, extracted, composed } = analyse.pourLaPublication;
  const chemins = matrix.variants.map(({ component }) => extracted.cheminsParVariant.get(component));
  const dansUnePiece = dansUnePieceDe([...(composed.piecesInternes?.keys() ?? [])].map(sansI));
  type Cellule = Constat15['cellules'][number];
  let celluleParId: Map<string, Cellule> | undefined;
  // La première variante qui porte un calque donne sa cellule. L'index se construit au premier message qui cite un calque.
  const cellulesDe = (ids: readonly string[]): Constat15['cellules'] => {
    if (ids.length === 0) return [];
    if (!celluleParId) {
      celluleParId = new Map();
      for (const [rang, table] of chemins.entries()) {
        for (const [id, slotPath] of table ?? []) if (!celluleParId.has(id)) celluleParId.set(id, { rang, slotPath });
      }
    }
    return ids.flatMap((id) => celluleParId?.get(id) ?? []);
  };
  const racines = new Set(matrix.variants.map(({ component }) => component.id));
  const constats: Constat15[] = [];
  for (const message of analyse.warnings) {
    const perte = analyse.projectionWarnings.has(message);
    // Une pièce n'a que ses pertes à publier : ses notes d'export sont celles de son propre export.
    if (cle !== undefined && !perte) continue;
    const point = analyse.parties.get(message);
    // Une couleur d'ombre sans variable se publie au chemin de sa couleur dans `effectStyles`, une fois par style (`pertesDesCouleursDOmbre`).
    if (point?.styleDEffetsSansCouleur !== undefined) continue;
    const ids = calquesDePublication(analyse.localisations.get(message) ?? []);
    // Seule la racine d'une variante prend la taille que l'hôte lui donne : un layer intérieur sans auto layout garde son avertissement.
    if (cle !== undefined && point?.sansAutoLayout && ids.length > 0 && ids.every((id) => racines.has(id)) && pieceEtireeParSonHote(contrat, cle)) continue;
    // Les réglages propres à la racine d'une instance de pièce se comparent à sa variante dans le renvoi.
    const instanceDePiece = (id: string): boolean => point?.propriete !== undefined
      && composed.piecesInternes?.has(id) === true;
    const propres = ids.filter((id) => !dansUnePiece(id) && !instanceDePiece(id));
    // Un constat dont tous les calques sont dans une pièce appartient à cette pièce, qui l'a relevé sur son propre dessin.
    if (ids.length > 0 && propres.length === 0) continue;
    if (point?.peintureLibre !== undefined && ids.length > 0 && ids.every((id) => apercusEnDur.has(`${id}|${point.peintureLibre}`))) continue;
    if (point?.conflitDeRole !== undefined) {
      // Le constat sans calque se refait par propriétaire ; celui d'une couleur d'aperçu n'existe pas en 15.0 (D2).
      if (ids.length === 0 || tokensDApercu.has(point.conflitDeRole)) continue;
    }
    // Un effet que le contrat n'écrit pas : une perte par champ de l'API, à l'adresse des calques que le message localise.
    if (perte && point?.effetsOmis && point.effetsOmis.length > 0) {
      for (const { type, proprietes } of point.effetsOmis) {
        for (const propriete of proprietes) constats.push({ message, code: PERTE, propriete, effet: type, cellules: cellulesDe(propres) });
      }
      continue;
    }
    constats.push({
      message,
      code: perte ? PERTE : NOTE,
      ...(point?.propriete ? { propriete: point.propriete } : {}),
      ...(point && 'lectureRefusee' in point && point.lectureRefusee === true ? { lectureRefusee: true } : {}),
      // Une perte de propriété garde son adresse publique même quand sa carte sélectionne une instance.
      cellules: perte && !point?.contractPath?.startsWith('props.') ? cellulesDe(propres) : [],
      ...(point?.contractPath ? { contractPath: point.contractPath } : {}),
    });
  }
  for (const { message } of proprietaire.conflitsDeRole) constats.push({ message, code: PERTE, cellules: [] });
  // Les couleurs posées dans une dépendance que la feuille ne publie pas : une perte par calque de la variante qui les pose.
  for (const [rang, { component }] of matrix.variants.entries()) {
    for (const perte of extracted.vuesParVariant.get(component)?.pertesDePeinture ?? []) {
      const slotPath = chemins[rang]?.get(perte.nodeId);
      constats.push({ message: perte.message, code: PERTE, cellules: slotPath ? [{ rang, slotPath }] : [] });
    }
  }
  return constats;
}

/** Les constats rangés en classes et en constats libres, dans l'ordre de leur première apparition. */
function rangerLesConstats(constats: readonly Constat15[]): Array<Classe | Constat15> {
  const classes = new Map<string, Classe>();
  const ordre: Array<Classe | Constat15> = [];
  for (const constat of constats) {
    if (constat.code === NOTE || constat.cellules.length === 0) {
      ordre.push(constat);
      continue;
    }
    for (const { rang, slotPath } of constat.cellules) {
      const cle = `${constat.propriete ? `p:${constat.propriete}@${constat.effet ?? ''}` : `t:${constat.message}`}|${adresseDe(slotPath)}|${constat.lectureRefusee ?? false}`;
      let classe = classes.get(cle);
      if (!classe) {
        classe = { ...(constat.propriete ? { propriete: constat.propriete } : {}), ...(constat.effet ? { effet: constat.effet } : {}), ...(constat.lectureRefusee ? { lectureRefusee: constat.lectureRefusee } : {}), message: constat.message, slotPath, rangs: new Set() };
        classes.set(cle, classe);
        ordre.push(classe);
      }
      classe.rangs.add(rang);
    }
  }
  return ordre;
}

const estUneClasse = (entree: Classe | Constat15): entree is Classe => 'rangs' in entree;

const perteDe = (message: string, contractPath: string | undefined, plus: Partial<ContractDiagnostic> = {}): ContractDiagnostic => ({
  code: PERTE,
  severity: 'warning',
  message,
  ...(contractPath ? { contractPath } : {}),
  ...plus,
});

/** Les diagnostics d'un propriétaire : l'hôte à `variants`, une pièce à `pieces.<P>.variants`. */
function diagnosticsDuProprietaire(
  proprietaire: ProprietaireDePertes,
  contrat: Contract,
  tokensDApercu: ReadonlySet<string>,
  apercusEnDur: ReadonlySet<string>,
): ContractDiagnostic[] {
  const { cle } = proprietaire;
  const base = cle === undefined ? '' : `pieces.${cle}.`;
  const variants: ContractVariant[] = cle === undefined ? contrat.variants : contrat.pieces?.[cle]?.variants ?? [];
  const diagnostics: ContractDiagnostic[] = [];
  for (const entree of rangerLesConstats(releverLesConstats(proprietaire, contrat, tokensDApercu, apercusEnDur))) {
    if (!estUneClasse(entree)) {
      const propre = entree.contractPath ? `${base}${entree.contractPath}` : cle === undefined ? undefined : `pieces.${cle}`;
      diagnostics.push(entree.code === NOTE
        ? { code: NOTE, severity: 'warning', message: entree.message, ...(propre ? { contractPath: propre } : {}) }
        : perteDe(entree.message, propre, entree.propriete ? { figma: { property: entree.propriete } } : {}));
      continue;
    }
    const identifiants = new Set([...entree.rangs].map((rang) => variants[rang]?.nodeId).filter((id): id is string => id !== undefined));
    const propriete = entree.propriete ? { figma: { property: entree.propriete } } : {};
    const contractPath = `${base}variants`;
    let regroupee = false;
    if (identifiants.size >= 2) {
      const contenantes = variantesDeLaPerteRegroupee(contrat, { contractPath, slotPath: entree.slotPath }).map(({ nodeId }) => nodeId);
      regroupee = contenantes.length === identifiants.size && contenantes.every((id) => identifiants.has(id as string));
    }
    const phrase = entree.propriete ? phraseDeLaPropriete(entree.propriete, entree.slotPath, false, entree.effet, entree.lectureRefusee) : entree.message;
    if (regroupee) {
      diagnostics.push(avecAdresse(perteDe(`${phrase} ${dansN(identifiants.size)}`, contractPath, { slotPath: [...entree.slotPath], ...propriete }), entree.slotPath));
      continue;
    }
    for (const rang of [...entree.rangs].sort((gauche, droite) => gauche - droite)) {
      diagnostics.push(avecAdresse(perteDe(phrase, `${base}variants[${rang}]`, propriete), entree.slotPath));
    }
  }
  return diagnostics;
}

/** Les pertes d'une occurrence publiée, à son chemin. */
function pertesDuRenvoi(
  renvoi: RenvoiDePiece,
  chemin: string,
  contrat: Contract,
  citee: Analyse | undefined,
): ContractDiagnostic[] {
  const diagnostics: ContractDiagnostic[] = [];
  for (const perte of renvoi.pertes) diagnostics.push(etiqueter(perteDe(perte.message, chemin), CODE_CONTENU_DE_PIECE, [perte.nodeId]));
  for (const perte of renvoi.pertesDeValeur) {
    const phrase = perte.message ?? phraseDeLaPropriete(perte.propriete, perte.slotPath ?? [], true, perte.effet, perte.lectureRefusee);
    diagnostics.push(etiqueter(perteDe(phrase, chemin, { figma: { property: perte.propriete } }), PERTES_DES_PROPRIETES[perte.propriete] ?? PERTE, [perte.nodeId]));
  }
  // Une couleur que la variante citée pose déjà de la même façon n'est pas une valeur de l'occurrence.
  const heritees = new Set((citee?.pourLaPublication.matrix.variants ?? [])
    .filter(({ component }) => component.id === renvoi.variant)
    .flatMap(({ component }) => citee?.pourLaPublication.extracted.vuesParVariant.get(component)?.pertesDePeinture ?? [])
    .map(({ message }) => message));
  for (const perte of renvoi.pertesDePeinture) if (!heritees.has(perte.message)) diagnostics.push(perteDe(perte.message, chemin));
  // Un échange que l'export ne sait pas nommer manque à `values` : une perte du renvoi l'excuse (F10, point 6 du §2.13).
  const api = Object.entries(contrat.pieces?.[renvoi.piece]?.props ?? {}).filter(([, prop]) => prop.type === 'instance-swap');
  for (const [cle] of api) {
    if (renvoi.values && Object.prototype.hasOwnProperty.call(renvoi.values, cle)) continue;
    const point = pointDe(sujetSansNode('Layer', renvoi.instance.name, 'nom-publie'), {
      famille: 'imbriques',
      manque: `l’échange « ${cle} » de cette instance ne se nomme pas.`,
      impact: 'Le contrat ne dit pas quel composant elle montre.',
      action: 'Rétablissez le composant principal de l’instance, puis réexportez.',
    });
    diagnostics.push(etiqueter(perteDe(phraseDe(point), chemin, { figma: { property: 'mainComponent' } }), CODE_ECHANGE_NON_NOMME, [renvoi.nodeId]));
  }
  return diagnostics;
}

/** Les pertes de toutes les occurrences : chaque renvoi du contrat, à son chemin, relié à son relevé par l'identifiant de l'instance. */
function pertesDesRenvois(
  contrat: Contract,
  proprietaires: readonly ProprietaireDePertes[],
): ContractDiagnostic[] {
  const analyseDeLaVariante = new Map<string, Analyse>();
  const releves = new Map<string, RenvoiDePiece>();
  for (const { analyse } of proprietaires) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) analyseDeLaVariante.set(component.id, analyse);
    for (const renvoi of aplatir([...analyse.pourLaPublication.renvoisDesPieces.values()].flat())) {
      if (!releves.has(renvoi.nodeId)) releves.set(renvoi.nodeId, renvoi);
    }
  }
  const diagnostics: ContractDiagnostic[] = [];
  const parcourir = (renvois: readonly PieceReference[] | undefined, chemin: string) => {
    for (const [rang, publie] of (renvois ?? []).entries()) {
      const cheminDuRenvoi = `${chemin}.pieces[${rang}]`;
      const releve = releves.get(publie.nodeId);
      if (releve) diagnostics.push(...pertesDuRenvoi(releve, cheminDuRenvoi, contrat, analyseDeLaVariante.get(releve.variant)));
      parcourir(publie.pieces, cheminDuRenvoi);
    }
  };
  for (const { cle } of proprietaires) {
    const base = cle === undefined ? '' : `pieces.${cle}.`;
    for (const [rang, variant] of (cle === undefined ? contrat.variants : contrat.pieces?.[cle]?.variants ?? []).entries()) {
      parcourir(variant.pieces, `${base}variants[${rang}]`);
    }
  }
  return diagnostics;
}

/**
 * Les pièces internes que l'analyse a lues, par clé de composant : la première rencontrée garde son nom. L'index se construit une fois
 * par contrat, car un échange d'icône déclare des milliers de valeurs préférées et chaque maître relu coûte un appel à Figma.
 */
function piecesInternesParCle(analyses: readonly Analyse[]): ReadonlyMap<string, string> {
  const pieces = new Map<string, string>();
  const vus = new Set<ComponentNode>();
  for (const { pourLaPublication } of analyses) {
    for (const maitre of pourLaPublication.mainByInstanceId.values()) {
      if (vus.has(maitre)) continue;
      vus.add(maitre);
      const proprietaire = componentOwner(maitre);
      if (!proprietaire) continue;
      try {
        const cle = champDuNoeud<string>(proprietaire, 'key');
        const nom = champDuNoeud<string>(proprietaire, 'name');
        if (!pieces.has(cle) && estUnePieceInterne(nom)) pieces.set(cle, nom);
      } catch { /* un maître illisible ne nomme aucune pièce */ }
    }
  }
  return pieces;
}

/** Une perte par échange exposé dont une valeur préférée désigne une pièce : le contrat ne dit pas ce qu'elle rend (A04b). */
function pertesDesValeursPreferees(contrat: Contract, proprietaires: readonly ProprietaireDePertes[]): ContractDiagnostic[] {
  const pieces = piecesInternesParCle(proprietaires.map(({ analyse }) => analyse));
  const diagnostics: ContractDiagnostic[] = [];
  for (const { cle } of proprietaires) {
    const props: Record<string, ContractProp> = (cle === undefined ? contrat.props : contrat.pieces?.[cle]?.props) ?? {};
    for (const [nom, prop] of Object.entries(props)) {
      if (prop.type !== 'instance-swap') continue;
      // La perte va où le code choisit la valeur : une propriété de l'hôte, ou une propriété exposée. Une propriété propre à une
      // pièce n'atteint le code que par son exposition, qui reçoit la perte.
      if (cle !== undefined && (prop as { source?: unknown }).source === undefined) continue;
      // Deux valeurs préférées peuvent désigner la même pièce, par deux de ses variantes : une perte par pièce.
      const nommees = new Set<string>();
      for (const preferee of prop.preferredValues ?? []) {
        // Une pièce que rien ne pose manque à l'index : le nom résolu dans la valeur la désigne.
        const piece = pieces.get(preferee.key)
          ?? (preferee.name !== undefined && estUnePieceInterne(preferee.name) ? preferee.name : undefined);
        if (!piece || nommees.has(piece)) continue;
        nommees.add(piece);
        const point = pointDe(`Propriété de composant « ${nom} »`, {
          famille: 'proprietes',
          manque: `sa valeur préférée « ${piece} » est un composant interne.`,
          impact: 'Le contrat ne dit pas ce que ce composant interne rend quand le code la choisit.',
          action: 'Retirez cette valeur préférée si le code ne doit pas la choisir, puis réexportez.',
        });
        diagnostics.push(etiqueter(perteDe(phraseDe(point), `${cle === undefined ? '' : `pieces.${cle}.`}props.${nom}`), CODE_VALEUR_PREFEREE_INTERNE));
      }
    }
  }
  return diagnostics;
}

/** Les pertes d'état attendues par le kit, sans diagnostics fictifs ni seconde règle dans le moteur. */
function pertesDEtat(contrat: Contract, renvois: ReadonlyMap<string, RenvoiDePiece>): ContractDiagnostic[] {
  const pertes: ContractDiagnostic[] = [];
  for (const { code, chemin } of pertesDEtatAttendues(contrat)) {
    const nom = renvois.get(chemin)?.instance.name ?? chemin;
    if (code === CODE_SELECTION_NON_UNIQUE) {
      pertes.push({
        code: CODE_SELECTION_NON_UNIQUE,
        severity: 'warning',
        message: phraseDe(pointDe(sujetSansNode('Layer', nom, 'nom-publie'), {
          famille: 'proprietes',
          manque: 'une combinaison de ses propriétés de variante n’a aucune variante, ou en a plusieurs.',
          impact: 'Le contrat ne dit pas quelle variante ce composant interne montre pour cette combinaison.',
          action: 'Donnez une seule variante à chaque combinaison dans le composant interne, puis réexportez.',
        })),
        contractPath: chemin,
      });
    }
    if (code === CODE_APPARIEMENT_AMBIGU) {
      pertes.push({
        code: CODE_APPARIEMENT_AMBIGU,
        severity: 'warning',
        message: phraseDe(pointDe(sujetSansNode('Layer', nom, 'nom-publie'), {
          famille: 'imbriques',
          manque: 'cette instance change un layer dont un frère porte le même nom.',
          impact: 'Le contrat ne dit pas lequel des deux layers reçoit la valeur dans les autres variantes.',
          action: 'Donnez un nom distinct à chaque layer frère, puis réexportez.',
        })),
        contractPath: chemin,
      });
    }
  }
  return pertes;
}

/** Les chemins des renvois du contrat, reliés à leur relevé : le nom de l'instance qu'un message d'état cite. */
function renvoisParChemin(contrat: Contract, proprietaires: readonly ProprietaireDePertes[]): Map<string, RenvoiDePiece> {
  const releves = new Map<string, RenvoiDePiece>();
  for (const { analyse } of proprietaires) {
    for (const renvoi of aplatir([...analyse.pourLaPublication.renvoisDesPieces.values()].flat())) if (!releves.has(renvoi.nodeId)) releves.set(renvoi.nodeId, renvoi);
  }
  const chemins = new Map<string, RenvoiDePiece>();
  const parcourir = (renvois: readonly PieceReference[] | undefined, chemin: string) => {
    for (const [rang, publie] of (renvois ?? []).entries()) {
      const cheminDuRenvoi = `${chemin}.pieces[${rang}]`;
      const releve = releves.get(publie.nodeId);
      if (releve) chemins.set(cheminDuRenvoi, releve);
      parcourir(publie.pieces, cheminDuRenvoi);
    }
  };
  for (const { cle } of proprietaires) {
    const base = cle === undefined ? '' : `pieces.${cle}.`;
    for (const [rang, variant] of (cle === undefined ? contrat.variants : contrat.pieces?.[cle]?.variants ?? []).entries()) parcourir(variant.pieces, `${base}variants[${rang}]`);
  }
  return chemins;
}

/**
 * Une perte par style d'effets dont une ombre n'a pas de couleur liée, au chemin de cette couleur dans `effectStyles`, que la variante
 * qui l'emploie soit posée ou non (§2.14). Le style se retrouve par son nom Figma dans le catalogue assemblé : un style que le contrat ne
 * publie pas n'a pas de couleur à perdre. Le message est celui du premier propriétaire qui l'a relevé ; un style que l'hôte et une pièce
 * emploient ne se dit qu'une fois.
 */
function pertesDesCouleursDOmbre(contrat: Contract, proprietaires: readonly ProprietaireDePertes[]): ContractDiagnostic[] {
  const messages = new Map<string, string>();
  for (const { analyse } of proprietaires) {
    for (const message of analyse.warnings) {
      const nom = analyse.parties.get(message)?.styleDEffetsSansCouleur;
      if (nom !== undefined && analyse.projectionWarnings.has(message) && !messages.has(nom)) messages.set(nom, message);
    }
  }
  const diagnostics: ContractDiagnostic[] = [];
  for (const [cle, definition] of Object.entries(contrat.effectStyles ?? {})) {
    const message = messages.get(definition.figmaName);
    if (message === undefined) continue;
    const rang = definition.effects.findIndex((effet) => (effet.type === 'drop-shadow' || effet.type === 'inner-shadow') && effet.color === undefined);
    if (rang < 0) continue;
    diagnostics.push(perteDe(message, `effectStyles.${cle}.effects[${rang}].color`, { figma: { property: 'effects' } }));
  }
  return diagnostics;
}

/**
 * Tous les diagnostics du contrat 15.0 : ceux de l'hôte, puis ceux de chaque pièce, des occurrences, des échanges exposés et de l'état
 * des sélections. `partiel` dit que `meta.coverage.portable` vaut `partial` : une perte au moins, une note d'export ne compte pas.
 */
export function pertesDuContrat(entrees: EntreesDesPertes): { diagnostics: ContractDiagnostic[]; partiel: boolean; points: PointDePerteDePiece[] } {
  const { contrat, proprietaires, tokensDApercu, apercusEnDur } = entrees;
  const diagnostics: ContractDiagnostic[] = [];
  for (const proprietaire of proprietaires) {
    diagnostics.push(...diagnosticsDuProprietaire(proprietaire, contrat, tokensDApercu.get(proprietaire.cle ?? '') ?? new Set(), apercusEnDur));
  }
  diagnostics.push(...pertesDesCouleursDOmbre(contrat, proprietaires));
  diagnostics.push(...pertesDesRenvois(contrat, proprietaires));
  diagnostics.push(...pertesDesValeursPreferees(contrat, proprietaires));
  diagnostics.push(...pertesDEtat(contrat, renvoisParChemin(contrat, proprietaires)));
  return { diagnostics, partiel: diagnostics.some(({ code }) => code !== NOTE), points: pointsDesPertes(diagnostics, entrees) };
}

/**
 * Localise les pertes déjà calculées. Les contrôles dédiés du moteur gardent leur constat. Un token qui peint deux rôles dans une pièce n'a
 * son constat que dans l'analyse de la pièce, qu'aucune carte ne montre : sa perte en donne une par pièce, et aucune quand l'hôte dit déjà
 * ce conflit, car le même geste corrige toutes ses occurrences.
 */
function pointsDesPertes(diagnostics: readonly ContractDiagnostic[], entrees: EntreesDesPertes): PointDePerteDePiece[] {
  const { contrat, proprietaires } = entrees;
  const renvois = renvoisParChemin(contrat, proprietaires);
  const existants = new Map(proprietaires.map(({ analyse }) => [analyse, new Map(constatsIdentifiesDuMoteur(analyse).map((entree) => [entree.phrase, entree]))]));
  const points: PointDePerteDePiece[] = [];
  const deLHote = existants.get(proprietaires.find(({ cle }) => cle === undefined)?.analyse as Analyse);
  const conflitsDits = new Set([...(deLHote?.values() ?? [])].flatMap(({ point }) => point?.conflitDeRole ?? []));
  const parAdresse = new Map<ReadonlyMap<string, readonly string[]>, Map<string, string[]>>();
  const calquesALAdresse = (table: ReadonlyMap<string, readonly string[]>, adresse: string): readonly string[] => {
    let index = parAdresse.get(table);
    if (!index) {
      index = new Map();
      for (const [id, chemin] of table) {
        const cle = JSON.stringify(chemin);
        const calques = index.get(cle);
        if (calques) calques.push(id);
        else index.set(cle, [id]);
      }
      parAdresse.set(table, index);
    }
    return index.get(adresse) ?? [];
  };
  for (const diagnostic of diagnostics) {
    if (diagnostic.code === NOTE) continue;
    const chemin = diagnostic.contractPath ?? '';
    const proprietaire = proprietaires.find(({ cle }) => cle ? chemin === `pieces.${cle}` || chemin.startsWith(`pieces.${cle}.`) : !chemin.startsWith('pieces.'));
    if (!proprietaire) continue;
    const { analyse } = proprietaire;
    const origine = origineDesPertes.get(diagnostic);
    const perte: CodeDePerteDePiece = diagnostic.code === CODE_SELECTION_NON_UNIQUE || diagnostic.code === CODE_APPARIEMENT_AMBIGU
      ? diagnostic.code : origine?.perte ?? PERTES_DES_PROPRIETES[diagnostic.figma?.property ?? ''] ?? PERTE;
    const existant = existants.get(analyse)?.get(diagnostic.message);
    const token = proprietaire.cle === undefined ? undefined
      : existant?.point?.conflitDeRole ?? proprietaire.conflitsDeRole.find(({ message }) => message === diagnostic.message)?.token;
    if (token === undefined) {
      if (existant && existant.code !== 'C42' && perte !== CODE_MODE_FORCE) continue;
    } else {
      if (conflitsDits.has(token) || conflitsDits.has(`${proprietaire.cle}|${token}`)) continue;
      conflitsDits.add(`${proprietaire.cle}|${token}`);
    }
    const renvoi = renvois.get(chemin);
    // Les pertes propres à l’hôte gardent leurs points. Ce raccord couvre les pièces, leurs occurrences et leurs choix d’échange.
    if (proprietaire.cle === undefined && !renvoi && !origine && perte === PERTE) continue;
    const nodes = origine?.nodes ?? (renvoi ? [renvoi.nodeId] : [...(analyse.localisations.get(diagnostic.message) ?? [])]);
    const variants: string[] = [];
    const adresseDeLaPerte = diagnostic.slotPath ?? adressesDesPertes.get(diagnostic);
    const cleDAdresse = adresseDeLaPerte ? JSON.stringify(adresseDeLaPerte) : null;
    const base = proprietaire.cle ? `pieces.${proprietaire.cle}.` : '';
    const rang = /^variants\[(\d+)\]/.exec(chemin.slice(base.length));
    for (const [index, { component }] of analyse.pourLaPublication.matrix.variants.entries()) {
      const table = analyse.pourLaPublication.extracted.cheminsParVariant.get(component);
      const aLAdresse = cleDAdresse !== null && table ? calquesALAdresse(table, cleDAdresse) : [];
      // Une perte regroupée ne touche que les variantes dont la vue contient son adresse (FORMAT.md §2.11).
      if (rang ? index !== Number(rang[1]) : aLAdresse.length === 0 && !nodes.some((id) => id === component.id || table?.has(id))) continue;
      variants.push(component.id);
      nodes.push(...aLAdresse);
    }
    if (perte === CODE_VALEUR_PREFEREE_INTERNE) {
      nodes.push(analyse.pourLaPublication.componentSet.id);
      variants.push(...analyse.pourLaPublication.matrix.variants.map(({ component }) => component.id));
    }
    const point = existant?.point ?? {
      titre: diagnostic.message, impact: '', action: '', famille: 'non-exportes' as const,
      ...(diagnostic.figma?.property ? { propriete: diagnostic.figma.property } : {}),
    };
    points.push({ perte, phrase: diagnostic.message, point, variants: [...new Set(variants)], layers: [...new Set(nodes.filter((id) => !variants.includes(id)))] });
  }
  return points;
}
