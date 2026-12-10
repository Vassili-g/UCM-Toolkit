import { libelleNombre, rendreDiagnostic } from "./diagnostic-markdown.mjs";
import { cheminDeReference } from "./tokens-dtcg.mjs";
import { TYPES_D_ALERTE } from "@ucm-kit/core/referentiel";

const GLYPHES = Object.fromEntries(TYPES_D_ALERTE.map(({ id, texte }) => [id, texte]));

/** Le nom d'un composant dans une entrée : son identifiant, ou à défaut le nom de son fichier. */
const nomDeLEntree = (entree) => entree.id ?? entree.fichier;

/**
 * Le geste d'une référence absente qui bloque. Le contrôle lit le dépôt sans
 * les demandes ouvertes de la forge. Sans exclusion connue, deux causes restent possibles, des tokens
 * en attente de fusion ou des variables qui n'existent plus, et le message
 * donne le geste de chacune. UCM Exporter, qui voit ces demandes, tranche avant de
 * publier (`lireAvantEcriture`, `packages/plugin-exporter/src/depot.ts`).
 */
const ACTION_BLOQUANTE = "Si une demande de tokens est encore ouverte, le designer la fusionne d'abord, puis relance ce contrôle. Sinon, le designer remplace ces variables par les variables actuelles dans Figma, puis réexporte le composant.";

/** Une référence se lit par son chemin de token, sans les accolades du contrat. */
const cheminCite = (reference) => cheminDeReference(reference) ?? reference;

/** La projection possède la lecture de la sélection ; un dossier exclu ne désigne pas une collection exclue. */
export function referencesNonExportees(entrees, collections) {
  return new Map(entrees.flatMap(({ manquants }) => manquants.flatMap((reference) => {
    const chemin = cheminCite(reference);
    const collection = collections.find((prefixe) => chemin === prefixe || chemin.startsWith(`${prefixe}.`));
    return collection === undefined ? [] : [[reference, collection]];
  })));
}

export const causeDeLaCollection = (collection) => `collection non exportée « ${collection} »`;
export const gestesDesCollections = (exclues) => [...new Set(exclues.values())]
  .map((collection) => `Dans le mode Tokens d'UCM Exporter, cochez la collection « ${collection} », puis republiez les tokens.`)
  .join(" ");
const aUneAutreAbsence = (entrees, exclues) => entrees.some(({ manquants }) => manquants.some((reference) => !exclues.has(reference)));

/**
 * Dit quels contrats citent des références absentes de la source DTCG.
 *
 * `tokens.json` fait foi. Deux situations demandent deux sections, que le
 * verdict de la demande départage (`verdictDeLaDemande`, `verdict-bilan.mjs`) :
 *
 * - `bloquant: true` : le contrat est plus récent que les tokens, ou la demande
 *   le modifie, et il cite un token qui n'existe pas. Le geste est
 *   `ACTION_BLOQUANTE` ;
 * - `bloquant: false` : les tokens ont changé après le contrat, qui est « en
 *   retard sur les tokens ». Rien ne le bloque, mais le designer sait quels
 *   composants réexporter.
 *
 * `collectionsNonExportees` permet de nommer une collection exclue et de donner son geste de republication.
 * Chaque entrée porte `id` (ou `fichier`) et `manquants`. `tokensModifies`
 * choisit le résumé du retard : une demande qui retire les tokens le dit.
 */
export function sectionTokensManquants(entrees, { bloquant = false, tokensModifies = false, sourceTokens = "tokens.json", collectionsNonExportees = [] } = {}) {
  const concernes = entrees.filter((entree) => entree.manquants.length > 0);
  if (concernes.length === 0) return [];

  const exclues = referencesNonExportees(concernes, collectionsNonExportees);
  const details = concernes.flatMap((entree) =>
    entree.manquants.map((reference) => `${nomDeLEntree(entree)} : \`${cheminCite(reference)}\`${exclues.has(reference) ? ` (${causeDeLaCollection(exclues.get(reference))})` : ""}`));
  const geste = gestesDesCollections(exclues);
  const autreAbsence = aUneAutreAbsence(concernes, exclues);

  if (bloquant) {
    return rendreDiagnostic({
      severity: "error",
      title: "Des contrats citent des tokens absents",
      count: concernes.length,
      itemSingular: "contrat",
      summary: `\`${sourceTokens}\` est la source de vérité. Les références ci-dessous n'y existent pas.`,
      detailsTitle: "Références absentes",
      details,
      action: [geste, autreAbsence ? ACTION_BLOQUANTE : ""].filter(Boolean).join(" "),
      status: "La fusion reste bloquée.",
    });
  }

  return rendreDiagnostic({
    severity: "warning",
    title: "Des contrats citent des tokens retirés",
    count: concernes.length,
    itemSingular: "contrat",
    summary: tokensModifies
      ? "Cette demande retire des tokens que ces contrats citent encore."
      : `Ces contrats citent encore des tokens que \`${sourceTokens}\` ne contient plus.`,
    detailsTitle: "Références retirées",
    details,
    action: [geste, autreAbsence ? "Le designer doit réexporter ces composants depuis Figma." : ""].filter(Boolean).join(" "),
    status: "Ce retard ne bloque pas la fusion.",
  });
}

/**
 * Résume au terminal les références absentes, avec le verdict de la section
 * correspondante : un point qui bloque ne dit jamais qu'il ne bloque pas.
 */
export function resumeTerminalTokensManquants(entrees, sourceTokens, { bloquant = false, collectionsNonExportees = [] } = {}) {
  const total = entrees.reduce((somme, entree) => somme + entree.manquants.length, 0);
  if (total === 0) return null;
  const constat = `${libelleNombre(total, "référence")} de contrat absente${total === 1 ? "" : "s"} de ${sourceTokens}.`;
  const resume = bloquant
    ? `${GLYPHES.bloquant.brut} ${constat} Si une demande de tokens est ouverte, fusionnez-la d'abord, puis relancez ce contrôle. Sinon, remplacez ces variables par les variables actuelles dans Figma, puis réexportez le composant.`
    : `${GLYPHES.corriger.brut} ${constat} Réexportez les composants concernés. Ce retard ne bloque pas la fusion.`;
  const exclues = referencesNonExportees(entrees, collectionsNonExportees);
  if (exclues.size === 0) return resume;
  const details = [...exclues].map(([reference, collection]) => `${cheminCite(reference)} (${causeDeLaCollection(collection)}).`).join(" ");
  const debut = aUneAutreAbsence(entrees, exclues)
    ? resume
    : `${bloquant ? GLYPHES.bloquant.brut : GLYPHES.corriger.brut} ${constat}`;
  const statut = !bloquant && !aUneAutreAbsence(entrees, exclues) ? " Ce retard ne bloque pas la fusion." : "";
  return `${debut} ${details} ${gestesDesCollections(exclues)}${statut}`;
}
