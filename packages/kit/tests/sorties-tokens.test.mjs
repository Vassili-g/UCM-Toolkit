/**
 * Les valeurs finales de `tokens.json`, mode par mode : `tokensFinaux` suit chaque
 * référence jusqu'à sa valeur, ou refuse en nommant le token. Chaque document est
 * inventé.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { tokensFinaux } from "../src/lecteurs/sorties-tokens.mjs";

const THEME = { modes: ["clair", "sombre"], default: "clair" };
const MARQUE = { modes: ["m1", "m2"], default: "m1" };

const couleur = (composantes, alpha = 1) => ({ colorSpace: "srgb", components: composantes, alpha });
const px = (value) => ({ value, unit: "px" });

/** Une feuille à modes : `$value` est celle du premier mode, comme l'Exporter l'écrit. */
function feuilleDAxe(axe, type, modes, extras = {}) {
  return {
    $type: type,
    $value: Object.values(modes)[0],
    $extensions: { "com.ucm.axis": axe, "com.ucm.modes": modes, ...extras },
  };
}

function documentAvec(axes, groupes) {
  const racine = { "com.ucm.formatVersion": 3 };
  if (axes !== undefined) racine["com.ucm.axes"] = axes;
  return { $extensions: racine, ...groupes };
}

const entreesDe = (token) => [...token.valeurs];
const tokensDe = (resultat) => {
  assert.ok("tokens" in resultat, `refus inattendus : ${JSON.stringify(resultat.refus)}`);
  return resultat.tokens;
};
const refusDe = (resultat) => {
  assert.ok("refus" in resultat, "un résultat de valeurs était attendu : aucun refus");
  return resultat.refus;
};

test("une feuille sans axe ni référence sort seule, sous la clé null", () => {
  const document = documentAvec(undefined, {
    espace: { s: { $type: "dimension", $value: px(8) } },
  });
  const [token] = tokensDe(tokensFinaux(document));
  assert.deepEqual(token.chemin, ["espace", "s"]);
  assert.equal(token.type, "dimension");
  assert.equal(token.axe, null);
  assert.deepEqual(entreesDe(token), [[null, px(8)]]);
});

test("l'alias d'une feuille d'axe vers une feuille du même axe suit le mode", () => {
  const document = documentAvec({ theme: THEME }, {
    theme: {
      base: feuilleDAxe("theme", "color", { clair: couleur([1, 1, 1]), sombre: couleur([0, 0, 0]) }),
      surface: feuilleDAxe("theme", "color", { clair: "{theme.base}", sombre: "{theme.base}" }),
    },
  });
  const tokens = tokensDe(tokensFinaux(document));
  const surface = tokens.find((token) => token.chemin.join(".") === "theme.surface");
  assert.equal(surface.axe, "theme");
  assert.deepEqual(entreesDe(surface), [["clair", couleur([1, 1, 1])], ["sombre", couleur([0, 0, 0])]]);
});

test("une feuille sans axe qui cite une feuille d'axe hérite de l'axe", () => {
  const document = documentAvec({ theme: THEME }, {
    theme: { base: feuilleDAxe("theme", "color", { clair: couleur([1, 1, 1]), sombre: couleur([0, 0, 0]) }) },
    relais: { fond: { $type: "color", $value: "{theme.base}" } },
  });
  const relais = tokensDe(tokensFinaux(document)).find((token) => token.chemin[0] === "relais");
  assert.equal(relais.axe, "theme");
  assert.deepEqual(entreesDe(relais), [["clair", couleur([1, 1, 1])], ["sombre", couleur([0, 0, 0])]]);
});

test("une chaîne de trois alias aboutit à la valeur du mode", () => {
  const document = documentAvec({ theme: THEME }, {
    a: { $type: "number", $value: "{b.n}" },
    b: { n: { $type: "number", $value: "{c.n}" } },
    c: { n: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
  });
  const tokens = tokensDe(tokensFinaux(document));
  const a = tokens.find((token) => token.chemin[0] === "a");
  assert.equal(a.axe, "theme");
  assert.deepEqual(entreesDe(a), [["clair", 1], ["sombre", 2]]);
});

test("l'alias d'une feuille d'axe vers une collection sans mode donne la valeur de la cible dans chaque mode", () => {
  const document = documentAvec({ theme: THEME }, {
    palette: {
      bleu: { $type: "color", $value: couleur([0, 0, 1]) },
      rouge: { $type: "color", $value: couleur([1, 0, 0]) },
    },
    theme: { accent: feuilleDAxe("theme", "color", { clair: "{palette.bleu}", sombre: "{palette.rouge}" }) },
  });
  const accent = tokensDe(tokensFinaux(document)).find((token) => token.chemin[0] === "theme");
  assert.deepEqual(entreesDe(accent), [["clair", couleur([0, 0, 1])], ["sombre", couleur([1, 0, 0])]]);
  const bleu = tokensDe(tokensFinaux(document)).find((token) => token.chemin.join(".") === "palette.bleu");
  assert.equal(bleu.axe, null);
});

test("une typographie dont deux champs sont des références se résout champ par champ, par mode", () => {
  const document = documentAvec({ theme: THEME }, {
    police: { corps: { $type: "fontFamily", $value: "Famille" } },
    taille: { titre: feuilleDAxe("theme", "dimension", { clair: px(24), sombre: px(28) }) },
    styles: {
      typography: {
        titre: {
          $type: "typography",
          $value: { fontFamily: "{police.corps}", fontSize: "{taille.titre}", fontWeight: 600, lineHeight: 1.5, letterSpacing: px(0) },
        },
      },
    },
  });
  const titre = tokensDe(tokensFinaux(document)).find((token) => token.chemin[0] === "styles");
  assert.equal(titre.axe, "theme");
  const complet = (taille) => ({ fontFamily: "Famille", fontSize: taille, fontWeight: 600, lineHeight: 1.5, letterSpacing: px(0) });
  assert.deepEqual(entreesDe(titre), [["clair", complet(px(24))], ["sombre", complet(px(28))]]);
});

test("un style qui cite entièrement un autre style sort sa valeur finale, groupe styles compris", () => {
  const document = documentAvec(undefined, {
    styles: {
      typography: {
        base: { $type: "typography", $value: { fontFamily: "Famille", fontSize: px(16), fontWeight: 400, lineHeight: 1.4, letterSpacing: px(0) } },
        copie: { $type: "typography", $value: "{styles.typography.base}" },
      },
    },
  });
  const [, copie] = tokensDe(tokensFinaux(document));
  assert.deepEqual(copie.chemin, ["styles", "typography", "copie"]);
  assert.deepEqual(entreesDe(copie), [[null, { fontFamily: "Famille", fontSize: px(16), fontWeight: 400, lineHeight: 1.4, letterSpacing: px(0) }]]);
});

test("une couleur composée sort telle quelle et ses références ne comptent pas comme un second axe", () => {
  const claire = couleur([0, 0, 1], 0.5);
  const sombre = couleur([1, 0, 0], 0.25);
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { base: feuilleDAxe("theme", "color", { clair: couleur([0, 0, 1]), sombre: couleur([1, 0, 0]) }) },
    marque: { opacite: feuilleDAxe("marque", "number", { m1: 50, m2: 25 }) },
    voile: feuilleDAxe("theme", "color", { clair: claire, sombre }, {
      "com.ucm.aliasOpacity": {
        clair: { reference: "{theme.base}", opacity: 0.5, opacityReference: "{marque.opacite}" },
        sombre: { reference: "{theme.base}", opacity: 0.25, opacityReference: "{marque.opacite}" },
      },
    }),
  });
  const voile = tokensDe(tokensFinaux(document)).find((token) => token.chemin[0] === "voile");
  assert.equal(voile.axe, "theme");
  assert.deepEqual(entreesDe(voile), [["clair", claire], ["sombre", sombre]]);
});

test("reference-nulle : une $value à null, un mode à null et une cible absente, chacun nommé", () => {
  const document = documentAvec({ theme: THEME }, {
    vide: { $type: "number", $value: null },
    mode: { n: feuilleDAxe("theme", "number", { clair: 1, sombre: null }) },
    absente: { $type: "number", $value: "{nulle.part}" },
    ok: { $type: "number", $value: 3 },
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [
    ["vide", "reference-nulle"],
    ["mode.n", "reference-nulle"],
    ["absente", "reference-nulle"],
  ]);
  for (const { chemin, detail } of refus) {
    assert.match(detail, new RegExp(chemin.replace(".", "\\.")));
  }
  assert.match(refus[1].detail, /sombre/);
  assert.match(refus[2].detail, /nulle\.part/);
});

test("une référence vers une feuille dont la valeur est null refuse le token qui la cite", () => {
  const document = documentAvec(undefined, {
    source: { $type: "number", $value: null },
    cite: { $type: "number", $value: "{source}" },
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [
    ["source", "reference-nulle"],
    ["cite", "reference-nulle"],
  ]);
});

test("cycle : chaque feuille du cycle et chaque feuille qui y mène sont refusées", () => {
  const document = documentAvec(undefined, {
    jeu: {
      a: { $type: "number", $value: "{jeu.b}" },
      b: { $type: "number", $value: "{jeu.a}" },
      c: { $type: "number", $value: "{jeu.a}" },
      libre: { $type: "number", $value: 1 },
    },
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [
    ["jeu.a", "cycle"],
    ["jeu.b", "cycle"],
    ["jeu.c", "cycle"],
  ]);
  assert.match(refus[0].detail, /jeu\.a → jeu\.b → jeu\.a/);
});

test("un cycle que seul un mode réalise refuse les feuilles qui le portent et nomme ce mode", () => {
  const document = documentAvec({ theme: THEME }, {
    t: {
      a: feuilleDAxe("theme", "number", { clair: 1, sombre: "{t.b}" }),
      b: feuilleDAxe("theme", "number", { clair: 2, sombre: "{t.a}" }),
    },
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [["t.a", "cycle"], ["t.b", "cycle"]]);
  assert.match(refus[0].detail, /sombre/);
});

test("deux-axes : une chaîne qui atteint deux axes est refusée, la feuille de chaque axe reste lue", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { base: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
    marque: { base: feuilleDAxe("marque", "number", { m1: 10, m2: 20 }) },
    croise: { $type: "number", $value: "{theme.base}" },
    direct: feuilleDAxe("theme", "number", { clair: "{marque.base}", sombre: 5 }),
  });
  const resultat = tokensFinaux(document);
  const refus = refusDe(resultat);
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [["direct", "deux-axes"]]);
  assert.match(refus[0].detail, /theme/);
  assert.match(refus[0].detail, /marque/);

  const sansDirect = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { base: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
    marque: { base: feuilleDAxe("marque", "number", { m1: 10, m2: 20 }) },
    croise: { $type: "number", $value: "{theme.base}" },
  });
  assert.equal(tokensDe(tokensFinaux(sansDirect)).find((token) => token.chemin[0] === "croise").axe, "theme");
});

test("deux-axes : une feuille sans axe qui cite deux feuilles d'axes différents est refusée", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { base: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
    marque: { base: feuilleDAxe("marque", "number", { m1: 10, m2: 20 }) },
    somme: { $type: "typography", $value: { fontFamily: "F", fontSize: px(1), fontWeight: "{theme.base}", lineHeight: "{marque.base}", letterSpacing: px(0) } },
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [["somme", "deux-axes"]]);
});

test("collection-etendue : une feuille surchargée par une extension est refusée, et celle qui la cite aussi", () => {
  const axes = {
    theme: { ...THEME, extensions: { "marque-b": { parent: "base" } } },
  };
  const document = documentAvec(axes, {
    theme: {
      fond: feuilleDAxe("theme", "color", { clair: couleur([1, 1, 1]), sombre: couleur([0, 0, 0]) }, {
        "com.ucm.extensions": { "marque-b": { sombre: couleur([0.1, 0.1, 0.1]) } },
      }),
      texte: feuilleDAxe("theme", "color", { clair: couleur([0, 0, 0]), sombre: couleur([1, 1, 1]) }),
    },
    relais: { $type: "color", $value: "{theme.fond}" },
  });
  const resultat = tokensFinaux(document);
  const refus = refusDe(resultat);
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [
    ["theme.fond", "collection-etendue"],
    ["relais", "collection-etendue"],
  ]);
  assert.match(refus[0].detail, /marque-b/);
});

test("une extension déclarée que aucune feuille ne surcharge ne refuse rien", () => {
  const document = documentAvec({ theme: { ...THEME, extensions: { "marque-b": { parent: "base" } } } }, {
    theme: { texte: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
  });
  const [token] = tokensDe(tokensFinaux(document));
  assert.deepEqual(entreesDe(token), [["clair", 1], ["sombre", 2]]);
});

test("tous les refus du document sont rendus, dans l'ordre des tokens", () => {
  const document = documentAvec({ theme: THEME, marque: MARQUE }, {
    z: { $type: "number", $value: null },
    a: { $type: "number", $value: "{c}" },
    c: { $type: "number", $value: "{a}" },
    theme: { base: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
    marque: { base: feuilleDAxe("marque", "number", { m1: 10, m2: 20 }) },
    m: feuilleDAxe("theme", "number", { clair: "{marque.base}", sombre: 1 }),
  });
  const refus = refusDe(tokensFinaux(document));
  assert.deepEqual(refus.map(({ chemin, raison }) => [chemin, raison]), [
    ["z", "reference-nulle"],
    ["a", "cycle"],
    ["c", "cycle"],
    ["m", "deux-axes"],
  ]);
});

test("les tokens suivent l'ordre du document et les modes l'ordre de com.ucm.axes", () => {
  const document = documentAvec({ theme: { modes: ["sombre", "clair"], default: "clair" } }, {
    zebre: { $type: "number", $value: 1 },
    theme: {
      b: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }),
      a: feuilleDAxe("theme", "number", { sombre: 20, clair: 10 }),
    },
    alpha: { $type: "number", $value: 2 },
  });
  const tokens = tokensDe(tokensFinaux(document));
  assert.deepEqual(tokens.map((token) => token.chemin.join(".")), ["zebre", "theme.b", "theme.a", "alpha"]);
  assert.deepEqual([...tokens[1].valeurs.keys()], ["sombre", "clair"]);
  assert.deepEqual([...tokens[2].valeurs.keys()], ["sombre", "clair"]);
  assert.deepEqual(entreesDe(tokens[2]), [["sombre", 20], ["clair", 10]]);
});

test("un document sans feuille, ou qui n'est pas un objet, ne rend aucun token", () => {
  assert.deepEqual(tokensFinaux({}), { tokens: [] });
  assert.deepEqual(tokensFinaux(null), { tokens: [] });
  assert.deepEqual(tokensFinaux("tokens"), { tokens: [] });
});

test("la même entrée donne la même sortie, et le document n'est pas modifié", () => {
  const document = documentAvec({ theme: THEME }, {
    palette: { bleu: { $type: "color", $value: couleur([0, 0, 1]) } },
    theme: { accent: feuilleDAxe("theme", "color", { clair: "{palette.bleu}", sombre: "{palette.bleu}" }) },
    styles: { typography: { t: { $type: "typography", $value: { fontFamily: "F", fontSize: px(1), fontWeight: 400, lineHeight: 1, letterSpacing: px(0) } } } },
  });
  const avant = JSON.stringify(document);
  const premiere = tokensFinaux(document);
  const seconde = tokensFinaux(document);
  assert.equal(JSON.stringify(document), avant);
  assert.deepEqual(premiere, seconde);
  const [, accent] = tokensDe(premiere);
  accent.valeurs.get("clair").components[0] = 9;
  assert.deepEqual(document.palette.bleu.$value.components, [0, 0, 1]);
});

test("les refus disent le fait en une phrase entière, sans conséquence ni geste (lot 4.7)", () => {
  const phrases = (document) => refusDe(tokensFinaux(document)).map(({ raison, detail }) => [raison, detail]);

  assert.deepEqual(phrases(documentAvec(undefined, { vide: { $type: "number", $value: null } })), [
    ["reference-nulle", "« vide » aboutit à une valeur manquante."],
  ]);
  assert.deepEqual(phrases(documentAvec({ theme: THEME }, { mode: { n: feuilleDAxe("theme", "number", { clair: 1, sombre: null }) } })), [
    ["reference-nulle", "« mode.n » dans le mode « sombre » aboutit à une valeur manquante."],
  ]);
  assert.deepEqual(phrases(documentAvec(undefined, { absente: { $type: "number", $value: "{nulle.part}" } })), [
    ["reference-nulle", "« absente » utilise « nulle.part », qui est absente du fichier de tokens."],
  ]);
  assert.deepEqual(phrases(documentAvec(undefined, { a: { $type: "number", $value: "{b}" }, b: { $type: "number", $value: "{a}" } })), [
    ["cycle", "« a » mène à une boucle de liens : a → b → a."],
    ["cycle", "« b » mène à une boucle de liens : b → a → b."],
  ]);
  assert.deepEqual(phrases(documentAvec({ theme: THEME, marque: MARQUE }, {
    theme: { base: feuilleDAxe("theme", "number", { clair: 1, sombre: 2 }) },
    marque: { base: feuilleDAxe("marque", "number", { m1: 10, m2: 20 }) },
    direct: feuilleDAxe("theme", "number", { clair: "{marque.base}", sombre: 5 }),
  })), [
    ["deux-axes", "La valeur de « direct » dépend des modes de deux axes : « theme », « marque »."],
  ]);
  assert.deepEqual(phrases(documentAvec({ theme: { ...THEME, extensions: { "marque-b": { parent: "base" } } } }, {
    theme: {
      fond: feuilleDAxe("theme", "color", { clair: couleur([1, 1, 1]), sombre: couleur([0, 0, 0]) }, {
        "com.ucm.extensions": { "marque-b": { sombre: couleur([0.1, 0.1, 0.1]) } },
      }),
    },
    relais: { $type: "color", $value: "{theme.fond}" },
  })), [
    ["collection-etendue", "La valeur de « theme.fond » change selon l'extension « marque-b »."],
    ["collection-etendue", "« relais » utilise une variable dont la valeur change selon une extension de l'axe « theme »."],
  ]);
});

test("une référence sans valeur dans le mode du token nomme ce mode (lot 4.7)", () => {
  const document = documentAvec({ theme: THEME }, {
    cible: feuilleDAxe("theme", "number", { clair: 1 }),
    cite: feuilleDAxe("theme", "number", { clair: 2, sombre: "{cible}" }),
  });
  const refus = refusDe(tokensFinaux(document)).find(({ chemin }) => chemin === "cite");
  assert.equal(refus.detail, "« cite » dans le mode « sombre » utilise « cible », qui n'a pas de valeur dans ce mode.");
});
