/**
 * Les textes du constat C95 : un style local de texte ou d'ombre dont des propriétés n'ont pas de variable (P47, 3.10 ; P58, 11.2).
 */
import type { CleDeChampDeStyle } from '@ucm-kit/core/controles';

/**
 * Le geste d'un C30 en structure libre, à la place de « Reliez-la à une variable, puis réexportez » du moteur. Rangé ici pour que l'écran le lise sans importer le moteur du socle.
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

/** Une seule propriété sans variable, telle que le titre la compte. */
const UNE_PROPRIETE: Readonly<Record<CleDeChampDeStyle, string>> = {
  famille: 'une famille de police', graisse: 'un style de police', taille: 'une taille', interligne: 'un interligne', espacement: 'un espacement des lettres',
  'espacement-des-paragraphes': 'un espacement des paragraphes', 'retrait-des-paragraphes': 'un retrait des paragraphes',
  couleur: 'une couleur', 'decalage-x': 'un décalage horizontal', 'decalage-y': 'un décalage vertical', flou: 'un flou', etalement: 'un étalement',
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
  /** « Taille : 27 px » */
  champEnDur: (nom: string, valeur: string): string => `${nom} : ${valeur}`,
  /** Chaque valeur avec ses styles, quand les styles d'une carte n'ont pas la même valeur. */
  champEnDurDesStyles: (nom: string, valeurs: readonly (readonly [string, readonly string[]])[]): string => `${nom} : ${valeurs.map(([valeur, styles]) => `${valeur} (${styles.join(', ')})`).join(' ; ')}`,
  /** « 4 styles d’ombre ont une couleur sans variable » */
  titre: (champs: readonly CleDeChampDeStyle[], styles: number, sorte: 'texte' | 'ombre'): string =>
    `${styles > 1 ? `${styles} styles ${sorte === 'ombre' ? 'd’ombre' : 'de texte'} ont` : 'Ce style a'} ${champs.length === 1 ? UNE_PROPRIETE[champs[0]] : `${champs.length} propriétés`} sans variable`,
  /** `valeurs` : les valeurs de la carte ; `trouvees` : celles qu'une variable porte. */
  variables: (valeurs: number, trouvees: number, couleurs = false): string => {
    if (trouvees === 0) return `Aucune variable n’a ${valeurs === 1 ? `cette ${couleurs ? 'couleur' : 'valeur'}` : `ces ${couleurs ? 'couleurs' : 'valeurs'}`}.`;
    return trouvees < valeurs ? 'Des variables ont une partie de ces valeurs.' : valeurs === 1 ? 'Cette valeur existe en variable.' : 'Ces valeurs existent en variables.';
  },
  publicationRefusee: (styles: number): string => `UCM Exporter refusera de publier ${styles > 1 ? 'ces styles' : 'ce style'} tant qu’une propriété est sans variable.`,
  publicationPossible: (styles: number): string => `UCM Exporter peut publier ${styles > 1 ? 'ces styles' : 'ce style'} ainsi.`,
  titreDesVariables: 'Variables de même valeur',
  aucuneVariable: 'Aucune variable de même valeur.',
  voirLesSuivantes: (suivantes: number): string => `Voir ${suivantes} autre${pluriel(suivantes)} variable${pluriel(suivantes)}`,
  /** Le mode de chaque valeur vient de la variable : « 27 px, mode Bureau » ou « 27 px, modes Bureau, Mobile ». */
  valeurEtModes: (valeur: string, modes: readonly string[]): string => `${valeur}, mode${pluriel(modes.length)} ${modes.join(', ')}`,
  geste: 'Reliez chaque propriété à une variable dans Figma.',
  creerOuGarder: (valeurs: number): string => (valeurs === 1 ? 'Créez la variable dans Figma ou gardez la valeur.' : 'Créez les variables dans Figma ou gardez les valeurs.'),
  garder: (valeurs: number): string => (valeurs === 1 ? 'Garder la valeur' : 'Garder les valeurs'),
  /** L'aide d'un style rangé par point de rupture : le mode du cadre qui l'emploie fixe la valeur une fois le champ lié. */
  aideDuMode: 'Une fois la propriété liée, le mode du cadre fixe sa valeur. Vérifiez les usages et les modes avant de lier.',
};
