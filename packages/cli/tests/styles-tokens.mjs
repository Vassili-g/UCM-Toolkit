/** Fixture de styles inventés, avec deux axes utiles et un axe indépendant. */
const px = (value) => ({ value, unit: "px" });
const couleur = { colorSpace: "srgb", components: [0.2, 0.3, 0.4], alpha: 0.5 };
const feuille = ($type, $value) => ({ $type, $value });
const mode = (axe, $type, valeurs) => ({
  ...feuille($type, Object.values(valeurs)[0]),
  $extensions: { "com.ucm.axis": axe, "com.ucm.modes": valeurs },
});

export function stylesDeVersion4() {
  return {
    $extensions: {
      "com.ucm.formatVersion": 4,
      "com.ucm.axes": {
        lecture: { modes: ["compact", "large"], default: "compact" },
        identite: { modes: ["aurore", "brume"], default: "aurore" },
        mouvement: { modes: ["calme", "vif"], default: "calme" },
      },
    },
    mesures: { corps: mode("lecture", "dimension", { compact: px(16), large: px(20) }) },
    polices: { famille: mode("identite", "fontFamily", { aurore: "Liseron", brume: "Sureau" }) },
    vitesse: { duree: mode("mouvement", "number", { calme: 1, vif: 2 }) },
    encres: { douce: feuille("color", couleur) },
    styles: {
      typography: { prose: {
        ...feuille("typography", {
          fontFamily: "{polices.famille}", fontSize: "{mesures.corps}", fontWeight: 550,
          lineHeight: 1.5, letterSpacing: px(0.4),
        }),
        $extensions: { "com.ucm.figmaStyle": {
          textCase: "UPPER", textDecoration: "UNDERLINE", paragraphIndent: 12,
        } },
      } },
      shadow: { relief: feuille("shadow", [
        { color: "{encres.douce}", offsetX: px(1), offsetY: px(2), blur: px(3), spread: px(4), inset: false },
        { color: couleur, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0), inset: true },
      ]) },
      gradient: { horizon: {
        ...feuille("gradient", [{ color: "{encres.douce}", position: 0 }, { color: couleur, position: 1 }]),
        $extensions: { "com.ucm.figmaStyle": { gradientType: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]] } },
      } },
    },
  };
}
