/**
 * La ligne de la garantie 9
 * (page/foreground sur surface/default et surface/hover) doit porter le libellé
 * « Texte de la page sur un fond teinté », distinct de celui de la garantie 5.
 * La carte se rend sans navigateur : un DOM réduit tient lieu de `document`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { recetteParDefaut } from 'ucm-couleur';

import { analyserPalette } from '../src/analyse';
import { ajouter, nouvellePalette } from '../src/edition';
import { creerLocalisation } from '../src/ui/localisation';
import { creerVuesGaranties } from '../src/ui/garanties';

class Texte {
  parentNode: Noeud | null = null;
  constructor(public data: string) {}
  get textContent(): string { return this.data; }
}

class Noeud {
  childNodes: (Noeud | Texte)[] = [];
  parentNode: Noeud | null = null;
  attributs = new Map<string, string>();
  dataset: Record<string, string> = {};
  classes = new Set<string>();
  style: Record<string, unknown> = { setProperty: () => {} };
  className = '';
  hidden = false;
  tabIndex = -1;
  type = '';
  title = '';
  id = '';
  value = '';
  checked = false;
  disabled = false;
  name = '';
  classList = {
    add: (...noms: string[]) => { for (const nom of noms) this.classes.add(nom); },
    remove: (...noms: string[]) => { for (const nom of noms) this.classes.delete(nom); },
    toggle: (nom: string, force?: boolean) => { const mettre = force ?? !this.classes.has(nom); if (mettre) this.classes.add(nom); else this.classes.delete(nom); return mettre; },
    contains: (nom: string) => this.classes.has(nom),
  };
  constructor(readonly tagName: string) {}
  get children(): Noeud[] { return this.childNodes.filter((n): n is Noeud => n instanceof Noeud); }
  get textContent(): string { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(valeur: string) { this.replaceChildren(new Texte(valeur)); }
  private adopter(enfants: (Noeud | Texte | string)[]): (Noeud | Texte)[] {
    return enfants.map((e) => { const n = typeof e === 'string' ? new Texte(e) : e; n.parentNode = this; return n; });
  }
  append(...enfants: (Noeud | Texte | string)[]): void { this.childNodes.push(...this.adopter(enfants)); }
  appendChild(enfant: Noeud | Texte): Noeud | Texte { this.append(enfant); return enfant; }
  prepend(...enfants: (Noeud | Texte | string)[]): void { this.childNodes.unshift(...this.adopter(enfants)); }
  replaceChildren(...enfants: (Noeud | Texte | string)[]): void { this.childNodes = this.adopter(enfants); }
  remove(): void {}
  setAttribute(nom: string, valeur: string): void { this.attributs.set(nom, valeur); }
  getAttribute(nom: string): string | null { return this.attributs.get(nom) ?? null; }
  removeAttribute(nom: string): void { this.attributs.delete(nom); }
  toggleAttribute(nom: string, force?: boolean): void { if (force ?? !this.attributs.has(nom)) this.attributs.set(nom, ''); else this.attributs.delete(nom); }
  hasAttribute(nom: string): boolean { return this.attributs.has(nom); }
  addEventListener(): void {}
  removeEventListener(): void {}
  focus(): void {}
  scrollIntoView(): void {}
  closest(): null { return null; }
  querySelector(): null { return null; }
  querySelectorAll(): Noeud[] { return []; }
  a(classe: string): boolean { return this.className.split(' ').includes(classe) || this.classes.has(classe); }
  tous(): Noeud[] { return this.children.flatMap((enfant) => [enfant, ...enfant.tous()]); }
}

const monde = globalThis as unknown as Record<string, unknown>;
monde.document = {
  createElement: (balise: string) => new Noeud(balise),
  createElementNS: (_ns: string, balise: string) => new Noeud(balise),
  createTextNode: (texte: string) => new Texte(texte),
  documentElement: new Noeud('html'),
};
monde.MutationObserver = class { observe(): void {} };
monde.ResizeObserver = class { observe(): void {} };
monde.HTMLInputElement = class {};
monde.Element = Noeud;

const recetteVide = recetteParDefaut();
const palette = nouvellePalette(recetteVide, 'p-0000000a', '#1E6FD9', 2)!;
const recette = ajouter(recetteVide, palette);
const analyse = analyserPalette(recette, palette);

const i18n = creerLocalisation('fr');
const { createGaranties } = creerVuesGaranties(i18n);

function ligneDeLaGarantie(racine: Noeud, numero: number): Noeud | undefined {
  return racine.tous().find((n) => n.dataset.garantie === String(numero));
}

function sousTitre(ligne: Noeud): string {
  const qui = ligne.children.find((n) => n.a('garantie-qui'))!;
  return qui.children.filter((n) => n.a('ligne-secondaire'))[0].textContent;
}

test('la ligne de la garantie 9 dit « Texte de la page sur un fond teinté », distincte de la garantie 5', () => {
  const carte = createGaranties({ ouvrir() {}, montrerLeTheme() {}, themeDAvant: () => null, revenirAuTheme() {} });
  carte.afficher({ recette, palette, analyse, mode: 'light' });
  const racine = carte.element as unknown as Noeud;
  const g5 = ligneDeLaGarantie(racine, 5);
  const g9 = ligneDeLaGarantie(racine, 9);
  const g8 = ligneDeLaGarantie(racine, 8);
  assert.ok(g5 && g9 && g8, 'les lignes 5, 8 et 9 sont rendues');
  assert.equal(sousTitre(g8), 'Texte des fonds teintés à l’appui', 'contrôle : la garantie 8 atteint son libellé propre');
  assert.notEqual(sousTitre(g9), sousTitre(g5), 'les garanties 5 et 9 ont des sous-titres distincts');
  assert.equal(sousTitre(g9), 'Texte de la page sur un fond teinté');
  assert.notEqual(g9.getAttribute('aria-label'), null);
  assert.match(g9.getAttribute('aria-label')!, /Texte de la page sur un fond teinté/);
});
