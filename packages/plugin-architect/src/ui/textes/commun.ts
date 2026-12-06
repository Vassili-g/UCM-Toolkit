/** Les textes de la barre, de l'annonce et du pied, communs à tous les domaines. Le nom du produit ne s'écrit qu'ici et dans le manifest. */

export const NOM_DU_PRODUIT = 'UCM Architect';

/** Le nom d'un layer dans une phrase, une ligne de lieu ou un titre : « ou ». Sans guillemets, un layer nommé « ou » se lit comme un mot de la phrase. Même forme que les messages du socle (`layer « icon »`). */
export const nomDeLayer = (nom: string): string => `« ${nom} »`;

const DEBUT_DE_CITATION = '\u0001';
const FIN_DE_CITATION = '\u0002';

/**
 * La place d'une mention dans une phrase que construit un texte : le texte écrit `citationDeMention(0)` là où la carte pose la mention de
 * rang 0, et `morceauxAvecMentions` (ignores/modele.ts) la remplace par la mention. Le texte ne met jamais un layer, une variante ou un mode en forme.
 */
export const citationDeMention = (rang: number): string => `${DEBUT_DE_CITATION}${rang}${FIN_DE_CITATION}`;

/** Les citations de mention d'un texte, avec leur rang, dans l'ordre. */
export const MOTIF_DE_CITATION = new RegExp(`${DEBUT_DE_CITATION}(\\d+)${FIN_DE_CITATION}`, 'g');

/** « du layer « X » », ou « de » suivi de la mention quand le layer en est une. */
export const duLayerCite = (layer: string): string => (layer.includes(DEBUT_DE_CITATION) ? `de ${layer}` : `du layer ${nomDeLayer(layer)}`);

export const TEXTES_COMMUN = {
  marque: 'UCM',
  produit: NOM_DU_PRODUIT,
  actualiser: 'Actualiser',
  actualiserAide: 'Relire les variables du fichier',
  annuler: 'Annuler',
  configuration: 'Configuration',
  configurationAide: 'Ouvrir la configuration des noms',
  analyser: 'Analyser',
  analyserAide: 'Lire le composant et contrôler ses liaisons',
  actualiserLAnalyseAide: 'Relire ce qui a changé depuis l’analyse. Maj+clic : tout relire depuis le début',
  selectionnerUnComposant: 'Sélectionnez un composant dans Figma',
  constats: 'Constats',
  constatsOuvrir: 'Ouvrir le panneau des constats',
  constatsFermer: 'Fermer le panneau des constats',
  frontiereDuPanneau: 'Tirer pour changer la largeur',
  horsUcm: {
    titre: 'Ce fichier n’est pas déclaré UCM.',
    texte: 'Les onglets « Constats » et « Règles » s’ouvrent après la déclaration.',
    declarer: 'Déclarer dans la Configuration',
  },
  rechercher: 'Rechercher',
  rechercheEtiquette: 'Recherche dans toutes les collections',
  rechercheAide: 'Cherche dans le nom, la collection, la description et la valeur',
  contexteDeFamille: (nom: string) => `Mode de ${nom}`,
  defautDeFamille: (mode: string) => `${mode} (défaut)`,
  modes: {
    etiquette: 'Mode de l’explorateur',
    noms: { large: 'Tokens', etroite: 'Composant' },
    aides: { large: 'Explorer les collections de variables du fichier', etroite: 'Lire les tokens du composant sélectionné dans Figma' },
  },
};
