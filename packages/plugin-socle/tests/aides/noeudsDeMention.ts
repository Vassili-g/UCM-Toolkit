/** Un nœud réduit, et un `document` qui le fabrique : de quoi dessiner une mention et lire ses classes, attributs, enfants et texte, sans navigateur. */
export class Noeud {
  classes = new Set<string>();
  enfants: Noeud[] = [];
  attributs = new Map<string, string>();
  ecouteurs = new Map<string, (() => void)[]>();
  texte = '';
  hidden = false;
  id = '';
  type = '';
  parent: Noeud | null = null;
  /** Les propriétés posées par `style.setProperty`, lues par `variables`. */
  variables = new Map<string, string>();
  readonly style = { setProperty: (nom: string, valeur: string) => { this.variables.set(nom, valeur); } };
  readonly classList = {
    add: (...noms: string[]) => noms.forEach((nom) => this.classes.add(nom)),
    contains: (nom: string) => this.classes.has(nom),
  };
  constructor(readonly balise: string) {}
  get className(): string { return [...this.classes].join(' '); }
  set className(valeur: string) { this.classes = new Set(valeur.split(/\s+/).filter(Boolean)); }
  get textContent(): string { return this.texte + this.enfants.map((enfant) => enfant.textContent).join(''); }
  set textContent(valeur: string) { this.texte = valeur; this.enfants = []; }
  append(...noeuds: Noeud[]): void { for (const noeud of noeuds) { noeud.parent = this; this.enfants.push(noeud); } }
  appendChild(noeud: Noeud): Noeud { this.append(noeud); return noeud; }
  replaceChildren(): void { this.enfants = []; this.texte = ''; }
  remove(): void { if (this.parent) this.parent.enfants = this.parent.enfants.filter((enfant) => enfant !== this); }
  setAttribute(nom: string, valeur: string): void { this.attributs.set(nom, valeur); }
  getAttribute(nom: string): string | null { return this.attributs.get(nom) ?? null; }
  addEventListener(type: string, ecouteur: () => void): void { this.ecouteurs.set(type, [...(this.ecouteurs.get(type) ?? []), ecouteur]); }
  click(): void { for (const ecouteur of this.ecouteurs.get('click') ?? []) ecouteur(); }
}

Object.defineProperty(globalThis, 'document', {
  configurable: true,
  value: { createElement: (balise: string) => new Noeud(balise), createElementNS: (_espace: string, balise: string) => new Noeud(balise),
    createTextNode: (texte: string) => Object.assign(new Noeud('#texte'), { texte }),
  },
});

export const descendants = (racine: Noeud): Noeud[] => racine.enfants.flatMap((enfant) => [enfant, ...descendants(enfant)]);
export const avecClasse = (racine: Noeud, classe: string): Noeud[] => descendants(racine).filter((enfant) => enfant.classes.has(classe));
