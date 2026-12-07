/** Textes de la barre, du pied de publication et des informations de la configuration. */
export const TEXTES = {
  enTete: {
    configuration: 'Configuration',
    ouvrirConfiguration: 'Ouvrir la configuration',
    mode: 'Mode',
    modeTokens: 'Tokens',
    modeComposant: 'Composant',
    actualiser: 'Actualiser',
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
};
