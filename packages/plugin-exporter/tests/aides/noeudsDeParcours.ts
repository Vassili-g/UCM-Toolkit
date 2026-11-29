/** Les faux nodes des tests qui cherchent un `.componentRules` : une descendance qui se parcourt comme dans Figma. */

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
