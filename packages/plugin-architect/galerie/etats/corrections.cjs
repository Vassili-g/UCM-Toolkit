/**
 * Les états des corrections du panneau des constats, dans la fenêtre du mode Composant, et les données d'Alert qu'ils
 * partagent avec `analyse.cjs` : un jeu de 11 variants, 24 constats, dont 9 portent une correction exacte.
 *
 * Les 19 premiers constats sont ceux de `donnees.cjs`, avec leurs variants et leurs types : la section Variants compte les mêmes
 * puces. Cinq constats sans variant s'y ajoutent, de quoi donner à chaque élément des points. Les layers prennent les
 * noms de la maquette : container, icon, message.
 */
const { alertEnJeu, analyseAlert, IDENTITE } = require('../composant/donnees.cjs');
const { preferences, etroite, choisir, composant, apercu } = require('./aide.cjs');

const NOMS_DES_LAYERS = { 0: 'container', 1: 'icon', 3: 'message' };

/**
 * Alert dont les layers portent les noms de la maquette ; `alertTexteSuccess` lit en plus le token foreground de success : la maquette
 * de Corrections montre ses trois lignes de couleur sous `success`, avec deux liaisons à changer seulement.
 */
const FOREGROUND = 'components/alert/colors/success/standard/foreground';
const variableForeground = alertEnJeu.releve.variables.find((variable) => variable.id.endsWith('/info/standard/foreground'));
const alertCorrections = { ...alertEnJeu, calques: alertEnJeu.calques.map((calque, rang) => (NOMS_DES_LAYERS[rang] ? { ...calque, nom: NOMS_DES_LAYERS[rang] } : calque)) };
const alertTexteSuccess = {
  ...alertCorrections,
  liaisons: alertEnJeu.liaisons.map((liaison) => (liaison.variable.endsWith('/info/standard/foreground') ? { ...liaison, variable: FOREGROUND } : liaison)),
  releve: { ...alertEnJeu.releve, variables: [...alertEnJeu.releve.variables, { ...variableForeground, id: FOREGROUND, nom: 'alert/colors/success/standard/foreground', cle: `cle-${FOREGROUND}` }] },
};
const CONTAINER = alertCorrections.calques[0].id;
const ICON = alertCorrections.calques[1].id;
const MESSAGE = alertCorrections.calques[3].id;

const REGLE_SUCCESS = 'Un variant Severity=success emploie les tokens de success.';
/** `valeur` : la valeur en pixels que le sandbox a lue et que le token porte, pour une liaison de taille. */
const liaison = (id, layer, champ, avant, apres, regle, valeur) => ({ id, sorte: 'liaison', cible: { layer, champ }, avant, apres: { nom: apres, ...(valeur === undefined ? {} : { valeur }) }, aRelire: { regle, avant, ...(valeur === undefined ? {} : { valeur }) } });
/** Les tokens d'Alert qu'aucun layer ne lit : les constats à faire que les jeux ajoutent. */
const TOKENS_SANS_LAYER = ['alert/sizes/gap', 'alert/sizes/icon', 'alert/radius/default'];
const nomDeVariant = (rang) => analyseAlert.variants[rang].nom;
const variantsAlert = analyseAlert.variants;
const de = (constat, rang) => ({ ...analyseAlert.constats[rang], ...constat });

/** Les constats d'Alert : quatre cartes de corrections, trois questions, douze constats à faire dans Figma. */
function constatsDAlert() {
  const base = analyseAlert.constats.map((constat) => ({ ...constat }));
  const idDuVariant = (nom) => variantsAlert.find((variant) => variant.nom === nom).id;
  const jeu = [...base];
  // Carte « info devient success » : deux layers du variant affiché.
  jeu[8] = de({ layers: [ICON], faits: { calque: 'icon' }, correction: liaison('cor:icon', ICON, 'fills', 'alert/colors/info/standard/icon', 'alert/colors/success/standard/icon', REGLE_SUCCESS) }, 8);
  jeu[9] = de({ layers: [CONTAINER], faits: { calque: 'container' }, correction: liaison('cor:container', CONTAINER, 'fills', 'alert/colors/info/standard/background', 'alert/colors/success/standard/background', REGLE_SUCCESS) }, 9);
  // Carte « Lier le texte » : le layer message des quatre variants outlined.
  for (const [rang, severity] of [[1, 'info'], [5, 'error'], [11, 'success'], [16, 'warning']]) {
    const variant = jeu[rang].variants[0];
    const layer = `${idDuVariant(`Severity=${severity}, Variant=outlined`)}:message`;
    jeu[rang] = de({ code: 'C59', layers: [layer], faits: { calque: 'message' }, correction: liaison(`cor:texte:${severity}`, layer, 'fills', null, `alert/colors/${severity}/outlined/foreground`, `Le texte d'un variant outlined emploie le token foreground de ${severity}.`) }, rang);
    jeu[rang].variants = [variant];
  }
  // Carte « Lier le padding » : deux layers, sans variant précis.
  jeu[18] = { ...base[18], code: 'C30', famille: 'tailles', layers: ['alert:l:gauche'], faits: { calque: 'container' }, correction: liaison('cor:padding-x', 'alert:l:gauche', 'paddingLeft', null, 'alert/sizes/padding-x', 'Le padding horizontal d’Alert vise alert/sizes/padding-x.', 14) };
  jeu.push({ id: 'C30:19', code: 'C30', type: 'corriger', famille: 'tailles', variants: [], layers: ['alert:l:haut'], faits: { calque: 'container' }, correction: liaison('cor:padding-y', 'alert:l:haut', 'paddingTop', null, 'alert/sizes/padding-y', 'Le padding vertical d’Alert vise alert/sizes/padding-y.', 8) });
  // Carte « Créer l'instance de règles ».
  jeu.push({ id: 'C60:20', code: 'C60', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { regles: 3, proprietes: 'Severity, Variant, Dismissible' }, correction: { id: 'cor:regles', sorte: 'regles', cible: {}, avant: null, apres: { nom: 'alert' }, aRelire: { regle: 'Alert a trois properties : une instance de règles les range.', avant: null } } });
  // Trois questions, sur des constats qui avaient déjà un variant.
  for (const rang of [12, 6, 14]) jeu[rang] = { ...jeu[rang], question: { id: `q:${jeu[rang].id}`, candidats: [{ nom: 'alert/colors/info/standard/title' }] } };
  // Trois constats à faire dans Figma de plus, sans variant : un token du composant qu'aucun layer ne lit (C32, sans motif, donc une carte chacun).
  for (const rang of [21, 22, 23]) jeu.push({ id: `C32:${rang}`, code: 'C32', type: 'corriger', famille: 'tokens', variants: [], layers: [], faits: { token: TOKENS_SANS_LAYER[rang - 21] } });
  // La carte « info devient success » ouvre la liste, comme dans la maquette.
  return [jeu[8], jeu[9], ...jeu.filter((_, rang) => rang !== 8 && rang !== 9)];
}

/**
 * Alert dont le variant affiché est `info, standard` : le designer le prend pour modèle. Trois liaisons exactes copient les siennes,
 * trois cas attendent dans Questions ; les 19 constats de base gardent leurs variants.
 */
const MODELE = 'Severity=info, Variant=standard';
const variantsDuModele = analyseAlert.variants.map((variant) => (variant.nom === MODELE ? { ...variant, id: 'alert:0' } : variant.id === 'alert:0' ? { ...variant, id: `alert:v:${variant.nom}` } : variant));
const alertModele = { ...alertCorrections, sujet: { ...alertCorrections.sujet, variant: MODELE, variants: variantsDuModele } };
function constatsDuModele() {
  const jeu = analyseAlert.constats.map((constat) => ({ ...constat }));
  const copie = (rang, id, avant, apres, calque, champ = 'fills') => {
    const layer = `alert:v:${id}`;
    jeu[rang] = { ...jeu[rang], layers: [layer], faits: { modele: MODELE, calque }, correction: liaison(`cor:modele:${id}`, layer, champ, avant, apres, `Le variant ${MODELE} sert de modèle.`) };
  };
  copie(5, 'erreur-icon', 'alert/colors/info/standard/icon', 'alert/colors/error/outlined/icon', 'icon');
  copie(14, 'alerte-fond', 'alert/colors/info/standard/background', 'alert/colors/warning/standard/background', 'container');
  copie(13, 'succes-icon', null, 'alert/colors/success/filled/icon', 'icon');
  const question = (rang, modele) => { jeu[rang] = { ...jeu[rang], faits: modele ? { modele: MODELE } : {}, question: { id: `q:${jeu[rang].id}`, candidats: [{ nom: 'alert/colors/info/standard/title' }] } }; };
  for (const rang of [12, 6, 15]) question(rang, true);
  for (const rang of [2, 10, 17]) question(rang, false);
  for (const rang of [19, 20]) jeu.push({ id: `C32:${rang}`, code: 'C32', type: 'corriger', famille: 'tokens', variants: [], layers: [], faits: { token: TOKENS_SANS_LAYER[rang - 19] } });
  return [jeu[5], jeu[14], jeu[13], ...jeu.filter((_, rang) => ![5, 14, 13].includes(rang))];
}

const constatsAlert = constatsDAlert();
const analyseCorrections = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsAlert, lecture: null, variants: variantsAlert };
const analyseModele = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsDuModele(), lecture: null, variants: variantsDuModele };
/** L'analyse d'avant le geste : les 19 constats de base. Le sandbox y range ensuite ceux du modèle (`modele-propose`). */
const dEntree = [5, 14, 13];
const constatsAvantLeModele = [...dEntree.map((rang) => analyseAlert.constats[rang]), ...analyseAlert.constats.filter((_, rang) => !dEntree.includes(rang))];
const analyseAvantLeModele = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsAvantLeModele, lecture: null, variants: variantsDuModele };
/** Ce que le sandbox rend à `servir-de-modele` : les constats du modèle que `constatsDuModele` a changés ou ajoutés. */
const modelePropose = { type: 'modele-propose', analyse: IDENTITE, variant: 'alert:0', constats: constatsDuModele().filter((constat) => constat.correction || constat.question || constat.id.startsWith('C32:')), retires: [] };

/**
 * La carte du modèle (C81) : le variant `alert:0` (info et standard) lie déjà des layers que dix autres variants gardent en dur. Une carte
 * par sorte, dans la section de sa sorte. `faits.lignes` est le texte JSON que le kit range : un layer, son champ et le token du modèle.
 * Les layers de `constatsCarteDuModele` sont ceux de la lecture ; `ailleurs` pose ceux d'un variant que la vue ne lit pas.
 */
const lignes = (...entrees) => JSON.stringify(entrees.map(([layer, champ, token]) => ({ layer, champ, token })));
const LIGNES_DES_COULEURS = lignes(['container', 'fills', 'alert/colors/info/standard/background'], ['icon', 'fills', 'alert/colors/info/standard/icon'], ['message', 'fills', 'alert/colors/info/standard/foreground']);
const LIGNES_DES_TAILLES = lignes(['container', 'itemSpacing', 'alert/sizes/gap'], ['container', 'paddingLeft', 'alert/sizes/padding-x'], ['container', 'paddingTop', 'alert/sizes/padding-y'], ['container', 'topLeftRadius', 'alert/sizes/border-radius']);
const c81 = (sorte, layers, faits) => ({
  id: `C81:${sorte}:alert:0`, code: 'C81', type: 'corriger', famille: sorte === 'couleurs' ? 'liaisons' : 'tailles', variants: ['alert:0'], layers, faits: { modele: 'alert:0', ...faits },
});
const constatsCarteDuModele = [c81('couleurs', [CONTAINER, ICON, MESSAGE], { layers: 3, variants: 10, liaisons: 3, lignes: LIGNES_DES_COULEURS }), c81('tailles', [CONTAINER], { layers: 1, variants: 10, liaisons: 4, lignes: LIGNES_DES_TAILLES })];
const analyseCarteDuModele = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsCarteDuModele, lecture: null, variants: variantsDuModele };
const analyseModeleAilleurs = { ...analyseCarteDuModele, constats: [c81('couleurs', ['alert:v:ailleurs:container', 'alert:v:ailleurs:icon'], { layers: 2, variants: 10, liaisons: 2, lignes: lignes(['container', 'fills', 'alert/colors/error/outlined/background'], ['icon', 'fills', 'alert/colors/error/outlined/icon']) })] };
/** Ce que le sandbox rend au clic : les deux C81 quittent l'analyse, les corrections du modèle arrivent. */
const modeleProposeApresLaCarte = { ...modelePropose, retires: constatsCarteDuModele.map((constat) => constat.id), constats: modelePropose.constats.filter((constat) => constat.correction) };
const panneauDuModele = (analyse) => [preferences(), etroite, choisir(alertModele), composant(alertModele), apercu(alertModele), { message: analyse }, { message: aucunIgnore }, { clic: '.bouton-panneau' }];
const proposer = { clic: '.carte-constat-actions button:first-child' };
/** La carte de règles d'Alert, avec un composant interne à choix qui reçoit aussi son bloc (`faits.internes`, `faits.nomsInternes`). */
const analyseReglesInternes = { ...analyseCorrections, constats: constatsAlert.map((constat) => (constat.code === 'C60' ? { ...constat, faits: { ...constat.faits, internes: 1, nomsInternes: 'Icon' } } : constat)) };
const analyseReglesInternesSeuls = { ...analyseReglesInternes, constats: analyseReglesInternes.constats.map((constat) => constat.code === 'C60' ? { ...constat, code: 'C43', faits: { ...constat.faits, seulementInternes: 1 }, correction: { ...constat.correction, apres: { nom: 'creer-internes' } } } : constat) };
const aucunIgnore = { type: 'ignores', analyse: IDENTITE, constats: [] };
const lesIds = constatsAlert.flatMap((constat) => (constat.correction ? [constat.correction.id] : []));

/** Le composant lu, analysé, le panneau ouvert. */
const panneauOuvert = [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections), { message: analyseCorrections }, { message: aucunIgnore }, { clic: '.bouton-panneau' }];
const toutCocher = { clic: '.corrections-pied .cocher-global' };
const appliquer = { clic: '.corrections-pied .btn-primary' };
const lot = { type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 9, sautees: [], resume: '8 layers liés, 1 instance de règles créée' };
const perime = (cause) => ({ message: { type: 'perime', analyse: IDENTITE, cause } });

/**
 * Lot E4b (E4.5). Un token du composant vise une primitive de `brands` par un segment de mode : le C63 du thème propose l'alias du thème,
 * et la correction part à l'écriture de structure (journal de structure, Historique).
 */
const aliasDeMode = {
  id: 'C63:cle-fond:m-dark:theme', code: 'C63', type: 'corriger', famille: 'liaisons', variants: [], layers: [],
  faits: { variable: 'Alert/colors/info/standard/background', mode: 'Dark', cible: 'brands/primary/dark/300' },
  correction: {
    id: 'C63:cle-fond:m-dark:theme', sorte: 'alias-de-mode', cible: { variable: 'cle-fond', mode: 'm-dark' }, avant: 'cle-brands', apres: { cle: 'cle-theme', nom: 'primary/surface/default' },
    aRelire: { axes: { mode: 'Dark' }, regle: 'Un composant UCM vise le thème, pas une primitive à segment de mode.', avant: 'cle-brands' },
  },
};
const analyseAliasDeMode = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [aliasDeMode], lecture: null, variants: variantsAlert };
const lotDAlias = { type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 1, sautees: [], resume: '1 correction de structure' };

/**
 * C86 : deux layers d'Alert, dans deux variants, lient la même variable d'une ancienne library ; une variable de la library active porte
 * le même nom à la casse et au pluriel de famille près, donc la correction est exacte. Un troisième layer lie une variable qu'aucune
 * variable active ne porte : ses deux constats (deux variants) n'ont pas de correction et se réunissent en une carte.
 */
const ANCIENNE_VARIABLE = 'alert/Colors/Info/Standard/Background';
const NOUVELLE_VARIABLE = 'alert/color/info/standard/background';
const VARIABLE_SANS_CANDIDAT = 'alert/Colors/Info/Standard/Icon';
const c86 = (id, rang, layer, calque, ancienne, correction) => ({
  id: `C86:${id}`, code: 'C86', type: 'corriger', famille: 'liaisons', variants: [variantsAlert[rang].id], layers: [layer],
  faits: { ancienne, champ: 'fills', calque, indice: 0, library: 'Library Neuve' },
  ...(correction ? { correction: { id: `C86:${id}`, sorte: 'liaison', cible: { layer, champ: 'fills', indice: 0, variable: 'cle-ancienne' }, avant: ancienne, apres: { cle: 'cle-neuve', nom: NOUVELLE_VARIABLE }, aRelire: { axes: {}, regle: '', avant: ancienne } } } : {}),
});
const analyseAncienneLibrary = { type: 'analyse', analyse: IDENTITE, statut: 'complete', lecture: null, variants: variantsAlert, constats: [
  c86('fond-0', 0, CONTAINER, 'container', ANCIENNE_VARIABLE, true),
  c86('fond-1', 1, `${variantsAlert[1].id}:container`, 'container', ANCIENNE_VARIABLE, true),
] };
const analyseAncienneLibrarySansCorrection = { ...analyseAncienneLibrary, constats: [
  c86('icone-0', 0, ICON, 'icon', VARIABLE_SANS_CANDIDAT, false),
  c86('icone-1', 1, `${variantsAlert[1].id}:icon`, 'icon', VARIABLE_SANS_CANDIDAT, false),
] };
/**
 * C93 : la racine de deux variants d'Alert garde un radius lié à `radius/md` et un stroke weight lié à `stroke/ring-weight`, sans fill,
 * stroke, effet ni découpe visibles. Les quatre liaisons font une carte, cochée d'avance.
 */
const c93 = (rang, champ, variable, rayon) => {
  const layer = variantsAlert[rang].id;
  const id = `C93:${layer}:${layer}:${champ}`;
  return {
    id, code: 'C93', type: 'corriger', famille: 'liaisons', variants: [layer], layers: [layer],
    faits: { calque: variantsAlert[rang].nom, champ, variable, nature: rayon ? 'rayon' : 'epaisseur' },
    correction: { id, sorte: 'delier', cible: { layer, champ, variable: `cle-${variable}` }, avant: variable, apres: { nom: '', ...(rayon ? { valeur: 0 } : {}) }, aRelire: { axes: {}, regle: 'Une épaisseur de contour ou un rayon sans contour, remplissage, effet ni découpe visibles ne dessine rien : la liaison se retire, et un rayon revient à 0.', avant: variable } },
  };
};
const analyseLiaisonsSansEffet = { type: 'analyse', analyse: IDENTITE, statut: 'complete', lecture: null, variants: variantsAlert, constats: [
  c93(0, 'cornerRadius', 'radius/md', true), c93(0, 'strokeWeight', 'stroke/ring-weight', false),
  c93(1, 'cornerRadius', 'radius/md', true), c93(1, 'strokeWeight', 'stroke/ring-weight', false),
] };
const panneauAncienneLibrary = (analyse) => [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections), { message: analyse }, { message: aucunIgnore }, { clic: '.bouton-panneau' }];

const ETATS = [
  {
    id: 'c-ancienne-library', titre: 'Variables d’une ancienne library, avec correction', quand: 'Alert est analysé : deux layers, dans deux variants, lient la même variable d’une library qui n’est plus activée, et la library active en porte une de même nom ; le designer ouvre le panneau.',
    regarder: 'Le sommaire : Tout et Variables d’une ancienne library, 1 point ; la section porte ce titre et une carte Correction « Relier 2 layers à Library Neuve » ; sous les colonnes Aujourd’hui et Après l’application, une seule ligne avec sa case décochée : Colors/Info/Standard/Background, avec ses segments qui changent, devient color/info/standard/background ; la rangée d’actions propose Appliquer puis Sélectionner.',
    existe: true, atteinte: panneauAncienneLibrary(analyseAncienneLibrary),
  },
  {
    id: 'c-ancienne-library-sans-correction', titre: 'Variables d’une ancienne library, sans correction', quand: 'Alert est analysé : un layer lie, dans deux variants, une variable d’une library qui n’est plus activée ; aucune variable de la library active ne porte ce nom ; le designer ouvre le panneau.',
    regarder: 'Le sommaire : Tout et Variables d’une ancienne library, 1 point ; une seule carte À corriger, sans case, pour les deux variants : « alert/Colors/Info/Standard/Icon vient d’une library qui n’est plus activée. Aucune variable de Library Neuve ne porte ce nom. Reliez ce layer à la bonne variable dans Figma. » ; la ligne grise nomme les deux variants puis le layer icon ; la ligne d’actions propose Sélectionner et Ignorer.',
    existe: true, atteinte: panneauAncienneLibrary(analyseAncienneLibrarySansCorrection),
  },
  {
    id: 'c-liaisons-sans-effet', titre: 'Liaisons qui ne dessinent rien', quand: 'Alert est analysé : la racine de deux variants lie un radius et un stroke weight, sans fill, stroke, effet ni découpe visibles ; le designer ouvre le panneau.',
    regarder: 'Une seule carte « Retirer 4 liaisons qui ne dessinent rien », sa case cochée sur la ligne de l’encart ; une seule ligne ; la ligne grise nomme les deux variants ; le pied compte les corrections cochées et Appliquer tout est actif.',
    existe: true, atteinte: panneauAncienneLibrary(analyseLiaisonsSansEffet),
  },
  {
    id: 'c-corrections', titre: 'Corrections du composant', quand: 'Alert est analysé : 24 constats, dont 9 portent une correction ; le designer ouvre le panneau.',
    regarder: 'Le sommaire : Tout, Couleurs 18, Tailles et forme 2, Tokens du composant 3, Règles d’utilisation 1 ; Couleurs repliée, les autres sections ouvertes ; chaque carte de correction a sa case sur la ligne de son encart et son Appliquer dans sa rangée d’actions ; Texte tenu, la coche seule ; aucune case n’est cochée ; chaque section qui a des cases porte « Tout cocher » et « Tout décocher » sous sa bande ; le pied dit « Aucune correction cochée », « Tout cocher » est à gauche d’Appliquer tout, qui est inactif.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertTexteSuccess), composant(alertTexteSuccess), apercu(alertTexteSuccess), ...panneauOuvert.slice(5)],
  },
  {
    id: 'c-regles-internes', titre: 'Instance de règles, avec ses composants internes', quand: 'Alert est analysé : aucune instance de règles n’écrit son nom, et un composant interne à choix, Icon, n’a pas son bloc ; le designer ouvre le panneau.',
    regarder: 'La section Règles d’utilisation porte une carte « Créer l’instance de règles d’Alert » ; sa ligne grise dit « 3 règles : Severity, Variant, Dismissible. Posées à côté du composant. 1 composant interne reçoit aussi ses règles, sur sa page : Icon. » ; les autres cartes ne changent pas.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertTexteSuccess), composant(alertTexteSuccess), apercu(alertTexteSuccess), { message: analyseReglesInternes }, { message: aucunIgnore }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'c-regles-internes-seuls', titre: 'Règles du composant interne seul', quand: 'Alert a ses règles. Icon attend son instance de règles.',
    regarder: 'La carte demande de créer l’instance de règles du composant interne. Elle nomme Icon.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertTexteSuccess), composant(alertTexteSuccess), apercu(alertTexteSuccess), { message: analyseReglesInternesSeuls }, { message: aucunIgnore }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'c-modele', titre: 'Liaisons copiées depuis un variant', quand: 'Le sandbox propose les liaisons du variant info et standard aux autres variants, sans carte de modèle avant : l’analyse d’avant ne porte que des constats ordinaires.',
    regarder: 'Une carte « Copier les liaisons de Severity=info, Variant=standard » ; le variant copié s’écrit comme Figma le nomme ; le segment qui change d’un variant à l’autre est en vert ; la ligne qui lie une couleur en dur dit d’abord « couleur en dur », puis le variant en puces de valeurs seules ; l’encart a une colonne Variante ; la tête dit « Correction par modèle » avec le nombre de liaisons ; le pied compte les liaisons cochées ; les constats d’avant la proposition restent.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertModele), composant(alertModele), apercu(alertModele), { message: analyseAvantLeModele }, { message: aucunIgnore }, { message: modelePropose }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'c-carte-modele', titre: 'La carte du modèle', quand: 'Alert est analysé : le variant info et standard lie déjà des layers que dix autres variants gardent en dur. Le designer ouvre le panneau.',
    regarder: 'Une carte À corriger dans Couleurs : « 3 layers ont une couleur en dur dans 10 variants. » ; la conséquence « Une variante les lie déjà : » suivie de la mention info et standard ; l’encart liste container fill, icon fill et message fill avec leur token, sans case ; en bas de la carte, « Proposer les liaisons » puis Sélectionner ; aucun chevron, la carte est toujours dépliée. Une seconde carte dans Tailles et forme : « 1 layer a une taille en dur dans 10 variants. »',
    existe: true, atteinte: panneauDuModele(analyseCarteDuModele),
  },
  {
    id: 'c-carte-modele-proposee', titre: 'Après « Proposer les liaisons »', quand: 'Le designer clique « Proposer les liaisons » : le sandbox calcule sans rien écrire, puis rend les corrections du modèle et les deux cartes qu’elles remplacent.',
    regarder: 'Les deux cartes du modèle ont quitté le panneau ; Couleurs reste ouverte et porte la carte « Copier les liaisons de » avec ses lignes décochées et son Appliquer ; Tailles et forme n’a plus de point et passe en section tenue.',
    existe: true, atteinte: [...panneauDuModele(analyseCarteDuModele), proposer, { message: modeleProposeApresLaCarte }],
  },
  {
    id: 'c-carte-modele-ailleurs', titre: 'La carte d’un modèle que la vue ne lit pas', quand: 'Le variant modèle n’est pas celui que la vue affiche : ses layers sont absents de la lecture. Le designer ouvre le panneau.',
    regarder: 'L’encart donne les layers et les tokens du modèle error et outlined, tirés du constat et non de la vue : container fill et icon fill.',
    existe: true, atteinte: panneauDuModele(analyseModeleAilleurs),
  },
  {
    id: 'c-alias-de-mode', titre: 'Alias de mode d’un token du composant', quand: 'Le token Alert/colors/info/standard/background vise en Dark une primitive de brands : le C63 propose l’alias du thème.',
    regarder: 'Dans Couleurs, une carte « Lier Alert/colors/info/standard/background à primary/surface/default », avec « En Dark » en gris ; l’encart a sa case décochée et la ligne brands/primary/dark/300 devient primary/surface/default ; aucun layer cité ; le pied dit « Aucune correction cochée ».',
    existe: true,
    atteinte: [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections), { message: analyseAliasDeMode }, { message: aucunIgnore }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'c-alias-de-mode-ecrit', titre: 'Après l’écriture d’un alias de mode', quand: 'Le designer coche la carte et clique Appliquer tout : le sandbox écrit l’alias, rend la ligne de réussite, puis périme l’analyse.',
    regarder: 'La ligne de réussite « 1 correction de structure » avec « Ctrl+Z dans Figma défait ce lot. » ; l’alerte du composant changé ; la carte reste, appliquée : tête « Appliquée » au ton tenu, encart Avant et Maintenant sans case, Sélectionner seul.',
    existe: true,
    atteinte: [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections), { message: analyseAliasDeMode }, { message: aucunIgnore }, { clic: '.bouton-panneau' }, toutCocher, appliquer, { message: lotDAlias }, perime('ecriture')],
  },
  {
    id: 'c-clic', titre: 'Un constat cliqué', quand: 'Le designer choisit la puce Couleurs : la carte « info devient success » est toujours dépliée. Afficher une carte ne sélectionne rien dans Figma.',
    regarder: 'La carte montre son encart, puis la rangée d’actions : Appliquer, Sélectionner avec le signe de la sélection de Figma, et « ⋯ » qui range « Ne plus proposer pour ces 2 layers » ; la ligne grise de la carte ne dit rien de la sélection ; l’aperçu n’entoure aucun layer.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertTexteSuccess), composant(alertTexteSuccess), apercu(alertTexteSuccess), ...panneauOuvert.slice(5), { clic: '.puce-element[data-element="couleurs"]' }],
  },
  {
    id: 'c-apres', titre: 'Après Appliquer', quand: 'Le designer coche tout, puis applique les 4 corrections : le sandbox écrit, rend la ligne de réussite, puis périme l’analyse.',
    regarder: 'L’alerte « Le composant a changé depuis l’analyse » ; la ligne de réussite avec « Ctrl+Z dans Figma défait ce lot. » ; sous elle, les cartes des 4 corrections écrites, appliquées (tête « Appliquée », encart Avant et Maintenant sans case, Sélectionner seul) ; le sommaire et les sections restent sous la note, gestes inactifs.',
    existe: true, atteinte: [...panneauOuvert, toutCocher, appliquer, { message: lot }, perime('ecriture')],
  },
  {
    id: 'c-ctrlz', titre: 'Après un Ctrl+Z', quand: 'Le designer défait le lot dans Figma : le document change, l’analyse reste périmée.',
    regarder: 'L’alerte du composant changé ; plus de ligne de réussite ni de carte appliquée, car Architect ne sait plus si le lot tient ; la note « Les constats datent d’avant le changement. » ; les cartes restent, inactives ; rien ne se relance avant Actualiser ou Analyser.',
    existe: true, atteinte: [...panneauOuvert, toutCocher, appliquer, { message: lot }, perime('ecriture'), perime('document')],
  },
  {
    id: 'e-ecriture', titre: 'Écriture en cours', quand: 'Le designer coche tout, puis clique Appliquer tout ; le sandbox n’a pas encore répondu.',
    regarder: '« Écriture de 8 liaisons en cours. » à la place de la liste ; le pied garde son décompte, Appliquer tout est inactif.',
    existe: true, atteinte: [...panneauOuvert, toutCocher, appliquer],
  },
  {
    id: 'analyse-occupee', titre: 'Écriture refusée, le plugin est occupé', quand: 'Le designer coche tout, puis clique Appliquer tout pendant une autre opération : le sandbox répond « occupé ».',
    regarder: 'La liste des corrections revient telle qu’elle était, Appliquer redevient actif ; rien n’a été écrit.',
    existe: true, atteinte: [...panneauOuvert, toutCocher, appliquer, { message: { type: 'occupe', analyse: IDENTITE } }],
  },
  {
    id: 'analyse-occupee-actualiser', titre: 'Actualiser refusé pendant une écriture', quand: 'Le designer clique Appliquer tout ; pendant que le sandbox écrit, il clique Actualiser et le sandbox répond « occupé ».',
    regarder: '« Écriture de 8 liaisons en cours. » reste à la place de la liste ; l’alerte d’information « Une opération est déjà en cours. » dit « L’écriture continue. Actualisez quand elle est finie. » sous le résumé ; Appliquer tout reste inactif.',
    existe: true, atteinte: [...panneauOuvert, toutCocher, appliquer, { message: { type: 'occupe', analyse: IDENTITE, demande: 2 } }],
  },
  {
    id: 'corrections-sautees', titre: 'Corrections sautées', quand: 'Le sandbox écrit 8 corrections sur 9 et en saute une : le layer a disparu.',
    regarder: 'La ligne de réussite compte la correction sautée et dit pourquoi ; la carte qui la portait reste à appliquer.',
    existe: true,
    atteinte: [...panneauOuvert, toutCocher, appliquer, { message: { type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 8, sautees: [{ id: 'cor:icon', motif: 'layer-absent' }], resume: '7 layers liés, 1 instance de règles créée. 1 correction sautée : 1 car le layer n’existe plus.' } }, perime('ecriture')],
  },
].map((etat) => ({ ...etat, disposition: 'etroite' }));

module.exports = { ETATS, alertCorrections, alertModele, analyseModele, analyseAvantLeModele, modelePropose, constatsCarteDuModele, modeleProposeApresLaCarte, constatsAlert, analyseCorrections, aucunIgnore, panneauOuvert, appliquer, lot, perime, lesIds, nomDeVariant, CONTAINER, ICON, MESSAGE, analyseAncienneLibrary, analyseAncienneLibrarySansCorrection, analyseLiaisonsSansEffet };
