/**
 * Ce que l'écran lit dans les constats et les corrections du sandbox : les constats à régler dans la fenêtre Variables de Figma, rangés
 * par intertitre, et les corrections de variables manquantes, de crans, de modes et de scopes que Corrections propose d'écrire. Aucune
 * des deux lectures ne touche au DOM.
 *
 * Les constats que le contrôle de structure du kit rend portent leurs faits sous les clés `variable`, `mode`, `soeurs` et `doublons`.
 * Ceux que le kit ne rend pas encore (cible supprimée, library non activée, mode sans valeur, couleur sans alias) et ceux de C82
 * (`controles/integrite.ts`) portent `genre`. `cle` donne la variable à ouvrir quand le fait `variable` est un nom ; sans elle, l'écran
 * retrouve la variable par son nom entier. Un constat C82 n'a pas `cle` : son identifiant la porte (`C82:<genre>:<clé>[:<mode>]`), et
 * le fait `variable` est le nom sans la collection.
 */
import {
  aliasCocheParDefaut, composantDeLAlias, estUnEcartGarde, GENRE_HORS_DU_GROUPE, grouperLesCouches, lireLesCiblesDAlias, lireLesContrastes, regrouperLesCartesDAlias, TEXTES_DU_VOCABULAIRE,
} from '@ucm-kit/core/controles';
import { DESTINATION_DES_PALETTES, MODES, ciblesAdmises, collectionUcmReconnue, modeDuThemeReconnu, variableDuThemeReconnue } from '@ucm-kit/core/referentiel';
import type { TypeDAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import type { Index } from '../../indexation';
import type { Constat, Correction } from '../../messages/commun';
import { hexaDeCouleur } from '../../modele';
import { TEXTES } from '../textes';
import { TEXTES_STYLES } from '../textes/stylesEnDur';
import { lireLesStylesLies, phraseDuChampHorsDuGroupe, sujetDuStyle, valeurDite, type CarteDeStyleLie } from './stylesLies';

/** Un morceau de phrase : du texte, ou un chemin que l'écran met en forme. */
export type Morceau = string | { readonly chemin: string };

/** Un morceau de lieu : un morceau de phrase, un mode (de `collection`, `theme` par défaut), ou une valeur lue. */
export type MorceauDeLieu = Morceau | { readonly mode: string; readonly collection?: string } | { readonly valeur: string } | { readonly style: string; readonly sorte?: 'ombre' };

/** L'ordre des intertitres de « À faire dans Figma ». */
export const GROUPES = ['manquantes', 'crans', 'alias', 'modes', 'valeurs', 'couches', 'types', 'rangement', 'scopes'] as const;

export type GroupeDeConstat = (typeof GROUPES)[number];

/**
 * Les groupes qui reçoivent des cartes : ceux des intertitres, puis les catégories des styles. `textes` (C95, C96) reçoit aussi les jeux de
 * styles et les textes des variables (5.14) ; `textes` et `ombres` reçoivent la question d'un champ hors du groupe des autres.
 */
export const GROUPES_DES_CARTES = [...GROUPES, 'textes', 'ombres'] as const;

export type GroupeDeCarte = (typeof GROUPES_DES_CARTES)[number];

/** La collection des variables de palette dans les phrases de C82, que le fait `groupe` ne nomme pas. */
const COLLECTION_DU_THEME = 'theme';

export interface FaitDeConstat {
  readonly etiquette: string;
  readonly valeur: readonly Morceau[];
}

/** Une réponse que la carte d'une question propose. Elle ne s'écrit pas d'ici : le designer la fait dans la fenêtre Variables. */
export interface ChoixDeCarte {
  readonly libelle: string;
  /** La couleur du texte que le choix donne aux boutons, dessinée en aperçu ; `null` quand le choix ne nomme pas de couleur. */
  readonly dessin: 'noir' | 'blanc' | null;
  /** Le chemin que `libelle` cite, que la carte remplace par sa mention ; absent, le libellé est du texte. */
  readonly chemin?: string;
  /** Vrai quand `chemin` est le nom d'une palette : la réponse ne dit que la palette. */
  readonly palette?: true;
  /** Le choix qui fusionne les variables d'un rôle en double (E4.4) : le constat et la clé de la variable gardée. Absent, le choix ne s'écrit pas d'ici. */
  readonly lien?: { readonly constat: string; readonly choix: string };
  readonly fusion?: { readonly constat: string; readonly garder: string };
}

export interface ConstatAFaire {
  readonly id: string;
  readonly constat?: Constat;
  /** Les constats qu'une carte réunit et que son geste Garder range chacun : les écarts d’une même paire qui citent la même variable, ou les alias attendus d'une même règle et des mêmes modes (P58, 3.9). */
  readonly constatsDePaire?: readonly Constat[];
  /** Vrai pour la carte d'un C63 `alias-attendu` : elle se range sous l'intertitre de ses modes, seule ou réunie à d'autres. */
  readonly aliasAttendu?: true;
  readonly type: TypeDAlerte;
  readonly groupe: GroupeDeCarte;
  readonly phrase: readonly Morceau[];
  readonly lieu: readonly MorceauDeLieu[];
  /** Où le régler dans Figma ; `null` quand le constat n'a pas de geste à dire. */
  readonly statut: string | null;
  readonly faits: readonly FaitDeConstat[];
  /** La variable que « Ouvrir la fiche » désigne ; `null` quand le constat n'en désigne pas une seule. */
  readonly variable: { readonly nom: string; readonly cle: string | null } | null;
  /**
   * Un écart que le designer peut garder : « Garder ce lien » pour un alias entre deux groupes comparés, « Garder cette différence » pour un nom d'un seul
   * côté (5.7-D) ou pour un style qui diffère de son jeu (`jeu`, 5.14), « Garder cette espace » pour un texte (`espace`, 5.14). Absent pour tout autre constat.
   */
  readonly ecart?: 'lien' | 'difference' | 'jeu' | 'espace' | 'transparente' | 'alias' | 'jeux-identiques';
  readonly jeuxIdentiques?: readonly string[];
  /** Ce que le geste de la carte change, dit sous sa phrase ; absent pour la plupart des constats. */
  readonly consequence?: readonly Morceau[];
  /** Le rôle du thème qu'une palette n'a pas (`surface/subtle`), pour Ignorer « Dans tout le fichier » ; `null` pour tout autre constat. */
  readonly role: string | null;
  /** Les réponses d'une question, sans aucune cochée ; vide pour un constat sans choix. */
  readonly choix: readonly ChoixDeCarte[];
  /** Les noms entiers que la carte groupée de QV-3 déplie ; vide pour toute autre carte. */
  readonly variables: readonly string[];
  /** Les modes que l'encart d'une carte groupée de couches nomme, dans la collection source ; absent pour toute autre carte. */
  readonly modes?: { readonly collection: string; readonly noms: readonly string[] };
  /**
   * La variable (et le mode) que le geste « choisir la cible » ou « changer sa cible » cite. Absent quand le constat ne nomme pas de
   * variable : `statut` dit alors « cette couleur » ou « cette variable ». `mode` est absent quand la ligne Où cite déjà le mode.
   */
  readonly ciblage?: {
    readonly choisir: boolean;
    readonly variable: string;
    readonly mode?: { readonly mode: string; readonly collection: string; readonly modesDeLaCollection: number };
  };
}

export type GenreDeConstat =
  | 'jeux-identiques' | 'dossier-hors-regle' | typeof GENRE_HORS_DU_GROUPE
  | 'alias-supprime' | 'library-inactive' | 'sans-valeur-en-mode' | 'valeur-vide' | 'doublons' | 'couleur-sans-alias' | 'alias-attendu' | 'alias-entre-groupes' | 'mode-croise' | 'nom-d-un-seul-cote' | 'dossier-d-un-seul-cote' | 'style-hors-du-jeu' | 'texte-avec-espace' | 'couleur-transparente'
  | 'variable-absente' | 'cran-absent' | 'cran' | 'couche' | 'valeur-directe' | 'mode-du-theme' | 'type' | 'mal-rangee'
  | 'variable-inconnue' | 'rampe-autre-palette' | 'branche-de-mode' | 'sens-partage' | 'theme-en-double' | 'role-en-double' | 'cible-inaccessible'
  | 'theme-non-reconnu' | 'scopes' | 'lien-manquant' | 'lien-a-corriger' | 'palette-a-choisir' | 'charte-a-choisir' | 'rampe-a-completer' | 'alias-de-composant' | 'vocabulaire-du-nom';

export const GENRES_DECLARES: readonly GenreDeConstat[] = [
  'jeux-identiques', 'dossier-hors-regle', GENRE_HORS_DU_GROUPE,
  'vocabulaire-du-nom',
  'alias-supprime', 'library-inactive', 'sans-valeur-en-mode', 'couleur-sans-alias', 'alias-attendu', 'alias-entre-groupes', 'mode-croise', 'nom-d-un-seul-cote', 'dossier-d-un-seul-cote', 'style-hors-du-jeu', 'texte-avec-espace', 'couleur-transparente',
  'variable-absente', 'cran-absent', 'cran', 'couche', 'valeur-directe', 'mode-du-theme', 'type', 'mal-rangee',
  'variable-inconnue', 'rampe-autre-palette', 'branche-de-mode', 'sens-partage', 'theme-en-double', 'role-en-double', 'cible-inaccessible',
  'theme-non-reconnu', 'scopes', 'lien-manquant', 'lien-a-corriger', 'palette-a-choisir', 'charte-a-choisir', 'rampe-a-completer', 'alias-de-composant',
];

const GROUPE_DU_GENRE: Readonly<Record<GenreDeConstat, GroupeDeCarte>> = {
  'jeux-identiques': 'textes',
  'dossier-hors-regle': 'alias',
  // Une ombre se range dans `ombres` (`lireLesConstats`).
  [GENRE_HORS_DU_GROUPE]: 'textes',
  'vocabulaire-du-nom': 'rangement',
  'alias-supprime': 'alias',
  'library-inactive': 'alias',
  'sans-valeur-en-mode': 'modes',
  'valeur-vide': 'valeurs',
  doublons: 'valeurs',
  'couleur-sans-alias': 'couches',
  'variable-absente': 'manquantes',
  'cran-absent': 'manquantes',
  cran: 'crans',
  couche: 'couches',
  'valeur-directe': 'couches',
  'mode-du-theme': 'modes',
  type: 'types',
  'mal-rangee': 'rangement',
  'variable-inconnue': 'manquantes',
  'rampe-autre-palette': 'crans',
  'branche-de-mode': 'modes',
  'sens-partage': 'crans',
  'theme-en-double': 'rangement',
  'role-en-double': 'valeurs',
  'cible-inaccessible': 'alias',
  'theme-non-reconnu': 'rangement',
  scopes: 'scopes',
  'lien-manquant': 'manquantes', 'lien-a-corriger': 'crans', 'palette-a-choisir': 'manquantes', 'charte-a-choisir': 'manquantes', 'rampe-a-completer': 'manquantes',
  'alias-de-composant': 'modes',
  'alias-attendu': 'alias',
  'alias-entre-groupes': 'alias',
  'mode-croise': 'alias',
  'nom-d-un-seul-cote': 'modes',
  'dossier-d-un-seul-cote': 'modes',
  'style-hors-du-jeu': 'textes',
  'texte-avec-espace': 'textes',
  'couleur-transparente': 'valeurs',
};

/** Ce que l'écran sait du relevé : le nom entier d'une variable par sa clé, et sa clé par son nom entier. */
export interface Noms {
  nom(cle: string): string | null;
  cle(nom: string): string | null;
  /** Les couleurs d'une palette de `primitives`, du cran le plus clair au plus foncé ; `null` quand le relevé ne les donne pas. */
  rampe?(palette: string): readonly string[] | null;
  mode?(collection: string, id: string): string | null;
  /** Le nombre de modes de la collection d'une variable, par son nom entier ; absent ou `null` : le relevé ne le dit pas. */
  modesDe?(nom: string): number | null;
}

/** Les couleurs de la branche Light d'une palette de `primitives` (`color/ambre/light/50`…), du cran le plus clair au plus foncé ; sans branche Light, toutes les variables numérotées de la palette ; `null` sans aucune. La couleur lue est celle du premier mode. */
export function rampeDeLaPalette(index: Index | null | undefined, palette: string): readonly string[] | null {
  const lues = [...(index?.variables.values() ?? [])].flatMap((variable) => {
    const collection = index?.collections.get(variable.collection);
    const segments = variable.nom.split('/');
    const cran = Number(segments.at(-1));
    const valeur = Object.values(variable.valeurs)[0];
    if (collection === undefined || collectionUcmReconnue(collection.nom) !== DESTINATION_DES_PALETTES.collection || !segments.slice(0, -1).includes(palette) || !Number.isFinite(cran) || valeur?.nature !== 'couleur') return [];
    return [{ cran, clair: segments.includes('light'), hexa: hexaDeCouleur(valeur.couleur).hexa }];
  });
  const crans = (lues.some(({ clair }) => clair) ? lues.filter(({ clair }) => clair) : lues).sort((a, b) => a.cran - b.cran);
  return crans.length === 0 ? null : crans.map(({ hexa }) => hexa);
}

export function genreDe(constat: Constat): GenreDeConstat | null {
  const { genre, soeurs, doublons } = constat.faits;
  if (typeof genre === 'string' && (GENRES_DECLARES as readonly string[]).includes(genre)) return genre as GenreDeConstat;
  if (typeof soeurs === 'number') return 'valeur-vide';
  if (typeof doublons === 'number') return 'doublons';
  // C63 scopes n'écrit pas `genre` : son identifiant et son fait `scopes` le disent. Sans sa correction (proposition ignorée), il garde sa carte (E-21).
  if (constat.code === 'C63' && constat.id.endsWith(':scopes') && typeof constat.faits.scopes === 'string') return 'scopes';
  return null;
}

const fait = (constat: Constat, cle: string): string => String(constat.faits[cle] ?? '');

/** Les valeurs en pixels que le constat donne pour la cible actuelle et la cible proposée ; un fait absent ou non numérique ne donne rien. */
function valeursEnPixels(faits: Constat['faits'] | undefined): { valeurAvant?: number; valeurApres?: number } {
  const { valeurAvant, valeurApres } = faits ?? {};
  return {
    ...(typeof valeurAvant === 'number' ? { valeurAvant } : {}),
    ...(typeof valeurApres === 'number' ? { valeurApres } : {}),
  };
}

/** Un texte dont les mots entre accents graves sont des chemins. */
export const morceauxCites = (texte: string): Morceau[] => texte.split('`').map((partie, rang): Morceau => (rang % 2 === 1 ? { chemin: partie } : partie)).filter((partie) => partie !== '');

/**
 * Le mode Tokens n'offre Ignorer qu'aux recommandations de nommage C32 (`nom-illisible`, `forme-a-remplacer`) et C94 : c'est là que le
 * bouton est né, et les autres constats de structure se règlent dans Figma. Étendre Ignorer à d'autres constats ne demande que cette
 * ligne ; la justification, elle, s'exige de tout Ignorer.
 */
const offreIgnorerEnStructure = (constat: Constat): boolean =>
  constat.code === 'C94' || (constat.code === 'C32' && (constat.faits.motif === 'nom-illisible' || constat.faits.motif === 'forme-a-remplacer'));

/** C82 garde sans correction le scope d'une variable de `primitives`, `brands` ou `utility` que nulle variable d'une autre collection ne vise (fait `viseePar`). */
const aucuneVariableNeVise = (constat: Constat): boolean => constat.code === 'C82' && typeof constat.faits.viseePar !== 'string';

/** La clé de la variable qu'un identifiant C82 nomme ; la clé et le mode peuvent contenir des « : », donc la coupe se cherche dans le relevé. */
function cleDeLIdentifiant(constat: Constat, genre: GenreDeConstat, noms: Noms): string | null {
  const debut = `C82:${genre}:`;
  if (constat.code !== 'C82' || !constat.id.startsWith(debut)) return null;
  const reste = constat.id.slice(debut.length);
  const deuxPoints: number[] = [];
  for (let rang = reste.indexOf(':'); rang >= 0; rang = reste.indexOf(':', rang + 1)) deuxPoints.push(rang);
  return [reste.length, ...deuxPoints.reverse()].map((fin) => reste.slice(0, fin)).find((cle) => noms.nom(cle) !== null) ?? null;
}

interface VariableLue {
  readonly nom: string;
  readonly cle: string | null;
  /** Vrai quand le relevé connaît la variable : `nom` porte alors sa collection. */
  readonly entier: boolean;
}

/** Le nom entier d'une variable : celui du relevé quand la clé le connaît, sinon le fait tel que le contrôle l'écrit. */
function variableDe(constat: Constat, genre: GenreDeConstat, noms: Noms): VariableLue | null {
  const brut = fait(constat, 'variable');
  const cle = typeof constat.faits.cle === 'string' ? constat.faits.cle : cleDeLIdentifiant(constat, genre, noms);
  const connu = cle ? noms.nom(cle) : null;
  const nom = connu ?? (brut === '' ? null : brut);
  if (nom === null) return null;
  return { nom, cle: connu === null ? noms.cle(nom) : cle, entier: connu !== null };
}

interface Lecture {
  readonly constat: Constat;
  readonly variable: VariableLue | null;
  /** Les candidats d'une question, en chemins ; `cle` quand le kit la donne. */
  readonly candidats: readonly { readonly chemin: string; readonly cle?: string }[];
  /** Les constats que la carte réunit ; absent, la carte d'un seul. */
  readonly membres?: readonly Constat[];
}

/** Les genres dont le fait `variable` n'est pas une variable à ouvrir : un rôle, une liste ou rien. */
const SANS_VARIABLE: readonly GenreDeConstat[] = [
  'jeux-identiques', 'dossier-hors-regle', GENRE_HORS_DU_GROUPE,
  'doublons', 'style-hors-du-jeu', 'variable-absente', 'cran-absent', 'mode-du-theme', 'branche-de-mode', 'sens-partage', 'theme-en-double', 'role-en-double', 'cible-inaccessible', 'theme-non-reconnu',
];

const libelleDuMode = (nom: string): string => TEXTES.libelleDuMode(modeDuThemeReconnu(nom) ?? nom);

/** Le nom entier d'une variable de C82 : celui du relevé, sinon la collection que le constat dit, sinon le nom seul. */
function nomEntierDe({ variable }: Lecture, collection: string): string {
  if (variable === null) return '';
  return variable.entier ? variable.nom : `${collection}/${variable.nom}`;
}

/** Les collections de couleur que la couche de la variable admet pour cible, d'après le nom entier du relevé ; `null` si le relevé ne la connaît pas. */
function ciblesAttenduesDe({ variable }: Lecture): string | null {
  if (!variable?.entier) return null;
  const couche = collectionUcmReconnue(variable.nom.split('/')[0]);
  return couche ? TEXTES.attendues(ciblesAdmises(couche, 'couleur')) : null;
}

/** Le texte qu'une cible de `utility/neutral` ou la valeur lue d'un alias porte : `white` est blanc, `black` est noir ; `null` pour tout autre cran. */
function texteDeLaCouleur(valeur: string): 'noir' | 'blanc' | null {
  const fin = valeur.split('/').at(-1)?.toLowerCase();
  return fin === 'white' ? 'blanc' : fin === 'black' ? 'noir' : null;
}

const motDuTexte = (texte: 'noir' | 'blanc'): string => (texte === 'noir' ? TEXTES.texteNoir : TEXTES.texteBlanc);

/** La question du texte des boutons d'une palette : `solid/foreground` à contre-sens des autres rôles. */
function estLeTexteDesBoutons({ constat, variable }: Lecture): boolean {
  return constat.question !== undefined && variable !== null && variableDuThemeReconnue(variable.nom) === 'solid/foreground';
}

/** La palette d'une variable de rôle `solid/foreground` : son nom sans la collection ni le rôle. */
function paletteDe({ variable }: Lecture): string {
  if (variable === null) return '';
  return variable.nom.split('/').slice(variable.entier ? 1 : 0, -2).join('/');
}

/** Les deux couleurs de texte que les candidats proposent, dans l'ordre du kit ; blanc puis noir si le kit n'en nomme pas deux. */
function couleursProposees(candidats: Lecture['candidats']): ('noir' | 'blanc')[] {
  const lues = candidats.flatMap(({ chemin }) => texteDeLaCouleur(chemin) ?? []);
  return lues.length === 2 && lues[0] !== lues[1] ? lues : ['blanc', 'noir'];
}

/** Les deux réponses d'un champ hors du groupe, dans l'ordre de la question : lier à la variable du groupe, ou garder la variable liée. */
function choixDuChampHorsDuGroupe(constat: Constat): readonly ChoixDeCarte[] {
  const [avant, apres] = [valeurDite(constat.faits.avant), valeurDite(constat.faits.apres)];
  const valeurs = avant === undefined || apres === undefined || avant === apres ? undefined : { avant, apres };
  return (constat.question?.candidats ?? []).map(({ cle, nom }, rang): ChoixDeCarte => ({
    libelle: rang === 0 ? TEXTES.champHorsDuGroupe.lier(fait(constat, 'champ'), nom, valeurs) : TEXTES.champHorsDuGroupe.garder(nom),
    dessin: null, chemin: nom, lien: { constat: constat.id, choix: cle ?? nom },
  }));
}

/**
 * Les réponses d'une question de structure. Le texte des boutons se décrit par le rendu (noir ou blanc), jamais par le sens. Quand le
 * kit ne dit pas la couleur actuelle du texte (palette partagée, cran numérique), aucune réponse ne garde rien : chacune passe à une couleur.
 */
function choixDe(genre: GenreDeConstat, lecture: Lecture): readonly ChoixDeCarte[] {
  const { constat, candidats } = lecture;
  if (genre === GENRE_HORS_DU_GROUPE) return choixDuChampHorsDuGroupe(constat);
  if (genre === 'dossier-hors-regle') {
    const nombre = Number(constat.faits.nombre);
    return [['voulu', TEXTES.dossierHorsRegle.voulu(nombre)], ['signaler', TEXTES.dossierHorsRegle.signaler(nombre)]].map(([choix, libelle]) => ({ libelle, dessin: null, lien: { constat: constat.id, choix } }));
  }
  if (genre === 'dossier-d-un-seul-cote') return candidats.map(({ chemin, cle }) => ({ libelle: TEXTES.paireDeGroupes.choixDuDossier(chemin), dessin: null, lien: { constat: constat.id, choix: cle ?? '' } }));
  if (genre === 'vocabulaire-du-nom') return candidats.map(({ chemin }) => ({ libelle: chemin, dessin: null, chemin, lien: { constat: constat.id, choix: chemin } }));
  if (genre === 'palette-a-choisir' || genre === 'charte-a-choisir') {
    return candidats.map(({ chemin, cle }) => ({ libelle: genre === 'palette-a-choisir' ? TEXTES.utiliserLaPalette(chemin) : TEXTES.viser(chemin), dessin: null, chemin, ...(genre === 'palette-a-choisir' ? { palette: true as const } : {}), lien: { constat: constat.id, choix: cle ?? chemin } }));
  }
  if (genre === 'alias-attendu') return candidats.map(({ chemin, cle }) => ({ libelle: TEXTES.viser(chemin), dessin: null, chemin, lien: { constat: constat.id, choix: cle ?? chemin } }));
  if (genre === 'sens-partage') return couleursProposees(candidats).map((texte): ChoixDeCarte => ({ libelle: TEXTES.passerAuTexte(motDuTexte(texte)), dessin: texte }));
  if (genre === 'cran' && estLeTexteDesBoutons(lecture)) {
    const couleurs = couleursProposees(candidats);
    const actuel = texteDeLaCouleur(fait(constat, 'avant'));
    if (actuel === null) return couleurs.map((texte): ChoixDeCarte => ({ libelle: TEXTES.passerAuTexte(motDuTexte(texte)), dessin: texte }));
    const autre = actuel === 'noir' ? 'blanc' : 'noir';
    return [{ libelle: TEXTES.garderLeTexteSurLesBoutons(motDuTexte(actuel)), dessin: actuel }, { libelle: TEXTES.passerAuTexte(motDuTexte(autre)), dessin: autre }];
  }
  if (genre === 'rampe-autre-palette' || genre === 'branche-de-mode') return candidats.map(({ chemin }): ChoixDeCarte => ({ libelle: TEXTES.viser(chemin), dessin: null, chemin }));
  if (genre === 'role-en-double') {
    return candidats.map(({ chemin, cle }): ChoixDeCarte => ({ libelle: TEXTES.garder(chemin), dessin: null, chemin, ...(cle === undefined ? {} : { fusion: { constat: constat.id, garder: cle } }) }));
  }
  return [];
}

/** Le mode du thème que la cible écrit dans son chemin (`primary/dark/300` donne Dark) ; vide si elle n'en écrit aucun. */
function modeDeLaBranche(constat: Constat): string {
  const segment = fait(constat, 'cible').split('/').find((candidat) => modeDuThemeReconnu(candidat) !== undefined);
  return segment === undefined ? '' : libelleDuMode(segment);
}

/** Les noms des modes d'un fait `modes` ou `modesAilleurs`, séparés par une virgule. */
const modesDuFait = (constat: Constat, cle: string): string[] => fait(constat, cle).split(', ').filter((nom) => nom !== '');

/** Les collections admises, avec une citation par collection dans les phrases. */
export const phraseDesCibles = (cibles: readonly string[]): Morceau[] => cibles.flatMap((chemin, rang): Morceau[] => [...(rang ? [rang === cibles.length - 1 ? ' ou de ' : ', de '] : []), { chemin }]);
export const nomDesCibles = (cibles: readonly string[]): string => phraseDesCibles(cibles).map((morceau) => (typeof morceau === 'string' ? morceau : morceau.chemin)).join('');

/** Vrai quand tous les constats d'une carte ont les mêmes modes en écart. */
const memesModes = (constats: readonly Constat[]): boolean =>
  constats.every((constat) => fait(constat, 'modes') === fait(constats[0], 'modes') && fait(constat, 'modesAilleurs') === fait(constats[0], 'modesAilleurs'));

/** La valeur que les candidates d'une question à longue liste partagent, telle que la carte l'écrit ; `null` quand elle change d'un mode à l'autre. */
function valeurPartagee(constat: Constat): string | null {
  const lue = fait(constat, 'valeurPartagee');
  if (lue === '') return null;
  const valeur = JSON.parse(lue) as Correction['aRelire']['valeurSaisie'] | null;
  return valeur === null ? null : texteDeLaValeurSaisie(valeur);
}

/**
 * Ce que la règle cochée reproche à la variable (valeur saisie, alias d'une autre collection), puis la règle que le designer a choisie, puis le
 * choix qui lui reste. Une carte dont les variables diffèrent par leurs modes dit seulement qu'un alias manque dans certains.
 */
function phraseDUnAliasAttendu(constat: Constat, membres: readonly Constat[] = [constat]): readonly Morceau[] {
  const T = TEXTES.aliasAttendu;
  const couleur = fait(constat, 'sorte') === 'couleur';
  const saisis = modesDuFait(constat, 'modes');
  const ailleurs = modesDuFait(constat, 'modesAilleurs');
  const regle = T.regle(couleur);
  const nombre = membres.length;
  const plusieurs = nombre > 1;
  const cibles = lireLesCiblesDAlias(constat);
  const ecarts: Morceau[] = memesModes(membres) ? [
    ...(saisis.length === 0 ? [] : [plusieurs ? T.saisiePlurielle(couleur, nombre, saisis) : T.saisie(couleur, saisis)]),
    ...(ailleurs.length === 0 ? [] : morceauxCites(`${saisis.length === 0 ? '' : ' '}${plusieurs ? T.ailleursPlurielle(couleur, nombre, ailleurs, cibles) : T.ailleurs(couleur, ailleurs, cibles)}`)),
  ] : morceauxCites(T.modesVaries(couleur, nombre, cibles));
  const liste = constat.faits.sansListe === undefined ? null : T.sansListe(Number(constat.faits.sansListe), valeurPartagee(constat));
  return [
    ...ecarts,
    ` ${regle.debut}`, { chemin: fait(constat, 'collection') }, regle.milieu, ...phraseDesCibles(cibles), regle.fin,
    ...(constat.question === undefined ? [] : [` ${T.plusieurs.debut}`, ...phraseDesCibles(cibles), T.plusieurs.fin]),
    ...(liste === null ? [] : [` ${liste.debut}`, ...phraseDesCibles(cibles), liste.fin]),
  ];
}

/** Le geste à faire dans Figma : un alias de la collection cible dans chaque mode, valeur saisie puis alias d'une autre collection. */
function gesteDUnAliasAttendu(constat: Constat, membres: readonly Constat[] = [constat]): string {
  const T = TEXTES.aliasAttendu;
  const plusieurs = membres.length > 1;
  const cible = nomDesCibles(lireLesCiblesDAlias(constat));
  if (constat.question !== undefined) return T.gesteQuestion(cible, fait(constat, 'sorte') === 'couleur');
  if (!memesModes(membres)) return `${T.gesteModesVaries(cible)}. ${T.garderPluriel}`;
  const saisis = modesDuFait(constat, 'modes').length;
  const ailleurs = modesDuFait(constat, 'modesAilleurs').length;
  const gestes = [...(saisis === 0 ? [] : [(plusieurs ? T.gesteSaisiePluriel : T.gesteSaisie)(cible, saisis)]), ...(ailleurs === 0 ? [] : [(plusieurs ? T.gesteAilleursPluriel : T.gesteAilleurs)(cible, ailleurs)])];
  // Sans correction ni question, la carte offre Garder tel quel : une seule phrase l'ajoute par « ou », deux phrases la font suivre.
  return gestes.length === 1 ? `${gestes[0]}${plusieurs ? T.ouGarderPluriel : T.ouGarder}` : [...gestes, plusieurs ? T.garderPluriel : T.garder].join('. ');
}

/** Les modes d'un C63 `mode-croise`, chacun avec le dossier que la variable y cite. */
const citationsDeModes = (constat: Constat): { mode: string; dossier: string }[] =>
  fait(constat, 'citations').split('\n').filter(Boolean).map((ligne) => {
    const [mode, dossier] = ligne.split('\t');
    return { mode, dossier };
  });

/** Le dossier d'un autre mode que ces variables citent, puis la part des alias de la collection qui citent le dossier de leur mode. */
export function phraseDUnModeCroise(constats: readonly Constat[]): string {
  const T = TEXTES.modeCroise;
  const citations = constats.flatMap(citationsDeModes);
  const modes = [...new Set(citations.map(({ mode }) => mode))];
  const dossiers = [...new Set(citations.map(({ dossier }) => dossier))];
  const uniforme = constats.every((constat) => citationsDeModes(constat).map(({ mode }) => mode).join() === modes.join());
  return `${T.cite(constats.length, uniforme ? modes : null, dossiers.length === 1 ? dossiers[0] : null)} ${T.suivi(Number(constats[0].faits.suivent), Number(constats[0].faits.sur))}`;
}

/** Les alias entre deux groupes que réunit la carte d'un composant : la variable visée quand une seule l'est, sinon le groupe d'en face. */
export function phraseDesAliasEntreGroupes(constats: readonly Constat[]): readonly Morceau[] {
  const T = TEXTES.paireDeGroupes;
  const [premier] = constats;
  const groupe = fait(premier, 'groupe');
  const autre = fait(premier, 'autreGroupe');
  const nombre = new Set(constats.map((constat) => fait(constat, 'variable'))).size;
  const cibles = [...new Set(constats.map((constat) => fait(constat, 'cible')))];
  return [
    nombre > 1 ? T.aliasPluriel(groupe, nombre) : T.aliasDebut(groupe),
    cibles.length === 1 ? { chemin: cibles[0] } : T.variablesDuGroupe(autre),
    T.aliasFin(autre, groupe),
  ];
}

/** La valeur d'un champ de style telle que le kit la donne (`nature`, `valeur`) : le texte, une longueur, « automatique » ou la variable qui le lie. */
function valeurDUnChamp(champ: { readonly lie: string }, nature: string, valeur: string): readonly Morceau[] {
  if (nature === 'lie') return [champ.lie, { chemin: valeur }];
  if (nature === 'px') return [TEXTES_STYLES.pixels(Number(valeur))];
  if (nature === '%') return [TEXTES_STYLES.pourcentage(Number(valeur))];
  return [nature === 'auto' ? TEXTES.jeuDeStyles.automatique : valeur];
}

/** La phrase d'un style dont un champ coché diffère de son jeu : sa valeur, celle des autres styles quand ils s'accordent, puis le choix du designer. */
function phraseDUnStyleDuJeu(constat: Constat): readonly Morceau[] {
  const T = TEXTES.jeuDeStyles;
  const champ = T.champs[fait(constat, 'champ')];
  if (champ === undefined) return [];
  const jeu = fait(constat, 'jeu');
  const ici = valeurDUnChamp(champ, fait(constat, 'nature'), fait(constat, 'valeur'));
  const autres = fait(constat, 'autresDAccord') === 'oui'
    ? [T.autresDAccord(jeu, champ.complement), ...valeurDUnChamp(champ, fait(constat, 'natureDesAutres'), fait(constat, 'valeurDesAutres')), '.']
    : [T.autresEnDesaccord(jeu, champ.meme)];
  return [T.debut(champ.sujet), ...ici, ...autres, T.choix(champ.complement)].reduce<Morceau[]>((fusionnes, morceau) => {
    const dernier = fusionnes[fusionnes.length - 1];
    if (typeof morceau === 'string' && typeof dernier === 'string') fusionnes[fusionnes.length - 1] = dernier + morceau;
    else fusionnes.push(morceau);
    return fusionnes;
  }, []);
}

/** Le dossier où aucune variable n'a d'alias vers la collection d'une règle cochée, et ce que font les autres dossiers. */
function phraseDUnDossierHorsRegle(constat: Constat): readonly Morceau[] {
  const T = TEXTES.dossierHorsRegle;
  const cibles = lireLesCiblesDAlias(constat);
  const [debut, milieu] = T.variables(Number(constat.faits.nombre));
  return [debut, { chemin: fait(constat, 'dossier') }, milieu, cibles.length === 1 ? { chemin: cibles[0] } : T.collectionsCochees, T.ailleurs(Number(constat.faits.ailleurs), Number(constat.faits.ailleursSur))];
}

function phraseDe(genre: GenreDeConstat, lecture: Lecture): readonly Morceau[] {
  const { constat } = lecture;
  switch (genre) {
    case 'vocabulaire-du-nom':
      return morceauxCites(TEXTES_DU_VOCABULAIRE.constat(fait(constat, 'segment')));
    case 'lien-manquant': {
      const suite = TEXTES.raisonDuLien[fait(constat, 'raison')] ?? '';
      return fait(constat, 'mode') ? [TEXTES.sansValeurEnMode(fait(constat, 'mode')), suite] : [{ chemin: fait(constat, 'collection') }, TEXTES.collectionSansVariable, { chemin: fait(constat, 'variable') }, `.${suite}`];
    }
    case 'lien-a-corriger':
      return [fait(constat, 'raison') === 'autre-palette' ? TEXTES.lienAutrePalette : TEXTES.attendLeCranAujourdhui(fait(constat, 'mode'), fait(constat, 'attendu'), fait(constat, 'avant'))];
    case 'palette-a-choisir':
      return [TEXTES.debutDuMode(fait(constat, 'mode')), { chemin: `${fait(constat, 'collection')}/${fait(constat, 'groupe')}` }, TEXTES.neViseAucunePalette];
    case 'charte-a-choisir':
      return [TEXTES.debutDeCharte(fait(constat, 'mode')), { chemin: fait(constat, 'variable') }, TEXTES.charteSansCran(fait(constat, 'palette'))];
    case 'rampe-a-completer':
      return fait(constat, 'palette') ? [{ chemin: fait(constat, 'palette') }, TEXTES.paletteSansCrans(fait(constat, 'manque')), { chemin: fait(constat, 'manque') }, '.', TEXTES.variablesQuiEnOntBesoin(Number(constat.faits.variables), fait(constat, 'collection'))] : [TEXTES.aucunePaletteDeCetteForme, { chemin: `${fait(constat, 'collection')}/${fait(constat, 'groupe')}` }, '.'];
    case 'alias-de-composant':
      return morceauxCites(TEXTES.aFaireDuComposant.mauvaiseCible(fait(constat, 'token'), fait(constat, 'cible'), fait(constat, 'couche')));
    case 'alias-supprime':
      return [TEXTES.aliasSupprime];
    case 'library-inactive':
      return [TEXTES.libraryInactive];
    case 'sans-valeur-en-mode':
      return [TEXTES.sansValeurEnMode(fait(constat, 'mode'))];
    case 'valeur-vide':
      return [TEXTES.valeurVide];
    case 'doublons':
      return [TEXTES.crans(Number(constat.faits.doublons), fait(constat, 'valeur'))];
    case 'couleur-sans-alias':
      return [TEXTES.couleurSansAlias];
    case 'alias-attendu':
      return phraseDUnAliasAttendu(constat, lecture.membres);
    case 'alias-entre-groupes':
      return phraseDesAliasEntreGroupes(lecture.membres ?? [constat]);
    case 'mode-croise':
      return [phraseDUnModeCroise(lecture.membres ?? [constat])];
    case 'nom-d-un-seul-cote': {
      const T = TEXTES.paireDeGroupes;
      const proche = fait(constat, 'proche');
      return [T.nomAbsent(fait(constat, 'autreGroupe'), fait(constat, 'nom')), ...(proche === '' ? [] : [` ${T.nomProche}`, { chemin: proche }, '.'] as const)];
    }
    case 'dossier-d-un-seul-cote': {
      const T = TEXTES.paireDeGroupes;
      const candidats = fait(constat, 'candidats').split('\n').filter(Boolean);
      const dossiers = fait(constat, 'dossiers').split('\n').filter(Boolean);
      return [dossiers.length > 1 ? T.dossiersDebut : T.dossierDebut, ...dossiers.flatMap((chemin, i) => [i === 0 ? '' : ', ', { chemin }]), (dossiers.length > 1 ? T.dossiersFin : T.dossierFin)(fait(constat, 'groupe'), fait(constat, 'autreGroupe'), fait(constat, 'nombre')),
        ...(candidats.length === 0 ? [] : [T.dossiersCandidats(fait(constat, 'autreGroupe')), ...candidats.flatMap((chemin, i) => [i === 0 ? '' : ', ', { chemin }]), '.'])];
    }
    case GENRE_HORS_DU_GROUPE:
      return phraseDuChampHorsDuGroupe(constat);
    case 'jeux-identiques':
      return [TEXTES.jeuxIdentiques.phrase(fait(constat, 'jeux').split('\n'))];
    case 'dossier-hors-regle':
      return phraseDUnDossierHorsRegle(constat);
    case 'style-hors-du-jeu':
      return phraseDUnStyleDuJeu(constat);
    case 'couleur-transparente':
      return [TEXTES.couleurTransparente.phrase(Number(constat.faits.modes), Number(constat.faits.citee ?? 0))];
    case 'texte-avec-espace':
      return [phraseDuTexteAvecEspace(constat)];
    case 'variable-absente': {
      const raison = fait(constat, 'raison');
      const suite = raison === 'sans-jumelle' ? TEXTES.sansJumelle : raison === 'prefixes-multiples' ? TEXTES.prefixesMultiples : '';
      return [TEXTES.paletteSansLeRole.debut, { chemin: fait(constat, 'variable') }, `${TEXTES.paletteSansLeRole.fin}${suite}`];
    }
    case 'cran-absent': {
      const { debut, fin } = TEXTES.rampeSansCran(fait(constat, 'cran'));
      return [debut, { chemin: fait(constat, 'rampe') }, fin];
    }
    case 'variable-inconnue': {
      const roles = fait(constat, 'roles').split(', ');
      const { debut, milieu, fin } = TEXTES.nomProcheDUnRole(roles.length);
      return [debut, { chemin: lecture.variable?.nom ?? fait(constat, 'variable') }, milieu, { chemin: roles.join(TEXTES.ou) }, fin];
    }
    case 'rampe-autre-palette': {
      const { debut, milieu, fin } = TEXTES.rampeDUneAutrePalette;
      return [debut, { chemin: fait(constat, 'rampeDeLaPalette') }, milieu, { chemin: fait(constat, 'rampe') }, fin];
    }
    case 'branche-de-mode':
      return [TEXTES.brancheDeMode(libelleDuMode(fait(constat, 'mode')), modeDeLaBranche(constat))];
    case 'sens-partage':
      return [TEXTES.texteSurLaPalettePartagee(fait(constat, 'groupe'))];
    case 'theme-en-double': {
      const { debut, milieu, fin } = TEXTES.themeEnDouble;
      return [debut, { chemin: fait(constat, 'reference') }, milieu, { chemin: fait(constat, 'collection') }, fin];
    }
    case 'role-en-double': {
      const { debut, fin } = TEXTES.rolesEnDouble(Number(constat.faits.variables));
      return [debut, { chemin: fait(constat, 'variable') }, fin];
    }
    case 'cible-inaccessible': {
      const { debut, fin } = TEXTES.ciblesNonLues;
      return [debut, { chemin: fait(constat, 'collection') }, fin];
    }
    case 'theme-non-reconnu': {
      const { debut, fin } = TEXTES.themeNonReconnu;
      return [debut, { chemin: 'theme' }, fin];
    }
    case 'cran':
      if (estLeTexteDesBoutons(lecture)) return [TEXTES.texteSurLesBoutons(paletteDe(lecture))];
      return [constat.question ? TEXTES.cranSansSens : TEXTES.attendLeCranAujourdhui(libelleDuMode(fait(constat, 'mode')), constat.faits.attendu ?? '', constat.faits.avant ?? '')];
    case 'couche': {
      const attendues = ciblesAttenduesDe(lecture);
      return [attendues === null ? TEXTES.coucheVisee(fait(constat, 'coucheCible')) : TEXTES.coucheAttendue(fait(constat, 'coucheCible'), attendues)];
    }
    case 'valeur-directe':
      return [TEXTES.valeurDirecte];
    case 'mode-du-theme': {
      const collection = fait(constat, 'collection');
      const manque = fait(constat, 'manque');
      return [manque === 'les-deux'
        ? TEXTES.modesDuThemeManquants(collection, TEXTES.libelleDuMode('light'), TEXTES.libelleDuMode('dark'))
        : TEXTES.modeDuThemeManquant(collection, TEXTES.libelleDuMode(manque))];
    }
    case 'type':
      return [TEXTES.variableDuThemeSansCouleur];
    case 'mal-rangee':
      return [TEXTES.variableDuThemeMalRangee(fait(constat, 'collection'))];
    case 'scopes': {
      if (aucuneVariableNeVise(constat)) {
        const { debut, fin } = TEXTES.aucuneVariableNeVise;
        return [debut, { chemin: lecture.variable?.nom ?? fait(constat, 'variable') }, fin];
      }
      const scopes = fait(constat, 'scopes').split(',').filter((scope) => scope !== '');
      return [`${TEXTES.scopesDeLaVariableSansProposition(scopes.length)}${scopes.length === 0 ? TEXTES.aucunScope : scopes.map(TEXTES.scopeDeFigma).join(TEXTES.virgule)}.`];
    }
  }
}

function statutDe(genre: GenreDeConstat, lecture: Lecture): string | null {
  const { constat } = lecture;
  switch (genre) {
    case 'dossier-hors-regle':
      return TEXTES.dossierHorsRegle.geste;
    case 'vocabulaire-du-nom':
      return constat.question ? TEXTES_DU_VOCABULAIRE.choisir : TEXTES_DU_VOCABULAIRE.admis(fait(constat, 'admis'));
    case 'lien-manquant': return fait(constat, 'mode') ? TEXTES.donnerUneValeurEnMode(fait(constat, 'mode')) : fait(constat, 'raison') === 'sans-ecriture' ? TEXTES.choisirLEcriture : TEXTES.creerLaVariable(fait(constat, 'variable'));
    case 'lien-a-corriger': return TEXTES.changerSaCible;
    case 'palette-a-choisir': return TEXTES.choisirSaPalette;
    case 'charte-a-choisir': return TEXTES.choisirSonCranDeCharte;
    case 'rampe-a-completer': return fait(constat, 'palette') ? TEXTES.completerLaPalette : TEXTES.creerSaPalette;
    case 'alias-de-composant':
      return TEXTES.aFaireDuComposant.mauvaiseCibleStatut(TEXTES.attendues(fait(constat, 'admises').split(',').filter(Boolean)));
    case 'alias-supprime':
      return TEXTES.autreCible;
    case 'library-inactive':
      return TEXTES.activerLaLibrary(fait(constat, 'library'));
    case 'sans-valeur-en-mode':
      return TEXTES.donnerUneValeurEnMode(fait(constat, 'mode'));
    case 'valeur-vide':
      return TEXTES.donnerUneValeur;
    case 'couleur-sans-alias':
      return TEXTES.lierALaCouleur;
    case 'alias-attendu':
      return gesteDUnAliasAttendu(constat, lecture.membres);
    case 'mode-croise':
      return (lecture.membres?.length ?? 1) > 1 ? TEXTES.modeCroise.gestePluriel : TEXTES.modeCroise.geste;
    case 'alias-entre-groupes':
      return TEXTES.paireDeGroupes.gesteDuLien(fait(constat, 'groupe'));
    case 'nom-d-un-seul-cote':
      return TEXTES.paireDeGroupes.gesteDeLaDifference;
    case 'dossier-d-un-seul-cote':
      return constat.question === undefined ? TEXTES.paireDeGroupes.gesteDuDossier : TEXTES.paireDeGroupes.choisirLeRenommage;
    case GENRE_HORS_DU_GROUPE:
      return TEXTES.champHorsDuGroupe.geste(sujetDuStyle(constat));
    case 'jeux-identiques':
      return TEXTES.jeuxIdentiques.geste(fait(constat, 'aGarder'));
    case 'style-hors-du-jeu': {
      const champ = TEXTES.jeuDeStyles.champs[fait(constat, 'champ')];
      return champ === undefined ? null : TEXTES.jeuDeStyles.geste(champ.complement);
    }
    case 'couleur-transparente':
      return TEXTES.couleurTransparente.geste;
    case 'texte-avec-espace':
      return TEXTES.jeuDeStyles.espace.geste;
    case 'doublons':
      return null;
    case 'variable-absente':
      return fait(constat, 'raison') === 'sans-ecriture' ? TEXTES.choisirLEcriture : TEXTES.creerLaVariable(fait(constat, 'variable'));
    case 'cran-absent':
      return TEXTES.ajouterLeCran;
    case 'cran':
      return constat.question ? TEXTES.choisirLaCible : TEXTES.changerSaCible;
    case 'variable-inconnue':
      return TEXTES.renommerSiCeRole(fait(constat, 'roles').split(', ').join(TEXTES.ou));
    case 'rampe-autre-palette':
    case 'branche-de-mode':
      return lecture.candidats.length > 0 ? null : TEXTES.choisirLaCible;
    case 'sens-partage':
      return TEXTES.choisirLaCible;
    case 'theme-en-double':
      return TEXTES.supprimerOuRenommerLaCopie;
    case 'role-en-double':
      return TEXTES.supprimerLesAutres;
    case 'cible-inaccessible':
      return TEXTES.choisirLaLibrary;
    case 'theme-non-reconnu':
      return TEXTES.themeNonReconnuStatut;
    case 'couche': {
      const attendues = ciblesAttenduesDe(lecture);
      return attendues === null ? TEXTES.autreCible : TEXTES.choisirUneCibleDans(attendues);
    }
    case 'valeur-directe': {
      const attendues = ciblesAttenduesDe(lecture);
      return attendues === null ? TEXTES.lierAUneCouleur : TEXTES.lierALaCouleurDe(attendues);
    }
    case 'mode-du-theme': {
      const collection = fait(constat, 'collection');
      const manque = fait(constat, 'manque');
      return manque === 'les-deux'
        ? TEXTES.nommerLesModes(TEXTES.libelleDuMode('light'), TEXTES.libelleDuMode('dark'))
        : TEXTES.ajouterUnMode(TEXTES.libelleDuMode(manque), collection);
    }
    case 'type':
      return TEXTES.recreerEnCouleur;
    case 'mal-rangee':
      return TEXTES.deplacerDansLeTheme;
    case 'scopes':
      return aucuneVariableNeVise(constat) ? TEXTES.relierAvantDeRetirer : TEXTES.reglerLesScopes;
  }
}

/**
 * La variable et le mode que le geste cite. Le mode manque quand la ligne Où le cite déjà, ou quand le constat n'en dit pas ; le nombre de
 * modes de la collection (2 si le relevé ne le dit pas) laisse `mentionDeMode` écarter le mode d'une collection à un seul mode.
 */
function ciblageDe(genre: GenreDeConstat, lecture: Lecture, lieu: readonly MorceauDeLieu[], noms: Noms): ConstatAFaire['ciblage'] {
  const { constat, variable, candidats } = lecture;
  const choisir = genre === 'sens-partage' || (genre === 'cran' ? constat.question !== undefined : genre !== 'lien-a-corriger');
  if (genre === 'rampe-autre-palette' || genre === 'branche-de-mode') {
    if (candidats.length > 0) return undefined;
  } else if (genre !== 'sens-partage' && genre !== 'lien-a-corriger' && genre !== 'cran') return undefined;
  const collectionDuFait = fait(constat, 'collection');
  // Le fait `variable` d'une palette partagée est un groupe : la variable à lier est le texte de ses boutons.
  const nom = genre === 'sens-partage'
    ? `${COLLECTION_DU_THEME}/${fait(constat, 'groupe')}/solid/foreground`
    : variable === null ? null : nomEntierDe(lecture, collectionDuFait === '' ? COLLECTION_DU_THEME : collectionDuFait);
  if (nom === null || (genre === 'sens-partage' && fait(constat, 'groupe') === '')) return undefined;
  const mode = fait(constat, 'mode');
  const collection = nom.split('/')[0];
  const ouCiteLeMode = lieu.some((morceau) => typeof morceau === 'object' && 'mode' in morceau);
  return {
    choisir,
    variable: nom,
    ...(mode === '' || ouCiteLeMode ? {} : { mode: { mode: libelleDuMode(mode), collection, modesDeLaCollection: noms.modesDe?.(nom) ?? 2 } }),
  };
}

function faitsDe(genre: GenreDeConstat, lecture: Lecture): readonly FaitDeConstat[] {
  const { constat, candidats } = lecture;
  if (genre === 'cran' && candidats.length > 0 && !estLeTexteDesBoutons(lecture)) {
    return [{ etiquette: TEXTES.enMode(libelleDuMode(fait(constat, 'mode'))), valeur: candidats.flatMap((candidat, rang) => (rang === 0 ? [candidat] : [TEXTES.ou, candidat])) }];
  }
  if (genre === 'couche') {
    return [{ etiquette: TEXTES.enMode(fait(constat, 'mode')), valeur: [TEXTES.vise, { chemin: fait(constat, 'cible') }] }];
  }
  const voisine = fait(constat, 'voisine');
  const cible = fait(constat, 'cibleDeLaVoisine');
  if (genre !== 'alias-supprime' || voisine === '' || cible === '') return [];
  return [
    { etiquette: TEXTES.enMode(fait(constat, 'mode')), valeur: [TEXTES.viseUneVariableSupprimee] },
    { etiquette: TEXTES.sesVoisines, valeur: [{ chemin: voisine }, TEXTES.vise, { chemin: cible }] },
  ];
}

/** La phrase d'un C63 `texte-avec-espace` : la variable, les modes que le constat liste, puis le choix du designer. */
export function phraseDuTexteAvecEspace(constat: Constat): string {
  const T = TEXTES.jeuDeStyles.espace;
  return T.phrase(T.quand(fait(constat, 'debut') === 'oui', fait(constat, 'fin') === 'oui'), fait(constat, 'modes').split(', '));
}

/** Le mode du constat, pour la ligne Où : la carte le cite par sa mention, avec sa collection quand le constat la dit. */
function leMode(constat: Constat): MorceauDeLieu {
  const collection = fait(constat, 'collection');
  return { mode: libelleDuMode(fait(constat, 'mode')), ...(collection === '' ? {} : { collection }) };
}

function lieuDe(genre: GenreDeConstat, lecture: Lecture): readonly MorceauDeLieu[] {
  const { constat, variable, candidats } = lecture;
  switch (genre) {
    case GENRE_HORS_DU_GROUPE:
      return [{ style: fait(constat, 'style'), ...(constat.faits.sorte === 'ombre' ? { sorte: 'ombre' as const } : {}) }];
    case 'doublons':
      return candidats.flatMap((morceau, rang) => (rang === 0 ? [morceau] : [TEXTES.et, morceau]));
    case 'couleur-sans-alias':
      return variable ? [{ chemin: variable.nom }, ', ', { valeur: fait(constat, 'valeur') }] : [];
    case 'dossier-hors-regle':
      return [{ chemin: `${fait(constat, 'collection')}/${fait(constat, 'dossier')}` }];
    case 'alias-attendu':
    case 'mode-croise':
      // Une carte qui réunit des variables les liste dans son encart, la ligne Où n'en cite aucune.
      return variable && lecture.membres === undefined ? [{ chemin: nomEntierDe(lecture, fait(constat, 'collection')) }] : [];
    case 'sens-partage':
    case 'alias-de-composant':
      return [leMode(constat)];
    case 'style-hors-du-jeu':
      return [{ style: fait(constat, 'style') }];
    case 'cran':
      return variable ? [{ chemin: variable.nom }, ...(estLeTexteDesBoutons(lecture) ? [', ', leMode(constat)] : [])] : [];
    case 'role-en-double':
      return fait(constat, 'groupe') === '' ? [] : [{ chemin: `${COLLECTION_DU_THEME}/${fait(constat, 'groupe')}` }];
    case 'theme-en-double':
    case 'cible-inaccessible':
    case 'theme-non-reconnu':
      return [];
    case 'variable-absente': {
      const groupe = fait(constat, 'groupe');
      return [{ chemin: groupe === '' ? COLLECTION_DU_THEME : `${COLLECTION_DU_THEME}/${groupe}` }];
    }
    case 'cran-absent':
      return fait(constat, 'variables').split(', ').flatMap((nom, rang): Morceau[] => [...(rang === 0 ? [] : [TEXTES.virgule]), { chemin: `${COLLECTION_DU_THEME}/${nom}` }]);
    case 'couche':
    case 'valeur-directe':
      return variable ? [{ chemin: variable.nom }, ', ', leMode(constat)] : [];
    case 'mode-du-theme':
      return [{ chemin: fait(constat, 'collection') }];
    case 'type':
      return variable ? [{ chemin: nomEntierDe(lecture, COLLECTION_DU_THEME) }] : [];
    case 'mal-rangee':
      return variable ? [{ chemin: nomEntierDe(lecture, fait(constat, 'collection')) }] : [];
    case 'scopes':
      // La phrase d'une variable que rien ne vise la nomme déjà.
      return variable && !aucuneVariableNeVise(constat) ? [{ chemin: variable.nom }] : [];
    default:
      return variable ? [{ chemin: variable.nom }] : [];
  }
}

/**
 * La carte groupée des couches (QV-3) : une carte par collection source et par couche visée, qui compte les variables et les modes.
 * Le statut est celui de la carte d'une variable seule ; le dépliage liste les variables.
 */
function carteDeCouche(groupe: ReturnType<typeof grouperLesCouches>[number], type: TypeDAlerte): ConstatAFaire {
  const collection = groupe.collection === '' ? COLLECTION_DU_THEME : groupe.collection;
  const couche = collectionUcmReconnue(collection);
  const attendues = couche ? TEXTES.attendues(ciblesAdmises(couche, 'couleur')) : null;
  const { debut, milieu, fin } = TEXTES.variablesQuiVisentUneCouche(groupe.variables.length);
  return {
    id: groupe.id,
    type,
    groupe: 'couches',
    phrase: [debut, { chemin: collection }, milieu, { chemin: groupe.coucheCible }, fin],
    lieu: [],
    statut: attendues === null ? TEXTES.autreCible : TEXTES.choisirUneCibleDans(attendues),
    faits: [],
    variable: null,
    role: null,
    choix: [],
    variables: groupe.variables.map((nom) => `${collection}/${nom}`),
    ...(groupe.modes.length === 0 ? {} : { modes: { collection, noms: groupe.modes.map(libelleDuMode) } }),
  };
}

const poseUneQuestionDAlias = (constat: Constat | undefined): boolean => constat?.faits.genre === 'alias-attendu' && constat.question !== undefined;

/**
 * Les constats à régler dans Figma, réunis par composant pour les alias entre groupes, puis rangés par intertitre. `regrouper` réunit aussi les
 * `alias-attendu` et les `mode-croise` sans correction ni question (`regrouperLesCartesDAlias`) ; sans lui, chacun a sa carte.
 */
/** Un constat qui pose une question : il porte ses candidats, ou demande si un dossier hors règle est voulu. */
export const estUneQuestionDeStructure = (constat: Constat): boolean => constat.question !== undefined || constat.faits.genre === 'dossier-hors-regle';

export function lireLesConstats(constats: readonly Constat[], noms: Noms, regrouper = false): readonly ConstatAFaire[] {
  const lus: ConstatAFaire[] = [];
  const cartesDAlias = regrouperLesCartesDAlias(constats);
  const groupesDeCouches = new Map(grouperLesCouches(constats).map((groupe) => [groupe.constats[0], groupe] as const));
  const dansUnGroupe = new Set(grouperLesCouches(constats).flatMap((groupe) => groupe.constats));
  for (const constat of constats) {
    if ((constat.correction || constat.corrections?.length) && !poseUneQuestionDAlias(constat)) continue;
    const genre = genreDe(constat);
    if (genre === null || genre === 'theme-non-reconnu') continue;
    if (genre === 'couche' && dansUnGroupe.has(constat.id)) {
      const groupe = groupesDeCouches.get(constat.id);
      if (groupe) lus.push(carteDeCouche(groupe, constat.type));
      continue;
    }
    const carte = genre === 'alias-entre-groupes' || (regrouper && (genre === 'alias-attendu' || genre === 'mode-croise')) ? cartesDAlias.get(constat.id) : undefined;
    if (carte !== undefined && carte[0] !== constat) continue;
    const variable = variableDe(constat, genre, noms);
    const candidats = (constat.question?.candidats ?? []).map(({ cle, nom }) => ({ chemin: (cle ? noms.nom(cle) : null) ?? nom, ...(cle ? { cle } : {}) }));
    const reunis = carte !== undefined && carte.length > 1 ? carte : null;
    const lecture: Lecture = { constat, variable, candidats, ...(reunis === null ? {} : { membres: reunis }) };
    const lieu = lieuDe(genre, lecture);
    const ciblage = ciblageDe(genre, lecture, lieu, noms);
    lus.push({
      id: constat.id,
      ...(offreIgnorerEnStructure(constat) ? { constat } : {}),
      type: constat.type,
      groupe: genre === GENRE_HORS_DU_GROUPE && constat.faits.sorte === 'ombre' ? 'ombres' : GROUPE_DU_GENRE[genre],
      phrase: phraseDe(genre, lecture),
      lieu: genre === 'alias-entre-groupes' && reunis !== null ? [] : lieu,
      statut: statutDe(genre, lecture),
      ...(genre === 'jeux-identiques' ? { ecart: 'jeux-identiques' as const, jeuxIdentiques: fait(constat, 'jeux').split('\n'), consequence: [TEXTES.jeuxIdentiques.consequence] } : {}),
      ...(ciblage === undefined ? {} : { ciblage }),
      faits: faitsDe(genre, lecture),
      variable: reunis !== null || SANS_VARIABLE.includes(genre) || variable === null ? null : { nom: variable.nom, cle: variable.cle },
      ...(genre === 'alias-entre-groupes' && carte !== undefined ? { constatsDePaire: carte } : reunis === null ? {} : { constatsDePaire: reunis }),
      ...(genre === 'alias-attendu' ? { aliasAttendu: true as const } : {}),
      ...((genre === 'alias-attendu' && constat.question === undefined) || genre === 'mode-croise' ? { ecart: 'alias' as const } : genre === 'alias-entre-groupes' ? { ecart: 'lien' as const } : (genre === 'nom-d-un-seul-cote' || genre === 'dossier-d-un-seul-cote') ? { ecart: 'difference' as const } : genre === 'style-hors-du-jeu' ? { ecart: 'jeu' as const } : genre === 'couleur-transparente' ? { ecart: 'transparente' as const } : genre === 'texte-avec-espace' ? { ecart: 'espace' as const } : {}),
      role: genre === 'variable-absente' ? (variableDuThemeReconnue(fait(constat, 'variable')) ?? null) : null,
      choix: choixDe(genre, lecture),
      variables: reunis === null ? [] : [...new Set(reunis.map((membre) => nomEntierDe({ constat: membre, variable: variableDe(membre, genre, noms), candidats: [] }, fait(membre, 'collection'))))],
    });
  }
  return GROUPES_DES_CARTES.flatMap((groupe) => lus.filter((lu) => lu.groupe === groupe));
}

/** L'information de QV-4 : aucune collection n'est reconnue comme `theme`. Elle se montre en tête du mode Tokens, hors des cartes ; `null` sans ce constat. */
export interface InformationDuTheme {
  readonly phrase: readonly Morceau[];
  readonly statut: string;
}

export function lireLInformationDuTheme(constats: readonly Constat[]): InformationDuTheme | null {
  if (!constats.some((constat) => genreDe(constat) === 'theme-non-reconnu')) return null;
  const { debut, fin } = TEXTES.themeNonReconnu;
  return { phrase: [debut, { chemin: 'theme' }, fin], statut: TEXTES.themeNonReconnuStatut };
}

/** Une ligne d'une carte de corrections : le nom entier avant et le nom entier après. */
export interface LigneDeCorrection {
  readonly id: string;
  /** Le mode que la ligne change, quand la carte en a plusieurs (règle d'alias). */
  readonly mode?: string;
  /** La variable que la ligne corrige, quand la carte en réunit plusieurs (règle d'alias, P58 3.9) : son nom entier. */
  readonly variable?: string;
  readonly avant: string;
  readonly apres: string;
  readonly groupe?: string;
  /** Vrai quand la ligne remplace une valeur saisie (règle d'alias), faux quand elle remplace un alias. */
  readonly saisie?: boolean;
  /** La case de la ligne d'une carte d'alias à son arrivée ; absent, celle de la carte. */
  readonly cocheeParDefaut?: boolean;
  /** La correction rend un contraste illisible : la ligne le dit, et « Tout cocher » la laisse décochée. */
  readonly avertissement?: { readonly variable: string; readonly avant: number; readonly apres: number; readonly mode: string };
  /** Les valeurs en pixels que rendent la cible actuelle et la cible proposée, quand le constat les donne (alias C20 du mode Tokens). */
  readonly valeurAvant?: number;
  readonly valeurApres?: number;
}

export interface CarteDeModes {
  readonly constats?: readonly Constat[];
  readonly sorte: 'modes';
  readonly cle: string;
  readonly mode: string;
  readonly variable: string;
  readonly cran: string;
  readonly lien?: boolean;
  readonly cocheeParDefaut?: boolean;
  readonly groupe?: 'manquantes' | 'crans' | 'rangement' | 'alias' | 'textes';
  /** Une règle d'alias de la Configuration (5.7-C) : une carte par variable, une ligne par mode à valeur saisie. */
  readonly aliasAttendu?: { readonly constat: Constat; readonly collection: string; readonly cibles: readonly string[]; readonly couleur: boolean };
  /** Les alias entre deux groupes comparés d'un composant : une ligne par variable et par cible, et le dossier qui les réunit. */
  readonly aliasEntreGroupes?: { readonly constats: readonly Constat[]; readonly groupe: string; readonly dossier: string };
  /** Les variables d'un dossier qui citent le dossier d'un autre mode : une ligne par variable et par mode. */
  readonly modeCroise?: { readonly constats: readonly Constat[] };
  readonly dossierDePaire?: Constat;
  /** Le retrait de l'espace au bord d'un texte (C63 `texte-avec-espace`) : une carte par variable, une ligne par mode, le texte d'avant et le texte d'après. */
  readonly retraitDEspace?: { readonly constat: Constat };
  /** La carte offre « Garder » : le geste range l'exception de chaque mode de ses lignes (comme une carte de jeu de styles). */
  readonly jeu?: true;
  readonly renommage?: true;
  /** La valeur en pixels que la correction écrit en dur à la place de l'alias (un width hors de l'échelle de sizing) ; absente pour un alias. */
  readonly enDur?: number;
  readonly lignes: readonly LigneDeCorrection[];
}

/** Une ligne de retrait de scopes : `viseePar` est le nom complet de la première variable qui vise la variable ; `null` quand le constat manque. */
export interface LigneDeScope extends LigneDeCorrection {
  readonly viseePar: string | null;
}

export interface CarteDeScopes {
  readonly sorte: 'scopes';
  readonly cle: string;
  readonly dossier: string;
  /** La collection des variables de la carte (`brands`) ; le titre d'un retrait de scopes la nomme. */
  readonly collection: string;
  /** Les rôles de la carte, dossier et nom (`Disabled/border`), dans l'ordre où ils viennent : le scope dépend du rôle, pas du dossier. */
  readonly roles: readonly string[];
  readonly avant: readonly string[];
  readonly apres: readonly string[];
  readonly lignes: readonly LigneDeScope[];
}

/** Le cran visé, ou la couleur absolue d'`utility/neutral` quand la table n'en donne pas. */
export type CibleVisee = number | string;

/** Une ligne de crans : la variable en cause, la cible lue et la cible attendue. */
export interface LigneDeCran extends LigneDeCorrection {
  readonly variable: string;
}

/** Une carte de crans : un rôle dans un mode, un seul cran lu et un seul cran attendu. */
export interface CarteDeCrans {
  readonly sorte: 'crans';
  readonly cle: string;
  readonly role: string;
  readonly mode: string;
  readonly lu: CibleVisee;
  readonly attendu: CibleVisee;
  readonly lignes: readonly LigneDeCran[];
}

/** Une ligne de variables manquantes : le nom créé et la cible de chaque mode. */
export interface LigneDeCreation {
  readonly id: string;
  readonly nom: string;
  readonly cibles: readonly { readonly mode: string; readonly cible: string }[];
}

/** Une carte de variables manquantes : un rôle, les crans qu'il vise dans chaque mode, ses scopes. */
export interface CarteDeVariables {
  readonly sorte: 'variables';
  readonly cle: string;
  /** L'identifiant du kit : `surface/subtle`. */
  readonly role: string;
  readonly collection?: string;
  readonly crans: readonly { readonly mode: string; readonly valeur: CibleVisee }[];
  readonly scopes: readonly string[];
  readonly lignes: readonly LigneDeCreation[];
}

export interface CorrectionsLues {
  readonly variables: readonly CarteDeVariables[];
  readonly crans: readonly CarteDeCrans[];
  readonly modes: readonly CarteDeModes[];
  readonly scopes: readonly CarteDeScopes[];
  /** Les champs de styles liés à une variable absente du fichier (C96), une carte par style. */
  readonly styles: readonly CarteDeStyleLie[];
}

const segments = (nom: string): string[] => nom.split('/');

/** Les rangs des segments qui diffèrent entre deux noms ; tous les segments quand les noms n'ont pas la même longueur. */
export function segmentsQuiChangent(avant: string, apres: string): readonly number[] {
  const a = segments(avant);
  const b = segments(apres);
  if (a.length !== b.length) return a.map((_, rang) => rang);
  return a.flatMap((segment, rang) => (segment === b[rang] ? [] : [rang]));
}

/** Les scopes d'une liste de l'API, dans l'ordre de la fenêtre Edit variable. */
function scopesDe(liste: string | null): string[] {
  if (liste === null || liste === '') return [];
  return liste.split(',').sort((a, b) => TEXTES.rangDeScope(a) - TEXTES.rangDeScope(b));
}

/** La valeur saisie telle que la carte la montre : une couleur en hexadécimal, le reste tel quel. */
function texteDeLaValeurSaisie(valeur: Correction['aRelire']['valeurSaisie']): string {
  if (valeur === undefined) return '';
  return typeof valeur === 'object' ? hexaDeCouleur({ ...valeur, a: valeur.a ?? 1 }).hexa : String(valeur);
}

/** Light avant Dark, quelle que soit l'écriture du mode dans le fichier ; un mode inconnu vient après. */
const rangDuMode = (nom: string): number => {
  const rang = (MODES as readonly string[]).indexOf(modeDuThemeReconnu(nom) ?? '');
  return rang < 0 ? MODES.length : rang;
};

/** Les crans visés dans chaque mode, tels que les faits `cran:<mode>` d'un constat de variable absente les disent. */
function cransDe(constat: Constat): { nom: string; valeur: CibleVisee }[] {
  return Object.entries(constat.faits).flatMap(([cle, valeur]) => (cle.startsWith('cran:') ? [{ nom: cle.slice('cran:'.length), valeur }] : []));
}

interface CarteEnCours<Ligne> {
  readonly cle: string;
  readonly lignes: Ligne[];
}

const estUneCollectionDeLiens = (nom: string): boolean => {
  const role = collectionUcmReconnue(nom);
  return role === 'brands' || role === 'utility';
};

/**
 * Les corrections de variables manquantes (une carte par rôle et par couple de crans), de crans (une carte par rôle, par mode, par cran
 * lu et par cran attendu), de modes (une carte chacune) et de scopes (une carte par dossier, par scope voulu et par scope actuel).
 * `constats` donne les faits qu'une correction ne porte pas : le rôle d'une variable créée et ses crans, le mode d'un cran. Une
 * correction `variable` sans son constat ne se montre pas ; une correction d'alias de mode sans le sien est une carte de modes.
 */
export function lireLesCorrections(corrections: readonly Correction[], noms: Noms, constats: readonly Constat[] = [], regrouper = false): CorrectionsLues {
  const groupesDAlias = regrouperLesCartesDAlias(constats);
  const parId = new Map(constats.flatMap((constat) => [[constat.id, constat] as const, ...(constat.corrections ?? []).map((correction) => [correction.id, constat] as const)]));
  const contrastes = new Map(constats.flatMap((constat) => Object.entries(lireLesContrastes(constat))));
  /** La case à l'arrivée et l'avertissement d'une ligne d'alias. */
  const caseDeLigne = (correction: Correction, constat: Constat): Pick<LigneDeCorrection, 'cocheeParDefaut' | 'avertissement'> => {
    const lu = contrastes.get(correction.id);
    return {
      cocheeParDefaut: aliasCocheParDefaut(constat),
      ...(lu === undefined ? {} : { avertissement: { variable: noms.nom(lu.cle) ?? lu.cle, avant: lu.avant, apres: lu.apres, mode: lu.mode } }),
    };
  };
  const nomDeLaCible = (correction: Correction): string => (correction.apres.cle ? noms.nom(correction.apres.cle) : null) ?? correction.apres.nom;
  const nomAvant = (correction: Correction): string => (correction.avant ? noms.nom(correction.avant) ?? correction.avant : texteDeLaValeurSaisie(correction.aRelire.valeurSaisie));
  // Le fait `variable` d'un alias entre groupes commence par la collection, celui des autres alias non.
  const nomDeLaVariableDe = (c: Constat): string => (typeof c.faits.cle === 'string' ? noms.nom(c.faits.cle) : null)
    ?? (c.faits.genre === 'alias-entre-groupes' ? fait(c, 'variable') : `${fait(c, 'collection')}/${fait(c, 'variable')}`);
  const cartesDAlias = new Map<string, CarteDeModes & { lignes: LigneDeCorrection[] }>();
  const variables = new Map<string, Omit<CarteDeVariables, 'sorte' | 'lignes'> & CarteEnCours<LigneDeCreation>>();
  const crans = new Map<string, Omit<CarteDeCrans, 'sorte' | 'lignes'> & CarteEnCours<LigneDeCran>>();
  const modes: CarteDeModes[] = [];
  const scopes = new Map<string, { dossier: string; collection: string; roles: string[]; avant: string[]; apres: string[]; lignes: LigneDeScope[] }>();
  for (const correction of corrections) {
    const cle = correction.cible.variable;
    const nom = (cle ? noms.nom(cle) : null) ?? cle ?? '';
    const constat = parId.get(correction.id);
    // La question garde sa carte jusqu'à la réponse ; le moteur conserve les corrections déjà trouvées pour les autres modes.
    if (poseUneQuestionDAlias(constat)) continue;
    if (correction.sorte === 'variable' && correction.creation && (constat || estUneCollectionDeLiens(correction.apres.collection ?? ''))) {
      const estUnLien = estUneCollectionDeLiens(correction.apres.collection ?? '');
      const role = estUnLien ? correction.creation.nom : String(constat?.faits.variable ?? '');
      const visees = (constat ? cransDe(constat) : []).sort((a, b) => rangDuMode(a.nom) - rangDuMode(b.nom));
      const cibles = Object.values(correction.creation.alias);
      const parMode = (estUnLien ? Object.entries(correction.creation.alias).map(([mode, cible]) => ({ mode: noms.mode?.(correction.creation!.collection, mode) ?? mode, cible })) : cransDe(constat!).map(({ nom: mode }, rang) => ({ mode, cible: cibles[rang] }))).sort((a, b) => rangDuMode(a.mode) - rangDuMode(b.mode));
      const regroupe = [correction.apres.collection ?? '', role, ...visees.map(({ valeur }) => valeur), correction.creation.scopes.join(',')].join('|');
      const carte = variables.get(regroupe) ?? {
        cle: regroupe,
        role,
        ...(estUnLien ? { collection: correction.apres.collection } : {}),
        crans: visees.map(({ nom: mode, valeur }) => ({ mode: TEXTES.libelleDuMode(modeDuThemeReconnu(mode) ?? mode), valeur })),
        scopes: [...correction.creation.scopes],
        lignes: [],
      };
      carte.lignes.push({
        id: correction.id,
        nom: `${correction.apres.collection ? `${correction.apres.collection}/` : ''}${correction.apres.nom}`,
        cibles: parMode.flatMap(({ mode, cible }) => (cible ? [{ mode: TEXTES.libelleDuMode(modeDuThemeReconnu(mode) ?? mode), cible: noms.nom(cible.cle) ?? cible.nom }] : [])),
      });
      variables.set(regroupe, carte);
    } else if (correction.sorte === 'variable' && constat?.faits.genre === 'dossier-d-un-seul-cote' && !correction.creation) {
      const carte = cartesDAlias.get(constat.id) ?? { sorte: 'modes' as const, cle: constat.id, mode: '', variable: '', cran: '', cocheeParDefaut: false, dossierDePaire: constat, lignes: [] as LigneDeCorrection[] };
      const dossiers = String(constat.faits.dossiers).split('\n');
      const dossier = dossiers.find(d => nom.startsWith(d + '/') || (String(constat.faits.collection) + '/' + correction.avant).startsWith(d + '/')) ?? '';
      const profondeur = dossier.split('/').length - 1;
      carte.lignes.push({ id: correction.id, groupe: dossier, avant: dossier, apres: [String(constat.faits.collection), ...correction.apres.nom.split('/').slice(0, profondeur)].join('/') });
      if (!cartesDAlias.has(constat.id)) { cartesDAlias.set(constat.id, carte); modes.push(carte); }
    } else if (correction.sorte === 'variable' && correction.cible.variable && !correction.creation) {
      modes.push({ sorte: 'modes', cle: correction.id, mode: '', variable: nom, cran: '', groupe: 'rangement', renommage: true,
        ...(constat && offreIgnorerEnStructure(constat) ? { constats: [constat] } : {}),
        cocheeParDefaut: true, lignes: [{ id: correction.id, avant: correction.avant ?? '', apres: correction.apres.nom }] });
    } else if (correction.sorte === 'alias-de-mode' && constat?.faits.genre === 'cran') {
      const nu = String(constat.faits.variable ?? '');
      const role = variableDuThemeReconnue(nu) ?? nu;
      const mode = TEXTES.libelleDuMode(modeDuThemeReconnu(String(constat.faits.mode ?? '')) ?? String(constat.faits.mode ?? ''));
      const lu = constat.faits.avant as CibleVisee;
      const attendu = constat.faits.attendu as CibleVisee;
      const regroupe = [role, mode, attendu, lu].join('|');
      const carte = crans.get(regroupe) ?? { cle: regroupe, role, mode, lu, attendu, lignes: [] };
      carte.lignes.push({
        id: correction.id,
        avant: (correction.avant ? noms.nom(correction.avant) : null) ?? correction.avant ?? '',
        apres: (correction.apres.cle ? noms.nom(correction.apres.cle) : null) ?? correction.apres.nom,
        variable: (cle ? noms.nom(cle) : null) ?? `${COLLECTION_DU_THEME}/${nu}`,
      });
      crans.set(regroupe, carte);
    } else if (correction.sorte === 'alias-de-mode' && constat?.faits.genre === 'alias-entre-groupes') {
      const membres = groupesDAlias.get(constat.id) ?? [constat];
      const [tete] = membres;
      const { cote, composant } = composantDeLAlias(tete);
      const carte = cartesDAlias.get(tete.id) ?? {
        sorte: 'modes' as const, cle: tete.id, groupe: 'alias' as const, mode: '', cran: '', variable: nomDeLaVariableDe(tete), lignes: [] as LigneDeCorrection[],
        aliasEntreGroupes: { constats: membres, groupe: fait(tete, 'groupe'), dossier: [fait(tete, 'collection'), cote, composant].filter(Boolean).join('/') },
      };
      const [avant, apres] = [nomAvant(correction), nomDeLaCible(correction)];
      // Une ligne réunit les modes d'une variable qui remplacent la même cible par la même autre : sa case les coche ensemble.
      carte.lignes.push({
        id: correction.id, mode: correction.aRelire.axes?.mode ?? correction.cible.mode ?? '', variable: nomDeLaVariableDe(constat),
        groupe: JSON.stringify([constat.id, avant, apres]), avant, apres, ...caseDeLigne(correction, constat),
      });
      if (!cartesDAlias.has(tete.id)) { cartesDAlias.set(tete.id, carte); modes.push(carte); }
    } else if (correction.sorte === 'alias-de-mode' && constat?.faits.genre === 'mode-croise') {
      const membres = regrouper ? groupesDAlias.get(constat.id) ?? [constat] : [constat];
      const [tete] = membres;
      const carte = cartesDAlias.get(tete.id) ?? {
        sorte: 'modes' as const, cle: tete.id, groupe: 'alias' as const, mode: '', cran: '', variable: nomDeLaVariableDe(tete), lignes: [] as LigneDeCorrection[],
        modeCroise: { constats: membres },
      };
      carte.lignes.push({
        id: correction.id, mode: correction.aRelire.axes?.mode ?? correction.cible.mode ?? '', variable: nomDeLaVariableDe(constat),
        avant: nomAvant(correction), apres: nomDeLaCible(correction), ...caseDeLigne(correction, constat),
      });
      if (!cartesDAlias.has(tete.id)) { cartesDAlias.set(tete.id, carte); modes.push(carte); }
    } else if (correction.sorte === 'alias-de-mode' && constat?.faits.genre === 'alias-attendu') {
      const collection = String(constat.faits.collection ?? '');
      // Les constats que `regrouperLesCartesDAlias` réunit partagent une carte, ouverte par le premier ; chaque ligne garde sa case.
      const membres = regrouper ? groupesDAlias.get(constat.id) : undefined;
      const tete = membres?.[0] ?? constat;
      const carte = cartesDAlias.get(tete.id) ?? {
        sorte: 'modes' as const, cle: tete.id, groupe: 'alias' as const, mode: '', cran: '', cocheeParDefaut: (membres ?? [constat]).every(aliasCocheParDefaut), lignes: [] as LigneDeCorrection[],
        variable: nomDeLaVariableDe(tete),
        aliasAttendu: { constat: tete, collection, cibles: lireLesCiblesDAlias(tete), couleur: tete.faits.sorte === 'couleur' },
      };
      carte.lignes.push({
        id: correction.id, mode: correction.aRelire.axes?.mode ?? correction.cible.mode ?? '',
        ...(membres !== undefined && membres.length > 1 ? { variable: nomDeLaVariableDe(constat) } : {}),
        saisie: correction.aRelire.valeurSaisie !== undefined,
        avant: nomAvant(correction), apres: nomDeLaCible(correction), ...caseDeLigne(correction, constat),
      });
      if (!cartesDAlias.has(tete.id)) { cartesDAlias.set(tete.id, carte); modes.push(carte); }
    } else if (correction.sorte === 'alias-de-mode' && constat?.faits.genre === 'texte-avec-espace') {
      // Le rendu ne change que par l'espace retirée, qui est le défaut signalé : la carte arrive cochée.
      const carte = cartesDAlias.get(constat.id) ?? {
        sorte: 'modes' as const, cle: constat.id, groupe: 'textes' as const, mode: '', cran: '', cocheeParDefaut: true, jeu: true as const, lignes: [] as LigneDeCorrection[],
        variable: (typeof constat.faits.cle === 'string' ? noms.nom(constat.faits.cle) : null) ?? String(constat.faits.chemin ?? constat.faits.variable ?? ''),
        retraitDEspace: { constat },
      };
      carte.lignes.push({ id: correction.id, mode: correction.aRelire.axes?.mode ?? correction.cible.mode ?? '', avant: texteDeLaValeurSaisie(correction.aRelire.valeurSaisie), apres: correction.apres.nom });
      if (!cartesDAlias.has(constat.id)) { cartesDAlias.set(constat.id, carte); modes.push(carte); }
    } else if (correction.sorte === 'alias-de-mode') {
      const avant = (correction.avant ? noms.nom(correction.avant) : null) ?? correction.avant ?? '';
      const apres = (correction.apres.cle ? noms.nom(correction.apres.cle) : null) ?? correction.apres.nom;
      modes.push({
        sorte: 'modes',
        cle: correction.id,
        ...(constat?.faits.genre === 'alias-de-composant' ? { cocheeParDefaut: true } : {}),
        ...(constat?.faits.genre === 'lien-manquant' ? { groupe: 'manquantes' as const } : constat?.faits.genre === 'lien-a-corriger' ? { groupe: 'crans' as const } : {}),
        lien: constat?.faits.genre === 'lien-manquant' || constat?.faits.genre === 'lien-a-corriger' || constat?.faits.genre === 'alias-de-composant' || correction.id.startsWith('C82:lien-'),
        mode: correction.aRelire.axes?.mode ?? correction.cible.mode ?? '',
        variable: nom,
        cran: segments(apres).at(-1) ?? '',
        ...(correction.apres.cle === undefined && typeof correction.apres.valeur === 'number' ? { enDur: correction.apres.valeur } : {}),
        lignes: [{ id: correction.id, avant, apres, ...valeursEnPixels(constat?.faits) }],
      });
    } else if (correction.sorte === 'scope') {
      const avant = scopesDe(correction.avant);
      const apres = scopesDe(correction.apres.nom);
      const dossier = segments(nom).at(-2) ?? '';
      const collection = segments(nom).length > 1 ? segments(nom)[0] : '';
      const regroupe = `${collection}|${dossier}|${apres.join(',')}|${avant.join(',')}`;
      const carte = scopes.get(regroupe) ?? { dossier, collection, roles: [], avant, apres, lignes: [] };
      const role = segments(nom).slice(-2).join('/');
      if (!carte.roles.includes(role)) carte.roles.push(role);
      const viseePar = constat?.faits.viseePar;
      carte.lignes.push({ id: correction.id, avant: nom, apres: nom, viseePar: typeof viseePar === 'string' ? viseePar : null });
      scopes.set(regroupe, carte);
    }
  }
  return {
    variables: [...variables.values()].map((carte) => ({ sorte: 'variables' as const, ...carte })),
    crans: [...crans.values()].map((carte) => ({ sorte: 'crans' as const, ...carte })),
    modes,
    scopes: [...scopes].map(([regroupe, carte]) => ({ sorte: 'scopes' as const, cle: regroupe, ...carte })),
    styles: lireLesStylesLies(constats),
  };
}
