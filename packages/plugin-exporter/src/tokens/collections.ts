/** Relevé pur des collections, de leurs dossiers et des cibles atteintes depuis les variables exportées. */
import { cheminCitable, normalizeName, prefixeDeCollection } from '@ucm-kit/core/format';
import { indexVariables } from 'ucm-plugin-socle/src/composant/variables';
import { cleDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';
import {
  aliasCites, axesDesCollections, cheminRelatif, commeExtension, ecarterLesEasingsSansCourbe,
  estUneExtension, parcourirLesChaines, releverLesAliasesManquants, variablesDeLibraryAtteintes, versionPrincipale,
} from './exportTokens';
import type { LectureDesVariables } from './exportTokens';
import { releverLesStyles, type StylesReleves } from './choix';

type OrigineLocale = { id: string; nom: string; collectionId: string; collectionNom: string };

export type ConstatDeCollection = {
  genre: 'alias-sans-cible' | 'variable-de-library-illisible' | 'collection-de-library-illisible';
  cibleId: string;
  bloquant: boolean;
  variables: OrigineLocale[];
};

type DossierDeCollection = {
  segment: string;
  nom: string;
  nombreDeVariables: number;
  nombreDeVariablesQuiCitent: number;
};

type ExtensionRelevee = {
  id: string;
  nom: string;
  parentId: string;
  descendantes: ExtensionRelevee[];
};

export type ReleveDesCollections = {
  styles?: StylesReleves[];
  collections: {
    id: string;
    key: string;
    nom: string;
    prefixe: string;
    modes: VariableCollection['modes'];
    modeParDefaut: string;
    nombreDeVariables: number;
    extensions: ExtensionRelevee[];
    dossiers: DossierDeCollection[];
  }[];
  libraries: {
    key: string;
    /** Le nom de la collection distante : il donne le préfixe de la library. */
    nom: string;
    /** Le nom de la library que `teamLibrary` rend (M5), absent quand elle n'est pas activée dans le fichier. */
    nomDeLibrary?: string;
    modes: VariableCollection['modes'];
    nombreDeVariables: number;
  }[];
  constats: ConstatDeCollection[];
};

/**
 * Une library par `key` de collection : un fichier peut citer deux versions
 * d'une même collection de library, de même `key` et aux modes différents.
 * La version qui porte le plus de variables atteintes donne le nom et les
 * modes ; le compte les additionne.
 */
function librariesParCle(lecture: LectureDesVariables, atteintesDe: (cle: string) => ReadonlySet<string>): ReleveDesCollections['libraries'] {
  const parCle = new Map<string, { collection: VariableCollection; atteintes: number }[]>();
  for (const collection of lecture.collectionsDistantes) {
    if (estUneExtension(collection)) continue;
    const nombre = lecture.variablesDistantes.filter((variable) => variable.variableCollectionId === collection.id && atteintesDe(collection.key).has(variable.id)).length;
    const versions = parCle.get(collection.key) ?? [];
    versions.push({ collection, atteintes: nombre });
    parCle.set(collection.key, versions);
  }
  return [...parCle.entries()].map(([key, versions]) => {
    const principale = versionPrincipale(versions.map(({ collection, atteintes: nombre }) => ({ collection, nombre })));
    return {
      key, nom: principale.collection.name, modes: principale.collection.modes,
      ...(lecture.nomsDeLibrary?.[key] ? { nomDeLibrary: lecture.nomsDeLibrary[key] } : {}),
      nombreDeVariables: versions.reduce((somme, version) => somme + version.atteintes, 0),
    };
  });
}

function dossierDe(variable: Variable, collection: VariableCollection): Pick<DossierDeCollection, 'segment' | 'nom'> | undefined {
  const prefixe = prefixeDeCollection(collection.name);
  const segments = cheminRelatif(variable, collection).split('.');
  if (segments.length < 2) return undefined;
  const nomNormalise = cheminCitable(normalizeName(variable.name));
  let sauter = prefixe && nomNormalise.startsWith(`${prefixe}.`) ? prefixe.split('.').length : 0;
  for (const nom of variable.name.split('/')) {
    const normalise = cheminCitable(normalizeName(nom));
    if (!normalise) continue;
    if (sauter > 0) {
      sauter -= normalise.split('.').length;
      continue;
    }
    return { segment: segments[0], nom };
  }
  return undefined;
}

function extensionsDe(parentId: string, etendues: ExtendedVariableCollection[], vus = new Set<string>()): ExtensionRelevee[] {
  return etendues.filter((collection) => collection.parentVariableCollectionId === parentId && !vus.has(collection.id))
    .map((collection) => ({
      id: collection.id, nom: collection.name, parentId,
      descendantes: extensionsDe(collection.id, etendues, new Set([...vus, collection.id])),
    }));
}

/** Les collections locales sans les extensions, dans l'ordre de la lecture ; leurs clés identifient le fichier sur le poste. */
export function collectionsRacines(lecture: LectureDesVariables): VariableCollection[] {
  return lecture.collections.filter((collection) => !estUneExtension(collection));
}

/**
 * Garde toutes les collections pour la liste. Les identifiants exportés bornent
 * les constats et le nombre de variables distantes atteintes. Sans périmètre,
 * chaque variable locale publiable sert d'origine. Le relevé n'écrit pas dans la lecture.
 */
export function releverLesCollections(
  lecture: LectureDesVariables,
  variablesExportees: ReadonlySet<string> = new Set(lecture.variables.map(({ id }) => id)),
  choisis: {
    /** Les collections locales avec leurs seuls modes publiés : un mode exclu n'ouvre aucune chaîne. */
    readonly collections?: VariableCollection[];
    /** La lecture réduite aux styles choisis. */
    readonly styles?: LectureDesVariables;
    /** Les `key` des libraries cochées. Le nombre d'une library décochée est celui qu'elle publierait, toutes les libraries cochées. */
    readonly cochees?: ReadonlySet<string>;
  } = {},
): ReleveDesCollections {
  const locales = collectionsRacines(lecture);
  const etendues = lecture.collections.filter(estUneExtension).map(commeExtension);
  const collections = new Map([...lecture.collections, ...lecture.collectionsDistantes].map((collection) => [collection.id, collection]));
  const variables = new Map([...lecture.variables, ...lecture.variablesDistantes].map((variable) => [variable.id, variable]));
  const collectionsLocales = new Map(lecture.collections.map((collection) => [collection.id, collection]));
  const index = indexVariables(lecture.variables, collectionsLocales);
  const easingsEcartees = ecarterLesEasingsSansCourbe(index, {
    collectionById: collectionsLocales, variableById: variables, pathById: index.pathById,
  }, []);
  const { axes } = axesDesCollections(lecture.collections);
  const origines = [...index.variableByPath.values()].filter(({ id }) => variablesExportees.has(id));
  const constats: ConstatDeCollection[] = [];
  const distantes = new Set(lecture.variablesDistantes.map(({ id }) => id));
  const origineDe = (variable: Variable): OrigineLocale => ({
    id: variable.id, nom: variable.name, collectionId: variable.variableCollectionId,
    collectionNom: collections.get(variable.variableCollectionId)?.name ?? '',
  });

  for (const { variable, cible } of releverLesAliasesManquants(
    lecture.collections, collectionsLocales, index.variableByPath.values(), axes, easingsEcartees,
  )) {
    if (!variablesExportees.has(variable.id) || distantes.has(cible) || cleDeBibliotheque(cible) !== null) continue;
    constats.push({ genre: 'alias-sans-cible', cibleId: cible, bloquant: false, variables: [origineDe(variable)] });
  }

  const collectionsPubliees = choisis.collections ?? lecture.collections;
  const perimetre = { collections: collectionsPubliees, variables: lecture.variables.filter(({ id }) => variablesExportees.has(id)) };
  const lesStyles = choisis.styles ?? lecture;
  const cochees = choisis.cochees ?? new Set<string>();
  const atteintes = variablesDeLibraryAtteintes(lesStyles, cochees, perimetre);
  const toutes = new Set(lecture.collectionsDistantes.map(({ key }) => key));
  const atteintesSiCochees = [...toutes].every((cle) => cochees.has(cle)) ? atteintes : variablesDeLibraryAtteintes(lesStyles, toutes, perimetre);
  const blocages = new Map<string, ConstatDeCollection>();
  const bloquer = (genre: ConstatDeCollection['genre'], cibleId: string, origine: Variable) => {
    const cle = `${genre}\u0000${cibleId}`;
    let constat = blocages.get(cle);
    if (!constat) {
      constat = { genre, cibleId, bloquant: true, variables: [] };
      blocages.set(cle, constat);
    }
    if (!constat.variables.some(({ id }) => id === origine.id)) constat.variables.push(origineDe(origine));
  };

  const racines = new Map(collectionsPubliees.map((collection) => [collection.id, collection]));
  parcourirLesChaines(origines, { racines, connues: collections, variables, axes: axesDesCollections(collectionsPubliees).axes }, (origine, id, variable) => {
    if (!variable) {
      if (cleDeBibliotheque(id) !== null) bloquer('variable-de-library-illisible', id, origine);
      return;
    }
    if (!collections.has(variable.variableCollectionId) && distantes.has(id)) bloquer('collection-de-library-illisible', variable.variableCollectionId, origine);
  }, (variable) => {
    const proprietaire = lecture.collectionsDistantes.find(({ id }) => id === variable.variableCollectionId);
    // Même règle que `variablesDeLibraryAtteintes` : une copie que le fichier ne publie pas se traverse sans s'élargir.
    return proprietaire !== undefined && !estUneExtension(proprietaire) && cochees.has(proprietaire.key)
      && lecture.autresCopies?.[variable.id] === undefined;
  });

  const dossiersParVariable = new Map<string, Pick<DossierDeCollection, 'segment' | 'nom'>>();
  for (const variable of variables.values()) {
    const collection = collections.get(variable.variableCollectionId);
    const dossier = collection && dossierDe(variable, collection);
    if (dossier) dossiersParVariable.set(variable.id, dossier);
  }
  const citations = new Map<string, Set<string>>();
  for (const variable of variables.values()) {
    const valeurs = [...Object.values(variable.valuesByMode)];
    for (const extension of etendues) valeurs.push(...Object.values(extension.variableOverrides[variable.id] ?? {}));
    for (const valeur of valeurs) {
      for (const alias of aliasCites(valeur)) {
        const cible = variables.get(alias.id);
        const dossier = dossiersParVariable.get(alias.id);
        if (!cible || !dossier) continue;
        if (cible.variableCollectionId === variable.variableCollectionId
          && dossiersParVariable.get(variable.id)?.segment === dossier.segment) continue;
        const cle = `${cible.variableCollectionId}\u0000${dossier.segment}`;
        if (!citations.has(cle)) citations.set(cle, new Set());
        citations.get(cle)!.add(variable.id);
      }
    }
  }

  const styles = releverLesStyles(lecture);
  return {
    collections: locales.map((collection) => {
      const membres = lecture.variables.filter((variable) => variable.variableCollectionId === collection.id);
      const dossiers = new Map<string, DossierDeCollection>();
      for (const variable of membres) {
        const dossier = dossiersParVariable.get(variable.id);
        if (!dossier) continue;
        if (!dossiers.has(dossier.segment)) dossiers.set(dossier.segment, {
          ...dossier, nombreDeVariables: 0,
          nombreDeVariablesQuiCitent: citations.get(`${collection.id}\u0000${dossier.segment}`)?.size ?? 0,
        });
        dossiers.get(dossier.segment)!.nombreDeVariables++;
      }
      return {
        id: collection.id, key: collection.key, nom: collection.name, prefixe: prefixeDeCollection(collection.name),
        modes: collection.modes, modeParDefaut: collection.defaultModeId, nombreDeVariables: membres.length,
        extensions: extensionsDe(collection.id, etendues.filter((candidate) => candidate.rootVariableCollectionId === collection.id)),
        dossiers: [...dossiers.values()],
      };
    }),
    libraries: librariesParCle(lecture, (cle) => (cochees.has(cle) ? atteintes : atteintesSiCochees)),
    ...(styles.length ? { styles } : {}),
    constats: [...constats, ...blocages.values()],
  };
}
