/**
 * Compatibilité entre la version de schéma d'un contrat et celle que ce repo
 * sait consommer.
 *
 * Un écart de version a deux sens opposés, et les confondre envoie le lecteur
 * dans le mur : un contrat trop ancien tait des informations dont le code
 * dépend, et un ré-export le corrige ; un contrat trop récent vient d'un
 * plugin en avance sur ce repo, et aucun ré-export n'y changera rien, c'est
 * le repo qui doit rattraper. Le verdict distingue donc les deux.
 */

import { CONTRACT_VERSION } from "@ucm-kit/core/format";

/**
 * Fenêtre explicite : le kit lit chaque version de la majeure courante du contrat
 * et la dernière de la majeure précédente.
 * La borne haute est la version que le kit écrit, pour qu'une montée de
 * `CONTRACT_VERSION` ne laisse jamais `ucm check` refuser les contrats du même
 * kit. La borne basse se déclare ici et ne monte qu'avec une nouvelle majeure :
 * une mineure s'ajoute à la fenêtre sans la refermer.
 */
export const VERSION_CONTRAT_MINIMALE = "14.0";
export const VERSION_CONTRAT_MAXIMALE = CONTRACT_VERSION;

/** Parse strictement une version de schéma `majeure.mineure`. */
function lireVersion(version) {
  const resultat = /^(\d+)\.(\d+)$/.exec(String(version));
  return resultat ? [Number(resultat[1]), Number(resultat[2])] : null;
}

/** Compare deux couples `[majeure, mineure]`. */
function comparerVersions(gauche, droite) {
  return gauche[0] - droite[0] || gauche[1] - droite[1];
}

/**
 * Verdict sur une version de contrat : `ok`, `ancien` ou `recent`.
 *
 * Une version hors de la plage explicitement supportée est refusée, même si
 * seule sa mineure diffère. Une version illisible est traitée comme ancienne :
 * c'est le seul cas qu'un ré-export peut effectivement corriger.
 *
 * @example verdictDeVersion('4.2', { minimum: '4.2', maximum: '4.2' }) // → 'ok'
 * @example verdictDeVersion('4.1', { minimum: '4.2', maximum: '4.2' }) // → 'ancien'
 * @example verdictDeVersion('4.10', { minimum: '4.2', maximum: '4.2' }) // → 'recent'
 */
export function verdictDeVersion(
  version,
  {
    minimum = VERSION_CONTRAT_MINIMALE,
    maximum = VERSION_CONTRAT_MAXIMALE,
  } = {},
) {
  const courante = lireVersion(version);
  const borneMinimale = lireVersion(minimum);
  const borneMaximale = lireVersion(maximum);

  if (!courante) return "ancien";
  if (!borneMinimale || !borneMaximale || comparerVersions(borneMinimale, borneMaximale) > 0) {
    throw new Error(`Plage de versions de contrat invalide : ${minimum} → ${maximum}.`);
  }
  if (comparerVersions(courante, borneMinimale) < 0) return "ancien";
  if (comparerVersions(courante, borneMaximale) > 0) return "recent";
  return "ok";
}
