/**
 * Les états de l'analyse dans le panneau des constats : avant, pendant et après la lecture, et chaque raison pour laquelle le
 * panneau n'a pas de liste à montrer. Les données d'Alert viennent de `corrections.cjs`. Les états `t-libre` montrent la structure libre, avec ou sans token et avec ou sans constat.
 */
const { alertEnJeu, analyseAlert, IDENTITE } = require('../composant/donnees.cjs');
const { preferences, etroite, choisir, sansSelection, composant, apercu } = require('./aide.cjs');
const { alertCorrections, constatsAlert, panneauOuvert, perime } = require('./corrections.cjs');

const variants = analyseAlert.variants;
const lu = (statut, constats, lecture = null, lus = variants, causes = undefined, hotes = undefined) => ({ message: { type: 'analyse', analyse: IDENTITE, statut, constats, lecture, variants: lus, ...(causes ? { causes } : {}), ...(hotes ? { hotes } : {}) } });
const OUVRIR = { clic: '.bouton-panneau' };
const COMMENCEE = { message: { type: 'analyse-commencee', analyse: IDENTITE } };
const enCours = (progression, variantsLus = 0, variantsTotal = 0) => ({ message: { type: 'analyse-en-cours', analyse: IDENTITE, variantsLus, variantsTotal, progression } });
const LECTURE_DES_VARIANTS = [COMMENCEE, enCours({ phase: 'releve', fraction: 0.14, fait: 5, total: 11 }, 5, 11)];
const alertLu = [preferences(), etroite, choisir(alertEnJeu), composant(alertEnJeu), apercu(alertEnJeu)];
const alertAnalyse = [preferences(), etroite, choisir(alertCorrections), composant(alertCorrections), apercu(alertCorrections)];

/**
 * Les 19 constats de base : 3 gardent une correction qui ne change aucune ligne de la vue, 2 gardent leur question, les 14 autres sont
 * à faire dans Figma.
 */
const GARDEES = new Set(['cor:texte:info', 'cor:padding-x']);
const QUESTIONS = new Set(['C16:12', 'C16:6']);
const constatsPartiels = constatsAlert
  .filter((constat) => Number(constat.id.split(':')[1]) <= 18)
  .map(({ correction, question, ...reste }) => {
    const lier = reste.id === 'C16:3' ? { correction: { id: 'cor:lier', sorte: 'liaison', cible: { layer: 'alert:1', champ: 'fills' }, avant: null, apres: { nom: 'alert/colors/info/filled/icon' }, aRelire: { regle: 'Un variant filled emploie le dossier filled.', avant: null } } } : {};
    return { ...reste, ...(correction && GARDEES.has(correction.id) ? { correction } : {}), ...lier, ...(question && QUESTIONS.has(reste.id) ? { question } : {}) };
  });
const lecturePartielle = { layersLus: 2000, layersNonLus: 640, variantsNonLus: variants.filter((variant) => variant.nom.startsWith('Severity=warning')).map((variant) => variant.nom), manquees: [] };
/** Les premiers constats des contrôles du relevé, avant le résultat final. */
const CAUSE_DES_LAYERS = [{ cause: 'layers', lus: 2000, total: 2640 }];
const PROVISOIRE = { message: { type: 'analyse-provisoire', analyse: IDENTITE, constats: constatsPartiels, ignores: [], lecture: lecturePartielle, variants } };

/** Le message du sceau de validation (P34) que le sandbox envoie après une analyse d'un fichier déclaré UCM. */
const sceau = (etat, reste) => ({ message: { type: 'sceau', analyse: IDENTITE, etat, ...reste } });
const analyseDuSceau = (constats, ...suite) => [...alertAnalyse, OUVRIR, lu('complete', constats, null, variants), ...suite];

/**
 * Un fichier hors UCM (structure libre) : le composant `Carte` lit ses tokens dans les collections `Couleurs` et `Mesures`. L'analyse ne garde
 * que des constats de la structure libre : deux corrections C25, une correction C29 et une question C25 à deux candidats.
 */
const carteLibre = { ...alertCorrections, sujet: { ...alertCorrections.sujet, nom: 'Carte' } };
const parId = (id) => constatsAlert.find((constat) => constat.id === id);
const constatsEnStructureLibre = [
  { ...parId('C16:8'), id: 'C25:icone', code: 'C25' },
  { ...parId('C16:9'), id: 'C25:conteneur', code: 'C25' },
  { ...parId('C30:18'), id: 'C29:padding', code: 'C29' },
  { ...parId('C16:12'), id: 'C25:message', code: 'C25', question: { id: 'q:C25:message', candidats: [{ cle: 'cle-fond', nom: 'carte/fond' }, { cle: 'cle-texte', nom: 'carte/texte' }] } },
].map(({ correction, ...constat }) => (correction ? { ...constat, correction: { ...correction, id: `cor:${constat.id}` } } : constat));
const analyseLibre = (constats, reste) => [preferences(), etroite, choisir(carteLibre), composant(carteLibre), apercu(carteLibre), { message: { type: 'declaration', architecture: 'libre' } }, OUVRIR,
  { message: { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats, lecture: null, variants, architecture: 'libre', ...reste } }];

const liaisonsNativesLibres = [
  { code: 'C21', type: 'verifier', faits: { nom: 'Pigments/Encre', exemple: 'Pigments/Fond', autres: 3, champ: 'fills', structure: 'libre' } },
  { code: 'C93', type: 'corriger', faits: { calque: 'Conteneur', champ: 'cornerRadius', variable: 'Mesures/Arrondi', nature: 'rayon' } },
  { code: 'C18', type: 'verifier', faits: { token: 'Mesures/Arrondi', champ: 'paddingLeft', portee: 'GAP' } },
  { code: 'C86', type: 'corriger', faits: { ancienne: 'Pigments/Encre', cleVariable: 'ancienne-encre', champ: 'fills', calque: 'Conteneur', library: 'Atelier', motifRemplacement: 'aucun-candidat' } },
].map((constat) => ({ ...constat, id: `${constat.code}:libre`, famille: 'liaisons', variants: parId('C32:21').variants, layers: parId('C32:21').layers }));
liaisonsNativesLibres[1].correction = {
  id: 'cor:C93:libre', sorte: 'delier', cible: { layer: liaisonsNativesLibres[1].layers[0], champ: 'cornerRadius', variable: 'arrondi' },
  avant: 'Mesures/Arrondi', apres: { nom: '', valeur: 0 }, aRelire: { regle: 'Le rayon sans effet dessiné revient à zéro.', avant: 'Mesures/Arrondi' },
};

/**
 * Les constats de structure et de clés des calques que la structure libre garde (P46, 5.3) : valeur à corriger selon l'Exporter (C30), variante absente (C31), calque masqué (C35),
 * axe d'une pièce que l'hôte n'expose pas (C83), nom par défaut (C89), texte qui suit son contenu (C90, correction exacte) et propriété sous deux noms (C91). Aucun n'a de candidat d'avance.
 */
const premierVariant = variants[0].nom;
const cibleDeSaisie = (layers, type, noms, reference) => ({ layers, variants: [], type, noms, presents: noms.filter((nom) => !/^(Frame|Rectangle) \d+$/.test(nom)), ...(reference ? { reference } : {}) });
const constatsDeStructureEtDeClesLibres = [
  { id: 'C30:libre', code: 'C30', type: 'corriger', famille: 'liaisons', faits: { titre: 'Layer « Fond » : son fill n’est relié à aucune variable.', impact: 'Le contrat publie la couleur écrite dans le fill.', action: 'Reliez le fill à une variable, ou gardez la valeur.', geste: 'variables', calque: 'Fond' } },
  { id: 'C31:Ton=Sombre,Taille=Grande', code: 'C31', type: 'verifier', famille: 'variants', faits: { Ton: 'Sombre', Taille: 'Grande', structureLibre: 1 } },
  { id: 'C35:libre', code: 'C35', type: 'verifier', famille: 'visibilite', faits: { titre: 'Layer « Icône » : il est masqué, et aucune propriété ne pilote sa visibilité.', impact: 'Le contrat ne publie pas ce calque.', action: 'Affichez le calque, ou liez sa visibilité à une propriété.', geste: 'disposition', calque: 'Icône' } },
  { id: 'C83:libre', code: 'C83', type: 'verifier', famille: 'variants', faits: { wrapper: '.anneau', proprietes: 'Teinte', composant: 'Carte' } },
  { id: 'C89:Carte', code: 'C89', type: 'corriger', famille: 'export', faits: { proprietaire: 'Carte', calques: 1, calque1: 'Frame 12', type1: 'FRAME', variants1: premierVariant },
    question: { id: 'C89:Carte', candidats: [], saisie: { cibles: [cibleDeSaisie(['alert:l:gauche'], 'FRAME', ['Frame 12'])] } } },
  { id: 'C90:Carte', code: 'C90', type: 'verifier', famille: 'export', faits: { proprietaire: 'Carte', textes: 1, texte1: 'Texte du message', reference1: 'Message#12:0', variants1: premierVariant },
    correction: { id: 'cor:C90:libre', sorte: 'nom-de-calque', cible: { layer: 'alert:l:haut', layers: ['alert:l:haut'] }, avant: 'Texte du message', apres: { nom: 'Message' },
      aRelire: { regle: 'La propriété de texte « Message » pilote ce calque, dont le nom suit le texte.', avant: 'Texte du message', reference: 'Message#12:0' } } },
  { id: 'C91:Carte', code: 'C91', type: 'verifier', famille: 'export', faits: { proprietaire: 'Carte', references: 1, reference1: 'Icône#7:0', noms1: 2, 'nom1-1': 'Icône gauche', 'variants1-1': premierVariant, 'nom1-2': 'Icône', 'variants1-2': variants[1].nom },
    question: { id: 'C91:Carte', candidats: [], saisie: { cibles: [cibleDeSaisie(['alert:l:gauche'], 'FRAME', ['Icône gauche', 'Icône'], 'Icône#7:0')] } } },
].map((constat) => ({ variants: [], layers: [], ...constat }));

/** Le contraste d'un texte que la structure libre mesure (P46, 5.5) : à vérifier, sur le fond que le fichier prouve, sans garantie de palette ni correction. */
const constatDeContrasteLibre = {
  id: 'C49:Libellé:texte', code: 'C49', type: 'verifier', famille: 'contraste', variants: [premierVariant], layers: [],
  faits: {
    usage: 'texte', champ: 'fills', calque: 'Libellé', rapport: 2.84, seuil: 4.5, niveau: 'AA', mode: '', autresModes: 0,
    premierPlan: '#999999', fond: '#FFFFFF', rapports: '[["",2.84]]', structureLibre: 1,
  },
};

const ETATS = [
  {
    id: 'e-vide', titre: 'Panneau sans composant', quand: 'Rien n’est sélectionné dans Figma ; le panneau est ouvert.',
    regarder: 'Une alerte d’information : « Sélectionnez un composant dans Figma. » ; ni résumé, ni sommaire.',
    existe: true, atteinte: [preferences(), etroite, sansSelection, OUVRIR],
  },
  {
    id: 'e-cours', titre: 'Analyse en cours', quand: 'L’analyse a lu 5 variants sur 11.',
    regarder: 'Le résumé dit « Lecture des variants : 5 sur 11 » ; la barre reste sous 100 %, Annuler est disponible et Analyser est inactif.',
    existe: true, atteinte: [...alertLu, OUVRIR, ...LECTURE_DES_VARIANTS],
  },
  {
    id: 'analyse-library-en-cours', titre: 'Lecture de la library', quand: 'Le relevé est lu et la library est en cours de lecture.',
    regarder: 'Le résumé dit « Lecture de la library », sans compte ni temps restant ; Annuler est disponible.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, enCours({ phase: 'catalogue', fraction: 0.25 })],
  },
  {
    id: 'analyse-structure-en-cours', titre: 'Lecture de la structure', quand: 'Le moteur a traversé les composants imbriqués et lit la structure.',
    regarder: 'Le résumé dit « Lecture de la structure » ; la barre a avancé et ne montre aucun temps restant.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, enCours({ phase: 'imbriques', fraction: 0.35 }), enCours({ phase: 'structure', fraction: 0.5 })],
  },
  {
    id: 'analyse-regles-en-cours', titre: 'Vérification des règles', quand: 'Les lectures sont terminées et les règles sont vérifiées.',
    regarder: 'Le résumé dit « Vérification des règles » ; la barre reste sous 100 % et Annuler est disponible.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, enCours({ phase: 'regles', fraction: 0.7 })],
  },
  {
    id: 'analyse-premiers-constats', titre: 'Premiers constats reçus', quand: 'Les contrôles du relevé ont rendu leurs constats ; la lecture des composants imbriqués continue.',
    regarder: 'Les premiers constats sont visibles sous la barre de progression et Annuler, avec la mention « L’analyse des composants imbriqués est en cours. D’autres points peuvent s’ajouter. » ; aucune section tenue ni pied de corrections ; aucune carte n’est applicable.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, PROVISOIRE],
  },
  {
    id: 'analyse-provisoire-annulee', titre: 'Annulée après les premiers constats', quand: 'Le designer annule l’analyse alors que les premiers constats sont affichés.',
    regarder: 'Les constats provisoires disparaissent ; l’alerte d’information dit que l’analyse a été annulée et qu’aucun constat n’a été rendu ; ni barre, ni mention, ni section.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, PROVISOIRE, lu('annulee', [], null, [])],
  },
  {
    id: 'analyse-provisoire-arretee', titre: 'Arrêtée après les premiers constats', quand: 'Le moteur s’arrête sur une erreur alors que les premiers constats sont affichés.',
    regarder: 'Les constats provisoires disparaissent ; l’alerte « Bloquant » reprend le message de l’exporteur et dit qu’aucun autre contrôle n’a été fait ; ni barre, ni mention, ni section.',
    existe: true,
    atteinte: [...alertLu, OUVRIR, COMMENCEE, PROVISOIRE, lu('arretee', [{ id: 'C0:0', code: 'C0', type: 'bloquant', famille: 'export', variants: [], layers: [], faits: { message: 'le moteur a rencontré une erreur de lecture' } }], null, [])],
  },
  {
    id: 'analyse-provisoire-partielle', titre: 'Partielle après les premiers constats', quand: 'La lecture est restée incomplète (2 000 layers lus sur 2 640) mais l’analyse est allée à son terme.',
    regarder: 'La barre et la mention disparaissent ; l’alerte « À vérifier » dit « Analyse partielle. », donne la ligne « Le moteur a lu 2 000 layers sur 2 640. » et dit que les constats portent sur la partie lue ; aucune section tenue ; le pied des corrections revient ; les corrections sont applicables.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, PROVISOIRE, lu('partielle', constatsPartiels, lecturePartielle, variants, CAUSE_DES_LAYERS)],
  },
  {
    id: 'analyse-provisoire-perimee', titre: 'Périmée après les premiers constats', quand: 'Le document change alors que les premiers constats sont affichés et que le moteur lit encore.',
    regarder: 'L’alerte « Le composant a changé depuis l’analyse. » s’ajoute aux constats provisoires, qui restent consultables ; ni barre, ni mention, ni Annuler, ni section tenue, ni pied ; aucune carte n’est applicable ; Analyser est actif.',
    existe: true, atteinte: [...alertLu, OUVRIR, COMMENCEE, PROVISOIRE, perime('document')],
  },
  {
    id: 'analyse-perimee-en-cours', titre: 'Analyse périmée pendant la lecture', quand: 'Le document change pendant la lecture des variants.',
    regarder: 'L’alerte de péremption remplace la progression ; aucun constat n’est rendu.',
    existe: true, atteinte: [...alertLu, OUVRIR, ...LECTURE_DES_VARIANTS, perime('document')],
  },
  {
    id: 'e-aucun', titre: 'Aucun constat', quand: 'L’analyse est complète et ne trouve rien sur les 11 variants.',
    regarder: 'Une alerte « Tenu » : « Aucun constat sur les 11 variants d’Alert. » et la liste de ce qui a été contrôlé ; ni sommaire, ni pastille sur Constats.',
    existe: true, atteinte: [...alertLu, OUVRIR, lu('complete', [])],
  },
  {
    id: 'e-partiel', titre: 'Analyse partielle', quand: 'L’exporteur a lu 2 000 layers sur 2 640 ; les variants Severity=warning n’ont pas été lus.',
    regarder: 'Une alerte « À vérifier » dit « Analyse partielle. », donne la ligne « Le moteur a lu 2 000 layers sur 2 640. » et dit que les constats portent sur la partie lue ; jamais « aucun constat » ; aucune section tenue ; les puces gardent leur nombre de points.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('partielle', constatsPartiels, lecturePartielle, variants, CAUSE_DES_LAYERS)],
  },
  {
    id: 'e-partiel-causes', titre: 'Analyse partielle, plusieurs causes', quand: 'Le moteur a lu 7 variants sur 11, les règles d’utilisation et le niveau du fichier n’ont pas pu être lus, et le designer a ignoré des constats que le fichier ne rend plus.',
    regarder: 'L’alerte « À vérifier » dit « Analyse partielle. », puis une ligne par cause dans une liste : « Le moteur a lu 7 variants sur 11. », « Les règles d’utilisation n’ont pas pu être lues. », « Le niveau du fichier n’a pas pu être lu. Le niveau AA s’applique. », « Les constats ignorés n’ont pas pu être lus. Ils s’affichent de nouveau. », puis « Les constats portent sur la partie lue. » ; jamais « N lus sur N » ; aucune section tenue.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('partielle', constatsPartiels, { ...lecturePartielle, layersNonLus: 0, variantsNonLus: variants.slice(7).map((variant) => variant.nom) }, variants.slice(0, 7), [
      { cause: 'variants', lus: 7, total: 11 }, { cause: 'regles' }, { cause: 'niveau' }, { cause: 'ignores' },
    ])],
  },
  {
    id: 'e-partiel-fichier', titre: 'Analyse partielle, déclaration et library', quand: 'La déclaration du fichier vient d’une version plus récente du plugin, et la library UCM Tokens n’est pas activée : les tokens se lisent dans le fichier.',
    regarder: 'L’alerte « À vérifier » dit « Analyse partielle. », puis « La déclaration rangée dans ce fichier est illisible. Elle vient d’une version plus récente d’UCM Architect. » et « Activez la library « Intencial Tokens » dans les libraries du fichier (Assets, Libraries), puis cliquez Actualiser. » ; aucune section tenue.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('partielle', constatsPartiels, { ...lecturePartielle, layersNonLus: 0, variantsNonLus: [] }, variants, [
      { cause: 'declaration', etat: 'future' }, { cause: 'catalogue', library: 'Intencial Tokens' },
    ])],
  },
  {
    id: 'analyse-perimee-partielle', titre: 'Analyse partielle puis périmée', quand: 'Le document change alors que l’analyse partielle est affichée.',
    regarder: 'Seule l’alerte « Le composant a changé depuis l’analyse » paraît ; la bannière « Analyse partielle. » cède (ordre : arrêtée, annulée, périmée, partielle, complète) ; les constats restent sans case active.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('partielle', constatsPartiels, lecturePartielle, variants, CAUSE_DES_LAYERS), perime('document')],
  },
  {
    id: 'e-echec', titre: 'Analyse arrêtée', quand: 'L’exporteur refuse de lire le composant : deux properties s’écrivent de la même façon.',
    regarder: 'Une alerte « Bloquant » reprend le message de l’exporteur et dit qu’aucun autre contrôle n’a été fait ; la pastille de Constats est bloquante.',
    existe: true,
    atteinte: [...alertLu, OUVRIR, lu('arretee', [{ id: 'C0:0', code: 'C0', type: 'bloquant', famille: 'export', variants: [], layers: [], faits: { message: 'deux variant properties s’écrivent de la même façon, State et state. Renommez l’une des deux' } }], null, [])],
  },
  {
    id: 'analyse-annulee', titre: 'Analyse annulée', quand: 'Le designer a annulé l’analyse avant la fin.',
    regarder: 'Une alerte d’information dit que l’analyse a été annulée et qu’aucun constat n’a été rendu ; jamais « aucun constat » en vert.',
    existe: true, atteinte: [...alertLu, OUVRIR, ...LECTURE_DES_VARIANTS, lu('annulee', [], null, [])],
  },
  {
    id: 'e-hors', titre: 'Composant hors UCM', quand: 'Le fichier n’est pas déclaré UCM ; le panneau est ouvert.',
    regarder: 'Analyser est visible. Le panneau invite à analyser le composant.',
    existe: true, atteinte: [...alertLu, { message: { type: 'declaration', architecture: 'absente' } }, OUVRIR],
  },
  {
    id: 'e-biblio', titre: 'Library à choisir', quand: 'Deux libraries activées portent des variables ; aucune n’est liée à ce composant.',
    regarder: 'Une alerte d’information dit « Choisissez la library de tokens. » et propose d’ouvrir la Configuration.',
    existe: true, atteinte: [...alertLu, { message: { type: 'configuration', library: null, candidates: [{ cle: 'tokens', nom: 'Intencial Tokens', liaisons: 24 }, { cle: 'autre', nom: 'Autre library', liaisons: 3 }], niveau: 'AA' } }, OUVRIR],
  },
  {
    id: 'e-biblio-refusee', titre: 'Analyser refusé, library à choisir', quand: 'Le designer clique Analyser alors que deux libraries portent des variables et qu’aucune n’est choisie ; le sandbox répond « library à choisir ».',
    regarder: 'L’analyse en cours tombe : la barre de progression disparaît et l’alerte « Choisissez la library de tokens. » propose d’ouvrir la Configuration, comme avant le clic.',
    existe: true, atteinte: [...alertLu, { message: { type: 'configuration', library: null, candidates: [{ cle: 'tokens', nom: 'Intencial Tokens', liaisons: 24 }, { cle: 'autre', nom: 'Autre library', liaisons: 3 }], niveau: 'AA' } }, OUVRIR, COMMENCEE, { message: { type: 'library-a-choisir', analyse: IDENTITE } }],
  },
  {
    id: 'analyse-perimee-selection', titre: 'Analyse périmée par une autre sélection', quand: 'Le designer sélectionne un autre jeu de variants dans Figma.',
    regarder: 'L’alerte « Un autre composant est sélectionné. » dit « Les constats sont ceux du composant analysé. Cliquez Analyser pour analyser la sélection. », jamais « Le composant a changé » ; les constats gardés ; rien ne se relance.',
    existe: true, atteinte: [...panneauOuvert, perime('selection')],
  },
  {
    id: 'analyse-hote-unique', titre: 'Composant interne posé par un seul composant', quand: 'Le designer analyse seul un composant interne ; un seul composant le pose.',
    regarder: 'Sous le résumé, une alerte d’information nomme ce composant : « Les couleurs de ce composant interne se jugent depuis « Alert », qui le pose. » ; aucun bouton.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('complete', constatsPartiels, null, variants, undefined, { statut: 'unique', hote: { id: 'jeu-alert', nom: 'Alert' }, choix: [{ id: 'jeu-alert', nom: 'Alert' }], instancesMasqueesIgnorees: false })],
  },
  {
    id: 'analyse-hote-a-choisir', titre: 'Composant interne posé par plusieurs composants', quand: 'Le designer analyse seul un composant interne ; deux composants le posent et aucun n’est choisi.',
    regarder: 'Une alerte « À vérifier » demande de choisir le composant de référence, avec un bouton « Juger depuis « Alert » » et un bouton « Juger depuis « Banner » » ; aucune couleur n’est jugée.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('complete', constatsPartiels, null, variants, undefined, { statut: 'plusieurs', choix: [{ id: 'jeu-alert', nom: 'Alert' }, { id: 'jeu-banner', nom: 'Banner' }], instancesMasqueesIgnorees: false })],
  },
  {
    id: 'analyse-hote-aucun', titre: 'Composant interne que personne ne pose', quand: 'Le designer analyse seul un composant interne ; la recherche est complète et aucun composant ne le pose.',
    regarder: 'Une alerte « À vérifier » dit qu’aucun composant ne pose ce composant interne et que ses couleurs ne sont pas jugées ; aucun bouton.',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('complete', constatsPartiels, null, variants, undefined, { statut: 'aucun', instancesMasqueesIgnorees: false })],
  },
  {
    id: 'analyse-hote-interrompu', titre: 'Recherche du composant qui pose la pièce interrompue', quand: 'Le designer analyse seul un composant interne ; la recherche s’arrête à sa borne et Figma ignore les composants cachés.',
    regarder: 'Une alerte « À vérifier » dit que la recherche s’est arrêtée avant la fin et que les couleurs ne sont pas jugées, puis la limite sur les composants cachés ; jamais « aucun composant ne pose ».',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('complete', constatsPartiels, null, variants, undefined, { statut: 'incomplet', raison: 'borne', instancesMasqueesIgnorees: true })],
  },
  {
    id: 'sceau-valide', titre: 'Composant validé pour l’export', quand: 'L’analyse est complète, aucun constat n’est ouvert et le sandbox a posé le sceau.',
    regarder: 'Une alerte « Tenu » sous le résumé dit « Validé pour l’export. » ; l’analyse sans constat reste dessinée dessous.',
    existe: true, atteinte: analyseDuSceau([], sceau('pose', { date: '2026-12-08T09:00:00.000Z' })),
  },
  {
    id: 'sceau-un-constat', titre: 'Un constat retient le sceau', quand: 'Un constat reste ouvert ; le sandbox n’a pas posé le sceau.',
    regarder: 'Une alerte « À vérifier » sous le résumé dit « Pas encore validé pour l’export. 1 constat reste ouvert. Corrigez-le ou ignorez-le. » ; les constats s’affichent dessous.',
    existe: true, atteinte: analyseDuSceau(constatsPartiels, sceau('non-pose', { raison: 'constats-ouverts', ouverts: 1 })),
  },
  {
    id: 'sceau-plusieurs-constats', titre: 'Plusieurs constats retiennent le sceau', quand: 'Dix-neuf constats restent ouverts ; le sandbox n’a pas posé le sceau.',
    regarder: 'Une alerte « À vérifier » sous le résumé dit « Pas encore validé pour l’export. 19 constats restent ouverts. Corrigez-les ou ignorez-les. » ; les constats s’affichent dessous.',
    existe: true, atteinte: analyseDuSceau(constatsPartiels, sceau('non-pose', { raison: 'constats-ouverts', ouverts: 19 })),
  },
  {
    id: 'sceau-analyse-partielle', titre: 'Sceau non posé, analyse partielle', quand: 'L’analyse est partielle ; le sandbox n’a pas posé le sceau.',
    regarder: 'Sous le résumé, l’alerte « À vérifier » « Pas validé pour l’export. L’analyse n’a pas tout lu. Relancez l’analyse. » précède la bannière « Analyse partielle. ».',
    existe: true, atteinte: [...alertAnalyse, OUVRIR, lu('partielle', constatsPartiels, lecturePartielle, variants, CAUSE_DES_LAYERS), sceau('non-pose', { raison: 'analyse-partielle' })],
  },
  {
    id: 'sceau-lecture-echouee', titre: 'Sceau non posé, lecture du composant échouée', quand: 'L’analyse est complète sans constat, mais Architect n’a pas pu lire le composant pour en calculer l’empreinte.',
    regarder: 'Une alerte « À vérifier » sous le résumé dit « Pas validé pour l’export. Architect n’a pas pu décrire ce composant. Relancez l’analyse. S’il reste, signalez-le par Rapport. ».',
    existe: true, atteinte: analyseDuSceau([], sceau('non-pose', { raison: 'lecture-echouee' })),
  },
  {
    id: 'sceau-ecriture-refusee', titre: 'Sceau non posé, écriture refusée', quand: 'L’analyse est complète sans constat, mais Figma refuse d’enregistrer la validation.',
    regarder: 'Une alerte « À vérifier » sous le résumé dit « Pas validé pour l’export. Figma n’a pas laissé enregistrer la validation. Vérifiez que vous pouvez modifier ce fichier, puis relancez l’analyse. ».',
    existe: true, atteinte: analyseDuSceau([], sceau('non-pose', { raison: 'ecriture-refusee' })),
  },
  {
    id: 'sceau-fichier-libre', titre: 'Fichier libre, aucune ligne de sceau', quand: 'Le fichier n’est pas déclaré UCM : le sandbox n’envoie aucun message du sceau.',
    regarder: 'Le panneau montre l’analyse sans constat comme avant ; aucune ligne ne parle du sceau ni de l’export.',
    existe: true, atteinte: analyseDuSceau([]),
  },
  {
    id: 't-libre', titre: 'Analyse en structure libre', quand: 'Un fichier sans déclaration UCM ; Carte lit ses tokens dans Couleurs et Mesures.',
    regarder: 'La ligne « Tokens de Carte lus dans Couleurs, Mesures. » sous le résumé, suivie du bouton « Choisir les collections » dans la même alerte ; trois corrections et une question à deux candidats ; ni ligne de sceau, ni Ignorer, ni Ne plus proposer sous « ⋯ ».',
    existe: true, atteinte: analyseLibre(constatsEnStructureLibre, { sansTokens: false, collectionsDesTokens: ['Couleurs', 'Mesures'] }),
  },
  {
    id: 't-libre-changer', titre: 'Structure libre, Choisir les collections', quand: 'Le designer clique « Choisir les collections » sur la ligne des collections de Carte.',
    regarder: 'La Configuration s’ouvre sur l’onglet Réglages ; l’intertitre « Collections des tokens de composant » est en haut de la vue, avec ses trois collections et Btn cochée.',
    existe: true, atteinte: [...analyseLibre(constatsEnStructureLibre, { sansTokens: false, collectionsDesTokens: ['Couleurs', 'Mesures'] }),
      { clic: '[data-action="changer-les-collections"]', attendre: '#collections-des-tokens' },
      { message: { type: 'configuration', library: null, candidates: [], niveau: 'AA', collections: [{ nom: 'Couleurs', library: null, cochee: true }, { nom: 'Mesures', library: null, cochee: true }, { nom: 'Tokens', library: 'Atelier', cochee: false }] } }],
  },
  {
    id: 't-libre-sans-token', titre: 'Structure libre, aucun token', quand: 'Un fichier sans déclaration UCM ; Architect ne trouve aucun token de Carte.',
    regarder: 'L’alerte « Aucune variable n’a « Carte » dans son nom » explique l’absence de tokens proposés pour les couleurs et les tailles ; le bouton « Choisir les collections » ouvre leur choix ; aucun sommaire, élément tenu ou bouton de Préparation.',
    existe: true, atteinte: analyseLibre([], { sansTokens: true }),
  },
  {
    id: 't-libre-sans-token-constats', titre: 'Structure libre, aucun token avec constats', quand: 'Architect ne trouve aucun token de Carte et rend des constats.',
    regarder: 'L’alerte sans token et « Choisir les collections » précèdent douze cartes. Couleurs montre C21 et « Vérifiez la liaison ». Tailles et forme montre C93 avec le retrait du rayon lié et C18 avec le scope à activer. Variables d’une ancienne library montre C86 sans remplaçant. Variantes montre C31 (« Ton=Sombre, Taille=Grande n’existe pas ») avec « Créez la variante si le produit la prévoit », C35 et C83. Tokens montre C89 et C91 avec leur saisie sans nom proposé, et C90 avec sa correction exacte. Couleurs montre aussi C30. Contraste montre C49 : « Le texte a un contraste de 2,84:1 sur son fond, sous le seuil de 4,5:1 », avec la phrase sur les variantes inactives et « Vérifiez les couleurs du texte et de son fond ». Chaque carte donne une phrase entière. Ni élément tenu, ni Préparation, ni Ignorer.',
    existe: true, atteinte: analyseLibre([...liaisonsNativesLibres, ...constatsDeStructureEtDeClesLibres, constatDeContrasteLibre], { sansTokens: true }),
  },
].map((etat) => ({ ...etat, disposition: 'etroite' }));

module.exports = { ETATS, constatsDeStructureEtDeClesLibres, constatDeContrasteLibre };
