/**
 * `.claude/skills/` suit `.agents/skills/`, sans copie périmée ni orpheline.
 *
 * Claude Code ne lit que `.claude/skills/` ; une skill ajoutée à
 * `.agents/skills/` sans son fichier généré resterait invisible pour lui.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ecartsDesSkills, synchroniserLesSkills } from "../scripts/skills-claude.mjs";

const racine = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("chaque skill de .agents/skills/ a son fichier à jour dans .claude/skills/, et aucun autre", () => {
  const { aEcrire, aRetirer } = ecartsDesSkills(racine);
  assert.deepEqual(
    { aEcrire, aRetirer },
    { aEcrire: [], aRetirer: [] },
    "Lancer `node scripts/skills-claude.mjs` (ou `npm run vues`), puis commiter `.claude/skills/`.",
  );
});

test("chaque skill a un name égal à son dossier et une description sur une ligne, que Codex sait lire", () => {
  // Codex 0.176 a omis de sa liste une skill dont la description courait sur plusieurs lignes.
  const fautes = [];
  for (const nom of readdirSync(join(racine, ".agents/skills"))) {
    const chemin = join(racine, ".agents/skills", nom, "SKILL.md");
    if (!existsSync(chemin)) continue;
    const entete = readFileSync(chemin, "utf8").replace(/\r\n/g, "\n").split("---\n")[1] ?? "";
    const lignes = entete.split("\n").filter(Boolean);
    if (!lignes.includes(`name: ${nom}`)) fautes.push(`${nom} : name différent du dossier`);
    if (!lignes.some((l) => /^description: \S/.test(l)) || lignes.some((l) => !/^[a-z-]+: /.test(l))) fautes.push(`${nom} : description absente ou sur plusieurs lignes`);
  }
  assert.deepEqual(fautes, []);
});

test("le fichier généré garde le frontmatter de la source et renvoie vers elle ; une skill disparue est retirée", () => {
  const depot = mkdtempSync(join(tmpdir(), "skills-"));
  const source = join(depot, ".agents/skills/essai/SKILL.md");
  mkdirSync(dirname(source), { recursive: true });
  writeFileSync(source, "---\r\nname: essai\r\ndescription: Faire un essai.\r\n---\r\n\r\n# Essai\r\n\r\nCorps.\r\n");
  mkdirSync(join(depot, ".claude/skills/ancienne"), { recursive: true });
  writeFileSync(join(depot, ".claude/skills/ancienne/SKILL.md"), "x");

  assert.deepEqual(synchroniserLesSkills(depot), [".claude/skills/essai/SKILL.md", ".claude/skills/ancienne"]);
  const copie = readFileSync(join(depot, ".claude/skills/essai/SKILL.md"), "utf8");
  assert.ok(copie.startsWith("---\nname: essai\ndescription: Faire un essai.\n---\n"));
  assert.ok(copie.includes("(../../../.agents/skills/essai/SKILL.md)"));
  assert.ok(!copie.includes("Corps."));
  assert.deepEqual(synchroniserLesSkills(depot), []);
});
