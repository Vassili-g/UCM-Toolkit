/**
 * Le choix des règles d’usage, la library, les unités de tokens choisies par composant et les règles d'alias entre collections, rangées dans le
 * document pour toute l'équipe du fichier : données partagées du nœud racine, sous `ESPACE_ARCHITECT`. Ce sont les seules écritures de
 * la configuration dans le document ; le niveau d'accessibilité, lui, est une préférence personnelle et reste dans `clientStorage`.
 */
import { CHAMPS_DE_JEU, CHAMPS_DE_LA_FONCTION, lireLaFonction, lireLeChoixDesJeux, lireLesChoixDePaires, lireLesDossiersDeComposants, lireLesReglesDAlias, reponseDesMots, texteDesChoixDePaires, texteDesDossiersDeComposants, texteDesReglesDAlias, texteDuChoixDesJeux, type ChoixDePaire, type ChoixDesJeux, type DossierDeComposants, type MotDeValeur, type RegleDAlias } from '@ucm-kit/core/controles';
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

const choixDeCollectionsLisible = (texte: string): boolean => {
  try {
    const brut: unknown = JSON.parse(texte);
    return Array.isArray(brut) && brut.every((nom) => typeof nom === 'string');
  } catch { return false; }
};

/**
 * Range les noms cochés et rend `true` ; rend `false` quand l'écriture lève ou que le choix rangé ne se lit pas : une version plus récente a pu l'écrire. Une liste vide efface le choix, une liste déjà rangée
 * n'est pas réécrite.
 */
export function rangerLesCollections(api: PortDeLibraryChoisie, noms: readonly string[]): boolean {
  try {
    const liste = normaliserLesCollections(noms);
    const texte = liste.length === 0 ? '' : JSON.stringify(liste);
    const range = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant);
    if (range !== '' && !choixDeCollectionsLisible(range)) return false;
    if (range !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant, texte);
    }
    return true;
  } catch {
    return false;
  }
}

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);

const couleursDeLaFonction = (fonction: unknown): Record<string, unknown> => (estUnObjet(fonction) && estUnObjet(fonction.couleursDesPieces) ? fonction.couleursDesPieces : {});

/** Les champs d'une entrée que cette version n'écrit pas. */
const champsInconnus = (entree: unknown, connus: readonly string[]): Record<string, unknown> =>
  (estUnObjet(entree) ? Object.fromEntries(Object.entries(entree).filter(([champ]) => !connus.includes(champ))) : {});

/**
 * Les entrées de `nouvelles` avec les champs que la liste rangée leur donne et que cette version ne lit pas, puis les entrées illisibles.
 * `inconnu` : la liste rangée porte l'un ou l'autre.
 */
function avecLesInconnus<Entree extends object>(nouvelles: readonly Entree[], range: unknown, lire: (entree: unknown) => Entree | undefined, identite: (entree: Entree) => string): { readonly liste: readonly unknown[]; readonly illisibles: readonly unknown[]; readonly inconnu: boolean } {
  const brutes = Array.isArray(range) ? range.map((entree: unknown) => ({ entree, lue: lire(entree) })) : [];
  const illisibles = brutes.flatMap(({ entree, lue }) => (lue === undefined ? [entree] : []));
  let inconnu = illisibles.length > 0;
  const liste = nouvelles.map((nouvelle) => {
    const brute = brutes.find(({ lue }) => lue !== undefined && identite(lue) === identite(nouvelle));
    const champs = brute?.lue === undefined ? {} : champsInconnus(brute.entree, Object.keys(brute.lue));
    if (Object.keys(champs).length > 0) inconnu = true;
    return { ...nouvelle, ...champs };
  });
  return { liste: [...liste, ...illisibles], illisibles, inconnu };
}

/** Ce qu'il faut savoir d'une liste rangée pour y garder ce qu'une version plus récente a écrit. */
interface FormeDeListe {
  readonly cle: string;
  /** Les champs que cette version écrit dans une entrée. */
  readonly champs: readonly string[];
  /** Vrai quand cette version lit l'entrée. */
  readonly lisible: (entree: unknown) => boolean;
  /** Ce qui désigne l'entrée : deux entrées de même identité parlent de la même chose. */
  readonly identite: (entree: Record<string, unknown>) => unknown;
  /** Les listes d'une entrée dont cette version lit une partie seulement. */
  readonly sousListes?: readonly SousListe[];
}

interface SousListe {
  readonly champ: string;
  /** Les champs que cette version écrit dans une entrée de la sous-liste. */
  readonly champs: readonly string[];
  readonly lisible: (entree: unknown) => boolean;
  readonly identite: (entree: unknown) => string;
}

/**
 * La sous-liste `nouvelles` avec les champs inconnus de la sous-liste rangée, puis ses entrées illisibles ; `null` quand une nouvelle entrée
 * remplace une entrée illisible de même identité.
 */
function avecLesSousEntreesInconnues(nouvelles: unknown, rangee: unknown, { champs, lisible, identite }: SousListe): unknown {
  if (!Array.isArray(rangee) || (nouvelles !== undefined && !Array.isArray(nouvelles))) return nouvelles;
  const illisibles = rangee.filter((entree) => !lisible(entree));
  // Un champ absent (dernière entrée lisible retirée) garde les entrées illisibles de la liste rangée.
  if (nouvelles === undefined && illisibles.length === 0) return nouvelles;
  const entrees: unknown[] = nouvelles ?? [];
  if (entrees.some((nouvelle) => illisibles.some((entree) => identite(entree) === identite(nouvelle)))) return null;
  const liste = entrees.map((nouvelle) => (
    estUnObjet(nouvelle) ? { ...nouvelle, ...champsInconnus(rangee.find((entree) => lisible(entree) && identite(entree) === identite(nouvelle)), champs) } : nouvelle
  ));
  return [...liste, ...illisibles];
}

/**
 * Range `texte` (une liste JSON, ou vide) sans perdre ce que cette version ne connaît pas : une entrée illisible reste à la fin, un champ inconnu
 * suit son entrée. Rend `false` sans écrire quand la liste rangée, ou l'entrée à remplacer, ne se lit pas : une version plus récente a pu l'écrire.
 */
function rangerUneListe(api: PortDeLibraryChoisie, { cle, champs, lisible, identite, sousListes = [] }: FormeDeListe, texte: string): boolean {
  try {
    const range = api.root.getSharedPluginData(ESPACE_ARCHITECT, cle);
    if (range === texte) return true;
    const brut: unknown = range === '' ? [] : JSON.parse(range);
    if (!Array.isArray(brut)) return false;
    const cleDe = (entree: unknown): string | null => (estUnObjet(entree) ? JSON.stringify(identite(entree)) : null);
    const illisibles = brut.filter((entree) => !lisible(entree));
    const nouvelles = texte === '' ? [] : JSON.parse(texte) as Record<string, unknown>[];
    if (nouvelles.some((nouvelle) => illisibles.some((entree) => cleDe(entree) === cleDe(nouvelle)))) return false;
    let remplace = false;
    const liste = [
      ...nouvelles.map((nouvelle) => {
        const rangee = brut.find((entree) => lisible(entree) && cleDe(entree) === cleDe(nouvelle));
        const fusion: Record<string, unknown> = { ...nouvelle, ...champsInconnus(rangee, champs) };
        for (const sousListe of sousListes) {
          const sous = avecLesSousEntreesInconnues(nouvelle[sousListe.champ], estUnObjet(rangee) ? rangee[sousListe.champ] : undefined, sousListe);
          if (sous === null) remplace = true;
          else if (sous !== undefined) fusion[sousListe.champ] = sous;
        }
        return fusion;
      }),
      ...illisibles,
    ];
    if (remplace) return false;
    const complet = liste.length === 0 ? texte : JSON.stringify(liste);
    if (range !== complet) api.root.setSharedPluginData(ESPACE_ARCHITECT, cle, complet);
    return true;
  } catch {
    return false;
  }
}

/** Une réponse ou une association d'une règle est lisible quand la lecture de la règle la garde. */
const sousEntreeDeRegleLisible = (entree: unknown, champ: 'dossiers' | 'modesDesDossiers'): boolean =>
  lireLesReglesDAlias([{ source: 's', cible: 'c', type: null, [champ]: [entree] }])[0]?.[champ]?.length === 1;
const identiteDUnDossier = (entree: unknown): string => JSON.stringify(estUnObjet(entree) ? entree.dossier : entree);

const REGLES: FormeDeListe = {
  cle: CLES_D_ARCHITECT.reglesDAlias, champs: ['source', 'cible', 'type', 'modesDesDossiers', 'dossiers'],
  lisible: (entree) => lireLesReglesDAlias([entree]).length === 1, identite: ({ source, cible, type }) => [source, cible, type],
  sousListes: [
    { champ: 'dossiers', champs: ['dossier', 'choix'], lisible: (entree) => sousEntreeDeRegleLisible(entree, 'dossiers'), identite: identiteDUnDossier },
    { champ: 'modesDesDossiers', champs: ['dossier', 'mode'], lisible: (entree) => sousEntreeDeRegleLisible(entree, 'modesDesDossiers'), identite: identiteDUnDossier },
  ],
};
const PAIRES: FormeDeListe = {
  cle: CLES_D_ARCHITECT.pairesDeGroupes, champs: ['collection', 'a', 'b', 'choix', 'exceptions'],
  lisible: (entree) => lireLesChoixDePaires([entree]).length === 1, identite: ({ collection, a, b }) => [collection, ...[String(a), String(b)].sort()],
  sousListes: [{ champ: 'exceptions', champs: [], lisible: (entree) => typeof entree === 'string' && entree !== '', identite: (entree) => JSON.stringify(entree) }],
};
const DOSSIERS: FormeDeListe = {
  cle: CLES_D_ARCHITECT.dossiersDeComposants, champs: ['collection', 'dossier'],
  lisible: (entree) => lireLesDossiersDeComposants(JSON.stringify([entree]))?.length === 1, identite: ({ collection, dossier }) => [collection, dossier],
};

/** Les règles d'alias cochées ; vide quand aucune n'est rangée, que la valeur est illisible ou que la lecture lève. */
export function lireLesReglesRangees(api: PortDeLibraryChoisie): RegleDAlias[] {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDAlias);
    return texte === '' ? [] : lireLesReglesDAlias(JSON.parse(texte));
  } catch {
    return [];
  }
}

/** Range les règles cochées et rend `true` ; rend `false` quand l'écriture lève ou que la liste rangée ne se lit pas. Une liste vide efface le choix, une liste déjà rangée n'est pas réécrite. */
export function rangerLesRegles(api: PortDeLibraryChoisie, regles: readonly RegleDAlias[]): boolean {
  return rangerUneListe(api, REGLES, texteDesReglesDAlias(regles));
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

/** Range les choix de paires et rend `true` ; rend `false` quand l'écriture lève ou que la liste rangée ne se lit pas. Une liste vide efface le choix, une liste déjà rangée n'est pas réécrite. */
export function rangerLesChoixDePaires(api: PortDeLibraryChoisie, choix: readonly ChoixDePaire[]): boolean {
  return rangerUneListe(api, PAIRES, texteDesChoixDePaires(choix));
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

/** Range le choix des jeux et rend `true` ; rend `false` quand l'écriture lève ou que le choix rangé ne se lit pas. Un choix vide efface la clé, un choix déjà rangé n'est pas réécrit. Les champs, les propriétés cochées et les exceptions que cette version ne connaît pas restent rangés. */
export function rangerLeChoixDesJeux(api: PortDeLibraryChoisie, choix: ChoixDesJeux): boolean {
  try {
    const range = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.jeuxDeStyles);
    const brut: unknown = range === '' ? {} : JSON.parse(range);
    if (!estUnObjet(brut)) return false;
    const inconnus = champsInconnus(brut, ['champs', 'espaces', 'exceptions', 'modesDesDossiers']);
    const champs = Array.isArray(brut.champs) ? brut.champs.filter((champ) => !CHAMPS_DE_JEU.some(({ cle }) => cle === champ)) : [];
    const lu = lireLeChoixDesJeux(choix);
    const exceptions = avecLesInconnus(lu.exceptions, brut.exceptions, (entree) => lireLeChoixDesJeux({ exceptions: [entree] }).exceptions[0], (exception) => JSON.stringify(exception));
    const associations = avecLesInconnus(lu.modesDesDossiers ?? [], brut.modesDesDossiers, (entree) => lireLeChoixDesJeux({ modesDesDossiers: [entree] }).modesDesDossiers?.[0], ({ dossier }) => dossier);
    // Le designer remplace une association que cette version ne lit pas : une version plus récente a pu l'écrire, rien n'est rangé.
    const remplacees = new Set((lu.modesDesDossiers ?? []).map(({ dossier }) => dossier));
    if (associations.illisibles.some((entree) => estUnObjet(entree) && remplacees.has(entree.dossier as string))) return false;
    const texte = Object.keys(inconnus).length + champs.length === 0 && !exceptions.inconnu && !associations.inconnu ? texteDuChoixDesJeux(choix)
      : JSON.stringify({
        ...lu, champs: [...lu.champs, ...champs], exceptions: exceptions.liste,
        ...(lu.modesDesDossiers !== undefined || associations.inconnu ? { modesDesDossiers: associations.liste } : {}), ...inconnus,
      });
    if (range !== texte) api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.jeuxDeStyles, texte);
    return true;
  } catch {
    return false;
  }
}

/** Les dossiers de composants que le designer a cochés (P58, 11.9) ; `null` sans réponse, ou quand la lecture lève. */
export function lireLesDossiersDeComposantsRanges(api: PortDeLibraryChoisie): DossierDeComposants[] | null {
  try { return lireLesDossiersDeComposants(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.dossiersDeComposants)); } catch { return null; }
}

/** Range la réponse et rend `true` ; rend `false` quand l'écriture lève ou que la réponse rangée ne se lit pas. Une réponse déjà rangée n'est pas réécrite. */
export function rangerLesDossiersDeComposants(api: PortDeLibraryChoisie, dossiers: readonly DossierDeComposants[]): boolean {
  return rangerUneListe(api, DOSSIERS, texteDesDossiersDeComposants(dossiers));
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
    const mots = choix && avecLesMotsInconnus(lireLesMots(choix.mots), estUnObjet(propreBrut) ? propreBrut.mots : undefined);
    // Un choix sans `decoratifs` garde ceux déjà rangés (ranger-collections et ranger-mot ne les connaissent pas) ; une liste vide les efface.
    const decoratifsConnus = choix && lireLesDecoratifs(choix.decoratifs === undefined ? propre?.decoratifs : choix.decoratifs);
    const decoratifsInconnus: unknown[] = estUnObjet(propreBrut) && Array.isArray(propreBrut.decoratifs) ? propreBrut.decoratifs.filter((mot) => typeof mot !== 'string') : [];
    const decoratifs = decoratifsConnus || decoratifsInconnus.length > 0 ? [...(decoratifsConnus ?? []), ...decoratifsInconnus] : undefined;
    // La fonction suit la règle des décoratifs : un choix sans `fonction` garde celle déjà rangée, un champ vide l'efface.
    const fonctionBrute = estUnObjet(propreBrut) ? propreBrut.fonction : undefined;
    const fonctionInconnue = champsInconnus(fonctionBrute, ['couleursDesPieces', ...CHAMPS_DE_LA_FONCTION]);
    const fonctionConnue = choix && (choix.fonction === undefined && estUnObjet(fonctionBrute) ? fonctionBrute : lireLaFonction(choix.fonction));
    // Une réponse de couleur que cette version ne lit pas reste rangée, sauf pour une pièce que le designer vient de renseigner.
    const couleursInconnues = Object.entries(couleursDeLaFonction(fonctionBrute))
      .filter(([piece, reponse]) => !lireLaFonction({ couleursDesPieces: { [piece]: reponse } }) && !(piece in couleursDeLaFonction(fonctionConnue)));
    const fonctionAvecCouleurs = choix && couleursInconnues.length > 0 && fonctionConnue !== fonctionBrute
      ? { ...fonctionConnue, couleursDesPieces: { ...couleursDeLaFonction(fonctionConnue), ...Object.fromEntries(couleursInconnues) } } : fonctionConnue;
    const fonction = fonctionAvecCouleurs || Object.keys(fonctionInconnue).length > 0 ? { ...fonctionAvecCouleurs, ...fonctionInconnue } : undefined;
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

/** Un mot, une liste de mots (tous non vides, ordre gardé, sans doublon ; un seul mot reprend la forme d'une chaîne) ou `null` ; sinon `undefined`. */
function lireLaReponseDeValeur(brut: unknown): MotDeValeur | undefined {
  if (brut === null) return null;
  if (typeof brut === 'string') return brut === '' ? undefined : brut;
  if (!Array.isArray(brut) || brut.length === 0 || !brut.every((mot) => typeof mot === 'string' && mot !== '')) return undefined;
  return reponseDesMots(brut);
}

/** Une entrée illisible ne retire pas les choix valides des autres propriétés. */
function lireLesMots(brut: unknown): ChoixDeComposant['mots'] {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return undefined;
  const proprietes = Object.entries(brut).sort(([a], [b]) => a.localeCompare(b)).flatMap(([nom, valeurs]) => {
    if (!valeurs || typeof valeurs !== 'object' || Array.isArray(valeurs)) return [];
    const valides = Object.entries(valeurs).flatMap(([valeur, reponse]) => {
      const lue = lireLaReponseDeValeur(reponse);
      return lue === undefined ? [] : [[valeur, lue] as const];
    }).sort(([a], [b]) => a.localeCompare(b));
    return valides.length ? [[nom, Object.fromEntries(valides)]] : [];
  });
  return proprietes.length ? Object.fromEntries(proprietes) : undefined;
}

/** Les mots du choix, puis les réponses rangées que `lireLesMots` écarte : une version plus récente a pu les écrire. Une réponse du choix remplace celle de même nom. */
function avecLesMotsInconnus(mots: ChoixDeComposant['mots'], range: unknown): Record<string, unknown> | undefined {
  const complets: Record<string, unknown> = { ...mots };
  for (const [nom, valeurs] of estUnObjet(range) ? Object.entries(range) : []) {
    if (!estUnObjet(valeurs)) { if (mots?.[nom] === undefined) complets[nom] = valeurs; continue; }
    const lues = lireLesMots({ [nom]: valeurs })?.[nom];
    const inconnues = champsInconnus(valeurs, Object.keys(lues ?? {}));
    if (Object.keys(inconnues).length > 0) complets[nom] = { ...inconnues, ...mots?.[nom] };
  }
  return Object.keys(complets).length > 0 ? complets : undefined;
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
