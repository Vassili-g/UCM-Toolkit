/** Les blocs de règles des documents inventés, pour le générateur commun et les familles à pièces. */
import type { Noeud, Spec } from './types';

type Creer = (id: string, type: string, nom: string, parent: string, props?: Record<string, any>) => Noeud;

/** Construit les règles dans le modèle ; l'appelant garde l'allocation des identifiants et les valeurs par défaut des calques. */
export function ecrireReglesDuBanc(n: Creer, numero: () => number, nom: string, page: string, axes: Spec['axes'], booleens: string[], icones: { nom: string; strict: boolean }[] = []): void {
  const idMaitre = numero();
  const master = n(`rules-main-${idMaitre}`, 'COMPONENT', '.componentRules', 'bibliotheque', { key: `cle-rules-${idMaitre + 1}`, remote: false, componentPropertyDefinitions: {} });
  const idRegle = numero();
  const ruleMaster = n(`rule-main-${idRegle}`, 'COMPONENT', '.ruleItem', 'bibliotheque', { key: `cle-rule-${idRegle + 1}`, remote: false, componentPropertyDefinitions: {} });
  const container = n(`rules-${numero()}`, 'INSTANCE', '.componentRules', page, { componentPropertyReferences: {}, componentProperties: {}, overrides: [] });
  container.main = master.id;
  n(`component-name-${numero()}`, 'TEXT', 'component-name', container.id, { characters: nom });
  const item = (tag: string) => {
    const r = n(`rule-${numero()}`, 'INSTANCE', '.ruleItem', container.id);
    r.main = ruleMaster.id;
    n(`tag-${numero()}`, 'TEXT', `@${tag}`, r.id, { characters: `@${tag}` });
    return r;
  };
  const rule = (tag: string, cible = '') => {
    const r = item(tag);
    n(`content-${numero()}`, 'TEXT', 'content', r.id, { characters: `Comportement de ${nom}` });
    if (cible) n(`prop-${numero()}`, 'TEXT', 'prop', r.id, { characters: cible });
  };
  rule('usage');
  for (const axe of axes) for (const valeur of axe.valeurs) rule('prop', `${axe.nom.toLowerCase()}.${valeur.toLowerCase()}`);
  for (const nom of booleens) rule('boolean', nom.split('#')[0].toLowerCase());
  // Les tracés des icônes de bibliothèque passent par une règle @icons pour être publiés.
  for (const icone of icones) {
    const r = item('icons');
    n(`icon-${numero()}`, 'TEXT', 'icon', r.id, { characters: icone.nom });
    n(`strict-${numero()}`, 'TEXT', 'strict', r.id, { characters: 'strict', visible: icone.strict });
    n(`modifiable-${numero()}`, 'TEXT', 'modifiable', r.id, { characters: 'modifiable', visible: !icone.strict });
  }
}
