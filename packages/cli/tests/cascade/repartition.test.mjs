/**
 * La répartition de la place entre deux enfants en Fill et le chevauchement d'un gap négatif, tels que les aides `disposition` et `dimensions` les font écrire, mesurés
 * dans Chromium, Firefox et WebKit. Figma donne la même taille aux deux enfants, quel que soit leur contenu. Les déclarations mesurées
 * se lisent dans l'aide : une aide qui change sans rester juste échoue ici.
 *
 * Se lance par `npm run cascade`, avec la preuve de cascade.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { chromium, firefox, webkit } from "playwright";

const AIDE = readFileSync(new URL("../../aides/disposition.md", import.meta.url), "utf8");

/** La déclaration telle que l'aide l'écrit. */
function deLAide(declaration) {
  assert.ok(AIDE.includes(`\`${declaration}\``), `l'aide n'écrit pas ${declaration}`);
  return declaration;
}

const FILL_EN_LIGNE = `${deLAide("flex: 1 1 0")}; ${deLAide("min-width: 0")}`;
const FILL_EN_COLONNE = `${deLAide("flex: 1 1 0")}; ${deLAide("min-height: 0")}`;
const FILL_SOUS_HUG = deLAide("flex-grow: 1");

const conteneur = (nom, style, enfant, contenus) =>
  `<div id="${nom}" style="display: flex; ${style}">${contenus.map((contenu) => `<div style="${enfant}">${contenu}</div>`).join("")}</div>`;
/** Trois ronds de 40 px sous un gap négatif : la déclaration de l'aide, son gap remplacé par une variable. */
const surLesSuivants = (selecteur, declaration) => `${selecteur} > * + * { ${deLAide(declaration).replace("<gap>", "var(--gap)")}; }`;
const RONDS = [40, 40, 40].map((cote) => `<div style="width: ${cote}px; height: ${cote}px; flex-shrink: 0"></div>`).join("");
const STYLES = [
  surLesSuivants("#avatars", "margin-left: <gap>"),
  surLesSuivants("#pile", "margin-top: <gap>"),
  surLesSuivants(".modes", "margin-left: min(0px, <gap>)"),
  `.modes { ${deLAide("gap: max(0px, <gap>)").replace("<gap>", "var(--gap)")}; }`,
].join("\n");
const TEXTES = ["OK", "Un libellé nettement plus long"];
const BLOCS = [20, 90].map((hauteur) => `<div style="height: ${hauteur}px"></div>`);

const PAGE = `<!doctype html><style>${STYLES}</style><body style="width: 900px; font: 16px sans-serif">${[
  conteneur("ligne", "width: 400px", FILL_EN_LIGNE, TEXTES),
  conteneur("retour", "width: 400px; flex-wrap: wrap", FILL_EN_LIGNE, [TEXTES[0], `${TEXTES[1]} ${TEXTES[1]} ${TEXTES[1]}`]),
  conteneur("borne", "width: 400px; flex-wrap: wrap", `${deLAide("flex: 1 1 0")}; min-width: 250px`, TEXTES),
  conteneur("colonne", "height: 400px; flex-direction: column", FILL_EN_COLONNE, BLOCS),
  conteneur("ligne-hug", "width: fit-content", FILL_SOUS_HUG, TEXTES),
  conteneur("colonne-hug", "flex-direction: column", FILL_SOUS_HUG, BLOCS),
  conteneur("contenu", "width: fit-content", "white-space: nowrap", TEXTES),
  `<div id="gap-css" style="display: flex; width: fit-content; gap: -8px">${RONDS}</div>`,
  `<div id="avatars" style="display: flex; width: fit-content; --gap: -8px">${RONDS}</div>`,
  `<div id="pile" style="display: flex; flex-direction: column; --gap: -8px">${RONDS}</div>`,
  `<div id="mode-serre" class="modes" style="display: flex; width: fit-content; --gap: -8px">${RONDS}</div>`,
  `<div id="mode-large" class="modes" style="display: flex; width: fit-content; --gap: 12px">${RONDS}</div>`,
].join("")}</body>`;

for (const [nom, moteur] of Object.entries({ chromium, firefox, webkit })) {
  test(`${nom} : deux Fill se partagent la place comme dans Figma`, async () => {
    const navigateur = await moteur.launch();
    try {
      const page = await navigateur.newPage();
      await page.setContent(PAGE);
      const boites = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll("[id]"), (element) =>
        [element.id, Array.from(element.children, (enfant) => {
          const { width, height, top, left } = enfant.getBoundingClientRect();
          const cadre = element.getBoundingClientRect();
          return { width: Math.round(width), height: Math.round(height), top: Math.round(top - cadre.top), left: Math.round(left - cadre.left) };
        })])));
      assert.deepEqual(boites.ligne.map(({ width }) => width), [200, 200], "une ligne de 400 px");
      assert.deepEqual(boites.retour.map(({ width, top }) => [width, top]), [[200, 0], [200, 0]], "un texte long reste sur sa ligne");
      assert.deepEqual(boites.borne.map(({ width }) => width), [400, 400], "une borne minimale envoie le second enfant à la ligne");
      assert.deepEqual(boites.colonne.map(({ height }) => height), [200, 200], "une colonne de 400 px");
      assert.deepEqual(boites["ligne-hug"].map(({ width }) => width), boites.contenu.map(({ width }) => width), "une ligne en Hug garde ses textes entiers");
      assert.deepEqual(boites["colonne-hug"].map(({ height }) => height), [20, 90], "une colonne en Hug garde ses hauteurs");
      assert.deepEqual(boites["gap-css"].map(({ left }) => left), [0, 40, 80], "le navigateur ignore un gap négatif");
      assert.deepEqual(boites.avatars.map(({ left }) => left), [0, 32, 64], "un gap de -8 px en ligne");
      assert.deepEqual(boites.pile.map(({ top }) => top), [0, 32, 64], "un gap de -8 px en colonne");
      assert.deepEqual(boites["mode-serre"].map(({ left }) => left), [0, 32, 64], "un gap négatif dans ce mode");
      assert.deepEqual(boites["mode-large"].map(({ left }) => left), [0, 52, 104], "un gap positif dans l'autre mode");
    } finally {
      await navigateur.close();
    }
  });
}
