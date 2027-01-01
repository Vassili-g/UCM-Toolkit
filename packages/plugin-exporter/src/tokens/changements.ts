/** Aplati compact des publications de tokens et comparaison de leurs feuilles, sans lecture de Figma. */
import {
  axeDesExtensions, EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS, EXTENSION_STYLE_FIGMA, EXTENSION_SURCHARGES_TOKENS, MODE_DE_BASE, valeurDuToken,
  type DocumentDeTokens, type SelectionDeTokens, type TokenDeDocument,
} from '@ucm-kit/core/format';
import { axesDeTokens, cheminDeReference, indexerTokensDtcg, valeurDansLeContexte } from '@ucm-kit/core/lecteurs/navigateur';
import { hexaDeFigma } from '@ucm-kit/core/emplois';
import { p3VersRgb8 } from 'ucm-couleur';
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';

/** Clés rangées sur le poste : chemin, identifiant, type, valeurs, opacité, description, surcharges, hexadécimaux, lecture des valeurs. */
export interface FeuilleAplatie {
  p: string;
  i?: string;
  t: TokenDeDocument['$type'];
  v: Record<string, string>;
  o?: string;
  d?: string;
  e?: string;
  h?: Record<string, string>;
  /**
   * Ce que la liste des changements écrit à la place de la valeur, par mode : `@chemin` pour un alias, `@@` pour un texte qui commence par « @ », le nombre ou le mot pour
   * une valeur simple. Absent d'un aplati rangé avant 6.2 et pour une valeur composée ; aucune comparaison ne le lit.
   */
  a?: Record<string, string>;
  /** Champs composés par mode. Absent des aplatis rangés avant P47 3.9. */
  c?: Record<string, Record<string, { v: string; a?: string; h?: string }>>;
  /**
   * Les réglages d'un style que `$value` ne porte pas (`com.ucm.figmaStyle` : casse, retrait…), sans mode. Vide pour un style sans
   * réglage, absent d'un aplati rangé avant ce champ : la comparaison ignore alors les réglages.
   */
  r?: NonNullable<FeuilleAplatie['c']>[string];
  /** Les surcharges de chaque collection étendue, par mode : empreinte et lecture. Absent d'un aplati rangé avant ce champ, où `e` les compare seul. */
  x?: Record<string, Record<string, { v: string } & LectureDeValeur>>;
  /** Par collection étendue et par mode, la pastille d'un alias que l'extension résout autrement que la collection : une surcharge de sa cible. Absent d'un aplati rangé avant ce champ, où la pastille de la collection sert. */
  y?: Record<string, Record<string, string>>;
}

/** Une valeur telle que la bande l'écrit : `a` et `h` d'une feuille, pour un seul mode. */
export interface LectureDeValeur { a?: string; h?: string }

/** Les feuilles et la sélection du document ; aucune valeur brute n'est conservée. */
export interface TokensAplatis {
  f: FeuilleAplatie[];
  s?: SelectionDeTokens;
  /** Les modes de chaque collection, celui par défaut en tête. Absent d'un aplati rangé avant ce champ : la comparaison l'ignore alors. */
  m?: Record<string, string[]>;
  /** Par collection, la parente de chaque collection étendue, `base` pour la collection elle-même. Absent d'un aplati rangé avant ce champ. */
  n?: Record<string, Record<string, string>>;
}

/** Une entrée exploitable par la liste des changements, sans texte destiné au designer. */
export interface ChangementDeToken {
  /**
   * `mode-par-defaut` porte la collection dans `prefixe` et les deux modes dans `defauts`. `collection-parente` porte la collection
   * étendue dans `extension` et ses deux parentes dans `defauts` ; une parente absente dit une collection étendue ajoutée ou retirée.
   */
  nature: 'modifiee' | 'renommee' | 'nouvelle' | 'retiree' | 'collection-exclue' | 'mode-par-defaut' | 'collection-parente';
  defauts?: { avant?: string; apres?: string };
  /** La collection étendue dont la surcharge change dans `mode` ; `lectures` donne ce qu'elle rend, valeur héritée comprise. */
  extension?: string;
  lectures?: { avant: LectureDeValeur; apres: LectureDeValeur };
  avant?: FeuilleAplatie;
  apres?: FeuilleAplatie;
  modifiee?: boolean;
  mode?: string;
  prefixe?: string;
  nombre?: number;
  champ?: string;
}

// Les objets deviennent des entrées triées et marquées : leur ordre ne change pas l'empreinte, ni leur forme avec celle d'un tableau.
function formeStable(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return ['tableau', valeur.map(formeStable)];
  if (valeur !== null && typeof valeur === 'object') {
    const objet = valeur as Record<string, unknown>;
    return ['objet', Object.keys(objet).sort().map((cle) => [cle, formeStable(objet[cle])])];
  }
  return valeur;
}

function empreinte(valeur: unknown): string {
  return empreinteDuTexte(JSON.stringify(formeStable(valeur)));
}

function valeursDe(feuille: TokenDeDocument): Record<string, TokenDeDocument['$value']> {
  const modes = feuille.$extensions?.[EXTENSION_MODES_TOKENS];
  return modes && Object.keys(modes).length > 0 ? modes : { '': feuille.$value };
}

function hexadecimal(document: DocumentDeTokens, valeur: unknown, contexte: Record<string, string>): string | undefined {
  const visites = new Set<string>();
  let reference = cheminDeReference(valeur);
  while (reference !== null) {
    if (visites.has(reference)) return undefined;
    visites.add(reference);
    valeur = valeurDansLeContexte(document, reference, contexte);
    reference = cheminDeReference(valeur);
  }
  const couleur = valeurDuToken('color', valeur);
  if ('refus' in couleur) return undefined;
  // Une pastille CSS en hexadécimal est du sRGB : les canaux Display P3 passent par la conversion de Palettes.
  const [r, g, b] = couleur.valeur.colorSpace === 'display-p3'
    ? p3VersRgb8(couleur.valeur.components).couleur.map((canal) => canal / 255)
    : couleur.valeur.components;
  const hexa = hexaDeFigma({ r, g, b, a: couleur.valeur.alpha }, { alpha: true });
  return hexa.length === 7 ? `${hexa}FF` : hexa;
}

/** La valeur d'un token comme la liste la lit, entière : un alias en `@chemin`, un nombre, un mot, une dimension sans `px` ; `undefined` sinon. Coupée, deux valeurs longues qui commencent pareil se liraient de la même façon. */
function lectureDeLaValeur(valeur: unknown): string | undefined {
  const reference = cheminDeReference(valeur);
  if (reference !== null) return `@${reference}`;
  // Un texte qui commence par « @ » double ce signe : la bande le lirait sinon comme un alias.
  if (typeof valeur === 'string' && valeur.startsWith('@')) return `@${valeur}`;
  if (typeof valeur === 'number' || typeof valeur === 'boolean' || typeof valeur === 'string') return String(valeur);
  if (valeur !== null && typeof valeur === 'object' && 'value' in valeur && 'unit' in valeur) {
    const { value, unit } = valeur as { value: unknown; unit: unknown };
    if (typeof value === 'number' && typeof unit === 'string') return unit === 'px' ? String(value) : `${value}${unit}`;
  }
  return undefined;
}

function champsDuCompose(valeur: unknown): NonNullable<FeuilleAplatie['c']>[string] {
  const champs: NonNullable<FeuilleAplatie['c']>[string] = {};
  const objets = Array.isArray(valeur) ? valeur.map((objet, rang) => [String(rang), objet] as const) : [['', valeur] as const];
  for (const [prefixe, objet] of objets) {
    if (objet === null || typeof objet !== 'object') continue;
    for (const [nom, contenu] of Object.entries(objet)) {
      const chemin = prefixe === '' ? nom : `${prefixe}.${nom}`;
      const dimension = contenu !== null && typeof contenu === 'object' && 'unit' in contenu && 'value' in contenu;
      const reference = cheminDeReference(contenu);
      const a = reference !== null ? `@${reference}` : dimension ? `${contenu.value} ${contenu.unit}` : lectureDeLaValeur(contenu);
      const h = hexadecimal({}, contenu, {});
      champs[chemin] = { v: empreinte(contenu), ...(a === undefined ? {} : { a }), ...(h === undefined ? {} : { h }) };
    }
  }
  return champs;
}

const propre = <T>(objet: Readonly<Record<string, T>> | undefined, cle: string): T | undefined => (
  objet !== undefined && Object.prototype.hasOwnProperty.call(objet, cle) ? objet[cle] : undefined);

/** Le contexte de couleur d'un mode : chaque axe qui le déclare le lit, comme le fait la garde ; un alias vers une autre collection suit ainsi le même mode. */
const contexteDuMode = (axes: ReturnType<typeof axesDeTokens>['axes'], mode: string): Record<string, string> =>
  Object.fromEntries(axes.filter((axe) => axe.modes.includes(mode)).map((axe) => [axe.nom, mode]));

/** Les surcharges d'une feuille par collection étendue et par mode ; une couleur se résout dans l'extension qui la porte. */
function surchargesDe(document: DocumentDeTokens, axes: ReturnType<typeof axesDeTokens>['axes'], feuille: TokenDeDocument): FeuilleAplatie['x'] {
  const axe = feuille.$extensions?.[EXTENSION_AXE_TOKENS];
  const surcharges = Object.entries(feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS] ?? {});
  return Object.fromEntries(surcharges.map(([extension, parMode]) => [extension, Object.fromEntries(Object.entries(parMode).map(([mode, valeur]) => {
    const couleur = feuille.$type === 'color';
    const a = couleur && cheminDeReference(valeur) === null ? undefined : lectureDeLaValeur(valeur);
    const h = couleur ? hexadecimal(document, valeur, axe === undefined ? {} : { ...contexteDuMode(axes, mode), [axeDesExtensions(axe)]: extension }) : undefined;
    return [mode, { v: empreinte(valeur), ...lecture(a, h) }];
  }))]));
}

/** Les pastilles d'un alias de couleur lues dans chaque collection étendue, seulement là où elles diffèrent de celle de la collection. */
function valeursHeriteesDesExtensions(document: DocumentDeTokens, axes: ReturnType<typeof axesDeTokens>['axes'], feuille: TokenDeDocument,
  valeurs: Record<string, TokenDeDocument['$value']>, h: Record<string, string>): FeuilleAplatie['y'] {
  const axe = feuille.$extensions?.[EXTENSION_AXE_TOKENS];
  const extensions = Object.keys(axes.find((a) => a.nom === axe)?.extensions ?? {});
  const resultat: NonNullable<FeuilleAplatie['y']> = {};
  for (const extension of extensions) {
    for (const [mode, valeur] of Object.entries(valeurs)) {
      if (cheminDeReference(valeur) === null) continue;
      const hexa = hexadecimal(document, valeur, { ...contexteDuMode(axes, mode), [axeDesExtensions(axe!)]: extension });
      if (hexa === undefined || hexa === propre(h, mode)) continue;
      // Clés propres : une extension « constructor » ou un mode « __proto__ » ne touche pas le prototype.
      let parMode = propre(resultat, extension);
      if (parMode === undefined) {
        parMode = {};
        Object.defineProperty(resultat, extension, { value: parMode, enumerable: true, writable: true, configurable: true });
      }
      Object.defineProperty(parMode, mode, { value: hexa, enumerable: true, writable: true, configurable: true });
    }
  }
  return Object.keys(resultat).length === 0 ? undefined : resultat;
}

/** Aplatit un document publié ; les empreintes lisent les références brutes et les pastilles seules les résolvent. */
export function aplatirLesTokens(document: DocumentDeTokens): TokensAplatis {
  const axes = axesDeTokens(document).axes;
  const f: FeuilleAplatie[] = [];
  for (const [p, contenu] of indexerTokensDtcg(document)) {
    const feuille = contenu as TokenDeDocument & { $description?: string };
    const extensions = feuille.$extensions;
    const valeurs = valeursDe(feuille);
    const h: Record<string, string> = {};
    const a: Record<string, string> = {};
    const compose = ['typography', 'shadow', 'gradient'].includes(feuille.$type);
    for (const [mode, valeur] of Object.entries(valeurs)) {
      // Une couleur écrite en dur se lit par sa pastille : seul son alias a un nom à dire.
      const lecture = feuille.$type === 'color' && cheminDeReference(valeur) === null ? undefined : lectureDeLaValeur(valeur);
      // Une clé propre même pour un mode nommé « __proto__ ».
      if (lecture !== undefined) Object.defineProperty(a, mode, { value: lecture, enumerable: true, writable: true, configurable: true });
    }
    if (feuille.$type === 'color') {
      for (const [mode, valeur] of Object.entries(valeurs)) {
        const hexa = hexadecimal(document, valeur, contexteDuMode(axes, mode));
        if (hexa !== undefined) Object.defineProperty(h, mode, { value: hexa, enumerable: true, writable: true, configurable: true });
      }
    }
    const heritees = feuille.$type === 'color' ? valeursHeriteesDesExtensions(document, axes, feuille, valeurs, h) : undefined;
    f.push({
      p, t: feuille.$type,
      ...(extensions?.[EXTENSION_ID_TOKENS] === undefined ? {} : { i: extensions[EXTENSION_ID_TOKENS] }),
      v: Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [mode, empreinte(valeur)])),
      ...(extensions?.[EXTENSION_ALIAS_OPACITE_TOKENS] === undefined ? {} : { o: empreinte(extensions[EXTENSION_ALIAS_OPACITE_TOKENS]) }),
      ...(feuille.$description === undefined ? {} : { d: empreinte(feuille.$description) }),
      ...(extensions?.[EXTENSION_SURCHARGES_TOKENS] === undefined ? {} : { e: empreinte(extensions[EXTENSION_SURCHARGES_TOKENS]), x: surchargesDe(document, axes, feuille) }),
      ...(Object.keys(h).length === 0 ? {} : { h }),
      ...(heritees === undefined ? {} : { y: heritees }),
      ...(Object.keys(a).length === 0 ? {} : { a }),
      ...(compose ? { c: Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [mode, champsDuCompose(valeur)])), r: champsDuCompose(extensions?.[EXTENSION_STYLE_FIGMA] ?? {}) } : {}),
    });
  }
  const selection = document.$extensions?.[EXTENSION_SELECTION_TOKENS];
  const m = Object.fromEntries(axes.map(({ nom, defaut, modes }) => [nom, [defaut, ...modes.filter((mode) => mode !== defaut)]]));
  const n = Object.fromEntries(axes.map(({ nom, extensions }) => [nom, Object.fromEntries(Object.entries(extensions ?? {}).map(([extension, { parent }]) => [extension, parent]))] as const)
    .filter(([, parentes]) => Object.keys(parentes).length > 0));
  return { f, ...(axes.length === 0 ? {} : { m, n }), ...(selection === undefined ? {} : { s: JSON.parse(JSON.stringify(selection)) as SelectionDeTokens }) };
}

/** Les réglages de style qui diffèrent, ou aucun quand l'un des deux aplatis ne les a pas rangés. */
function reglagesChanges({ r: avant }: FeuilleAplatie, { r: apres }: FeuilleAplatie): string[] {
  if (!avant || !apres) return [];
  return [...new Set([...Object.keys(avant), ...Object.keys(apres)])].filter((champ) => avant[champ]?.v !== apres[champ]?.v);
}

/** Le mode par défaut de la collection qui porte la feuille ; `undefined` sans mode déclaré. */
function modeParDefautDe({ m }: TokensAplatis, { p }: FeuilleAplatie): string | undefined {
  const prefixe = Object.keys(m ?? {}).filter((nom) => p.startsWith(`${nom}.`)).sort((a, b) => b.length - a.length)[0];
  return prefixe === undefined ? undefined : m![prefixe][0];
}

/**
 * Une collection à un seul mode range ses valeurs sans nom de mode. Face à la même collection à plusieurs modes, cette valeur est celle du
 * mode par défaut : elle prend son nom, et seuls les modes ajoutés ou retirés restent sans vis-à-vis.
 */
function nommerLeModeUnique(feuille: FeuilleAplatie, autre: FeuilleAplatie, document: TokensAplatis): FeuilleAplatie {
  const defaut = modeParDefautDe(document, autre);
  if (defaut === undefined || !Object.keys(feuille.v).every((mode) => mode === '') || Object.prototype.hasOwnProperty.call(autre.v, '')) return feuille;
  const nommer = <T>(parMode: Record<string, T> | undefined) => (parMode && '' in parMode ? { [defaut]: parMode[''] } : parMode);
  const { h, a, c } = feuille;
  return { ...feuille, v: nommer(feuille.v)!, ...(h ? { h: nommer(h) } : {}), ...(a ? { a: nommer(a) } : {}), ...(c ? { c: nommer(c) } : {}) };
}

const modesChanges = (avant: FeuilleAplatie, apres: FeuilleAplatie): string[] =>
  [...new Set([...Object.keys(avant.v), ...Object.keys(apres.v)])].filter((mode) => avant.v[mode] !== apres.v[mode]);

/** Les modes à montrer un par un : ceux qui changent, dès que l'un d'eux est ajouté, retiré ou renommé. Vide quand les deux côtés ont les mêmes modes. */
function modesSansVisAVis(avant: FeuilleAplatie, apres: FeuilleAplatie): string[] {
  const modes = modesChanges(avant, apres);
  return modes.some((mode) => propre(avant.v, mode) === undefined || propre(apres.v, mode) === undefined) ? modes.filter((mode) => mode !== '') : [];
}

function ecarts(avant: FeuilleAplatie, apres: FeuilleAplatie): { modifiee: boolean; mode?: string } {
  const modes = modesChanges(avant, apres);
  const autres = avant.t !== apres.t || avant.o !== apres.o || avant.d !== apres.d || avant.e !== apres.e
    || reglagesChanges(avant, apres).length > 0;
  return {
    modifiee: autres || modes.length > 0,
    ...(!autres && modes.length === 1 && modes[0] !== '' ? { mode: modes[0] } : {}),
  };
}

/** Une lecture sans clé vide : le Worker la rend par JSON, qui retirerait une clé `undefined`. */
const lecture = (a: string | undefined, h: string | undefined): LectureDeValeur => ({ ...(a === undefined ? {} : { a }), ...(h === undefined ? {} : { h }) });

/**
 * Ce qu'une collection étendue rend pour un mode : sa surcharge, sinon celle de sa parente la plus proche, sinon la valeur de la collection.
 * Un alias hérité d'une parente se résout dans l'extension lue, pas dans la parente qui l'a écrit : sa cible se relit ici, avec `vus` contre un cycle.
 */
function lectureDansLExtension(tokens: TokensAplatis, feuille: FeuilleAplatie, extension: string, mode: string, vus: ReadonlySet<string> = new Set()): LectureDeValeur {
  const { n } = tokens;
  const axe = Object.keys(n ?? {}).filter((nom) => feuille.p.startsWith(`${nom}.`)).sort((a, b) => b.length - a.length)[0];
  const parentes = axe === undefined ? undefined : n![axe];
  const vues = new Set<string>();
  for (let courante: string | undefined = extension; courante !== undefined && courante !== MODE_DE_BASE && !vues.has(courante); courante = propre(parentes, courante)) {
    vues.add(courante);
    const surcharge = propre(propre(feuille.x, courante), mode);
    if (surcharge) {
      const cible = courante !== extension && surcharge.a?.startsWith('@') && !surcharge.a.startsWith('@@') && !vus.has(feuille.p)
        ? tokens.f.find(({ p }) => p === surcharge.a!.slice(1)) : undefined;
      return cible ? lecture(surcharge.a, lectureDansLExtension(tokens, cible, extension, mode, new Set([...vus, feuille.p])).h) : lecture(surcharge.a, surcharge.h);
    }
  }
  return lecture(propre(feuille.a, mode), propre(propre(feuille.y, extension), mode) ?? propre(feuille.h, mode));
}

/** Une ligne par surcharge ajoutée, changée ou retirée ; aucune quand l'un des deux aplatis ne porte que l'empreinte `e`. */
function lignesDesSurcharges(ancien: TokensAplatis, nouveau: TokensAplatis, avant: FeuilleAplatie, apres: FeuilleAplatie): ChangementDeToken[] {
  if (avant.e === apres.e || [avant, apres].some(({ e, x }) => e !== undefined && x === undefined)) return [];
  const lignes: ChangementDeToken[] = [];
  for (const extension of new Set([...Object.keys(avant.x ?? {}), ...Object.keys(apres.x ?? {})])) {
    const [a, n] = [propre(avant.x, extension) ?? {}, propre(apres.x, extension) ?? {}];
    for (const mode of new Set([...Object.keys(a), ...Object.keys(n)])) {
      if (propre(a, mode)?.v === propre(n, mode)?.v) continue;
      lignes.push({ nature: 'modifiee', avant, apres, modifiee: true, extension, mode,
        lectures: { avant: lectureDansLExtension(ancien, avant, extension, mode), apres: lectureDansLExtension(nouveau, apres, extension, mode) } });
    }
  }
  return lignes;
}

/**
 * Les collections étendues ajoutées, retirées ou rattachées à une autre parente : leurs valeurs héritées changent sans qu'aucune feuille ne change.
 *
 * Un aplati sans axe n'écrit ni `m` ni `n` : il n'a aucune extension, et ses collections se lisent par le chemin de leurs feuilles.
 * Un aplati rangé avant `n` porte `m` sans `n` : il ne dit rien des parentes.
 */
function changementsDesParentes(ancien: TokensAplatis, nouveau: TokensAplatis): ChangementDeToken[] {
  const sansAxe = ({ m, n }: TokensAplatis): boolean => !m && !n;
  if ([ancien, nouveau].some((aplati) => !aplati.n && !sansAxe(aplati))) return [];
  const [parentesAvant, parentesApres] = [ancien.n ?? {}, nouveau.n ?? {}];
  const existe = (aplati: TokensAplatis, prefixe: string): boolean => propre(aplati.m, prefixe) !== undefined
    || (sansAxe(aplati) && aplati.f.some(({ p }) => p.startsWith(`${prefixe}.`)));
  return [...new Set([...Object.keys(parentesAvant), ...Object.keys(parentesApres)])].flatMap((prefixe) => {
    // Une collection absente d'un côté se dit déjà par ses variables.
    if (!existe(ancien, prefixe) || !existe(nouveau, prefixe)) return [];
    const [a, n] = [propre(parentesAvant, prefixe), propre(parentesApres, prefixe)];
    return [...new Set([...Object.keys(a ?? {}), ...Object.keys(n ?? {})])].flatMap((extension): ChangementDeToken[] => {
      const [avant, apres] = [propre(a, extension), propre(n, extension)];
      return avant === apres ? [] : [{ nature: 'collection-parente', prefixe, extension, defauts: { ...(avant === undefined ? {} : { avant }), ...(apres === undefined ? {} : { apres }) } }];
    });
  });
}

/** Apparie par identifiant, puis par chemin pour les anciennes feuilles sans identifiant ; regroupe les collections exclues. */
export function comparerLesTokens(ancien: TokensAplatis, nouveau: TokensAplatis): ChangementDeToken[] {
  const parId = new Map(ancien.f.filter((feuille) => feuille.i !== undefined).map((feuille) => [feuille.i!, feuille]));
  const sansId = new Map(ancien.f.filter((feuille) => feuille.i === undefined).map((feuille) => [feuille.p, feuille]));
  const restantes = new Set(ancien.f);
  const changements: ChangementDeToken[] = [];
  for (const publiee of nouveau.f) {
    const connue = (publiee.i === undefined ? undefined : parId.get(publiee.i)) ?? sansId.get(publiee.p);
    if (connue === undefined || !restantes.has(connue)) {
      changements.push({ nature: 'nouvelle', apres: publiee });
      continue;
    }
    restantes.delete(connue);
    const avant = nommerLeModeUnique(connue, publiee, nouveau);
    const apres = nommerLeModeUnique(publiee, connue, ancien);
    const changement = ecarts(avant, apres);
    const parMode = modesSansVisAVis(avant, apres);
    if (avant.p !== apres.p) {
      // Un mode ajouté, retiré ou renommé donne une ligne par mode changé, renommage compris.
      changements.push(...(parMode.length > 0 ? parMode : [undefined]).map((mode): ChangementDeToken => ({ nature: 'renommee', avant, apres, ...changement, ...(mode === undefined ? {} : { mode }) })));
      changements.push(...lignesDesSurcharges(ancien, nouveau, avant, apres));
    }
    else if (changement.modifiee) {
      const lignes: ChangementDeToken[] = [];
      if (avant.c && apres.c) {
        for (const mode of new Set([...Object.keys(avant.c), ...Object.keys(apres.c)])) {
          const a = avant.c[mode] ?? {};
          const n = apres.c[mode] ?? {};
          for (const champ of new Set([...Object.keys(a), ...Object.keys(n)])) {
            if (a[champ]?.v !== n[champ]?.v) lignes.push({ nature: 'modifiee', avant, apres, champ, ...(mode === '' ? {} : { mode }) });
          }
        }
      }
      // `$value` et les réglages portent tous deux l'interligne et l'espacement des lettres : une ligne suffit.
      for (const champ of reglagesChanges(avant, apres)) {
        if (lignes.some((ligne) => ligne.champ === champ)) continue;
        // `$value` ne change pas (même rapport) : la ligne montre le réglage qui change, à défaut la valeur qu'il remplace.
        const lu = (feuille: FeuilleAplatie) => {
          const lue = feuille.r?.[champ] ?? feuille.c?.['']?.[champ];
          return lecture(lue?.a, lue?.h);
        };
        lignes.push({ nature: 'modifiee', avant, apres, champ, lectures: { avant: lu(avant), apres: lu(apres) } });
      }
      const surcharges = lignesDesSurcharges(ancien, nouveau, avant, apres);
      // Les surcharges ont leurs lignes : la ligne de la variable ne reste que si autre chose change.
      const horsSurcharges = surcharges.length ? ecarts({ ...avant, e: undefined }, { ...apres, e: undefined }) : changement;
      if (lignes.length) changements.push(...lignes);
      else if (parMode.length > 0) changements.push(...parMode.map((mode): ChangementDeToken => ({ nature: 'modifiee', avant, apres, modifiee: true, mode })));
      else if (horsSurcharges.modifiee) changements.push({ nature: 'modifiee', avant, apres, ...horsSurcharges });
      changements.push(...surcharges);
    }
  }
  const selection = nouveau.s;
  // Le préfixe le plus long l'emporte parmi toutes les entrées, cochées ou non, comme pour la garde et les groupes de la liste.
  const entrees = selection ? [...selection.collections, ...selection.libraries].sort((a, b) => b.prefixe.length - a.prefixe.length) : [];
  const nombres = new Map<string, number>();
  for (const avant of restantes) {
    const entree = entrees.find(({ prefixe }) => avant.p.startsWith(`${prefixe}.`));
    const prefixe = entree?.prefixe;
    if (prefixe === undefined || entree?.exportee) changements.push({ nature: 'retiree', avant });
    else nombres.set(prefixe, (nombres.get(prefixe) ?? 0) + 1);
  }
  for (const [prefixe, nombre] of nombres) changements.push({ nature: 'collection-exclue', prefixe, nombre });
  for (const [prefixe, [apres]] of Object.entries(nouveau.m ?? {})) {
    // Une clé propre : une collection nommée « constructor » ne lit pas Object.prototype.
    const modes = ancien.m && Object.prototype.hasOwnProperty.call(ancien.m, prefixe) ? ancien.m[prefixe] : undefined;
    // Un défaut que la publication ne connaissait pas est un mode renommé ou ajouté : ses valeurs le disent déjà.
    if (modes && modes[0] !== apres && modes.includes(apres)) changements.push({ nature: 'mode-par-defaut', prefixe, defauts: { avant: modes[0], apres } });
  }
  changements.push(...changementsDesParentes(ancien, nouveau));
  return changements;
}
