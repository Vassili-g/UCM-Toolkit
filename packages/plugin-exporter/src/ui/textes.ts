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
      /** Provisoire jusqu'à la case 7.1 de P23. */
      sansSceauValide: 'Pas encore validé pour l’export. Ouvrez ce composant dans UCM Architect.',
      /** Le refus du sandbox dit la même phrase (`DECLARATION_NON_LISIBLE`). */
      declarationIllisible: 'Ce fichier n’est pas lisible par cette version d’UCM Exporter. Ouvrez-le dans UCM Architect.',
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
    /** Provisoires : le relevé des collections n'avait pas de phrase, la case 7.1 de P43 les réécrit. */
    collection: {
      'alias-sans-cible': {
        quoi: 'Ces variables pointent vers une variable absente du fichier.',
        consequence: 'Leur valeur reste vide dans tokens.json.',
        geste: 'Reliez chacune à une variable existante dans Figma, puis relancez l’analyse.',
      },
      'variable-de-library-illisible': {
        quoi: 'Ces variables pointent vers une variable de library que le plugin ne peut pas lire.',
        consequence: 'Leur valeur ne peut pas s’écrire dans tokens.json.',
        geste: 'Rendez la library lisible dans Figma, puis relancez l’analyse.',
      },
      'collection-de-library-illisible': {
        quoi: 'Ces variables pointent vers une collection de library que le plugin ne peut pas lire.',
        consequence: 'Leur valeur ne peut pas s’écrire dans tokens.json.',
        geste: 'Rendez la library lisible dans Figma, puis relancez l’analyse.',
      },
    },
  },
};
