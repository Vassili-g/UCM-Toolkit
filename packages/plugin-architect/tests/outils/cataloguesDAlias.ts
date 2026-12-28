/** Les fabriques des catalogues inventés des tests de règles d'alias : deux modes `clair` et `sombre`, une collection lue, une variable de couleur. */
import type { CatalogueDeReference, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';

export const modes = [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }];
export const collection = (cle: string, lesModes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle, nom: cle, role: null, modes: lesModes, etat: 'lue' as const });
export const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs']): VariableDuCatalogue => ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });

/** Une règle « Ambiance vers Teintes » et ses variables : `brute` est une couleur de Teintes, `deuxModes` une variable d'Ambiance dont chaque texte est une couleur ou la clé visée. */
export const teinte = (hexa: string) => ({ r: parseInt(hexa.slice(1, 3), 16) / 255, g: parseInt(hexa.slice(3, 5), 16) / 255, b: parseInt(hexa.slice(5, 7), 16) / 255, a: 1 });
export const entree = (texte: string) => (texte.startsWith('#') ? { valeur: teinte(texte) } : { alias: texte });
export const brute = (cle: string, hexa: string): VariableDuCatalogue => variable(cle, cle, 'Teintes', { m: { valeur: teinte(hexa) } });
export const deuxModes = (nom: string, clair: string, sombre = clair): VariableDuCatalogue => variable(nom, nom, 'Ambiance', { clair: entree(clair), sombre: entree(sombre) });
export const regle: RegleDAlias = { source: 'Ambiance', cible: 'Teintes', type: 'COLOR' };
export const catalogueDe = (...variables: VariableDuCatalogue[]): CatalogueDeReference => ({ version: 1, architecture: 'libre', library: null, collections: [collection('Teintes'), collection('Ambiance', modes)], variables });
