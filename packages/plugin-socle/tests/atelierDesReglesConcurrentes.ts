/** Arbre Figma inventé dont les attentes peuvent modifier les textes et les conteneurs. */
import { CALQUES_DU_KIT_DE_REGLES } from '@ucm-kit/core/referentiel';

export { CALQUES_DU_KIT_DE_REGLES };

/** Place le composant inventé et son bloc sur la même page. */
export function pageDesRegles() {
  const a = atelierDesRegles();
  const page = a.node('PAGE', 'Documentation');
  const composant = a.node('COMPONENT_SET', 'Banniere', [], { absoluteBoundingBox: null });
  page.appendChild(composant);
  page.appendChild(a.conteneur);
  return { ...a, page, composant };
}

/** Pose une règle Size et rend les objets que les attentes peuvent modifier. */
export function poserUneSection(a: ReturnType<typeof atelierDesRegles>) {
  const section = a.section.createInstance();
  const regle = a.regle.createInstance();
  section.findOne((n: any) => n.type === 'SLOT').appendChild(regle);
  a.conteneur.findOne((n: any) => n.type === 'SLOT').appendChild(section);
  const description = regle.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.contenu);
  return { section, regle, description };
}

export function atelierDesRegles() {

  const registre = new Map<string, any>();
  let compteur = 0;
  const node = (type: string, name: string, children: any[] = [], extra: any = {}): any => {
    const n: any = { id: `regles-${++compteur}`, type, name, children, parent: null, ...extra };
    const tous = (): any[] => n.children.flatMap((e: any) => [e, ...e.findAll(() => true)]);
    n.findAll = (filtre: any) => tous().filter(filtre);
    n.findOne = (filtre: any) => tous().find(filtre) ?? null;
    n.remove = () => { if (n.parent) n.parent.children.splice(n.parent.children.indexOf(n), 1); n.parent = null; n.removed = true; registre.delete(n.id); };
    n.insertChild = (rang: number, enfant: any) => { if (enfant.parent) enfant.parent.children.splice(enfant.parent.children.indexOf(enfant), 1); n.children.splice(rang, 0, enfant); enfant.parent = n; };
    n.appendChild = (enfant: any) => n.insertChild(n.children.length, enfant);
    children.forEach(e => { e.parent = n; });
    registre.set(n.id, n);
    return n;
  };
  const texte = (name: string, characters: string) => node('TEXT', name, [], { characters, hasMissingFont: false, fontName: { family: 'Inter', style: 'Regular' }, getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }] });
  const copier = (n: any): any => n.type === 'TEXT' ? texte(n.name, n.characters) : node(n.type, n.name, n.children.map(copier));
  const maitre = (name: string, children: any[]): any => {
    const n = node('COMPONENT', name, children);
    n.createInstance = () => node('INSTANCE', name, children.map(copier), { getMainComponentAsync: async () => n });
    return n;
  };
  const section = maitre('Section=prop', [node('SLOT', 'Rules-Wrapper')]);
  const regle = maitre('Type=@prop', [texte(CALQUES_DU_KIT_DE_REGLES.cible, 'Size'), texte(CALQUES_DU_KIT_DE_REGLES.contenu, 'Description initiale')]);
  const conteneur = node('INSTANCE', 'Règles', [texte(CALQUES_DU_KIT_DE_REGLES.nomDuComposant, ''), node('SLOT', 'Sections-Wrapper')]);
  const sources = { maitre: conteneur, aRemplir: null, sections: new Map([['prop', section]]), regles: new Map([['prop', regle]]), separateur: null };
  const api: any = { loadFontAsync: async () => {}, getNodeByIdAsync: async (id: string) => registre.get(id) ?? null };
  return { node, texte, maitre, section, regle, conteneur, sources, api };
}
