/** Les mots français de `TextesDeCarte`, écrits une seule fois pour les plugins monolingues (Exporter, Architect). Palettes est bilingue et garde les siens. */
import type { TextesDeCarte } from './CarteDeConstat';

export const TEXTES_DE_CARTE_FR: TextesDeCarte = {
  gabarits: { correction: 'Correction', modele: 'Correction par modèle', question: 'Question' },
  etats: { appliquee: 'Appliquée', annulee: 'Annulée dans Figma', 'plus-tard': 'Plus tard', perimee: 'À relire', ignoree: 'Ignoré dans ce fichier', gardee: 'Gardé tel quel' },
  plusDActions: 'Plus d’actions',
  toutCocher: 'Tout cocher',
  seuilTenu: 'seuil tenu',
  sousLeSeuil: 'sous le seuil',
  exempleDeBouton: 'Bouton',
  exempleDeTexte: 'Texte',
};
