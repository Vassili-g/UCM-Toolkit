/**
 * Le mode qui porte le nom d'un dossier : le nom exact d'abord, puis sans casse ni espaces de bord (`XS` et `xs`). C'est la seule égalité de
 * noms admise en structure libre : elle propose « tel dossier suit tel mode », et le designer change la proposition dans la Configuration.
 */
export function modeDuDossier<M extends { readonly nom: string }>(modes: readonly M[], dossier: string): M | undefined {
  const normal = (nom: string): string => nom.trim().toLowerCase();
  return modes.find(({ nom }) => nom === dossier) ?? modes.find(({ nom }) => normal(nom) === normal(dossier));
}
