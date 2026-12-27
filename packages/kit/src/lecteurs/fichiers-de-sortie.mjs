/**
 * Les fichiers d'une sortie de l'Exporter (P52, lots 3.3 et 3.5) : TypeScript
 * (`export const <type> = { … } as const;`) ou JSON, un fichier par `$type`
 * présent ou un fichier unique, ou les refus qui l'en empêchent. Les règles viennent de `axesDeTokens` (état des modes),
 * `tokensFinaux` (valeurs finales) et `valeurDeSortie` (écriture des valeurs).
 *
 * La fonction est pure et ne dépend d'aucun module Node : le Worker du plugin et
 * la CLI l'exécutent. Le réglage est validé par `champsInvalidesDeLaConfiguration` ;
 * ici, une valeur hors des listes admises lève une `TypeError`.
 *
 * @typedef {import("./sorties-tokens.mjs").RefusDeSortie} RefusDeSortie
 * @typedef {Readonly<import("@ucm-kit/core/format").ReglageDeSortieConfigure>} ReglageDeSortie
 * @typedef {{ readonly chemin: string, readonly contenu: string, readonly nombre: number, readonly type?: string }} FichierDeSortie
 * `nombre` : les tokens que le fichier écrit ; `type` : le `$type` du fichier en découpage `type`, absent en `fichier-unique`.
 */
import { VALEURS_DE_SORTIE } from "@ucm-kit/core/format";

import { axesDeTokens } from "./modes-tokens.mjs";
import { tokensFinaux } from "./sorties-tokens.mjs";
import { valeurDeSortie } from "./valeurs-de-sortie.mjs";

const ENTETE = "// Fichier généré par UCM depuis tokens.json. Ne pas le modifier à la main.";
const IDENTIFIANT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
// Les mots qu'un module (mode strict) refuse comme nom de `const`, même s'ils ont la forme d'un identifiant.
const MOTS_RESERVES = new Set([
  "await", "break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "enum",
  "export", "extends", "false", "finally", "for", "function", "if", "implements", "import", "in", "instanceof", "interface",
  "let", "new", "null", "package", "private", "protected", "public", "return", "static", "super", "switch", "this", "throw",
  "true", "try", "typeof", "var", "void", "while", "with", "yield", "arguments", "eval",
]);
const ETATS_REFUSES = new Set(["incoherent", "anterieur", "axe-ecarte"]);

/** Une feuille de l'arbre : sa valeur écrite en TypeScript (`texte`) et en JSON (`valeur`, une Map pour les modes). */
class Feuille {
  constructor(texte, valeur) {
    this.texte = texte;
    this.valeur = valeur;
  }
}

// Dans un littéral, `__proto__: x` fixe le prototype, même entre guillemets ; la forme calculée crée une clé.
const cle = (nom) => (nom === "__proto__" ? '["__proto__"]' : IDENTIFIANT.test(nom) ? nom : JSON.stringify(nom));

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

/** Le JSON d'un arbre : `JSON.stringify(_, null, 2)` sans réordonner les clés numériques, que l'objet JS passerait en tête. */
function json(noeud, indentation) {
  if (noeud instanceof Feuille) return json(noeud.valeur, indentation);
  const interieur = `${indentation}  `;
  if (noeud instanceof Map) {
    if (noeud.size === 0) return "{}";
    const champs = [...noeud].map(([nom, v]) => `${interieur}${JSON.stringify(nom)}: ${json(v, interieur)}`);
    return `{\n${champs.join(",\n")}\n${indentation}}`;
  }
  if (Array.isArray(noeud)) {
    if (noeud.length === 0) return "[]";
    return `[\n${noeud.map((v) => `${interieur}${json(v, interieur)}`).join(",\n")}\n${indentation}]`;
  }
  if (noeud !== null && typeof noeud === "object") return json(new Map(Object.entries(noeud)), indentation);
  return JSON.stringify(noeud);
}

/**
 * @param {unknown} document Le `tokens.json` lu.
 * @param {ReglageDeSortie} reglage
 * @returns {{ readonly fichiers: readonly FichierDeSortie[] } | { readonly refus: readonly RefusDeSortie[] }}
 */
export function fichiersDeSortie(document, reglage) {
  if (Object.entries(VALEURS_DE_SORTIE).some(([champ, admises]) => !admises.includes(reglage?.[champ])) || typeof reglage.dossier !== "string") {
    const champs = Object.entries(VALEURS_DE_SORTIE).map(([champ, admises]) => `${champ}: ${admises.map((valeur) => `"${valeur}"`).join(" | ")}`);
    throw new TypeError(`Le réglage de sortie attendu est { ${champs.join(", ")}, dossier }.`);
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
  const nombres = new Map();
  for (const token of finaux.tokens) {
    const pointe = token.chemin.join(".");
    if (token.type === "") {
      refuser(pointe, "type-absent", `« ${pointe} » n'a pas de $type, ni le sien ni celui d'un groupe : aucun fichier ne peut le recevoir.`);
      continue;
    }
    // Le type nomme la constante exportée et le fichier : `../x` écrirait hors du dossier réglé.
    if (!IDENTIFIANT.test(token.type) || MOTS_RESERVES.has(token.type)) {
      refuser(pointe, "type-illisible", `« ${pointe} » a le $type « ${token.type} », qui ne peut nommer ni un fichier ni une constante.`);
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
    const valeur = token.axe === null ? ecrites[0][1] : new Map(ecrites);
    courant.set(token.chemin.at(-1), new Feuille(texte, valeur));
    nombres.set(token.type, (nombres.get(token.type) ?? 0) + 1);
  }
  if (refus.length > 0) return { refus };

  const dossier = reglage.dossier.replace(/\/+$/, "");
  const typescript = reglage.format === "typescript";
  const bloc = (type, arbre) => (typescript
    ? [`export const ${type} = {`, ...lignes(arbre, "  "), "} as const;"].join("\n")
    : json(arbre, ""));
  if (reglage.decoupage === "type") {
    return {
      fichiers: [...arbres].map(([type, arbre]) => ({
        chemin: `${dossier}/${type}.${typescript ? "ts" : "json"}`,
        contenu: `${typescript ? `${ENTETE}\n` : ""}${bloc(type, arbre)}\n`,
        nombre: nombres.get(type),
        type,
      })),
    };
  }
  const contenu = typescript
    ? `${ENTETE}\n${[...arbres].map(([type, arbre]) => bloc(type, arbre)).join("\n\n")}\n`
    : `${json(arbres, "")}\n`;
  return { fichiers: [{ chemin: `${dossier}/tokens.${typescript ? "ts" : "json"}`, contenu, nombre: [...nombres.values()].reduce((somme, n) => somme + n, 0) }] };
}
