/**
 * Les copies d'une même variable de library dans la lecture. Figma garde pour chaque lien la version de la variable que ce lien a reçue :
 * un fichier peut donc tenir deux variables de même `key`, ou de même nom dans la même collection de library quand la variable a été
 * supprimée puis recréée (Figma refuse deux variables du même nom dans une collection). Le fichier de tokens n'a qu'un nom pour elles.
 */
import { joinTokenPath, normalizeName } from '@ucm-kit/core/format';
import { aliasCites, canonique, commeExtension, estUneExtension, groupeSansUnite } from './exportTokens';
import type { LectureDesVariables } from './exportTokens';

type Extension = ReturnType<typeof commeExtension>;

/** Les alias d'une valeur copiée visent la copie gardée ; une valeur sans alias remplacé est rendue telle quelle. */
function viserLesGardees<T>(valeur: T, gardees: ReadonlyMap<string, string>): T {
  if (!valeur || typeof valeur !== 'object') return valeur;
  if (Array.isArray(valeur)) {
    const suivants = valeur.map((element) => viserLesGardees(element, gardees));
    return suivants.some((element, rang) => element !== valeur[rang]) ? suivants as T : valeur;
  }
  const objet = valeur as Record<string, unknown>;
  if (objet.type === 'VARIABLE_ALIAS' && typeof objet.id === 'string') {
    const gardee = gardees.get(objet.id);
    return gardee === undefined ? valeur : { ...objet, id: gardee } as T;
  }
  let change = false;
  const suivant: Record<string, unknown> = {};
  for (const cle of Object.keys(objet)) {
    suivant[cle] = viserLesGardees(objet[cle], gardees);
    if (suivant[cle] !== objet[cle]) change = true;
  }
  return change ? suivant as T : valeur;
}

/** Le nombre de liens de la lecture entière vers chaque variable, choix ignoré : la valeur d'un token ne dépend pas des cases cochées. */
function compterLesLiens(lecture: LectureDesVariables, extensions: readonly Extension[]): Map<string, number> {
  const liens = new Map<string, number>();
  const compter = (id: string) => liens.set(id, (liens.get(id) ?? 0) + 1);
  const compterDans = (valeurs: Record<string, VariableValue>) => {
    for (const valeur of Object.values(valeurs)) for (const { id } of aliasCites(valeur)) compter(id);
  };
  for (const variable of [...lecture.variables, ...lecture.variablesDistantes]) compterDans(variable.valuesByMode);
  for (const extension of extensions) for (const valeurs of Object.values(extension.variableOverrides)) compterDans(valeurs);
  const visiter = (valeur: unknown): void => {
    if (!valeur || typeof valeur !== 'object') return;
    const { type, id } = valeur as { type?: unknown; id?: unknown };
    if (type === 'VARIABLE_ALIAS' && typeof id === 'string') { compter(id); return; }
    for (const enfant of Object.values(valeur)) visiter(enfant);
  };
  visiter(lecture.stylesDeTexte);
  visiter(lecture.stylesDEffet);
  visiter(lecture.stylesDePeinture);
  return liens;
}

/**
 * Réunit les copies qui donnent la même valeur dans tous leurs modes et toutes leurs surcharges : chaque lien vise alors la seule copie
 * gardée. Entre des copies de valeurs différentes, `autresCopies` range chaque copie que le fichier de tokens ne publie pas sous la copie
 * publiée, la plus citée, la première lue à égalité. La lecture est rendue telle quelle quand aucune variable n'a deux copies.
 */
export function reunirLesCopies(lecture: LectureDesVariables): LectureDesVariables {
  const collections = new Map(lecture.collectionsDistantes.map((collection) => [collection.id, collection]));
  const identites = (variable: Variable): string[] => {
    const cleDeCollection = collections.get(variable.variableCollectionId)?.key;
    return [
      ...(variable.key ? [`key\u0000${variable.key}`] : []),
      ...(cleDeCollection ? [`nom\u0000${cleDeCollection}\u0000${variable.name}`] : []),
    ];
  };
  const vues = new Set<string>();
  let double = false;
  for (const variable of lecture.variablesDistantes) for (const identite of identites(variable)) {
    if (vues.has(identite)) double = true;
    vues.add(identite);
  }
  if (!double) return lecture;

  const extensions = [...lecture.collections, ...lecture.collectionsDistantes].filter(estUneExtension).map(commeExtension);
  const liens = compterLesLiens(lecture, extensions);
  const gardees = new Map<string, string>();
  const signature = (variable: Variable): string => {
    const collection = collections.get(variable.variableCollectionId);
    // Une collection à un mode donne la même valeur partout : le nom de ce mode ne distingue pas deux versions.
    const nomDuMode = new Map((collection?.modes ?? []).map((mode) => [mode.modeId, collection?.modes.length === 1 ? '' : normalizeName(mode.name)]));
    const valeurs = Object.entries(variable.valuesByMode).map(([mode, valeur]) => [nomDuMode.get(mode) ?? mode, valeur] as const).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    // Un scope ne compte que là où il change ce que le fichier écrit : l'unité d'un nombre, l'usage d'un texte.
    const usage = variable.resolvedType === 'FLOAT' ? groupeSansUnite(joinTokenPath(collection?.name ?? '', variable.name), variable.scopes) ?? ''
      : variable.resolvedType === 'STRING' ? [...variable.scopes].sort() : '';
    const surcharges = extensions.flatMap((extension) => (Object.prototype.hasOwnProperty.call(extension.variableOverrides, variable.id)
      ? [[extension.id, extension.variableOverrides[variable.id]]] : []));
    return canonique(viserLesGardees([variable.resolvedType, usage, nomDuMode.get(collection?.defaultModeId ?? '') ?? '', valeurs, surcharges], gardees));
  };

  // Deux copies égales par leurs alias ne se reconnaissent qu'une fois leurs cibles réunies : le tour reprend tant qu'il réunit.
  for (let change = true; change;) {
    change = false;
    const connues = new Map<string, string>();
    for (const variable of lecture.variablesDistantes) {
      if (gardees.has(variable.id)) continue;
      const valeur = signature(variable);
      const cles = identites(variable).map((identite) => `${identite}\u0000${valeur}`);
      const gardee = cles.map((cle) => connues.get(cle)).find((id) => id !== undefined);
      if (gardee !== undefined) { gardees.set(variable.id, gardee); change = true; }
      for (const cle of cles) if (!connues.has(cle)) connues.set(cle, gardee ?? variable.id);
    }
    // Une copie gardée au tour précédent peut en rejoindre une autre : chaque lien va jusqu'à la dernière.
    for (const [id, gardee] of gardees) {
      const suivante = gardees.get(gardee);
      if (suivante !== undefined) gardees.set(id, suivante);
    }
  }

  // Les liens d'une copie réunie comptent pour celle qui la garde. Le tri est stable : à égalité, la première lue passe devant.
  for (const [id, gardee] of gardees) liens.set(gardee, (liens.get(gardee) ?? 0) + (liens.get(id) ?? 0));
  const parLiens = lecture.variablesDistantes.filter(({ id }) => !gardees.has(id)).sort((a, b) => (liens.get(b.id) ?? 0) - (liens.get(a.id) ?? 0));
  const publiees = new Map<string, string>();
  const autresCopies: Record<string, string> = {};
  for (const variable of parLiens) {
    const cles = identites(variable);
    const publiee = cles.map((cle) => publiees.get(cle)).find((id) => id !== undefined);
    if (publiee !== undefined) autresCopies[variable.id] = publiee;
    else for (const cle of cles) publiees.set(cle, variable.id);
  }

  const viser = <T>(valeur: T): T => viserLesGardees(valeur, gardees);
  const reunie = gardees.size === 0 ? lecture : {
    ...lecture,
    collections: viser(lecture.collections),
    collectionsDistantes: viser(lecture.collectionsDistantes),
    variables: viser(lecture.variables),
    variablesDistantes: viser(lecture.variablesDistantes.filter(({ id }) => !gardees.has(id))),
    stylesDeTexte: viser(lecture.stylesDeTexte),
    stylesDEffet: viser(lecture.stylesDEffet),
    stylesDePeinture: viser(lecture.stylesDePeinture),
    liaisonsDesTextStyles: {
      parFontFamily: new Set([...lecture.liaisonsDesTextStyles.parFontFamily].map((id) => gardees.get(id) ?? id)),
      parAutreChampDeChaine: new Set([...lecture.liaisonsDesTextStyles.parAutreChampDeChaine].map((id) => gardees.get(id) ?? id)),
    },
  };
  return Object.keys(autresCopies).length === 0 ? reunie : { ...reunie, autresCopies };
}

/**
 * L'autre copie sous un nom à elle, pour les seuls fichiers de référence : ses modes y restent lisibles à côté de la copie publiée. Le
 * dossier ajouté laisse les segments de son nom en place, dont l'unité d'un nombre dépend. Sans `key` : deux feuilles ne partagent pas une identité.
 */
export function nommerLAutreCopie(variable: Variable): Variable {
  return { ...variable, key: '', name: `copie-${variable.id.replace(/[^0-9a-z]+/gi, '-')}/${variable.name}` } as Variable;
}
