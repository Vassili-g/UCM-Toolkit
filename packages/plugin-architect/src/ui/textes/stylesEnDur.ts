/**
 * Les textes du constat C95 : un style local de texte ou d'ombre dont des champs sont en dur (P47, 3.10). Les phrases de la maquette validée
 * (`MAQUETTE-ARCHITECT-STYLES.html`) gardent leurs mots, sauf « champ », devenu « propriété » (P58 8.9) ; l'aide sur le mode du cadre et les
 * phrases d'une carte à plusieurs styles sont écrites pour leur lot.
 */
import type { CleDeChampDeStyle } from '@ucm-kit/core/controles';

/**
 * Le geste d'un C30 en structure libre, à la place de « Reliez-la à une variable, puis réexportez » du moteur, et celui d'un C95 à vérifier
 * (P58 4.5). Rangé ici pour que l'écran le lise sans importer le moteur du socle.
 */
export const ACTION_DU_C30_LIBRE = 'Une valeur écrite en dur peut rester ainsi. Liez-la à une variable si elle doit suivre vos tokens.';

const pluriel = (nombre: number): string => (nombre > 1 ? 's' : '');

const NOMS_DES_CHAMPS: Readonly<Record<CleDeChampDeStyle, string>> = {
  famille: 'Famille de police',
  graisse: 'Style de police',
  taille: 'Taille',
  interligne: 'Interligne',
  espacement: 'Espacement des lettres',
  'espacement-des-paragraphes': 'Espacement des paragraphes',
  'retrait-des-paragraphes': 'Retrait des paragraphes',
  couleur: 'Couleur',
  'decalage-x': 'Décalage horizontal',
  'decalage-y': 'Décalage vertical',
  flou: 'Flou',
  etalement: 'Étalement',
};

/** Un nombre à la française, sans zéro inutile : 27, 0,7. */
const nombre = (valeur: number): string => String(Math.round(valeur * 100) / 100).replace('.', ',');

const avecLOmbre = (nom: string, effet?: number): string => (effet === undefined ? nom : `${nom} de l’ombre ${effet}`);

export const TEXTES_STYLES = {
  categorieTextes: 'Textes',
  categorieOmbres: 'Ombres',
  /** « Taille », ou « Couleur de l'ombre 2 » quand le style porte plusieurs ombres. */
  nomDuChamp: (cle: CleDeChampDeStyle, effet?: number): string => avecLOmbre(NOMS_DES_CHAMPS[cle], effet),
  /** « Flou », ou « Flou de l'ombre 2 » : le style porte plusieurs ombres, et le champ dit laquelle. Partagé avec C96. */
  avecLOmbre,
  /** Une mesure en pixels, ou un pourcentage avec sa mesure en pixels quand elle sert à chercher les variables. */
  pixels: (valeur: number): string => `${nombre(valeur)} px`,
  pourcentage: (valeur: number, mesure?: number): string => (mesure === undefined ? `${nombre(valeur)} %` : `${nombre(valeur)} % (${nombre(mesure)} px)`),
  /** « Taille, 27 px en dur. » */
  champEnDur: (nom: string, valeur: string): string => `${nom}, ${valeur} en dur.`,
  /** Chaque valeur avec ses styles, quand les styles d'une carte n'ont pas la même valeur. */
  champEnDurDesStyles: (nom: string, valeurs: readonly (readonly [string, readonly string[]])[]): string => `${nom} en dur : ${valeurs.map(([valeur, styles]) => `${valeur} (${styles.join(', ')})`).join(' ; ')}.`,
  quoi: (champs: number, styles = 1): string => {
    if (styles > 1) return `Ces ${styles} styles ont ${champs === 1 ? 'une propriété' : `${champs} propriétés`} en dur.`;
    return champs === 1 ? 'Une propriété de ce style est en dur.' : `${champs} propriétés de ce style sont en dur.`;
  },
  publicationRefusee: (styles: number): string => `UCM Exporter refusera de publier ${styles > 1 ? 'ces styles' : 'ce style'} tant qu’une propriété reste en dur.`,
  publicationPossible: (styles: number): string => (styles > 1 ? 'UCM Exporter peut publier ces styles avec leurs valeurs en dur.' : 'UCM Exporter peut publier ce style avec ses valeurs en dur.'),
  titreDesVariables: 'Variables de même valeur',
  aucuneVariable: 'Aucune variable de même valeur.',
  voirLesSuivantes: (suivantes: number): string => `Voir ${suivantes} autre${pluriel(suivantes)} variable${pluriel(suivantes)}`,
  /** Le mode de chaque valeur vient de la variable : « 27 px, mode Bureau » ou « 27 px, modes Bureau, Mobile ». */
  valeurEtModes: (valeur: string, modes: readonly string[]): string => `${valeur}, mode${pluriel(modes.length)} ${modes.join(', ')}`,
  geste: 'Reliez chaque propriété en dur à une variable dans Figma.',
  /** L'aide d'un style rangé par point de rupture : le mode du cadre qui l'emploie fixe la valeur une fois le champ lié. */
  aideDuMode: 'Une fois la propriété liée, le mode du cadre fixe sa valeur. Vérifiez les usages et les modes avant de lier.',
  nomDeLaCarte: (nom: string, champs: number): string => `${nom}, ${champs} propriété${pluriel(champs)} en dur`,
};
