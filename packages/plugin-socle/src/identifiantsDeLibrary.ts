/**
 * La clé publiée que porte l'identifiant Figma d'une variable ou d'une collection de library. Figma écrit
 * `VariableID:<clé>/<node>` et `VariableCollectionId:<clé>/<node>` pour un élément de library, `VariableID:<node>` pour un
 * élément local. Module sans dépendance : le sandbox et l'interface des plugins l'importent.
 */

/** La clé de la variable de library ; `null` pour un identifiant local ou d'une autre forme. */
export function cleDeBibliotheque(id: string): string | null {
  return /^VariableID:([^/:]+)\//.exec(id)?.[1] ?? null;
}

/** La clé de la collection de library ; `null` pour un identifiant local ou d'une autre forme. */
export function cleDeCollectionDeBibliotheque(id: string): string | null {
  return /^VariableCollectionId:([^/:]+)\//.exec(id)?.[1] ?? null;
}
