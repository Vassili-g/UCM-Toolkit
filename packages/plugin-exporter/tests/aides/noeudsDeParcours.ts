/** Les doubles de Figma et le parcours de leurs descendants dans les tests. */

/** Un faux node dont la descendance se parcourt comme dans Figma. */
export function noeud(
  type: string,
  name: string,
  enfants: any[] = [],
  extra: Record<string, unknown> = {},
  avecParents = false,
): any {
  const self: any = { type, name, id: `${type}:${name}`, children: enfants, ...extra };
  if (avecParents) for (const enfant of enfants) enfant.parent = self;
  const descendants = (n: any): any[] =>
    (n.children ?? []).flatMap((enfant: any) => [enfant, ...descendants(enfant)]);
  self.findAll = (predicat?: (n: any) => boolean) =>
    descendants(self).filter((n) => !predicat || predicat(n));
  self.findOne = (predicat: (n: any) => boolean) => descendants(self).find(predicat) ?? null;
  return self;
}

/** Un node qui écrit un nom dans son calque « component-name ». */
export function porteurDeNom(type: string, nomEcrit: string, nomDuNode = '.componentRules') {
  return noeud(type, nomDuNode, [
    noeud('TEXT', 'component-name', [], { characters: nomEcrit }),
  ]);
}

/** Parcourt les enfants dans l'ordre, avec le prédicat avant la descente. */
export function trouverDansLesDescendants(
  enfants: any[],
  predicat: (candidat: any) => boolean,
): any[] {
  const trouves: any[] = [];
  const visiter = (noeuds: any[]) => {
    for (const noeud of noeuds) {
      if (predicat(noeud)) trouves.push(noeud);
      visiter(noeud.children ?? []);
    }
  };
  visiter(enfants);
  return trouves;
}
