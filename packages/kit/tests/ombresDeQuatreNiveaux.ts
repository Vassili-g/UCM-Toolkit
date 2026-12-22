/**
 * Une library inventée de quatre ombres, chacune liée aux variables de son groupe (`ombres/n1` à `ombres/n4`), et l'écart que les
 * tests du champ hors du groupe posent : l'étalement de la quatrième lié à `ombres/n1/etalement`. Le test du kit et celui d'Architect la lisent.
 */
import type { CatalogueDeReference, LiaisonDeStyle, StyleDOmbreLu, VariableDuCatalogue } from '../src/controles/index.js';

export const NIVEAUX = ['n1', 'n2', 'n3', 'n4'] as const;

/** Les champs liés dans la collection des longueurs : le nom Figma, le dossier de la variable et la clé de `EffetLu`. */
const LONGUEURS = [['offsetX', 'decalage-x', 'x'], ['offsetY', 'decalage-y', 'y'], ['radius', 'flou', 'flou'], ['spread', 'etalement', 'etalement']] as const;

/** La valeur d'une variable de longueur : 2 pour `n1`, 4 pour `n2`, 6 pour `n3`, 8 pour `n4`. */
const valeurDuNiveau = (rang: number): number => (rang + 1) * 2;

export function catalogueDesNiveaux(plus: readonly VariableDuCatalogue[] = [], retouche: (variable: VariableDuCatalogue) => VariableDuCatalogue | null = (variable) => variable): CatalogueDeReference {
  const longueurs = NIVEAUX.flatMap((niveau, rang) => LONGUEURS.map(([, dossier]): VariableDuCatalogue => ({
    cle: `${niveau}-${dossier}`, nom: `ombres/${niveau}/${dossier}`, collection: 'c:relief', type: 'FLOAT', etat: 'presente', scopes: ['EFFECT_FLOAT'],
    valeurs: { jour: { valeur: valeurDuNiveau(rang) }, nuit: { valeur: valeurDuNiveau(rang) } },
  })));
  return {
    version: 1, library: null, architecture: 'libre',
    collections: [
      { cle: 'c:relief', nom: 'Relief', role: null, etat: 'lue', modes: [{ id: 'jour', nom: 'Jour' }, { id: 'nuit', nom: 'Nuit' }], modeParDefaut: 'jour' },
      { cle: 'c:teinte', nom: 'Teinte', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Unique' }], modeParDefaut: 'm' },
    ],
    variables: [
      ...longueurs.flatMap((variable) => retouche(variable) ?? []),
      { cle: 'voile', nom: 'voile', collection: 'c:teinte', type: 'COLOR', etat: 'presente', scopes: ['EFFECT_COLOR'], valeurs: { m: { valeur: { r: 0, g: 0, b: 0, a: 0.2 } } } },
      ...plus,
    ],
  };
}

/** La liaison d'un champ à la variable de clé `cle` du catalogue. */
export function liaisonVers(catalogue: CatalogueDeReference, champ: string, cle: string): LiaisonDeStyle {
  const variable = catalogue.variables.find((candidate) => candidate.cle === cle)!;
  const collection = catalogue.collections.find((candidate) => candidate.cle === variable.collection)!;
  return { champ, variable: { id: `id-${cle}`, cle, nom: variable.nom, collection: collection.nom, type: variable.type as 'FLOAT', distante: false } };
}

/** Les quatre ombres : `ecarts` remplace, pour un niveau et un champ, la clé de la variable liée. */
export function ombresDesNiveaux(catalogue: CatalogueDeReference, ecarts: Readonly<Record<string, string>> = { 'n4.spread': 'n1-etalement' }): StyleDOmbreLu[] {
  return NIVEAUX.map((niveau, rang) => {
    const liaisons = [liaisonVers(catalogue, 'color', 'voile'), ...LONGUEURS.map(([champ, dossier]) => liaisonVers(catalogue, champ, ecarts[`${niveau}.${champ}`] ?? `${niveau}-${dossier}`))];
    const valeurs = Object.fromEntries(LONGUEURS.map(([, , propriete]) => [propriete, valeurDuNiveau(rang)])) as { x: number; y: number; flou: number; etalement: number };
    return {
      sorte: 'ombre', id: `S:${niveau}`, nom: `Ombre/${niveau}`,
      effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0, a: 0.2 }, ...valeurs, liees: liaisons.map(({ champ }) => champ), liaisons }],
    };
  });
}
