/**
 * Les fichiers TypeScript d'une sortie de l'Exporter (P52, lot 3.3) : un fichier
 * par `$type` présent, `export const <type> = { … } as const;`, ou les refus qui
 * l'en empêchent. Les règles viennent de `axesDeTokens` (état des modes),
 * `tokensFinaux` (valeurs finales) et `valeurDeSortie` (écriture des valeurs).
 *
 * La fonction est pure et ne dépend d'aucun module Node : le Worker du plugin et
 * la CLI l'exécutent. Le réglage est validé par `champsInvalidesDeLaConfiguration` ;
 * ici, une valeur hors du premier livrable lève une `TypeError`.
 *
 * @typedef {import("./sorties-tokens.mjs").RefusDeSortie} RefusDeSortie
 * @typedef {{ readonly format: "typescript", readonly decoupage: "type", readonly resolution: "valeurs", readonly dossier: string }} ReglageDeSortie
 * @typedef {{ readonly chemin: string, readonly contenu: string }} FichierDeSortie
 */
import { axesDeTokens } from "./modes-tokens.mjs";
import { tokensFinaux } from "./sorties-tokens.mjs";
import { valeurDeSortie } from "./valeurs-de-sortie.mjs";

const ENTETE = "// Fichier généré par UCM depuis tokens.json. Ne pas le modifier à la main.";
const IDENTIFIANT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const ETATS_REFUSES = new Set(["incoherent", "anterieur", "axe-ecarte"]);

const cle = (nom) => (IDENTIFIANT.test(nom) ? nom : JSON.stringify(nom));

/** Une valeur sur une ligne : scalaire, tableau ou objet, clés écrites comme l'arbre. */
function litteral(valeur) {
  if (Array.isArray(valeur)) return `[${valeur.map(litteral).join(", ")}]`;
  if (valeur !== null && typeof valeur === "object") {
    const champs = Object.entries(valeur).map(([nom, v]) => `${cle(nom)}: ${litteral(v)}`);
    return champs.length === 0 ? "{}" : `{ ${champs.join(", ")} }`;
  }
  return JSON.stringify(valeur);
}

/** Les lignes d'un arbre de noeuds : un objet imbriqué par groupe, une feuille en `{ valeur }`. */
function lignes(noeud, indentation) {
  const sortie = [];
  for (const [nom, enfant] of noeud) {
    if (enfant instanceof Map) {
      sortie.push(`${indentation}${cle(nom)}: {`, ...lignes(enfant, `${indentation}  `), `${indentation}},`);
    } else {
      sortie.push(`${indentation}${cle(nom)}: ${enfant.texte},`);
    }
  }
  return sortie;
}

/**
 * @param {unknown} document Le `tokens.json` lu.
 * @param {ReglageDeSortie} reglage
 * @returns {{ readonly fichiers: readonly FichierDeSortie[] } | { readonly refus: readonly RefusDeSortie[] }}
 */
export function fichiersDeSortie(document, reglage) {
  if (reglage?.format !== "typescript" || reglage.decoupage !== "type" || reglage.resolution !== "valeurs"
    || typeof reglage.dossier !== "string") {
    throw new TypeError("Le réglage de sortie attendu est { format: \"typescript\", decoupage: \"type\", resolution: \"valeurs\", dossier }.");
  }

  const { etat, constats } = axesDeTokens(document);
  if (ETATS_REFUSES.has(etat)) {
    return {
      refus: constats.map((constat) => ({ chemin: constat.chemin ?? "", raison: "modes-illisibles", detail: constat.message })),
    };
  }
  const finaux = tokensFinaux(document);
  if ("refus" in finaux) return finaux;

  const refus = [];
  const vus = new Set();
  const refuser = (chemin, raison, detail) => {
    const empreinte = `${chemin}\0${raison}`;
    if (vus.has(empreinte)) return;
    vus.add(empreinte);
    refus.push({ chemin, raison, detail });
  };

  /** Un arbre par type : une Map de noms vers une sous-Map (groupe) ou `{ texte }` (feuille). */
  const arbres = new Map();
  for (const token of finaux.tokens) {
    const pointe = token.chemin.join(".");
    if (token.type === "") {
      refuser(pointe, "type-absent", `« ${pointe} » n'a pas de $type, ni le sien ni celui d'un groupe : aucun fichier ne peut le recevoir.`);
      continue;
    }
    const ecrites = [];
    for (const [mode, valeur] of token.valeurs) {
      const sortie = valeurDeSortie(token.type, valeur, pointe);
      if ("refus" in sortie) {
        refuser(sortie.refus.chemin, sortie.refus.raison, sortie.refus.detail);
        continue;
      }
      ecrites.push([mode, sortie.valeur]);
    }
    if (ecrites.length !== token.valeurs.size) continue;
    const texte = token.axe === null
      ? litteral(ecrites[0][1])
      : `{ ${ecrites.map(([mode, valeur]) => `${cle(mode)}: ${litteral(valeur)}`).join(", ")} }`;

    if (!arbres.has(token.type)) arbres.set(token.type, new Map());
    let courant = arbres.get(token.type);
    for (const segment of token.chemin.slice(0, -1)) {
      if (!(courant.get(segment) instanceof Map)) courant.set(segment, new Map());
      courant = courant.get(segment);
    }
    courant.set(token.chemin.at(-1), { texte });
  }
  if (refus.length > 0) return { refus };

  const dossier = reglage.dossier.replace(/\/+$/, "");
  const fichiers = [...arbres].map(([type, arbre]) => ({
    chemin: `${dossier}/${type}.ts`,
    contenu: `${[ENTETE, `export const ${type} = {`, ...lignes(arbre, "  "), "} as const;"].join("\n")}\n`,
  }));
  return { fichiers };
}
