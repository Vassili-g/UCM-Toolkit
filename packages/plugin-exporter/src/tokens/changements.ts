/** Aplati compact des publications de tokens et comparaison de leurs feuilles, sans lecture de Figma. */
import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS, EXTENSION_STYLE_FIGMA, EXTENSION_SURCHARGES_TOKENS, valeurDuToken,
  type DocumentDeTokens, type SelectionDeTokens, type TokenDeDocument,
} from '@ucm-kit/core/format';
import { axesDeTokens, cheminDeReference, indexerTokensDtcg, valeurDansLeContexte } from '@ucm-kit/core/lecteurs/navigateur';
import { hexaDeFigma } from '@ucm-kit/core/emplois';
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
}

/** Les feuilles et la sélection du document ; aucune valeur brute n'est conservée. */
export interface TokensAplatis {
  f: FeuilleAplatie[];
  s?: SelectionDeTokens;
  /** Les modes de chaque collection, celui par défaut en tête. Absent d'un aplati rangé avant ce champ : la comparaison l'ignore alors. */
  m?: Record<string, string[]>;
}

/** Une entrée exploitable par la liste des changements, sans texte destiné au designer. */
export interface ChangementDeToken {
  /** `mode-par-defaut` porte la collection dans `prefixe` et les deux modes dans `defauts`. */
  nature: 'modifiee' | 'renommee' | 'nouvelle' | 'retiree' | 'collection-exclue' | 'mode-par-defaut';
  defauts?: { avant: string; apres: string };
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
  const [r, g, b] = couleur.valeur.components;
  const hexa = hexaDeFigma({ r, g, b, a: couleur.valeur.alpha }, { alpha: true });
  return hexa.length === 7 ? `${hexa}FF` : hexa;
}

const LONGUEUR_MAXIMALE_D_UNE_LECTURE = 24;

/** La valeur d'un token comme la liste la lit : un alias en `@chemin`, un nombre, un mot, une dimension sans `px` ; `undefined` sinon. */
function lectureDeLaValeur(valeur: unknown): string | undefined {
  const reference = cheminDeReference(valeur);
  // Un alias garde son chemin entier : deux chemins longs qui commencent pareil se liraient sinon de la même façon.
  if (reference !== null) return `@${reference}`;
  let lecture: string | undefined;
  // Un texte qui commence par « @ » double ce signe : la bande le lirait sinon comme un alias.
  if (typeof valeur === 'string' && valeur.startsWith('@')) lecture = `@${valeur}`;
  else if (typeof valeur === 'number' || typeof valeur === 'boolean' || typeof valeur === 'string') lecture = String(valeur);
  else if (valeur !== null && typeof valeur === 'object' && 'value' in valeur && 'unit' in valeur) {
    const { value, unit } = valeur as { value: unknown; unit: unknown };
    if (typeof value === 'number' && typeof unit === 'string') lecture = unit === 'px' ? String(value) : `${value}${unit}`;
  }
  if (lecture === undefined || lecture.length <= LONGUEUR_MAXIMALE_D_UNE_LECTURE) return lecture;
  return `${lecture.slice(0, LONGUEUR_MAXIMALE_D_UNE_LECTURE - 1)}…`;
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
        const contexte = Object.fromEntries(axes.filter((axe) => axe.modes.includes(mode)).map((axe) => [axe.nom, mode]));
        const hexa = hexadecimal(document, valeur, contexte);
        if (hexa !== undefined) Object.defineProperty(h, mode, { value: hexa, enumerable: true, writable: true, configurable: true });
      }
    }
    f.push({
      p, t: feuille.$type,
      ...(extensions?.[EXTENSION_ID_TOKENS] === undefined ? {} : { i: extensions[EXTENSION_ID_TOKENS] }),
      v: Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [mode, empreinte(valeur)])),
      ...(extensions?.[EXTENSION_ALIAS_OPACITE_TOKENS] === undefined ? {} : { o: empreinte(extensions[EXTENSION_ALIAS_OPACITE_TOKENS]) }),
      ...(feuille.$description === undefined ? {} : { d: empreinte(feuille.$description) }),
      ...(extensions?.[EXTENSION_SURCHARGES_TOKENS] === undefined ? {} : { e: empreinte(extensions[EXTENSION_SURCHARGES_TOKENS]) }),
      ...(Object.keys(h).length === 0 ? {} : { h }),
      ...(Object.keys(a).length === 0 ? {} : { a }),
      ...(compose ? { c: Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [mode, champsDuCompose(valeur)])), r: champsDuCompose(extensions?.[EXTENSION_STYLE_FIGMA] ?? {}) } : {}),
    });
  }
  const selection = document.$extensions?.[EXTENSION_SELECTION_TOKENS];
  const m = Object.fromEntries(axes.map(({ nom, defaut, modes }) => [nom, [defaut, ...modes.filter((mode) => mode !== defaut)]]));
  return { f, ...(axes.length === 0 ? {} : { m }), ...(selection === undefined ? {} : { s: JSON.parse(JSON.stringify(selection)) as SelectionDeTokens }) };
}

/** Les réglages de style qui diffèrent, ou aucun quand l'un des deux aplatis ne les a pas rangés. */
function reglagesChanges({ r: avant }: FeuilleAplatie, { r: apres }: FeuilleAplatie): string[] {
  if (!avant || !apres) return [];
  return [...new Set([...Object.keys(avant), ...Object.keys(apres)])].filter((champ) => avant[champ]?.v !== apres[champ]?.v);
}

function ecarts(avant: FeuilleAplatie, apres: FeuilleAplatie): { modifiee: boolean; mode?: string } {
  const modes = [...new Set([...Object.keys(avant.v), ...Object.keys(apres.v)])].filter((mode) => avant.v[mode] !== apres.v[mode]);
  const autres = avant.t !== apres.t || avant.o !== apres.o || avant.d !== apres.d || avant.e !== apres.e
    || reglagesChanges(avant, apres).length > 0;
  return {
    modifiee: autres || modes.length > 0,
    ...(!autres && modes.length === 1 && modes[0] !== '' ? { mode: modes[0] } : {}),
  };
}

/** Apparie par identifiant, puis par chemin pour les anciennes feuilles sans identifiant ; regroupe les collections exclues. */
export function comparerLesTokens(ancien: TokensAplatis, nouveau: TokensAplatis): ChangementDeToken[] {
  const parId = new Map(ancien.f.filter((feuille) => feuille.i !== undefined).map((feuille) => [feuille.i!, feuille]));
  const sansId = new Map(ancien.f.filter((feuille) => feuille.i === undefined).map((feuille) => [feuille.p, feuille]));
  const restantes = new Set(ancien.f);
  const changements: ChangementDeToken[] = [];
  for (const apres of nouveau.f) {
    const avant = (apres.i === undefined ? undefined : parId.get(apres.i)) ?? sansId.get(apres.p);
    if (avant === undefined || !restantes.has(avant)) {
      changements.push({ nature: 'nouvelle', apres });
      continue;
    }
    restantes.delete(avant);
    const changement = ecarts(avant, apres);
    if (avant.p !== apres.p) changements.push({ nature: 'renommee', avant, apres, ...changement });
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
        if (!lignes.some((ligne) => ligne.champ === champ)) lignes.push({ nature: 'modifiee', avant, apres, champ });
      }
      changements.push(...(lignes.length ? lignes : [{ nature: 'modifiee' as const, avant, apres, ...changement }]));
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
  return changements;
}
