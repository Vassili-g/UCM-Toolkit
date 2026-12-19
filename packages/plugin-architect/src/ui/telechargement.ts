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

/** Les clés que le sandbox joint aux mesures et que le rapport remonte à son niveau : de quoi rejouer le moteur hors de Figma. */
const CLES_DE_REJEU = ['catalogue', 'catalogueSource', 'catalogueRaison', 'declarations', 'styles', 'stylesRaison'] as const;

/**
 * Le JSON local (version 3) contient les mesures, le dernier message de structure, le catalogue des variables, les déclarations rangées
 * et les styles locaux, avec les noms et valeurs du document. Une lecture impossible laisse sa clé à `null`.
 */
export const contenuDuRapportDeTokens = (mesures: unknown, date: Date, structure: Extract<MessageDeStructure, { type: 'structure' }> | null = null): string => {
  const brut = (typeof mesures === 'object' && mesures !== null ? mesures : {}) as Record<string, unknown>;
  const rejeu = Object.fromEntries(CLES_DE_REJEU.filter((cle) => cle in brut).map((cle) => [cle, brut[cle]]));
  const reste = typeof mesures === 'object' && mesures !== null ? Object.fromEntries(Object.entries(brut).filter(([cle]) => !(CLES_DE_REJEU as readonly string[]).includes(cle))) : mesures;
  return JSON.stringify({ version: 3, plugin: NOM_DU_PRODUIT, mode: 'tokens', date: date.toISOString(), mesures: reste, structure, catalogue: null, declarations: null, styles: null, ...rejeu });
};
