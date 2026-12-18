/** La structure lue de bout en bout sur les accès de Figma : le contexte qui garde les messages, le traitement de `structure` et la première lecture. */
import type { PluginMessage } from '../../src/messages';
import type { Contexte } from '../../src/sandbox/contexte';
import { ACCES_DE_FIGMA, traiterAvec } from '../../src/sandbox/structure';

type Structure = Extract<PluginMessage, { type: 'structure' }>;

export async function lireLaStructureDeBoutEnBout(base: Contexte) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { ...base, envoyer: (message) => messages.push(message) };
  const traiterLaStructure = traiterAvec(ACCES_DE_FIGMA);
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const derniere = (): Structure => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { messages, contexte, traiterLaStructure, derniere, premiere: derniere() };
}
