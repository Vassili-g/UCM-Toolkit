/**
 * Les constats d'alias d'un fichier en structure libre qu'une même carte réunit (P58, 3.9 et 9.5). L'écran du mode Tokens les dessine et
 * le contrôle de lisibilité (`lisibilite.ts`) applique ensemble les corrections d'une carte : les deux lisent ce regroupement.
 *
 * - `alias-attendu` : une même règle (collection, type, cibles), les mêmes modes en écart et une même issue (question, sans correction,
 *   corrections exactes ou à confirmer). Les groupes qui tiennent dans un même dossier et ne diffèrent que par les modes ou par la case se
 *   réunissent ; une question et un constat à longue liste gardent leur carte.
 * - `alias-entre-groupes` : une carte par composant et par sens de la paire, les constats avec et sans correction à part.
 * - `mode-croise` : une carte par dossier de variables, les constats avec et sans correction à part.
 */
import type { Constat } from './constat.js';
import { estUnEcartGarde } from './pairesDeGroupes.js';

/** Une correction d'alias demande confirmation dès qu'un fait retire la preuve du rendu ou de l'usage attendu. */
export function aliasCocheParDefaut(constat: Constat): boolean {
  return constat.faits.parDossierDeMode !== 'oui' && constat.faits.sansVoisineEnRegle !== 'oui' && constat.faits.renduIdentique === 'oui';
}

const aUneCorrection = (constat: Constat): boolean => constat.correction !== undefined || (constat.corrections?.length ?? 0) > 0;
const texte = (constat: Constat, cle: string): string => String(constat.faits[cle] ?? '');
/** Le dossier de la variable d'un `alias-attendu` ou d'un `mode-croise`, dont le fait `variable` est le nom dans la collection. */
const dossierDeLaCarte = (constat: Constat): string => texte(constat, 'variable').split('/').slice(0, -1).join('/');

/** Le côté de la paire où est la variable, et son composant : les deux premiers dossiers sous ce côté. */
export function composantDeLAlias(constat: Constat): { cote: string; composant: string } {
  const collection = texte(constat, 'collection');
  const variable = texte(constat, 'variable');
  const cote = [texte(constat, 'groupeA'), texte(constat, 'groupeB')].find((groupe) => variable.startsWith(`${collection}/${groupe}/`)) ?? '';
  const relatif = variable.slice(`${collection}/${cote}/`.length).split('/');
  return { cote, composant: relatif.slice(0, -1).slice(0, 2).join('/') };
}

function cleDeBase(constat: Constat): string | null {
  const { faits } = constat;
  if (faits.genre === 'alias-attendu') {
    const issue = constat.question !== undefined || faits.sansListe !== undefined ? constat.id
      : aUneCorrection(constat) ? (aliasCocheParDefaut(constat) ? 'exactes' : 'a-confirmer') : 'sans-correction';
    return JSON.stringify(['attendu', issue, faits.collection, faits.sorte, faits.cibles, faits.modes, faits.modesAilleurs]);
  }
  if (faits.genre === 'alias-entre-groupes') {
    if (estUnEcartGarde(constat) || typeof faits.exception !== 'string') return null;
    const { cote, composant } = composantDeLAlias(constat);
    return JSON.stringify(['groupes', faits.collection, faits.groupeA, faits.groupeB, cote, composant, aUneCorrection(constat)]);
  }
  if (faits.genre === 'mode-croise') return JSON.stringify(['croise', faits.collection, faits.cibles, dossierDeLaCarte(constat), aUneCorrection(constat)]);
  return null;
}

/** La clé qui réunit les groupes d'un même dossier qu'un `alias-attendu` ne sépare que par ses modes ou sa case ; `null` hors de ce cas. */
function cleDeDossier(groupe: readonly Constat[]): string | null {
  const [premier] = groupe;
  if (premier.faits.genre !== 'alias-attendu' || premier.question !== undefined || premier.faits.sansListe !== undefined) return null;
  const dossier = dossierDeLaCarte(premier);
  if (groupe.some((constat) => dossierDeLaCarte(constat) !== dossier)) return null;
  const { faits } = premier;
  return JSON.stringify([faits.collection, faits.sorte, faits.cibles, dossier, aUneCorrection(premier)]);
}

/** Les constats que réunit la carte de chaque constat, par identifiant ; les membres d'une carte partagent la même liste, dans l'ordre reçu. */
export function regrouperLesCartesDAlias(constats: readonly Constat[]): ReadonlyMap<string, readonly Constat[]> {
  const base = new Map<string, Constat[]>();
  for (const constat of constats) {
    const cle = cleDeBase(constat);
    if (cle === null) continue;
    const groupe = base.get(cle) ?? [];
    groupe.push(constat);
    base.set(cle, groupe);
  }
  const parDossier = new Map<string, Constat[][]>();
  const groupes: Constat[][] = [];
  for (const groupe of base.values()) {
    const cle = cleDeDossier(groupe);
    if (cle === null) { groupes.push(groupe); continue; }
    parDossier.set(cle, [...(parDossier.get(cle) ?? []), groupe]);
  }
  const rang = new Map(constats.map((constat, place) => [constat.id, place] as const));
  for (const reunis of parDossier.values()) groupes.push(reunis.flat().sort((a, b) => rang.get(a.id)! - rang.get(b.id)!));
  return new Map(groupes.flatMap((groupe) => groupe.map((constat) => [constat.id, groupe as readonly Constat[]] as const)));
}
