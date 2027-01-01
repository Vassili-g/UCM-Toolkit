/**
 * Le choix d'un export de tokens : ce que le designer coche, rangé dans `com.ucm.selection`.
 * Fonctions pures, sans `figma`. Le choix rangé a la forme `SelectionDeTokens` du kit,
 * sur le poste comme dans le fichier publié.
 */
import { IDS_PAR_COLLECTION_DE_SELECTION, normalizeName, prefixeDeCollection } from '@ucm-kit/core/format';
import type { CollectionDeLaSelection, LibraryDeLaSelection, SelectionDeTokens } from '@ucm-kit/core/format';
import type { ReleveDesCollections } from './collections';
import type { LectureDesVariables } from './exportTokens';
import { stylesAConstruire } from './stylesComposes';

export type SorteDeStyles = NonNullable<SelectionDeTokens['styles']>[number]['sorte'];
export type StylesAffiches = { sorte: SorteDeStyles; exportee: boolean; dossiers: string[] };
export type StylesReleves = {
  sorte: SorteDeStyles;
  dossiers: { segment: string; nom: string; nombreDeStyles: number; noms: string[] }[];
};

/** Le premier dossier porte le choix de tous ses descendants ; la racine porte le segment vide. */
export function dossierDuStyle(nom: string): string {
  return nom.includes('/') ? normalizeName(nom.split('/')[0].trim()) : '';
}

/** Les styles de couleur restent dans les variables ; les autres peintures gardent leurs constats de conversion. */
export function releverLesStyles(lecture: LectureDesVariables): StylesReleves[] {
  const sortes = stylesAConstruire(lecture);
  return sortes.filter(([, styles]) => styles.length > 0).map(([sorte, styles]) => {
    const dossiers = new Map<string, StylesReleves['dossiers'][number]>();
    for (const style of styles) {
      const segment = dossierDuStyle(style.name);
      if (!dossiers.has(segment)) dossiers.set(segment, { segment, nom: segment ? style.name.split('/')[0].trim() : '', nombreDeStyles: 0, noms: [] });
      const dossier = dossiers.get(segment)!;
      dossier.nombreDeStyles++;
      dossier.noms.push(style.name);
    }
    return { sorte, dossiers: [...dossiers.values()].sort((a, b) => a.segment === '' ? 1 : b.segment === '' ? -1 : 0) };
  });
}

type CollectionReleve = ReleveDesCollections['collections'][number];
type ExtensionReleve = CollectionReleve['extensions'][number];

/** Comment l'entrée a retrouvé la collection ouverte (M18). `apparue` : aucune entrée ne la porte. */
export type OrigineDuRapprochement = 'identifiant' | 'prefixe' | 'apparue';

/** L'état affiché d'une collection locale. `verrouillees` : les rangées d'extension descendantes d'une rangée décochée (M10), déjà dans `extensions`. */
export type CollectionAffichee = {
  id: string;
  key: string;
  nom: string;
  prefixe: string;
  ids: string[];
  exportee: boolean;
  dossiers: string[];
  modes: string[];
  extensions: string[];
  verrouillees: string[];
  origine: OrigineDuRapprochement;
};

export type LibraryAffichee = {
  key: string;
  nom: string;
  prefixe: string;
  exportee: boolean;
  origine: OrigineDuRapprochement;
};

export type EtatDuChoix = {
  styles?: StylesAffiches[];
  collections: CollectionAffichee[];
  libraries: LibraryAffichee[];
  /** Les noms que leur carte signale comme nouveaux. Vides sans choix, ou quand rien ne s'y rapproche : le choix décrit alors un autre fichier. */
  apparues: { collections: string[]; libraries: string[] };
  /** Les entrées sans paire, gardées telles quelles et ignorées. */
  sansPaire: SelectionDeTokens;
};

const parPrefixe = (a: { prefixe: string }, b: { prefixe: string }) => (a.prefixe < b.prefixe ? -1 : a.prefixe > b.prefixe ? 1 : 0);

function gardeLesPlusRecents(ids: string[]): string[] {
  return ids.slice(-IDS_PAR_COLLECTION_DE_SELECTION);
}

function nomsDesExtensions(rangees: ExtensionReleve[]): string[] {
  return rangees.flatMap((rangee) => [normalizeName(rangee.nom), ...nomsDesExtensions(rangee.descendantes)]);
}

/** Étend les exclusions aux descendantes de chaque rangée exclue ; rend les noms exclus et les verrouillés. */
function exclusionsDesExtensions(rangees: ExtensionReleve[], exclues: ReadonlySet<string>): { exclues: string[]; verrouillees: string[] } {
  const resultat = new Set<string>();
  const verrous = new Set<string>();
  const parcourir = (liste: ExtensionReleve[], parentExclu: boolean) => {
    for (const rangee of liste) {
      const nom = normalizeName(rangee.nom);
      const exclue = parentExclu || exclues.has(nom);
      if (exclue) resultat.add(nom);
      if (parentExclu) verrous.add(nom);
      parcourir(rangee.descendantes, exclue);
    }
  };
  parcourir(rangees, false);
  // Une exclusion que le fichier ne montre plus (rangée supprimée) reste dans le choix.
  for (const nom of exclues) resultat.add(nom);
  return { exclues: [...resultat].sort(), verrouillees: [...verrous].sort() };
}

function modeParDefautNormalise(collection: CollectionReleve): string | undefined {
  const mode = collection.modes.find(({ modeId }) => modeId === collection.modeParDefaut);
  return mode ? normalizeName(mode.name) : undefined;
}

function afficherUneCollection(
  collection: CollectionReleve, entree: CollectionDeLaSelection | undefined, origine: OrigineDuRapprochement, exportee: boolean,
): CollectionAffichee {
  const parDefaut = modeParDefautNormalise(collection);
  const { exclues, verrouillees } = exclusionsDesExtensions(collection.extensions, new Set(entree?.extensions ?? []));
  return {
    id: collection.id, key: collection.key, nom: collection.nom, prefixe: collection.prefixe,
    ids: gardeLesPlusRecents([...(entree?.ids ?? []).filter((id) => id !== collection.key), collection.key]),
    exportee: entree ? entree.exportee : exportee,
    dossiers: [...new Set(entree?.dossiers ?? [])].sort(),
    modes: [...new Set(entree?.modes ?? [])].filter((mode) => mode !== parDefaut).sort(),
    extensions: exclues, verrouillees, origine,
  };
}

/**
 * Rapproche les entrées du choix rangé des collections ouvertes, un à un : par
 * identifiant, puis par préfixe parmi les entrées et les collections sans paire (M18).
 * Les libraries se rapprochent entre elles par `key`, puis par préfixe.
 * `choix` null : première ouverture, collections cochées, libraries décochées, sans apparue.
 */
export function rapprocherLeChoix(releve: ReleveDesCollections, choix: SelectionDeTokens | null): EtatDuChoix {
  const entrees = choix?.collections ?? [];
  const prises = new Set<number>();
  const paires = new Map<string, { index: number; origine: OrigineDuRapprochement }>();

  releve.collections.forEach((collection) => {
    const index = entrees.findIndex((entree, i) => !prises.has(i) && entree.ids.includes(collection.key));
    if (index >= 0) { prises.add(index); paires.set(collection.id, { index, origine: 'identifiant' }); }
  });
  releve.collections.forEach((collection) => {
    if (paires.has(collection.id)) return;
    const index = entrees.findIndex((entree, i) => !prises.has(i) && entree.prefixe === collection.prefixe);
    if (index >= 0) { prises.add(index); paires.set(collection.id, { index, origine: 'prefixe' }); }
  });

  // M14 : une apparue arrive décochée si une collection locale rapprochée est décochée ou exclut quelque chose.
  const restreint = [...paires.values()].some(({ index }) => {
    const entree = entrees[index];
    return !entree.exportee || Boolean(entree.dossiers?.length || entree.modes?.length || entree.extensions?.length);
  });

  const collections: CollectionAffichee[] = releve.collections.map((collection) => {
    const paire = paires.get(collection.id);
    if (paire) return afficherUneCollection(collection, entrees[paire.index], paire.origine, true);
    return afficherUneCollection(collection, undefined, 'apparue', choix === null ? true : !restreint);
  });

  const entreesLibraries = choix?.libraries ?? [];
  const prisesLibraries = new Set<number>();
  const pairesLibraries = new Map<string, { index: number; origine: OrigineDuRapprochement }>();
  releve.libraries.forEach((library) => {
    const index = entreesLibraries.findIndex((entree, i) => !prisesLibraries.has(i) && entree.key === library.key);
    if (index >= 0) { prisesLibraries.add(index); pairesLibraries.set(library.key, { index, origine: 'identifiant' }); }
  });
  releve.libraries.forEach((library) => {
    if (pairesLibraries.has(library.key)) return;
    const prefixe = prefixeDeCollection(library.nom);
    const index = entreesLibraries.findIndex((entree, i) => !prisesLibraries.has(i) && entree.prefixe === prefixe);
    if (index >= 0) { prisesLibraries.add(index); pairesLibraries.set(library.key, { index, origine: 'prefixe' }); }
  });
  const libraries: LibraryAffichee[] = releve.libraries.map((library) => {
    const paire = pairesLibraries.get(library.key);
    return {
      key: library.key, nom: library.nom, prefixe: prefixeDeCollection(library.nom),
      exportee: paire ? entreesLibraries[paire.index].exportee : false,
      origine: paire ? paire.origine : 'apparue',
    };
  });

  return {
    collections: collections.sort(parPrefixe),
    libraries: libraries.sort(parPrefixe),
    ...(releve.styles?.length ? { styles: releve.styles.map(({ sorte }) => {
      const entree = choix?.styles?.find(s => s.sorte === sorte);
      return { sorte, exportee: entree?.exportee ?? true, dossiers: [...new Set(entree?.dossiers ?? [])].sort() };
    }) } : {}),
    apparues: choix === null || (paires.size === 0 && pairesLibraries.size === 0) ? { collections: [], libraries: [] } : {
      collections: collections.filter(({ origine }) => origine === 'apparue').map(({ nom }) => nom),
      libraries: libraries.filter(({ origine }) => origine === 'apparue').map(({ nom }) => nom),
    },
    sansPaire: {
      collections: entrees.filter((_, i) => !prises.has(i)),
      libraries: entreesLibraries.filter((_, i) => !prisesLibraries.has(i)),
      ...(choix?.styles?.length ? { styles: choix.styles.filter(s => !releve.styles?.some(r => r.sorte === s.sorte)) } : {}),
    },
  };
}

/** Le choix à publier : l'état affiché de chaque collection et library, apparues comprises, plus les entrées sans paire. */
export function rangerLeChoix(etat: EtatDuChoix): SelectionDeTokens {
  const collections: CollectionDeLaSelection[] = etat.collections.map((c) => ({
    prefixe: c.prefixe, ids: [...c.ids], exportee: c.exportee,
    ...(c.dossiers.length ? { dossiers: [...c.dossiers] } : {}),
    ...(c.modes.length ? { modes: [...c.modes] } : {}),
    ...(c.extensions.length ? { extensions: [...c.extensions] } : {}),
  }));
  const libraries: LibraryDeLaSelection[] = etat.libraries.map((l) => ({ prefixe: l.prefixe, key: l.key, exportee: l.exportee }));
  // Une entrée sans paire dont le préfixe est celui d'une entrée affichée est périmée : la garder donnerait deux avis contradictoires pour un même préfixe.
  const horsPrefixes = <T extends { prefixe: string }>(sansPaire: T[], affichees: { prefixe: string }[]) =>
    sansPaire.filter(({ prefixe }) => !affichees.some((affichee) => affichee.prefixe === prefixe));
  return {
    collections: [...collections, ...horsPrefixes(etat.sansPaire.collections, collections)].sort(parPrefixe),
    libraries: [...libraries, ...horsPrefixes(etat.sansPaire.libraries, libraries)].sort(parPrefixe),
    ...((etat.styles?.length || etat.sansPaire.styles?.length) ? { styles: [
      ...(etat.styles ?? []).map(({ sorte, exportee, dossiers }) => ({ sorte, exportee, ...(dossiers.length ? { dossiers: [...dossiers].sort() } : {}) })),
      ...(etat.sansPaire.styles ?? []),
    ].sort((a, b) => a.sorte.localeCompare(b.sorte)) } : {}),
  };
}

function surUneCollection(etat: EtatDuChoix, id: string, changer: (c: CollectionAffichee) => CollectionAffichee): EtatDuChoix {
  if (!etat.collections.some((c) => c.id === id)) return etat;
  return { ...etat, collections: etat.collections.map((c) => (c.id === id ? changer(c) : c)) };
}

function avec(liste: string[], valeur: string, present: boolean): string[] {
  const sans = liste.filter((v) => v !== valeur);
  return (present ? [...sans, valeur] : sans).sort();
}

export function cocherUneCollection(etat: EtatDuChoix, id: string, exportee: boolean): EtatDuChoix {
  return surUneCollection(etat, id, (c) => ({ ...c, exportee }));
}

export function cocherUneLibrary(etat: EtatDuChoix, key: string, exportee: boolean): EtatDuChoix {
  if (!etat.libraries.some((l) => l.key === key)) return etat;
  return { ...etat, libraries: etat.libraries.map((l) => (l.key === key ? { ...l, exportee } : l)) };
}

/** `segment` : le segment normalisé relatif à la collection. */
export function cocherUnDossier(etat: EtatDuChoix, id: string, segment: string, exporte: boolean): EtatDuChoix {
  return surUneCollection(etat, id, (c) => ({ ...c, dossiers: avec(c.dossiers, segment, !exporte) }));
}

export function cocherUneSorteDeStyles(etat: EtatDuChoix, sorte: SorteDeStyles, exportee: boolean): EtatDuChoix {
  return { ...etat, styles: etat.styles?.map(s => s.sorte === sorte ? { ...s, exportee } : s) };
}

export function cocherUnDossierDeStyles(etat: EtatDuChoix, sorte: SorteDeStyles, segment: string, exporte: boolean): EtatDuChoix {
  return { ...etat, styles: etat.styles?.map(s => s.sorte === sorte ? { ...s, dossiers: avec(s.dossiers, segment, !exporte) } : s) };
}

export function styleChoisi(choix: EtatDuChoix | undefined, sorte: SorteDeStyles, nom: string): boolean {
  const entree = choix?.styles?.find(s => s.sorte === sorte);
  return !entree || (entree.exportee && !entree.dossiers.includes(dossierDuStyle(nom)));
}

/** Le filtre garde la lecture d'origine pour la résolution D2 et les mémoires du moteur. */
export function stylesChoisis(lecture: LectureDesVariables, choix?: EtatDuChoix): LectureDesVariables {
  if (!choix?.styles?.length) return lecture;
  return { ...lecture,
    stylesDeTexte: lecture.stylesDeTexte.filter(s => styleChoisi(choix, 'typography', s.name)),
    stylesDEffet: lecture.stylesDEffet.filter(s => styleChoisi(choix, 'shadow', s.name)),
    stylesDePeinture: lecture.stylesDePeinture.filter(s => styleChoisi(choix, 'gradient', s.name)),
  };
}

/** Le mode par défaut ne s'écarte pas : l'état revient inchangé. `nomDuMode` est le nom brut du mode. */
export function cocherUnMode(etat: EtatDuChoix, id: string, nomDuMode: string, exporte: boolean, releve: ReleveDesCollections): EtatDuChoix {
  const collection = releve.collections.find((c) => c.id === id);
  const nom = normalizeName(nomDuMode);
  if (!collection || nom === modeParDefautNormalise(collection)) return etat;
  return surUneCollection(etat, id, (c) => ({ ...c, modes: avec(c.modes, nom, !exporte) }));
}

/**
 * Décocher une rangée d'extension décoche et verrouille ses descendantes (M10). Recocher une
 * rangée verrouillée est refusé : l'état revient inchangé. Recocher une rangée libère ses descendantes.
 */
export function cocherUneExtension(etat: EtatDuChoix, id: string, nomDeLaRangee: string, exportee: boolean, releve: ReleveDesCollections): EtatDuChoix {
  const collection = releve.collections.find((c) => c.id === id);
  const nom = normalizeName(nomDeLaRangee);
  if (!collection) return etat;
  const trouver = (liste: ExtensionReleve[]): ExtensionReleve | undefined => {
    for (const rangee of liste) {
      if (normalizeName(rangee.nom) === nom) return rangee;
      const dedans = trouver(rangee.descendantes);
      if (dedans) return dedans;
    }
    return undefined;
  };
  const rangee = trouver(collection.extensions);
  if (etat.collections.find((c) => c.id === id)?.verrouillees.includes(nom)) return etat;
  return surUneCollection(etat, id, (c) => {
    const concernees = rangee ? nomsDesExtensions([rangee]) : [nom];
    const exclues = new Set(c.extensions);
    for (const n of concernees) {
      if (exportee) exclues.delete(n);
      else exclues.add(n);
    }
    const { exclues: extensions, verrouillees } = exclusionsDesExtensions(collection.extensions, exclues);
    return { ...c, extensions, verrouillees };
  });
}
