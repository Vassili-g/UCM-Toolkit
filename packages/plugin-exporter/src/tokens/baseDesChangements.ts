/**
 * La base de la comparaison des changements (6.1) : de quelle publication le contenu construit se compare, et ce que la comparaison
 * rend. Aucune lecture, aucun texte : la bande de 6.2 écrit les phrases. « Rien à publier » vient du verdict de 5.1 que l'appelant
 * passe ; ce module ne le recalcule pas.
 */
import { laDernierePublication } from '../depot';
import { dateDeCreation } from '../forges/forge';
import type { EtatDuDepot, LectureDuDepot } from '../depot';
import { comparerLesTokens } from './changements';
import type { ChangementDeToken, TokensAplatis } from './changements';
import { aplatirLeContenu } from './rangement';
import type { EnvoiRange } from './rangement';
import type { ContratsCitantLesTokens } from './contratsCitantLesTokens';

/**
 * `demande`, `base` et `historique` : la dernière publication retenue par M1. `poste` : l'aplati rangé (M3). `historique-non-lu` : rien
 * ne se compare, la dernière publication du dépôt n'a pas pu être lue et le poste n'a pas d'aplati. `aucune` : pas de publication.
 */
export type SourceDesChangements = 'demande' | 'base' | 'historique' | 'poste' | 'historique-non-lu' | 'aucune';

export type ChangementsDuContenu = {
  source: SourceDesChangements;
  /** La dernière publication du dépôt n'a pas pu être lue : la bande le dit en tête, même quand elle compare à l'aplati du poste. */
  historiqueNonLu: boolean;
  /** L'aplati du poste dépasse le plafond d'un aplati : il n'a pas été rangé, donc rien ne s'y compare. */
  posteTropGrand: boolean;
  /** Aucune entrée contre une base nommée. Pour `poste` et `historique`, la bande verte nomme sa source et Publier reste actif (M16). */
  identique: boolean;
  /** Le verdict `jumeau` de 5.1 : « rien à publier ». Jamais vrai pour `poste` ni `historique`. */
  rienAPublier: boolean;
  entrees: ChangementDeToken[];
  contrats?: ContratsCitantLesTokens;
};

/** Rien ne dit ce qui a été publié : ni fichier sur la base, ni demande ouverte, et l'historique ne se lit pas (ou le dépôt non plus). */
function historiqueIllisible(depot: EtatDuDepot): boolean {
  if (depot.etat === 'non-lu') return true;
  return depot.etat === 'lu' && depot.surLaBase === null && depot.enVol.length === 0 && depot.historique?.etat === 'non-lu';
}

/**
 * M1 : l'aplati du poste passe devant la publication de la forge seulement quand sa date est strictement plus récente ; à égalité,
 * la forge passe devant. Un aplati sans date ne sert que sans publication lue. Le fichier de la base n'a pas de date quand
 * l'historique n'est pas lu : une source de la forge non datable n'est pas dépassée.
 */
function posteEstPlusRecent(publication: { source: SourceDesChangements; creeeLe: string | null }, envoi: EnvoiRange | null): boolean {
  if (!envoi?.aplati || publication.source === 'base') return false;
  return dateDeCreation({ creeeLe: envoi.date }) > dateDeCreation(publication);
}

/**
 * `nouveau` : l'aplati du contenu construit. `jumeau` : le verdict de 5.1 sur ce contenu, `null` sans dépôt lu. `envoi` : le dernier
 * envoi rangé sur le poste pour ce dépôt ou ce fichier.
 */
export function changementsDuContenu(
  nouveau: TokensAplatis, depot: EtatDuDepot, jumeau: LectureDuDepot['jumeau'], envoi: EnvoiRange | null,
  contrats?: ContratsCitantLesTokens,
): ChangementsDuContenu {
  const cites = contrats?.etat === 'arretee' || (contrats?.etat === 'lu' && Object.keys(contrats.parToken).length > 0) ? { contrats } : {};
  const historiqueNonLu = historiqueIllisible(depot);
  const posteTropGrand = envoi?.tropGrand === true && envoi.aplati === null;
  const publication = depot.etat === 'lu' ? laDernierePublication(depot) : null;
  const aplatiPublie = publication === null ? null : aplatirLeContenu(publication.contenu);
  if (publication !== null && aplatiPublie !== null && !posteEstPlusRecent(publication, envoi)) {
    const entrees = comparerLesTokens(aplatiPublie, nouveau);
    // Seule la demande ouverte et le fichier de la base donnent un jumeau (5.1) : une version de l'historique est une base de comparaison, jamais « rien à publier ».
    return { ...cites, source: publication.source, historiqueNonLu, posteTropGrand, identique: entrees.length === 0, rienAPublier: publication.source !== 'historique' && jumeau !== null, entrees };
  }
  if (envoi?.aplati) {
    const entrees = comparerLesTokens(envoi.aplati, nouveau);
    return { ...cites, source: 'poste', historiqueNonLu, posteTropGrand, identique: entrees.length === 0, rienAPublier: false, entrees };
  }
  return { ...cites, source: historiqueNonLu ? 'historique-non-lu' : 'aucune', historiqueNonLu, posteTropGrand, identique: false, rienAPublier: false, entrees: [] };
}
