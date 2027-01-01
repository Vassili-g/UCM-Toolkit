/** Compare les documents de tokens par les lecteurs du kit, sans lire Figma ni construire un export. */
import {
  EXTENSION_ALIAS_OPACITE_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_AXES_TOKENS,
  EXTENSION_ID_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS,
  EXTENSION_STYLE_FIGMA,
  GROUPE_STYLES_TOKENS,
  axeDesExtensions,
  etatDuFormatDeTokens,
  fractionDOpaciteSelonVersion,
  resoudreReferencesDtcg,
} from '@ucm-kit/core/format';
import { axesDeTokens, cheminDeReference, collecterReferences, conesDesAxes, entreeAliasOpacite, indexerTokensDtcg, referencesAbsentes, valeurDansLeContexte } from '@ucm-kit/core/lecteurs/navigateur';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';

type Arbre = Record<string, any>;
export type Contexte = Record<string, string>;
type Declaration = { modes: string[]; default: string; extensions?: Record<string, { parent: string }> };

type Feuille = { $value: unknown; $type: string; $extensions?: Arbre };

/** Les axes que le fichier déclare, par clé. */
export function axesDuFichier(document: Arbre): Record<string, Declaration> {
  return (document.$extensions?.[EXTENSION_AXES_TOKENS] ?? {}) as Record<string, Declaration>;
}

/** Au-delà de ce nombre de combinaisons, le produit des groupes d'axes se réduit à celui de chaque paire de groupes. */
const PRODUIT_DES_GROUPES_MAXIMAL = 512;

/**
 * Les axes liés par un nom de mode commun, de proche en proche. Dans un groupe, un contexte donne un seul nom de mode à
 * tous les axes qui le portent (FORMAT.md, lecture de chaque maillon dans le mode de même nom) ; chaque groupe rend donc,
 * pour chacun de ses noms, le contexte partiel où ses axes qui le portent le prennent.
 */
function contextesParGroupe(axes: [string, Declaration][]): Contexte[][] {
  const groupes: { cles: Set<string>; noms: Set<string> }[] = [];
  for (const [cle, axe] of axes) {
    const lies = groupes.filter((groupe) => axe.modes.some((mode) => groupe.noms.has(mode)));
    const fusion = { cles: new Set([cle]), noms: new Set(axe.modes) };
    for (const groupe of lies) {
      groupe.cles.forEach((lie) => fusion.cles.add(lie));
      groupe.noms.forEach((nom) => fusion.noms.add(nom));
      groupes.splice(groupes.indexOf(groupe), 1);
    }
    groupes.push(fusion);
  }
  return groupes.map(({ cles, noms }) => [...noms].map((nom) => Object.fromEntries(
    axes.filter(([cle, axe]) => cles.has(cle) && axe.modes.includes(nom)).map(([cle]) => [cle, nom]),
  )));
}

/** Chaque combinaison d'un contexte partiel par groupe ; un axe absent garde son défaut. */
function produitDesGroupes(groupes: Contexte[][]): Contexte[] {
  return groupes.reduce<Contexte[]>((contextes, options) => contextes.flatMap((contexte) => options.map((option) => ({ ...contexte, ...option }))), [{}]);
}

function cleDuContexte(contexte: Contexte): string {
  return JSON.stringify(Object.entries(contexte).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Les contextes du fichier complet : chaque combinaison d'un nom de mode par groupe d'axes. Une feuille d'un axe peut citer,
 * dans un seul de ses modes, une collection exclue d'un autre groupe (Theme en Blank qui cite Mode en Sombre, recette 8.4
 * de P23) : la perte ne se voit que dans leur produit. Au-delà de `PRODUIT_DES_GROUPES_MAXIMAL` combinaisons, chaque paire
 * de groupes donne les siennes, et une perte qui demande trois groupes hors de leur défaut échappe à la comparaison. Puis
 * chaque contexte avec chaque extension d'un axe, tour à tour.
 */
export function contextesDuFichierComplet(complet: Arbre): Contexte[] {
  const axes = Object.entries(axesDuFichier(complet));
  const vus = new Set<string>();
  const contextes: Contexte[] = [];
  const ajouter = (contexte: Contexte) => {
    const cle = cleDuContexte(contexte);
    if (vus.has(cle)) return;
    vus.add(cle);
    contextes.push(contexte);
  };
  const avecLesExtensions = (base: Contexte) => {
    ajouter(base);
    for (const [cle, axe] of axes) {
      for (const extension of Object.keys(axe.extensions ?? {})) ajouter({ ...base, [axeDesExtensions(cle)]: extension });
    }
  };
  avecLesExtensions({});
  const groupes = contextesParGroupe(axes);
  for (const options of groupes) for (const option of options) avecLesExtensions(option);
  const produit = groupes.reduce((nombre, options) => nombre * options.length, 1);
  const combinaisons = produit <= PRODUIT_DES_GROUPES_MAXIMAL ? [groupes]
    : groupes.flatMap((premier, rang) => groupes.slice(rang + 1).map((second) => [premier, second]));
  for (const combinaison of combinaisons) for (const contexte of produitDesGroupes(combinaison)) avecLesExtensions(contexte);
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

/** Les feuilles de chaque document restent indexées pendant la comparaison. */
const index = new WeakMap<object, Map<string, Feuille>>();

function feuilleDe(document: Arbre, chemin: string): Feuille | undefined {
  if (!index.has(document)) index.set(document, indexerTokensDtcg(document) as Map<string, Feuille>);
  return index.get(document)?.get(chemin);
}

/** Les clés de contexte dont la valeur de chaque feuille peut dépendre, par document. */
const clesAtteintes = new WeakMap<object, Map<string, ReadonlySet<string>>>();

/**
 * Les clés de contexte dont la valeur d'une feuille peut dépendre : son axe et ceux de toute feuille que ses références
 * atteignent, dans tous les modes et surcharges, y compris les références des réglages Figma d'un style.
 */
function clesDeLaFeuille(document: Arbre, chemin: string): ReadonlySet<string> {
  if (!clesAtteintes.has(document)) {
    // Le kit indexe par objet : une nouvelle racine permet de relire un document altéré entre deux appels de la garde.
    const racine = { ...document };
    clesAtteintes.set(document, conesDesAxes(racine, axesDeTokens(racine).axes));
  }
  return clesAtteintes.get(document)?.get(chemin) ?? new Set();
}

/**
 * Le contexte réduit aux axes dont la feuille dépend. Les autres axes ne changent pas sa valeur : deux contextes qui ne
 * diffèrent que par eux rendent la même lecture, que le cache sert alors une seule fois.
 */
export function contexteDeLaFeuille(document: Arbre, chemin: string, contexte: Contexte): Contexte {
  const cles = clesDeLaFeuille(document, chemin);
  return Object.fromEntries(Object.entries(contexte).filter(([cle]) => cles.has(cle)));
}

/**
 * L'entrée de `com.ucm.aliasOpacity` que le lecteur applique à une feuille dans un contexte : celle du mode que le contexte
 * choisit, ou, pour une feuille sans axe, ce que `entreeAliasOpacite` du kit en dit.
 */
function entreeComposee(document: Arbre, chemin: string, contexte: Contexte): Record<string, any> | undefined {
  const feuille = feuilleDe(document, chemin);
  if (!feuille?.$extensions?.[EXTENSION_ALIAS_OPACITE_TOKENS]) return undefined;
  const cleDAxe = feuille?.$extensions?.[EXTENSION_AXE_TOKENS];
  if (typeof cleDAxe !== 'string') return entreeAliasOpacite(feuille, undefined);
  // Le lecteur du kit choisit aussi si une surcharge remplace la valeur composée de base.
  const extensions = feuille?.$extensions ?? {};
  const presence = {
    ...extensions,
    [EXTENSION_MODES_TOKENS]: Object.fromEntries(Object.keys(extensions[EXTENSION_MODES_TOKENS] ?? {}).map((nom) => [nom, undefined])),
  };
  const sansBase = { $extensions: document.$extensions, feuille: { $value: undefined, $extensions: presence } };
  if (valeurDansLeContexte(sansBase, 'feuille', contexte) !== undefined) return undefined;
  const mode = contexte[cleDAxe] ?? axesDuFichier(document)[cleDAxe]?.default;
  return entreeAliasOpacite(feuille, mode);
}

/**
 * La valeur finale d'un chemin dans un contexte : les références se suivent, dans ce même contexte, jusqu'à un littéral.
 * Une couleur composée qui cite sa couleur (`reference`) se lit comme le consommateur la lit : la couleur citée, dans ce
 * contexte, dont l'alpha est multiplié par l'opacité (la fraction, ou la valeur de `opacityReference` ramenée de 0 à 1).
 * Sans `reference`, la valeur du mode se lit telle quelle. Une couleur brute dont l'opacité suit une variable d'un autre axe
 * se lit donc à l'opacité écrite pour ce mode, alors que la CLI la fait suivre. Une exclusion qui perdrait cet écart
 * retire un mode de la collection de l'opacité, ce que le point « collection sans tous ses modes » signale déjà.
 */
export function valeurFinale(document: Arbre, chemin: string, contexteDemande: Contexte, vus: ReadonlySet<string> = new Set()): unknown {
  if (vus.has(chemin)) return { cycle: chemin };
  const contexte = contexteDeLaFeuille(document, chemin, contexteDemande);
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
      const format = etatDuFormatDeTokens(document);
      fraction = fractionDOpaciteSelonVersion(lue, 'version' in format ? format.version : undefined);
    } else if (entree.opacityReference === undefined && typeof entree.opacity === 'number') {
      fraction = entree.opacity;
    }
    if (!base || typeof base !== 'object' || typeof base.alpha !== 'number' || fraction === null) return { composeeIllisible: chemin };
    return { ...base, alpha: base.alpha * fraction };
  }
  const valeur = valeurLue(document, chemin, contexte);
  const cible = typeof valeur === 'string' ? cheminDeReference(valeur) : null;
  if (cible === null) return resoudreLesChamps(document, valeur, contexte, chaine);
  return valeurFinale(document, cible, contexte, chaine);
}

function resoudreLesChamps(document: Arbre, valeur: unknown, contexte: Contexte, vus: ReadonlySet<string> = new Set()): unknown {
  const resolution = resoudreReferencesDtcg(valeur, (chemin) => valeurFinale(document, chemin, contexte, vus));
  return resolution.resolue ? resolution.valeur : resolution;
}

/**
 * Les réglages d'un style dont chaque longueur est un nombre de pixels. L'export complet cite une variable `dimension`, le fichier filtré écrit
 * le nombre de Figma quand cette variable est décochée : les deux disent la même longueur.
 */
function reglagesEnNombres(reglages: unknown): unknown {
  if (!reglages || typeof reglages !== 'object' || Array.isArray(reglages)) return reglages;
  const { value, unit } = reglages as { value?: unknown; unit?: unknown };
  if (unit === 'px' && typeof value === 'number') return value;
  return Object.fromEntries(Object.entries(reglages).map(([nom, valeur]) => [nom, reglagesEnNombres(valeur)]));
}

/** Sans le `fontStyle` que le fichier filtré écrit à la place d'une graisse décochée : l'export complet cite la graisse et n'écrit pas ce nom. */
function sansLeStyleDePoliceAjoute(obtenu: unknown, attendu: unknown): unknown {
  if (!obtenu || typeof obtenu !== 'object' || (attendu as Arbre | undefined)?.fontStyle !== undefined) return obtenu;
  const { fontStyle: _ajoute, ...reste } = obtenu as Arbre;
  return Object.keys(reste).length === 0 && attendu === undefined ? undefined : reste;
}

/** Les feuilles d'un fichier, par `com.ucm.id`, avec leur chemin. */
export function feuillesParCle(document: Arbre): Map<string, { chemin: string; feuille: Feuille }> {
  const parCle = new Map<string, { chemin: string; feuille: Feuille }>();
  for (const [chemin, feuille] of indexerTokensDtcg(document) as Map<string, Feuille>) {
    const cle = feuille.$extensions?.[EXTENSION_ID_TOKENS];
    parCle.set(typeof cle === 'string' ? cle : chemin, { chemin, feuille });
  }
  return parCle;
}

export type Ecart = {
  cle: string;
  chemin: string;
  contexte: Contexte;
  attendu: unknown;
  obtenu: unknown;
  genre: 'valeur' | 'type' | 'reference-absente' | 'feuille-absente';
  champ?: string;
};

export type OptionsDeLaGarde = {
  /** Clés des variables nommées par le constat existant des modes perdus. Seules leurs pertes de contexte sont couvertes. */
  modesPerdus?: ReadonlySet<string>;
  /** Clés attendues connues par l'appelant, notamment pour une library dont seules les variables atteintes publient. */
  feuillesGardees?: ReadonlySet<string>;
  /** Les chemins des styles que le choix écarte. L'appelant les lit sur les noms Figma : un chemin ne dit plus où un dossier finit. */
  stylesEcartes?: ReadonlySet<string>;
};

/** Ce que l'export complet rend pour chaque feuille et chaque contexte, calculé une fois. */
export type TableDeReference = {
  document: Arbre;
  contextes: Contexte[];
  feuilles: Map<string, { chemin: string; feuille: Feuille }>;
  valeurs: ValeursDeReference;
};

/**
 * Les valeurs attendues de chaque feuille, une par contexte. `get` les calcule à la première demande d'une feuille : la
 * garde d'un export filtré ne compare que les feuilles gardées, et le complet en compte davantage (163 592 couples
 * feuille-contexte contre 97 032 sur le relevé réel de la recherche 0.3a). `calculees` nomme les feuilles déjà calculées.
 */
export class ValeursDeReference extends Map<string, unknown[]> {
  readonly calculees = new Set<string>();
  private readonly contextesParCle = new Map<string, Contexte[]>();
  readonly reglages = new Map<string, unknown[]>();

  constructor(private readonly document: Arbre, private readonly contextes: Contexte[], private readonly feuilles: Map<string, { chemin: string; feuille: Feuille }>) {
    super();
  }

  override get(cle: string): unknown[] | undefined {
    const connues = super.get(cle);
    if (connues) return connues;
    const feuille = this.feuilles.get(cle);
    if (!feuille) return undefined;
    const contextes = this.contextesDe(cle);
    const valeurs = contextes.map((contexte) => valeurFinale(this.document, feuille.chemin, contexte));
    this.set(cle, valeurs);
    this.calculees.add(cle);
    if (feuille.chemin.startsWith(`${GROUPE_STYLES_TOKENS}.`)) {
      this.reglages.set(cle, contextes.map((contexte) => resoudreLesChamps(this.document, feuille.feuille.$extensions?.[EXTENSION_STYLE_FIGMA], contexte)));
      compteursDeLaGarde.composesCalcules += 1;
    }
    return valeurs;
  }

  /** Chaque contexte réduit aux axes de la feuille est calculé et comparé une fois. */
  contextesDe(cle: string): Contexte[] {
    const connus = this.contextesParCle.get(cle);
    if (connus) return connus;
    const feuille = this.feuilles.get(cle);
    if (!feuille) return [];
    const uniques = new Map<string, Contexte>();
    for (const contexte of this.contextes) {
      const reduit = contexteDeLaFeuille(this.document, feuille.chemin, contexte);
      uniques.set(cleDuContexte(reduit), reduit);
    }
    const contextes = [...uniques.values()];
    this.contextesParCle.set(cle, contextes);
    return contextes;
  }
}

/** Les tests comptent les calculs des composés et les comparaisons, sans dépendre de leur durée. */
export const compteursDeLaGarde = { composesCalcules: 0, contextesCompares: 0 };

function contextesDeLaComparaison(filtre: Arbre, chemin: string, reference: TableDeReference, cle: string): Contexte[] {
  const clesDeReference = clesDeLaFeuille(reference.document, reference.feuilles.get(cle)!.chemin);
  const clesDuFiltre = clesDeLaFeuille(filtre, chemin);
  if ([...clesDuFiltre].every((cle) => clesDeReference.has(cle))) return reference.valeurs.contextesDe(cle);
  // Une référence altérée peut ajouter un axe au filtre : ses autres modes doivent aussi révéler la perte.
  const cles = new Set([...clesDeReference, ...clesDuFiltre]);
  const uniques = new Map<string, Contexte>();
  for (const contexte of reference.contextes) {
    const reduit = Object.fromEntries(Object.entries(contexte).filter(([cle]) => cles.has(cle)));
    uniques.set(cleDuContexte(reduit), reduit);
  }
  return [...uniques.values()];
}

/** Les métadonnées de toutes les feuilles restent présentes, pour voir une feuille absente du filtre ; leurs valeurs viennent à la demande. */
export function tableDeReference(complet: Arbre): TableDeReference {
  oublierLesLectures(complet);
  const contextes = contextesDuFichierComplet(complet);
  const feuilles = feuillesParCle(complet);
  return { document: complet, contextes, feuilles, valeurs: new ValeursDeReference(complet, contextes, feuilles) };
}

/**
 * Les écarts d'un fichier filtré à la référence : chaque feuille gardée, dans chaque contexte, rend la même valeur finale
 * et le même `$type`. Un mode ou une extension que le choix écarte à la feuille elle-même est un choix du designer : ses
 * contextes ne comptent pas pour elle. Une feuille que la référence rend `null` dit déjà son manque : elle n'est pas comparée,
 * et `gains` compte celles que le filtre résout (une collision que l'exclusion lève).
 */
export function ecartsAvecLaReference(filtre: Arbre, reference: TableDeReference, options: OptionsDeLaGarde = {}): { ecarts: Ecart[]; gains: string[] } {
  oublierLesLectures(filtre);
  const axesDuComplet = axesDuFichier(reference.document);
  const ecarts: Ecart[] = [];
  const gains: string[] = [];
  const feuilles = feuillesParCle(filtre);
  for (const [cle, { chemin, feuille }] of feuilles) {
    const complete = reference.feuilles.get(cle);
    if (!complete) continue;
    if (complete.feuille.$type !== feuille.$type) {
      ecarts.push({ cle, chemin, contexte: {}, attendu: complete.feuille.$type, obtenu: feuille.$type, genre: 'type' });
    }
    const axe = complete.feuille.$extensions?.[EXTENSION_AXE_TOKENS];
    const declaration = typeof axe === 'string' ? axesDuComplet[axe] : undefined;
    const attendues = reference.valeurs.get(cle) as unknown[];
    const parContexte = new Map(reference.valeurs.contextesDe(cle).map((contexte, rang) => [cleDuContexte(contexte), rang]));
    contextesDeLaComparaison(filtre, chemin, reference, cle).forEach((contexte) => {
      if (typeof axe === 'string' && declaration) {
        const mode = contexte[axe];
        const choix = collectionDuChoix(filtre, complete.chemin);
        if (mode !== undefined && choix?.modes?.includes(mode)) return;
        const extension = contexte[axeDesExtensions(axe)];
        if (extension !== undefined && choix?.extensions?.includes(extension)) return;
      }
      compteursDeLaGarde.contextesCompares += 1;
      const rang = parContexte.get(cleDuContexte(contexteDeLaFeuille(reference.document, complete.chemin, contexte)))!;
      const attendu = attendues[rang];
      const obtenu = valeurFinale(filtre, chemin, contexteDuFichier(filtre, contexte));
      if (attendu === null || attendu === undefined) {
        if (obtenu !== null && obtenu !== undefined && !gains.includes(cle)) gains.push(cle);
        return;
      }
      const compose = chemin.startsWith(`${GROUPE_STYLES_TOKENS}.`);
      if (!memeValeur(attendu, obtenu) && !perteDejaConstatee(filtre, reference.document, chemin, contexte, options.modesPerdus)) {
        const ecart: Ecart = { cle, chemin, contexte, attendu, obtenu, genre: 'valeur' };
        ecarts.push(...(compose ? ecartsDesChamps(ecart) : [ecart]));
      }
      if (compose) {
        const attendu = reglagesEnNombres(reference.valeurs.reglages.get(cle)?.[rang]);
        const obtenu = sansLeStyleDePoliceAjoute(reglagesEnNombres(resoudreLesChamps(filtre, feuille.$extensions?.[EXTENSION_STYLE_FIGMA], contexteDuFichier(filtre, contexte))), attendu);
        ecarts.push(...ecartsDesChamps({ cle, chemin, contexte, attendu, obtenu, genre: 'valeur' }, EXTENSION_STYLE_FIGMA));
      }
    });
  }
  for (const [cle, { chemin, feuille }] of reference.feuilles) {
    if (feuilles.has(cle)) continue;
    const choix = collectionDuChoix(filtre, chemin);
    const selection = filtre.$extensions?.[EXTENSION_SELECTION_TOKENS] as SelectionDeTokens | undefined;
    const style = chemin.startsWith(`${GROUPE_STYLES_TOKENS}.`);
    const attendue = options.feuillesGardees?.has(cle) ?? (style ? !options.stylesEcartes?.has(chemin) : !selection || (choix?.exportee === true
      // Un dossier exclu se lit sur toute sa profondeur, comme le filtre de l'export.
      && !choix.dossiers?.some((dossier) => chemin.slice(choix.prefixe.length + 1).startsWith(`${dossier}.`))));
    if (attendue) ecarts.push({ cle, chemin, contexte: {}, attendu: feuille, obtenu: undefined, genre: 'feuille-absente' });
  }
  return { ecarts, gains };
}

function ecartsDesChamps(ecart: Ecart, champ = ''): Ecart[] {
  if (memeValeur(ecart.attendu, ecart.obtenu)) return [];
  if (ecart.attendu && typeof ecart.attendu === 'object' && ecart.obtenu && typeof ecart.obtenu === 'object'
    && Array.isArray(ecart.attendu) === Array.isArray(ecart.obtenu)) {
    const cles = new Set([...Object.keys(ecart.attendu), ...Object.keys(ecart.obtenu)]);
    return [...cles].flatMap((cle) => ecartsDesChamps({ ...ecart,
      attendu: (ecart.attendu as Arbre)[cle], obtenu: (ecart.obtenu as Arbre)[cle],
    }, champ ? `${champ}.${cle}` : cle));
  }
  return [{ ...ecart, champ: champ || '$value' }];
}

/** Les références du fichier, `com.ucm.aliasOpacity` comprises, qui ne désignent aucune feuille. */
export function referencesAbsentesDuFichier(document: Arbre): string[] {
  const racine = { ...document };
  delete racine.$extensions;
  const arbre: Arbre = { ...racine };
  return referencesAbsentes(collecterReferences(arbre), indexerTokensDtcg(document)) as string[];
}

function oublierLesLectures(document: Arbre): void {
  index.delete(document);
  memoires.delete(document);
  clesAtteintes.delete(document);
}

function valeurLue(document: Arbre, chemin: string, contexte: Contexte): unknown {
  // Une feuille isolée relit les objets mutables sans reprendre le cache d'un appel précédent du lecteur.
  return valeurDansLeContexte({ $extensions: document.$extensions, feuille: feuilleDe(document, chemin) }, 'feuille', contexte);
}

function collectionDuChoix(document: Arbre, chemin: string) {
  const selection = document.$extensions?.[EXTENSION_SELECTION_TOKENS] as SelectionDeTokens | undefined;
  return selection?.collections.filter(({ prefixe }) => chemin.startsWith(`${prefixe}.`))
    .sort((a, b) => b.prefixe.length - a.prefixe.length)[0];
}

function perteDejaConstatee(document: Arbre, complet: Arbre, chemin: string, contexte: Contexte, pertes?: ReadonlySet<string>): boolean {
  if (!pertes?.size) return false;
  const reduit = contexteDuFichier(document, contexte);
  // Un dossier exclu peut perdre ses autres valeurs sans retirer l'axe du fichier. Le défaut reste toujours comparé.
  const axes = axesDuFichier(complet);
  if (Object.entries(contexte).every(([axe, mode]) => mode === axes[axe]?.default)) return false;
  const vus = new Set<string>();
  const pile = [chemin];
  while (pile.length) {
    const courant = pile.pop()!;
    if (vus.has(courant)) continue;
    vus.add(courant);
    const feuille = feuilleDe(document, courant);
    if (pertes.has(feuille?.$extensions?.[EXTENSION_ID_TOKENS] ?? courant)) return true;
    for (const reference of collecterReferences([valeurLue(document, courant, reduit), entreeComposee(document, courant, reduit)])) {
      const cible = cheminDeReference(reference);
      if (cible !== null) pile.push(cible);
    }
  }
  return false;
}

/** Deux valeurs écrites pareil, à l'alpha près des derniers bits : seule l'associativité des multiplications d'alpha les change. */
export function memesValeursAuxDerniersBits(a: unknown, b: unknown, texte: (valeur: unknown) => string = JSON.stringify): boolean {
  if (texte(a) === texte(b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || !('alpha' in a) || !('alpha' in b)) return false;
  if (typeof a.alpha !== 'number' || typeof b.alpha !== 'number') return false;
  return Math.abs(a.alpha - b.alpha) <= Number.EPSILON * 8 * Math.max(Math.abs(a.alpha), Math.abs(b.alpha))
    && texte({ ...a, alpha: 0 }) === texte({ ...b, alpha: 0 });
}

function memeValeur(a: unknown, b: unknown): boolean {
  return memesValeursAuxDerniersBits(a, b);
}

function sansDoublons(ecarts: Ecart[]): Ecart[] {
  const gardes: Ecart[] = [];
  for (const ecart of ecarts) {
    if (gardes.some((ancien) => ancien.cle === ecart.cle && ancien.genre === ecart.genre && ancien.champ === ecart.champ
      && memeValeur(ancien.attendu, ecart.attendu) && memeValeur(ancien.obtenu, ecart.obtenu)
      && Object.entries(ancien.contexte).every(([axe, mode]) => ecart.contexte[axe] === mode))) continue;
    gardes.push(ecart);
  }
  return gardes;
}

/**
 * Compare les feuilles gardées au complet avec les libraries cochées. Le choix publié borne les modes et les feuilles
 * exclus volontairement. Les pertes de modes déjà nommées couvrent aussi leurs relais, seulement dans un contexte perdu.
 * Une entrée sans identifiant se compare par son chemin. Les documents ne sont pas modifiés et chaque appel les relit.
 */
export function garderLExportFiltre(filtre: Arbre, complet: Arbre, options: OptionsDeLaGarde = {}): Ecart[] {
  return garderAvecLaReference(filtre, tableDeReference(complet), options);
}

/** Compare un fichier à une table gardée par lecture, dont les valeurs restent calculées à la demande. */
export function garderAvecLaReference(filtre: Arbre, reference: TableDeReference, options: OptionsDeLaGarde = {}): Ecart[] {
  const complet = reference.document;
  const { ecarts } = ecartsAvecLaReference(filtre, reference, options);
  const absentes = referencesAbsentesDuFichier(filtre);
  if (absentes.length) {
    for (const [cle, { chemin, feuille }] of feuillesParCle(filtre)) {
      const manquantes = referencesAbsentes(collecterReferences(feuille), index.get(filtre)!) as string[];
      const situees = new Set<string>();
      for (const contexte of reference.valeurs.contextesDe(cle)) {
        const local = contexteDuFichier(filtre, contexte);
        const citees = collecterReferences([valeurLue(filtre, chemin, local), entreeComposee(filtre, chemin, local)]);
        for (const absente of manquantes.filter((r) => citees.has(r))) {
          situees.add(absente);
          ecarts.push({ cle, chemin, contexte, attendu: valeurFinale(complet, reference.feuilles.get(cle)?.chemin ?? chemin, contexte), obtenu: absente, genre: 'reference-absente' });
        }
      }
      for (const absente of manquantes.filter((r) => !situees.has(r))) {
        ecarts.push({ cle, chemin, contexte: {}, attendu: undefined, obtenu: absente, genre: 'reference-absente' });
      }
    }
  }
  return sansDoublons(ecarts);
}

/** Un point bloquant par écart, au format des autres constats de l'export de tokens. */
export function constatsDeLaGarde(ecarts: readonly Ecart[]): PointACorriger[] {
  const causes = { valeur: 'Valeur différente', type: 'Type différent', 'reference-absente': 'Variable liée absente', 'feuille-absente': 'Variable absente' };
  return ecarts.map((ecart) => {
    const style = ecart.chemin.startsWith(`${GROUPE_STYLES_TOKENS}.`);
    return {
      severite: 'danger',
      famille: 'fichier',
      titre: `${style ? 'Le style' : 'La variable'} « ${ecart.chemin} » perd des données dans le fichier de tokens (${Object.entries(ecart.contexte).map(([axe, mode]) => `${axe} / ${mode}`).join(', ') || 'mode par défaut'}) :`,
      elements: [`${ecart.champ ? `${ecart.champ}, ` : ''}${causes[ecart.genre]}, valeur attendue ${JSON.stringify(ecart.attendu) ?? 'absente'}, valeur obtenue ${JSON.stringify(ecart.obtenu) ?? 'absente'}`],
      impact: `Le fichier de tokens ne conserve pas les données de ${style ? 'ce style' : 'cette variable'}.`,
      action: 'Transmettez ce constat au mainteneur du plugin. Actualisez dans le plugin après correction.',
    };
  });
}
