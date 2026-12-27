/**
 * Les dossiers de variables qui contiennent les composants d'un fichier en structure libre (P58, 11.9). Le kit ne lit aucun nom pour les
 * reconnaître : il propose les dossiers dont les sous-dossiers se retrouvent dans une autre collection, et le designer coche les siens une
 * fois par fichier. Sans réponse, aucun constat n'a de composant.
 */
import { cheminDansLaCollection, collectionParCle, type CatalogueDeReference } from './catalogue.js';

/** Un dossier coché : le nom de sa collection et son chemin dans cette collection. */
export interface DossierDeComposants {
  readonly collection: string;
  readonly dossier: string;
}

export interface DossierDeComposantsPropose extends DossierDeComposants {
  /** Le nombre de sous-dossiers directs : autant de composants si le designer coche ce dossier. */
  readonly sousDossiers: number;
}

/** Deux dossiers de collections différentes se répondent à partir de ce nombre de sous-dossiers de même nom. */
export const SOUS_DOSSIERS_COMMUNS_MINIMUM = 3;
/** Un dossier se propose quand il a au moins cette part des sous-dossiers communs du premier : les dossiers de composants d'un fichier en ont des nombres voisins. */
const PART_DU_PREMIER = 0.25;

interface DossierLu { readonly collection: string; readonly chemin: readonly string[]; readonly enfants: Set<string>; communs: number }

/** Les sous-dossiers directs de chaque dossier : un nom qui porte lui-même un dossier ou une variable plus bas. La racine d'une collection n'en est pas un. */
function lireLesDossiers(catalogue: CatalogueDeReference): DossierLu[] {
  const lus = new Map<string, DossierLu>();
  for (const variable of catalogue.variables) {
    const collection = collectionParCle(catalogue, variable.collection);
    if (variable.etat !== 'presente' || !collection || collection.etat !== 'lue') continue;
    const segments = cheminDansLaCollection(variable, catalogue);
    for (let rang = 1; rang < segments.length - 1; rang += 1) {
      const chemin = segments.slice(0, rang);
      const cle = JSON.stringify([collection.nom, ...chemin]);
      const dossier = lus.get(cle) ?? { collection: collection.nom, chemin, enfants: new Set<string>(), communs: 0 };
      dossier.enfants.add(segments[rang].toLowerCase());
      lus.set(cle, dossier);
    }
  }
  return [...lus.values()];
}

const contient = (parent: DossierLu, enfant: DossierLu): boolean =>
  parent.collection === enfant.collection && parent.chemin.length < enfant.chemin.length && parent.chemin.every((segment, rang) => segment === enfant.chemin[rang]);

/** Les dossiers à proposer, par nombre de sous-dossiers communs. Un dossier dont un parent ou un enfant en a davantage ne se propose pas. */
export function dossiersDeComposantsAProposer(catalogue: CatalogueDeReference): DossierDeComposantsPropose[] {
  if (catalogue.architecture !== 'libre') return [];
  const dossiers = lireLesDossiers(catalogue).filter(({ enfants }) => enfants.size >= SOUS_DOSSIERS_COMMUNS_MINIMUM);
  const parEnfant = new Map<string, DossierLu[]>();
  for (const dossier of dossiers) for (const enfant of dossier.enfants) parEnfant.set(enfant, [...(parEnfant.get(enfant) ?? []), dossier]);
  for (const dossier of dossiers) {
    const comptes = new Map<DossierLu, number>();
    for (const enfant of dossier.enfants) for (const autre of parEnfant.get(enfant)!) {
      if (autre.collection !== dossier.collection) comptes.set(autre, (comptes.get(autre) ?? 0) + 1);
    }
    dossier.communs = Math.max(0, ...comptes.values());
  }
  const minimum = Math.max(SOUS_DOSSIERS_COMMUNS_MINIMUM, PART_DU_PREMIER * Math.max(0, ...dossiers.map(({ communs }) => communs)));
  const retenus = dossiers.filter(({ communs }) => communs >= minimum);
  return retenus
    .filter((dossier) => !retenus.some((autre) => (contient(autre, dossier) && autre.communs >= dossier.communs) || (contient(dossier, autre) && autre.communs > dossier.communs)))
    .sort((a, b) => b.communs - a.communs)
    .map(({ collection, chemin, enfants }) => ({ collection, dossier: chemin.join('/'), sousDossiers: enfants.size }));
}

/** Le nombre de segments du plus profond des dossiers cochés qui contiennent ce chemin. `null` hors de ces dossiers, ou pour une variable posée directement dans l'un d'eux. */
export function rangDuComposant(dossiers: readonly DossierDeComposants[], collection: string, chemin: string, estUnDossier = false): number | null {
  const segments = chemin.split('/');
  const profondeurs = dossiers.flatMap((coche) => {
    const tete = coche.dossier.split('/');
    return coche.collection === collection && tete.length < segments.length - (estUnDossier ? 0 : 1) && tete.every((segment, rang) => segment === segments[rang]) ? [tete.length] : [];
  });
  return profondeurs.length === 0 ? null : Math.max(...profondeurs);
}

/** Le composant d'un chemin : le segment qui suit son dossier coché. */
export function composantDuChemin(dossiers: readonly DossierDeComposants[], collection: string, chemin: string, estUnDossier = false): string | null {
  const rang = rangDuComposant(dossiers, collection, chemin, estUnDossier);
  return rang === null ? null : chemin.split('/')[rang];
}

const estUnDossierDeComposants = (lu: unknown): lu is DossierDeComposants => {
  const { collection, dossier } = (lu ?? {}) as Partial<Record<keyof DossierDeComposants, unknown>>;
  return typeof collection === 'string' && collection !== '' && typeof dossier === 'string' && dossier !== '';
};

/** La réponse rangée dans le fichier : `null` tant que le designer n'a pas répondu, une liste vide quand il ne réunit pas par composant. */
export function lireLesDossiersDeComposants(texte: string): DossierDeComposants[] | null {
  if (texte === '') return null;
  try {
    const lu: unknown = JSON.parse(texte);
    return Array.isArray(lu) ? lu.filter(estUnDossierDeComposants).map(({ collection, dossier }) => ({ collection, dossier })) : null;
  } catch { return null; }
}

/** Le texte à ranger : sans doublon, trié, pour que deux réponses égales s'écrivent pareil. `null` efface la réponse. */
export function texteDesDossiersDeComposants(dossiers: readonly DossierDeComposants[] | null): string {
  if (dossiers === null) return '';
  const uniques = [...new Map(dossiers.filter(estUnDossierDeComposants).map(({ collection, dossier }) => [JSON.stringify([collection, dossier]), { collection, dossier }])).entries()];
  return JSON.stringify(uniques.sort(([a], [b]) => (a < b ? -1 : 1)).map(([, dossier]) => dossier));
}
