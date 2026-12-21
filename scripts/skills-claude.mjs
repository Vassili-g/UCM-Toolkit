/**
 * Écrit `.claude/skills/<nom>/SKILL.md` pour chaque skill de `.agents/skills/`.
 *
 * Codex lit `.agents/skills/` de lui-même ; Claude Code lit seulement
 * `.claude/skills/`. Chaque fichier écrit reprend le frontmatter de la source,
 * que Claude Code charge au démarrage, et renvoie vers elle pour le corps : la
 * procédure reste en un seul endroit. Pas de lien symbolique : Git sous Windows
 * peut l'écrire en simple fichier texte.
 *
 * `node scripts/skills-claude.mjs` écrit les fichiers manquants ou périmés et
 * retire ceux dont la source a disparu ; `npm run vues` l'appelle aussi.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCES = ".agents/skills";
const COPIES = ".claude/skills";

const sansRetourChariot = (texte) => texte.replace(/\r\n/g, "\n");

/** Le frontmatter d'un SKILL.md, délimiteurs compris, ou une erreur qui nomme le fichier. */
function frontmatter(texte, chemin) {
  const trouve = sansRetourChariot(texte).match(/^---\n[\s\S]*?\n---\n/);
  if (!trouve) throw new Error(`${chemin} n'a pas de frontmatter entre deux lignes ---`);
  return trouve[0];
}

/** Contenu attendu de chaque fichier de `.claude/skills/`, par chemin relatif à la racine. */
export function skillsAttendus(racine) {
  const attendus = new Map();
  const dossier = join(racine, SOURCES);
  for (const nom of readdirSync(dossier).sort()) {
    const source = join(dossier, nom, "SKILL.md");
    if (!existsSync(source)) continue;
    const cible = `${SOURCES}/${nom}/SKILL.md`;
    attendus.set(
      `${COPIES}/${nom}/SKILL.md`,
      `${frontmatter(readFileSync(source, "utf8"), cible)}\n`
        + `Fichier écrit par \`scripts/skills-claude.mjs\`. La procédure est dans [\`${cible}\`](../../../${cible}), sa seule source. La lire en entier et la suivre.\n`,
    );
  }
  return attendus;
}

/** Fichiers à écrire (absents ou périmés) et dossiers de skill à retirer (source disparue). */
export function ecartsDesSkills(racine) {
  const attendus = skillsAttendus(racine);
  const aEcrire = [...attendus].filter(([chemin, contenu]) => {
    const absolu = join(racine, chemin);
    return !existsSync(absolu) || sansRetourChariot(readFileSync(absolu, "utf8")) !== contenu;
  }).map(([chemin]) => chemin);
  const dossierCopies = join(racine, COPIES);
  const aRetirer = existsSync(dossierCopies)
    ? readdirSync(dossierCopies).filter((nom) => !attendus.has(`${COPIES}/${nom}/SKILL.md`)).map((nom) => `${COPIES}/${nom}`)
    : [];
  return { aEcrire, aRetirer, attendus };
}

/** Met `.claude/skills/` d'accord avec `.agents/skills/` ; rend les chemins écrits ou retirés. */
export function synchroniserLesSkills(racine) {
  const { aEcrire, aRetirer, attendus } = ecartsDesSkills(racine);
  for (const chemin of aEcrire) {
    mkdirSync(dirname(join(racine, chemin)), { recursive: true });
    writeFileSync(join(racine, chemin), attendus.get(chemin));
  }
  for (const chemin of aRetirer) rmSync(join(racine, chemin), { recursive: true, force: true });
  return [...aEcrire, ...aRetirer];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
  const changes = synchroniserLesSkills(racine);
  console.log(changes.length === 0 ? "Skills de Claude Code à jour" : changes.map((c) => `Réécrit : ${c}`).join("\n"));
}
