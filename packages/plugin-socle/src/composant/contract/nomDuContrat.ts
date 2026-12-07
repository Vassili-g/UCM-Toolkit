/**
 * Le nom du fichier d'un contrat de composant. Module sans dépendance au moteur : l'interface de l'Exporter l'importe pour
 * nommer le téléchargement sans charger l'analyse.
 */
import { codeIdentifier } from '@ucm-kit/core/format';

/** Le nom de fichier est l'identifiant de code canonique du composant. */
export function componentContractFilename(name: string): string {
  return `${codeIdentifier(name)}.contract.json`;
}
