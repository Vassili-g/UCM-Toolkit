/**
 * Les états des questions du panneau des constats, et les données d'Alert que `ignores.cjs` reprend : les 9 constats à
 * correction de `corrections.cjs` (4 cartes), deux questions du moteur et les douze constats à faire dans Figma de la maquette.
 *
 * La maquette montre trois questions ; la troisième, « Préparer les tokens du stroke », est celle de la préparation (lot U8), que
 * le kit ne pose pas comme une question de constat. Les constats à faire sont ceux que le kit produit : leurs phrases viennent des
 * faits du constat, comme dans le plugin.
 */
const { IDENTITE } = require('../composant/donnees.cjs');
const { preferences, etroite, choisir, composant, apercu } = require('./aide.cjs');
const { alertCorrections, constatsAlert, aucunIgnore, perime } = require('./corrections.cjs');

const nom = (severity, style) => `Severity=${severity}, Variant=${style}`;
const constat = (id, code, type, famille, faits, variants = [], layers = [], reste = {}) => ({ id, code, type, famille, variants, layers, faits, ...reste });

const corrections = constatsAlert.filter((entree) => entree.correction);
const LAYER_TITLE = 'alert:l:title';

/** Une liaison manquante : le layer title n'a pas de variable, le moteur en propose deux. */
const questionDeTitre = constat('C15:title', 'C15', 'corriger', 'liaisons', { calque: 'title', champ: 'fills' }, [nom('info', 'standard')], [LAYER_TITLE], {
  question: { id: 'q:C15:title', candidats: [{ cle: 'cle-title', nom: 'alert/colors/info/standard/title' }, { cle: 'cle-foreground', nom: 'alert/colors/info/standard/foreground' }] },
});
/** Un nom de valeur : les tokens disent `outline`, quatre variants disent `Outlined`. */
const questionDeNom = constat('C12:outlined', 'C12', 'corriger', 'variants', { jeu: 'Alert', propriete: 'Variant', avant: 'Outlined' },
  ['info', 'error', 'success', 'warning'].map((severity) => nom(severity, 'outlined')), [], { question: { id: 'q:C12:outlined', candidats: [{ nom: 'outline' }] } });

/** Ce que le sandbox rend à `repondre` pour la première question : une liaison exacte, que Corrections reprend. */
const correctionDeTitre = {
  id: 'q:C15:title', sorte: 'liaison', cible: { layer: LAYER_TITLE, champ: 'fills' }, avant: null, apres: { cle: 'cle-title', nom: 'alert/colors/info/standard/title' },
  aRelire: { axes: { Severity: 'info', Variant: 'standard' }, regle: 'Le designer a choisi ce token parmi les candidats du moteur.', avant: null },
};

/** Les douze constats à faire dans Figma de la maquette, dans l'ordre de ses cinq intertitres. */
const aFaire = [
  constat('C44:rangement', 'C44', 'corriger', 'tokens', {
    titre: 'Les tokens d’Alert sont rangés sous `colors`. UCM attend `color`.', action: 'Se règle dans le fichier des tokens, onglet Corrections', elements: '36 tokens',
  }),
  constat('C42:gap', 'C42', 'corriger', 'liaisons', {
    titre: '`alert/size/gap` vise une primitive au lieu de layout.', action: 'Se règle dans le fichier des tokens, onglet À faire dans Figma', calque: 'container',
  }),
  constat('C41:bordure', 'C41', 'bloquant', 'liaisons', {
    titre: 'Une variable liée a disparu de la library.', action: 'Publiez la library, ou liez une autre variable', calque: 'container', elements: 'colors/info/filled/border',
  }),
  constat('C32:filled', 'C32', 'verifier', 'tokens', { token: 'alert/warning/filled', motif: 'sans-variant' }),
  constat('C31:filled', 'C31', 'verifier', 'variants', { Severity: 'warning', Variant: 'filled' }),
  constat('C42:icone', 'C42', 'verifier', 'variants', { titre: 'L’icône de Severity=info, Variant=filled prend une couleur que les 10 autres variants n’emploient pas.', action: 'Vérifiez la couleur dans Figma', calque: 'icon' }, [nom('info', 'filled')]),
  constat('C49:message', 'C49', 'corriger', 'contraste', { usage: 'texte', champ: 'fills', calque: 'message', mode: 'Dark', rapport: 3.9, seuil: 4.5, premierPlan: '#C98C5A', fond: '#3C2A1E', rapports: '[["Light",7.1],["Dark",3.9]]' }, [nom('warning', 'standard')]),
  constat('C50:stroke', 'C50', 'corriger', 'contraste', { usage: 'stroke', champ: 'strokes', calque: 'container', rapport: 2.4, seuil: 3, premierPlan: '#5A7FA8', fond: '#1E2A3C' }, ['info', 'error', 'success', 'warning'].map((severity) => nom(severity, 'outlined'))),
  constat('C49:degrade', 'C49', 'info', 'contraste', { cause: 'degrade', champ: 'fills', usage: 'texte', calque: 'container' }, [nom('error', 'filled')], [], { limite: true }),
  constat('C64:message', 'C64', 'verifier', 'typographie', { calque: 'message', motif: 'style-different', styleAttendu: 'Body/Small', styleLu: 'Body/Large' }, [nom('success', 'standard')]),
  constat('C66:icone', 'C66', 'verifier', 'typographie', { calque: 'icon', motif: 'pas-une-instance' }, [nom('info', 'filled')]),
  constat('C35:masque', 'C35', 'verifier', 'visibilite', {
    titre: 'Message de l’exporteur : layer masqué sans propriété, icon-close. Associez une boolean property ou une variable, puis réexportez.', action: 'À faire dans Figma',
  }),
];

/** Un constat que le designer a ignoré : le stroke de error et outlined est plus fin que les autres. */
const ignore = constat('C51:fin', 'C51', 'verifier', 'contraste', { titre: 'Le stroke de Severity=error, Variant=outlined est plus fin que les autres.' });

const constatsDeQuestions = [...corrections, questionDeTitre, questionDeNom, ...aFaire, ignore];
const analyseDeQuestions = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsDeQuestions, lecture: null, variants: require('../composant/donnees.cjs').analyseAlert.variants };
const ignoresDeQuestions = { type: 'ignores', analyse: IDENTITE, constats: [ignore.id] };

/**
 * Le nommage des calques (P37), sur un composant inventé : C89 pose une question à champ libre par frame, C90 propose une correction
 * exacte (le texte prend le nom de sa propriété), C91 demande un seul nom pour une icône nommée autrement d'un variant à l'autre.
 * Les clés de cible sont celles que `cleDeCible` écrit.
 */
const INFO = nom('info', 'standard');
const SUCCES = nom('success', 'standard');
const cibleDeNom = (layers, noms, extra = {}) => ({ layers, variants: [INFO], type: 'FRAME', noms, presents: [], ...extra });
const nomDeCalque = (id, avant, apres, layers) => ({
  id, sorte: 'nom-de-calque', cible: { layer: layers[0], layers }, avant, apres: { nom: apres }, aRelire: { regle: 'Le designer a écrit ce nom pour ce layer.', avant },
});
const nommageC89 = constat('C89:Alert', 'C89', 'corriger', 'export', {
  proprietaire: 'Alert', calques: 2, calque1: 'Frame 12 (FRAME)', variants1: INFO, calque2: 'Group 2 (GROUP)', variants2: SUCCES,
}, [INFO, SUCCES], ['alert:l:gauche', 'alert:l:haut'], {
  question: { id: 'C89:Alert', candidats: [], saisie: { cibles: [cibleDeNom(['alert:l:gauche'], ['Frame 12']), cibleDeNom(['alert:l:haut'], ['Group 2'], { type: 'GROUP', variants: [SUCCES] })] } },
});
const nommageC90 = constat('C90:Alert', 'C90', 'verifier', 'export', {
  proprietaire: 'Alert', textes: 1, texte1: 'Click me (Label#234:0)', variants1: `${INFO}, ${SUCCES}`,
}, [INFO, SUCCES], ['alert:l:title'], { corrections: [nomDeCalque('C90:Alert:alert:l:title', 'Click me', 'Label', ['alert:l:title'])] });
const nommageC91 = constat('C91:Alert', 'C91', 'verifier', 'export', {
  proprietaire: 'Alert', references: 1, reference1: 'Show icon#9:0', noms1: `Icon left (${INFO}) ; Icon (${SUCCES})`,
}, [INFO, SUCCES], ['alert:l:centre'], {
  question: { id: 'C91:Alert', candidats: [], saisie: { cibles: [cibleDeNom(['alert:l:centre'], ['Icon left', 'Icon'], { presents: ['Icon left', 'Icon'], variants: [INFO, SUCCES] })] } },
});
const analyseDeNommage = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [nommageC89, nommageC90, nommageC91], lecture: null, variants: require('../composant/donnees.cjs').analyseAlert.variants };
const puceTokens = { clic: '.puce-element[data-element="tokens"]' };

/**
 * Deux mots que le kit ne reconnaît pas dans le nom d'un token (P55, C32) : « Unselected » n'a aucun candidat recommandé, « Selected » est le nom d'une propriété
 * de la pièce, dont la valeur true est recommandée. Les phrases de la carte viennent du kit ; les candidats suivent l'interface du plan.
 */
const motInconnu = (mot, token, recommande) => constat(`C32:mot-inconnu:${mot.toLowerCase()}`, 'C32', 'verifier', 'tokens', { motif: 'mot-inconnu', mot, token, tokens: 1 }, [], [], {
  question: {
    id: `C32:mot-inconnu:${mot.toLowerCase()}`,
    candidats: [
      { nom: 'Selected = false', cle: '.Cellule/Selected\u0000false' }, { nom: 'Selected = true', cle: '.Cellule/Selected\u0000true', ...(recommande ? { recommande: true } : {}) },
      { nom: 'Size = Small', cle: '.Cellule/Size\u0000Small' }, { nom: 'Size = M', cle: 'Size\u0000M' }, { nom: 'Aucune valeur', cle: '' },
    ],
  },
});
const motUnselected = motInconnu('Unselected', 'Alert/Info/Cellule/Color/Unselected/background', false);
const motSelected = motInconnu('Selected', 'Alert/Info/Cellule/Color/Selected/background', true);
const analyseDeMots = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [motUnselected, motSelected], lecture: null, variants: require('../composant/donnees.cjs').analyseAlert.variants };
const motRetenu = { message: { type: 'question-repondue', analyse: IDENTITE, question: motUnselected.question.id, correction: {
  id: motUnselected.question.id, sorte: 'mot-de-variante', cible: { layer: 'alert-set', champ: 'mots' }, avant: 'Unselected',
  apres: { nom: 'Selected = false', cle: '.Cellule/Selected\u0000false' }, aRelire: { regle: 'Le designer a dit ce que ce mot du nom désigne.', avant: 'Unselected' },
} } };
const cibleRepondue = { message: { type: 'question-repondue', analyse: IDENTITE, question: 'C89:Alert:cible:0', correction: nomDeCalque('C89:Alert:cible:0', 'Frame 12', 'badge', ['alert:l:gauche']) } };

/** Deux propriétés qu'une instance exposée remonte (C105) : la taille d'une icône, et l'échange d'une icône que les règles fixent. */
const proprieteExposee = (propriete, proprieteFigma, nature, reponses, faits = {}) => constat(`C105:alert-set:${propriete}`, 'C105', 'corriger', 'regles', {
  proprietaireId: 'alert-set', composant: 'Alert', calque: 'icon', propriete, proprieteFigma, composantDeLInstance: 'Icon', nature, editionIcone: 1, regleIcone: 'regle-icon-piece', avantTaille: '[true,true,true]', avantIcone: '[true,true,true]', ...faits,
}, [INFO, SUCCES], ['alert:l:icon'], {
  gardable: true,
  question: { id: `C105:alert-set:${propriete}`, candidats: [{ cle: 'modifiable', nom: reponses[0] }, { cle: 'fixe', nom: reponses[1] }] },
});
const analyseDeProprietesExposees = { ...analyseDeMots, constats: [
  // La propriété d’une pièce interne : sa règle va dans le bloc de la pièce, ailleurs que celui d’Alert.
  proprieteExposee('iconSize', 'Size', 'taille', ['La taille de l’icône doit être modifiable', 'La taille de l’icône reste toujours la même'], { valeurCommune: 'M', proprietaireId: 'piece-taille', composant: '.pieceTaille' }),
  proprieteExposee('icon', 'Icon', 'icone', ['L’icône doit être modifiable', 'L’icône de chaque variante reste toujours la même'], { strict: 1 }),
] };

const ouvrirLePanneau = [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections), { message: analyseDeQuestions }, { message: ignoresDeQuestions }, { clic: '.bouton-panneau' }];
const puceCouleurs = { clic: '.puce-element[data-element="couleurs"]' };

/** Les deux réponses remplissent la règle de la pièce. */
const QUESTION_DE_TAILLE = 'C105:alert-set:iconSize';
const ouvrirLesProprietes = [...ouvrirLePanneau.slice(0, 5), { message: analyseDeProprietesExposees }, { clic: '.bouton-panneau' }];
const cocherLaReponse = (rang) => ({ clic: `[data-question="${QUESTION_DE_TAILLE}"] .carte-constat-reponse:nth-of-type(${rang}) input` });
const regleTiree = { message: { type: 'question-repondue', analyse: IDENTITE, question: QUESTION_DE_TAILLE, correction: {
  id: QUESTION_DE_TAILLE, sorte: 'regles', cible: { layer: 'piece-taille', champ: 'taille' }, avant: 'regle-icon-piece', apres: { nom: 'choix-icone', cle: 'icon', valeur: 'strict' }, aRelire: { avant: '[true,true,true]', regle: '@icons' },
} } };
const regleModifiable = { message: { ...regleTiree.message, correction: { ...regleTiree.message.correction, apres: { ...regleTiree.message.correction.apres, valeur: 'modifiable' } } } };
const analyseAncienKit = { ...analyseDeProprietesExposees, constats: [ { ...analyseDeProprietesExposees.constats[0], faits: { ...analyseDeProprietesExposees.constats[0].faits, editionIcone: 0, ancienKit: 1 } } ] };
const migration = {
  ...analyseDeProprietesExposees.constats[0], id: 'C106:piece-taille:iconSize', code: 'C106', question: undefined,
  correction: { ...regleTiree.message.correction, id: 'C106:piece-taille:iconSize', cible: { layer: 'piece-taille', layers: ['regle-fixe'], champ: 'taille' }, aRelire: { ...regleTiree.message.correction.aRelire, reference: 'iconSize' } },
};
const reglesAjoutees = { message: { type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 1, sautees: [], resume: '1 règle remplie', blocs: ['piece-taille'] } };
const repondue = { message: { type: 'question-repondue', analyse: IDENTITE, question: 'q:C15:title', correction: correctionDeTitre } };
const proche = {
  ...questionDeTitre, id: 'C29:proche', code: 'C29', famille: 'tailles',
  faits: { calque: 'container', champ: 'cornerRadius', valeur: 13, proche: 1 }, layers: ['alert:l:container'],
  question: { id: 'q:C29:proche', candidats: [{ cle: 'radius14', nom: 'alert/size/radius', valeur: 14 }] },
};

const ETATS = [
  {
    id: 'c-questions', titre: 'Questions du composant', quand: 'Alert est analysé ; le designer choisit la puce Couleurs.',
    regarder: 'La carte commune montre les candidats dans un encart de choix. Le premier candidat est choisi. Lier répond avec le choix retenu. Sélectionner et Plus tard restent visibles. Ne plus proposer et Ignorer sont dans le menu.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs],
  },
  {
    id: 'q-gestes', titre: 'Les trois gestes d’une question', quand: 'Alert est analysé ; le designer choisit la puce Couleurs.',
    regarder: 'Plus tard reporte la question pour la session. Le menu range Ne plus proposer (pour la proposition), puis Ignorer (pour le fichier). Lier répond avec le choix retenu.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs],
  },
  {
    id: 'q-ignoree', titre: 'Question ignorée', quand: 'Le designer clique Ignorer sur la question du layer title, écrit une justification, puis clique de nouveau ; le sandbox rend la liste des constats ignorés.',
    regarder: 'La carte quitte les questions ; le constat rejoint Ignorés, en carte muette avec Ne plus ignorer et le titre de la question ; la question du nom de valeur reste à trancher.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs, { clic: '[data-question] .carte-constat-plus' }, { clic: '[data-question] [role="menuitem"]:last-child' }, { saisie: { dans: '.carte-constat-justification:not([hidden]) textarea', valeur: 'Le titre garde la couleur du fond voulue par le produit.' } }, { clic: '[data-question] [role="menuitem"]:last-child' }, { message: { type: 'ignores', analyse: IDENTITE, constats: [ignore.id, questionDeTitre.id] } }],
  },
  {
    id: 'c-tranchee', titre: 'Question répondue', quand: 'Le designer lie title au token proposé ; le sandbox rend la correction exacte.',
    regarder: 'La question de title garde sa carte et ses radios, le token choisi coché. Sous les radios, l’encart avant et après porte sa case cochée. Appliquer remplace Lier, Annuler la réponse remplace Plus tard. La puce garde le même nombre de points et le pied compte la ligne.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs, { clic: '[data-question] .btn-secondary' }, repondue],
  },
  {
    id: 'q-annulee', titre: 'Réponse annulée', quand: 'Le designer annule sa réponse ; le sandbox retire la correction.',
    regarder: 'La carte perd son encart avant et après ; Lier et Plus tard reviennent ; le pied ne compte plus la ligne.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs, { clic: '[data-question] .btn-secondary' }, repondue, { clic: '[data-reponse] .carte-constat-actions > .btn-texte:nth-child(3)' }, { message: { type: 'question-repondue', analyse: IDENTITE, question: 'q:C15:title', correction: null } }],
  },
  {
    id: 'q-plus-tard', titre: 'Question reportée', quand: 'Le designer reporte une question de liaison.',
    regarder: 'La carte atténuée passe en fin de liste. Sa tête dit Plus tard. Elle ne montre aucun choix. Répondre maintenant la ramène à sa place.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs, { clic: '[data-question] .carte-constat-actions > .btn-texte:nth-child(3)' }],
  },
  {
    id: 'q-token-proche', titre: 'Token de taille proche', quand: 'Le rayon de 13 px a un seul candidat de 14 px.',
    regarder: 'Le candidat est choisi. Sa méta dit 14 px, +1 px. La conséquence dit que Lier change le rendu de ce layer.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeQuestions, constats: [proche] } }, { clic: '.bouton-panneau' }, { clic: '.puce-element[data-element="tailles"]' }],
  },
  {
    id: 'c-nommage-des-calques', titre: 'Nommage des calques', quand: 'Un composant inventé garde deux frames aux noms par défaut, un texte qui suit son contenu et une icône nommée autrement d’un variant à l’autre ; le designer choisit la puce Tokens.',
    regarder: 'Une carte à champ libre par frame (« Nommer le layer « Frame 12 » », champ vide, Renommer inactif) ; une carte pour l’icône aux deux noms, avec « Noms actuels » ; la correction « Renommer « Click me » en « Label » » arrive décochée, avec la carte de son constat sous elle ; Sélectionner vise les layers de la cible.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeNommage }, { clic: '.bouton-panneau' }, puceTokens],
  },
  {
    id: 'q-nommage-refuse', titre: 'Nom de layer refusé', quand: 'Le designer écrit « Frame 3 » pour la première frame ; le sandbox refuse le nom que Figma donne par défaut.',
    regarder: 'La carte de la première frame reste à trancher et dit « Ce nom est celui que Figma donne par défaut. Écrivez un nom qui dit le rôle du layer. » ; la seconde carte n’a pas bougé ; Corrections ne gagne aucune carte.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeNommage }, { clic: '.bouton-panneau' }, puceTokens, { saisie: { dans: '[data-question="C89:Alert:cible:0"] .carte-constat-saisie', valeur: 'Frame 3' } }, { message: { type: 'question-repondue', analyse: IDENTITE, question: 'C89:Alert:cible:0', correction: null, refus: 'nom-par-defaut' } }],
  },
  {
    id: 'c-nommage-repondu', titre: 'Nom de layer saisi', quand: 'Le designer écrit « badge » pour la première frame ; le sandbox rend la correction exacte.',
    regarder: 'La carte de la première frame garde sa place : le champ grisé dit « badge », l’encart coché dit Frame 12 puis badge, Appliquer et Annuler la réponse suivent. La seconde frame garde son champ.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeNommage }, { clic: '.bouton-panneau' }, puceTokens, cibleRepondue],
  },
  {
    id: 'q-mot-inconnu', titre: 'Mot inconnu du nom d’un token', quand: 'Deux tokens portent un mot que le kit ne reconnaît pas (Unselected, Selected) ; le designer choisit la puce Tokens.',
    regarder: 'Une carte par mot. Le token cité met le mot en surbrillance ; la liste « Désigne » donne une valeur par ligne, avec le composant qui la porte, puis « Aucune valeur ». Sans valeur cochée d’avance (Unselected), la carte n’a pas de bouton Retenir : cocher répond. La valeur true du mot Selected est cochée d’avance et garde Retenir. Plus tard et le menu ⋯ restent, Sélectionner est absent.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeMots }, { clic: '.bouton-panneau' }, puceTokens],
  },
  {
    id: 'c-mot-retenu', titre: 'Mot retenu', quand: 'Le designer retient « Selected = false » pour le mot Unselected ; le sandbox rend la correction exacte.',
    regarder: 'La carte du mot Unselected garde ses radios, la valeur choisie cochée ; l’encart coché donne le token puis la valeur ; Appliquer et Annuler la réponse suivent. La question du mot Selected reste à trancher.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeMots }, { clic: '.bouton-panneau' }, puceTokens, motRetenu],
  },
  {
    id: 'q-propriete-exposee', titre: 'Propriété exposée', quand: 'Alert montre la taille et l’échange de son instance d’icône ; le designer ouvre le panneau des constats.',
    regarder: 'Une carte par propriété, avec deux réponses, aucune cochée et aucun bouton principal : cocher vaut réponse. La première propriété est celle de la pièce .pieceTaille.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseDeProprietesExposees }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'q-propriete-repondue', titre: 'Propriété exposée répondue', quand: 'Le designer coche « La taille de l’icône reste toujours la même » ; le sandbox rend le choix à écrire dans @icons.',
    regarder: 'La même carte : la réponse reste cochée, l’encart avant et après porte sa case cochée, la conséquence nomme le bloc de règles de .pieceTaille. Appliquer, Sélectionner, Montrer le bloc de règles et Annuler la réponse ; aucune autre carte n’apparaît et la puce garde 2.',
    existe: true, atteinte: [...ouvrirLesProprietes, cocherLaReponse(2), regleTiree],
  },
  {
    id: 'q-propriete-gardee', titre: 'Taille modifiable', quand: 'Le designer coche « La taille de l’icône doit être modifiable ».',
    regarder: 'L’encart coché dit aucune réponse puis taille modifiable. Appliquer et Annuler la réponse restent sur la carte.',
    existe: true, atteinte: [...ouvrirLesProprietes, cocherLaReponse(1), regleModifiable],
  },
  {
    id: 'q-propriete-appliquee', titre: 'Règle écrite', quand: 'Le designer clique Appliquer ; le sandbox écrit la règle puis périme l’analyse.',
    regarder: 'La ligne du lot dit « 1 règle remplie » avec Montrer le bloc de règles. La carte reste à sa place, marquée Appliquée, radios grisés, avec Sélectionner et Montrer le bloc de règles.',
    existe: true, atteinte: [...ouvrirLesProprietes, cocherLaReponse(2), regleTiree, { clic: '[data-reponse] [data-action="appliquer"]' }, reglesAjoutees, { message: { type: 'perime', analyse: IDENTITE, cause: 'ecriture' } }],
  },
  {
    id: 'q-propriete-ancien-kit', titre: 'Kit de règles ancien', quand: 'Le kit du fichier n’a pas les deux calques de taille.',
    regarder: 'La carte demande de mettre le kit à jour. La réponse modifiable propose Garder tel quel.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: analyseAncienKit }, { clic: '.bouton-panneau' }, cocherLaReponse(1)],
  },
  {
    id: 'c-migration-icone', titre: 'Choix fixe dans @icons', quand: 'Une règle @fixed fixe la taille de l’icône dans un kit actuel.',
    regarder: 'La correction est décochée. La carte explique le déplacement du choix vers @icons et nomme le bloc de la pièce.',
    existe: true, atteinte: [...ouvrirLePanneau.slice(0, 5), { message: { ...analyseDeProprietesExposees, constats: [migration] } }, { clic: '.bouton-panneau' }],
  },
  {
    id: 'q-perimee', titre: 'Questions d’une analyse périmée', quand: 'Le designer change la sélection dans Figma : l’analyse est périmée.',
    regarder: 'L’alerte « Le composant a changé depuis l’analyse » ; les questions restent lisibles sous la note « Les constats datent d’avant le changement. », leurs boutons sont inactifs.',
    existe: true, atteinte: [...ouvrirLePanneau, puceCouleurs, perime('selection')],
  },
].map((etat) => ({ ...etat, disposition: 'etroite' }));

module.exports = { ETATS, constatsDeQuestions, analyseDeQuestions, ignoresDeQuestions, ouvrirLePanneau, ignore, aucunIgnore };
