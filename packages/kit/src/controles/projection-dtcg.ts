/**
 * Conversion d'un export DTCG de tokens (`tokens.json`) en `CatalogueDeReference`, pour passer les deux contrôles du mode Tokens
 * (`controlerLIntegriteUcm`, `controlerLeCatalogue`) sur un fichier : `ucm check` et le rejeu des fichiers réels s'en servent.
 * Chaque racine sans `$` est une collection ; ses modes viennent de `com.ucm.axes[collection]` dans l'ordre, sinon un seul mode
 * `MODE_DE_BASE`. Quand des feuilles d'une racine nomment un autre axe que le sien (`Color/Brand` et `Color/Neutral` sous `color`),
 * chaque axe est une collection à son préfixe (`color.brand`), avec ses modes. Chaque feuille (objet à `$value`) est une variable de nom `chemin/joint` et de clé `collection|nom`. Le bilan
 * saute et compte les types composés, que Figma ne porte pas en variable.
 *
 * Un alias entier `{a.b.c}` vise la clé de la feuille de ce chemin complet. Une cible absente garde l'alias vers la clé que le chemin
 * donnerait (`a|b/c`), pour que les contrôles la voient ; le bilan sépare l'alias vers un jeton absent de celui vers un jeton sauté.
 * Une couleur composée porte `com.ucm.aliasOpacity[mode]` : `reference` donne l'alias de la couleur, `opacityReference` ou `opacity`
 * l'opacité de la valeur de mode. `$value` est alors la couleur finale, opacité comprise : une couleur brute y retrouve son alpha
 * d'origine (divisé par l'opacité) pour que l'opacité ne s'applique pas deux fois. Une opacité dont la cible n'est pas publiée vise
 * une variable absente, et la mesure de contraste s'arrête sur une limite. Les alias de couleur et d'opacité entrent dans le bilan.
 * Le bilan ne porte que des nombres : aucun nom du fichier n'en sort.
 *
 * `com.ucm.selection` à la racine, quand il écarte une collection, une library, un dossier ou un mode, devient `catalogue.exclusions` :
 * le catalogue ne gagne ni collection ni variable, il garde seulement de quoi dire qu'une absence vient de l'export. Les autres clés
 * `com.ucm.*`, connues ou non, ne changent pas le catalogue, sauf la version du format qui fixe l'unité des opacités aliasées.
 */
import { cheminDeReference } from '../format/references.js';
import { EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SELECTION_TOKENS, MODE_DE_BASE, etatDuFormatDeTokens, valeurDuToken } from '../format/tokens.js';
import { collectionsDeReference, type CatalogueDeReference, type CollectionDuCatalogue, type ExclusionsDeLExport, type OpaciteDeValeur, type ValeurDeMode, type VariableDuCatalogue } from './catalogue.js';

export interface BilanDeConversion {
  collections: number;
  variables: number;
  variablesParType: Record<string, number>;
  jetonsSautes: number;
  jetonsSautesParType: Record<string, number>;
  /** Les valeurs de mode qui n'ont pas de forme portable (espace colorimétrique autre que sRGB, forme inconnue), ou que la feuille ne porte pas : posées à `null`. */
  valeursSautees: number;
  aliasTotal: number;
  aliasResolus: number;
  aliasNonResolus: number;
  /** Parmi les non résolus : la cible est un jeton sauté (type composé). */
  aliasVersJetonSaute: number;
  /** Les valeurs d'un mode que la feuille porte sans que l'axe de sa collection le déclare. */
  modesHorsAxe: number;
  collectionsAvecAxes: number;
}

export interface ConversionDeTokens { catalogue: CatalogueDeReference; bilan: BilanDeConversion }

const TYPES_PORTES: Readonly<Record<string, VariableDuCatalogue['type']>> = {
  color: 'COLOR', dimension: 'FLOAT', number: 'FLOAT', fontWeight: 'FLOAT', duration: 'FLOAT',
  fontFamily: 'STRING', string: 'STRING', boolean: 'BOOLEAN',
};

const OBJET = (valeur: unknown): valeur is Record<string, unknown> => valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);

interface Feuille { collection: string; chemin: string[]; type: string | undefined; brut: Record<string, unknown> }

/** `aLaRacine` : les tokens de premier niveau, par nom, avec leur valeur. Sans collection, ils n'ont pas de variable au catalogue. */
function collecter(tokens: Record<string, unknown>): { feuilles: Feuille[]; racines: string[]; aLaRacine: Map<string, unknown> } {
  const feuilles: Feuille[] = [];
  const racines: string[] = [];
  const aLaRacine = new Map<string, unknown>();
  const visiter = (noeud: Record<string, unknown>, chemin: string[], collection: string, typeHerite: string | undefined): void => {
    const type = typeof noeud.$type === 'string' ? noeud.$type : typeHerite;
    for (const [cle, valeur] of Object.entries(noeud)) {
      if (cle.startsWith('$') || !OBJET(valeur)) continue;
      if ('$value' in valeur) {
        feuilles.push({ collection, chemin: [...chemin, cle], type: typeof valeur.$type === 'string' ? valeur.$type : type, brut: valeur });
      } else visiter(valeur, [...chemin, cle], collection, type);
    }
  };
  for (const [cle, racine] of Object.entries(tokens)) {
    if (cle.startsWith('$') || !OBJET(racine)) continue;
    if ('$value' in racine) { aLaRacine.set(cle, racine.$value); continue; }
    racines.push(cle);
    visiter(racine, [], cle, typeof tokens.$type === 'string' ? tokens.$type : undefined);
  }
  return { feuilles, racines, aLaRacine };
}

function canal(valeur: unknown): number | undefined {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : undefined;
}

const porte = (objet: object, cle: string): boolean => Object.prototype.hasOwnProperty.call(objet, cle);

/** Une valeur que le catalogue ne porte pas. Un symbole : aucun texte du designer ne lui est égal. */
const SAUTEE: unique symbol = Symbol('sautee');

/** Une couleur que le catalogue sait porter : la forme du format, en sRGB. `display-p3` n'a pas de forme portable ici. */
function couleurDepuis(valeur: unknown): { r: number; g: number; b: number; a: number } | typeof SAUTEE {
  const lue = valeurDuToken('color', valeur);
  if ('refus' in lue || lue.valeur.colorSpace !== 'srgb') return SAUTEE;
  const [r, g, b] = lue.valeur.components;
  return { r, g, b, a: lue.valeur.alpha };
}

/** La valeur littérale d'un type porté ; `SAUTEE` quand la forme n'est pas portable. */
function litteral(type: string, valeur: unknown): unknown {
  if (valeur === null) return null;
  switch (type) {
    case 'color': return couleurDepuis(valeur);
    case 'dimension': {
      const lue = valeurDuToken('dimension', valeur);
      return 'refus' in lue ? SAUTEE : lue.valeur.value;
    }
    case 'duration': {
      const lue = valeurDuToken('duration', valeur);
      return 'refus' in lue ? SAUTEE : lue.valeur.value;
    }
    case 'number': case 'fontWeight': return canal(valeur) ?? (typeof valeur === 'string' ? valeur : SAUTEE);
    case 'fontFamily': return typeof valeur === 'string' ? valeur : Array.isArray(valeur) ? valeur.join(', ') : SAUTEE;
    case 'string': return typeof valeur === 'string' ? valeur : SAUTEE;
    case 'boolean': return typeof valeur === 'boolean' ? valeur : SAUTEE;
    default: return SAUTEE;
  }
}

/** L'opacité d'une entrée de `com.ucm.aliasOpacity` : l'alias de sa variable, sinon la fraction ; une cible non publiée vise une variable absente. */
function opaciteDe(entree: Record<string, unknown>, aliasVers: (cible: string) => string, collection: string): OpaciteDeValeur {
  const cible = typeof entree.opacityReference === 'string' ? cheminDeReference(entree.opacityReference) : null;
  if (cible !== null) return { alias: aliasVers(cible) };
  if (entree.opacityReference === undefined && typeof entree.opacity === 'number' && Number.isFinite(entree.opacity)) return { fraction: entree.opacity };
  return { alias: aliasVers(`${collection}.(opacité non publiée)`) };
}

/** `$value` porte l'alpha final : la couleur brute retrouve son alpha d'origine (divisé par l'opacité résolue), pour que l'opacité ne s'applique pas deux fois. */
function sansLOpacite(couleur: unknown, fraction: unknown): unknown {
  if (typeof fraction !== 'number' || !(fraction > 0) || !OBJET(couleur) || typeof couleur.a !== 'number') return couleur;
  return { ...couleur, a: Math.min(1, couleur.a / fraction) };
}

/** Un nom de dossier de la sélection, écrit avec `/` ou `.` : le chemin d'un fichier de tokens se sépare par des points. */
const enChemin = (dossier: string): string => dossier.split('/').join('.');

/** Ce que `com.ucm.selection` écarte ; `undefined` quand elle est absente, illisible ou n'écarte rien. */
function exclusionsDe(selection: unknown): ExclusionsDeLExport | undefined {
  if (!OBJET(selection)) return undefined;
  const exclusions: ExclusionsDeLExport = { collections: [], dossiers: [], modes: {} };
  const chaines = (liste: unknown): string[] => (Array.isArray(liste) ? liste.filter((nom): nom is string => typeof nom === 'string' && nom !== '') : []);
  for (const liste of [selection.collections, selection.libraries]) {
    for (const entree of Array.isArray(liste) ? liste : []) {
      if (!OBJET(entree) || typeof entree.prefixe !== 'string' || entree.prefixe === '') continue;
      if (entree.exportee === false) { exclusions.collections.push(entree.prefixe); continue; }
      exclusions.dossiers.push(...chaines(entree.dossiers).map((dossier) => `${entree.prefixe}.${enChemin(dossier)}`));
      const modes = chaines(entree.modes);
      if (modes.length > 0) exclusions.modes[entree.prefixe] = modes;
    }
  }
  const vide = exclusions.collections.length === 0 && exclusions.dossiers.length === 0 && Object.keys(exclusions.modes).length === 0;
  return vide ? undefined : exclusions;
}

export function catalogueDepuisTokens(tokens: unknown, architecture: 'ucm' | 'libre' = 'ucm'): ConversionDeTokens {
  if (!OBJET(tokens)) throw new Error('Le fichier de tokens n\'est pas un objet.');
  const extensions = OBJET(tokens.$extensions) ? tokens.$extensions : {};
  const axes = OBJET(extensions[EXTENSION_AXES_TOKENS]) ? extensions[EXTENSION_AXES_TOKENS] as Record<string, unknown> : {};
  const modesDeAxe = (axe: string): string[] | undefined => {
    const declaration = axes[axe];
    return OBJET(declaration) && Array.isArray(declaration.modes) ? declaration.modes.filter((mode): mode is string => typeof mode === 'string') : undefined;
  };

  /** Le mode que porte `$value` : le défaut déclaré, sinon le premier mode de l'axe. */
  const defautDeAxe = (axe: string): string | undefined => {
    const declaration = axes[axe];
    return OBJET(declaration) && typeof declaration.default === 'string' ? declaration.default : modesDeAxe(axe)?.[0];
  };

  const { feuilles, racines: premiersSegments, aLaRacine } = collecter(tokens);
  /** L'axe déclaré, avec ses modes, que la feuille nomme. */
  const axeDeLaFeuille = ({ brut }: Feuille): string | undefined => {
    const axe = OBJET(brut.$extensions) ? brut.$extensions[EXTENSION_AXE_TOKENS] : undefined;
    return typeof axe === 'string' && (modesDeAxe(axe)?.length ?? 0) > 0 ? axe : undefined;
  };
  /** L'axe d'un premier segment : celui qui porte son nom, sinon l'unique axe que ses feuilles nomment. */
  const axeDuSegment = new Map<string, string | undefined>();
  for (const segment of premiersSegments) {
    const nommes = new Set(feuilles.filter((f) => f.collection === segment).flatMap((f) => axeDeLaFeuille(f) ?? []));
    axeDuSegment.set(segment, (modesDeAxe(segment)?.length ?? 0) > 0 ? segment : nommes.size === 1 ? [...nommes][0] : undefined);
  }
  for (const feuille of feuilles) {
    const axe = axeDeLaFeuille(feuille);
    if (axe === undefined || axe === axeDuSegment.get(feuille.collection)) continue;
    const complet = [feuille.collection, ...feuille.chemin];
    const segments = axe.split('.');
    if (segments.length >= complet.length || segments.some((segment, rang) => segment !== complet[rang])) continue;
    feuille.collection = axe;
    feuille.chemin = complet.slice(segments.length);
    axeDuSegment.set(axe, axe);
  }
  // Un premier segment dont chaque feuille est passée à la collection de son axe n'est plus une collection.
  const racines = [...premiersSegments, ...[...axeDuSegment.keys()].filter((cle) => !premiersSegments.includes(cle))]
    .filter((cle) => !premiersSegments.includes(cle) || !feuilles.some((f) => f.collection.startsWith(`${cle}.`)) || feuilles.some((f) => f.collection === cle));
  /** La valeur, ou celle du token de premier niveau que l'alias vise. Une boucle entre ces tokens garde l'alias, qui reste non résolu. */
  const sansAliasDePremierNiveau = (valeur: unknown): unknown => {
    const suivis = new Set<string>();
    let courante = valeur;
    for (;;) {
      const cible = cheminDeReference(courante);
      if (cible === null || !aLaRacine.has(cible)) return courante;
      if (suivis.has(cible)) return valeur;
      suivis.add(cible);
      courante = aLaRacine.get(cible);
    }
  };
  const bilan: BilanDeConversion = {
    collections: racines.length, variables: 0, variablesParType: {}, jetonsSautes: 0, jetonsSautesParType: {}, valeursSautees: 0,
    aliasTotal: 0, aliasResolus: 0, aliasNonResolus: 0, aliasVersJetonSaute: 0, modesHorsAxe: 0, collectionsAvecAxes: 0,
  };

  // Les modes de chaque collection : ceux de son axe (`axeDuSegment`), sinon le mode de base.
  const modesParCollection = new Map<string, string[]>();
  const defautParCollection = new Map<string, string | undefined>();
  for (const racine of racines) {
    const axe = axeDuSegment.get(racine);
    modesParCollection.set(racine, axe === undefined ? [MODE_DE_BASE] : modesDeAxe(axe)!);
    defautParCollection.set(racine, axe === undefined ? MODE_DE_BASE : defautDeAxe(axe));
  }
  bilan.collectionsAvecAxes = [...modesParCollection.values()].filter((modes) => !(modes.length === 1 && modes[0] === MODE_DE_BASE)).length;

  // Les chemins complets des feuilles portées et des feuilles sautées.
  const cleParChemin = new Map<string, string>();
  const sautes = new Set<string>();
  const portees: (Feuille & { nom: string; cle: string; type: VariableDuCatalogue['type']; typeDtcg: string })[] = [];
  for (const feuille of feuilles) {
    const complet = [feuille.collection, ...feuille.chemin].join('.');
    const portee = feuille.type === undefined ? undefined : TYPES_PORTES[feuille.type];
    if (!portee) {
      bilan.jetonsSautes += 1;
      const type = feuille.type ?? '(sans type)';
      bilan.jetonsSautesParType[type] = (bilan.jetonsSautesParType[type] ?? 0) + 1;
      sautes.add(complet);
      continue;
    }
    const nom = feuille.chemin.join('/');
    const cle = `${feuille.collection}|${nom}`;
    cleParChemin.set(complet, cle);
    portees.push({ ...feuille, nom, cle, type: portee, typeDtcg: feuille.type! });
    bilan.variables += 1;
    bilan.variablesParType[portee] = (bilan.variablesParType[portee] ?? 0) + 1;
  }

  // La clé que vise un alias ; une cible absente garde la clé que son chemin donnerait, pour que les contrôles la voient.
  const aliasVers = (cible: string): string => {
    bilan.aliasTotal += 1;
    const cle = cleParChemin.get(cible);
    if (cle) { bilan.aliasResolus += 1; return cle; }
    bilan.aliasNonResolus += 1;
    if (sautes.has(cible)) bilan.aliasVersJetonSaute += 1;
    const segments = cible.split('.');
    const longueur = Math.max(1, ...racines.filter((cle) => cible.startsWith(`${cle}.`)).map((cle) => cle.split('.').length));
    const racine = segments.slice(0, longueur).join('.');
    const reste = segments.slice(longueur);
    return `${racine}|${reste.join('/')}`;
  };

  const variables: VariableDuCatalogue[] = portees.map((feuille) => {
    const modes = modesParCollection.get(feuille.collection)!;
    const parDefaut = defautParCollection.get(feuille.collection);
    // Le mode `base` d'une collection sans axe est synthétique : il lit `$value`, même si un mode Figma de la feuille se nomme `base`.
    const sansAxe = axeDuSegment.get(feuille.collection) === undefined;
    const parMode = OBJET(feuille.brut.$extensions) && OBJET(feuille.brut.$extensions[EXTENSION_MODES_TOKENS])
      ? feuille.brut.$extensions[EXTENSION_MODES_TOKENS] as Record<string, unknown> : {};
    bilan.modesHorsAxe += Object.keys(parMode).filter((mode) => !modes.includes(mode)).length;
    const typeDtcg = feuille.typeDtcg;
    // Une `Map`, puis des propriétés propres : un mode nommé `__proto__` est un mode comme un autre.
    const valeurs = new Map<string, ValeurDeMode>();
    const composees = OBJET(feuille.brut.$extensions) && OBJET(feuille.brut.$extensions[EXTENSION_ALIAS_OPACITE_TOKENS])
      ? feuille.brut.$extensions[EXTENSION_ALIAS_OPACITE_TOKENS] as Record<string, unknown> : {};
    // Une collection sans axe lit son unique mode sous `base`, alors que l'extension le nomme par son nom Figma.
    // Une feuille qui porte plusieurs modes sans axe (axe écarté) lit `$value` sans entrée, comme `entreeAliasOpacite`.
    const uniqueComposee = modes.length === 1 && modes[0] === MODE_DE_BASE && Object.keys(composees).length === 1 && Object.keys(parMode).length <= 1 ? Object.values(composees)[0] : undefined;
    for (const mode of modes) {
      // `$value` est la valeur du mode par défaut. Un autre mode absent d'une feuille à modes n'a pas de valeur, comme pour `valeurDansLeContexte`.
      if (!porte(parMode, mode) && mode !== parDefaut && Object.keys(parMode).length > 0) {
        bilan.valeursSautees += 1;
        valeurs.set(mode, { valeur: null });
        continue;
      }
      const brut = sansAliasDePremierNiveau(!sansAxe && porte(parMode, mode) ? parMode[mode] : feuille.brut.$value);
      const composee = !sansAxe && porte(composees, mode) ? composees[mode] : uniqueComposee;
      if (OBJET(composee)) {
        const reference = composee.reference === undefined ? undefined : cheminDeReference(composee.reference);
        // `reference: null` : la couleur visée n'est pas publiée, `$value` est `null`.
        const couleur = litteral(typeDtcg, brut);
        const opacite = reference === null ? undefined : opaciteDe(composee, aliasVers, feuille.collection);
        if (reference === null) { valeurs.set(mode, { valeur: couleur === SAUTEE ? null : couleur }); continue; }
        if (reference !== undefined) { valeurs.set(mode, { alias: aliasVers(reference), opacite: opacite! }); continue; }
        if (couleur === SAUTEE) { bilan.valeursSautees += 1; valeurs.set(mode, { valeur: null }); continue; }
        valeurs.set(mode, { valeur: sansLOpacite(couleur, composee.opacity), opacite: opacite! });
        continue;
      }
      const cible = cheminDeReference(brut);
      if (cible !== null) { valeurs.set(mode, { alias: aliasVers(cible) }); continue; }
      const valeur = litteral(typeDtcg, brut);
      if (valeur === SAUTEE) { bilan.valeursSautees += 1; valeurs.set(mode, { valeur: null }); } else valeurs.set(mode, { valeur });
    }
    const scopes = OBJET(feuille.brut.$extensions) ? feuille.brut.$extensions['com.figma.scopes'] : undefined;
    return {
      cle: feuille.cle, nom: feuille.nom, collection: feuille.collection, type: feuille.type, etat: 'presente' as const, valeurs: Object.fromEntries(valeurs),
      ...(Array.isArray(scopes) ? { scopes: scopes.filter((scope): scope is string => typeof scope === 'string') } : {}),
    };
  });

  const collections: CollectionDuCatalogue[] = collectionsDeReference(
    racines.map((racine) => ({
      cle: racine, nom: racine, etat: 'lue' as const, modes: modesParCollection.get(racine)!.map((mode) => ({ id: mode, nom: mode })),
    })),
    architecture,
  );
  const exclusions = exclusionsDe(extensions[EXTENSION_SELECTION_TOKENS]);
  const format = etatDuFormatDeTokens(tokens);
  const versionDuFormatDeTokens = format.etat === 'courante' || format.etat === 'ancienne' ? format.version : undefined;
  return { catalogue: { version: 1, library: null, collections, variables, ...(versionDuFormatDeTokens !== undefined ? { versionDuFormatDeTokens } : {}), ...(exclusions ? { exclusions } : {}) }, bilan };
}
