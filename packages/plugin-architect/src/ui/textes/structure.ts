/** Les textes de « À faire dans Figma » en mode Tokens, des corrections de structure (variables manquantes, crans, modes, scopes), et de leur application. */

import type { ObjetDeVue } from '../lignesDuTableau';
import { ARTICLES, nombreLisible, TEXTES_ARBRE } from './arbre';
import { TEXTES } from './nomenclature';
import { enListe as liste, GESTES_DE_STRUCTURE, INDICE_CRAN_SANS_SENS, SCOPES_DE_FIGMA, scopeDeFigma } from '@ucm-kit/core/controles';

const variables = (nombre: number): string => (nombre === 1 ? '1 variable' : `${nombre} variables`);
const corrections = (nombre: number): string => (nombre === 1 ? '1 correction' : `${nombre} corrections`);
const listeOu = (mots: readonly string[]): string => (mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} ou ${mots[mots.length - 1]}`);

/** Le bouton dit le même objet que la puce de la vue qu'il ouvre (P60). Un compte cite son premier élément dans le nom accessible. */
function voirDansLeTableau(objet: ObjetDeVue): { readonly libelle: string; readonly nomAccessible: string } {
  if (!('nombre' in objet)) {
    const libelle = `Voir ${ARTICLES[objet.sorte]}`;
    return { libelle, nomAccessible: `${libelle} ${objet.nom} dans le tableau` };
  }
  const libelle = `Voir les ${TEXTES_ARBRE.puceDeVue(objet).nom}`;
  const autres = objet.nombre - 1;
  return { libelle, nomAccessible: `${libelle} dans le tableau : ${objet.premier} et ${nombreLisible(autres)} autre${autres > 1 ? 's' : ''}` };
}

/** « dans le mode clair », « dans les modes clair et sombre ». */
const dansLesModes = (modes: readonly string[]): string => (modes.length === 1 ? `dans le mode ${modes[0]}` : `dans les modes ${modes.length < 2 ? modes.join('') : `${modes.slice(0, -1).join(', ')} et ${modes[modes.length - 1]}`}`);

const NOMBRES_EN_LETTRES = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

/** « dans ce mode », « dans chacun de ces deux modes ». */
const dansChacunDe = (nombre: number): string => (nombre === 1 ? 'dans ce mode' : `dans chacun de ces ${NOMBRES_EN_LETTRES[nombre] || nombre} modes`);

/** Un champ de style tel qu'une phrase le nomme, par son nom dans Figma, et s'il est féminin. */
const CHAMPS_DITS: Readonly<Record<string, readonly [string, boolean?]>> = {
  fontFamily: ['la famille de police', true], fontStyle: ['le style de police'], fontWeight: ['le style de police'], fontSize: ['la taille', true],
  lineHeight: ['l’interligne'], letterSpacing: ['l’espacement des lettres'], paragraphSpacing: ['l’espacement des paragraphes'], paragraphIndent: ['le retrait des paragraphes'],
  color: ['la couleur', true], offsetX: ['le décalage horizontal'], offsetY: ['le décalage vertical'], radius: ['le flou'], spread: ['l’étalement'],
};
const champDit = (champ: string): readonly [string, boolean?] => CHAMPS_DITS[champ] ?? [champ];

/** Le champ d'un style : `ombre` est le rang de l'ombre quand le style en porte plusieurs. */
interface SujetDeStyle { readonly champ: string; readonly sorte: 'texte' | 'ombre'; readonly ombre?: number }

/** « l’étalement de cette ombre », « la taille de ce style », « le flou de l’ombre 2 de ce style ». */
const champDuStyle = ({ champ, sorte, ombre }: SujetDeStyle): string =>
  `${champDit(champ)[0]} ${sorte === 'texte' ? 'de ce style' : ombre === undefined ? 'de cette ombre' : `de l’ombre ${ombre} de ce style`}`;

const enTeteDePhrase = (texte: string): string => `${texte.charAt(0).toLocaleUpperCase('fr')}${texte.slice(1)}`;

export const TEXTES_STRUCTURE = {
  // La question d'un champ de style lié au même chemin dans le groupe voisin de celui des autres champs (C63 style-hors-du-groupe)
  champHorsDuGroupe: {
    /** `tous` : chacun des autres champs comparés est lié sous `groupe`. */
    phrase: (sujet: SujetDeStyle, variable: string, groupe: string, autres: number, tous: boolean): readonly (string | { readonly chemin: string })[] => {
      const nombre = NOMBRES_EN_LETTRES[autres] || String(autres);
      return [
        `${enTeteDePhrase(champDuStyle(sujet))} est lié${champDit(sujet.champ)[1] ? 'e' : ''} à `, { chemin: variable },
        `. ${tous ? `Ses ${nombre} autres champs` : `${enTeteDePhrase(nombre)} de ses autres champs`} sont liés à des variables de `, { chemin: groupe }, '.',
      ];
    },
    /** `valeurs` : la valeur dans le mode par défaut de la variable proposée et celle de la variable liée, quand elles diffèrent. */
    lier: (champ: string, chemin: string, valeurs?: { readonly apres: string; readonly avant: string }): string =>
      `Lier ${champDit(champ)[0]} à ${chemin}${valeurs ? ` (${valeurs.apres} au lieu de ${valeurs.avant})` : ''}`,
    garder: (chemin: string): string => `Garder ${chemin}, c’est voulu`,
    geste: (sujet: SujetDeStyle): string => `Choisissez la variable que ${champDuStyle(sujet)} doit suivre`,
  },
  jeuxIdentiques: {
    phrase: (dossiers: readonly string[]): string => `Les dossiers ${liste(dossiers)} contiennent des styles liés aux mêmes variables. Ces styles ont les mêmes valeurs.`,
    consequence: 'Le mode du cadre détermine la valeur des variables.',
    geste: (aGarder: string): string => `Gardez les styles du dossier ${aGarder}. Remplacez les styles des autres dossiers dans vos maquettes avant de les supprimer.`,
  },
  // La question d'un dossier où aucune variable ne suit une règle d'alias cochée (C63 dossier-hors-regle, P58 8.9).
  dossierHorsRegle: {
    variables: TEXTES.variablesDuDossier,
    collectionsCochees: TEXTES.collectionsCochees,
    ailleurs: (ailleurs: number, sur: number): string => `. ${TEXTES.dansLesAutresDossiers(ailleurs, sur)}`,
    voulu: (nombre: number): string => (nombre === 1 ? 'C’est voulu, ne pas la signaler' : 'C’est voulu, ne pas les signaler'),
    signaler: (nombre: number): string => (nombre === 1 ? 'Signaler la variable' : `Signaler les ${nombre} variables`),
    geste: 'Choisissez une réponse',
  },
  // Onglet : une lecture qui n'a pas abouti ne dit jamais que rien n'est à régler (E4.2)
  lectureDeStructureEchouee: {
    'lecture-levee': 'Le plugin n’a pas pu lire les variables du fichier. Actualisez pour relancer la lecture.',
    'catalogue-absent': 'Le plugin n’a pas pu lire la library de tokens. Vérifiez-la dans la Configuration, puis actualisez.',
    'refus-de-figma': 'Figma a refusé la lecture des variables. Actualisez pour relancer la lecture.',
  } as Readonly<Record<string, string>>,
  // Intertitres
  groupeAlias: 'Alias',
  groupeModes: 'Modes',
  groupeValeurs: 'Valeurs',
  groupeCouches: 'Couches',
  groupeScopes: 'Scopes',
  groupeVariablesManquantes: 'Variables manquantes',
  groupeCrans: 'Nuances',
  groupeTypes: 'Types',
  groupeRangement: 'Rangement',
  collectionSansVariable: ' n’a pas la variable ',
  raisonDuLien: { 'sans-palette': ' Les autres variables de ce groupe ne sont liées à aucune palette de couleurs.', 'palettes-multiples': ' Les autres variables de ce groupe sont liées à plusieurs palettes de couleurs.', 'cible-de-library': ' La nuance à lier se trouve dans une library.' } as Readonly<Record<string, string>>,
  lienAutrePalette: 'Cette variable est liée à une autre palette de couleurs que les autres variables de ce groupe.',
  debutDuMode: (mode: string): string => `En ${mode}, `,
  neViseAucunePalette: ' n’a pas de palette de couleurs.',
  debutDeCharte: (mode: string): string => `En ${mode}, la couleur de charte `,
  charteSansCran: (palette: string): string => ` n’est liée à aucune nuance de la palette ${palette}.`,
  paletteSansCrans: (manque: string): string => ` n’a pas ${manque.includes(',') ? 'les nuances' : 'la nuance'} `,
  variablesQuiEnOntBesoin: (nombre: number, collection: string): string => nombre === 1 ? ` 1 variable de ${collection} en a besoin.` : ` ${nombre} variables de ${collection} en ont besoin.`,
  aucunePaletteDeCetteForme: 'Aucune palette de primitives ne contient les nuances nécessaires à ',
  choisirSaPalette: 'Choisissez la palette de couleurs à utiliser pour ce groupe',
  choisirSonCranDeCharte: 'Choisissez la nuance de votre couleur de charte',
  completerLaPalette: 'Dans UCM Palettes, ajoutez les nuances manquantes à cette palette',
  creerSaPalette: 'Créez la palette de couleurs manquante avec UCM Palettes',
  utiliserLaPalette: (nom: string): string => `Utiliser la palette ${nom}`,
  creerLeLien: 'Créer ',
  viserLaVariable: (mode: string): string => `Viser une autre variable en ${mode}`,
  ecrireLaValeur: (valeur: number, mode: string): string => `Écrire ${valeur} px en ${mode}, au lieu de viser une primitive`,
  // Phrases des constats
  aliasSupprime: 'Cette variable est liée à une variable introuvable.',
  libraryInactive: 'Cette variable est liée à une variable d’une library non activée.',
  sansValeurEnMode: (mode: string): string => `Cette variable n’a pas de valeur en ${mode}.`,
  valeurVide: 'Cette variable n’a pas de valeur. Les autres variables de ce groupe en ont une.',
  crans: (nombre: number, valeur: string): string => `${nombre === 2 ? 'Deux' : nombre} variables de cette échelle valent ${valeur} px. Vérifiez si ces variables doivent avoir la même valeur. Sinon, donnez-leur des valeurs différentes dans la fenêtre Variables.`,
  couleurSansAlias: 'Cette couleur du thème n’est liée à aucune variable.',
  // Les règles d'alias entre collections de la Configuration (P46, 5.7-C) : une phrase pour la valeur saisie, une pour l'alias d'une autre collection, une pour la règle choisie.
  aliasAttendu: {
    intertitre: (saisis: readonly string[], ailleurs: readonly string[], nombre: number): string => {
      return `${[...(saisis.length ? [`Saisies dans ${liste(saisis)}`] : []), ...(ailleurs.length ? [`Alias ailleurs dans ${liste(ailleurs)}`] : [])].join(', ')} (${nombre} variable${nombre > 1 ? 's' : ''})`;
    },
    saisie: (couleur: boolean, modes: readonly string[]): string => `${couleur ? 'Cette couleur' : 'Cette variable'} a une valeur saisie directement ${dansLesModes(modes)}.`,
    ailleurs: (couleur: boolean, modes: readonly string[], cibles: readonly string[]): string => `${couleur ? 'Cette couleur' : 'Cette variable'} est un alias d’une variable hors de ${liste(cibles.map((cible) => `\`${cible}\``))} ${dansLesModes(modes)}.`,
    regle: (couleur: boolean): { readonly debut: string; readonly milieu: string; readonly fin: string } => ({
      debut: `Vous avez choisi que ${couleur ? 'chaque couleur' : 'chaque variable'} de `, milieu: ' soit un alias d’une variable de ', fin: '.',
    }),
    gesteSaisie: (collection: string, nombre: number): string => `Remplacez la valeur par un alias de ${collection} ${dansChacunDe(nombre)}`,
    gesteAilleurs: (collection: string, nombre: number): string => `Remplacez l’alias par un alias de ${collection} ${dansChacunDe(nombre)}`,
    // Une carte qui réunit les variables d'une même règle et des mêmes modes (P58, 3.9) : la phrase du constat au pluriel, avec le nombre de variables.
    saisiePlurielle: (couleur: boolean, nombre: number, modes: readonly string[]): string => `Ces ${nombre} ${couleur ? 'couleurs ont' : 'variables ont'} une valeur saisie directement ${dansLesModes(modes)}.`,
    ailleursPlurielle: (couleur: boolean, nombre: number, modes: readonly string[], cibles: readonly string[]): string => `Ces ${nombre} ${couleur ? 'couleurs sont des alias' : 'variables sont des alias'} de variables hors de ${liste(cibles.map((cible) => `\`${cible}\``))} ${dansLesModes(modes)}.`,
    gesteSaisiePluriel: (collection: string, nombre: number): string => `Remplacez chaque valeur par un alias de ${collection} ${dansChacunDe(nombre)}`,
    gesteAilleursPluriel: (collection: string, nombre: number): string => `Remplacez chaque alias par un alias de ${collection} ${dansChacunDe(nombre)}`,
    ouGarderPluriel: ' ou cliquez sur « Garder tel quel » si ces valeurs sont voulues',
    garderPluriel: 'Cliquez sur « Garder tel quel » si ces valeurs sont voulues',
    garderTelQuelLesVariables: (nombre: number): string => `Garder tel quel : ${variables(nombre)}`,
    colonneVariableEtMode: 'Variable et mode',
    // Une carte qui réunit les variables d'un dossier dont les modes en écart diffèrent (P58, 9.5).
    modesVaries: (couleur: boolean, nombre: number, cibles: readonly string[]): string => `Ces ${nombre} ${couleur ? 'couleurs' : 'variables'} n’ont pas d’alias de ${liste(cibles.map((cible) => `\`${cible}\``))} dans certains de leurs modes.`,
    gesteModesVaries: (collection: string): string => `Donnez-leur un alias de ${collection} dans ces modes`,
    // Une question sans indice et à plus de 12 candidates ne les liste pas (P58, 9.4) : la phrase dit leur nombre et la valeur.
    sansListe: (nombre: number, valeur: string | null): { readonly debut: string; readonly fin: string } => ({ debut: `${variables(nombre)} de `, fin: valeur === null ? ' ont la valeur saisie.' : ` ont la valeur ${valeur}.` }),
    // Garder tel quel (P58, 3.3) : la carte sans correction ni question. Textes proposés, à valider.
    garderTelQuel: 'Garder tel quel',
    garderTelQuelPour: (nom: string): string => `Garder tel quel : ${nom}`,
    ouGarder: ' ou cliquez sur « Garder tel quel » si cette valeur est voulue',
    garder: 'Cliquez sur « Garder tel quel » si cette valeur est voulue',
    // La question (5.17) : plusieurs variables de la collection visée ont la valeur saisie. Textes proposés, à valider.
    plusieurs: { debut: 'Plusieurs variables de ', fin: ' ont cette valeur.' },
    gesteQuestion: (collection: string, couleur: boolean): string => `Choisissez la variable de ${collection} que ${couleur ? 'cette couleur' : 'cette variable'} doit viser`,
    colonneMode: 'Mode',
  },
  // Les paires de groupes à comparer de la Configuration (P46, 5.7-D) : l'alias qui passe d'un groupe à l'autre, le nom présent d'un seul côté.
  paireDeGroupes: {
    dossiersARenommer: (groupe: string, autre: string, n: number): string => (n === 1 ? `Ce dossier du groupe ${groupe} n’existe pas dans le groupe ${autre}.` : `Ces ${n} dossiers du groupe ${groupe} n’existent pas dans le groupe ${autre}.`),
    choisirLeRenommage: 'Choisissez le dossier à renommer ou cliquez sur « Garder cette différence »',
    effetDuRenommage: 'Les variables gardent leurs liaisons. Leur nom publié change.',
    choixDuDossier: (couple: string): string => `Renommer ${couple}`,
    nombreDeVariables: (n: number): string => variables(n),
    dossierDebut: 'Le dossier ',
    dossierFin: (groupe: string, autre: string, n: string): string => ` du groupe ${groupe} n’existe pas dans le groupe ${autre} : ses ${n} variables n’y ont pas de nom identique.`,
    dossiersCandidats: (autre: string): string => ` Dossiers du groupe ${autre} placés au même endroit : `,
    gesteDuDossier: 'Renommez le dossier d’un côté pour que les deux groupes portent le même nom, ou cliquez sur « Garder cette différence »',
    dossiersDebut: 'Les dossiers ',
    dossiersFin: (groupe: string, autre: string, n: string): string => ` du groupe ${groupe} n’existent pas dans le groupe ${autre} : leurs ${n} variables n’y ont pas de nom identique.`,
    aliasDebut: (groupe: string): string => `Cette variable du groupe ${groupe} est un alias de `,
    aliasPluriel: (groupe: string, nombre: number): string => `Ces ${nombre} variables du groupe ${groupe} sont des alias de `,
    citerLeMemeChemin: (groupe: string): string => `Citer le même chemin dans ${groupe}`,
    variablesDuGroupe: (groupe: string): string => `variables du groupe ${groupe}`,
    aliasFin: (autre: string, groupe: string): string => `. Vous avez choisi de comparer les groupes ${autre} et ${groupe}.`,
    gesteDuLien: (groupe: string): string => `Choisissez une variable du groupe ${groupe} pour cet alias ou cliquez sur « Garder ce lien » si ce lien est voulu`,
    nomAbsent: (autre: string, nom: string): string => `Le groupe ${autre} ne contient pas de variable nommée ${nom}.`,
    nomProche: 'Le nom le plus proche est ',
    gesteDeLaDifference: 'Donnez le même nom aux deux variables si elles ont le même rôle ou cliquez sur « Garder cette différence »',
    garderCeLien: 'Garder ce lien',
    garderCetteDifference: 'Garder cette différence',
    garderCeLienPour: (nom: string): string => `Garder ce lien : ${nom}`,
    garderCetteDifferencePour: (nom: string): string => `Garder cette différence : ${nom}`,
  },
  // Une variable qui, dans un mode, cite le dossier d'un autre mode (P58, 9.3).
  modeCroise: {
    cite: (nombre: number, modes: readonly string[] | null, dossier: string | null): string => {
      const vise = dossier === null ? 'le dossier d’un autre mode' : `le dossier ${dossier}`;
      if (modes === null) return `Ces ${nombre} variables citent, dans certains de leurs modes, ${vise}.`;
      const ou = dansLesModes(modes);
      return `${ou.charAt(0).toUpperCase()}${ou.slice(1)}, ${nombre === 1 ? 'cette variable cite' : `ces ${nombre} variables citent`} ${vise}.`;
    },
    suivi: (suivent: number, sur: number): string => `${suivent} alias sur ${sur} de cette collection citent le dossier de leur mode.`,
    geste: 'Remplacez l’alias par une variable du dossier de son mode ou cliquez sur « Garder tel quel » si ce lien est voulu',
    gestePluriel: 'Remplacez chaque alias par une variable du dossier de son mode ou cliquez sur « Garder tel quel » si ces liens sont voulus',
    consequence: 'Citer le même chemin dans le dossier de son mode',
  },
  // Une correction d'alias qui rend deux couleurs d'un dossier illisibles ensemble (P58, 9.2) : sa ligne le dit.
  contrastePerdu: {
    debut: 'Le contraste avec ',
    fin: (avant: number, apres: number, mode: string): string => ` passe de ${String(avant).replace('.', ',')} à ${String(apres).replace('.', ',')} (${mode}).`,
  },
  // Les jeux de styles et les textes des variables de la Configuration (P46, 5.14) : le style dont un champ coché diffère, le texte avec une espace au bord.
  couleurTransparente: {
    phrase: (nombre: number, citee = 0): string => `Cette couleur est transparente ${nombre === 1 ? 'dans son mode' : `dans les ${NOMBRES_EN_LETTRES[nombre] || nombre} modes`}. Un fill ou un stroke lié à cette variable ne se voit pas.${citee > 0 ? ` ${citee} ${citee === 1 ? 'variable la cite' : 'variables la citent'}, directement ou par une chaîne de variables.` : ''}`,
    geste: 'Donnez-lui une opacité dans la fenêtre Variables ou cliquez sur « Garder cette couleur » si elle est voulue',
    garder: 'Garder cette couleur',
    garderPour: (nom: string): string => `Garder cette couleur : ${nom}`,
  },
  jeuDeStyles: {
    /** Pour chaque champ : sujet de la phrase, complément, « le même » et participe de « lié à ». */
    champs: {
      famille: { sujet: 'La police', complement: 'la police', meme: 'la même police', lie: 'liée à ' },
      graisse: { sujet: 'La graisse', complement: 'la graisse', meme: 'la même graisse', lie: 'liée à ' },
      taille: { sujet: 'La taille', complement: 'la taille', meme: 'la même taille', lie: 'liée à ' },
      interligne: { sujet: 'L’interligne', complement: 'l’interligne', meme: 'le même interligne', lie: 'lié à ' },
      espacement: { sujet: 'L’espacement des lettres', complement: 'l’espacement des lettres', meme: 'le même espacement des lettres', lie: 'lié à ' },
      'espacement-des-paragraphes': { sujet: 'L’espacement des paragraphes', complement: 'l’espacement des paragraphes', meme: 'le même espacement des paragraphes', lie: 'lié à ' },
      'retrait-des-paragraphes': { sujet: 'Le retrait des paragraphes', complement: 'le retrait des paragraphes', meme: 'le même retrait des paragraphes', lie: 'lié à ' },
    } as Readonly<Record<string, { readonly sujet: string; readonly complement: string; readonly meme: string; readonly lie: string }>>,
    automatique: 'automatique',
    debut: (sujet: string): string => `${sujet} de ce style est `,
    autresDAccord: (nom: string, complement: string): string => `. Les autres styles nommés ${nom} ont ${complement} `,
    autresEnDesaccord: (nom: string, meme: string): string => `. Les styles nommés ${nom} n’ont pas ${meme}.`,
    choix: (complement: string): string => ` Vous avez choisi de comparer ${complement} entre dossiers.`,
    geste: (complement: string): string => `Changez ${complement} du style dans Figma. Pour conserver cette différence, cliquez sur « Garder cette différence ».`,
    espace: {
      quand: (debut: boolean, fin: boolean): string => (debut && fin ? 'commence et finit' : debut ? 'commence' : 'finit'),
      phrase: (quand: string, modes: readonly string[]): string => `Le texte de cette variable ${quand} par une espace ${dansLesModes(modes)}. Vous avez choisi des textes sans espace au début ni à la fin.`,
      geste: 'Retirez l’espace dans la fenêtre Variables ou cliquez sur « Garder cette espace » si elle est voulue',
      // Le retrait d’une espace (P58, 4.3) : la carte à corrections arrive cochée. Textes proposés, à valider.
      gesteDuRetrait: 'Cochez les modes où retirer l’espace, puis cliquez sur Appliquer, ou cliquez sur « Garder cette espace » si elle est voulue',
      valeur: (texte: string): string => `« ${texte} »`,
      colonneMode: 'Mode',
      garderCetteEspace: 'Garder cette espace',
      garderCetteEspacePour: (nom: string): string => `Garder cette espace : ${nom}`,
    },
  },
  paletteSansLeRole: { debut: 'Cette palette n’a pas ', fin: '.' },
  sansJumelle: ' Aucune variable de cette palette n’est liée à une variable de brands ou utility.',
  prefixesMultiples: ' Les variables de cette palette sont liées à plusieurs groupes de nuances.',
  rampeSansCran: (cran: number | string): { readonly debut: string; readonly fin: string } => ({ debut: 'Le groupe de nuances ', fin: ` n’a pas la nuance ${cran}.` }),
  cranSansSens: INDICE_CRAN_SANS_SENS,
  coucheVisee: (collection: string): string => `Cette couleur est liée à une variable de ${collection}.`,
  coucheAttendue: (collection: string, attendues: string): string => `Cette couleur est liée à une variable de ${collection}. Il faut une variable de ${attendues}.`,
  valeurDirecte: 'Cette couleur n’est liée à aucune variable.',
  modeDuThemeManquant: (collection: string, mode: string): string => `La collection ${collection} n’a pas de mode ${mode}.`,
  modesDuThemeManquants: (collection: string, premier: string, second: string): string => `La collection ${collection} n’a ni mode ${premier} ni mode ${second}.`,
  libelleDuMode: (mode: string): string => ({ light: 'Light', dark: 'Dark' } as Readonly<Record<string, string>>)[mode] ?? mode,
  variableDuThemeSansCouleur: 'Cette variable du thème n’est pas une couleur.',
  variableDuThemeMalRangee: (collection: string): string => `Cette variable du thème est rangée dans ${collection}.`,
  // Questions et cartes de E3 : noms proches d'un rôle, rampes, branches, texte des boutons, doublons, cibles non lues
  nomProcheDUnRole: (roles: number): { readonly debut: string; readonly milieu: string; readonly fin: string } => ({ debut: 'Le nom ', milieu: roles > 1 ? ' ressemble aux rôles ' : ' ressemble au rôle ', fin: '.' }),
  rampeDUneAutrePalette: { debut: 'Cette variable appartient au groupe de nuances ', milieu: ' mais elle est liée au groupe ', fin: '.' },
  brancheDeMode: (mode: string, autreMode: string): string => `En ${mode}, cette variable est liée aux nuances ${autreMode} de sa palette.`,
  viser: (cible: string): string => `Viser ${cible}`,
  texteSurLesBoutons: (palette: string): string => `Texte sur les boutons ${palette}`,
  texteSurLaPalettePartagee: (palette: string): string => `Texte des boutons et des encadrés de la palette ${palette}`,
  garderLeTexteSurLesBoutons: (texte: string): string => `Garder le texte ${texte} sur les boutons`,
  garderLeTexte: (texte: string): string => `Garder le texte ${texte}`,
  passerAuTexte: (texte: string): string => `Passer au texte ${texte}`,
  texteNoir: 'noir',
  texteBlanc: 'blanc',
  dessinBouton: 'Bouton',
  dessinEncadre: 'Encadré',
  themeEnDouble: { debut: 'Deux collections sont reconnues comme theme : ', milieu: ' et ', fin: '.' },
  rolesEnDouble: (nombre: number): { readonly debut: string; readonly fin: string } => ({ debut: `${nombre} variables portent le rôle `, fin: '.' }),
  garder: (nom: string): string => `Garder ${nom}`,
  ciblesNonLues: { debut: 'Les variables de ', fin: ' n’ont pas pu être lues. Aucune library n’est choisie.' },
  themeNonReconnu: { debut: 'Aucune collection n’est reconnue comme ', fin: '. Les variables du thème ne sont pas vérifiées.' },
  pageDifferente: 'La page de ce fichier (elevation/page) n’a pas la couleur du fond réglé dans UCM Palettes. Palettes et Architect ne vérifient donc pas les contrastes contre la même page.',
  themeNonReconnuStatut: 'Répondez à la question de collection dans la section Noms',
  // Carte groupée des couches (QV-3)
  variablesQuiVisentUneCouche: (variables: number): { readonly debut: string; readonly milieu: string; readonly fin: string } => ({
    debut: variables === 1 ? '1 variable de ' : `${variables} variables de `,
    milieu: variables === 1 ? ' est liée à une variable de ' : ' sont liées à des variables de ',
    fin: '.',
  }),
  // L'encart des modes de la carte groupée : « Dans le mode Light. », « Dans les modes Light et Dark. »
  modesDeLaCouche: (modes: number): { readonly debut: string; readonly entre: string; readonly dernier: string; readonly fin: string } => ({
    debut: modes === 1 ? 'Dans le mode ' : 'Dans les modes ', entre: ', ', dernier: ' et ', fin: '.',
  }),
  // Où le régler : les gestes de structure sont dans le kit, que les constats de composant disent aussi
  ...GESTES_DE_STRUCTURE,
  donnerUneValeur: 'Dans la fenêtre Variables, donnez une valeur à cette variable',
  creerLaVariable: (role: string): string => `Dans la fenêtre Variables, créez la variable ${role}`,
  choisirLEcriture: 'Dans Nomenclature, choisissez comment écrire le nom de la variable à créer',
  ajouterLeCran: 'Dans UCM Palettes, ajoutez la nuance manquante à cette palette',
  renommerSiCeRole: (role: string): string => `Si cette variable remplit ce rôle, renommez-la en ${role} dans la fenêtre Variables`,
  supprimerOuRenommerLaCopie: 'Dans la fenêtre Variables, supprimez ou renommez la collection en double',
  supprimerLesAutres: 'Choisissez la variable à garder. Les autres variables seront liées à celle-ci.',
  reglerLesScopes: 'Dans la fenêtre Variables, ouvrez l’onglet Scope de cette variable et réglez ses scopes',
  relierAvantDeRetirer: 'Dans la fenêtre Variables, liez une variable d’une autre collection à cette variable. Relancez ensuite l’analyse.',
  choisirLaLibrary: 'Dans la Configuration, choisissez la library qui contient ces variables',
  choisirLaCible: 'Dans la fenêtre Variables, choisissez à quelle variable lier cette couleur',
  changerSaCible: 'Dans la fenêtre Variables, modifiez la liaison de cette variable',
  // Les mêmes gestes quand le constat nomme sa variable (et son mode) : le texte entoure les mentions
  choisirLaCibleDe: { debut: 'Dans la fenêtre Variables, choisissez à quelle variable lier ', fin: '.' },
  changerSaCibleDe: { debut: 'Dans la fenêtre Variables, modifiez la liaison de ', fin: '.' },
  enModeCite: ' en mode ',
  choisirUneCibleDans: (attendues: string): string => `Dans la fenêtre Variables, liez cette couleur à une variable de ${attendues}`,
  lierAUneCouleur: 'Dans la fenêtre Variables, liez cette variable à une variable de couleur',
  lierALaCouleurDe: (attendues: string): string => `Dans la fenêtre Variables, liez cette variable à une couleur de ${attendues}`,
  ajouterUnMode: (mode: string, collection: string): string => `Dans la fenêtre Variables, ajoutez le mode ${mode} à la collection ${collection}`,
  nommerLesModes: (premier: string, second: string): string => `Dans la fenêtre Variables, nommez les modes de cette collection ${premier} et ${second}`,
  recreerEnCouleur: 'Dans la fenêtre Variables, recréez cette variable avec le type Color',
  deplacerDansLeTheme: 'Dans la fenêtre Variables, déplacez cette variable dans la collection theme',
  ou: ' ou ',
  attendues: listeOu,
  // Faits d'un constat ouvert
  enMode: (mode: string): string => `En ${mode}`,
  viseUneVariableSupprimee: 'est liée à une variable introuvable',
  sesVoisines: 'Ses voisines',
  vise: ' vise ',
  et: ' et ',
  voirDansLeTableau,
  // Corrections de modes
  viserLaRampe: (mode: string): string => `Lier aux nuances ${mode} de cette palette`,
  attendLeCran: (mode: string, cran: string): string => `En ${mode}, il faut lier cette variable à la nuance ${cran} du groupe ${mode}.`,
  // Corrections de variables manquantes
  creerDansPalettes: (nombre: number): { readonly debut: string; readonly fin: string } => ({ debut: 'Créer ', fin: ` dans ${nombre} ${nombre > 1 ? 'palettes' : 'palette'}` }),
  prevueDansChaquePalette: 'Chaque palette doit contenir cette variable.',
  viseLesCrans: (light: number | string, dark: number | string): string => `Cette variable sera liée à la nuance ${light} en Light. Elle sera liée à la nuance ${dark} en Dark.`,
  viseLesCouleurs: (light: number | string, dark: number | string): string => `Cette variable sera liée à ${light} en Light. Elle sera liée à ${dark} en Dark.`,
  viseUnCran: (mode: string, cran: number | string): string => `En ${mode}, cette variable sera liée à ${typeof cran === 'number' ? 'la nuance ' : ''}${cran}.`,
  absente: 'absente',
  cibleDuMode: (mode: string): string => `${mode} : `,
  scopesDeLaVariable: 'Scopes : ',
  // Corrections de crans
  viserLeCran: (cran: number | string, mode: string): { readonly debut: string; readonly fin: string } => ({ debut: `Viser ${typeof cran === 'number' ? 'la nuance ' : ''}${cran} pour `, fin: ` en ${mode}` }),
  attendLeCranAujourdhui: (mode: string, attendu: number | string, lu: number | string): string => {
    const cran = (valeur: number | string): string => (typeof valeur === 'number' ? `la nuance ${valeur}` : String(valeur));
    return `En ${mode}, cette variable est liée à ${cran(lu)}. Il faut la lier à ${cran(attendu)}.`;
  },
  changeLaCouleur: 'Cette correction change la couleur affichée.',
  // Corrections de scopes
  regler: (nombre: number): string => `Régler le scope de ${variables(nombre)} `,
  retirerLesScopes: (nombre: number): string => `Retirer les scopes de ${variables(nombre)}`,
  nVariables: variables,
  colonneVariable: 'Variable',
  aucunScope: 'aucun scope',
  aucuneVariableNeVise: { debut: 'Aucune variable n’est liée à ', fin: '. Sans scope, cette variable n’apparaîtrait plus dans les sélecteurs de Figma.' },
  variableSansScope: 'Une variable de cette collection ne se pose pas directement sur un layer. Elle n’apparaîtra plus dans la liste des variables après la correction.',
  utilisezPlutot: { debut: 'Sur les layers, utilisez ', fin: '.' },
  reserve: (nombre: number): string => (nombre > 1 ? 'Ces variables seront proposées' : 'Cette variable sera proposée'),
  auxFonds: ' pour les fills.',
  aCesScopes: ' pour ces scopes.',
  scopesDeLaVariableSansProposition: (scopes: number): string => `Aujourd’hui, ${scopes > 1 ? 'ses scopes sont' : 'son scope est'} `,
  virgule: ', ',
  legendeAujourdhui: 'Aujourd’hui',
  enPixels: (valeur: number): string => `${valeur} px`,
  legendeApres: 'Après l’application',
  scopeDeFigma,
  rangDeScope: (identifiant: string): number => {
    const rang = SCOPES_DE_FIGMA.findIndex(([cle]) => cle === identifiant);
    return rang < 0 ? SCOPES_DE_FIGMA.length : rang;
  },
  // Pied et application
  appliquerEcrit: (nombre: number): { readonly debut: string; readonly nombre: string; readonly fin: string } => ({ debut: 'Appliquer écrit ', nombre: corrections(nombre), fin: ' de structure.' }),
  appliquer: 'Appliquer',
  caseDeCorrection: (nom: string): string => `Corriger ${nom}`,
  caseDeCarte: (action: string): string => `Corriger : ${action}`,
  ecrites: (ecrites: number, sautees: number): string => `${corrections(ecrites)} écrite${ecrites > 1 ? 's' : ''}${sautees > 0 ? `, ${sautees} sautée${sautees > 1 ? 's' : ''}` : ''}.`,
  sansAnnulation: {
    titre: 'UCM n’a pas pu garder la trace de ces créations.',
    suite: 'L’Historique ne pourra pas les annuler. Supprimez-les dans la fenêtre Variables si vous voulez revenir en arrière.',
  },
  publierLaLibrary: 'Publiez la library pour voir ces variables dans les fichiers de composants.',
  motifDeSaut: {
    occupe: 'Une autre écriture était en cours. Relancez Appliquer.',
    'correction-inconnue': 'Cette correction ne correspond plus au fichier. Actualisez, puis recommencez.',
    'non-pris-en-charge': 'Le plugin ne sait pas écrire cette correction. Faites-la dans la fenêtre Variables.',
    erreur: 'Figma a refusé l’écriture. Recommencez, ou faites-la dans la fenêtre Variables.',
    'deja-la': 'Cette variable existe déjà avec les mêmes liaisons.',
    'objet-change': 'Cette variable ou ce style a changé depuis l’analyse. Actualisez, puis recommencez.',
    'fait-faux': 'Les scopes ou la liaison de cette variable ont changé depuis l’analyse. Actualisez, puis recommencez.',
    'cible-introuvable': 'Sa cible n’existe plus. Actualisez, puis choisissez une autre cible.',
    'non-ucm': 'Cette correction suppose la structure UCM. Faites-la dans la fenêtre Variables.',
    'journal-impossible': 'Le plugin n’a pas pu préparer l’annulation. Rien n’a été écrit.',
    'existe-divergente': 'Une variable de ce nom existe déjà avec d’autres liaisons.',
  } as Readonly<Record<string, string>>,
  // Ignorer (Q6)
  ignorerPourLaPalette: 'Ignorer pour cette palette',
  ignorerDansLeFichier: 'Ignorer dans tout le fichier',
  // Les questions de structure : le titre de l'encart des réponses et le bouton qui répond
  titreDesReponses: 'Réponses',
  choisir: 'Choisir',
  roleIgnore: (role: string): string => `Le rôle \`${role}\` est ignoré dans tout le fichier.`,
};
