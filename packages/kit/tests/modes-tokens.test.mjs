/**
 * Les axes de modes de `tokens.json` : l'état d'un fichier, la valeur d'une
 * feuille dans un contexte, les cônes, les axes d'un contrat, les contextes à
 * vérifier et les cycles actifs. Chaque document est synthétique.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as referencesDuFormat from "@ucm-kit/core/format";

import { axeDesExtensions } from "@ucm-kit/core/format";
import {
  BORNE_DES_CYCLES,
  axesDeTokens,
  axesDuContrat,
  conesDesAxes,
  contextesDesAxes,
  contextesDeVerification,
  cyclesActifs,
  entreeAliasOpacite,
  valeurDansLeContexte,
} from "@ucm-kit/core/lecteurs";
import { contrat15, entree } from "./banc/contrats-15.mjs";

function feuille(axe, modes, surcharges) {
  const extensions = { "com.ucm.modes": modes };
  if (axe !== undefined) extensions["com.ucm.axis"] = axe;
  if (surcharges) extensions["com.ucm.extensions"] = surcharges;
  return { $type: "number", $value: Object.values(modes)[0], $extensions: extensions };
}

const alias = (reference) => ({ $type: "number", $value: reference });

/** Un document dont la racine déclare `axes` et porte les groupes donnés. */
function documentAvec(axes, groupes) {
  const racine = { "com.ucm.formatVersion": 2 };
  if (axes !== undefined) racine["com.ucm.axes"] = axes;
  return { $extensions: racine, ...groupes };
}

const THEME = { modes: ["light", "dark"], default: "light" };
const MARQUE = { modes: ["m1", "m2"], default: "m2" };

test("un composé imbriqué réunit deux axes et se résout dans leurs quatre contextes", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { couleur: feuille("theme", { light: "blanc", dark: "noir" }) },
    marque: { famille: feuille("marque", { m1: "Inter", m2: "Serif" }) },
    relais: { couleur: alias("{theme.couleur}") },
    styles: { titre: { $type: "typography", $value: { fontFamily: "{marque.famille}", ombres: [{ color: "{relais.couleur}" }] } } },
  });
  const cones = conesDesAxes(document, axesDeTokens(document).axes);
  assert.deepEqual([...cones.get("styles.titre")], ["theme", "marque"]);
  const valeurs = [];
  for (const theme of THEME.modes) for (const marque of MARQUE.modes) {
    const contexte = { theme, marque };
    const brute = valeurDansLeContexte(document, "styles.titre", contexte);
    assert.equal(brute.fontFamily, "{marque.famille}");
    const resultat = referencesDuFormat.resoudreReferencesDtcg(brute, (chemin) => valeurDansLeContexte(document, chemin, contexte));
    assert.equal(resultat.resolue, true);
    valeurs.push(resultat.valeur);
  }
  assert.deepEqual(valeurs, [
    { fontFamily: "Inter", ombres: [{ color: "blanc" }] }, { fontFamily: "Serif", ombres: [{ color: "blanc" }] },
    { fontFamily: "Inter", ombres: [{ color: "noir" }] }, { fontFamily: "Serif", ombres: [{ color: "noir" }] },
  ]);
});

test("un composé hérite aussi de l'axe de l'opacité liée de sa couleur", () => {
  const couleur = { colorSpace: "srgb", components: [1, 1, 1], alpha: 0.4 };
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    marque: { opacite: feuille("marque", { m1: 0.4, m2: 0.8 }) },
    theme: { couleur: feuille("theme", { light: "blanc", dark: "noir" }) },
    couleur: { composee: { ...feuille("theme", { light: couleur, dark: couleur }), $type: "color" } },
    styles: { ombre: { $type: "shadow", $value: [{ color: "{couleur.composee}" }] } },
  });
  document.couleur.composee.$extensions["com.ucm.aliasOpacity"] = {
    light: { reference: "{theme.couleur}", opacityReference: "{marque.opacite}", opacity: 0.4 },
    dark: { reference: "{theme.couleur}", opacityReference: "{marque.opacite}", opacity: 0.4 },
  };
  const cones = conesDesAxes(document, axesDeTokens(document).axes);
  assert.deepEqual([...cones.get("couleur.composee")], ["theme", "marque"]);
  assert.deepEqual([...cones.get("styles.ombre")], ["theme", "marque"]);
});

test("les cônes suivent les références imbriquées propres aux modes et aux surcharges", () => {
  const etendu = { ...THEME, extensions: { autre: { parent: "base" } } };
  const document = documentAvec({ theme: etendu, marque: MARQUE, densite: { modes: ["large", "serre"], default: "large" } }, {
    marque: { valeur: feuille("marque", { m1: 1, m2: 2 }) },
    densite: { valeur: feuille("densite", { large: 8, serre: 4 }) },
    theme: { valeur: feuille("theme", { light: { couleur: "blanc" }, dark: { profondeur: ["{marque.valeur}"] } }, { autre: { light: [{ taille: "{densite.valeur}" }] } }) },
    styles: { ombre: { $type: "shadow", $value: [{ color: "{theme.valeur}" }] } },
  });
  const cones = conesDesAxes(document, axesDeTokens(document).axes);
  const attendus = ["theme", axeDesExtensions("theme"), "marque", "densite"];
  assert.deepEqual([...cones.get("theme.valeur")], attendus);
  assert.deepEqual([...cones.get("styles.ombre")], attendus);
  for (const [contexte, couleur] of [
    [{ theme: "light" }, { couleur: "blanc" }],
    [{ theme: "dark", marque: "m1" }, { profondeur: [1] }],
    [{ theme: "light", densite: "serre", [axeDesExtensions("theme")]: "autre" }, [{ taille: 4 }]],
  ]) {
    const resultat = referencesDuFormat.resoudreReferencesDtcg(valeurDansLeContexte(document, "styles.ombre", contexte), (chemin) => valeurDansLeContexte(document, chemin, contexte));
    assert.deepEqual(resultat, { resolue: true, valeur: [{ color: couleur }] });
  }
});

test("un cycle imbriqué actif garde les chemins des cycles simples, racine comprise", () => {
  const document = documentAvec(undefined, { racine: { $type: "shadow", $value: [{ suivant: "{autre}" }] }, autre: { $type: "shadow", $value: { suivant: "{racine}" } } });
  assert.deepEqual(cyclesActifs(document, []), { cycles: [["racine", "autre", "racine"]], interrompue: false });
});

test("les cycles imbriqués respectent les modes incompatibles et les surcharges", () => {
  const etendu = { ...THEME, extensions: { autre: { parent: "base" } } };
  const document = documentAvec({ theme: etendu }, {
    theme: {
      x: feuille("theme", { light: { suivant: "{theme.y}" }, dark: 1 }),
      y: feuille("theme", { light: 2, dark: ["{theme.x}"] }, { autre: { light: { suivant: "{theme.x}" } } }),
    },
  });
  const resultat = cyclesActifs(document, axesDeTokens(document).axes);
  assert.equal(resultat.interrompue, false);
  assert.equal(resultat.cycles.length, 1);
  assert.deepEqual(resultat.cycles[0], ["theme.x", "theme.y", "theme.y@autre", "theme.x"]);
  delete document.theme.y.$extensions["com.ucm.extensions"];
  assert.deepEqual(cyclesActifs(document, axesDeTokens(document).axes), { cycles: [], interrompue: false });
});

test("un fichier dont aucune feuille ne porte de modes est sans-modes", () => {
  const sansModes = documentAvec(undefined, { espace: { petit: { $type: "number", $value: 4 } } });
  assert.deepEqual(axesDeTokens(sansModes), { etat: "sans-modes", axes: [], constats: [] });

  const voisin = documentAvec({ theme: THEME }, { theme: { fond: feuille("theme", { light: 1, dark: 2 }) } });
  assert.equal(axesDeTokens(voisin).etat, "complet");
});

test("des modes sans déclaration d'axes à la racine viennent d'un export antérieur", () => {
  const anterieur = documentAvec(undefined, { theme: { fond: feuille(undefined, { light: 1, dark: 2 }) } });
  const { etat, constats } = axesDeTokens(anterieur);
  assert.equal(etat, "anterieur");
  assert.equal(constats[0].code, "axes-absents");

  const voisin = documentAvec({}, { theme: { fond: feuille(undefined, { light: 1, dark: 2 }) } });
  assert.equal(axesDeTokens(voisin).etat, "axe-ecarte");
});

test("une feuille à modes sans axe, sous une racine qui déclare les axes, a perdu son axe à l'export", () => {
  const ecarte = documentAvec({ theme: THEME }, {
    theme: { fond: feuille("theme", { light: 1, dark: 2 }) },
    marque: { primaire: feuille(undefined, { m1: 1, m2: 2 }) },
  });
  const { etat, constats } = axesDeTokens(ecarte);
  assert.equal(etat, "axe-ecarte");
  assert.deepEqual(constats.map(({ code, chemin }) => [code, chemin]), [["axe-ecarte", "marque.primaire"]]);

  const voisin = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { fond: feuille("theme", { light: 1, dark: 2 }) },
    marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) },
  });
  assert.equal(axesDeTokens(voisin).etat, "complet");
});

test("un axe inconnu, des modes divergents ou un défaut hors des modes rendent le fichier incohérent", () => {
  const cas = [
    documentAvec({ theme: THEME }, { marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) } }),
    documentAvec({ theme: THEME }, { theme: { fond: feuille("theme", { light: 1, sombre: 2 }) } }),
    documentAvec({ theme: { modes: ["light", "dark"], default: "clair" } }, {
      theme: { fond: feuille("theme", { light: 1, dark: 2 }) },
    }),
    documentAvec({ theme: THEME }, {
      theme: {
        fond: { $type: "number", $value: 1, $extensions: { "com.ucm.axis": "theme" } },
        texte: feuille("theme", { light: 1, dark: 2 }),
      },
    }),
  ];
  assert.deepEqual(
    cas.map((document) => axesDeTokens(document).constats.map(({ code }) => code)),
    [["axe-inconnu"], ["modes-divergents"], ["axe-illisible"], ["modes-absents"]],
  );
  for (const document of cas) assert.equal(axesDeTokens(document).etat, "incoherent");

  const voisin = documentAvec({ theme: THEME }, { theme: { fond: feuille("theme", { dark: 2, light: 1 }) } });
  assert.equal(axesDeTokens(voisin).etat, "complet", "l'ordre des clés d'une feuille ne compte pas");
});

test("des modes illisibles, ou un axe sans modes, rendent le fichier incohérent même sans autre feuille à modes", () => {
  const seule = (extensions, axes = { theme: THEME }) => documentAvec(axes, {
    theme: { fond: { $type: "number", $value: 1, $extensions: extensions } },
  });
  const codes = (document) => axesDeTokens(document).constats.map(({ code }) => code);

  for (const modes of [null, [], 7]) {
    const document = seule({ "com.ucm.axis": "theme", "com.ucm.modes": modes });
    assert.equal(axesDeTokens(document).etat, "incoherent", JSON.stringify(modes));
    assert.deepEqual(codes(document), ["modes-illisibles"]);
  }
  assert.deepEqual(codes(seule({ "com.ucm.modes": 7 })), ["modes-illisibles"]);
  assert.deepEqual(codes(seule({ "com.ucm.modes": 7 }, undefined)), ["modes-illisibles"]);
  assert.deepEqual(codes(seule({ "com.ucm.axis": "theme" })), ["modes-absents"]);

  assert.equal(axesDeTokens(seule({ "com.autre": 1 })).etat, "sans-modes");
});

test("l'incohérence l'emporte sur un axe écarté", () => {
  const document = documentAvec({ theme: THEME }, {
    theme: { fond: feuille("theme", { light: 1, sombre: 2 }) },
    marque: { primaire: feuille(undefined, { m1: 1, m2: 2 }) },
  });
  assert.equal(axesDeTokens(document).etat, "incoherent");
});

test("des extensions illisibles rendent le fichier incohérent, des extensions lisibles le laissent complet", () => {
  const avecExtensions = (extensions, surcharges) => documentAvec(
    { color: { ...THEME, extensions } },
    { color: { fond: feuille("color", { light: 1, dark: 2 }, surcharges) } },
  );
  assert.equal(axesDeTokens(avecExtensions({ base: { parent: "base" } })).etat, "incoherent");
  assert.equal(axesDeTokens(avecExtensions({ b: { parent: "c" }, c: { parent: "b" } })).etat, "incoherent");
  assert.equal(axesDeTokens(avecExtensions({ b: { parent: "base" } }, { inconnue: { dark: 3 } })).etat, "incoherent");
  assert.equal(axesDeTokens(avecExtensions({ b: { parent: "base" } }, { b: { sombre: 3 } })).etat, "incoherent");

  const { etat, axes } = axesDeTokens(avecExtensions({ b: { parent: "base" } }, { b: { dark: 3 } }));
  assert.equal(etat, "complet");
  assert.deepEqual(axes[0].extensions, { b: { parent: "base" } });
});

test("un fichier complet rend ses axes dans l'ordre de la racine, défaut non premier compris", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) },
    theme: { fond: feuille("theme", { light: "{marque.primaire}", dark: 3 }) },
  });
  assert.deepEqual(axesDeTokens(document), {
    etat: "complet",
    axes: [
      { nom: "theme", modes: ["light", "dark"], defaut: "light", extensions: {}, feuilles: ["theme.fond"] },
      { nom: "marque", modes: ["m1", "m2"], defaut: "m2", extensions: {}, feuilles: ["marque.primaire"] },
    ],
    constats: [],
  });
});

test("valeurDansLeContexte garde les alias et prend le défaut d'un axe absent du contexte", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) },
    theme: { fond: feuille("theme", { light: "{marque.primaire}", dark: 3 }) },
    composant: { fond: alias("{theme.fond}") },
  });
  assert.equal(valeurDansLeContexte(document, "theme.fond", {}), "{marque.primaire}");
  assert.equal(valeurDansLeContexte(document, "theme.fond", { theme: "dark" }), 3);
  assert.equal(valeurDansLeContexte(document, "marque.primaire", {}), 2, "le défaut vient de la déclaration");
  assert.equal(valeurDansLeContexte(document, "marque.primaire", new Map([["marque", "m1"]])), 1);
  assert.equal(valeurDansLeContexte(document, "composant.fond", { theme: "dark" }), "{theme.fond}");
  assert.equal(valeurDansLeContexte(document, "theme.fond", { theme: "sepia" }), undefined);
  assert.equal(valeurDansLeContexte(document, "theme.absent", {}), undefined);
});

test("valeurDansLeContexte ne lève pas sur une déclaration d'axe qui n'est pas un objet", () => {
  for (const declaration of [null, 3, "theme", []]) {
    const document = documentAvec({ theme: declaration }, { theme: { fond: feuille("theme", { light: 1, dark: 2 }) } });
    assert.equal(valeurDansLeContexte(document, "theme.fond", { theme: "dark" }), undefined, JSON.stringify(declaration));
  }
  const lisible = documentAvec({ theme: THEME }, { theme: { fond: feuille("theme", { light: 1, dark: 2 }) } });
  assert.equal(valeurDansLeContexte(lisible, "theme.fond", { theme: "dark" }), 2);
});

test("valeurDansLeContexte remonte les extensions jusqu'à base, alias conservés", () => {
  const document = documentAvec({
    color: { ...THEME, extensions: { "marque-b": { parent: "base" }, "sous-marque": { parent: "marque-b" } } },
  }, {
    color: {
      fond: feuille("color", { light: 1, dark: 2 }, {
        "marque-b": { dark: "{color.nuit}" },
        "sous-marque": { light: 30 },
      }),
      nuit: feuille("color", { light: 5, dark: 6 }),
    },
  });
  const extension = axeDesExtensions("color");
  assert.equal(valeurDansLeContexte(document, "color.fond", { color: "dark" }), 2);
  assert.equal(valeurDansLeContexte(document, "color.fond", { color: "dark", [extension]: "marque-b" }), "{color.nuit}");
  assert.equal(valeurDansLeContexte(document, "color.fond", { color: "dark", [extension]: "sous-marque" }), "{color.nuit}");
  assert.equal(valeurDansLeContexte(document, "color.fond", { [extension]: "sous-marque" }), 30);
  assert.equal(valeurDansLeContexte(document, "color.fond", { [extension]: "marque-b" }), 1);
  assert.equal(valeurDansLeContexte(document, "color.fond", { [extension]: "inconnue" }), undefined);
});

test("conesDesAxes suit les alias de tous les modes, en losange et sur trois axes", () => {
  const document = documentAvec({
    marque: MARQUE,
    theme: { modes: ["dark", "light"], default: "light" },
    densite: { modes: ["confort", "compact"], default: "confort" },
  }, {
    marque: { haut: feuille("marque", { m1: 1, m2: 2 }) },
    losange: { gauche: alias("{marque.haut}"), droite: alias("{marque.haut}") },
    theme: { bas: feuille("theme", { dark: "{losange.gauche}", light: "{losange.droite}" }) },
    densite: { espace: feuille("densite", { confort: 4, compact: "{theme.bas}" }) },
    composant: { fond: alias("{densite.espace}") },
    isole: { valeur: alias(9) },
  });
  const { axes } = axesDeTokens(document);
  const cones = conesDesAxes(document, axes);
  const lire = (chemin) => [...(cones.get(chemin) ?? [])];
  assert.deepEqual(lire("marque.haut"), ["marque"]);
  assert.deepEqual(lire("losange.droite"), ["marque"]);
  assert.deepEqual(lire("theme.bas"), ["marque", "theme"]);
  assert.deepEqual(lire("composant.fond"), ["marque", "theme", "densite"]);
  assert.equal(cones.has("isole.valeur"), false);
});

test("conesDesAxes suit les références des réglages de style Figma", () => {
  const document = documentAvec({ layout: { modes: ["compact", "large"], default: "compact" } }, {
    layout: { paragraphe: feuille("layout", { compact: 12, large: 20 }) },
    styles: { corps: {
      $type: "typography",
      $value: { fontFamily: "Inter" },
      $extensions: { [referencesDuFormat.EXTENSION_STYLE_FIGMA]: { paragraphSpacing: "{layout.paragraphe}" } },
    } },
  });
  const { axes } = axesDeTokens(document);
  assert.deepEqual([...(conesDesAxes(document, axes).get("styles.corps") ?? [])], ["layout"]);
});

test("un nom __proto__ reste une donnée, d'axe comme de feuille", () => {
  // Tout passe par JSON.parse : une affectation ou Object.assign ferait de
  // `__proto__` un prototype, là où le fichier en fait une clé.
  const document = JSON.parse(`{
    "$extensions": {
      "com.ucm.formatVersion": 2,
      "com.ucm.axes": { "__proto__": { "modes": ["a", "b"], "default": "a" } }
    },
    "__proto__": { "valeur": { "$type": "number", "$value": 1,
      "$extensions": { "com.ucm.axis": "__proto__", "com.ucm.modes": { "a": 1, "b": 2 } } } },
    "composant": { "fond": { "$type": "number", "$value": "{__proto__.valeur}" } }
  }`);

  const { etat, axes } = axesDeTokens(document);
  assert.equal(etat, "complet");
  assert.deepEqual([...conesDesAxes(document, axes).get("composant.fond")], ["__proto__"]);
  assert.equal(valeurDansLeContexte(document, "__proto__.valeur", JSON.parse('{"__proto__": "b"}')), 2);
});

test("axesDuContrat suit la composition, ignore les échantillons et dit ce qui l'empêche de conclure", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) },
    theme: { fond: feuille("theme", { light: "{marque.primaire}", dark: 3 }), texte: feuille("theme", { light: 1, dark: 2 }) },
  });
  const cones = conesDesAxes(document, axesDeTokens(document).axes);

  const feuilleDeDependance = { name: "Icone", tokens: { fill: "{marque.primaire}" } };
  const dependance = { name: "Badge", composes: [{ component: "Icone" }], tokens: { fill: "{theme.texte}" } };
  const parent = {
    name: "Carte",
    composes: [{ component: "Badge" }],
    tokens: { fill: "{theme.fond}" },
    samples: { text: "{marque.primaire}" },
    meta: { note: "{marque.primaire}" },
  };
  const contratsParNom = new Map([["Badge", dependance], ["Icone", feuilleDeDependance]]);
  assert.deepEqual(axesDuContrat(parent, contratsParNom, cones), {
    axes: ["marque", "theme"],
    croisements: [["marque", "theme"]],
    manquantes: [],
  });

  const seul = { name: "Seul", tokens: { fill: "{theme.texte}" }, samples: { text: "{marque.primaire}" } };
  assert.deepEqual(axesDuContrat(seul, new Map(), cones), { axes: ["theme"], croisements: [], manquantes: [] });

  const ambigu = new Map([["Badge", [dependance, dependance]]]);
  assert.deepEqual(axesDuContrat(parent, ambigu, cones).manquantes, ["Badge"]);
  assert.deepEqual(axesDuContrat(parent, new Map(), cones).manquantes, ["Badge"]);

  const boucle = { name: "Boucle", composes: [{ component: "Boucle" }], tokens: { fill: "{theme.texte}" } };
  assert.deepEqual(axesDuContrat(boucle, new Map([["Boucle", boucle]]), cones).axes, ["theme"]);
});

test("contextesDeVerification rend au plus 1 + A + C contextes", () => {
  const theme = { nom: "theme", modes: ["light", "dark"], defaut: "light" };
  const marque = { nom: "marque", modes: ["m1", "m2"], defaut: "m1" };
  const unique = { nom: "unique", modes: ["seul"], defaut: "seul" };
  assert.deepEqual(contextesDeVerification([theme, marque, unique], [["marque", "theme"], ["theme", "absent"]]), [
    {},
    { theme: "dark" },
    { marque: "m2" },
    { marque: "m2", theme: "dark" },
  ]);
  assert.deepEqual(contextesDeVerification([], []), [{}]);
});

test("un cycle que deux modes du même axe réalisent chacun à moitié n'est pas actif", () => {
  const document = documentAvec({ theme: THEME }, {
    theme: { x: feuille("theme", { light: "{theme.y}", dark: 2 }), y: feuille("theme", { light: 1, dark: "{theme.x}" }) },
  });
  assert.deepEqual(cyclesActifs(document, axesDeTokens(document).axes), { cycles: [], interrompue: false });
});

test("un cycle dans un seul mode, par une feuille sans axe ou sur elle-même est actif", () => {
  const memeMode = documentAvec({ theme: THEME }, {
    theme: { x: feuille("theme", { light: 1, dark: "{theme.y}" }), y: feuille("theme", { light: 2, dark: "{theme.x}" }) },
  });
  assert.deepEqual(cyclesActifs(memeMode, axesDeTokens(memeMode).axes).cycles, [["theme.x", "theme.y", "theme.x"]]);

  const parUneFeuilleSansAxe = documentAvec({ theme: THEME }, {
    libre: { x: alias("{theme.y}") },
    theme: { y: feuille("theme", { light: "{libre.x}", dark: 2 }) },
  });
  assert.deepEqual(
    cyclesActifs(parUneFeuilleSansAxe, axesDeTokens(parUneFeuilleSansAxe).axes).cycles,
    [["libre.x", "theme.y", "libre.x"]],
  );

  const surElleMeme = documentAvec(undefined, { libre: { x: alias("{libre.x}") } });
  assert.deepEqual(cyclesActifs(surElleMeme, []).cycles, [["libre.x", "libre.x"]]);
});

test("un cycle de vingt mille feuilles se trouve sans épuiser la pile d'appels", () => {
  const taille = 20_000;
  const groupe = {};
  for (let rang = 0; rang < taille; rang += 1) groupe[`t${rang}`] = alias(`{groupe.t${(rang + 1) % taille}}`);
  const { cycles, interrompue } = cyclesActifs(documentAvec(undefined, { groupe }), []);
  assert.equal(interrompue, false);
  assert.equal(cycles.length, 1);
  assert.equal(cycles[0].length, taille + 1);

  // Une chaîne longue qui ne se referme pas n'a aucun cycle.
  delete groupe[`t${taille - 1}`];
  assert.deepEqual(cyclesActifs(documentAvec(undefined, { groupe }), []), { cycles: [], interrompue: false });
});

/** Une collection `color` étendue par `marque-b`, que `sous-marque` étend à son tour. */
const COLLECTION_ETENDUE = { ...THEME, extensions: { "marque-b": { parent: "base" }, "sous-marque": { parent: "marque-b" } } };

test("l'axe d'extension suit son parent, avec base pour défaut et les feuilles surchargées", () => {
  const document = documentAvec({ color: COLLECTION_ETENDUE }, {
    color: {
      f1: feuille("color", { light: 1, dark: 2 }, { "marque-b": { dark: 3 } }),
      f2: feuille("color", { light: 4, dark: 5 }),
    },
    composant: { fond: alias("{color.f1}"), texte: alias("{color.f2}") },
  });
  const { axes } = axesDeTokens(document);
  assert.deepEqual(contextesDesAxes(document, axes).map(({ nom, modes, defaut, feuilles, parent }) => ({ nom, modes, defaut, feuilles, parent })), [
    { nom: "color", modes: ["light", "dark"], defaut: "light", feuilles: ["color.f1", "color.f2"], parent: undefined },
    { nom: "color-extensions", modes: ["base", "marque-b", "sous-marque"], defaut: "base", feuilles: ["color.f1"], parent: "color" },
  ]);
  const cones = conesDesAxes(document, axes);
  assert.deepEqual([...cones.get("composant.fond")], ["color", "color-extensions"]);
  assert.deepEqual([...cones.get("composant.texte")], ["color"]);
});

test("un cycle qui passe par une surcharge est actif dans le contexte qui la réalise, et pas ailleurs", () => {
  const actif = documentAvec({ color: COLLECTION_ETENDUE }, {
    color: {
      f1: feuille("color", { light: 1, dark: 2 }, { "marque-b": { dark: "{color.f2}" } }),
      f2: feuille("color", { light: 3, dark: "{color.f1}" }),
    },
  });
  const { cycles } = cyclesActifs(actif, axesDeTokens(actif).axes);
  assert.deepEqual(cycles, [["color.f1", "color.f1@marque-b", "color.f2", "color.f1"]]);

  const jamais = documentAvec({ color: COLLECTION_ETENDUE }, {
    color: {
      f1: feuille("color", { light: 1, dark: 2 }, { "marque-b": { dark: "{color.f2}" } }),
      f2: feuille("color", { light: 3, dark: 4 }, { "sous-marque": { light: "{color.f1}" } }),
    },
  });
  assert.deepEqual(cyclesActifs(jamais, axesDeTokens(jamais).axes), { cycles: [], interrompue: false });
});

test("un token nommé comme l'intermédiaire d'une surcharge ne crée aucun cycle", () => {
  const document = documentAvec({ theme: { ...THEME, extensions: { brand: { parent: "base" } } } }, {
    theme: { x: feuille("theme", { light: 1, dark: 1 }, { brand: { dark: 2 } }), "x@base": alias("{theme.x}") },
  });
  const { etat, axes } = axesDeTokens(document);
  assert.equal(etat, "complet");
  assert.deepEqual(cyclesActifs(document, axes), { cycles: [], interrompue: false });
});

/** Un axe à `n` modes où chaque feuille cite toutes les autres, une par mode : un graphe complet. */
function grapheComplet(taille) {
  const modes = Array.from({ length: taille }, (_, rang) => `m${rang}`);
  const groupe = {};
  for (let rang = 0; rang < taille; rang += 1) {
    groupe[`t${rang}`] = feuille("axe", Object.fromEntries(modes.map((mode, cible) => (
      [mode, cible === rang ? rang : `{groupe.t${cible}}`]
    ))));
  }
  return documentAvec({ axe: { modes, default: "m0" } }, { groupe });
}

test("au-delà de la borne, l'énumération des cycles s'arrête et le dit", () => {
  // Sept sommets donnent 2 365 cycles élémentaires, huit en donnent 16 064.
  const sousLaBorne = grapheComplet(7);
  assert.deepEqual(cyclesActifs(sousLaBorne, axesDeTokens(sousLaBorne).axes), { cycles: [], interrompue: false });

  const auDela = grapheComplet(8);
  assert.equal(BORNE_DES_CYCLES, 10_000);
  assert.equal(cyclesActifs(auDela, axesDeTokens(auDela).axes).interrompue, true);
});

test("axesDuContrat compte les dépendances posées dans les pièces d'un contrat 15.0, à toute profondeur", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    marque: { primaire: feuille("marque", { m1: 1, m2: 2 }) },
    theme: { texte: feuille("theme", { light: 1, dark: 2 }) },
  });
  const cones = conesDesAxes(document, axesDeTokens(document).axes);
  const dependance = (nom, composes, tokens) => contrat15({ name: nom, composes, tokens });
  const hote = (pieces, composes) => contrat15({ name: "Hote", composes, pieces });
  const pieceQuiPose = (...noms) =>
    entree(".Volet", "2:0", { view: "p" }, [], { composes: noms.map((component) => ({ component, figmaLayer: component })) });

  const badge = dependance("Badge", undefined, { fill: "{theme.texte}" });
  const direct = hote({ Volet: pieceQuiPose("Badge") });
  assert.deepEqual(axesDuContrat(direct, new Map([["Badge", badge]]), cones).axes, ["theme"]);

  const relais = dependance("Relais", undefined, undefined);
  relais.pieces = { Fond: pieceQuiPose("Icone") };
  const icone = dependance("Icone", undefined, { fill: "{marque.primaire}" });
  const profond = hote({ Volet: pieceQuiPose("Relais") });
  const resultat = axesDuContrat(profond, new Map([["Relais", relais], ["Icone", icone]]), cones);
  assert.deepEqual(resultat.axes, ["marque"]);

  const absente = axesDuContrat(direct, new Map(), cones);
  assert.deepEqual(absente.manquantes, ["Badge"]);

  const double = hote({ Volet: pieceQuiPose("Badge") }, [{ component: "Badge", figmaLayer: "Badge" }]);
  const unique = axesDuContrat(double, new Map([["Badge", badge]]), cones);
  assert.deepEqual(unique, { axes: ["theme"], croisements: [], manquantes: [] });

  const quatorze = { ...direct, meta: { ...direct.meta, contractVersion: "14.0" } };
  assert.deepEqual(axesDuContrat(quatorze, new Map([["Badge", badge]]), cones).axes, []);
});

test("axesDuContrat garde sa sortie sur un contrat 14.0 du corpus", () => {
  const document = documentAvec({ theme: THEME }, { theme: { fond: feuille("theme", { light: 1, dark: 2 }) } });
  const cones = conesDesAxes(document, axesDeTokens(document).axes);
  const bouton = JSON.parse(readFileSync(new URL("../fixtures/contrats/14.0/Button.contract.json", import.meta.url), "utf8"));
  assert.deepEqual(axesDuContrat(bouton, new Map(), cones), { axes: [], croisements: [], manquantes: [] });
});

test("une entrée aliasOpacity ne sert qu'au mode qu'elle nomme ; sans mode, seule une collection à un mode la lit", () => {
  const sombre = { reference: "{p.bleu}", opacity: 0.3 };
  const feuilleComposee = (modes) => ({
    $type: "color",
    $value: "{p.vert}",
    $extensions: { ...(modes ? { "com.ucm.modes": modes } : {}), "com.ucm.aliasOpacity": { dark: sombre } },
  });
  assert.equal(entreeAliasOpacite(feuilleComposee(), "dark"), sombre);
  assert.equal(entreeAliasOpacite(feuilleComposee(), "light"), undefined);
  assert.equal(entreeAliasOpacite(feuilleComposee(), "__proto__"), undefined);
  assert.equal(entreeAliasOpacite(feuilleComposee(), undefined), sombre, "une collection à un mode lit son unique entrée");
  assert.equal(entreeAliasOpacite(feuilleComposee({ dark: "x" }), undefined), sombre);
  // Un axe écarté laisse plusieurs modes sans axe : l'entrée décrit « dark », `$value` est le mode par défaut.
  assert.equal(entreeAliasOpacite(feuilleComposee({ light: "a", dark: "b" }), undefined), undefined);
  assert.equal(entreeAliasOpacite({ $type: "color", $value: "x" }, "dark"), undefined);
  assert.equal(entreeAliasOpacite(undefined, undefined), undefined);
});
