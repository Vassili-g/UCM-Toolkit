/**
 * Ce que le sandbox lance avant que l'interface soit prête : la demande des variables et des collections locales, que le premier
 * `lire-releve` prend une seule fois, et la trace `[ucm:demarrage]`.
 *
 * Seules les deux réponses de Figma s'attendent d'avance ; aucune propriété ne se lit. Aucune écriture du plugin ne peut les précéder :
 * chacune répond à un geste dans l'interface. Un refus attend la lecture qui prend la demande.
 */
import { ouvrirLaTraceDuDemarrage } from 'ucm-plugin-socle/src/traceDuDemarrage';

import type { CollectionFigma, PortDeLecture, VariableFigma } from '../lecture';

export const demarrage = ouvrirLaTraceDuDemarrage('architect');

let demandees: { readonly collections: Promise<readonly CollectionFigma[]>; readonly variables: Promise<readonly VariableFigma[]> } | null = null;

export function demanderLesLocalesDOuverture(port: PortDeLecture): void {
  const collections = port.getLocalVariableCollectionsAsync();
  const variables = port.getLocalVariablesAsync();
  collections.catch(() => undefined);
  variables.catch(() => undefined);
  demandees = { collections, variables };
}

/** Le port, dont les deux listes locales sont celles de l'ouverture au premier appel ; ensuite, le port tel quel. */
export function avecLesLocalesDOuverture(port: PortDeLecture): PortDeLecture {
  const prises = demandees;
  demandees = null;
  return prises === null ? port : { ...port, getLocalVariableCollectionsAsync: () => prises.collections, getLocalVariablesAsync: () => prises.variables };
}
