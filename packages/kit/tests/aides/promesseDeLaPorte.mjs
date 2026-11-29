/**
 * Le mécanisme que partagent les tests d'une porte publiée : le kit
 * (`apiPublique.test.mjs`, porte `@ucm-kit/core/modules`) et l'adaptateur
 * (`packages/adapter-typescript/tests/usagesPromis.test.mjs`, porte
 * `@ucm-kit/adapter-typescript/usages`). Ce fichier lit le journal, compare les
 * numéros, lit la version précédente dans Git, compile des extraits contre la
 * déclaration et fabrique un dépôt Git. Chaque test garde ses attendus, ses
 * noms, ses déclarations et les fautes que sa porte exige : la règle de décision
 * est dans `packages/kit/invariants/versionnage.md`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import ts from "typescript";

export const GENRES = ["ajout", "déprécié", "rupture"];

export const enSlash = (chemin) => chemin.split("\\").join("/");

/** Les portes qu'un module de source importe ou republie. */
export const portesDe = (source) => ts.preProcessFile(source, true, true).importedFiles.map(({ fileName }) => fileName);

/**
 * Les entrées du journal : un titre `## x.y.z` par version, puis un titre
 * `### <genre>` par entrée. Une entrée nomme ses noms entre accents graves et
 * dit qui a décidé sur une ligne « Décidé par ... ».
 */
export function lireLeJournal(texte) {
  const entrees = [];
  const anomalies = [];
  let version = null;
  let courante = null;
  for (const ligne of texte.split(/\r?\n/)) {
    const titreDeVersion = /^## (.*\S)\s*$/.exec(ligne);
    const titreDEntree = /^### (.*\S)\s*$/.exec(ligne);
    if (titreDeVersion) {
      courante = null;
      if (/^\d+\.\d+\.\d+$/.test(titreDeVersion[1])) version = titreDeVersion[1];
      else {
        version = null;
        anomalies.push(`le titre « ${titreDeVersion[1]} » n'est pas un numéro de version (« ## x.y.z »)`);
      }
    } else if (titreDEntree) {
      if (version === null) anomalies.push(`l'entrée « ${titreDEntree[1]} » n'est sous aucun numéro de version`);
      courante = { version, genre: titreDEntree[1], texte: "" };
      entrees.push(courante);
    } else if (courante) courante.texte += `${ligne}\n`;
  }
  for (const entree of entrees) {
    entree.noms = new Set([...entree.texte.matchAll(/`([^`\n]+)`/g)].map((trouve) => trouve[1]));
    entree.decidePar = /^Décidé par (\S.*)$/m.exec(entree.texte)?.[1] ?? null;
    if (!GENRES.includes(entree.genre)) anomalies.push(`${entree.version} : le genre « ${entree.genre} » n'est pas l'un de ${GENRES.join(", ")}`);
    if (entree.decidePar === null) anomalies.push(`${entree.version} ${entree.genre} : la ligne « Décidé par ... » manque`);
  }
  return { entrees: entrees.filter((entree) => entree.version !== null), anomalies };
}

export const analyser = (version) => String(version).split(".").map(Number);

export function comparer(a, b) {
  const [x, y] = [analyser(a), analyser(b)];
  for (let rang = 0; rang < 3; rang += 1) if (x[rang] !== y[rang]) return x[rang] - y[rang];
  return 0;
}

/**
 * Le point de départ de la règle d'une porte : les entrées du journal que le
 * changement couvre (postérieures à `ref.version`, au plus à la version
 * courante si elle monte), le chiffre du milieu de la référence et `exigerEntree`,
 * qui note une faute quand aucune entrée du genre donné ne nomme le nom.
 */
export function contexteDeLaRegle({ ref, courant, entrees, cheminDuJournal }) {
  const fautes = [];
  const monte = courant.version !== ref.version;
  const dansLeChangement = entrees.filter((entree) => comparer(entree.version, ref.version) > 0 && (!monte || comparer(entree.version, courant.version) <= 0));
  const entreesDe = (genre, nom) => dansLeChangement.filter((entree) => entree.genre === genre && entree.noms.has(nom));
  const exigerEntree = (genre, nom, pourquoi) => {
    const trouvees = entreesDe(genre, nom);
    if (trouvees.length === 0) fautes.push(`${pourquoi} : le journal (${cheminDuJournal}) n'a aucune entrée « ${genre} » qui nomme \`${nom}\`, dans une version postérieure à ${ref.version}.`);
    return trouvees;
  };
  return { fautes, monte, dansLeChangement, milieuDeLaRef: analyser(ref.version)[1], exigerEntree };
}

/** Même réglage que `versionSuitLeContenu` : le mode des fichiers ne compte pas. */
export function git(racine, ...arguments_) {
  return execFileSync("git", ["-c", "core.fileMode=false", ...arguments_], { cwd: racine, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/**
 * Le commit de la version précédente d'une porte. Une version posée dans la
 * copie de travail, ou une porte modifiée sans nouveau numéro, se compare à
 * `HEAD`. Une version déjà commitée se compare au parent du commit qui a posé
 * son numéro : c'est lui qui rend à la porte tout ce que cette version a changé.
 * `chemins` est l'ensemble des fichiers qui font la porte, `manifeste` celui qui
 * porte le numéro.
 */
export function referenceDeLaPorte({ racine, versionCourante, manifeste, chemins, nomDeLaPorte }) {
  const sansHistorique = "L'historique Git ne remonte pas assez loin pour lire la version précédente de "
    + `${nomDeLaPorte} (clone superficiel ?). Lancer \`git fetch --unshallow\`, ou \`fetch-depth: 0\` dans la CI.`;
  const versionAuCommit = (commit) => {
    try {
      return JSON.parse(git(racine, "show", `${commit}:${manifeste}`)).version;
    } catch {
      return null;
    }
  };
  let commits;
  try {
    commits = git(racine, "log", "--format=%H", "--", manifeste).split("\n").filter(Boolean);
  } catch {
    throw new Error(sansHistorique);
  }
  if (commits.length === 0) throw new Error(`${manifeste} n'est dans aucun commit : l'historique ne peut rien dire.`);
  const anterieur = commits.findIndex((commit) => versionAuCommit(commit) !== versionCourante);
  const commitDuNumero = anterieur === 0 ? null : anterieur === -1 ? commits.at(-1) : commits[anterieur - 1];
  const propre = git(racine, "status", "--porcelain", "--", ...chemins).trim() === "";
  const reference = commitDuNumero === null || !propre ? "HEAD" : `${commitDuNumero}^`;
  try {
    git(racine, "rev-parse", "--verify", "--quiet", `${reference}^{commit}`);
  } catch {
    throw new Error(sansHistorique);
  }
  return reference;
}

/** Le lecteur de fichiers d'un état : sur le disque si `ref` est `null`, sinon dans Git ; `null` si le fichier manque. */
export function lecteurDEtat(racine, ref) {
  return (chemin) => {
    if (ref === null) {
      try {
        return readFileSync(join(racine, chemin), "utf8");
      } catch {
        return null;
      }
    }
    try {
      return git(racine, "show", `${ref}:${chemin}`);
    } catch {
      return null;
    }
  };
}

/** Le journal d'un dépôt, lu sur le disque ; un journal absent se dit par ses fautes (aucune entrée). */
export function journalDuDepot(racine, cheminDuJournal) {
  let texte = "";
  try {
    texte = readFileSync(join(racine, cheminDuJournal), "utf8");
  } catch {
    // Un journal absent se dit par ses fautes : aucune entrée n'existe.
  }
  return lireLeJournal(texte);
}

/**
 * Compile des extraits TypeScript contre une porte telle qu'un module la voit,
 * et rend les erreurs. `prefixe` nomme les fichiers virtuels, `finDeLaDeclaration`
 * est la fin du chemin de la déclaration dont les erreurs comptent aussi.
 */
export function erreursDeCompilation({ extraits, dossierDesTests, prefixe, finDeLaDeclaration }) {
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noEmit: true,
    types: [],
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
  };
  const virtuels = new Map(extraits.map((texte, rang) => [enSlash(join(dossierDesTests, `__${prefixe}-types-${rang}.ts`)), texte]));
  const hote = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = hote;
  hote.fileExists = (nom) => virtuels.has(enSlash(nom)) || fileExists.call(hote, nom);
  hote.readFile = (nom) => virtuels.get(enSlash(nom)) ?? readFile.call(hote, nom);
  hote.getSourceFile = (nom, ...reste) => (virtuels.has(enSlash(nom))
    ? ts.createSourceFile(nom, virtuels.get(enSlash(nom)), ts.ScriptTarget.ES2022, true)
    : getSourceFile.call(hote, nom, ...reste));
  const programme = ts.createProgram([...virtuels.keys()], options, hote);
  const concernes = programme.getSourceFiles().filter((fichier) => virtuels.has(enSlash(fichier.fileName)) || enSlash(fichier.fileName).endsWith(finDeLaDeclaration));
  return concernes.flatMap((fichier) => [...programme.getSyntacticDiagnostics(fichier), ...programme.getSemanticDiagnostics(fichier)])
    .map((erreur) => `${erreur.file ? enSlash(erreur.file.fileName).split("/").at(-1) : ""} : ${ts.flattenDiagnosticMessageText(erreur.messageText, "\n")}`);
}

/** Un dépôt Git temporaire, détruit au retour du rappel ; le rappel reçoit `{ racine, ecrire, commiter }`. */
export function depotFabrique(prefixe, rappel) {
  const racine = mkdtempSync(join(tmpdir(), prefixe));
  const ecrire = (fichiers) => {
    for (const [chemin, contenu] of Object.entries(fichiers)) {
      mkdirSync(dirname(join(racine, chemin)), { recursive: true });
      writeFileSync(join(racine, chemin), typeof contenu === "string" ? contenu : JSON.stringify(contenu));
    }
  };
  const commiter = (message) => {
    git(racine, "add", "-A");
    git(racine, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-q", "-m", message);
  };
  git(racine, "init", "-q");
  try {
    rappel({ racine, ecrire, commiter });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}
