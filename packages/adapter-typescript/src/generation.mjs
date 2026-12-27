/** Génère les unions TypeScript dérivées des contrats d'un repository. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import { codeIdentifier } from "@ucm-kit/core/format";
import { libelleNombre, lireConfiguration, lireJsonDuDepot, trouverContrats } from "@ucm-kit/core/lecteurs";

import { nomLibre, nomsEnumsDeVariantes, typePropsDeLHote, typeVariantesExactes } from "./types-variants.mjs";
import { TYPES_D_ALERTE } from "@ucm-kit/core/referentiel";

const GLYPHES = Object.fromEntries(TYPES_D_ALERTE.map(({ id, texte }) => [id, texte]));

/** La tête de chaque fichier écrit ici. Elle reconnaît, dans le dossier de sortie, un fichier que ce générateur possède. */
const TETE = "/**\n * Types dérivés de ";

/** Vrai d'un fichier que ce générateur a écrit, reconnu à son en-tête : lui seul se réécrit ou se supprime. */
const estGenere = (chemin) => readFileSync(chemin, "utf8").replaceAll("\r\n", "\n").startsWith(TETE);

/** Props enum à valeurs textuelles, dans l'ordre du contrat. */
function enumsDe(props) {
  return Object.entries(props ?? {}).filter(
    ([, prop]) => (
      prop?.type === "enum"
      && Array.isArray(prop.values)
      && prop.values.length > 0
      && prop.values.every((valeur) => typeof valeur === "string")
    ),
  );
}

/** Déclaration d'une union, commentée par le propriétaire de la prop. */
function declarerUnion(nomDuType, nomDeLaProp, valeurs, proprietaire) {
  const union = valeurs.map((valeur) => JSON.stringify(valeur)).join(" | ");
  // Un nom de propriété Figma est libre : `*/` fermerait le commentaire, et la suite du nom deviendrait du code.
  return `/** Valeurs de la prop « ${nomDeLaProp.replaceAll("*/", "*\\/").replace(/[\r\n\u2028\u2029]+/g, " ")} » ${proprietaire}. */
export type ${nomDuType} = ${union};`;
}

/** Contenu d'un fichier dérivé d'un contrat, ou `null` s'il n'a aucun enum. */
export function typesDuContrat(contrat) {
  const composant = codeIdentifier(String(contrat?.name ?? ""));
  const enums = enumsDe(contrat?.props);
  const nomsAxes = nomsEnumsDeVariantes(enums.map(([nom]) => nom), contrat?.structure?.variantAxes);
  const typeExact = nomsAxes.length > 0 ? typeVariantesExactes(composant, nomsAxes, contrat.variants) : null;
  const nomsPris = new Set();
  if (Object.keys(contrat?.pieces ?? {}).length > 0) nomsPris.add(`${composant}Props`);
  if (typeExact) nomsPris.add(`${composant}VariantProps`);
  const nomsTypes = new Map(enums.map(([nom]) => [nom, nomLibre(codeIdentifier(`${composant} ${nom}`), nomsPris)]));
  const types = enums.map(([nom, prop]) => declarerUnion(
    nomsTypes.get(nom),
    nom,
    prop.values,
    "du contrat",
  ));

  // Une union de pièce se nomme par l'identifiant de la pièce, jamais par celui de l'hôte.
  let nombreUnions = enums.length;
  for (const [identifiant, entree] of Object.entries(contrat?.pieces ?? {})) {
    for (const [nom, prop] of enumsDe(entree?.props)) {
      const nomDuType = nomLibre(codeIdentifier(`${identifiant} ${nom}`), nomsPris);
      types.push(declarerUnion(nomDuType, nom, prop.values, `de la pièce ${identifiant}`));
      nombreUnions += 1;
    }
  }
  const interfaceDeLHote = typePropsDeLHote(composant, contrat, nomsTypes);
  if (interfaceDeLHote) types.push(interfaceDeLHote);
  if (types.length === 0) return null;

  if (typeExact) types.push(typeExact);

  return {
    composant,
    nombreUnions,
    contenu: [
      `${TETE}${composant}.contract.json — NE PAS ÉDITER À LA MAIN.`,
      " * Régénéré par `ucm-typescript` : ces unions reflètent mécaniquement les",
      " * enums du contrat, comme une feuille de tokens reflète tokens.json.",
      " */",
      "",
      types.join("\n\n"),
      "",
    ].join("\n"),
  };
}

/** Le nom que le disque garde pour ce fichier : sans l'entrée exacte, celle qui n'en diffère que par la casse. */
function nomSurLeDisque(chemin) {
  const entrees = readdirSync(dirname(chemin));
  const nom = basename(chemin);
  return entrees.includes(nom) ? nom : entrees.find((entree) => entree.toLowerCase() === nom.toLowerCase()) ?? null;
}

/**
 * Génère tous les fichiers et rend un compte rendu structuré.
 *
 * Un contrat illisible est omis : `ucm check` en possède le diagnostic précis,
 * tandis que ce générateur ne doit jamais masquer ce rapport par une exception.
 * De deux contrats au même identifiant de code, à la casse près, seul le premier donne son fichier.
 * Un fichier généré que plus aucun contrat ne donne est supprimé, reconnu à son en-tête.
 * Un fichier du même nom sans cet en-tête appartient au développeur : il reste tel quel, et le contrat est omis.
 * Un contrat illisible garde les siens : rien ne dit quel fichier il donnait.
 */
export function genererTypes(racine = process.cwd(), { dossierSortie = "src/generated/contracts" } = {}) {
  const { configuration, erreur } = lireConfiguration(racine);
  if (erreur) throw new Error(erreur);

  const sortie = resolve(racine, dossierSortie);
  mkdirSync(sortie, { recursive: true });
  const generes = [];
  const omis = [];

  let contrats;
  try {
    contrats = trouverContrats(join(racine, configuration.components));
  } catch (erreurDeLecture) {
    // Un repository neuf n'a pas de dossier de contrats avant son premier export.
    if (erreurDeLecture?.code !== "ENOENT") throw erreurDeLecture;
    contrats = [];
  }

  const ecrits = new Set();
  // Windows et macOS confondent `ButtonA.ts` et `Buttona.ts` : la collision se juge sans la casse.
  const sansCasse = new Set();
  for (const chemin of contrats) {
    let contrat;
    try {
      contrat = lireJsonDuDepot(chemin);
    } catch {
      omis.push({ chemin, raison: "illisible" });
      continue;
    }
    // Un JSON valide qui n'est pas un objet ne dit pas quel fichier il donnait : il garde les siens.
    if (contrat === null || typeof contrat !== "object" || Array.isArray(contrat)) {
      omis.push({ chemin, raison: "illisible" });
      continue;
    }
    const resultat = typesDuContrat(contrat);
    if (!resultat) continue;
    const cible = join(sortie, `${resultat.composant}.ts`);
    if (sansCasse.has(cible.toLowerCase())) {
      omis.push({ chemin, raison: ecrits.has(cible) ? "collision" : "collision-de-casse" });
      continue;
    }
    ecrits.add(cible);
    sansCasse.add(cible.toLowerCase());
    if (existsSync(cible) && !estGenere(cible)) {
      omis.push({ chemin, raison: "fichier-existant", cible });
      continue;
    }
    // Un fichier déjà là sous une autre casse garderait son ancien nom : il laisse la place au nouveau.
    const ancien = existsSync(cible) ? nomSurLeDisque(cible) : null;
    if (ancien !== null && ancien !== basename(cible)) rmSync(cible);
    writeFileSync(cible, resultat.contenu, "utf8");
    generes.push({ ...resultat, chemin: cible });
  }

  const supprimes = [];
  if (!omis.some(({ raison }) => raison === "illisible")) {
    for (const nom of readdirSync(sortie).filter((entree) => entree.endsWith(".ts")).sort()) {
      const chemin = join(sortie, nom);
      if (ecrits.has(chemin) || !estGenere(chemin)) continue;
      rmSync(chemin);
      supprimes.push(chemin);
    }
  }

  return { generes, omis, supprimes, dossierSortie: sortie };
}

/** Texte terminal d'un compte rendu de génération. */
export function rendreGeneration({ generes, omis, supprimes = [] }) {
  return [
    ...generes.map(({ composant, nombreUnions, chemin }) => (
      `${GLYPHES.tenu.brut} ${composant} : ${libelleNombre(nombreUnions, "union")} générée${nombreUnions === 1 ? "" : "s"}. Fichier : ${chemin}`
    )),
    ...omis.map(({ chemin, raison, cible }) => (raison === "collision"
      ? `${GLYPHES.corriger.brut} ${chemin} donne le même identifiant de code qu'un autre contrat : types non générés (lancez « ucm check »).`
      : raison === "collision-de-casse"
        ? `${GLYPHES.corriger.brut} ${chemin} donne un fichier de types que seule la casse distingue de celui d'un autre contrat : types non générés (renommez un des deux composants).`
      : raison === "fichier-existant"
        ? `${GLYPHES.corriger.brut} ${cible} n'a pas été écrit par ucm-typescript et reste tel quel : types de ${basename(chemin)} non générés (choisissez un autre dossier avec « --out »).`
      : `${GLYPHES.corriger.brut} ${basename(chemin)} illisible : types non générés (lancez « ucm check »).`)),
    ...supprimes.map((chemin) => `${GLYPHES.tenu.brut} ${chemin} supprimé : plus aucun contrat ne donne ces types.`),
  ].join("\n");
}
