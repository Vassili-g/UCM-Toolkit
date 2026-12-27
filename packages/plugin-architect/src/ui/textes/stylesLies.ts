/**
 * Les textes du constat C96 : un champ de style local de texte ou d'ombre lié à une variable que les collections du fichier ne portent
 * pas (P53, 2.1). Les catégories Textes et Ombres, le nom d'un champ à l'ombre et les valeurs en pixels sont ceux de C95
 * (`stylesEnDur.ts`) ; ce fichier ne dit que ce que C96 ajoute, et les styles rangés par écran (C63 `style-du-mode`).
 */
import { enListe, type ChampDeJeu } from '@ucm-kit/core/controles';

import { TEXTES_STYLES } from './stylesEnDur';

/** Le libellé d'un champ du kit (« taille ») en tête de ligne, avec l'ombre quand le style en lie plusieurs. */
const nomDuChamp = (libelle: string, effet?: number): string => TEXTES_STYLES.avecLOmbre(`${libelle.charAt(0).toLocaleUpperCase('fr')}${libelle.slice(1)}`, effet);

/** La propriété qui diffère des autres styles de même nom, avec le pronom qui la reprend. */
const PROPRIETES: Readonly<Record<ChampDeJeu, readonly [string, 'celle' | 'celui']>> = {
  famille: ['La police', 'celle'],
  graisse: ['Le style de police', 'celui'],
  taille: ['La taille', 'celle'],
  interligne: ['L’interligne', 'celui'],
  espacement: ['L’espacement des lettres', 'celui'],
  'espacement-des-paragraphes': ['L’espacement des paragraphes', 'celui'],
  'retrait-des-paragraphes': ['Le retrait des paragraphes', 'celui'],
};

export const TEXTES_STYLES_LIES = {
  // La ligne des modes de la page Library (P58 8.9), et la ligne d'un dossier, que les nuances d'une règle d'alias reprennent.
  proposerDesVariablesDe: 'Proposer des variables de ',
  pourLesTailles: ' pour les tailles',
  proposerDesVariablesPourLesTailles: 'Proposer des variables pour les tailles',
  choisirLaCollection: 'Choisissez la collection qui a un mode par taille d’écran.',
  collectionDesVariables: 'Collection des variables ',
  choisir: 'Choisir',
  dossier: 'Dossier ',
  pourLeMode: ' pour le mode ',
  sansMode: ' sans mode',
  aucunMode: 'Aucun mode',
  /** La question unique des styles rangés par écran dont une seule variable a les valeurs (P58, 11.6). */
  parEcran: {
    titre: (noms: readonly string[], deTaille: boolean): string => `${deTaille ? 'Les tailles' : 'Les propriétés'} ${noms.length === 1 ? `du style ${noms[0]}` : `de ${noms.length} styles`} sont écrites sans variable`,
    description: (dossiers: readonly string[]): string => `Chaque style existe en ${enListe(dossiers)}. Des variables ont les mêmes valeurs dans les modes correspondants.`,
    // TODO(texte) : la maquette validée dit « dans un frame sans mode » sur chaque ligne.
    sansMode: (modes: readonly string[]): string => `Sans mode sur le frame, un style lié prend la valeur du mode par défaut ${modes.length === 1 ? modes[0] : 'de sa collection'}.`,
    lier: 'Lier les styles aux variables',
    garder: 'Garder les valeurs actuelles',
    // TODO(texte)
    sansVariable: (styles: number, champs: readonly string[]): string => `Pour ${styles === 1 ? 'un style' : `${styles} styles`}, aucune variable n’a la même valeur (${enListe(champs)}). Ces valeurs restent identiques.`,
  },
  // Un nom de style dont un champ a plusieurs variables possibles.
  // TODO(texte)
  titreDuJeu: (noms: readonly string[]): string => (noms.length === 1 ? `Plusieurs variables ont la même valeur que le style ${noms[0]}` : `Pour chacun des ${noms.length} styles, plusieurs variables ont la même valeur`),
  consequenceDuMode: 'Le mode du cadre détermine la valeur après le lien à une variable.',
  sansVariable: 'Aucune variable ne correspond à cette valeur.',
  choisirLaVariable: 'Choisissez la variable dans le panneau du style de Figma.',
  valeurEtStyles: (valeur: string, styles: readonly string[]): string => `${valeur} (${styles.join(', ')})`,
  valeurs: (valeurs: readonly string[]): string => valeurs.join(' ; '),
  differeDesAutres: (cle: ChampDeJeu, nom: string): string => `${PROPRIETES[cle][0]} de ce style diffère de ${PROPRIETES[cle][1]} des autres styles nommés ${nom}.`,
  automatique: 'Automatique',
  nomDuChamp,
  titre: (style: string): string => `UCM Exporter ne peut pas publier ${style}`,
  quoi: (champs: number): string => (champs === 1
    ? 'Une propriété de ce style est liée à une variable absente des collections du fichier.'
    : `${champs} propriétés de ce style sont liées à des variables absentes des collections du fichier.`),
  titreDuChamp: 'Propriété',
  variableIllisible: 'Variable illisible.',
  aucuneProposition: 'Aucune proposition.',
  aucuneVariable: 'Aucune variable locale de même nom.',
  plusieursVariables: (candidats: number): string => `${candidats} variables locales de même nom.`,
  memeValeur: 'Même valeur.',
  /** Un nom identique avant et après : seule la provenance de la variable change. */
  horsDuFichier: 'hors du fichier',
  dansLeFichier: 'dans ce fichier',
  /** Pour les champs sans proposition : le geste se fait dans le panneau du style de Figma. */
  geste: (champs: number): string => `Reliez ${champs === 1 ? 'la propriété' : 'chaque propriété'} sans proposition à une variable locale, dans le panneau du style de Figma.`,
};
