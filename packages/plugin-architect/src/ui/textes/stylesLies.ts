/**
 * Les textes du constat C96 : un champ de style local de texte ou d'ombre lié à une variable que les collections du fichier ne portent
 * pas (P53, 2.1). Les catégories Textes et Ombres, le nom d'un champ à l'ombre et les valeurs en pixels sont ceux de C95
 * (`stylesEnDur.ts`) ; ce fichier ne dit que ce que C96 ajoute. Chaque phrase est à valider par le mainteneur.
 */
import { TEXTES_STYLES } from './stylesEnDur';

/** Le libellé d'un champ du kit (« taille ») en tête de ligne, avec l'ombre quand le style en lie plusieurs. */
const nomDuChamp = (libelle: string, effet?: number): string => TEXTES_STYLES.avecLOmbre(`${libelle.charAt(0).toLocaleUpperCase('fr')}${libelle.slice(1)}`, effet);

export const TEXTES_STYLES_LIES = {
  modesDesJeux: 'Modes des jeux',
  aideDesModes: 'Quand chaque dossier de styles correspond à un mode d’une collection, une seule variable peut porter la taille d’un jeu dans tous les modes. Architect propose alors de lier les champs en dur à cette variable.',
  suiventLesModes: 'Les dossiers de styles suivent les modes de ',
  suitLeMode: ' suit le mode ',
  aucunMode: 'Aucun mode',
  compteDesModes: (nombre: number, sur: number): string => `${nombre} dossiers sur ${sur} portent le nom d’un mode`,
  compteDesStyles: (nombre: number, enDur: boolean): string => `${nombre} ${nombre === 1 ? 'style' : 'styles'}${enDur ? ', laissés en dur' : ''}`,
  champsDuJeu: (styles: number, jeu: string, champs: number, collection: string, plusieurs: boolean): string => `Ces ${styles === 2 ? 'deux' : styles} styles du jeu ${jeu} ont ${champs} ${champs === 1 ? 'champ en dur' : 'champs en dur'}. ${plusieurs ? 'Plusieurs variables' : 'Une variable'} de ${collection} ${plusieurs ? 'valent' : 'vaut'} leur valeur dans chaque mode.`,
  consequenceDuMode: 'Une fois le champ lié, le mode du cadre choisit la valeur.',
  appliquerLesChamps: 'Cochez les champs à lier, puis cliquez sur Appliquer.',
  memesValeurs: 'Mêmes valeurs dans chaque mode.',
  sansVariable: 'Aucune variable de même valeur.',
  choisirLaVariable: 'Choisissez la variable à lier dans le panneau du style de Figma.',
  jeu: 'Ce champ diffère des autres styles du jeu. Appliquez leur valeur ou leur variable.',
  automatique: 'Automatique',
  nomDuChamp,
  quoi: (champs: number): string => (champs === 1
    ? 'Un champ de ce style est lié à une variable qui n’est pas dans les collections du fichier.'
    : `${champs} champs de ce style sont liés à des variables qui ne sont pas dans les collections du fichier.`),
  consequence: 'UCM Exporter refusera de publier ce style tant qu’il vise ces variables.',
  titreDuChamp: 'Champ',
  variableIllisible: 'Variable illisible.',
  aucuneProposition: 'Aucune proposition.',
  aucuneVariable: 'Aucune variable locale de même nom.',
  plusieursVariables: (candidats: number): string => `${candidats} variables locales de même nom.`,
  memeValeur: 'Même valeur.',
  /** Un nom identique avant et après : seule la provenance de la variable change. */
  horsDuFichier: 'hors du fichier',
  dansLeFichier: 'dans ce fichier',
  /** Pour les champs sans proposition : le geste se fait dans le panneau du style de Figma. */
  geste: (champs: number): string => `Reliez ${champs === 1 ? 'le champ' : 'chaque champ'} sans proposition à une variable locale, dans le panneau du style de Figma.`,
};
