/**
 * Le catalogue de référence du mode Composant : les variables que les liaisons d'un composant visent, lues sans l'arbre du
 * mode Tokens. Les noms viennent d'abord (library) ou d'un relevé (fichier) ; les valeurs s'importent par clé à la demande
 * des contrôles, par `importerLesValeurs`, seul chemin vers l'import par clé.
 */
import { collectionsDeReference, fractionDeLOpacite, PROFONDEUR_D_ALIAS, type CatalogueDeReference, type CouleurResolue, type ValeurDeMode, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { hexaDeFigma } from '@ucm-kit/core/emplois';
import { CIBLES_DES_COLLECTIONS, CIBLES_DES_COULEURS_DE_COMPOSANT, modeDuThemeReconnu, variableDuThemeReconnue, type Collection } from '@ucm-kit/core/referentiel';
import { lireLesLibraries, type LectureDesLibraries, type PortDeBibliotheque } from 'ucm-plugin-socle/src/bibliotheque';
import { executerAuPlus } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { cleDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';
import { convertirVariable, importerLesValeurs, type PortDeLecture, type ValeurDeLibrary } from './lecture';
import { ciblesDeLaValeur, type LectureManquee, type Releve, type ValeurSource, type VariableRelevee } from './modele';

/** La couche qui lie le plus de couches : celle du composant. */
const ROLE_DU_COMPOSANT: Collection = (Object.keys(CIBLES_DES_COLLECTIONS) as Collection[]).sort((a, b) => CIBLES_DES_COLLECTIONS[b].length - CIBLES_DES_COLLECTIONS[a].length)[0];

/** Les couches qu'un composant lie : la sienne et ses cibles du kit, sans la typographie. La loi interdit d'y écrire les noms. */
const COUCHES_LUES: readonly Collection[] = (Object.keys(CIBLES_DES_COLLECTIONS) as Collection[])
  .filter((couche) => couche === ROLE_DU_COMPOSANT || (CIBLES_DES_COLLECTIONS[ROLE_DU_COMPOSANT].includes(couche) && couche !== 'typography'));

export type LectureDuCatalogue =
  | { readonly etat: 'lu'; readonly catalogue: CatalogueDeReference }
  | { readonly etat: 'illisible'; readonly motif: string };

/** `cles` donne l'identité de la copie visée : sa clé publiée si elle est unique, son identifiant Figma sinon. */
function valeurDuCatalogue(source: ValeurSource, deLibrary = false, cles?: ReadonlyMap<string, string>): ValeurDeMode {
  const cle = (id: string): string => (deLibrary ? (cleDeBibliotheque(id) ?? id) : (cles?.get(id) ?? id));
  switch (source.nature) {
    case 'alias': return {
      alias: cle(source.cible),
      ...(source.opaciteAlias !== undefined ? { opacite: { alias: cle(source.opaciteAlias) } } : source.opacite !== undefined ? { opacite: { fraction: source.opacite } } : {}),
    };
    case 'couleur': return { valeur: source.couleur, ...(source.opaciteAlias === undefined ? {} : { opacite: { alias: cle(source.opaciteAlias) } }) };
    case 'nombre': return { valeur: source.nombre };
    case 'texte': return { valeur: source.texte };
    case 'booleen': return { valeur: source.booleen };
    case 'courbe': return { valeur: source.courbe };
    case 'non-prise-en-charge': return { valeur: source.brut };
  }
}

/**
 * Les collections `theme`, `layout` et `components` de la library, lues par leurs noms : chaque variable est `non-chargee`.
 * Une collection que Figma refuse de lire est `inaccessible`, sans variable. `dejaLue` évite un second inventaire des
 * libraries quand l'appelant vient de le faire. En structure `libre`, aucun nom de collection ne désigne un rôle : toutes les
 * collections de la library entrent au catalogue, sans rôle, et le catalogue porte `architecture: 'libre'`.
 */
export async function lireLeCatalogueDeLibrary(figma: PortDeBibliotheque, library: string, dejaLue?: LectureDesLibraries, architecture: 'ucm' | 'libre' = 'ucm'): Promise<LectureDuCatalogue> {
  const lecture = dejaLue ?? await lireLesLibraries(figma);
  if (lecture.etat === 'illisible') return { etat: 'illisible', motif: lecture.motif };
  const lues = lecture.collections.filter((collection) => collection.library === library);
  const illisibles = lecture.illisibles.filter((collection) => collection.library === library);
  const brutes = [
    ...lues.map((c) => ({ cle: c.cle, nom: c.nom, modes: [], etat: 'lue' as const })),
    ...illisibles.map((c) => ({ cle: c.cle, nom: c.nom, modes: [], etat: 'inaccessible' as const })),
  ];
  const collections = collectionsDeReference(brutes, architecture).filter((c) => architecture === 'libre' || (c.role !== null && COUCHES_LUES.includes(c.role)));
  const gardees = new Set(collections.map((c) => c.cle));
  const variables: VariableDuCatalogue[] = lues
    .filter((c) => gardees.has(c.cle))
    .flatMap((c) => c.variables.map((v) => ({ cle: v.cle, nom: v.nom, collection: c.cle, type: v.type, etat: 'non-chargee' as const })));
  return { etat: 'lu', catalogue: { version: 1, library: { nom: library, cle: library }, ...(architecture === 'libre' ? { architecture } : {}), collections, variables } };
}

/**
 * Les variables du fichier, déjà lues : leurs valeurs sont présentes, sans library. `manquees` porte les cibles d'alias que la
 * lecture n'a pas obtenues. Une cible `introuvable` ou `refusee` reste possiblement présente dans Figma : elle entre au catalogue
 * en variable `inaccessible`, sans collection, sous l'identifiant que l'alias porte et avec le type de la variable qui la vise
 * (Figma n'aliase qu'entre deux variables du même type). Seule une cible `supprimee` reste hors du catalogue, où le kit lit une
 * suppression. Sans `manquees`, toute cible hors du lot passe pour supprimée : l'appelant qui a lu des cibles les passe.
 * Une collection dont un membre manque aux variables lues porte `lectureEnPartie` : le kit n'y prouve pas qu'une valeur est hors échelle.
 */
export function catalogueDuFichier(releve: Pick<Releve, 'collections' | 'variables'> & { readonly manquees?: readonly LectureManquee[] }, architecture: 'ucm' | 'libre'): CatalogueDeReference {
  const lues = new Set(releve.variables.map((v) => v.id));
  // Un membre que la lecture n'a pas rendu (refusé, ou d'une collection distante dont seules les cibles d'alias se lisent) marque la collection lue en partie.
  const brutes = releve.collections.map((c) => ({
    cle: c.id, nom: c.nom, modes: c.modes.map((m) => ({ id: m.id, nom: m.nom })), ...(c.modeParDefaut ? { modeParDefaut: c.modeParDefaut } : {}), etat: 'lue' as const,
    ...(c.variables.some((id) => !lues.has(id)) ? { lectureEnPartie: true as const } : {}),
  }));
  const occurrences = new Map<string, number>();
  for (const v of releve.variables) if (v.cle !== null) occurrences.set(v.cle, (occurrences.get(v.cle) ?? 0) + 1);
  const cles = new Map(releve.variables.map((v) => [v.id, v.cle !== null && occurrences.get(v.cle) === 1 ? v.cle : v.id] as const));
  const variables: VariableDuCatalogue[] = releve.variables.map((v) => ({
    cle: cles.get(v.id)!,
    nom: v.nom,
    collection: v.collection,
    type: v.type as VariableDuCatalogue['type'],
    etat: 'presente',
    ...(v.distante ? { distante: true as const } : {}),
    scopes: [...v.portees],
    valeurs: Object.fromEntries(Object.entries(v.valeurs).map(([mode, valeur]) => [mode, valeurDuCatalogue(valeur, false, cles)])),
  }));
  return {
    version: 1, library: null, ...(architecture === 'libre' ? { architecture } : {}),
    collections: collectionsDeReference(brutes, architecture), variables: [...variables, ...ciblesNonLues(releve.manquees ?? [], releve.variables)],
  };
}

/** Les cibles d'alias non prouvées absentes, une entrée `inaccessible` par identifiant que le catalogue ne porte pas déjà. */
function ciblesNonLues(manquees: readonly LectureManquee[], variables: readonly VariableRelevee[]): VariableDuCatalogue[] {
  const nonLues = new Set(manquees.filter((m) => m.genre === 'variable' && m.issue !== 'supprimee').map((m) => m.id));
  if (nonLues.size === 0) return [];
  const connues = new Set(variables.map((v) => v.id));
  const entrees = new Map<string, VariableDuCatalogue>();
  for (const v of variables) {
    for (const valeur of Object.values(v.valeurs)) {
      for (const cible of ciblesDeLaValeur(valeur)) {
        if (!nonLues.has(cible) || connues.has(cible) || entrees.has(cible)) continue;
        // Une variable d'opacité est une FLOAT, quel que soit le type de la couleur qui la cite.
        const type = valeur.nature === 'alias' && valeur.cible === cible ? v.type : 'FLOAT';
        entrees.set(cible, { cle: cible, nom: cible, collection: '', type: type as VariableDuCatalogue['type'], etat: 'inaccessible' });
      }
    }
  }
  return [...entrees.values()];
}

/**
 * Le catalogue de la prélecture (16.16) ne fait aucun import par clé : `importVariableByKeyAsync` abonne le fichier à la variable.
 * Une clé qui en demanderait un reste `non-chargee`, et `importsEvites` reçoit leur nombre : un catalogue qui en a évité un
 * n'est pas celui que la demande ordinaire lirait.
 */
export interface OptionsDeCatalogue {
  readonly sansImport?: boolean;
  readonly importsEvites?: (n: number) => void;
  /**
   * Vrai quand l'analyse est annulée : aucune lecture ni aucun import ne part plus, ceux en vol finissent, et le catalogue
   * rendu est partiel, que l'analyse jette. Absent, le chargement va au bout.
   */
  readonly annulee?: () => boolean;
  /**
   * Appelé quand les tokens se lisent dans le fichier faute de pouvoir lire les libraries : l'inventaire des libraries est illisible, ou
   * sa lecture a levé. `library` est celle que le fichier a rangée, `null` sans choix. Un fichier sans library, ou dont la library reste à
   * choisir, n'est pas un repli.
   */
  readonly repliSurLeFichier?: (library: string | null) => void;
}

/**
 * Importe les valeurs des seules `cles` demandées parmi les variables non chargées, puis celles que leurs alias visent. Une
 * clé refusée passe à `inaccessible` avec son motif ; une variable déjà présente ou inaccessible reste telle quelle. Le
 * catalogue reçu n'est pas modifié. Quand le port lit une collection, les modes de chaque collection de library touchée
 * s'ajoutent au catalogue : sans eux, le contraste par mode n'a rien à comparer (Q-28). L'identifiant d'une cible d'alias
 * porte la clé de la variable (`cleDeBibliotheque`) : la valeur du catalogue garde cette clé.
 *
 * Un alias qui sort des collections lues (un token de `theme` qui vise une primitive) se suit aussi : sa cible se lit par son
 * identifiant, que Figma importe avec la variable qui la vise, sinon par sa clé. Elle entre au catalogue avec sa collection
 * et ses modes ; sans elle, aucune couleur de la library ne se résout et le contraste ne se mesure pas. Les alias se suivent sur
 * `PROFONDEUR_D_ALIAS` renvois, comme les juges du kit : le tour d'une clé demandée plus un tour par renvoi, soit une variable de
 * plus lue. Au-delà, la cible reste non chargée, et un cycle s'arrête au premier retour sur une variable lue.
 */
export async function chargerLesValeurs(
  port: Parameters<typeof importerLesValeurs>[0] & Partial<Pick<PortDeLecture, 'getVariableCollectionByIdAsync' | 'getVariableByIdAsync'>>,
  catalogue: CatalogueDeReference,
  cles: readonly string[],
  idsDesCles?: ReadonlyMap<string, string>,
  compter?: (nom: 'parIdentifiant' | 'imports', n: number) => void,
  options: OptionsDeCatalogue = {},
): Promise<{ catalogue: CatalogueDeReference; motifs: Readonly<Record<string, string>> }> {
  const nonChargees = new Set(catalogue.variables.filter((v) => v.etat === 'non-chargee').map((v) => v.cle));
  const connues = new Set(catalogue.variables.map((v) => v.cle));
  const importees: Record<string, ValeurDeLibrary> = {};
  /** Les cibles hors du catalogue, par clé : leur identifiant d'abord, pour les lire sans import. */
  const dehors = new Map<string, string>();
  /** Les identifiants connus des clés du catalogue, complétés par ceux des cibles d'alias ; absente, tout s'importe par clé. */
  const parId = idsDesCles ? new Map(idsDesCles) : undefined;
  const horsCatalogue: Record<string, ValeurDeLibrary> = {};
  const annulee = options.annulee ?? (() => false);
  let attendues = new Set(cles.filter((cle) => nonChargees.has(cle)));
  for (let tour = 0; tour <= PROFONDEUR_D_ALIAS && attendues.size > 0 && !annulee(); tour += 1) {
    const lot = [...attendues].filter((cle) => !(cle in importees) && !(cle in horsCatalogue));
    const internes = lot.filter((cle) => nonChargees.has(cle));
    const { lues, restantes } = await lireParIdentifiant(port, internes, parId, annulee);
    compter?.('parIdentifiant', Object.keys(lues).length);
    if (options.sansImport) {
      options.importsEvites?.(restantes.length);
      Object.assign(importees, lues);
    } else {
      compter?.('imports', restantes.length);
      Object.assign(importees, lues, await importerLesValeurs(port, restantes, annulee));
    }
    Object.assign(horsCatalogue, await lireHorsCatalogue(port, lot.filter((cle) => !nonChargees.has(cle)), dehors, options));
    attendues = new Set();
    for (const cle of lot) {
      const lue = importees[cle] ?? horsCatalogue[cle];
      if (lue === undefined || 'illisible' in lue) continue;
      for (const valeur of Object.values(lue.valeurs)) {
        for (const brut of ciblesDeLaValeur(valeur)) {
          const cible = cleDeBibliotheque(brut) ?? brut;
          if (cible in importees || cible in horsCatalogue) continue;
          if (nonChargees.has(cible)) {
            parId?.set(cible, brut);
            attendues.add(cible);
          }
          else if (!connues.has(cible)) {
            dehors.set(cible, brut);
            attendues.add(cible);
          }
        }
      }
    }
  }

  const motifs: Record<string, string> = {};
  const identifiants = new Map<string, string>();
  const variables = catalogue.variables.map((v): VariableDuCatalogue => {
    const lue = importees[v.cle];
    if (v.etat !== 'non-chargee' || lue === undefined) return v;
    if ('illisible' in lue) { motifs[v.cle] = lue.illisible; return { ...v, etat: 'inaccessible' }; }
    identifiants.set(v.collection, lue.collection);
    return {
      ...v,
      etat: 'presente',
      scopes: [...lue.portees],
      valeurs: Object.fromEntries(Object.entries(lue.valeurs).map(([mode, valeur]) => [mode, valeurDuCatalogue(valeur, true)])),
    };
  });
  const modes = await lireLesModes(port, identifiants, annulee);
  const collections = catalogue.collections.map((c) => {
    const lus = modes.get(c.cle);
    return lus && c.modes.length === 0 ? { ...c, modes: lus.modes, ...(lus.defaut ? { modeParDefaut: lus.defaut } : {}) } : c;
  });

  // Les cibles hors du catalogue y entrent sous la collection qui les range, lue une fois, avec ses modes.
  const ajoutees = new Map<string, CatalogueDeReference['collections'][number]>();
  for (const [cle, lue] of Object.entries(horsCatalogue)) {
    if (annulee()) break;
    if ('illisible' in lue) continue;
    let collection = ajoutees.get(lue.collection);
    if (!collection) {
      const lueDeFigma = await port.getVariableCollectionByIdAsync?.(lue.collection).catch(() => null) ?? null;
      if (!lueDeFigma) continue;
      // Seule la cible d'un alias de cette collection est lue : ses autres variables manquent au catalogue.
      [collection] = collectionsDeReference([{
        cle: lueDeFigma.key || lueDeFigma.id, nom: lueDeFigma.name, modes: lueDeFigma.modes.map((m) => ({ id: m.modeId, nom: m.name })),
        ...(lueDeFigma.defaultModeId ? { modeParDefaut: lueDeFigma.defaultModeId } : {}), etat: 'lue', lectureEnPartie: true,
      }], catalogue.architecture ?? 'ucm');
      ajoutees.set(lue.collection, collection);
    }
    variables.push({
      cle, nom: lue.nom, collection: collection.cle, type: lue.type as VariableDuCatalogue['type'], etat: 'presente', scopes: [...lue.portees],
      valeurs: Object.fromEntries(Object.entries(lue.valeurs).map(([mode, valeur]) => [mode, valeurDuCatalogue(valeur, true)])),
    });
  }
  const nouvelles = [...ajoutees.values()].filter((ajoutee) => !collections.some((c) => c.cle === ajoutee.cle));
  return { catalogue: { ...catalogue, collections: [...collections, ...nouvelles], variables }, motifs };
}

/**
 * C29 libre vérifie l'unicité sur les FLOAT déjà lisibles. Ces lectures, alias compris, n'importent aucune variable et
 * s'arrêtent à 200 appels par identifiant (P46, réponse au coût de 3.7). Les autres FLOAT restent non chargés.
 */
export async function chargerLesTaillesLibres(
  port: Parameters<typeof chargerLesValeurs>[0], catalogue: CatalogueDeReference, idsDesCles: ReadonlyMap<string, string>,
  compter?: Parameters<typeof chargerLesValeurs>[4], options: OptionsDeCatalogue = {},
): Promise<CatalogueDeReference> {
  if (catalogue.architecture !== 'libre' || catalogue.library === null) return catalogue;
  let lectures = 0;
  const borne = {
    ...port,
    async getVariableByIdAsync(id: string) {
      if (!port.getVariableByIdAsync || lectures >= 200) return null;
      lectures += 1;
      compter?.('parIdentifiant', 1);
      return port.getVariableByIdAsync(id);
    },
  };
  const cles = catalogue.variables.filter((v) => v.type === 'FLOAT' && v.etat === 'non-chargee' && idsDesCles.has(v.cle)).map((v) => v.cle);
  return (await chargerLesValeurs(borne, catalogue, cles, idsDesCles, undefined, { sansImport: true, annulee: options.annulee })).catalogue;
}

/** Les cibles d'alias hors du catalogue : par leur identifiant quand le port le lit, sinon par leur clé. */
async function lireHorsCatalogue(
  port: Parameters<typeof importerLesValeurs>[0] & Partial<Pick<PortDeLecture, 'getVariableByIdAsync'>>,
  cles: readonly string[],
  identifiants: ReadonlyMap<string, string>,
  options: OptionsDeCatalogue = {},
): Promise<Record<string, ValeurDeLibrary>> {
  const annulee = options.annulee ?? (() => false);
  const { resultats } = await executerAuPlus(cles, async (cle) => {
    const id = identifiants.get(cle);
    const lue = id && port.getVariableByIdAsync ? await port.getVariableByIdAsync(id).catch(() => null) : null;
    return lue ? convertirVariable(lue) : null;
  }, { avant: () => !annulee() });
  const rendues: Record<string, ValeurDeLibrary> = {};
  const parCle: string[] = [];
  cles.forEach((cle, rang) => {
    const convertie = resultats[rang];
    if (convertie) rendues[cle] = convertie;
    else parCle.push(cle);
  });
  if (options.sansImport) {
    options.importsEvites?.(parCle.length);
    return rendues;
  }
  return { ...rendues, ...(await importerLesValeurs(port, parCle, annulee)) };
}

/**
 * Lit par leur identifiant les clés dont `identifiants` donne un, quand le port le permet. Une lecture n'est acceptée que si
 * la variable existe, porte la clé demandée et se convertit ; les autres clés sont rendues pour l'import par clé.
 */
async function lireParIdentifiant(
  port: Partial<Pick<PortDeLecture, 'getVariableByIdAsync'>>,
  cles: readonly string[],
  identifiants: ReadonlyMap<string, string> | undefined,
  annulee: () => boolean,
): Promise<{ lues: Record<string, ValeurDeLibrary>; restantes: string[] }> {
  const lire = port.getVariableByIdAsync;
  if (!identifiants || !lire) return { lues: {}, restantes: [...cles] };
  const { resultats } = await executerAuPlus(cles, async (cle) => {
    const id = identifiants.get(cle);
    if (id === undefined) return null;
    const lue = await lire.call(port, id).catch(() => null);
    return lue && lue.key === cle ? convertirVariable(lue) : null;
  }, { avant: () => !annulee() });
  const lues: Record<string, ValeurDeLibrary> = {};
  const restantes: string[] = [];
  cles.forEach((cle, rang) => {
    const convertie = resultats[rang];
    if (convertie) lues[cle] = convertie;
    else restantes.push(cle);
  });
  return { lues, restantes };
}

/** Les modes des collections dont on connaît l'identifiant, par clé de collection du catalogue. Une collection illisible n'en rend pas. */
async function lireLesModes(
  port: Partial<Pick<PortDeLecture, 'getVariableCollectionByIdAsync'>>,
  identifiants: ReadonlyMap<string, string>,
  annulee: () => boolean,
): Promise<Map<string, { modes: { id: string; nom: string }[]; defaut?: string }>> {
  const rendus = new Map<string, { modes: { id: string; nom: string }[]; defaut?: string }>();
  const lire = port.getVariableCollectionByIdAsync;
  if (!lire) return rendus;
  await executerAuPlus([...identifiants], async ([cle, id]) => {
    try {
      const collection = await lire.call(port, id);
      if (collection) rendus.set(cle, { modes: collection.modes.map((m) => ({ id: m.modeId, nom: m.name })), ...(collection.defaultModeId ? { defaut: collection.defaultModeId } : {}) });
    } catch {
      // Sans ses modes, la collection reste lue sans mode : le contraste le dit en limite.
    }
  }, { avant: () => !annulee() });
  return rendus;
}

/** Les variables de fond que la mesure du contraste lit sur le thème, par leur nom dans la collection `theme`. */
const FONDS_DU_THEME = { page: 'elevation/page', carte: 'elevation/raised' } as const;

/** La couche que les couleurs d'un composant visent : le thème. */
const [ROLE_DU_THEME] = CIBLES_DES_COULEURS_DE_COMPOSANT;

/** La première collection `theme` lue du catalogue : celle dont le kit lit les modes. */
function collectionTheme(catalogue: CatalogueDeReference) {
  return catalogue.collections.find((c) => c.role === ROLE_DU_THEME && c.etat === 'lue');
}

/** Les clés de `elevation/page` et `elevation/raised` dans la collection `theme`, à charger avec les valeurs : deux au plus. */
export function clesDesFondsDElevation(catalogue: CatalogueDeReference): string[] {
  const theme = collectionTheme(catalogue);
  if (!theme) return [];
  return Object.values(FONDS_DU_THEME).flatMap((nom) => {
    const trouvee = catalogue.variables.find((v) => v.collection === theme.cle && v.type === 'COLOR' && variableDuThemeReconnue(v.nom) === nom);
    return trouvee ? [trouvee.cle] : [];
  });
}

function couleurDe(valeur: unknown): CouleurResolue | null {
  const c = valeur as Partial<CouleurResolue> | null;
  if (!c || typeof c !== 'object' || typeof c.r !== 'number' || typeof c.g !== 'number' || typeof c.b !== 'number') return null;
  return { r: c.r, g: c.g, b: c.b, a: typeof c.a === 'number' ? c.a : 1 };
}

/** La couleur d'une variable dans un mode, alias suivis ; une cible d'une autre collection se lit dans le même mode, sinon dans son premier. L'opacité d'une couleur composée multiplie l'alpha ; une opacité illisible rend `null`. */
function resoudre(catalogue: CatalogueDeReference, cle: string, mode: string, profondeur = 0): CouleurResolue | null {
  if (profondeur > PROFONDEUR_D_ALIAS) return null;
  const variable = catalogue.variables.find((v) => v.cle === cle);
  if (!variable || variable.etat !== 'presente' || !variable.valeurs) return null;
  const modes = catalogue.collections.find((c) => c.cle === variable.collection)?.modes ?? [];
  const lu = variable.valeurs[mode] ?? variable.valeurs[modes[0]?.id ?? ''] ?? Object.values(variable.valeurs)[0];
  if (!lu) return null;
  const couleur = 'alias' in lu ? resoudre(catalogue, lu.alias, mode, profondeur + 1) : couleurDe(lu.valeur);
  if (!couleur || !lu.opacite) return couleur;
  const fraction = fractionDeLOpacite(catalogue, lu.opacite, () => mode);
  return fraction === null ? null : { ...couleur, a: (couleur.a ?? 1) * fraction };
}

/**
 * Le catalogue avec les fonds d'élévation du thème, par mode de la première collection `theme` lue. Un mode n'a d'entrée que si
 * les deux valeurs se résolvent en couleur ; sans entrée, la mesure retombe sur le fond de la page Figma.
 */
export function avecLesFondsDElevation(catalogue: CatalogueDeReference): CatalogueDeReference {
  const theme = collectionTheme(catalogue);
  if (!theme) return catalogue;
  const [page, carte] = [FONDS_DU_THEME.page, FONDS_DU_THEME.carte].map((nom) => catalogue.variables.find((v) => v.collection === theme.cle && variableDuThemeReconnue(v.nom) === nom));
  if (!page || !carte) return catalogue;
  const fonds: NonNullable<CatalogueDeReference['fondsDElevation']> = {};
  for (const mode of theme.modes) {
    const couleurPage = resoudre(catalogue, page.cle, mode.id);
    const couleurCarte = resoudre(catalogue, carte.cle, mode.id);
    if (couleurPage && couleurCarte) fonds[mode.id] = { page: couleurPage, carte: couleurCarte };
  }
  return Object.keys(fonds).length > 0 ? { ...catalogue, fondsDElevation: fonds } : catalogue;
}

/** La couleur d'`elevation/page` dans le mode Light de la collection `theme`, alias suivis, en `#RRGGBB` majuscules ; `null` sans mode Light, sans variable ou sans couleur lue. */
export function fondDeLaPageDuThemeClair(catalogue: CatalogueDeReference): string | null {
  const theme = collectionTheme(catalogue);
  const clair = theme?.modes.find((mode) => modeDuThemeReconnu(mode.nom) === 'light');
  const page = theme && catalogue.variables.find((v) => v.collection === theme.cle && v.type === 'COLOR' && variableDuThemeReconnue(v.nom) === FONDS_DU_THEME.page);
  const couleur = clair && page ? resoudre(catalogue, page.cle, clair.id) : null;
  return couleur ? hexaDeFigma(couleur) : null;
}

/** Le premier fond SOLID visible de la page ; absent quand la page n'en a pas ou que Figma refuse de le lire. */
export function fondDeLaPageFigma(page: { readonly backgrounds?: unknown } | null | undefined): CouleurResolue | undefined {
  try {
    const fonds = page?.backgrounds;
    if (!Array.isArray(fonds)) return undefined;
    const solide = fonds.find((p: { type?: string; visible?: boolean }) => p?.type === 'SOLID' && p.visible !== false) as { color?: unknown; opacity?: number } | undefined;
    const couleur = couleurDe(solide?.color);
    return couleur ? { ...couleur, a: typeof solide?.opacity === 'number' ? solide.opacity : 1 } : undefined;
  } catch {
    return undefined;
  }
}
