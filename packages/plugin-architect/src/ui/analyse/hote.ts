/**
 * Le composant qui pose une pièce interne analysée seule (P41, lot 3.2) : une alerte en tête du panneau. Un seul hôte, ou l'hôte
 * choisi, est nommé. Plusieurs hôtes sans choix demandent le choix, un bouton par hôte. Aucun hôte, ou une recherche interrompue,
 * dit que les couleurs ne sont pas jugées. Le modèle ne touche pas au DOM : `creerLAlerteDeLHote` le dessine.
 */
import { creerAlerte, type TypeDAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';

import type { HotesDeLAnalyse } from '../../messages/analyse';
import { TEXTES } from '../textes';

const T = TEXTES.panneauDesConstats.hoteDeLaPiece;

export interface LigneDeLHote {
  readonly type: TypeDAlerte;
  readonly texte: string;
  /** Une limite de lecture, dite sous le texte. */
  readonly meta?: string;
  /** Les hôtes que le designer peut choisir : tous sans choix, les autres une fois un hôte choisi. */
  readonly choix: readonly { readonly id: string; readonly libelle: string }[];
}

export function ligneDeLHote(hotes: HotesDeLAnalyse): LigneDeLHote {
  const meta = hotes.instancesMasqueesIgnorees ? T.masquees : undefined;
  const autres = (hotes.choix ?? []).filter(({ id }) => id !== hotes.hote?.id).map(({ id, nom }) => ({ id, libelle: T.choisirUn(nom) }));
  switch (hotes.statut) {
    case 'unique': return { type: 'info', texte: T.unique(hotes.hote?.nom ?? ''), ...(meta ? { meta } : {}), choix: [] };
    case 'choisi': return { type: 'info', texte: T.choisi(hotes.hote?.nom ?? ''), ...(meta ? { meta } : {}), choix: autres };
    case 'plusieurs': return { type: 'verifier', texte: T.plusieurs, ...(meta ? { meta } : {}), choix: autres };
    case 'aucun': return { type: 'verifier', texte: T.aucun, ...(meta ? { meta } : {}), choix: [] };
    case 'incomplet': return { type: 'verifier', texte: T.incomplet[hotes.raison ?? 'lecture'], ...(meta ? { meta } : {}), choix: [] };
  }
}

/** L'alerte de l'hôte ; `choisir` relance l'analyse avec l'hôte désigné. */
export function creerLAlerteDeLHote(hotes: HotesDeLAnalyse, choisir: (hote: string) => void): HTMLElement {
  const { type, texte, meta, choix } = ligneDeLHote(hotes);
  const actions = choix.map(({ id, libelle }) => createButton({ label: libelle, variant: 'secondary', compact: true, onClick: () => choisir(id) }));
  return creerAlerte(type, { texte, ...(meta ? { meta } : {}), actions });
}
