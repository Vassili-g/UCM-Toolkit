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

/**
 * @typedef {string | number | boolean | readonly ValeurDeSortie[] | { readonly [cle: string]: ValeurDeSortie }} ValeurDeSortie
 * @typedef {import("./sorties-tokens.mjs").RefusDeSortie} RefusDeSortie
 */

const estObjet = (valeur) => typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);
const copie = (valeur) => structuredClone(valeur);

/** @returns {{ valeur: string } | { detail: string }} */
function hexaDeCouleur(couleur) {
  if (!estObjet(couleur)) return { detail: "la couleur n'est pas un objet colorSpace, components, alpha" };
  if (couleur.colorSpace !== "srgb") return { detail: `l'espace ${JSON.stringify(couleur.colorSpace)} n'a pas d'écriture hexadécimale sans perte` };
  const { components, alpha = 1 } = couleur;
  if (!Array.isArray(components) || components.length < 3) return { detail: "il manque une composante de la couleur" };
  const trois = components.slice(0, 3);
  if (!trois.every((c) => typeof c === "number" && c >= 0 && c <= 1)) return { detail: "une composante de la couleur sort de 0 à 1" };
  if (typeof alpha !== "number" || !(alpha >= 0 && alpha <= 1)) return { detail: "l'alpha de la couleur sort de 0 à 1" };
  const [r, g, b] = trois;
  return { valeur: hexaDeFigma({ r, g, b, a: alpha }, { alpha: true }).toLowerCase() };
}

/**
 * @param {string} type `$type` DTCG du token
 * @param {unknown} valeur valeur DTCG finale
 * @param {string} chemin chemin du token, pour un refus
 * @returns {{ readonly valeur: ValeurDeSortie } | { readonly refus: RefusDeSortie }}
 */
export function valeurDeSortie(type, valeur, chemin) {
  const refuser = (detail) => ({ refus: { chemin, raison: "espace-de-couleur", detail: `« ${chemin} » ne s'écrit pas en hexadécimal : ${detail}.` } });

  if (type === "color") {
    const hexa = hexaDeCouleur(valeur);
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
      const hexa = hexaDeCouleur(color);
      if (!("valeur" in hexa)) return refuser(hexa.detail);
      sortie.push({ color: hexa.valeur, ...copie(reste) });
    }
    return { valeur: sortie };
  }
  return { valeur: copie(valeur) };
}
