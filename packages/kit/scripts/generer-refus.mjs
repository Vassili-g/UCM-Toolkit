/**
 * Régénère l'instantané des refus lu par `tests/refus-enregistres.test.mjs`.
 *
 * Il importe le harnais du test au lieu d'en recopier le corps. C'est la seule
 * forme acceptable : un générateur qui recalculerait les verdicts à sa façon
 * finirait par mesurer autre chose que ce que le test compare, et l'instantané
 * cesserait de prouver quoi que ce soit sans qu'aucun rouge n'apparaisse.
 *
 * À lancer uniquement quand un changement de verdict est voulu et compris. La
 * régénération est le geste qui efface la preuve : elle se justifie dans le
 * message de commit, jamais après coup.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { mesure } from "../tests/refus-enregistres.test.mjs";

const ici = dirname(fileURLToPath(import.meta.url));
// Le module de test relève le corpus en se chargeant : le relever ici doublerait la durée.
const releve = Object.fromEntries(mesure.map(([nom, , relev]) => [nom, relev]));
const chemin = join(ici, "..", "tests", "refus-enregistres.json");
writeFileSync(chemin, `${JSON.stringify(releve, null, 2)}\n`, "utf8");

for (const [nom, compte] of Object.entries(releve)) {
  console.log(
    `${nom} : ${compte.mutations} mutations, ${compte.refusees} refusées, `
      + `${compte.controlesDeclenches.length} contrôles exercés`,
  );
}
