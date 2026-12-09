/**
 * Ce que le test d'équivalence de la résolution D2 (P23, 1.7) emploie pour comparer un export filtré à l'export complet
 * du même fichier : les contextes où chaque axe prend le mode du même nom, la valeur finale d'une feuille dans un contexte
 * par les lecteurs du kit, et les écarts entre deux fichiers. Aucun code de l'Exporter n'y sert : un lecteur d'export qui
 * se tromperait avec la même erreur que l'écrivain ne se verrait pas.
 */
import {
  EXTENSION_ALIAS_OPACITE_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_AXES_TOKENS,
  EXTENSION_ID_TOKENS,
  EXTENSION_MODES_TOKENS,
  axeDesExtensions,
} from '@ucm-kit/core/format';
import { cheminDeReference, collecterReferences, indexerTokensDtcg, referencesAbsentes, valeurDansLeContexte } from '@ucm-kit/core/lecteurs';

type Arbre = Record<string, any>;
export type Contexte = Record<string, string>;
type Declaration = { modes: string[]; default: string; extensions?: Record<string, { parent: string }> };

type Feuille = { $value: unknown; $type: string; $extensions?: Arbre };

/** Les axes que le fichier déclare, par clé. */
export function axesDuFichier(document: Arbre): Record<string, Declaration> {
  return (document.$extensions?.[EXTENSION_AXES_TOKENS] ?? {}) as Record<string, Declaration>;
}

/**
 * Les contextes du fichier complet : pour chaque nom de mode, tous les axes qui portent ce nom le prennent, les autres
 * gardent leur défaut ; puis, pour chaque axe qui a des extensions, ce même contexte avec chaque extension tour à tour.
 */
export function contextesDuFichierComplet(complet: Arbre): Contexte[] {
  const axes = axesDuFichier(complet);
  const noms = [...new Set(Object.values(axes).flatMap((axe) => axe.modes))];
  const contextes: Contexte[] = [{}];
  for (const nom of noms) {
    const base: Contexte = Object.fromEntries(Object.entries(axes).filter(([, axe]) => axe.modes.includes(nom)).map(([cle]) => [cle, nom]));
    contextes.push(base);
    for (const [cle, axe] of Object.entries(axes)) {
      for (const extension of Object.keys(axe.extensions ?? {})) contextes.push({ ...base, [axeDesExtensions(cle)]: extension });
    }
  }
  return contextes;
}

/** Le même contexte pour le fichier filtré : un axe, un mode ou une extension qu'il ne déclare plus retombe sur le défaut. */
export function contexteDuFichier(filtre: Arbre, contexte: Contexte): Contexte {
  const axes = axesDuFichier(filtre);
  return Object.fromEntries(Object.entries(contexte).filter(([cle, valeur]) => {
    const axe = Object.entries(axes).find(([nom]) => cle === nom || cle === axeDesExtensions(nom));
    if (!axe) return false;
    return cle === axe[0] ? axe[1].modes.includes(valeur) : Object.prototype.hasOwnProperty.call(axe[1].extensions ?? {}, valeur);
  }));
}

/** Les feuilles de chaque document, indexées une fois : l'index se reconstruit à chaque appel du kit. */
const index = new WeakMap<object, Map<string, Feuille>>();

function feuilleDe(document: Arbre, chemin: string): Feuille | undefined {
  if (!index.has(document)) index.set(document, indexerTokensDtcg(document) as Map<string, Feuille>);
  return index.get(document)?.get(chemin);
}

/**
 * L'entrée de `com.ucm.aliasOpacity` que le lecteur applique à une feuille dans un contexte : celle du mode que le contexte
 * choisit, ou l'entrée unique d'une feuille sans axe.
 */
function entreeComposee(document: Arbre, chemin: string, contexte: Contexte): Record<string, any> | undefined {
  const feuille = feuilleDe(document, chemin);
  const entrees = feuille?.$extensions?.[EXTENSION_ALIAS_OPACITE_TOKENS] as Record<string, Record<string, any>> | undefined;
  if (!entrees) return undefined;
  const cleDAxe = feuille?.$extensions?.[EXTENSION_AXE_TOKENS];
  if (typeof cleDAxe !== 'string') return Object.keys(entrees).length === 1 ? Object.values(entrees)[0] : undefined;
  // Le lecteur du kit choisit aussi si une surcharge remplace la valeur composée de base.
  const extensions = feuille?.$extensions ?? {};
  const presence = {
    ...extensions,
    [EXTENSION_MODES_TOKENS]: Object.fromEntries(Object.keys(extensions[EXTENSION_MODES_TOKENS] ?? {}).map((nom) => [nom, undefined])),
  };
  const sansBase = { $extensions: document.$extensions, feuille: { $value: undefined, $extensions: presence } };
  if (valeurDansLeContexte(sansBase, 'feuille', contexte) !== undefined) return undefined;
  const mode = contexte[cleDAxe] ?? axesDuFichier(document)[cleDAxe]?.default;
  return mode !== undefined && Object.prototype.hasOwnProperty.call(entrees, mode) ? entrees[mode] : undefined;
}

/**
 * La valeur finale d'un chemin dans un contexte : les références se suivent, dans ce même contexte, jusqu'à un littéral.
 * Une couleur composée qui cite sa couleur (`reference`) se lit comme le consommateur la lit : la couleur citée, dans ce
 * contexte, dont l'alpha est multiplié par l'opacité (la fraction, ou la valeur de `opacityReference` ramenée de 0 à 1).
 * Sans `reference`, `$value` est la couleur finale.
 */
export function valeurFinale(document: Arbre, chemin: string, contexte: Contexte, vus: ReadonlySet<string> = new Set()): unknown {
  if (vus.has(chemin)) return { cycle: chemin };
  const cle = `${chemin}|${JSON.stringify(contexte)}`;
  const memoire = memoires.get(document) ?? memoires.set(document, new Map()).get(document) as Map<string, unknown>;
  if (memoire.has(cle)) return memoire.get(cle);
  const rendue = calculerLaValeurFinale(document, chemin, contexte, vus);
  // Un résultat sans cycle ne dépend pas du chemin parcouru pour l'atteindre.
  if (!(rendue && typeof rendue === 'object' && 'cycle' in rendue)) memoire.set(cle, rendue);
  return rendue;
}

/** Les valeurs finales déjà lues, par document : les chaînes d'une même combinaison partagent leurs fins. */
const memoires = new WeakMap<object, Map<string, unknown>>();

function calculerLaValeurFinale(document: Arbre, chemin: string, contexte: Contexte, vus: ReadonlySet<string>): unknown {
  const chaine = new Set(vus).add(chemin);
  const entree = entreeComposee(document, chemin, contexte);
  if (typeof entree?.reference === 'string') {
    const cible = cheminDeReference(entree.reference);
    const base = cible === null ? null : valeurFinale(document, cible, contexte, chaine) as Record<string, any> | null;
    let fraction: number | null = null;
    if (typeof entree.opacityReference === 'string') {
      const cibleOpacite = cheminDeReference(entree.opacityReference);
      const lue = cibleOpacite === null ? null : valeurFinale(document, cibleOpacite, contexte, chaine);
      if (typeof lue === 'number' && Number.isFinite(lue)) fraction = Math.min(1, Math.max(0, lue / 100));
    } else if (entree.opacityReference === undefined && typeof entree.opacity === 'number') {
      fraction = entree.opacity;
    }
    if (!base || typeof base !== 'object' || typeof base.alpha !== 'number' || fraction === null) return { composeeIllisible: chemin };
    return { ...base, alpha: base.alpha * fraction };
  }
  const valeur = valeurDansLeContexte(document, chemin, contexte);
  const cible = typeof valeur === 'string' ? cheminDeReference(valeur) : null;
  if (cible === null) return valeur;
  return valeurFinale(document, cible, contexte, chaine);
}

/** Les feuilles d'un fichier, par `com.ucm.id`, avec leur chemin. */
export function feuillesParCle(document: Arbre): Map<string, { chemin: string; feuille: Feuille }> {
  const parCle = new Map<string, { chemin: string; feuille: Feuille }>();
  for (const [chemin, feuille] of indexerTokensDtcg(document) as Map<string, Feuille>) {
    const cle = feuille.$extensions?.[EXTENSION_ID_TOKENS];
    if (typeof cle === 'string') parCle.set(cle, { chemin, feuille });
  }
  return parCle;
}

export type Ecart = { cle: string; chemin: string; contexte: Contexte; attendu: unknown; obtenu: unknown; genre: 'valeur' | 'type' };

/** Ce que l'export complet rend pour chaque feuille et chaque contexte, calculé une fois. */
export type TableDeReference = {
  document: Arbre;
  contextes: Contexte[];
  feuilles: Map<string, { chemin: string; feuille: Feuille }>;
  valeurs: Map<string, unknown[]>;
};

export function tableDeReference(complet: Arbre): TableDeReference {
  const contextes = contextesDuFichierComplet(complet);
  const feuilles = feuillesParCle(complet);
  const valeurs = new Map<string, unknown[]>();
  for (const [cle, { chemin }] of feuilles) valeurs.set(cle, contextes.map((contexte) => valeurFinale(complet, chemin, contexte)));
  return { document: complet, contextes, feuilles, valeurs };
}

/**
 * Les écarts d'un fichier filtré à la référence : chaque feuille gardée, dans chaque contexte, rend la même valeur finale
 * et le même `$type`. Un mode ou une extension que le choix écarte à la feuille elle-même est un choix du designer : ses
 * contextes ne comptent pas pour elle. Une feuille que la référence rend `null` dit déjà son manque : elle n'est pas comparée,
 * et `gains` compte celles que le filtre résout (une collision que l'exclusion lève).
 */
export function ecartsAvecLaReference(filtre: Arbre, reference: TableDeReference): { ecarts: Ecart[]; gains: string[] } {
  const axesDuFiltre = axesDuFichier(filtre);
  const axesDuComplet = axesDuFichier(reference.document);
  const ecarts: Ecart[] = [];
  const gains: string[] = [];
  for (const [cle, { chemin, feuille }] of feuillesParCle(filtre)) {
    const complete = reference.feuilles.get(cle);
    if (!complete) continue;
    if (complete.feuille.$type !== feuille.$type) {
      ecarts.push({ cle, chemin, contexte: {}, attendu: complete.feuille.$type, obtenu: feuille.$type, genre: 'type' });
    }
    const axe = complete.feuille.$extensions?.[EXTENSION_AXE_TOKENS];
    const declaration = typeof axe === 'string' ? axesDuComplet[axe] : undefined;
    const declarationFiltree = typeof axe === 'string' ? axesDuFiltre[axe] : undefined;
    const attendues = reference.valeurs.get(cle) as unknown[];
    reference.contextes.forEach((contexte, rang) => {
      if (typeof axe === 'string' && declaration) {
        const mode = contexte[axe];
        const modesGardes = declarationFiltree?.modes ?? [declaration.default];
        if (mode !== undefined && !modesGardes.includes(mode)) return;
        const extension = contexte[axeDesExtensions(axe)];
        if (extension !== undefined && !Object.prototype.hasOwnProperty.call(declarationFiltree?.extensions ?? {}, extension)) return;
      }
      const attendu = attendues[rang];
      const obtenu = valeurFinale(filtre, chemin, contexteDuFichier(filtre, contexte));
      if (attendu === null || attendu === undefined) {
        if (obtenu !== null && obtenu !== undefined && !gains.includes(cle)) gains.push(cle);
        return;
      }
      if (JSON.stringify(attendu) !== JSON.stringify(obtenu)) ecarts.push({ cle, chemin, contexte, attendu, obtenu, genre: 'valeur' });
    });
  }
  return { ecarts, gains };
}

/** Les références du fichier, `com.ucm.aliasOpacity` comprises, qui ne désignent aucune feuille. */
export function referencesAbsentesDuFichier(document: Arbre): string[] {
  const racine = { ...document };
  delete racine.$extensions;
  const arbre: Arbre = { ...racine };
  return referencesAbsentes(collecterReferences(arbre), indexerTokensDtcg(document)) as string[];
}
