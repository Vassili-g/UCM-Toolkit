/** Les textes de « À faire dans Figma » en mode Tokens, des corrections de structure (variables manquantes, crans, modes, scopes), et de leur application. */

import type { ObjetDeVue } from '../lignesDuTableau';
import { TEXTES as TEXTES_NOMENCLATURE } from './nomenclature';
import { ARTICLES, nombreLisible, TEXTES_ARBRE } from './arbre';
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

/** Où le texte porte l'espace. */
const quandLEspace = (debut: boolean, fin: boolean): string => (debut && fin ? 'commence et finit' : debut ? 'commence' : 'finit');

const enTeteDePhrase = (texte: string): string => `${texte.charAt(0).toLocaleUpperCase('fr')}${texte.slice(1)}`;

export const TEXTES_STRUCTURE = {
  // La question d'un champ de style lié au même chemin dans le groupe voisin de celui des autres champs (C63 style-hors-du-groupe)
  champHorsDuGroupe: {
    /** `certain` : la correction garde la valeur. */
    titre: (champ: string, groupe: string, certain: boolean): string => (certain ? `${enTeteDePhrase(champDit(champ)[0].replace(/^(?:l’|le |la |les )/u, ''))} à relier à ${groupe}` : `${enTeteDePhrase(champDit(champ)[0])} suit un autre dossier`),
    valeurIdentique: 'La valeur reste identique à l’écran.',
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
    titre: (dossiers: readonly string[]): string => (dossiers.length === 2 ? `${liste(dossiers)} utilisent les mêmes variables` : 'Ces dossiers utilisent les mêmes variables'),
    phrase: (dossiers: readonly string[]): string => `Les styles de ${liste(dossiers)} sont liés aux mêmes variables. Ces styles ont les mêmes valeurs.`,
    consequence: 'Le mode du cadre détermine la valeur des variables.',
    geste: (aGarder: string): string => `Gardez les styles de ${aGarder}. Remplacez les autres dans vos maquettes avant de les supprimer.`,
    garder: (nombre: number): string => (nombre === 2 ? 'Garder les deux dossiers' : `Garder les ${nombre} dossiers`),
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
  /** Un geste qui garde l'écart, avec ce qu'il garde. */
  garderPour: (geste: string, nom: string): string => `${geste} : ${nom}`,
  // Les paires de dossiers à comparer de la Configuration (P46, 5.7-D) : un dossier ou un nom que l'autre n'a pas.
  paireDeGroupes: {
    deuxNoms: (groupe: string, autre: string): string => `Un même dossier a deux noms dans ${groupe} et ${autre}`,
    nomsDesGroupes: (groupe: string, nom: string, autre: string, autreNom: string): string => `${groupe} dit ${nom}, ${autre} dit ${autreNom}. Les liens ne changent pas. Le nom du token change dans le code.`,
    dossierManquant: (noms: readonly string[], autre: string): string => (noms.length === 1 ? `Le dossier ${noms[0]} manque dans ${autre}` : `${noms.length} dossiers manquent dans ${autre}`),
    debut: (dossiers: number): string => (dossiers === 1 ? 'Le dossier ' : 'Les dossiers '),
    fin: (dossiers: number, groupe: string, autre: string, nombre: number): string =>
      ` de ${groupe} ${dossiers === 1 ? 'n’existe pas' : 'n’existent pas'} dans ${autre}. ${nombre === 1 ? `${dossiers === 1 ? 'Sa' : 'Leur'} seule variable n’y a pas de variable du même nom.` : `Aucune de ${dossiers === 1 ? 'ses' : 'leurs'} ${nombre} variables n’y a de variable du même nom.`}`,
    memePlace: (candidats: number, autre: string): string => ` ${candidats === 1 ? `Ce dossier de ${autre} occupe` : `Ces ${candidats} dossiers de ${autre} occupent`} la même place`,
    choixDuDossier: (couple: string): string => `Renommer ${couple}`,
    gesteDuDossier: (nom: string, autre: string): string => `Donnez le nom ${nom} au dossier de ${autre} qui a le même rôle ou gardez les noms actuels.`,
    gesteDesDossiers: 'Donnez les mêmes noms aux dossiers qui ont le même rôle ou gardez les noms actuels.',
    effetDuRenommage: 'Les liens restent identiques. Le nom publié change.',
    nombreDeVariables: (n: number): string => variables(n),
    variableManquante: (nom: string, autre: string): string => `La variable ${nom} manque dans ${autre}`,
    nomAbsent: (groupe: string, autre: string): readonly [string, string] => ['La variable ', ` de ${groupe} n’a pas de variable du même nom dans ${autre}.`],
    nomProche: (autre: string): string => ` Le nom le plus proche dans ${autre} est `,
    gesteDuNom: 'Donnez le même nom aux deux variables si elles ont le même rôle ou gardez les noms actuels.',
    garderLesNoms: 'Garder les noms actuels',
  },
  // Les couleurs transparentes, les styles et les textes des variables (P46, 5.14).
  couleurTransparente: {
    titre: (modes: number): string => `Cette couleur est transparente${modes === 1 ? '' : ` dans les ${modes} modes`}`,
    phrase: (citee: number): string => `Un fill ou un stroke lié à cette couleur ne se voit pas.${citee > 0 ? ` ${citee === 1 ? '1 variable est liée' : `${citee} variables sont liées`} à cette couleur, directement ou par une autre variable.` : ''}`,
    geste: 'Donnez-lui une opacité dans Figma ou gardez la transparence.',
    garder: 'Garder la transparence',
  },
  // Les couleurs d'un dossier identiques dans un mode. Une combinaison de modes s'écrit « sombre + neutre ».
  couleursConfondues: {
    titre: (dossiers: number, combinaisons: readonly string[]): string =>
      `${dossiers === 1 ? 'Ce dossier n’a' : `${dossiers} dossiers n’ont`} qu’une seule couleur ${combinaisons.length === 1 && !combinaisons[0]!.includes(' + ') ? 'dans le mode' : 'dans les modes'} ${liste(combinaisons)}`,
    phrase: (dossiers: number, couleur: string): string =>
      `${dossiers === 1 ? 'Toutes ses variables' : 'Dans chaque dossier, toutes les variables'} ont la même couleur${couleur === '' ? '' : `, ${couleur}`}. Un texte et un fond liés ${dossiers === 1 ? 'à ce dossier' : 'au même dossier'} ne se distinguent pas.`,
    geste: (dossiers: number): string => `Changez une couleur ${dossiers === 1 ? 'du dossier' : 'de chaque dossier'} dans Figma ou gardez ces couleurs.`,
    garder: 'Garder ces couleurs',
  },
  jeuDeStyles: {
    /** Pour chaque champ : sujet de la phrase, complément, « le même » et participe de « lié à ». */
    champs: {
      famille: { sujet: 'La police', complement: 'la police', meme: 'la même police', lie: 'liée à ' },
      graisse: { sujet: 'Le style de police', complement: 'le style de police', meme: 'le même style de police', lie: 'lié à ' },
      taille: { sujet: 'La taille', complement: 'la taille', meme: 'la même taille', lie: 'liée à ' },
      interligne: { sujet: 'L’interligne', complement: 'l’interligne', meme: 'le même interligne', lie: 'lié à ' },
      espacement: { sujet: 'L’espacement des lettres', complement: 'l’espacement des lettres', meme: 'le même espacement des lettres', lie: 'lié à ' },
      'espacement-des-paragraphes': { sujet: 'L’espacement des paragraphes', complement: 'l’espacement des paragraphes', meme: 'le même espacement des paragraphes', lie: 'lié à ' },
      'retrait-des-paragraphes': { sujet: 'Le retrait des paragraphes', complement: 'le retrait des paragraphes', meme: 'le même retrait des paragraphes', lie: 'lié à ' },
    } as Readonly<Record<string, { readonly sujet: string; readonly complement: string; readonly meme: string; readonly lie: string }>>,
    titre: (sujet: string, style: string): string => `${sujet} de ${style} diffère`,
    automatique: 'automatique',
    debut: (sujet: string): string => `${sujet} de ce style est `,
    autresDAccord: (nom: string, complement: string): string => `. Les autres styles nommés ${nom} ont ${complement} `,
    autresEnDesaccord: (nom: string, meme: string): string => `. Les styles nommés ${nom} n’ont pas ${meme}.`,
    geste: (complement: string): string => `Changez ${complement} du style dans Figma ou gardez la valeur actuelle.`,
    garder: 'Garder la valeur actuelle',
    espace: {
      titre: (debut: boolean, fin: boolean): string => `Ce texte ${quandLEspace(debut, fin)} par une espace`,
      phrase: (debut: boolean, fin: boolean, modes: readonly string[]): string => `Le texte de cette variable ${quandLEspace(debut, fin)} par une espace ${dansLesModes(modes)}.`,
      geste: 'Retirez l’espace dans Figma ou gardez-la.',
      effet: (debut: boolean, fin: boolean): string => (debut && fin ? 'La correction retire les espaces du début et de la fin.' : `La correction retire l’espace ${debut ? 'du début' : 'finale'}.`),
      valeur: (texte: string): string => `« ${texte} »`,
      colonneMode: 'Mode',
      garder: 'Garder cette espace',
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
  /** Le pied quand toutes les corrections cochées gardent les valeurs d'aujourd'hui. */
  correctionsSansEffet: (nombre: number): { readonly nombre: string; readonly fin: string } => (nombre > 1 ? { nombre: `${nombre} corrections`, fin: ' cochées. Rien ne change à l’écran.' } : { nombre: '1 correction', fin: ' cochée. Rien ne change à l’écran.' }),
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
    'regles-futures': TEXTES_NOMENCLATURE.reglesFutures,
  } as Readonly<Record<string, string>>,
  // Ignorer (Q6)
  ignorerPourLaPalette: 'Ignorer pour cette palette',
  ignorerDansLeFichier: 'Ignorer dans tout le fichier',
  // Les questions de structure : le titre de l'encart des réponses et le bouton qui répond
  titreDesReponses: 'Réponses',
  choisir: 'Choisir',
  roleIgnore: (role: string): string => `Le rôle \`${role}\` est ignoré dans tout le fichier.`,
};
