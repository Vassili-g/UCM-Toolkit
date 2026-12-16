/**
 * `ucm tokens sorties` : les fichiers TypeScript ou JSON des tokens, écrits
 * depuis `tokens.json` selon la clé `sorties` de `ucm.config.json`.
 *
 * Le contenu vient de `fichiersDeSortie`, que le plugin Exporter appelle aussi.
 * Tous les réglages se calculent avant la première écriture. Un fichier dont le
 * contenu n'a pas changé n'est pas réécrit, et la commande ne supprime rien.
 *
 * Codes : 0 fichiers écrits, 1 tokens refusés, 2 invocation ou configuration
 * fautive. Un refus laisse les fichiers précédents en place.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { NOM_CONFIGURATION } from "@ucm-kit/core/format";
import { fichiersDeSortie, lireConfiguration, lireJsonDuDepot } from "@ucm-kit/core/lecteurs";

import { memeFichier, remplacer } from "./tokens-css.mjs";

export const USAGE_SORTIES = "ucm tokens sorties";

/** La commande `ucm tokens sorties`, et son code de sortie. Les sorties sont injectables, comme pour `ucm tokens css`. */
export function tokensSorties(arguments_, {
  racine = process.cwd(),
  ecrire = console.log,
  alerter = console.error,
  ecrireFichier = writeFileSync,
} = {}) {
  if (arguments_.length > 0) {
    alerter(`Argument inconnu : ${arguments_[0]}. La commande ne prend aucune option : les sorties se règlent dans ${NOM_CONFIGURATION}.\n\n${USAGE_SORTIES}`);
    return 2;
  }

  const { configuration, erreur: erreurConfiguration } = lireConfiguration(racine);
  if (erreurConfiguration) {
    alerter(erreurConfiguration);
    return 2;
  }
  const reglages = configuration.sorties;
  if (!Array.isArray(reglages) || reglages.length === 0) {
    alerter(`${NOM_CONFIGURATION} ne déclare aucune sortie : ajoutez la clé sorties, par exemple `
      + "[{ \"format\": \"typescript\", \"decoupage\": \"type\", \"resolution\": \"valeurs\", \"dossier\": \"src/tokens\" }].");
    return 2;
  }

  const source = resolve(racine, configuration.tokens);
  if (!existsSync(source)) {
    alerter(`${configuration.tokens} est introuvable. Exportez les tokens depuis Figma, ou corrigez le chemin tokens de ${NOM_CONFIGURATION}.`);
    return 1;
  }
  let document;
  try {
    document = lireJsonDuDepot(source);
  } catch {
    alerter(`${configuration.tokens} est illisible : ce n'est pas du JSON valide. Exportez de nouveau les tokens depuis Figma.`);
    return 1;
  }

  const fichiers = [];
  const refus = [];
  for (const reglage of reglages) {
    const resultat = fichiersDeSortie(document, reglage);
    if ("refus" in resultat) refus.push(...resultat.refus);
    else fichiers.push(...resultat.fichiers);
  }
  if (refus.length > 0) {
    alerter([`${configuration.tokens} ne donne pas les sorties demandées, et les fichiers précédents restent en place :`,
      ...refus.map(({ chemin, detail }) => `  ${chemin} : ${detail}`)].join("\n"));
    return 1;
  }

  const lus = [source, resolve(racine, NOM_CONFIGURATION)];
  const aEcrire = fichiers.map((fichier) => ({ ...fichier, cible: resolve(racine, fichier.chemin) }));
  for (const { chemin, cible } of aEcrire) {
    if (lus.some((lu) => memeFichier(cible, lu))) {
      alerter(`La sortie ${chemin} est un fichier que la commande lit : changez le dossier de cette sortie dans ${NOM_CONFIGURATION}.`);
      return 2;
    }
    if (existsSync(cible) && statSync(cible).isDirectory()) {
      alerter(`La sortie ${chemin} est un dossier : changez le dossier de cette sortie dans ${NOM_CONFIGURATION}.`);
      return 2;
    }
  }

  let ecrits = 0;
  for (const { chemin, contenu, cible } of aEcrire) {
    if (existsSync(cible) && readFileSync(cible, "utf8") === contenu) continue;
    const echec = remplacer(cible, contenu, ecrireFichier);
    if (echec) {
      alerter(`${chemin} n'a pas pu être écrit (${echec.code ?? echec.message}) : le fichier précédent reste en place.`);
      return 2;
    }
    ecrits += 1;
    ecrire(`${chemin} écrit.`);
  }
  ecrire(`${aEcrire.length} fichier${aEcrire.length > 1 ? "s" : ""} de sortie, ${ecrits} écrit${ecrits > 1 ? "s" : ""}, ${aEcrire.length - ecrits} inchangé${aEcrire.length - ecrits > 1 ? "s" : ""}.`);
  return 0;
}
