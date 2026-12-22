/**
 * Écrit les corrections de sorte `nom-de-calque` (P37) : renommer les calques d'une cible, un par variant, avec le nom de
 * `apres.nom`. Le nom d'un calque est une clé du contrat publié, donc seul le composant analysé et local se renomme : jamais un
 * calque sous une instance (`sous-instance`), jamais un maître distant (`maitre-distant`).
 *
 * Avant d'écrire, chaque calque de `cible.layers` est relu : il existe (`objet-change`), il est local et hors instance, et quand
 * `aRelire.reference` existe, une des références de propriété du calque (`characters`, `visible`, `mainComponent`) est encore celle-là
 * (`objet-change`). Le nom du premier calque doit encore être `avant` (`objet-change`) : la correction ne dit pas si les autres
 * calques portaient le même nom, leur nom ne se vérifie donc pas. Un seul calque qui échoue à la relecture saute la correction
 * entière : renommer une partie des variants ferait deux clés pour un même calque. La validation de tous les calques suit leur
 * collecte asynchrone et précède les écritures sans attente.
 *
 * Le fichier n'a pas à déclarer UCM : un nom de calque n'écrit aucun token, et la déclaration n'est pas lue (recherche P37, section 6).
 *
 * Un texte reçoit toujours `name` puis `autoRename = false`, même quand le nom ne change pas : Figma renommerait sinon le calque
 * d'après son contenu, et la clé publiée suivrait le texte. Un renommage que Figma refuse saute la correction (`erreur`) ; les
 * calques déjà renommés le restent jusqu'au Ctrl+Z du lot, et `peutAvoirEcrit` le dit. Ce fichier ne pose aucun point d'annulation,
 * `ecrireLeLot` en pose un pour le lot.
 */
import type { Correction } from '@ucm-kit/core/controles';

import type { LiaisonSautee, MotifDeLiaisonSaute } from './liaisons';

/** Un calque tel que le renommage le lit et l'écrit. */
export interface CalqueRenommable {
  readonly id: string;
  name: string;
  readonly type: string;
  readonly parent?: CalqueRenommable | null;
  readonly removed?: boolean;
  readonly remote?: boolean;
  readonly componentPropertyReferences?: Readonly<Record<string, string>> | null;
  autoRename?: boolean;
}

export interface ApiDeNomsDeCalques {
  getNodeByIdAsync(id: string): Promise<CalqueRenommable | null>;
}

export interface ResultatDesNomsDeCalques {
  readonly ecrites: string[];
  readonly sautees: LiaisonSautee[];
  /** Le nombre de calques renommés, toutes corrections ensemble. */
  readonly calques: number;
  /** Une correction a renommé des calques avant de lever : aucune n'est écrite, mais l'analyse affichée ne vaut plus. */
  readonly peutAvoirEcrit?: true;
}

const apiDeFigma = (): ApiDeNomsDeCalques => figma as unknown as ApiDeNomsDeCalques;

const CHAMPS_DE_REFERENCE = ['characters', 'visible', 'mainComponent'] as const;

/** Où le calque vit, quand ce n'est pas le composant local de l'analyse : son nom ne se change pas d'ici. */
export function lieuInterdit(calque: CalqueRenommable): 'sous-instance' | 'maitre-distant' | null {
  for (let courant: CalqueRenommable | null | undefined = calque; courant; courant = courant.parent) {
    if (courant.remote === true) return 'maitre-distant';
    if (courant !== calque && courant.type === 'INSTANCE') return 'sous-instance';
  }
  return null;
}

/** Les calques de la cible relus, ou le motif de l'écart entre la correction et le document. */
async function relire(api: ApiDeNomsDeCalques, correction: Correction): Promise<CalqueRenommable[] | MotifDeLiaisonSaute> {
  const identifiants = [...new Set(correction.cible.layers ?? (correction.cible.layer === undefined ? [] : [correction.cible.layer]))];
  if (identifiants.length === 0 || correction.apres.nom === '') return 'objet-change';
  const calques: CalqueRenommable[] = [];
  for (const identifiant of identifiants) {
    const calque = await api.getNodeByIdAsync(identifiant).catch(() => null);
    if (!calque) return 'objet-change';
    calques.push(calque);
  }
  return calques;
}

/** Les homologues peuvent changer pendant la lecture du suivant : toute la cible se valide après la dernière attente. */
function relireSansAttendre(calques: readonly CalqueRenommable[], correction: Correction): MotifDeLiaisonSaute | null {
  for (const calque of calques) {
    if (calque.removed) return 'objet-change';
    const lieu = lieuInterdit(calque);
    if (lieu !== null) return lieu;
    const { reference } = correction.aRelire;
    if (reference !== undefined) {
      const references = calque.componentPropertyReferences;
      if (!references || !CHAMPS_DE_REFERENCE.some((champ) => references[champ] === reference)) return 'objet-change';
    }
  }
  if (correction.avant !== null && calques[0].name !== correction.avant) return 'objet-change';
  return null;
}

/** Applique les corrections de sorte `nom-de-calque`, une à la fois, sans point d'annulation. Les autres sortes sont ignorées. */
export async function ecrireLesNomsDeCalques(corrections: readonly Correction[], api: ApiDeNomsDeCalques = apiDeFigma()): Promise<ResultatDesNomsDeCalques> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  const aEcrire = corrections.filter((correction) => correction.sorte === 'nom-de-calque');
  if (aEcrire.length === 0) return { ecrites, sautees, calques: 0 };
  let calques = 0;
  let peutAvoirEcrit = false;
  for (const correction of aEcrire) {
    let ecrits = 0;
    try {
      const relus = await relire(api, correction);
      if (typeof relus === 'string') { sautees.push({ id: correction.id, motif: relus }); continue; }
      const motif = relireSansAttendre(relus, correction);
      if (motif !== null) { sautees.push({ id: correction.id, motif }); continue; }
      for (const calque of relus) {
        calque.name = correction.apres.nom;
        ecrits += 1;
        if (calque.type === 'TEXT') calque.autoRename = false;
      }
      ecrites.push(correction.id);
      calques += ecrits;
    } catch {
      if (ecrits > 0) peutAvoirEcrit = true;
      sautees.push({ id: correction.id, motif: 'erreur' });
    }
  }
  return { ecrites, sautees, calques, ...(peutAvoirEcrit ? { peutAvoirEcrit: true as const } : {}) };
}
