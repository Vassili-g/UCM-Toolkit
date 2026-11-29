/** Fabrique de bascules pour éprouver le lecteur avant la publication du moteur 15.0. */
import { boite, contrat15, entree, renvoi, slotPiece, variante } from "./contrats-15.mjs";

const jeton = (nom) => `{components.laboratoire.${nom}}`;

export function contratDeBascule15({ couleurImposee, arriveeCommune = false, effacement = false, formatInterieur } = {}) {
  const enfants = [{ slot: "cadre", figmaLayer: "Cadre" }, { slot: "texte", figmaLayer: "Texte" }];
  if (formatInterieur !== undefined) enfants.push(slotPiece("perle", ".Perle", "Perle"));
  const feuille = (rang) => ({ fond: jeton(rang && !arriveeCommune ? "arrivee" : "depart"), cadre: jeton(rang ? "arrivee" : "depart"), texte: jeton("depart") });
  const interieur = (rang, nodeId) => renvoi(["perle"], nodeId, `perle-${rang}`, "perle", { tokens: { background: jeton(["depart", "arrivee", "troisieme"][rang]) } });
  const contours = effacement ? { border: { color: jeton("contour"), width: jeton("fin"), align: "inside" } } : undefined;
  const pose = feuille(0);
  if (couleurImposee !== undefined) pose.fond = jeton(couleurImposee);
  if (effacement) delete pose.fond;
  const renvoiInterieur = formatInterieur === undefined ? undefined : [interieur(formatInterieur === "impose" ? 2 : 0, "Ipose;interieur-0")];
  return contrat15({
    viewStructures: { h: boite([slotPiece("cellule", ".Cellule", "Cellule")]), p: boite(enfants), perle: boite() },
    variantViews: { h: { structure: "h" }, p: { structure: "p", paintPlacements: "p" }, perle: { structure: "perle", paintPlacements: "perle" } },
    viewPaintPlacements: { p: { fills: { fond: [[]], cadre: [["cadre"]], texte: [["texte"]] }, ...(contours ? { strokes: { border: [[]] } } : {}) }, perle: { fills: { background: [[]] } } },
    variants: [variante("v", undefined, "h", { pieces: [renvoi(["cellule"], "pose", "cellule-0", "p", { tokens: pose, ...(renvoiInterieur ? { pieces: renvoiInterieur } : {}) })] })],
    pieces: {
      Cellule: entree(".Cellule", "cellule", { view: "p", variantAxes: ["state"] }, [0, 1].map((rang) => variante(`cellule-${rang}`, { state: rang ? "hover" : "default" }, "p", {
        tokens: feuille(rang), ...(contours ? { strokes: contours } : {}),
        ...(formatInterieur !== undefined ? { pieces: [interieur(rang, `interieur-${rang}`)] } : {}),
      })), { props: { state: { type: "enum", values: ["default", "hover"] } }, stateModel: { axis: "state", states: { default: {}, hover: { selector: ":hover" } }, precedence: ["hover", "default"] }, rendering: { keyRoles: { fills: { fond: "background", cadre: "background", texte: "foreground" } } } }),
      ...(formatInterieur === undefined ? {} : { Perle: entree(".Perle", "perle", { view: "perle", variantAxes: ["format"] }, [0, 1, 2].map((rang) => variante(`perle-${rang}`, { format: `t${rang}` }, "perle", { tokens: { background: jeton(["depart", "arrivee", "troisieme"][rang]) } }))) }),
    },
  });
}
