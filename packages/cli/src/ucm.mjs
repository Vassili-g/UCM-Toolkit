#!/usr/bin/env node
/**
 * Aiguille la ligne de commande vers le kit et ses adaptateurs. Les commandes
 * publient les décisions du noyau sans dupliquer son orchestration.
 * Codes : 0 succès, 1 contrôles rouges, 2 invocation ou configuration fautive.
 */
import { existsSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

import { NOM_CONFIGURATION } from "@ucm-kit/core/format";
import { lireConfiguration } from "@ucm-kit/core/lecteurs";

import { chargerAdaptateur } from "./adaptateur.mjs";
import { aides } from "./aides.mjs";
import { check } from "./check.mjs";
import { USAGE_DEROGER, deroger } from "./deroger.mjs";
import { guide } from "./guide.mjs";
import { iconesDuRepository, rendreIcones } from "./icons.mjs";
import { FORGES, init, lireArgumentsInit, rendreInit } from "./init.mjs";
import { rapportGithub } from "./rapport-github.mjs";
import { rapportGitlab } from "./rapport-gitlab.mjs";
import { USAGE_TOKENS, tokensCss } from "./tokens-css.mjs";
import { tokensReferences } from "./tokens-references.mjs";
import { tokensSorties } from "./tokens-sorties.mjs";

/** Le verdict de tests qu'un orchestrateur de stack peut transmettre au CLI. */
function echecsDeTestsDepuis(env) {
  if (!env.UCM_ECHECS_DE_TESTS) return { valeur: undefined };
  try {
    const transmis = JSON.parse(env.UCM_ECHECS_DE_TESTS);
    if (typeof transmis !== "object" || transmis === null || !Array.isArray(transmis.echecs)) {
      throw new Error("forme invalide");
    }
    return {
      valeur: { echoue: transmis.echoue === true, echecs: transmis.echecs },
    };
  } catch {
    return {
      erreur: "UCM_ECHECS_DE_TESTS est illisible. L'orchestrateur doit transmettre un objet JSON avec `echoue` et `echecs`.",
    };
  }
}

/**
 * Les commandes de `ucm`, dans l'ordre de l'aide : le nom que le développeur tape, son usage, son rôle en une phrase et ses options.
 * `ucm --help` se construit depuis cette liste et d'elle seule : une commande ajoutée ici apparaît dans l'aide.
 * Un retour à la ligne dans un `role` ou une `note` est celui de l'aide imprimée ; remplacé par une espace, le texte est la phrase.
 */
export const COMMANDES = [
  {
    nom: "init",
    usage: `ucm init [--components <dossier>] [--tokens <dossier>] [--implementation <motif>] [--sans-agents] [--forge ${FORGES.join("|")}]`,
    role: "installe ce qui manque à ce repository, sans rien écraser",
    options: [
      { nom: "--components", role: "dossier sous lequel les contrats sont rangés" },
      { nom: "--tokens", role: "dossier qui reçoit tokens.json" },
      { nom: "--implementation", role: "où vit l'implémentation d'un contrat, {dir} et {id}\npour son dossier et son identifiant" },
      { nom: "--sans-agents", role: "n'écrit ni les relais d'agent, ni .ucm/conventions.md,\nni les gabarits" },
      {
        nom: "--forge",
        role: "la forge dont la CI est écrite ; sans elle, l'hôte du\nremote origin, puis la présence de .gitlab-ci.yml\ndécident, et GitHub sinon",
      },
    ],
    note: "Les trois n'agissent qu'à la première installation : ucm init n'écrase\njamais un ucm.config.json existant.",
  },
  {
    nom: "check",
    usage: "ucm check [--base <sha>] [--report <chemin>]",
    role: "contrôle les contrats et rend le rapport du designer",
    options: [
      { nom: "--base", role: "limite les états informatifs aux contrats modifiés depuis ce sha" },
      { nom: "--report", role: "écrit le rapport markdown à ce chemin, en plus du terminal" },
    ],
  },
  {
    nom: "deroger",
    usage: USAGE_DEROGER,
    role: "écrit la dérogation motivée d'un constat du code",
    options: [
      { nom: "--motif", role: "la raison pour laquelle le code garde l'écart" },
      { nom: "--par", role: "l'auteur ; sans lui, git config user.name" },
    ],
    note: "Les coordonnées suivent le genre du constat, dans l'ordre que le\nconstat donne. Seules --motif et --par sont des options.",
  },
  { nom: "icons", usage: "ucm icons", role: "liste les icônes que les contrats réclament", options: [] },
  {
    nom: "tokens css",
    usage: "ucm tokens css --out <fichier> [--sans-modes]",
    role: "écrit la feuille CSS des tokens et de leurs modes",
    options: [
      { nom: "--out", role: "la feuille à écrire, remplacée seulement si le fichier de\ntokens donne une feuille" },
      { nom: "--sans-modes", role: "écrit la valeur par défaut de chaque token, pour un\nfichier exporté avant la déclaration des axes" },
    ],
  },
  {
    nom: "tokens references",
    usage: "ucm tokens references [--verifier] <fichiers…>",
    role: "remplace les références de tokens dans le code et les feuilles .css, .scss et .less",
    options: [
      { nom: "--verifier", role: "n'écrit rien, sort en 1 s'il reste une référence à\nremplacer ou un cas laissé" },
      { nom: "<fichiers>", role: "les fichiers de code ou les feuilles à réécrire" },
    ],
  },
  {
    nom: "tokens sorties",
    usage: "ucm tokens sorties",
    role: "écrit les fichiers TypeScript ou JSON des tokens",
    options: [],
    note: "Lit la clé sorties de ucm.config.json : une liste de réglages\n{ format, decoupage, resolution, dossier }. Aucun fichier n'est supprimé, un\nfichier inchangé n'est pas réécrit.",
  },
  {
    nom: "aides",
    usage: "ucm aides [<aide> [--personnaliser [<chemin>]]]",
    role: "liste les aides à l'implémentation et leur origine",
    options: [
      { nom: "<aide>", role: "imprime son sens, son écriture par défaut et sa preuve" },
      { nom: "--personnaliser", role: "ajoute la section de l'aide au .ucm/conventions.md le\nplus proche du chemin, à éditer, sans rien écraser" },
    ],
  },
  {
    nom: "guide",
    usage: "ucm guide <contrat> [--out <fichier>]",
    role: "imprime ce qu'un agent lit avant d'implémenter un contrat",
    options: [
      { nom: "<contrat>", role: "le fichier .contract.json à implémenter" },
      { nom: "--out", role: "écrit le guide dans ce fichier plutôt que dans le terminal" },
    ],
  },
  {
    nom: "rapport-github",
    usage: "ucm rapport-github --depot <propriétaire/nom> --demande <numéro> --fichier <chemin> [--api <url>]",
    role: "publie le rapport en commentaire d'une pull request GitHub",
    options: [
      { nom: "--depot", role: "le repository, écrit propriétaire/nom" },
      { nom: "--demande", role: "le numéro de la pull request dans ce repository" },
      { nom: "--fichier", role: "le rapport écrit par ucm check --report" },
      { nom: "--api", role: "l'API GitHub, https://api.github.com par défaut" },
    ],
    note: "Le jeton se lit dans GITHUB_TOKEN. Sans lui, la commande le dit et\nsort en 0.",
  },
  {
    nom: "rapport-gitlab",
    usage: "ucm rapport-gitlab --projet <id> --merge-request <iid> --fichier <chemin> [--api <url>]",
    role: "publie le rapport en note d'une merge request GitLab",
    options: [
      { nom: "--projet", role: "l'identifiant ou le chemin du projet GitLab" },
      { nom: "--merge-request", role: "le numéro de la merge request dans ce projet" },
      { nom: "--fichier", role: "le rapport écrit par ucm check --report" },
      { nom: "--api", role: "l'API GitLab, https://gitlab.com/api/v4 par défaut" },
    ],
    note: "Le jeton se lit dans UCM_GITLAB_TOKEN. Sans lui, la commande le dit et\nsort en 0.",
  },
  { nom: "--help", usage: "ucm --help", role: "affiche cette aide", options: [] },
];

/** Pose une marge devant chaque ligne d'un texte sauf la première, que sa tête précède déjà. */
const sousLaMarge = (texte, marge) => texte.split("\n").join(`\n${marge}`);

/** Le bloc d'une commande : son usage, ses options alignées sur la plus longue, puis sa note. */
function blocDeLAide({ usage, options, note }) {
  const largeur = Math.max(...options.map(({ nom }) => nom.length));
  const lignes = options.map(({ nom, role }) => `      ${nom.padEnd(largeur)}  ${sousLaMarge(role, " ".repeat(8 + largeur))}`);
  if (note) lignes.push(`      ${sousLaMarge(note, "      ")}`);
  return [`  ${usage}`, ...lignes].join("\n");
}

const AIDE = [
  "ucm — la ligne de commande UCM",
  COMMANDES.map(({ nom, role }) => `  ucm ${nom.padEnd(14)}  ${role}`).join("\n"),
  ...COMMANDES.filter(({ options }) => options.length > 0).map(blocDeLAide),
  "Codes de sortie : 0 tout est passé, 1 des contrôles ont échoué, 2 l'invocation\nou la configuration est fautive.",
].join("\n\n");

/** Rapporte aussi les pannes synchrones et les rejets des commandes asynchrones. */
export function executer(arguments_, options = {}) {
  const signaler = (erreur) => {
    const alerter = options.alerter ?? console.error;
    alerter(`La commande ucm ${arguments_[0]} n'a pas pu aboutir : ${erreur?.message ?? erreur}\n`
      + "Un développeur doit corriger l'erreur signalée, puis relancer la commande.");
    return 2;
  };
  try {
    const resultat = executerCommande(arguments_, options);
    return resultat instanceof Promise ? resultat.catch(signaler) : resultat;
  } catch (erreur) {
    return signaler(erreur);
  }
}

function executerCommande(arguments_, {
  racine = process.cwd(),
  env = process.env,
  ecrire = console.log,
  ...sorties
} = {}) {
  const racineInitiale = racine;
  for (let candidate = resolve(racine); ; candidate = dirname(candidate)) {
    if (existsSync(resolve(candidate, NOM_CONFIGURATION)) || existsSync(resolve(candidate, ".git"))) {
      racine = candidate;
      break;
    }
    const parent = dirname(candidate);
    if (parent === candidate) {
      racine = racineInitiale;
      break;
    }
  }
  const [commande] = arguments_;

  if (commande === undefined || commande === "--help" || commande === "-h") {
    ecrire(AIDE);
    return 0;
  }

  if (commande === "init") {
    const { chemins, sansAgents, forge, erreur } = lireArgumentsInit(arguments_.slice(1));
    if (erreur) {
      const alerter = sorties.alerter ?? console.error;
      alerter(`${erreur}\n\nucm init [--components <dossier>] [--tokens <dossier>] [--implementation <motif>] [--sans-agents] [--forge github|gitlab]`);
      return 2;
    }
    // Un adaptateur qui ne se charge pas prive le repository de ses gabarits,
    // pas du reste de l'installation : `init` reçoit l'erreur et la rapporte.
    return chargerAdaptateur(racine)
      .then((adaptateur) => ({ adaptateur }), (erreurAdaptateur) => ({ erreurAdaptateur }))
      .then((chargement) => {
        ecrire(rendreInit(init(racine, { chemins, sansAgents, forge, git: sorties.git, ...chargement })));
        return 0;
      });
  }

  if (commande === "check") {
    // Le contrôle écrit sur trois canaux distincts, et le terminal en dépend :
    // un écart de parité en ⚠ et un contrat cassé en ✗ ne doivent pas se lire
    // sur le même flux. Le défaut de `check` les branche sur la console.
    const tests = echecsDeTestsDepuis(env);
    if (tests.erreur) {
      const alerter = sorties.alerter ?? console.error;
      alerter(tests.erreur);
      return 2;
    }
    return chargerAdaptateur(racine)
      .then((adaptateur) => check(arguments_.slice(1), {
        racine,
        adaptateur: adaptateur ?? undefined,
        echecsDeTests: tests.valeur,
        ecrire,
        ...sorties,
      }), (erreurAdaptateur) => check(arguments_.slice(1), {
        racine,
        erreurAdaptateur,
        echecsDeTests: tests.valeur,
        ecrire,
        ...sorties,
      }));
  }

  if (commande === "tokens") {
    if (arguments_[1] !== undefined && arguments_[1] !== "css" && arguments_[1] !== "references" && arguments_[1] !== "sorties") {
      (sorties.alerter ?? console.error)(`Sous-commande inconnue : ${arguments_[1]}. ucm tokens attend css, references ou sorties.

${USAGE_TOKENS}`);
      return 2;
    }
    const sousCommande = { references: tokensReferences, sorties: tokensSorties }[arguments_[1]] ?? tokensCss;
    return sousCommande(arguments_.slice(1).slice(arguments_[1] === "css" || arguments_[1] === undefined ? 0 : 1), {
      racine,
      ecrire,
      alerter: sorties.alerter ?? console.error,
    });
  }

  if (commande === "deroger") {
    return deroger(arguments_.slice(1), { racine, ecrire, alerter: sorties.alerter ?? console.error, executerGit: sorties.executerGit });
  }

  if (commande === "aides") {
    return aides(arguments_.slice(1), { racine, ecrire, alerter: sorties.alerter ?? console.error });
  }

  if (commande === "guide") {
    return guide(arguments_.slice(1), { racine, ecrire, alerter: sorties.alerter ?? console.error });
  }

  if (commande === "rapport-github") {
    return rapportGithub(arguments_.slice(1), {
      racine,
      env,
      fetch: sorties.fetch,
      ecrire,
      alerter: sorties.alerter ?? console.error,
    });
  }

  if (commande === "rapport-gitlab") {
    return rapportGitlab(arguments_.slice(1), {
      racine,
      env,
      fetch: sorties.fetch,
      ecrire,
      alerter: sorties.alerter ?? console.error,
    });
  }

  if (commande === "icons") {
    if (arguments_.length > 1) {
      const alerter = sorties.alerter ?? console.error;
      alerter(`Argument inconnu : ${arguments_[1]}\n\nucm icons`);
      return 2;
    }
    const { configuration, erreur } = lireConfiguration(racine);
    if (erreur) {
      // La configuration est refusée ici comme ailleurs : retomber sur les
      // défauts ferait chercher les contrats dans un autre dossier et rendre
      // une liste vide, qui se lit comme « aucune icône » alors qu'elle veut
      // dire « je n'ai rien regardé ».
      ecrire(erreur);
      return 2;
    }
    ecrire(rendreIcones(iconesDuRepository(racine, configuration.components)));
    return 0;
  }

  ecrire(`Commande inconnue : ${commande}\n\n${AIDE}`);
  return 2;
}

// Le module s'exporte et s'exécute : les tests appellent `executer`, le binaire
// passe par ici. Sans cette garde, importer le module lancerait la commande.
//
// La comparaison passe par `realpathSync` parce que npm installe le binaire
// comme un lien : sans résolution, le chemin lancé et celui du module diffèrent,
// et `ucm` se contenterait de ne rien faire, en sortant 0.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(await executer(process.argv.slice(2)));
}
