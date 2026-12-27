import { nombreLisible } from 'ucm-plugin-socle/src/ui/nombreLisible';
import { TEXTES_DE_CARTE_FR } from 'ucm-plugin-socle/src/ui/textesDeCarte';

const OUVRIR_CONFIGURATION = 'Ouvrir la configuration';
const OUVRIR_DEMANDE = 'Ouvrir la demande de fusion';
const A_RETIRER = 'à retirer du dépôt';
const FORMATS_DE_SORTIE = { typescript: 'TypeScript', json: 'JSON' } as const;
/** Le mot de chaque `$type` que les fichiers pour le code regroupent, au singulier puis au pluriel ; un autre type se dit « variable ». */
const TYPES_DE_TOKENS: Readonly<Record<string, readonly [string, string]>> = {
  color: ['couleur', 'couleurs'],
  dimension: ['mesure', 'mesures'],
  number: ['nombre', 'nombres'],
  typography: ['style de texte', 'styles de texte'],
  shadow: ['ombre', 'ombres'],
  gradient: ['dégradé', 'dégradés'],
  fontFamily: ['police', 'polices'],
  fontWeight: ['graisse', 'graisses'],
  duration: ['durée', 'durées'],
  cubicBezier: ['courbe', 'courbes'],
  string: ['texte', 'textes'],
};

const LECTURE_DU_FICHIER = 'Lecture des variables du fichier…';
/** Le compte d'une étape de lecture, « … , 1 240 sur 3 211 » ; sans total connu, l'étape seule. */
const etapeAvecCompte = (etape: string) => (fait: number, total: number): string =>
  total === 0 ? etape : `${etape.replace(/…$/, '')}, ${nombreLisible(fait)} sur ${nombreLisible(total)}`;

/** Textes de la barre, du composant, de la publication, de la configuration et de la revue Tokens. */
export const TEXTES = {
  enTete: {
    configuration: 'Réglages',
    ouvrirConfiguration: 'Ouvrir les réglages',
    mode: 'Mode',
    modeTokens: 'Tokens',
    modeComposant: 'Composant',
    actualiser: 'Actualiser',
  },
  /** L'étape de la lecture sous le logo de l'écran de chargement, et sur la carte Tokens en attente. */
  chargement: {
    jauge: 'Avancement de la lecture',
    selection: 'Lecture de la sélection…',
    variables: etapeAvecCompte(LECTURE_DU_FICHIER),
    libraries: etapeAvecCompte('Lecture des variables des libraries…'),
    collections: etapeAvecCompte('Préparation des collections…'),
  },
  composant: {
    analyse: 'Analyse du composant…',
    lectureDuDessin: 'Lecture du dessin…',
    controle: 'Contrôle du composant…',
    variants: 'Variants',
    tokens: 'Tokens',
    pieces: 'Pièces internes',
    publicationEnCours: 'Publication en cours',
    echecPublication: 'La publication a échoué.',
    reponseForge: (forge: string) => `Réponse de ${forge || 'la forge'}`,
    telechargerDeNouveau: 'Télécharger de nouveau',
    contratTelecharge: 'Le contrat est téléchargé sur votre poste.',
    apresFusion: 'Demandez à un développeur de relire la demande de fusion et de mettre à jour le composant dans le code.',
    dejaPublie: 'Déjà publié.',
    publicationBloquee: 'La publication du composant est bloquée.',
    publicationPossible: 'Le composant peut être publié.',
    controleEchoue: 'Un contrôle a échoué. Corrigez-le dans Figma, puis actualisez.',
    pointAVerifier: 'Vérifiez le point signalé avant la fusion.',
    destinationDepot: (depot: string) => `Le contrat sera publié dans ${depot} en demande de fusion.`,
    destinationLocale: 'Le contrat sera téléchargé sur votre poste.',
    titresControles: { sceau: 'Validé par UCM Architect', variables: 'Variables présentes dans le dépôt', tokens: 'Tokens du dépôt fusionnés' },
    passerAuxTokens: 'Passer aux tokens',
    variablesAbsentes: (nombre: number) => `Le composant utilise ${nombre} ${nombre > 1 ? 'variables absentes' : 'variable absente'} des tokens du dépôt.`,
    corrigerVariables: 'Publiez les nouvelles variables dans le mode Tokens du plugin. Pour les autres, remplacez-les dans Figma par les variables actuelles.',
    controles: 'Contrôles',
    ouvrirDemande: OUVRIR_DEMANDE,
    vide: 'Sélectionnez un composant ou un component set dans Figma.',
    /** L'étape d'une boucle de lecture : « Lecture des variants, 4 sur 12 ». Le point de suspension de l'étape tombe. */
    lecture: (etape: string, fait: number, total: number) => `${etape.replace(/…$/, '')}, ${fait} sur ${total}`,
  },
  tokens: {
    exporterLibrary: (nom: string) => `Exporter la library ${nom}`,
    tokensNonLus: 'Le plugin n’a pas pu lire les variables du fichier. Actualisez dans le plugin avant de publier.',
    historiquePerdu: 'Le plugin n’a pas pu lire la dernière publication du dépôt. Actualisez dans le plugin avant de publier.',
    publicationChangee: 'La dernière publication a changé depuis l’affichage. Relisez les changements dans le plugin avant de publier.',
    lectureDepot: (nom: string) => `Lecture du dépôt ${nom}`,
    ecritureFichier: (nom: string) => `Écriture de ${nom}`,
    surtitre: 'Tokens du fichier',
    lectureDuFichier: LECTURE_DU_FICHIER,
    apparueDepuisLaPublication: 'Nouvelle depuis la dernière publication',
    apparueDepuisLeChoix: 'Nouvelle depuis votre dernier choix',
    choixAVerifier: 'Le choix diffère de la dernière publication. Vérifiez les cases dans le plugin.',
    toutCoche: 'Tout est coché. La dernière publication exclut des éléments de ce fichier. Vérifiez les cases dans le plugin.',
    collections: 'Collections',
    nonPubliee: 'non publiée',
    unMode: '1 mode',
    exporterCollection: (nom: string) => `Exporter la collection ${nom}`,
    sortesDeStyles: { typography: 'Textes', shadow: 'Ombres', gradient: 'Dégradés' },
    sansDossier: 'Sans dossier',
    publierStyles: (nom: string) => `Publier les styles ${nom}`,
    valeursDeCollection: (nom: string) => `Reçoit les valeurs de ${nom}, non publiée`,
    /** La mention non bloquante de la carte d'une sorte de styles en structure libre (P47, Q4). */
    valeursEnDur: (nombre: number) => nombre === 1
      ? '1 style porte des valeurs en dur. Liez ses valeurs à des variables dans Figma, puis actualisez dans le plugin.'
      : `${nombre} styles portent des valeurs en dur. Liez leurs valeurs à des variables dans Figma, puis actualisez dans le plugin.`,
    resumeAvecStyles: (variables: string, styles: string) => `${variables} et ${styles}`,
    nombre: (n: number, mot: string) => `${n} ${mot}${n === 1 ? '' : 's'}`,
    comptePartiel: (variables: string, total: number) => `${variables} sur ${total}`,
    resumeDuChoix: (variables: string, collections: string) => `${variables} · ${collections}`,
    dossiers: 'Dossiers',
    modes: 'Modes',
    extensions: 'Collections étendues',
    parDefaut: 'par défaut',
    modeParDefaut: 'Le mode par défaut est toujours publié.',
    collectionDeclaree: 'Le dépôt utilise les modes de cette collection. Elle reste publiée.',
    modeDeclare: 'Le dépôt utilise ce mode. Il reste publié.',
    dernierDossier: 'Le dépôt utilise les modes de cette collection. Gardez au moins un dossier coché dans le plugin.',
    extensionEcartee: 'Sa collection parente est décochée. Cochez la collection parente dans le plugin pour publier cette collection.',
    dossierCite: (nombre: number, nom: string) => `${nombre} ${nombre === 1 ? 'variable emploie' : 'variables emploient'} ${nom}.`,
    valeurConservee: (nombre: number) => nombre === 1 ? 'Elle garde sa valeur.' : 'Elles gardent leur valeur.',
    libraries: 'Libraries',
    nature: 'library',
    variablesCitees: (nombre: number) => `${nombre} ${nombre > 1 ? 'variables citées' : 'variable citée'}`,
    libraryCochee: 'Le fichier de tokens contient les variables utilisées de cette library.',
    libraryDecochee: 'Les variables publiées gardent la valeur des variables de cette library.',
  },
  /** Les fichiers pour le code (P52). */
  sorties: {
    /** Le titre du constat à vérifier qui réunit les tokens refusés d'une collection ; `collection` est `null` quand le token n'en a pas. */
    refus: (nombre: number, collection: string | null) => {
      const sujet = nombre === 1 ? 'un token' : `${nombre} tokens`;
      const lieu = collection === null ? '' : ` de la collection « ${collection} »`;
      return `Le plugin ne peut pas écrire ${sujet}${lieu} dans les fichiers pour le code.`;
    },
    refusImpact: 'Publier envoie le fichier de tokens, sans les fichiers pour le code. Le code garde les valeurs de la dernière publication, pour tous les tokens.',
    refusAction: 'Corrigez chaque token signalé dans Figma, puis actualisez dans le plugin.',
    /** L'action d'un refus que Figma ne peut pas lever (`deux-axes`, `collection-etendue`…) : seul le réglage des fichiers le fait cesser. */
    refusLimiteAction: 'Chaque token signalé est correct dans Figma. Pour ne plus voir ce constat, désactivez les fichiers pour le code dans les Réglages.',
    /** La fin d'une liste de refus que le point ne détaille pas en entier. */
    refusSuivants: (nombre: number) => (nombre === 1 ? 'Un autre token est refusé.' : `${nombre} autres tokens sont refusés.`),
    reglageRefuse: 'Le dossier des fichiers pour le code donnerait à l’un d’eux le chemin du fichier de tokens :',
    reglageRefuseImpact: 'Ce fichier écraserait le fichier de tokens.',
    reglageRefuseAction: 'Choisissez un autre dossier dans les réglages du plugin, puis actualisez.',
    /** Le corps de la demande de fusion : d'où vient le réglage, puis un fichier par ligne. */
    corpsEntete: (provenance: 'depot' | 'plugin') => (provenance === 'depot'
      ? 'Fichiers pour le code, réglage de `ucm.config.json`. La commande `ucm tokens sorties` produit les mêmes fichiers.\n\nFichiers modifiés :'
      : 'Fichiers pour le code, réglage du plugin. La CLI ne lit pas le réglage du plugin. Pour produire les mêmes fichiers avec `ucm tokens sorties`, écrivez la clé `sorties` dans `ucm.config.json`.\n\nFichiers modifiés :'),
    corpsEtat: { nouveau: 'ajouté', modifie: 'modifié', retrait: 'supprimé', inchange: 'inchangé' },
    /** Les deux formats que le plugin propose, dans les mots du réglage et de la carte des fichiers. */
    formats: FORMATS_DE_SORTIE,
    /** La section « Fichiers envoyés » du mode Tokens : une carte, une rangée par fichier. Phrases de la maquette P52, relues au lot 4.4. */
    fichiers: {
      titre: 'Fichiers envoyés',
      nombre: (nombre: number) => `${nombre} ${nombre === 1 ? 'fichier' : 'fichiers'}`,
      /** La ligne grise de la tête : le fichier de tokens, puis les fichiers pour le code et leur format quand tous le partagent. */
      contenu: (tokens: string, nombre: number, format: keyof typeof FORMATS_DE_SORTIE | null) =>
        `${tokens} et ${nombre} ${nombre === 1 ? 'fichier' : 'fichiers'}${format === null ? '' : ` ${FORMATS_DE_SORTIE[format]}`}`,
      modifies: (nombre: number) => (nombre === 1 ? 'fichier modifié' : 'fichiers modifiés'),
      nouveau: 'nouveau',
      aRetirer: A_RETIRER,
      retrait: 'plus aucune variable de ce type',
      variables: (nombre: number) => `${nombre} ${nombre === 1 ? 'variable' : 'variables'}`,
      /** Le contenu d'un fichier qui porte un seul `$type`. */
      contenuDuType: (type: string, nombre: number) => {
        const mot = TYPES_DE_TOKENS[type];
        return mot === undefined ? `${nombre} ${nombre === 1 ? 'variable' : 'variables'}` : `${nombre} ${mot[nombre === 1 ? 0 : 1]}`;
      },
    },
    /** Le réglage des fichiers pour le code, sous « Gérer les tokens » des Réglages. */
    reglage: {
      libelle: 'Fichiers pour le code',
      aideAllume: (depot: string) => `En plus de tokens.json, la publication dépose dans ${depot} des fichiers que le code emploie tels quels.`,
      aideEteint: (depot: string) => `La publication dépose seulement tokens.json dans ${depot}.`,
      format: 'Format',
      decoupage: 'Fichiers',
      decoupages: { type: 'Un par type', 'fichier-unique': 'Un seul' },
      dossier: 'Dossier',
      /** Sous le champ du dossier quand la validation du kit le refuse. */
      dossierRefuse: 'Ce dossier n’est pas accepté. Écrivez son chemin dans le dépôt, sans barre oblique au début ni à la fin, par exemple src/tokens.',
      noteDuPlugin: (depot: string) => `Ce choix vaut pour le dépôt ${depot}, sauf si le dépôt impose ses propres réglages.`,
      noteDuDepot: (depot: string) => `Le dépôt ${depot} impose ces réglages. Pour les changer, demandez à un développeur de modifier ucm.config.json.`,
    },
  },
  /** Les changements depuis la publication retenue pour la comparaison. */
  changements: {
    contratsCites: (contrats: readonly string[], nouveau?: string) => `À vérifier. ${contrats.join(', ')} ${contrats.length === 1 ? 'cite' : 'citent'} ce token.${nouveau ? ` Le nouveau chemin est ${nouveau}.` : ''} Demandez à un développeur de mettre à jour les contrats concernés.`,
    rechercheArretee: {
      plafond: 'Le dossier contient plus de 200 contrats. La recherche des variables utilisées est arrêtée. Demandez à un développeur de vérifier les contrats concernés.',
      forge: 'Le plugin n’a pas pu lire les contrats du dépôt. La recherche des variables utilisées est arrêtée. Actualisez pour réessayer.',
    },
    titre: 'Changements depuis la dernière publication',
    aucun: 'Aucun changement depuis la dernière publication',
    /** Un contenu identique à l'aplati du poste ou à la dernière version de l'historique : la bande nomme sa source (M16). */
    identique: {
      poste: 'Identique au dernier envoi depuis ce poste',
      historique: 'Identique à la dernière publication fusionnée',
    },
    /** La base de la comparaison : le survol de la bande, et sous elle quand c'est l'historique ou le poste. */
    source: {
      demande: 'Comparé à la demande de fusion ouverte',
      base: 'Comparé au fichier de la branche de base',
      historique: 'Comparé à la dernière publication fusionnée',
      poste: 'Comparé au dernier envoi depuis ce poste',
    },
    nomDeLaBande: (nombre: number) => `Changements depuis la dernière publication, ${nombre}`,
    nomDesPuces: 'Nature des changements',
    puces: { tout: 'Tout', modifiee: 'Modifiées', renommee: 'Renommées', nouvelle: 'Nouvelles', retiree: 'Retirées' },
    nomDUnePuce: (libelle: string, nombre: number) => `${libelle}, ${nombre}`,
    collectionDecochee: (nombre: number) => `${nombre} ${nombre === 1 ? 'variable' : 'variables'}, collection décochée`,
    autres: (nombre: number) => `Afficher ${nombre} ${nombre === 1 ? 'autre changement' : 'autres changements'}`,
    replier: 'Replier la collection',
    historiqueNonLu: 'La dernière publication du dépôt n’a pas pu être lue.',
    posteTropGrand: 'Le plugin n’a pas conservé le dernier envoi depuis ce poste à cause de sa taille. Publiez pour enregistrer une nouvelle comparaison.',
    /** La ligne d'une collection dont le mode par défaut change : ses variables gardent leurs valeurs. */
    modeParDefaut: 'Mode par défaut',
    /** La ligne d'une collection étendue ajoutée, retirée ou rattachée à une autre collection. */
    collectionParente: (extension: string) => `Collection parente de ${extension}`,
    /** Le nom d'un mode que la ligne abrège, au survol. */
    modeSeulement: (mode: string) => `Seulement dans le mode ${mode}`,
  },
  publication: {
    composantModifie: 'Le composant a changé depuis l’analyse. L’analyse reprend. Publiez quand elle est finie.',
    verificationEnCours: 'Vérification en cours',
    lectureEnCours: 'Lecture en cours',
    publie: 'Publié',
    controleBloquant: 'Un contrôle bloque la publication',
    /** Le pied compte les points bloquants de l'export que les alertes du fichier détaillent. */
    pointsACorriger: (nombre: number) => (nombre === 1 ? '1 point à corriger' : `${nombre} points à corriger`),
    constatsAVerifier: (nombre: number) => (nombre === 1 ? '1 constat à vérifier' : `${nombre} constats à vérifier`),
    publier: 'Publier',
    telecharger: 'Télécharger',
    enCours: 'Publication…',
    ouvrir: OUVRIR_DEMANDE,
    ouvrirConfiguration: OUVRIR_CONFIGURATION,
    alerteChoix: 'Le choix diffère de la dernière publication.',
    raisons: {
      rienAPublier: 'Rien de nouveau à publier',
      aucuneCollection: 'Aucune collection cochée',
      choixNonLu: 'Le plugin n’a pas pu lire le choix de la dernière publication. Actualisez dans le plugin.',
      depotNonLu: 'Le plugin n’a pas pu lire le dépôt. Actualisez dans le plugin.',
      /** Une relecture des variables a remplacé celle que la publication vérifiait ; rien n'est publié. */
      lectureRelue: 'Le plugin a relu les variables pendant la vérification. Actualisez dans le plugin, puis relancez.',
      cibleIllisible: 'Figma ne peut pas lire le composant sélectionné. Sélectionnez de nouveau ce composant dans Figma.',
      libraryIllisible: 'Figma ne peut pas lire une variable de library. Activez cette library dans ce fichier Figma avant de publier.',
      /** Le refus du sandbox dit la même phrase (`DECLARATION_NON_LISIBLE`). */
      declarationIllisible: 'Ce fichier n’est pas lisible par cette version d’UCM Exporter. Ouvrez-le dans UCM Architect.',
    },
    sceau: {
      absent: {
        court: 'Ce composant n’a jamais été validé. Analysez-le dans UCM Architect.',
        complet: 'Ce composant n’a jamais été validé. Ouvrez-le dans UCM Architect et lancez son analyse. Il est validé quand aucun constat ne reste ouvert.',
      },
      'perime-empreinte': {
        court: 'Ce composant a changé depuis sa validation. Validez-le de nouveau dans UCM Architect.',
        complet: 'Ce composant a changé depuis sa validation. Ouvrez-le dans UCM Architect pour le valider de nouveau.',
      },
      'perime-ignores': {
        court: 'La liste des éléments ignorés a changé. Validez ce composant de nouveau dans UCM Architect.',
        complet: 'La liste des éléments ignorés du fichier a changé depuis la validation. Ouvrez ce composant dans UCM Architect pour le valider de nouveau.',
      },
      'perime-version': {
        court: 'Les règles de validation ont changé. Validez ce composant de nouveau dans UCM Architect.',
        complet: 'Les règles d’UCM Architect ont changé depuis la validation. Ouvrez ce composant dans UCM Architect pour le valider de nouveau.',
      },
      illisible: {
        court: 'La validation ne se lit pas. Validez ce composant de nouveau dans UCM Architect.',
        complet: 'La validation enregistrée sur ce composant ne se lit pas. Ouvrez-le dans UCM Architect pour le valider de nouveau.',
      },
      futur: {
        court: 'La validation vient d’une version plus récente. Mettez à jour UCM Exporter.',
        complet: 'La validation de ce composant vient d’une version plus récente d’UCM Architect. Mettez à jour UCM Exporter.',
      },
    },
  },
  destination: {
    titre: 'Destination',
    fermer: 'Fermer',
    surCePoste: 'Sur ce poste',
    telechargerSurCePoste: 'Télécharger sur ce poste',
    detailDuPoste: 'Aucun envoi vers un dépôt',
    ajouter: 'Ajouter un dépôt',
    gerer: 'Gérer les dépôts',
    ligneDuDepot: (branche: string, forge: string) => `Branche ${branche}, ${forge}`,
    nomAccessible: (nom: string, branche?: string) => (branche === undefined ? `Choisir la destination, ${nom}` : `Choisir la destination, ${nom}, branche ${branche}`),
    infobulle: (nom: string, branche?: string) => (branche === undefined ? nom : `${nom}, branche ${branche}`),
    voirLePoint: 'Montrer le point à corriger',
    /** Le point de connexion du sélecteur : son infobulle, et la fin de celle du sélecteur. */
    connexion: { connected: 'Connecté', checking: 'Connexion…', disconnected: 'Connexion refusée' },
  },
  depots: {
    ajouterTitre: 'Ajouter un dépôt',
    gererTitre: 'Gérer les dépôts',
    vide: 'Ajoutez un dépôt pour publier vos exports.',
    reinitialiser: 'Réinitialiser la liste',
    annuler: 'Annuler',
    carte: {
      nouveau: 'Nouveau dépôt',
      seConnecter: 'Se connecter',
      connexion: 'Connexion…',
      adresse: 'Adresse du dépôt',
      adressePlaceholder: 'https://github.com/mon-org/design-system-v3',
      dossierRetire: 'Le dossier de cette adresse ne fixe pas la destination des exports. Vérifiez le dépôt retenu avant d’enregistrer.',
      projetRetenu: (depot: string, forge: string, projet: string) => `${depot} ${forge} : ${projet}`,
      branche: 'Branche de base',
      jeton: 'Jeton d’accès',
      jetonEnregistre: 'Laissez ce champ vide pour conserver le jeton enregistré.',
      enregistrer: 'Enregistrer',
      supprimer: 'Supprimer',
      confirmerSuppression: 'Confirmer la suppression',
    },
  },
  reglages: {
    titre: 'Réglages',
    fermer: 'Fermer les réglages',
  },
  informations: {
    copierTrace: 'Copier la trace',
    traceCopiee: 'Trace copiée',
    version: (numero: string) => `Schéma de contrat ${numero}`,
    analyse: (duree: string) => `Analyse en ${duree}`,
    duree: (ms: number) => ms < 1000
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toFixed(1).replace('.', ',')} s`,
    etapes: {
      signature: 'Relevé du dessin',
      sujet: 'Lecture du sujet',
      controle: 'Contrôle du composant',
      regles: 'Règles d’usage',
      variants: 'Variants',
      index: 'Index des composants référencés',
      composition: 'Composition',
      wrapper: 'Wrapper',
      variables: 'Variables',
      structure: 'Structure',
      echantillons: 'Échantillons',
      compaction: 'Compaction',
      serialisation: 'Sérialisation',
      depot: 'Lecture du dépôt',
    } as Record<string, string>,
  },
  /** Les mots de la carte commune : ceux du socle, sans copie. */
  carteDeConstat: TEXTES_DE_CARTE_FR,
  constats: {
    selectionnerLeLayer: 'Sélectionner le layer',
    selectionnerLesLayers: (nombre: number) => `Sélectionner les ${nombre} layers`,
    /** Ce que le choix publie sous un même nom ou en plusieurs versions : le texte de la carte de chaque porteur. */
    conflit: {
      'prefixe-reserve': {
        quoi: 'Une collection utilise le nom réservé « styles ».',
        consequence: 'La collection et les styles ne peuvent pas être publiés sous le même nom.',
        geste: 'Renommez la collection dans Figma, puis actualisez.',
      },
      'prefixe-partage': {
        quoi: 'Ces collections donnent le même début de nom à leurs variables.',
        consequence: 'Le développeur ne peut plus distinguer les variables de ces collections dans le fichier de tokens.',
        geste: 'Renommez une de ces collections dans Figma ou décochez sa case dans le plugin.',
        collection: (nom: string) => `Collection « ${nom} »`,
        library: (nom: string) => `Library « ${nom} »`,
      },
      'versions-de-library': {
        quoi: 'Les versions de cette library utilisent des modes différents.',
        consequence: 'Le fichier de tokens ne peut pas associer chaque valeur à son mode.',
        geste: 'Mettez à jour cette library dans ce fichier Figma.',
      },
    },
    collection: {
      'alias-sans-cible': {
        quoi: 'Ces variables sont liées à une variable absente du fichier.',
        consequence: 'Le fichier de tokens ne contient pas leur valeur.',
        geste: 'Dans la fenêtre Variables, liez chacune de ces variables à une variable existante, puis actualisez dans le plugin.',
      },
      'variable-de-library-illisible': {
        quoi: 'Ces variables sont liées à une variable de library illisible.',
        consequence: 'Le plugin ne peut pas publier leur valeur dans le fichier de tokens.',
        geste: 'Vérifiez que la library est activée dans ce fichier Figma, puis actualisez dans le plugin.',
      },
      'collection-de-library-illisible': {
        quoi: 'Figma n’a pas pu lire la collection de library utilisée par ces variables.',
        consequence: 'Le plugin ne peut pas publier leur valeur dans le fichier de tokens.',
        geste: 'Vérifiez que la library est activée dans ce fichier Figma, puis actualisez dans le plugin.',
      },
    },
  },
  tokensP49: {
    variables: 'Variables',
    styles: 'Styles',
    retrait: (nombre: number) => nombre === 1 ? '1 variable à retirer du dépôt' : nombre + ' variables à retirer du dépôt',
    compte: (nombre: number, retraits: boolean) => retraits ? A_RETIRER : (nombre === 1 ? 'changement' : 'changements'),
    basePoste: (depot: string, branche: string) => 'Comparé au dernier envoi depuis ce poste vers ' + depot + ', branche ' + branche + '.',
    base: (depot: string, branche: string) => 'Comparé à la dernière publication dans ' + depot + ', branche ' + branche + '.',
  },
};
