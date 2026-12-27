/**
 * Le choix des règles d’usage, la library, les unités de tokens choisies par composant et les règles d'alias entre collections, rangées dans le
 * document pour toute l'équipe du fichier : données partagées du nœud racine, sous `ESPACE_ARCHITECT`. Ce sont les seules écritures de
 * la configuration dans le document ; le niveau d'accessibilité, lui, est une préférence personnelle et reste dans `clientStorage`.
 */
import { lireLaFonction, lireLeChoixDesJeux, lireLesChoixDePaires, lireLesDossiersDeComposants, lireLesReglesDAlias, texteDesChoixDePaires, texteDesDossiersDeComposants, texteDesReglesDAlias, texteDuChoixDesJeux, type ChoixDePaire, type ChoixDesJeux, type DossierDeComposants, type RegleDAlias } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import type { ChoixDeComposant } from '../messages/configuration';
export type { ChoixDeComposant } from '../messages/configuration';

/** Ce que le rangement demande au document. */
export interface PortDeLibraryChoisie {
  readonly root: {
    getSharedPluginData(espace: string, cle: string): string;
    setSharedPluginData(espace: string, cle: string, valeur: string): void;
  };
}

/** Le nom de la library rangée, `null` quand il n'y en a pas ou que la lecture lève. */
export function lireLaLibraryRangee(api: PortDeLibraryChoisie): string | null {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie);
    return texte === '' ? null : texte;
  } catch {
    return null;
  }
}

/** Range le nom de la library et rend `true` ; rend `false` quand l'écriture lève. Un choix déjà rangé n'est pas réécrit. */
export function rangerLaLibrary(api: PortDeLibraryChoisie, nom: string): boolean {
  try {
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie) !== nom) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie, nom);
    }
    return true;
  } catch {
    return false;
  }
}

/** Une liste de noms sans doublon, dans un ordre qui ne dépend pas de celui des cases : deux listes égales se comparent terme à terme. */
export function normaliserLesCollections(noms: readonly string[]): string[] {
  return [...new Set(noms.filter((nom) => nom !== ''))].sort();
}

/** Les noms des collections rangées ; vide quand aucun choix n'est rangé, que la valeur est illisible ou que la lecture lève. */
export function lireLesCollectionsRangees(api: PortDeLibraryChoisie): string[] {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant);
    if (texte === '') return [];
    const brut: unknown = JSON.parse(texte);
    return Array.isArray(brut) && brut.every((nom) => typeof nom === 'string') ? normaliserLesCollections(brut) : [];
  } catch {
    return [];
  }
}

/**
 * Range les noms cochés et rend `true` ; rend `false` quand l'écriture lève. Une liste vide efface le choix, une liste déjà rangée
 * n'est pas réécrite.
 */
export function rangerLesCollections(api: PortDeLibraryChoisie, noms: readonly string[]): boolean {
  try {
    const liste = normaliserLesCollections(noms);
    const texte = liste.length === 0 ? '' : JSON.stringify(liste);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant, texte);
    }
    return true;
  } catch {
    return false;
  }
}

/** Les règles d'alias cochées ; vide quand aucune n'est rangée, que la valeur est illisible ou que la lecture lève. */
export function lireLesReglesRangees(api: PortDeLibraryChoisie): RegleDAlias[] {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDAlias);
    return texte === '' ? [] : lireLesReglesDAlias(JSON.parse(texte));
  } catch {
    return [];
  }
}

/** Range les règles cochées et rend `true` ; rend `false` quand l'écriture lève. Une liste vide efface le choix, une liste déjà rangée n'est pas réécrite. */
export function rangerLesRegles(api: PortDeLibraryChoisie, regles: readonly RegleDAlias[]): boolean {
  try {
    const texte = texteDesReglesDAlias(regles);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDAlias) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDAlias, texte);
    }
    return true;
  } catch {
    return false;
  }
}

/** Les choix du designer sur les paires de groupes (5.7-D) ; vide quand aucun n'est rangé, que la valeur est illisible ou que la lecture lève. */
export function lireLesChoixDePairesRanges(api: PortDeLibraryChoisie): ChoixDePaire[] {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.pairesDeGroupes);
    return texte === '' ? [] : lireLesChoixDePaires(JSON.parse(texte));
  } catch {
    return [];
  }
}

/** Range les choix de paires et rend `true` ; rend `false` quand l'écriture lève. Une liste vide efface le choix, une liste déjà rangée n'est pas réécrite. */
export function rangerLesChoixDePaires(api: PortDeLibraryChoisie, choix: readonly ChoixDePaire[]): boolean {
  try {
    const texte = texteDesChoixDePaires(choix);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.pairesDeGroupes) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.pairesDeGroupes, texte);
    }
    return true;
  } catch {
    return false;
  }
}

/** Le choix du designer sur les jeux de styles et les textes des variables (5.14) ; vide quand rien n'est rangé, que la valeur est illisible ou que la lecture lève. */
export function lireLeChoixDesJeuxRange(api: PortDeLibraryChoisie): ChoixDesJeux {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.jeuxDeStyles);
    return texte === '' ? lireLeChoixDesJeux(null) : lireLeChoixDesJeux(JSON.parse(texte));
  } catch {
    return lireLeChoixDesJeux(null);
  }
}

/** Range le choix des jeux et rend `true` ; rend `false` quand l'écriture lève. Un choix vide efface la clé, un choix déjà rangé n'est pas réécrit. */
export function rangerLeChoixDesJeux(api: PortDeLibraryChoisie, choix: ChoixDesJeux): boolean {
  try {
    const texte = texteDuChoixDesJeux(choix);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.jeuxDeStyles) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.jeuxDeStyles, texte);
    }
    return true;
  } catch {
    return false;
  }
}

/** Les dossiers de composants que le designer a cochés (P58, 11.9) ; `null` sans réponse, ou quand la lecture lève. */
export function lireLesDossiersDeComposantsRanges(api: PortDeLibraryChoisie): DossierDeComposants[] | null {
  try { return lireLesDossiersDeComposants(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.dossiersDeComposants)); } catch { return null; }
}

/** Range la réponse et rend `true` ; rend `false` quand l'écriture lève. Une réponse déjà rangée n'est pas réécrite. */
export function rangerLesDossiersDeComposants(api: PortDeLibraryChoisie, dossiers: readonly DossierDeComposants[]): boolean {
  try {
    const texte = texteDesDossiersDeComposants(dossiers);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.dossiersDeComposants) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.dossiersDeComposants, texte);
    }
    return true;
  } catch {
    return false;
  }
}

/** Les choix propres du document ; un contenu illisible laisse le choix de fichier applicable. */
export function lireLesChoixDesComposants(api: PortDeLibraryChoisie): ChoixDeComposant[] {
  try {
    const brut: unknown = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsParComposant));
    return Array.isArray(brut) ? brut.flatMap(lireUnChoixDeComposant) : [];
  } catch { return []; }
}

function lireUnChoixDeComposant(choix: unknown): ChoixDeComposant[] {
  if (!choix || typeof choix !== 'object') return [];
  const { cle, nom, unites, mots, decoratifs, fonction } = choix as Record<string, unknown>;
  const motsLus = lireLesMots(mots);
  const decoratifsLus = lireLesDecoratifs(decoratifs);
  const fonctionLue = lireLaFonction(fonction);
  return typeof cle === 'string' && cle !== '' && typeof nom === 'string' && Array.isArray(unites) && unites.every((unite) => typeof unite === 'string')
    ? [{ cle, nom, unites: normaliserLesCollections(unites), ...(motsLus ? { mots: motsLus } : {}), ...(decoratifsLus ? { decoratifs: decoratifsLus } : {}), ...(fonctionLue ? { fonction: fonctionLue } : {}) }] : [];
}

const cleBrute = (choix: unknown): string => {
  const cle = choix && typeof choix === 'object' ? (choix as Record<string, unknown>).cle : undefined;
  return typeof cle === 'string' ? cle : '';
};

/** La clé est celle de `ReleveDeComposant.jeu.cle`, commune aux variants du jeu. */
export function lireLeChoixDuComposant(api: PortDeLibraryChoisie, cle: string): readonly string[] {
  return lireLesChoixDesComposants(api).find((choix) => choix.cle === cle)?.unites ?? lireLesCollectionsRangees(api);
}

/**
 * `null` retire le choix propre et rétablit le choix du fichier. Les entrées des autres composants restent telles qu'elles sont rangées, même
 * illisibles. Rend `false` sans écrire quand la liste, ou l'entrée à remplacer, ne se lit pas : une version plus récente a pu l'écrire.
 */
export function rangerLeChoixDuComposant(api: PortDeLibraryChoisie, cle: string, choix: Omit<ChoixDeComposant, 'cle'> | null): boolean {
  try {
    const texteRange = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsParComposant);
    const brut: unknown = texteRange === '' ? [] : JSON.parse(texteRange);
    if (!Array.isArray(brut)) return false;
    const propreBrut: unknown = brut.find((autre) => cleBrute(autre) === cle);
    const propre = propreBrut === undefined ? undefined : lireUnChoixDeComposant(propreBrut)[0];
    if (choix !== null && propreBrut !== undefined && propre === undefined) return false;
    const choixRange: unknown[] = brut.filter((autre) => cleBrute(autre) !== cle);
    const mots = choix && lireLesMots(choix.mots);
    // Un choix sans `decoratifs` garde ceux déjà rangés (ranger-collections et ranger-mot ne les connaissent pas) ; une liste vide les efface.
    const decoratifs = choix && lireLesDecoratifs(choix.decoratifs === undefined ? propre?.decoratifs : choix.decoratifs);
    // La fonction suit la règle des décoratifs : un choix sans `fonction` garde celle déjà rangée, un champ vide l'efface.
    const fonction = choix && lireLaFonction(choix.fonction === undefined ? propre?.fonction : choix.fonction);
    // Les champs que cette version ne connaît pas suivent ceux qu'elle écrit.
    const { cle: _cle, nom: _nom, unites: _unites, mots: _mots, decoratifs: _decoratifs, fonction: _fonction, ...inconnus } = (propreBrut ?? {}) as Record<string, unknown>;
    if (choix !== null) choixRange.push({ cle, nom: choix.nom, unites: normaliserLesCollections(choix.unites), ...(mots ? { mots } : {}), ...(decoratifs ? { decoratifs } : {}), ...(fonction ? { fonction } : {}), ...inconnus });
    choixRange.sort((a, b) => cleBrute(a).localeCompare(cleBrute(b)));
    const texte = choixRange.length === 0 ? '' : JSON.stringify(choixRange);
    if (texteRange !== texte) api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsParComposant, texte);
    return true;
  } catch { return false; }
}

/** Les mots décoratifs d'un choix : textes non vides, sans doublon, triés ; une liste vide ou illisible n'en laisse aucun. */
function lireLesDecoratifs(brut: unknown): readonly string[] | undefined {
  if (!Array.isArray(brut)) return undefined;
  const mots = [...new Set(brut.filter((mot): mot is string => typeof mot === 'string' && mot !== ''))].sort((a, b) => a.localeCompare(b));
  return mots.length ? mots : undefined;
}

/** Une entrée illisible ne retire pas les choix valides des autres propriétés. */
function lireLesMots(brut: unknown): ChoixDeComposant['mots'] {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return undefined;
  const proprietes = Object.entries(brut).sort(([a], [b]) => a.localeCompare(b)).flatMap(([nom, valeurs]) => {
    if (!valeurs || typeof valeurs !== 'object' || Array.isArray(valeurs)) return [];
    const valides = Object.entries(valeurs).filter(([, mot]) => mot === null || (typeof mot === 'string' && mot !== '')).sort(([a], [b]) => a.localeCompare(b));
    return valides.length ? [[nom, Object.fromEntries(valides)]] : [];
  });
  return proprietes.length ? Object.fromEntries(proprietes) : undefined;
}

/** Le choix du fichier reste décoché sans valeur lisible. */
export function lireLesReglesDUsage(api: { readonly root: Pick<PortDeLibraryChoisie['root'], 'getSharedPluginData'> }): boolean {
  try { return api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDUsage) === 'true'; }
  catch { return false; }
}

/** Une valeur identique ne réécrit pas le document. */
export function rangerLesReglesDUsage(api: PortDeLibraryChoisie, coche: boolean): boolean {
  try {
    if (lireLesReglesDUsage(api) !== coche) api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDUsage, coche ? 'true' : '');
    return true;
  } catch { return false; }
}
