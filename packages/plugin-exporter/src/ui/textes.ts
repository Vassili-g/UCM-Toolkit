import { TEXTES_DE_CARTE_FR } from 'ucm-plugin-socle/src/ui/textesDeCarte';

const OUVRIR_CONFIGURATION = 'Ouvrir la configuration';
const OUVRIR_DEMANDE = 'Ouvrir la demande de fusion';

/** Textes de la barre, de la vue du composant, du pied de publication et des informations de la configuration. */
export const TEXTES = {
  enTete: {
    configuration: 'Configuration',
    ouvrirConfiguration: OUVRIR_CONFIGURATION,
    mode: 'Mode',
    modeTokens: 'Tokens',
    modeComposant: 'Composant',
    actualiser: 'Actualiser',
  },
  composant: {
    analyse: 'Analyse du composant…',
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
    nonFusionnes: 'Les tokens ne sont pas encore fusionnés dans le dépôt.',
    fusionnerTokens: 'Demandez à un développeur de fusionner la demande des tokens avant celle du composant.',
    surtitre: 'Tokens du fichier',
    lectureDuFichier: 'Lecture des variables du fichier…',
    collectionApparue: (nom: string) => `La collection « ${nom} » vient d’apparaître. Vérifiez sa case dans le plugin.`,
    libraryApparue: (nom: string) => `La library « ${nom} » vient d’apparaître. Vérifiez sa case dans le plugin.`,
    choixAVerifier: 'Le choix diffère de la dernière publication. Vérifiez les cases dans le plugin.',
    toutCoche: 'Tout est coché. La dernière publication exclut des éléments de ce fichier. Vérifiez les cases dans le plugin.',
    collections: 'Collections',
    nonPubliee: 'non publiée',
    unMode: '1 mode',
    exporterCollection: (nom: string) => `Exporter la collection ${nom}`,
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
    /** Le nom d'un mode que la ligne abrège, au survol. */
    modeSeulement: (mode: string) => `Seulement dans le mode ${mode}`,
  },
  publication: {
    composantModifie: 'Le composant a changé depuis l’analyse. L’analyse reprend. Publiez quand elle est finie.',
    verificationEnCours: 'Vérification en cours',
    publie: 'Publié',
    controleBloquant: 'Un contrôle bloque la publication',
    /** Le pied compte les points bloquants de l'export que les alertes du fichier détaillent. */
    pointsACorriger: (nombre: number) => (nombre === 1 ? '1 point à corriger' : `${nombre} points à corriger`),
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
};
