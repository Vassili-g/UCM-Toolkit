/**
 * Le jugement des couleurs d'une pièce (forme 15.0, §2.7, décision D2 ; F13 à F15, F17, F18).
 *
 * Une pièce se décrit en entier dans le contrat de l'hôte, mais ses couleurs ne sont pas toutes à elle : le maître d'une pièce porte
 * souvent des couleurs d'aperçu (un gris posé pour dessiner), que chaque occurrence repeint. Le jugement porte sur l'adresse d'une
 * peinture : le calque (son chemin publié, et sa position dans ce chemin quand une instance et son contenu en partagent un), le champ
 * (`fills` ou `strokes`) et l'indice dans la pile du champ. Les liaisons, les peintures libres et les couleurs qu'une icône garde de sa
 * dépendance se jugent à la même adresse ; aucune ne se range par instance ni par chemin seul (T2, B2-1, E-1, E-3, E-5, F-T2-1).
 *
 * - réelle : le token est du composant hôte (`estUnTokenDuComposantHote`, dossier des composants désigné) ;
 * - aperçu : le token n'est pas du composant, au moins une occurrence peut montrer la variante, et chacune repeint l'adresse ;
 * - anomalie : tout autre cas. Une anomalie se publie comme une couleur réelle, sans diagnostic : seul Architect la signale (case 8.2,
 *   C87).
 *
 * Le verdict d'une adresse est celui du kit (`verdictDeLaCouleur`) : ce fichier relève les occurrences, leurs variantes atteintes et
 * leurs repeints, et Architect appelle ce même jugement sur l'analyse qu'il retient (`sandbox/analyse.ts`). Il lit le relevé des
 * peintures de chaque feuille (`releveDesPeintures`), jamais la feuille, qui n'ordonne pas les peintures empilées d'un calque.
 *
 * Une occurrence peut montrer une variante quand elle la cite, ou quand elle l'atteint par l'axe d'états de la pièce ou par un axe que
 * son propriétaire expose à ce slot (§2.12, étape 6). Elle repeint une adresse quand sa peinture y diffère de celle de la variante
 * qu'elle cite : la convention d'UCM étend cette valeur imposée à toutes les variantes qu'elle atteint (§2.12, étape 5). Une occurrence
 * qui atteint la variante sans repeindre l'adresse laisse voir la couleur du maître : la variante publie sa couleur (A21). Une adresse
 * dont l'occurrence n'a pas lu le champ en entier reste sans verdict.
 *
 * Une peinture libre (un SOLID visible sans variable) se juge de la même façon : son « token » est la signature de sa couleur
 * (`releveDesPeintures`). Le contrat ne publie jamais une peinture libre (Q1 de P41) : l'aperçu comme l'anomalie y restent absents, et
 * l'Exporter garde son diagnostic de couleur non transmise. Sans dossier désigné (fichier libre, F17), aucun token n'est du composant et
 * une anomalie ne se distingue pas d'une couleur réelle : seul le remplacement compte, et une peinture libre n'y reçoit aucun jugement.
 *
 * Une icône posée garde la couleur de son composant, et une occurrence peut la repeindre. Son verdict (`tenues`) suit la même règle, à
 * l'adresse du calque de l'icône qui porte la peinture, hors de la feuille, de `couleurs` et du contrat. Une couleur que la pièce pose
 * elle-même dans l'icône garde son adresse dans `couleursParAdresse` pour Architect. `couleurs` réunit ces verdicts sous l'instance de
 * l'icône pour la feuille publiée.
 *
 * `assemblageDesPieces.ts` appelle ce jugement.
 */
import { verdictDeLaCouleur, type VerdictDeCouleur } from '@ucm-kit/core/controles';
import { axesAtteignables } from '@ucm-kit/core/lecteurs/navigateur';
import type { ResultatInterne } from '../analyse/resultat';
import type { PublishedNodePaths } from './extractLayout';
import { releveDesPeintures, type PeintureReleveeDUnCalque, type ReleveDesPeintures, type VariantColor, type VariantTokenLeaves } from './extractSlotTokens';
import { idDansLeMaitreDe, type RenvoiDePiece } from './renvoisDesPieces';

type Analyse = ResultatInterne;
type Champ = 'fills' | 'strokes';

export type Verdict = VerdictDeCouleur;

export type OptionsDeJugement = {
  /** Chemin du dossier des composants (`components` dans un fichier UCM). Absent : fichier libre sans dossier désigné. */
  dossierDesComposants?: string;
};

/** Le verdict d'une couleur d'une variante de pièce, à une adresse de peinture. */
export type JugementDUneCouleur = {
  /** Clé de l'entrée de `pieces`. */
  piece: string;
  /** `nodeId` de la variante. */
  variant: string;
  /** Chemin du calque publié qui porte la peinture. */
  chemin: string[];
  champ: Champ;
  /** Nom nu du token, sans accolades. Pour une peinture libre, la signature de sa couleur (`libre:r,g,b@opacité`) ; pour une couleur tenue, l'identifiant Figma de sa variable. */
  token: string;
  /** Une peinture libre, sans variable. */
  enDur?: true;
  /**
   * Rang de la peinture dans `fills` ou `strokes` de son calque. Absent seulement de la vue de publication d'une couleur posée dans une
   * dépendance : cette vue réunit les peintures d'un même token sous l'instance de la dépendance.
   */
  indice?: number;
  verdict: Verdict;
  /** L'identifiant du calque peint dans `couleursParAdresse` et `tenues`, ou de l'instance de dépendance dans la vue de publication `couleurs`. */
  noeuds: string[];
};

export type JugementDesCouleurs = {
  /** Les verdicts pour la publication, réunis par instance, champ et token dans une dépendance. */
  couleurs: JugementDUneCouleur[];
  /** Les mêmes verdicts pour Architect, par calque peint, champ et indice, sans les couleurs héritées rangées dans `tenues`. */
  couleursParAdresse: JugementDUneCouleur[];
  /**
   * Les couleurs qu'une dépendance garde de son composant (une icône posée garde la sienne), jugées à l'adresse du calque de l'icône qui les
   * porte par le même `verdictDeLaCouleur`. Le contrat ne les publie pas, et `couleurs` ne les contient pas : leur `token` est l'identifiant
   * Figma de la variable, que personne ne résout. Un verdict `apercu` dit que chaque occurrence repeint cette peinture.
   */
  tenues: JugementDUneCouleur[];
  /** Les feuilles des variantes de chaque pièce citée, sans les couleurs d'aperçu. Une variante intacte garde sa feuille d'origine. */
  feuilles: Map<ComponentNode, VariantTokenLeaves>;
  /** Les calques dont chaque peinture libre est jugée d'aperçu, `nodeId|champ` : leur perte de couleur non transmise ne se publie pas. */
  apercusEnDur: Set<string>;
  /** Les occurrences de pièce de l'hôte, avec ce que chacune repeint : Architect en tire le contraste de toutes les variantes de la pièce. */
  occurrences: OccurrenceJugee[];
  /**
   * Les calques de chaque variante des pièces citées (`nodeId` de la variante) par adresse de calque (`cleDuCalque`) : un repeint de
   * l'occurrence se relie au calque du maître sans passer par un chemin que plusieurs calques partagent.
   */
  calquesParAdresse: Map<string, Map<string, string[]>>;
  /**
   * Ce qui identifie un calque d'une variante à l'autre, par identifiant : son type et son nom, `racine` pour la racine. Deux
   * calques qui partagent un chemin publié sans partager cette identité ne sont pas le même calque : le chemin suit l'ordre des calques
   * visibles, et une variante qui ajoute ou retire un calque décale ceux qui suivent.
   */
  identitesDesCalques: Map<string, string>;
};

/** Le calque d'une peinture, son champ et son rang dans la pile du champ. `suffixe` sépare les calques qui partagent un chemin publié (voir `suffixesDe`). */
export type EmplacementDePeinture = { chemin: string[]; suffixe: string; champ: Champ; indice: number };

/**
 * Une occurrence de pièce et ce qu'elle repeint (P41, lot 3.4). `signature` est celle de `releveDesPeintures` : `lie:<id de la variable>@opacité`,
 * `libre:r,g,b@opacité`, `type:<type>`, ou `retiree` pour une peinture que l'occurrence a retirée ou masquée. Seules les adresses où la
 * peinture de l'occurrence diffère de celle de la variante qu'elle cite s'y trouvent ; la convention d'UCM les étend à toutes ses `atteintes`.
 */
export type OccurrenceJugee = {
  /** Clé de l'entrée de `pieces`. */
  piece: string;
  /** Identifiant de l'instance posée. */
  instance: string;
  /** `nodeId` de la variante que l'instance cite. */
  variant: string;
  /** Les `nodeId` des variantes que l'occurrence peut montrer, celle qu'elle cite comprise. */
  atteintes: string[];
  repeints: Array<EmplacementDePeinture & { signature: string }>;
  /** Les adresses dont l'occurrence ou le maître n'a pas lu le champ en entier. */
  incertains: EmplacementDePeinture[];
};

/** Une occurrence de pièce, avec le propriétaire qui la pose. */
type Occurrence = { renvoi: RenvoiDePiece; proprietaire: Analyse; cible: Analyse };

/** La clé d'un calque de variante : son chemin publié et sa position dans ce chemin. */
export const cleDuCalque = (chemin: readonly string[], suffixe: string): string => JSON.stringify([chemin, suffixe]);
const cleDuChamp = (chemin: readonly string[], suffixe: string, champ: Champ): string => JSON.stringify([chemin, suffixe, champ]);
const cleDeLAdresse = (chemin: readonly string[], suffixe: string, champ: Champ, indice: number): string => JSON.stringify([chemin, suffixe, champ, indice]);

function adresseDeLaCle(cle: string): EmplacementDePeinture {
  const [chemin, suffixe, champ, indice] = JSON.parse(cle) as [string[], string, Champ, number];
  return { chemin, suffixe, champ, indice };
}

const champDeLAdresse = (cle: string): string => {
  const { chemin, suffixe, champ } = adresseDeLaCle(cle);
  return cleDuChamp(chemin, suffixe, champ);
};

/**
 * La position de chaque calque dans son chemin publié. Une instance et ce qu'elle contient n'ont qu'un chemin : le propriétaire du chemin
 * (le calque le plus court, dont les autres portent l'identifiant en préfixe, `I<id>;<calque>`) a le suffixe vide, et chaque calque qu'il
 * contient a pour suffixe son identifiant dans l'instance. Le suffixe est le même dans le maître d'une variante et dans chaque occurrence,
 * où l'identifiant d'un calque copié vaut `I<instance>;<identifiant dans le maître>`. Un calque qui ne porte pas le propriétaire en préfixe
 * garde son identifiant entier. Il ne se retrouve dans aucune occurrence, donc aucun verdict ne s'y prouve.
 */
export function suffixesDe(chemins: PublishedNodePaths): Map<string, string> {
  const groupes = new Map<string, string[]>();
  for (const [id, chemin] of chemins) {
    const cle = JSON.stringify(chemin);
    groupes.set(cle, [...(groupes.get(cle) ?? []), id]);
  }
  const suffixes = new Map<string, string>();
  for (const ids of groupes.values()) {
    if (ids.length === 1) { suffixes.set(ids[0], ''); continue; }
    const proprietaire = ids.reduce((court, id) => (id.length < court.length ? id : court));
    for (const id of ids) {
      const prefixe = [`${proprietaire};`, `I${proprietaire};`].find((candidat) => id.startsWith(candidat));
      suffixes.set(id, id === proprietaire ? '' : prefixe === undefined ? id : id.slice(prefixe.length));
    }
  }
  return suffixes;
}

/** La peinture qu'une adresse porte dans une feuille : sa signature (`RETIREE` si masquée) et ce que le jugement compare. */
type PeintureDeLAdresse = { signature: string; jeton?: string };

/** L'identité de la racine d'une variante : son nom change d'une variante à l'autre, et la racine est la même d'une variante à l'autre. */
const IDENTITE_DE_LA_RACINE = 'racine';

/** La peinture que l'occurrence a retirée ou masquée : distincte d'un champ qu'elle n'a pas lu. */
const RETIREE = 'retiree';

/**
 * Le calque d'une adresse : son chemin publié et sa position dans ce chemin. Un calque d'une dépendance porte le chemin de l'instance de la
 * dépendance (les chemins publiés ne descendent pas dessous) et la position que le relevé lui a donnée ; les autres, celle que `suffixesDe` leur donne.
 */
function calqueDe(id: string, releve: ReleveDesPeintures, chemins: PublishedNodePaths, suffixes: ReadonlyMap<string, string>): { chemin: string[]; suffixe: string } | undefined {
  const dependance = releve.dependances.get(id);
  const chemin = chemins.get(dependance?.instance ?? id);
  return chemin ? { chemin, suffixe: dependance?.suffixe ?? suffixes.get(id) ?? '' } : undefined;
}

/** Les peintures d'une feuille par adresse, et les champs que la lecture a rendus en entier. */
function pilesDe(releve: ReleveDesPeintures, chemins: PublishedNodePaths, suffixes: ReadonlyMap<string, string>): { piles: Map<string, PeintureDeLAdresse>; lus: Set<string> } {
  const piles = new Map<string, PeintureDeLAdresse>();
  const lus = new Set<string>();
  for (const cle of releve.lus) {
    const separateur = cle.lastIndexOf('|');
    const calque = calqueDe(cle.slice(0, separateur), releve, chemins, suffixes);
    if (calque) lus.add(cleDuChamp(calque.chemin, calque.suffixe, cle.slice(separateur + 1) as Champ));
  }
  for (const { nodeId, champ, indice, visible, signature, jeton } of releve.peintures) {
    const calque = calqueDe(nodeId, releve, chemins, suffixes);
    if (!calque) continue;
    piles.set(cleDeLAdresse(calque.chemin, calque.suffixe, champ, indice), visible ? { signature, ...(jeton === undefined ? {} : { jeton }) } : { signature: RETIREE });
  }
  return { piles, lus };
}

/**
 * Le relevé d'une occurrence réécrit aux identifiants du maître qu'elle cite : la racine de l'instance devient celle du maître, chaque copie
 * `I<instance>;<calque>` devient le calque du maître. Un calque sans correspondant dans le maître (contenu d'un slot) garde son identifiant,
 * que les chemins du maître ne connaissent pas : il ne se range à aucune adresse.
 */
function releveDansLeMaitre(releve: ReleveDesPeintures, instance: string, racineDuMaitre: string): ReleveDesPeintures {
  const versLeMaitre = (id: string): string => (id === instance ? racineDuMaitre : idDansLeMaitreDe(instance, id) ?? id);
  return {
    lus: new Set([...releve.lus].map((cle) => { const separateur = cle.lastIndexOf('|'); return `${versLeMaitre(cle.slice(0, separateur))}${cle.slice(separateur)}`; })),
    peintures: releve.peintures.map((peinture) => ({ ...peinture, nodeId: versLeMaitre(peinture.nodeId) })),
    dependances: new Map([...releve.dependances].map(([id, { instance: porteuse, suffixe }]) => [versLeMaitre(id), { instance: versLeMaitre(porteuse), suffixe }])),
  };
}

/** Les occurrences de pièce de toutes les analyses, avec leur propriétaire : l'analyse du variant qui pose le slot, ou celle de la pièce qui contient le renvoi. */
function occurrencesDe(analyses: readonly Analyse[], hote: Analyse): Occurrence[] {
  const analyseDeLaVariante = new Map<string, Analyse>();
  for (const analyse of analyses) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) analyseDeLaVariante.set(component.id, analyse);
  }
  const occurrences: Occurrence[] = [];
  const ranger = (renvois: readonly RenvoiDePiece[], proprietaire: Analyse) => {
    for (const renvoi of renvois) {
      const cible = analyseDeLaVariante.get(renvoi.variant);
      if (cible && cible !== hote) occurrences.push({ renvoi, proprietaire, cible });
      ranger(renvoi.pieces, cible ?? proprietaire);
    }
  };
  for (const analyse of analyses) {
    for (const renvois of analyse.pourLaPublication.renvoisDesPieces.values()) ranger(renvois, analyse);
  }
  return occurrences;
}

/**
 * Les `nodeId` des variantes de la pièce que cette occurrence peut montrer : celle qu'elle cite, et chaque variante qui ne diffère de
 * la sienne que par un axe atteignable, à une valeur que cet axe prend (§2.12, étape 6).
 */
export function variantesAtteintes(occurrence: Occurrence): Set<string> {
  const { matrix } = occurrence.cible.pourLaPublication;
  const depart = matrix.variants.find(({ component }) => component.id === occurrence.renvoi.variant);
  const atteintes = new Set<string>([occurrence.renvoi.variant]);
  if (!depart) return atteintes;
  const { cible, proprietaire, renvoi } = occurrence;
  // Les axes que le propriétaire expose à ce slot et l'axe d'états : la lecture du point 14 de la validation, une seule.
  const axes = axesAtteignables(
    { props: proprietaire.props },
    { structure: { variantAxes: matrix.axes }, props: cible.props, stateModel: cible.stateModel ?? undefined },
    renvoi.slotPath,
  );
  for (const { component, values } of matrix.variants) {
    const atteignable = matrix.axes.every((axe) => values[axe] === depart.values[axe] || axes.get(axe)?.includes(values[axe]));
    if (atteignable) atteintes.add(component.id);
  }
  return atteintes;
}

type Jugee = {
  occurrence: Occurrence;
  atteintes: ReadonlySet<string>;
  /** Les adresses où la peinture de l'occurrence diffère de celle de la variante citée, avec ce que l'occurrence y pose (token, ou signature sans token). */
  repeints: ReadonlyMap<string, ReadonlySet<string>>;
  /** Les adresses dont l'occurrence ou le maître n'a pas lu le champ : aucun verdict ne se prouve. */
  incertains: ReadonlySet<string>;
  /** Les peintures que l'occurrence pose à une adresse repeinte : la signature, ou `RETIREE`. */
  poses: ReadonlyMap<string, string>;
};

function jugerUneOccurrence(occurrence: Occurrence): Jugee {
  const { renvoi, cible } = occurrence;
  const { matrix, extracted } = cible.pourLaPublication;
  const citee = matrix.variants.find(({ component }) => component.id === renvoi.variant)?.component;
  const repeints = new Map<string, ReadonlySet<string>>();
  const incertains = new Set<string>();
  const poses = new Map<string, string>();
  const feuilleDuMaitre = citee ? extracted.vuesParVariant.get(citee)?.feuille : undefined;
  if (feuilleDuMaitre) {
    const cheminsDuMaitre = extracted.cheminsParVariant.get(citee as ComponentNode) ?? new Map();
    const duMaitre = pilesDe(releveDesPeintures(feuilleDuMaitre), cheminsDuMaitre, suffixesDe(cheminsDuMaitre));
    // L'occurrence se lit aux chemins du maître : le chemin publié d'un calque suit l'ordre des calques visibles de son arbre, donc un calque
    // masqué par l'occurrence décale les chemins de ses frères, et le même chemin désigne alors deux calques.
    const dePose = pilesDe(
      releveDansLeMaitre(releveDesPeintures(renvoi.feuille), renvoi.nodeId, (citee as ComponentNode).id), cheminsDuMaitre, suffixesDe(cheminsDuMaitre),
    );
    for (const cle of new Set([...duMaitre.piles.keys(), ...dePose.piles.keys()])) {
      const champ = champDeLAdresse(cle);
      if (!dePose.lus.has(champ) || !duMaitre.lus.has(champ)) { incertains.add(cle); continue; }
      const pose = dePose.piles.get(cle);
      const signature = pose?.signature ?? RETIREE;
      if ((duMaitre.piles.get(cle)?.signature ?? RETIREE) !== signature) { repeints.set(cle, new Set([pose?.jeton ?? signature])); poses.set(cle, signature); }
    }
  }
  return { occurrence, atteintes: variantesAtteintes(occurrence), repeints, incertains, poses };
}

/** Une peinture du relevé que le jugement peut rendre : visible, avec un token à comparer. */
const estJugeable = (peinture: PeintureReleveeDUnCalque): peinture is PeintureReleveeDUnCalque & { jeton: string } => peinture.visible && peinture.jeton !== undefined;

/** Réunit des verdicts d'un même token sous un calque : aperçu seulement si chacun l'est, anomalie si l'un l'est, réelle sinon. */
const verdictReuni = (verdicts: readonly Verdict[]): Verdict => (verdicts.every((verdict) => verdict === 'apercu') ? 'apercu' : verdicts.includes('anomalie') ? 'anomalie' : 'reelle');

/**
 * Juge les couleurs de chaque pièce que l'hôte pose, sur toutes les variantes de son set, et rend les feuilles sans les couleurs
 * d'aperçu. Une couleur dont le calque n'a pas de chemin publié reste dans la feuille, sans verdict.
 */
export function jugerLesCouleursDesPieces(hote: Analyse, options: OptionsDeJugement = {}): JugementDesCouleurs {
  const { dossierDesComposants } = options;
  const nomDeLHote = hote.pourLaPublication.componentSet.name;
  const analyses = [hote, ...hote.pourLaPublication.pieces.values()];
  const occurrences = occurrencesDe(analyses, hote);
  const parCible = new Map<Analyse, Jugee[]>();
  const cles = new Map<Analyse, string>();
  for (const occurrence of occurrences) {
    parCible.set(occurrence.cible, [...(parCible.get(occurrence.cible) ?? []), jugerUneOccurrence(occurrence)]);
    cles.set(occurrence.cible, occurrence.renvoi.piece);
  }

  const couleurs: JugementDUneCouleur[] = [];
  const couleursParAdresse: JugementDUneCouleur[] = [];
  const tenues: JugementDUneCouleur[] = [];
  const feuilles = new Map<ComponentNode, VariantTokenLeaves>();
  const peintures = new Map<string, { libres: number; apercus: number }>();
  const calquesParAdresse = new Map<string, Map<string, string[]>>();
  const identitesDesCalques = new Map<string, string>();
  for (const [piece, jugees] of parCible) {
    const { matrix, extracted } = piece.pourLaPublication;
    const cle = cles.get(piece) as string;
    for (const { component } of matrix.variants) {
      const feuille = extracted.vuesParVariant.get(component)?.feuille;
      const chemins = extracted.cheminsParVariant.get(component);
      if (!feuille || !chemins) continue;
      const suffixes = suffixesDe(chemins);
      const releve = releveDesPeintures(feuille);
      const calques = new Map<string, string[]>();
      const ranger = (id: string): void => {
        const calque = calqueDe(id, releve, chemins, suffixes);
        if (!calque) return;
        const cleDuLieu = cleDuCalque(calque.chemin, calque.suffixe);
        const ids = calques.get(cleDuLieu) ?? [];
        if (!ids.includes(id)) calques.set(cleDuLieu, [...ids, id]);
      };
      for (const id of chemins.keys()) ranger(id);
      for (const id of releve.dependances.keys()) ranger(id);
      calquesParAdresse.set(component.id, calques);
      const rangees = new Set([...calques.values()].flat());
      identitesDesCalques.set(component.id, IDENTITE_DE_LA_RACINE);
      for (const noeud of component.findAll((candidat) => rangees.has(candidat.id))) identitesDesCalques.set(noeud.id, `${noeud.type}|${noeud.name}`);
      const montrent = jugees.filter(({ atteintes }) => atteintes.has(component.id));
      // Les verdicts de chaque couleur de la feuille, par calque que la feuille désigne, champ et token : un calque garde la couleur
      // tant qu'une de ses peintures la laisse réelle ou en anomalie.
      const verdictsDeLaFeuille = new Map<string, Verdict[]>();
      const dependances = new Map<string, { instance: string; chemin: string[]; champ: Champ; token: string; verdicts: Verdict[] }>();
      for (const peinture of releve.peintures) {
        if (!estJugeable(peinture) || !releve.lus.has(`${peinture.nodeId}|${peinture.champ}`)) continue;
        const calque = calqueDe(peinture.nodeId, releve, chemins, suffixes);
        if (!calque) continue;
        const { nodeId, champ, indice, jeton, libre } = peinture;
        const dependance = releve.dependances.get(nodeId);
        // Un fichier libre n'a pas de dossier : une peinture libre n'y reçoit aucun jugement (F17).
        if (libre && dossierDesComposants === undefined) continue;
        const adresse = cleDeLAdresse(calque.chemin, calque.suffixe, champ, indice);
        // Seule une peinture libre d'un calque du composant compte pour `apercusEnDur` : le diagnostic d'une peinture libre ne vise que ces calques.
        const compte = libre && dependance === undefined ? peintures.get(`${nodeId}|${champ}`) ?? { libres: 0, apercus: 0 } : undefined;
        if (compte) { peintures.set(`${nodeId}|${champ}`, compte); compte.libres += 1; }
        if (montrent.some(({ incertains }) => incertains.has(adresse))) continue;
        const verdict = verdictDeLaCouleur({ token: jeton, hote: nomDeLHote, dossier: dossierDesComposants, emplacement: adresse, affichantes: montrent });
        if (compte && verdict === 'apercu') compte.apercus += 1;
        const rendu = { piece: cle, variant: component.id, chemin: [...calque.chemin], champ, token: jeton, ...(libre ? { enDur: true as const } : {}), indice, verdict, noeuds: [nodeId] };
        if (peinture.heritee) { tenues.push(rendu); continue; }
        couleursParAdresse.push(rendu);
        if (dependance !== undefined) {
          // Une couleur que la pièce pose dans la dépendance : la feuille la publie sous l'instance, et un seul verdict réunit ses peintures.
          const clef = `${dependance.instance}|${champ}|${jeton}`;
          const connu = dependances.get(clef) ?? { instance: dependance.instance, chemin: [...calque.chemin], champ, token: jeton, verdicts: [] };
          connu.verdicts.push(verdict);
          dependances.set(clef, connu);
          verdictsDeLaFeuille.set(clef, [...(verdictsDeLaFeuille.get(clef) ?? []), verdict]);
          continue;
        }
        couleurs.push(rendu);
        if (!libre) verdictsDeLaFeuille.set(`${nodeId}|${champ}|${jeton}`, [...(verdictsDeLaFeuille.get(`${nodeId}|${champ}|${jeton}`) ?? []), verdict]);
      }
      for (const { instance, chemin, champ, token, verdicts } of dependances.values()) {
        couleurs.push({ piece: cle, variant: component.id, chemin, champ, token, verdict: verdictReuni(verdicts), noeuds: [instance] });
      }
      const garder = <T extends VariantColor>(champ: Champ, liste: readonly T[]): T[] => liste.flatMap((couleur) => {
        if (!couleur.nodeIds) return [couleur];
        const gardes = couleur.nodeIds.filter((id) => {
          const verdicts = verdictsDeLaFeuille.get(`${id}|${champ}|${couleur.token}`);
          return verdicts === undefined || verdicts.some((verdict) => verdict !== 'apercu');
        });
        if (gardes.length === couleur.nodeIds.length) return [couleur];
        return gardes.length === 0 ? [] : [{ ...couleur, nodeIds: gardes }];
      });
      const paints = garder('fills', feuille.paints);
      const strokes = garder('strokes', feuille.strokes);
      const intacte = paints.length === feuille.paints.length && strokes.length === feuille.strokes.length
        && paints.every((couleur, rang) => couleur === feuille.paints[rang]) && strokes.every((couleur, rang) => couleur === feuille.strokes[rang]);
      feuilles.set(component, intacte ? feuille : { paints, strokes });
    }
  }
  const apercusEnDur = new Set([...peintures].filter(([, { libres, apercus }]) => libres === apercus).map(([cle]) => cle));
  const occurrencesJugees: OccurrenceJugee[] = [...parCible.values()].flat().map(({ occurrence, atteintes, incertains, poses }) => ({
    piece: occurrence.renvoi.piece, instance: occurrence.renvoi.nodeId, variant: occurrence.renvoi.variant, atteintes: [...atteintes],
    repeints: [...poses].map(([cle, signature]) => ({ ...adresseDeLaCle(cle), signature })),
    incertains: [...incertains].map(adresseDeLaCle),
  }));
  return { couleurs, couleursParAdresse, tenues, feuilles, apercusEnDur, occurrences: occurrencesJugees, calquesParAdresse, identitesDesCalques };
}
