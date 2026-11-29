/**
 * Un espion de champs pour les nœuds des tests du moteur : il enveloppe les nœuds de `figmaFaux.node` et note, dans
 * l'ordre de première lecture, chaque champ lu et chaque méthode appelée avec ses arguments, par type de nœud. Les nœuds
 * que ses accesseurs et ses méthodes rendent sont enveloppés à leur tour, d'où un seul journal pour tout le parcours.
 */
import { creerEspionDeChamps } from '../../../plugin-socle/tests/aides/espionDeChamps';
export type { ChampsLus } from '../../../plugin-socle/tests/aides/espionDeChamps';

export function espionDeChamps() {
  const texteDArgument = (argument: unknown): string => {
    if (Array.isArray(argument)) return argument.join(',');
    if (typeof argument === 'function') return 'filtre';
    if (typeof argument === 'object' && argument !== null) return JSON.stringify(argument);
    return String(argument);
  };

  const commun = creerEspionDeChamps(texteDArgument);
  return {
    champs: commun.champs,
    declarerLArbre: commun.declarerLArbre,
    declarerUnStyle: commun.declarerUnStyle,
    espion: commun.espion,
    envelopper: commun.envelopper,
    releverEtVider: commun.releverEtVider,
  };
}
