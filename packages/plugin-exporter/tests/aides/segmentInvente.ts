/**
 * Un composant aux noms inventés de la forme du composant `.Segment` d'un assemblage de boutons : 90 variantes sur 4 axes, 3 propriétés
 * booléennes, des calques de contour. Il sert à mesurer la taille et le temps d'une analyse, et le lot 5.10 le pose comme pièce interne
 * pour la perte regroupée. Aucun nom ne vient d'un fichier client.
 *
 * Borne : le document est un composant seul (`.Pastille`), sans hôte. Les 90 variantes partagent un même dessin et ne diffèrent que
 * par la couleur de leurs calques.
 */
import { calqueDe, poserUnCalque } from '../../../plugin-socle/tests/generateur/capacites';
import { generer, tirerSpec } from '../../../plugin-socle/tests/generateur/generateur';
import { actualiserInventaires, actualiserLesCouleurs, alias, copie, dresserCarte, resoudreLesModes } from '../../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere, Noeud } from '../../../plugin-socle/tests/generateur/types';

export const AXES_DU_SEGMENT = [
  { nom: 'Teinte', role: 'libre' as const, valeurs: ['Ambre', 'Lagon', 'Sable'] },
  { nom: 'Rang', role: 'libre' as const, valeurs: ['Debut', 'Centre', 'Fin'] },
  { nom: 'Phase', role: 'libre' as const, valeurs: ['Repos', 'Survol', 'Appui', 'Focus', 'Inactif'] },
  { nom: 'Choix', role: 'libre' as const, valeurs: ['Non', 'Oui'] },
];
export const BOOLEENS_DU_SEGMENT = ['AvecMilieu#10:0', 'AvecBordGauche#10:1', 'AvecBordDroit#10:2'];
export const NOMBRE_DE_VARIANTES = AXES_DU_SEGMENT.reduce((produit, axe) => produit * axe.valeurs.length, 1);

const combinaisons = (): Record<string, string>[] =>
  AXES_DU_SEGMENT.reduce<Record<string, string>[]>((acc, axe) => acc.flatMap((c) => axe.valeurs.map((valeur) => ({ ...c, [axe.nom]: valeur }))), [{}]);

export function segmentInvente(): DocumentGenere {
  const graine = 5151;
  const spec = { ...tirerSpec(graine, 1), nom: '.Pastille', anatomie: ['texte'], construction: ['direct'], variantes: 1, profondeur: 1, wrapperTaille: undefined, axes: copie(AXES_DU_SEGMENT) };
  const doc = generer(graine, spec);
  const fonds = ['.Pastille:background', '.Pastille:foreground'];
  const peinture = (variable: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(variable) } });
  const calques: [string, string][] = [['Cadre', ''], ['Milieu', BOOLEENS_DU_SEGMENT[0]], ['BordGauche', BOOLEENS_DU_SEGMENT[1]], ['BordDroit', BOOLEENS_DU_SEGMENT[2]]];
  calques.forEach(([nom, propriete], rang) => {
    poserUnCalque(doc, 'v', {
      id: `calque-${nom}`, type: 'RECTANGLE', name: nom,
      props: {
        fills: [peinture(fonds[rang % 2])], strokes: [peinture(fonds[(rang + 1) % 2])], strokeWeight: 1 + rang,
        ...(propriete ? { componentPropertyReferences: { visible: propriete } } : {}),
      },
    });
  });
  const jeu = calqueDe(doc, 'jeu');
  for (const nom of BOOLEENS_DU_SEGMENT) jeu.props.componentPropertyDefinitions[nom] = { type: 'BOOLEAN', defaultValue: true };

  // Les 89 autres variantes copient le dessin de `v` ; la couleur de chaque calque suit le rang de la combinaison.
  const descendants = (id: string): Noeud[] => [calqueDe(doc, id), ...calqueDe(doc, id).children.flatMap(descendants)];
  const dessin = descendants('v');
  combinaisons().slice(1).forEach((valeurs, rang) => {
    const suffixe = `-${rang + 1}`;
    const clones = dessin.map((source) => {
      const x: Noeud = { ...copie(source), id: source.id + suffixe, parent: source.parent === null ? null : source.parent === 'v' ? 'v' + suffixe : source.parent + suffixe, children: source.children.map((id) => id + suffixe) };
      return x;
    });
    clones[0].parent = 'jeu';
    clones[0].props.variantProperties = copie(valeurs);
    clones[0].name = Object.entries(valeurs).map(([axe, valeur]) => `${axe}=${valeur}`).join(', ');
    clones.slice(1).forEach((x, i) => {
      if (x.type !== 'RECTANGLE') return;
      x.props.fills = [peinture(fonds[(rang + i) % 2])];
    });
    doc.noeuds.push(...clones);
    jeu.children.push(clones[0].id);
  });

  resoudreLesModes(doc);
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  doc.oracle = dresserCarte(doc, doc.oracle.attendus, doc.oracle.infos);
  return doc;
}
