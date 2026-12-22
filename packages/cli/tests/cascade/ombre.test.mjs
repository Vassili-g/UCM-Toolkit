/**
 * L'ombre intérieure sous une bordure comptée dans la mise en page, telle que l'aide `ombre` la fait écrire, comparée pixel par pixel
 * dans Chromium, Firefox et WebKit. Figma part du bord du cadre : la référence dessine l'ombre sur un cadre sans bordure, puis la
 * bordure par-dessus. La déclaration mesurée se lit dans l'aide : une aide qui change sans rester juste échoue ici.
 *
 * Se lance par `npm run cascade`, avec la preuve de cascade.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { chromium, firefox, webkit } from "playwright";

const AIDE = readFileSync(new URL("../../aides/ombre.md", import.meta.url), "utf8").replace(/\s+/g, " ");
const DECLARATION = "box-shadow: inset <offsetX> <offsetY> <blur> calc(<spread> - <width>) <color>";
const CAS = [
  { nom: "nette", offsetX: "0px", offsetY: "0px", blur: "0px", spread: "6px" },
  { nom: "decalee", offsetX: "3px", offsetY: "5px", blur: "0px", spread: "0px" },
  { nom: "floue", offsetX: "0px", offsetY: "4px", blur: "8px", spread: "2px" },
];
const COULEUR = "rgb(200, 30, 30)";
const LARGEUR = "4px";

const ecrire = (declaration, cas) => Object.entries({ ...cas, color: COULEUR, width: LARGEUR })
  .reduce((texte, [champ, valeur]) => texte.replace(`<${champ}>`, valeur), declaration);
const cadre = (id, style, contenu = "") => `<div id="${id}" style="box-sizing: border-box; position: relative; width: 120px; height: 80px; margin: 10px; background: white; ${style}">${contenu}</div>`;
const bordure = `border: ${LARGEUR} solid rgb(20, 20, 120)`;
const PAGE = `<!doctype html><body style="margin: 0">${CAS.flatMap((cas) => {
  const brute = `box-shadow: inset ${cas.offsetX} ${cas.offsetY} ${cas.blur} ${cas.spread} ${COULEUR}`;
  return [
    cadre(`${cas.nom}-figma`, brute, `<div style="box-sizing: border-box; position: absolute; inset: 0; ${bordure}"></div>`),
    cadre(`${cas.nom}-aide`, `${bordure}; ${ecrire(DECLARATION, cas)}`),
    cadre(`${cas.nom}-recopiee`, `${bordure}; ${brute}`),
  ];
}).join("")}</body>`;

test("l'aide écrit la déclaration mesurée", () => {
  assert.ok(AIDE.includes(`\`${DECLARATION}\``));
});

/** Le plus grand écart d'une composante de couleur entre deux captures de même taille, de 0 à 255. */
const ecartMaximal = (page, gauche, droite) => page.evaluate(async (captures) => {
  const [a, b] = await Promise.all(captures.map(async (capture) => {
    const image = new Image();
    image.src = `data:image/png;base64,${capture}`;
    await image.decode();
    const toile = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    toile.getContext("2d").drawImage(image, 0, 0);
    return toile.getContext("2d").getImageData(0, 0, image.width, image.height).data;
  }));
  return a.length === b.length ? a.reduce((plus, valeur, rang) => Math.max(plus, Math.abs(valeur - b[rang])), 0) : 255;
}, [gauche, droite].map((capture) => capture.toString("base64")));

for (const [nom, moteur] of Object.entries({ chromium, firefox, webkit })) {
  test(`${nom} : l'ombre intérieure part du bord du cadre, comme dans Figma`, async () => {
    const navigateur = await moteur.launch();
    try {
      const page = await navigateur.newPage();
      await page.setContent(PAGE);
      for (const cas of CAS) {
        const [figma, aide, recopiee] = await Promise.all(["figma", "aide", "recopiee"].map((rendu) => page.locator(`#${cas.nom}-${rendu}`).screenshot()));
        // Chromium arrondit le bord d'un flou selon la boîte de l'ombre : une unité de couleur, invisible.
        const [ecart, sansCorrection] = [await ecartMaximal(page, figma, aide), await ecartMaximal(page, figma, recopiee)];
        assert.ok(ecart <= 2, `${cas.nom} : l'aide rend une autre image (écart ${ecart})`);
        assert.ok(sansCorrection >= 40, `${cas.nom} : le spread recopié tel quel devrait se voir (écart ${sansCorrection})`);
        if (process.env.MESURE) console.log(nom, cas.nom, ecart, sansCorrection);
      }
    } finally {
      await navigateur.close();
    }
  });
}
