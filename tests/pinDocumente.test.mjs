/**
 * Une commande écrite dans la documentation porte un numéro de version, et un numéro
 * écrit à la main dérive.
 */
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { bilanSansRefus, documents } from "../scripts/pins-servis.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");

const PAQUETS = ["@ucm-kit/cli", "@ucm-kit/adapter-typescript"];

/**
 * Le document qui montre délibérément une autre version que celle du dépôt.
 *
 * La recette externe s'installe depuis le registre, jamais depuis le dépôt :
 * jouer une recette contre un paquet que npm ne sert pas encore ne prouve rien.
 * Ses commandes épinglent donc la version publiée, et elles ont raison contre ce
 * garde-fou.
 */
const RECETTE = "docs/guides/RECETTE.md";

function versionDe(paquet) {
  const dossier = paquet === "@ucm-kit/cli" ? "cli" : "adapter-typescript";
  return JSON.parse(readFileSync(join(racine, "packages", dossier, "package.json"), "utf8")).version;
}

test("les notes de travail locales ne sont pas des commandes publiées", () => {
  const dossier = mkdtempSync(join(tmpdir(), "ucm-pins-"));
  try {
    mkdirSync(join(dossier, "_local"));
    mkdirSync(join(dossier, "paquet", "_local"), { recursive: true });
    writeFileSync(join(dossier, "README.md"), "Une commande publiée.\n");
    writeFileSync(join(dossier, "_local", "note.md"), "Un pin ancien.\n");
    writeFileSync(join(dossier, "paquet", "_local", "note.md"), "Un autre pin ancien.\n");
    assert.deepEqual(documents(dossier), [join(dossier, "README.md")]);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});

test("chaque pin montré par la documentation est celui que ce dépôt porte", () => {
  const attendues = new Map(PAQUETS.map((paquet) => [paquet, versionDe(paquet)]));

  const fautes = [];
  let montres = 0;
  let exemptes = 0;

  for (const chemin of documents()) {
    const relatif = relative(racine, chemin).split(sep).join("/");
    const contenu = readFileSync(chemin, "utf8");
    if (relatif === RECETTE) {
      for (const paquet of PAQUETS) {
        const motif = new RegExp(`${paquet.replace("/", "\\/")}@([\\w.-]+)`, "g");
        exemptes += [...contenu.matchAll(motif)].length;
      }
      continue;
    }

    for (const [paquet, attendue] of attendues) {
      const motif = new RegExp(`${paquet.replace("/", "\\/")}@([\\w.-]+)`, "g");
      for (const trouve of contenu.matchAll(motif)) {
        montres += 1;
        if (trouve[1] !== attendue) {
          fautes.push(
            `${relatif} montre ${paquet}@${trouve[1]}, et ce dépôt porte ${attendue}. `
              + `Un lecteur copierait une commande qui installe autre chose que ce paquet-ci.`,
          );
        }
      }
    }
  }

  // Zéro occurrence passerait sans rien contrôler : une section supprimée, et le
  // garde-fou disparaîtrait en silence. C'est la faute qu'il empêche.
  assert.ok(montres > 0, "la documentation ne montre plus aucune commande épinglée");

  // Une exemption qui ne couvre plus rien ment sur ce qu'elle protège : soit la
  // recette a perdu ses commandes, soit elle a été renommée sans que le garde-fou
  // suive.
  assert.ok(exemptes > 0, `${RECETTE} ne montre plus aucune commande épinglée`);

  assert.deepEqual(fautes, [], fautes.join("\n"));
});

test("le bilan ne dit servies que les versions que le registre a confirmées", () => {
  assert.match(bilanSansRefus(6, 0), /^Les 6 versions .* sont servies\.$/);
  assert.match(bilanSansRefus(6, 2), /confirmées : 4 sur 6\.$/);
  assert.doesNotMatch(bilanSansRefus(6, 6), /servies|confirmées/);
});
