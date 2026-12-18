/** Les états des constats À faire dans Figma du panneau des constats : la liste de la maquette, ses constats ignorés, et les deux gestes qui les déplacent. Les données viennent de `questions.cjs`. */
const { IDENTITE } = require('../composant/donnees.cjs');
const { ignore, ouvrirLePanneau, constatsDeQuestions, analyseDeQuestions } = require('./questions.cjs');

const AIGNORER = constatsDeQuestions.filter((constat) => constat.type !== 'info').length;
const { perime, alertCorrections, CONTAINER } = require('./corrections.cjs');

const tout = { clic: '.puce-element[data-element="tout"]' };
const ignores = (constats) => ({ message: { type: 'ignores', analyse: IDENTITE, constats } });
const nomAJustifier = { id: 'C32:nom-metier', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token: 'alert/colors/signal/standard/background', motif: 'nom-illisible' } };
const justification = { texte: 'Signal est le terme partagé avec le produit.', date: '2026-01-01T00:00:00.000Z' };
const rangement = constatsDeQuestions.find((constat) => constat.id === 'C44:rangement');
const interactions = constatsDeQuestions.find((constat) => constat.id === 'C42:gap');
/** Tout Ignorer ouvre d'abord le champ Justification : le designer y écrit, puis clique de nouveau. */
const justifier = { saisie: { dans: '.carte-constat-justification:not([hidden]) textarea', valeur: 'Signal est le terme partagé avec le produit.' } };
/** Le Bloquant « variable disparue » vise le layer container : sa carte porte un bouton Sélectionner. */
const analyseAvecLayers = { ...analyseDeQuestions, constats: constatsDeQuestions.map((constat) => (constat.id === 'C41:bordure' ? { ...constat, layers: [CONTAINER] } : constat)) };
const panneauAvecLayers = [...ouvrirLePanneau.slice(0, 5), { message: analyseAvecLayers }, ...ouvrirLePanneau.slice(6), tout];
const selectionner = { clic: '.en-tete-bloquants .carte-constat-actions .btn-secondary' };

const regle = (id, code, faits, ajouter) => ({
  id, code, type: 'corriger', famille: 'regles', variants: [], layers: [], faits,
  correction: { id: `cor:${id}`, sorte: 'regles', cible: { layer: 'jeu-Alert' }, avant: null,
    apres: { nom: ajouter ? 'ajouter' : 'Alert' }, aRelire: { regle: 'Les propriétés du composant ont chacune leur règle.', avant: null } },
});
const constatsDeRegles = [
  regle('C43:instance', 'C43', { composant: 'Alert', regles: 1, proprietes: 'Size' }, false),
  regle('C45:propriete', 'C45', { composant: 'Alert', propriete: 'Dismissible', ecart: 'sans-regle', regles: 1 }, true),
  regle('C45:valeur', 'C45', { composant: 'Alert', propriete: 'Size', valeurs: 'Small, Large', ecart: 'sans-valeur', regles: 2 }, true),
];
const etatsDeRegles = constatsDeRegles.flatMap((constat, rang) => {
  const base = [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [constat, rangement] } }, ignores([]), { clic: '.bouton-panneau' }, tout];
  const ecarter = [...base, { clic: '.constat-actions [data-action="ignorer"]' }, justifier, { clic: '.constat-actions [data-action="ignorer"]' }, ignores([constat.id])];
  return [
    { id: `i-regles-${rang + 1}`, titre: `Règles, ${constat.code} ${constat.faits.ecart ?? 'instance absente'}`, quand: 'La carte de correction des règles est ouverte.',
      regarder: 'Les actions Ignorer et Ne plus proposer figurent sous la correction décochée.', existe: true, atteinte: base },
    { id: `i-regles-${rang + 1}-ignore`, titre: 'Règles ignorées', quand: 'Le designer clique Ignorer sur la carte de règles, écrit une justification, puis clique de nouveau.',
      regarder: 'Le constat rejoint les Ignorés et porte Ne plus ignorer.', existe: true, atteinte: ecarter },
    { id: `i-regles-${rang + 1}-rendu`, titre: 'Règles rendues', quand: 'Le designer clique Ne plus ignorer sur la carte de règles ignorée.',
      regarder: 'La correction revient décochée dans Règles ; le constat quitte les Ignorés.', existe: true,
      atteinte: [...ecarter, { clic: '.carte-constat-muette .btn-texte' }, ignores([])] },
  ];
});

/*
 * Lot E4a. Les constats du composant qui n'avaient que le repli « Constat Cxx » : un layer masqué, un layer dont le nom annonce un rôle,
 * deux layers homonymes, une taille qui change selon le mode, deux axes de style, un style sur les couleurs d'un autre dossier et la valeur
 * d'un variant écrite autrement. Leurs faits suivent ceux que le kit écrit (`controles/corrections.ts`, `propagation.ts`, `nommage.ts`).
 */
const constatDuComposant = (id, code, type, famille, faits, reste = {}) => ({ id, code, type, famille, variants: [], layers: [], faits, ...reste });
const constatsDeE4a = [
  constatDuComposant('C25:masque', 'C25', 'corriger', 'liaisons', { calque: 'message', champ: 'fills', masque: 'ancetre', ancetre: 'icon-wrapper' }),
  constatDuComposant('C29:masque', 'C29', 'corriger', 'tailles', { calque: 'icon', champ: 'width', valeur: 16, masque: 'layer' }),
  constatDuComposant('C17:divider', 'C17', 'corriger', 'liaisons', { token: 'alert/colors/info/standard/background', role: 'background', attendu: 'divider', champ: 'fills', calque: 'Divider' }),
  constatDuComposant('C24:homonymes', 'C24', 'corriger', 'liaisons', { modele: nomDeVariant('info', 'standard'), calque: 'title', champ: 'fills', homonymes: 2 }, { question: { id: 'C24:homonymes', candidats: [] } }),
  constatDuComposant('C63:taille-selon-le-mode', 'C63', 'corriger', 'tailles', { genre: 'taille-selon-le-mode', variable: 'alert/sizes/md/height', cle: 'k:height', modeClair: 'Light', valeurClair: 48, modeSombre: 'Dark', valeurSombre: 52 }),
  constatDuComposant('C63:deux-axes-de-style', 'C63', 'corriger', 'variants', { genre: 'deux-axes-de-style', jeu: 'Alert', axes: 'Variant, Style' }),
  constatDuComposant('C63:style-et-dossier', 'C63', 'corriger', 'liaisons', { genre: 'style-et-dossier', variable: 'alert/colors/info/subtle/background', style: 'subtle', dossier: 'solid', attendu: 'surface' }),
  constatDuComposant('C10:variant', 'C10', 'corriger', 'tailles', { jeu: 'Alert', propriete: 'Size', valeur: 'S', attendu: 'Small', cote: 'variant' }),
];
function nomDeVariant(severity, style) {
  return `Severity=${severity}, Variant=${style}`;
}
/**
 * Le cas du Button : une icône de deux niveaux (`arrow-left-long`, faite d'un `Vector`) lie son remplissage à un token `foreground`, dans
 * chaque variant. Le kit rend un constat C24 par variant et par icône, que la liste réunit : une carte par icône, dont Sélectionner vise les
 * calques peints et Ignorer écarte tous les constats.
 */
const variantAlert = (nom) => require('../composant/donnees.cjs').analyseAlert.variants.find((variant) => variant.nom === nom).id;
const constatDIcone = (icone, severity, style) => constatDuComposant(`C24:${icone}:${severity}:${style}`, 'C24', 'corriger', 'liaisons', {
  token: `alert/colors/${severity}/${style}/foreground`, role: 'foreground', attendu: 'background', champ: 'fills',
  surcharge: `I${icone};3:429;1829:9613`, calque: 'Vector', chemin: `${icone} › Vector`, indice: 0,
}, { variants: [variantAlert(nomDeVariant(severity, style))], layers: [`alert:l:${icone}`], question: { id: `C24:${icone}:${severity}:${style}`, candidats: [] } });
const constatsDIcones = [
  constatDIcone('arrow-left-long', 'info', 'standard'), constatDIcone('arrow-left-long', 'error', 'standard'), constatDIcone('arrow-left-long', 'success', 'outlined'),
  constatDIcone('arrow-right-long', 'info', 'standard'),
];

/** Une icône qui garde la couleur de son composant, liée à un token : le kit marque le constat `gardable`, et Garder devient le bouton principal. */
const constatDIconeAGarder = constatDuComposant('C92:icone-gardee', 'C92', 'corriger', 'liaisons', {
  hote: 'Alert', variante: nomDeVariant('info', 'standard'), instance: 'icon', composant: 'Icon', calque: 'Vector', surcharge: 'I1;3:429;1829:9613',
  champ: 'fills', indice: 0, origine: 'autre-composant', token: 'components.icon.color.icon',
}, { variants: [variantAlert(nomDeVariant('info', 'standard'))], layers: [CONTAINER], question: { id: 'C92:icone-gardee', candidats: [] }, gardable: true });
const gardeeTelleQuelle = { message: { type: 'ignores', analyse: IDENTITE, constats: [constatDIconeAGarder.id], gardes: [constatDIconeAGarder.id] } };

/** Le cas du Button (C83) : `.sizeWrapperButton` porte `Size` et son instance n'est exposée dans aucun variant ; les faits suivent `controles/oublis.ts`. */
const constatDAxeNonExpose = constatDuComposant('C83:wrapper-size', 'C83', 'verifier', 'variants', { wrapper: '.sizeWrapperButton', proprietes: 'Size', composant: 'Button' }, {
  variants: [variantAlert(nomDeVariant('info', 'standard'))], layers: [CONTAINER],
});

/** Le cas d'Alert (C84) : `Style` vaut Info, Success, Warning ou Danger, et les tokens écrivent ces valeurs à la place de la couleur ; les faits suivent `controles/oublis.ts`. */
const constatDeCascade = constatDuComposant('C84:alert', 'C84', 'verifier', 'variants', { n: 32, total: 32, axe: 'Style', role: 'palette' });

/** Une liaison dont deux segments sont faux, sur un layer masqué : la question dit aussi ce que la même réponse règle. */
const questionFusionnee = constatDuComposant('C22:fusion', 'C22', 'corriger', 'liaisons', {
  calque: 'message', champ: 'fills', axe: 'State', valeur: 'disabled', token: 'alert/colors/info/standard/foreground', segment: 'default',
  masque: 'layer', autresEcarts: 'rôle border',
}, { question: { id: 'C22:fusion', candidats: [{ cle: 'cle-border', nom: 'alert/colors/info/disabled/border' }, { cle: 'cle-foreground', nom: 'alert/colors/info/disabled/foreground' }] } });

/** Une règle renommée (D13) n'a aucune correction : le constat dit la cause, et le designer renomme dans Figma. */
const reglesRenommees = { id: 'C45:renommee', code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { composant: 'Alert', propriete: 'Type', regle: 'severity', ecart: 'renommee' } };

const ETATS = [
  {
    id: 'i-justification', titre: 'Nommage, justification à saisir', quand: 'Un nom de token demande une vérification.',
    regarder: 'Le champ Justification accompagne la carte. Ignorer reste inactif tant que le champ est vide.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [nomAJustifier] } }, ignores([]), { clic: '.bouton-panneau' }, tout, { clic: '.carte-constat-actions .btn-texte' }],
  },
  {
    id: 'i-justification-interactions', titre: 'Interactions, justification à saisir', quand: 'Le designer clique Ignorer sur la carte C42 des interactions.',
    regarder: 'Le champ Justification s’ouvre sur la carte, avec « Expliquez pourquoi ce constat ne s’applique pas à ce fichier. » ; Ignorer reste inactif tant que le champ est vide. Aucun constat n’est ignoré.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [interactions] } }, ignores([]), { clic: '.bouton-panneau' }, tout, { clic: '.carte-constat-actions .btn-texte' }],
  },
  {
    id: 'i-justifie', titre: 'Nommage ignoré avec justification', quand: 'Le designer a justifié le terme du token.',
    regarder: 'La carte ignorée affiche « Signal est le terme partagé avec le produit. » sous son titre.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [nomAJustifier] } }, { message: { type: 'ignores', analyse: IDENTITE, constats: [nomAJustifier.id], justifications: { [nomAJustifier.id]: justification } } }, { clic: '.bouton-panneau' }, tout],
  },
  ...etatsDeRegles,
  {
    id: 'i-regles-renommee', titre: 'Règles, C45 renommée', quand: 'Les règles d’Alert décrivent `severity`, et le composant appelle cette propriété `Type`.',
    regarder: 'Une seule carte, sans correction : « Les règles décrivent `severity`, et le composant appelle cette propriété `Type`. » avec « Renommez la propriété du composant ou la règle ».',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [reglesRenommees, rangement] } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'c-afaire-sans-phrase', titre: 'À faire dans Figma, constats qui n’avaient pas de phrase', quand: 'Alert est analysé ; le panneau montre Tout, avec un layer masqué, un rôle annoncé par le nom d’un layer, deux layers homonymes, une taille qui change selon le mode, deux axes de style, un style sur un autre dossier et une valeur de variant mal écrite.',
    regarder: 'Aucune carte ne dit « Constat Cxx » : « Le layer message est dans icon-wrapper, qui est masqué. », « Le layer Divider porte le nom d’un divider. » avec « Renommez le layer dans Figma s’il n’est pas un divider », « Deux layers s’appellent title. Architect ne sait pas lequel lier. », « … vaut 48 px en Light et 52 px en Dark. », « Les axes Variant et Style décrivent tous deux le style. », « Le style subtle utilise les couleurs de solid. » et « La valeur S de Size s’écrit Small dans UCM. » ; chaque carte dit où la régler.',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: constatsDeE4a } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'c-afaire-groupee', titre: 'À faire dans Figma, une carte pour les constats d’une même icône', quand: 'Alert est analysé ; quatre constats C24 portent le remplissage d’une icône liée à un token foreground : trois pour arrow-left-long, un pour arrow-right-long. Le panneau montre Tout.',
    regarder: 'Deux cartes : la première réunit les trois constats d’arrow-left-long, sa ligne grise dit « 3 variants » puis « layer arrow-left-long › Vector », et sa phrase dit « fill » sans nommer de token ; la seconde garde son token et dit « 1 variant ». Chaque carte a Sélectionner ; son clic vise les calques peints, pas le layer de l’icône.',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: constatsDIcones } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'c-afaire-axe-non-expose', titre: 'À faire dans Figma, un axe de wrapper qu’on ne choisit pas depuis le composant', quand: 'Button est analysé ; `.sizeWrapperButton` porte `Size` et son instance n’est exposée dans aucun variant. Le panneau montre Tout.',
    regarder: 'Une carte « Vérifier » : « La propriété `Size` de `.sizeWrapperButton` ne se choisit pas depuis Button. » ; le statut dit « Dans Figma, exposez les propriétés de `.sizeWrapperButton` (Expose properties from nested instances) » ; Sélectionner vise l’instance du wrapper.',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [constatDAxeNonExpose] } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'c-afaire-cascade-des-variants', titre: 'À faire dans Figma, des tokens de couleur qui ne correspondent à aucun variant', quand: 'Alert est analysé ; `Style` vaut Info, Success, Warning ou Danger et les tokens écrivent ces valeurs à la place de la couleur. Le panneau montre Tout.',
    regarder: 'Une seule carte « Vérifier » : « 32 tokens de couleur sur 32 ne correspondent à aucun variant. Les valeurs de `Style` sont écrites dans les tokens à la place de la couleur. » ; le statut dit « Vérifiez le nom des propriétés et des tokens » ; aucune carte de valeur sans token, de token sans variant ni de variant sans token ne l’accompagne.',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [constatDeCascade] } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'q-fusionnee', titre: 'Question à deux segments faux, layer masqué', quand: 'Le designer choisit la puce Couleurs ; le layer message est masqué et sa liaison se trompe d’état et de rôle.',
    regarder: 'Sous la ligne grise de la question, « Le layer message est masqué. » puis « La correction règle aussi rôle border. » ; les deux candidats gardent leurs boutons, aucun n’est choisi d’avance.',
    existe: true,
    atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [questionFusionnee] } }, ignores([]), { clic: '.bouton-panneau' }, { clic: '.puce-element[data-element="couleurs"]' }],
  },
  {
    id: 'c-afaire', titre: 'À faire dans Figma', quand: 'Alert est analysé ; le panneau montre Tout. Un constat est déjà ignoré.',
    regarder: 'Les constats à faire en fin de leur section ; sur chaque carte un liseré, une icône et un mot de la couleur du type (octogone rouge, triangle orange, cercle jaune) ; la phrase, le lieu, où régler ; en bas la section Ignorés et une carte muette.',
    existe: true, atteinte: [...ouvrirLePanneau, tout],
  },
  {
    id: 'u4-selectionner', titre: 'Un constat qui vise un layer', quand: 'Le Bloquant « variable disparue » vise le layer container ; le panneau montre Tout.',
    regarder: 'La rangée d’actions, dernière place de la carte, porte le bouton Sélectionner ; les cartes sans layer n’ont pas ce bouton.',
    existe: true, atteinte: panneauAvecLayers,
  },
  {
    id: 'u4-selectionnes', titre: 'Layers sélectionnés', quand: 'Le designer clique Sélectionner ; le plugin sélectionne le layer container dans Figma.',
    regarder: 'Le bouton dit Sélectionnés et se grise.',
    existe: true, atteinte: [...panneauAvecLayers, selectionner],
  },
  {
    id: 'u4-reactive', titre: 'Sélection changée dans Figma', quand: 'Le designer choisit un autre layer dans Figma : le sandbox envoie la nouvelle sélection.',
    regarder: 'Le bouton redit Sélectionner et redevient actif.',
    existe: true, atteinte: [...panneauAvecLayers, selectionner, { message: { type: 'selection', sujet: { id: alertCorrections.sujet.id, portee: alertCorrections.sujet.id }, ignores: 0, origine: 'figma' } }],
  },
  {
    id: 'i-ignore', titre: 'Un constat ignoré', quand: 'Le designer clique Ignorer, écrit une justification, puis clique de nouveau ; le sandbox rend la liste des constats ignorés.',
    regarder: 'Le constat quitte sa section et rejoint Ignorés, en carte muette ; la puce de son élément compte un point de moins.',
    existe: true, atteinte: [...ouvrirLePanneau, tout, { clic: '.carte-constat-actions .btn-texte' }, justifier, { clic: '.carte-constat-actions .btn-texte' }, ignores([ignore.id, rangement.id])],
  },
  {
    id: 'i-rendu', titre: 'Un constat rendu', quand: 'Le designer clique Ne plus ignorer ; le sandbox rend la liste vidée.',
    regarder: 'Le constat revient dans sa section ; la section Ignorés disparaît ; la puce de son élément compte un point de plus.',
    existe: true, atteinte: [...ouvrirLePanneau, tout, { clic: '.carte-constat-muette .btn-texte' }, ignores([])],
  },
  {
    id: 'i-tous-ignores', titre: 'Tous les constats ignorés', quand: `Le designer a ignoré les ${AIGNORER} points de la liste ; le sandbox rend la liste des ignorés avec le dernier.`,
    regarder: `La ligne « Aucun constat visible, ${AIGNORER} ignorés. » ; ni sommaire, ni section tenue, ni pied de corrections, ni « Aucun constat » en vert ; la section Ignorés garde ses ${AIGNORER} cartes muettes, chacune avec « Ne plus ignorer ».`,
    existe: true, atteinte: [...ouvrirLePanneau, tout, ignores(constatsDeQuestions.map((constat) => constat.id))],
  },
  {
    id: 'i-garder', titre: 'Une icône qui garde la couleur de son composant', quand: 'Alert est analysé ; l’icône garde sa couleur d’Icon, liée à un token. Le panneau montre Tout.',
    regarder: 'La carte porte « Garder la couleur d’Icon » en bouton principal, puis Sélectionner ; Ignorer est sous « ⋯ ».',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [constatDIconeAGarder] } }, ignores([]), { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'i-gardee', titre: 'Une couleur gardée telle quelle', quand: 'Le designer a gardé la couleur d’Icon ; le sandbox rend la liste avec ce constat dans les gardés.',
    regarder: 'Sous « Gardés tels quels », une carte muette « Gardé tel quel » avec « Ne plus garder » ; aucune section Ignorés, aucune justification.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [constatDIconeAGarder] } }, gardeeTelleQuelle, { clic: '.bouton-panneau' }, tout],
  },
  {
    id: 'i-perimee', titre: 'À faire d’une analyse périmée', quand: 'Le designer change la sélection dans Figma : l’analyse est périmée.',
    regarder: 'L’alerte « Le composant a changé depuis l’analyse » ; les cartes restent, Ignorer et Ne plus ignorer sont inactifs.',
    existe: true, atteinte: [...ouvrirLePanneau, tout, perime('selection')],
  },
].map((etat) => ({ ...etat, disposition: 'etroite' }));

module.exports = { ETATS, constatsDeRegles };
