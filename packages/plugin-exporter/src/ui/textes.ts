import { TEXTES_DE_CARTE_FR } from 'ucm-plugin-socle/src/ui/textesDeCarte';

/** Textes de la barre, de la vue du composant, du pied de publication et des informations de la configuration. */
export const TEXTES = {
  enTete: {
    configuration: 'Configuration',
    ouvrirConfiguration: 'Ouvrir la configuration',
    mode: 'Mode',
    modeTokens: 'Tokens',
    modeComposant: 'Composant',
    actualiser: 'Actualiser',
  },
  composant: {
    vide: 'Sélectionnez un composant ou un component set dans Figma.',
    /** L'étape d'une boucle de lecture : « Lecture des variants, 4 sur 12 ». Le point de suspension de l'étape tombe. */
    lecture: (etape: string, fait: number, total: number) => `${etape.replace(/…$/, '')}, ${fait} sur ${total}`,
  },
  tokens: {
    dossiers: 'Dossiers',
    modes: 'Modes',
    extensions: 'Collections étendues',
    parDefaut: 'par défaut',
    modeParDefaut: 'Le mode par défaut est toujours publié.',
    collectionDeclaree: 'Le dépôt utilise les modes de cette collection. Elle reste donc publiée.',
    modeDeclare: 'Le dépôt utilise ce mode. Il reste donc publié.',
    dernierDossier: 'Le dépôt utilise les modes de cette collection. Gardez au moins un dossier coché.',
    extensionEcartee: 'Sa collection parente est décochée. Cochez-la d’abord pour publier celle-ci.',
    dossierCite: (nombre: number, nom: string) => `${nombre} ${nombre === 1 ? 'variable emploie' : 'variables emploient'} ${nom}.`,
    valeurConservee: (nombre: number) => nombre === 1 ? 'Elle garde sa valeur.' : 'Elles gardent leur valeur.',
    libraries: 'Libraries',
    nature: 'library',
    variablesCitees: (nombre: number) => `${nombre} ${nombre > 1 ? 'variables citées' : 'variable citée'}`,
    libraryCochee: 'Ses variables citées sont publiées dans tokens.json.',
    libraryDecochee: 'Ses variables ne sont pas publiées. Les tokens qui les citent reçoivent leur valeur.',
  },
  /** La bande des changements du mode Tokens (6.2). Textes provisoires de la maquette, que 7.1 réécrit. */
  changements: {
    contratsCites: (contrats: readonly string[], nouveau?: string) => `À vérifier. ${contrats.join(', ')} ${contrats.length === 1 ? 'cite' : 'citent'} ce token.${nouveau ? ` Le nouveau chemin est ${nouveau}.` : ''} Mettez à jour les contrats concernés.`,
    rechercheArretee: {
      plafond: 'Le dossier contient plus de 200 contrats. La recherche des tokens cités est arrêtée. Demandez à un développeur de vérifier les contrats concernés.',
      forge: 'Les contrats du dépôt n’ont pas pu être lus. La recherche des tokens cités est arrêtée. Actualisez pour réessayer.',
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
    autres: (nombre: number) => `${nombre} ${nombre === 1 ? 'autre' : 'autres'}`,
    replier: 'Replier',
    historiqueNonLu: 'La dernière publication du dépôt n’a pas pu être lue.',
    posteTropGrand: 'Le dernier envoi depuis ce poste était trop gros pour être gardé : aucune comparaison n’est possible à partir de lui.',
    /** Le nom d'un mode que la ligne abrège, au survol. */
    modeSeulement: (mode: string) => `Seulement dans le mode ${mode}`,
  },
  publication: {
    publier: 'Publier',
    telecharger: 'Télécharger',
    enCours: 'Publication…',
    ouvrir: 'Ouvrir',
    ouvrirConfiguration: 'Ouvrir la configuration',
    alerteChoix: 'Le choix diffère de la dernière publication.',
    raisons: {
      rienAPublier: 'Rien de nouveau à publier',
      aucuneCollection: 'Aucune collection cochée',
      choixNonLu: 'Le choix de la dernière publication n’est pas lu. Actualisez.',
      depotNonLu: 'Le dépôt n’est pas lu. Actualisez.',
      cibleIllisible: 'Le composant sélectionné ne se lit pas.',
      libraryIllisible: 'Une variable de library ne se lit pas. Corrigez-la avant de publier.',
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
        consequence: 'Leurs variables se mélangent dans tokens.json, et le développeur ne peut plus les distinguer.',
        geste: 'Renommez l’une de ces collections, ou décochez-en une.',
        collection: (nom: string) => `Collection « ${nom} »`,
        library: (nom: string) => `Library « ${nom} »`,
      },
      'versions-de-library': {
        quoi: 'Cette library est lue en plusieurs versions, aux modes différents.',
        consequence: 'tokens.json ne peut pas dire à quel mode appartient la valeur de chaque version.',
        geste: 'Mettez à jour la library dans ce fichier Figma, pour que ses variables viennent d’une seule version.',
      },
    },
    collection: {
      'alias-sans-cible': {
        quoi: 'Ces variables sont liées à une variable absente du fichier.',
        consequence: 'Leur valeur manque dans tokens.json.',
        geste: 'Dans la fenêtre Variables, liez chacune de ces variables à une variable existante, puis relancez l’analyse.',
      },
      'variable-de-library-illisible': {
        quoi: 'Ces variables sont liées à une variable de library illisible.',
        consequence: 'Leur valeur ne peut pas s’écrire dans tokens.json.',
        geste: 'Vérifiez que la library est activée dans ce fichier Figma, puis relancez l’analyse.',
      },
      'collection-de-library-illisible': {
        quoi: 'Figma n’a pas pu lire la collection de library utilisée par ces variables.',
        consequence: 'Leur valeur ne peut pas s’écrire dans tokens.json.',
        geste: 'Vérifiez que la library est activée dans ce fichier Figma, puis relancez l’analyse.',
      },
    },
  },
};
