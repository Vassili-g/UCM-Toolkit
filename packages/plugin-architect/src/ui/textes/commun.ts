/** Les textes de la barre, de l'annonce et du pied, communs à tous les domaines. Le nom du produit ne s'écrit qu'ici et dans le manifest. */

export const NOM_DU_PRODUIT = 'UCM Architect';

/**
 * La place d'une mention dans une phrase que construit un texte, et le texte qui cite un layer : le kit les possède, car ses phrases de constat
 * (`controles/textesDesConstats.ts`) en sont faites ; les autres textes d'Architect les reprennent de lui.
 */
export { citationDeMention, duLayerCite, MOTIF_DE_CITATION } from '@ucm-kit/core/controles';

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
