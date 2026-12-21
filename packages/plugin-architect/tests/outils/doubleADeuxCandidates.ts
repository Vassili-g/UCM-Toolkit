/** Le double de Figma d'une règle d'alias à question : `azur/500` et `bleu/500` de `c1` valent la couleur de `fond/accent` de `m1` dans ses deux modes. */
import { atelierDEcriture } from '../figmaDeTest';

/** L'atelier et le stockage des règles du double ; `couleur` est la valeur commune aux trois variables. */
export function doubleADeuxCandidates(couleur: { r: number; g: number; b: number; a: number }) {
  const azur = { id: 'a', key: 'cle-azur', name: 'azur/500', collection: 'c1', valuesByMode: { v: couleur } };
  const bleu = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: couleur } };
  const accent = { id: 's', key: 'cle-accent', name: 'fond/accent', collection: 'm1', valuesByMode: { clair: couleur, sombre: couleur } };
  const atelier = atelierDEcriture({ locales: [azur, bleu, accent], declaration: '' });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  return { atelier, stockage };
}
