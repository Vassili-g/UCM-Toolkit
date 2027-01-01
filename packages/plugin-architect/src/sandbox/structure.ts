/**
 * Le domaine `structure` : le mode Tokens lit les scopes et les alias de mode des variables du fichier ouvert, sans composant, et
 * écrit les corrections que l'on coche.
 *
 * `lire-structure` rend `structure` : les constats de `controlerLeCatalogue` et de `controlerLIntegriteUcm` du kit sur le
 * catalogue du fichier, et les corrections que ces constats portent. Le Worker de l'interface mène les deux contrôles
 * (`nomenclature/controlesDistants.ts`), le sandbox les mène lui-même quand le Worker manque ou ne répond pas, avec les mêmes constats
 * dans le même ordre. L'envoi part dès que les réglages sont lus et le sandbox reste libre pendant l'attente : une lecture plus
 * récente qui commence entre-temps répond seule, la plus ancienne ne touche ni aux corrections retenues ni à la lecture gardée. C82 ne propose une création que si le fichier a choisi son
 * écriture dans Nomenclature, et n'omet que les rôles que le fichier n'ignore pas. Un constat ignoré par son identifiant n'est pas
 * rendu, ni sa correction ; une proposition retirée garde le constat sans correction. Hors UCM, la lecture ne rend que les constats des
 * styles (C95, C96) et les genres de C63 qui jugent un fait physique du fichier (`controlerLesGenresPhysiques`), sans correction, et les alias que les règles de la Configuration
 * attendent (`alias-attendu`, une correction par mode à valeur saisie) ; le sandbox lit le catalogue, les styles et les choix rangés, et le Worker
 * de l'interface juge le tout (`nomenclature/controlesHorsUcm.ts`), le sandbox le faisant lui-même quand le Worker manque, avec les mêmes constats dans le même ordre ;
 * la réponse à la question d'un alias ou d'un champ de style hors du groupe des autres reste dans le sandbox, et la réponse qui garde la
 * variable liée range le constat comme Garder ;
 * quand la lecture échoue, les listes sont vides. Le sandbox retient ces corrections, par identifiant : `appliquer-structure` n'écrit que celles-là
 * (`ecriture/structure.ts`), une opération à la fois, analyse comprise (une demande reçue pendant ce temps saute tout en
 * `occupe`). Le lot écrit, `structure-appliquee` part (avec les noms des variables créées que l'Historique ne pourra pas annuler), les corrections retenues sont oubliées et l'analyse d'un composant
 * éventuelle est périmée.
 *
 * Après Appliquer (D4b), la relecture est complète : à la réponse `structure-appliquee`, l'interface envoie `lire-releve`, qui lit
 * tout Figma pour le tableau, puis `lire-structure`, qui la reprend. `appliquer-structure` ferme la reprise de l'acquisition du relevé et oublie la lecture gardée avant d'écrire ; l'écriture
 * périme l'acquisition même refusée ou levée (`pendantUneEcriture`), comme l'annulation de l'Historique. Avant d'écrire, l'écriture relit
 * les variables visées (existence, scopes, alias du mode, cible, collection de `theme`, `brands` ou `utility`) et saute ce qui a changé depuis la lecture.
 * Aucune relecture ciblée des variables écrites n'existe, parce que les contrôles du kit lisent plus que ces variables :
 * - scopes (`C63` scopes, `C82` scopes d'une couche) : la variable écrite et ses seuls constats ; aucun contrôle ne lit les scopes
 *   d'une autre variable. Le cas le plus local, mais il ne se relit pas seul : un lot mêle les sortes.
 * - alias d'un mode : la valeur de la variable, donc son jugement de cran, les rampes que ses jumelles du groupe visent (le sens de la
 *   palette et l'alias des créations C82 en dépendent) et, pour `C63` alias supprimé, la voisine de même dernier segment dont la cible sert de repère.
 * - création : la liste des variables, donc les `C82` « variable absente » de son groupe, les jumelles du groupe et les index du kit,
 *   mémorisés par catalogue sur la longueur de la liste : une variable ajoutée ou changée en place à un catalogue gardé n'y serait pas vue.
 * - renommage, écrit avant les corrections par le même Appliquer : le rôle reconnu et le groupe de la variable, les identifiants des
 *   constats `C82` (ils portent le nom), les scopes attendus par `C63`, les candidats que `C63` cherche par nom, et la clé d'Ignorer d'un constat.
 * La relecture complète garde donc les voisins et les candidats justes, et rend le même message qu'un Actualiser (`tests/relectureApresAppliquer.test.ts`).
 * Un Ctrl+Z de Figma ou un changement à la main ne se signale pas : seule la lecture suivante, d'Actualiser ou d'Appliquer, les voit.
 *
 * Une lecture qui n'aboutit pas ne rend pas des listes vides sans le dire : `structure` porte `echec` (`lecture-levee` quand l'accès lève,
 * `refus-de-figma` quand Figma refuse la lecture des variables ou d'une variable, `catalogue-absent` quand un fichier UCM n'a pas de
 * catalogue), et l'écran ne déclare alors aucune catégorie tenue (E-23).
 *
 * Ignorer (Q6) : `ignorer-constat-de-structure` range un constat du dernier `structure` envoyé, pour sa palette ;
 * `ignorer-role` range un rôle du thème, pour tout le fichier ; `retablir-*` retire la clé. Chacune refiltre la dernière lecture
 * de structure si elle est fraîche, sinon relit Figma, et répond `structure` sous son propre numéro. Une demande faite pendant une autre écriture, un constat inconnu, un
 * rôle hors du référentiel ou un refus du rangement (hors UCM, constat `limite`) n'écrit rien et relit quand même : la liste
 * rendue dit ce qui est resté. Le message `structure` porte `ignores` : les constats écartés pour leur palette et les rôles écartés.
 */
import { VARIABLES_DU_THEME, type VariableDuTheme } from '@ucm-kit/core/emplois';
import { ajouterUneException, ajouterUneExceptionDeJeu, constatPorteUneProposition, corrigerLaQuestionDAlias, corrigerVersUneVariable, corrigerLaQuestionDeDossier, corrigerLaQuestionDeLien, corrigerLaQuestionDeNom, corrigerLaQuestionDeStyle, estUnEcartGarde, GENRE_HORS_DU_GROUPE, poserLesEffetsDAlias, retirerUneException, retirerUneExceptionDeJeu, sansLaProposition } from '@ucm-kit/core/controles';
import type { CatalogueDeReference, ChoixDePaire, ChoixDesJeux, Constat, Correction, DossierDeComposants, DossierDeComposantsPropose, ExceptionDeJeu, ExceptionDeStyle, RegleDAlias, StyleLocalLu } from '@ucm-kit/core/controles';
import { CLE_ECRITURE, lireEcriture, lireEntree, type EcritureChoisie } from '@ucm-kit/core/protocoles';
import { ESPACE_ARCHITECT, architectureDuDocument, jugeeCommeUcm, type VocabulaireDuFichier } from '@ucm-kit/core/referentiel';

import { catalogueDuFichier, fondDeLaPageDuThemeClair } from '../catalogue';
import { lireLeChoixDesJeuxRange, lireLesChoixDePairesRanges, lireLesDossiersDeComposantsRanges, lireLesReglesRangees, rangerLeChoixDesJeux, rangerLesChoixDePaires, rangerLesDossiersDeComposants } from '../ecriture/configuration';
import { GENRES_GARDES_TELS_QUELS, cleDUnRoleIgnore, ignorerUnConstat, ignorerUnRole, nePlusIgnorer, retablirUnRole, rolesIgnoresDe, separerLesIgnores, type ResultatDIgnorer } from '../ecriture/ignores';
import { lireLesGardes, lireLesIgnores, lireLesNotesDesIgnores, type PortDIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import { ecrireLaStructure, estUneLiaisonDeStyle, fusionnerLesVariables, type DemandeDeFusion, type ResultatDEcritureDeStructure, type ResultatDeFusion } from '../ecriture/structure';
import { compterLesAppelsDuPort, idsDesLocales, lireLeVocabulaire, lireLesVariables, mesurerUnePhaseDeTokens, type AppelsDePhase } from '../lecture';
import { lireLesStylesLocaux, type PortDesStyles } from '../lectureDesStyles';
import type { DemandeDeStructure, DossiersDeComposantsLus, EchecDeLecture, IgnoresDeStructure } from '../messages/structure';
import { creerControlesDistants, type ControlesDistants } from '../nomenclature/controlesDistants';
import { constatsDesStylesLus } from '../nomenclature/controlesHorsUcm';
import { fondClairDeLaRecetteDeFigma } from '../nomenclature/lectureFigma';
import { fermerLaReprise, prendreLAcquisitionPourLaStructure, reperDesLectures, variablesDuCatalogue } from './acquisition';
import { perimerApresUneEcriture, prendreLaPlaceDUneEcriture } from './analyse';

import type { Contexte, Traiter } from './contexte';
import { portDeLecture } from './lectureDeFigma';
import { portDuCalculDistant } from './nomenclature';

export const TYPES: readonly DemandeDeStructure['type'][] = [
  'lire-structure', 'repondre-au-lien', 'appliquer-structure', 'fusionner-variables', 'ignorer-constat-de-structure', 'retablir-constat-de-structure', 'ignorer-role', 'retablir-role', 'garder-un-ecart-de-paire', 'garder-les-constats', 'repondre-aux-dossiers', 'garder-un-ecart-de-jeu', 'ne-plus-garder-un-ecart',
];

/** Les clés d'Ignorer du document : le sandbox donne celles de Figma, les tests des doubles. */
export interface RangementDeStructure {
  ignorerUnConstat(constat: Constat, justification?: string): ResultatDIgnorer;
  /** Range le constat dans la liste d'Ignorer avec la marque « gardé », sans justification. Absent d'un double qui ne garde rien : la demande n'écrit alors rien. */
  garderUnConstat?(constat: Constat): ResultatDIgnorer;
  nePlusIgnorer(idDuConstat: string): ResultatDIgnorer;
  ignorerUnRole(role: VariableDuTheme, justification?: string): ResultatDIgnorer;
  retablirUnRole(role: VariableDuTheme): ResultatDIgnorer;
}

export const rangementDeFigma = (api: PortDIgnores): RangementDeStructure => ({
  ignorerUnConstat: (constat, justification) => ignorerUnConstat(api, constat, 'constat', justification),
  // Le kit ne pose pas `gardable` sur C63 ni sur C95 : l'écriture du socle l'exige, et `estUnConstatAGarderTelQuel` a déjà jugé le constat.
  garderUnConstat: (constat) => ignorerUnConstat(api, { ...constat, gardable: true }, 'garde'),
  nePlusIgnorer: (id) => nePlusIgnorer(api, id),
  ignorerUnRole: (role, justification) => ignorerUnRole(api, role, justification),
  retablirUnRole: (role) => retablirUnRole(api, role),
});

/** Les lectures et les écritures du domaine : le sandbox donne celles de Figma, les tests des doubles. */
export interface Acces {
  /**
   * Le catalogue du fichier ouvert ; `null` hors UCM ou quand la lecture n'aboutit pas. `depuisLeReleve` est vrai pour la demande
   * `lire-structure`, que l'interface envoie après le relevé : le catalogue peut venir de l'acquisition du relevé, sinon Figma est lu.
   */
  catalogue(contexte: Contexte, appels?: AppelsDePhase, depuisLeReleve?: boolean): Promise<CatalogueDeReference | null>;
  /**
   * L'écriture choisie dans Nomenclature, `null` tant qu'elle n'y est pas rangée, le vocabulaire que Nomenclature a rangé, absent sans
   * règle, et les clés d'Ignorer du fichier.
   */
  reglages(contexte: Contexte): Promise<{ readonly ecriture: EcritureChoisie | null; readonly vocabulaire?: VocabulaireDuFichier; readonly cles: readonly string[]; /** Vrai quand la liste des ignorés ne se lit pas : `cles` est alors vide et tout paraît à faire. */ readonly ignoresIllisibles?: boolean }>;
  /** `nomsLus` : le nom que l'analyse a lu sur la variable de chaque correction, par identifiant ; l'écriture saute celle dont la variable a été renommée. */
  ecrire(corrections: readonly Correction[], nomsLus?: ReadonlyMap<string, string>): Promise<ResultatDEcritureDeStructure>;
  rangement(contexte: Contexte): RangementDeStructure;
  /** Fusionne des variables du même rôle (E4.4). Absent, la demande est sautée `correction-inconnue`. */
  fusionner?(demande: DemandeDeFusion): Promise<ResultatDeFusion>;
  /** Les contrôles de structure : le Worker de l'interface, repli sur le sandbox. Absent, le sandbox les mène lui-même. */
  controles?(contexte: Contexte): ControlesDistants;
  /** Vrai quand le fichier ne déclare pas UCM : un catalogue absent n'y est pas un échec. Absent, tout fichier compte comme UCM. */
  horsUcm?(contexte: Contexte): boolean;
  /** Le fond Light de la recette de Palettes en `#RRGGBB` majuscules, `null` sans recette lue. Absent, aucune comparaison. */
  fondDeLaRecette?(contexte: Contexte): string | null;
  /** Les styles locaux de texte et d'effet, lus en une passe pour C95 et C96. Absent, aucun style n'est jugé. */
  styles?(contexte: Contexte): Promise<readonly StyleLocalLu[]>;
  /** Les règles d'alias entre collections que le designer a cochées ; vide hors structure libre. Absent, aucune règle ne s'applique. */
  reglesDAlias?(contexte: Contexte): readonly RegleDAlias[];
  /** Les choix du designer sur les paires de groupes (5.7-D) ; vide hors structure libre. Absent, aucune paire ne se juge. */
  choixDePaires?(contexte: Contexte): readonly ChoixDePaire[];
  /** Les dossiers de composants que le designer a cochés, `null` sans réponse (P58, 11.9). Absent, aucune question ne se pose. */
  dossiersDeComposants?(contexte: Contexte): readonly DossierDeComposants[] | null;
  /** Range les dossiers cochés ; rend `false` quand l'écriture lève. */
  rangerLesDossiers?(contexte: Contexte, dossiers: readonly DossierDeComposants[]): boolean;
  /** Range l'exception d'une paire à « Comparer » (5.7-D) ; rend `false` quand la paire n'est plus rangée ou que l'écriture lève. Absent, la demande ne range rien. */
  garderUnEcart?(contexte: Contexte, ecart: { readonly collection: string; readonly a: string; readonly b: string; readonly exception: string }): boolean;
  /** Les choix du designer sur les jeux de styles et les textes des variables (5.14) ; vides hors structure libre. Absent, ni jeu ni texte ne se juge. */
  choixDesJeux?(contexte: Contexte): ChoixDesJeux;
  /** Range l'exception d'un style ou d'un texte (5.14) ; rend `false` quand sa règle n'est plus cochée, que l'exception est déjà rangée ou que l'écriture lève. Absent, la demande ne range rien. */
  garderUnEcartDeJeu?(contexte: Contexte, exception: ExceptionDeJeu): boolean;
  /** Retire l'exception rangée d'une paire (5.17) ; rend `false` quand elle n'est plus rangée ou que l'écriture lève. Absent, la demande ne retire rien. */
  nePlusGarderUnEcart?(contexte: Contexte, ecart: { readonly collection: string; readonly a: string; readonly b: string; readonly exception: string }): boolean;
  /** Retire l'exception rangée d'un style ou d'un texte (5.17) ; rend `false` quand elle n'est plus rangée ou que l'écriture lève. Absent, la demande ne retire rien. */
  nePlusGarderUnEcartDeJeu?(contexte: Contexte, exception: ExceptionDeJeu): boolean;
  /** Le catalogue d'un fichier hors UCM, que lisent les genres physiques de C63 et C95 (variables de même valeur) ; `null` quand la lecture n'aboutit pas. Absent, aucun genre de C63 ne se juge et les champs en dur n'ont aucun candidat. `depuisLeReleve` : comme pour `catalogue`. */
  catalogueLibre?(contexte: Contexte, appels?: AppelsDePhase, depuisLeReleve?: boolean): Promise<CatalogueDeReference | null>;
}

/** Le refus de Figma de lire les variables locales : `lecture-levee` ne le couvre pas, l'écran dit que Figma a refusé. */
export class RefusDeFigma extends Error {}

const echecDe = (erreur: unknown): EchecDeLecture => (erreur instanceof RefusDeFigma ? 'refus-de-figma' : 'lecture-levee');

/**
 * Le catalogue par lecture de Figma : les variables locales, chacune relue par identifiant, puis les cibles de leurs alias. Le
 * chemin de `lire-structure` sans acquisition, et la référence à laquelle les tests comparent le catalogue de l'acquisition.
 */
export async function catalogueParLesLectures(figma: PluginAPI, appels: AppelsDePhase = {}, architecture: 'ucm' | 'libre' = 'ucm'): Promise<CatalogueDeReference | null> {
  const port = compterLesAppelsDuPort(portDeLecture(figma), appels);
  let locales: Awaited<ReturnType<typeof port.getLocalVariablesAsync>>;
  try { locales = await port.getLocalVariablesAsync(); } catch { throw new RefusDeFigma('Figma refuse la lecture des variables'); }
  const lues = await lireLesVariables(port, locales.map((variable) => variable.id), { annulee: () => false }, idsDesLocales(locales));
  if (!lues) return null;
  const catalogue = catalogueDuFichier({ collections: [...lues.collections.values()], variables: [...lues.variables.values()], manquees: [...lues.manquees.values()] }, architecture);
  if ([...lues.manquees.values()].some((manquee) => manquee.issue === 'refusee')) cataloguesAvecUnRefus.add(catalogue);
  return catalogue;
}

/**
 * Les catalogues dont une lecture a été refusée : leur contenu dépend d'un refus que la lecture suivante peut ne plus avoir. Ils
 * s'envoient, mais un fichier UCM ne les garde pas pour Ignorer, qui relit Figma ; `lectureLibre` les garde avec leur échec. L'acquisition du relevé n'en retient aucune (`estComplete`).
 */
const cataloguesAvecUnRefus = new WeakSet<CatalogueDeReference>();

export const ACCES_DE_FIGMA: Acces = {
  async catalogue({ figma }, appels = {}, depuisLeReleve = false) {
    // Hors UCM, la reprise reste à `catalogueLibre`, que la même demande appelle ensuite.
    if (!jugeeCommeUcm(architectureDuDocument(figma.root))) return null;
    const acquisition = depuisLeReleve ? prendreLAcquisitionPourLaStructure() : null;
    if (acquisition) return catalogueDuFichier(variablesDuCatalogue(acquisition), 'ucm');
    return catalogueParLesLectures(figma, appels);
  },
  async reglages({ figma }) {
    const texte = figma.root.getSharedPluginData(ESPACE_ARCHITECT, CLE_ECRITURE);
    const brut = texte ? lireEntree(texte) : undefined;
    const vocabulaire = lireLeVocabulaire(figma.root);
    let cles: string[] = [];
    let ignoresIllisibles = false;
    try { cles = lireLesIgnores(figma, true); } catch { ignoresIllisibles = true; }
    return { ecriture: (brut && lireEcriture(brut)) || null, ...(vocabulaire ? { vocabulaire } : {}), cles, ...(ignoresIllisibles ? { ignoresIllisibles } : {}) };
  },
  ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { nomsLus }),
  fusionner: (demande) => fusionnerLesVariables(demande),
  rangement: ({ figma }) => rangementDeFigma(figma as unknown as PortDIgnores),
  horsUcm: ({ figma }) => !jugeeCommeUcm(architectureDuDocument(figma.root)),
  fondDeLaRecette: ({ figma }) => fondClairDeLaRecetteDeFigma(figma),
  styles: ({ figma }) => lireLesStylesLocaux(figma as unknown as PortDesStyles),
  async catalogueLibre({ figma }, appels = {}, depuisLeReleve = false) {
    const acquisition = depuisLeReleve ? prendreLAcquisitionPourLaStructure() : null;
    if (acquisition) return catalogueDuFichier(variablesDuCatalogue(acquisition), 'libre');
    return catalogueParLesLectures(figma, appels, 'libre');
  },
  reglesDAlias: ({ figma }) => lireLesReglesRangees(figma),
  choixDePaires: ({ figma }) => lireLesChoixDePairesRanges(figma),
  dossiersDeComposants: ({ figma }) => lireLesDossiersDeComposantsRanges(figma),
  rangerLesDossiers: ({ figma }, dossiers) => rangerLesDossiersDeComposants(figma, dossiers),
  garderUnEcart: ({ figma }, { collection, a, b, exception }) => {
    const rangees = lireLesChoixDePairesRanges(figma);
    const apres = ajouterUneException(rangees, collection, a, b, exception);
    return JSON.stringify(apres) !== JSON.stringify(rangees) && rangerLesChoixDePaires(figma, apres);
  },
  choixDesJeux: ({ figma }) => lireLeChoixDesJeuxRange(figma),
  garderUnEcartDeJeu: ({ figma }, exception) => {
    const rangee = lireLeChoixDesJeuxRange(figma);
    const apres = ajouterUneExceptionDeJeu(rangee, exception);
    return JSON.stringify(apres) !== JSON.stringify(rangee) && rangerLeChoixDesJeux(figma, apres);
  },
  nePlusGarderUnEcart: ({ figma }, { collection, a, b, exception }) => {
    const rangees = lireLesChoixDePairesRanges(figma);
    const apres = retirerUneException(rangees, collection, a, b, exception);
    return JSON.stringify(apres) !== JSON.stringify(rangees) && rangerLesChoixDePaires(figma, apres);
  },
  nePlusGarderUnEcartDeJeu: ({ figma }, exception) => {
    const rangee = lireLeChoixDesJeuxRange(figma);
    const apres = retirerUneExceptionDeJeu(rangee, exception);
    return JSON.stringify(apres) !== JSON.stringify(rangee) && rangerLeChoixDesJeux(figma, apres);
  },
};

/** Les corrections du dernier `structure` envoyé, par identifiant. */
let retenues: ReadonlyMap<string, Correction> = new Map();
/** Le catalogue qui a produit le dernier `structure` envoyé : il porte le nom Figma de chaque variable, que les faits d'un constat ne donnent pas toujours. */
let catalogueEnvoye: CatalogueDeReference | null = null;
/** Les constats du dernier `structure` envoyé, visibles ou ignorés pour leur palette, par identifiant. */
let envoyes: ReadonlyMap<string, Constat> = new Map();

/** Les sortes que ce domaine écrit : scopes, alias, variables et la liaison d'un style (C96) ; une autre sorte retenue ne s'y écrit pas. */
export const estDeStructure = (correction: Correction): boolean => correction.sorte === 'scope' || correction.sorte === 'alias-de-mode' || correction.sorte === 'variable' || estUneLiaisonDeStyle(correction);

/** Les constats des deux contrôles, le premier de chaque identifiant. */
function sansDoublon(constats: readonly Constat[]): Constat[] {
  const vus = new Set<string>();
  return constats.filter((constat) => !vus.has(constat.id) && vus.add(constat.id));
}

/** La lecture du domaine : les constats des deux contrôles moins les ignorés, et leurs corrections, sous le numéro de la demande. */
async function lire(numero: number, acces: Acces, contexte: Contexte, depuisLeReleve = false): Promise<void> {
  await mesurerUnePhaseDeTokens('lire-structure', (appels) => lireLaStructure(numero, acces, contexte, appels, depuisLeReleve));
}

/** Ce que la dernière lecture de structure a calculé, pour qu'Ignorer et Rétablir refiltrent sans relire Figma. */
interface LectureGardee {
  readonly catalogue: CatalogueDeReference;
  readonly ecriture: EcritureChoisie | null;
  readonly vocabulaire?: VocabulaireDuFichier;
  /** Les rôles ignorés pour lesquels `tous` a été calculé. */
  readonly roles: readonly VariableDuTheme[];
  /** Les constats des deux contrôles avant `separerLesIgnores`, sans doublon. */
  readonly tous: readonly Constat[];
  /** Les constats C95 et C96 des styles, lus une fois avec la lecture : Ignorer et Ne plus ignorer ne relisent pas les styles. */
  readonly styles: readonly Constat[];
  readonly reper: string;
  readonly pageDifferente: boolean;
}

/**
 * La dernière lecture complète, gardée jusqu'à la prochaine lecture. Rien n'est gardé quand le catalogue est absent (hors UCM,
 * lecture annulée), qu'une lecture a été refusée (`cataloguesAvecUnRefus`) ou que les réglages ne se lisent pas : ces cas relisent
 * Figma. Une écriture de variable, un Appliquer ou un nouvel Actualiser change le repère ou l'efface, et la périme.
 */
let gardee: LectureGardee | null = null;

/**
 * La dernière lecture d'un fichier hors UCM, gardée pour répondre à la question d'un `alias-attendu` (5.17) sans relire Figma : son catalogue
 * et ses constats. Elle suit les mêmes règles que `gardee` (une lecture, une écriture ou un Actualiser l'efface, et un autre repère la périme),
 * mais ne sert ni à Ignorer ni aux autres questions, que le catalogue d'un fichier UCM porte. Un catalogue avec un refus se garde, avec son
 * échec : sans lui, une variable que Figma refuse toujours bloquerait toutes les réponses du fichier.
 */
let lectureLibre: LectureLibre | null = null;

interface LectureLibre {
  readonly catalogue: CatalogueDeReference;
  readonly tous: readonly Constat[];
  readonly dossiersProposes: readonly DossierDeComposantsPropose[];
  /** Les réponses déjà préparées, par constat : un nouveau jugement de la même lecture les reprend. */
  readonly reponses: ReadonlyMap<string, string>;
  readonly reper: string;
  /** L'échec de cette lecture, quand Figma a refusé une variable : chaque renvoi le redit. */
  readonly echec?: EchecDeLecture;
}

/** Le catalogue de la dernière lecture hors UCM, celui qui a produit les constats affichés ; `null` s'il est absent ou périmé (autre repère). Le rapport s'en sert pour ne pas relire Figma. */
export function catalogueDeLaDerniereLectureLibre(): CatalogueDeReference | null {
  return lectureLibre && lectureLibre.reper === reperDesLectures() ? lectureLibre.catalogue : null;
}

/** La dernière lecture hors UCM, catalogue et constats ; `null` si elle est absente ou périmée. La Configuration y prend les questions d'alias sans refaire le contrôle. */
export function derniereLectureLibre(): { readonly catalogue: CatalogueDeReference; readonly tous: readonly Constat[] } | null {
  return lectureLibre && lectureLibre.reper === reperDesLectures() ? lectureLibre : null;
}

/** Oublie la lecture gardée ; les tests l'appellent entre deux cas. */
export function oublierLaLectureGardee(): void {
  gardee = null;
  lectureLibre = null;
  catalogueEnvoye = null;
}

/**
 * Le numéro de la dernière lecture de structure ou du dernier refiltrage commencé. Les contrôles attendent le Worker et `code.ts` ne met
 * pas les messages en file : une lecture suspendue sur cet `await` peut croiser une autre, et seule la plus récente répond.
 */
let numeroDeLecture = 0;

/**
 * Les constats des deux contrôles du kit sur le catalogue, pour les rôles ignorés et les réglages de Nomenclature donnés. Le Worker de l'interface les
 * mène ; l'envoi part avant le premier `await`. Le port note `controler-le-catalogue` et `controler-l-integrite` avec leur voie.
 */
async function controler(numero: number, acces: Acces, contexte: Contexte, catalogue: CatalogueDeReference, { ecriture, vocabulaire }: Awaited<ReturnType<Acces['reglages']>>, roles: readonly VariableDuTheme[]): Promise<Constat[]> {
  const controles = acces.controles?.(contexte) ?? creerControlesDistants({ port: null });
  const { constats } = await controles.controler(numero, { catalogue, ecriture, ...(vocabulaire ? { vocabulaire } : {}), roles });
  return sansDoublon([...constats.catalogue, ...constats.integrite]);
}

/**
 * Les constats C95 et C96 des styles locaux. Hors UCM, `catalogue` est celui du fichier, que la lecture des styles et celle des
 * genres physiques de C63 partagent. Une lecture des styles qui lève ne rend aucun constat.
 */
async function lireLesStyles(acces: Acces, contexte: Contexte): Promise<readonly StyleLocalLu[]> {
  if (!acces.styles) return [];
  try { return await acces.styles(contexte); } catch { return []; }
}

/** C95 et C96 des styles d'un fichier UCM : le sandbox lit les styles, `constatsDesStylesLus` les juge. */
async function constatsDesStyles(acces: Acces, contexte: Contexte, catalogue: CatalogueDeReference | null): Promise<Constat[]> {
  return constatsDesStylesLus(await lireLesStyles(acces, contexte), catalogue, 'ucm');
}

/**
 * Les constats d'un fichier hors UCM : le sandbox lit le catalogue, les styles, les règles d'alias et les choix rangés dans le fichier, puis le Worker de
 * l'interface les juge (`controlesDistants.ts`, `controlesHorsUcm.ts` : les genres physiques de C63, les alias attendus, les couleurs transparentes,
 * les paires, C95 et C96, les jeux et les espaces). Sans Worker, ou quand il se replie, le sandbox mène les mêmes contrôles lui-même. Un catalogue
 * illisible ou refusé ne rend aucun genre de C63 et laisse les styles se juger sans catalogue. `dejaLu` est le catalogue de la dernière
 * lecture : le jugement reprend sur lui après un choix qui ne change aucune variable. `depuisLeReleve` : la demande suit le relevé, dont le
 * catalogue peut venir.
 */
async function constatsHorsUcm(numero: number, acces: Acces, contexte: Contexte, { dejaLu = null, depuisLeReleve = false }: { readonly dejaLu?: CatalogueDeReference | null; readonly depuisLeReleve?: boolean } = {}): Promise<{ readonly constats: readonly Constat[]; readonly catalogue: CatalogueDeReference | null; readonly dossiersProposes: readonly DossierDeComposantsPropose[]; readonly echec?: EchecDeLecture }> {
  let catalogue: CatalogueDeReference | null = dejaLu;
  let echec: EchecDeLecture | undefined;
  if (catalogue === null && acces.catalogueLibre) {
    try {
      catalogue = (await mesurerUnePhaseDeTokens('structure-catalogue', (appels) => acces.catalogueLibre?.(contexte, appels, depuisLeReleve))) ?? null;
      echec = catalogue === null ? 'lecture-levee' : cataloguesAvecUnRefus.has(catalogue) ? 'refus-de-figma' : undefined;
    } catch (erreur) { echec = echecDe(erreur); }
  }
  let regles: readonly RegleDAlias[] = [];
  try { regles = acces.reglesDAlias?.(contexte) ?? []; } catch { /* des règles illisibles ne jugent rien */ }
  let paires: readonly ChoixDePaire[] = [];
  try { paires = acces.choixDePaires?.(contexte) ?? []; } catch { /* des choix illisibles ne jugent rien */ }
  let jeux: ChoixDesJeux | null = null;
  try { jeux = acces.choixDesJeux?.(contexte) ?? null; } catch { /* un choix illisible ne juge rien */ }
  const styles = await mesurerUnePhaseDeTokens('structure-styles', () => lireLesStyles(acces, contexte));
  const controles = acces.controles?.(contexte) ?? creerControlesDistants({ port: null });
  const { constats, dossiersProposes } = await controles.controlerHorsUcm(numero, { catalogue, regles, paires, jeux, styles, dossiers: dossiersChoisis(acces, contexte) ?? [] });
  return { constats, catalogue, dossiersProposes, ...(echec ? { echec } : {}) };
}

/** Les dossiers de composants rangés ; `null` sans réponse ou quand ils ne se lisent pas. */
function dossiersChoisis(acces: Acces, contexte: Contexte): readonly DossierDeComposants[] | null {
  try { return acces.dossiersDeComposants?.(contexte) ?? null; } catch { return null; }
}

/** Vrai quand la page du fichier et le fond de la recette de Palettes diffèrent ; faux sans recette lue ou sans fond Light lu dans le thème. */
function laPageDiffere(acces: Acces, contexte: Contexte, catalogue: CatalogueDeReference): boolean {
  let recette: string | null = null;
  try { recette = acces.fondDeLaRecette?.(contexte) ?? null; } catch { /* une recette illisible n'est pas un écart */ }
  const page = recette === null ? null : fondDeLaPageDuThemeClair(catalogue);
  return recette !== null && page !== null && recette !== page;
}

/** Sépare les ignorés, retient les corrections et envoie `structure` : la fin commune de la lecture complète et du refiltrage. */
function rendre(numero: number, contexte: Contexte, catalogue: CatalogueDeReference | null, tous: readonly Constat[], cles: readonly string[], roles: readonly VariableDuTheme[], echec?: EchecDeLecture, pageDifferente = false, dossiersDeComposants?: DossiersDeComposantsLus): void {
  // Les écarts gardés (5.17) ne sont ni à faire ni ignorés : ils se rangent à part, sous les constats à faire. Un constat que la liste d'Ignorer
  // porte avec la marque « gardé » (alias attendu sans correction ni question) les rejoint.
  const separes = separerLesIgnores(tous.filter((constat) => !estUnEcartGarde(constat)), cles);
  // Les notes se lisent une fois : les justifications des ignorés et les marques « gardé » en viennent.
  const notes = lireLesNotesDesIgnores(contexte.figma);
  const marques = new Set(Object.entries(notes).filter(([cle, note]) => 'garde' in note && cles.includes(cle)).map(([cle]) => cle));
  const rangesDeLaListe = tous.filter(({ id }) => separes.ignores.includes(id));
  const gardes = [...tous.filter(estUnEcartGarde), ...rangesDeLaListe.filter(({ id }) => marques.has(id)).map(sansLaProposition)];
  const constats = separes.visibles;
  const justifications = Object.fromEntries(Object.entries(notes).filter((entree): entree is [string, { texte: string; date: string }] => 'texte' in entree[1]));
  const justificationsDesRoles = Object.fromEntries(roles.flatMap((role) => {
    const texte = justifications[cleDUnRoleIgnore(role)]?.texte;
    return texte === undefined ? [] : [[role, texte] as const];
  }));
  const ignores: IgnoresDeStructure = {
    constats: rangesDeLaListe.filter(({ id }) => !marques.has(id)).map(sansLaProposition),
    roles: [...roles],
    ...(gardes.length === 0 ? {} : { gardes }),
    ...(Object.keys(justifications).length ? { justifications } : {}),
    ...(Object.keys(justificationsDesRoles).length ? { justificationsDesRoles } : {}),
  };
  const corrections = constats.flatMap((constat) => (constat.correction ? [constat.correction] : constat.corrections ?? []));
  catalogueEnvoye = catalogue;
  retenues = new Map(corrections.map((correction) => [correction.id, correction] as const));
  envoyes = new Map([...constats, ...ignores.constats, ...gardes].flatMap((constat) => [[constat.id, constat] as const, ...(constat.corrections ?? []).map((correction) => [correction.id, constat] as const)]));
  contexte.envoyer({ type: 'structure', demande: numero, constats, corrections, ignores, ...(echec ? { echec } : {}), ...(pageDifferente ? { pageDifferente: true as const } : {}),
    // La section Alias dit combien de règles s'appliquent, et la réponse à un dossier hors règle s'ajoute à elles.
    ...(dossiersDeComposants ? { reglesDAlias: lireLesReglesRangees(contexte.figma), dossiersDeComposants } : {}) });
}

async function lireLaStructure(numero: number, acces: Acces, contexte: Contexte, appels: AppelsDePhase, depuisLeReleve: boolean): Promise<void> {
  gardee = null;
  lectureLibre = null;
  const lecture = ++numeroDeLecture;
  const reper = reperDesLectures();
  let catalogue: CatalogueDeReference | null = null;
  let echec: EchecDeLecture | undefined;
  try { catalogue = await mesurerUnePhaseDeTokens('lire-le-catalogue', (appelsDuCatalogue) => {
    const lecture = acces.catalogue(contexte, appelsDuCatalogue, depuisLeReleve);
    return lecture.finally(() => { for (const [nom, n] of Object.entries(appelsDuCatalogue)) appels[nom] = (appels[nom] ?? 0) + n; });
  }); } catch (erreur) { catalogue = null; echec = echecDe(erreur); }
  if (!catalogue) {
    let horsUcm = false;
    try { horsUcm = acces.horsUcm?.(contexte) ?? false; } catch { /* une déclaration illisible ne rend pas le fichier hors UCM */ }
    // Hors UCM, le fichier se juge quand même : les styles cherchent leurs variables de même valeur dans les variables du fichier.
    const libre: Awaited<ReturnType<typeof constatsHorsUcm>> = horsUcm && echec === undefined ? await constatsHorsUcm(numero, acces, contexte, { depuisLeReleve }) : { constats: [], catalogue: null, dossiersProposes: [] };
    if (lecture !== numeroDeLecture) return;
    if (libre.catalogue && reper === reperDesLectures()) lectureLibre = { catalogue: libre.catalogue, tous: libre.constats, dossiersProposes: libre.dossiersProposes, reponses: new Map(), reper, ...(libre.echec ? { echec: libre.echec } : {}) };
    // Hors UCM, seules les clés d'Ignorer se lisent : Garder tel quel y range un alias attendu ; aucun rôle ne s'ignore.
    let cles: readonly string[] = [];
    if (horsUcm && echec === undefined) { try { cles = (await acces.reglages(contexte)).cles; } catch { /* des clés illisibles n'écartent rien */ } }
    if (lecture !== numeroDeLecture) return;
    rendre(numero, contexte, libre.catalogue, libre.constats, cles, [], echec ?? (horsUcm ? libre.echec : 'catalogue-absent'), false, libre.catalogue ? { choisis: dossiersChoisis(acces, contexte), proposes: libre.dossiersProposes } : undefined);
    return;
  }
  if (cataloguesAvecUnRefus.has(catalogue)) echec = 'refus-de-figma';
  let reglages: Awaited<ReturnType<Acces['reglages']>> = { ecriture: null, cles: [] };
  let lus = true;
  try { reglages = await acces.reglages(contexte); } catch { lus = false; /* sans réglages : aucune création, aucun constat écarté */ }
  // Des ignorés illisibles se disent comme une analyse de composant : lecture refusée, aucune garde de la lecture.
  if (reglages.ignoresIllisibles) { lus = false; if (echec === undefined) echec = 'lecture-levee'; }
  const roles = rolesIgnoresDe(reglages.cles);
  const pageDifferente = laPageDiffere(acces, contexte, catalogue);
  const controles = await controler(numero, acces, contexte, catalogue, reglages, roles);
  const styles = await constatsDesStyles(acces, contexte, catalogue);
  const tous = [...controles, ...styles];
  // Une lecture plus récente a commencé pendant les contrôles : elle répond, celle-ci ne touche ni aux corrections retenues ni à la lecture gardée.
  if (lecture !== numeroDeLecture) return;
  if (lus && !cataloguesAvecUnRefus.has(catalogue) && reper === reperDesLectures()) gardee = { catalogue, ecriture: reglages.ecriture, vocabulaire: reglages.vocabulaire, roles, tous, styles, reper, pageDifferente };
  rendre(numero, contexte, catalogue, tous, reglages.cles, roles, echec, pageDifferente);
}

/**
 * Refiltre la lecture gardée avec les clés d'Ignorer relues, sans lire de variable. Rend faux, sans rien envoyer, quand rien n'est
 * gardé, qu'une écriture ou un Actualiser est passé, qu'une lecture plus récente a commencé pendant les contrôles ou que les réglages
 * ne se lisent pas : l'appelant relit alors Figma.
 */
async function refiltrerLaLectureGardee(numero: number, acces: Acces, contexte: Contexte): Promise<boolean> {
  const lecture = ++numeroDeLecture;
  if (lectureLibre && lectureLibre.reper === reperDesLectures()) { await rendreLaLectureLibre(numero, acces, contexte, lectureLibre); return true; }
  const garde = gardee;
  if (!garde || garde.reper !== reperDesLectures()) return false;
  let reglages: Awaited<ReturnType<Acces['reglages']>>;
  try { reglages = await acces.reglages(contexte); } catch { return false; }
  if (reglages.ignoresIllisibles) return false;
  if (garde.reper !== reperDesLectures()) return false;
  let sansEnvoi = false;
  await mesurerUnePhaseDeTokens('lire-structure', async () => {
    const roles = rolesIgnoresDe(reglages.cles);
    // Les rôles ignorés (ou l'écriture choisie) ont changé : C82 se recalcule sur le catalogue gardé. Sinon les constats sont ceux de la lecture.
    const memeSource = roles.join('|') === garde.roles.join('|') && JSON.stringify([reglages.ecriture, reglages.vocabulaire]) === JSON.stringify([garde.ecriture, garde.vocabulaire]);
    const tous = memeSource ? garde.tous : [...(await controler(numero, acces, contexte, garde.catalogue, reglages, roles)), ...garde.styles];
    if (lecture !== numeroDeLecture || garde.reper !== reperDesLectures()) { sansEnvoi = true; return; }
    if (!memeSource) gardee = { ...garde, ecriture: reglages.ecriture, vocabulaire: reglages.vocabulaire, roles, tous };
    rendre(numero, contexte, garde.catalogue, tous, reglages.cles, roles, undefined, garde.pageDifferente);
  });
  return !sansEnvoi;
}

/** Envoie la lecture libre gardée avec les clés d'Ignorer relues, sans rien juger de nouveau. */
async function rendreLaLectureLibre(numero: number, acces: Acces, contexte: Contexte, libre: LectureLibre): Promise<void> {
  let cles: readonly string[] = [];
  try { cles = (await acces.reglages(contexte)).cles; } catch { /* des clés illisibles n'écartent rien */ }
  rendre(numero, contexte, libre.catalogue, libre.tous, cles, [], libre.echec, false, { choisis: dossiersChoisis(acces, contexte), proposes: libre.dossiersProposes });
}

/**
 * Juge de nouveau le catalogue de la dernière lecture libre, après un choix qui ne change aucune variable, et reprend les réponses déjà
 * préparées. Sans lecture fraîche, la structure se relit.
 */
async function rejugerLaLectureLibre(numero: number, acces: Acces, contexte: Contexte): Promise<void> {
  const avant = lectureLibre;
  if (!avant || avant.reper !== reperDesLectures()) { await lire(numero, acces, contexte); return; }
  const lecture = ++numeroDeLecture;
  const { constats, dossiersProposes } = await mesurerUnePhaseDeTokens('lire-structure', () => constatsHorsUcm(numero, acces, contexte, { dejaLu: avant.catalogue }));
  if (lecture !== numeroDeLecture) return;
  if (avant.reper !== reperDesLectures()) { await lire(numero, acces, contexte); return; }
  let libre: LectureLibre = { ...avant, tous: constats, dossiersProposes };
  for (const [constat, choix] of avant.reponses) libre = avecLaReponse(libre, constat, choix, acces, contexte);
  lectureLibre = libre;
  await rendreLaLectureLibre(numero, acces, contexte, libre);
}

/** Les constats qu'une réponse garde alors qu'ils proposent une correction ou posent une question. */
const GENRES_D_UNE_REPONSE: readonly unknown[] = ['alias-attendu', 'mode-croise', 'style-du-mode'];

/** Garde un constat : l'exception de sa paire, ou sa clé dans la liste d'Ignorer. Rend vrai quand la configuration a changé. */
function garderUnConstat(constat: Constat | undefined, acces: Acces, contexte: Contexte): boolean {
  if (constat === undefined) return false;
  const ecart = ecartDePaireDe(constat.faits);
  if (ecart !== null) return acces.garderUnEcart?.(contexte, ecart) === true;
  if (GENRES_D_UNE_REPONSE.includes(constat.faits.genre)) acces.rangement(contexte).garderUnConstat?.(constat);
  return false;
}

/** Garde les constats d'un défaut en une écriture, puis juge de nouveau la lecture : aucune variable n'a changé. */
async function garderLesConstats(demande: Extract<DemandeDeStructure, { type: 'garder-les-constats' }>, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if (!('occupe' in place)) {
    try {
      let change = false;
      for (const id of new Set(demande.constats)) change = garderUnConstat(envoyes.get(id), acces, contexte) || change;
      if (change) perimerApresUneEcriture(contexte, 'configuration');
    } catch {
      /* le rangement a levé : le nouveau jugement dit ce qui est resté */
    } finally {
      place.liberer();
    }
  }
  await rejugerLaLectureLibre(demande.demande, acces, contexte);
}

/** Range les dossiers de composants, prévient la Configuration, puis juge de nouveau la lecture : seuls le rangement et les effets changent. */
async function repondreAuxDossiers(demande: Extract<DemandeDeStructure, { type: 'repondre-aux-dossiers' }>, acces: Acces, contexte: Contexte): Promise<void> {
  if (acces.rangerLesDossiers?.(contexte, demande.dossiers)) contexte.envoyer({ type: 'regles-d-alias', rangees: lireLesReglesRangees(contexte.figma), dossiersDeComposants: { choisis: dossiersChoisis(acces, contexte) } });
  await rejugerLaLectureLibre(demande.demande, acces, contexte);
}

type DemandeDIgnorerDeStructure = Exclude<DemandeDeStructure, { type: 'lire-structure' | 'garder-les-constats' | 'repondre-aux-dossiers' | 'appliquer-structure' | 'fusionner-variables' | 'garder-un-ecart-de-jeu' | 'ne-plus-garder-un-ecart' }>;

/**
 * Vrai quand Garder range le constat dans la liste d'Ignorer : une carte sans correction ni question (un alias attendu, un C95 « à vérifier »
 * en structure libre, un champ sans variable de même valeur, des jeux identiques), ou la question d'un champ de style hors du groupe des
 * autres, dont Garder est une réponse. Un C95 « à corriger » n'a pas ce geste.
 */
const estUnConstatAGarderTelQuel = (constat: Constat | undefined): constat is Constat =>
  constat !== undefined && GENRES_GARDES_TELS_QUELS.includes(constat.faits.genre)
  && (constat.faits.genre === GENRE_HORS_DU_GROUPE ? constat.question !== undefined : !constatPorteUneProposition(constat))
  && (constat.faits.genre !== 'style-en-dur' || constat.type === 'verifier');

/** Les constats que « Ne plus garder » ou « Ne plus ignorer » rend : une réponse gardée sur les styles par écran vaut pour tous, sous une seule carte. */
function rendusAvec(constat: Constat, figma: Contexte['figma']): string[] {
  const gardes = constat.faits.genre === 'style-du-mode' ? lireLesGardes(figma) : [];
  return gardes.includes(constat.id) ? gardes.filter((id) => envoyes.get(id)?.faits.genre === 'style-du-mode') : [constat.id];
}

/** Range ou retire la clé que la demande désigne, puis refiltre la lecture gardée ou relit la structure. */
async function ignorer(demande: DemandeDIgnorerDeStructure, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if (!('occupe' in place)) {
    try {
      const rangement = acces.rangement(contexte);
      const role = 'role' in demande ? VARIABLES_DU_THEME.find((candidat) => candidat === demande.role) : undefined;
      const constat = 'constat' in demande ? envoyes.get(demande.constat) : undefined;
      if (demande.type === 'ignorer-role' && role) rangement.ignorerUnRole(role, demande.justification);
      else if (demande.type === 'retablir-role' && role) rangement.retablirUnRole(role);
      else if (demande.type === 'ignorer-constat-de-structure' && constat) rangement.ignorerUnConstat(constat, demande.justification);
      else if (demande.type === 'retablir-constat-de-structure' && constat) for (const id of rendusAvec(constat, contexte.figma)) rangement.nePlusIgnorer(id);
      else if (demande.type === 'garder-un-ecart-de-paire' && estUnConstatAGarderTelQuel(constat)) rangement.garderUnConstat?.(constat);
    } catch {
      /* le rangement a levé : la relecture dit ce qui est resté */
    } finally {
      place.liberer();
    }
  }
  if (!(await refiltrerLaLectureGardee(demande.demande, acces, contexte))) await lire(demande.demande, acces, contexte);
}

/** L'écart d'une paire que les faits d'un constat de paire désignent ; `null` pour tout autre constat. */
function ecartDePaireDe(faits: Constat['faits']): { collection: string; a: string; b: string; exception: string } | null {
  const genre = faits.genre;
  return (genre === 'alias-entre-groupes' || genre === 'nom-d-un-seul-cote' || genre === 'dossier-d-un-seul-cote') && typeof faits.collection === 'string' && typeof faits.groupeA === 'string' && typeof faits.groupeB === 'string' && typeof faits.exception === 'string'
    ? { collection: faits.collection, a: faits.groupeA, b: faits.groupeB, exception: faits.exception } : null;
}

/** Les modes que liste un texte à espace, sous leur nom entier : `nomsDesModes` les sépare quand un nom contient lui-même `, `. */
const nomsDesModes = ({ nomsDesModes: entiers, modes }: Constat['faits']): string[] =>
  (typeof entiers === 'string' ? entiers.split('\n') : String(modes).split(', ')).filter(Boolean);

const lignesDuFait = (faitLu: Constat['faits'][string] | undefined): string[] => (typeof faitLu === 'string' ? faitLu.split('\n').filter(Boolean) : []);

/**
 * Les exceptions de jeu que les faits d'un constat de style, de texte ou de couleur désignent, vides pour tout autre constat. Un texte à espace en désigne
 * une par mode que le constat liste, sous le nom entier de la variable (`chemin`) : Garder range chaque mode, et un constat gardé les retire tous.
 * Des couleurs confondues en désignent une par dossier et par combinaison de modes.
 */
function exceptionsDeJeuDe(faits: Constat['faits']): ExceptionDeJeu[] {
  if (faits.genre === 'style-hors-du-jeu') return typeof faits.style === 'string' && typeof faits.champ === 'string' ? [{ style: faits.style, champ: faits.champ as ExceptionDeStyle['champ'] }] : [];
  if (faits.genre === 'texte-avec-espace') return typeof faits.chemin === 'string' && typeof faits.modes === 'string' ? nomsDesModes(faits).map((mode) => ({ variable: faits.chemin as string, mode })) : [];
  if (faits.genre === 'couleurs-confondues') return lignesDuFait(faits.dossiers).flatMap((confondues) => lignesDuFait(faits.combinaisons).map((mode) => ({ confondues, mode })));
  return faits.genre === 'couleur-transparente' && typeof faits.variable === 'string' ? [{ transparente: faits.variable }] : [];
}

/** Applique `geste` à chaque exception ; rend vrai quand l'une d'elles a changé le choix rangé. */
function rangerLesExceptions(exceptions: readonly ExceptionDeJeu[], geste: ((exception: ExceptionDeJeu) => boolean) | undefined): boolean {
  let change = false;
  for (const exception of exceptions) change = geste?.(exception) === true || change;
  return change;
}

/**
 * Garde l'écart d'un constat de paire du dernier `structure` envoyé (5.7-D) : l'exception se range dans la paire, l'analyse du composant
 * se périme comme après une règle d'alias, puis la structure se relit en entier (les constats gardés viennent du catalogue). Un constat
 * inconnu ou qui n'est pas un écart de paire n'écrit rien et relit quand même.
 */
async function garderUnEcart(demande: Extract<DemandeDeStructure, { type: 'garder-un-ecart-de-paire' }>, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if (!('occupe' in place)) {
    try {
      const { faits } = envoyes.get(demande.constat) ?? { faits: {} as Constat['faits'] };
      const ecart = ecartDePaireDe(faits);
      if (ecart !== null && acces.garderUnEcart?.(contexte, ecart)) perimerApresUneEcriture(contexte, 'configuration');
    } catch {
      /* le rangement a levé : la relecture dit ce qui est resté */
    } finally {
      place.liberer();
    }
  }
  await lire(demande.demande, acces, contexte);
}

/**
 * Garde l'écart d'un constat de jeu du dernier `structure` envoyé (5.14) : l'exception du style ou du texte se range dans le choix des jeux,
 * l'analyse du composant se périme comme après une règle d'alias, puis la structure se relit en entier. Un constat inconnu ou qui n'est pas
 * un écart de jeu n'écrit rien et relit quand même.
 */
async function garderUnEcartDeJeu(demande: Extract<DemandeDeStructure, { type: 'garder-un-ecart-de-jeu' }>, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if (!('occupe' in place)) {
    try {
      const { faits } = envoyes.get(demande.constat) ?? { faits: {} as Constat['faits'] };
      if (rangerLesExceptions(exceptionsDeJeuDe(faits), (exception) => acces.garderUnEcartDeJeu?.(contexte, exception) === true)) perimerApresUneEcriture(contexte, 'configuration');
    } catch {
      /* le rangement a levé : la relecture dit ce qui est resté */
    } finally {
      place.liberer();
    }
  }
  await lire(demande.demande, acces, contexte);
}

/**
 * Retire l'exception d'un écart gardé du dernier `structure` envoyé (5.17), pour une paire ou pour un jeu : l'exception sort du choix rangé
 * sans justification, l'analyse du composant se périme comme après Garder, puis la structure se relit en entier et la carte revient à faire.
 * Un constat inconnu ou qui n'est pas un écart gardé n'écrit rien et relit quand même.
 */
async function nePlusGarderUnEcart(demande: Extract<DemandeDeStructure, { type: 'ne-plus-garder-un-ecart' }>, acces: Acces, contexte: Contexte): Promise<void> {
  // Un alias attendu ou un style en dur gardé tel quel sort de la liste d'Ignorer comme un ignoré, sans relire Figma ; un ignoré avec justification reste rangé.
  const alias = envoyes.get(demande.constat);
  if (alias !== undefined && GENRES_GARDES_TELS_QUELS.includes(alias.faits.genre)) {
    if (lireLesGardes(contexte.figma).includes(alias.id)) await ignorer({ type: 'retablir-constat-de-structure', demande: demande.demande, constat: alias.id }, acces, contexte);
    else await lire(demande.demande, acces, contexte);
    return;
  }
  fermerLaReprise();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if (!('occupe' in place)) {
    try {
      const constat = envoyes.get(demande.constat);
      if (constat && estUnEcartGarde(constat)) {
        const paire = ecartDePaireDe(constat.faits);
        const retire = paire !== null ? acces.nePlusGarderUnEcart?.(contexte, paire) : rangerLesExceptions(exceptionsDeJeuDe(constat.faits), (exception) => acces.nePlusGarderUnEcartDeJeu?.(contexte, exception) === true);
        if (retire) perimerApresUneEcriture(contexte, 'configuration');
      }
    } catch {
      /* le rangement a levé : la relecture dit ce qui est resté */
    } finally {
      place.liberer();
    }
  }
  await lire(demande.demande, acces, contexte);
}

/** Le traitement du domaine sur des accès donnés. */
export function traiterAvec(acces: Acces): Traiter<DemandeDeStructure> {
  // Une carte groupée envoie plusieurs gardes : chacune attend la relecture précédente avant de prendre la place d’écriture.
  let gardesDePaires = Promise.resolve();
  return async (demande, contexte) => {
    if (demande.type === 'lire-structure') await lire(demande.demande, acces, contexte, true);
    else if (demande.type === 'repondre-au-lien') await repondreAuLien(demande, acces, contexte);
    else if (demande.type === 'appliquer-structure') await appliquer(demande, acces, contexte);
    else if (demande.type === 'fusionner-variables') await fusionner(demande, acces, contexte);
    else if (demande.type === 'garder-un-ecart-de-paire') {
      const garder = () => estUnConstatAGarderTelQuel(envoyes.get(demande.constat)) ? ignorer(demande, acces, contexte) : garderUnEcart(demande, acces, contexte);
      gardesDePaires = gardesDePaires.then(garder, garder);
      await gardesDePaires;
    }
    else if (demande.type === 'garder-les-constats') await garderLesConstats(demande, acces, contexte);
    else if (demande.type === 'repondre-aux-dossiers') await repondreAuxDossiers(demande, acces, contexte);
    else if (demande.type === 'garder-un-ecart-de-jeu') await garderUnEcartDeJeu(demande, acces, contexte);
    else if (demande.type === 'ne-plus-garder-un-ecart') await nePlusGarderUnEcart(demande, acces, contexte);
    else await ignorer(demande, acces, contexte);
  };
}

/** La lecture où le constat répondu a ses corrections à la place de sa question. Ce que la réponse change à l'écran se calcule avec les corrections du même défaut. */
function avecLaReponse(libre: LectureLibre, id: string, choix: string, acces: Acces, contexte: Contexte): LectureLibre {
  const constat = libre.tous.find((autre) => autre.id === id);
  if (!constat) return libre;
  let paires: readonly ChoixDePaire[] = [];
  try { paires = acces.choixDePaires?.(contexte) ?? []; } catch { /* des choix illisibles ne jugent rien */ }
  const reponse = preparerLaReponse(libre.catalogue, constat, choix, paires);
  if (reponse === constat) return libre;
  const tous = libre.tous.map((autre) => (autre === constat ? reponse : autre));
  poserLesEffetsDAlias(libre.catalogue, tous, dossiersChoisis(acces, contexte) ?? [], id, paires);
  return { ...libre, tous, reponses: new Map([...libre.reponses, [id, choix]]) };
}

/** Le constat sans sa question, avec les corrections que la réponse désigne ; tel quel pour une réponse qui n'en désigne aucune. */
function preparerLaReponse(catalogue: CatalogueDeReference, constat: Constat, choix: string, paires: readonly ChoixDePaire[]): Constat {
  if (constat.faits.genre === GENRE_HORS_DU_GROUPE) {
    const correction = corrigerLaQuestionDeStyle(constat, choix);
    return correction === null ? constat : { ...constat, question: undefined, correction };
  }
  const corrections = constat.faits.genre === 'dossier-d-un-seul-cote' ? corrigerLaQuestionDeDossier(catalogue, constat, choix) : corrigerLaQuestionDAlias(catalogue, constat, choix, paires);
  return corrections.length === 0 ? constat : { ...constat, question: undefined, corrections };
}

/**
 * La réponse à une question d'un fichier hors UCM (un `alias-attendu`, un dossier d'un seul côté, un champ de style hors du groupe) : la
 * carte reste la même, sans question, avec les corrections vers la variable choisie. Une réponse hors des candidates laisse la question. Les
 * constats ignorés et gardés le restent. Sans lecture libre fraîche, la structure se relit.
 */
async function repondreALAlias(demande: Extract<DemandeDeStructure, { type: 'repondre-au-lien' }>, acces: Acces, contexte: Contexte): Promise<void> {
  const constat = envoyes.get(demande.constat);
  const libre = lectureLibre;
  if (!constat || !libre || libre.reper !== reperDesLectures()) { await lire(demande.demande, acces, contexte); return; }
  lectureLibre = avecLaReponse(libre, constat.id, demande.choix, acces, contexte);
  await rendreLaLectureLibre(demande.demande, acces, contexte, lectureLibre);
}

/** Prépare les corrections de la réponse, sans écrire de variable ; la réponse qui garde la variable liée d'un champ de style range le constat. */
async function repondreAuLien(demande: Extract<DemandeDeStructure, { type: 'repondre-au-lien' }>, acces: Acces, contexte: Contexte): Promise<void> {
  const repondu = envoyes.get(demande.constat);
  // Les candidats d'un champ de style : la variable du groupe des autres champs, puis la variable liée.
  if (repondu?.faits.genre === GENRE_HORS_DU_GROUPE && demande.choix === repondu.question?.candidats[1]?.cle) {
    await ignorer({ type: 'garder-un-ecart-de-paire', demande: demande.demande, constat: demande.constat }, acces, contexte);
    return;
  }
  if (['alias-attendu', 'dossier-d-un-seul-cote', GENRE_HORS_DU_GROUPE].includes(String(repondu?.faits.genre))) { await repondreALAlias(demande, acces, contexte); return; }
  if (!gardee || gardee.reper !== reperDesLectures()) {
    await lire(demande.demande, acces, contexte);
    // Un catalogue avec un refus ne se garde pas : cette lecture a répondu à la demande, et une seconde rendrait le même message.
    if (!gardee || gardee.reper !== reperDesLectures()) return;
  }
  let reglages: Awaited<ReturnType<Acces['reglages']>>;
  try { reglages = await acces.reglages(contexte); } catch { await lire(demande.demande, acces, contexte); return; }
  const lecture = gardee;
  if (!lecture || lecture.reper !== reperDesLectures()) { await lire(demande.demande, acces, contexte); return; }
  const constat = envoyes.get(demande.constat);
  if (!lecture || !constat || !['palette-a-choisir', 'charte-a-choisir', 'vocabulaire-du-nom'].includes(String(constat.faits.genre))) return;
  const nom = corrigerLaQuestionDeNom(constat, demande.choix);
  const corrections = constat.faits.genre === 'vocabulaire-du-nom' ? nom ? [nom] : [] : corrigerLaQuestionDeLien(lecture.catalogue, constat, demande.choix, { ecriture: lecture.ecriture });
  const propositions = corrections.map((correction): Constat => {
    if (constat.faits.genre === 'vocabulaire-du-nom') return { ...constat, type: 'corriger', question: undefined, correction };
    const faits: Record<string, string | number> = { ...constat.faits, genre: 'lien-manquant', variable: correction.creation?.nom ?? lecture.catalogue.variables.find(({ cle }) => cle === correction.cible.variable)?.nom ?? '' };
    if (correction.creation) delete faits.mode;
    return { ...constat, id: correction.id, type: 'corriger', question: undefined, correction, faits };
  });
  const cles = reglages.cles;
  const tous = lecture.tous.filter(({ id }) => id !== constat.id);
  if (propositions.length === 0) tous.push(constat);
  tous.push(...propositions);
  gardee = { ...lecture, tous };
  rendre(demande.demande, contexte, lecture.catalogue, tous, cles, lecture.roles, undefined, lecture.pageDifferente);
}

/** Les noms Figma lus avant les corrections, pour refuser une variable renommée depuis. Sans catalogue gardé, le fait `variable` du constat le donne. */
function nomsLues(corrections: readonly Correction[]): ReadonlyMap<string, string> {
  const noms = new Map<string, string>();
  const parCle = new Map(catalogueEnvoye?.variables.map(({ cle, nom }) => [cle, nom] as const));
  for (const { id, cible } of corrections) {
    const nom = (cible.variable === undefined ? undefined : parCle.get(cible.variable)) ?? envoyes.get(id)?.faits.variable;
    if (typeof nom === 'string') noms.set(id, nom);
  }
  return noms;
}

/** Les corrections de la variable que le designer choisit pour un `alias-attendu` ; aucune quand la lecture ou la question n'est plus celle du choix. */
function correctionsDeLaReponse({ constat: id, choix, modes }: { readonly constat: string; readonly choix: string; readonly modes?: readonly string[] }, acces: Acces, contexte: Contexte): readonly Correction[] {
  const constat = envoyes.get(id);
  const libre = lectureLibre;
  if (constat?.faits.genre !== 'alias-attendu' || !libre || libre.reper !== reperDesLectures()) return [];
  let paires: readonly ChoixDePaire[] = [];
  try { paires = acces.choixDePaires?.(contexte) ?? []; } catch { /* des choix illisibles ne jugent rien */ }
  const corrections = constat.question === undefined ? corrigerVersUneVariable(libre.catalogue, constat, choix) : corrigerLaQuestionDAlias(libre.catalogue, constat, choix, paires);
  return modes === undefined ? corrections : corrections.filter(c => modes.includes(c.cible.mode ?? '') || modes.includes(c.aRelire.axes?.mode ?? ''));
}

async function appliquer(demande: Extract<DemandeDeStructure, { type: 'appliquer-structure' }>, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const deLaReponse = demande.reponse ? correctionsDeLaReponse(demande.reponse, acces, contexte) : [];
  if (deLaReponse.length > 0) retenues = new Map([...retenues, ...deLaReponse.map((correction) => [correction.id, correction] as const)]);
  const ids = [...new Set([...demande.ids, ...(demande.reponse && deLaReponse.length === 0 ? [demande.reponse.constat] : []), ...deLaReponse.map(({ id }) => id)])];
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if ('occupe' in place) {
    contexte.envoyer({ type: 'structure-appliquee', demande: demande.demande, ecrites: 0, sautees: ids.map((id) => ({ id, motif: 'occupe' })), sansAnnulation: [] });
    return;
  }
  try {
    const sautees: { id: string; motif: string }[] = [];
    const aEcrire: Correction[] = [];
    for (const id of ids) {
      const correction = retenues.get(id);
      if (!correction) sautees.push({ id, motif: 'correction-inconnue' });
      else if (estDeStructure(correction)) aEcrire.push(correction);
      else sautees.push({ id, motif: 'non-pris-en-charge' });
    }
    // Les liens gardés se rangent d'abord : la relecture qui suit l'écriture les écarte déjà.
    let gardesRanges = false;
    for (const id of new Set(demande.garder ?? [])) gardesRanges = garderUnConstat(envoyes.get(id), acces, contexte) || gardesRanges;
    if (gardesRanges) perimerApresUneEcriture(contexte, 'configuration');
    let ecrit = false;
    let ecrites = 0;
    let sansAnnulation: readonly string[] = [];
    if (aEcrire.length > 0) {
      // Une écriture, même refusée ou levée, a pu changer des variables : la lecture gardée ne sert plus, quelle que soit l'écriture.
      gardee = null;
      lectureLibre = null;
      try {
        const lot = await acces.ecrire(aEcrire, nomsLues(aEcrire));
        ecrites = lot.ecrites.length;
        ecrit = ecrites > 0;
        sautees.push(...lot.sautees);
        sansAnnulation = lot.sansAnnulation;
      } catch {
        // Le lot a pu écrire avant de lever : l'analyse se périme dans tous les cas.
        ecrit = true;
        sautees.push(...aEcrire.map(({ id }) => ({ id, motif: 'erreur' })));
      }
    }
    retenues = new Map();
    contexte.envoyer({ type: 'structure-appliquee', demande: demande.demande, ecrites, sautees, sansAnnulation });
    if (ecrit) perimerApresUneEcriture(contexte);
  } finally {
    place.liberer();
  }
}

/**
 * Fusionne les variables du constat `role-en-double` que la dernière lecture a envoyé, dans la candidate `garder` (E4.4). Le constat et
 * ses candidates viennent de la lecture, jamais de la demande : un constat inconnu, une clé qui n'est pas candidate ou une question
 * à une seule variable saute `correction-inconnue`. Le résultat part comme celui d'Appliquer (`structure-appliquee`), sous l'identifiant
 * du constat : l'écran dit le motif d'un saut, relit la structure, et le sandbox périme l'analyse d'un composant quand une écriture a eu lieu.
 */
async function fusionner(demande: Extract<DemandeDeStructure, { type: 'fusionner-variables' }>, acces: Acces, contexte: Contexte): Promise<void> {
  fermerLaReprise();
  const id = demande.constat;
  const repondre = (ecrites: number, motif?: string): void => contexte.envoyer({
    type: 'structure-appliquee', demande: demande.demande, ecrites, sautees: motif === undefined ? [] : [{ id, motif }], sansAnnulation: [],
  });
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if ('occupe' in place) {
    repondre(0, 'occupe');
    return;
  }
  try {
    const constat = envoyes.get(id);
    const candidates = constat?.faits.genre === 'role-en-double' ? constat.question?.candidats ?? [] : [];
    const garde = candidates.find(({ cle }) => cle !== undefined && cle === demande.garder);
    const autres = candidates.filter((candidate) => candidate !== garde);
    if (!acces.fusionner || !garde || garde.cle === undefined || autres.length === 0 || autres.some(({ cle }) => cle === undefined)) {
      repondre(0, 'correction-inconnue');
      return;
    }
    // Une écriture, même refusée ou levée, a pu changer des variables : la lecture gardée ne sert plus.
    gardee = null;
    lectureLibre = null;
    let resultat: ResultatDeFusion;
    try {
      resultat = await acces.fusionner({ garde: { cle: garde.cle, nom: garde.nom }, autres: autres.map(({ cle, nom }) => ({ cle: cle as string, nom })) });
    } catch {
      resultat = { ecrite: false, motif: 'erreur', touchee: true, tokens: 0, layers: 0 };
    }
    repondre(resultat.ecrite ? 1 : 0, resultat.ecrite ? undefined : resultat.motif ?? 'erreur');
    if (resultat.touchee) perimerApresUneEcriture(contexte);
  } finally {
    place.liberer();
  }
}

/**
 * Les accès du plugin : ceux de Figma, avec les contrôles confiés au Worker de l'interface. `ACCES_DE_FIGMA` les laisse au sandbox, pour que
 * les tests qui lisent un faux Figma n'attendent pas une interface qui ne répond pas (`DELAI_DES_CONTROLES_DISTANTS`).
 */
export const ACCES_AVEC_LE_WORKER: Acces = {
  ...ACCES_DE_FIGMA,
  controles: (contexte) => creerControlesDistants({ port: portDuCalculDistant(contexte) }),
};

export const traiter = traiterAvec(ACCES_AVEC_LE_WORKER);
