/** Catalogue local inventé, mutable, partagé par les tests de la question et de son écriture. */
import { atelierDesRegles } from './atelierDesReglesConcurrentes';

export function atelierDeVarianteFixe() {
  const a = atelierDesRegles();
  const page = a.node('PAGE', 'Atelier');
  const catalogue = a.node('COMPONENT_SET', '.ruleItem', [], { remote: false, layoutMode: 'NONE', width: 400, height: 160,
    // `resize` appliquerait les contraintes des variantes voisines : seul `resizeWithoutConstraints` les laisse en place.
    resize() { throw new Error('resize déplace les variantes'); }, resizeWithoutConstraints(w: number, h: number) { this.width = w; this.height = h; } });
  page.appendChild(catalogue);
  let copies = 0;
  const copier = (n: any): any => a.node(n.type, n.name, n.children.map(copier), n.type === 'TEXT' ? {
    characters: n.characters, hasMissingFont: false, fontName: n.fontName, getRangeAllFontNames: n.getRangeAllFontNames,
  } : {});
  const variante = (tag: string, y: number, parent: any = catalogue): any => {
    const m = a.maitre(`Kind=@${tag}, Density=air`, [a.texte(`@${tag}`, `@${tag}`), a.texte('prop', '[À compléter]'), a.texte('content', '[À compléter] Aide')]);
    Object.assign(m, { remote: false, x: 0, y, width: 400, height: 60 });
    Object.defineProperty(m, 'variantProperties', { get: () => Object.fromEntries(m.name.split(', ').map((s: string) => s.split('='))) });
    m.createInstance = () => a.node('INSTANCE', m.name, m.children.map(copier), { getMainComponentAsync: async () => m, variantProperties: m.variantProperties });
    m.clone = () => {
      copies += 1;
      // Figma pose toujours la copie d'un composant sur la page courante, jamais dans le jeu de l'original.
      const copie = variante(tag, m.y, page);
      copie.name = m.name;
      return copie;
    };
    parent.appendChild(m);
    return m;
  };
  const defaut = variante('default', 20);
  const prop = variante('prop', 100);
  const maitre = a.maitre('.componentRules', [a.texte('component-name', '[À compléter]'), a.node('SLOT', 'Sections-Wrapper')]);
  page.appendChild(maitre);
  const section = a.maitre('Section=choix', [a.node('SLOT', 'Rules-Wrapper')]);
  a.node('COMPONENT_SET', '.rulesSection', [section]);
  const sectionExemple = section.createInstance();
  sectionExemple.children[0].appendChild(defaut.createInstance());
  maitre.children[1].appendChild(sectionExemple);
  a.conteneur.name = '.componentRules';
  a.conteneur.children[0].characters = 'Astre';
  page.appendChild(a.conteneur);
  const sources: any = { maitre, aRemplir: null, sections: new Map([['default', section], ['prop', section]]), regles: new Map([['default', defaut], ['prop', prop]]), separateur: null };
  const api = { ...a.api, root: a.node('DOCUMENT', 'Document', [page]), currentPage: page, mixed: Symbol('mixed'), skipInvisibleInstanceChildren: false };
  const poser = (tag: string, cible: string, description = 'Texte conservé') => {
    const s = section.createInstance();
    const r = (tag === 'default' ? defaut : prop).createInstance();
    r.findOne((n: any) => n.name === 'prop').characters = cible;
    r.findOne((n: any) => n.name === 'content').characters = description;
    s.children[0].appendChild(r);
    a.conteneur.children[1].appendChild(s);
    return r;
  };
  return { ...a, api, page, catalogue, variante, defaut, prop, maitre, section, sources, poser, copies: () => copies };
}
