/**
 * Verrouille le statut de l'écart contrat ↔ code dans le rapport : il
 * s'annonce, il n'accuse pas l'export, et il ne refuse aucune fusion.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  aUnEcartDeParite,
  ecartsIdentifiesDeParite,
  resumeTerminalEcartsDeParite,
  sectionEcartsDeParite,
} from "../src/lecteurs/diagnostic-parite.mjs";

function bilan(parite = {}, fichier = "StressTest.contract.json") {
  return {
    fichier,
    relatif: `./src/components/${fichier.replace(".contract.json", "")}/${fichier}`,
    parite: {
      implementationAbsente: false,
      interfaceAbsente: null,
      fonctionAbsente: null,
      manquantes: [],
      typesIncorrects: [],
      valeursNonImplementees: [],
      booleensNonUtilises: [],
      enumsSansEffet: [],
      compositionsIncorrectes: [],
      ...parite,
    },
  };
}

const enSurplus = bilan({
  compositionsIncorrectes: [
    { component: "Alert", attendu: 1, rendu: 2 },
    { component: "TileLink", attendu: 7, rendu: 14 },
  ],
});

test("une prop facultative sans défaut demande au développeur de la rendre obligatoire", () => {
  const mesure = bilan({ facultativesSansDefaut: ["size"] });
  assert.equal(aUnEcartDeParite(mesure), true);
  const [diagnostic] = ecartsIdentifiesDeParite(mesure.parite);
  assert.equal(diagnostic.genre, "facultative-sans-defaut");
  assert.deepEqual(diagnostic.coordonnees, { prop: "size" });
  assert.equal(diagnostic.niveau, "ecart");
  assert.match(diagnostic.texte, /`size` n'a pas de valeur par défaut dans le design/);
  assert.match(diagnostic.texte, /donc l'écran choisit sa valeur/);
  assert.match(diagnostic.texte, /Déclarer `size` obligatoire dans l'interface/);
  assert.match(sectionEcartsDeParite([mesure]).join("\n"), /donc l'écran choisit sa valeur/);
});

test("un enum à une valeur ne produit ni écart ni diagnostic de rendu", () => {
  const mesure = bilan({ enumsSansEffet: [{ prop: "forme", valeurs: ["unique"] }] });
  assert.equal(aUnEcartDeParite(mesure), false);
  assert.deepEqual(ecartsIdentifiesDeParite(mesure.parite), []);
  mesure.parite.enumsSansEffet[0].valeurs.push("autre");
  assert.equal(aUnEcartDeParite(mesure), true);
  assert.equal(ecartsIdentifiesDeParite(mesure.parite).length, 1);
});

test("un composant conforme ne produit aucune section", () => {
  assert.deepEqual(sectionEcartsDeParite([bilan()]), []);
});

test("un contrat encore sans implémentation ne produit aucune section", () => {
  assert.deepEqual(sectionEcartsDeParite([bilan({ implementationAbsente: true })]), []);
});

/**
 * Le cœur de la correction : ce constat s'écrivait en `❌` sous un titre qui
 * refusait la fusion. Il accusait le contrat, alors qu'il décrit son implémentation.
 */
test("l'écart s'annonce en avertissement, jamais en erreur", () => {
  const section = sectionEcartsDeParite([enSurplus]).join("\n");

  assert.match(section, /^### ⚠️ /m);
  assert.doesNotMatch(section, /❌/);
  assert.doesNotMatch(section, /bloqu/i);
});

test("l'écart nomme le composant fautif, pas le design", () => {
  const section = sectionEcartsDeParite([enSurplus]).join("\n");

  assert.match(section, /Le code est en retard sur le contrat : `StressTest\.contract\.json`/);
  assert.match(section, /Le contrat est valide/);
  assert.match(section, /\*\*Votre design n'est pas en cause\*\*/);
  assert.match(section, /Un développeur doit mettre à jour l'API ou le rendu/);
});

test("chaque cardinalité en écart est détaillée telle qu'elle a été mesurée", () => {
  const section = sectionEcartsDeParite([enSurplus]).join("\n");

  assert.match(section, /déclare 1 occurrence de `Alert`, mais le composant en rend 2/);
  assert.match(section, /déclare 7 occurrences de `TileLink`, mais le composant en rend 14/);
});

/**
 * Une dépendance rendue par une boucle n'est pas comptée. L'avertissement qui
 * dit son propre angle mort cesse d'être un faux positif : il informe.
 */
test("la cardinalité dit ce que son comptage ne voit pas", () => {
  const section = sectionEcartsDeParite([enSurplus]).join("\n");

  assert.equal(
    section.match(
      /Le comptage est statique ; si les occurrences viennent d'une boucle, cet écart est attendu\./g,
    ).length,
    2,
  );
});

/**
 * Une interface absente rend tout le reste faux : chaque prop paraîtrait
 * manquante. Le diagnostic nomme la cause, pas ses conséquences.
 */
test("une interface absente est la seule cause citée", () => {
  const section = sectionEcartsDeParite([
    bilan({ interfaceAbsente: "StressTestProps", manquantes: ["variant", "size"] }),
  ]).join("\n");

  assert.match(section, /L'interface `StressTestProps` est absente\./);
  assert.doesNotMatch(section, /variant/);
});

test("une fonction introuvable emporte son propre geste correctif", () => {
  const section = sectionEcartsDeParite([bilan({ fonctionAbsente: "StressTest" })]).join("\n");

  assert.match(section, /La fonction `StressTest` est introuvable\./);
  assert.match(section, /nommer la fonction comme le fichier/);
});

test("chaque composant en écart a sa propre section", () => {
  const section = sectionEcartsDeParite([
    enSurplus,
    bilan({ manquantes: ["disabled"] }, "Button.contract.json"),
  ]).join("\n");

  assert.equal(section.match(/^### ⚠️ /gm).length, 2);
});

test("le rappel terminal compte les composants",() => {
  assert.equal(resumeTerminalEcartsDeParite([bilan()]), null);

  const resume = resumeTerminalEcartsDeParite([
    enSurplus,
    bilan({ manquantes: ["disabled"] }, "Button.contract.json"),
  ]);

  assert.match(resume, /^⚠ 2 composants en retard sur leur contrat\./);
  assert.match(
    resumeTerminalEcartsDeParite([enSurplus]),
    /^⚠ 1 composant en retard sur son contrat\./,
  );
  assert.doesNotMatch(resume, /bloqu/i);
  assert.match(resume, /Ne réexportez pas depuis Figma/);
});

test("aUnEcartDeParite ignore une implémentation encore absente", () => {
  assert.equal(aUnEcartDeParite(bilan({ implementationAbsente: true })), false);
  assert.equal(aUnEcartDeParite(enSurplus), true);
});

const tousLesEcarts = bilan({
  manquantes: ["libelle"],
  typesIncorrects: [{ prop: "actif", attendu: "boolean", recu: "string" }],
  valeursNonImplementees: [{ prop: "ton", valeurs: ["warning"] }],
  booleensNonUtilises: ["ouvert"],
  enumsSansEffet: [{ prop: "ton", valeurs: ["info", "success", "warning"] }],
  compositionsIncorrectes: [{ component: "Alert", attendu: 3, rendu: 1 }],
});

test("une valeur que le code n'offre pas se dit par sa variante", () => {
  const section = sectionEcartsDeParite([
    bilan({ valeursNonImplementees: [{ prop: "ton", valeurs: ["warning"] }] }),
  ]).join("\n");

  assert.match(section, /La variante `warning` n'est pas implémentée dans le code\./);
});

test("une propriété sans effet nomme ce que le designer verra", () => {
  const section = sectionEcartsDeParite([
    bilan({ enumsSansEffet: [{ prop: "ton", valeurs: ["info", "success", "warning"] }] }),
  ]).join("\n");

  assert.match(
    section,
    /La propriété `ton` de Figma n'a aucun effet dans le code : `info`, `success` et `warning` s'affichent de la même façon\./,
  );
});

test("un enum que le code type autrement se dit par ses variantes", () => {
  const section = sectionEcartsDeParite([
    bilan({ typesIncorrects: [{ prop: "tone", attendu: "enum", recu: "number" }] }),
  ]).join("\n");

  assert.match(section, /La propriété `tone` propose des variantes dans Figma, et le code attend `number`\./);
  assert.doesNotMatch(section, /vaut oui ou non/);
});

test("un booléen garde sa phrase, un autre type la sienne", () => {
  const booleen = sectionEcartsDeParite([
    bilan({ typesIncorrects: [{ prop: "actif", attendu: "boolean", recu: "string" }] }),
  ]).join("\n");
  const autre = sectionEcartsDeParite([
    bilan({ typesIncorrects: [{ prop: "label", attendu: "string", recu: "number" }] }),
  ]).join("\n");

  assert.match(booleen, /La propriété `actif` vaut oui ou non dans Figma, et le code attend `string`\./);
  assert.match(autre, /La propriété `label` n'a pas dans le code le type que le contrat déclare : le code attend `number`\./);
});

test("un type non résolu n'est pas un écart", () => {
  const limite = bilan({ typesNonAnalyses: [{ prop: "tone", attendu: "enum", recu: "any" }] });

  assert.equal(aUnEcartDeParite(limite), false);
  assert.deepEqual(sectionEcartsDeParite([limite]), []);
});

/**
 * Le rapport est lu par un designer. Le vocabulaire du code y a été introduit
 * deux fois pendant l'arbitrage de cette section : la loi le refuse au lieu de
 * compter sur une relecture.
 */
test("aucune ligne du rapport n'emploie le vocabulaire du code", () => {
  const section = [
    ...sectionEcartsDeParite([tousLesEcarts]),
    ...sectionEcartsDeParite([bilan({ interfaceAbsente: "ButtonProps" })]),
    ...sectionEcartsDeParite([bilan({ fonctionAbsente: "Button" })]),
  ].join("\n");

  assert.doesNotMatch(section, /\bprops?\b/i);
  assert.doesNotMatch(section, /\benums?\b/i);
  assert.doesNotMatch(section, /\bboole?an\b/i);
  assert.doesNotMatch(section, /lue? par le composant/i);
});

const parite = (surcharge) => bilan(surcharge).parite;

test("chaque genre d'écart porte son genre et ses coordonnées", () => {
  const ecarts = ecartsIdentifiesDeParite(parite({
    manquantes: ["libelle"],
    typesIncorrects: [{ prop: "actif", attendu: "boolean", recu: "string" }],
    valeursNonImplementees: [{ prop: "ton", valeurs: ["warning", "info"] }],
    booleensNonUtilises: ["ouvert"],
    enumsSansEffet: [{ prop: "taille", valeurs: ["s", "m"] }],
    compositionsIncorrectes: [{ component: "Alert", attendu: 2, rendu: 0 }],
  }));

  assert.deepEqual(
    ecarts.map(({ genre, coordonnees, derogeable }) => ({ genre, coordonnees, derogeable })),
    [
      { genre: "prop-absente", coordonnees: { prop: "libelle" }, derogeable: true },
      { genre: "type-incorrect", coordonnees: { prop: "actif" }, derogeable: true },
      { genre: "valeur-non-implementee", coordonnees: { prop: "ton", valeur: "warning" }, derogeable: true },
      { genre: "valeur-non-implementee", coordonnees: { prop: "ton", valeur: "info" }, derogeable: true },
      { genre: "booleen-sans-effet", coordonnees: { prop: "ouvert" }, derogeable: true },
      { genre: "enum-sans-effet", coordonnees: { prop: "taille" }, derogeable: true },
      { genre: "composition-non-rendue", coordonnees: { composant: "Alert" }, derogeable: true },
    ],
  );
  assert.ok(ecarts.every(({ niveau, texte }) => niveau === "ecart" && texte.length > 0));
});

test("une interface absente et une fonction introuvable ne se dérogent pas", () => {
  const avecInterface = ecartsIdentifiesDeParite(parite({ interfaceAbsente: "ButtonProps", manquantes: ["a"] }));
  const [fonctionAbsente] = ecartsIdentifiesDeParite(parite({ fonctionAbsente: "Button" }));

  assert.equal(avecInterface.length, 1);
  assert.equal(avecInterface[0].genre, "interface-absente");
  assert.equal(avecInterface[0].derogeable, false);
  assert.equal(fonctionAbsente.genre, "fonction-introuvable");
  assert.equal(fonctionAbsente.derogeable, false);
});

test("une composition rendue une fois pour trois avertit, zéro fois fait un écart", () => {
  const [partielle] = ecartsIdentifiesDeParite(parite({
    compositionsIncorrectes: [{ component: "Alert", attendu: 3, rendu: 1 }],
  }));
  const [nulle] = ecartsIdentifiesDeParite(parite({
    compositionsIncorrectes: [{ component: "Alert", attendu: 3, rendu: 0 }],
  }));

  assert.equal(partielle.niveau, "avertissement");
  assert.notEqual(partielle.genre, "composition-non-rendue");
  assert.equal(nulle.niveau, "ecart");
  assert.equal(nulle.genre, "composition-non-rendue");
});

test("une pièce non comparée n'est pas un écart et la section des écarts ne la répète pas", () => {
  const limite = bilan({ piecesNonComparees: ["Puce"] });

  assert.equal(aUnEcartDeParite(limite), false);
  assert.deepEqual(sectionEcartsDeParite([limite]), []);
  assert.doesNotMatch(sectionEcartsDeParite([bilan({ manquantes: ["label"], piecesNonComparees: ["Puce"] })]).join("\n"), /Puce/);
});

test("la cardinalité dit la forme que l'adaptateur compte, sans la recopier", () => {
  const forme = "une occurrence par balise JSX du composant importé, écrite dans le composant ou dans une fonction locale du même fichier";
  const section = sectionEcartsDeParite([
    bilan({ formeDuComptage: forme, compositionsIncorrectes: [{ component: "Alert", attendu: 3, rendu: 4 }] }),
  ]).join("\n");

  assert.match(section, new RegExp(`Le contrôle compte ${forme}\\.`));
  assert.doesNotMatch(sectionEcartsDeParite([enSurplus]).join("\n"), /Le contrôle compte/);
});
