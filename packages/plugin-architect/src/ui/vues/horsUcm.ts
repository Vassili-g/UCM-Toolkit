/**
 * L'alerte d'un fichier sans déclaration UCM précède les onglets du mode Tokens
 * quand un constat de style ou un défaut physique de C63 existe. Sans constat,
 * les onglets restent masqués. La Configuration porte la déclaration. Le bouton
 * n'écrit rien. `alerte-hors-ucm` limite sa colonne à sa hauteur (`arbre.css`).
 */
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';

import type { Application } from '../application';
import { TEXTES } from '../textes';

export function creerAlerteHorsUcm(app: Application): HTMLElement {
  const T = TEXTES.horsUcm;
  const colonne = document.createElement('div');
  colonne.className = 'container alerte-hors-ucm';
  colonne.hidden = true;
  const pile = document.createElement('div');
  pile.className = 'page-stack';
  const declarer = createButton({ label: T.declarer, variant: 'secondary', compact: true, onClick: () => app.ouvrirLaConfiguration() });
  pile.append(creerAlerte('info', { titre: T.titre, texte: T.texte, actions: [declarer] }));
  colonne.append(pile);
  return colonne;
}

/** Vrai quand le sandbox a annoncé un fichier sans déclaration UCM ; tant qu'il n'a rien annoncé, le fichier compte comme UCM. */
export const estHorsUcm = (architecture: string | null): boolean => architecture === 'absente' || architecture === 'libre';
