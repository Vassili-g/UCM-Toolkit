/** Dessin de régression du tracé repeint dans une dépendance inventée. */
import { surcharger } from './generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';
import { alias } from './generateur/modele';

export const TRACE = 'Iicone-gauche;glyphe-0;lune-trace';
const peinture = (id: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias(id) } });

/**
 * `tracePiece` : les peintures du tracé dans le maître de la pièce et ses copies d'occurrence. Le maître Lune garde `[propre, second]`
 * quand `deuxPeintures`, `[propre]` sinon. Chaque occurrence repeint le fond de l'icône gauche (`impose`), jamais le tracé.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function dessin(tracePiece: readonly string[], deuxPeintures: boolean, type = 'VECTOR'): any {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  for (const id of ['propre', 'apercu', 'second']) doc.variables.push({ id, key: `cle-${id}`, name: `Signe/color/${id}`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  for (const n of doc.noeuds) {
    if (!/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) continue;
    n.props.fills = [peinture(/(^|;)icone-gauche$/.test(n.id) ? 'apercu' : 'propre')];
    n.props.boundVariables = {};
  }
  for (const i of ['pose', 'pose-bis']) surcharger(doc, i, `I${i};icone-gauche`, 'fills', [peintureLaboratoire('impose')]);
  for (const n of doc.noeuds) if (/(^|;)lune-trace$/.test(n.id)) {
    const dansLaPiece = n.id === TRACE || /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(n.id);
    n.type = type;
    n.props.fills = (dansLaPiece ? tracePiece : deuxPeintures ? ['propre', 'second'] : ['propre']).map(peinture);
    n.props.boundVariables = {};
  }
  return doc;
}

const gradient = () => ({ type: 'GRADIENT_LINEAR', visible: true, opacity: 1, blendMode: 'NORMAL',
  gradientTransform: [[1, 0, 0], [0, 1, 0]],
  gradientStops: [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }],
});

export function document(cas: 'libre' | 'masquee' | 'gradient' | 'liee') {
  const doc = dessin(['apercu'], false);
  for (const n of doc.noeuds) {
    if (n.id !== TRACE && !/^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(n.id)) continue;
    if (cas === 'gradient') n.props.fills = [gradient()];
    if (cas === 'masquee') n.props.fills[0].visible = false;
    if (cas === 'libre') {
      delete n.props.fills[0].boundVariables;
      n.props.fills[0].color = { r: 1, g: 0, b: 0 };
    }
  }
  return doc;
}

