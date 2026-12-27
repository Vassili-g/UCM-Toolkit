/** Les états de la vue Composant, dans la fenêtre étroite. */
const { composantSansVariant, alertEnJeu, alertEnErreur, analyseAlert, analyseSansVariants, enButton, analyseButton } = require('../composant/donnees.cjs');
const { preferences, etroite, choisir, sansSelection, composant, apercu, ouvrir, ligne, calqueNomme, alert, stressTest, bouton, tag, avatar, alertAvecEcart } = require('./aide.cjs');

const configurationDesTokens = {
  type: 'configuration', library: { cle: 'Atelier', nom: 'Atelier', liaisons: 3 }, candidates: [{ cle: 'Atelier', nom: 'Atelier', liaisons: 3 }], niveau: 'AA',
  collections: [
    { nom: 'Btn', library: null, cochee: false, groupes: [] },
    { nom: 'Couleurs', library: null, cochee: false, groupes: [] },
    { nom: 'Tokens', library: 'Atelier', cochee: false, groupes: [{ nom: 'base', nombre: 42 }, { nom: 'feedback', nombre: 24 }, { nom: 'button', nombre: 36 }] },
  ],
  composant: { cle: 'cle-alert', nom: 'Alert', unites: ['Tokens/feedback'] },
  composants: [{ cle: 'cle-alert', nom: 'Alert', unites: ['Tokens/feedback'] }, { cle: 'cle-button', nom: 'Button', unites: ['Tokens/button'] }],
  choixDuFichier: ['Btn'],
};
const ouvrirLesTokens = (message) => [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu),
  { clic: '.barre .icon-button[aria-label="Configuration"]', attendre: '.config-liste' },
  { message }, { clic: '#onglet-composants' }];

const reglesProposees = [
  { source: 'Mode', cible: 'Couleurs', type: 'COLOR', alias: 412, sur: 499 },
  { source: 'Mode', cible: 'Mode', type: 'COLOR', alias: 64, sur: 499 },
  { source: 'Mode', cible: 'Marques', type: 'COLOR', alias: 3, sur: 499 },
  { source: 'Btn', cible: 'Mode', type: null, alias: 36, sur: 40 },
];
const ouvrirLaLibrary = (regles) => [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu),
  { clic: '.barre .icon-button[aria-label="Configuration"]', attendre: '.config-liste' },
  { message: configurationDesTokens }, { clic: '#onglet-library' }, { message: regles }];

/** La library inventée de la maquette 8.9 de P58 : deux palettes suivent les modes de Mode, trois dossiers de styles ceux de Mise en page. */
const STYLES_DE_LA_LIBRARY = ['Titre/Grand', 'Titre/Moyen', 'Titre/Petit', 'Corps/Grand', 'Corps/Normal', 'Corps/Petit', 'Corps/Fort', 'Libellé/Grand', 'Libellé/Normal', 'Libellé/Petit', 'Lien/Normal', 'Lien/Petit'];
const ECRANS = ['Mobile', 'Tablette', 'Bureau'];
const regle = (source, cible, type = 'COLOR') => ({ source, cible, type });
const library = {
  type: 'regles-d-alias', espaces: 4,
  rangees: [regle('Mode', 'Couleurs'), regle('Mode', 'Mode'), regle('Mise en page', 'Tailles', null)],
  proposees: [...reglesProposees.slice(0, 3), { source: 'Btn', cible: 'Mode', type: 'COLOR', alias: 36, sur: 40 }, { source: 'Mise en page', cible: 'Tailles', type: null, alias: 150, sur: 186 }],
  verifications: [
    { source: 'Mode', type: 'COLOR', variables: 23, aCocher: [regle('Mode', 'Couleurs')] },
    { source: 'Btn', type: 'COLOR', variables: 4, aCocher: [regle('Btn', 'Mode')] },
    { source: 'Mise en page', type: null, variables: 12, aCocher: [regle('Mise en page', 'Tailles', null)] },
  ],
  dossiersDesAlias: [{ ...regle('Mode', 'Couleurs'), dossiers: ['atelier', 'boreal'], associations: [{ dossier: 'atelier', mode: 'm1' }, { dossier: 'boreal', mode: 'm2' }] }],
  dossiersDeComposants: { choisis: [{ collection: 'Mode', dossier: 'clair/pieces' }], proposes: [{ collection: 'Mode', dossier: 'clair/pieces', sousDossiers: 26 }, { collection: 'Mise en page', dossier: 'gabarits', sousDossiers: 17 }] },
  dossiersHorsRegle: [{ source: 'Mise en page', type: null, dossier: 'texte', nombre: 24, ailleurs: 150, ailleursSur: 162 }],
  collectionsDesModes: [
    { cle: 'mode', nom: 'Mode', modes: [{ id: 'm1', nom: 'Atelier' }, { id: 'm2', nom: 'Boreal' }] },
    { cle: 'mise-en-page', nom: 'Mise en page', modes: ECRANS.map((nom, rang) => ({ id: `l${rang + 1}`, nom })) },
  ],
  paires: [{ collection: 'Mode', a: 'clair', b: 'sombre', communs: 118, union: 121, differences: 3, gardees: 1 }],
  choixDePaires: [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: ['nom:sombre/puce/inactive'] }],
  jeux: STYLES_DE_LA_LIBRARY.map((nom) => ({ nom, dossiers: ECRANS, nombre: 3, gardees: 0 })),
  exempleDeStyles: { nom: 'Titre/Grand', dossiers: ECRANS, styles: ECRANS.map((dossier) => `${dossier}/Titre/Grand`) },
  champsDesJeux: [['famille', 0], ['graisse', 1], ['taille', 12], ['interligne', 11], ['espacement', 0], ['espacement-des-paragraphes', 0], ['retrait-des-paragraphes', 0]]
    .map(([cle, differents]) => ({ cle, differents, identiques: 12 - differents, sur: 12 })),
  choixDesJeux: { champs: ['famille', 'graisse'], espaces: false, exceptions: [] },
};
const ouvrirEtDeplier = (regles) => [...ouvrirLaLibrary(regles), { clic: '.config-modes .config-depliage' }];

const { variantesLibresAConfigurer } = require('@ucm-kit/core/controles');
const mots = { Severity: { success: 'positive', warning: 'caution' } };
const valeursDeSeverity = ['info', 'success', 'warning', 'error'];
const variantes = (declares) => variantesLibresAConfigurer({ jeu: { nom: 'Alert' }, proprietes: [{ nom: 'Severity', type: 'VARIANT', valeurs: valeursDeSeverity }], variants: [] }, [{ nom: 'Tokens', variables: ['info', 'positive', 'caution', 'danger'].map((mot) => ({ nom: `feedback/${mot}/background` })) }], ['Tokens/feedback'], declares);
const configurationDesMots = (declares) => ({ ...configurationDesTokens,
  composant: { ...configurationDesTokens.composant, mots: declares }, variantes: variantes(declares),
  composants: [configurationDesTokens.composants[0], { ...configurationDesTokens.composants[1], mots }],
});
// La fonction de Button (5.15) : propriétés State et Size, calques focus-ring et border dans les variantes du focus.
const fonctionProposee = { proprietes: [{ nom: 'State', valeurs: ['default', 'hover', 'pressed', 'focus', 'disabled'] }, { nom: 'Size', valeurs: ['small', 'large'] }], calques: [], placees: [] };
const configurationDeLaFonction = (reponses, calques = [], placees = []) => ({ ...configurationDesTokens,
  composant: { cle: 'cle-button', nom: 'Button', unites: ['Tokens/button'], ...(reponses ? { fonction: reponses } : {}) },
  composants: [{ cle: 'cle-button', nom: 'Button', unites: ['Tokens/button'] }], fonction: { ...fonctionProposee, calques, placees },
});
const { constatsAlert } = require('./corrections.cjs');
const fond = constatsAlert.find((constat) => constat.id === 'C16:9');
const c22Libre = { ...fond, id: 'C22:mot', code: 'C22', faits: { champ: 'fills', axe: 'Severity', valeur: 'success', segment: 'error', token: 'feedback/danger/background', mot: 'positive' },
  correction: { ...fond.correction, id: 'C22:mot', avant: 'feedback/danger/background', apres: { cle: 'positive', nom: 'feedback/positive/background' }, aRelire: { ...fond.correction.aRelire, avant: 'feedback/danger/background' } },
};

const ETATS = [
  { id: 'configuration-mots-retenus-ucm', titre: 'Composants en structure UCM, mots retenus', quand: 'Le designer a retenu Selected et nominatif pour StressTest.', regarder: 'Variantes de StressTest montre Selected avec .Cellule/Selected = true et nominatif sous Mots de description. Chaque ligne porte Retirer ce choix. Les collections et Autres composants sont cachés.', existe: true, atteinte: ouvrirLesTokens({ type: 'configuration', library: null, candidates: [], niveau: 'AA', composant: { cle: 'cle-stress', nom: 'StressTest', unites: [], mots: { '.Cellule/Selected': { true: 'Selected' } }, decoratifs: ['nominatif'] } }) },
  { id: 'configuration-mots-a-choisir', titre: 'Configuration, mots des variantes', quand: 'Seule info porte le même nom dans les tokens.', regarder: 'Variantes d’Alert suit Tokens d’Alert. info dit Même nom. Les trois autres listes arrivent sur À choisir.', existe: true, atteinte: ouvrirLesTokens(configurationDesMots({})) },
  { id: 'configuration-mots-choisis', titre: 'Configuration, mots choisis', quand: 'success prend positive et warning prend caution.', regarder: 'error propose danger et Aucun token. Le résumé de Button compte deux mots choisis.', existe: true, atteinte: ouvrirLesTokens(configurationDesMots(mots)) },
  { id: 'configuration-variante-sans-token', titre: 'Configuration, valeur sans token', quand: 'error ne porte aucun token propre.', regarder: 'La liste error montre Aucun token.', existe: true, atteinte: ouvrirLesTokens(configurationDesMots({ Severity: { ...mots.Severity, error: null } })) },
  { id: 'c22-mot-declare', titre: 'C22, mot choisi pour success', quand: 'Le fond de success lie le token danger de error.', regarder: 'La carte cite positive dans la Configuration. Le token frère est proposé et la case arrive décochée.', existe: true, atteinte: [...ouvrir(alertEnJeu), { message: { type: 'declaration', architecture: 'libre' } }, { message: { ...analyseAlert, architecture: 'libre', constats: [c22Libre] } }, { clic: '.bouton-panneau' }] },
  { id: 'configuration-fonction-a-choisir', titre: 'Configuration, fonction du composant à choisir', quand: 'Button est analysé et le designer n’a encore rien déclaré.', regarder: 'Fonction de Button suit Tokens de Button. La bascule Oui / Non n’a aucune réponse. Propriété des états arrive sur À choisir ; Valeur du focus, Valeur désactivée et Anneau du focus sont grisées.', existe: true, atteinte: ouvrirLesTokens(configurationDeLaFonction(null)) },
  { id: 'configuration-fonction-declaree', titre: 'Configuration, fonction du composant déclarée', quand: 'Le designer répond Oui, State, focus, disabled et focus-ring.', regarder: 'La bascule montre Oui. Les valeurs de State sont proposées dans les deux listes. Anneau du focus propose focus-ring, calque propre aux variantes du focus, avant border, puis Aucun anneau.', existe: true, atteinte: ouvrirLesTokens(configurationDeLaFonction({ interactif: true, proprieteDesEtats: 'State', valeurDuFocus: 'focus', valeurDesactivee: 'disabled', anneauDuFocus: 'focus-ring' }, ['focus-ring', 'border'])) },
  { id: 'configuration-couleurs-des-pieces', titre: 'Configuration, couleur des icônes et composants placés', quand: 'Button pose l’icône icon-left, instance de Icon/arrow-right, et le composant Spinner de ce fichier dans 12 variantes. Le designer répond « Couleur de Button » pour icon-left.', regarder: 'Sous les listes de la fonction, l’intertitre « Icônes et composants placés dans Button » ouvre deux lignes : icon-left avec son détail « Instance de Icon/arrow-right », Spinner avec « Composant de ce fichier, 12 variantes de Button le contiennent ». Chaque ligne a deux réponses, « Couleur de Button » et « Sa couleur ». icon-left montre « Couleur de Button » pressée, Spinner n’a aucune réponse.', existe: true, atteinte: ouvrirLesTokens(configurationDeLaFonction({ couleursDesPieces: { 'icon-left': 'composant' } }, [], [{ cle: 'icon-left', sorte: 'icone', composants: ['Icon/arrow-right'], variantes: 12, distante: false }, { cle: 'Spinner', sorte: 'piece', composants: ['Spinner'], variantes: 12, distante: false }])) },
  { id: 'composant-vide', titre: 'Aucun composant sélectionné', quand: 'Le fichier n’a aucune variable locale et rien n’est sélectionné.', regarder: 'La barre compacte et sa bascule sur « Composant », Analyser grisé, puis le pictogramme et « Sélectionnez un composant » ; ni arbre, ni onglets.', existe: true, atteinte: [preferences(), etroite, sansSelection] },
  { id: 'composant-lecture', titre: 'Lecture d’un composant', quand: 'Un composant vient d’être sélectionné.', regarder: 'La lecture s’annonce à la place de la liste.', existe: true, atteinte: [preferences(), etroite, choisir(alert)] },
  { id: 'composant-simple', titre: 'Composant simple', quand: 'Alert est sélectionné : 10 lignes.', regarder: 'Nom, variant, aperçu, composant imbriqué, puis une ligne par token, sections ouvertes.', existe: true, atteinte: ouvrir(alert) },
  { id: 'composant-chaine', titre: 'Chaîne dépliée', quand: 'Le rayon d’Alert est déplié.', regarder: 'Trois étapes, la valeur à copier, puis le libellé et le calque.', existe: true, atteinte: [...ouvrir(alert), ligne('components/alert/sizes/border-radius')] },
  { id: 'composant-style', titre: 'Style de texte déplié', quand: 'Body/Large est déplié.', regarder: 'Une ligne par champ : collections traversées et valeur.', existe: true, atteinte: [...ouvrir(alert), ligne('style:S:Body/Large')] },
  { id: 'composant-interrompu', titre: 'Chaîne interrompue', quand: 'Le texte de Tag vise une variable non lue.', regarder: '« interrompue » sur la ligne ; la chaîne s’arrête sur la cause, sans valeur.', existe: true, atteinte: [...ouvrir(tag), ligne('components/tag/outline/foreground')] },
  { id: 'composant-valeurs-sans-token', titre: 'Valeurs sans token', quand: 'Le pied de Tag est ouvert.', regarder: 'La section « Sans token » liste la marge posée à la main.', existe: true, atteinte: [...ouvrir(tag), { clic: '[data-focus="directes"]' }] },
  { id: 'composant-sans-token', titre: 'Composant sans token', quand: 'Avatar ne porte aucune variable.', regarder: '« Aucun token, valeurs directes », puis les trois valeurs ; aucun outil.', existe: true, atteinte: ouvrir(avatar) },
  { id: 'composant-ecart', titre: 'Écart avec Figma', quand: 'Figma rend une autre couleur que la chaîne du fond.', regarder: 'La ligne garde la valeur de la chaîne et porte la marque ; dépliée, elle donne les deux valeurs.', existe: true, atteinte: [...ouvrir(alertAvecEcart), ligne('components/alert/colors/info/standard/background')] },
  { id: 'composant-sans-apercu', titre: 'Aperçu absent', quand: 'L’export de l’image a échoué.', regarder: 'La zone d’aperçu disparaît ; la liste reste entière.', existe: true, atteinte: [preferences(), etroite, choisir(alert), composant(alert)] },
  { id: 'composant-complexe', titre: 'Composant complexe replié', quand: 'StressTest est sélectionné : 52 lignes.', regarder: 'Cinq sections repliées avec leur résumé, sans défilement ; le chevron de chaque titre est à droite, après le nombre.', existe: true, atteinte: ouvrir(stressTest) },
  { id: 'composant-section', titre: 'Section dépliée', quand: 'La section Couleur de StressTest est ouverte.', regarder: '18 lignes, le compte ×12 sur les tuiles ; le chevron de Couleur pointe vers le bas, à droite du nombre.', existe: true, atteinte: [...ouvrir(stressTest), { clic: '[data-section="couleur"]' }] },
  { id: 'composant-portee', titre: 'Portée d’un calque', quand: 'Le calque UserInput est sélectionné dans StressTest.', regarder: 'Le fil d’Ariane, le calque en titre, ses 14 tokens, son cadre dans l’aperçu.', existe: true, atteinte: [preferences(), etroite, choisir(stressTest, calqueNomme(stressTest, 'UserInput')), composant(stressTest), apercu(stressTest)] },
  { id: 'composant-frontiere', titre: 'Composant imbriqué ouvert', quand: 'Button est ouvert depuis StressTest.', regarder: 'Le fil d’Ariane ramène à StressTest ; les tokens sont ceux de Button.', existe: true, atteinte: [...ouvrir(stressTest), { clic: `[data-frontiere="${calqueNomme(stressTest, 'Button')}"]` }, composant(bouton, 3), apercu(bouton, 3)] },
  { id: 'composant-filtre', titre: 'Filtre', quand: 'Le designer filtre StressTest sur « radius ».', regarder: 'Les sections s’ouvrent sur les seules lignes gardées.', existe: true, atteinte: [...ouvrir(stressTest), { clic: '[data-focus="outil:filtre"]' }, { saisie: { dans: '.vc-filtre input', valeur: 'radius' } }] },
  { id: 'composant-filtre-vide', titre: 'Filtre sans résultat', quand: 'Aucun token ne porte le texte cherché.', regarder: '« Aucun token ne correspond. »', existe: true, atteinte: [...ouvrir(alert), { clic: '[data-focus="outil:filtre"]' }, { saisie: { dans: '.vc-filtre input', valeur: 'introuvable-xyz' } }] },
  { id: 'composant-variants', titre: 'Jeu de variants analysé', quand: 'Le jeu Alert est analysé.', regarder: 'La section Variants remplace le choix du variant dans l’en-tête : une ligne par property, les valeurs à constat et la valeur choisie en puces ; ni ligne « Affiché », ni bouton Tableau, ni bouton de copie sous les lignes ; la bulle d’une puce donne la paire exacte de Figma.', existe: true, atteinte: [...ouvrir(alertEnJeu), { message: analyseAlert }] },
  {
    id: 'c-avant', titre: 'Composant, avant la première analyse', quand: 'Alert est sélectionné dans un jeu de 11 variants ; le designer a ouvert le panneau des constats avant d’analyser.',
    regarder: 'Le bouton Analyser est principal ; le bouton Constats n’a pas de pastille ; le panneau montre le résumé « 11 variants, pas encore analysé » et ce que l’analyse lit ; la vue n’a pas de section Variants.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu), { clic: '.bouton-panneau' }],
  },
  {
    id: 'c-replie', titre: 'Composant, panneau fermé', quand: 'Alert est analysé : 19 constats, 11 variants.',
    regarder: 'Le bouton Constats porte la pastille 19, dans la couleur du plus grave ; la section Variants montre les valeurs à constat et la valeur choisie ; Actualiser remplace Analyser ; Configuration n’a que son icône.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu), { message: analyseAlert }],
  },
  {
    id: 'c-bouton-texte', titre: 'Bouton Constats, icône et pastille', quand: 'Un composant sans jeu de variants est analysé : 19 constats.',
    regarder: 'La barre, sans logo ni nom : la bascule, Actualiser, puis Constats avec l’icône du panneau et la pastille 19 mais sans son mot, puis l’engrenage seul.',
    existe: true, atteinte: [...ouvrir(composantSansVariant), { message: analyseSansVariants }],
  },
  {
    id: 'c-gros', titre: 'Composant à 216 variants', quand: 'Button est analysé : 216 variants, 41 constats.',
    regarder: 'Quatre lignes de properties ; seules les valeurs à constat et la valeur choisie ont une puce ; « +N » compte les autres ; la pastille dit 41.',
    existe: true, atteinte: [preferences(), etroite, choisir(enButton()), composant(enButton()), apercu(enButton()), { message: analyseButton }],
  },
  {
    id: 'u1-sans-composant', titre: 'Barre compacte, sélection sans composant', quand: 'Alert a été lu, puis le designer désélectionne tout dans Figma.',
    regarder: 'La barre n’a ni logo ni nom ; Analyser est grisé et sa bulle dit « Sélectionnez un composant dans Figma » ; Constats et Configuration n’ont que leur icône.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu), sansSelection],
  },
  {
    id: 'u1-configuration-vue', titre: 'Configuration, panneau fermé', quand: 'Le designer ouvre la Configuration depuis le mode Composant, panneau des constats fermé.',
    regarder: 'La Configuration prend la place de la vue, à la largeur de la fenêtre ; la bascule reste sur « Composant » ; le bouton Configuration est enfoncé ; les formulaires tiennent sur une colonne.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu), { clic: '.barre .icon-button[aria-label="Configuration"]', attendre: '.config-liste' }],
  },
  {
    id: 'u1-configuration-panneau', titre: 'Configuration, panneau ouvert', quand: 'Le designer ouvre la Configuration depuis le mode Composant, panneau des constats ouvert.',
    regarder: 'La vue reste à gauche ; la Configuration prend la place du panneau, à droite de la frontière ; le bouton Configuration est enfoncé.',
    existe: true, atteinte: [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu), { clic: '.bouton-panneau' }, { clic: '.barre .icon-button[aria-label="Configuration"]', attendre: '.config-liste' }],
  },
  {
    id: 'configuration-collections-des-tokens', titre: 'Configuration, tokens par composant', quand: 'Alert utilise le groupe feedback de Tokens dans la library Atelier.',
    regarder: 'Composants se place entre Réglages et Historique. Tokens d’Alert montre Tokens dépliée, sa case partielle et feedback coché. Autres composants montre Button replié et le choix du fichier Btn.',
    existe: true, atteinte: ouvrirLesTokens(configurationDesTokens),
  },
  {
    id: 'configuration-library', titre: 'Configuration, page Library', quand: 'Mode et Mise en page ont des règles cochées, le dossier texte n’a aucun alias vers Tailles, deux groupes sont comparés et trois dossiers de styles suivent les modes de Mise en page.',
    regarder: 'Sous « Cochez ce qu’Architect doit vérifier. Il affiche les problèmes dans le mode Tokens. », Alias entre collections donne trois vérifications avec « 23 variables », « 4 variables » et « 12 variables », la ligne repliée des nuances et la question du dossier texte, sans bouton pressé. Comparer deux groupes dit « 3 différences, dont 1 gardée ». Styles par écran cite trois styles, puis la ligne repliée des tailles, cochée, et sept propriétés (« aucun style », « 1 style sur 12 »). Textes des variables a une seule case, « 4 textes ».',
    existe: true, atteinte: ouvrirLaLibrary(library),
  },
  {
    id: 'configuration-library-deplie', titre: 'Configuration, modes des dossiers dépliés', quand: 'Le designer déplie la ligne des tailles.',
    regarder: 'Le chevron pointe vers le bas. Sous la ligne, « Collection des variables » propose Mise en page, puis Dossier Mobile, Tablette et Bureau ont chacun leur mode.',
    existe: true, atteinte: ouvrirEtDeplier(library),
  },
  {
    id: 'configuration-library-non-reconnu', titre: 'Configuration, aucun mode reconnu', quand: 'Aucune collection n’a de mode au nom d’un dossier de styles.',
    regarder: 'La ligne « Proposer des variables pour les tailles » est décochée et ouverte, avec « Choisissez la collection qui a un mode par taille d’écran. » et la liste sur « Choisir », sans dossier.',
    existe: true, atteinte: ouvrirLaLibrary({ ...library, collectionsDesModes: [{ cle: 'mise-en-page', nom: 'Mise en page', modes: [{ id: 'a', nom: 'compact' }] }, { cle: 'mode', nom: 'Mode', modes: [{ id: 'b', nom: 'Atelier' }] }] }),
  },
  {
    id: 'configuration-library-paires', titre: 'Configuration, paires de groupes à comparer', quand: 'Mode/clair et Mode/sombre sont comparés avec une différence gardée ; Layout/desktop et Layout/mobile n’ont pas de choix.',
    regarder: 'Comparer deux groupes liste deux paires, les chemins en code. La première dit « 3 différences, dont 1 gardée » et Comparer est pressé. La seconde dit « 4 différences » et ni Comparer ni Indépendants n’est pressé.',
    existe: true, atteinte: ouvrirLaLibrary({ ...library, paires: [...library.paires, { collection: 'Layout', a: 'desktop', b: 'mobile', communs: 40, union: 44, differences: 4, gardees: 0 }] }),
  },
  {
    id: 'configuration-library-sans-paire', titre: 'Configuration, aucune paire de groupes', quand: 'Aucun groupe du fichier n’a presque les mêmes noms qu’un groupe voisin.',
    regarder: 'Comparer deux groupes disparaît avec son titre ; Styles par écran suit les alias.',
    existe: true, atteinte: ouvrirLaLibrary({ ...library, paires: [], choixDePaires: [] }),
  },
  {
    id: 'configuration-library-sans-jeu', titre: 'Configuration, aucun style commun à plusieurs dossiers', quand: 'Aucun style de texte du fichier n’a le même nom dans des dossiers différents et aucun texte n’a d’espace au bord.',
    regarder: 'Styles par écran et Textes des variables disparaissent avec leur titre.',
    existe: true, atteinte: ouvrirLaLibrary({ ...library, espaces: 0, jeux: [], champsDesJeux: [], exempleDeStyles: null, choixDesJeux: { champs: [], espaces: false, exceptions: [] } }),
  },
  {
    id: 'configuration-library-sans-regle', titre: 'Configuration, aucune règle d’alias', quand: 'Aucune variable du fichier ni de sa library n’est un alias d’une autre collection.',
    regarder: 'Alias entre collections disparaît avec son titre.',
    existe: true, atteinte: ouvrirLaLibrary({ ...library, rangees: [], proposees: [], verifications: [], dossiersDesAlias: [], dossiersHorsRegle: [] }),
  },
  {
    id: 'configuration-library-rien', titre: 'Configuration, rien à régler', quand: 'Le fichier n’a aucune règle proposée, aucune paire, aucun style commun et aucun texte avec une espace.',
    regarder: 'La page dit seulement « Architect ne trouve rien à régler dans cette library. ».',
    existe: true, atteinte: ouvrirLaLibrary({ type: 'regles-d-alias', rangees: [], proposees: [], verifications: [], paires: [], choixDePaires: [], jeux: [], champsDesJeux: [], exempleDeStyles: null, espaces: 0, choixDesJeux: { champs: [], espaces: false, exceptions: [] } }),
  },
  {
    id: 'configuration-collections-sans-collection', titre: 'Configuration, aucune collection de variables', quand: 'Le fichier est en structure libre ; ni lui ni sa library n’ont de collection de variables.',
    regarder: 'Tokens d’Alert montre « Ce fichier et sa library n’ont aucune collection de variables. ».',
    existe: true, atteinte: ouvrirLesTokens({ ...configurationDesTokens, library: null, candidates: [], collections: [], composants: [], choixDuFichier: [] }),
  },
  {
    id: 'configuration-composants-sans-analyse', titre: 'Configuration, composant à analyser', quand: 'Aucun composant n’a été analysé dans ce fichier libre.',
    regarder: 'Composants montre seulement « Analysez un composant pour choisir ses tokens. ».',
    existe: true, atteinte: ouvrirLesTokens({ ...configurationDesTokens, composant: null, composants: [], choixDuFichier: [] }),
  },
  {
    id: 'configuration-autre-composant', titre: 'Configuration, choix d’un autre composant', quand: 'Le designer déplie Button sous Autres composants.',
    regarder: 'Tokens/button se lit sous Button. Le bouton texte Retirer ce choix précède la ligne du choix de fichier Btn.',
    existe: true, atteinte: [...ouvrirLesTokens(configurationDesTokens), { clic: '.config-liste .config-depliage[aria-label="Button"]' }],
  },
  {
    id: 'u2-variant-en-lecture', titre: 'Autre variant, pendant la lecture', quand: 'Alert est analysé et le designer choisit Severity « error » dans la section Variants ; la lecture n’a pas encore répondu.',
    regarder: 'L’écran ne bouge pas : l’en-tête, l’aperçu, la section Variants et les lignes restent ; une barre fine passe sous l’en-tête ; la puce « error » est choisie, seule dans sa ligne Severity.',
    existe: true, atteinte: [...ouvrir(alertEnJeu), { message: analyseAlert }, { clic: '.valeur-axe[data-propriete="Severity"][data-valeur="error"]' }],
  },
  {
    id: 'u2-variant-lu', titre: 'Autre variant, lecture arrivée', quand: 'La lecture du variant « error » arrive, puis son aperçu.',
    regarder: 'La barre fine a disparu ; la puce « error » reste choisie ; les lignes gardent leur place et les valeurs changées (fond, icône) sont surlignées 600 ms ; l’aperçu garde son cadre.',
    existe: true, atteinte: [...ouvrir(alertEnJeu), { message: analyseAlert }, { clic: '.valeur-axe[data-propriete="Severity"][data-valeur="error"]' }, composant(alertEnErreur(), 3), apercu(alertEnErreur(), 3)],
  },
  { id: 'composant-survol', titre: 'Survol d’une ligne', quand: 'Le pointeur est sur la couleur des tuiles de StressTest.', regarder: 'Douze cadres sur les tuiles de l’aperçu.', existe: true, atteinte: [...ouvrir(stressTest), { clic: '[data-section="couleur"]' }, { survol: "[data-focus^='ligne:components/stresstest/info/tilesgrid/colors/tile']" }] },
].map((etat) => ({ ...etat, disposition: 'etroite' }));

module.exports = { ETATS };
