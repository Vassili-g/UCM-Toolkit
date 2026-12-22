/**
 * Le seul changement de sélection du plugin : sélectionner les layers d'un
 * constat. Les layers qui n'existent plus ou qui ne sont pas sur la page
 * courante sont laissés de côté ; sans layer restant, la sélection ne change pas. Une fois la
 * sélection posée, la vue se centre sur elle ; un centrage refusé ne change pas le résultat.
 *
 * `changerDePage` mène à la page du premier layer trouvé quand elle n'est pas la courante : seul un bloc de règles le demande, car il est
 * souvent sur la page d'un autre composant.
 *
 * `retenir` reçoit les identifiants posés, pour que le `selectionchange` qui suit
 * porte `origine: 'plugin'` et ne périme pas l'analyse.
 */

export interface LayerSelectionnable {
  readonly id: string;
  readonly type: string;
  readonly parent: LayerSelectionnable | null;
  readonly removed?: boolean;
}

export interface PageSelectionnable {
  readonly id: string;
  selection: readonly LayerSelectionnable[];
}

/** Ce que la sélection demande à Figma : les doubles des tests le remplacent. */
export interface ApiDeSelection {
  readonly currentPage: PageSelectionnable;
  /** Demandé seulement avec `changerDePage`. */
  setCurrentPageAsync?(page: PageSelectionnable): Promise<void>;
  readonly viewport: { scrollAndZoomIntoView(nodes: readonly LayerSelectionnable[]): void };
  getNodeByIdAsync(id: string): Promise<LayerSelectionnable | null>;
}

function pageDuLayer(layer: LayerSelectionnable): LayerSelectionnable | null {
  let courant: LayerSelectionnable | null = layer;
  while (courant && courant.type !== 'PAGE') courant = courant.parent;
  return courant;
}

/** Sélectionne les layers qui existent encore sur la page courante, ou sur la page du premier avec `changerDePage`, et rend leurs identifiants. */
export async function selectionnerLesLayers(
  ids: readonly string[],
  retenir: (ids: readonly string[]) => void,
  api: ApiDeSelection = figma as unknown as ApiDeSelection,
  { changerDePage = false }: { readonly changerDePage?: boolean } = {},
): Promise<string[]> {
  const trouves: LayerSelectionnable[] = [];
  for (const id of new Set(ids)) {
    try {
      const layer = await api.getNodeByIdAsync(id);
      if (layer && !layer.removed) trouves.push(layer);
    } catch {
      // Un layer illisible n'est pas sélectionné.
    }
  }
  const page = changerDePage && trouves.length > 0 ? pageDuLayer(trouves[0]) as unknown as PageSelectionnable | null : null;
  const visee = page?.id ?? api.currentPage.id;
  const layers = trouves.filter((layer) => pageDuLayer(layer)?.id === visee);
  if (layers.length === 0) return [];
  const posees = layers.map((layer) => layer.id);
  try {
    if (page !== null && page.id !== api.currentPage.id) {
      // La sélection se pose avant de changer de page : les deux événements qui suivent lisent la même, celle du plugin.
      page.selection = layers;
      retenir(posees);
      await api.setCurrentPageAsync!(page);
      api.currentPage.selection = layers;
    } else {
      api.currentPage.selection = layers;
      retenir(posees);
    }
  } catch {
    return [];
  }
  try {
    api.viewport.scrollAndZoomIntoView(layers);
  } catch {
    // La sélection est posée : un centrage refusé ne la défait pas.
  }
  return posees;
}
