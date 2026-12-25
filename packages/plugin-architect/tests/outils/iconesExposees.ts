/** Une taille d'icône exposée, et le bloc de règles qui la décide : les données du constat, l'atelier Figma et son port d'écriture. */
import { atelierDeVarianteFixe } from '../../../plugin-socle/tests/atelierDeVarianteFixe';
import { ajouterLesRegles, creerLesRegles } from '../../../plugin-socle/src/composant/template/ecriture';

export function donnees(valeurB = 'Medium') {
  const instance = (id: string, valeur: string): any => ({ id, nom: 'Signe', type: 'INSTANCE', parent: null, instanceDe: { nom: 'Icon', cle: 'icone', valeurs: { Mesure: valeur }, exposee: true, distante: false, pilotee: null } });
  const releve: any = { jeu: { id: 'hote', nom: 'Astre', cle: 'h' }, proprietes: [], wrappers: [], variants: [
    { id: 'a', nom: 'Tone=doux', valeurs: {}, layers: [instance('ia', 'Medium')] },
    { id: 'b', nom: 'Tone=fort', valeurs: {}, layers: [instance('ib', valeurB)] },
  ], lecture: { layersNonLus: 0, variantsNonLus: [], manquees: [] } };
  const interne: any = { props: { 'icon-left-size': { type: 'enum', values: ['medium', 'large'], source: { slotPath: ['signe'], prop: 'mesure' } } }, taillesDIconesExposees: ['icon-left-size'], couverture: { etat: 'complete' },
    rules: { sectionFound: true, homonymes: [], iconRules: [], fixedProps: [] }, pourLaPublication: { componentSet: { id: 'hote', name: 'Astre' }, pieces: new Map(),
      proprietesExposees: [{ cle: 'icon-left-size', figmaName: 'Mesure', instanceId: 'ia', variantId: 'a' }, { cle: 'icon-left-size', figmaName: 'Mesure', instanceId: 'ib', variantId: 'b' }],
      icons: {}, iconesEn15: { icons: {} }, appliedByVariant: new Map([['a', { 'icon-left-size': 'medium' }], ['b', { 'icon-left-size': valeurB.toLowerCase() }]]) } };
  return { releve, interne };
}

/** Le catalogue inventé porte les deux lignes de choix du kit actuel. */
export function atelierDesIcones() {
  const a = atelierDeVarianteFixe();
  const maitre = a.variante('icons', 180);
  for (const nom of ['icon', 'modifiable', 'strict', 'OR', 'size-modifiable', 'size-strict', 'size-OR']) {
    maitre.appendChild(a.texte(nom, nom === 'icon' ? '[À compléter]' : nom));
  }
  a.sources.regles.set('icons', maitre); a.sources.sections.set('icons', a.section);
  const exemple = a.section.createInstance(); exemple.children[0].appendChild(maitre.createInstance());
  a.maitre.children[1].appendChild(exemple);
  return { ...a, maitreIcone: maitre };
}

export const portDesIcones = (a: ReturnType<typeof atelierDesIcones>, d: ReturnType<typeof donnees>): any => ({
  architectureUcm: () => true, composant: async () => ({ id: 'hote', name: 'Astre' }),
  releve: async () => d.interne.rules.releve, conteneur: async () => a.conteneur,
  presentes: async () => new Set(), resoudre: async () => ({ sources: a.sources, refus: null }), ajouter: ajouterLesRegles, creer: creerLesRegles,
});
