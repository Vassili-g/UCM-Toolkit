/** L'adaptateur ne conserve aucun nœud dans l'inventaire envoyé à l'interface. */
import { CLES_PARTAGEES_DE_PALETTES, CLE_NOMMAGE_DE_PALETTES, ESPACE_PARTAGE } from '@ucm-kit/core/referentiel';
import { CLE_RECETTE, classerLEnveloppeDeLaRecette, lireLaMarqueDeNommage, marqueurDePaletteLu } from '@ucm-kit/core/protocoles';
import { couleurComposee } from 'ucm-plugin-socle/src/composant/variables';
import type { LocalesLues } from '../lecture';
import { lireLeSuiviDePalettes, type LecteurDeVariable, type PortDeLecture } from './lecture';

/**
 * Lit alias, protection et palette sur des variables déjà rendues par Figma, sans attente. Une variable est protégée quand sa donnée
 * partagée `palette` n'est pas vide (variable créée par Palettes) ou quand le suivi racine `variables` de Palettes la liste
 * (variable reprise). La donnée racine se lit une fois, à la création du lecteur ; la donnée de chaque variable se lit une fois aussi.
 * La marque `nommage` de Palettes (racine de `ESPACE_PARTAGE`) se lit une fois aussi.
 *
 * Une lecture refusée n'est pas une absence. Quand le suivi racine ou la donnée `palette` d'une variable ne se lit pas, une variable
 * de couleur sans marqueur peut être reprise par Palettes : elle est `indecidable`. Palettes ne crée, ne relève et ne reprend que des
 * variables `COLOR` ; un `resolvedType` absent compte pour une couleur possible.
 */
export function lecteurDeVariablesFigma(api: PluginAPI, variables: readonly Variable[]): LecteurDeVariable {
  const lues = new Map(variables.map((variable) => [variable.id, variable]));
  const suivi = lireLeSuiviDePalettes(() => api.root.getSharedPluginData(ESPACE_PARTAGE, CLES_PARTAGEES_DE_PALETTES.variables));
  const marque = lireLaMarqueDeNommage(() => api.root.getSharedPluginData(ESPACE_PARTAGE, CLE_NOMMAGE_DE_PALETTES));
  /** `null` : la lecture de la donnée `palette` de la variable a été refusée. */
  const palettes = new Map<string, string | null>();
  const palette = (variable: { readonly id: string }): string | null => {
    let lue = palettes.get(variable.id);
    if (lue === undefined) {
      try { lue = lues.get(variable.id)?.getSharedPluginData(ESPACE_PARTAGE, CLES_PARTAGEES_DE_PALETTES.palette) ?? ''; } catch { lue = null; }
      palettes.set(variable.id, lue);
    }
    return lue;
  };
  const protegee = (variable: { readonly id: string }): boolean => (suivi.etat === 'lu' && suivi.ids.has(variable.id)) || marqueurDePaletteLu(palette(variable) ?? '') !== null;
  const peutEtreUneCouleur = (variable: { readonly id: string }): boolean => {
    const type = lues.get(variable.id)?.resolvedType;
    return type === undefined || type === 'COLOR';
  };
  return {
    cibleAlias: (variable) => {
      const premier = Object.values(lues.get(variable.id)?.valuesByMode ?? {})[0];
      if (typeof premier === 'object' && premier !== null && 'type' in premier && premier.type === 'VARIABLE_ALIAS') return premier.id;
      // Une couleur composée vise la variable de sa couleur ; son opacité aliasée ne compte pas pour la cible commune d'une question.
      const couleur = couleurComposee(premier)?.couleur;
      return couleur && 'alias' in couleur ? couleur.alias.id : undefined;
    },
    protegee,
    palette: (variable) => marqueurDePaletteLu(palette(variable) ?? '') ?? undefined,
    indecidable: (variable) => peutEtreUneCouleur(variable) && !protegee(variable) && (suivi.etat === 'refuse' || palette(variable) === null),
    marqueDePalettes: () => marque,
  };
}

/**
 * Le fond du thème Light que la recette de Palettes règle, en `#RRGGBB` majuscules. `null` quand la recette manque, ne se lit pas,
 * est d'un format que le kit ne classe pas ou ne porte pas de fond Light valide : Architect ne compare alors rien.
 */
export function lireLeFondClairDeLaRecette(lire: () => string): string | null {
  let texte: string;
  try { texte = lire(); } catch { return null; }
  const recette = classerLEnveloppeDeLaRecette(texte);
  if (recette.etat !== 'courante' && recette.etat !== 'ancienne') return null;
  const fonds = recette.valeur.fonds as { readonly light?: unknown } | undefined;
  const clair = fonds?.light;
  return typeof clair === 'string' && /^#[0-9a-f]{6}$/i.test(clair) ? clair.toUpperCase() : null;
}

/** Le fond Light de la recette de Palettes lu dans les données partagées du document. */
export const fondClairDeLaRecetteDeFigma = (api: PluginAPI): string | null =>
  lireLeFondClairDeLaRecette(() => api.root.getSharedPluginData(ESPACE_PARTAGE, CLE_RECETTE));

/**
 * Les variables lues restent en mémoire le temps du geste, pour que l'alias et la protection se lisent par lots.
 *
 * `localesEnCours` rend les objets locaux que le relevé du mode Tokens est en train de lire, ou `null` : `locales` les reprend, et
 * n'appelle alors ni `getLocalVariableCollectionsAsync` ni `getLocalVariablesAsync`. Un port sans `localesEnCours` lit Figma.
 */
export function creerPortDeLecture(api: PluginAPI, localesEnCours?: () => Promise<LocalesLues | null>): PortDeLecture {
  let lecteur: LecteurDeVariable | undefined;
  return {
    collections: () => api.variables.getLocalVariableCollectionsAsync(),
    variables: async () => {
      const variables = await api.variables.getLocalVariablesAsync();
      lecteur = lecteurDeVariablesFigma(api, variables);
      return variables;
    },
    locales: async () => {
      // Ces objets sont ceux que Figma a rendus au relevé : le lecteur y lit la donnée partagée à la demande, comme sur les siens.
      const reprises = await localesEnCours?.().catch(() => null) ?? null;
      const [collections, variables] = reprises
        ? [reprises.collections, reprises.variables as unknown as readonly Variable[]]
        : await Promise.all([api.variables.getLocalVariableCollectionsAsync(), api.variables.getLocalVariablesAsync()]);
      lecteur = lecteurDeVariablesFigma(api, variables);
      return { collections, variables, ...(reprises ? { viaUneAutreLecture: true as const } : {}) };
    },
    cibleAlias: (variable) => lecteur?.cibleAlias(variable),
    protegee: (variable) => lecteur?.protegee(variable) ?? false,
    palette: (variable) => lecteur?.palette(variable),
    indecidable: (variable) => lecteur?.indecidable?.(variable) ?? false,
    marqueDePalettes: () => lecteur?.marqueDePalettes?.() ?? 'absente',
  };
}
