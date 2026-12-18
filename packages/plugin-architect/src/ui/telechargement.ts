import type { MessageDeStructure } from '../messages/structure';
import { NOM_DU_PRODUIT } from './textes';

/** Le fichier proposé au designer, par un lien vers un blob ; rien ne quitte le poste. */
export function telecharger(nom: string, contenu: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Le nom du rapport d'analyse du mode Tokens. */
export const nomDuRapportDeTokens = (date: Date): string =>
  `ucm-architect-rapport-tokens-${date.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;

/** Le JSON local contient les mesures et le dernier message de structure, avec les noms et valeurs du document. */
export const contenuDuRapportDeTokens = (mesures: unknown, date: Date, structure: Extract<MessageDeStructure, { type: 'structure' }> | null = null): string =>
  JSON.stringify({ version: 2, plugin: NOM_DU_PRODUIT, mode: 'tokens', date: date.toISOString(), mesures, structure });
