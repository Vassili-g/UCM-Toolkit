/**
 * Le port de la recherche d'hôtes sur un document généré : le double de Figma n'a ni `getInstancesAsync` ni de méthode hors de ses
 * lectures permises. Le port lit les nœuds décrits (`main` d'une instance, parents, enfants) et rend ce que Figma rendrait.
 */
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import type { Lecteurs } from '../../src/sandbox/analyse';
import { hotesDeLaPiece, type NoeudHote, type PortDesHotes } from '../../src/sandbox/hotesDeLaPiece';

export function portDesHotesDuDocument(doc: DocumentGenere, reglages: { annule?: () => boolean } = {}): { port: PortDesHotes; noeud(id: string): NoeudHote } {
  const noeuds = new Map(doc.noeuds.map((n) => [n.id, n]));
  const vues = new Map<string, NoeudHote>();
  const noeud = (id: string): NoeudHote => {
    const connue = vues.get(id);
    if (connue) return connue;
    const n = noeuds.get(id);
    if (!n) throw new Error(`noeud absent ${id}`);
    const vue: NoeudHote = { id: n.id, name: n.name, type: n.type, visible: n.props.visible !== false, get children() { return n.children.map(noeud); } };
    vues.set(id, vue);
    return vue;
  };
  const port: PortDesHotes = {
    async instancesDe(composant) { return doc.noeuds.filter((n) => n.type === 'INSTANCE' && n.main === composant.id).map((n) => noeud(n.id)); },
    parentDe: (n) => { const parent = noeuds.get(n.id)?.parent; return parent ? noeud(parent) : null; },
    async principalDe(instance) { const main = noeuds.get(instance.id)?.main; return main && noeuds.has(main) ? noeud(main) : null; },
    async sourceDe(n, instance) {
      const main = noeuds.get(noeuds.get(instance.id)?.main ?? '');
      const cherche = (id: string): string | null => {
        for (const enfant of noeuds.get(id)?.children ?? []) {
          const lu = noeuds.get(enfant);
          if (lu?.type === 'INSTANCE' && lu.main === noeuds.get(n.id)?.main) return enfant;
          const dedans = cherche(enfant);
          if (dedans) return dedans;
        }
        return null;
      };
      const trouve = main ? cherche(main.id) : null;
      return trouve ? noeud(trouve) : null;
    },
    async pause() {},
    annule: reglages.annule ?? (() => false),
  };
  return { port, noeud };
}

/** Le lecteur `hotes` d'une analyse du document : la recherche d'hôtes sur le port du document. */
export function lecteurDHotesDuDocument(doc: DocumentGenere): NonNullable<Lecteurs['hotes']> {
  const { port, noeud } = portDesHotesDuDocument(doc);
  return async (sujet) => hotesDeLaPiece(noeud(sujet.noeud.id), port);
}
