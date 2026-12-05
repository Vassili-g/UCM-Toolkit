/** Dessins de laboratoire dont le Halo de chaque variante peint en dur : les pièces de P41, lot 2.3. */
import { calqueDe, idDeCopie } from './capacites';
import type { DocumentGenere } from './types';

/** Le maître d'un calque et ses copies dans les occurrences, par identifiant. */
const calques = (doc: DocumentGenere, id: string) => doc.noeuds.filter((n) => n.id === id || n.id.endsWith(`;${id}`));

/** Le Halo de chaque variante peint des couleurs en dur : le maître et toutes ses copies, sans variable. */
export function enDur(doc: DocumentGenere, champ: 'fills' | 'strokes', peintures: unknown[], halos: readonly string[] = ['halo-0', 'halo-1']): DocumentGenere {
  for (const id of halos) {
    for (const noeud of calques(doc, id)) {
      noeud.props[champ] = structuredClone(peintures);
      if (champ === 'strokes') { noeud.props.strokeWeight = 1; noeud.props.fills = []; }
      noeud.props.boundVariables = {};
    }
  }
  return doc;
}

/** L'occurrence repeint son Halo : la copie reçoit les peintures, et sa ligne de surcharge rejoint l'instance. */
export function repeindre(doc: DocumentGenere, instance: string, champ: 'fills' | 'strokes', peintures: unknown[], halo = 'halo-0'): void {
  const cible = idDeCopie(instance, halo);
  calqueDe(doc, cible).props[champ] = structuredClone(peintures);
  const lignes: { id: string; overriddenFields: string[] }[] = (calqueDe(doc, instance).props.overrides ??= []);
  lignes.push({ id: cible, overriddenFields: [champ] });
}
