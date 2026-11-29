/**
 * Un espion de champs pour les calques des tests : il enveloppe un calque de
 * `atelierDeCalques` et note, dans l'ordre de première lecture, chaque champ
 * lu et chaque méthode appelée avec ses arguments, par type de calque. Les
 * calques que ses accesseurs et ses méthodes rendent sont enveloppés à leur
 * tour, d'où un seul journal pour tout le parcours d'un lecteur.
 */
import type { NoeudLu, StyleLu } from '../src/consommateurs';

import { creerEspionDeChamps } from '../../plugin-socle/tests/aides/espionDeChamps';
export type { ChampsLus } from '../../plugin-socle/tests/aides/espionDeChamps';

export function espionDeChamps() {
  const commun = creerEspionDeChamps((argument) =>
    Array.isArray(argument) ? argument.join(',') : typeof argument === 'function' ? 'filtre' : String(argument));
  return {
    champs: commun.champs,
    /** L'atelier garde les objets bruts pour chaîner leurs parents. */
    declarer: <T extends NoeudLu | StyleLu>(objet: T): T => commun.declarer(objet),
    declarerUnStyle: <T extends StyleLu>(style: T): T => commun.declarerUnStyle(style),
    espion: <T extends NoeudLu | StyleLu>(objet: T): T => commun.espion(objet),
    releverEtVider: commun.releverEtVider,
  };
}
