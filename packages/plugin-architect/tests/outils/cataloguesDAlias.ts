/** Les fabriques des catalogues inventés des tests de règles d'alias : deux modes `clair` et `sombre`, une collection lue, une variable de couleur. */
import type { VariableDuCatalogue } from '@ucm-kit/core/controles';

export const modes = [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }];
export const collection = (cle: string, lesModes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle, nom: cle, role: null, modes: lesModes, etat: 'lue' as const });
export const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs']): VariableDuCatalogue => ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });
