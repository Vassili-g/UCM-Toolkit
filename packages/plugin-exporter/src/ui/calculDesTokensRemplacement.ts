/**
 * La règle qui dit qu'une requête au Worker des tokens en rend une autre inutile. Le client (`calculDesTokens.ts`) l'applique aux réponses
 * qu'il attend, le Worker (`calculDesTokensWorker.ts`) aux requêtes qui attendent dans sa file : les deux retirent les mêmes requêtes,
 * donc le Worker ne calcule jamais une réponse que le client a déjà cessé d'attendre. Le module n'importe que des types : il entre dans
 * les deux bundles sans rien y tirer d'autre.
 */
import type { RequeteDeTokens } from '../messages';

type Demande = Pick<RequeteDeTokens, 'type' | 'generation'>;

/**
 * Vrai quand `nouvelle` rend `ancienne` inutile.
 * - Une lecture remplace toute requête d'une génération plus ancienne, et toute lecture qui attend.
 * - Le dépôt lu remplace la vue et le contenu qui attendent : le choix rapproché de ce dépôt les redemande.
 * - Un contenu remplace le contenu qui attend, une vue la vue qui attend : seul le dernier choix compte.
 * - Publier (`verifier`) et les contrats n'en remplacent aucune : un clic de plus ne retire pas un verdict, et une case ne retire pas Publier.
 */
export function remplaceLaDemande(nouvelle: Demande, ancienne: Demande): boolean {
  if (nouvelle.type === 'lecture') return ancienne.type === 'lecture' || ancienne.generation < nouvelle.generation;
  if (nouvelle.type === 'depot') return ancienne.type === 'vue' || ancienne.type === 'contenu';
  if (nouvelle.type === 'contenu' || nouvelle.type === 'vue') return ancienne.type === nouvelle.type;
  return false;
}
