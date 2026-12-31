/**
 * Publie le contrôle des contrats défini par `@ucm-kit/core/lecteurs` et ajoute
 * le contrôle du graphe des tokens de version 4. `--report` commande explicitement
 * l'écriture ; `--base` reçoit de la CI le SHA qui borne la pull request.
 * Codes : 0 succès, 1 contrôles rouges, 2 invocation ou configuration fautive.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { CHEMIN_DES_DEROGATIONS, axesDeTokens, cheminImplementation, controlerRepository, lireConfiguration, lireJsonDuDepot, rapportAvecSection, rendreDiagnostic } from "@ucm-kit/core/lecteurs";
import { NOM_CONFIGURATION, etatDuFormatDeTokens } from "@ucm-kit/core/format";
import { contratsDuDossier } from "./contrats.mjs";
import { memeFichier, refusDuGrapheDesTokens } from "./tokens-css.mjs";
import { etatDeLAdaptateur } from "./adaptateur.mjs";
import { mesurerLesRangs } from "./rangs.mjs";
import { noyauEnDesaccord } from "./guide.mjs";

/**
 * Lit les arguments de `ucm check`.
 *
 * Rend `{ erreur }` plutôt que de lever : une invocation fautive est un
 * diagnostic à afficher, pas une stack trace, la même règle que les lecteurs
 * s'appliquent à un contrat malformé.
 */
export function lireArguments(arguments_) {
  const options = { base: null, report: null };

  for (let i = 0; i < arguments_.length; i += 1) {
    const argument = arguments_[i];
    if (argument === "--report" || argument === "--base") {
      const valeur = arguments_[i + 1];
      // Un drapeau suivi d'un autre drapeau est une valeur oubliée, pas une
      // valeur : sans ce contrôle, `--base --report x` prendrait « --report »
      // pour un sha et le diff échouerait trois appels plus loin.
      if (valeur === undefined || valeur.startsWith("--")) {
        return { erreur: `${argument} attend une valeur.` };
      }
      options[argument.slice(2)] = valeur;
      i += 1;
      continue;
    }
    return { erreur: `Argument inconnu : ${argument}` };
  }

  return { options };
}

/**
 * Ce que la pull request modifie, relevé par `git` depuis la base donnée.
 *
 * **Un échec de `git` n'entraîne aucun repli silencieux.** Sans relevé, le
 * périmètre s'ouvrirait à tous les contrats et le rapport parlerait de
 * composants que cette pull request ne touche pas : exactement le défaut que le
 * périmètre existe pour supprimer. Se tromper sans le dire est pire que
 * s'arrêter.
 */
export function releveDuDiff(racine, base, sourceTokens, executer = execFileSync) {
  const git = (arguments_) =>
    executer("git", arguments_, { cwd: racine, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

  // Le relevé ne filtre rien. Un glob de contrats, qui était ici, cachait au
  // noyau les fichiers d'implémentation, donc l'écart de conformité qu'une
  // demande vient d'ouvrir dans le code seul. Où vit une implémentation se
  // résout par le motif de `ucm.config.json` ; ce module n'a pas à le savoir,
  // et aucune extension de fichier ne s'écrit ici.
  let cheminsModifies;
  try {
    cheminsModifies = git(["diff", "--name-only", "-z", "--relative", base, "HEAD"]);
  } catch (erreur) {
    return {
      erreur: `Le diff depuis « ${base} » a échoué : ${erreur?.message ?? erreur}.\n`
        + "Vérifiez que ce sha existe dans le clone — une CI qui limite la profondeur du "
        + "checkout ne le contient pas forcément.",
    };
  }

  // `git diff --quiet` sort en 1 quand il y a une différence, et en 0 quand
  // rien n'a bougé. Tout autre statut (128 pour un sha inconnu, par exemple)
  // et un échec de lancement sans statut ne disent rien des tokens : c'est un
  // relevé raté, pas une différence.
  //
  // La question reste posée à git, et non déduite de la liste ci-dessus : lui
  // seul normalise le `./` d'un chemin de configuration, la casse selon
  // `core.ignorecase` et le dossier passé en pathspec.
  let tokensModifies = false;
  try {
    git(["diff", "--quiet", base, "HEAD", "--", sourceTokens]);
  } catch (erreur) {
    if (erreur?.status === 1) {
      tokensModifies = true;
    } else {
      return {
        erreur: `Le relevé des tokens « ${sourceTokens} » depuis « ${base} » a échoué : ${erreur?.message ?? erreur}.\n`
          + "Sans ce relevé, le rapport ne peut pas dire si les tokens ont changé.",
      };
    }
  }

  return { cheminsModifies: cheminsModifies.replaceAll("\0", "\n"), tokensModifies };
}

/**
 * Contrôle un repository et rend le code de sortie.
 *
 * Les sorties sont injectables pour que les tests lisent ce qui a été écrit
 * sans détourner la console du processus.
 */
export function check(arguments_, {
  racine = process.cwd(),
  adaptateur,
  erreurAdaptateur,
  echecsDeTests,
  maintenant = new Date(),
  ecrire = console.log,
  avertir = console.warn,
  alerter = console.error,
  ecrireFichier = writeFileSync,
  executerGit = execFileSync,
} = {}) {
  const { options, erreur: erreurArguments } = lireArguments(arguments_);
  if (erreurArguments) {
    alerter(`${erreurArguments}\n\nucm check [--base <sha>] [--report <chemin>]`);
    return 2;
  }

  const { configuration, erreur: erreurConfiguration } = lireConfiguration(racine);
  if (erreurConfiguration) {
    // Pas de rapport écrit ici, et c'est délibéré : formuler un diagnostic de
    // designer dans le CLI remettrait du vocabulaire de rapport dans l'outil,
    // ce que la scission en a sorti. Le filet du workflow publie déjà un
    // message quand le rapport manque : c'est exactement le cas qu'il couvre.
    alerter(erreurConfiguration);
    return 2;
  }

  if (options.report) {
    const cible = resolve(racine, options.report);
    const entrees = [
      resolve(racine, NOM_CONFIGURATION),
      resolve(racine, configuration.tokens),
      resolve(racine, CHEMIN_DES_DEROGATIONS),
      ...contratsDuDossier(resolve(racine, configuration.components)).flatMap((contrat) => [contrat, resolve(racine, cheminImplementation(contrat, configuration.implementation))]),
    ];
    if (cible.toLowerCase().endsWith('.contract.json') || entrees.some((entree) => memeFichier(cible, entree))) {
      alerter('--report désigne une entrée du contrôle. Choisissez un fichier Markdown séparé.');
      return 2;
    }
  }

  let perimetre = {};
  if (options.base) {
    const releve = releveDuDiff(racine, options.base, configuration.tokens, executerGit);
    if (releve.erreur) {
      alerter(releve.erreur);
      return 2;
    }
    perimetre = releve;
  }

  let mesures;
  try {
    mesures = mesurerLesRangs(racine, configuration, contratsDuDossier(resolve(racine, configuration.components)), {
      base: options.base,
      modifies: (perimetre.cheminsModifies ?? "").split("\n").filter(Boolean),
      executer: executerGit,
      maintenant,
      fichiersDuComposant: adaptateur?.lecteurDuCode?.fichiersDuComposant,
    });
  } catch (erreur) {
    alerter(erreur?.message ?? String(erreur));
    return 2;
  }
  const verdict = controlerRepository(racine, {
    configuration,
    adaptateur,
    echecsDeTests,
    maintenant,
    adaptateurAttendu: etatDeLAdaptateur(configuration.implementation, { adaptateur, erreurAdaptateur }),
    ...mesures,
    ...perimetre,
  });

  // Les versions antérieures gardent leur verdict. Le noyau rend déjà les
  // erreurs de lecture du fichier ; ce contrôle ajoute le graphe de version 4.
  // Une demande qui ne modifie que des contrats ne répond pas d'un tokens.json
  // qu'elle ne touche pas : le terminal avertit et rien n'est refusé.
  let document;
  try { document = lireJsonDuDepot(resolve(racine, configuration.tokens)); } catch { /* Le verdict porte l'erreur de lecture. */ }
  if (document && etatDuFormatDeTokens(document).version === 4) {
    const refus = refusDuGrapheDesTokens(document, axesDeTokens(document).axes);
    if (refus.length > 0) {
      const texte = [`${configuration.tokens} porte des références invalides :`, ...refus.map((ligne) => `  ${ligne}`)].join("\n");
      const demande = verdict.verdict?.demande;
      const enRepond = perimetre.tokensModifies || (demande !== "contrats-et-tokens" && demande !== "tokens-seuls");
      if (enRepond) {
        const section = rendreDiagnostic({
          severity: "error",
          title: "Des tokens portent des références invalides",
          count: refus.length,
          itemSingular: "référence",
          summary: `Des références de \`${configuration.tokens}\` ne donnent aucune valeur.`,
          detailsTitle: "Références invalides",
          details: refus,
          action: "Corrigez ces liens entre variables dans Figma, puis exportez de nouveau les tokens.",
          status: "La fusion reste bloquée.",
        }).join("\n").trimEnd();
        if (!verdict.bloquant) {
          verdict.terminal = verdict.terminal.filter(({ flux }) => flux !== "log");
          verdict.rapport = rapportAvecSection(null, section);
        } else verdict.rapport = rapportAvecSection(verdict.rapport, section);
        verdict.bloquant = true;
      }
      verdict.terminal.push({ flux: enRepond ? "error" : "warn", texte });
    }
  }

  // Le terminal, toujours, quoi qu'il arrive : c'est le seul canal qu'un
  // développeur lise en local, et le rapport ne s'écrit que sur demande.
  const flux = { log: ecrire, warn: avertir, error: alerter };
  for (const { flux: canal, texte } of verdict.terminal) flux[canal](texte);
  // Avertissement seul : la CLI juge avec son propre kit, le désaccord ne bloque rien.
  for (const ligne of noyauEnDesaccord(racine)) avertir(ligne);

  if (options.report) {
    const cible = resolve(racine, options.report);
    mkdirSync(dirname(cible), { recursive: true });
    ecrireFichier(cible, `${verdict.rapport}\n`, "utf8");
  }

  return verdict.erreurDInvocation ? 2 : verdict.bloquant ? 1 : 0;
}
