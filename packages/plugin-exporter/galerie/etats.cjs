
/**
 * L'inventaire des états de l'interface, sous une forme atteignable. Les états Tokens ouvrent la feuille de revue et ses filtres.
 */
const fs = require('fs');
const path = require('path');

/**
 * Les textes de connexion sont lus au sandbox, jamais recopiés ici.
 */
function chargerSandbox(nom) {
  const compile = path.resolve(__dirname, `../dist/galerie-${nom.replace(/[^\w-]/g, '-')}.cjs`);
  require('esbuild').buildSync({
    entryPoints: [path.resolve(__dirname, `../src/${nom}.ts`)],
    outfile: compile,
    bundle: true,
    format: 'cjs',
    platform: 'node',
  });
  return require(compile);
}

const {
  etatDeCarte, etatDeConnexion, etatDuDepot, gesteApresEchecDePublication, refusDeDestinationChangee, textesDePublication,
  GESTE_DEPOTS_ILLISIBLES, TEXTES_DE_REPLI,
} = chargerSandbox('connexion');
const { TEXTES } = chargerSandbox('ui/textes');
const { TERMES_GITHUB, TERMES_GITLAB } = chargerSandbox('forges/termes');
const {
  cleDeDestination, identiteDuDepot, lireAdresseDuDepot, nomDuDepot, validateSettings, DEPOTS_ILLISIBLES,
} = chargerSandbox('config');
const { etatDeCible, detailDeCible } = chargerSandbox('cible');
const { annonceDuFormat } = chargerSandbox('tokens/exportTokens');
const { releverLesCollections } = chargerSandbox('tokens/collections');
const { serialiserLInstantane } = chargerSandbox('tokens/instantane');
const { rapprocherLeChoix, rangerLeChoix, cocherUneCollection, cocherUnDossier, cocherUneLibrary } = chargerSandbox('tokens/choix');
const { verdictDePrevol } = chargerSandbox('prevol');
const { stylesLocaux, collection, variable, alias } = chargerSandbox('../tests/fichierDeVariables');
const { lectureDuFichier } = chargerSandbox('../tests/aides/lectureDuFichier');
const { vueDuChoix: calculerVueDuChoix } = chargerSandbox('tokens/vueDuChoix');
const { construireLeContenu } = chargerSandbox('tokens/contenuConstruit');
const { aplatirLesTokens, comparerLesTokens } = chargerSandbox('tokens/changements');
const { sortiesDuContenu } = chargerSandbox('tokens/sorties');

/** Le verdict du pré-vol ; un verdict `a-publier` nomme le repository GitHub, sauf mention contraire. */
const verdict = (entree) => ({ message: { type: 'verdict', ...verdictDePrevol({ nom: 'design-system-v3', ...entree }) } });

/**
 * La version de schéma est lue à sa source. Une capture qui afficherait un
 * numéro que le code ne produit plus enseignerait exactement le contraire de
 * ce que cette ligne de l'onglet Général existe pour dire.
 */
const VERSION_CONTRAT = /CONTRACT_VERSION = '([^']+)'/.exec(
  fs.readFileSync(path.resolve(__dirname, '../../kit/src/format/version.ts'), 'utf8'),
)[1];

/*
 * L'avertissement ci-dessous est copié du moteur, verbatim, en trois parties comme le moteur les écrit : une alerte se regarde
 * avec les longueurs réelles de chacune. C'est un échantillon, pas une autorité. Depuis P23 (4.3), le mode Composant ne reçoit
 * plus de constat du moteur ; seul le mode Tokens en reçoit.
 */
const AVERTISSEMENT_PROFIL = { // exportTokens.ts, avertissementDeProfil
  famille: 'fichier',
  titre: 'Fichier « Design System » : aucun profil de couleur n’est choisi.',
  impact: 'Le développeur recevra ces couleurs en sRGB, que Figma les affiche en sRGB ou en Display P3.',
  action: 'Choisissez sRGB ou Display P3 dans le menu File color profile, puis réexportez.',
};

/** Un point bloquant de l'export, tel que `contenu-construit` le porte avant tout clic (`contenuConstruit.ts`, `bloquantsDeLExport`). */
const POINT_BLOQUANT_EXPORT = {
  severite: 'danger',
  famille: 'fichier',
  titre: 'Deux variables partagent le chemin « primitives.color.red » :',
  elements: ['Primitives / color/red', 'Primitives / color/red'],
  impact: 'Le développeur ne reçoit que l’une des deux valeurs.',
  action: 'Dans Figma, renommez l’une des deux variables, puis actualisez dans le plugin.',
};

/** Un point bloquant que le moteur nomme dans sa collection : la carte de « primitives » le porte, le pied le désigne. */
const POINT_BLOQUANT_DE_COLLECTION = {
  ...POINT_BLOQUANT_EXPORT,
  elements: ['primitives / color/red', 'primitives / color/red'],
};

/** Le format que porte le fichier produit, annoncé par le sandbox et non recopié. */
const FORMAT_TOKENS = {
  message: {
    type: 'format-tokens',
    texte: annonceDuFormat(JSON.stringify({ $extensions: { 'com.ucm.formatVersion': 1 } })),
  },
};

const COMPOSANT = 'Button / Primary';
const CHEMIN = 'src/components/Button/Button.contract.json';
const CHEMIN_STRESSTEST = 'src/components/StressTest/StressTest.contract.json';
const CHEMIN_TOKENS = 'src/tokens/tokens.json';
/** Qui a décidé de l'emplacement : le verdict le dit. */
const SOURCE_CONFIG = 'ucm.config.json';
const BRANCHE_EN_VOL = 'ucm-exporter/export-component-2026-09-05-1412';
const URL_PR = 'https://github.com/mon-org/design-system-v3/pull/128';
const URL_MR = 'https://gitlab.com/mon-groupe/design-system/-/merge_requests/42';
const PUBLICATION_GITHUB = textesDePublication(TERMES_GITHUB);
const PUBLICATION_GITLAB = textesDePublication(TERMES_GITLAB);

/**
 * Les messages que le sandbox envoie à l'ouverture, avant toute action.
 * Gestion des tokens désactivée, les collections du fichier ne sont pas lues :
 * aucun résumé n'arrive.
 */
const ouverture = (cause, tokens = TOKENS_PRESENTS, termes = TERMES_GITHUB, gestion = true, precision = {}) => {
  // Sans configuration valide, le sandbox n'envoie aucun dépôt visé.
  const sansDepot = cause === 'non-configure';
  const gitlab = termes === TERMES_GITLAB;
  return [
    { message: { type: 'mode', mode: gestion ? 'tokens' : 'composant' } },
    { message: { type: 'schema-version', version: VERSION_CONTRAT } },
    { message: { type: 'settings', settings: reglagesDe(sansDepot ? 'aucune' : (gitlab ? 'gitlab' : 'github'), gestion) } },
    {
      message: {
        type: 'connection',
        ...etatDeConnexion(cause, sansDepot
          ? { repli: 'aucun-depot' }
          : { termes, nom: DEPOTS_PUBLICS[gitlab ? 'gitlab' : 'github'].nom, ...precision }),
      },
    },
    sansDepot
      ? DEPOT_ABSENT
      : depot(gitlab ? LAYOUT_GITLAB : LAYOUT_GITHUB, gitlab ? DEPOT_VISE_GITLAB : DEPOT_VISE, gestion),
    ...(gestion ? [{ message: { type: 'collections', releve: tokens === TOKENS_ABSENTS ? COLLECTIONS_ABSENTES : COLLECTIONS_PRESENTES } },
      { message: { type: 'choix', etat: rapprocherLeChoix(tokens === TOKENS_ABSENTS ? COLLECTIONS_ABSENTES : COLLECTIONS_PRESENTES, null), source: 'defaut', nonLu: false } }] : []),
  ];
};

/**
 * Ce que le fichier porte en variables : le sandbox n'envoie plus de résumé, le relevé des collections le dit. Les deux cas se
 * regardent côte à côte : une liste de collections, ou le relevé vide d'un fichier sans variable.
 */
const TOKENS_PRESENTS = 'presents';
const TOKENS_ABSENTS = 'absents';
/**
 * Le contenu que le choix affiché produit (5.7) : le pied s'ouvre dessus et en renvoie l'empreinte à Publier (5.8). Sans dépôt lu,
 * `verdict` est nul ; `depot` dit lequel des deux cas, car le pied ne se grise pas pareil.
 */
const CONTENU_CONSTRUIT = { message: { type: 'contenu-construit', contenu: '{}', empreinte: '1a2b3c4d', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] } };
/**
 * Les changements du contenu construit contre sa base (6.1), que la bande de 6.2 montre. Les feuilles sont celles de `aplatirLesTokens` :
 * un chemin, une empreinte par mode, l'hexadécimal d'une couleur (`h`) et la lecture des autres valeurs (`a`). Les noms sont inventés.
 */
const feuilleDeGalerie = (p, reste = {}) => ({ p, i: p, t: 'number', v: { '': 'aaaa1111' }, ...reste });
const couleurDeGalerie = (p, avant, apres, lecture = {}) => ({
  nature: 'modifiee', modifiee: true,
  avant: feuilleDeGalerie(p, { t: 'color', h: { '': avant }, ...(lecture.avant ? { a: { '': lecture.avant } } : {}) }),
  apres: feuilleDeGalerie(p, { t: 'color', v: { '': 'bbbb2222' }, h: { '': apres }, ...(lecture.apres ? { a: { '': lecture.apres } } : {}) }),
});
const nombreDeGalerie = (p, avant, apres, mode) => ({
  nature: 'modifiee', modifiee: true, ...(mode ? { mode } : {}),
  avant: feuilleDeGalerie(p, { v: { [mode ?? '']: 'aaaa1111' }, a: { [mode ?? '']: avant } }),
  apres: feuilleDeGalerie(p, { v: { [mode ?? '']: 'bbbb2222' }, a: { [mode ?? '']: apres } }),
});
const nouvelleDeGalerie = (p, couleur, lecture) => ({
  nature: 'nouvelle', apres: feuilleDeGalerie(p, { ...(couleur ? { t: 'color', h: { '': couleur } } : {}), ...(lecture ? { a: { '': lecture } } : {}) }),
});
const retireeDeGalerie = (p, lecture) => ({ nature: 'retiree', avant: feuilleDeGalerie(p, { a: { '': lecture } }) });
const renommeeDeGalerie = (avant, apres) => ({ nature: 'renommee', avant: feuilleDeGalerie(avant), apres: feuilleDeGalerie(apres) });
/** Des changements dans les trois collections de la galerie : les trois natures, un mode seul, un alias, une collection décochée. */
const ENTREES_VARIEES = [
  couleurDeGalerie('theme.fond.page', '#1F2430FF', '#222630FF'),
  nombreDeGalerie('theme.espace.grand', '24', '32', 'desktop'),
  couleurDeGalerie('theme.texte.discret', '#6B7280FF', '#64748BFF', { avant: '@gris.500', apres: '@ardoise.500' }),
  renommeeDeGalerie('theme.bordure.defaut', 'theme.bordure.base'),
  nouvelleDeGalerie('theme.focus.anneau', '#3B82F6FF', '@bleu.500'),
  nouvelleDeGalerie('primitives.rayon.moyen', null, '6'),
  nombreDeGalerie('primitives.espacement.cran-4', '16', '20'),
  retireeDeGalerie('primitives.espacement.cran-9', '12'),
  { nature: 'collection-exclue', prefixe: 'brands', nombre: 44 },
];
/** Huit lignes dans une seule collection : au-delà de cinq, elle se replie sur un lien. */
const ENTREES_LONGUES = Array.from({ length: 8 }, (_, rang) => nombreDeGalerie(`theme.espace.cran-${rang + 1}`, String(rang * 4), String(rang * 4 + 2)));
const changementsDe = (reste) => ({ message: { type: 'changements', changements: { source: 'demande', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [], ...reste } } });
const contenuSans = (depot) => ({ message: { ...CONTENU_CONSTRUIT.message, depot, verdict: null } });
/**
 * Ce que le circuit rend après `collections` et `choix` : le contenu construit, puis les changements, absents sans base. Sans ces deux
 * messages ni `vue-du-choix`, la carte des tokens garde son attente (`CarteTokens.reveler`) : un état qui montre la carte les porte.
 */
const LECTURE_ENTIERE = [CONTENU_CONSTRUIT, { message: { type: 'changements', changements: null } }];
const lectureDeGalerie = (presente) => ({
  collections: presente ? ['primitives', 'brands', 'theme'].map((name, rang) => ({
    id: `c${rang}`, key: `collection-${rang}`, name, defaultModeId: 'clair',
    modes: [{ modeId: 'clair', name: 'Clair' }, { modeId: 'sombre', name: 'Sombre' }],
  })) : [],
  variables: presente ? Array.from({ length: 128 }, (_, rang) => ({
    id: `v${rang}`, name: `espacement/cran-${rang}`, variableCollectionId: `c${rang % 3}`,
    resolvedType: 'FLOAT', valuesByMode: { clair: rang, sombre: rang }, scopes: ['ALL_SCOPES'],
  })) : [],
  variablesDistantes: [], collectionsDistantes: [], variablesIllisibles: new Set(), collectionsDistantesIllisibles: new Set(),
  liaisonsDesTextStyles: { parFontFamily: new Set(), parAutreChampDeChaine: new Set() },
  stylesDeTexteIllisibles: false, document: { name: 'Fichier inventé', documentColorProfile: 'LEGACY' },
});
const COLLECTIONS_PRESENTES = releverLesCollections(lectureDeGalerie(true));
const COLLECTIONS_ABSENTES = releverLesCollections(lectureDeGalerie(false));

/** Ce que `reportSelectionState` envoie, calculé par le sandbox lui-même. */
function cible(selection, avertissement = null, offre = null) {
  const etat = etatDeCible(selection);
  return {
    message: { type: 'cible', selectionId: etat.cible?.nom, ...etat, detail: detailDeCible(etat.cible), offre, avertissement },
  };
}

const SELECTION_VIDE = cible([]);
const SELECTION_PRETE = cible([{ type: 'COMPONENT_SET', name: COMPOSANT, variants: 12 }]);

/** Ce qu'un composant sans règle lisible reçoit, écrit par `reportSelectionState`. */
const SANS_REGLE_LISIBLE = 'Aucune règle d’usage exploitable ne documente quand l’utiliser. '
  + 'Les diagnostics diront ce que le contrat sait décrire, et intent vaudra null.';

/** Ce que le même relevé écrit quand le conteneur est posé mais pas rédigé. */
const REGLES_A_REDIGER = 'Les 22 règles posées portent encore « [À compléter] », donc aucune '
  + 'n’est exportée. Rédigez-les dans Figma, puis relancez l’analyse.';

/**
 * Le pire nom réel d'un component set : quatre segments, aucune coupure
 * naturelle dans le dernier.
 */
const COMPOSANT_LONG = 'Feedback / Notification / Contextual / InlineMessageWithAction';

/** Un composant à documenter, avec l'offre que la page justifie. */
const aCreer = (offre, nom = COMPOSANT_LONG, avertissement = SANS_REGLE_LISIBLE) => cible(
  [{ type: 'COMPONENT_SET', name: nom, variants: 12 }],
  avertissement,
  offre,
);

/** Le clic qui écrit dans le document. Ses messages ne portent aucune destination. */
const CLIC_CREATION = '.vue-composant .btn-secondary';
/** Le seul bouton d'action du pied de publication, quand il est actif. */
const CLIC_PUBLICATION = '.pied-de-publication .btn-primary:not(:disabled)';

/*
 * Les textes de la création des règles, copiés de `src/composant/template/sources.ts`,
 * `src/composant/template/ecriture.ts` et `src/code.ts`. Comme les avertissements
 * ci-dessus, ce sont des échantillons et non une autorité : ils servent à
 * regarder la carte sous la longueur réelle de chaque message.
 *
 * Les deux textes d'échec portent la même cause et se séparent sur ce que la
 * création a laissé dans le document : chacun demande sa capture.
 */
const CREATION_FAITE = '22 règles posées. Rédigez-les dans Figma, puis relancez l’analyse.';
const CREATION_CAUSE = 'Le calque « content » n’a pas gardé le texte écrit.';
const CREATION_ECHEC_RETIRE = `${CREATION_CAUSE} Rien n’a été laissé dans le document.`;
const CREATION_ECHEC_RESTE = `${CREATION_CAUSE} Le conteneur à moitié créé n’a pas pu être `
  + 'supprimé : supprimez-le, puis recommencez.';
const CREATION_AIDES_SANS_MARQUEUR = 'Les textes d’aide de « .ruleItem » ne commencent pas par '
  + '« [À compléter] ». Ajoutez-le dans le composant « .ruleItem », puis recommencez.';

/** Une création lancée sur un composant qui n'a pas encore ses règles. */
const lancerLaCreation = (offre = 'creer') => [
  ...ouverture('connecte'),
  aCreer(offre),
  { clic: CLIC_CREATION },
  { message: { type: 'status', state: 'loading', text: 'Création des règles d’usage…' } },
];

/** La destination, telle que le test de connexion l'a apprise. */
const DEPOT_VISE = { forge: TERMES_GITHUB.forge, projet: 'mon-org/design-system-v3', baseBranch: 'main' };
const DEPOT_VISE_GITLAB = { forge: TERMES_GITLAB.forge, projet: 'mon-groupe/design-system', baseBranch: 'main' };
const depot = (layout, vise = DEPOT_VISE, gestion = true) => ({
  message: { type: 'depot', ...etatDuDepot(layout, vise, gestion) },
});
const LAYOUT_GITHUB = { components: 'src/components', tokens: 'src/tokens/tokens.json', source: 'ucm.config.json' };
const LAYOUT_GITLAB = { components: 'guidelines/components', tokens: 'guidelines/tokens.json', source: 'ucm.config.json' };
const DEPOT_ABSENT = depot(null, 'aucun-depot');

/** La clé de destination d'un dépôt de la galerie, calculée par le sandbox. */
const DEPOTS_DE_GALERIE = {
  github: { forge: 'github', projet: DEPOT_VISE.projet, baseBranch: 'main' },
  gitlab: { forge: 'gitlab', projet: DEPOT_VISE_GITLAB.projet, baseBranch: 'main' },
  recette: { forge: 'github', projet: 'mon-org/recette-web', baseBranch: 'main' },
  aucune: null,
};
const destinationDe = (forge, gestion = true) => (forge === 'local'
  ? cleDeDestination(null, gestion, true)
  : cleDeDestination(DEPOTS_DE_GALERIE[forge], gestion));

/**
 * Un dépôt enregistré tel que `settings` le décrit, lu par les fonctions du
 * sandbox. L'adresse GitLab est celle d'une page du projet, copiée depuis le
 * navigateur.
 */
const depotPublic = (repoUrl) => {
  const { forge, projet } = lireAdresseDuDepot(repoUrl);
  return { id: identiteDuDepot({ forge, projet }), forge, projet, nom: nomDuDepot(projet), repoUrl, baseBranch: 'main', jeton: true };
};
const DEPOTS_PUBLICS = {
  github: depotPublic('https://github.com/mon-org/design-system-v3'),
  gitlab: depotPublic('https://gitlab.com/mon-groupe/design-system/-/tree/main/guidelines?ref_type=heads'),
  recette: depotPublic('https://github.com/mon-org/recette-web'),
};

/** Les termes et le dépôt visé de chaque dépôt de la galerie. */
const TERMES_DE = { github: TERMES_GITHUB, gitlab: TERMES_GITLAB, recette: TERMES_GITHUB };
const VISE_DE = {
  github: DEPOT_VISE,
  gitlab: DEPOT_VISE_GITLAB,
  recette: { forge: TERMES_GITHUB.forge, projet: 'mon-org/recette-web', baseBranch: 'main' },
};

/** La liste de plusieurs dépôts, et le dépôt actif ou aucun. */
const listeDe = (depots, actif) => ({
  message: {
    type: 'settings',
    settings: {
      destination: destinationDe(actif ?? 'aucune'),
      tokens: true,
      exportLocal: false,
      actif: actif ? DEPOTS_PUBLICS[actif].id : null,
      depots: depots.map((cle) => DEPOTS_PUBLICS[cle]),
    },
  },
});

/**
 * L'export local activé : la liste, le dernier dépôt actif gardé et la pastille
 * que `refreshConfiguration` envoie sans aucun test. Ce repli n'a pas de ligne.
 */
const exportLocal = (depots, actif) => [
  {
    message: {
      type: 'settings',
      settings: {
        destination: destinationDe('local'),
        tokens: true,
        exportLocal: true,
        actif: actif ? DEPOTS_PUBLICS[actif].id : null,
        depots: depots.map((cle) => DEPOTS_PUBLICS[cle]),
      },
    },
  },
  { message: { type: 'connection', ...etatDeConnexion('non-configure', { repli: 'debranche' }) } },
  depot(null, 'debranche'),
];

/** Le test d'un dépôt pour sa carte, calculé par le sandbox. */
const carteTestee = (cle, cause, precision = {}, layout = null) => ({
  message: {
    type: 'depot-teste',
    id: DEPOTS_PUBLICS[cle].id,
    generation: 1,
    ...etatDeCarte(cause, { termes: TERMES_DE[cle], ...precision }),
    destination: layout ? etatDuDepot(layout, VISE_DE[cle]).resume : null,
  },
});

/** Le bouton « Ajouter un dépôt » de la vue Gérer les dépôts, et le formulaire d'ajout, seul dans le corps du tiroir. */
const AJOUTER = '.tiroir-de-destination .corps-du-tiroir > .page-stack > .btn';
const FORMULAIRE = '.tiroir-de-destination .carte-depot';
const carte = (rang) => `.tiroir-de-destination .carte-depot:nth-of-type(${rang})`;

/** Les réglages publics rechargés par `refreshConfiguration`, un seul dépôt actif ou aucun. */
const reglagesDe = (forge, gestion = true) => ({
  destination: destinationDe(forge, gestion),
  tokens: gestion,
  exportLocal: false,
  actif: forge === 'aucune' ? null : DEPOTS_PUBLICS[forge].id,
  depots: forge === 'aucune' ? [] : [DEPOTS_PUBLICS[forge]],
});
const REGLAGES = reglagesDe('github');
const REGLAGES_GITLAB = reglagesDe('gitlab');
const REGLAGES_VIERGES = reglagesDe('aucune');

/**
 * Un point à corriger relevé par l'export : ses trois parties, et les nodes
 * de son sujet quand il en a.
 *
 * L'absence de `nodeIds` n'est pas un raccourci de la galerie : c'est l'état
 * réel d'un message qui nomme un text style, une variable, ou un calque agrégé
 * sur toute la matrice. Les deux formes doivent se regarder côte À côte, parce
 * que c'est leur voisinage qui dit si l'absence du bouton « Sélectionner le
 * calque » se lit comme une réponse ou comme un oubli.
 */
const diagnostic = (point, nodeIds) => ({
  message: { type: 'diagnostic', ...point, ...(nodeIds ? { nodeIds } : {}) },
});

const variantePropriete = (nom, valeurs) => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0] });
const produitDesPropietes = (proprietes) => proprietes.reduce(
  (acc, p) => acc.flatMap((valeurs) => p.valeurs.map((v) => ({ ...valeurs, [p.nom]: v }))), [{}]);
const PROPRIETES_PASTILLE = [
  variantePropriete('Teinte', ['Primaire', 'Neutre', 'Danger']),
  variantePropriete('Forme', ['Ronde', 'Carree']),
  variantePropriete('Etat', ['Repos', 'Survol', 'Inactif']),
  variantePropriete('Taille', ['Petite', 'Moyenne', 'Grande']),
];
/** Dix-huit variantes de Pastille, toutes rondes : la valeur commune passe devant le nombre. */
const JEU_PASTILLE = {
  proprietes: PROPRIETES_PASTILLE,
  variants: produitDesPropietes(PROPRIETES_PASTILLE).filter((v) => v.Forme === 'Ronde' && v.Taille !== 'Grande').map((valeurs) => ({ valeurs })),
};

/**
 * Un état : son identité, la situation réelle qui l'amène, la suite exacte qui
 * le reproduit, et ce qu'on regarde dessus.
 *
 * `existe: false` marque une situation que l'interface ne sait pas montrer
 * aujourd'hui. Elle reste dans l'inventaire, avec la tâche qui la créera :
 * c'est la moitié la plus utile de la liste, celle qu'on oublie sinon.
 */
/** Les gestes qui mènent au pied d'un composant analysé. */
const PIED_ANALYSE = [
  ...ouverture('connecte'),
  SELECTION_PRETE,
  { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
];
const PIED_A_PUBLIER = verdict({ code: 'a-publier', genre: 'component', chemin: CHEMIN, source: SOURCE_CONFIG, avertissements: 0 });

/**
 * Le tiroir de destination s'ouvre depuis le pied, qui n'existe qu'une fois un composant analysé : ces gestes précèdent le clic sur
 * la destination. `repli` met le pied en téléchargement, `destination` pose celle que l'export local a choisie.
 */
const PIED_VISIBLE = (repli = null, destination = null) => {
  const vers = destination ? { destination } : {};
  return [
    SELECTION_PRETE,
    { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse, ...vers } },
    repli
      ? { message: { ...verdict({ code: 'sans-depot', genre: 'component', avertissements: 0, repli }).message, ...vers } }
      : PIED_A_PUBLIER,
  ];
};
const CLIC_DESTINATION = { clic: '.selecteur-de-destination' };
/** L'engrenage est le dernier bouton de la barre : « Actualiser » le précède dès qu'il y a quelque chose à relire. */
const CLIC_REGLAGES = '.icon-button:last-child';
const CLIC_ACTION_DU_TIROIR = (rang) => ({ clic: `.actions-du-tiroir .action-du-tiroir:nth-of-type(${rang})` });
/** Le tiroir sur la liste des destinations, ou sur le formulaire d'ajout quand aucun dépôt n'est enregistré. */
const OUVRIR_TIROIR = [...PIED_VISIBLE(), CLIC_DESTINATION];
/** Le chemin du designer vers la gestion des dépôts : le pied, la destination, puis « Gérer les dépôts ». */
const OUVRIR_DEPOTS = [...OUVRIR_TIROIR, CLIC_ACTION_DU_TIROIR(2)];

const ETATS = [
  {
    id: 'ouverture-chargement',
    titre: 'Ouverture, chargement',
    quand: 'Le plugin vient de s’ouvrir en mode Tokens : le sandbox a annoncé le mode et les réglages, et il lit les variables du fichier.',
    regarder: 'Le logo de l’Exporter, en gris, au centre de la fenêtre, puis « Lecture des variables du fichier, 1 240 sur 3 211 » et sa jauge aux deux cinquièmes, sans barre ni pied. Les trois grands faisceaux s’allument l’un après l’autre vers le foyer, les faisceaux intérieurs les suivent, puis le foyer pulse, en boucle de 1,6 s. La capture prend l’image à 2,5 s : une phase où les faisceaux sont encore atténués. Les cartes n’arrivent jamais dans cet état : l’écran reste jusqu’à la première vue du choix.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'avancement-de-la-lecture', phase: 'variables', fait: 1240, total: 3211 } },
    ],
  },
  {
    id: 'bascule-de-mode',
    titre: 'Bascule de Tokens vers Composant',
    quand: 'Le sandbox annonce le mode Tokens, puis le mode Composant.',
    regarder: 'Le premier message monte la barre sur Tokens, avec la carte des tokens. Le second presse Composant dans la bascule et montre à la place l’état vide du mode Composant, sans pied.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...LECTURE_ENTIERE,
      SELECTION_VIDE,
      { message: { type: 'mode', mode: 'composant' } },
    ],
  },
  {
    id: 'selection-absente',
    titre: 'Mode Composant, aucune analyse',
    quand:
      "Le mode Composant est affiché et aucun composant n'a été analysé : rien n'est sélectionné dans Figma, ou une sélection qui n'est pas un composant.",
    regarder:
      "Le texte « Sélectionnez un composant ou un component set dans Figma. » et le pictogramme, centrés dans la hauteur libre. Ni pied, ni Actualiser, ni bouton.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      SELECTION_VIDE,
    ],
  },
  {
    id: 'regle-usage-absente',
    titre: "Composant sans règle d'usage exploitable",
    quand: 'Un component set analysé, sans conteneur de règles lisible.',
    regarder:
      "Rang 2 : l'avertissement garde son filet de sévérité sous le genre et le nombre de variants du composant, et aucun bouton de création n'est offert.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      cible([{ type: 'COMPONENT_SET', name: COMPOSANT, variants: 12 }], SANS_REGLE_LISIBLE),
    ],
  },
  {
    id: 'creation-offerte',
    titre: 'La page porte de quoi créer les règles',
    quand:
      'Un component set sans conteneur de règles, sur une page qui porte une instance de « .componentRules » ou son maître.',
    regarder:
      'Le bouton de création garde sa variante secondaire sous le composant nommé. Le nom du composant est le plus long qu’une bibliothèque produise.',
    existe: true,
    atteinte: [...ouverture('connecte'), aCreer('creer')],
  },
  {
    id: 'creation-internes',
    titre: 'Les composants internes attendent leurs règles',
    quand: 'Le composant contenant a son instance de règles. Un composant interne n’a pas la sienne.',
    regarder: 'Le bouton propose « Créer les règles des composants internes ».',
    existe: true,
    atteinte: [...ouverture('connecte'), aCreer('creer-internes', COMPOSANT_LONG, null)],
  },
  {
    id: 'creation-conteneur-vierge',
    titre: 'Un conteneur vierge attend d’être rempli',
    quand:
      'Le designer a collé une instance de « .componentRules » sans rien y écrire. Le plugin la remplira au lieu d’en poser une autre.',
    regarder:
      'Rien ne distingue cet état du précédent : le libellé du bouton ne change pas. Comparer les deux dit si le designer a besoin de savoir laquelle des deux poses l’attend.',
    existe: true,
    atteinte: [...ouverture('connecte'), aCreer('remplir')],
  },
  {
    id: 'creation-sans-source',
    titre: 'Aucune source de règles sur la page',
    quand:
      'Une équipe qui vient d’installer le plugin : aucune instance de « .componentRules » nulle part dans le fichier.',
    regarder:
      'Le bouton reste montré et inactif, et la note dessous dit pourquoi. Le lien est la seule sortie de cet écran ; il vit dans la note, sans surface ni filet de sévérité.',
    existe: true,
    atteinte: [...ouverture('connecte'), aCreer('sans-source')],
  },
  {
    id: 'creation-recherche-avance',
    titre: 'La recherche des règles avance de page en page',
    quand:
      'La page active ne porte aucune source, et le plugin charge une à une les 87 autres pages du document.',
    regarder:
      'La note donne le rang de la page chargée et le total. Le lien vers le kit reste à sa place quand le texte s’allonge.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      aCreer('sans-source'),
      { message: { type: 'recherche-regles', rang: 42, total: 87 } },
    ],
  },
  {
    id: 'creation-en-cours',
    titre: 'Création des règles en cours',
    quand: 'Après le clic sur « Créer les règles d’usage », pendant la pose des sections.',
    regarder:
      'Le bouton de création est inactif. Le retour arrière de la création est Ctrl+Z.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'phase', texte: 'Création du conteneur…' } },
    ],
  },
  {
    id: 'creation-faite',
    titre: 'Les règles sont posées',
    quand: 'Vingt-deux règles créées à droite du composant, toutes marquées « [À compléter] ».',
    regarder:
      'La note du succès survit au relevé de sélection qui suit. Le bouton de création disparaît quand le composant a son conteneur. L’avertissement compte les règles qui attendent leur texte. Actualiser relance l’analyse.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'status', state: 'success', text: CREATION_FAITE } },
      aCreer(null, COMPOSANT_LONG, REGLES_A_REDIGER),
    ],
  },
  {
    id: 'creation-deja-faite',
    titre: 'Les règles étaient déjà posées',
    quand: 'Une retouche entre la proposition et le clic a déjà posé le bloc : « Créer les règles d’usage » ne crée rien.',
    regarder:
      'La note est une information (ton bleu du socle), pas un succès : rien n’a été créé. Le bouton de création redevient actif ; Actualiser relance l’analyse.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'status', state: 'info', text: 'Les règles d’usage de ce composant sont déjà posées. Actualisez dans le plugin pour voir l’état à jour.' } },
    ],
  },
  {
    id: 'creation-echec-conteneur-retire',
    titre: 'Création interrompue, document inchangé',
    quand: 'Une écriture perdue en route. Le conteneur à moitié posé a pu être supprimé.',
    regarder:
      'Le texte dit la cause, puis ce que le document a gardé. Le bouton de création est redevenu actif : recommencer est le geste attendu.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'status', state: 'error', text: CREATION_ECHEC_RETIRE } },
      aCreer('creer'),
    ],
  },
  {
    id: 'creation-echec-conteneur-reste',
    titre: 'Création interrompue, conteneur resté en place',
    quand: 'Même échec, mais la suppression du conteneur a échoué à son tour.',
    regarder:
      'Comparer avec l’état précédent : la première phrase est la même, et seule la seconde change. C’est elle qui demande un geste, et elle doit se lire sans relire la première.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'status', state: 'error', text: CREATION_ECHEC_RESTE } },
      aCreer('creer'),
    ],
  },
  {
    id: 'creation-aides-sans-marqueur',
    titre: 'Les textes d’aide du maître n’ont pas le marqueur',
    quand:
      'Le maître de « .ruleItem » est resté à l’ancienne. Le refus arrive avant toute écriture : rien n’a été posé.',
    regarder:
      'Le refus nomme le composant Figma à corriger et le texte à y ajouter. Le document est intact, et rien ne le dit : c’est ce que l’absence de seconde phrase doit se charger de faire.',
    existe: true,
    atteinte: [
      ...lancerLaCreation(),
      { message: { type: 'status', state: 'error', text: CREATION_AIDES_SANS_MARQUEUR } },
      aCreer('creer'),
    ],
  },
  {
    id: 'analyse-en-cours',
    titre: 'Analyse en cours',
    quand:
      "La sélection montre la carte aussitôt et lance l’analyse après 200 ms. Le sandbox écrit « Analyse du composant… ».",
    regarder:
      "La carte montre le nom, Component set et le nombre de variants. Les tokens et les pièces internes ont une place grise, le fichier est absent. La jauge indéterminée et la ligne « Analyse du composant… » suivent la carte. Le pied est grisé et Actualiser est absent de la barre.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      cible([{ type: 'COMPONENT_SET', name: 'Button', jeu: JEU_PASTILLE }]),
    ],
  },
  {
    id: 'analyse-par-phase',
    titre: 'Analyse en cours, une phase nommée',
    quand:
      "Le balayage des pages, la phase la plus longue et celle qui fige l'écran le plus longtemps.",
    regarder:
      "L'étape est nommée par ce que le code FAIT. La jauge au-dessus de la ligne avance d'après le poids des étapes, sans compte : l'index ne connaît pas son nombre de pages.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: 'Lecture des composants imbriqués…' } },
      { message: { type: 'avancement', fraction: 0.2 } },
    ],
  },
  {
    id: 'analyse-boucle-des-variants',
    titre: 'Analyse en cours, boucle des variants',
    quand:
      "L'écriture du contrat parcourt les variants un à un ; chaque respiration du moteur envoie où il en est.",
    regarder:
      'La ligne dit « Écriture du contrat, 12 sur 40 » : le compte suit l’étape, sans point de suspension, et la jauge avance avec lui.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: 'Écriture du contrat…' } },
      { message: { type: 'avancement', fraction: 0.62, fait: 12, total: 40 } },
    ],
  },
  {
    id: 'analyse-controles-en-cours',
    titre: 'Analyse en cours, contrôles attendus',
    quand: 'Le contrat est terminé. La validation d’UCM Architect est jugée, le dépôt répond encore.',
    regarder:
      'La carte porte ses trois chiffres et le fichier. La jauge reste. Chaque contrôle attendu a sa bande avec un anneau, et la bande jugée montre sa coche.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      cible([{ type: 'COMPONENT_SET', name: 'Button', jeu: JEU_PASTILLE }]),
      { message: { type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 18, tokens: 201, pieces: 2,
        controles: [{ cle: 'sceau', etat: 'tenu' }, { cle: 'variables', etat: 'en-cours' }, { cle: 'tokens', etat: 'en-cours' }] } },
      { message: { type: 'phase', texte: 'Lecture du dépôt…' } },
      { message: { type: 'avancement', fraction: 0.97 } },
    ],
  },
  {
    id: 'analyse-derniers-chiffres',
    titre: 'Analyse en cours, composant déjà analysé',
    quand: 'Le designer revient sur un composant analysé depuis l’ouverture du plugin.',
    regarder: 'Les tokens et les pièces internes reprennent leurs derniers chiffres, en gris, jusqu’à la fin de l’analyse.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      cible([{ type: 'COMPONENT_SET', name: 'Button', jeu: JEU_PASTILLE }]),
      { message: { type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 18, tokens: 201, pieces: 2, controles: [] } },
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      { message: { type: 'phase', texte: TEXTES.composant.lectureDuDessin } },
      { message: { type: 'avancement', fraction: 0.18, fait: 34, total: 98 } },
    ],
  },
  {
    id: 'mesure-de-l-analyse',
    titre: 'Durée de la dernière analyse, dépliée',
    quand:
      'Après le verdict d’une analyse, le designer ouvre la configuration : l’onglet Général porte la durée de l’analyse ; un clic déplie le détail par étape.',
    regarder:
      'La durée suit la version de schéma, sous les interrupteurs. Le détail aligne les durées à droite, et « Copier la trace » reste lisible sans être un bouton plein.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...LECTURE_ENTIERE,
      SELECTION_PRETE,
      { message: { type: 'schema-version', version: VERSION_CONTRAT } },
      {
        message: {
          type: 'mesure',
          trace: {
            totalMs: 4210,
            etapes: [
              { nom: 'regles', ms: 912 },
              { nom: 'variants', ms: 64 },
              { nom: 'index', ms: 1630 },
              { nom: 'composition', ms: 402 },
              { nom: 'wrapper', ms: 18 },
              { nom: 'variables', ms: 95 },
              { nom: 'structure', ms: 588 },
              { nom: 'echantillons', ms: 21 },
              { nom: 'compaction', ms: 9 },
              { nom: 'serialisation', ms: 4 },
              { nom: 'depot', ms: 467 },
            ],
            compteurs: { pagesChargees: 2, appelsGetMainComponentAsync: 48 },
            empreinte: '3fa0c1d2',
          },
        },
      },
      { clic: CLIC_REGLAGES },
      { clic: '.infos-mesure > summary' },
    ],
  },
  {
    id: 'resultat-propre',
    titre: 'Composant analysé, aucun constat',
    quand:
      "L'analyse est finie, le contenu diffère de la branche de base et le mode Composant n'a rien à montrer.",
    regarder:
      "Le nom et le détail du composant, sans alerte ni jauge. Le pied est prêt, avec un seul bouton actif, et Actualiser est dans la barre.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({ code: 'a-publier', genre: 'component', chemin: CHEMIN, source: SOURCE_CONFIG, avertissements: 0 }),
    ],
  },
  /*
   * Les issues d'un export, côte à côte.
   *
   * `resultat-transformations-normales` est la publication saine : sept transformations dans le contrat, aucune alerte à
   * l'écran. `consigne-des-tokens` est la consigne à suivre avant de publier, en alerte à vérifier. `refus-du-depot` est le refus
   * du dépôt, en alerte bloquante. Les regarder ensemble est la seule façon de juger si le rouge reste réservé au refus.
   */
  {
    id: 'resultat-transformations-normales',
    titre: 'Stresstest, transformations normales',
    quand:
      "L'export réel de « Stresstest » : composition, structure et auto layout propres à un variant, pistes FIXED d'une grille, taille résolue sous une piste qui hug, calque en position Absolute, rotation dans un flux, contenu de maquette différent. Le contrat porte les sept ; le moteur n'en dit aucun.",
    regarder:
      "Ce qu'on NE voit pas : aucune alerte, aucun compteur. L'écran d'un export sain est le nom du composant et son pied, rien d'autre. C'est l'état qui a fait retirer le canal des constats : avant, il montrait sept constats dont la conclusion était « rien à faire ».",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      cible([{ type: 'COMPONENT_SET', name: 'Stresstest', variants: 6 }]),
      { message: { type: 'phase', texte: 'Lecture des composants imbriqués…' } },
      verdict({
        code: 'a-publier',
        genre: 'component',
        chemin: CHEMIN_STRESSTEST,
        source: SOURCE_CONFIG,
        avertissements: 0,
      }),
    ],
  },
  {
    id: 'composant-modifie-depuis-analyse',
    titre: 'Le composant a changé depuis l’analyse',
    quand: 'Une variante jamais sélectionnée a changé avant Publier ou Télécharger.',
    regarder: 'Le refus demande de publier après la nouvelle analyse. Le composant reste nommé.',
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      PIED_A_PUBLIER,
      { message: { type: 'status', state: 'error', text: TEXTES.publication.composantModifie } },
    ],
  },
  {
    id: 'export-impossible',
    titre: 'Export impossible',
    quand:
      "Un Component Set sans aucun variant COMPONENT. Le moteur lève avant toute extraction : rien n'est lu, rien n'est écrit.",
    regarder:
      "Une alerte bloquante seule, avec son icône et son mot, à la place de l'état vide : le composant n'a pas de nom à afficher. Le pied est absent.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      cible([{ type: 'COMPONENT_SET', name: 'Stresstest', variants: 0 }]),
      {
        message: {
          type: 'status',
          state: 'error',
          text: 'Export impossible pour « Stresstest » : ce component set ne contient aucun '
            + 'variant. Ajoutez au moins un variant dans Figma, puis réexportez.',
        },
      },
    ],
  },
  {
    id: 'refus-du-depot',
    titre: 'Composant analysé, le dépôt refuse',
    quand:
      "Le contrat cite deux variables que les tokens du dépôt ne portent pas. La lecture du dépôt refuse la publication après l'analyse.",
    regarder:
      "Le nom du composant reste affiché, avec une alerte bloquante dessous : l'icône, le mot « Bloquant » et le geste. Le pied reste grisé, et Actualiser est dans la barre.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: 'Lecture du dépôt…' } },
      {
        message: {
          type: 'status',
          state: 'error',
          text: 'Le composant utilise 2 variables absentes des tokens du dépôt : `color/surface/default`, `spacing/200`. '
            + 'Si elles sont nouvelles, publiez d\'abord les tokens. Sinon, remplacez-les par les variables actuelles '
            + 'dans Figma, puis relancez l\'analyse.',
        },
      },
    ],
  },
  {
    id: 'consigne-des-tokens',
    titre: 'Composant analysé, les tokens se fusionnent d’abord',
    quand:
      "L'analyse est finie, et le dépôt n'a de tokens ni sur la branche de base ni dans une demande ouverte.",
    regarder:
      "Le nom du composant, puis une alerte à vérifier qui dit de faire fusionner les tokens d’abord. Le pied reste prêt : la consigne n'interdit pas de publier.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({
        code: 'a-publier',
        genre: 'component',
        chemin: CHEMIN,
        source: SOURCE_CONFIG,
        avertissements: 0,
        tokens: 'absents',
        demande: TERMES_GITHUB.demande,
      }),
    ],
  },
  {
    id: 'resultat-identique',
    titre: 'Résultat identique au dépôt',
    quand:
      "Le contrat est déjà sur la branche de base, mot pour mot. `publishArtifact` rend `unchanged` et n'écrit rien.",
    regarder:
      "Le verdict « aucun changement » et son ENDROIT, au même rang visuel qu'une pull request créée.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({ code: 'identique', genre: 'component', ou: 'branche main', avertissements: 0 }),
    ],
  },
  {
    id: 'doublon-pull-request',
    titre: 'Une pull request est déjà ouverte pour ce composant',
    quand:
      "Réexport d'un contenu identique pendant qu'une pull request d'export l'attend. C'est le cas du doublon de pull request.",
    regarder:
      "L'endroit et le lien arrivent ensemble. Le navigateur ne s'ouvre PAS : le lien est la seule sortie, et il vit sous le verdict, sans titre de groupe pour le coiffer.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'demande', url: URL_PR, libelle: PUBLICATION_GITHUB.lienVers(CHEMIN) } },
      verdict({
        code: 'identique',
        genre: 'component',
        ou: `pull request d'export ouverte, branche ${BRANCHE_EN_VOL}`,
        avertissements: 0,
      }),
    ],
  },
  {
    id: 'publication-en-cours',
    titre: 'Publication en cours',
    quand:
      "Entre la fin de l'analyse et la création de la pull request. Les deux attentes portent des textes distincts.",
    regarder:
      "L'attente change de nom quand elle change de nature : plus rien ne se lit dans Figma, tout se joue sur GitHub.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: PUBLICATION_GITHUB.enCours } },
    ],
  },
  {
    id: 'echec-github-repli-local',
    titre: 'Échec GitHub, repli en téléchargement local',
    quand:
      'La publication échoue (droits, conflit, branche existante). Le fichier est téléchargé, la branche créée est supprimée.',
    regarder:
      "Trois causes distinctes arrivent sous le même message brut, et le résultat d'analyse a disparu.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      {
        message: {
          type: 'log',
          text: PUBLICATION_GITHUB.echecDansLeJournal('GitHub a répondu 403 : Resource not accessible by personal access token.'),
        },
      },
      {
        message: {
          type: 'download',
          filename: 'Button.contract.json',
          content: '{"contractVersion":"12.0"}',
        },
      },
      {
        message: {
          type: 'status',
          state: 'error',
          text: PUBLICATION_GITHUB.echec,
        },
      },
      {
        message: {
          type: 'verdict',
          code: 'a-publier',
          texte: `Échec de la publication. ${gesteApresEchecDePublication(403, TERMES_GITHUB)}`,
          action: 'Réessayer la publication',
          etat: 'error',
        },
      },
    ],
  },
  {
    id: 'depot-non-configure',
    forge: 'aucune',
    titre: 'Dépôt non configuré, au repos',
    quand:
      "Premier lancement : aucun réglage de dépôt.",
    regarder:
      "La ligne ambre « Aucun dépôt enregistré » : le seul reste du bloc destination, et la seule chose qu'il disait que rien d'autre ne dit avant le clic. Aucune pastille de connexion n'existe plus ; le pied de publication portera cette information (3.4).",
    existe: true,
    atteinte: [
      ...ouverture('non-configure'),
      SELECTION_PRETE,
    ],
  },
  {
    id: 'export-sans-depot',
    forge: 'aucune',
    titre: 'Export sans dépôt : téléchargement local',
    quand: 'Le même export, mené à son terme sans configuration de dépôt valide.',
    regarder:
      "Le repli a été ANNONCÉ avant le clic, en ambre sous le compte rendu, et le verdict le confirme ensuite au lieu de l'apprendre.",
    existe: true,
    atteinte: [
      ...ouverture('non-configure'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({ code: 'sans-depot', genre: 'component', avertissements: 0 }),
    ],
  },
  {
    id: 'fichier-sans-tokens',
    titre: 'Fichier sans aucune variable',
    quand:
      "Un fichier Figma qui ne définit aucune variable locale. Le bouton partait quand même, et `handleExportTokens` levait « Aucune variable locale à exporter » APRÈS le clic.",
    regarder:
      "La carte des tokens sans son geste : une phrase à la place du bouton, en couleur de constat et non d'erreur — ce fichier n'a rien de fautif, il n'a simplement rien à exporter.",
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_ABSENTS),
      ...LECTURE_ENTIERE,
      SELECTION_PRETE,
    ],
  },
  {
    id: 'ecran-sans-tokens',
    gestionDesTokens: false,
    titre: 'Gestion des tokens désactivée, écran de travail',
    quand:
      "Le designer a désactivé « Gérer les tokens » dans l'onglet Général. Le sandbox ne lit pas les collections du fichier, et la bascule de mode disparaît.",
    regarder:
      "La barre sans bascule, le mode Composant seul, et le pied qui annonce le repli quand il existe. La hauteur libérée revient à la vue du composant, et rien ne signale l'absence du mode Tokens.",
    existe: true,
    atteinte: [
      ...ouverture('connecte', null, TERMES_GITHUB, false),
      SELECTION_PRETE,
    ],
  },
  {
    id: 'connexion-en-cours',
    titre: 'Connexion en cours',
    quand: "`refreshConfiguration` teste la forge à l'ouverture : la connexion se vérifie le temps du GET.",
    regarder: "La destination du pied dit « Connexion… » avec le nom du dépôt. Le bouton reste grisé : aucune analyse n'a conclu.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'connection', ...etatDeConnexion('verification', { termes: TERMES_GITHUB, nom: DEPOTS_PUBLICS.github.nom }) } },
      SELECTION_PRETE,
    ],
  },
  {
    id: 'config-depot-illisible',
    titre: 'ucm.config.json mal formé',
    quand:
      "Le dépôt se décrit lui-même, mais son fichier n'est pas du JSON valide. `repositoryLayout` lève, et l'export est refusé.",
    regarder:
      'Un blocage TARDIF : il arrive après une analyse complète, alors que la lecture pourrait se faire au test de connexion.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      {
        message: {
          type: 'status',
          state: 'error',
          text: "ucm.config.json du repository n'est pas du JSON valide : impossible de savoir où écrire cet export. Un développeur doit corriger ce fichier.",
        },
      },
    ],
  },
  {
    id: 'export-tokens-reussi',
    titre: 'Export des tokens publié',
    quand:
      'Le mode Tokens ignore la sélection : le Worker construit le contenu du choix affiché, et Publier le rejoue dans le sandbox sur une lecture neuve de Figma. Après la publication, le sandbox renvoie les réglages avant le statut de succès.',
    regarder:
      "Une publication de portée FICHIER menée à son terme SANS sélection : la vue du composant reste sur son état vide, et le libellé de publication a nommé les tokens. Le lien de la pull request reste sous le statut : les réglages rechargés gardent la même destination.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      SELECTION_VIDE,
      CONTENU_CONSTRUIT,
      FORMAT_TOKENS,
      { clic: CLIC_PUBLICATION },
      { message: { type: 'demande', url: URL_PR, libelle: PUBLICATION_GITHUB.lienVers(CHEMIN_TOKENS) } },
      { message: { type: 'settings', settings: REGLAGES } },
      { message: { type: 'status', state: 'success', text: PUBLICATION_GITHUB.creee('Tokens exportés') } },
    ],
  },
  {
    id: 'tokens-points-a-corriger',
    titre: 'Publication des tokens refusée par des points bloquants',
    quand:
      "Le designer publie, le sandbox relit Figma et le contenu porte des points bloquants : il les envoie un à un, puis refuse. Un export complet ne porte pas ces points ; le choix les crée en excluant une collection que d'autres citent.",
    regarder:
      "Chaque point est la carte commune : la tête dit la gravité, la ligne Où nomme les variables, la liste est un encart, puis la conséquence et le geste. Le statut d'échec résume le refus et compte les autres points.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      SELECTION_VIDE,
      CONTENU_CONSTRUIT,
      { clic: CLIC_PUBLICATION },
      diagnostic({
        severite: 'danger',
        famille: 'fichier',
        titre: 'Des variables exportées citent « Brand Tokens », dont des modes ne sont pas exportés :',
        elements: ['Semantic / spacing/chain', 'Semantic / text/weight'],
        impact: 'Leur valeur ne suit plus ces modes : le développeur n’a que celle d’un seul mode.',
        action: 'Dans Figma, liez ces variables à une variable exportée, ou exportez « Brand Tokens » avec tous ses modes, puis relancez l’export.',
      }),
      { message: { type: 'status', state: 'error', text: 'Le fichier de tokens ne part pas. Des variables exportées citent « Brand Tokens », dont des modes ne sont pas exportés : Semantic / spacing/chain, Semantic / text/weight. Leur valeur ne suit plus ces modes : le développeur n’a que celle d’un seul mode. Dans Figma, liez ces variables à une variable exportée, ou exportez « Brand Tokens » avec tous ses modes, puis relancez l’export.' } },
    ],
  },
  {
    id: 'export-annule',
    titre: 'Export annulé',
    quand:
      "La sélection change pendant une analyse du composant. L'annulation est coopérative : elle prend effet à la fin de l'étape en cours.",
    regarder:
      "Le message dit que RIEN n'a été écrit. C'est la seule chose que le designer ait besoin de savoir.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: 'Lecture des composants imbriqués…' } },
      { message: { type: 'status', state: 'error', text: "Export annulé. Rien n'a été écrit." } },
    ],
  },
  {
    id: 'erreur-ui',
    titre: 'Erreur JavaScript dans l’interface',
    quand:
      "Le gestionnaire `window.onerror`. Personne ne l'a jamais regardé, et il écrit dans les deux régions à la fois.",
    regarder:
      "Un message destiné au designer qui expose une trace technique et ne nomme aucun geste — la règle de rédaction ne l'a jamais atteint.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...LECTURE_ENTIERE,
      { erreurUi: "Cannot read properties of undefined (reading 'name')" },
    ],
  },
  {
    id: 'configuration-onglet-general',
    titre: 'Configuration, onglet Général',
    quand: "Clic sur l'engrenage : la configuration s'ouvre sur Général, le dernier onglet consulté ou le premier.",
    regarder:
      "Les deux onglets sous le titre, la description de l'onglet sélectionné, puis l'interrupteur « Gérer les tokens » et son aide. Aucun bouton d'enregistrement : l'interrupteur agit tout de suite.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...LECTURE_ENTIERE,
      { clic: CLIC_REGLAGES },
    ],
  },
  {
    id: 'general-format-tokens',
    titre: 'Configuration, format de tokens lu',
    quand: "Le sandbox a construit le contenu des tokens : il annonce le format qu'il porte. Le designer ouvre ensuite la configuration.",
    regarder:
      "Sous les interrupteurs, la version du schéma puis le format de tokens lu. La carte des tokens ne le répète plus.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      SELECTION_VIDE,
      CONTENU_CONSTRUIT,
      FORMAT_TOKENS,
      { clic: CLIC_REGLAGES },
    ],
  },
  {
    id: 'connexion-jeton-refuse',
    titre: 'Jeton refusé, sur l’écran de travail',
    quand: "GitHub répond 401 au test d'ouverture. Deux autres causes existent — droits manquants (403) et repository introuvable (404) — et se corrigent autrement.",
    regarder: "La destination du pied nomme le dépôt et dit « Jeton refusé » : un clic l'ouvre dans la configuration, où la carte du dépôt en échec se déplie.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      { message: { type: 'connection', ...etatDeConnexion('jeton-refuse', { termes: TERMES_GITHUB, nom: DEPOTS_PUBLICS.github.nom }) } },
      SELECTION_PRETE,
    ],
  },
  {
    id: 'gitlab-connecte',
    forge: 'gitlab',
    titre: 'GitLab connecté, composant sélectionné',
    quand: "Le projet GitLab répond et déclare ses chemins dans `ucm.config.json`.",
    regarder: "L'écran de travail est celui de GitHub, mot pour mot : aucun texte n'y nomme la forge avant la publication.",
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      SELECTION_PRETE,
    ],
  },
  {
    id: 'depots-aucun',
    forge: 'aucune',
    titre: 'Aucun dépôt enregistré, le tiroir ouvert sur le formulaire',
    quand: "Premier lancement : le designer clique la destination du pied, qui dit « Sur ce poste ». Sans dépôt, le tiroir s'ouvre sur le formulaire d'ajout.",
    regarder: "Le tiroir porte le titre du formulaire et la carte d'un dépôt à ajouter, déjà dépliée : aucune liste vide ne s'affiche avant elle.",
    existe: true,
    atteinte: [...ouverture('non-configure'), ...PIED_VISIBLE('aucun-depot'), CLIC_DESTINATION],
  },
  {
    id: 'depots-illisibles',
    forge: 'aucune',
    titre: 'Gestion des dépôts, liste illisible',
    quand: "La liste des dépôts rangée sur ce poste n'a plus la forme que le plugin écrit. Aucun `settings` ne part : l'interface n'a ni liste, ni dépôt actif, ni destination.",
    regarder:
      "Le constat, le geste, et « Réinitialiser la liste » : rien d'autre ne s'affiche dans le tiroir, qui s'ouvre sur la gestion, puisque toute autre écriture commencerait par la lecture qui lève. La pastille de l'écran de travail dit « Réglages illisibles » et mène ici.",
    existe: true,
    atteinte: [
      { message: { type: 'schema-version', version: VERSION_CONTRAT } },
      SELECTION_PRETE,
      { message: { type: 'connection', ...etatDeConnexion('depots-illisibles') } },
      { message: { type: 'depots-illisibles', texte: DEPOTS_ILLISIBLES, geste: GESTE_DEPOTS_ILLISIBLES } },
      ...OUVRIR_TIROIR,
    ],
  },
  {
    id: 'depots-trois-deux-forges',
    forge: 'mixte',
    forgeActive: 'github',
    titre: 'Trois dépôts sur deux forges, repliés',
    quand: "Le mainteneur publie vers un repository GitHub et deux autres dépôts, dont un projet GitLab. Le dépôt GitHub est actif et connecté.",
    regarder:
      "Le tiroir « Gérer les dépôts » : une carte par dépôt, puis « Ajouter un dépôt ». Seul le dépôt actif dit « Connecté » ; les deux autres proposent « Se connecter ».",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      listeDe(['github', 'gitlab', 'recette'], 'github'),
      carteTestee('github', 'connecte', {}, LAYOUT_GITHUB),
      ...OUVRIR_DEPOTS,
    ],
  },
  {
    id: 'depots-nouveau-erreurs',
    forge: 'aucune',
    titre: 'Nouveau dépôt refusé à l’enregistrement',
    quand: "Le designer ajoute un dépôt, colle l'adresse d'un GitLab auto-hébergé, vide la branche et clique « Enregistrer » sans jeton.",
    regarder: "Chaque erreur sous son champ, et la carte reste dépliée. L'erreur d'adresse nomme les deux hôtes acceptés.",
    existe: true,
    atteinte: [
      ...ouverture('non-configure'),
      ...PIED_VISIBLE('aucun-depot'),
      CLIC_DESTINATION,
      { saisie: { dans: `${FORMULAIRE} input[name="repoUrl"]`, valeur: 'https://gitlab.example.com/mon-org/ds' } },
      { saisie: { dans: `${FORMULAIRE} input[name="baseBranch"]`, valeur: '' } },
      { clic: `${FORMULAIRE} .carte-depot-actions .btn-primary` },
    ],
  },
  {
    id: 'depots-doublon',
    titre: 'Un repository déjà dans la liste',
    quand: "Le designer ajoute l'adresse d'un repository déjà enregistré, écrite avec une autre casse. Le sandbox compare les identités en minuscules.",
    regarder: 'Le refus sous le champ adresse, dans les mots de la forge, et la carte nouvelle reste dépliée avec sa saisie.',
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      carteTestee('github', 'connecte', {}, LAYOUT_GITHUB),
      ...OUVRIR_TIROIR,
      CLIC_ACTION_DU_TIROIR(1),
      { saisie: { dans: `${FORMULAIRE} input[name="repoUrl"]`, valeur: 'https://github.com/Mon-Org/Design-System-v3' } },
      { saisie: { dans: `${FORMULAIRE} input[name="jeton"]`, valeur: 'jeton-exemple' } },
      { clic: `${FORMULAIRE} .carte-depot-actions .btn-primary` },
      {
        message: {
          type: 'depot-enregistre', requete: 1, carte: 'nouvelle-1', id: null,
          erreurs: { repoUrl: `Ce ${TERMES_GITHUB.depot} est déjà dans la liste.` },
        },
      },
    ],
  },
  {
    id: 'depots-actif-deplie',
    titre: 'Dépôt actif déplié',
    quand: 'Clic sur le nom du dépôt actif, connecté.',
    regarder:
      "L'adresse se lit sans se modifier, le repository retenu dessous, la branche, l'endroit où vont les exports d'après ucm.config.json, puis le jeton enregistré. « Enregistrer » et « Supprimer » ferment la carte.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      carteTestee('github', 'connecte', {}, LAYOUT_GITHUB),
      ...OUVRIR_DEPOTS,
      { clic: `${carte(1)} .carte-depot-nom` },
    ],
  },
  {
    id: 'depots-actif-jeton-refuse',
    titre: 'Dépôt actif en échec, carte dépliée',
    quand: "GitHub refuse le jeton du dépôt actif. Le designer ouvre la destination du pied, choisit « Gérer les dépôts », puis déplie la carte du dépôt.",
    regarder: "La carte dépliée : « Jeton refusé » en rouge à la place de « Connecté », et le geste en tête de la carte, au-dessus du champ qu'il désigne. L'arrivée directe depuis le pied de publication vient avec le lot 3.4.",
    existe: true,
    atteinte: [
      ...ouverture('jeton-refuse'),
      carteTestee('github', 'jeton-refuse', { statut: 401 }),
      ...OUVRIR_DEPOTS,
      { clic: `${carte(1)} .carte-depot-nom` },
    ],
  },
  {
    id: 'gitlab-depots-actif-introuvable',
    forge: 'gitlab',
    titre: 'Projet GitLab introuvable, carte dépliée',
    quand: 'GitLab répond 404 : adresse fautive, ou projet privé auquel le jeton n’a pas accès.',
    regarder: "Le geste dit que le projet peut être privé, et qu'une adresse fausse se corrige en supprimant ce dépôt puis en ajoutant la bonne : l'adresse ne se modifie plus.",
    existe: true,
    atteinte: [
      ...ouverture('depot-introuvable', TOKENS_PRESENTS, TERMES_GITLAB),
      carteTestee('gitlab', 'depot-introuvable', { statut: 404 }),
      ...OUVRIR_DEPOTS,
      { clic: `${carte(1)} .carte-depot-nom` },
    ],
  },
  {
    id: 'depots-actif-branche-introuvable',
    titre: 'Branche de base introuvable, carte dépliée',
    quand: 'Le dépôt répond, mais la branche de base écrite dans la configuration n’existe pas : « master » au lieu de « main ».',
    regarder: "La pastille et la carte nomment la branche fautive, sans accuser l'adresse du dépôt. Le geste renvoie à la branche de base de la configuration.",
    existe: true,
    atteinte: [
      ...ouverture('branche-introuvable', TOKENS_PRESENTS, TERMES_GITHUB, true, { branche: 'master' }),
      carteTestee('github', 'branche-introuvable', { statut: 404, branche: 'master' }),
      ...OUVRIR_DEPOTS,
      { clic: `${carte(1)} .carte-depot-nom` },
    ],
  },
  {
    id: 'depots-suppression-confirmation',
    titre: 'Suppression d’un dépôt, second clic attendu',
    quand: 'Premier clic sur « Supprimer » dans la carte dépliée du dépôt actif.',
    regarder: "Le même bouton demande la confirmation, sans boîte de dialogue. Le second clic retire le dépôt entier, jeton compris.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      carteTestee('github', 'connecte', {}, LAYOUT_GITHUB),
      ...OUVRIR_DEPOTS,
      { clic: `${carte(1)} .carte-depot-nom` },
      { clic: `${carte(1)} .carte-depot-actions .btn-secondary` },
    ],
  },
  {
    id: 'depots-aucun-actif',
    forge: 'aucune',
    titre: 'Des dépôts enregistrés, aucun actif',
    quand: 'Le designer a supprimé le dépôt actif : les autres restent, et aucun ne devient actif à sa place.',
    regarder: "Chaque carte propose « Se connecter », et aucune ne dit « Connecté ». Sur l'écran de travail, la destination du pied dit que l'export sera téléchargé.",
    existe: true,
    atteinte: [
      ...ouverture('non-configure'),
      listeDe(['github', 'recette'], null),
      { message: { type: 'connection', ...etatDeConnexion('non-configure', { repli: 'aucun-actif' }) } },
      depot(null, 'aucun-actif'),
      ...PIED_VISIBLE('aucun-actif'),
      CLIC_DESTINATION,
      CLIC_ACTION_DU_TIROIR(2),
    ],
  },
  {
    id: 'general-export-local-active',
    titre: 'Configuration, export local activé',
    quand: "Le designer active « Activer l'export local » dans l'onglet Général. Le réglage reste mémorisé à la réouverture du plugin.",
    regarder:
      "Les deux interrupteurs l'un sous l'autre, chacun avec son aide. « Activer l'export local » est activé, et son libellé ne change pas avec l'état.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...exportLocal(['github'], 'github'),
      // La destination change : le sandbox relit les variables, et la carte des tokens attend de nouveau sa première lecture entière.
      ...ouverture('connecte').slice(-2),
      ...LECTURE_ENTIERE,
      { clic: CLIC_REGLAGES },
    ],
  },
  {
    id: 'depots-export-local',
    forge: 'mixte',
    forgeActive: 'github',
    titre: 'Gestion des dépôts en export local',
    quand: "L'export local est activé, et trois dépôts sont enregistrés. Le dernier dépôt actif reste enregistré pour le rebranchement.",
    regarder:
      "Aucune carte n'est connectée : chacune propose « Se connecter », y compris le dernier dépôt actif. La destination du pied reste « Sur ce poste ».",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...exportLocal(['github', 'gitlab', 'recette'], 'github'),
      ...PIED_VISIBLE('debranche', destinationDe('local')),
      CLIC_DESTINATION,
      CLIC_ACTION_DU_TIROIR(2),
    ],
  },
  {
    id: 'travail-export-local',
    titre: 'Écran de travail en export local',
    quand: "L'export local est activé : aucun test ne part vers la forge à l'ouverture. La destination du pied porte le nom du fichier.",
    regarder: "La destination est le nom du fichier, sans ligne de raison : l'export local est un choix du designer. Le bouton dira « Télécharger » dès que l'analyse a conclu.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...exportLocal(['github'], 'github'),
      SELECTION_PRETE,
    ],
  },
  {
    id: 'export-local-termine',
    titre: 'Export local : contrat téléchargé',
    quand: "Le designer analyse le composant en export local, puis clique « Télécharger le contrat ».",
    regarder:
      "Le verdict dit que le contrat sera téléchargé, sans parler d'immobilité ni de collision : aucune demande de fusion n'est préparée. Le compte rendu confirme le téléchargement.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      ...exportLocal(['github'], 'github'),
      SELECTION_PRETE,
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse, destination: destinationDe('local') } },
      { message: { ...verdict({ code: 'sans-depot', genre: 'component', avertissements: 0, repli: 'debranche' }).message, destination: destinationDe('local') } },
      { clic: CLIC_PUBLICATION },
      { message: { type: 'log', text: TEXTES_DE_REPLI.debranche.journal, destination: destinationDe('local') } },
      { message: { type: 'download', filename: 'Button.contract.json', content: '{"contractVersion":"13.0"}', destination: destinationDe('local') } },
      { message: { type: 'status', state: 'success', text: 'Contrat généré. Téléchargement terminé.', destination: destinationDe('local') } },
    ],
  },
  {
    id: 'destination-changee',
    forge: 'mixte',
    forgeActive: 'gitlab',
    titre: 'La destination a changé depuis l’analyse',
    quand:
      "Le composant est analysé pour le repository GitHub, puis une autre fenêtre du plugin active le projet GitLab. Le designer clique « Publier le composant ».",
    regarder: "Les cartes se sont vidées au changement de destination, et le refus dit le fait, sans supposer sa cause : il nomme le dépôt actif et demande une nouvelle analyse.",
    existe: true,
    atteinte: [
      ...ouverture('connecte'),
      SELECTION_PRETE,
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse, destination: destinationDe('github') } },
      { message: { ...verdict({ code: 'a-publier', genre: 'component', chemin: CHEMIN, source: SOURCE_CONFIG, avertissements: 0 }).message, destination: destinationDe('github') } },
      { clic: CLIC_PUBLICATION },
      listeDe(['github', 'gitlab'], 'gitlab'),
      { message: { type: 'connection', ...etatDeConnexion('connecte', { termes: TERMES_GITLAB, nom: DEPOTS_PUBLICS.gitlab.nom }) } },
      {
        message: {
          type: 'status',
          state: 'error',
          text: refusDeDestinationChangee({ nom: DEPOTS_PUBLICS.gitlab.nom }),
          destination: destinationDe('gitlab'),
        },
      },
    ],
  },
  {
    id: 'gitlab-pret-a-publier',
    forge: 'gitlab',
    titre: 'Prêt à publier sur GitLab',
    quand: "L'analyse est finie, le projet GitLab est lu, et le contenu diffère de la branche de base.",
    regarder: 'Le verdict nomme le chemin et le fichier qui l’a décidé, sans nommer la forge.',
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({ code: 'a-publier', genre: 'component', chemin: 'guidelines/components/Button/Button.contract.json',
        nom: DEPOTS_PUBLICS.gitlab.nom, source: SOURCE_CONFIG, avertissements: 0 }),
    ],
  },
  {
    id: 'gitlab-composant-avant-les-tokens',
    forge: 'gitlab',
    titre: 'Composant analysé avant la fusion des tokens',
    quand: "L'analyse est finie, et le projet GitLab n'a de tokens ni sur la branche de base ni dans une merge request ouverte.",
    regarder: 'Le verdict propose toujours la publication, et dit de faire fusionner les tokens d’abord, en nommant la merge request.',
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({
        code: 'a-publier',
        genre: 'component',
        chemin: 'guidelines/components/Button/Button.contract.json',
        nom: DEPOTS_PUBLICS.gitlab.nom,
        source: SOURCE_CONFIG,
        avertissements: 0,
        tokens: 'absents',
        demande: TERMES_GITLAB.demande,
      }),
    ],
  },
  {
    id: 'gitlab-composant-sans-consigne-tokens',
    forge: 'gitlab',
    gestionDesTokens: false,
    titre: 'Composant analysé, gestion des tokens désactivée',
    quand: "L'équipe publie ses contrats sans tokens : l'analyse ne lit pas l'état des tokens du projet GitLab.",
    regarder: 'Le verdict propose la publication sans aucune consigne sur les tokens, et la barre n’a pas de bascule.',
    existe: true,
    atteinte: [
      ...ouverture('connecte', null, TERMES_GITLAB, false),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({
        code: 'a-publier',
        genre: 'component',
        chemin: 'guidelines/components/Button/Button.contract.json',
        nom: DEPOTS_PUBLICS.gitlab.nom,
        source: SOURCE_CONFIG,
        avertissements: 0,
        tokens: null,
        demande: TERMES_GITLAB.demande,
      }),
    ],
  },
  {
    id: 'pastille-nom-long',
    forge: 'gitlab',
    titre: 'Destination d’un projet au nom long, sans séparateur',
    quand:
      "Le projet GitLab actif vit sous deux sous-groupes, et le dernier segment de son adresse est un seul mot de plus de quarante caractères.",
    regarder: "La destination du pied passe à la ligne sans déborder, et le bouton garde sa place à droite.",
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      { message: { type: 'connection', ...etatDeConnexion('connecte', { termes: TERMES_GITLAB, nom: 'designsystemtokensdelamarqueprincipaleexports' }) } },
      SELECTION_PRETE,
    ],
  },
  {
    id: 'gitlab-merge-request-creee',
    forge: 'gitlab',
    titre: 'Merge request créée',
    quand: 'La publication a abouti : commit sur une branche d’export, puis merge request. Le sandbox renvoie les réglages avant le statut de succès.',
    regarder: 'Le lien et le statut nomment la merge request. Le lien reste affiché après les réglages rechargés, qui gardent la même destination.',
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      { message: { type: 'phase', texte: PUBLICATION_GITLAB.enCours } },
      { message: { type: 'demande', url: URL_MR, libelle: PUBLICATION_GITLAB.lienVers('guidelines/components/Button/Button.contract.json') } },
      { message: { type: 'settings', settings: REGLAGES_GITLAB } },
      { message: { type: 'status', state: 'success', text: PUBLICATION_GITLAB.creee('Contrat généré') } },
    ],
  },
  {
    id: 'gitlab-echec-publication',
    forge: 'gitlab',
    titre: 'Échec de la publication sur GitLab',
    quand: "GitLab refuse le commit en 400 : une branche d'export du même nom existe déjà.",
    regarder: 'Le verdict donne le geste de GitLab, et le fichier est téléchargé.',
    existe: true,
    atteinte: [
      ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      {
        message: {
          type: 'log',
          text: PUBLICATION_GITLAB.echecDansLeJournal("GitLab a répondu 400 : A branch called 'ucm-exporter/export-component-20260916-110000' already exists."),
        },
      },
      { message: { type: 'download', filename: 'Button.contract.json', content: '{"contractVersion":"13.0"}' } },
      { message: { type: 'status', state: 'error', text: PUBLICATION_GITLAB.echec } },
      {
        message: {
          type: 'verdict',
          code: 'a-publier',
          texte: `Échec de la publication. ${gesteApresEchecDePublication(400, TERMES_GITLAB, "GitLab a répondu 400 : A branch called 'ucm-exporter/export-component-20260916-110000' already exists.")}`,
          action: 'Réessayer la publication',
          etat: 'error',
        },
      },
    ],
  },
  {
    id: 'pied-pret',
    titre: 'Pied de publication, prêt',
    quand: "L'analyse du composant est finie et le contenu diffère de la branche de base.",
    regarder: "Le pied reste en bas : le fichier qui part, la destination qui ouvre la configuration, et un seul bouton principal. La vue du composant ne porte aucun bouton de publication.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      PIED_A_PUBLIER,
    ],
  },
  {
    id: 'pied-sans-sceau',
    titre: 'Pied de publication, composant sans sceau valide',
    quand: "Le fichier est en structure UCM et le sceau d'UCM Architect manque, ne couvre plus le contenu ou ne correspond plus aux ignorés.",
    regarder: "La raison renvoie vers UCM Architect à la place du fichier, et le bouton est grisé. Le refus au départ de Publier reste celui du plugin : ce pied informe d'avance.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      { message: { type: 'sceau', jugement: 'non-valide' } },
      PIED_A_PUBLIER,
    ],
  },
  {
    id: 'pied-sceau-valide',
    titre: 'Pied de publication, sceau valide',
    quand: "Le fichier est en structure UCM et le sceau couvre le contenu qui part.",
    regarder: "Le pied est le même que sans sceau : le fichier, la destination et le bouton prêt. Le sceau valide n'ajoute aucune ligne.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      { message: { type: 'sceau', jugement: 'valide' } },
      PIED_A_PUBLIER,
    ],
  },
  {
    id: 'pied-declaration-illisible',
    titre: 'Pied de publication, déclaration du fichier illisible',
    quand: "La déclaration d'architecture du fichier est illisible ou d'une version plus récente que ce plugin.",
    regarder: "La raison dit que le fichier n'est pas lisible par cette version du plugin et renvoie vers UCM Architect, sans parler de sceau. Le bouton est grisé.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      { message: { type: 'sceau', jugement: 'declaration-illisible' } },
      PIED_A_PUBLIER,
    ],
  },
  {
    id: 'pied-fichier-libre',
    titre: 'Pied de publication, fichier libre',
    quand: "Le fichier est déclaré en structure libre, ou n'a pas de déclaration : le sandbox n'envoie aucun jugement.",
    regarder: "Le pied est prêt, sans état « sans sceau » ni renvoi vers UCM Architect. C'est l'état « prêt » ci-dessus, pris pour ce cas.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      PIED_A_PUBLIER,
    ],
  },
  {
    id: 'pied-en-cours',
    titre: 'Pied de publication, publication en cours',
    quand: "Le designer clique Publier dans le pied.",
    regarder: "Le bouton se grise et dit « Publication… ». La destination et le fichier restent lisibles.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      PIED_A_PUBLIER,
      { clic: CLIC_PUBLICATION },
      { message: { type: 'phase', texte: PUBLICATION_GITHUB.enCours } },
    ],
  },
  {
    id: 'pied-rien-a-publier',
    titre: 'Pied de publication, rien à publier',
    quand: "Le contenu est identique à celui du dépôt.",
    regarder: "La raison remplace le fichier, et le bouton est grisé.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      verdict({ code: 'identique', genre: 'component', ou: 'la branche de base', avertissements: 0 }),
    ],
  },
  {
    id: 'pied-resultat',
    titre: 'Pied de publication, résultat',
    quand: "La pull request est créée.",
    regarder: "La ligne verte remplace le fichier, et le bouton secondaire « Ouvrir » porte le signe d'un lien qui sort du plugin.",
    existe: true,
    atteinte: [
      ...PIED_ANALYSE,
      PIED_A_PUBLIER,
      { clic: CLIC_PUBLICATION },
      { message: { type: 'phase', texte: PUBLICATION_GITHUB.enCours } },
      { message: { type: 'demande', url: URL_PR, libelle: PUBLICATION_GITHUB.lienVers(CHEMIN) } },
      { message: { type: 'status', state: 'success', text: PUBLICATION_GITHUB.creee('Contrat généré') } },
    ],
  },
  {
    id: 'pied-repli-sans-depot',
    forge: 'aucune',
    titre: 'Pied de publication, export local par repli',
    quand: "Aucun dépôt n'est enregistré : l'export est téléchargé sur le poste.",
    regarder: "La destination est le nom du fichier, la raison du repli la suit, et le bouton dit « Télécharger le contrat ».",
    existe: true,
    atteinte: [
      ...ouverture('non-configure'),
      { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
      SELECTION_PRETE,
      verdict({ code: 'sans-depot', genre: 'component', avertissements: 0, repli: 'aucun-depot' }),
    ],
  },
  {
    id: 'pied-alerte-choix',
    titre: 'Pied de publication, choix à vérifier',
    quand: "Le choix est « tout coché » alors que la dernière publication écarte un élément du fichier (M2).",
    regarder: null,
    existe: false,
    attendu: '5.5',
  },
  {
    id: 'pied-aucune-collection',
    titre: 'Pied de publication, aucune collection cochée',
    quand: "Le designer a décoché toutes les collections.",
    regarder: null,
    existe: false,
    attendu: '5.5',
  },
  {
    id: 'pied-choix-non-lu',
    titre: 'Pied de publication, choix non lu',
    quand: "Le poste n'a pas de choix et le dépôt n'est pas lu : publier ferait partir tout coché sans l'alerte de M2.",
    regarder: null,
    existe: false,
    attendu: '5.4',
  },
];

/**
 * Le sandbox joint à chaque résultat d'opération la destination qu'elle a lue
 * et son numéro. Une analyse automatique ou un clic sur une commande avance
 * ce numéro dans la galerie. La destination suit la forge de l'état.
 *
 * La création des règles ne lit aucun dépôt et ne publie rien : ses messages
 * portent leur numéro d'opération et aucune destination.
 */
/** Les huit écrans des sections 2 à 4 de la maquette du composant (P23, 4.6). */
const CONTROLES_COMPOSANT = [
  { cle: 'sceau', etat: 'tenu' }, { cle: 'variables', etat: 'tenu' }, { cle: 'tokens', etat: 'tenu' },
];
const resumeComposant = (controles = CONTROLES_COMPOSANT, local = false) => ({ message: {
  type: 'resume-composant', filename: 'Button.contract.json', chemin: local ? 'Button.contract.json' : CHEMIN,
  ...(local ? {} : { depot: 'design-system-v3' }),
  variants: 24, tokens: 12, pieces: 1, controles,
} });
const debutComposant = (controles = CONTROLES_COMPOSANT) => [...PIED_ANALYSE, resumeComposant(controles), PIED_A_PUBLIER];
const ecranComposant = (id, titre, atteinte, regarder) => ({ id, titre, quand: titre, regarder, existe: true, atteinte });
ETATS.push(
  ecranComposant('composant-b-pret', 'Composant prêt vers le dépôt', debutComposant(), 'Maquette b-pret. Carte, constat tenu et trois bandes tenues.'),
  ecranComposant('composant-b-local', 'Composant libre en export local', [
    ...ouverture('non-configure'), SELECTION_PRETE,
    { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
    resumeComposant([], true), verdict({ code: 'sans-depot', genre: 'component', repli: 'debranche', avertissements: 0 }),
  ], 'Maquette b-local. Carte et constat tenu, aucune bande.'),
  ecranComposant('composant-c-refus', 'Variables absentes du dépôt', [
    ...debutComposant([CONTROLES_COMPOSANT[0], { cle: 'variables', etat: 'bloquant', chemins: ['color/surface/default', 'spacing/200'], texte: `${TEXTES.composant.variablesAbsentes(2)} ${TEXTES.composant.corrigerVariables}` }, CONTROLES_COMPOSANT[2]]),
  ], 'Maquette c-refus. Bande bloquante ouverte, deux bandes tenues et pied grisé.'),
  ecranComposant('composant-c-consigne', 'Tokens en attente de fusion', debutComposant([
    CONTROLES_COMPOSANT[0], CONTROLES_COMPOSANT[1], { cle: 'tokens', etat: 'verifier', titre: TEXTES.tokens.nonFusionnes, texte: TEXTES.tokens.fusionnerTokens },
  ]), 'Maquette c-consigne. Constat tenu et consigne ouverte.'),
  ecranComposant('composant-s1', 'Merge request ouverte dans le corps', [
    ...ouverture('connecte', TOKENS_PRESENTS, TERMES_GITLAB), SELECTION_PRETE,
    { message: { type: 'status', state: 'loading', composantId: COMPOSANT, text: TEXTES.composant.analyse } },
    resumeComposant(), verdict({ code: 'a-publier', genre: 'component', chemin: CHEMIN, source: SOURCE_CONFIG, avertissements: 0, demande: 'merge request' }),
    { clic: CLIC_PUBLICATION },
    { message: { type: 'demande', url: URL_MR, libelle: PUBLICATION_GITLAB.lienVers(CHEMIN) } },
    { message: { type: 'status', state: 'success', text: 'Merge request ouverte.' } },
  ], 'Maquette s1. Carte, résultat avec lien et pied Publié.'),
  ecranComposant('composant-s-echec', 'Publication refusée avec téléchargement de secours', [
    ...debutComposant(), { clic: CLIC_PUBLICATION },
    { message: { type: 'download', filename: 'Button.contract.json', content: '{}' } },
    { message: { type: 'status', state: 'error', text: TEXTES.composant.echecPublication } },
    { message: { type: 'echec-publication', cause: 'Le jeton GitHub n’a pas le droit d’écrire dans design-system-v3.', geste: 'Dans GitHub, donnez-lui l’écriture sur Contents et sur Pull requests.', forge: 'GitHub', reponse: '403 : Resource not accessible by personal access token.' } },
    { message: { type: 'verdict', code: 'a-publier', etat: 'error', texte: 'Réessayez après avoir corrigé les droits.', action: 'Réessayer' } },
  ], 'Maquette s-echec. Cause, geste, configuration, réponse repliée et reprise du téléchargement.'),
  ecranComposant('composant-s-cours', 'Publication et étapes reçues', [
    ...debutComposant(), { clic: CLIC_PUBLICATION },
    { message: { type: 'phase', texte: TEXTES.tokens.lectureDepot('design-system-v3') } },
    { message: { type: 'phase', texte: TEXTES.tokens.ecritureFichier('Button.contract.json') } },
  ], 'Maquette s-cours. Carte, jauge et étapes avec la dernière en cours.'),
  ecranComposant('composant-s-identique', 'Composant déjà publié', [
    ...debutComposant(), verdict({ code: 'identique', genre: 'component', ou: 'la branche main', avertissements: 0 }),
  ], 'Maquette s-identique. Information dans le corps, contrôles et pied grisé.'),
);
ETATS.find((etat) => etat.id === 'composant-s1').forge = 'gitlab';
ETATS.find((etat) => etat.id === 'composant-b-local').forge = 'aucune';
ETATS.push(ecranComposant('composant-calque-apres-analyse', 'Calque sélectionné après une analyse', [
  ...debutComposant(), cible([{ type: 'FRAME', name: 'Icon slot' }]),
], 'Maquette du mode Tokens, section 4, repère 4. La carte du composant analysé, ses bandes et le pied restent affichés : un clic sur un calque ne les remplace pas.'));

const choixInitialDesCollections = rapprocherLeChoix(COLLECTIONS_PRESENTES, null);
const collectionEcartee = cocherUneCollection(choixInitialDesCollections, 'c1', false);
const dossierEcarte = cocherUnDossier(choixInitialDesCollections, 'c2', 'espacement', false);
const aucuneCollection = choixInitialDesCollections.collections.reduce((etat, c) => cocherUneCollection(etat, c.id, false), choixInitialDesCollections);
const collectionsAvecConstat = { ...COLLECTIONS_PRESENTES, constats: [{
  genre: 'alias-sans-cible', cibleId: 'absent', bloquant: true,
  variables: [{ id: 'v2', nom: 'espacement/cran-2', collectionId: 'c2', collectionNom: 'theme' }],
}] };
/** Une library citée par le fichier : 62 variables atteintes, un nom que `teamLibrary` rend (M5). */
const COLLECTIONS_AVEC_LIBRARY = {
  ...COLLECTIONS_PRESENTES,
  libraries: [{ key: 'socle-key', nom: 'Socle', nomDeLibrary: 'Fondations inventées', modes: [{ modeId: 'm', name: 'Mode 1' }], nombreDeVariables: 62 }],
};
const COLLECTIONS_EN_CONFLIT = {
  ...COLLECTIONS_AVEC_LIBRARY,
  libraries: [{ ...COLLECTIONS_AVEC_LIBRARY.libraries[0], nom: 'brands' }],
};
const choixAvecLibrary = rapprocherLeChoix(COLLECTIONS_AVEC_LIBRARY, null);
const libraryCochee = cocherUneLibrary(choixAvecLibrary, 'socle-key', true);
const nouvelleCollection = { ...choixAvecLibrary, apparues: { collections: [choixAvecLibrary.collections.at(-1).nom], libraries: ['Socle'] } };
const choixEnConflit = cocherUneLibrary(rapprocherLeChoix(COLLECTIONS_EN_CONFLIT, null), 'socle-key', true);
const vueDuChoix = (partiel) => ({ message: { type: 'vue-du-choix', vue: { libraries: [{ key: 'socle-key', nombreDeVariables: 62 }], conflits: [], blocages: [], ...partiel } } });
const VUE_EN_CONFLIT = vueDuChoix({ conflits: [{ genre: 'prefixe-partage', cibleId: 'brands', porteurs: [
  { sorte: 'collection', id: 'c1', nom: 'brands' }, { sorte: 'library', id: 'socle-key', nom: 'brands' },
] }] });
const VUE_ILLISIBLE = vueDuChoix({ blocages: [{ genre: 'variable-de-library-illisible', cibleId: 'VariableID:disparue-key/9', bloquant: true, variables: [
  { id: 'v2', nom: 'espacement/cran-2', collectionId: 'c2', collectionNom: 'theme' },
] }] });
const collectionsDepliees = {
  ...COLLECTIONS_PRESENTES,
  collections: COLLECTIONS_PRESENTES.collections.map(c => c.id !== 'c2' ? c : {
    ...c,
    dossiers: [
      { segment: 'texte', nom: 'Texte', nombreDeVariables: 12, nombreDeVariablesQuiCitent: 7 },
      { segment: 'fond', nom: 'Fond', nombreDeVariables: c.nombreDeVariables - 12, nombreDeVariablesQuiCitent: 0 },
    ],
    extensions: [{ id: 'marque', nom: 'Marque', parentId: 'c2', descendantes: [
      { id: 'filiale', nom: 'Filiale', parentId: 'marque', descendantes: [] },
    ] }],
  }),
};
const choixDeplie = rapprocherLeChoix(collectionsDepliees, null);
const dossierCiteEcarte = cocherUnDossier(choixDeplie, 'c2', 'texte', false);
const CLIC_BANDE_DES_CHANGEMENTS = '.chg-section .bande-element';

/** Les styles inventés des tests passent par la lecture et la construction du mode Tokens. */
function lectureDesStyles() {
  const c = collection('mesures', 'Mesures', ['Clair', 'Sombre']);
  const variables = [];
  const lier = (id, valeur, type = 'FLOAT') => {
    variables.push(variable(c, id, id, type, [valeur, valeur]));
    return alias(id);
  };
  const source = stylesLocaux();
  const texte = { ...source.textStyles[0], name: 'Écrans/Corps', description: '',
    fontName: { family: 'Orbe', style: 'Regular' }, fontSize: 20,
    lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textDecoration: 'NONE', leadingTrim: 'NONE', paragraphIndent: 0, paragraphSpacing: 0,
    boundVariables: { fontFamily: lier('famille', 'Orbe', 'STRING'), fontWeight: lier('fontWeight', 400),
      fontSize: lier('taille', 20), lineHeight: lier('interligne', 150), letterSpacing: lier('espacement', 0) },
  };
  const couleur = lier('couleur', { r: 0.2, g: 0.3, b: 0.5, a: 1 }, 'COLOR');
  const effet = { ...source.effectStyles[0], name: 'Halo', description: '', boundVariables: {},
    effects: [{ ...source.effectStyles[0].effects[0], boundVariables: { color: couleur,
      offsetX: lier('horizontal', 1), offsetY: lier('vertical', 2), radius: lier('flou', 4), spread: lier('etalement', 3) } }],
  };
  const peinture = { ...source.paintStyles[0], name: 'Aurore', description: '', boundVariables: {},
    paints: [{ ...source.paintStyles[0].paints[0], opacity: 1,
      gradientStops: source.paintStyles[0].paints[0].gradientStops.map(arret => ({ ...arret, boundVariables: { color: couleur } })),
    }],
  };
  return lectureDuFichier({ collections: [c], variables,
    textStyles: [texte, { ...texte, id: 'legende', key: 'cle-legende', name: 'Légende' }],
    effectStyles: [effet], paintStyles: [peinture] });
}
const lectureStyles = lectureDesStyles();
const lectureAuto = lectureDesStyles();
lectureAuto.stylesDeTexte[0].lineHeight = { unit: 'AUTO' };
const lectureLibre = lectureDesStyles();
delete lectureLibre.stylesDeTexte[0].boundVariables.fontSize;
const lectureUcm = { ...lectureLibre, structure: 'ucm' };
const releveStyles = releverLesCollections(lectureStyles);
const choixStyles = rapprocherLeChoix(releveStyles, null);
const choixStylesSansCollection = cocherUneCollection(choixStyles, 'mesures', false);
const contenuDesStyles = (lecture, choix = choixStyles) => ({ message: {
  type: 'contenu-construit', ...construireLeContenu(lecture, choix, { etat: 'local' }),
} });
const vuesDesStyles = (lecture, choix = choixStyles) => [
  { message: { type: 'vue-du-choix', vue: calculerVueDuChoix(lecture, choix) } }, contenuDesStyles(lecture, choix),
];
const avantStyles = JSON.parse(contenuDesStyles(lectureStyles).message.contenu);
const apresStyles = JSON.parse(JSON.stringify(avantStyles));
// La taille littérale et le premier dégradé montrent les deux natures de changement de la maquette.
avantStyles.styles.typography['écrans'].corps.$value.fontSize = { value: 18, unit: 'px' };
apresStyles.styles.typography['écrans'].corps.$value.fontSize = { value: 20, unit: 'px' };
delete avantStyles.styles.gradient.aurore;
const ECRANS_DES_STYLES = [
  ['tokens-styles-cartes', 'Styles cochés avec dossiers et Sans dossier', choixStyles, lectureStyles,
    vuesDesStyles(lectureStyles), 'CS1 et CS3. Variables puis Styles, trois signes et les cases cochées. Textes arrive ouvert.'],
  ['tokens-styles-collection-ecartee', 'Collection décochée reçue par les styles', choixStylesSansCollection, lectureStyles,
    vuesDesStyles(lectureStyles, choixStylesSansCollection), 'CS2. La tête de Textes nomme Mesures, non publiée.'],
  ['tokens-styles-interligne-auto', 'Interligne Auto dans la carte Textes', choixStyles, lectureAuto,
    vuesDesStyles(lectureAuto), 'Le constat Auto ouvre Textes et le pied porte son étiquette bloquante.'],
  ['tokens-styles-valeurs-en-dur-libre', 'Taille en dur en structure libre', choixStyles, lectureLibre,
    vuesDesStyles(lectureLibre), 'La mention À vérifier laisse la publication disponible.'],
  ['tokens-styles-valeurs-en-dur-ucm', 'Taille en dur en structure UCM', choixStyles, lectureUcm,
    vuesDesStyles(lectureUcm), 'Le constat dans Textes bloque la publication.'],
  ['tokens-styles-calcul-en-cours', 'Calcul après une case de dossier de styles', choixStyles, lectureStyles, [
    { message: { type: 'lecture-tokens', generation: 1, instantane: serialiserLInstantane(lectureStyles), depot: { etat: 'local' },
      envoi: null, choix: null, source: 'defaut', nonLu: false, publication: null } },
    { message: { type: 'reponse-tokens-repli', reponse: { type: 'lue', demande: 1, generation: 1, releve: releveStyles, etat: choixStyles } } },
    { message: { type: 'reponse-tokens-repli', reponse: { type: 'vue', demande: 2, generation: 1, vue: calculerVueDuChoix(lectureStyles, choixStyles) } } },
    { message: { type: 'reponse-tokens-repli', reponse: { type: 'contenu', demande: 3, generation: 1,
      construit: contenuDesStyles(lectureStyles).message, changements: changementsDe({ source: 'aucune' }).message.changements } } },
    { clic: '.tokens-collections input[aria-label="Textes, Écrans"]' },
  ], 'La case Écrans est décochée et le pied attend le contenu suivant. La galerie retient la réponse du calcul.'],
  ['tokens-styles-changements', 'Champ de style modifié et style nouveau', choixStyles, lectureStyles, [
    ...vuesDesStyles(lectureStyles), changementsDe({ entrees: comparerLesTokens(aplatirLesTokens(avantStyles), aplatirLesTokens(apresStyles)) }),
    { clic: CLIC_BANDE_DES_CHANGEMENTS },
  ], 'La feuille nomme la taille de Corps, 18 px puis 20 px, et le dégradé Aurore nouveau.'],
];
/**
 * Les fichiers pour le code (P52, 4.3) : le réglage du plugin, puis les fichiers que le contenu construit en tire. Les noms, les comptes
 * et le dossier sont inventés ; la galerie ne lit aucun fichier d'un client. Un fichier modifié porte son compte de lignes, un fichier
 * retiré n'a plus de variable.
 */
const REGLAGE_DU_PLUGIN_DE_GALERIE = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' };
const SORTIE_DE_GALERIE = { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' };
const FICHIERS_DE_GALERIE = [['color', 86], ['dimension', 31], ['number', 6], ['typography', 5]];
const sortiesDeGalerie = ({ etats = {}, retrait = null, provenance = 'plugin', reglage = REGLAGE_DU_PLUGIN_DE_GALERIE, eteint = false } = {}) => ({
  provenance,
  reglagePlugin: reglage,
  reglages: eteint ? [] : [SORTIE_DE_GALERIE],
  tokens: { chemin: '.ucm/tokens.json', nombre: eteint ? 0 : 128 },
  fichiers: eteint ? [] : [
    ...FICHIERS_DE_GALERIE.map(([type, nombre]) => ({
      chemin: `src/tokens/${type}.ts`, etat: etats[type]?.etat ?? 'inchange', changements: etats[type]?.changements ?? 0, nombre, type,
    })),
    ...(retrait ? [{ chemin: `src/tokens/${retrait}.ts`, etat: 'retrait', changements: 4, nombre: 0, type: null }] : []),
  ],
});
const contenuAvecSorties = (sorties, reste = {}) => ({ message: { ...CONTENU_CONSTRUIT.message, sorties, ...reste } });
/** Le constat à vérifier que le kit refuse à un token qui sort de l'espace sRGB, rangé par le sandbox dans sa collection : il ne bloque pas Publier. */
const REFUS_DE_GALERIE = sortiesDuContenu(
  JSON.stringify({ theme: { bouton: { fond: { $type: 'color', $value: { colorSpace: 'display-p3', components: [0.1, 0.2, 0.3], alpha: 1 } } } } }),
  { reglages: [SORTIE_DE_GALERIE], existants: [], champsInvalides: [] }, undefined, () => COLLECTIONS_AVEC_LIBRARY.collections,
).refus.map(({ famille, titre, elements, impact, action }) => ({ famille, titre, elements, impact, action }));
const DEPLIER_LES_FICHIERS = { clic: '.carte-fichiers .tete-bouton' };
const SORTIES_DU_PLUGIN = (reglage, champsInvalides = []) => ({ message: { type: 'sorties-du-plugin', depot: DEPOTS_PUBLICS.github.id, reglage, champsInvalides } });
const FICHIERS_MODIFIES = sortiesDeGalerie({ etats: { color: { etat: 'modifie', changements: 6 }, dimension: { etat: 'modifie', changements: 2 } }, retrait: 'gradient' });
const CONNEXION_EN_VERIFICATION = { message: { type: 'connection', ...etatDeConnexion('verification', { termes: TERMES_GITHUB, nom: DEPOTS_PUBLICS.github.nom }) } };
const ecransDesCollections = [
  ...ECRANS_DES_STYLES.map(([id, titre, choix, lecture, vues]) => [id, titre, choix, {}, releverLesCollections(lecture), vues]),
  ['tokens-collection-depliee', 'Collection dépliée', choixDeplie, {}, collectionsDepliees],
  ['tokens-dossier-cite', 'Dossier écarté cité par sept variables', dossierCiteEcarte, {}, collectionsDepliees],
  ['tokens-axe-declare', 'Collection utilisée par le dépôt, cases verrouillées', dossierCiteEcarte, {}, collectionsDepliees],
  ['tokens-collections', 'Collections locales', choixInitialDesCollections],
  ['tokens-collection-ecartee', 'Collection non publiée', collectionEcartee],
  ['tokens-dossier-ecarte', 'Compte réduit par un dossier écarté', dossierEcarte],
  ['tokens-constat-collection', 'Constat compté sur sa collection', choixInitialDesCollections, {}, collectionsAvecConstat],
  ['tokens-collections-apparues', 'Collection et library nouvelles', nouvelleCollection, { source: 'publication' }, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({})]],
  ['tokens-library-decochee', 'Library décochée', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({})]],
  ['tokens-library-cochee', 'Library cochée', libraryCochee, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({})]],
  ['tokens-library-conflit-prefixe', 'Library et collection au même préfixe', choixEnConflit, {}, COLLECTIONS_EN_CONFLIT, [VUE_EN_CONFLIT]],
  ['tokens-contenu-construit', 'Contenu construit, empreinte gardée', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT]],
  ['tokens-lecture-worker', 'Lecture transmise au Worker et contrats reçus', choixInitialDesCollections, {}, COLLECTIONS_PRESENTES, [
    { message: { type: 'lecture-tokens', generation: 1, instantane: serialiserLInstantane(lectureDeGalerie(true)), depot: { etat: 'local' }, envoi: null,
      choix: null, source: 'defaut', nonLu: false, publication: null } },
    { message: { type: 'reponse-tokens-repli', reponse: { type: 'lue', demande: 1, generation: 1, releve: COLLECTIONS_PRESENTES, etat: choixInitialDesCollections } } },
    { message: { type: 'contrats-tokens', generation: 1, contrats: { etat: 'lu', parToken: {} } } },
    { message: { type: 'verification-tokens', generation: 1, operation: 1, empreinte: null, choix: null } },
    { message: { type: 'depot-des-tokens', generation: 1, depot: { etat: 'local' }, envoi: null, choix: null, source: 'defaut', nonLu: false, publication: null } },
  ]],
  ['tokens-depot-en-lecture', 'Collections affichées, dépôt en cours de lecture', choixInitialDesCollections, {}, COLLECTIONS_PRESENTES, [vueDuChoix({})]],
  ['tokens-fichiers-envoyes', 'Fichiers envoyés, carte dépliée', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie()), { message: { type: 'changements', changements: null } }, DEPLIER_LES_FICHIERS]],
  ['tokens-fichiers-modifies', 'Fichiers modifiés depuis la dernière publication', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    contenuAvecSorties(FICHIERS_MODIFIES), changementsDe({ entrees: ENTREES_VARIEES }), DEPLIER_LES_FICHIERS]],
  ['tokens-fichiers-refus', 'Variable refusée pour les fichiers : constat à vérifier dans sa collection, Publier actif', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    contenuAvecSorties({ ...sortiesDeGalerie(), fichiers: [] }, { aVerifier: REFUS_DE_GALERIE }), { message: { type: 'changements', changements: null } }]],
  ['reglages-fichiers-code', 'Réglages, fichiers pour le code allumés', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [SORTIES_DU_PLUGIN(REGLAGE_DU_PLUGIN_DE_GALERIE), vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie()), { message: { type: 'changements', changements: null } }, { clic: CLIC_REGLAGES }]],
  ['reglages-fichiers-par-depot', 'Réglages, fichiers pour le code imposés par le dépôt', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [SORTIES_DU_PLUGIN({ ...REGLAGE_DU_PLUGIN_DE_GALERIE, actif: false }), vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie({ provenance: 'depot', reglage: { ...REGLAGE_DU_PLUGIN_DE_GALERIE, actif: false } })), { message: { type: 'changements', changements: null } },
    { clic: CLIC_REGLAGES }]],
  ['reglages-fichiers-eteints', 'Réglages, fichiers pour le code éteints', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [SORTIES_DU_PLUGIN({ ...REGLAGE_DU_PLUGIN_DE_GALERIE, actif: false }), vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie({ eteint: true, reglage: { ...REGLAGE_DU_PLUGIN_DE_GALERIE, actif: false } })), { message: { type: 'changements', changements: null } },
    { clic: CLIC_REGLAGES }]],
  ['reglages-fichiers-dossier-refuse', 'Réglages, dossier refusé par le kit', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [SORTIES_DU_PLUGIN({ ...REGLAGE_DU_PLUGIN_DE_GALERIE, dossier: 'src/tokens/' }, ['dossier']), vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie()), { message: { type: 'changements', changements: null } }, { clic: CLIC_REGLAGES }]],
  ['pied-connexion-reussie', 'Pied d’un dépôt connecté, avec le point de connexion', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie()), { message: { type: 'changements', changements: null } }]],
  ['pied-connexion-verification', 'Pied pendant la vérification de la connexion', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    contenuAvecSorties(sortiesDeGalerie()), { message: { type: 'changements', changements: null } }, CONNEXION_EN_VERIFICATION]],
  ['tokens-changements-demande', 'Bande des changements, repliée, contre la demande ouverte', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES })]],
  ['tokens-changements-contrats-cites', 'Tokens retiré et renommé cités par un contrat, survolez les icônes À vérifier', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: [retireeDeGalerie('theme.espace.ancien', '12'), renommeeDeGalerie('theme.bordure.defaut', 'theme.bordure.base')], contrats: { etat: 'lu', parToken: { 'theme.espace.ancien': ['composants/Cadran.contract.json'], 'theme.bordure.defaut': ['composants/Cadran.contract.json'] } } }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-contrats-plafond', 'Recherche arrêtée au-delà de 200 contrats', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES, contrats: { etat: 'arretee', cause: 'plafond' } }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-contrats-forge', 'Recherche des contrats arrêtée par la forge', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES, contrats: { etat: 'arretee', cause: 'forge' } }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-depliee', 'Feuille des changements, toutes les natures, par collection', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-modifiees', 'Filtre Modifiées', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }, { clic: '.feuille-corps .puce-element[data-element="modifiee"]' }]],
  ['tokens-changements-renommees', 'Filtre Renommées', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }, { clic: '.feuille-corps .puce-element[data-element="renommee"]' }]],
  ['tokens-changements-nouvelles', 'Filtre Nouvelles', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }, { clic: '.feuille-corps .puce-element[data-element="nouvelle"]' }]],
  ['tokens-changements-retirees', 'Filtre Retirées, avec la collection décochée', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }, { clic: '.feuille-corps .puce-element[data-element="retiree"]' }]],
  ['tokens-changements-replie', 'Feuille avec les huit lignes de la collection', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_LONGUES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-replie-deplie', 'Feuille de huit lignes après un changement de filtre', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_LONGUES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }, { clic: '.feuille-corps .puce-element[data-element="tout"]' }]],
  ['tokens-changements-rien-a-publier', 'Rien à publier, identique à la demande ouverte', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ identique: true, rienAPublier: true })]],
  ['tokens-changements-historique', 'Identique à la dernière version de l’historique, Publier actif', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'historique', identique: true })]],
  ['tokens-changements-historique-liste', 'Changements contre la dernière version de l’historique', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'historique', entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-poste', 'Changements contre l’aplati du poste', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'poste', entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-poste-identique', 'Identique à l’aplati du poste, Publier actif', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'poste', identique: true })]],
  ['tokens-changements-historique-non-lu-poste', 'Historique non lu, comparé à l’aplati du poste', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'poste', historiqueNonLu: true, entrees: ENTREES_VARIEES }), { clic: CLIC_BANDE_DES_CHANGEMENTS }]],
  ['tokens-changements-historique-non-lu', 'Historique non lu, sans aplati : la mention propose Actualiser', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'historique-non-lu', historiqueNonLu: true })]],
  ['tokens-changements-poste-trop-grand', 'Dernier envoi du poste trop gros pour être gardé', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'aucune', posteTropGrand: true })]],
  ['tokens-changements-aucune', 'Aucune publication précédente : pas de bande', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ source: 'aucune' })]],
  ['tokens-avertissements', 'Avertissement non bloquant de l’export, à vérifier', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    { message: { ...CONTENU_CONSTRUIT.message, warnings: [`${AVERTISSEMENT_PROFIL.titre} ${AVERTISSEMENT_PROFIL.impact} ${AVERTISSEMENT_PROFIL.action}`] } },
    changementsDe({ entrees: ENTREES_VARIEES })]],
  ['tokens-points-bloquants', 'Point bloquant de l’export vu avant Publier, pied grisé', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    { message: { ...CONTENU_CONSTRUIT.message, bloquants: [POINT_BLOQUANT_EXPORT] } },
    changementsDe({ entrees: ENTREES_VARIEES })]],
  ['tokens-ouverture-depot', 'Tokens à l’ouverture, vers le dépôt connecté', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES })]],
  ['tokens-bloquant-dans-sa-collection', 'Point bloquant lu dans sa collection, étiquette du pied en danger', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}),
    { message: { ...CONTENU_CONSTRUIT.message, bloquants: [POINT_BLOQUANT_DE_COLLECTION] } },
    changementsDe({ entrees: ENTREES_VARIEES }),
    { clic: '.etat-de-publication .ligne-fixe-texte' }]],
  ['tokens-tiroir-formulaire', 'Premier usage : le tiroir ouvert sur le formulaire d’ajout', choixInitialDesCollections, {}, COLLECTIONS_PRESENTES, [CLIC_DESTINATION]],
  ['tokens-tiroir-destinations', 'Le tiroir ouvert sur la liste des destinations', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }),
    listeDe(['github', 'gitlab', 'recette'], 'github'), CLIC_DESTINATION]],
  ['tokens-tiroir-gestion', 'Le tiroir ouvert sur la gestion des dépôts', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }),
    listeDe(['github', 'gitlab', 'recette'], 'github'), carteTestee('github', 'connecte', {}, LAYOUT_GITHUB), CLIC_DESTINATION, CLIC_ACTION_DU_TIROIR(2)]],
  ['tokens-reglages', 'Réglages ouverts depuis la barre', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, changementsDe({ entrees: ENTREES_VARIEES }), { clic: CLIC_REGLAGES }]],
  ['tokens-publication-faite', 'Tokens publiés, pull request ouverte', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, FORMAT_TOKENS, { clic: CLIC_PUBLICATION },
    { message: { type: 'demande', url: URL_PR, libelle: PUBLICATION_GITHUB.lienVers(CHEMIN_TOKENS) } },
    { message: { type: 'status', state: 'success', text: PUBLICATION_GITHUB.creee('Tokens exportés') } }]],
  ['tokens-telechargement-fait', 'Tokens téléchargés en export local', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [vueDuChoix({}), CONTENU_CONSTRUIT, FORMAT_TOKENS, { clic: CLIC_PUBLICATION },
    { message: { type: 'download', filename: 'tokens.json', content: '{}', destination: destinationDe('local') } },
    { message: { type: 'status', state: 'success', text: 'Tokens exportés. Téléchargement terminé.', destination: destinationDe('local') } }]],
  ['tokens-library-illisible', 'Cible de library illisible, publication refusée', choixAvecLibrary, {}, COLLECTIONS_AVEC_LIBRARY, [VUE_ILLISIBLE]],
  ['tokens-choix-different', 'Choix différent de la publication', collectionEcartee, { publication: rangerLeChoix(choixInitialDesCollections) }],
  ['pied-alerte-choix', 'Choix tout coché à vérifier', choixInitialDesCollections, { publication: rangerLeChoix(dossierEcarte) }],
  ['pied-aucune-collection', 'Aucune collection cochée', aucuneCollection],
  ['pied-choix-non-lu', 'Choix non lu, téléchargement gardé', choixInitialDesCollections, { nonLu: true }],
  ['pied-depot-non-lu', 'Dépôt non lu, téléchargement gardé', choixInitialDesCollections],
  ['pied-cible-illisible', 'Cible illisible refusée au moment de publier', choixInitialDesCollections, {}, COLLECTIONS_PRESENTES, [
    { clic: CLIC_PUBLICATION },
    { message: { type: 'status', state: 'error', text: 'Le fichier de tokens ne part pas. La variable « theme / espacement/cran-2 » atteint une variable de library que Figma ne rend pas. Rendez la library accessible, puis actualisez.' } },
  ]],
];
/** Ce que le mainteneur vérifie sur les écrans de la maquette validée ; les autres écrans gardent la phrase commune. */
const REGARDER_LES_TOKENS = {
  'tokens-fichiers-envoyes': 'P52, écran 1. La section Fichiers envoyés sous les collections : la carte, sans case, au signe des fichiers produits, déplie une rangée par fichier avec son nombre de variables. Le pied compte les variables et les fichiers.',
  'tokens-fichiers-modifies': 'P52, écran 2. Chaque fichier modifié porte son nombre de changements, le fichier retiré dit « à retirer du dépôt », et la tête de la carte compte les fichiers modifiés.',
  'tokens-fichiers-refus': 'P52, écran 3. La variable refusée se lit dans la carte de sa collection, que le clic sur l’étiquette du pied vient d’ouvrir ; le pied compte le point et grise Publier ; la section des fichiers disparaît.',
  'reglages-fichiers-code': 'P52, écran 4. Sous « Gérer les tokens », l’interrupteur Fichiers pour le code allumé, ses deux choix segmentés, le dossier et la note du dépôt.',
  'reglages-fichiers-par-depot': 'P52, écran 5. Le dépôt impose ses fichiers : l’interrupteur, les choix et le dossier sont grisés, et la note dit à qui s’adresser.',
  'reglages-fichiers-eteints': 'P52, écran 6. L’interrupteur éteint : seule l’aide change, les choix disparaissent.',
  'reglages-fichiers-dossier-refuse': 'P52. Le kit refuse le dossier : le message se lit sous le champ.',
  'pied-connexion-reussie': 'P52, écran 10. Un point vert juste après le nom du dépôt, avec l’infobulle « Connecté ».',
  'pied-connexion-verification': 'P52, écran 11. Un point gris pendant la vérification, avec l’infobulle « Connexion… ».',
  'tokens-collections': 'Premier usage sans dépôt (S5) : le pied dit « Sur ce poste » avec le motif en ambre, et le bouton est « Télécharger ».',
  'tokens-changements-demande': 'La bande des changements est repliée sous le titre, puis le groupe Variables (S1), dans un fichier sans styles.',
  'tokens-changements-depliee': 'La feuille des changements ouverte sur le filtre Tout (S1b) : toutes les natures, par collection, avec le pied de comparaison.',
  'tokens-changements-nouvelles': 'La feuille garde sa hauteur et sa tête sur le filtre Nouvelles (S1b) : seules les lignes nouvelles restent.',
  'tokens-changements-retirees': 'La feuille garde sa hauteur et sa tête sur le filtre Retirées (S1b) : seules les lignes retirées restent, en rouge barré.',
  'tokens-bloquant-dans-sa-collection': 'Le constat se lit dans la carte « primitives » dépliée, que le clic sur l’étiquette du pied vient d’ouvrir, et l’étiquette est en ton danger (S2).',
  'tokens-tiroir-formulaire': 'Premier usage (S6) : le clic sur « Sur ce poste » ouvre le tiroir sur le formulaire d’ajout, et le corps Tokens garde sa place.',
  'tokens-tiroir-destinations': 'Le tiroir « Destination » (S7) : un contour par destination, la destination active en bleu, et deux actions sans contour sous la liste.',
  'tokens-tiroir-gestion': 'Le tiroir « Gérer les dépôts » (S7) : une carte par dépôt, seul le dépôt actif est connecté, puis « Ajouter un dépôt ».',
  'tokens-reglages': 'Les Réglages (S7) : « Gérer les tokens » et la version du schéma, sans onglets, et le pied grisé derrière.',
  'tokens-publication-faite': 'Après la publication : le pied dit « Publié » avec « Ouvrir la demande de fusion », et le corps porte le lien de la demande.',
};
for (const [id, titre, etat, options = {}, releve = COLLECTIONS_PRESENTES, vues = []] of ecransDesCollections) {
  const avecContrats = id.startsWith('tokens-changements-contrats-');
  const surDepot = avecContrats || id === 'tokens-depot-en-lecture' || id.startsWith('tokens-fichiers-') || id.startsWith('reglages-fichiers-') || id.startsWith('pied-connexion-') || ['tokens-ouverture-depot', 'tokens-publication-faite', 'tokens-bloquant-dans-sa-collection', 'tokens-tiroir-destinations', 'tokens-tiroir-gestion', 'tokens-reglages'].includes(id);
  const enLocal = id === 'tokens-telechargement-fait';
  const ecran = {
    id, titre, forge: surDepot ? 'github' : (enLocal ? 'mixte' : 'aucune'), ...(enLocal ? { forgeActive: 'github' } : {}), quand: titre, regarder: ECRANS_DES_STYLES.find(e => e[0] === id)?.[5] ?? REGARDER_LES_TOKENS[id] ?? 'Les cartes, leurs lignes grises, les alertes et le compte du pied.', existe: true,
    atteinte: [
      ...ouverture(surDepot || enLocal ? 'connecte' : 'non-configure').filter(etape => !['collections', 'choix'].includes(etape.message?.type)),
      ...(enLocal ? exportLocal(['github'], 'github') : []),
      { message: { type: 'collections', releve } },
      { message: { type: 'choix', etat, source: 'poste', nonLu: false, ...options } },
      ...(id !== 'tokens-depot-en-lecture' && etat.collections.some(c => c.exportee) || id === 'pied-aucune-collection' ? [contenuSans(id === 'pied-depot-non-lu' ? 'non-lu' : 'local')] : []),
      ...vues,
      ...(id === 'tokens-axe-declare' ? [{ message: { type: 'depot', resume: null, ligne: null, repli: null, modes: { theme: 'data-theme' } } }] : []),
      ...(['tokens-collection-depliee', 'tokens-dossier-cite', 'tokens-axe-declare'].includes(id)
        ? [{ clic: '.tokens-collections .carte:last-child .tete-bouton' }] : []),
      ...(id === 'tokens-library-conflit-prefixe' ? [{ clic: '.tokens-collections .carte:last-child .tete-bouton' }] : []),
    ],
  };
  const existant = ETATS.findIndex(candidat => candidat.id === id);
  if (existant < 0) ETATS.push(ecran);
  else ETATS[existant] = ecran;
}

const RESULTATS_D_OPERATION = new Set(['resume-composant', 'echec-publication', 'phase', 'diagnostic', 'verdict', 'status', 'log', 'demande', 'download']);

function avecProvenance(etat) {
  if (!etat.atteinte) return etat;
  const forge = etat.forge === 'mixte' ? etat.forgeActive : etat.forge ?? 'github';
  const destination = destinationDe(forge, etat.gestionDesTokens ?? true);
  let operation = 0;
  let creation = false;
  const atteinte = etat.atteinte.map((etape) => {
    if (etape.message?.composantId !== undefined || etape.clic?.startsWith('.carte-') || etape.clic === CLIC_CREATION || etape.clic === CLIC_PUBLICATION) {
      operation += 1;
      creation = etape.clic === CLIC_CREATION;
    }
    if (operation === 0 || !RESULTATS_D_OPERATION.has(etape.message?.type)) return etape;
    if (creation) return { message: { ...etape.message, operation } };
    return { message: { destination, ...etape.message, operation } };
  });
  return { ...etat, atteinte };
}

/**
 * L'écran de travail a deux vues, une par mode, et la barre ne montre que celle du mode annoncé. Un état joue le mode
 * Composant, celui où le sandbox ouvre le plugin quand un composant est sélectionné, sauf s'il porte sur les tokens ou sur la
 * configuration. Un état sans message `mode` en reçoit un en tête : sans lui, l'interface ne se monte pas.
 */
const RESTE_EN_MODE_TOKENS = new Set(['ouverture-chargement', 'bascule-de-mode', 'fichier-sans-tokens', 'export-tokens-reussi', 'tokens-points-a-corriger', 'erreur-ui']);
const MODE_COMPOSANT = { message: { type: 'mode', mode: 'composant' } };
const MODE_TOKENS = { message: { type: 'mode', mode: 'tokens' } };

function avecSonMode(etat) {
  if (!etat.atteinte) return etat;
  const rang = etat.atteinte.findIndex((etape) => etape.message?.type === 'mode');
  const surLesTokens = RESTE_EN_MODE_TOKENS.has(etat.id)
    || ecransDesCollections.some(([id]) => id === etat.id)
    || etat.atteinte.some((etape) => etape.clic?.includes('.carte-tokens') || etape.clic === CLIC_REGLAGES || etape.clic?.includes('#onglet'));
  const mode = surLesTokens ? MODE_TOKENS : MODE_COMPOSANT;
  const atteinte = [...etat.atteinte];
  if (rang === -1) atteinte.unshift(mode);
  else if (!surLesTokens) atteinte[rang] = mode;
  return { ...etat, atteinte };
}

module.exports = { ETATS: ETATS.map(avecSonMode).map(avecProvenance), VERSION_CONTRAT };
