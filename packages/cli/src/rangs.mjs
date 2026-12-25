/** Mesure les rangs des contrats, de leur implémentation et des tokens sur le premier parent de Git. Le kit juge ces mesures. */
import { execFileSync } from "node:child_process";
import { isAbsolute, relative, resolve } from "node:path";
import { cheminImplementation, identifiantDuContrat } from "@ucm-kit/core/lecteurs";

/** Un chemin relatif au dossier contrôlé, avec les séparateurs que Git rend. */
const relatif = (racine, chemin) => relative(racine, resolve(racine, chemin)).replaceAll("\\", "/");
const cheminsDe = (texte) => texte.split("\0").filter(Boolean);

/** Le début d'un commit dans la sortie de `git log` : aucun chemin ne porte ce caractère. */
const DEBUT_DE_COMMIT = "\x01";

/**
 * Le dernier commit de la ligne principale qui touche chaque chemin, avec sa date.
 *
 * Un seul parcours de l'historique : un `git log` par fichier demandait 14 s à un
 * repository de 300 composants. Les chemins passent par l'entrée standard, car une
 * ligne de commande de Windows n'en porte que quelques centaines.
 */
function derniersCommits(git, reference, chemins) {
  const derniers = new Map();
  if (chemins.length === 0) return derniers;
  const sortie = git(
    ["log", "--stdin", "-z", "--relative", "--no-renames", "--name-only", "--first-parent", "--diff-merges=first-parent", "--format=%x01%H%x00%cI", reference],
    `--\n${chemins.map((chemin) => `:(literal)${chemin}\n`).join("")}`,
  );
  for (const commit of sortie.split(DEBUT_DE_COMMIT).slice(1)) {
    const [empreinte, depuis, ...touches] = commit.split("\0");
    for (const touche of touches) {
      const chemin = touche.replace(/^\n/, "");
      if (chemin !== "" && !derniers.has(chemin)) derniers.set(chemin, { commit: empreinte, depuis });
    }
  }
  return derniers;
}

/** Le plus petit rang connu des fichiers, `null` si aucun n'est connu. */
function rangDuCode(fichiers, mesurer) {
  const connus = fichiers.map((fichier) => mesurer(fichier).rang).filter((rang) => rang !== null);
  return connus.length === 0 ? null : Math.min(...connus);
}

/**
 * Sans dépôt Git, rend `historique: aucun`. Un clone superficiel se rend au kit sans rangs pour son diagnostic d'invocation.
 * Avec base, les changements viennent du diff de la demande ; sans base, ils viennent de la copie de travail, index compris.
 * Un fichier absent de la ligne principale reçoit `null`, jamais un rang qui inventerait son ancienneté.
 * Deux contrats de même nom de fichier ont chacun leur mesure : la clé est alors le chemin du contrat, au lieu de son identifiant.
 * Avec `fichiersDuComposant`, le rang du code d'un composant est le plus petit rang connu de ses fichiers, `null` si aucun n'est connu.
 */
export function mesurerLesRangs(racine, configuration, contrats, { base = null, modifies = [], executer = execFileSync, maintenant = new Date(), fichiersDuComposant } = {}) {
  // Les deux replis ci-dessous lisent le message de git : sa langue est fixée.
  const git = (arguments_, entree) => executer("git", arguments_, {
    cwd: racine, encoding: "utf8", stdio: [entree === undefined ? "ignore" : "pipe", "pipe", "pipe"], env: { ...process.env, LC_ALL: "C" },
    maxBuffer: Infinity, ...(entree === undefined ? {} : { input: entree }),
  });
  try { git(["rev-parse", "--show-toplevel"]); } catch (erreur) {
    if (/not a git repository/i.test(String(erreur?.stderr))) return { historique: "aucun", rangs: {} };
    throw erreur;
  }
  if (git(["rev-parse", "--is-shallow-repository"]).trim() === "true") return { historique: "superficiel", rangs: {} };

  const reference = base ?? "HEAD";
  let commits;
  try { commits = git(["rev-list", "--first-parent", reference]).trim().split("\n").filter(Boolean); } catch (erreur) {
    // Un dépôt initialisé, sans premier commit, n'a encore aucun rang. Une base donnée qui n'existe pas reste une erreur.
    if (!base && /bad revision|unknown revision|ambiguous argument/i.test(String(erreur?.stderr))) return { historique: "aucun", rangs: {} };
    throw erreur;
  }
  const rangParCommit = new Map(commits.map((commit, rang) => [commit, rang + 1]));
  const modifiesDuDossier = new Set(modifies.map((chemin) => relatif(racine, chemin)));
  if (!base) {
    for (const chemin of cheminsDe(git(["diff", "--name-only", "-z", "--relative", "HEAD"]))) modifiesDuDossier.add(chemin);
    for (const chemin of cheminsDe(git(["ls-files", "--others", "--exclude-standard", "-z"]))) modifiesDuDossier.add(chemin);
  }
  const codeDe = new Map(contrats.map((contrat) => {
    const implementation = cheminImplementation(contrat, configuration.implementation);
    return [contrat, fichiersDuComposant ? fichiersDuComposant(implementation).fichiers : [implementation]];
  }));
  const aMesurer = new Set([configuration.tokens, ...contrats, ...[...codeDe.values()].flat()].map((chemin) => relatif(racine, chemin)));
  // Un fichier hors du dossier contrôlé n'est pas dans la sortie de `--relative` : il n'a pas de rang.
  const derniers = derniersCommits(git, reference, [...aMesurer].filter((nom) => nom !== "" && !modifiesDuDossier.has(nom) && nom !== ".." && !nom.startsWith("../") && !isAbsolute(nom)));
  const mesurer = (chemin) => {
    const nom = relatif(racine, chemin);
    if (modifiesDuDossier.has(nom)) return { rang: 0, depuis: new Date(maintenant).toISOString() };
    const dernier = derniers.get(nom);
    return dernier === undefined ? { rang: null } : { rang: rangParCommit.get(dernier.commit) ?? null, depuis: dernier.depuis };
  };
  const identifiants = contrats.map(identifiantDuContrat);
  const estUnique = (id) => identifiants.indexOf(id) === identifiants.lastIndexOf(id);
  const composants = Object.fromEntries(contrats.map((contrat) => {
    const contratMesure = mesurer(contrat);
    const code = rangDuCode(codeDe.get(contrat), mesurer);
    const id = identifiantDuContrat(contrat);
    return [estUnique(id) ? id : relatif(racine, contrat), { contrat: contratMesure.rang, code, depuis: contratMesure.depuis }];
  }));
  return { historique: "complet", rangs: { tokens: mesurer(configuration.tokens).rang, composants } };
}
