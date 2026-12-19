/**
 * La validation d'un contrat 15.0 : forme, analyse du texte, échantillons de
 * pièces, graphe et sources (FORME-CONTRAT-15, §2.13, points 1 à 16, et §2.10, que
 * la table de 1.11 rattache au point 3).
 *
 * Les contrats viennent du banc, sans fixture commitée. Le point 7 d'une source vers
 * une dépendance se juge au graphe des contrats, qui seul voit plusieurs contrats :
 * les mutations de `MUTATIONS_DU_GRAPHE` passent par `refusDuGrapheDesContrats`, les
 * autres, points 9 et 12 compris, par `refusDesPieces`.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { valideurDeSchema } from "../src/lecteurs/schema-contrat.mjs";
import * as validation from "../src/lecteurs/validation-contrat.mjs";
import * as graphe from "../src/lecteurs/validation-graphe-contrats.mjs";
import { CAS_CONFORMES } from "./banc/cas-conformes.mjs";
import { BASES_15, boite, contrat15, contratSigne15, slotPiece } from "./banc/contrats-15.mjs";
import { MUTATIONS } from "./banc/mutations.mjs";

const { champsInvalidesDuContrat } = validation;

test("les racines sans auto layout de l'hôte et des pièces sont valides en 15.0", () => {
  const contrat = BASES_15.riche();
  for (const structure of Object.values(contrat.viewStructures)) delete structure.layout;
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  for (const structure of Object.values(contrat.viewStructures)) structure.layout = "inconnu";
  assert.ok(champsInvalidesDuContrat(contrat).some((champ) => champ.endsWith(".layout")));
});

test("le nom facultatif d'une valeur préférée est une chaîne", () => {
  for (const type of ["instance-swap", "slot"]) {
    const contrat = BASES_15.base();
    const valeur = { type: "COMPONENT", key: "cle-signe", name: "Signe" };
    contrat.props.contenu = { type, preferredValues: [valeur] };
    assert.deepEqual(champsInvalidesDuContrat(contrat), []);
    for (const name of [null, 424242, false, []]) {
      valeur.name = name;
      assert.ok(champsInvalidesDuContrat(contrat).includes("props.contenu.preferredValues"));
    }
    delete valeur.name;
    assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  }
});

test("la prop disabled dérivée de l'axe d'états d'une pièce ne demande pas de valeur posée", () => {
  const contrat = BASES_15.riche();
  const piece = contrat.pieces.Segment;
  piece.props.disabled = { type: "boolean", default: false };
  piece.props.state.values.push("Disabled");
  piece.stateModel.states.Disabled = { selector: "[disabled]" };
  piece.stateModel.precedence.unshift("Disabled");
  piece.variants.push({ ...structuredClone(piece.variants[0]), nodeId: "2:9", values: { state: "Disabled" } });
  delete contrat.meta.diagnostics;
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  const sansAxe = BASES_15.base();
  sansAxe.pieces.Volet.props.disabled = { type: "boolean", default: false };
  assert.ok(validation.refusDesPieces(sansAxe).some((r) => r.point === 6));
});

test("les enfants mal formés d'une pièce sont refusés sans exception", () => {
  for (const valeur of [424242, [null], [424242]]) {
    const contrat = BASES_15.riche();
    contrat.viewStructures.s.children = valeur;
    assert.notDeepEqual(champsInvalidesDuContrat(contrat), []);
    assert.doesNotThrow(() => validation.refusDesPieces(contrat));
  }
});
const refusDuContrat = (contrat) => validation.refusDesPieces?.(contrat) ?? [];
const refusDuTexte = (texte) => validation.clesRepeteesDuTexte?.(texte) ?? [];

/** Le graphe des contrats : l'hôte, avec ses dépendances autonomes quand la mutation en donne. */
const refusDuGraphe = (contrat, dependances = []) => graphe.refusDuGrapheDesContrats?.([
  { chemin: "hote.json", contrat },
  ...dependances.map((dependance) => ({ chemin: `${dependance.name}.json`, contrat: dependance })),
]) ?? { refus: [], incomplets: [] };

/** Les mutations que le graphe juge : les sources vers une dépendance. */
const MUTATIONS_DU_GRAPHE = new Set([
  "source-prop-publique-absente",
  "source-dependance-type-faux",
]);

const POINTS_DU_LOT = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);

const refusees = MUTATIONS.filter((m) => m.autorite === "kit" && POINTS_DU_LOT.has(m.verdict.refus));
const admises = MUTATIONS.filter((m) => m.verdict.admis);

test("le lot joue 63 mutations refusées et 2 admises", () => {
  assert.equal(refusees.length, 63);
  assert.equal(refusees.filter((m) => MUTATIONS_DU_GRAPHE.has(m.id)).length, MUTATIONS_DU_GRAPHE.size);
  assert.equal(admises.length, 2);
  for (const point of POINTS_DU_LOT) {
    const comptees = refusees.filter((m) => m.verdict.refus === point).length;
    if (![11, 16].includes(point)) assert.ok(comptees > 0, `aucune mutation du point ${point}`);
  }
});

function contratMute(mutation) {
  const contrat = mutation.base();
  mutation.muter(contrat);
  return contrat;
}

for (const mutation of refusees.filter((m) => !m.muterTexte && !MUTATIONS_DU_GRAPHE.has(m.id))) {
  test(`mutation ${mutation.id} : refusée au point ${mutation.verdict.refus}`, () => {
    const contrat = contratMute(mutation);
    const points = refusDuContrat(contrat).map((refus) => refus.point);
    assert.ok(points.includes(mutation.verdict.refus), `points rendus : ${JSON.stringify(points)}`);
    assert.ok(champsInvalidesDuContrat(contrat).length > 0, "le contrat n'est pas refusé");
  });
}

for (const mutation of refusees.filter((m) => MUTATIONS_DU_GRAPHE.has(m.id))) {
  test(`mutation ${mutation.id} : refusée au point ${mutation.verdict.refus}, au graphe`, () => {
    const contrat = contratMute(mutation);
    const points = refusDuGraphe(contrat, mutation.dependances?.()).refus.map((refus) => refus.point);
    assert.ok(points.includes(mutation.verdict.refus), `points rendus : ${JSON.stringify(points)}`);
    const erreurs = graphe.validerGrapheDesContrats([
      { chemin: "hote.json", contrat },
      ...(mutation.dependances?.() ?? []).map((dependance) => ({ chemin: `${dependance.name}.json`, contrat: dependance })),
    ]);
    assert.ok(erreurs.get("hote.json").length > 0, "le graphe ne dit rien du refus");
  });
}

for (const mutation of refusees.filter((m) => m.muterTexte)) {
  test(`mutation ${mutation.id} : refusée au point ${mutation.verdict.refus}, dans le texte`, () => {
    const texte = mutation.muterTexte(JSON.stringify(mutation.base()));
    const points = refusDuTexte(texte).map((refus) => refus.point);
    assert.deepEqual(points, [13]);
    assert.doesNotThrow(() => JSON.parse(texte), "le texte reste décodable : le doublon a disparu après JSON.parse");
    assert.ok(
      !refusDuContrat(JSON.parse(texte)).some((refus) => refus.point === 13),
      "la validation de l'objet ne voit plus le doublon",
    );
  });
}

for (const mutation of admises) {
  test(`mutation ${mutation.id} : admise`, () => {
    const contrat = contratMute(mutation);
    assert.deepEqual(refusDuContrat(contrat), []);
    assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  });
}

const BASES = [
  ...Object.entries(BASES_15).map(([nom, fabrique]) => [`base ${nom}`, fabrique]),
  ...CAS_CONFORMES.filter((cas) => cas.attendu === "accepte").map((cas) => [`cas ${cas.id}`, cas.contrat]),
];

for (const [nom, fabrique] of BASES) {
  test(`${nom} : accepté`, () => {
    const contrat = fabrique();
    assert.deepEqual(refusDuContrat(contrat), []);
    assert.deepEqual(champsInvalidesDuContrat(contrat), []);
    assert.deepEqual(refusDuGraphe(contrat).refus, []);
  });
}

test("le cas refusé de ce lot l'est au point que le banc donne", () => {
  const cas = CAS_CONFORMES.find((c) => c.id === "E09-deux-item-suffixe");
  assert.ok(refusDuContrat(cas.contrat()).some((refus) => refus.point === cas.point));
});

test("un contrat 15.0 sans pièce est accepté", () => {
  assert.deepEqual(champsInvalidesDuContrat(contrat15({
    viewStructures: { h: { layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" } } },
    variantViews: { h: { structure: "h" } },
    variants: [{ nodeId: "1:1", view: "h" }],
  })), []);
});

test("structure.sizes à la racine ou dans une pièce est refusé au point 11", () => {
  const racine = BASES_15.base();
  racine.structure.sizes = { small: { gap: "{layout.gap}" } };
  assert.ok(refusDuContrat(racine).some((refus) => refus.point === 11 && refus.chemin === "structure.sizes"));
  const piece = BASES_15.base();
  piece.pieces.Volet.structure.sizes = { small: { gap: "{layout.gap}" } };
  assert.ok(refusDuContrat(piece).some((refus) => refus.point === 11 && refus.chemin === "pieces.Volet.structure.sizes"));
});

test("deux props d'un même propriétaire de même source sont refusées au point 16", () => {
  const hote = BASES_15.base();
  hote.props.autre = structuredClone(hote.props.visible);
  assert.ok(refusDuContrat(hote).some((refus) => refus.point === 16 && refus.chemin === "props.autre"));

  const piece = BASES_15.imbrique();
  piece.pieces.Volet.props.x = { type: "boolean", source: { slotPath: ["perle"], prop: "p" } };
  piece.pieces.Volet.props.y = { type: "boolean", source: { slotPath: ["perle"], prop: "p" } };
  assert.ok(refusDuContrat(piece).some((refus) => refus.point === 16 && refus.chemin === "pieces.Volet.props.y"));
});

test("deux props de sources différentes ne sont pas refusées au point 16", () => {
  const contrat = BASES_15.riche();
  assert.equal(refusDuContrat(contrat).filter((refus) => refus.point === 16).length, 0);
});

test("une sélection non unique sans perte qui la nomme est refusée au point 14, avec elle acceptée", () => {
  const cas = CAS_CONFORMES.find((c) => c.id === "codex-Q-variante-absente");
  const avec = cas.contrat();
  assert.deepEqual(refusDuContrat(avec), []);
  const sans = cas.contrat();
  sans.meta.diagnostics[0].contractPath = "variants[0].pieces[0].pieces[0]";
  assert.ok(refusDuContrat(sans).some((refus) => refus.point === 14));
  const autreCode = cas.contrat();
  autreCode.meta.diagnostics[0].code = "UCM_PORTABLE_PROJECTION_WARNING";
  assert.ok(refusDuContrat(autreCode).some((refus) => refus.point === 14), "le code de la perte, non son message, la reconnaît");
  const autreMessage = cas.contrat();
  autreMessage.meta.diagnostics[0].message = "La valeur medium ne désigne aucune variante.";
  assert.deepEqual(refusDuContrat(autreMessage), [], "réécrire le message ne change rien");
});

test("un renvoi imbriqué est jugé comme un renvoi de l'hôte", () => {
  const contrat = BASES_15.imbrique();
  contrat.variants[0].pieces[0].pieces[0].view = "absente";
  assert.ok(refusDuContrat(contrat).some((refus) => (
    refus.point === 4 && refus.chemin === "variants[0].pieces[0].pieces[0].view"
  )));
});

test("une perte regroupée dont le chemin désigne une pièce compte les variantes de cette pièce", () => {
  const contrat = BASES_15.riche();
  assert.deepEqual(refusDuContrat(contrat), []);
  contrat.meta.diagnostics[0].message = contrat.meta.diagnostics[0].message.replace("Dans 2 variantes.", "Dans 1 variantes.");
  assert.ok(refusDuContrat(contrat).some((refus) => refus.point === 15));
});

test("une clé répétée est lue à toute profondeur, sous son écriture décodée", () => {
  assert.deepEqual(refusDuTexte('{"a":1,"b":{"c":[{"d":1,"d":2}]}}'), [{ point: 13, chemin: "b.c[0].d" }]);
  assert.deepEqual(refusDuTexte('{"a":1,"\\u0061":2}'), [{ point: 13, chemin: "a" }]);
  assert.deepEqual(refusDuTexte('{"a":{"x":1},"b":{"x":1},"c":["a","a"]}'), []);
  assert.deepEqual(refusDuTexte('{"a":"x\\"y","b":"a"}'), []);
  assert.deepEqual(refusDuTexte(""), []);
  assert.deepEqual(refusDuTexte('{"a":1,"a":'), [{ point: 13, chemin: "a" }], "un texte tronqué garde les doublons déjà lus");
});

test("le corpus 14.0 reste accepté, et ses champs de la forme 15.0 ne changent pas sa validation", () => {
  for (const nom of ["Alert", "Button"]) {
    const contrat = JSON.parse(readFileSync(new URL(`../fixtures/contrats/14.0/${nom}.contract.json`, import.meta.url), "utf8"));
    assert.deepEqual(champsInvalidesDuContrat(contrat), [], nom);
    assert.deepEqual(refusDuContrat(contrat), [], nom);
  }
  // Avant ce lot, ces ajouts donnaient une liste vide : la 14.0 ne lit aucun champ de pièce.
  const contrat = JSON.parse(readFileSync(new URL("../fixtures/contrats/14.0/Button.contract.json", import.meta.url), "utf8"));
  contrat.pieces = { Autre: { name: ".Autre", nodeId: "1:1", variants: [], structure: { view: "x" } } };
  const arbre = contrat.viewStructures[contrat.structure.view];
  arbre.children = [...arbre.children, { slot: "zz", piece: "Autre", layout: "flex-row", children: [{ slot: "a" }] }];
  contrat.variants[0].pieces = [{ slotPath: ["zz"] }];
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  assert.deepEqual(refusDuContrat(contrat), []);
});

const refus3 = (contrat) => refusDuContrat(contrat).filter((refus) => refus.point === 3);

test("un cycle dans une variante de pièce non posée est refusé au point 9", () => {
  const contrat = BASES_15.base();
  contrat.viewStructures.boucle = boite([slotPiece("boucle", undefined, "Volet")]);
  contrat.variantViews.boucle = { structure: "boucle" };
  contrat.pieces.Volet.variants.push({
    nodeId: "2:9", figmaName: "Boucle", view: "boucle",
    pieces: [{ slotPath: ["boucle"], nodeId: "2:10", variant: "2:9", view: "p", values: { visible: true } }],
  });
  assert.deepEqual(refusDuContrat(contrat).filter((refus) => refus.point !== 9), []);
  assert.ok(refusDuContrat(contrat).some((refus) => refus.point === 9));
  assert.ok(champsInvalidesDuContrat(contrat).length > 0);
});

test("une pièce sans props et son renvoi sans values sont acceptés", () => {
  const contrat = BASES_15.base();
  delete contrat.props;
  delete contrat.pieces.Volet.props;
  delete contrat.viewStructures.p.children;
  delete contrat.variants[0].pieces[0].values;
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  assert.deepEqual(refusDuContrat(contrat), []);
});

test("une pièce à 90 variantes garde ses 89 variantes non posées", () => {
  const contrat = BASES_15.base();
  for (let index = 2; index <= 90; index++) {
    contrat.pieces.Volet.variants.push({ nodeId: `2:${index}`, figmaName: `Variante ${index}`, view: "p" });
  }
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  assert.deepEqual(refusDuContrat(contrat), []);
});

test("les sources sur trois niveaux et les clés homonymes de pièces restent acceptées", () => {
  for (const id of ["M-A01-exposition-trois-niveaux", "codex-Q-source-deux-niveaux"]) {
    const contrat = CAS_CONFORMES.find((cas) => cas.id === id).contrat();
    assert.deepEqual(champsInvalidesDuContrat(contrat), [], id);
    assert.deepEqual(refusDuContrat(contrat), [], id);
  }
});

test("un refus d'échantillon de pièce porte le chemin du JSON de l'écart refusé", () => {
  const contrat = BASES_15.echantillon();
  contrat.samples.s.pieces[0].slotPath = ["inconnu"];
  assert.deepEqual(refus3(contrat).map((refus) => refus.chemin), ["samples.s.pieces[0].slotPath"]);
  const imbrique = BASES_15.echantillon();
  imbrique.samples.s.pieces[0].pieces = [{ slotPath: ["perle"], text: [{ slotPath: [], value: "x" }] }];
  assert.deepEqual(refus3(imbrique).map((refus) => refus.chemin), ["samples.s.pieces[0].pieces[0].slotPath"]);
});

test("un échantillon cité par une variante de pièce s'adresse aux renvois de cette variante", () => {
  const contrat = BASES_15.imbrique();
  contrat.samples = { t: { pieces: [{ slotPath: ["perle"], text: [{ slotPath: [], value: "x" }] }] } };
  contrat.pieces.Volet.variants[0].sample = "t";
  assert.deepEqual(refus3(contrat), []);
  contrat.samples.t.pieces[0].slotPath = ["inconnu"];
  assert.ok(refus3(contrat).some((refus) => refus.chemin === "samples.t.pieces[0].slotPath"));
});

test("un échantillon partagé est refusé si une variante qui le cite n'a pas le renvoi", () => {
  const contrat = BASES_15.echantillon();
  contrat.viewStructures.h0 = { layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" } };
  contrat.variantViews.h0 = { structure: "h0" };
  contrat.variants.push({ nodeId: "1:9", view: "h0", sample: "s", figmaName: "Hublot" });
  assert.ok(refus3(contrat).some((refus) => refus.chemin === "samples.s.pieces[0].slotPath"));
});

test("un texte de propriété exposé à un autre slot que celui de l'occurrence est admis", () => {
  const contrat = BASES_15.echantillon();
  contrat.viewStructures.h.children.push({ slot: "volet-2", piece: "Volet" });
  contrat.variants[0].pieces.push({ slotPath: ["volet-2"], nodeId: "1:3", variant: "2:1", view: "p", values: { visible: true } });
  contrat.props.contenu = { type: "string", source: { slotPath: ["volet"], prop: "contenu" } };
  delete contrat.samples.s.pieces[0].args;
  contrat.samples.s.pieces.push({ slotPath: ["volet-2"], args: { contenu: "Autre" } });
  assert.deepEqual(refusDuContrat(contrat), []);
  contrat.samples.s.pieces = [{ slotPath: ["volet"], args: { contenu: "Autre" } }];
  assert.ok(refus3(contrat).some((refus) => refus.chemin === "samples.s.pieces[0].args.contenu"));
});

test("un texte de propriété qui ne désigne aucune propriété de la pièce est refusé au point 3", () => {
  const contrat = BASES_15.echantillon();
  contrat.samples.s.pieces[0].args = { absente: "x" };
  assert.ok(refus3(contrat).some((refus) => refus.chemin === "samples.s.pieces[0].args.absente"));
});

test("un échantillon de pièce n'est jamais jugé sur un contrat 14.0", () => {
  const contrat = JSON.parse(readFileSync(new URL("../fixtures/contrats/14.0/Button.contract.json", import.meta.url), "utf8"));
  const avant = champsInvalidesDuContrat(contrat);
  const cle = contrat.variants[0].sample;
  contrat.samples[cle].pieces = [{ slotPath: ["inconnu"], args: { x: true } }, { slotPath: ["inconnu"] }];
  assert.deepEqual(champsInvalidesDuContrat(contrat), avant);
  assert.deepEqual(refusDuContrat(contrat), []);
});

const pointsDuContrat = (contrat) => refusDuContrat(contrat).map((refus) => refus.point);
const documentsDe = (...contrats) => contrats.map((contrat) => ({ chemin: `${contrat.name}.json`, contrat }));

test("une boucle de sources entre deux contrats est refusée au point 7", () => {
  const contrats = [["Alpha", "Beta"], ["Beta", "Alpha"]].map(([name, component]) => contrat15({
    name,
    props: { visible: { type: "boolean", default: true, source: { slotPath: ["autre"], component, prop: "visible" } } },
    composes: [{ component, figmaLayer: component }],
    viewStructures: { h: boite([{ slot: "autre", figmaLayer: component, composes: component }]) },
    viewComposes: { h: [{ component, figmaLayer: component }] },
    variantViews: { h: { structure: "h", composes: "h" } },
    variants: [{ nodeId: "1:1", view: "h" }],
  }));
  for (const contrat of contrats) assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  const resultat = graphe.refusDuGrapheDesContrats(documentsDe(...contrats));
  assert.deepEqual(resultat.incomplets, []);
  assert.deepEqual(resultat.refus.map((refus) => [refus.point, refus.document, refus.chemin]), [
    [7, "Alpha.json", "props.visible.source"],
    [7, "Beta.json", "props.visible.source"],
  ]);
});

test("un cas refusé aux points 9 et 12 l'est sur le contrat seul", () => {
  const refuses = CAS_CONFORMES.filter((cas) => cas.attendu === "refus" && [9, 12].includes(cas.point));
  assert.deepEqual(refuses.map((cas) => cas.id), ["A05-boucle-indirecte"]);
  for (const cas of refuses) assert.ok(pointsDuContrat(cas.contrat()).includes(cas.point), cas.id);
});

test("un cycle de pièces se refuse sur A dans B dans A, et une pièce répétée n'en est pas un", () => {
  const cycle = CAS_CONFORMES.find((cas) => cas.id === "A05-boucle-indirecte").contrat();
  const refus = refusDuContrat(cycle);
  assert.ok(refus.some((r) => r.point === 9 && r.chemin === "variants[0]"), JSON.stringify(refus));
  assert.ok(champsInvalidesDuContrat(cycle).includes("variants[0]"), "la validation du contrat seul le refuse");
  assert.ok(!pointsDuContrat(BASES_15.imbrique()).includes(9), "une pièce dans une pièce n'est pas un cycle");
  assert.ok(!pointsDuContrat(BASES_15.riche()).includes(9), "deux occurrences de la même pièce ne sont pas un cycle");
});

/**
 * Une chaîne de `niveaux` slots au-dessus du slot de la pièce, dont la vue n'a plus de
 * slot : le slot de la pièce est au niveau `niveaux + 2` du chemin déplié, l'hôte
 * comptant pour 1 (FORME-CONTRAT-15, §2.12, étape 9).
 */
function contratEnChaine(niveaux) {
  const contrat = BASES_15.base();
  let slot = contrat.viewStructures.h.children[0];
  for (let i = 0; i < niveaux; i++) slot = { slot: `cadre${i}`, children: [slot] };
  contrat.viewStructures.h.children = [slot];
  const chemin = [...Array.from({ length: niveaux }, (_, i) => `cadre${niveaux - 1 - i}`), "volet"];
  contrat.variants[0].pieces[0].slotPath = chemin;
  contrat.props.visible.source.slotPath = structuredClone(chemin);
  delete contrat.viewStructures.p.children;
  return contrat;
}

test("une chaîne dépliée de 12 niveaux est admise, de 13 niveaux elle est refusée au point 9", () => {
  assert.deepEqual(refusDuContrat(contratEnChaine(10)), []);
  const refus = refusDuContrat(contratEnChaine(11));
  assert.deepEqual(refus.map((r) => r.point), [9]);
  assert.equal(refus[0].chemin, "variants[0]");
});

test("un identifiant imbriqué à deux I est refusé au point 12, avec son chemin", () => {
  const contrat = BASES_15.imbrique();
  contrat.variants[0].pieces[0].pieces[0].nodeId = "I1:2;I2:2";
  assert.deepEqual(refusDuContrat(contrat), [
    { point: 12, chemin: "variants[0].pieces[0].pieces[0].nodeId" },
  ]);
  contrat.variants[0].pieces[0].pieces[0].nodeId = "I1:2;2:2";
  assert.deepEqual(refusDuContrat(contrat), []);
});

test("la chaîne d'un renvoi à deux niveaux d'imbrication prolonge celle de son parent immédiat", () => {
  const contrat = CAS_CONFORMES.find((cas) => cas.id === "A05-boucle-indirecte").contrat();
  const profond = contrat.variants[0].pieces[0].pieces[0].pieces[0];
  assert.equal(profond.nodeId, "I1:2;3:2;2:2");
  assert.ok(!refusDuContrat(contrat).some((r) => r.point === 12));
  profond.nodeId = "I1:2;2:2";
  assert.ok(refusDuContrat(contrat).some((r) => r.point === 12 && r.chemin === "variants[0].pieces[0].pieces[0].pieces[0].nodeId"));
});

test("un renvoi direct d'une variante de pièce garde un identifiant sans chaîne", () => {
  const contrat = BASES_15.riche();
  assert.equal(contrat.pieces.Segment.variants[0].pieces[0].nodeId, "2:3");
  assert.deepEqual(refusDuContrat(contrat), []);
  delete contrat.pieces.Segment.variants[0].pieces[0].nodeId;
  assert.deepEqual(pointsDuContrat(contrat), [12]);
});

test("une source vers une dépendance se juge contre son contrat public", () => {
  const cas = CAS_CONFORMES.find((c) => c.id === "codex-Q-dependance-exposee");
  assert.deepEqual(refusDuGraphe(cas.contrat(), [contratSigne15()]), { refus: [], incomplets: [] });
  const sansMotif = contratSigne15();
  delete sansMotif.props.motif;
  assert.deepEqual(refusDuGraphe(cas.contrat(), [sansMotif]).refus.map((r) => [r.point, r.chemin]), [[7, "pieces.Coque.props.motif.source.prop"]]);
  const autresValeurs = contratSigne15();
  autresValeurs.props.motif.values = ["etoile"];
  assert.deepEqual(refusDuGraphe(cas.contrat(), [autresValeurs]).refus.map((r) => [r.point, r.chemin]), [[7, "pieces.Coque.props.motif.type"]]);
});

test("une source vers une dépendance absente du graphe rend un résultat incomplet, sans refus", () => {
  for (const id of ["source-prop-publique-absente", "source-dependance-type-faux"]) {
    const mutation = MUTATIONS.find((m) => m.id === id);
    const resultat = refusDuGraphe(contratMute(mutation));
    assert.deepEqual(resultat.refus, [], id);
    assert.deepEqual(resultat.incomplets.map((i) => [i.point, i.document, i.chemin]), [[7, "hote.json", "pieces.Coque.props.motif.source"]], id);
  }
  const ambigu = [contratSigne15(), { ...contratSigne15(), props: {} }];
  const cas = CAS_CONFORMES.find((c) => c.id === "codex-Q-dependance-exposee").contrat();
  const resultat = refusDuGraphe(cas, ambigu);
  assert.deepEqual(resultat.refus, [], "deux contrats du même nom ne forment pas un graphe sans ambiguïté");
  assert.equal(resultat.incomplets.length, 1);
});

test("le graphe prend l'union des composes de l'hôte et de ses pièces", () => {
  const aurore = CAS_CONFORMES.find((c) => c.id === "codex-Q-dependance-exposee").contrat();
  assert.deepEqual(aurore.composes ?? [], [], "l'hôte ne pose aucune dépendance lui-même");
  const absent = graphe.validerGrapheDesContrats(documentsDe(aurore));
  assert.ok(absent.get("Aurore.json").some((message) => message.includes("« Signe »") && /aucun contrat local/.test(message)));
  assert.deepEqual(graphe.validerGrapheDesContrats(documentsDe(aurore, contratSigne15())).get("Aurore.json"), []);

  const signe = contratSigne15();
  signe.composes = [{ component: "Aurore", figmaLayer: "Aurore" }];
  signe.viewStructures.h = boite([{ slot: "aurore", figmaLayer: "Aurore", composes: "Aurore" }]);
  signe.viewComposes = { c: [{ component: "Aurore", figmaLayer: "Aurore" }] };
  signe.variantViews.h = { structure: "h", composes: "c" };
  const erreurs = graphe.validerGrapheDesContrats(documentsDe(aurore, signe));
  for (const document of ["Aurore.json", "Signe.json"]) {
    assert.ok(erreurs.get(document).some((message) => /Cycle de composition/.test(message) && message.includes("Aurore → Signe")), document);
  }
});

test("un contrat 14.0 et le graphe des contrats 14.0 gardent leur sortie", () => {
  const lire = (nom) => JSON.parse(readFileSync(new URL(`../fixtures/contrats/14.0/${nom}.contract.json`, import.meta.url), "utf8"));
  const documents = documentsDe(lire("Alert"), lire("Button"));
  const erreurs = graphe.validerGrapheDesContrats(documents);
  assert.deepEqual([...erreurs.values()].flat(), []);
  assert.deepEqual(refusDuGraphe(documents[1].contrat, [documents[0].contrat]), { refus: [], incomplets: [] });

  // Les champs de la 15.0 ne se lisent pas sur une 14.0 : ni cycle, ni identifiant, ni source.
  const button = lire("Button");
  button.pieces = {
    Autre: { name: ".Autre", nodeId: "1:1", variants: [], composes: [{ component: "Absent", figmaLayer: "x" }], props: { p: { type: "boolean", source: { slotPath: ["x"], component: "Absent", prop: "p" } } } },
  };
  button.variants[0].pieces = [{ slotPath: ["zz"], nodeId: "", pieces: [{ slotPath: ["zz"], nodeId: "I9;I9" }] }];
  const apres = graphe.validerGrapheDesContrats(documentsDe(button, lire("Alert")));
  assert.deepEqual([...apres.values()].flat(), []);
  assert.deepEqual(refusDuGraphe(button, [lire("Alert")]), { refus: [], incomplets: [] });
  assert.deepEqual(refusDuContrat(button), []);
});

test("une source vers une dépendance se juge aussi quand son slot n'est posé que dans une partie des variantes", () => {
  const partiel = () => {
    const contrat = CAS_CONFORMES.find((c) => c.id === "codex-Q-dependance-exposee").contrat();
    contrat.viewStructures.p0 = boite();
    contrat.variantViews.p0 = { structure: "p0" };
    contrat.pieces.Coque.structure.view = "p0";
    contrat.pieces.Coque.variants.push({ nodeId: "2:9", view: "p0", figmaName: "Coque sans signe" });
    return contrat;
  };
  assert.deepEqual(refusDuGraphe(partiel(), [contratSigne15()]), { refus: [], incomplets: [] });
  const sansMotif = contratSigne15();
  delete sansMotif.props.motif;
  assert.deepEqual(refusDuGraphe(partiel(), [sansMotif]).refus.map((r) => [r.point, r.chemin]), [[7, "pieces.Coque.props.motif.source.prop"]]);
  assert.equal(refusDuGraphe(partiel()).incomplets.length, 1);
});

test("les pertes d’état attendues nomment leur code et leur chemin sans lire les diagnostics", () => {
  assert.equal(typeof validation.pertesDEtatAttendues, "function");
  for (const id of ["codex-Q-variante-absente", "A13c-appariement-ambigu"]) {
    const contrat = CAS_CONFORMES.find((cas) => cas.id === id).contrat();
    const attendues = contrat.meta.diagnostics
      .filter(({ code }) => code === "UCM_PIECE_SELECTION_NON_UNIQUE" || code === "UCM_PIECE_APPARIEMENT_AMBIGU")
      .map(({ code, contractPath }) => ({ code, chemin: contractPath }));
    assert.ok(attendues.length > 0, id);
    assert.deepEqual(validation.pertesDEtatAttendues(contrat), attendues, id);
    delete contrat.meta.diagnostics;
    assert.deepEqual(validation.pertesDEtatAttendues(contrat), attendues, id);
    assert.deepEqual(validation.refusDesPieces(contrat).filter(({ point }) => point === 14),
      [...new Set(attendues.map(({ chemin }) => chemin))].map((chemin) => ({ point: 14, chemin })));
    contrat.meta.diagnostics = attendues.map(({ code, chemin }) => ({ code, contractPath: chemin, severity: "warning", message: "Perte déclarée." }));
    assert.equal(validation.refusDesPieces(contrat).some(({ point }) => point === 14), false);
  }
});

test("les autres refus ne fabriquent aucune perte d’état et le contrat reste intact", () => {
  assert.equal(typeof validation.pertesDEtatAttendues, "function");
  const contrat = BASES_15.riche();
  contrat.variantViews.inutilisee = { structure: "absente" };
  const avant = structuredClone(contrat);
  assert.deepEqual(validation.pertesDEtatAttendues(contrat), []);
  assert.deepEqual(contrat, avant);
  for (const invalide of [undefined, null, {}, { pieces: null, variants: [null] }]) {
    assert.deepEqual(validation.pertesDEtatAttendues(invalide), []);
  }
});

test("15.1 : le compte des valeurs préférées omises est un entier strictement positif", () => {
  for (const type of ["instance-swap", "slot"]) {
    const contrat = BASES_15.base();
    contrat.props.contenu = { type, preferredValuesOmitted: 3144 };
    assert.deepEqual(champsInvalidesDuContrat(contrat), [], type);
    contrat.props.contenu = { type, preferredValues: [{ type: "COMPONENT", key: "cle-signe", name: "Signe" }], preferredValuesOmitted: 1 };
    assert.deepEqual(champsInvalidesDuContrat(contrat), [], type);
    for (const compte of [0, -1, 1.5, "2", null, false, [], Number.NaN]) {
      contrat.props.contenu = { type, preferredValuesOmitted: compte };
      assert.deepEqual(champsInvalidesDuContrat(contrat), ["props.contenu.preferredValuesOmitted"], `${type} ${JSON.stringify(compte)}`);
    }
  }
});

test("15.1 : le schéma accepte le compte omis et refuse un compte qui n'est pas un entier positif", () => {
  const valider = valideurDeSchema();
  for (const type of ["instance-swap", "slot"]) {
    const contrat = BASES_15.base();
    contrat.props.contenu = { type, preferredValuesOmitted: 5 };
    assert.equal(valider(contrat), true, JSON.stringify(valider.errors));
    contrat.props.contenu = { type, preferredValuesOmitted: "5" };
    assert.equal(valider(contrat), false, type);
  }
});

test("chaque axe de variante hors états a sa prop enum, chez l'hôte et dans une pièce (P22 13.1, critère 7)", () => {
  assert.deepEqual(champsInvalidesDuContrat(BASES_15.axes()), []);

  const sansProps = BASES_15.axes();
  delete sansProps.props;
  assert.ok(champsInvalidesDuContrat(sansProps).includes("props.size"));

  const autreType = BASES_15.axes();
  autreType.props.size = { type: "boolean" };
  assert.ok(champsInvalidesDuContrat(autreType).includes("props.size"));

  const pieceSansProp = BASES_15.axes();
  const [nom, piece] = Object.entries(pieceSansProp.pieces).find(([, p]) => p.structure?.variantAxes?.includes("position"));
  delete piece.props.position;
  assert.ok(
    champsInvalidesDuContrat(pieceSansProp).some((champ) => champ.includes(nom) && champ.endsWith("props.position")),
    JSON.stringify(champsInvalidesDuContrat(pieceSansProp)),
  );
});
