/**
 * Les phrases des constats de composant, en français : ce que le panneau d'un plugin dit d'un constat de `C7` à `C106`, sa conséquence et
 * son geste. Ce fichier est l'unique propriétaire de ces mots ; `phrasesDesConstats.ts` choisit la phrase d'un constat, et UCM Architect
 * ne garde que les textes de ses boutons et de ses titres.
 *
 * Une phrase est une chaîne où les mots entre accents graves sont cités en code (un chemin porte une barre oblique), et où
 * `citationDeMention(rang)` marque la place d'une mention : `morceauxDePhrase` la rend en `Morceau[]`. Une phrase ne met jamais un layer,
 * une variante ou un mode en forme : l'appelant passe la citation déjà formée.
 *
 * Contraste (`C49` à `C52`) : une mesure s'écrit « 3,90:1 » et son seuil « 4,5:1 », comme UCM Palettes les écrit. Une recommandation le
 * dit dans son statut, jamais comme un manquement.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */

const DEBUT_DE_CITATION = '\u0001';
const FIN_DE_CITATION = '\u0002';

/** « de » devant une consonne, « d’ » devant une voyelle ou un h. */
const de = (nom: string): string => (/^[aeiouyàâéèêîôûh]/i.test(nom) ? `d’${nom}` : `de ${nom}`);

/** Au-delà de ce nombre de combinaisons d'axes, C31 ne cherche plus les variantes absentes (`oublis.ts`) et la phrase cite ce nombre. */
export const BORNE_DE_LA_MATRICE = 4096;

/** Un nombre entier avec une espace entre les milliers. */
const enMilliers = (nombre: number): string => String(nombre).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Les conséquences des pertes de pièces calculées par le socle, avant l’export. */
export const TEXTES_DES_PERTES_DES_PIECES = {
  C97: { phrase: 'Une combinaison de propriétés de ce composant interne ne désigne pas une seule variante.', consequence: 'Son apparence ne peut pas être choisie pour cette combinaison.', geste: 'Donnez une seule variante à chaque combinaison, ou gardez cette limite telle quelle.' },
  C98: { phrase: 'Cette zone reçoit du contenu ajouté dans une instance du composant interne.', consequence: 'Ce contenu ajouté ne sera pas affiché.', geste: 'Ajoutez ce contenu au composant interne s’il doit toujours être affiché, ou gardez cette limite telle quelle.' },
  C99: { phrase: 'Ce layer force un mode de variables.', consequence: 'Dans Figma, ce layer ne suivra pas le thème de l’écran. Le composant exporté suivra ce thème.', geste: 'Retirez le mode forcé dans Figma, ou gardez-le tel quel.' },
  C100: { phrase: 'Une valeur préférée d’échange désigne un composant interne.', consequence: 'Ce composant interne ne sera pas proposé comme choix d’échange.', geste: 'Retirez cette valeur préférée, ou gardez cette limite telle quelle.' },
  C101: { phrase: 'Cette instance change un layer qui a le même nom qu’un layer voisin.', consequence: 'Ce changement ne peut pas être reporté dans les autres variantes.', geste: 'Donnez un nom distinct à chaque layer frère, ou gardez cette limite telle quelle.' },
  C102: { phrase: 'Un échange de ce composant interne ne désigne aucun composant nommé.', consequence: 'Le composant à afficher ne peut pas être choisi.', geste: 'Rétablissez le composant principal de l’instance dans Figma, ou gardez cette limite telle quelle.' },
  C103: { phrase: 'Un réglage de ce composant ne sera pas reproduit.', consequence: 'L’apparence exportée peut différer de celle du layer dans Figma.', geste: 'Vérifiez le réglage du layer dans Figma, ou gardez cette limite telle quelle.' },
} as const;

/** La place d'une mention dans une phrase : le texte écrit `citationDeMention(0)` là où la carte pose la mention de rang 0. */
export const citationDeMention = (rang: number): string => `${DEBUT_DE_CITATION}${rang}${FIN_DE_CITATION}`;

/** Les citations de mention d'un texte, avec leur rang, dans l'ordre. */
export const MOTIF_DE_CITATION = new RegExp(`${DEBUT_DE_CITATION}(\\d+)${FIN_DE_CITATION}`, 'g');

/** Le texte reçoit la citation déjà formée par l'appelant. */
export const duLayerCite = (layer: string): string => `de ${layer}`;

/** Une liste de mots : « a », « a et b », « a, b et c ». */
export const enListe = (mots: readonly string[]): string => (mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}`);

/** Les constats de vocabulaire du mode Tokens et leur geste de renommage. */
export const TEXTES_DU_VOCABULAIRE = {
  constat: (segment: string): string => `Le segment ${segment} n’emploie pas le terme validé à cet endroit du nom.`,
  renommer: 'Renommez la variable avec le terme validé.',
  choisir: 'Choisissez le terme qui décrit cette variable.',
  admis: (termes: string): string => `Dans la fenêtre Variables, renommez ce segment avec un terme validé : ${termes}.`,
};

/** Les scopes d'une variable de Figma, par leur identifiant dans l'API : les mots du panneau de Figma, dans l'ordre où l'interface les range. */
export const SCOPES_DE_FIGMA: ReadonlyArray<readonly [string, string]> = [
  ['ALL_SCOPES', 'Show in all'],
  ['ALL_FILLS', 'All fills'],
  ['FRAME_FILL', 'Frame fill'],
  ['SHAPE_FILL', 'Shape fill'],
  ['TEXT_FILL', 'Text fill'],
  ['STROKE_COLOR', 'Stroke'],
  ['EFFECT_COLOR', 'Effects'],
  ['CORNER_RADIUS', 'Corner radius'],
  ['WIDTH_HEIGHT', 'Width and height'],
  ['GAP', 'Gap'],
  ['STROKE_FLOAT', 'Stroke weight'],
];

export const scopeDeFigma = (identifiant: string): string => SCOPES_DE_FIGMA.find(([cle]) => cle === identifiant)?.[1] ?? identifiant;

/** Où régler un constat de structure : la fenêtre Variables ou les libraries du fichier. Le mode Tokens d'Architect lit les mêmes gestes. */
export const GESTES_DE_STRUCTURE = {
  autreCible: 'Choisissez une autre cible dans la fenêtre Variables',
  activerLaLibrary: (library: string): string => `Activez la library ${library} dans Assets, Libraries`,
  donnerUneValeurEnMode: (mode: string): string => `Donnez-lui une valeur en ${mode} dans la fenêtre Variables`,
  lierALaCouleur: 'Liez-la à une couleur de brands dans la fenêtre Variables',
};

/** Les causes d'une limite de lecture du contraste, dite au présent après le sujet : « Le fill est un dégradé. » */
const CAUSES_DE_LIMITE: Readonly<Record<string, string>> = {
  degrade: 'est un dégradé',
  image: 'est une image',
  'peinture-superposee': 'superpose plusieurs fills',
  // Même tournure que la ligne « Couleur non vérifiée » de `ucm check` (`hors-limites`, `diagnostic-contrastes.mjs`).
  'couleur-hors-gamut': "a une valeur hors des limites d'une couleur",
  'mode-de-fusion': 'utilise un blend mode',
  'flou-arriere-plan': 'est posé sur un flou d’arrière-plan',
  'mode-illisible': 'prend une couleur que le plugin ne sait pas lire',
  'couleur-absente': 'n’a pas de couleur',
  'fond-indetermine': 'est posé sur un fond que le plugin ne détermine pas',
  'calques-non-lus': 'contient des layers que le plugin n’a pas lus',
  'apercu-sans-repeint': 'garde une couleur d’aperçu dont le remplacement n’est pas connu',
  'couleur-non-jugee': 'a une couleur que le plugin n’a pas pu vérifier',
  'fond-externe-absent': 'est posé sur un fond que le plugin n’a pas lu autour du composant interne',
};

const RAISONS_DE_VARIABLE: Readonly<Record<string, string>> = {
  'variable-inaccessible': 'n’a pas pu être lue',
  'collection-inaccessible': 'appartient à une collection que le plugin n’a pas pu lire',
  'valeur-de-mode-absente': 'n’a pas de valeur dans le mode contrôlé',
  'valeur-non-couleur': 'ne fournit pas une couleur',
  'opacite-illisible': 'a une opacité liée à une variable que le plugin n’a pas pu lire',
  'chaine-alias-trop-longue': 'dépasse la limite de renvois entre variables',
};

const RAISONS_DE_FOND: Readonly<Record<string, string>> = {
  'fond-partiel': 'ne recouvre qu’une partie du layer mesuré',
  'fond-couverture-inconnue': 'a une forme dont le plugin ne peut pas déterminer la couverture',
  'fond-non-lu': 'a un fill que le plugin n’a pas pu lire',
};

const SUJETS_DE_CONTRASTE: Readonly<Record<string, string>> = {
  texte: 'Le texte',
  'grand-texte': 'Le texte',
  icone: 'L’icône',
  stroke: 'Le stroke',
  anneau: 'L’anneau de focus',
};

/** Le fond nommé par le kit, en tête de phrase. */
const NOMS_DE_FOND: Readonly<Record<string, string>> = {
  page: 'Sur le fond de page `elevation/page`',
  carte: 'Sur le fond de carte `elevation/raised`',
  'page-figma': 'Sur le fond de la page Figma',
};

/** Le même fond après « sur » ou « se pose ». */
const GARANTIE_PAR_FOND: Readonly<Record<string, string>> = { page: 'sur la page', carte: 'sur une carte', 'page-figma': 'sur la page Figma' };

/** Les champs de Figma dans une phrase, par leur nom dans l'API : les mots du panneau Design, en anglais. */
const PROPRIETES_DE_FIGMA: Readonly<Record<string, string>> = {
  fills: 'fill', strokes: 'stroke', paddingLeft: 'padding left', paddingRight: 'padding right', paddingTop: 'padding top',
  paddingBottom: 'padding bottom', itemSpacing: 'gap', counterAxisSpacing: 'gap', cornerRadius: 'radius', topLeftRadius: 'top left radius',
  topRightRadius: 'top right radius', bottomLeftRadius: 'bottom left radius', bottomRightRadius: 'bottom right radius', strokeWeight: 'stroke weight', strokeTopWeight: 'stroke weight', strokeRightWeight: 'stroke weight',
  strokeBottomWeight: 'stroke weight', strokeLeftWeight: 'stroke weight', width: 'width',
  height: 'height', minWidth: 'min width', maxWidth: 'max width', minHeight: 'min height', maxHeight: 'max height',
  fontSize: 'font size', fontStyle: 'font style', fontWeight: 'font weight', fontFamily: 'font family', lineHeight: 'line height', letterSpacing: 'letter spacing',
  paragraphSpacing: 'paragraph spacing', paragraphIndent: 'paragraph indent',
};

/** Le coin ou le côté qu'un champ de rayon ou d'épaisseur de contour désigne, quand une carte ne nomme qu'une partie d'entre eux. */
const PARTIES_DE_FIGMA: Readonly<Record<string, string>> = {
  topLeftRadius: 'coin haut gauche', topRightRadius: 'coin haut droit', bottomRightRadius: 'coin bas droit', bottomLeftRadius: 'coin bas gauche', cornerRadius: 'tous les coins',
  strokeTopWeight: 'côté haut', strokeRightWeight: 'côté droit', strokeBottomWeight: 'côté bas', strokeLeftWeight: 'côté gauche', strokeWeight: 'tous les côtés',
};

/** Le nom d'un layer dans une phrase : le layer `label` s'appelle « libellé » dans la maquette. */

/** Le champ peint d'un contraste non mesuré, dans une phrase. */
const CHAMPS_DE_CONTRASTE: Readonly<Record<string, string>> = { fills: 'fill', strokes: 'stroke' };

const CHAMPS_DE_COULEUR_D_INSTANCE: Readonly<Record<string, string>> = {
  fills: 'fill',
  strokes: 'stroke',
};

/** Le rôle que les tokens donnent à une position, en mots simples et après « à la place » (C84) : « le style » s'élide en « du style ». */
const ROLES_DES_AXES: Readonly<Record<string, string>> = { palette: 'de la couleur', style: 'du style', taille: 'de la taille', etat: 'de l’état' };

const minusculeInitiale = (sujet: string): string => sujet.charAt(0).toLowerCase() + sujet.slice(1);

/** Des tokens cités dans une phrase : `a`, `b` et `c`. */
const tokensEnPhrase = (tokens: readonly string[]): string => {
  const cites = tokens.map((token) => `\`${token}\``);
  return cites.length < 2 ? cites.join('') : `${cites.slice(0, -1).join(', ')} et ${cites.at(-1)}`;
};


export const TEXTES_DES_CONSTATS = {
  de,
  informationsDuPanneau: {
    cibleInaccessible: (collection: string, cibles: number, alias: number): string => `${alias} lien${alias === 1 ? '' : 's'} renvoie${alias === 1 ? '' : 'nt'} à ${cibles} variable${cibles === 1 ? '' : 's'} de la collection \`${collection}\` que le plugin ne peut pas lire.`,
    premierVariantHorsBudget: (layers: number, budget: number): string => `La première variante contient ${layers} layers, au-delà de la limite de lecture de ${budget} layers. Architect la lit quand même en entier.`,
    variantsExclus: (variant: string, nombre: number, mention?: string): string => mention !== undefined
      ? `${mention} ${nombre > 1 ? 'sont désactivées' : 'est désactivée'}. Le contraste et la taille de leur cible ne sont pas contrôlés.`
      : nombre > 1
      ? `Les ${nombre} variantes ${variant} sont désactivées : le contraste et la taille de leur cible ne sont pas contrôlés.`
      : `La variante ${variant} est désactivée : le contraste et la taille de la cible ne sont pas contrôlés.`,
    contrasteNonMesure: (champ: string, layer: string | null, cause: string): string =>
      `Contraste non mesuré : le ${CHAMPS_DE_CONTRASTE[champ] ?? 'fill'}${layer === null ? '' : ` du layer ${layer}`} ${CAUSES_DE_LIMITE[cause] ?? 'n’a pas pu être lu'}.`,
    contrasteNonMesureDansLaVariante: (variante: string, cibles: number, calques: readonly string[], cause: string, raison: string): string => {
      const debut = `Dans la variante ${variante}, le contraste de ${cibles} ${cibles === 1 ? 'élément' : 'éléments'} n’est pas mesuré.`;
      const noms = calques;
      const layers = noms.length === 0 ? '' : noms.length === 1
        ? ` Le layer concerné est ${noms[0]}.`
        : ` Les layers concernés sont ${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}.`;
      const explication = cause === 'apercu-sans-repeint' ? 'Le plugin ne connaît pas la couleur qui remplace celle de l’aperçu.'
        : cause === 'couleur-non-jugee' ? 'Le plugin n’a pas pu vérifier les couleurs.'
          : cause === 'fond-externe-absent' ? 'Le plugin n’a pas lu le fond autour du composant interne.'
            : raison === 'fond-sans-opacite' ? 'Le plugin n’a pas trouvé de fond opaque.'
              : RAISONS_DE_FOND[raison] ? `Le fond ${RAISONS_DE_FOND[raison]}.`
                : `Le fill ${CAUSES_DE_LIMITE[cause] ?? 'n’a pas pu être lu'}.`;
      return `${debut}${layers} ${explication}`;
    },
    contrasteBloqueParVariable: (variable: string, raison: string, modes: string | null, mesures: number): string => {
      const debut = mesures === 1 ? 'Une mesure de contraste est bloquée.' : `${mesures} mesures de contraste sont bloquées.`;
      const mode = modes === null ? '' : ` (${modes})`;
      return `${debut} La variable \`${variable}\`${mode} ${RAISONS_DE_VARIABLE[raison] ?? 'n’a pas pu être lue'}. Vérifiez sa valeur et son lien dans la fenêtre Variables.`;
    },
    contrasteBloqueParAlias: (variable: string): string =>
      `Contraste non mesuré. \`${variable}\` est liée à une variable que le plugin ne peut pas lire. Vérifiez ce lien dans la fenêtre Variables.`,
    contrasteBloqueParFond: (champ: string, layer: string | null, raison: string, fond: string | null, structureLibre = false, usage: string | null = null): string | null => {
      const cible = layer === null ? '' : ` de ${layer}`;
      const debut = `Le contraste du ${CHAMPS_DE_CONTRASTE[champ] ?? 'fill'}${cible} reste inconnu.`;
      if (raison === 'fond-sans-opacite') return structureLibre
        ? `Le fond de cette variante est transparent : ${minusculeInitiale(SUJETS_DE_CONTRASTE[usage ?? 'texte'] ?? 'Le texte')} prend le fond de l’endroit où le composant est posé. Vérifiez le contraste dans Figma sur ce fond.`
        : `${debut} Le plugin n’a pas trouvé de fond opaque. Vérifiez le contraste dans Figma sur le fond de destination.`;
      const obstacle = RAISONS_DE_FOND[raison];
      return fond !== null && obstacle ? `${debut} Le layer de fond ${fond} ${obstacle}. Vérifiez le contraste dans Figma.` : null;
    },
    fondDeRepli: 'Fond lu sur la page Figma : `elevation/raised` est introuvable.',
    pairesNonMesurees: (nonMesurees: string, total: string): string => `${nonMesurees} ${nonMesurees === '1' ? 'paire' : 'paires'} de couleurs non mesurée${nonMesurees === '1' ? '' : 's'} sur ${total}.`,
    iconeNonPilotee: (layer: string): string => `L’icône du layer ${layer} n’est pilotée par aucune propriété : ses icônes ne sont pas contrôlées.`,
    exposerIcone: (layer: string): string => `Le choix de l’icône du layer ${layer} n’est pas proposé sur les instances du composant. Dans Properties, cliquez sur « + », puis sur « Nested instances », et cochez ${layer}.`,
    stylesMixtes: (layer: string): string => `Le layer ${layer} porte plusieurs text styles.`,
    pieceInterne: 'Les couleurs de ce composant interne ne sont pas vérifiées tant que le composant qui l’utilise n’est pas choisi.',
    // Une propriété de variant à une seule valeur, ou au nom par défaut de Figma : le designer la retire, la renomme ou la complète.
    proprieteParDefaut: (propriete: string, valeur: string | null, nomParDefaut: boolean): string => [
      nomParDefaut ? `La propriété \`${propriete}\` garde le nom que Figma lui donne par défaut.` : null,
      valeur !== null ? `${nomParDefaut ? 'Elle' : `La propriété \`${propriete}\``} n’a qu’une valeur, \`${valeur}\`.` : null,
    ].filter((phrase) => phrase !== null).join(' '),
  },
  aFaireDuComposant: {
    sansPhrase: (code: string): string => `Constat ${code}.`,
    sectionVariants: 'Section Variants',
    sectionTokens: 'Tokens du composant',
    toutesLesVariantes: 'Toutes les variantes',
    // C20 : le layer est lié hors de `components`, ou le token de `components` qu'il porte vise une collection interdite.
    mauvaiseCouche: (token: string, couche: string): string => `Ce layer est lié à \`${token}\`, de la collection \`${couche}\`.`,
    mauvaiseCoucheStatut: (admises: string): string => `Liez-le à un token de components, ou de ${admises}`,
    mauvaiseCible: (token: string | null, cible: string, couche: string): string => `${token === null ? 'Ce token' : `\`${token}\``} est lié à \`${cible}\` de la collection \`${couche}\`.`,
    layersConcernes: (nombre: number): string => `${nombre} layers concernés`,
    mauvaisesCibles: (nombre: number, couche: string): string => `${nombre} tokens sont liés à des variables de la collection \`${couche}\`.`,
    mauvaisesCiblesStatut: (admises: string): string => `Dans la fenêtre Variables, liez ces tokens à des variables de ${admises}`,
    ligneDAlias: (token: string, cible: string, layers: number, remplacant: string | null = null, enDur: number | null = null): string =>
      `\`${token}\` → \`${cible}\`${remplacant !== null ? `, à remplacer par \`${remplacant}\`` : enDur !== null ? `, à remplacer par la valeur ${enDur} px` : ''}${layers > 1 ? ` (${layers} layers concernés)` : ''}`,
    mauvaiseCibleStatut: (citationOuCollections: string, admises?: string): string => `Dans la fenêtre Variables, liez ${admises === undefined ? 'ce token' : citationOuCollections} à une variable de ${admises ?? citationOuCollections}`,
    // Un width ou un height hors de l'échelle de sizing garde sa valeur : le token l'écrit en dur au lieu de viser la primitive.
    valeurEnDurStatut: (citationDuToken: string, valeur: number): string => `Dans la fenêtre Variables, remplacez le lien de ${citationDuToken} par la valeur ${valeur} px`,
    // Un token distant se corrige dans le fichier de sa library, en mode Tokens, qui propose le remplaçant.
    aliasDistantsStatut: (library: string | null): string =>
      `Ouvrez le fichier de ${library === null ? 'leur library' : `la library ${library}`}. Lancez UCM Architect en mode Tokens pour remplacer ces liens.`,
    aliasDistantStatut: (library: string | null): string =>
      `Ouvrez le fichier de ${library === null ? 'sa library' : `la library ${library}`}. Lancez UCM Architect en mode Tokens pour remplacer ce lien.`,
    // C31, C32, C33 : un variant ou un token manque.
    variantAbsent: (paires: string): string => `${paires} n’existe pas.`,
    variantsAbsentsGroupes: (proprietes: readonly string[], nombre: number): string => `Aucune variante ne combine ${enListe(proprietes) || 'les valeurs déclarées'} (${nombre} combinaisons).`,
    faitsDeVariantsAbsentsRestants: (nombre: number): string => `Et ${nombre} autre${nombre === 1 ? '' : 's'} fait${nombre === 1 ? '' : 's'} de variantes absentes`,
    variantAbsentStatut: 'Créez la variante, ou ignorez ce constat',
    // Structure libre : aucun Ignorer, et le produit peut interdire la combinaison. Provisoire : à relire par le mainteneur.
    variantAbsentLibreStatut: 'Créez la variante si le produit la prévoit',
    variantsAuDelaDeLaBorne: (variants: number, combinaisons: number): string =>
      `${variants} variantes donnent ${combinaisons} combinaisons. Le plugin ne cherche pas les variantes absentes au-delà de ${enMilliers(BORNE_DE_LA_MATRICE)} combinaisons.`,
    variantsAbsentsRestants: (nombre: number): string => (nombre === 1 ? 'Et 1 autre variante absente' : `Et ${nombre} autres variantes absentes`),
    tokenIllisible: (token: string): string => `Le nom du token \`${token}\` ne suit pas les règles de nommage UCM.`,
    tokenFormeARemplacer: (token: string, segment: string, terme: string): string => `Le token \`${token}\` emploie \`${segment}\` au lieu du terme UCM \`${terme}\`.`,
    tokenFormeARemplacerStatut: (token: string, nomPropose: string, library: string | null | undefined): string =>
      `Renommez \`${token}\` en \`${nomPropose}\`${library === undefined ? '' : ` dans le fichier de ${library === null ? 'sa library' : `la library ${library}`}`}`,
    // La forme attendue, avec un exemple tiré du composant : un token de couleur finit par un rôle, un token de taille suit l'une des trois formes (P39).
    // Un token ni couleur ni taille (un libellé, une opacité) n'a aucune forme : `components` ne range que des couleurs et des tailles.
    tokenIllisibleStatut: (composant: string, sorte: 'couleur' | 'taille' | 'autre', plusieurs: boolean): string => {
      if (sorte === 'couleur') return `Terminez ${plusieurs ? 'leur' : 'son'} nom par un rôle, comme \`${composant}/Color/background\`, \`${composant}/Color/text\` ou \`${composant}/Color/icon\``;
      if (sorte === 'taille') return `Renommez-${plusieurs ? 'les' : 'le'} selon l’une de ces formes : \`${composant}/Size/sm\`, \`${composant}/Size/radius\` ou \`${composant}/Size/Large/radius\``;
      return `La collection components ne range que des couleurs et des tailles. Retirez-${plusieurs ? 'les' : 'le'} de cette collection, ou ignorez ce constat`;
    },
    tokenSansVariant: (token: string): string => `Les tokens prévoient \`${token}\`. La variante n’existe pas.`,
    tokenSansVariantStatut: 'Créez la variante, ou supprimez les tokens',
    // Une carte qui réunit plusieurs C32 de même sorte de token et de même motif nomme chaque token (P39, case 3.1).
    tokensIllisibles: (tokens: readonly string[]): string => `Les noms des tokens ${tokensEnPhrase(tokens)} ne suivent pas les règles de nommage UCM.`,
    tokensSansVariant: (tokens: readonly string[]): string => `Les tokens prévoient ${tokensEnPhrase(tokens)}. Ces variantes n’existent pas.`,
    tokensSansVariantStatut: 'Créez les variantes, ou supprimez les tokens',
    tokensInutilises: (tokens: readonly string[]): string => `Les tokens ${tokensEnPhrase(tokens)} ne sont liés à aucun layer.`,
    tokensInutilisesStatut: 'Liez-les, ou supprimez-les',
    tokensInutilisesDistantsStatut: (library: string | null): string => `Liez-les, ou supprimez-les dans le fichier de ${library === null ? 'leur library' : `la library ${library}`}`,
    tokenInutilise: (token: string): string => `Le token \`${token}\` n’est lié à aucun layer.`,
    tokenInutiliseStatut: 'Liez-le, ou supprimez-le',
    tokenInutiliseDistantStatut: (library: string | null): string => `Liez-le, ou supprimez-le dans le fichier de ${library === null ? 'sa library' : `la library ${library}`}`,
    // C32 `mot-inconnu` (P55) : un mot du nom d'un token ne désigne aucune valeur de variante. Textes de la maquette validée (Maquettes/MAQUETTE-MOT-INCONNU.html).
    motInconnu: (mot: string): string => `Le mot \`${mot}\` ne désigne aucune valeur de variante.`,
    motNomDePropriete: (mot: string, composant: string): string => `Le mot \`${mot}\` est le nom d’une propriété de ${composant}, pas une de ses valeurs.`,
    motInconnuConsequence: (tokens: number): string => (tokens > 1
      ? `Il figure dans le nom de ${tokens} tokens. Une fois sa valeur choisie, Architect vérifie que ces tokens sont reliés dans les bonnes variantes.`
      : 'Il figure dans le nom de 1 token. Une fois sa valeur choisie, Architect vérifie que ce token est relié dans les bonnes variantes.'),
    // Les textes de la réponse (« Aucune valeur, un mot de description… », « Le mot … désignera … de … ») appartiennent à Architect (`ui/textes/questions.ts`, `ui/textes/corrections.ts`) : un texte n'a qu'un paquet.
    variantSansToken: (variant: string, famille: string): string => `${variant} n’a aucun token de ${famille}.`,
    variantSansTokenStatut: 'Créez le token, ou ignorez ce constat',
    // C83 : un composant imbriqué porte un axe que l'hôte n'a pas, et son instance n'est exposée dans aucun variant.
    axeNonExpose: (proprietes: readonly string[], wrapper: string, composant: string): string => {
      const noms = proprietes.map((nom) => `\`${nom}\``).join(', ');
      return proprietes.length > 1
        ? `Les propriétés ${noms} de \`${wrapper}\` ne se choisissent pas depuis ${composant}.`
        : `La propriété ${noms} de \`${wrapper}\` ne se choisit pas depuis ${composant}.`;
    },
    axeNonExposeStatut: (wrapper: string): string => `Dans Figma, exposez les propriétés de \`${wrapper}\` (Expose properties from nested instances)`,
    // C84 : la moitié au moins des tokens de couleur ne correspond à aucun variant ; une lecture fausse des axes en est la cause probable.
    couleursSansVariant: (n: number, total: number, axe: string | null, role: string | null): string => {
      const phrase = n > 1
        ? `${n} tokens de couleur sur ${total} ne correspondent à aucune variante.`
        : `${n} token de couleur sur ${total} ne correspond à aucune variante.`;
      return axe === null || role === null ? phrase : `${phrase} Les valeurs de \`${axe}\` sont écrites dans les tokens à la place ${ROLES_DES_AXES[role] ?? `de ${role}`}.`;
    },
    couleursSansVariantStatut: 'Vérifiez le nom des propriétés et des tokens',
    // C49, C50 : le contraste.
    manqueDeContraste: (usage: string, modes: string | null): string => {
      const suite = modes !== null ? ` en ${modes}` : usage === 'anneau' ? '' : ' sur la page';
      return `${SUJETS_DE_CONTRASTE[usage] ?? 'Le texte'} manque de contraste${suite}.`;
    },
    // Un échec mesuré sur un fond nommé : la phrase dit le fond, le mode, la mesure et la garantie de Palettes.
    contrasteSurUnFond: (fond: string, usage: string, rapport: string, seuil: string, modes: string | null): string => {
      const sujet = SUJETS_DE_CONTRASTE[usage] ?? 'Le texte';
      return `${NOMS_DE_FOND[fond] ?? fond}, ${sujet.charAt(0).toLowerCase()}${sujet.slice(1)} a un contraste de ${rapport}${modes !== null ? ` en ${modes}` : ''}, sous le seuil de ${seuil}.`;
    },
    garantiePourLaVariable: (variable: string): string => `UCM Palettes garantit ce contraste pour \`${variable}\`.`,
    garantiePourLaVariableStatut: 'Vérifiez la palette dans UCM Palettes, ou le token lié',
    sansGarantieSurLeFond: (fond: string): string => `UCM Palettes ne garantit pas ce contraste ${GARANTIE_PAR_FOND[fond] ?? 'sur ce fond'}.`,
    sansGarantieSurLeFondStatut: (composant: string, fond: string): string => `Vérifiez si ${composant} se pose ${GARANTIE_PAR_FOND[fond] ?? 'sur ce fond'}`,
    aucuneGarantieHorsDuTheme: 'Aucune garantie d’UCM Palettes ne s’applique : la couleur liée n’est pas une variable du thème UCM.',
    aucuneGarantiePageFigma: 'Aucune garantie d’UCM Palettes ne s’applique au fond de la page Figma.',
    aucuneGarantieStatut: (composant: string): string => `Vérifiez le fond sur lequel ${composant} se pose`,
    manqueDeContrasteStatut: 'Réglez la palette dans UCM Palettes',
    // La paire qu'UCM Palettes ne garantit pas : régler la palette ne la corrige pas, il faut une autre couleur.
    manqueDeContrasteReliezLeLayerStatut: (variable: string): string => `Liez le layer à \`${variable}\``,
    manqueDeContrasteReliezLeTokenStatut: (token: string, variable: string): string => `Liez le token \`${token}\` à \`${variable}\``,
    manqueDeContrasteAutreCouleurStatut: 'Choisissez une couleur qui atteint le seuil sur ce fond',
    // Structure libre : le seuil du WCAG sans garantie de palette. Provisoire : à relire par le mainteneur.
    manqueDeContrasteLibre: (rapport: string, seuil: string, modes: string | null): string =>
      `Le texte a un contraste de ${rapport}${modes !== null ? ` en ${modes}` : ''} sur son fond, sous le seuil de ${seuil}. Une variante inactive n’est pas tenue à ce seuil.`,
    manqueDeContrasteLibreStatut: 'Vérifiez les couleurs du texte et de son fond',
    manqueDeContrasteDuStrokeStatut: (token: string): string => `Réglez le token \`${token}\` dans le fichier des tokens`,
    manqueDeContrasteDeLAnneauStatut: (layer: string): string => `Réglez le token ${layer} dans UCM Palettes`,
    sousLeSeuil: (n: number): string => `${n} sous le seuil`,
    modeEtRapport: (mode: string, rapport: string): string => `${mode} : ${rapport}`,
    sansAnneau: (pluriel: boolean): string => (pluriel ? 'Les variantes n’ont pas d’anneau visible.' : 'La variante n’a pas d’anneau visible.'),
    sansAnneauStatut: 'Ajoutez l’anneau dans Figma',
    // Structure libre : l'anneau est le calque que le designer a choisi dans la Configuration.
    sansAnneauChoisi: (anneau: string, anneauCite: string, composant: string, pluriel: boolean): string =>
      `Le layer ${anneauCite} manque dans ${pluriel ? 'ces variantes' : 'cette variante'}. Vous avez choisi ${anneau} comme anneau du focus de ${composant}.`,
    sansAnneauChoisiStatut: (pluriel: boolean): string => `Ajoutez l’anneau ${pluriel ? 'à ces variantes' : 'à cette variante'} dans Figma`,
    // C49, C51, C52 : l'accessibilité, hors rapport.
    recommandation: 'Recommandation',
    texteTropPetit: (layer: string, taille: number, seuil: number): string => `Le layer ${layer} a un font size de ${taille} px. UCM recommande au moins ${seuil} px.`,
    anneauTropFin: (poids: number, espace: number, trait: number): string => `L’anneau a un stroke weight de ${poids} px. UCM recommande ${espace} px d’écart et ${trait} px de trait.`,
    zoneTropPetite: (largeur: number, hauteur: number, seuil: number): string => `La zone cliquable mesure ${largeur} × ${hauteur} px. Elle doit mesurer au moins ${seuil} × ${seuil} px.`,
    zoneTropPetiteStatut: 'Agrandissez la zone dans Figma',
    cibleTactile: (taille: number, enHauteur: boolean, seuil: number, pluriel: boolean): string => `${pluriel ? 'Les variantes mesurent' : 'La variante mesure'} ${taille} px de ${enHauteur ? 'haut' : 'large'}. UCM recommande ${seuil} px pour le tactile.`,
    proprieteDeFigma: (champ: string): string => PROPRIETES_DE_FIGMA[champ] ?? champ,
    // C7 à C10 : les noms des tokens du composant, dans le fichier des tokens.
    valeurSansToken: (paire: string): string => `Aucun token du composant ne prévoit ${paire}.`,
    valeurSansTokenStatut: 'Créez les tokens, ou ignorez ce constat',
    formeToleree: (token: string, segment: string, attendu: string, nombre: number): string => (nombre > 1
      ? `${nombre} tokens écrivent \`${segment}\`, comme \`${token}\`. UCM écrit \`${attendu}\`.`
      : `\`${token}\` écrit \`${segment}\`. UCM écrit \`${attendu}\`.`),
    // Un token seul : la paire (celui d'aujourd'hui, celui qu'UCM attend) est dans la carte, la phrase ne le cite pas.
    formeTolereeDuToken: (segment: string, attendu: string): string => `Ce token écrit \`${segment}\`. UCM écrit \`${attendu}\`.`,
    formeTolereeStatut: (nombre: number): string => (nombre > 1 ? 'Renommez-les dans le fichier des tokens' : 'Renommez-le dans le fichier des tokens'),
    ecritureDuVariant: (token: string, segment: string, valeur: string, nombre: number): string => (nombre > 1
      ? `${nombre} tokens écrivent \`${segment}\`, comme \`${token}\`. La variante écrit \`${valeur}\`.`
      : `\`${token}\` écrit \`${segment}\`. La variante écrit \`${valeur}\`.`),
    ecritureDuVariantDuToken: (segment: string, valeur: string): string => `Ce token écrit \`${segment}\`. La variante écrit \`${valeur}\`.`,
    ecritureDuVariantStatut: 'Écrivez la valeur de la même façon dans le token et dans la variante',
    // C15, C16, C22 : une liaison qui ne suit pas la valeur du variant.
    autreValeur: (champ: string, token: string, paireDuToken: string): string =>
      `Le ${champ} est lié à \`${token}\`. Ce token correspond à une autre variante, ${paireDuToken}.`,
    autreValeurStatut: 'Créez le token de cette variante, puis liez-le',
    tokenAttenduAbsent: (attendu: string): string => `Le token \`${attendu}\` n’existe pas dans la library.`,
    tokenAttenduAbsentStatut: 'Créez ce token dans la library, puis liez-le',
    repriseDeTokens: (nombre: number, propriete: string, valeur: string, mot: string): string =>
      `${nombre === 1 ? `La variante ${propriete} = ${valeur} lie` : `Les ${nombre} variantes ${propriete} = ${valeur} lient`} les tokens de ${mot}. La library n’a aucun token pour ${valeur}.`,
    repriseDeTokensStatut: (propriete: string, valeur: string, mot: string): string =>
      `Si ${valeur} reprend les couleurs de ${mot}, choisissez « ${propriete} = ${valeur} prend le mot ${mot} »`,
    motDeLaVariante: (valeur: string, mot: string): string => `Dans la Configuration, ${valeur} prend le mot ${mot}.`,
    // C17, C24 : un rôle qui ne convient pas au layer.
    autreRole: (champ: string, token: string, role: string, attendu: string): string =>
      `Le ${champ} est lié à \`${token}\`, de rôle ${role}. Il faut un token ${attendu} pour ce layer.`,
    // Un token seul : la paire (le token d'aujourd'hui, celui à créer) est dans la carte, la phrase dit les rôles.
    autreRoleDuToken: (champ: string, role: string, attendu: string): string =>
      `Le ${champ} est lié à un token ${role}. Il faut un token ${attendu} pour ce layer.`,
    // La carte réunit des constats dont les tokens diffèrent (un par variant) : elle ne nomme aucun token.
    autreRoleDuGroupe: (champ: string, role: string, attendu: string): string =>
      `Dans ces variantes, le ${champ} est lié à un token ${role}. Il faut un token ${attendu} pour ce layer.`,
    autreRoleStatut: (attendu: string): string => `Créez le token ${attendu}, puis liez-le`,
    sansModele: (modele: string): string => `La variante modèle ${modele} lie ce layer à un token. Le token correspondant manque pour cette variante.`,
    sansModeleStatut: 'Créez le token, puis liez-le',
    // C18, C19, C21 : une liaison permise, mais douteuse.
    scopeAbsent: (scope: string): string => `Le scope ${scope} n’est pas activé pour ce token.`,
    scopeAbsentStatut: (citationDuToken: string): string => `Dans la fenêtre Variables, activez ce scope sur ${citationDuToken}`,
    autreComposant: (token: string): string => `Ce layer est lié à \`${token}\`, un token d’un autre composant.`,
    autreComposantStatut: (composant: string): string => `Liez-le à un token de ${composant}`,
    horsDeLaMajorite: (token: string, autres: number, exemple: string): string =>
      `Ce layer est lié à \`${token}\`. La liaison diffère de celle de ${autres} autres variantes, par exemple \`${exemple}\`.`,
    horsDeLaMajoriteStatut: 'Vérifiez la liaison, ou ignorez ce constat',
    horsDeLaMajoriteLibre: (token: string, variants: number, exemple: string, autres: number): string =>
      `Ce layer est lié à \`${token}\` dans ${variants} variante${variants === 1 ? '' : 's'}, et à \`${exemple}\` dans ${autres} autre${autres === 1 ? '' : 's'} variante${autres === 1 ? '' : 's'}.`,
    horsDeLaMajoriteLibreStatut: 'Vérifiez la liaison',
    // C25, C29 : une valeur sans variable, sans candidat unique.
    peintureSansToken: (champ: string, layer: string): string => `Le ${champ} du layer ${layer} n’est lié à aucun token.`,
    peintureSansTokenStatut: 'Liez-le à un token du composant',
    tailleSansVariable: (propriete: string, layer: string, valeur: number): string => `Le ${propriete} du layer ${layer} vaut ${valeur} px. Aucune variable ne lui est liée.`,
    tailleSansVariableStatut: 'Créez un token du composant qui vaut cette valeur, puis liez-le',
    tailleSansVariableIllisible: (propriete: string, layer: string, valeur: number): string => `Le ${propriete} du layer ${layer} vaut ${valeur} px. Aucune variable ne lui est liée. Les tokens du composant n’ont pas pu être lus.`,
    tailleSansVariableIllisibleStatut: 'Vérifiez la library de tokens dans la Configuration',
    // C80 : une couleur ou une taille liée à une variable qui n'est pas un token du composant. Provisoire : à relire par le mainteneur.
    liaisonHorsDuComposant: (propriete: string, layer: string, token: string, couche: string, composant: string): string =>
      `Le ${propriete} ${duLayerCite(layer)} est lié à \`${token}\` de la collection ${couche}. Il faut un token du composant ${composant} dans la collection components.`,
    // C80 groupé : la carte réunit les quatre coins d'un radius, ou les quatre côtés d'un stroke weight, que le designer lit comme une seule propriété.
    liaisonHorsDuComposantFamille: (famille: string, layer: string, token: string, couche: string, composant: string): string =>
      `Le ${famille === 'epaisseur' ? 'stroke weight' : 'radius de chaque coin'} ${duLayerCite(layer)} est lié à \`${token}\` de la collection ${couche}. Il faut un token du composant ${composant} dans la collection components.`,
    // C80 groupé sur une partie seulement des coins ou des côtés : la carte nomme ceux qui portent la liaison, les autres sont en dur.
    liaisonHorsDuComposantChamps: (propriete: string, champs: readonly string[], layer: string, token: string, couche: string, composant: string): string =>
      `Le ${propriete} (${champs.map((champ) => PARTIES_DE_FIGMA[champ] ?? champ).join(', ')}) ${duLayerCite(layer)} est lié à \`${token}\` de la collection ${couche}. Il faut un token du composant ${composant} dans la collection components.`,
    liaisonHorsDuComposantStatut: 'Liez-le à un token du composant',
    liaisonHorsDuComposantSansTokenStatut: (composant: string, propriete: string): string => `Créez un token ${composant} pour ce ${propriete}, puis liez-le`,
    // C87 : une couleur du maître d'une pièce que les occurrences ne remplacent pas. La phrase dit le fait, le statut le geste.
    couleurDePiece: (piece: string, hote: string, variante: string, champ: string, layer: string, origine: string, token: string): string => {
      const quoi = `le ${CHAMPS_DE_COULEUR_D_INSTANCE[champ] ?? champ}`;
      if (origine === 'en-dur') return `Dans la variante ${variante} du composant interne ${piece}, ${quoi} du layer ${layer} n’est lié à aucune variable. Le composant contenant « ${hote} » conserve cette couleur.`;
      const fait = origine === 'style'
        ? `${quoi} du layer ${layer} est lié à un color style.`
        : origine === 'autre-composant'
          ? `${quoi} du layer ${layer} est lié à \`${token}\`, un token d’un autre composant.`
          : `${quoi} du layer ${layer} n’est pas lié à un token du composant contenant.`;
      return `Dans la variante ${variante} du composant interne ${piece}, ${fait} Le composant contenant « ${hote} » conserve cette couleur.`;
    },
    couleurDePieceStatut: (hote: string): string => `Reliez cette couleur à un token de « ${hote} », ou remplacez-la dans chaque instance qui affiche cette variante`,
    // C88 : une couleur qu'une instance de pièce ou de dépendance porte et que son composant ne lui donne pas. La phrase dit le fait, le statut le geste.
    couleurDInstance: (piece: string, variante: string, composant: string, instance: string, champ: string, layer: string, origine: string, token: string, hote: string): string => {
      const lieu = piece === '' ? `la variante ${variante}` : `le composant interne ${piece}, variante ${variante}`;
      const etat = origine === 'autre-composant'
        ? `est lié à \`${token}\`, un token d’un autre composant`
        : origine === 'hors-composant'
          ? `est lié à \`${token}\`, qui n’est pas un token de « ${hote} »`
          : 'a une couleur qui n’est liée à aucune variable';
      return `Dans ${lieu}, le layer ${layer} appartient à l’instance ${instance}. Son ${PROPRIETES_DE_FIGMA[champ] ?? champ} ${etat}. Cette couleur remplace celle de ${composant === '' ? 'son composant' : `« ${composant} »`}.`;
    },
    couleurDInstanceStatut: (hote: string, composant: string): string => `Reliez cette couleur à un token de « ${hote} », ou rétablissez celle de ${composant === '' ? 'son composant' : `« ${composant} »`}`,
    // C92 : une icône posée garde la couleur de son composant, que l'hôte devait remplacer (règle Q-M). La phrase dit le fait, le statut le geste.
    couleurDIcone: (piece: string, variante: string, instance: string, champ: string, layer: string, token: string, sousInstance = false, variantes = 1): string => {
      const quand = variantes > 1 ? `${variantes} variantes` : `la variante ${variante}`;
      const lieu = piece === '' ? quand : `${quand} du composant interne ${piece}`;
      const sujet = sousInstance ? `le layer ${instance} contient une icône qui garde la couleur de son composant` : `l’icône ${instance} garde la couleur de son composant`;
      const etat = token === '' ? 'n’est lié à aucune variable' : `est lié à \`${token}\``;
      return `Dans ${lieu}, ${sujet}. Le ${CHAMPS_DE_COULEUR_D_INSTANCE[champ] ?? champ} du layer ${layer} ${etat}.`;
    },
    couleurDIconeStatut: (hote: string): string => `Reliez cette couleur à un token de « ${hote} »`,
    couleurDIconeQuestion: (hote: string): string => `Quel token de « ${hote} » doit donner sa couleur à cette icône ?`,
    couleurDIconeSansCandidat: (hote: string): string => `Le plugin ne trouve aucun token de « ${hote} » pour cette icône. Quel token doit lui donner sa couleur ?`,
    // C93 : un radius ou un stroke weight lié ne dessine rien. La carte d'À faire n'existe qu'après « Ne plus proposer » sur la correction « Retirer les liaisons » : une carte par composant, qui dit le nombre et le geste. Provisoire : à relire par le mainteneur.
    liaisonsSansEffet: (nombre: number, natures: ReadonlySet<string>, layer: string, variable: string): string => {
      if (nombre === 1) {
        return `Le ${natures.has('rayon') ? 'radius' : 'stroke weight'} du layer ${layer} est lié à \`${variable}\`. Cette liaison n’a aucun effet visible.`;
      }
      const quoi = [...(natures.has('rayon') ? ['de radius'] : []), ...(natures.has('epaisseur') ? ['de stroke weight'] : [])].join(' et ');
      return `${nombre} liaisons ${quoi} n’ont aucun effet visible. Aucun stroke, fill, effet ou contenu découpé du layer ne les utilise.`;
    },
    liaisonsSansEffetStatut: (nombre: number): string => (nombre === 1
      ? 'Retirez cette liaison dans Figma, ou gardez-la pour un état à venir'
      : 'Retirez ces liaisons dans Figma, ou gardez-les pour un état à venir'),
    // C81 : un variant lie déjà des layers que d'autres variants gardent en dur. La carte propose de reprendre ses liaisons.
    modeleEnDur: (layers: number, sorte: 'couleurs' | 'tailles', variants: number | string): string =>
      `${layers} layer${layers > 1 ? 's' : ''} ${layers > 1 ? 'ont' : 'a'} ${sorte === 'tailles' ? 'une taille' : 'une couleur'} en dur dans ${typeof variants === 'number' ? `${variants} variante${variants > 1 ? 's' : ''}` : variants}.`,
    modeleLie: 'Variante modèle pour ces liaisons : ',
    // C43, C45 : l'instance de règles.
    sansRegles: 'Le composant n’a pas d’instance de règles.',
    sansReglesStatut: 'Créez l’instance de règles',
    internesSansRegles: (nombre: number, noms: string): string => nombre === 1
      ? `Le composant interne ${noms} n’a pas d’instance de règles.`
      : `${nombre} composants internes n’ont pas d’instance de règles : ${noms}.`,
    internesSansReglesStatut: (nombre: number): string => nombre === 1 ? 'Créez son instance de règles' : 'Créez leurs instances de règles',
    proprieteSansRegle: (propriete: string): string => `La propriété \`${propriete}\` n’a pas de règle dans l’instance de règles.`,
    proprieteSansRegleStatut: 'Ajoutez sa règle @prop ou @boolean',
    valeursSansRegle: (propriete: string, valeurs: string): string => (valeurs.includes(',')
      ? `Les valeurs ${valeurs} de \`${propriete}\` n’ont pas de règle.`
      : `La valeur ${valeurs} de \`${propriete}\` n’a pas de règle.`),
    valeursSansRegleStatut: (valeurs: string): string => (valeurs.includes(',') ? 'Ajoutez leurs règles @prop' : 'Ajoutez sa règle @prop'),
    regleSansPropriete: (regle: string, composant: string): string => `La règle \`${regle}\` ne correspond à aucune propriété de ${composant}.`,
    regleSansProprieteStatut: 'Donnez-lui le nom exact de la propriété, ou supprimez-la',
    regleSurUnAxe: (regle: string): string => `\`${regle}\` est un axe de variantes. Une règle @boolean ne le pilote pas.`,
    regleSurUnAxeStatut: 'Écrivez une règle @prop pour chacune de ses valeurs',
    reglesSansNom: 'Une règle de l’instance de règles ne nomme aucune propriété.',
    regleRenommee: (regle: string, propriete: string): string => `La règle \`${regle}\` ressemble à la propriété \`${propriete}\`.`,
    regleRenommeeStatut: (propriete: string): string => `Renommez la règle en ${propriete}`,
    reglesRenommees: (regle: string, propriete: string): string => `Les règles décrivent \`${regle}\`, et le composant appelle cette propriété \`${propriete}\`.`,
    reglesRenommeesStatut: 'Renommez la propriété du composant ou la règle',
    valeurInconnue: (regle: string, propriete: string): string => `La valeur indiquée dans la règle \`${regle}\` n’existe pas dans la propriété \`${propriete}\`.`,
    valeurInconnueStatut: 'Corrigez la valeur, ou supprimez la règle',
    // C59, C60, C63 : le thème et la structure des variables.
    texteSansSurface: (layer: string, token: string): string => `Le texte du layer ${layer} est lié à \`${token}\`. Cette couleur est prévue sur un fond teinté. Aucun fond de ce type n’a été trouvé sous le texte.`,
    texteSansSurfaceStatut: 'Ajoutez un fond teinté adapté à cette couleur de texte, ou liez le texte à un token de couleur prévu pour le fond de page',
    aliasDUnAutreMode: (mode: string, cible: string): string => `En ${mode}, ce token est lié à \`${cible}\`, prévu pour un autre mode.`,
    aliasDUnAutreModeStatut: (citationDuToken: string): string => `Dans la fenêtre Variables, liez ${citationDuToken} à une variable de ce mode`,
    aliasSupprime: 'Ce token est lié à une variable introuvable.',
    autreCibleDeVariable: (citationDuToken: string): string => `Dans la fenêtre Variables, liez ${citationDuToken} à une variable accessible`,
    libraryInactive: (token: string): string => `La cible de \`${token}\` est dans une library non activée.`,
    sansValeurEnMode: (mode: string): string => `Ce token n’a pas de valeur en ${mode}.`,
    donnerUneValeurAuToken: (citationDuToken: string): string => `Dans la fenêtre Variables, donnez une valeur à ${citationDuToken} dans ce mode`,
    couleurSansAlias: 'Cette couleur de la collection theme n’est liée à aucune variable.',
    lierLeTokenALaCouleur: (citationDuToken: string): string => `Dans la fenêtre Variables, liez ${citationDuToken} à une couleur de la collection brands`,
    contournementDuTheme: (token: string | null, mode: string, cible: string): string => `En ${mode}, ${token === null ? 'ce token' : `\`${token}\``} est lié à \`${cible}\` au lieu d’une variable de la collection theme.`,
    contournementDuThemeStatut: (citationDuToken: string): string => `Dans la fenêtre Variables, liez ${citationDuToken} à une variable de la collection theme qui remplit le même rôle`,
    // Un token distant se corrige dans le fichier de sa library, où l'analyse du composant propose la correction.
    contournementDistantStatut: (library: string | null): string =>
      `Ouvrez le fichier de ${library === null ? 'sa library' : `la library ${library}`}. Lancez UCM Architect sur ce composant pour remplacer ce lien.`,
    // C65, C67 : la typographie et les règles d'icônes.
    typoHorsCollection: (layer: string, propriete: string, collection: string): string => `Le ${propriete} du layer ${layer} vise la collection ${collection}.`,
    typoHorsCollectionStatut: 'Liez-le à une variable de typography',
    typoSansLiaison: (layer: string, propriete: string): string => `Le ${propriete} du layer ${layer} n’a pas de variable, contrairement aux autres variantes.`,
    typoSansLiaisonStatut: 'Liez-le à une variable de typography',
    iconeSansProperty: (propriete: string): string => `L’icône est pilotée par \`${propriete}\`, que le composant ne déclare pas.`,
    iconeSansPropertyStatut: 'Ajoutez la propriété Instance swap au composant',
    // C64, C66 : le texte et les icônes.
    sansTextStyle: (layer: string): string => `Le layer ${layer} n’a pas le text style des autres variantes.`,
    styleAttendu: (style: string): string => `${style} attendu`,
    sansTextStyleStatut: 'Appliquez le text style dans Figma',
    iconePasUneInstance: 'L’icône n’est pas une instance du composant Icon.',
    iconePasUneInstanceStatut: 'Remplacez-la par une instance d’Icon',
    iconeSansCouleur: 'La couleur de l’icône n’a pas de token.',
    // `attendu` : les tokens que le variant prévoit, séparés par « ` ou ` » pour s’écrire entre accents graves.
    iconeCouleurAutreToken: (token: string, attendu: string): string => `La couleur de l’icône est liée à \`${token}\`. Le composant prévoit \`${attendu}\`.`,
    iconeCouleurAutreTokenPaire: 'La couleur de l’icône est liée au mauvais token du composant.',
    iconeCouleurAutreTokenPaireStatut: 'Liez-la au token que le composant prévoit',
    iconeCouleurAutreTokenStatut: (attendu: string): string => `Liez-la à \`${attendu}\``,
    iconeCouleurHorsPremierPlan: (token: string): string => `La couleur de l’icône est liée à \`${token}\`, qui n’est pas un foreground.`,
    iconeCouleurStatut: 'Liez-la à un token icon ou foreground',
    // C89, C90, C91 : le nom d'un layer, que le contrat publie comme clé.
    noteDeRenommage: 'Le nouveau nom deviendra celui du layer dans le contrat. Les instances déjà posées perdront les changements faits sur ce layer.',
    /** Une phrase sur un composant interne : elle dit lequel, puis reprend sa propre phrase en minuscule. */
    dansLeComposantInterne: (composant: string, phrase: string): string => `Dans le composant interne ${composant}, ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`,
    nomParDefaut: (noms: readonly string[]): string => (noms.length === 1
      ? `Le layer ${noms[0]} garde le nom que Figma lui a donné.`
      : `${noms.length} layers gardent le nom que Figma leur a donné : ${noms.join(', ')}.`),
    nomParDefautStatut: (layers: number): string => (layers === 1 ? 'Renommez-le d’après son rôle' : 'Renommez-les d’après leur rôle'),
    reglesIcones: (noms: readonly string[]): string => (noms.length === 1
      ? `Une règle @icons cite le layer ${noms[0]}. Renommez le layer et la règle ensemble.`
      : `Des règles @icons citent les layers ${noms.join(', ')}. Renommez chaque layer avec sa règle.`),
    // Provisoire (P37, vérification tour 1) : à relire par le mainteneur.
    reglesIconesNonLues: (noms: readonly string[]): string => (noms.length === 1
      ? `Les règles @icons n’ont pas pu être lues : le layer ${noms[0]} pourrait être cité par l’une d’elles, donc aucun nom n’est proposé.`
      : `Les règles @icons n’ont pas pu être lues : les layers ${noms.join(', ')} pourraient être cités par l’une d’elles, donc aucun nom n’est proposé.`),
    lectureIncomplete: 'Une partie du composant n’a pas été lue. Un renommage ne toucherait que les variantes lues. Réduisez le composant, puis relancez l’analyse.',
    texteQuiSuitSonContenu: (textes: ReadonlyArray<{ readonly nom: string; readonly propriete: string }>): string => (textes.length === 1
      ? `Le nom du layer texte ${textes[0].nom} reprend son contenu. La propriété ${textes[0].propriete} peut modifier ce contenu.`
      : `${textes.length} layers texte portent le nom de leur contenu : ${textes.map(({ nom }) => nom).join(', ')}. Des propriétés peuvent modifier ce contenu.`),
    texteQuiSuitSonContenuStatut: (textes: number): string => (textes === 1 ? 'Donnez-lui un nom fixe' : 'Donnez-leur un nom fixe'),
    /** Les variants de chaque nom sont comptés ; sans compte lisible, la phrase donne les noms seuls. */
    layerSousPlusieursNoms: (propriete: string, noms: ReadonlyArray<{ readonly nom: string; readonly variants: number | string | null }>): string => {
      const comptes = noms.every(({ variants }) => typeof variants === 'string' || (variants !== null && variants > 0));
      const parts = noms.map(({ nom, variants }) => (comptes ? `${nom} dans ${typeof variants === 'string' ? variants : `${variants} variante${(variants ?? 0) > 1 ? 's' : ''}`}` : nom));
      const suite = parts.length < 2 ? '' : `${parts.slice(1, -1).map((part) => `, ${part}`).join('')} et ${parts[parts.length - 1]}`;
      const [premier] = noms;
      return `La propriété ${propriete} pilote le layer ${premier.nom}${comptes ? ` dans ${typeof premier.variants === 'string' ? premier.variants : `${premier.variants} variante${(premier.variants ?? 0) > 1 ? 's' : ''}`}` : ''}${suite}.`;
    },
    layerSousPlusieursNomsStatut: 'Vérifiez qu’il s’agit du même layer, puis donnez-lui un seul nom',
    /** C104 : un texte sans propriété de texte. Le contenu que le layer montre s'écrit entre guillemets français ; la phrase cite le layer par sa mention. */
    texteSansPropriete: (layer: string, contenu: string): string => `Le texte ${layer} (« ${contenu} ») n’a pas de propriété de texte.`,
    texteSansProprieteConsequence: 'Il ne sera pas modifiable.',
    texteSansProprieteGeste: 'Dites si ce texte peut changer',
    /** Les deux réponses de la question de C104 ; « modifiable » crée la propriété de texte, « fixe » range la carte parmi les gardés. */
    texteSansProprieteReponses: { modifiable: 'Ce texte doit être modifiable', fixe: 'Ce texte reste toujours le même' },
    /** La ligne « Règle » de la carte de correction que la réponse « modifiable » tire. */
    texteSansProprieteRegle: 'Le designer a dit que ce texte doit être modifiable.',
    /** C104 sans proposition : le texte diffère d'un variant à l'autre, ou le composant n'est pas lu en entier. */
    texteSansProprieteAFaire: 'Créez la propriété de texte dans Figma, puis reliez-y ce layer',
    /** C104 dans une instance non exposée : le composant posé a la propriété de texte, mais le composant hôte ne la montre pas. */
    texteDInstance: (instance: string, contenu: string, propriete: string): string => `L’instance ${instance} écrit « ${contenu} » dans la propriété ${propriete}.`,
    texteDInstanceConsequence: 'L’instance n’est pas exposée, donc ce texte ne sera pas modifiable.',
    texteDInstanceGeste: 'Exposez l’instance dans Figma si ce texte doit être modifiable',
    proprieteExposeePhrase: (instance: string, hote: string, propriete: string, composant: string): string => `L’instance ${instance} ${de(hote)} montre la propriété ${propriete} ${de(composant)}.`,
    proprieteExposeeValeur: (hote: string, valeur: string): string => `Toutes les variantes ${de(hote)} posent ${valeur}.`,
    proprieteExposeeStrict: (hote: string): string => `Les règles ${de(hote)} fixent cette icône.`,
    proprieteExposeeRegle: 'Le designer a dit que cette propriété reste toujours la même.',
    migrerLaRegleIcone: (nature: string): string => `La règle @fixed dit ${nature === 'taille' ? 'que la taille de cette icône ne change pas' : 'que cette icône ne change pas'}. Ce choix se dit maintenant dans la règle @icons.`,
    migrerLaRegleIconeGeste: 'Déplacez ce choix dans @icons',
    proprieteExposeeCorrection: 'La propriété ne sera plus modifiable',
    proprieteExposee: {
      taille: { consequence: 'Sans règle, la taille de l’icône sera modifiable.', modifiable: 'La taille de l’icône doit être modifiable', fixe: 'La taille de l’icône reste toujours la même', geste: 'Dites si la taille de l’icône peut changer' },
      icone: { consequence: 'Sans règle, l’icône sera modifiable.', modifiable: 'L’icône doit être modifiable', fixe: 'L’icône de chaque variante reste toujours la même', geste: 'Dites si l’icône peut changer' },
      autre: { consequence: 'Sans règle, cette propriété sera modifiable.', modifiable: 'Cette propriété doit être modifiable', fixe: 'Cette propriété reste toujours la même', geste: 'Dites si cette propriété peut changer' },
    },
  },
  carteDuComposant: {
    /** La phrase du masquage d'un constat (`faits.masque` vaut `layer` ou `ancetre`) ; vide quand le layer est visible. */
    masquage: (layer: string, masque: string | null, ancetre: string | null): string => {
      if (masque === 'layer') return `Le layer ${layer} est masqué.`;
      return masque === 'ancetre' && ancetre !== null ? `Le layer ${layer} est dans ${ancetre}, qui est masqué.` : '';
    },
    nomDeLayerDUnRole: (layer: string, role: string): string => `Le layer ${layer} porte le nom d’un ${role}.`,
    nomDeLayerDUnRoleStatut: (role: string): string => `Renommez le layer dans Figma s’il n’est pas un ${role}`,
    homonymes: (nom: string, parent: string | null): string => `${parent === null ? 'Deux layers portent' : `Le layer ${parent} contient deux layers qui portent`} le même nom, ${nom}. Impossible de choisir lequel lier.`,
    homonymesStatut: 'Renommez l’un des deux dans Figma',
    tailleSelonLeMode: (clair: number, sombre: number): string => `La taille liée vaut ${clair} px en Light et ${sombre} px en Dark.`,
    tailleSelonLeModeStatut: (citationDuToken: string): string => `Dans la fenêtre Variables, donnez la même valeur à ${citationDuToken} en Light et en Dark`,
    deuxAxesDeStyle: (axes: readonly string[]): string => `Les axes ${enListe(axes)} décrivent tous${axes.length === 2 ? ' deux' : ''} le style.`,
    deuxAxesDeStyleStatut: 'Gardez un seul axe de style dans les propriétés du composant',
    styleEtDossier: (valeur: string, dossierLu: string): string => `Le style ${valeur} utilise les couleurs de ${dossierLu}.`,
    styleEtDossierStatut: (dossierAttendu: string): string => `Liez-le aux couleurs de ${dossierAttendu}`,
    valeurDeVariant: (valeur: string, axe: string, attendue: string): string => `La valeur ${valeur} de ${axe} s’écrit ${attendue} dans UCM.`,
  },
  ancienneLibrary: {
    retiree: (variable: string): string => `\`${variable}\` n’existe plus dans sa library.`,
    mesuresBloquees: (nombre: number): string => nombre === 1 ? 'Cette variable bloque une mesure de contraste.' : `Cette variable bloque ${nombre} mesures de contraste.`,
    sansRemplacementUnique: (variable: string, motif: string): string => {
      const cause = motif === 'inventaire-incomplet' ? 'Le plugin n’a pas pu lire toutes les libraries activées.'
        : motif === 'plusieurs-candidats' ? 'Plusieurs variables ont un nom équivalent et le même type.'
          : 'Le plugin n’a trouvé aucun remplacement de même nom et de même type.';
      return `\`${variable}\` vient d’une library qui n’est plus activée. ${cause} Reliez ce layer à la bonne variable dans Figma.`;
    },
    /** Le remplaçant de même nom est un token d'une autre collection que `components` : le composant ne s'y lie pas. Provisoire : à relire par le mainteneur. */
    remplacantHorsDuComposant: (variable: string, remplacant: string, couche: string, composant: string): string =>
      `\`${variable}\` vient d’une library qui n’est plus activée. Son remplaçant, \`${remplacant}\`, est un token de ${couche}. ${composant} ne doit se lier qu’à ses propres tokens.`,
    /** La carte sans correction. Sans nom de library active (aucune, ou plusieurs), la deuxième phrase vaut pour toutes. */
    sansCorrection: (variable: string, library: string | null): string =>
      `\`${variable}\` vient d’une library qui n’est plus activée.${library === null ? ' Aucune library activée ne porte une variable de ce nom.' : ` Aucune variable de ${library} ne porte ce nom.`} Reliez ce layer à la bonne variable dans Figma.`,
  },
};
