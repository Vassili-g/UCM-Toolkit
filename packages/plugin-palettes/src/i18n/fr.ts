/**
 * Textes français de l'interface et des planches. La relecture se trouve dans
 * `docs/notes/Recherches/Plugin Palettes/TEXTES-A-VALIDER.md`.
 * Un message a trois parties : où, quoi, geste.
 *
 * Les clés `soft`, `vivid`, `light`, `dark` et les codes d'emploi restent
 * ceux des données ; seul leur affichage se traduit ici.
 */
import { BORNES_DES_CRANS_LIBRES, MINIMUMS_ADMIS, SEUIL_TEXTE_AAA, SEUILS_PAR_USAGE, TYPES_D_ALERTE, glypheDuSigne, libellesDesVariables, MODES as MODES_DU_REFERENTIEL, type EncartDeMesure, type Mention, type Morceau, type VariableLibellee } from '@ucm-kit/core/referentiel';
import { carteDuGroupe, collectionCitee, couleurCitee, intensiteCitee, copieSansCouleurDesOrigines, paletteCitee, quoiDeLaCouche, texteDesMorceaux, themeCite, variableCitee } from './objetsDeConstat';
import { borne, nombreBrut, seuil } from './nombres';
import type { ChampDePalette } from '../importation';
import type { IssueDeLaPage } from '../ecriture/planche';
import type { EtatDuCadre } from '../planche/fraicheur';
import {
  CRANS_DU_TEXTE_DES_BOUTONS,
  FORMAT_RECETTE,
  ecrireArrondi,
  ecrireContraste,
  BORNES_DES_REGLAGES,
  BORNES_DU_COLOR_SHIFT,
  TABLE_DES_DOSSIERS,
  niveauxWcag,
  sensDuTheme,
  type Alerte,
  type Ancrage,
  type Bout,
  type CauseDeLaBorne,
  type Designation,
  type GrandeurDuColorShift,
  type ManqueDeGarantie,
  type Mode,
  type NiveauxWcag,
  type Palette,
  type Intensite,
  type Profil,
  type Recette,
  type Refus,
  type RegleRecette,
  type TexteDesBoutons,
  type VariableDePalette,
  rangDuCranLeger,
} from 'ucm-couleur';

import { fondDeLaPromesse } from '../presentation';
import type { CibleDAction, EtatDeLaFiche, EtatDesTokens, GroupeDePromesses, Verdict } from '../presentation';
import type { RefusDeDestination } from '../variables/destination';
import type { FormeGroupee } from '../variables/detection';
import type { Vision } from '../vision';

/** Les repères que le kit définit : la référence, et deux profils presque identiques. */
const REFERENCE = glypheDuSigne('reference');
const CONFONDUS = glypheDuSigne('confondus');

/** Le repli texte des verdicts, tel que le kit le définit pour les alertes : la coche de « tenu », la croix de « bloquant ». */
function texteDuVerdict(id: 'tenu' | 'bloquant'): string {
  const type = TYPES_D_ALERTE.find((candidat) => candidat.id === id);
  if (!type) throw new Error(`type d'alerte inconnu : ${id}`);
  return type.texte.brut;
}
const COCHE = texteDuVerdict('tenu');
const CROIX = texteDuVerdict('bloquant');

export const TEXTES = {
  numeroDeNuance: (numero: number) => `nuance ${numero}`,
  langue: 'Langue',
  langueNonRangee: "Langue non enregistrée. Réessayez.",
  reessayerLangue: 'Réessayer l’enregistrement de la langue',
  titre: 'UCM Palettes',
  titreConfiguration: 'Configuration',
  // [ENT-20] : les deux onglets de la Configuration et la phrase de chacun.
  etiquetteDesOngletsDeLaConfiguration: 'Configuration',
  ongletConfigurationPalettes: 'Palettes',
  ongletConfigurationGeneral: 'Général',
  phraseConfigurationPalettes: 'Les réglages par défaut de toutes les palettes du fichier.',
  phraseConfigurationGeneral: 'Les réglages du plugin sur ce poste.',
  largeurDeLaFenetre: (largeur: number) => `${largeur} px`,
  etiquetteDesOnglets: 'Navigation du plugin',
  // N130. Les clés portent le nom de leur module (Q6.1).
  ongletCreation: 'Création',
  ongletVerification: 'Vérification',
  ongletHarmonisation: 'Comparaison',
  ongletGestion: 'Gestion',
  lectureEnCours: 'Chargement des palettes et des réglages…',
  choisirUnePalette: 'Choisir une palette',
  // N134 : le sélecteur sans palette choisie, puis l'invitation dessous (maquette Z3.3, D1, texte a).
  selectionnerUnePalette: 'Sélectionner une palette',
  // L'encart d'un fichier sans palette ([UI-22]).
  premierePaletteTitre: 'Créez votre première palette',
  premierePalette: 'Partez d’une couleur de référence. Le plugin calcule ses nuances et vérifie leurs contrastes.',
  invitationTitre: 'Choisissez une palette',
  invitation: "Sélectionnez une palette ou créez-en une avec « Nouvelle palette ».",
  // L'accueil de Création, quand la recette porte des palettes et qu'aucune n'est ouverte.
  accueilConsigne: 'Partez d’une couleur de référence.',
  accueilVosPalettes: 'Vos palettes',
  dessiner: 'Générer sur Figma',
  prete: 'Prête',
  reference: 'Couleur de référence',
  nom: 'Nom de la palette',
  apercu: 'Aperçu des nuances',
  modesDeLApercu: 'Thème de l’aperçu',
  modeClair: 'Thème Light',
  modeSombre: 'Thème Dark',
  // Les segments de la bascule du titre de la palette, sous le libellé « Aperçu ».
  modeClairCourt: 'Light',
  modeSombreCourt: 'Dark',
  titrePromesses: "Contrastes à corriger",
  titreAlertes: 'Points à vérifier',
  titreNotices: 'À savoir',
  // N075, N086 : le bouton de la barre, puis le titre de la carte qu'il ouvre.
  nouvellePalette: 'Nouvelle palette',
  titreDeLaCreation: 'Nouvelle palette',
  creer: 'Créer la palette',
  annuler: 'Annuler',
  gestesDeLaPalette: 'Actions sur la palette',
  dupliquer: 'Dupliquer la palette',
  supprimer: 'Supprimer la palette',
  // Lot 4 : la barre rend la palette à son état d'ouverture, puis la rétablit.
  annulerLesModifications: 'Annuler les modifications',
  retablir: 'Rétablir',
  modificationsAnnulees: 'Modifications annulées',
  modificationAnnulee: 'Modification annulée',
  modificationRetablie: 'Modification rétablie',
  recharger: 'Recharger les palettes',
  // N070, N071 : la sortie d'un conflit d'enregistrement (V12.1).
  exporterLeBrouillon: 'Exporter mes modifications',
  conflitEnCours: 'Exportez vos modifications ou rechargez les palettes avant d’enregistrer, d’importer ou de générer.',
  detailTechnique: 'Détail technique',
  boutonConfiguration: 'Configuration',
  ouvrirLaConfiguration: 'Ouvrir la configuration',
  retour: "Retour aux palettes",
  // N102 : le bilan d'une palette libre, à la place des résultats Soft et Vivid (W3.5, W6.6).
  paletteLibre: (nombre: number) => `Palette libre · ${nombre} nuances`,
} as const;

/**
 * Le verdict d'une palette dans le sélecteur ([UI-23], [VER-19]) : les mots que
 * l'assistance technique lit à la place du signe ✓, ! ou ✗.
 */
export const VERDICT_EN_MOTS: Record<Verdict, string> = {
  succes: 'rien à corriger',
  avertissement: 'points à vérifier',
  danger: 'contrastes à corriger',
};

/** Le nom accessible du bouton du sélecteur quand une palette est ouverte ([UI-23]). */
export function paletteOuverteEcrite(nom: string, verdict: string): string {
  return `Choisir une palette. Palette ouverte : ${nom}, ${verdict}`;
}

/**
 * Le titre de premier rang de l'onglet Création et les titres de ses cartes
 * (N076, N077, N027).
 */
export const TEXTES_DE_L_ONGLET = {
  titre: (nom: string) => `Palette ${nom}`,
  configuration: 'Configuration de la palette',
  apercu: 'Aperçu',
  sousTitreDeLApercu: "Les nuances sur le fond de la page",
  garanties: 'Garanties de contraste',
  derive: 'Color shift',
  sousTitreDeLaDerive: `Ajuster les nuances autour de la référence ${REFERENCE}`,
  sousTitreDesGaranties: "Les contrastes de chaque variable",
} as const;

/** Le pied de l'onglet Création ([UI-18]). */
export const TEXTES_DU_PIED = {
  region: 'Bilan de la palette',
  verifier: 'Vérifier',
} as const;

/** Le nom d'une vision des couleurs. La troisième simule la tritanomalie sévère : les auteurs du modèle excluent la tritanopie (`src/vision.ts`). */
const NOM_DES_VISIONS: Record<Vision, string> = { normale: 'Normale', deuteranopie: 'Deutéranopie', protanopie: 'Protanopie', tritanomalie: 'Tritanomalie' };

export const TEXTES_DE_L_HARMONISATION = {
  intensite: 'Intensité de l’aperçu',
  bilan: (nombre: number) => nombre === 0 ? 'Toutes vos palettes se distinguent'
    : `${nombre} ${nombre === 1 ? 'paire' : 'paires'} de palettes trop proches`,
  /** Le texte des pastilles d'une paire et des aplats de la liste. */
  echantillon: 'Aa',
  /** [UI-40] La carte des paires de palettes trop proches. */
  paires: {
    titre: 'Palettes trop proches',
    sousTitre: 'Difficiles à distinguer dans vos composants',
    resume: (nombre: number) => `${nombre} ${nombre === 1 ? 'paire' : 'paires'}`,
    noms: (a: string, b: string) => `${a} et ${b}`,
    constat: (presqueIdentiques: boolean) => `Rampes trop proches${presqueIdentiques ? ' · presque identiques' : ''}`,
    comparer: 'Comparer',
    separee: 'Se distinguent maintenant',
    comparerLaPaire: (a: string, b: string) => `Comparer ${a} et ${b}`,
  },
  /** [UI-40] La carte qui liste les palettes et en fait cocher de deux à quatre. */
  liste: {
    titre: 'Vos palettes',
    sousTitre: (premier: number, dernier: number, mode: Mode) => `Les nuances de ${premier} à ${dernier}, en ${NOM_DU_MODE[mode]}`,
    resume: (nombre: number) => `${nombre} palettes`,
    aide: 'Cochez de 2 à 4 palettes pour les comparer et les régler.',
    aucuneCochee: 'Aucune palette cochée',
    cochees: (nombre: number) => `${nombre} ${nombre === 1 ? 'cochée' : 'cochées'}, 4 au plus`,
    quatreAuPlus: 'Quatre palettes au plus : décochez-en une.',
    toutDecocher: 'Tout décocher',
    tropProcheDe: (noms: readonly string[]) => {
      const cible = noms.reduce((texte, nom, rang) => rang === 0 ? nom : `${texte}${rang === noms.length - 1 ? ' et ' : ', '}${nom}`, '');
      return /^[aeiouyh]/i.test(noms[0].normalize('NFD')) ? `Trop proche d’${cible}` : `Trop proche de ${cible}`;
    },
  },
  /**
   * [UI-41] La carte qui compare les palettes cochées. Un constat se rend en
   * segments : les rangs impairs s'écrivent en gras (les noms de palettes).
   */
  comparaison: {
    titre: 'Aperçu',
    sousTitre: 'Les palettes cochées, côte à côte',
    resume: (nombre: number) => `${nombre} palettes`,
    affichage: 'Affichage de la comparaison',
    couleurs: 'Couleurs',
    gris: 'Niveaux de gris',
    valider: 'Valider',
    annuler: 'Annuler',
    message: 'Message enregistré',
    lien: 'En savoir plus',
    libre: 'Palette libre : pas de composants',
    constats: {
      paire: (a: string, b: string, sansSortie: boolean) => [
        '', `${a} et ${b}`,
        ` : rampes trop proches. ${sansSortie
          ? 'Aucune teinte de la course ne les sépare : changez la saturation ou la luminosité de l’une d’elles.'
          : 'Sortez la teinte de l’une d’elles de la zone hachurée, dans Réglages.'}`,
      ],
      separee: (a: string, b: string) => ['', `${a} et ${b}`, ' se distinguent maintenant.'],
      distinctes: 'Ces palettes se distinguent, en Light et en Dark.',
      saturation: (intensite: Profil, terne: string, vive: string) => [`En ${NOM_DU_PROFIL[intensite]}, `, terne, ' est la plus terne et ', vive, ' la plus vive.'],
      luminosite: (intensite: Profil, palette: string, sens: 'claire' | 'foncee') => [`En ${NOM_DU_PROFIL[intensite]}, `, palette, ` est plus ${sens === 'claire' ? 'claire' : 'foncée'} que les autres.`],
    },
  },
  /** [UI-42] La carte qui règle la teinte, la saturation et la luminosité des palettes cochées. */
  reglages: {
    titre: 'Réglages',
    sousTitre: 'Teinte, saturation et luminosité de chaque palette',
    uneIntensite: 'une intensité',
    palette: 'Palette à régler',
    annuler: 'Annuler les modifications',
    figee: 'Palette figée : ses couleurs ne se règlent pas.',
    marque: (nom: string, valeur: string) => `${nom} : ${valeur}`,
  },
  /** [UI-43] La carte qui montre la teinte de chaque palette sur un cercle et la règle par un point. */
  roue: {
    titre: 'Roue des teintes',
    sousTitre: 'Glissez un point pour régler la teinte de sa palette',
    vision: 'Vision',
    nomDeLaVision: 'Vision des couleurs',
    visions: NOM_DES_VISIONS,
    resume: (vision: Vision) => `Vision ${NOM_DES_VISIONS[vision].toLowerCase()}`,
    nomDuPoint: (nom: string) => `Teinte de ${nom}`,
    paireTropProche: (a: string, b: string) => `${a} et ${b} : trop proches`,
  },
};

/** Le nom accessible de l'onglet Vérification, complété du bilan de la palette ouverte : « Vérification, 1 garantie manquée ». */
export function nomDeLOngletVerification(manquees: number, alertes: number): string {
  if (manquees > 0) return `Vérification, ${manquees} ${manquees === 1 ? 'garantie manquée' : 'garanties manquées'}`;
  if (alertes > 0) return `Vérification, ${alertes} ${alertes === 1 ? 'alerte' : 'alertes'}`;
  return 'Vérification, tout tient';
}

/** L'onglet Vérification ([VER-18]) : son verdict et son pied. */
export const TEXTES_DE_LA_VERIFICATION = {
  region: 'Suite de la vérification',
  tenue: 'La palette tient ses garanties.',
  manquee: 'Corrigez la palette dans Création, ou écrivez-la telle quelle dans Gestion.',
  libre: 'Une palette libre n’a pas de garantie à vérifier.',
  versGestion: 'Passer à Gestion',
  versCreation: 'Retour à Création',
} as const;

/** Le verdict de l'onglet Vérification : « 100 garanties tenues », « 2 garanties manquées sur 100 ». */
export function verdictDesGaranties(garanties: number, manquees: number): string {
  if (manquees === 0) return `${garanties} ${garanties === 1 ? 'garantie tenue' : 'garanties tenues'}`;
  return `${manquees} ${manquees === 1 ? 'garantie manquée' : 'garanties manquées'} sur ${garanties}`;
}

/** Sous le verdict : « Aucun point à vérifier », « 1 point à vérifier », « 3 points à vérifier ». */
export function pointsDuVerdict(nombre: number): string {
  if (nombre === 0) return 'Aucun point à vérifier';
  return nombre === 1 ? '1 point à vérifier' : `${nombre} points à vérifier`;
}

/**
 * Le bilan du pied ([UI-18]) : « 100 garanties tenues · aucune alerte »,
 * « 2 garanties manquées sur 100 · 1 alerte », « Palette libre · 2 alertes ».
 */
export function bilanDuPied(garanties: number, manquees: number, alertes: number, libre: boolean): string {
  const lesAlertes = alertes === 0 ? 'aucune alerte' : alertes === 1 ? '1 alerte' : `${alertes} alertes`;
  if (libre) return `Palette libre · ${lesAlertes}`;
  if (manquees === 0) return `${garanties} ${garanties === 1 ? 'garantie tenue' : 'garanties tenues'} · ${lesAlertes}`;
  return `${manquees} ${manquees === 1 ? 'garantie manquée' : 'garanties manquées'} sur ${garanties} · ${lesAlertes}`;
}

/** Le titre d'un groupe de messages et son nombre ([VER-14]) : « Promesses à corriger · 2 ». */
export function titreDeGroupe(titre: string, nombre: number): string {
  return `${titre} · ${nombre}`;
}

/** Le libellé du lien qu'un message pose vers un réglage ([VER-15]). */
export const LIBELLES_DES_CIBLES: Record<CibleDAction, string> = {
  reference: 'Changer la couleur de référence',
  'saturation-palette': 'Ajuster la saturation',
  'intensites-palette': 'Ajuster le réglage global',
  derive: 'Ajuster le Color shift',
  'luminosite-commune': 'Ajuster la luminosité des nuances',
  fonds: 'Changer les couleurs de fond',
  'intensites-communes': 'Ajuster les intensités communes',
  'ajuster-reference': 'Ajuster la référence',
};

/** Les libellés de la Configuration (section 8.3), dans l'ordre du panneau. */
export const TEXTES_DE_CONFIGURATION = {
  courbes: 'Luminosité des nuances',
  cran: 'Nuance',
  clair: 'Thème Light',
  sombre: 'Thème Dark',
  parts: 'Intensités',
  seuilProfilsConfondus: 'Écart minimal entre soft et vivid',
  fonds: 'Couleurs de fond',
  fondDuMode: { light: 'Fond de la page, thème Light', dark: 'Fond de la page, thème Dark' },
  seuilsDeContraste: "Contrastes minimums",
  seuilTexte: 'Texte',
  seuilNonTexte: 'Éléments graphiques',
  couleursProches: 'Détection des couleurs proches',
  seuilPalettesProches: 'Écart minimal entre deux palettes',
  sansRecette: "Palettes et réglages illisibles. Importez une sauvegarde valide.",
  aideCourbes: "Luminosité de 0 à 1, pour toutes les palettes.",
  aideEcarts: "Un seuil plus élevé signale davantage de couleurs proches. L’écart se mesure en ΔEok.",
  aideMinimums: "Le minimum du texte déplace les nuances de texte jusqu’à ce qu’elles l’atteignent. Le minimum des éléments graphiques ne change que le résultat des garanties. Aucun minimum ne descend sous le niveau AA.",
  retablir: 'Par défaut',
  // N059 : la garantie des courbes ne remplace pas celles des palettes (V9.4).
  garantieCommune: "Vérification sur toutes les teintes. Vérifiez aussi la carte « Garanties de contraste » de chaque palette.",
  // N060, réécrit en W6.4 : « Par défaut » des courbes, quand la liste des nuances vient d'un import.
  courbesSansDefaut: "Aucune courbe par défaut pour cette liste de nuances importée.",
  // N091 : le titre de chaque ligne de la table des courbes, et le nom de la table (W4.3).
  courbeDuMode: { light: 'Light', dark: 'Dark' },
  tableDesCourbes: 'Luminosité de chaque nuance, Light puis Dark',
  // N092 : l'aide de chaque seuil, sous son libellé (W4.4).
  aideSeuilTexte: 'Pour le texte des boutons, le texte sur fond teinté et le texte coloré.',
  aideSeuilNonTexte: 'Pour le bouton, les contours et l’anneau de focus.',
  aideProfilsConfondus: 'Mesuré entre les deux profils d’une même nuance.',
  aidePalettesProches: "Compare les boutons pleins et les fonds teintés, en Light et en Dark, en Vivid ou dans l’intensité unique. Les fonds teintés se comparent à 20 % de ce seuil.",
  // Les fonds du thème Dark, dans la carte Intensités ([MOT-28], maquette Y2.5).
  fondsSombres: 'Fonds du thème Dark',
  aideFondsSombres: "Intensité conservée à la nuance 50 en Dark. Elle augmente jusqu’à 100 % à la nuance 400. Aucun effet en Light.",
  // La carte « Contenu des planches » ([PLA-28], maquette Y2.3, C1).
  contenu: 'Contenu des planches',
  // N061 : les unités des mesures avancées (V9.8).
  uniteDeContraste: ':1',
  uniteDEcart: 'ΔEok',
} as const;

/** Un nombre de calques, les milliers séparés par une espace fine. */
const milliers = (nombre: number): string => String(nombre).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

/** La carte « Contenu des planches » de la Configuration ([PLA-28], maquette Y2.3, C1). */
export const TEXTES_DU_CONTENU = {
  parties: 'Parties d’un cadre',
  themes: 'Thèmes',
  lignes: {
    rampes: { nom: 'En-tête et rampes', aide: 'Nom, référence, et les pastilles que la création des variables lit' },
    note: { nom: 'Note sous les rampes', aide: `${REFERENCE} et ${CONFONDUS} expliqués` },
    usages: { nom: 'Quelle nuance pour quel usage', aide: 'Les spécimens et leurs garanties, par profil' },
    grilles: { nom: 'Contrastes, nuance par nuance', aide: 'Les grilles de chaque rampe' },
    light: { nom: 'Thème Light', aide: (fond: string) => `Fond ${fond}` },
    dark: { nom: 'Thème Dark', aide: (fond: string) => `Fond ${fond}` },
  },
  auMoinsUnTheme: ' · au moins un thème',
  calques: (nombre: number) => `${milliers(nombre)} calques`,
  toutGenere: 'Tout est généré.',
  effet: (palette: string, complet: number, choisi: number) => `Les cadres déjà générés passeront « À actualiser ». Cadre de ${palette} : ${milliers(complet)} → ${milliers(choisi)} calques.`,
  resume: {
    tout: 'Tout est généré',
    note: 'Sans note',
    usages: 'Sans usages',
    grilles: 'Sans grilles',
    light: 'Thème Dark seul',
    dark: 'Thème Light seul',
  },
} as const;

/** Le choix du préréglage, en tête de « Luminosité des nuances », et ce qu'il changerait (W6.4, N104). */
export const TEXTES_DU_PREREGLAGE = {
  libelle: 'Nombre de nuances',
  option: (nombre: number) => `${nombre} nuances`,
  importee: 'Liste importée : aucun préréglage ne la reconnaît.',
  appliquer: (nombre: number) => `Passer à ${nombre} nuances`,
  annuler: 'Annuler',
  rolesGardes: 'Les rôles gardent leurs numéros.',
} as const;

/** Une luminosité de la courbe inversée : deux décimales au moins, trois au plus (« 0,50 », « 0,745 »). */
function luminositeInverseeEcrite(valeur: number): string {
  const milliemes = Math.round(valeur * 1000);
  return borne(milliemes / 1000, 'fr', { decimales: milliemes % 10 === 0 ? 2 : 3 });
}

/** Le texte des boutons de chaque thème, sous le fond de la page (S9, I9, I10). */
export const TEXTES_DU_TEXTE_DES_BOUTONS = {
  libelle: 'Texte des boutons',
  code: 'solid/foreground',
  codeDuFond: 'elevation/page',
  blanc: 'Blanc',
  noir: 'Noir',
  groupe: (mode: Mode) => `Texte des boutons du thème ${NOM_DU_MODE[mode]}`,
  etiquetteDeLigne: 'inversé',
  remplacer: 'Remplacer',
  annuler: 'Annuler',
  effetCommun: 'Le texte coloré et les contours montent d’une nuance. Les variables de ce thème passeront « À mettre à jour » dans Gestion.',
  // Les nuances qui changent et leurs valeurs par défaut, calculées depuis la recette.
  effetDuTheme: (mode: Mode, nuances: readonly number[], valeurs: readonly number[]) =>
    `${NOM_DU_MODE[mode]} inversé. Les nuances ${nuances[0]} à ${nuances[nuances.length - 1]} passent à ${valeurs.map(luminositeInverseeEcrite).join(' · ')}. Le bouton reste la ${TABLE_DES_DOSSIERS[mode].inverse['solid/default']} ; son survol et son appui vont vers la page : ${TABLE_DES_DOSSIERS[mode].inverse['solid/hover']}, ${TABLE_DES_DOSSIERS[mode].inverse['solid/pressed']}.`,
  confirmation: (mode: Mode, sens: 'normal' | 'inverse') =>
    `Vos luminosités des nuances ${CRANS_DU_TEXTE_DES_BOUTONS[0]} à ${CRANS_DU_TEXTE_DES_BOUTONS[CRANS_DU_TEXTE_DES_BOUTONS.length - 1]} en ${NOM_DU_MODE[mode]} seront remplacées par celles de la courbe ${sens === 'inverse' ? 'inversée' : 'normale'}. Les autres nuances gardent vos valeurs.`,
  // Les voisines de la plage 500 à 800 présentes dans la liste : 400 et 900 pour les préréglages.
  refus: (voisines: readonly number[], sens: 'normal' | 'inverse') =>
    `Avec vos valeurs ${voisines.length === 1 ? 'de la nuance' : 'des nuances'} ${voisines.join(' et ')}, la courbe ${sens === 'inverse' ? 'inversée' : 'normale'} ne garde pas l’ordre des nuances. Remettez « Luminosité des nuances » par défaut, puis changez le texte des boutons.`,
  resumeDesCourbes: (modes: readonly Mode[]) => `Courbe inversée : ${modes.map((mode) => NOM_DU_MODE[mode]).join(', ')}`,
} as const;

/** Une liste de numéros en mots : « 1000 et 1050 », « 400, 950 et 1000 ». */
function numerosEcrits(numeros: readonly number[]): string {
  return numeros.length < 2 ? numeros.join('') : `${numeros.slice(0, -1).join(', ')} et ${numeros[numeros.length - 1]}`;
}

/** Ce que le passage à un préréglage changerait, avant sa confirmation (W6.4, N104). */
export function effetEcrit(effet: {
  readonly nombre: number;
  readonly ajoutes: readonly number[];
  readonly retires: readonly number[];
  readonly changees: readonly string[];
  readonly cadres: number;
}): string {
  const gestes = [
    effet.ajoutes.length > 0 ? `ajoute ${numerosEcrits(effet.ajoutes)}` : '',
    effet.retires.length > 0 ? `retire ${numerosEcrits(effet.retires)}` : '',
  ].filter(Boolean).join(' et ');
  const couleurs = effet.changees.length === 0
    ? 'Aucune nuance gardée ne change de couleur.'
    : `${effet.changees.length === 1 ? 'Une palette change' : `${effet.changees.length} palettes changent`} de couleur à une nuance gardée : ${effet.changees.join(', ')}.`;
  const cadres = effet.cadres === 0
    ? ''
    : effet.cadres === 1 ? ' 1 cadre passera « À actualiser ».' : ` ${effet.cadres} cadres passeront « À actualiser ».`;
  return `Passer à ${effet.nombre} nuances ${gestes}. ${TEXTES_DU_PREREGLAGE.rolesGardes} ${couleurs}${cadres}`;
}

/** La tête de la Configuration : la palette ouverte et le thème de son aperçu (V9.3, N055). */
export function paletteDeLApercu(nom: string, mode: Mode): string {
  return `Palette ouverte : ${nom} · ${mode === 'light' ? 'Thème Light' : 'Thème Dark'}`;
}

/** La légende du tracé des courbes (V9.4, N056). */
export function legendeDesCourbes(reference: { readonly nom: string; readonly crans: { readonly [M in Mode]: number } } | null): string {
  const traits = 'Trait plein : Thème Light · tireté : Thème Dark.';
  if (!reference) return traits;
  return `${traits} ${REFERENCE} : la référence de « ${reference.nom} », insérée à la nuance ${reference.crans.light} en Thème Light et ${reference.crans.dark} en Thème Dark, à sa propre luminosité.`;
}

/** Le résumé replié de la carte « Minimums des promesses » (V9.2, N057). */
export function resumeDesMinimums(texte: number, nonTexte: number): string {
  return `Texte ${nombreEcrit(texte)}:1 · Éléments graphiques ${nombreEcrit(nonTexte)}:1`;
}

/** Le résumé replié de la carte « Détection des couleurs proches » (V9.2, N057). */
export function resumeDesEcarts(profilsConfondus: number, palettesProches: number): string {
  return `Soft et Vivid ${nombreEcrit(profilsConfondus)} · Deux palettes ${nombreEcrit(palettesProches)}`;
}

/** Le nom accessible de « Par défaut », qui nomme la carte (V9.5, N058). */
export function retablirLaCarte(titre: string): string {
  return `Remettre par défaut : ${titre}`;
}

/** La portée d'un groupe de réglages, avant toute saisie ([ENT-07]). */
export function palettesConcernees(nombre: number): string {
  if (nombre === 0) return 'Aucune palette concernée';
  return nombre === 1 ? '1 palette concernée' : `${nombre} palettes concernées`;
}

/** Un nombre tel que les réglages l'affichent, à virgule. */
export function nombreEcrit(valeur: number): string {
  return nombreBrut(valeur, 'fr');
}

/** Une saisie qui n'est pas un nombre. */
export function nombreInvalide(saisie: string): string {
  return `« ${saisie} » : nombre invalide. Exemple : 0,5 ou 0.5.`;
}

/** Un contraste mesuré avec son unité : « 4,31:1 ». */
export function contrasteEcrit(valeur: number): string {
  return `${ecrireContraste(valeur)}:1`;
}

/** Un seuil de contraste, sans arrondi : « 4,5 », « 3 », « 4,25 ». */
const seuilEcrit = (valeur: number): string => seuil(valeur, 'fr', { rapport: false });

/**
 * La courbe qui ne tient plus la garantie des courbes ([ENT-10]). Le texte des
 * boutons du mode dit quelle variable le cran porte et dans quel sens la
 * luminosité bouge.
 */
export function constatDeGarantie(manque: ManqueDeGarantie, texteDesBoutons: TexteDesBoutons): Constat {
  const theme = `Thème ${NOM_DU_MODE[manque.mode]}`;
  if (manque.contre === 'texteDesBoutons') {
    return {
      ou: `${theme}, nuance ${manque.cran} (solid/default), intensité ${manque.profil}`,
      titre: `Nuance ${manque.cran}`,
      objets: [themeCite(manque.mode), variableCitee('solid/default'), intensiteCitee(manque.profil)],
      quoi: `Le texte ${NOM_DU_TEXTE_DES_BOUTONS[texteDesBoutons]} des boutons n’atteint pas le contraste minimum de ${seuilEcrit(manque.seuil)}:1 pour toutes les teintes. Le contraste descend à ${contrasteEcrit(manque.contraste)} pour une teinte de ${manque.teinte}°.`,
      geste: `${texteDesBoutons === 'blanc' ? 'Baissez' : 'Montez'} la luminosité de la ${manque.cran} dans « Luminosité des nuances ».`,
    };
  }
  const variable = TABLE_DES_DOSSIERS[manque.mode][sensDuTheme(manque.mode, texteDesBoutons)]['page/foreground'] === manque.cran ? 'page/foreground' : 'ring';
  const opposant = manque.contre === 'carte' ? 'la carte' : 'la nuance la plus claire';
  return {
    ou: `${theme}, nuance ${manque.cran} (${variable}), intensité ${manque.profil}`,
    titre: `Nuance ${manque.cran}`,
    objets: [themeCite(manque.mode), variableCitee(variable), intensiteCitee(manque.profil)],
    quoi: `Le contraste avec ${opposant} est de ${contrasteEcrit(manque.contraste)}. Il faut au moins ${seuilEcrit(manque.seuil)}:1. Ce résultat concerne la teinte ${manque.teinte}°.`,
    geste: `Éloignez la luminosité de la nuance ${manque.cran} de celle de ${opposant}.`,
  };
}

/** Les réglages propres à une palette (section 8.1, [ENT-09]). */
export const TEXTES_AVANCES = {
  avance: 'Réglages de cette palette',
} as const;

/** Les intensités sous le nuancier (section 8.1). */
export const TEXTES_DES_INTENSITES = {
  libelle: (profil: string) => `Intensité ${profil}`,
  repere: (part: string) => `Intensité de la couleur de référence : ${part}`,
  detailDeLaReference: 'Intensité de la couleur de référence',
} as const;

/** D'où viennent les saturations d'une palette grise (T4) ; aucune ligne pour les autres. */
export function origineDesParts(grise: boolean): string | null {
  return grise ? 'Référence grise : Soft et Vivid restent gris.' : null;
}

/**
 * Le choix du profil qui porte la référence exacte d'une palette à deux
 * intensités, dans la carte « Deux intensités » (N028, N029, [ENT-11], Y2.6).
 */
export const TEXTES_DE_LA_BASE = {
  libelle: 'Référence exacte dans',
  auto: 'Auto',
  choixAutomatique: (profil: Profil) => `Auto a choisi ${NOM_DU_PROFIL[profil]}`,
  choixAVenir: (profil: Profil) => `Auto choisira ${NOM_DU_PROFIL[profil]}`,
} as const;

/** Les textes de la carte « Réglage global ». */
export const TEXTES_DES_REGLAGES = {
  titre: 'Réglage global',
  sousTitre: "Teinte, saturation et luminosité de la palette",
  regler: 'Régler',
  afficher: 'Afficher',
  cible: 'Profil à régler',
  lesDeux: 'Les deux',
  deuxProfils: 'Soft et Vivid',
  grandeurs: { teinte: 'Teinte', saturation: 'Saturation', luminosite: 'Luminosité' },
  retablir: 'Par défaut',
  retablirLa: (grandeur: string) => `Remettre la ${grandeur.toLowerCase()} par défaut`,
  toutRetablir: 'Tout par défaut',
  // La marque posée sur la piste, le libellé qu'elle porte quand le pouce s'en éloigne, et le survol du bouton.
  valeurParDefaut: (valeur: string) => `Valeur par défaut : ${valeur}`,
  libelleDeLaMarque: 'par défaut',
  revenirALaValeurParDefaut: (valeur: string) => `Revenir à la valeur par défaut, ${valeur}`,
  // Les mots des deux bouts de chaque piste ([UI-38]).
  bouts: {
    teinte: (famille: string) => `plus ${famille}`,
    saturation: { gauche: 'plus terne', droite: 'plus vive' },
    luminosite: { gauche: 'plus foncée', droite: 'plus claire' },
  },
  familles: { rose: 'rose', rouge: 'rouge', orange: 'orange', jaune: 'jaune', vert: 'vert', turquoise: 'turquoise', bleu: 'bleu', violet: 'violet' },
  etiquette: (grandeur: string, profil: string) => `${grandeur} de ${profil}`,
  avertissementAvant: "Ce réglage modifiera votre couleur de référence.",
  avertissementApres: "Votre couleur de référence a été modifiée.",
  neutre: "Couleur de référence inchangée.",
  grise: "Palette grise : aucune teinte à régler.",
  porteurFige: (profil: Profil) => `Référence dans ${NOM_DU_PROFIL[profil]}. Changer de profil modifiera sa couleur.`,
} as const;

/** Une teinte réglée, signée, au centième : « +6° », « −12,5° ». */
export function teinteReglee(valeur: number): string {
  return `${valeur > 0 ? '+' : valeur < 0 ? '−' : ''}${nombreEcrit(Math.abs(valeur))}°`;
}

/** Une luminosité réglée, signée, au millième : « +0,02 », « −0,005 ». */
export function luminositeReglee(valeur: number): string {
  return `${valeur > 0 ? '+' : valeur < 0 ? '−' : ''}${nombreEcrit(Math.abs(valeur))}`;
}

/** Une saturation, en pour cent entiers : « 45 % ». */
export function saturationReglee(valeur: number): string {
  return `${Math.round(valeur * 100)} %`;
}

/**
 * Le résumé de la carte repliée ([UI-38]) : « Par défaut », ou « Modifié : »
 * suivi des réglages modifiés, sans leurs valeurs, puis les points à
 * vérifier. Un réglage s'écrit « teinte de Soft » ; une palette à une
 * intensité n'a pas de profil à nommer.
 */
export function resumeDesReglages(modifies: readonly { readonly grandeur: 'teinte' | 'saturation' | 'luminosite'; readonly profil: Profil | null }[], points: number): string {
  const liste = modifies
    .map(({ grandeur, profil }) => {
      const nom = TEXTES_DES_REGLAGES.grandeurs[grandeur].toLowerCase();
      return profil ? TEXTES_DES_REGLAGES.etiquette(nom, NOM_DU_PROFIL[profil]) : nom;
    })
    .join(', ');
  return `${modifies.length === 0 ? 'Par défaut' : `Modifié : ${liste}`}${pointsAVerifier(points)}`;
}

/** Le choix des intensités d'une palette, en deux cartes ([ENT-14], maquettes Y2.1 et Y2.6). */
export const TEXTES_DES_INTENSITES_DE_PALETTE = {
  libelle: 'Intensités',
  // Le titre nomme la carte de la création, le segment celui de la configuration (N131).
  une: { titre: 'Une intensité', segment: 'Une', texte: 'Une seule variante, à l’intensité de la couleur de référence.' },
  deux: { titre: 'Deux intensités', segment: 'Deux', texte: 'Une variante douce « Soft » et une variante vive « Vivid ».' },
  partDeLaReference: (part: string) => `Intensité : ${part}`,
} as const;

/** Le choix du modèle et les numéros d'une palette libre (W6.5, maquette W3.5, N103). */
export const TEXTES_DU_MODELE = {
  libelle: 'Modèle',
  modele: 'Standard',
  libre: 'Libre',
  aideLibre: 'Sans rôles ni garanties',
  nuances: (nombre: number) => `Nuances · ${nombre} sur ${BORNES_DES_CRANS_LIBRES.nombre[1]} au plus`,
  puce: (numero: number) => `Nuance ${numero}`,
} as const;

/**
 * Le dépliant « Réglages avancés » de la configuration (recette v8, R7) : son
 * résumé dit modèle et intensités, puis le profil porteur quand il est forcé.
 */
export const TEXTES_DES_REGLAGES_AVANCES = {
  titre: 'Réglages avancés',
  resume: (libre: boolean, deux: boolean, base: Profil | null) =>
    `${libre ? 'Modèle libre' : 'Standard'}, ${deux ? 'deux intensités' : 'une intensité'}${base ? ` · référence dans ${NOM_DU_PROFIL[base]}` : ''}`,
} as const;

/** Les libellés de la carte « Color shift » (section 12). */
export const TEXTES_DE_LA_DERIVE = {
  aide: "Les zones hachurées dépassent les limites de contraste ou de luminosité.",
  grise: "Palette grise : seule la luminosité se règle.",
  sansSegmentClair: "Aucune nuance plus claire que la référence. Réglez les nuances sombres.",
  sansSegmentSombre: "Aucune nuance plus sombre que la référence. Réglez les nuances claires.",
  grandeurs: { teinte: 'Teinte', saturation: 'Saturation', clarte: 'Luminosité' },
  onglets: 'Grandeur réglée',
  prereglage: 'Préréglage de la teinte',
  tailwind: 'Teinte Tailwind',
  constante: 'Teinte constante',
  libre: 'Personnalisé',
  lien: 'Synchroniser Soft et Vivid',
  profilRegle: 'Profil à modifier',
  aligner: 'Aligner',
  annuler: 'Annuler',
  confirmationDuLien: "Remplacer le Color shift de Soft par celui de Vivid ? Teinte, saturation et luminosité seront copiées.",
  toutRetablir: 'Tout par défaut',
  boutonTailwind: 'Tailwind',
  retablir: 'Par défaut',
  bout: { clair: 'Nuances claires', sombre: 'Nuances sombres' },
  rampeSans: 'sans',
  rampeAvec: 'avec',
  titreDeLaRampeSans: 'Rampe sans Color shift',
  titreDeLaRampeAvec: 'Rampe avec Color shift',
} as const;

/** Un décalage du Color shift, signé : « −7,5° », « −40 % », « +0,020 ». */
export function decalageEcrit(grandeur: GrandeurDuColorShift, valeur: number): string {
  if (grandeur === 'teinte') return angleEcrit(valeur);
  const signe = valeur > 0 ? '+' : valeur < 0 ? '−' : '';
  return grandeur === 'saturation' ? `${signe}${Math.round(Math.abs(valeur) * 100)} %` : `${signe}${ecrireArrondi(Math.abs(valeur), 3)}`;
}

/** Une grandeur à un bout, nom d'un curseur, d'un champ et d'une poignée : « Teinte, nuances claires ». */
export function grandeurAuBout(grandeur: GrandeurDuColorShift, bout: Bout): string {
  return `${TEXTES_DE_LA_DERIVE.grandeurs[grandeur]}, ${TEXTES_DE_LA_DERIVE.bout[bout].toLowerCase()}`;
}

/** Le bouton d'un bout ([DER-09]) : la teinte Tailwind, ou zéro pour la saturation et la luminosité. */
export function retablirAuBout(grandeur: GrandeurDuColorShift, bout: Bout): string {
  const nuances = TEXTES_DE_LA_DERIVE.bout[bout].toLowerCase();
  return grandeur === 'teinte' ? `Ramener la teinte Tailwind des ${nuances}` : `Remettre la ${TEXTES_DE_LA_DERIVE.grandeurs[grandeur].toLowerCase()} des ${nuances} par défaut`;
}

/** Une plage sûre : « −0,050 à +0,040 ». */
const plageEcrite = (grandeur: GrandeurDuColorShift, bas: number, haut: number): string => `${decalageEcrit(grandeur, bas)} à ${decalageEcrit(grandeur, haut)}`;

/**
 * Ce qu'une poignée ou une réglette annonce ([DER-09]) : la valeur, la teinte
 * absolue pour la teinte, puis la plage sûre quand elle est calculée.
 */
export function valeurDePoignee(grandeur: GrandeurDuColorShift, valeur: number, teinte: number, plage: { readonly bas: number; readonly haut: number } | null): string {
  const lue = grandeur === 'teinte' ? `Décalage de ${angleEcrit(valeur)}, teinte obtenue : ${Math.round(teinte) % 360}°` : decalageEcrit(grandeur, valeur);
  return plage ? `${lue}. Plage sûre de ${plageEcrite(grandeur, plage.bas, plage.haut)}` : lue;
}

/**
 * Ce qui arrête une borne, un pas au-delà ([DER-22]) : les deux variables que
 * la garantie oppose, sans leur libellé, que la ligne fixe de 24 px ne porte pas.
 */
function auDela(cause: CauseDeLaBorne): string {
  if (cause.nature === 'ordre') return 'Au-delà, l’écart de luminosité entre deux nuances serait inférieur à 0,01.';
  const { promesse } = cause;
  const ou = promesse.profil === 'unique' ? NOM_DU_MODE[promesse.mode] : `${NOM_DU_PROFIL[promesse.profil]}, ${NOM_DU_MODE[promesse.mode]}`;
  const variables = `${promesse.garantie.premier.variable} sur ${variableDuFond(fondDeLaPromesse(promesse))}`;
  return `Au-delà, ${variables} (${ou}) tomberait à ${contrasteEcrit(promesse.contraste)}, sous ${seuilEcrit(promesse.seuil)}:1.`;
}

/** La butée d'un bout ([DER-22]) : « Luminosité, nuances claires : limite atteinte à −0,050. Au-delà, … ». */
export function buteeDuColorShift(grandeur: GrandeurDuColorShift, bout: Bout, borne: number, cause: CauseDeLaBorne): string {
  return `${grandeurAuBout(grandeur, bout)} : limite atteinte à ${decalageEcrit(grandeur, borne)}. ${auDela(cause)}`;
}

/** Un bout dont la valeur rangée est sortie de sa plage sûre ([DER-23]). */
export function horsDeLaPlage(bout: Bout): string {
  return `${TEXTES_DE_LA_DERIVE.bout[bout]} : valeur hors limites après un autre réglage. Ramenez-la dans la plage sûre.`;
}

/** La ligne de la plage sûre du réglage global : « Plage sûre · teinte −30° à +12° · luminosité −0,05 à +0,02 ». */
export function plageSureDuReglage(plages: readonly { readonly grandeur: string; readonly bas: string; readonly haut: string }[]): string {
  return ['Plage sûre', ...plages.map(({ grandeur, bas, haut }) => `${grandeur.toLowerCase()} ${bas} à ${haut}`)].join(' · ');
}

/** La butée d'un curseur du réglage global : « Luminosité de Soft : limite atteinte à −0,03. Au-delà, … ». */
export function buteeDuReglage(etiquette: string, borne: string, cause: CauseDeLaBorne): string {
  return `${etiquette} : limite atteinte à ${borne}. ${auDela(cause)}`;
}

/** Le repère Tailwind d'une réglette ([DER-06]). */
export function repereTailwind(angle: number): string {
  return `Décalage Tailwind : ${angleEcrit(angle)}`;
}

/** Un angle signé, au dixième : « −7,5° », « +5,1° », « 0,0° ». */
export function angleEcrit(degres: number): string {
  const signe = degres > 0 ? '+' : degres < 0 ? '−' : '';
  return `${signe}${ecrireArrondi(Math.abs(degres), 1)}°`;
}

/** Une graduation du graphe : « +30° », « −50 % », « +0,05 ». */
export function graduation(grandeur: GrandeurDuColorShift, valeur: number): string {
  const signe = valeur > 0 ? '+' : valeur < 0 ? '−' : '';
  if (grandeur === 'teinte') return `${signe}${Math.abs(valeur)}°`;
  return grandeur === 'saturation' ? `${signe}${Math.round(Math.abs(valeur) * 100)} %` : `${signe}${nombreEcrit(Math.round(Math.abs(valeur) * 1000) / 1000)}`;
}

/** L'étiquette d'une poignée ([DER-03]) : la valeur signée, et la teinte absolue pour la teinte. */
export function etiquetteDePoignee(grandeur: GrandeurDuColorShift, valeur: number, teinte: number): string {
  return grandeur === 'teinte' ? `Décalage ${angleEcrit(valeur)} · teinte ${Math.round(teinte) % 360}°` : decalageEcrit(grandeur, valeur);
}

/** L'infobulle du pivot ([DER-02]) : la teinte de la référence, et la nuance qui la porte dans chaque thème. */
export function infobulleDuPivot(teinte: number, ancrage: Ancrage): string {
  const nuances = `${ancrage.crans.light} en Thème Light, ${ancrage.crans.dark} en Thème Dark`;
  return `Couleur de référence : teinte ${Math.round(teinte) % 360}°. ${ancrage.profil === 'unique' ? `Nuance ${nuances}` : `${NOM_DU_PROFIL[ancrage.profil]} · nuance ${nuances}`}.`;
}

/** Le nom d'une copie de palette. */
export function nomDeLaCopie(nom: string): string {
  return `Copie de ${nom}`;
}

/** Un hexa que le champ refuse : il le dit sous le champ, l'aperçu ne change pas. */
export function hexaInvalide(saisie: string): string {
  return `« ${saisie} » : code hexadécimal invalide. Exemple : #1E6FD9.`;
}

/** La confirmation d'une suppression ([ENT-03]). */
export function confirmationDeSuppression(nom: string): string {
  return `Supprimer « ${nom} » du plugin ? Son cadre Figma restera, sans mise à jour.`;
}

/**
 * Le refus d'un enregistrement : les palettes et réglages enregistrés ont
 * changé depuis leur lecture ([REC-10]). Le plugin ne sait pas qui les a
 * changés.
 */
export function recetteModifieeAilleurs(): Constat {
  return {
    ou: 'Modifications non enregistrées',
    quoi: 'Les palettes ou réglages du fichier ont changé. Votre dernière modification n’est pas enregistrée.',
    geste: 'Exportez vos modifications pour les garder, puis rechargez les palettes.',
  };
}

/** Un enregistrement que le sandbox refuse pour une recette invalide : l'interface en est la cause. */
export function rangementInvalide(refus: readonly Refus[]): Constat {
  return {
    ou: 'Échec de l’enregistrement',
    quoi: refus.length > 0
      ? `Le plugin n’a pas pu enregistrer votre modification. Détail : ${texteDuRefus(refus[0])}`
      : 'Le plugin n’a pas pu enregistrer votre modification.',
    geste: 'Rechargez les palettes, puis refaites votre modification.',
  };
}

/** Le nom qu'une palette affiche : son nom, ou son hexa de référence. */
export function nomDeLaPalette(palette: Palette): string {
  return palette.nom?.trim() ? palette.nom : palette.reference;
}

/** Le verdict d'une palette ([VER-07]) : « Prête » quand tout est respecté, sinon le nombre à corriger. */
export function verdict(manquees: number): string {
  if (manquees === 0) return TEXTES.prete;
  return manquees === 1 ? '1 contraste à corriger' : `${manquees} contrastes à corriger`;
}

/** Le bilan des promesses respectées sur le total évalué ([VER-07], [PLA-07]). */
export function bilanDesPromesses(respectees: number, total: number): string {
  return `${respectees}/${total} garanties tenues`;
}

const NOM_DU_MODE: Record<Mode, string> = { light: 'Light', dark: 'Dark' };

/** Le texte des boutons d'un thème, dans une phrase. */
export const NOM_DU_TEXTE_DES_BOUTONS: Record<TexteDesBoutons, string> = { blanc: 'blanc', noir: 'noir' };

/** Le nom d'affichage d'un profil ; la clé `soft` ou `vivid` reste celle des données. */
export const NOM_DU_PROFIL: Record<Profil, string> = { soft: 'Soft', vivid: 'Vivid' };

/**
 * Le nom d'une intensité suivi de `suite` : « Vivid · nuance 600 ». La rampe
 * d'une palette à une intensité n'a pas de nom ([ENT-14]) : `suite` seule.
 */
export function avecLeNom(intensite: Intensite, suite: string): string {
  return intensite === 'unique' ? suite : `${NOM_DU_PROFIL[intensite]} · ${suite}`;
}

/** L'intensité et la nuance qui portent la référence exacte dans un mode ([MOT-17]). */
export function ligneDeLaReference(ancrage: Ancrage, mode: Mode): string {
  return `Référence : ${avecLeNom(ancrage.profil, `nuance ${ancrage.crans[mode]}`)}`;
}

/** Le nombre de points à vérifier qu'une carte repliée annonce ([UI-12]). */
function pointsAVerifier(nombre: number): string {
  if (nombre === 0) return '';
  return nombre === 1 ? ' · 1 point à vérifier' : ` · ${nombre} points à vérifier`;
}

/**
 * Le résumé de la carte Color shift ([UI-12], [DER-25]) : « Par défaut », ou
 * « Modifié : » suivi des grandeurs écartées de leur défaut, sans valeurs ; la
 * synchronisation des deux intensités, puis les points à vérifier. `lien` vaut
 * `null` à une intensité : rien à synchroniser ([ENT-14]).
 */
export function resumeDeLaDerive(modifiees: readonly GrandeurDuColorShift[], lien: boolean | null, points: number): string {
  const etat = modifiees.length === 0 ? 'Par défaut' : `Modifié : ${modifiees.map((grandeur) => TEXTES_DE_LA_DERIVE.grandeurs[grandeur].toLowerCase()).join(', ')}`;
  return `${lien === null ? etat : `${etat} · ${lien ? 'synchronisé' : 'désynchronisé'}`}${pointsAVerifier(points)}`;
}

/** Une variable de thème qui a un libellé : celles de la palette, du neutre, et le fond de la page. */
export type { VariableLibellee };

/**
 * Le libellé d'une variable du thème, dans le détail d'une nuance, les
 * messages et les garanties (S9, I1). Le code de la variable se montre à côté.
 */
export const LIBELLE_DE_LA_VARIABLE: Record<VariableLibellee, string> = libellesDesVariables('fr');

/**
 * Le résultat d'une intensité (N035) : « Vivid ✓ », « Vivid ✗ 2 », et pour la
 * rampe d'une palette à une intensité « Garanties ✓ », « Garanties ✗ 2 ».
 */
export function resultatDuProfil(profil: Intensite, manquees: number): string {
  const nom = profil === 'unique' ? 'Garanties' : NOM_DU_PROFIL[profil];
  return manquees === 0 ? `${nom} ${COCHE}` : `${nom} ${CROIX} ${manquees}`;
}

/** Le même résultat, pour l'assistance technique ([UI-09]). */
export function resultatDuProfilEnMots(profil: Intensite, manquees: number): string {
  const verdict = manquees === 0
    ? 'toutes les garanties sont respectées'
    : manquees === 1 ? '1 garantie manquée' : `${manquees} garanties manquées`;
  return profil === 'unique' ? `${verdict[0].toUpperCase()}${verdict.slice(1)}` : `${NOM_DU_PROFIL[profil]} : ${verdict}`;
}

/** Les textes de la carte « Garanties de contraste » ([UI-09], N031 à N038). */
export const TEXTES_DES_GARANTIES = {
  theme: (mode: Mode) => `Thème ${NOM_DU_MODE[mode]}`,
  profils: 'Profil des garanties',
  textes: 'Textes lisibles',
  visibles: 'Éléments visibles',
  minimum: (seuil: number) => `minimum ${seuilEcrit(seuil)}:1`,
  sur: 'sur',
  et: 'et',
  laPage: 'la page',
  laCarte: 'la carte',
  // Les six colonnes de fonds : la page, la carte, `surface/subtle`, puis les trois états de `solid` et de `surface` (S3).
  colonnes: { page: 'sur la page', carte: 'sur la carte', subtle: 'subtle', default: 'default', hover: 'hover', pressed: 'pressed' },
  // Les libellés des garanties 8 et 9, dont le premier membre est celui d'une garantie voisine.
  texteALAppui: 'Texte des fonds teintés à l’appui',
  texteDeLaPageSurUnFondTeinte: 'Texte de la page sur un fond teinté',
  // Les trois cases de la réglette avant la première nuance.
  casePage: 'page',
  caseCarte: 'carte',
  caseBoutons: 'boutons',
  legende: "Trait plein : default · tireté : hover · pointillé : pressed · tiret et deux points : subtle · tiret-point : la page · longs tirets : la carte. Le texte garde sa nuance dans tous les états : seul le fond change.",
  // Dite sous `solid/foreground`, dont le code s'écrit avant elle.
  noteDuTexteDesBoutons: (mode: Mode, texte: TexteDesBoutons) => ` suit le réglage « Texte des boutons » du thème ${NOM_DU_MODE[mode]} : ${NOM_DU_TEXTE_DES_BOUTONS[texte]}.`,
  // Dite sous `page/divider`, dont le code s'écrit avant elle.
  filet: (cran: number) => ` ${cran} · filet, sans minimum de contraste`,
  specimenBouton: 'Bouton',
  specimenTexte: 'Texte',
  autreTheme: (mode: Mode, nombre: number) => (nombre === 1
    ? `Thème ${NOM_DU_MODE[mode]} : 1 garantie manquée`
    : `Thème ${NOM_DU_MODE[mode]} : ${nombre} garanties manquées`),
  voirLeTheme: (mode: Mode) => `Voir le thème ${NOM_DU_MODE[mode]}`,
  numeros: (premier: string, second: string) => `${premier} / ${second}`,
  resultat: (tenue: boolean, contraste: number) => `${tenue ? COCHE : CROIX} ${ecrireContraste(contraste)}`,
} as const;

/** Les textes du détail d'une nuance ([UI-10], N039). */
export const TEXTES_DU_DETAIL = {
  titre: (profil: Intensite, numero: number) => (profil === 'unique' ? `Nuance ${numero}` : `${NOM_DU_PROFIL[profil]} · ${numero}`),
  reference: `${REFERENCE} Votre couleur de référence exacte`,
  // Dark inversé : le moteur a éclairci le cran de la référence ; l'écart appliqué ne se montre pas.
  referenceAjustee: `${REFERENCE} Votre couleur de référence, ajustée pour rester lisible.`,
  couleurChoisie: (hexa: string) => `Couleur choisie : ${hexa}.`,
  sertA: 'Sert à',
  // Une nuance qu'aucun rôle ne vise ; « libre » désigne une palette sortie du modèle (N102).
  sansRole: 'Sans rôle',
  aucunRole: "Aucun usage prédéfini pour cette nuance.",
  contrastes: 'Contrastes de la nuance',
  fondDuTheme: 'Fond de la page',
  blanc: 'Blanc',
  noir: 'Noir',
  oklch: 'OKLCH',
  // Sous la case tiretée : le texte des boutons du thème, posé sur les trois fonds de `solid`.
  texteDesBoutons: (mode: Mode, texte: TexteDesBoutons, debut: number, fin: number) => `Texte des boutons du thème ${NOM_DU_MODE[mode]} : ${NOM_DU_TEXTE_DES_BOUTONS[texte]} pur. Il se pose sur solid/default, solid/hover et solid/pressed, nuances ${debut} à ${fin}.`,
  garantie: (tenue: boolean, sens: string, contraste: number) => `${tenue ? COCHE : CROIX} ${sens} : ${contrasteEcrit(contraste)}`,
  sur: (partenaire: string) => `sur ${partenaire}`,
  dessus: (partenaire: string) => `${partenaire} dessus`,
} as const;

/** Les textes du sélecteur de couleur embarqué (W4.1) ; N087 à N090. */
export const TEXTES_DU_SELECTEUR = {
  // N087 : les deux commandes graphiques, et leur valeur lue.
  zone: 'Saturation et luminosité',
  valeurDeLaZone: (saturation: number, luminosite: number) => `Saturation ${saturation} %, luminosité ${luminosite} %`,
  teinte: 'Teinte',
  valeurDeLaTeinte: (degres: number) => `${degres}°`,
  // N088 : le menu de format et les champs du code.
  format: 'Format du code',
  formats: { hex: 'Hex', rgb: 'RGB', hsl: 'HSL' },
  champs: {
    hex: ['Code hexadécimal'],
    rgb: ['Rouge, de 0 à 255', 'Vert, de 0 à 255', 'Bleu, de 0 à 255'],
    hsl: ['Teinte, en degrés', 'Saturation, en %', 'Luminosité, en %'],
  },
  // N089 : le titre des pastilles proposées.
  nuancesDeLaPalette: 'Nuances de la palette ouverte',
  fondsProposes: 'Fonds par défaut et premières nuances',
  // N090 : le nom de chaque pastille proposée.
  fondParDefaut: (mode: Mode) => `Fond ${NOM_DU_MODE[mode]} par défaut`,
  blanc: 'Blanc',
  nuance: (profil: string, numero: number) => `${profil} ${numero}`,
  // N114 : les deux onglets du sélecteur de la couleur de référence (X2.7, R3).
  pastille: (titre: string, hexa: string) => `${titre}, ${hexa}`,
} as const;

/** Les textes du nuancier et de son détail ([UI-04]). */
export const TEXTES_DU_NUANCIER = {
  fond: 'Fond',
  // N081, N082 : le fond est un réglage commun, que la pastille ouvre.
  fondCommun: 'Ce fond s’applique à toutes les palettes.',
  modifierLeFond: (mode: Mode, hexa: string) => `Modifier le fond de la page, thème ${NOM_DU_MODE[mode]}, actuellement ${hexa}`,
  reference: 'Référence',
  referenceAjustee: 'Référence ajustée',
  copier: 'Copier le code',
  copie: 'Code copié',
  etiquetteDeNuance: (profil: Intensite, numero: number, hexa: string) => (profil === 'unique'
    ? `Nuance ${numero}, couleur ${hexa}`
    : `Profil ${NOM_DU_PROFIL[profil]}, nuance ${numero}, couleur ${hexa}`),
  memeCouleur: (numero: number) => `Même couleur que la nuance ${numero}.`,
  tresProche: (profil: string) => `Très proche de ${profil}`,
  oklch: (L: number, C: number, H: number) => `L ${ecrireArrondi(L, 3)} · C ${ecrireArrondi(C, 3)} · H ${Math.round(H) % 360}°`,
  revenirAuTheme: (mode: Mode) => `Revenir au thème ${NOM_DU_MODE[mode]}`,
  etiquetteDuTexteDesBoutons: (hexa: string) => `solid/foreground, texte des boutons, couleur ${hexa}`,
} as const;

/** Le nuancier des palettes : l'état d'une carte, dit après le nom de la palette. */
export const TEXTES_DU_NUANCIER_DES_PALETTES = {
  etat: { rouge: 'à corriger', ambre: 'à vérifier' },
  nomAvecEtat: (nom: string, etat: string) => `${nom}, ${etat}`,
} as const;

/** Les bandes de l'aperçu : le rôle de chaque dossier, le nom français sous chaque code, la note du neutre (I12). */
export const TEXTES_DE_L_APERCU = {
  roles: { solid: 'fond plein', surface: 'fond teinté', page: 'sur la page' },
  noms: {
    repos: 'repos',
    survol: 'survol',
    appui: 'appui',
    texte: 'texte',
    texteSecondaire: 'texte secondaire',
    contour: 'contour',
    texteDesBoutons: 'texte des boutons',
    leger: 'léger',
    filet: 'filet',
    anneauDeFocus: 'anneau de focus',
  },
  noteDuNeutre: 'corps de texte, noir ou blanc purs, hors de la rampe',
} as const;

/** Ce qu'un badge de niveau juge ([VER-13]) : un texte courant, un grand texte ou un élément graphique. */
export type Jugement = 'texte' | 'grandTexte' | 'graphique';

const NOM_DU_JUGEMENT: Record<Jugement, string> = {
  texte: 'Texte courant',
  grandTexte: 'Grand texte',
  graphique: 'Éléments graphiques',
};

/** Un niveau WCAG écrit : le badge visible, l'étiquette que l'assistance technique lit, et sa réussite. */
export interface NiveauEcrit {
  readonly ecrit: string;
  readonly etiquette: string;
  readonly atteint: boolean;
}

/**
 * Le badge d'un contraste ([VER-13]), lu dans `niveauxWcag` aux seuils fixes
 * du WCAG, jamais aux minimums réglés : « AAA », « AA », ou « AA ✗ » sous le
 * premier niveau. Un élément graphique n'a que AA (critère 1.4.11).
 */
export function niveauEcrit(valeur: number, jugement: Jugement): NiveauEcrit {
  const niveaux: NiveauxWcag = niveauxWcag(valeur);
  const nom = NOM_DU_JUGEMENT[jugement];
  const niveau = jugement === 'graphique' ? (niveaux.graphique ? 'AA' : null) : niveaux[jugement];
  if (niveau === 'AAA') return { ecrit: 'AAA', etiquette: `${nom} : AAA atteint`, atteint: true };
  if (niveau === 'AA') {
    const suite = jugement === 'graphique' ? '' : ', AAA non atteint';
    return { ecrit: 'AA', etiquette: `${nom} : AA atteint${suite}`, atteint: true };
  }
  return { ecrit: `AA ${CROIX}`, etiquette: `${nom} : AA non atteint`, atteint: false };
}

/** Ce que le badge d'une garantie juge : un texte pour une paire au minimum texte, un élément graphique sinon. */
export function jugementDuSeuil(seuil: 'texte' | 'nonTexte'): Jugement {
  return seuil === 'texte' ? 'texte' : 'graphique';
}

/** Un message qui montre aussi des mesures, une par ligne, ou un détail technique replié. */
export interface ConstatIllustre extends Constat {
  /** Une ligne par intensité : la palette et son intensité, les deux couleurs, le contraste et l'état de la promesse. */
  readonly mesure?: EncartDeMesure;
  /** Un texte technique, l'erreur de Figma par exemple, montré replié sous le message. */
  readonly detail?: string;
}

/** Le libellé d'une variable avec sa première lettre en capitale : « Texte sur fond teinté ». */
const enCapitale = (libelle: string): string => `${libelle[0].toUpperCase()}${libelle.slice(1)}`;

/** La variable que le fond d'un groupe désigne : celle de la table, ou le fond de la page. */
const variableDuFond = (fond: GroupeDePromesses['fond']): VariableLibellee => ('fondDeLaPage' in fond ? 'elevation/page' : 'fondDeLaCarte' in fond ? 'elevation/raised' : fond.variable);

/**
 * Un groupe de promesses manquées ([VER-06]) : la garantie, le fond jugé et
 * le thème, puis le résultat de chaque intensité et le minimum demandé. Le
 * langage courant vient d'abord, les variables ensuite (I7).
 */
export function constatDeGroupe(groupe: GroupeDePromesses, nom: string): ConstatIllustre {
  const a = groupe.garantie.premier.variable;
  const b = variableDuFond(groupe.fond);
  return {
    ou: `${enCapitale(LIBELLE_DE_LA_VARIABLE[a])}, sur le ${LIBELLE_DE_LA_VARIABLE[b]} (${a} sur ${b}) · ${nom}, thème ${NOM_DU_MODE[groupe.mode]}`,
    quoi: 'Le contraste est insuffisant.',
    geste: 'Modifiez le réglage global ou le Color shift, puis vérifiez le contraste.',
    titre: `${enCapitale(LIBELLE_DE_LA_VARIABLE[a])}, sur le ${LIBELLE_DE_LA_VARIABLE[b]}`,
    ...carteDuGroupe(groupe, nom, [a, b], { ratio: contrasteEcrit, seuil: `${seuilEcrit(groupe.seuil)}:1`, titres: TEXTES_DE_LA_CARTE.mesureParIntensite }),
  };
}

/** Ce que la mise en mots d'une alerte lit de la recette. */
export interface ContexteDAlerte {
  readonly recette: Recette;
  readonly nomDe: (id: string) => string;
}

const referenceLue = (contexte: ContexteDAlerte, id: string): string =>
  contexte.recette.palettes.find((palette) => palette.id === id)?.reference ?? '';

/**
 * Une alerte de la section 11.3 : où, quoi et le geste, qui cite la carte que
 * son lien ouvre ([VER-15]). Une proximité ne donne pas sa mesure en ΔEok :
 * le rapport exporté la garde ([VER-08]).
 */
export function constatDAlerte(alerte: Alerte, contexte: ContexteDAlerte): ConstatIllustre {
  switch (alerte.code) {
    case 'profils-confondus': {
      const crans = alerte.crans.map((cran) => `${NOM_DU_MODE[cran.mode]} ${cran.cran}`).join(', ');
      return {
        ou: `${contexte.nomDe(alerte.palette)} : fonds teintés ${crans}`,
        titre: `Fonds teintés ${crans}`,
        objets: [paletteCitee(contexte.nomDe(alerte.palette))],
        quoi: 'Soft et Vivid sont presque identiques sur ces fonds teintés.',
        geste: 'Dans « Réglage global », augmentez la saturation de Vivid ou baissez celle de Soft.',
      };
    }
    case 'palettes-proches':
      return {
        ou: `Palettes à comparer : ${contexte.nomDe(alerte.palettes[0])} et ${contexte.nomDe(alerte.palettes[1])}`,
        titre: 'Palettes à comparer',
        objets: [paletteCitee(contexte.nomDe(alerte.palettes[0])), paletteCitee(contexte.nomDe(alerte.palettes[1]))],
        quoi: `Ces palettes sont ${alerte.proximite.presqueIdentiques ? 'presque identiques' : 'trop proches'}.`,
        geste: 'Modifiez la couleur de référence de l’une des palettes ou supprimez la palette en double.',
      };
    case 'reference-plus-terne':
      return {
        ou: `${contexte.nomDe(alerte.palette)} : couleur de référence ${referenceLue(contexte, alerte.palette)}`,
        titre: 'Couleur de référence',
        objets: [paletteCitee(contexte.nomDe(alerte.palette)), couleurCitee(referenceLue(contexte, alerte.palette))],
        quoi: `La référence est moins vive que Soft. Intensité : ${ecrireArrondi(alerte.part, 2)}, contre ${ecrireArrondi(alerte.partSoft, 2)}.`,
        geste: 'Baissez la saturation de Soft dans « Réglage global » pour vous rapprocher de la couleur de référence.',
      };
    case 'reference-plus-vive':
      return {
        ou: `${contexte.nomDe(alerte.palette)} : couleur de référence ${referenceLue(contexte, alerte.palette)}`,
        titre: 'Couleur de référence',
        objets: [paletteCitee(contexte.nomDe(alerte.palette)), couleurCitee(referenceLue(contexte, alerte.palette))],
        quoi: `La référence est plus vive que Vivid. Intensité : ${ecrireArrondi(alerte.part, 2)}, contre ${ecrireArrondi(alerte.partVivid, 2)}.`,
        geste: 'Augmentez la saturation de Vivid dans « Réglage global » pour vous rapprocher de la référence.',
      };
    case 'fond-hors-courbe': {
      const sens = alerte.mode === 'light' ? 'plus sombre' : 'plus clair';
      // Le premier numéro de la liste : la nuance 50 quand la liste la porte, sinon la suivante.
      const premiere = contexte.recette.crans[rangDuCranLeger(contexte.recette.crans)];
      return {
        ou: `Fond de la page, thème ${NOM_DU_MODE[alerte.mode]} : ${contexte.recette.fonds[alerte.mode]}`,
        titre: 'Fond de la page',
        objets: [variableCitee('elevation/page'), themeCite(alerte.mode), couleurCitee(contexte.recette.fonds[alerte.mode])],
        quoi: `Ce fond est ${sens} que la nuance ${premiere}. Luminosité : ${ecrireArrondi(alerte.clarte, 3)}, contre ${ecrireArrondi(alerte.cran, 3)}.`,
        geste: `Vérifiez les garanties. Si elles échouent, rapprochez le fond de la nuance ${premiere} dans « Couleurs de fond ».`,
      };
    }
  }
}

/**
 * Le bilan des palettes, dans l'onglet Vérification sans palette ouverte : les
 * trois onglets, la phrase de l'état « tout est conforme », et la ligne de
 * détail de chaque palette, qui reprend les mots de sa vérification.
 */
export const TEXTES_DU_BILAN_DES_PALETTES = {
  region: 'Bilan des palettes',
  onglets: 'Palettes à corriger, à vérifier ou conformes',
  etats: { rouge: 'À corriger', ambre: 'À vérifier', conforme: 'Conformes' },
  toutTient: (nombre: number) => (nombre === 1
    ? 'La palette tient ses garanties, en Light et en Dark.'
    : `Les ${nombre} palettes tiennent leurs garanties, en Light et en Dark.`),
  aucuneProche: 'Aucune palette trop proche d’une autre.',
  verifier: (nom: string) => `Vérifier ${nom}`,
  garantie: (mode: Mode, variable: VariableLibellee, contraste: number) =>
    `${NOM_DU_MODE[mode]} · ${LIBELLE_DE_LA_VARIABLE[variable]}, ${contrasteEcrit(contraste)}`,
  procheDe: (nom: string) => (/^[aeiouyh]/i.test(nom.normalize('NFD')) ? `trop proche d’${nom}` : `trop proche de ${nom}`),
} as const;
/** Un calque que le message cite : son nom et son type Figma. */
export interface CalqueCite {
  readonly nom: string;
  readonly type: string;
}
/** Un message en trois parties. */
export interface Constat {
  /** Le message en une ligne, pour le pied de la palette et les réglages ; la carte montre `objets` et `titre` à sa place quand ils existent. */
  readonly ou: string;
  /** Ce que `ou` dit sans objet : le gras qui ouvre la phrase de la carte. Absent : `ou` seul le dit, et la carte n'a pas de ligne Où. */
  readonly titre?: string;
  /** Les objets du message, dans la ligne Où de la carte : palette, thème, variable, collection, couleur. */
  readonly objets?: readonly Mention[];
  readonly quoi: string;
  readonly geste: string;
  /** La phrase `quoi` avec ses objets en mentions : la carte la montre à la place du texte, `quoi` en garde le texte seul. */
  readonly quoiMorceaux?: readonly Morceau[];
  /** Le geste `geste` avec ses objets en mentions, de même. */
  readonly gesteMorceaux?: readonly Morceau[];
  /** Les calques que le message cite : l'interface les dessine par la mention de layer du socle, sans porteur. */
  readonly calques?: readonly CalqueCite[];
}

/** Un nombre écrit à la française : virgule décimale. */
function nombre(valeur: string | number | undefined): string {
  return typeof valeur === 'number' ? nombreBrut(valeur, 'fr') : String(valeur ?? '');
}

const rangEcrit = (rang: number): string => (rang === 0 ? '1re' : `${rang + 1}e`);

const MODES: Record<string, string> = { light: 'du thème Light', dark: 'du thème Dark' };
const FONDS: Record<string, string> = { light: 'Fond de la page, thème Light', dark: 'Fond de la page, thème Dark' };
const CLES_DE_PALETTE: Record<string, string> = {
  id: 'identifiant de la palette',
  nom: 'nom de la palette',
  reference: 'couleur de référence',
  derive: 'Color shift',
  parts: 'intensités personnalisées',
  base: 'palette de base',
  intensites: 'intensités',
  crans: 'nuances de la palette libre',
  originale: 'couleur de référence d’origine',
  clair: 'nuances claires',
  sombre: 'nuances sombres',
  saturation: 'saturation',
  clarte: 'luminosité',
  lien: 'synchronisation de Soft et Vivid',
  origine: 'origine du réglage',
  reglages: 'réglages de la palette',
  teinte: 'teinte',
  soft: 'soft',
  vivid: 'vivid',
  part: 'intensité de la référence',
  porteur: 'intensité qui porte la référence',
  depart: 'couleur de départ',
  figees: 'couleurs figées',
  light: 'thème Light',
  dark: 'thème Dark',
};
/** Les mots de la carte de constat que ses données ne portent pas : têtes de gabarit, états, boutons, titres de l'encart de mesure. */
export const TEXTES_DE_LA_CARTE = {
  gravites: { bloquant: 'Bloquant', corriger: 'À corriger', verifier: 'À vérifier', info: 'Information', tenu: 'Tenu' },
  mesureParIntensite: { gauche: 'Intensité', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
  exempleDeBouton: 'Bouton',
  exempleDeTexte: 'Texte',
  seuilTenu: 'seuil tenu',
  sousLeSeuil: 'sous le seuil',
  toutCocher: 'Tout cocher',
  plusDActions: 'Plus d’actions',
  etats: { appliquee: 'Appliquée', annulee: 'Annulée dans Figma', 'plus-tard': 'Plus tard', perimee: 'à relire', gardee: 'Gardé tel quel', ignoree: 'Ignoré dans ce fichier' },
  gabarits: { correction: 'Correction', modele: 'Correction par modèle', question: 'Question' },
} as const;

/** Les parties d'un cadre, dans un chemin `contenuDesPlanches.…` ([PLA-28]). */
const PARTIES_DU_CONTENU: Record<string, string> = {
  note: 'note sous les rampes',
  usages: 'usages',
  grilles: 'grilles de contrastes',
  light: 'thème Light',
  dark: 'thème Dark',
};
const NOMS_DES_SEUILS: Record<string, string> = {
  texte: 'texte',
  nonTexte: 'éléments graphiques',
  profilsConfondus: 'écart minimal entre soft et vivid',
  palettesProches: 'écart minimal entre deux palettes',
};

/**
 * Le chemin d'un champ en mots du designer : `crans[3]` devient « 4e nuance »,
 * `palettes[1].derive.soft.clair` « Palette 2, Color shift, soft, teinte,
 * nuances claires ». Un chemin que la table ne connaît pas s'écrit tel quel.
 */
export function nommerChamp(chemin: string): string {
  if (chemin === '') return 'Palettes et réglages';
  let trouve = /^crans\[(\d+)\]$/.exec(chemin);
  if (trouve) return `${rangEcrit(Number(trouve[1]))} nuance`;
  trouve = /^courbes\.(light|dark)(?:\[(\d+)\])?$/.exec(chemin);
  if (trouve) return `Luminosité ${MODES[trouve[1]]}${trouve[2] ? `, ${rangEcrit(Number(trouve[2]))} nuance` : ''}`;
  trouve = /^profils\.(soft|vivid)\.part$/.exec(chemin);
  if (trouve) return `Intensité de ${trouve[1]}`;
  trouve = /^fonds\.(light|dark)$/.exec(chemin);
  if (trouve) return FONDS[trouve[1]];
  trouve = /^seuils\.(\w+)$/.exec(chemin);
  if (trouve) return `Minimum ou seuil : ${NOMS_DES_SEUILS[trouve[1]] ?? trouve[1]}`;
  trouve = /^contenuDesPlanches\.(\w+)$/.exec(chemin);
  if (trouve) return `Contenu des planches, ${PARTIES_DU_CONTENU[trouve[1]] ?? trouve[1]}`;
  trouve = /^profils\.(soft|vivid)\.enveloppe(?:\.(light|dark))?(?:\.(\w+))?$/.exec(chemin);
  if (trouve) {
    return [`Règle de chroma de ${trouve[1]}`, ...(trouve[2] ? [PARTIES_DU_CONTENU[trouve[2]]] : []), ...(trouve[3] ? [`borne ${trouve[3]}`] : [])].join(', ');
  }
  trouve = /^derives\[(\d+)\](?:\.crans(?:\[(\d+)\])?)?$/.exec(chemin);
  if (trouve) {
    const gamme = `Préréglage Tailwind, gamme ${Number(trouve[1]) + 1}`;
    if (!chemin.includes('.crans')) return gamme;
    return `${gamme}, ${trouve[2] ? `${rangEcrit(Number(trouve[2]))} nuance` : 'nuances'}`;
  }
  trouve = /^palettes\[(\d+)\]\.crans\[(\d+)\]$/.exec(chemin);
  if (trouve) return `Palette ${Number(trouve[1]) + 1}, ${rangEcrit(Number(trouve[2]))} nuance`;
  trouve = /^palettes\[(\d+)\]\.derive\.(soft|vivid)\.(clair|sombre)$/.exec(chemin);
  if (trouve) return `Palette ${Number(trouve[1]) + 1}, Color shift, ${trouve[2]}, teinte, ${CLES_DE_PALETTE[trouve[3]]}`;
  trouve = /^palettes\[(\d+)\]((?:\.\w+)*)(?:\[(\d+)\])?$/.exec(chemin);
  if (trouve) {
    const suite = trouve[2].split('.').filter(Boolean).map((cle) => CLES_DE_PALETTE[cle] ?? cle);
    return [`Palette ${Number(trouve[1]) + 1}`, ...suite, ...(trouve[3] ? [`${rangEcrit(Number(trouve[3]))} nuance`] : [])].join(', ');
  }
  const connus: Record<string, string> = {
    crans: 'Numéros des nuances',
    profils: 'Intensités des profils',
    gamut: 'Espace de couleur',
    formatVersion: 'Version du format de sauvegarde',
    derives: 'Préréglage Tailwind',
    intensiteDesFondsSombres: 'Fonds du thème Dark',
    contenuDesPlanches: 'Contenu des planches',
    palettes: 'Palettes',
  };
  return connus[chemin] ?? chemin;
}

/** Le texte d'un refus de validation, où et quoi sur la même ligne. */
const REFUS: Record<RegleRecette, (champ: string, valeur: string) => string> = {
  'texte-des-boutons': (_, valeur) => `Texte des boutons : « ${valeur} » invalide. Choisissez blanc ou noir.`,
  forme: (champ) => `${champ} : valeur absente ou format invalide.`,
  'cle-inconnue': (champ) => `${champ} : réglage inconnu de cette version du plugin.`,
  'crans-croissants': (_, valeur) => (valeur
    ? `Nuances : le numéro ${valeur} n’est pas valide. Utilisez des nombres entiers, sans doublon, du plus petit au plus grand.`
    : 'Ajoutez au moins deux numéros de nuance et classez-les du plus petit au plus grand.'),
  'courbes-longueur': (champ, valeur) => `${champ} : ${valeur} valeurs. Ajoutez une luminosité par nuance.`,
  'courbes-bornes': (champ, valeur) => `${champ} : ${valeur}. Saisissez une luminosité entre 0 et 1.`,
  'courbe-claire-decroissante': (champ, valeur) => `${champ} : ${valeur}. Choisissez une luminosité plus basse que la nuance précédente.`,
  'courbe-sombre-croissante': (champ, valeur) => `${champ} : ${valeur}. Choisissez une luminosité plus haute que la nuance précédente.`,
  'parts-bornes': (champ, valeur) => `${champ} : ${valeur}. Saisissez une intensité entre 0 et 1.`,
  'parts-ordre': (champ) => `${champ} : gardez une intensité Soft inférieure ou égale à Vivid.`,
  'gamut-inconnu': (_, valeur) => `L’espace de couleur « ${valeur} » n’est pas pris en charge. Utilisez sRGB.`,
  'hexa-invalide': (champ, valeur) => `${champ} : « ${valeur} » invalide. Utilisez un code hexadécimal comme #1E6FD9.`,
  'seuils-positifs': (champ, valeur) => `${champ} : ${valeur}. Saisissez un nombre entre ${seuilEcrit(MINIMUMS_ADMIS.texte.min)} pour le texte, ou ${seuilEcrit(MINIMUMS_ADMIS.nonTexte.min)} pour les éléments graphiques, et ${seuilEcrit(MINIMUMS_ADMIS.texte.max)}.`,
  'ecarts-positifs': (champ, valeur) => `${champ} : ${valeur}. Saisissez un nombre supérieur à 0.`,
  'derives-nombre': (champ, valeur) => `Préréglage Tailwind : ${valeur} gammes. Il en faut au moins deux.`,
  'derives-noms': (champ, valeur) => (valeur
    ? `Préréglage Tailwind : « ${valeur} » en double. Renommez une gamme.`
    : 'Préréglage Tailwind : nom de gamme vide. Nommez chaque gamme.'),
  'derives-crans': (champ, valeur) => `${champ} : ${valeur} invalide. Chaque gamme compte au moins deux nuances, de la plus claire à la plus sombre, avec une luminosité entre 0 et 1 (exclus) et une teinte de 0° inclus à 360° exclu.`,
  enveloppe: (champ, valeur) => `${champ} : ${valeur} sort des bornes. Faites corriger ce champ dans le fichier.`,
  'derive-bornes': (champ, valeur) => `${champ} : ${valeur}°. Saisissez un décalage entre ${borne(-BORNES_DU_COLOR_SHIFT.teinte, 'fr')}° et ${borne(BORNES_DU_COLOR_SHIFT.teinte, 'fr', { signe: true })}°.`,
  'derive-lien': (champ) => `${champ} : Color shift différents malgré la synchronisation. Alignez leurs valeurs ou désactivez la synchronisation.`,
  // Les trois règles du format 7 ([MOT-30]).
  'derive-saturation': (champ, valeur) => `${champ} : ${valeur}. Saisissez un décalage de saturation entre ${borne(-BORNES_DU_COLOR_SHIFT.saturation, 'fr')} et ${borne(BORNES_DU_COLOR_SHIFT.saturation, 'fr')}.`,
  'derive-clarte': (champ, valeur) => `${champ} : ${valeur}. Saisissez un décalage de luminosité entre ${borne(-BORNES_DU_COLOR_SHIFT.clarte, 'fr', { decimales: 2 })} et ${borne(BORNES_DU_COLOR_SHIFT.clarte, 'fr', { decimales: 2 })}.`,
  'derive-nulle': (champ) => `${champ} : deux décalages à zéro. Retirez ce champ du fichier.`,
  'origine-inconnue': (champ, valeur) => `${champ} : origine « ${valeur} » inconnue. Faites corriger ce champ dans le fichier.`,
  'identifiant-forme': (champ, valeur) => `Identifiant « ${valeur} » invalide. Utilisez p- suivi de huit caractères parmi 0–9 et a–f.`,
  'identifiants-uniques': (champ, valeur) => `Identifiant « ${valeur} » en double. Donnez un identifiant unique à chaque palette.`,
  'base-inconnue': (champ, valeur) => `${champ} : « ${valeur} » invalide. Indiquez soft ou vivid, ou retirez le champ pour le choix automatique.`,
  'crans-emplois': (champ, valeur) => `Ajoutez la nuance ${valeur}, nécessaire aux usages et aux contrastes.`,
  // N101 : les quatre règles du format 3 (W6.3, W7.2).
  'crans-libres-nombre': (champ, valeur) => `${champ} : ${valeur} nuances. Choisissez un nombre entre ${BORNES_DES_CRANS_LIBRES.nombre[0]} et ${BORNES_DES_CRANS_LIBRES.nombre[1]}.`,
  'crans-libres-numeros': (champ, valeur) => `${champ} : « ${valeur} » n’est pas accepté. Utilisez un multiple de ${BORNES_DES_CRANS_LIBRES.pas} entre ${BORNES_DES_CRANS_LIBRES.premier} et ${BORNES_DES_CRANS_LIBRES.dernier}, plus grand que le numéro précédent.`,
  'base-libre': (champ) => `${champ} : sans effet sur une palette libre. Retirez ce champ du fichier.`,
  'originale-identique': (champ) => `${champ} : identique à la référence. Retirez ce champ du fichier.`,
  // Les quatre règles du format 4 ([ENT-14], [MOT-28], [PLA-28]).
  'intensites-valeur': (champ, valeur) => `${champ} : « ${valeur} » invalide. Indiquez 1, ou retirez ce champ pour avoir Soft et Vivid.`,
  'intensites-incompatible': (champ) => `${champ} : incompatible avec une seule intensité. Retirez base et parts du fichier, puis activez la synchronisation du Color shift.`,
  'fonds-sombres-bornes': (champ, valeur) => `${champ} : ${valeur}. Saisissez une intensité entre 0 et 1.`,
  'contenu-sans-theme': (champ) => `${champ} : gardez au moins un thème, Light ou Dark.`,
  // Les huit règles du format 5 (Z10.5, N141).
  'reglages-bornes': (champ, valeur) => `${champ} : « ${valeur} » sort des bornes. La teinte va de ${borne(-BORNES_DES_REGLAGES.teinte, 'fr')}° à ${borne(BORNES_DES_REGLAGES.teinte, 'fr', { signe: true })}°, la luminosité de ${borne(BORNES_DES_REGLAGES.clarte.bas, 'fr', { decimales: 2 })} à ${borne(BORNES_DES_REGLAGES.clarte.haut, 'fr', { decimales: 2, signe: true })}, la saturation de 0 à 1.`,
  'reglage-nul': (champ) => `${champ} : réglage à zéro. Retirez ce champ du fichier.`,
  'reglages-intensites': (champ) => `${champ} : incompatible avec le nombre d’intensités. Retirez ce champ du fichier.`,
  'porteur-base': (champ) => `${champ} : profil déjà défini par base. Retirez ce champ du fichier.`,
  'porteur-manquant': (champ) => `${champ} : indiquez soft ou vivid pour situer la référence.`,
  'reglages-sans-originale': (champ) => `${champ} : couleur d’origine manquante. Faites corriger la sauvegarde.`,
  'depart-sans-reglage': (champ) => `${champ} : aucun réglage associé. Retirez ce champ du fichier.`,
  'depart-identique': (champ) => `${champ} : identique à la couleur d’origine. Retirez ce champ du fichier.`,
  // Les couleurs figées d'une palette reprise du fichier ([VAR-13]).
  'figees-sans-liste': (champ) => `${champ} : couleurs figées sans liste de nuances, ou d'une autre forme que les intensités de la palette. Ajoutez crans, donnez { light, dark } avec intensites: 1 et { soft, vivid } sans lui, ou retirez ce champ du fichier.`,
  'figees-longueur': (champ, valeur) => `${champ} : ${valeur} couleurs pour un autre nombre de nuances. Donnez une couleur par nuance.`,
  'figees-incompatible': (champ) => `${champ} : incompatible avec des couleurs figées. Retirez ce champ du fichier.`,
  'crans-figes': (champ, valeur) => `${champ} : « ${valeur} » invalide. Les nuances sont des entiers positifs, en ordre croissant.`,
};

/** Le texte d'un refus de [REC-05]. */
export function texteDuRefus(refus: Refus): string {
  return REFUS[refus.regle](nommerChamp(refus.chemin), nombre(refus.valeur));
}

/** Le blocage d'une recette enregistrée par une version plus récente du plugin. */
export function recetteFuture(version: number): Constat {
  return {
    ou: `Sauvegarde au format ${version}`,
    quoi: `UCM Palettes accepte le format ${FORMAT_RECETTE}. Cette sauvegarde utilise un format plus récent. La génération est bloquée.`,
    geste: 'Mettez UCM Palettes à jour. Exportez vos données avant tout remplacement ou toute réinitialisation.',
  };
}

/** Le nombre d'erreurs d'une validation : plusieurs erreurs peuvent porter sur le même champ. */
const erreursDeValidation = (refus: readonly Refus[]): string =>
  (refus.length === 1 ? '1 erreur de validation' : `${refus.length} erreurs de validation`);

/** Le blocage d'une recette enregistrée que la validation refuse. */
export function recetteIllisible(refus: readonly Refus[]): Constat {
  return {
    ou: 'Palettes et réglages illisibles',
    quoi: `La génération est indisponible : ${erreursDeValidation(refus)}. Première erreur : ${texteDuRefus(refus[0])}`,
    geste: 'Exportez vos données pour les garder. Importez une sauvegarde valide ou réinitialisez les palettes et les réglages.',
  };
}

/** Les gestes des palettes et réglages en fichier (section 10.1, [REC-11]). */
export const TEXTES_DE_LA_RECETTE = {
  exporter: 'Exporter les palettes et les réglages',
  importer: 'Importer les palettes et les réglages',
  repartir: 'Réinitialiser les palettes et les réglages',
  exporterLeRapport: 'Exporter le rapport de vérification',
  confirmerLImport: 'Remplacer par cette sauvegarde',
  confirmerLeDepart: 'Réinitialiser',
  annuler: 'Annuler',
  sansEcart: "Palettes et réglages identiques.",
  importSansDessin: "L’import remplace les palettes et les réglages. Les cadres Figma restent inchangés.",
  confirmationDuDepart: "Toutes les palettes seront retirées du plugin et les réglages réinitialisés. Exportez-les d’abord pour les garder.",
  titre: 'Palettes et réglages',
} as const;

/** Le titre de la confirmation d'un import ([REC-08]). */
export function titreDeLImport(fichier: string): string {
  return `Remplacer les palettes et les réglages par « ${fichier} » ?`;
}

/** Une ligne de l'écart d'import : des palettes par leur nom, ou des réglages communs. */
export function ligneDEcart(genre: 'ajoutees' | 'retirees' | 'modifiees' | 'parametres', noms: readonly string[]): string {
  const titres = {
    ajoutees: noms.length === 1 ? 'Palette à ajouter' : 'Palettes à ajouter',
    retirees: noms.length === 1 ? 'Palette à retirer' : 'Palettes à retirer',
    modifiees: noms.length === 1 ? 'Palette à modifier' : 'Palettes à modifier',
    parametres: 'Configuration à modifier',
  };
  return `${titres[genre]} : ${noms.join(', ')}.`;
}

/** Le nom d'un réglage commun dans l'écart d'import. */
export const NOMS_DES_PARAMETRES = {
  crans: 'numéros des nuances',
  courbes: 'luminosité des nuances',
  profils: 'intensités des couleurs',
  fonds: 'couleurs de fond pour les contrastes',
  seuils: 'minimums et seuils de détection',
  derives: 'préréglage Tailwind',
  gamut: 'espace de couleur',
  intensiteDesFondsSombres: 'fonds du thème Dark',
  contenuDesPlanches: 'contenu des planches',
  texteDesBoutons: 'texte des boutons',
} as const;

/** Le nom d'un seuil dans l'écart d'import, plutôt que « minimums et seuils de détection » d'un bloc (V12.2, N072). */
export const SEUILS_DE_L_IMPORT: Record<keyof Recette['seuils'], string> = {
  texte: 'minimum des textes',
  nonTexte: 'minimum des éléments visibles',
  profilsConfondus: 'écart minimal entre Soft et Vivid',
  palettesProches: 'écart minimal entre deux palettes',
};

const NOMS_DES_CHAMPS: Record<ChampDePalette, string> = {
  nom: 'nom',
  reference: 'couleur de référence',
  intensites: 'nombre d’intensités',
  base: 'palette de base',
  parts: 'intensités propres',
  deriveTeinte: 'Color shift, teinte',
  deriveSaturation: 'Color shift, saturation',
  deriveClarte: 'Color shift, luminosité',
  // N101 : les deux champs du format 3.
  crans: 'nuances de la palette libre',
  originale: 'couleur de référence d’origine',
  // N142 : le champ du format 5.
  reglages: 'teinte, saturation et luminosité',
  figees: 'couleurs figées',
};

/** Les valeurs modifiées de chaque palette, palette de base comprise (V12.2, N072). */
export function ligneDesValeurs(palettes: readonly { readonly nom: string; readonly champs: readonly ChampDePalette[] }[]): string {
  const titre = palettes.length === 1 ? 'Palette à modifier' : 'Palettes à modifier';
  return `${titre} : ${palettes.map(({ nom, champs }) => `${nom} (${champs.map((champ) => NOMS_DES_CHAMPS[champ]).join(', ')})`).join(' ; ')}.`;
}

/** Ce que l'import change, par nature : couleurs, minimums, signalements (V12.2, N073). */
export function lignesDeNature(nature: { readonly couleurs: boolean; readonly minimums: boolean; readonly detection: boolean }): string[] {
  return [
    nature.couleurs ? 'Couleurs : les nuances des palettes concernées changent.' : null,
    nature.minimums ? 'Contrastes minimums : les garanties peuvent changer, et un autre minimum du texte change les nuances de texte.' : null,
    nature.detection ? 'Détection des couleurs proches : seuls les signalements peuvent changer.' : null,
  ].filter((ligne): ligne is string => ligne !== null);
}

/** Ce que l'import ferait aux cadres déjà générés (V12.2, N074). */
export function consequenceSurLaPlanche(aMettreAJour: readonly string[], orphelins: readonly string[]): string {
  if (aMettreAJour.length === 0 && orphelins.length === 0) return 'Sur la planche : aucun cadre à jour n’est touché.';
  const parties = [
    aMettreAJour.length === 0 ? null : `${aMettreAJour.length === 1 ? '1 cadre passera' : `${aMettreAJour.length} cadres passeront`} « À actualiser » (${aMettreAJour.join(', ')})`,
    orphelins.length === 0 ? null : `${orphelins.length === 1 ? '1 cadre restera' : `${orphelins.length} cadres resteront`} sans palette (${orphelins.join(', ')})`,
  ].filter((partie): partie is string => partie !== null);
  return `Sur la planche : ${parties.join(' ; ')}.`;
}

/** Un fichier importé qui ne se lit pas : la recette enregistrée reste intacte ([REC-08]). */
export function importInvalide(fichier: string, refus: readonly Refus[]): Constat {
  return {
    ou: `Import impossible : ${fichier}`,
    quoi: `Ce fichier contient ${erreursDeValidation(refus)}. Première erreur : ${texteDuRefus(refus[0])} Vos palettes et vos réglages actuels sont conservés.`,
    geste: 'Corrigez ce fichier ou importez une autre sauvegarde.',
  };
}

/** Un fichier importé d'une version que ce plugin ne lit pas. */
export function importFutur(fichier: string, version: number): Constat {
  return {
    ou: `Import impossible : ${fichier}, format ${version}`,
    quoi: `Cette sauvegarde utilise un format plus récent que le format ${FORMAT_RECETTE} accepté par UCM Palettes. Vos palettes et réglages sont conservés.`,
    geste: 'Mettez UCM Palettes à jour, puis réimportez ce fichier.',
  };
}

/** Les libellés de la génération et de l'onglet Palettes (section 13.2). */
export const TEXTES_DU_DESSIN = {
  dessiner: 'Générer sur Figma',
  redessinerQuandMeme: 'Remplacer le cadre et son contenu',
  voirSurLaPlanche: 'Afficher dans Figma',
  reessayer: 'Réessayer',
  confirmer: 'Générer sur Figma',
  annuler: 'Annuler',
  plancheSansPalette: "Créez une palette dans l’onglet « Création », puis générez-la ici.",
  versLesPalettes: 'Créer une palette',
  palettesEtReglages: 'Palettes et réglages',
  themeDesFiches: 'Thème des fiches',
} as const;

/** La ligne technique de la carte « Palettes et réglages » (V8.5, N050). */
export function detailsTechniques(empreinte: string | null, versionDuSuivi: number): string {
  return `Format des palettes et réglages : ${FORMAT_RECETTE} · empreinte : ${empreinte ?? 'aucune'} · suivi des cadres : version ${versionDuSuivi}`;
}

/** Une génération refusée : Figma n'a pas pu lire le cadre existant d'une palette (V8.6, N052). */
export function lectureImpossible(noms: readonly string[]): Constat {
  return {
    ou: `Lecture impossible : ${citer(noms)}`,
    quoi: `Figma ne peut pas lire ${noms.length === 1 ? 'ce cadre' : 'ces cadres'}. Génération annulée pour éviter les doublons.`,
    geste: 'Synchronisez dans l’onglet Gestion, puis relancez la génération.',
  };
}

/** Un suivi des cadres écrit par une version plus récente du plugin (V8.8, N053). */
export function suiviFutur(): Constat {
  return {
    ou: 'Planche d’une version plus récente',
    quoi: 'Ces cadres nécessitent une version plus récente d’UCM Palettes. Vous ne pouvez pas les lire ni les mettre à jour avec cette version.',
    geste: 'Mettez le plugin à jour pour générer les palettes.',
  };
}

/** La progression d'une génération, à la place de son bouton ([UI-05], [PLA-24]). */
export function progressionDuDessin(fait: number, total: number, nom: string): string {
  return total === 1 ? `Génération de « ${nom} »…` : `Palette ${fait + 1} sur ${total} : génération de « ${nom} »…`;
}

/** La progression courte que porte le bouton du dessin en cours, dans sa propre boîte (R4). */
export function progressionDuBouton(fait: number, total: number): string {
  return total === 1 ? 'En cours…' : `Palette ${fait + 1} sur ${total}`;
}

/** Le blocage d'une police indisponible ([PLA-22]). */
export function policeIndisponible(style: string): Constat {
  return {
    ou: `Police indisponible : ${style}`,
    quoi: `Figma n’a pas pu charger ${style}. Aucune palette n’a été générée sur la planche.`,
    geste: 'Activez ou installez la police Inter, puis réessayez.',
  };
}

/**
 * Une génération interrompue : le cadre en cours n'est pas posé, et l'ancien
 * cadre de cette palette reste en place. Une génération de plusieurs palettes
 * nomme celles déjà créées et celles qui attendent (V8.4, N054) ; « Réessayer »
 * reprend à la palette fautive. L'erreur de Figma se lit dans le détail
 * technique.
 */
export function dessinInterrompu(nom: string, message: string, creees: readonly string[] = [], restantes: readonly string[] = []): ConstatIllustre {
  const conservees = creees.length === 0 ? '' : ` ; ${creees.length === 1 ? `celle de ${citer(creees)} est conservée` : `celles de ${citer(creees)} sont conservées`}`;
  const suite = creees.length === 0 && restantes.length === 0
    ? 'aucun nouveau cadre créé'
    : `cadre non créé${conservees}`;
  const attente = restantes.length === 0 ? '' : ` ${restantes.length === 1 ? `${citer(restantes)} n’a pas encore été générée` : `${citer(restantes)} n’ont pas encore été générées`}.`;
  return {
    ou: `Génération interrompue : ${nom}`,
    quoi: `La génération s’est arrêtée : ${suite}.${attente}`,
    geste: restantes.length === 0 ? 'Réessayez de générer la palette.' : 'Réessayez : la génération reprend à cette palette.',
    detail: `Détail de l’erreur : ${message}`,
  };
}

/** Une génération refusée : la recette enregistrée n'est plus celle que l'aperçu montre (E13). */
export function dessinSurUneAutreRecette(): Constat {
  return {
    ou: 'Les données du fichier ont changé',
    quoi: 'Les palettes ou réglages ont changé. Génération annulée : l’aperçu n’est plus à jour.',
    geste: 'Rechargez les palettes, puis vérifiez l’aperçu avant de générer.',
  };
}

const citer = (noms: readonly string[]): string => noms.map((nom) => `« ${nom} »`).join(', ');

/** Les calques qu'une mise à jour retirerait, à confirmer avant la génération ([PLA-03], D-H). Le message les cite par `calques`, dessinés en mentions de layer. */
export function constatDesCalquesEtrangers(nom: string, calques: readonly { readonly nom: string; readonly type: string }[]): Constat {
  const seul = calques.length === 1;
  return {
    ou: `Contenu ajouté dans le cadre de « ${nom} »`,
    quoi: seul
      ? 'La mise à jour supprimera le calque que vous avez ajouté dans ce cadre :'
      : `La mise à jour supprimera les ${calques.length} calques que vous avez ajoutés dans ce cadre :`,
    calques,
    geste: seul
      ? 'Sortez ce calque du cadre pour le garder, ou confirmez sa suppression.'
      : 'Sortez ces calques du cadre pour les garder, ou confirmez leur suppression.',
  };
}

/** La carte d'une palette supprimée dont le cadre reste dans Figma ([ENT-03], [PLA-27], N079, N080, N083, N084). */
export const TEXTES_DE_LA_PALETTE_SUPPRIMEE = {
  texte: 'Palette supprimée du plugin. Ce cadre ne sera plus mis à jour.',
  supprimer: 'Supprimer définitivement',
  reprendre: 'Reprendre depuis les variables',
  enConflit: 'Exportez vos modifications ou rechargez les palettes avant de supprimer un cadre.',
  supprime: (nom: string) => `Cadre « ${nom} » supprimé. Ctrl+Z dans Figma le rétablit.`,
} as const;

/** Le sandbox a refusé « Supprimer définitivement » : le fichier a changé depuis la lecture ([PLA-27], N085). */
export function suppressionRefusee(nom: string): Constat {
  return {
    ou: `Cadre non supprimé : ${nom}`,
    quoi: 'Le fichier a changé depuis la dernière lecture. Ce cadre n’est plus celui d’une palette supprimée.',
    geste: 'Synchronisez dans l’onglet Gestion.',
  };
}

/** La copie d'un cadre de palette, faite par le designer ([PLA-25], E15). */
export function copieDeCadre(nom: string): Constat {
  return {
    ou: `Copie du cadre « ${nom} »`,
    quoi: 'Cette copie ne reçoit pas les mises à jour de la palette.',
    geste: 'Actualisez le cadre d’origine, puis dupliquez-le.',
  };
}

/** L'information d'un document Display P3 (section 6.7, E11). */
export function noticeDisplayP3(): Constat {
  return {
    ou: 'Fichier Figma en Display P3',
    quoi: 'La pipette lit un code Display P3, différent du code sRGB de la carte.',
    geste: 'Copiez le code hexadécimal sur la carte pour obtenir le sRGB.',
  };
}

/** Les couleurs d'une palette que la planche peint autrement que l'aperçu (L6.14). */
export function ecartDePeinture(nom: string, ecarts: readonly { readonly nom: string; readonly apercu: string | null; readonly peint: string }[]): ConstatIllustre {
  const [premier] = ecarts;
  const compte = ecarts.length === 1 ? '1 couleur ne correspond pas' : `${ecarts.length} couleurs ne correspondent pas`;
  return {
    ou: `Différence entre l’aperçu et la planche : ${nom}`,
    quoi: `${compte} à l’aperçu.`,
    geste: 'Actualisez la palette sur Figma. Si l’écart persiste, envoyez ce message au mainteneur du plugin.',
    detail: `Exemple, ${premier.nom} : ${premier.apercu ?? 'couleur absente'} dans l’aperçu, ${premier.peint} sur la planche.`,
  };
}

/** Les textes que la planche porte dans le document (section 9, récit R1 de W3.6), N093 à N099. */
export const TEXTES_DE_LA_PLANCHE = {
  // N093 : les titres des sections d'un thème ; une palette à une intensité a « La rampe », et des variables sans profil.
  rampes: 'Les deux rampes',
  rampe: 'La rampe',
  contrastes: 'Contrastes, nuance par nuance',
  // N096 : les repères dans une pastille, et la note des profils confondus.
  reperage: REFERENCE,
  confondu: CONFONDUS,
  noteDuRepere: `${REFERENCE} : la couleur de référence exacte.`,
  noteDuRepereAjuste: (hexa: string) => `${REFERENCE} : la couleur de référence, ajustée pour rester lisible. Couleur choisie : ${hexa}.`,
  noteDesConfondus: `${CONFONDUS} : Soft et Vivid presque identiques à cette nuance.`,
  mode: { light: 'Thème Light', dark: 'Thème Dark' },
} as const;

/**
 * La section « Interface de test » de l'onglet Création ([UI-14]) : l'écran
 * « Membres de l'équipe », sur le modèle de Radix Themes, et la grille des
 * composants par état (N108, N113).
 */
export const TEXTES_DE_L_INTERFACE_DE_TEST = {
  titre: 'Interface de test',
  sousTitreDeLaCarte: "La palette sur un écran d’exemple",
  resume: (mode: Mode, profil: string | null) => (profil ? `Thème ${NOM_DU_MODE[mode]} · ${profil}` : `Thème ${NOM_DU_MODE[mode]}`),
  profil: 'Profil peint',
  libelleVue: 'Vue',
  vue: 'Vue de l’interface de test',
  vues: { ecran: 'Écran', etats: 'États' },
  ecran: "Écran avec les couleurs de la palette",
  etats: 'Composants de la palette, par état',
  peint: {
    fond: 'fond',
    texte: 'texte',
    contour: 'contour',
    anneau: 'anneau',
    coche: 'coche',
    icone: 'icône',
    pastille: 'pastille',
    separateur: 'séparateur',
    fondAuSurvol: 'fond au survol',
  },
  equipe: {
    organisation: 'Studio Nord',
    navigation: ['Paramètres', 'Membres', 'Facturation', 'Intégrations'],
    titre: 'Membres de l’équipe',
    sousTitre: '4 membres · 1 invitation en attente',
    inviter: 'Inviter',
    icone: 'ⓘ',
    encart: 'L’invitation de camille@nord.studio expire dans 2 jours.',
    renvoyer: 'Renvoyer',
    membres: [
      { nom: 'Alex Martin', role: 'Administrateur', badge: 'plein' },
      { nom: 'Camille Roy', role: 'Invitée', badge: 'texte' },
      { nom: 'Inès Diallo', role: 'Membre', badge: 'teinte' },
    ],
    roleParDefaut: 'Rôle par défaut',
    membre: 'Membre',
    coche: COCHE,
    notifier: 'Notifier par e-mail',
    acces: 'Accès invité',
    boutons: ['Annuler', 'Brouillon', 'Enregistrer'],
  },
  composants: {
    etats: ['default', 'hover', 'pressed', 'focus'],
    plein: 'Bouton plein',
    soft: 'Bouton soft',
    contour: 'Bouton contour',
    sansFond: 'Bouton sans fond',
    champ: 'Champ',
    lien: 'Lien',
    badge: 'Badge',
    action: 'Action',
    texte: 'Texte',
    lienColore: 'Lien coloré',
    nouveau: 'Nouveau',
    sansEtat: '—',
  },
} as const;

/** Le panneau « Ajuster la référence » et sa trace dans la configuration (W7, X7). */
export const TEXTES_DE_L_AJUSTEMENT = {
  lien: 'Ajuster la référence',
  titre: 'Ajuster la référence',
  originale: 'Originale',
  proposition: 'Proposition',
  plusSombre: 'Un pas plus sombre',
  plusClair: 'Un pas plus clair',
  code: 'Code de la proposition',
  garanties: 'Garanties',
  aucuneGarantieManquee: "Toutes les garanties sont tenues avant et après.",
  appliquer: 'Appliquer',
  annuler: 'Annuler',
  ajusteeDepuis: (hexa: string) => `Ajustée depuis ${hexa}`,
  telleQuelle: "Couleur de référence inchangée.",
  revenir: 'Revenir à l’originale',
  colonnes: { garantie: 'Garantie', theme: 'Thème', avant: 'Avant', apres: 'Après' },
  sur: 'sur',
  laPage: 'la page',
  laCarte: 'la carte',
} as const;

/**
 * La phrase en tête de la modale « Ajuster la référence » (Z5.2, rédaction a,
 * N136) : une idée par phrase, la variable de la première garantie manquée de
 * chaque thème, son libellé d'abord et son code ensuite (I1), sans ratio. En
 * Light, une garantie manquée dit une couleur trop claire ; en Dark, trop sombre.
 */
export function pourquoiAjuster(manques: readonly { readonly mode: Mode; readonly variable: VariableDePalette }[]): string {
  const phrases = manques.map(({ mode, variable }) => `En Thème ${NOM_DU_MODE[mode]}, elle est trop ${mode === 'light' ? 'claire' : 'sombre'} pour « ${LIBELLE_DE_LA_VARIABLE[variable]} » (${variable}).`);
  return ['La palette utilise votre couleur telle quelle.', ...phrases].join(' ');
}

/**
 * Le thème et l'intensité d'une garantie de la modale (N137) : « Light ·
 * Vivid » dans la colonne Thème, « Thème Light · Vivid » en titre de groupe
 * sous 552 px.
 */
export function themeDeLaGarantie(mode: Mode, profil: Intensite, enTitre: boolean): string {
  const theme = enTitre ? `Thème ${NOM_DU_MODE[mode]}` : NOM_DU_MODE[mode];
  return profil === 'unique' ? theme : `${theme} · ${NOM_DU_PROFIL[profil]}`;
}

/** Une garantie avant ou après la proposition : « ✓ 3,03:1 », « ✗ 2,92:1 » (N138). */
export function resultatDeLaGarantie(tenue: boolean, contraste: number): string {
  return `${tenue ? COCHE : CROIX} ${contrasteEcrit(contraste)}`;
}

/**
 * La ligne sous les pas (N139) : la nuance que la proposition vise, puis ce
 * que chaque pas voisin changerait, « Nuance 600 dans les deux thèmes · un
 * pas plus clair : 700 en Dark ».
 */
export function nuancesDeLAjustement(
  crans: { readonly [M in Mode]: number },
  voisins: readonly { readonly sens: -1 | 1; readonly changements: readonly { readonly mode: Mode; readonly numero: number }[] }[],
): string {
  const visee = crans.light === crans.dark ? `Nuance ${crans.light} dans les deux thèmes` : `Nuance ${crans.light} en Light, ${crans.dark} en Dark`;
  const pas = voisins.map(({ sens, changements }) => `un pas ${sens < 0 ? 'plus sombre' : 'plus clair'} : ${changements.map(({ mode, numero }) => `${numero} en ${NOM_DU_MODE[mode]}`).join(', ')}`);
  return [visee, ...pas].join(' · ');
}

/**
 * La ligne sous le code d'une référence qui manque des garanties, avant
 * « Ajuster la référence » (maquette Z3.1, lien b ; N135). Des manques dans
 * les deux thèmes se comptent ensemble.
 */
export function garantiesManqueesDeLaReference(manques: { readonly [M in Mode]: number }): string {
  const total = manques.light + manques.dark;
  const themes = MODES_DU_REFERENTIEL.filter((mode) => manques[mode] > 0).map((mode) => `en Thème ${NOM_DU_MODE[mode]}`);
  return `${total} ${total === 1 ? 'garantie manquée' : 'garanties manquées'} ${themes.join(' et ')}`;
}

/** Le bilan d'un profil avant et après la proposition : « Vivid ✗ 2 → ✓ », ou « Soft ✓ inchangé ». */
export function bilanDeLAjustement(profil: Intensite, avant: number, apres: number): string {
  const resultat = (manquees: number) => (manquees === 0 ? COCHE : `${CROIX} ${manquees}`);
  const nom = profil === 'unique' ? 'Garanties' : NOM_DU_PROFIL[profil];
  return avant === apres
    ? `${nom} ${resultat(avant)} inchangé`
    : `${nom} ${resultat(avant)} → ${resultat(apres)}`;
}

/** Un code saisi dans la configuration remplace une référence ajustée : l'originale n'est plus gardée (section 3 de la conception). */
export function originaleRetiree(originale: string): Constat {
  return {
    ou: `Couleur d’origine retirée : ${originale}`,
    quoi: 'La nouvelle référence remplace la couleur d’origine.',
    geste: 'Faites Ctrl+Z ou saisissez à nouveau la couleur d’origine pour la retrouver.',
  };
}

/** La nuance de la référence, une fois si les deux thèmes s'accordent (V10.1). */
function nuancesDeLaReference(ancrage: Ancrage): string {
  const { light, dark } = ancrage.crans;
  return light === dark ? `nuance ${light}` : `nuance ${light} en Thème Light, ${dark} en Thème Dark`;
}

/**
 * La ligne de la référence sous le nom de la palette (V10.1, N062) : elle
 * nomme le profil porteur d'une palette à deux intensités seulement ([PLA-18]).
 */
export function enTeteDeLaReference(hexa: string, ancrage: Ancrage): string {
  return `Couleur de référence ${hexa} · ${avecLeNom(ancrage.profil, nuancesDeLaReference(ancrage))}`;
}

/** Le verdict d'un thème, en tête de sa section : ses garanties manquées, chaque intensité comptée (N098). */
export function verdictDuTheme(manquees: number): string {
  if (manquees === 0) return `${COCHE} Toutes les garanties tenues`;
  return manquees === 1 ? '1 garantie manquée' : `${manquees} garanties manquées`;
}

/** La légende des grilles, en une ligne ([PLA-16], N099). */
export function legendeDesContrastes(seuils: Recette['seuils']): string {
  return `Ligne : fond · colonne : texte · gras dès ${seuilEcrit(seuils.texte)}:1 · maigre dès ${seuilEcrit(seuils.nonTexte)}:1 · effacé en dessous · AA dès ${seuil(SEUILS_PAR_USAGE.texte, 'fr')} · AAA dès ${seuil(SEUIL_TEXTE_AAA, 'fr')}`;
}

/** Les libellés de l'onglet Gestion ([UI-24] à [UI-29]). */
export const TEXTES_DE_LA_GESTION = {
  connexion: 'Connexion à Figma',
  synchroniser: 'Synchroniser avec les tokens Figma',
  planches: 'Planches',
  page: 'page',
  // Le nom que la page prend au premier dessin, tant qu'aucune n'est choisie ([PLA-01]).
  pageParDefaut: 'Palettes',
  pageACreer: 'créée à la première planche',
  changer: 'Changer',
  planche: 'Planche',
  modifier: 'Modifier',
  creerLaPlanche: 'Créer la planche',
  actualiser: 'Actualiser',
  afficher: 'Afficher',
  colonnePalette: 'Palette',
  colonneNuances: 'Nuances',
  pageDesPlanches: 'Page des planches',
  champDeLaPage: 'Page',
  nouvellePage: 'Nouvelle page',
  nomDeLaNouvellePage: 'Nom de la nouvelle page',
  enregistrer: 'Enregistrer',
  annuler: 'Annuler',
  introuvableSurLaPage: 'Synchronisez pour la chercher dans tout le fichier',
  introuvableDansLeFichier: 'Absente du fichier',
  illisible: 'Figma refuse de lire son cadre',
  tokens: 'Tokens',
  tokensFigma: 'Tokens Figma',
  ecrireDansLesTokens: 'Écrire dans les tokens',
  mettreAJour: 'Mettre à jour',
  destinationChangee: 'La destination a changé',
  destinationDesTokens: 'Destination des tokens',
  collection: 'Collection',
  nouvelleCollection: 'Nouvelle collection',
  nomDeLaNouvelleCollection: 'Nom de la nouvelle collection',
  collectionIntrouvable: 'collection introuvable',
  groupe: 'Groupe',
  themes: 'Thèmes Light et Dark',
  dansLeChemin: 'Dans le chemin',
  enModes: 'En modes',
  simulation: 'Simulation',
  modesLightEtDark: 'modes Light, Dark',
  palettesDuPlugin: 'Palettes du plugin',
  dejaDansLeFichier: 'Déjà dans le fichier',
  dansLesBibliotheques: 'Dans les bibliothèques',
  desBibliotheques: 'Publiées par une bibliothèque distante',
  resumeDeLaRecette: 'Importer, exporter, rapport',
  valeur: 'Valeur',
  remettre: 'Remettre les couleurs du plugin',
  laisser: 'Laisser les couleurs de Figma',
  supprimerLesVariables: 'Supprimer les variables…',
  variablesEnConflit: 'Exportez vos modifications ou rechargez les palettes avant d’écrire dans les tokens.',
  horsDuPlugin: 'Lues dans les variables du fichier, hors du plugin.',
  variablesDuFichier: 'Variables du fichier',
  modifierDansLePlugin: 'Modifier dans le plugin',
  bibliotheque: 'Bibliothèque',
  couleursLuesALaCopie: 'Couleurs lues à la copie',
  copierDansLePlugin: 'Copier dans le plugin',
  copier: 'Copier',
  nuance: 'Nuance',
  dansFigma: 'Dans Figma',
  dansLePlugin: 'Dans le plugin',
  apresLaMiseAJour: 'Après la mise à jour',
  alias: 'Un alias',
} as const;

/** L'état de la planche d'une palette, dans sa ligne de sortie ([UI-26]). */
export function etatDeLaPlancheEcrit(etat: EtatDuCadre): string {
  return {
    'a-jour': 'À jour',
    perimee: 'À actualiser',
    'jamais-dessinee': 'Pas encore créée',
    introuvable: 'Introuvable',
    illisible: 'Lecture impossible',
  }[etat];
}

/** L'état d'une fiche, le plus urgent de ses sorties ([UI-26]). */
export function etatDeLaFicheEcrit(etat: EtatDeLaFiche): string {
  return {
    modifiee: 'Modifiée dans Figma',
    'a-mettre-a-jour': 'À mettre à jour',
    'pas-encore': 'Pas encore sur Figma',
    synchronisee: 'Synchronisée',
  }[etat];
}

/** Le compte des palettes d'un état, dans le bilan du bloc « Connexion à Figma » ([UI-24]). */
export function bilanDeLEtat(etat: EtatDeLaFiche, nombre: number): string {
  const pluriel = nombre > 1;
  return {
    modifiee: `${nombre} ${pluriel ? 'modifiées' : 'modifiée'} dans Figma`,
    'a-mettre-a-jour': `${nombre} à mettre à jour`,
    'pas-encore': `${nombre} pas encore sur Figma`,
    synchronisee: `${nombre} ${pluriel ? 'synchronisées' : 'synchronisée'}`,
  }[etat];
}

/** Le temps écoulé depuis le dernier état lu dans le fichier ([UI-24]). */
export function synchroniseIlYA(secondes: number): string {
  if (secondes < 60) return 'Synchronisé à l’instant';
  const minutes = Math.floor(secondes / 60);
  if (minutes < 60) return `Synchronisé il y a ${minutes} min`;
  return `Synchronisé il y a ${Math.floor(minutes / 60)} h`;
}

/** Le titre de la barre des palettes du plugin ([UI-25]). */
export function palettesDuPlugin(nombre: number): string {
  return `Palettes du plugin · ${nombre}`;
}

/** Où la planche d'une palette se trouve, dans sa ligne de sortie. */
export function pageDeLaPlanche(nom: string): string {
  return `page ${nom}`;
}

/** Le nombre de planches qu'une page porte, dans la carte « Page des planches » ; rien pour une page sans planche. */
export function planchesDeLaPage(nombre: number): string {
  if (nombre === 0) return '';
  return nombre === 1 ? '1 planche' : `${nombre} planches`;
}

/** L'infobulle du résultat des garanties d'une fiche, qui ouvre Vérification ([UI-26]). */
export function verifierLaPalette(nom: string): string {
  return `Vérifier ${nom}`;
}

/** Un refus de « Enregistrer », dans la carte « Page des planches » ([PLA-29]). */
export function refusDeLaPage(issue: Exclude<IssueDeLaPage, { issue: 'choisie' | 'suivi-futur' }>): ConstatIllustre {
  switch (issue.issue) {
    case 'nom-pris':
      return {
        ou: `Nouvelle page : ${issue.nom}`,
        quoi: 'Une page du fichier porte déjà ce nom.',
        geste: 'Choisissez cette page dans la liste, ou donnez un autre nom.',
      };
    case 'nom-vide':
      return {
        ou: 'Nouvelle page',
        quoi: 'La page n’a pas de nom.',
        geste: 'Saisissez un nom, puis enregistrez.',
      };
    case 'page-introuvable':
      return {
        ou: 'Page des planches',
        quoi: 'Cette page n’existe plus dans le fichier.',
        geste: 'Annulez, synchronisez, puis choisissez une autre page.',
      };
    case 'interrompue':
      return {
        ou: 'Page des planches',
        quoi: issue.deplaces === 1 ? 'Figma a interrompu le déplacement. 1 planche a rejoint la page.' : `Figma a interrompu le déplacement. ${issue.deplaces} planches ont rejoint la page.`,
        geste: 'Synchronisez, puis enregistrez de nouveau la page.',
        detail: issue.message,
      };
  }
}

/** L'état des tokens d'une palette, dans sa ligne de sortie ([UI-26], [VAR-05]). */
export function etatDesTokensEcrit(etat: EtatDesTokens): string {
  return {
    'jamais-ecrits': 'Pas encore écrits',
    'a-jour': 'À jour',
    'a-mettre-a-jour': 'À mettre à jour',
    modifies: 'Modifiés dans Figma',
    introuvables: 'Introuvables',
  }[etat];
}

const variables = (nombre: number): string => (nombre === 1 ? '1 variable' : `${nombre} variables`);
const couleurs = (nombre: number): string => (nombre === 1 ? '1 couleur' : `${nombre} couleurs`);

/** Le nombre de variables d'une palette à jour, ou d'une collection de la liste ([UI-26], [UI-30]). */
export function nombreDeVariables(nombre: number): string {
  return variables(nombre);
}

/** Ce qu'une première écriture, ou une écriture vers une autre destination, crée. */
export function variablesACreer(nombre: number): string {
  return `${variables(nombre)} à créer`;
}

/** Ce que le plugin a changé depuis la dernière écriture. */
export function couleursChangeesDansLePlugin(nombre: number): string {
  return nombre === 1 ? '1 couleur a changé dans le plugin' : `${nombre} couleurs ont changé dans le plugin`;
}

/** Ce que le designer a changé dans Figma depuis la dernière écriture ([VAR-06]). */
export function couleursChangeesALaMain(nombre: number): string {
  return nombre === 1 ? '1 couleur changée à la main' : `${nombre} couleurs changées à la main`;
}

/** Les variables du suivi que le fichier ne porte plus. */
export function variablesDisparues(nombre: number): string {
  return nombre === 1 ? '1 variable a disparu du fichier' : `${nombre} variables ont disparu du fichier`;
}

/** Le titre de l'encart d'une écriture qui crée des variables ([UI-31]). */
export function titreDeLEcriture(nom: string): string {
  return `Écrire ${nom} dans les tokens Figma ?`;
}

/**
 * Ce que l'écriture crée, où, sous quels noms, et ce qu'elle remplace
 * ([UI-31]). `aPart` compte les variables qu'un autre paragraphe de l'encart
 * décrit, renommées ou remplacées : la phrase ne dit plus qu'aucune ne change.
 */
export function texteDeLEcriture(creees: number, collection: string, premier: string, dernier: string, remplacees: number, aPart = 0): string {
  const naissance = creees === 1
    ? `1 variable de couleur sera créée dans la collection « ${collection} » : ${premier}.`
    : `${creees} variables de couleur seront créées dans la collection « ${collection} », de ${premier} à ${dernier}.`;
  if (remplacees === 0 && aPart > 0) return naissance;
  const suite = remplacees === 0
    ? 'Aucune variable existante n’est modifiée.'
    : remplacees === 1 ? '1 couleur déjà écrite sera remplacée.' : `${remplacees} couleurs déjà écrites seront remplacées.`;
  return `${naissance} ${suite}`;
}

/** Le bouton qui confirme l'écriture ([UI-31]). */
export function ecrireNVariables(nombre: number): string {
  return `Écrire ${variables(nombre)}`;
}

/** Le titre de l'encart d'une écriture qui remplace des variables du même nom ([UI-31], [VAR-08]). */
export function titreDeLaMiseAJour(nom: string): string {
  return `Mettre à jour ${nom} dans les tokens Figma ?`;
}

/** Les variables du même nom que la collection porte déjà, et dont l'écriture remplace les couleurs ([UI-31], [VAR-08]). */
export function texteDesExistantes(nombre: number, collection: string, premier: string, dernier: string): string {
  return nombre === 1
    ? `La collection « ${collection} » porte déjà la variable ${premier} : sa couleur sera remplacée par celle du plugin.`
    : `La collection « ${collection} » porte déjà ${nombre} de ces variables, de ${premier} à ${dernier} : leurs couleurs seront remplacées par celles du plugin.`;
}

/** Le bouton qui confirme le remplacement des variables du même nom ([UI-31], [VAR-08]). */
export function remplacerNVariables(nombre: number): string {
  return `Remplacer ${variables(nombre)}`;
}

/** Les variables du même nom que la collection porte déjà ([UI-26], [VAR-08]). */
export function variablesARemplacer(nombre: number): string {
  return nombre === 1 ? '1 variable existante à remplacer' : `${nombre} variables existantes à remplacer`;
}

/** Le résumé de la simulation : ce que la destination donne pour une palette ([UI-30]). */
export function resumeDeLaSimulation(nombre: number, modes: number): string {
  return `${variables(nombre)} · ${modes === 1 ? '1 mode' : `${modes} modes`}`;
}

/** Les nuances que la simulation ne déplie pas ([UI-30]). */
export function autresNuances(nombre: number): string {
  return nombre === 1 ? '1 autre nuance' : `${nombre} autres nuances`;
}

/** Le titre de l'encart d'une palette « Modifiés dans Figma » ([UI-32]). */
export function titreDesModifiees(nombre: number, nom: string): string {
  return nombre === 1 ? `1 couleur de ${nom} n’est plus celle du plugin.` : `${nombre} couleurs de ${nom} ne sont plus celles du plugin.`;
}

/** Le titre de l'encart des couleurs à mettre à jour d'une palette ([UI-31]). */
export function titreDesCouleursAMettreAJour(nombre: number, nom: string): string {
  return nombre === 1 ? `1 couleur de ${nom} a changé dans le plugin.` : `${nombre} couleurs de ${nom} ont changé dans le plugin.`;
}

/** Le texte explicatif de l'encart des couleurs à mettre à jour ([UI-31]). */
export function texteDesCouleursAMettreAJour(nombre: number): string {
  return nombre === 1
    ? 'Figma porte encore la couleur de la dernière écriture. La mise à jour la remplace par celle du plugin.'
    : 'Figma porte encore les couleurs de la dernière écriture. La mise à jour les remplace par celles du plugin.';
}

/** Le bouton qui met à jour les couleurs d'une palette ([UI-31]). */
export function mettreAJourNCouleurs(nombre: number): string {
  return nombre === 1 ? 'Mettre à jour 1 couleur' : `Mettre à jour ${nombre} couleurs`;
}

export function valeurDansFigma(hexa: string): string {
  return `${hexa} dans Figma`;
}

export function valeurDansLePlugin(hexa: string): string {
  return `${hexa} dans le plugin`;
}

/** Les couleurs que l'encart ne liste pas ([UI-32]). */
export function etNAutres(nombre: number): string {
  return nombre === 1 ? 'Et 1 autre.' : `Et ${nombre} autres.`;
}

/** Un nom de variable déjà pris dans la collection ([VAR-08]) ; `autre` nomme la palette de la recette qui le porte. */
export function nomDejaPris(palette: string, nom: string, autre?: string): Constat {
  if (autre !== undefined) {
    return {
      ou: `Tokens non écrits : ${palette}`,
      titre: 'Tokens non écrits',
      objets: [paletteCitee(palette)],
      quoi: `La variable « ${nom} » appartient déjà à ${autre}.`,
      geste: 'Renommez l’une des deux palettes, ou changez le groupe de la destination des tokens.',
    };
  }
  return {
    ou: `Tokens non écrits : ${palette}`,
    titre: 'Tokens non écrits',
    objets: [paletteCitee(palette)],
    quoi: `La collection contient déjà une variable « ${nom} ». Cette variable appartient à une autre palette ou ne fait pas partie des variables à écrire.`,
    geste: 'Renommez la palette, ou changez le groupe de la destination des tokens.',
  };
}

/** La ligne « Tokens Figma » d'une palette dont l'écriture serait refusée : la palette qui tient les noms. */
export function nomsPrisPar(autre: string): string {
  return `Noms déjà pris par ${autre}`;
}

/** Ce qu'une écriture a changé dans le fichier sans pouvoir le défaire : une variable, un mode ou une collection. */
export interface ResteNomme {
  readonly nom: string;
  /** Faux pour un mode ou une collection. */
  readonly variable: boolean;
}

/** Ce qui reste changé, en une phrase ; `restes` n'est pas vide. */
function resteChange(restes: readonly ResteNomme[]): string {
  const [premier] = restes;
  if (restes.every((reste) => reste.variable)) {
    return restes.length === 1 ? `La variable ${premier.nom} reste changée.` : `${restes.length} variables restent changées, dont ${premier.nom}.`;
  }
  return restes.length === 1 ? `L’élément ${premier.nom} reste changé.` : `${restes.length} éléments restent changés, dont ${premier.nom}.`;
}

/** Figma a refusé d'enregistrer l'écriture après la première mutation : le plugin l'a défaite, entièrement ou non ([VAR-07]). */
export function ecritureDefaite(message: string, restes: readonly ResteNomme[]): ConstatIllustre {
  return {
    ou: 'Écriture des tokens annulée',
    quoi: restes.length === 0
      ? 'Figma a refusé d’enregistrer les tokens. Le fichier est revenu à son état précédent.'
      : `Figma a refusé d’enregistrer les tokens. Certains changements n’ont pas pu être annulés. ${resteChange(restes)}`,
    geste: restes.length === 0 ? 'Synchronisez dans l’onglet Gestion, puis réessayez.' : 'Faites Ctrl+Z dans Figma pour revenir à l’état d’avant, puis réessayez.',
    detail: `Détail de l’erreur : ${message}`,
  };
}

/** La collection de la destination a quitté le fichier ([VAR-09]). */
export function collectionDisparue(palette: string): Constat {
  return {
    ou: `Tokens non écrits : ${palette}`,
    titre: 'Tokens non écrits',
    objets: [paletteCitee(palette)],
    quoi: 'La collection de la destination n’est plus dans le fichier.',
    geste: 'Changez la destination des tokens, puis écrivez de nouveau.',
  };
}

/** Figma a refusé un mode Light ou Dark ([VAR-10]) ; `restes` nomme ce que le plugin n'a pas pu défaire. */
export function modesRefuses(palette: string, message: string, restes: readonly ResteNomme[] = []): ConstatIllustre {
  return {
    ou: `Tokens non écrits : ${palette}`,
    titre: 'Tokens non écrits',
    objets: [paletteCitee(palette)],
    quoi: `Figma a refusé d’ajouter un mode Light ou Dark à la collection.${restes.length === 0 ? '' : ` Certains changements n’ont pas pu être annulés. ${resteChange(restes)}`}`,
    geste: 'Choisissez « Dans le chemin » dans la destination des tokens, ou une collection qui porte déjà ces deux modes.',
    detail: `Détail de l’erreur : ${message}`,
  };
}

/** Figma a levé au milieu d'une palette ([VAR-07]) ; `restes` nomme les variables que le plugin n'a pas pu défaire. */
export function ecritureInterrompue(palette: string, message: string, restes: readonly ResteNomme[] = []): ConstatIllustre {
  const [premier] = restes;
  if (!premier) {
    return {
      ou: `Écriture interrompue : ${palette}`,
      titre: 'Écriture interrompue',
      objets: [paletteCitee(palette)],
      quoi: 'Figma a interrompu l’écriture. Les variables créées pour cette palette ont été retirées.',
      geste: 'Écrivez de nouveau la palette.',
      detail: `Détail de l’erreur : ${message}`,
    };
  }
  return {
    ou: `Écriture interrompue : ${palette}`,
    titre: 'Écriture interrompue',
    objets: [paletteCitee(palette)],
    quoi: restes.length === 1
      ? `Figma a interrompu l’écriture. La variable ${premier.nom} reste modifiée.`
      : `Figma a interrompu l’écriture. ${restes.length} variables restent modifiées, dont ${premier.nom}.`,
    geste: restes.length === 1
      ? 'Écrivez de nouveau la palette, puis confirmez le remplacement de cette variable.'
      : 'Écrivez de nouveau la palette, puis confirmez le remplacement de ces variables.',
    detail: `Détail de l’erreur : ${message}`,
  };
}

/** La recette rangée a changé depuis la lecture : rien n'est écrit ([VAR-07]). */
export function variablesSurUneAutreRecette(): Constat {
  return {
    ou: 'Les données du fichier ont changé',
    quoi: 'Les palettes ou réglages ont changé. Écriture annulée : l’aperçu n’est plus à jour.',
    geste: 'Rechargez les palettes, puis écrivez de nouveau.',
  };
}

/** Un refus de « Enregistrer », dans la carte « Destination des tokens » ([VAR-16]). */
export function refusDeLaDestination(refus: RefusDeDestination, nom = ''): Constat {
  return {
    couche: {
      ou: 'Collection',
      objets: [collectionCitee(nom)],
      quoi: `La collection « ${nom} » contient des variables liées à celles de primitives. Il faut écrire les couleurs dans primitives.`,
      geste: 'Choisissez la collection des primitives.',
    },
    collection: {
      ou: 'Collection',
      quoi: 'La collection n’a pas de nom, ou n’est plus dans le fichier.',
      geste: 'Saisissez un nom, ou choisissez une collection de la liste.',
    },
    groupe: {
      ou: 'Groupe',
      quoi: 'Figma refuse « . », « { », « } » et un « $ » en tête dans un nom de variable.',
      geste: 'Retirez ces caractères du groupe.',
    },
    themes: {
      ou: 'Thèmes Light et Dark',
      quoi: 'L’emplacement des thèmes Light et Dark n’est pas choisi.',
      geste: 'Choisissez « Dans le chemin » ou « En modes ».',
    },
  }[refus];
}

/** Une couche UCM ne reçoit pas les primitives d'une palette. */
export function coucheInterdite(palette: string, nom: string): Constat {
  const quoi = quoiDeLaCouche('Cette collection contient des variables liées à celles de ', (primitives) => `. Les couleurs d’une palette s’écrivent dans ${primitives}.`);
  return {
    ou: `Tokens non écrits : ${palette}, collection ${nom}`,
    titre: 'Tokens non écrits',
    objets: [paletteCitee(palette), collectionCitee(nom)],
    quoi: texteDesMorceaux(quoi),
    quoiMorceaux: quoi,
    geste: 'Changez la destination des tokens : choisissez la collection des primitives.',
  };
}

/** Les textes des variables d'une palette supprimée ([UI-35], [VAR-11]). */
export const TEXTES_DES_VARIABLES_SUPPRIMEES = {
  texte: (nombre: number) => (nombre === 1
    ? 'Palette supprimée du plugin. 1 variable de cette palette reste dans Figma.'
    : `Palette supprimée du plugin. ${nombre} variables de cette palette restent dans Figma.`),
  confirmation: (nombre: number) => `Supprimer ${variables(nombre)} de Figma ? Les calques qui les citent perdent cette liaison.`,
  confirmer: (nombre: number) => `Supprimer ${variables(nombre)}`,
  supprimees: (nombre: number) => (nombre === 1 ? '1 variable supprimée. Ctrl+Z dans Figma la rétablit.' : `${nombre} variables supprimées. Ctrl+Z dans Figma les rétablit.`),
} as const;

/** Le sandbox a refusé « Supprimer les variables… » : la recette porte de nouveau la palette ([VAR-11]). */
export function suppressionDesVariablesRefusee(): Constat {
  return {
    ou: 'Variables non supprimées',
    quoi: 'Le fichier a changé depuis la dernière lecture. Cette palette n’est plus supprimée.',
    geste: 'Synchronisez dans l’onglet Gestion.',
  };
}

/** Le titre de la liste des palettes que le fichier porte dans ses variables ([UI-33]). */
export function dejaDansLeFichier(nombre: number): string {
  return `Déjà dans le fichier · ${nombre}`;
}

/** Ce qu'une palette groupée du fichier regroupe, sur sa ligne de « Déjà dans le fichier ». */
export function regroupementDuFichier(forme: FormeGroupee): string {
  return {
    'intensites-themes-chemin': 'Soft et Vivid, Light et Dark',
    'intensites-themes-modes': 'Soft et Vivid',
    'themes-chemin': 'Light et Dark',
  }[forme];
}

/** Ce qu'une palette du fichier porte : ses couleurs, et les modes de sa collection ([UI-33]). */
export function couleursDeLaPaletteDuFichier(nombre: number, modes: readonly string[]): string {
  const compte = nombre === 1 ? '1 couleur' : `${nombre} couleurs`;
  return modes.length === 1 ? `${compte} · 1 mode` : `${compte} · modes ${modes.join(', ')}`;
}

/** La ligne sous l'encart d'un fichier sans palette, quand ses variables en portent ([UI-22]). */
export function palettesDansLesVariables(nombre: number): string {
  return nombre === 1 ? 'Ce fichier porte déjà 1 palette dans ses variables.' : `Ce fichier porte déjà ${nombre} palettes dans ses variables.`;
}

/** Le lien de cette ligne, vers l'onglet Gestion. */
export function voirDansGestion(nombre: number): string {
  return nombre === 1 ? 'La voir dans Gestion' : 'Les voir dans Gestion';
}

/** Les libellés de la reprise d'une palette du fichier ([UI-34]). */
export const TEXTES_DE_LA_REPRISE = {
  titre: 'Palette reprise des variables du fichier',
  fichier: 'Fichier',
  plugin: 'Plugin',
  choix: 'Couleurs de la palette',
  recalculees: 'Recalculées',
  tellesQuelles: 'Telles quelles',
  figee: 'Aucune couleur ne change. La palette garde les couleurs du fichier, sans rôles ni garanties.',
  gardentLeurNom: 'Les variables gardent leur nom et leurs liaisons.',
  retrouver: 'Retrouver les réglages',
  recherche: 'Recherche des réglages…',
  appliquer: 'Appliquer ces réglages',
  retrouves: 'Réglages retrouvés. Aucune couleur ne change.',
  retrouvesEnLight: 'Réglages retrouvés. Les couleurs Light ne changent pas ; le thème Dark est calculé.',
  introuvables: 'Aucun réglage ne reproduit ces couleurs.',
  convertir: 'Passer au format du plugin',
  annuler: 'Annuler',
} as const;

/** Ce que « Passer au format du plugin » fera d'une palette reprise, avant la confirmation ([UI-34], [VAR-13]). */
export function texteDeLaConversion(
  nom: string,
  cas: { readonly enPlace: boolean; readonly renommees: number; readonly de: string; readonly vers: string; readonly occupe: string | null },
): string {
  if (cas.occupe !== null) return `La collection porte déjà une variable « ${cas.occupe} » : renommez-la dans Figma, ou changez le groupe de la destination des tokens.`;
  const devient = `${nom} devient une palette du plugin, comme celles qu’il crée.`;
  const suite = !cas.enPlace
    ? 'Ses tokens s’écriront dans la destination des tokens à la prochaine mise à jour ; ses variables actuelles restent dans Figma, et l’onglet Gestion propose de les supprimer.'
    : cas.renommees === 0
      ? 'Ses variables gardent leur nom et leurs liaisons.'
      : cas.renommees === 1
        ? `1 variable prend le nom du plugin et garde ses liaisons : ${cas.de} devient ${cas.vers}.`
        : `${cas.renommees} variables prennent le nom du plugin et gardent leurs liaisons, par exemple ${cas.de} devient ${cas.vers}.`;
  return `${devient} ${suite} Ce choix est définitif.`;
}

/** Ce que le sandbox a refusé à « Passer au format du plugin » ([VAR-13]). */
export function conversionRefusee(issue: { readonly issue: 'nom-pris'; readonly nom: string } | { readonly issue: 'refusee' | 'recette-changee' | 'suivi-futur' } | { readonly issue: 'interrompue'; readonly message: string; readonly restes?: readonly { readonly nom: string }[] }): string {
  switch (issue.issue) {
    case 'nom-pris':
      return `La collection porte déjà une variable « ${issue.nom} » : rien n’a changé.`;
    case 'refusee':
      return 'Cette palette n’est plus une palette reprise du fichier : rien n’a changé.';
    case 'recette-changee':
      return 'Les palettes du fichier ont changé entre-temps : rien n’a changé. Réessayez.';
    case 'suivi-futur':
      return 'Ce fichier a été écrit par une version plus récente du plugin : rien n’a changé.';
    case 'interrompue':
      if (issue.restes?.length) {
        return `Figma a refusé de renommer une variable. Certains changements n’ont pas pu être annulés. ${resteChange(issue.restes.map(({ nom }) => ({ nom, variable: true })))} Faites Ctrl+Z dans Figma pour revenir à l’état d’avant, puis réessayez. ${issue.message}`;
      }
      return `Figma a refusé de renommer une variable : rien n’a changé. ${issue.message}`;
  }
}

/** Le résultat d'une recherche de réglages qui n'a pas retrouvé toutes les couleurs ([VAR-13]). */
export function reglagesApproches(nombre: number): string {
  return `Réglages approchés : ${nombre === 1 ? '1 couleur changerait' : `${nombre} couleurs changeraient`}.`;
}

/** Ce que la mise à jour changera dans Figma, sous la bascule de l'encart de Création ([UI-34]). */
export function couleursQuiChangeront(nombre: number, total: number, creees = 0): string {
  const naissance = creees === 1 ? '1 variable sera créée' : `${creees} variables seront créées`;
  if (nombre === 0) return creees === 0 ? 'Aucune couleur ne change dans Figma.' : `${naissance} dans Figma, à la mise à jour dans l’onglet Gestion.`;
  const compte = nombre === 1 ? `1 couleur sur ${total} changera` : `${nombre} couleurs sur ${total} changeront`;
  return `${creees === 0 ? compte : `${compte} et ${naissance}`} dans Figma, à la mise à jour dans l’onglet Gestion.`;
}

/** La ligne des tokens d'une palette reprise : sa collection et son chemin d'origine ([UI-34]). */
export function origineDesTokens(collection: string, chemin: string): string {
  return chemin === '' ? collection : `${collection} / ${chemin}`;
}

/** Les couleurs que « Mettre à jour » remplacerait, sur le nombre de variables de la palette ([UI-34]). */
export function couleursSurNChangent(nombre: number, total: number): string {
  return nombre === 1 ? `1 couleur sur ${total} change` : `${nombre} couleurs sur ${total} changent`;
}

/** Les variables d'origine qu'une mise à jour renomme, quand elle ne crée ni ne remplace rien ([UI-34]). */
export function variablesARenommer(nombre: number): string {
  return `${variables(nombre)} à renommer`;
}

/** Ce que la mise à jour renomme, par l'exemple de la première variable ([UI-34]). */
export function texteDuRenommage(nombre: number, de: string, vers: string): string {
  return nombre === 1
    ? `1 variable d’origine sera renommée : ${de} devient ${vers}. Elle garde ses liaisons.`
    : `${nombre} variables d’origine seront renommées : ${de} devient ${vers}, et les autres de la même façon. Elles gardent leurs liaisons.`;
}

/** Le titre de l'encart de remplacement ([UI-34]). */
export function titreDuRemplacement(nombre: number, nom: string): string {
  return nombre === 1 ? `Remplacer 1 couleur de ${nom} dans Figma ?` : `Remplacer ${nombre} couleurs de ${nom} dans Figma ?`;
}

/** Le bouton qui confirme le remplacement ([UI-34]). */
export function remplacerNCouleurs(nombre: number): string {
  return nombre === 1 ? 'Remplacer 1 couleur' : `Remplacer ${nombre} couleurs`;
}

/** Le sandbox n'a pas retrouvé la palette du fichier ([VAR-13]). */
export function repriseRefusee(): Constat {
  return {
    ou: 'Palette non reprise',
    quoi: 'Le fichier ne contient plus les variables de cette palette.',
    geste: 'Synchronisez dans l’onglet Gestion.',
  };
}

/** Le nombre de variables d'une collection de bibliothèque, qui ne se choisit pas comme destination ([UI-30], [VAR-14]). */
export function lectureSeule(nombre: number): string {
  return `${variables(nombre)} · lecture seule`;
}

/** Une collection de bibliothèque et son nombre de variables : deux collections du même nom se distinguent ainsi ([UI-33]). */
export function collectionDeBibliotheque(nom: string, nombre: number): string {
  return `${nom} (${variables(nombre)})`;
}

/** Le nombre de couleurs d'une palette de bibliothèque, dont les modes ne sont pas connus avant la copie ([UI-33]). */
export function couleursDeBibliotheque(nombre: number): string {
  return couleurs(nombre);
}

/** Le titre de la confirmation de « Copier dans le plugin » ([VAR-14]). */
export function titreDeLaCopie(nom: string): string {
  return `Copier ${nom} dans le plugin ?`;
}

/** Ce que la copie ajoute au fichier ([VAR-14]). */
export function texteDeLaCopie(nombre: number): string {
  return nombre === 1 ? '1 variable de la bibliothèque sera ajoutée au fichier.' : `${nombre} variables de la bibliothèque seront ajoutées au fichier.`;
}

/** La bibliothèque ne porte plus la palette ([VAR-14]). */
export function copieRefusee(): Constat {
  return {
    ou: 'Palette non copiée',
    quoi: 'La library ne contient plus cette palette.',
    geste: 'Synchronisez dans l’onglet Gestion.',
  };
}

/** Les variables importées ne portent que des alias ([VAR-14]). */
export function copieSansCouleur(origines: readonly string[] = [], palette?: string): Constat {
  if (origines.length === 0) {
    return {
      ou: 'Palette non copiée',
      quoi: 'Toutes les variables de cette palette sont liées à celles d’une autre palette.',
      geste: 'Copiez la palette contenant les couleurs d’origine.',
    };
  }
  return {
    ou: 'Palette non copiée',
    titre: 'Palette non copiée',
    ...copieSansCouleurDesOrigines(origines, palette, {
      quoi: 'Toutes ses variables sont liées à celles de ',
      geste: 'Copiez d’abord ',
      et: ' et ',
      autresDansLaPhrase: (nombre) => ` et de ${nombre} autres palettes`,
      autresDansLeGeste: (nombre) => ` et ${nombre} autres palettes`,
      apresLeGeste: (cible) => (cible === undefined ? '.' : `, puis ${cible}.`),
    }),
  };
}

/** Figma a levé en listant ou en important les variables de la bibliothèque ([VAR-14]). */
export function bibliothequeIllisible(message: string): ConstatIllustre {
  return {
    ou: 'Palette non copiée',
    quoi: 'Figma n’a pas pu lire les variables de la library.',
    geste: 'Vérifiez que la library est activée dans ce fichier, puis synchronisez dans l’onglet Gestion.',
    detail: `Détail de l’erreur : ${message}`,
  };
}

/** Figma n'a pas rendu les collections des bibliothèques : leurs palettes ne paraissent pas ([VAR-14]). */
export function bibliothequesIllisibles(noms: readonly string[] = []): Constat {
  return {
    ou: 'Libraries',
    quoi: noms.length > 0 ? `Figma n’a pas pu lire ces collections de libraries : ${noms.join(', ')}. Leurs palettes ne sont pas affichées ici.` : 'Figma n’a pas pu lire les collections des libraries. Leurs palettes ne sont pas affichées ici.',
    geste: 'Synchronisez dans l’onglet Gestion pour relire ces collections.',
  };
}

export function tokensPartiels(noms: readonly string[]): Constat {
  return { ou: 'Palette partiellement écrite', quoi: `Ces noms sont occupés par des variables hors de la palette : ${noms.join(', ')}.`, geste: 'Renommez ces variables dans Figma, ou changez le groupe de la destination, puis mettez à jour.' };
}

export function formeDesThemes(themes: 'chemin' | 'modes' | 'light-seul'): string {
  return themes === 'light-seul' ? 'Light seul' : themes === 'modes' ? 'Thèmes en modes' : 'Thèmes dans le chemin';
}

export function modeDisparu(palette: string, mode: string): Constat {
  return { ou: `Tokens non écrits : ${palette}`, titre: 'Tokens non écrits', objets: [paletteCitee(palette)], quoi: `Le mode ${mode} suivi n’est plus dans la collection.`, geste: 'Rétablissez le mode avec Annuler dans Figma, ou annulez la reprise et reprenez la palette après synchronisation.' };
}

export function gesteInterrompu(message: string): ConstatIllustre {
  return { ou: 'Figma a interrompu la demande', quoi: 'La demande n’a pas abouti.', geste: 'Synchronisez dans Gestion, puis réessayez.', detail: `Détail de l’erreur : ${message}` };
}

export function referencesImportees(noms: readonly string[]): Constat {
  return { ou: 'Références de bibliothèque importées', quoi: `Ces références sont disponibles dans le fichier : ${noms.join(', ')}. La palette n’a pas été copiée.`, geste: 'Synchronisez, puis réessayez la copie.' };
}

export function ancienneSortie(nombre: number): string {
  return `${variables(nombre)} de l’ancienne destination restent dans Figma. Leur suppression ne touche pas la destination actuelle.`;
}
