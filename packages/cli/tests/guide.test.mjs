/**
 * `ucm guide` sur des repositories temporaires : un contrat `Carte` compose un
 * contrat `Badge`. Chaque cas monte ses conventions, ses tokens et ses pins.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { codeIdentifier } from "@ucm-kit/core/format";

import { BASES_15, contratRiche15 } from "../../kit/tests/banc/contrats-15.mjs";
import { FICHIERS_EPINGLES } from "../src/fichiers-du-consommateur.mjs";
import { guide, noyauEnDesaccord } from "../src/guide.mjs";
import { textesDuComposant } from "../src/textes.mjs";
import { vuesResoluesDesPieces } from "../src/vues-resolues.mjs";
import { executer } from "../src/ucm.mjs";

/** Un contrat 14.0 dont les deux variants partagent une vue, et qui compose `dependances`. */
function contrat(nom, { dependances = [], version = "14.0", tokens = {}, strokes, icone = false } = {}) {
  const composes = dependances.map((dependance) => ({ component: dependance, figmaLayer: dependance }));
  const valeur = {
    name: nom,
    meta: { contractVersion: version, exportedAt: "2026-01-01T00:00:00.000Z", figma: { fileName: "f", nodeId: "1:1" }, coverage: { portable: "complete" } },
    props: { tone: { type: "enum", values: ["neutre", "alerte"], default: "neutre" } },
    viewStructures: {
      st1: {
        layout: "flex-row",
        sizing: { width: "fit-content", height: "fit-content" },
        children: [...dependances.map((dependance) => ({ slot: dependance.toLowerCase(), composes: dependance })), { slot: "label" }],
      },
    },
    variantViews: { v1: { structure: "st1" } },
    variants: ["neutre", "alerte"].map((tone, rang) => ({
      nodeId: `1:${rang + 2}`, figmaName: `Tone=${tone}`, values: { tone }, tokens, view: "v1", ...(strokes ? { strokes } : {}),
    })),
    structure: { view: "st1", variantAxes: ["tone"] },
    rendering: { roles: {} },
  };
  const placements = Object.fromEntries([["fills", tokens], ["strokes", strokes ?? {}]]
    .filter(([, feuille]) => Object.keys(feuille).length > 0)
    .map(([champ, feuille]) => [champ, Object.fromEntries(Object.keys(feuille).map((cle) => [cle, [[]]]))]));
  if (Object.keys(placements).length > 0) {
    valeur.viewPaintPlacements = { pp1: placements };
    valeur.variantViews.v1.paintPlacements = "pp1";
  }
  if (composes.length > 0) {
    valeur.viewComposes = { co1: composes };
    valeur.variantViews.v1.composes = "co1";
    valeur.composes = composes;
  }
  if (icone) {
    valeur.icons = { chevron: { figmaName: "Chevron", slot: "label", size: "{espace}" } };
    valeur.viewIcons = { ic1: { chevron: { figmaName: "Chevron", slotPath: ["label"] } } };
    valeur.variantViews.v1.icons = "ic1";
  }
  return valeur;
}

const THEME = {
  $extensions: { "com.ucm.formatVersion": 2, "com.ucm.axes": { theme: { modes: ["light", "dark"], default: "light" } } },
  theme: { fond: { $type: "color", $value: "{x}", $extensions: { "com.ucm.axis": "theme", "com.ucm.modes": { light: 1, dark: 2 } } } },
};

/** Écrit un repository temporaire : chemin relatif vers contenu, un objet s'écrivant en JSON. */
function repository(fichiers) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-guide-"));
  for (const [chemin, contenu] of Object.entries({ "ucm.config.json": "{}", ...fichiers })) {
    mkdirSync(dirname(join(racine, chemin)), { recursive: true });
    writeFileSync(join(racine, chemin), typeof contenu === "string" ? contenu : JSON.stringify(contenu));
  }
  return racine;
}

const CARTE = "components/Carte/Carte.contract.json";
const BADGE = "components/Badge/Badge.contract.json";

function lancer(fichiers, arguments_ = [CARTE]) {
  const racine = repository(fichiers);
  try {
    const log = [];
    const erreurs = [];
    const code = guide(arguments_, { racine, ecrire: (texte) => log.push(texte), alerter: (texte) => erreurs.push(texte) });
    return { code, sortie: log.join("\n"), erreur: erreurs.join("\n"), racine };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

const DEUX_CONTRATS = { [CARTE]: contrat("Carte", { dependances: ["Badge"] }), [BADGE]: contrat("Badge") };

/** Le texte d'une section `### <aide>`, jusqu'au titre suivant. */
function sectionDAide(sortie, aide) {
  const debut = sortie.indexOf(`### ${aide}\n`);
  if (debut === -1) return null;
  const fin = sortie.slice(debut + 4).search(/\n#{2,3} /);
  return fin === -1 ? sortie.slice(debut) : sortie.slice(debut, debut + 4 + fin);
}

test("le contrat cible n'est pas recopié, et l'API de sa dépendance s'imprime", () => {
  const { code, sortie } = lancer(DEUX_CONTRATS);
  assert.equal(code, 0);
  assert.doesNotMatch(sortie, /"variants"|^"st1": |^"v1": /m);
  assert.match(sortie, /Le contrat cible se lit dans son fichier\. Ce guide ne le recopie pas\./);
  assert.match(sortie, /### Dépendance Badge\n\n```json\n"props": /);
});

const HUBLOT = "components/Hublot/Hublot.contract.json";

/** Un contrat 15.0 (banc du kit) dont seule la pièce `Volet` compose `Badge` : l'hôte n'a pas de `composes`. */
function hublotAvecPiece() {
  const valeur = BASES_15.base();
  const signe = (figmaLayer) => ({ slot: figmaLayer.toLowerCase(), figmaLayer, composes: "Badge" });
  valeur.viewStructures.p.children.push(signe("Signe"), signe("Signe2"));
  valeur.viewComposes = { p: [{ component: "Badge", figmaLayer: "Signe" }, { component: "Badge", figmaLayer: "Signe2" }] };
  valeur.variantViews.p.composes = "p";
  valeur.pieces.Volet.composes = valeur.viewComposes.p;
  return valeur;
}

test("12.1 : la dépendance d'une pièce s'imprime, une seule fois, et le graphe la suit", () => {
  const { code, sortie, erreur } = lancer({ [HUBLOT]: hublotAvecPiece(), [BADGE]: contrat("Badge") }, [HUBLOT]);
  assert.equal(code, 0, erreur);
  assert.equal(sortie.split("### Dépendance Badge").length - 1, 1);
});

test("12.1 : l'hôte puis les pièces, sans doublon, dans l'ordre du contrat", () => {
  const valeur = hublotAvecPiece();
  valeur.viewStructures.h.children.push({ slot: "autre", figmaLayer: "Autre", composes: "Autre" });
  valeur.viewComposes.h = [{ component: "Autre", figmaLayer: "Autre" }];
  valeur.variantViews.h.composes = "h";
  valeur.composes = valeur.viewComposes.h;
  const { sortie } = lancer({ [HUBLOT]: valeur, [BADGE]: contrat("Badge"), "components/Autre/Autre.contract.json": contrat("Autre") }, [HUBLOT]);
  const noms = [...sortie.matchAll(/### Dépendance (\w+)/g)].map(([, nom]) => nom);
  assert.deepEqual(noms, ["Autre", "Badge"]);
});

test("12.2 : la dépendance est recopiée sans preferredValues ni compte omis, le reste à l'identique", () => {
  const badge = contrat("Badge");
  badge.props.icon = { type: "instance-swap", default: "1:2", preferredValues: [{ type: "COMPONENT", key: "cle-de-composant", name: "Signe" }], preferredValuesOmitted: 3143 };
  const { sortie } = lancer({ [CARTE]: contrat("Carte", { dependances: ["Badge"] }), [BADGE]: badge });
  const section = sectionDAide(sortie, "Dépendance Badge");
  assert.doesNotMatch(section, /preferredValues|cle-de-composant|3143/);
  assert.ok(section.includes('"icon":{"type":"instance-swap","default":"1:2"}'), "le reste de la prop est recopié à l'identique");
});

test("une aide ne s'imprime que si sa caractéristique est présente", () => {
  const sansContour = lancer(DEUX_CONTRATS);
  assert.notEqual(sectionDAide(sansContour.sortie, "disposition"), null);
  assert.equal(sectionDAide(sansContour.sortie, "contour-ring"), null);
  assert.equal(sectionDAide(sansContour.sortie, "grille"), null);

  const avecContour = lancer({
    ...DEUX_CONTRATS,
    [CARTE]: contrat("Carte", { dependances: ["Badge"], strokes: { ring: { color: "{couleurs.x}", width: "{espace.contour}", align: "outside" } } }),
  });
  assert.notEqual(sectionDAide(avecContour.sortie, "contour-ring"), null);
});

test("la section des conventions remplace l'écriture par défaut, et son contrôle rejoint la preuve", () => {
  const { sortie } = lancer({
    ...DEUX_CONTRATS,
    ".ucm/conventions.md": "Stack : CSS Modules.\n\n## disposition\nClasse `rangee`.\n\nContrôle : `npm run lint:css`\n\n## grille\nGrille maison.\n",
  });
  const disposition = sectionDAide(sortie, "disposition");
  assert.match(disposition, /\*\*Écriture du repository\.\*\*\n\nClasse `rangee`\./);
  assert.doesNotMatch(disposition, /Écriture par défaut/);
  assert.match(disposition, /Contrôles du repository : `npm run lint:css`\./);
  assert.ok(sortie.indexOf("Stack : CSS Modules.") < sortie.indexOf("## Aides"), "le texte de tête précède les aides");
  assert.equal(sortie.match(/Stack : CSS Modules\./g)?.length, 1, "le texte de tête s'imprime une fois");
  assert.doesNotMatch(sortie, /Grille maison/, "la section d'une aide que le contrat n'emploie pas ne s'imprime pas");
});

test("ecritures-par-defaut: non retire les écritures par défaut ; seule une aide qui a une question la pose", () => {
  const { sortie } = lancer({ ...DEUX_CONTRATS, ".ucm/conventions.md": "ecritures-par-defaut: non\n\nStack : Swift.\n" });
  assert.doesNotMatch(sortie, /Écriture par défaut/);
  assert.match(sectionDAide(sortie, "disposition"), /\*\*Sens\.\*\*[\s\S]*\*\*Preuve\.\*\*/);
  const nonTranche = sortie.slice(sortie.indexOf("## Non tranché"));
  assert.doesNotMatch(nonTranche, /\*\*disposition\*\*/);
  assert.ok(nonTranche.includes(`- **attributs-natifs** : ${sectionDeFichier("attributs-natifs", "Question")}`));
  assert.equal(sectionDAide(sortie, "attributs-natifs"), null);
});

test("P57 4.2 : attributs-natifs et controles s'impriment avec leur écriture par défaut, sans question", () => {
  const { sortie } = lancer(DEUX_CONTRATS);
  const nonTranche = sortie.slice(sortie.indexOf("## Non tranché"));
  assert.doesNotMatch(nonTranche, /\*\*(attributs-natifs|controles)\*\*/);
  assert.match(sectionDAide(sortie, "attributs-natifs"), /\*\*Écriture par défaut\.\*\*[\s\S]*keyof ButtonPropsDuContrat/);
  assert.match(sectionDAide(sortie, "controles"), /\*\*Écriture par défaut\.\*\*[\s\S]*npx tsc --noEmit/);
});

test("un ancrage sans section se liste sous non tranché, un ancrage répondu s'imprime avec sa réponse", () => {
  const sansReponse = lancer(DEUX_CONTRATS).sortie;
  assert.match(sansReponse.slice(sansReponse.indexOf("## Non tranché : demander au développeur")), /^- \*\*identifiants\*\* : /m);
  const { sortie } = lancer({ ...DEUX_CONTRATS, ".ucm/conventions.md": "## identifiants\n`data-testid` sur la racine.\n" });
  const nonTranche = sortie.slice(sortie.indexOf("## Non tranché : demander au développeur"));
  assert.doesNotMatch(nonTranche, /\*\*identifiants\*\*/);
  assert.match(sectionDAide(sortie, "identifiants"), /\*\*Réponse du repository\.\*\*\n\n`data-testid` sur la racine\./);
});

test("les anomalies des conventions, commentaires retirés et blocs de code compris, s'impriment en tête", () => {
  const { sortie } = lancer({
    ...DEUX_CONTRATS,
    ".ucm/conventions.md": "Stack.\n<!-- note privée -->\n```md\n## pas-une-section\n```\n\n## inconnue\nx\n\n## disposition\na\n\n## disposition\nb\n",
  });
  const enTete = sortie.slice(0, sortie.indexOf("## Procédure"));
  assert.match(enTete, /## À relire avant de commencer/);
  assert.match(enTete, /La section « inconnue » ne nomme aucune aide\./);
  assert.match(enTete, /La section « disposition » est écrite deux fois : seule la première s'applique\./);
  assert.doesNotMatch(sortie, /pas-une-section » ne nomme|note privée/);
  assert.match(sortie, /## Conventions du repository\n\nStack\.\n+```md\n## pas-une-section\n```/);
});

test("le fichier de conventions le plus proche du contrat s'applique, sans fusion", () => {
  const { sortie } = lancer({
    ...DEUX_CONTRATS,
    ".ucm/conventions.md": "Racine du repository.\n",
    "components/Carte/.ucm/conventions.md": "Conventions de la carte.\n",
  });
  assert.match(sortie, /Conventions de la carte\./);
  assert.doesNotMatch(sortie, /Racine du repository/);
});

test("une section copiée dont l'écriture par défaut a changé est à relire", () => {
  const { sortie } = lancer({
    ...DEUX_CONTRATS,
    ".ucm/conventions.md": "## disposition\n<!-- ucm:copie disposition 0.0.1 00000000 -->\n\nAncienne écriture.\n",
  });
  assert.match(sortie.slice(0, sortie.indexOf("## Procédure")), /la section « disposition » copie l'écriture par défaut de la version 0\.0\.1, qui a changé depuis/);
});

test("des pins de @ucm-kit/cli qui diffèrent sont nommés fichier par fichier ; des pins égaux ne disent rien", () => {
  const relais = (version) => `Lancer \`npx --yes @ucm-kit/cli@${version} guide <chemin du contrat>\`.\n`;
  const desaccord = lancer({
    ...DEUX_CONTRATS,
    ".github/workflows/ucm.yml": "run: npx --yes @ucm-kit/cli@0.1.20 check\n",
    ".claude/skills/ucm-implementer/SKILL.md": relais("0.1.33"),
    "package.json": { devDependencies: { "@ucm-kit/cli": "0.1.33" } },
  });
  assert.match(desaccord.sortie, /⚠ Les pins de @ucm-kit\/cli diffèrent/);
  assert.match(desaccord.sortie, /^ {2}\.github\/workflows\/ucm\.yml : 0\.1\.20$/m);
  assert.match(desaccord.sortie, /^ {2}package\.json : 0\.1\.33$/m);

  const accord = lancer({ ...DEUX_CONTRATS, ".agents/skills/ucm-implementer/SKILL.md": relais("0.1.33"), "package.json": { devDependencies: { "@ucm-kit/cli": "0.1.33" } } });
  assert.doesNotMatch(accord.sortie, /À relire/);

  const archive = lancer({ ...DEUX_CONTRATS, ".agents/skills/ucm-implementer/SKILL.md": relais("0.1.33"), "package.json": { devDependencies: { "@ucm-kit/cli": "file:../archives/ucm-kit-cli-0.1.33.tgz" } } });
  assert.doesNotMatch(archive.sortie, /À relire/, "une archive installée ne porte pas de numéro à comparer");
});

test("un @ucm-kit/core installé dans le repository à une autre version que celui de la CLI est nommé", () => {
  const installe = (version) => ({ "node_modules/@ucm-kit/core/package.json": { name: "@ucm-kit/core", version } });
  const deLaCli = createRequire(import.meta.url)("@ucm-kit/core/package.json").version;

  const ecart = lancer({ ...DEUX_CONTRATS, ...installe("0.0.1") });
  assert.equal(ecart.code, 0);
  const aRelire = ecart.sortie.slice(0, ecart.sortie.indexOf("## Procédure"));
  assert.match(aRelire, /## À relire avant de commencer/);
  assert.ok(aRelire.includes(`⚠ Le @ucm-kit/core installé dans ce repository (0.0.1) n'est pas celui de cette CLI (${deLaCli})`), aRelire);

  assert.doesNotMatch(lancer({ ...DEUX_CONTRATS, ...installe(deLaCli) }).sortie, /À relire/, "la même version ne dit rien");
  assert.doesNotMatch(lancer(DEUX_CONTRATS).sortie, /À relire/, "un repository sans kit installé ne dit rien");
});

test("noyauEnDesaccord compare à la version donnée, et se tait sur un manifeste illisible", () => {
  const racine = repository({ "node_modules/@ucm-kit/core/package.json": { version: "0.17.0" } });
  try {
    assert.deepEqual(noyauEnDesaccord(racine, "0.17.0"), []);
    assert.match(noyauEnDesaccord(racine, "0.18.0").join(" "), /(0.17.0).*(0.18.0)/);
    writeFileSync(join(racine, "node_modules/@ucm-kit/core/package.json"), "pas du JSON");
    assert.deepEqual(noyauEnDesaccord(racine, "0.18.0"), []);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("la procédure imprimée interdit d'écrire une dérogation et de rattraper un composant en retard", () => {
  const { sortie } = lancer(DEUX_CONTRATS);
  assert.match(sortie, /^- Écrire dans `\.ucm\/derogations\.json` sans demande du développeur\./m);
  assert.match(sortie, /^- Rattraper un composant en retard sur son contrat\..*sauf demande explicite/m);
});

test("le guide ne demande jamais de lancer le guide", () => {
  const { sortie } = lancer({ ...DEUX_CONTRATS, ".ucm/conventions.md": "Stack.\n" });
  assert.doesNotMatch(sortie, /ucm guide|\bguide </);
});

test("les axes qui touchent le contrat, leur attribut et les contextes à vérifier s'impriment, avec l'aide modes", () => {
  const { code, sortie } = lancer({
    ...DEUX_CONTRATS,
    [CARTE]: contrat("Carte", { dependances: ["Badge"], tokens: { background: "{theme.fond}" } }),
    "tokens.json": { ...THEME, x: { $type: "color", $value: 3 } },
  });
  assert.equal(code, 0);
  const modes = sortie.slice(sortie.indexOf("## Modes"));
  assert.match(modes, /^- `theme` : attribut `data-theme`, modes light \(défaut\), dark$/m);
  assert.match(modes, /Contextes à vérifier :\n\n- le contexte par défaut\n- `data-theme="dark"`\n/);
  assert.notEqual(sectionDAide(sortie, "modes"), null);

  const sansAxe = lancer({ ...DEUX_CONTRATS, "tokens.json": { ...THEME, x: { $type: "color", $value: 3 } } });
  assert.match(sansAxe.sortie, /Aucun axe de modes ne touche ce contrat\./);
  assert.equal(sectionDAide(sansAxe.sortie, "modes"), null);
});

test("les icônes réclamées et la taille de chaque partie ferment le guide", () => {
  const { sortie } = lancer({ ...DEUX_CONTRATS, [BADGE]: contrat("Badge", { icone: true }) }, [BADGE]);
  assert.match(sortie, /## Icônes réclamées\n\n- Chevron\n/);
  assert.match(sortie, /## Taille de ce guide\n\n\| Partie \| Octets \|\n\|---\|---\|\n\| procédure \| \d+ \|/);
});

test("une dépendance manquante ou un cycle de composition rendent 1 ; une version future rend 2", () => {
  const manquante = lancer({ [CARTE]: contrat("Carte", { dependances: ["Badge"] }) });
  assert.equal(manquante.code, 1);
  assert.match(manquante.erreur, /La dépendance « Badge » n’a aucun contrat local/);

  const cycle = lancer({ [CARTE]: contrat("Carte", { dependances: ["Badge"] }), [BADGE]: contrat("Badge", { dependances: ["Carte"] }) });
  assert.equal(cycle.code, 1);
  assert.match(cycle.erreur, /Cycle de composition détecté/);

  const future = lancer({ ...DEUX_CONTRATS, [CARTE]: contrat("Carte", { dependances: ["Badge"], version: "99.0" }) });
  assert.equal(future.code, 2);
  assert.match(future.erreur, /Un développeur doit mettre à jour @ucm-kit\/cli/);

  const deDependance = (version) => lancer({ ...DEUX_CONTRATS, [BADGE]: contrat("Badge", { version }) }, [CARTE]);
  const recente = deDependance("99.0");
  assert.equal(recente.code, 2);
  assert.equal(recente.sortie, "");
  assert.match(recente.erreur, /Badge\.contract\.json est en version 99\.0.* Un développeur doit mettre à jour @ucm-kit\/cli/);
  const ancienne = deDependance("1.0");
  assert.equal(ancienne.code, 2);
  assert.match(ancienne.erreur, /Badge\.contract\.json est en version 1\.0.* Un designer doit réexporter/);
});

test("un fichier de tokens aux modes incohérents rend 1", () => {
  const incoherent = { ...THEME, $extensions: { ...THEME.$extensions, "com.ucm.axes": {} }, x: { $type: "color", $value: 3 } };
  incoherent.theme.fond.$extensions = { "com.ucm.axis": "absent", "com.ucm.modes": { light: 1, dark: 2 } };
  const { code, erreur } = lancer({ ...DEUX_CONTRATS, "tokens.json": incoherent });
  assert.equal(code, 1);
  assert.match(erreur, /déclare des modes incohérents/);
});

test("un contrat rangé hors du dossier de contrats, qui n'existe pas encore, se guide", () => {
  const { code, sortie, erreur } = lancer({ "brouillon/Badge.contract.json": contrat("Badge") }, ["brouillon/Badge.contract.json"]);
  assert.equal(code, 0, erreur);
  assert.match(sortie, /^# Guide d'implémentation : Badge\n/);
});

test("une dépendance indirecte manquante rend 1 ; un contrat sans rapport en faute ne bloque pas", () => {
  const indirecte = lancer({ [CARTE]: contrat("Carte", { dependances: ["Badge"] }), [BADGE]: contrat("Badge", { dependances: ["Icone"] }) });
  assert.equal(indirecte.code, 1);
  assert.match(indirecte.erreur, /components\/Badge\/Badge\.contract\.json : La dépendance « Icone » n’a aucun contrat local/);

  const sansRapport = lancer({ ...DEUX_CONTRATS, "components/Autre/Autre.contract.json": contrat("Autre", { dependances: ["Absent"] }) });
  assert.equal(sansRapport.code, 0, sansRapport.erreur);
});

test("un objet qui n'a pas la forme d'un contrat rend 2 et nomme ses champs", () => {
  const { code, sortie, erreur } = lancer({ [CARTE]: { meta: { contractVersion: "14.0" } } });
  assert.equal(code, 2);
  assert.equal(sortie, "");
  assert.match(erreur, /n'a pas la forme d'un contrat 14\.0 : name, /);
});

/** Un fichier de tokens où `theme.fond` porte `modes`, `x` une couleur et `n` un nombre. */
function tokensDuFond(modes, x = { $type: "color", $value: 3 }) {
  return {
    $extensions: { "com.ucm.formatVersion": 2, "com.ucm.axes": { theme: { modes: ["light", "dark"], default: "light" } } },
    theme: { fond: { $type: "color", $value: "{x}", $extensions: { "com.ucm.axis": "theme", "com.ucm.modes": modes } } },
    x,
    n: { $type: "number", $value: 1 },
  };
}

test("un alias de token vers une feuille absente, vers un autre type ou en cycle rend 1", () => {
  const avec = (tokens) => lancer({
    ...DEUX_CONTRATS,
    [CARTE]: contrat("Carte", { dependances: ["Badge"], tokens: { background: "{theme.fond}" } }),
    "tokens.json": tokens,
  });

  const absente = avec(tokensDuFond({ light: "{absente}", dark: "{x}" }));
  assert.equal(absente.code, 1);
  assert.match(absente.erreur, /« theme\.fond », en mode « light », cite « absente », absente du fichier de tokens/);

  const autreType = avec(tokensDuFond({ light: "{x}", dark: "{n}" }));
  assert.equal(autreType.code, 1);
  assert.match(autreType.erreur, /de type « number » et non « color »/);

  const cycle = avec(tokensDuFond({ light: "{x}", dark: 2 }, { $type: "color", $value: "{theme.fond}" }));
  assert.equal(cycle.code, 1);
  assert.match(cycle.erreur, /Cycle d'alias : /);

  assert.equal(avec(tokensDuFond({ light: "{x}", dark: "{x}" })).code, 0);
});

test("deux axes qui partagent un attribut ne demandent aucun contexte que cet attribut ne sait pas poser", () => {
  const feuilleDe = (axe, modes = { light: 1, dark: 2 }) => ({ $type: "number", $value: 1, $extensions: { "com.ucm.axis": axe, "com.ucm.modes": modes } });
  const tokens = (defautDeB) => ({
    $extensions: {
      "com.ucm.formatVersion": 2,
      "com.ucm.axes": { a: { modes: ["light", "dark"], default: "light" }, b: { modes: ["light", "dark"], default: defautDeB } },
    },
    g: { b: feuilleDe("b"), croise: feuilleDe("a", { light: "{g.b}", dark: 3 }) },
  });
  const contextes = (defautDeB) => {
    const { code, sortie } = lancer({
      ...DEUX_CONTRATS,
      [CARTE]: contrat("Carte", { dependances: ["Badge"], tokens: { background: "{g.croise}" } }),
      "tokens.json": tokens(defautDeB),
      "ucm.config.json": { modes: { a: "data-theme", b: "data-theme" } },
    });
    assert.equal(code, 0);
    return sortie.slice(sortie.indexOf("Contextes à vérifier :"), sortie.indexOf("## Taille de ce guide"));
  };

  assert.equal(contextes("dark"), "Contextes à vérifier :\n\n- le contexte par défaut\n- `data-theme=\"dark\"`\n- `data-theme=\"light\"`\n\n");
  assert.equal(contextes("light"), "Contextes à vérifier :\n\n- le contexte par défaut\n- `data-theme=\"dark\"`\n\n");
});

test("--out refuse chaque fichier que la commande lit, un contrat et un dossier, sans rien écrire", () => {
  const racine = repository({
    ...DEUX_CONTRATS,
    "tokens.json": tokensDuFond({ light: "{x}", dark: "{x}" }),
    ".ucm/conventions.md": "Stack.\n",
  });
  try {
    const lus = [CARTE, BADGE, "tokens.json", ".ucm/conventions.md", "ucm.config.json"];
    const avant = lus.map((chemin) => readFileSync(join(racine, chemin), "utf8"));
    const erreurs = [];
    const lancerIci = (out) => guide([CARTE, "--out", out], { racine, ecrire: () => {}, alerter: (texte) => erreurs.push(texte) });

    for (const out of ["tokens.json", BADGE, ".ucm/conventions.md", "components/Carte/Nouveau.contract.json"]) {
      assert.equal(lancerIci(out), 2, out);
    }
    // Sous Windows et macOS, une autre casse désigne le même fichier. Ailleurs
    // c'est un autre fichier, que la commande a le droit d'écrire.
    if (existsSync(join(racine, "TOKENS.JSON"))) {
      assert.equal(lancerIci("TOKENS.JSON"), 2);
      assert.equal(lancerIci(".UCM/CONVENTIONS.MD"), 2);
      assert.equal(lancerIci("components/Carte/CARTE.CONTRACT.JSON"), 2);
    }
    assert.equal(lancerIci("components"), 2);
    assert.match(erreurs.join("\n"), /--out désigne tokens\.json, que la commande lit/);
    assert.match(erreurs.join("\n"), /--out désigne le dossier components/);
    assert.deepEqual(lus.map((chemin) => readFileSync(join(racine, chemin), "utf8")), avant);
    assert.equal(existsSync(join(racine, "components", "Carte", "Nouveau.contract.json")), false);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("--out écrit le guide et imprime sa taille ; une invocation fautive rend 2", () => {
  const racine = repository(DEUX_CONTRATS);
  try {
    const log = [];
    assert.equal(guide([CARTE, "--out", "guides/carte.md"], { racine, ecrire: (texte) => log.push(texte), alerter: () => {} }), 0);
    assert.match(readFileSync(join(racine, "guides", "carte.md"), "utf8"), /^# Guide d'implémentation : Carte\n/);
    assert.match(log.join("\n"), /^guides\/carte\.md : \d+ octets\.$/);

    const muet = { racine, ecrire: () => {}, alerter: () => {} };
    assert.equal(guide([], muet), 2);
    assert.equal(guide([CARTE, "--out"], muet), 2);
    assert.equal(guide([CARTE, "autre.json"], muet), 2);
    assert.equal(guide(["absent.contract.json"], muet), 2);
    assert.equal(guide([CARTE, "--out", CARTE], muet), 2);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("ucm guide passe par l'aiguillage, et l'aide de la CLI la nomme", () => {
  const racine = repository(DEUX_CONTRATS);
  try {
    const lignes = [];
    assert.equal(executer(["guide", CARTE], { racine, ecrire: (texte) => lignes.push(texte) }), 0);
    assert.match(lignes.join("\n"), /^# Guide d'implémentation : Carte/);
    executer(["--help"], { ecrire: (texte) => lignes.push(texte) });
    assert.match(lignes.join("\n"), /ucm guide <contrat> \[--out <fichier>\]/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

const AVEC_TOKENS = { [CARTE]: contrat("Carte", { tokens: { background: "{couleurs.fond}" } }) };

test("G1 : resolution-token imprime l'écriture par défaut, qui nomme la commande, sans liste de noms CSS", () => {
  const { sortie } = lancer(AVEC_TOKENS);
  const aide = sectionDAide(sortie, "resolution-token");
  assert.match(aide, /\*\*Écriture par défaut\.\*\*[\s\S]*ucm tokens references <fichiers>/);
  assert.doesNotMatch(sortie, /--couleurs-fond/);
});

test("G2 : la section resolution-token des conventions répond à la place du défaut", () => {
  const { sortie } = lancer({ ...AVEC_TOKENS, ".ucm/conventions.md": "## resolution-token\nFonction `couleur()` de `src/styles.ts`.\n" });
  const aide = sectionDAide(sortie, "resolution-token");
  assert.match(aide, /Écriture du repository\.\*\*\n\nFonction `couleur\(\)`/);
  assert.doesNotMatch(aide, /ucm tokens references <fichiers>/);
});

test("G3 : ecritures-par-defaut: non sans section range resolution-token sous non tranché", () => {
  const { sortie } = lancer({ ...AVEC_TOKENS, ".ucm/conventions.md": "ecritures-par-defaut: non\n" });
  assert.match(sortie.slice(sortie.indexOf("## Non tranché : demander au développeur")), /^- \*\*resolution-token\*\* : /m);
  assert.equal(sectionDAide(sortie, "resolution-token"), null);
});

/** Un contrat `Carte` dont `meta` reçoit des champs de plus. */
const avecMeta = (meta) => ({ [CARTE]: { ...contrat("Carte"), meta: { ...contrat("Carte").meta, ...meta } } });

/** Le texte d'une section `## <titre>` d'un fichier d'aide, sur une ligne. */
function sectionDeFichier(aide, titre) {
  const texte = readFileSync(new URL(`../aides/${aide}.md`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const section = texte.split(/^## /m).find((bloc) => bloc.startsWith(`${titre}\n`));
  return section.slice(titre.length).trim().replace(/\s*\n\s*/g, " ");
}

test("G1 : l'aide composant dit qu'un default d'instance-swap en forme 12:345 ne se recopie pas", () => {
  const { sortie } = lancer(DEUX_CONTRATS);
  assert.match(sectionDAide(sortie, "composant"), /`12:345`, ne se recopie jamais/);
});

test("G2 : l'écriture de position-absolue cite left, right et translate", () => {
  const ecriture = readFileSync(new URL("../aides/position-absolue.md", import.meta.url), "utf8");
  assert.match(ecriture, /`left` moins `right`/);
  assert.match(ecriture, /`translate`/);
});

test("G3 : la procédure dit de modifier un composant à partir de son code", () => {
  const { sortie } = lancer(DEUX_CONTRATS);
  assert.match(sortie, /se modifie à partir de son code/);
  assert.doesNotMatch(sortie, /Ouvrir une ancienne implémentation/);
});

test("G4 : un ancrage sans section s'imprime sous Non tranché avec sa question, sans son sens", () => {
  const { sortie } = lancer({ ...DEUX_CONTRATS, ".ucm/conventions.md": "Contrôle : `npm run lint`\n" });
  const nonTranche = sortie.slice(sortie.indexOf("## Non tranché : demander au développeur"));
  const question = sectionDeFichier("identifiants", "Question");
  assert.ok(question.length > 0);
  assert.ok(nonTranche.includes(`- **identifiants** : ${question}`), "la ligne porte la question de l'aide");
  assert.ok(!nonTranche.includes(sectionDeFichier("identifiants", "Sens")), "le sens ne se recopie pas");
});

test("G5 : le guide s'ouvre sur la commande épinglée à la version de la CLI", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const { sortie } = lancer(DEUX_CONTRATS);
  assert.equal(
    sortie.split("\n")[2],
    `Commande \`ucm\` de ce repository : \`npx --yes @ucm-kit/cli@${version}\`. Chaque \`ucm …\` de ce guide s'écrit avec elle.`,
  );
});

test("G6 : un diagnostic cite son variant et son champ, chaque précision seulement si elle existe", () => {
  const diagnostic = (extra) => ({ code: "x", severity: "warning", message: "Ombre non décrite.", ...extra });
  const { sortie } = lancer(avecMeta({
    diagnostics: [
      diagnostic({ figma: { variantName: "Tone=alerte", property: "effects" }, contractPath: "variants[1].effects" }),
      diagnostic({ message: "Sans précision." }),
      diagnostic({ message: "Chemin seul.", contractPath: "props.tone" }),
    ],
  }));
  assert.match(sortie, /^- Ombre non décrite\. \(variant « Tone=alerte », champ `effects`, `variants\[1\]\.effects`\)$/m);
  assert.match(sortie, /^- Sans précision\.$/m);
  assert.match(sortie, /^- Chemin seul\. \(`props\.tone`\)$/m);
});

test("G7 : le contexte nomme le nom Figma et l'identifiant de code que rend codeIdentifier", () => {
  const { sortie } = lancer({ [CARTE]: contrat("Icon / Button") });
  assert.equal(codeIdentifier("Icon / Button"), "IconButton");
  assert.match(sortie, /^Nom Figma « Icon \/ Button », identifiant de code `IconButton`\.$/m);
});

test("G8 : un contrat précédé d'un BOM s'imprime", () => {
  const { code, sortie } = lancer({ ...DEUX_CONTRATS, [CARTE]: `\uFEFF${JSON.stringify(contrat("Carte", { dependances: ["Badge"] }))}` });
  assert.equal(code, 0);
  assert.match(sortie, /^# Guide d'implémentation : Carte/);
});

test("G9 : le guide emploie FICHIERS_EPINGLES de fichiers-du-consommateur", () => {
  const source = readFileSync(new URL("../src/guide.mjs", import.meta.url), "utf8");
  assert.match(source, /import \{ FICHIERS_EPINGLES \} from "\.\/fichiers-du-consommateur\.mjs"/);
  assert.doesNotMatch(source, /const FICHIERS_EPINGLES/);
  const [premier, second] = FICHIERS_EPINGLES;
  const { sortie } = lancer({
    ...DEUX_CONTRATS,
    [premier]: "npx --yes @ucm-kit/cli@0.1.1 guide\n",
    [second]: "npx --yes @ucm-kit/cli@0.1.2 guide\n",
  });
  assert.ok(sortie.includes(`  ${premier} : 0.1.1`) && sortie.includes(`  ${second} : 0.1.2`));
});

test("une perte regroupée cite son adresse et les variantes de la pièce dans leur ordre", async () => {
  const { contratAvecPerteRegroupee15 } = await import("../../kit/tests/banc/contrats-15.mjs");
  const { ligneDeDiagnostic } = await import("../src/guide.mjs");
  for (const slotPath of [["texte"], []]) {
    const document = contratAvecPerteRegroupee15(slotPath);
    const ligne = ligneDeDiagnostic(document.meta.diagnostics[0], document);
    assert.ok(ligne.includes("`pieces.Volet.variants`"));
    assert.ok(ligne.includes(`slotPath \`${JSON.stringify(slotPath)}\``));
    assert.ok(ligne.includes(slotPath.length ? "Dans 2 variantes." : "Dans 3 variantes."));
    const noms = [...ligne.matchAll(/variant « ([^»]+) »/g)].map((m) => m[1]);
    assert.deepEqual(noms, slotPath.length ? ["Aspect=Premier", "Aspect=Troisieme"] : ["Aspect=Premier", "Aspect=Deuxieme", "Aspect=Troisieme"]);
  }
});

const BOUTON = "components/Bouton/Bouton.contract.json";

/**
 * Un hôte `Bouton` dont la pièce `Gabarit` a un axe `size`, que la prop `size` de l'hôte expose.
 * Chaque renvoi cite `medium` ; `large` pose son espace et sa peinture d'ailleurs que `medium`.
 */
function boutonAvecTailles() {
  const piece = (slotTexte, espace) => ({
    layout: "flex-row",
    gap: `{taille.${espace}.gap}`,
    sizing: { width: "fit-content", height: "fit-content" },
    children: [{ slot: slotTexte }],
  });
  const nodeIds = { medium: "2:1", large: "2:2", small: "2:3" };
  const placements = (slot) => ({ fills: { foreground: [[slot]] } });
  return {
    name: "Bouton",
    meta: { contractVersion: "15.1", exportedAt: "2026-11-27T00:00:00.000Z", coverage: { portable: "complete" }, figma: { fileName: "f", nodeId: "1:0" } },
    props: {
      size: { type: "enum", values: ["medium", "large", "small"], source: { slotPath: ["gabarit"], prop: "size" } },
    },
    viewStructures: {
      h: { layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" }, children: [{ slot: "gabarit", piece: "Gabarit" }] },
      pm: piece("texte", "medium"),
      pl: piece("libelle", "large"),
      ps: piece("texte", "small"),
    },
    viewPaintPlacements: { ppm: placements("texte"), ppl: placements("libelle"), pps: placements("texte") },
    variantViews: {
      h: { structure: "h" },
      pm: { structure: "pm", paintPlacements: "ppm" },
      pl: { structure: "pl", paintPlacements: "ppl" },
      ps: { structure: "ps", paintPlacements: "pps" },
    },
    variants: [{
      nodeId: "1:1",
      figmaName: "Bouton",
      view: "h",
      pieces: [{ slotPath: ["gabarit"], nodeId: "1:2", variant: nodeIds.medium, view: "pm", tokens: { foreground: "{couleur.texte}" } }],
    }],
    structure: { view: "h" },
    rendering: { roles: {} },
    pieces: {
      Gabarit: {
        name: ".Gabarit",
        nodeId: "2:0",
        props: { size: { type: "enum", values: ["medium", "large", "small"] } },
        variants: Object.entries(nodeIds).map(([size, nodeId]) => ({ nodeId, figmaName: `Size=${size}`, values: { size }, view: `p${size[0]}`, tokens: { foreground: `{couleur.${size}}` } })),
        structure: { view: "pm", variantAxes: ["size"] },
      },
    },
  };
}

test("D3 : le guide imprime la vue résolue de chaque taille que l'hôte atteint, pas celle de la variante que le renvoi cite", () => {
  const { code, sortie, erreur } = lancer({ [BOUTON]: boutonAvecTailles() }, [BOUTON]);
  assert.equal(code, 0, erreur);
  const section = sortie.slice(sortie.indexOf("## Vues résolues des pièces"), sortie.indexOf("## Aides"));
  const bloc = (taille) => {
    const debut = section.indexOf(`**size=${taille}**`);
    assert.notEqual(debut, -1, `la combinaison size=${taille} manque`);
    const fin = section.indexOf("\n**", debut + 1);
    return fin === -1 ? section.slice(debut) : section.slice(debut, fin);
  };
  assert.match(bloc("medium"), /\{taille\.medium\.gap\}/);
  assert.match(bloc("medium"), /`fills\.foreground`.*sur texte/);
  assert.match(bloc("large"), /\{taille\.large\.gap\}/);
  assert.match(bloc("large"), /`fills\.foreground`.*sur libelle/);
  assert.doesNotMatch(bloc("large"), /taille\.medium|sur texte/);
  assert.match(bloc("small"), /\{taille\.small\.gap\}/);
});

test("D3 : une taille que la pièce n'a pas s'imprime avec la cause du kit, sans vue inventée", () => {
  // Le guide refuse un tel contrat avant d'arriver là : la section se lit ici sur le contrat, sans le validateur.
  const valeur = boutonAvecTailles();
  valeur.props.size.values.push("geant");
  const section = vuesResoluesDesPieces(valeur);
  assert.match(section, /\*\*size=geant\*\*\n\n- non résolue : selection-non-unique\n?$/);
  assert.doesNotMatch(section.slice(section.indexOf("**size=geant**")), /taille\.geant|taille\.small\.gap/);
});

test("D3 : le guide imprime chaque état de la pièce, même sans prop de l'hôte qui expose son axe d'état", () => {
  const section = vuesResoluesDesPieces(contratRiche15());
  assert.match(section, /\*\*state=default\*\*/);
  assert.match(section, /\*\*state=hover\*\*/);
  const survol = section.slice(section.indexOf("**state=hover**"));
  assert.match(survol, /\{groupe\.segment\.fond\.survol\}/);
  assert.match(survol, /\{groupe\.segment\.bordure\.survol\}/);
  assert.doesNotMatch(section, /seule la variante que le renvoi cite est atteinte/);
});

test("D3 : un hôte sans pièce n'imprime aucune section de vues résolues", () => {
  const { sortie } = lancer(DEUX_CONTRATS);
  assert.doesNotMatch(sortie, /^## Vues résolues des pièces/m);
});

test("D24 : le guide imprime le réglage du défaut d'un échange, aux clés du contrat de la dépendance", () => {
  const carte = contrat("Carte", { dependances: ["Badge"] });
  carte.props.signe = { type: "instance-swap", default: "Badge", defaultArgs: { tone: "alerte" } };
  carte.props.coin = { type: "instance-swap", default: "Badge" };
  const { code, sortie, erreur } = lancer({ [CARTE]: carte, [BADGE]: contrat("Badge") });
  assert.equal(code, 0, erreur);
  assert.match(sortie, /^- `signe` : Badge, tone `alerte`\.$/m);
  assert.doesNotMatch(sortie, /`coin` :/);
});

test("D24 : un échange d'une pièce s'imprime sous le nom de sa pièce, et sans réglage le guide n'ajoute rien", () => {
  const hublot = hublotAvecPiece();
  hublot.pieces.Volet.props.signe = { type: "instance-swap", default: "Badge", defaultArgs: { tone: "alerte", visible: true } };
  for (const renvoi of hublot.variants[0].pieces) renvoi.values = { ...renvoi.values, signe: "Badge" };
  const badge = contrat("Badge");
  badge.props.visible = { type: "boolean", default: false };
  const { code, sortie, erreur } = lancer({ [HUBLOT]: hublot, [BADGE]: badge }, [HUBLOT]);
  assert.equal(code, 0, erreur);
  assert.match(sortie, /^- `Volet\.signe` : Badge, tone `alerte`, visible `true`\.$/m);
  const sans = lancer(DEUX_CONTRATS);
  assert.doesNotMatch(sans.sortie, /Réglage par défaut/);
});

/** La section « Textes du composant » du guide, ou "" quand elle manque. */
function sectionDesTextes(sortie) {
  const debut = sortie.indexOf("## Textes du composant");
  return debut === -1 ? "" : sortie.slice(debut, sortie.indexOf("\n## ", debut));
}

/** Les deux listes de la section : illustrations, puis textes finaux. */
function textesRanges(sortie) {
  const section = sectionDesTextes(sortie);
  const coupe = section.indexOf("Textes finaux.");
  const puces = (texte) => texte.split("\n").filter((ligne) => ligne.startsWith("- "));
  return { illustrations: puces(coupe === -1 ? section : section.slice(0, coupe)), finaux: coupe === -1 ? [] : puces(section.slice(coupe)) };
}

test("P59 1.12 : une prop de texte est une illustration, un texte sans prop est final", () => {
  const carte = contrat("Carte");
  carte.props.titre = { type: "string", default: "Label" };
  carte.props.note = { type: "string" };
  carte.samples = { s1: { args: { tone: "neutre", titre: "Label" }, text: [{ slotPath: ["label"], value: "Mentions légales" }] } };
  for (const variant of carte.variants) variant.sample = "s1";
  const { code, sortie, erreur } = lancer({ [CARTE]: carte });
  assert.equal(code, 0, erreur);
  assert.deepEqual(textesRanges(sortie), {
    illustrations: ["- prop `titre`, facultative : la maquette montre « Label »", "- prop `note`, facultative : la maquette ne montre aucun texte"],
    finaux: ["- `label` : « Mentions légales »"],
  });
});

test("P59 1.12 : un texte final qui change selon le variant donne une ligne par valeur", () => {
  const carte = contrat("Carte");
  carte.samples = { s1: { text: [{ slotPath: ["label"], value: "Info" }] }, s2: { text: [{ slotPath: ["label"], value: "Alerte" }] } };
  carte.variants.forEach((variant, rang) => { variant.sample = `s${rang + 1}`; });
  const { sortie } = lancer({ [CARTE]: carte });
  assert.deepEqual(textesRanges(sortie).finaux, ["- `label`, pour tone=neutre : « Info »", "- `label`, pour tone=alerte : « Alerte »"]);
});

test("P59 1.12 : le texte posé dans une dépendance est final, sauf quand l'hôte expose sa prop", () => {
  const badge = contrat("Badge");
  badge.props.libelle = { type: "string", default: "Badge" };
  const carte = contrat("Carte", { dependances: ["Badge"] });
  carte.samples = { s1: { composes: [{ figmaLayer: "Badge", component: "Badge", slotPath: ["badge"], args: { tone: "alerte", libelle: "Fermer" } }] } };
  for (const variant of carte.variants) variant.sample = "s1";
  const fixe = lancer({ [CARTE]: carte, [BADGE]: badge });
  assert.equal(fixe.code, 0, fixe.erreur);
  assert.deepEqual(textesRanges(fixe.sortie), { illustrations: [], finaux: ["- `badge`, prop `libelle` : « Fermer »"] });

  carte.props.libelle = { type: "string", default: "Fermer", source: { slotPath: ["badge"], prop: "libelle", component: "Badge" } };
  const expose = lancer({ [CARTE]: carte, [BADGE]: badge });
  assert.equal(expose.code, 0, expose.erreur);
  assert.deepEqual(textesRanges(expose.sortie), { illustrations: ["- prop `libelle`, facultative : la maquette montre « Fermer »"], finaux: [] });
});

test("P59 1.12 : les textes d'une pièce, sans propriété, non exposés ou écrits dans une occurrence, sont finaux", () => {
  const hublot = BASES_15.base();
  const [renvoi] = hublot.variants[0].pieces;
  const cle = "Volet";
  hublot.pieces[cle].props.contenu = { type: "string", default: "Contenu" };
  hublot.pieces[cle].variants.forEach((variant) => { variant.sample = "p"; });
  hublot.variants[0].sample = "h";
  hublot.samples = { p: { args: { contenu: "Contenu" } }, h: { pieces: [{ slotPath: renvoi.slotPath, args: { contenu: "Posé par l'hôte" } }] } };
  const fixe = textesRanges(textesDuComposant(hublot) + "\n## ");
  assert.deepEqual(fixe, {
    illustrations: [],
    finaux: [`- \`${renvoi.slotPath.join("/")}\`, prop \`contenu\` : « Posé par l'hôte »`, "- pièce Volet, prop `contenu` : « Contenu »"],
  });
  hublot.samples.h = {};
  hublot.props.contenu = { type: "string", default: "Contenu", source: { slotPath: renvoi.slotPath, prop: "contenu" } };
  assert.deepEqual(textesRanges(textesDuComposant(hublot) + "\n## "), { illustrations: ["- prop `contenu`, facultative : la maquette montre « Contenu »"], finaux: [] });
});

test("P59 1.12 : le guide dit si une prop de texte est obligatoire, d'après ce qui peut masquer son texte", () => {
  const carte = contrat("Carte", { dependances: ["Badge"] });
  carte.props.libelle = { type: "string", default: "Label" };
  carte.props.titre = { type: "string", default: "Titre" };
  carte.props.avecTitre = { type: "boolean", default: true };
  carte.props.pastille = { type: "string", source: { slotPath: ["badge"], prop: "texte", component: "Badge" } };
  carte.propertyBindingDefinitions = {
    b1: { prop: "libelle", figmaPropName: "Libelle#1:1", target: "characters", figmaPath: ["Libelle"] },
    b2: { prop: "titre", figmaPropName: "Titre#1:2", target: "characters", figmaPath: ["Titre"] },
    b3: { prop: "avecTitre", figmaPropName: "AvecTitre#1:3", target: "visible", figmaPath: ["Titre"] },
  };
  for (const variant of carte.variants) variant.bindings = [{ definition: "b1", nodeId: "5:1" }, { definition: "b2", nodeId: "5:2" }, { definition: "b3", nodeId: "5:2" }];
  assert.deepEqual(textesRanges(textesDuComposant(carte) + "\n## ").illustrations, [
    "- prop `libelle`, obligatoire : la maquette montre « Label »",
    "- prop `titre`, facultative : la maquette montre « Titre »",
    "- prop `pastille`, présence non vérifiée, le contrat de sa dépendance manque : la maquette ne montre aucun texte",
  ]);
});

test("P59 1.12 : un texte écrit dans une dépendance sans prop se rapporte au développeur, hors des textes finaux", () => {
  const carte = contrat("Carte", { dependances: ["Badge"] });
  carte.samples = { s1: { composes: [{ figmaLayer: "Badge", component: "Badge", slotPath: ["badge"], overrides: [{ figmaPath: ["Zone", "Note"], text: "Gratuit" }] }] } };
  for (const variant of carte.variants) variant.sample = "s1";
  const section = textesDuComposant(carte, new Map([["Badge", contrat("Badge")]]));
  assert.doesNotMatch(section, /Textes finaux/);
  assert.match(section, /^Textes écrits dans une dépendance qui n'a pas de prop pour eux\. Les rapporter au développeur :\n\n- `badge`, layer « Zone \/ Note » de Badge : « Gratuit »$/m);
});

test("P59 1.12 : aucune aide ne demande de lancer le guide, que l'agent est en train de lire", () => {
  const dossier = fileURLToPath(new URL("../aides/", import.meta.url));
  const fautives = readdirSync(dossier).filter((nom) => nom.endsWith(".md") && /ucm guide|\bguide </.test(readFileSync(join(dossier, nom), "utf8")));
  assert.deepEqual(fautives, []);
});

test("P59 1.12 : un contrat sans texte n'imprime pas la section", () => {
  assert.equal(sectionDesTextes(lancer(DEUX_CONTRATS).sortie), "");
});
