/**
 * La valeur écrite dans un fichier de sortie de l'Exporter (P52, lot 3.2).
 * Elle reçoit une valeur DTCG finale, sans référence, et rend la valeur à
 * écrire ou un refus qui nomme le token. Aucun module Node : le Worker du
 * plugin l'exécute.
 *
 * Une couleur sort en `#rrggbb` (opaque) ou `#rrggbbaa`, en minuscules, par
 * `hexaDeFigma`. Un `$type` inconnu garde sa valeur JSON. La sortie ne
 * partage aucun objet avec l'entrée.
 */
import { hexaDeFigma } from "@ucm-kit/core/emplois";
import { copieDeDonnees as copie } from "./donnees-du-sandbox.mjs";

/**
 * @typedef {string | number | boolean | readonly ValeurDeSortie[] | { readonly [cle: string]: ValeurDeSortie }} ValeurDeSortie
 * @typedef {import("./sorties-tokens.mjs").RefusDeSortie} RefusDeSortie
 */

const estObjet = (valeur) => typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);

/** @returns {{ valeur: string } | { detail: string }} `detail` : la phrase entière du refus, qui nomme le token. */
function hexaDeCouleur(couleur, chemin) {
  if (!estObjet(couleur)) return { detail: `La couleur de « ${chemin} » est illisible.` };
  if (couleur.colorSpace !== "srgb") return { detail: `La couleur de « ${chemin} » utilise l'espace « ${String(couleur.colorSpace)} » au lieu de sRGB.` };
  const { components, alpha } = couleur;
  // La forme que `valeurDuToken` lit : trois composantes et `alpha` écrit. Un autre fichier recevrait une réponse différente selon la commande.
  if (!Array.isArray(components) || components.length !== 3 || alpha === undefined) return { detail: `La couleur de « ${chemin} » est incomplète.` };
  if (!components.every((c) => typeof c === "number" && c >= 0 && c <= 1)) return { detail: `La couleur de « ${chemin} » a une composante hors de 0 à 1.` };
  if (typeof alpha !== "number" || !(alpha >= 0 && alpha <= 1)) return { detail: `L'opacité de la couleur de « ${chemin} » est hors de 0 à 100 %.` };
  const [r, g, b] = components;
  return { valeur: hexaDeFigma({ r, g, b, a: alpha }, { alpha: true }).toLowerCase() };
}

/**
 * @param {string} type `$type` DTCG du token
 * @param {unknown} valeur valeur DTCG finale
 * @param {string} chemin chemin du token, pour un refus
 * @returns {{ readonly valeur: ValeurDeSortie } | { readonly refus: RefusDeSortie }}
 */
export function valeurDeSortie(type, valeur, chemin) {
  const refuser = (detail) => ({ refus: { chemin, raison: "espace-de-couleur", detail } });

  if (type === "color") {
    const hexa = hexaDeCouleur(valeur, chemin);
    return "valeur" in hexa ? { valeur: hexa.valeur } : refuser(hexa.detail);
  }
  if (type === "shadow" || type === "gradient") {
    const couches = Array.isArray(valeur) ? valeur : type === "shadow" && estObjet(valeur) ? [valeur] : null;
    if (couches === null) return { valeur: copie(valeur) };
    const sortie = [];
    for (const couche of couches) {
      if (!estObjet(couche)) {
        sortie.push(copie(couche));
        continue;
      }
      const { color, ...reste } = couche;
      const hexa = hexaDeCouleur(color, chemin);
      if (!("valeur" in hexa)) return refuser(hexa.detail);
      sortie.push({ color: hexa.valeur, ...copie(reste) });
    }
    return { valeur: sortie };
  }
  return { valeur: copie(valeur) };
}
