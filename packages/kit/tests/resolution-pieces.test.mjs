/** Les occurrences se résolvent depuis les fabriques, sans sortie figée du moteur. */
import assert from "node:assert/strict";
import test from "node:test";
import * as lecteur from "../src/lecteurs/variant-views.mjs";
import * as validation from "../src/lecteurs/validation-contrat.mjs";
import { boite, contratDeBase15, contratImbrique15, contratRiche15, contratSigne15, variante } from "./banc/contrats-15.mjs";
import { CAS_CONFORMES } from "./banc/cas-conformes.mjs";

const ouvrir = (c, options = {}) => lecteur.resoudreVueDuVariant(c, c.variants[0], options).pieces[0].resolution;

test("la façade prête seulement les catalogues, les rôles et la version", () => {
  const c = contratRiche15();
  c.stateModel = { axis: "hote" };
  c.pieces.Segment.rendering = { keyRoles: { fills: { accent: "foreground" } } };
  const p = lecteur.contratDeLaPiece(c, "Segment");
  assert.deepEqual(p.meta, { contractVersion: "15.2" });
  assert.equal(p.rendering.roles, c.rendering.roles);
  assert.equal(p.rendering.keyRoles, c.pieces.Segment.rendering.keyRoles);
  assert.equal(lecteur.contratDeLaPiece(c, "Pastille").stateModel, undefined);
  assert.equal(lecteur.contratDeLaPiece(c, "inconnue"), undefined);
});

test("le renvoi complet sans tokens ne reprend aucune couleur du maître", () => {
  const c = contratRiche15();
  delete c.variants[0].pieces[0].tokens;
  assert.equal(ouvrir(c).donnee.tokens, undefined);
  assert.equal(ouvrir(c).pieces[0].resolution.donnee.variant, "3:1");
});

test("le booléen posé garde sa valeur même égale au défaut de l'hôte", () => {
  const c = contratDeBase15();
  c.props.visible.default = true;
  c.variants[0].pieces[0].values.visible = false;
  assert.equal(ouvrir(c).values.visible, false);
  assert.equal(ouvrir(c, { valeurs: { visible: true } }).values.visible, true);
});

for (const [id, couleur] of [["M-E01-bascule-sans-surcharge", "{c.0.s.hover}"], ["M-E01-bascule-surcharge-valeurs-differentes", "{o.0}"]]) {
  test(`${id} applique la convention sans comparer la valeur initiale d'arrivée`, () => {
    const c = CAS_CONFORMES.find((x) => x.id === id).contrat();
    const r = ouvrir(c, { occurrences: { "1:10": { etat: "hover" } } });
    assert.equal(r.nonResolu, undefined);
    assert.ok(Object.values(r.donnee.tokens).includes(couleur));
  });
}

test("l'axe exposé non réglé garde la variante citée", () => {
  const c = CAS_CONFORMES.find((x) => x.id === "M-E01-bascule-sans-surcharge").contrat();
  c.props.taille0.default = "l";
  assert.equal(ouvrir(c).donnee.variant, "2:1");
  assert.equal(ouvrir(c, { valeurs: { taille0: "l" } }).donnee.variant, "2:3");
});

test("la sélection par coordonnées refuse le doublon, l'identité explicite le désigne", () => {
  const c = contratRiche15();
  c.pieces.Segment.variants.push({ ...c.pieces.Segment.variants[1], nodeId: "2:9" });
  assert.equal(ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).nonResolu, "selection-non-unique");
  assert.equal(ouvrir(c, { occurrences: { "1:2": { nodeId: "2:9" } } }).donnee.variant, "2:9");
});

test("la boîte du slot remplace aussi les absences de la racine", () => {
  const c = contratRiche15();
  c.viewStructures.s.opacity = "{c.opacite}";
  c.viewStructures.s.rotation = "30deg";
  c.viewStructures.s.bounds = { minWidth: "{c.minimum}" };
  const r = ouvrir(c);
  assert.equal(r.vue.structure.opacity, undefined);
  assert.equal(r.vue.structure.rotation, undefined);
  assert.equal(r.vue.structure.bounds, undefined);
  assert.equal(r.vue.structure.sizing, undefined);
  assert.equal(r.vue.structure.layout, "flex-row");
});

test("les identifiants imbriqués gardent un seul I initial", () => {
  assert.equal(lecteur.joindreNodeIds("I3:152;3:429", "I1829:9613;8:4"), "I3:152;3:429;1829:9613;8:4");
});

test("le cycle est refusé avant l'ouverture de la pièce", () => {
  const c = contratImbrique15();
  c.viewStructures.q.children = [{ slot: "retour", piece: "Volet" }];
  c.variants[0].pieces[0].pieces[0].pieces = [{ slotPath: ["retour"], nodeId: "4:1", variant: "2:1", view: "p" }];
  assert.throws(() => lecteur.resoudreVueDuVariant(c, c.variants[0]), /cycle/);
});

test("un effacement reste vide après changement d'état", () => {
  const c = contratRiche15();
  delete c.variants[0].pieces[0].tokens;
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } });
  assert.equal(r.donnee.tokens, undefined);
});

test("un nom de clé différent sans peinture différente ne fige pas la couleur", () => {
  const c = contratRiche15();
  c.viewPaintPlacements.pose = { fills: { autre: [["cadre"]] }, strokes: { border: [["cadre"]] } };
  c.variantViews.pose = { ...c.variantViews.s, paintPlacements: "pose" };
  c.variants[0].pieces[0].view = "pose";
  c.variants[0].pieces[0].tokens = { autre: "{groupe.segment.fond}" };
  c.pieces.Segment.rendering = { keyRoles: { fills: { autre: "background" } } };
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } });
  assert.deepEqual(Object.values(r.donnee.tokens), ["{groupe.segment.fond.survol}"]);
});

test("deux frères homonymes traversés par un écart laissent toute l'occurrence non résolue", () => {
  const c = contratRiche15();
  c.viewStructures.s.children.push({ slot: "cadre-2", figmaLayer: "Cadre" });
  c.viewStructures.s.children[1].figmaLayer = "Cadre";
  c.variants[0].pieces[0].tokens.background = "{c.impose}";
  assert.equal(ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).nonResolu, "appariement-ambigu");
});

test("un calque absent de l'arrivée ne reçoit aucun écart", () => {
  const c = contratRiche15();
  c.viewStructures.arrivee = { ...c.viewStructures.s, children: [c.viewStructures.s.children[0]] };
  c.variantViews.arrivee = { structure: "arrivee" };
  c.pieces.Segment.variants[1].view = "arrivee";
  c.variants[0].pieces[0].tokens.background = "{c.impose}";
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } });
  assert.equal(r.nonResolu, undefined);
  assert.equal(r.donnee.tokens, undefined);
});

/** Un écart posé à gauche, une vue d'arrivée qui change la droite. */
function contratDuTransfert() {
  const c = contratRiche15();
  c.viewStructures.s.padding = { x: { left: "{c.a}", right: "{c.b}" } };
  c.viewStructures.pose = structuredClone(c.viewStructures.s);
  c.viewStructures.pose.padding.x.left = "{c.impose}";
  c.viewStructures.arrivee = structuredClone(c.viewStructures.s);
  c.viewStructures.arrivee.padding.x.right = "{c.arrivee}";
  c.variantViews.pose = { ...c.variantViews.s, structure: "pose" };
  c.variantViews.arrivee = { ...c.variantViews.s, structure: "arrivee" };
  c.variants[0].pieces[0].view = "pose";
  c.pieces.Segment.variants[1].view = "arrivee";
  return c;
}

test("le transfert d'un côté ne remplace pas le côté intact d'arrivée", () => {
  const c = contratDuTransfert();
  assert.deepEqual(ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).vue.structure.padding.x, { left: "{c.impose}", right: "{c.arrivee}" });
});

test("une source successive reprend le chemin de chaque propriétaire", () => {
  const c = contratImbrique15();
  c.props.voir = { type: "boolean", default: true, source: { slotPath: ["volet"], prop: "dedans" } };
  c.pieces.Volet.props.dedans = { type: "boolean", default: true, source: { slotPath: ["perle"], prop: "voir" } };
  c.pieces.Perle.props = { voir: { type: "boolean", default: true } };
  assert.equal(lecteur.resoudreSource(c, "voir").contrat.name, ".Perle");
  const r = ouvrir(c, { valeurs: { voir: false } });
  assert.equal(r.pieces[0].resolution.values.voir, false);
});

test("une source autonome indisponible reste non résolue", () => {
  const c = contratDeBase15();
  c.viewStructures.h.children.push({ slot: "autre", composes: "Autre" });
  c.props.choix = { type: "enum", source: { slotPath: ["autre"], component: "Autre", prop: "taille" } };
  assert.equal(lecteur.resoudreSource(c, "choix").nonResolu, "dependance-indisponible");
  const autonome = { props: { taille: { type: "enum", values: ["s", "l"] } } };
  assert.equal(lecteur.resoudreSource(c, "choix", { Autre: autonome }).contrat, autonome);
  assert.equal(lecteur.resoudreSource(c, "inconnue").nonResolu, "source-absente");
});

test("une boucle de sources est refusée sans valeur inventée", () => {
  const c = contratDeBase15();
  c.pieces.Volet.props.visible.source = { slotPath: ["boucle"], prop: "visible" };
  c.viewStructures.p.children.push({ slot: "boucle", piece: "Volet" });
  assert.equal(lecteur.resoudreSource(c, "visible").nonResolu, "cycle-de-sources");
});

test("une source vers un slot absent reste non résolue", () => {
  const contrat = contratDeBase15();
  contrat.props.visible.source.slotPath = ["absent"];
  const resultat = lecteur.resoudreSource(contrat, "visible");
  assert.equal(resultat.nonResolu, "source-absente");
  assert.equal(resultat.parcours.length, 1);
});

test("une boucle de propriétaires autonomes arrête la résolution des sources", () => {
  const a = contratDeBase15();
  const b = contratDeBase15();
  for (const [contrat, nom, cible] of [[a, "Alpha", "Beta"], [b, "Beta", "Alpha"]]) {
    contrat.name = nom;
    contrat.viewStructures.h.children = [{ slot: "autre", composes: cible }];
    contrat.props.visible.source = { slotPath: ["autre"], component: cible, prop: "visible" };
  }
  const resultat = lecteur.resoudreSource(a, "visible", { Alpha: a, Beta: b });
  assert.equal(resultat.nonResolu, "cycle-de-sources");
  assert.deepEqual(resultat.parcours.map((saut) => saut.contrat.name), ["Alpha", "Beta"]);
});

test("la profondeur compte l'hôte et les cadres sur le chemin déplié", () => {
  const c = contratDeBase15();
  let slot = c.viewStructures.h.children[0];
  for (let i = 0; i < 10; i++) slot = { slot: `cadre${i}`, children: [slot] };
  c.viewStructures.h.children = [slot];
  c.variants[0].pieces[0].slotPath = [...Array.from({ length: 10 }, (_, i) => `cadre${9 - i}`), "volet"];
  assert.throws(() => lecteur.resoudreVueDuVariant(c, c.variants[0]), /12/);
  assert.throws(() => lecteur.resoudreOccurrence(c, "Volet", c.variants[0].pieces[0]), /12/);
  delete c.viewStructures.p.children;
  assert.doesNotThrow(() => lecteur.resoudreVueDuVariant(c, c.variants[0]));
});

test("la liaison déplacée joint le suffixe et la chaîne de l'occurrence", () => {
  const c = contratDeBase15();
  c.propertyBindingDefinitions = { b: { prop: "visible", target: "visible", figmaPath: ["Texte"], nodeSuffix: ";8:4" } };
  c.pieces.Volet.variants[0].bindings = [{ definition: "b", nodeId: "I2:1;3:2" }];
  assert.equal(ouvrir(c).bindings[0].nodeId, "I1:2;2:1;3:2;8:4");
});

test("les bascules imbriquées gardent la pose d'arrivée sauf l'axe imposé différent", () => {
  for (const impose of [false, true]) {
    const c = contratRiche15();
    c.viewStructures.q0 = { layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" } };
    c.variantViews.q0 = { structure: "q0", paintPlacements: "q0" };
    c.viewPaintPlacements.q0 = { fills: { background: [[]] } };
    c.pieces.Pastille.structure.variantAxes = ["format"];
    c.pieces.Pastille.variants = [0, 1, 2].map((i) => ({ nodeId: `3:${i}`, values: { format: `t${i}` }, view: "q0", tokens: { background: `{c.t${i}}` } }));
    c.pieces.Segment.variants[0].pieces[0] = { slotPath: ["pastille"], nodeId: "2:3", variant: "3:0", view: "q0", tokens: { background: "{c.t0}" } };
    c.pieces.Segment.variants[1].pieces[0] = { slotPath: ["pastille"], nodeId: "2:4", variant: "3:1", view: "q0", tokens: { background: "{c.t1}" } };
    c.variants[0].pieces[0].pieces[0] = { slotPath: ["pastille"], nodeId: "I1:2;2:3", variant: impose ? "3:2" : "3:0", view: "q0", tokens: { background: impose ? "{c.t2}" : "{c.t0}" } };
    const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).pieces[0].resolution;
    assert.deepEqual(Object.values(r.donnee.tokens), [impose ? "{c.t2}" : "{c.t1}"]);
    assert.equal(r.donnee.nodeId, "I1:2;2:4");
  }
});

test("le fond d'une peinture à la racine de la pièce vient du plus long préfixe déplié", () => {
  const c = contratRiche15();
  c.viewPaintPlacements.h = { fills: { background: [[]] } };
  c.variantViews.h.paintPlacements = "h";
  c.variants[0].tokens = { background: "{c.fond}" };
  c.viewPaintPlacements.s.fills = { foreground: [[]] };
  c.variants[0].pieces[0].tokens = { foreground: "{c.texte}" };
  const r = lecteur.resoudreVueDuVariant(c, c.variants[0]);
  const peinture = r.peintures.find((x) => x.reference === "{c.texte}");
  assert.deepEqual(peinture.fond, { nature: "cle", cle: "0:background" });
});

test("une couleur de contour imposée conserve la largeur propre de l'arrivée", () => {
  const c = contratRiche15();
  c.variants[0].pieces[0].strokes.border.color = "{c.impose}";
  c.pieces.Segment.variants[1].strokes.border.width = "{c.arrivee}";
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } });
  assert.deepEqual(Object.values(r.donnee.strokes), [{ color: "{c.impose}", width: "{c.arrivee}" }]);
});

test("une source sans propriété terminale ne transmet aucune valeur inventée", () => {
  const c = contratDeBase15();
  c.props.visible.source.prop = "inconnue";
  const r = ouvrir(c, { valeurs: { visible: false } });
  assert.equal(r.values.inconnue, undefined);
});

test("un échange posé ou réglé atteint le calque lié sans prendre son défaut", () => {
  const c = contratDeBase15();
  c.pieces.Volet.props.motif = { type: "instance-swap", default: "Defaut" };
  c.props.motif = { type: "instance-swap", default: "Defaut", source: { slotPath: ["volet"], prop: "motif" } };
  c.viewStructures.p.children.push({ slot: "signe", figmaLayer: "Signe", composes: "Avant" });
  c.propertyBindingDefinitions = { e: { prop: "motif", target: "mainComponent", figmaPath: ["Signe"] } };
  c.pieces.Volet.variants[0].bindings = [{ definition: "e", nodeId: "2:8" }];
  c.variants[0].pieces[0].values.motif = "Pose";
  assert.equal(ouvrir(c).vue.structure.children[1].composes, "Pose");
  assert.equal(ouvrir(c, { valeurs: { motif: "Regle" } }).vue.structure.children[1].composes, "Regle");
});

test("une visibilité imposée par retrait du calque demeure à l'arrivée", () => {
  const c = contratRiche15();
  c.viewStructures.pose = structuredClone(c.viewStructures.s);
  c.viewStructures.pose.children = [c.viewStructures.pose.children[0]];
  c.variantViews.pose = { ...c.variantViews.s, structure: "pose" };
  c.variants[0].pieces[0].view = "pose";
  delete c.variants[0].pieces[0].tokens;
  delete c.variants[0].pieces[0].strokes;
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } });
  assert.deepEqual(r.vue.structure.children.map((s) => s.slot), ["pastille"]);
});

test("l'appariement ambigu garde la pose complète et laisse chaque bascule non résolue", () => {
  const c = contratRiche15();
  c.viewStructures.s.children.push({ slot: "cadre-2", figmaLayer: "Cadre" });
  c.viewStructures.s.children[1].figmaLayer = "Cadre";
  c.variants[0].pieces[0].tokens.background = "{c.impose}";
  const pose = ouvrir(c);
  assert.equal(pose.nonResolu, undefined);
  assert.equal(pose.donnee.variant, "2:1");
  assert.deepEqual(pose.donnee.tokens, { background: "{c.impose}" });
  assert.equal(ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).nonResolu, "appariement-ambigu");
  assert.equal(ouvrir(c, { occurrences: { "1:2": { nodeId: "2:2" } } }).nonResolu, "appariement-ambigu");
});

test("le fond ne prend pas une peinture sous un slot piloté par false", () => {
  const c = contratRiche15();
  c.pieces.Segment.props.visible = { type: "boolean", default: false };
  c.viewStructures.s.children[1].visibilityProp = "visible";
  c.variants[0].pieces[0].values.visible = false;
  const r = lecteur.resoudreVueDuVariant(c, c.variants[0]);
  assert.equal(r.peintures.some((p) => p.reference === "{groupe.segment.fond}"), false);
});

test("le défaut propre de l'hôte 14.0 reste lisible sans devenir un réglage exposé", () => {
  const c = contratDeBase15();
  c.meta.contractVersion = "14.0";
  c.props.propre = { type: "boolean", default: false };
  c.viewStructures.h.children.push({ slot: "local", visibilityProp: "propre" });
  const r = lecteur.resoudreVueDuVariant(c, c.variants[0]);
  assert.equal(r.values.propre, false);
  assert.equal(r.pieces[0].resolution.values.visible, true);
});

test("deux pièces homonymes sans écart ne créent pas d'ambiguïté par leurs seuls identifiants", () => {
  const c = contratRiche15();
  c.viewStructures.s.children[0].figmaLayer = ".Pastille";
  c.viewStructures.s.children.push({ slot: "pastille-2", figmaLayer: ".Pastille", piece: "Pastille" });
  for (const v of c.pieces.Segment.variants) v.pieces.push({ slotPath: ["pastille-2"], nodeId: `${v.nodeId};9:1`, variant: "3:1", view: "q" });
  c.variants[0].pieces[0].pieces.push({ slotPath: ["pastille-2"], nodeId: "I1:2;9:1", variant: "3:1", view: "q" });
  c.variants[0].pieces[1].pieces.push({ slotPath: ["pastille-2"], nodeId: "I1:3;9:1", variant: "3:1", view: "q" });
  assert.equal(ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).nonResolu, undefined);
});

test("le renvoi intérieur d'arrivée garde ses champs complets sans écart imposé", () => {
  const c = contratRiche15();
  c.variantViews.q = { structure: "q", paintPlacements: "q" };
  c.viewPaintPlacements.q = { fills: { background: [[]] } };
  c.pieces.Pastille.variants[0].tokens = { background: "{c.base}" };
  c.pieces.Segment.variants[0].pieces[0].tokens = { background: "{c.base}" };
  c.variants[0].pieces[0].pieces[0].tokens = { background: "{c.impose}" };
  c.viewStructures.qarrivee = { ...c.viewStructures.q, padding: { x: "{c.arrivee}" } };
  c.variantViews.qarrivee = { ...c.variantViews.q, structure: "qarrivee" };
  c.pieces.Segment.variants[1].pieces[0].view = "qarrivee";
  c.pieces.Segment.variants[1].pieces[0].tokens = { background: "{c.base}" };
  const r = ouvrir(c, { occurrences: { "1:2": { etat: "hover" } } }).pieces[0].resolution;
  assert.deepEqual(Object.values(r.donnee.tokens), ["{c.impose}"]);
  assert.deepEqual(r.vue.structure.padding, { x: "{c.arrivee}" });
});

test("une liaison propre de l'hôte atteint un calque intérieur sans recopier son API", () => {
  const c = contratDeBase15();
  c.props.montrer = { type: "boolean", default: false };
  c.viewStructures.h.children[0].figmaLayer = "Volet";
  c.viewStructures.p.children[0].figmaLayer = "Texte";
  c.propertyBindingDefinitions = { h: { prop: "montrer", target: "visible", figmaPath: ["Volet", "Texte"] } };
  c.variants[0].bindings = [{ definition: "h", nodeId: "I1:2;2:8" }];
  const r = ouvrir(c);
  assert.deepEqual(r.visibilites, [{ slotPath: ["texte"], valeur: false }]);
  assert.equal(r.values.montrer, undefined);
});

test("le défaut d'un échange propre de l'hôte ne remplace pas l'icône que le variant dessine", () => {
  const c = contratDeBase15();
  c.meta.contractVersion = "14.0";
  c.props.motif = { type: "instance-swap", default: "Defaut" };
  c.viewStructures.h.children.push({ slot: "signe", figmaLayer: "Signe", composes: "Avant" });
  c.propertyBindingDefinitions = { e: { prop: "motif", target: "mainComponent", figmaPath: ["Signe"] } };
  c.variants[0].bindings = [{ definition: "e", nodeId: "1:9" }];
  const signe = (r) => r.vue.structure.children.find((s) => s.slot === "signe");
  assert.equal(signe(lecteur.resoudreVueDuVariant(c, c.variants[0])).composes, "Avant");
  assert.equal(signe(lecteur.resoudreVueDuVariant(c, c.variants[0], { valeurs: { motif: "Regle" } })).composes, "Regle");
});

test("une source dont le slot n'existe que dans une partie des variantes se résout (exposition partielle, perte L6)", () => {
  const c = contratDeBase15();
  // La structure de référence est celle du variant qui ne pose pas la pièce : le slot ne vit que dans la vue de 1:1.
  c.viewStructures.h0 = boite();
  c.variantViews.h0 = { structure: "h0" };
  c.structure = { view: "h0" };
  c.variants.push(variante("1:9", undefined, "h0"));
  assert.equal(lecteur.slotAuChemin(lecteur.projectionDeReference(c), ["volet"]), undefined);
  assert.equal(lecteur.resoudreSource(c, "visible").contrat.name, ".Volet");
  assert.equal(ouvrir(c, { valeurs: { visible: false } }).values.visible, false, "la valeur du code atteint la pièce");
});

test("une source vers une dépendance posée dans une partie des variantes de la pièce se résout", () => {
  const c = CAS_CONFORMES.find((x) => x.id === "codex-Q-dependance-exposee").contrat();
  c.viewStructures.p0 = boite();
  c.variantViews.p0 = { structure: "p0" };
  c.pieces.Coque.structure.view = "p0";
  c.pieces.Coque.variants.push(variante("2:9", undefined, "p0"));
  const signe = contratSigne15();
  assert.equal(lecteur.resoudreSource(c, "motif").nonResolu, "dependance-indisponible");
  assert.equal(lecteur.resoudreSource(c, "motif", { Signe: signe }).contrat, signe);
  assert.equal(lecteur.resoudreSource(c, "motif", { Signe: signe }).prop, "motif");
});

test("résoudre une occurrence avec un autre état laisse le contrat intact", () => {
  const c = contratDuTransfert();
  const avant = structuredClone(c);
  const r = lecteur.resoudreVueDuVariant(c, c.variants[0], { occurrences: { "1:2": { etat: "hover" } } }).pieces[0].resolution;
  assert.deepEqual(r.vue.structure.padding.x, { left: "{c.impose}", right: "{c.arrivee}" }, "témoin : la résolution transfère l'écart");
  assert.deepEqual(c.viewStructures.arrivee.padding.x, { left: "{c.a}", right: "{c.arrivee}" }, "la vue d'arrivée du contrat n'est pas modifiée");
  assert.deepEqual(c, avant, "le contrat entier reste intact");
});

test("le calcul des pertes d'état (validation et export du plugin) laisse le contrat intact", () => {
  const c = contratDuTransfert();
  const avant = structuredClone(c);
  validation.pertesDEtatAttendues(c);
  assert.deepEqual(c.viewStructures.arrivee, avant.viewStructures.arrivee);
});

test("l'occurrence voisine lit le même padding avant et après la résolution de la première", () => {
  const c = contratDuTransfert();
  // La seconde occurrence (1:3, vue « s ») passe à l'état hover : elle arrive sur la vue « arrivee » sans écart à transférer.
  const voisine = () => lecteur.resoudreVueDuVariant(c, c.variants[0], { occurrences: { "1:3": { etat: "hover" } } })
    .pieces[1].resolution.vue.structure.padding.x;
  const premiere = structuredClone(voisine());
  assert.deepEqual(premiere, { left: "{c.a}", right: "{c.arrivee}" }, "témoin");
  lecteur.resoudreVueDuVariant(c, c.variants[0], { occurrences: { "1:2": { etat: "hover" } } });
  assert.deepEqual(voisine(), premiere);
});
