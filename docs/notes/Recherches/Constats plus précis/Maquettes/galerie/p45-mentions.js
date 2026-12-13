"use strict";
(() => {
  // packages/kit/src/emplois/contraste.ts
  function decoder(encode) {
    return encode <= 0.04045 ? encode / 12.92 : ((encode + 0.055) / 1.055) ** 2.4;
  }
  function rgb8VersLineaire(couleur) {
    return [decoder(couleur[0] / 255), decoder(couleur[1] / 255), decoder(couleur[2] / 255)];
  }
  function luminanceLineaire(lineaire) {
    return 0.2126 * lineaire[0] + 0.7152 * lineaire[1] + 0.0722 * lineaire[2];
  }
  function luminanceRelative(couleur) {
    return luminanceLineaire(rgb8VersLineaire(couleur));
  }
  function rapportDeLuminances(ya, yb) {
    return (Math.max(ya, yb) + 0.05) / (Math.min(ya, yb) + 0.05);
  }
  function contraste(a, b) {
    return rapportDeLuminances(luminanceRelative(a), luminanceRelative(b));
  }

  // packages/kit/src/format/roles-de-rendu.ts
  var ROLES = {
    background: { nature: "peinture", cssProperties: ["background-color"] },
    foreground: { nature: "peinture", usageDeContraste: "texte", cssProperties: ["color", "fill"] },
    icon: { nature: "peinture", usageDeContraste: "texte", cssProperties: ["color", "fill"] },
    border: { nature: "contour", usageDeContraste: "nonTexte", cssProperties: ["box-shadow", "border-color", "border-width"] },
    ring: {
      nature: "contour",
      usageDeContraste: "nonTexte",
      cssProperties: ["outline-color", "outline-width"],
      fallback: "box-shadow"
    }
  };
  function roleDeRendu(identifiant) {
    return Object.prototype.hasOwnProperty.call(ROLES, identifiant) ? ROLES[identifiant] : null;
  }
  function identifiantsDeRoles() {
    return Object.keys(ROLES);
  }

  // packages/kit/src/referentiel/contraste.ts
  var SEUILS_PAR_USAGE = { texte: 4.5, nonTexte: 3 };
  var MINIMUMS_ADMIS = {
    texte: { min: SEUILS_PAR_USAGE.texte, max: 21 },
    nonTexte: { min: SEUILS_PAR_USAGE.nonTexte, max: 21 }
  };
  var SEUILS_PAR_ROLE = Object.fromEntries(
    identifiantsDeRoles().flatMap((identifiant) => {
      const usage = roleDeRendu(identifiant)?.usageDeContraste;
      return usage ? [[identifiant, SEUILS_PAR_USAGE[usage]]] : [];
    })
  );

  // packages/kit/src/referentiel/mentions.ts
  var segment = (genre, texte, role, signe) => signe === void 0 ? { genre, texte, role } : { genre, texte, role, signe };
  var COLLECTION_DU_THEME = "theme";
  var memeCollection = (a, b) => a.toLowerCase() === b.toLowerCase();
  function mentionDeMode(combinaison, options = {}) {
    const gardes = combinaison.filter((m) => m.modesDeLaCollection > 1 && m.changeLeResultat);
    if (gardes.length === 0) return null;
    const collections = gardes.map((m) => m.collection);
    const nommees = options.collectionsNommees;
    const segments = gardes.flatMap((m) => {
      const valeur = segment("valeur", m.mode, "mode");
      const ouvreParLaCollection = nommees !== void 0 && !memeCollection(m.collection, COLLECTION_DU_THEME) && !nommees.some((n) => memeCollection(n, m.collection));
      return ouvreParLaCollection ? [segment("collection", m.collection, "mode"), valeur] : [valeur];
    });
    return {
      sorte: "mode",
      role: "mode",
      segments: [{ ...segments[0], signe: "mode" }, ...segments.slice(1)],
      survol: gardes.length === 1 ? `Collection ${collections[0]}` : `Collections ${collections.join(", ")}`
    };
  }
  var SIGNES_DES_CHAMPS = {
    fill: "champ-fill",
    stroke: "champ-stroke",
    radius: "radius",
    height: "height",
    width: "width",
    padding: "padding",
    "padding-x": "padding-x",
    gap: "gap",
    opacity: "opacity",
    "couleur du texte": "usage-texte",
    "couleur de l\u2019ic\xF4ne": "usage-icone",
    effet: "usage-effet",
    "\xE9paisseur du stroke": "stroke-weight",
    "font size": "font-size"
  };
  var SIGNES_DES_SCOPES = {
    "Show in all": "scope",
    "All fills": SIGNES_DES_CHAMPS.fill,
    "Frame fill": SIGNES_DES_CHAMPS.fill,
    "Shape fill": SIGNES_DES_CHAMPS.fill,
    "Text fill": SIGNES_DES_CHAMPS["couleur du texte"],
    Stroke: SIGNES_DES_CHAMPS.stroke,
    Effects: SIGNES_DES_CHAMPS.effet,
    "Corner radius": SIGNES_DES_CHAMPS.radius,
    "Width and height": SIGNES_DES_CHAMPS.width,
    Gap: SIGNES_DES_CHAMPS.gap,
    "Stroke weight": SIGNES_DES_CHAMPS["\xE9paisseur du stroke"],
    Opacity: SIGNES_DES_CHAMPS.opacity,
    "Font size": SIGNES_DES_CHAMPS["font size"]
  };
  var SIGNES_DES_COLLECTIONS = {
    primitives: "couche-primitives",
    brands: "couche-layout",
    layout: "couche-layout",
    typography: "couche-layout",
    utility: "couche-layout",
    density: "couche-layout",
    theme: "couche-theme",
    components: "couche-components"
  };
  var signeDeLaCollection = (nom) => SIGNES_DES_COLLECTIONS[nom.toLowerCase()] ?? "couche-theme";
  function segmentDeChemin(chemin, role, signe, marques) {
    const parties = chemin.split("/").map((texte) => {
      const marque = ["retire", "retenu", "cause"].find((m) => marques[m] === texte);
      return marque === void 0 ? { texte } : { texte, marque };
    });
    return { ...segment("chemin", chemin, role, signe), parties };
  }
  function mentionDeVariable(collection, chemin, options = {}) {
    const marques = options.marque ?? {};
    const signe = signeDeLaCollection(collection);
    const segments = options.sansCollection ? [segmentDeChemin(chemin, "variable", signe, marques)] : [segment("collection", collection, "variable", signe), segmentDeChemin(chemin, "variable", void 0, marques)];
    return { sorte: "variable", role: "variable", segments };
  }
  function mentionDeCollection(nom) {
    return { sorte: "collection", role: "collection", segments: [segment("nom", nom, "collection", signeDeLaCollection(nom))] };
  }
  var FOND_DE_CARTE = "#2c2c2c";
  var PART_DU_CRAN_DANS_LE_FOND = 0.2;
  var RANG_DU_CRAN_500 = 5;
  var BLANC = "#ffffff";
  var rgb8DeHexa = (hexa) => [1, 3, 5].map((debut) => parseInt(hexa.slice(debut, debut + 2), 16));
  var hexaDeRgb8 = (couleur) => `#${couleur.map((canal) => canal.toString(16).padStart(2, "0")).join("")}`;
  function couleursDeLaPalette(rampe2) {
    if (rampe2 === void 0 || rampe2.length <= RANG_DU_CRAN_500) return void 0;
    const point2 = rampe2[RANG_DU_CRAN_500];
    const base = rgb8DeHexa(FOND_DE_CARTE);
    const cran2 = rgb8DeHexa(point2);
    const fond = hexaDeRgb8(base.map((canal, i) => Math.round(cran2[i] * PART_DU_CRAN_DANS_LE_FOND + canal * (1 - PART_DU_CRAN_DANS_LE_FOND))));
    const surLeFond = rgb8DeHexa(fond);
    const encre = [4, 3, 2, 1, 0].map((rang) => rampe2[rang]).find((c) => c !== void 0 && contraste(rgb8DeHexa(c), surLeFond) >= SEUILS_PAR_USAGE.texte) ?? BLANC;
    return { point: point2, fond, encre };
  }
  function mentionDePalette(nom, options = {}) {
    const segments = [segment("nom", nom, "palette"), ...options.intensite === void 0 ? [] : [segment("valeur", options.intensite, "palette")]];
    const couleurs = couleursDeLaPalette(options.rampe);
    return couleurs === void 0 ? { sorte: "palette", role: "palette", segments } : { sorte: "palette", role: "palette", segments, couleurs };
  }

  // packages/kit/dist/emplois/couleur.js
  var OPAQUE = 1 - 1e-9;

  // packages/kit/dist/emplois/dossiers.js
  var VARIABLES_DE_PALETTE = [
    "solid/default",
    "solid/hover",
    "solid/pressed",
    "solid/foreground",
    "surface/default",
    "surface/hover",
    "surface/pressed",
    "surface/subtle",
    "surface/foreground",
    "surface/border",
    "surface/divider",
    "page/foreground",
    "page/border",
    "page/divider",
    "ring"
  ];
  var VARIABLES_DU_NEUTRE = ["page/foreground-main", "page/foreground-subtle", "scale/0", "scale/1000"];
  var VARIABLES_GLOBALES = ["disabled/background", "disabled/foreground", "disabled/border"];
  var NIVEAUX_D_ELEVATION_DU_THEME = ["page", "raised"];
  var VARIABLES_DU_THEME = [
    ...VARIABLES_DE_PALETTE,
    ...VARIABLES_DU_NEUTRE,
    ...VARIABLES_GLOBALES,
    ...NIVEAUX_D_ELEVATION_DU_THEME.map((niveau) => `elevation/${niveau}`)
  ];
  var FOND = { peint: ["background"], portees: ["FRAME_FILL", "SHAPE_FILL"] };
  var TEXTE = { peint: ["foreground", "icon"], portees: ["TEXT_FILL", "SHAPE_FILL", "STROKE_COLOR"] };
  var FILET = { peint: ["border"], portees: ["STROKE_COLOR", "FRAME_FILL", "SHAPE_FILL"] };
  var CONTOUR = { peint: ["border"], portees: ["STROKE_COLOR"] };
  var ANNEAU = { peint: ["ring"], portees: ["STROKE_COLOR"] };
  var ECHELLE = { peint: [], portees: [] };
  var SUPPORT_DES_VARIABLES = {
    "solid/default": FOND,
    "solid/hover": FOND,
    "solid/pressed": FOND,
    "solid/foreground": TEXTE,
    "surface/default": FOND,
    "surface/hover": FOND,
    "surface/pressed": FOND,
    "surface/subtle": FOND,
    "surface/foreground": TEXTE,
    "surface/border": CONTOUR,
    "surface/divider": FILET,
    "page/foreground": TEXTE,
    "page/border": CONTOUR,
    "page/divider": FILET,
    "ring": ANNEAU,
    "page/foreground-main": TEXTE,
    "page/foreground-subtle": TEXTE,
    "scale/0": ECHELLE,
    "scale/1000": ECHELLE,
    "disabled/background": FOND,
    "disabled/foreground": TEXTE,
    "disabled/border": CONTOUR,
    "elevation/page": FOND,
    "elevation/raised": FOND
  };

  // packages/kit/dist/referentiel/vocabulaire.js
  var CRANS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  var BORNES_DES_CRANS_LIBRES = { nombre: [4, 13], pas: 50, premier: 50, dernier: 1050 };
  var NUMEROS_DE_PALETTE = Array.from({ length: (BORNES_DES_CRANS_LIBRES.dernier - BORNES_DES_CRANS_LIBRES.premier) / BORNES_DES_CRANS_LIBRES.pas + 1 }, (_, rang) => BORNES_DES_CRANS_LIBRES.premier + rang * BORNES_DES_CRANS_LIBRES.pas);
  var MODES = ["light", "dark"];
  var PROFILS = ["soft", "vivid"];
  var INTENSITE_UNIQUE = "unique";
  var SYNONYMES_COURANTS = [
    ["danger", "error", "negative", "critical"],
    ["warning", "attention", "notice", "caution"],
    ["success", "positive"],
    ["info", "information", "informative"],
    ["pressed", "active", "down"],
    ["foreground", "fg", "content"],
    ["background", "bg"],
    ["radius", "corner", "border-radius"],
    ["divider", "separator"],
    ["subtle", "muted"]
  ];
  var ABREVIATIONS = {
    bg: "background",
    fg: "foreground",
    btn: "button",
    txt: "text",
    img: "image"
  };
  var FORMES_D_UN_MEME_MOT = [
    ["action", "actions"],
    ["brand", "brands"],
    ["breadcrumb", "breadcrumbs"],
    ["breakpoint", "breakpoints"],
    ["center", "centered"],
    ["collapse", "collapsed"],
    ["color", "colors"],
    ["component", "components"],
    ["curve", "curves"],
    ["description", "descriptions"],
    ["disable", "disabled"],
    ["duration", "durations"],
    ["expand", "expanded"],
    ["height", "heights"],
    ["hover", "hovered"],
    ["icon", "icons"],
    ["keyframe", "keyframes"],
    ["layout", "layouts"],
    ["line", "lines"],
    ["mark", "marks"],
    ["press", "pressed"],
    ["shadow", "shadows"],
    ["size", "sizes"],
    ["spacing", "spacings"],
    ["step", "steps"],
    ["style", "styles"],
    ["subhead", "subheading"],
    ["tab", "tabs"],
    ["transition", "transitions"],
    ["width", "widths"],
    ["colors", "colours"],
    ["gray", "grey"]
  ];
  var MOTS_DISTINCTS = [
    ["brand", "branded"],
    ["close", "closed"],
    ["fill", "filled"],
    ["outline", "outlined"],
    ["select", "selected"],
    ["stack", "stacked"],
    ["support", "supporting"],
    ["track", "tracking"],
    ["back", "black"],
    ["base", "ease"],
    ["black", "block"],
    ["block", "clock"],
    ["blue", "blur"],
    ["bold", "gold"],
    ["bold", "hold"],
    ["bolder", "border"],
    ["brass", "grass"],
    ["bright", "right"],
    ["caption", "caution"],
    ["center", "enter"],
    ["chart", "chat"],
    ["code", "node"],
    ["contained", "container"],
    ["dark", "mark"],
    ["data", "date"],
    ["date", "rate"],
    ["done", "none"],
    ["done", "one"],
    ["done", "zone"],
    ["dot", "hot"],
    ["fab", "tab"],
    ["fade", "jade"],
    ["fill", "full"],
    ["fill", "pill"],
    ["four", "tour"],
    ["full", "null"],
    ["gold", "hold"],
    ["heading", "leading"],
    ["height", "weight"],
    ["hint", "mint"],
    ["hint", "tint"],
    ["inserted", "inverted"],
    ["large", "xlarge"],
    ["leading", "loading"],
    ["light", "right"],
    ["light", "tight"],
    ["lime", "line"],
    ["lime", "time"],
    ["line", "link"],
    ["line", "pine"],
    ["link", "mink"],
    ["link", "pink"],
    ["list", "mist"],
    ["main", "min"],
    ["mid", "min"],
    ["min", "mink"],
    ["min", "mint"],
    ["mink", "mint"],
    ["mink", "pink"],
    ["mint", "mist"],
    ["mint", "tint"],
    ["nav", "navy"],
    ["node", "none"],
    ["none", "one"],
    ["none", "zone"],
    ["one", "zone"],
    ["orange", "range"],
    ["page", "sage"],
    ["pine", "pink"],
    ["rail", "tail"],
    ["red", "ref"],
    ["right", "tight"],
    ["sand", "sans"],
    ["sds", "sys"],
    ["shade", "shape"],
    ["side", "size"],
    ["side", "slide"],
    ["side", "wide"],
    ["slate", "state"],
    ["slide", "slider"],
    ["small", "xsmall"],
    ["star", "start"],
    ["step", "stop"],
    ["stop", "top"],
    ["string", "strong"],
    ["subtle", "subtler"],
    ["swatch", "switch"],
    ["tab", "tag"],
    ["table", "tablet"],
    ["thick", "tick"],
    ["three", "tree"],
    ["tile", "time"],
    ["tile", "title"],
    ["tip", "top"],
    ["width", "with"],
    ["xlarge", "xxlarge"],
    ["xxl", "xxs"],
    ["xxl", "xxxl"],
    ["constant", "content"],
    ["selected", "selector"],
    ["subtitle", "subtle"],
    ["cap", "gap"],
    ["colon", "color"],
    ["focus", "locus"],
    ["fill", "film"],
    ["next", "text"],
    ["icon", "iron"],
    ["bold", "bolt"],
    ["mate", "mute"],
    ["tent", "tint"],
    ["tone", "zone"],
    ["base", "vase"],
    ["pace", "race"],
    ["sire", "size"],
    ["card", "cord"],
    ["nose", "rose"],
    ["mask", "task"],
    ["wide", "wine"],
    ["pill", "pull"]
  ];
  var ECHELLES_DE_TAILLES = [
    ["sm", "small"],
    ["md", "medium"],
    ["lg", "large"]
  ];
  var REGISTRE_CRANS = {
    id: "crans",
    extensible: false,
    termes: CRANS.map((cran2) => ({
      id: String(cran2),
      libelle: { fr: String(cran2), en: String(cran2) },
      definition: {
        fr: `Cran ${cran2} de la rampe de couleur.`,
        en: `Step ${cran2} of the color scale.`
      }
    }))
  };
  var REGISTRE_MODES = {
    id: "modes",
    extensible: true,
    termes: [
      { id: "light", libelle: { fr: "Light", en: "Light" }, definition: { fr: "Th\xE8me \xE0 fonds clairs.", en: "Theme with light backgrounds." } },
      { id: "dark", libelle: { fr: "Dark", en: "Dark" }, definition: { fr: "Th\xE8me \xE0 fonds sombres.", en: "Theme with dark backgrounds." } }
    ]
  };
  var REGISTRE_PROFILS = {
    id: "profils",
    extensible: false,
    termes: [
      { id: "soft", libelle: { fr: "Soft", en: "Soft" }, definition: { fr: "Profil de la rampe de faible intensit\xE9.", en: "Profile of the low intensity color scale." } },
      { id: "vivid", libelle: { fr: "Vivid", en: "Vivid" }, definition: { fr: "Profil de la rampe de forte intensit\xE9.", en: "Profile of the high intensity color scale." } }
    ]
  };
  var REGISTRE_INTENSITES = {
    id: "intensites",
    extensible: false,
    termes: [
      { id: INTENSITE_UNIQUE, libelle: { fr: "Unique", en: "Single" }, definition: { fr: "Une seule intensit\xE9, sans distinction Soft et Vivid.", en: "A single intensity without separate Soft and Vivid scales." } }
    ]
  };
  var REGISTRE_ETATS = {
    id: "etats",
    extensible: true,
    termes: [
      { id: "default", toleres: ["rest", "resting", "normal"], libelle: { fr: "Par d\xE9faut", en: "Default" }, definition: { fr: "\xC9tat sans interaction en cours.", en: "State without an ongoing interaction." } },
      { id: "hover", toleres: ["hovered"], libelle: { fr: "Survol", en: "Hover" }, definition: { fr: "\xC9tat sous le pointeur.", en: "State under the pointer." } },
      { id: "focus", toleres: ["focused"], libelle: { fr: "Focus", en: "Focus" }, definition: { fr: "\xC9tat avec le focus visible.", en: "State with visible focus." } },
      { id: "pressed", toleres: ["press"], libelle: { fr: "Press\xE9", en: "Pressed" }, definition: { fr: "\xC9tat pendant la pression.", en: "State while being pressed." } },
      { id: "disabled", toleres: ["disable"], libelle: { fr: "D\xE9sactiv\xE9", en: "Disabled" }, definition: { fr: "\xC9tat indisponible pour une interaction.", en: "State unavailable for interaction." } },
      { id: "selected", toleres: ["selected-true"], libelle: { fr: "S\xE9lectionn\xE9", en: "Selected" }, definition: { fr: "\xC9tat choisi dans un groupe d\u2019options.", en: "State chosen among a group of options." } },
      { id: "unselected", toleres: ["selected-false"], libelle: { fr: "Non s\xE9lectionn\xE9", en: "Unselected" }, definition: { fr: "\xC9tat de l\u2019option qu\u2019un groupe laisse non choisie, oppos\xE9 de `selected`.", en: "State of an option a group leaves unchosen, the opposite of `selected`." } }
    ]
  };
  var REGISTRE_AXES_ETAT = {
    id: "axes-etat",
    extensible: false,
    termes: [
      { id: "state", toleres: ["states", "etat", "\xE9tat"], libelle: { fr: "\xC9tat", en: "State" }, definition: { fr: "Axe qui d\xE9crit les \xE9tats du composant.", en: "Axis describing component states." } }
    ]
  };
  var STATE_AXIS_NAMES = REGISTRE_AXES_ETAT.termes.flatMap((terme) => {
    var _a2;
    return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
  });
  var TAILLES_RETENUES = [
    ["9xs", []],
    ["8xs", []],
    ["7xs", []],
    ["6xs", []],
    ["5xs", []],
    ["4xs", []],
    ["3xs", []],
    ["2xs", []],
    ["xs", ["tiny", "extra-small"]],
    ["sm", ["small"]],
    ["md", ["medium"], ["base"]],
    ["lg", ["large", "big"]],
    ["xl", ["huge", "extra-large"]],
    ["2xl", ["xxl"]],
    ["3xl", ["xxxl"]],
    ["4xl", []],
    ["5xl", []],
    ["6xl", []],
    ["7xl", []],
    ["8xl", []],
    ["9xl", []]
  ];
  var REGISTRE_TAILLES = {
    id: "tailles",
    extensible: true,
    termes: TAILLES_RETENUES.map(([taille, toleres, lus]) => {
      const echelle = ECHELLES_DE_TAILLES.find(([court]) => court === taille);
      return {
        id: taille,
        ...echelle ? { identifiantParCategorie: { groupes: echelle[1] } } : {},
        ...toleres.length ? { toleres } : {},
        ...(lus === null || lus === void 0 ? void 0 : lus.length) ? { lus } : {},
        libelle: { fr: taille, en: taille },
        definition: { fr: `Valeur de taille ${taille}.`, en: `Size value ${taille}.` }
      };
    })
  };
  var SIZE_VALUES = new Set(REGISTRE_TAILLES.termes.flatMap((terme) => {
    var _a2;
    return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
  }));
  var REGISTRE_STATUTS = {
    id: "statuts",
    extensible: true,
    termes: [
      { id: "success", toleres: ["positive"], libelle: { fr: "Succ\xE8s", en: "Success" }, definition: { fr: "R\xE9sultat r\xE9ussi.", en: "Successful outcome." } },
      { id: "warning", toleres: ["caution", "attention", "notice"], libelle: { fr: "Avertissement", en: "Warning" }, definition: { fr: "Situation qui demande une v\xE9rification.", en: "Situation requiring review." } },
      { id: "info", toleres: ["information", "informative"], libelle: { fr: "Information", en: "Information" }, definition: { fr: "Information sans erreur signal\xE9e.", en: "Information without a reported error." } },
      { id: "danger", toleres: ["error", "critical"], libelle: { fr: "Danger", en: "Danger" }, definition: { fr: "Erreur ou action destructive.", en: "Error or destructive action." } }
    ]
  };
  var REGISTRE_ROLES = {
    id: "roles",
    extensible: true,
    termes: [
      { id: "background", toleres: ["bg"], libelle: { fr: "Fond", en: "Background" }, definition: { fr: "Couleur du fond.", en: "Background color." } },
      { id: "foreground", libelle: { fr: "Premier plan", en: "Foreground" }, definition: { fr: "Couleur commune au texte, \xE0 l\u2019ic\xF4ne et \xE0 la bordure pos\xE9s sur un fond.", en: "Color shared by the text, icon and border placed on a background." } },
      { id: "text", libelle: { fr: "Texte", en: "Text" }, definition: { fr: "Couleur d\u2019un texte seul, quand l\u2019ic\xF4ne et la bordure ont la leur.", en: "Color of text alone, when the icon and border have their own." } },
      { id: "icon", toleres: ["icons"], libelle: { fr: "Ic\xF4ne", en: "Icon" }, definition: { fr: "Couleur d\u2019une ic\xF4ne.", en: "Color of an icon." } },
      { id: "border", libelle: { fr: "Bordure", en: "Border" }, definition: { fr: "Couleur du contour d\u2019un \xE9l\xE9ment.", en: "Color of an element outline." } },
      { id: "divider", toleres: ["separator"], libelle: { fr: "S\xE9parateur", en: "Divider" }, definition: { fr: "Couleur d\u2019un trait de s\xE9paration.", en: "Color of a dividing line." } },
      { id: "ring", toleres: ["focus-ring"], libelle: { fr: "Anneau de focus", en: "Focus ring" }, definition: { fr: "Couleur de l\u2019anneau qui indique le focus.", en: "Color of the ring indicating focus." } },
      { id: "inverse", libelle: { fr: "Invers\xE9", en: "Inverse" }, definition: { fr: "Variante pos\xE9e sur un fond invers\xE9.", en: "Variant placed on an inverted background." } }
    ]
  };
  var REGISTRE_GROUPES = {
    id: "noms-communs",
    extensible: true,
    termes: [
      { id: "color", toleres: ["colors", "colour", "colours"], libelle: { fr: "Couleur", en: "Color" }, definition: { fr: "Groupe des couleurs.", en: "Group of colors." } },
      { id: "size", toleres: ["sizes"], libelle: { fr: "Taille", en: "Size" }, definition: { fr: "Groupe des tailles d\u2019un \xE9l\xE9ment.", en: "Group of an element\u2019s sizes." } },
      { id: "radius", toleres: ["border-radius"], libelle: { fr: "Arrondi", en: "Radius" }, definition: { fr: "Arrondi des coins.", en: "Corner rounding." } }
    ]
  };
  var REGISTRE_COTES = {
    id: "cotes",
    extensible: false,
    termes: [
      { id: "x", libelle: { fr: "Horizontal", en: "Horizontal" }, definition: { fr: "Axe horizontal d\u2019un espacement.", en: "Horizontal axis of a spacing." } },
      { id: "y", libelle: { fr: "Vertical", en: "Vertical" }, definition: { fr: "Axe vertical d\u2019un espacement.", en: "Vertical axis of a spacing." } },
      { id: "top", libelle: { fr: "Haut", en: "Top" }, definition: { fr: "C\xF4t\xE9 haut d\u2019un \xE9l\xE9ment.", en: "Top side of an element." } },
      { id: "right", libelle: { fr: "Droite", en: "Right" }, definition: { fr: "C\xF4t\xE9 droit d\u2019un \xE9l\xE9ment.", en: "Right side of an element." } },
      { id: "bottom", libelle: { fr: "Bas", en: "Bottom" }, definition: { fr: "C\xF4t\xE9 bas d\u2019un \xE9l\xE9ment.", en: "Bottom side of an element." } },
      { id: "left", libelle: { fr: "Gauche", en: "Left" }, definition: { fr: "C\xF4t\xE9 gauche d\u2019un \xE9l\xE9ment.", en: "Left side of an element." } }
    ]
  };
  var REGISTRES = [
    REGISTRE_CRANS,
    REGISTRE_MODES,
    REGISTRE_PROFILS,
    REGISTRE_INTENSITES,
    REGISTRE_ETATS,
    REGISTRE_AXES_ETAT,
    REGISTRE_TAILLES,
    REGISTRE_STATUTS,
    REGISTRE_ROLES,
    REGISTRE_GROUPES,
    REGISTRE_COTES
  ];
  var IDENTIFIANT_DES_FORMES_TOLEREES = new Map([...REGISTRES].reverse().flatMap((registre2) => registre2.termes.flatMap((terme) => {
    var _a2;
    return ((_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []).map((forme2) => [forme2, terme.id]);
  })));

  // packages/kit/dist/referentiel/architecture.js
  var COLLECTIONS = ["components", "theme", "brands", "utility", "primitives", "layout", "typography"];
  var FORMES_ANCIENNES_DES_COLLECTIONS = {
    "color-brands": "brands",
    "color-utilities": "utility",
    layouts: "layout"
  };
  function registre(id, extensible, termes) {
    return {
      id,
      extensible,
      termes: termes.map((entree) => typeof entree === "string" ? [entree, []] : entree).map(([terme, toleres]) => ({
        id: terme,
        ...toleres.length ? { toleres } : {},
        libelle: { fr: terme, en: terme },
        definition: { fr: `Segment ${terme} du registre ${id}.`, en: `${terme} segment in the ${id} registry.` }
      }))
    };
  }
  var FAMILLES_BRANDS = registre("familles-brands", true, ["identity", "primary", "secondary"]);
  var FAMILLES_UTILITY = registre("familles-utility", true, [...REGISTRE_STATUTS.termes.map((terme) => terme.id), "neutral", "elevation"]);
  var PROPRIETES_DE_TEXTE = [
    ["font-family", ["fontfamily"]],
    ["font-weight", ["fontweight"]],
    ["font-size", ["fontsize"]],
    ["line-height", ["lineheight"]],
    ["letter-spacing", ["letterspacing"]]
  ];
  var FAMILLES_PRIMITIVES = registre("familles-primitives", true, [["color", ["colors", "colour"]], ["dimension", ["dimensions"]], ...PROPRIETES_DE_TEXTE]);
  var FAMILLES_LAYOUT = registre("familles-layout", true, ["sizing", "radius", "stroke", "icon"]);
  var FAMILLES_TYPOGRAPHY = registre("familles-typography", true, ["display", "headline", "title", "body", "label"]);
  var REGISTRE_PALETTES = registre("palettes", true, []);
  var REGISTRE_MARQUES = registre("marques", true, []);
  var REGISTRE_VALEURS_DIMENSIONNELLES = registre("valeurs-dimensionnelles", true, ["none", "full"]);
  var REGISTRE_MESURES_LAYOUT = registre("mesures-layout", false, ["none", "full"]);
  var REGISTRE_VALEURS_TYPOGRAPHIQUES = registre("valeurs-typographiques", true, ["base"]);
  var REGISTRE_PROPRIETES_TYPOGRAPHIQUES = registre("proprietes-typographiques", false, PROPRIETES_DE_TEXTE);
  var REGISTRE_COULEURS_ABSOLUES = registre("couleurs-absolues", false, ["white", "black"]);
  var REGISTRE_ELEVATIONS = registre("elevations", false, NIVEAUX_D_ELEVATION_DU_THEME);
  var REGISTRE_DOSSIERS_THEME = registre("dossiers-theme", false, ["solid", "surface", "page", "ring", "scale", "disabled", "elevation"]);
  var REGISTRE_VALEURS_THEME = registre("valeurs-theme", false, [
    ...new Set([...VARIABLES_DE_PALETTE, ...VARIABLES_DU_NEUTRE, ...VARIABLES_GLOBALES].flatMap((variable) => variable.split("/").slice(1)))
  ]);
  var FAMILLES_COMPOSANT = registre("familles-composant", false, ["color", "size"]);
  var REGISTRE_COMPOSANTS = registre("composants", true, []);
  var REGISTRE_ELEMENTS_COMPOSANT = registre("elements-composant", true, []);
  var REGISTRE_PALETTES_COMPOSANT = {
    id: "palettes-composant",
    extensible: false,
    termes: [...REGISTRE_STATUTS.termes, ...FAMILLES_BRANDS.termes, FAMILLES_UTILITY.termes.find((terme) => terme.id === "neutral")]
  };
  var REGISTRE_STYLES_COMPOSANT = registre("styles-composant", true, []);
  var REGISTRE_PROPRIETES_COMPOSANT = registre("proprietes-composant", false, [
    "padding",
    "gap",
    "width",
    "height",
    ["stroke-weight", ["border-width", "stroke-width"]],
    "radius",
    "icon-size",
    ...["padding", "gap", "stroke-weight"].flatMap((base) => REGISTRE_COTES.termes.map((cote) => base === "stroke-weight" ? [`${base}-${cote.id}`, [`border-width-${cote.id}`, `stroke-width-${cote.id}`]] : `${base}-${cote.id}`))
  ]);
  var REGISTRES_COMPOSANTS = [
    FAMILLES_COMPOSANT,
    REGISTRE_COMPOSANTS,
    REGISTRE_ELEMENTS_COMPOSANT,
    REGISTRE_PALETTES_COMPOSANT,
    REGISTRE_STYLES_COMPOSANT,
    REGISTRE_PROPRIETES_COMPOSANT
  ];
  var REGISTRES_ARCHITECTURE = [
    FAMILLES_BRANDS,
    FAMILLES_UTILITY,
    FAMILLES_PRIMITIVES,
    FAMILLES_LAYOUT,
    FAMILLES_TYPOGRAPHY,
    REGISTRE_PALETTES,
    REGISTRE_MARQUES,
    REGISTRE_VALEURS_DIMENSIONNELLES,
    REGISTRE_VALEURS_TYPOGRAPHIQUES,
    REGISTRE_PROPRIETES_TYPOGRAPHIQUES,
    REGISTRE_COULEURS_ABSOLUES,
    REGISTRE_ELEVATIONS,
    REGISTRE_DOSSIERS_THEME,
    REGISTRE_VALEURS_THEME
  ];
  function position(registre2, role, valeurs, exclues, facultative) {
    return { registre: registre2, role, ...valeurs ? { valeurs } : {}, ...exclues ? { exclues } : {}, ...facultative ? { facultative } : {} };
  }
  function forme(collection, positions, themes) {
    const id = `${collection}:${positions.map((place) => {
      var _a2;
      return ((_a2 = place.valeurs) === null || _a2 === void 0 ? void 0 : _a2.length) === 1 ? place.valeurs[0] : place.role;
    }).join("/")}`;
    return { id, positions, ...themes ? { themes } : {} };
  }
  var statut = position(REGISTRE_STATUTS, "palette", void 0, ["neutral", "elevation", "identity", "disabled"]);
  var paletteDeMarque = position(FAMILLES_BRANDS, "palette", void 0, ["identity", "neutral", "elevation", "disabled", ...REGISTRE_STATUTS.termes.map((terme) => terme.id)]);
  var profil = position(REGISTRE_PROFILS, "intensite");
  var theme = position(REGISTRE_MODES, "theme", void 0, PROFILS);
  var cran = position(REGISTRE_CRANS, "cran");
  var numeroDePalette = position(REGISTRE_CRANS, "cran", NUMEROS_DE_PALETTE.map(String));
  var palette = position(REGISTRE_PALETTES, "palette");
  var couleurAbsolue = position(REGISTRE_COULEURS_ABSOLUES, "couleur-absolue");
  var colors = position(FAMILLES_PRIMITIVES, "famille", ["color"]);
  var neutre = position(FAMILLES_UTILITY, "palette", ["neutral"]);
  var elevation = position(FAMILLES_UTILITY, "famille", ["elevation"]);
  var positionsDeLaVariable = (variable) => variable.split("/").map((segment2, rang) => rang === 0 ? position(REGISTRE_DOSSIERS_THEME, "dossier", [segment2]) : position(REGISTRE_VALEURS_THEME, "valeur", [segment2]));
  function finsDuTheme() {
    return [
      ...VARIABLES_DE_PALETTE.map(positionsDeLaVariable),
      [position(REGISTRE_DOSSIERS_THEME, "dossier", ["scale"]), cran]
    ];
  }
  var palettesDuTheme = [[paletteDeMarque], [neutre], [statut, profil]];
  var FORMES_DES_CHEMINS = {
    components: [
      {
        id: "components:color",
        positions: [
          position(REGISTRE_COMPOSANTS, "composant"),
          position(FAMILLES_COMPOSANT, "famille", ["color"]),
          position(REGISTRE_ELEMENTS_COMPOSANT, "element", void 0, void 0, true),
          position(REGISTRE_PALETTES_COMPOSANT, "palette", void 0, void 0, true),
          position(REGISTRE_STYLES_COMPOSANT, "style", void 0, void 0, true),
          position(REGISTRE_TAILLES, "taille", void 0, void 0, true),
          position(REGISTRE_ETATS, "etat", void 0, void 0, true),
          position(REGISTRE_ROLES, "role")
        ]
      },
      {
        id: "components:size",
        positions: [
          position(REGISTRE_COMPOSANTS, "composant"),
          position(FAMILLES_COMPOSANT, "famille", ["size"]),
          position(REGISTRE_ELEMENTS_COMPOSANT, "element", void 0, void 0, true),
          position(REGISTRE_TAILLES, "taille", void 0, void 0, true),
          position(REGISTRE_ETATS, "etat", void 0, void 0, true),
          position(REGISTRE_PROPRIETES_COMPOSANT, "propriete")
        ]
      },
      {
        // `Composant/Size/<cran>` : une longueur du composant. La taille refuse les mots de mesure, pour que `Button/Size/radius` reste la propriété `radius`.
        id: "components:size-du-composant",
        positions: [
          position(REGISTRE_COMPOSANTS, "composant"),
          position(FAMILLES_COMPOSANT, "famille", ["size"]),
          position(REGISTRE_TAILLES, "taille", void 0, REGISTRE_PROPRIETES_COMPOSANT.termes.flatMap((terme) => {
            var _a2;
            return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
          }))
        ]
      }
    ],
    brands: [
      forme("brands", [position(FAMILLES_BRANDS, "famille", ["identity"]), paletteDeMarque]),
      forme("brands", [paletteDeMarque, theme, cran])
    ],
    utility: [
      forme("utility", [neutre, theme, cran]),
      forme("utility", [neutre, theme, couleurAbsolue]),
      forme("utility", [elevation, theme, position(REGISTRE_ELEVATIONS, "niveau")]),
      forme("utility", [statut, profil, theme, cran])
    ],
    primitives: [
      forme("primitives", [colors, palette, theme, numeroDePalette], "chemin"),
      forme("primitives", [colors, palette, profil, theme, numeroDePalette], "chemin"),
      forme("primitives", [colors, palette, numeroDePalette], "modes"),
      forme("primitives", [colors, palette, profil, numeroDePalette], "modes"),
      forme("primitives", [colors, palette, couleurAbsolue]),
      forme("primitives", [position(FAMILLES_PRIMITIVES, "famille", ["dimension"]), position(REGISTRE_VALEURS_DIMENSIONNELLES, "valeur")]),
      forme("primitives", [position(FAMILLES_PRIMITIVES, "famille", ["font-family", "font-weight", "font-size", "line-height", "letter-spacing"]), position(REGISTRE_VALEURS_TYPOGRAPHIQUES, "valeur")])
    ],
    layout: [
      forme("layout", [position(FAMILLES_LAYOUT, "famille", ["icon"]), position(REGISTRE_TAILLES, "taille")]),
      forme("layout", [position(FAMILLES_LAYOUT, "famille", ["sizing"]), position(REGISTRE_MESURES_LAYOUT, "valeur")]),
      forme("layout", [position(FAMILLES_LAYOUT, "famille", void 0, ["sizing", "icon"]), position(REGISTRE_VALEURS_DIMENSIONNELLES, "valeur")])
    ],
    typography: [forme("typography", [position(FAMILLES_TYPOGRAPHY, "famille"), position(REGISTRE_TAILLES, "taille"), position(REGISTRE_PROPRIETES_TYPOGRAPHIQUES, "propriete")])],
    theme: [
      ...palettesDuTheme.flatMap((prefixe) => finsDuTheme().map((fin) => forme("theme", [...prefixe, ...fin]))),
      ...VARIABLES_DU_NEUTRE.map((variable) => forme("theme", [neutre, ...positionsDeLaVariable(variable)])),
      ...VARIABLES_GLOBALES.map((variable) => forme("theme", positionsDeLaVariable(variable))),
      forme("theme", [elevation, position(REGISTRE_ELEVATIONS, "niveau")])
    ]
  };

  // packages/kit/dist/referentiel/termes-connus.js
  var TERMES_COMPOSES = [
    "line-height",
    "font-size",
    "font-weight",
    "font-family",
    "font-style",
    "letter-spacing",
    "border-radius",
    "border-width",
    "stroke-width",
    "stroke-weight",
    "max-width",
    "min-width",
    "max-height",
    "min-height",
    "z-index",
    "box-shadow",
    "text-align",
    "text-transform",
    "text-decoration"
  ];
  var MOTS_COURANTS = ["text", "surface", "search", "spacing", "gap", "filter"];
  var composesSoudes = new Map(TERMES_COMPOSES.map((terme) => [terme.replace(/-/g, ""), terme]));
  var LONGUEUR_MINIMALE_D_UN_MORCEAU = 3;
  var LONGUEUR_MINIMALE_D_UNE_FAUTE = 5;
  var LONGUEUR_MAXIMALE_D_UN_BLOC = 40;
  var termesConnus = new Set([
    ...[...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre2) => registre2.termes.flatMap((terme) => {
      var _a2;
      return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
    })),
    ...SYNONYMES_COURANTS.flat(),
    ...Object.entries(ABREVIATIONS).flat(),
    ...TERMES_COMPOSES,
    ...MOTS_COURANTS
  ].map((terme) => terme.toLowerCase()));
  var termesPourFautes = [...termesConnus].filter((terme) => terme.length >= LONGUEUR_MINIMALE_D_UNE_FAUTE && !terme.includes("-"));
  function distanceUn(a, b) {
    const x = [...a], y = [...b];
    if (Math.abs(x.length - y.length) > 1 || a === b)
      return false;
    let i = 0, j = 0, ecarts = 0;
    while (i < x.length && j < y.length) {
      if (x[i] === y[j]) {
        i++;
        j++;
        continue;
      }
      if (++ecarts > 1)
        return false;
      if (x.length >= y.length)
        i++;
      if (y.length >= x.length)
        j++;
    }
    return ecarts + Number(i < x.length || j < y.length) === 1;
  }
  function distanceUnOuEchange(a, b) {
    if (distanceUn(a, b))
      return true;
    const x = [...a], y = [...b];
    if (x.length !== y.length || a === b)
      return false;
    const ecarts = x.flatMap((lettre, rang) => lettre === y[rang] ? [] : [rang]);
    return ecarts.length === 2 && ecarts[1] === ecarts[0] + 1 && x[ecarts[0]] === y[ecarts[1]] && x[ecarts[1]] === y[ecarts[0]];
  }
  function termeConnu(mot) {
    return termesConnus.has(mot.toLowerCase());
  }
  var termesDeComposant = new Set(REGISTRES_COMPOSANTS.flatMap((registre2) => registre2.termes.map((terme) => terme.id.toLowerCase())));
  var formesSoudees = new Map([...termesConnus, ...termesDeComposant].filter((terme) => /^\p{L}+(-\p{L}+)+$/u.test(terme)).map((terme) => [terme.replace(/-/g, ""), terme]));
  var termesDeReference = [.../* @__PURE__ */ new Set([...termesConnus, ...termesDeComposant, ...formesSoudees.keys()])].filter((terme) => /^\p{L}{3,}$/u.test(terme));
  function termesCompose() {
    return new Set(formesSoudees.values());
  }
  var LONGUEUR_MINIMALE_D_UN_TERME_COLLE = 3;
  var termesSimplesPourLeDecoupage = new Set([...termesConnus, ...termesDeComposant].filter((terme) => terme.length >= LONGUEUR_MINIMALE_D_UN_TERME_COLLE && /^\p{L}+$/u.test(terme)));
  var formes = /* @__PURE__ */ new Map();
  var fautes = /* @__PURE__ */ new Map();
  function formeConnue(mot) {
    let resultat = formes.get(mot);
    if (resultat === void 0) {
      resultat = ["ed", "d", "ing", "s", "es"].some((fin) => mot.endsWith(fin) && mot.length > fin.length + 1 && termesConnus.has(mot.slice(0, -fin.length)));
      formes.set(mot, resultat);
    }
    return resultat;
  }
  function fauteConnue(mot) {
    if (mot.length < LONGUEUR_MINIMALE_D_UNE_FAUTE)
      return false;
    let resultat = fautes.get(mot);
    if (resultat === void 0) {
      resultat = termesPourFautes.some((terme) => terme[0] === mot[0] && distanceUnOuEchange(mot, terme));
      fautes.set(mot, resultat);
    }
    return resultat;
  }
  var groupesDeSynonymes = [
    ...SYNONYMES_COURANTS.map((groupe) => [...groupe]),
    ...Object.entries(ABREVIATIONS).map(([court, long]) => [court, long])
  ];
  function decouperUnBloc(bloc) {
    const minuscule = bloc.toLowerCase();
    if (termeConnu(minuscule) || bloc.length > LONGUEUR_MAXIMALE_D_UN_BLOC || bloc.length < LONGUEUR_MINIMALE_D_UN_MORCEAU * 2)
      return [bloc];
    const solutions = /* @__PURE__ */ new Map();
    const meilleur = (a, b) => !b || a.approximatifs < b.approximatifs || a.approximatifs === b.approximatifs && a.morceaux.length < b.morceaux.length ? a : b;
    function depuis(debut) {
      if (debut === bloc.length)
        return { morceaux: [], approximatifs: 0, exacts: 0 };
      if (solutions.has(debut))
        return solutions.get(debut);
      let gagnant = null;
      for (let fin = debut + LONGUEUR_MINIMALE_D_UN_MORCEAU; fin <= bloc.length; fin++) {
        const morceau = minuscule.slice(debut, fin);
        const exact = termeConnu(morceau) || formeConnue(morceau);
        if (!exact && !fauteConnue(morceau))
          continue;
        const suite = depuis(fin);
        if (suite)
          gagnant = meilleur({
            morceaux: [bloc.slice(debut, fin), ...suite.morceaux],
            approximatifs: suite.approximatifs + Number(!exact),
            exacts: suite.exacts + Number(exact)
          }, gagnant);
      }
      solutions.set(debut, gagnant);
      return gagnant;
    }
    const decoupe = depuis(0);
    return decoupe && decoupe.morceaux.length > 1 && decoupe.exacts > 0 ? [...decoupe.morceaux] : [bloc];
  }

  // packages/kit/dist/referentiel/ecriture-des-mots.js
  function frontieres(segment2) {
    return segment2.replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1\0$2").replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1\0$2");
  }
  var termesDecomposables = [...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre2) => registre2.termes).map((terme) => terme.id);
  var decompositions = new Map([...termesDecomposables, ...COLLECTIONS, ...Object.keys(FORMES_ANCIENNES_DES_COLLECTIONS)].flatMap((terme) => {
    const mots = frontieres(terme).split(/[-_\s\0]+/u);
    return mots.length > 1 ? [[mots.join("").toLowerCase(), mots]] : [];
  }));
  function decouperSegment(segment2) {
    return frontieres(segment2).split(/[-_\s\0]+/u).filter(Boolean).flatMap((mot) => {
      const decomposition = decompositions.get(mot.toLowerCase());
      if (!decomposition)
        return trancherUnBlocSoude(mot);
      let debut = 0;
      return decomposition.map((morceau) => {
        const tranche = mot.slice(debut, debut + morceau.length);
        debut += morceau.length;
        return tranche;
      });
    });
  }
  function trancherUnBlocSoude(mot) {
    if (!/^\p{L}+$/u.test(mot))
      return [mot];
    const morceaux = decouperUnBloc(mot);
    if (morceaux.length < 2 || morceaux.join("") !== mot.toLowerCase())
      return [mot];
    let debut = 0;
    return morceaux.map((morceau) => mot.slice(debut, debut += morceau.length));
  }
  var termesDePlusieursMots = /* @__PURE__ */ new Set([
    ...TERMES_COMPOSES,
    ...[...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre2) => registre2.termes).flatMap((terme) => {
      var _a2;
      return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
    }).map((forme2) => decouperSegment(forme2).map((mot) => mot.toLowerCase())).filter((mots) => mots.length > 1).map((mots) => mots.join("-"))
  ]);
  var MOTS_DU_PLUS_LONG_TERME = Math.max(...[...termesDePlusieursMots].map((terme) => terme.split("-").length));

  // packages/kit/dist/referentiel/theme.js
  var TEXTES_DES_VARIABLES = {
    "solid/default": { libelle: { fr: "bouton", en: "button" }, definition: { fr: "Fond et contour du bouton au repos.", en: "Button background and border at rest." } },
    "solid/hover": { libelle: { fr: "bouton survol\xE9", en: "button, hovered" }, definition: { fr: "Fond et contour du bouton sous le pointeur.", en: "Button background and border under the pointer." } },
    "solid/pressed": { libelle: { fr: "bouton appuy\xE9", en: "button, pressed" }, definition: { fr: "Fond et contour du bouton pendant la pression.", en: "Button background and border while pressed." } },
    "solid/foreground": { libelle: { fr: "texte des boutons", en: "button text" }, definition: { fr: "Texte et ic\xF4nes sur le fond du bouton.", en: "Text and icons on the button background." } },
    "surface/default": { libelle: { fr: "fond teint\xE9", en: "tinted fill" }, definition: { fr: "Fond teint\xE9 au repos.", en: "Tinted background at rest." } },
    "surface/hover": { libelle: { fr: "fond teint\xE9 survol\xE9", en: "tinted fill, hovered" }, definition: { fr: "Fond teint\xE9 sous le pointeur.", en: "Tinted background under the pointer." } },
    "surface/pressed": { libelle: { fr: "fond teint\xE9 appuy\xE9", en: "tinted fill, pressed" }, definition: { fr: "Fond teint\xE9 pendant la pression.", en: "Tinted background while pressed." } },
    "surface/subtle": { libelle: { fr: "fond teint\xE9 l\xE9ger", en: "subtle tinted fill" }, definition: { fr: "Fond teint\xE9 tr\xE8s l\xE9ger, sans \xE9tat.", en: "Very light tinted background, with no state." } },
    "surface/foreground": { libelle: { fr: "texte sur fond teint\xE9", en: "text on tinted fill" }, definition: { fr: "Texte et ic\xF4nes sur un fond teint\xE9.", en: "Text and icons on a tinted background." } },
    "surface/border": { libelle: { fr: "contour sur fond teint\xE9", en: "border on tinted fill" }, definition: { fr: "Contour sur un fond teint\xE9.", en: "Border on a tinted background." } },
    "surface/divider": { libelle: { fr: "filet sur fond teint\xE9", en: "divider on tinted fill" }, definition: { fr: "Trait de s\xE9paration sur un fond teint\xE9.", en: "Dividing line on a tinted background." } },
    "page/foreground": { libelle: { fr: "texte color\xE9", en: "colored text" }, definition: { fr: "Texte et ic\xF4nes color\xE9s sur le fond de la page.", en: "Colored text and icons on the page background." } },
    "page/border": { libelle: { fr: "contour", en: "border" }, definition: { fr: "Contour des \xE9l\xE9ments sur le fond de la page.", en: "Element borders on the page background." } },
    "page/divider": { libelle: { fr: "filet", en: "divider" }, definition: { fr: "Trait de s\xE9paration sur le fond de la page.", en: "Dividing line on the page background." } },
    "ring": { libelle: { fr: "anneau de focus", en: "focus ring" }, definition: { fr: "Trait de l\u2019anneau qui indique le focus visible.", en: "Stroke of the ring indicating visible focus." } },
    "page/foreground-main": { libelle: { fr: "corps de texte", en: "body text" }, definition: { fr: "Texte principal et ic\xF4nes du neutre sur le fond de la page.", en: "Main neutral text and icons on the page background." } },
    "page/foreground-subtle": { libelle: { fr: "texte secondaire", en: "secondary text" }, definition: { fr: "Texte secondaire et ic\xF4nes du neutre sur le fond de la page.", en: "Secondary neutral text and icons on the page background." } },
    "elevation/page": { libelle: { fr: "fond de la page", en: "page background" }, definition: { fr: "Fond de la page.", en: "Page background." } },
    "elevation/raised": { libelle: { fr: "fond de la carte", en: "card background" }, definition: { fr: "Fond des cartes au-dessus de la page.", en: "Background of cards above the page." } },
    "scale/0": { libelle: { fr: "borne de d\xE9part", en: "start endpoint" }, definition: { fr: "Borne pure au d\xE9but de l\u2019\xE9chelle du neutre : blanc en Light, noir en Dark.", en: "Pure endpoint at the start of the neutral scale: white in Light, black in Dark." } },
    "scale/1000": { libelle: { fr: "borne de fin", en: "end endpoint" }, definition: { fr: "Borne pure \xE0 la fin de l\u2019\xE9chelle du neutre : noir en Light, blanc en Dark.", en: "Pure endpoint at the end of the neutral scale: black in Light, white in Dark." } },
    "disabled/background": { libelle: { fr: "fond d\xE9sactiv\xE9", en: "disabled background" }, definition: { fr: "Fond des \xE9l\xE9ments d\xE9sactiv\xE9s.", en: "Background of disabled elements." } },
    "disabled/foreground": { libelle: { fr: "texte d\xE9sactiv\xE9", en: "disabled text" }, definition: { fr: "Texte et ic\xF4nes des \xE9l\xE9ments d\xE9sactiv\xE9s.", en: "Text and icons of disabled elements." } },
    "disabled/border": { libelle: { fr: "contour d\xE9sactiv\xE9", en: "disabled border" }, definition: { fr: "Contour des \xE9l\xE9ments d\xE9sactiv\xE9s.", en: "Border of disabled elements." } }
  };
  var DEFINITIONS_DES_VARIABLES = Object.keys(TEXTES_DES_VARIABLES).map((id) => ({ id, ...TEXTES_DES_VARIABLES[id], support: SUPPORT_DES_VARIABLES[id] }));
  var REGLE_SCALE = {
    id: "scale/{cran}",
    palettes: "toutes",
    libelle: { fr: "nuance de la palette", en: "palette shade" },
    definition: {
      fr: "Nuance de la rampe de chaque palette, sans r\xF4le de peinture ni scope Figma impos\xE9s.",
      en: "Shade from each palette ramp, with no prescribed painting role or Figma scope."
    },
    support: SUPPORT_DES_VARIABLES["scale/0"]
  };
  var REGISTRE_VARIABLES_THEME = {
    id: "variables-theme",
    extensible: false,
    termes: [...DEFINITIONS_DES_VARIABLES, REGLE_SCALE]
  };

  // packages/kit/dist/referentiel/reference.js
  var statuts = REGISTRE_STATUTS.termes.map((terme) => terme.id);
  var famillesDeMarque = FAMILLES_BRANDS.termes.map((terme) => terme.id).filter((famille2) => famille2 !== "identity");
  var absolues = REGISTRE_COULEURS_ABSOLUES.termes.map((terme) => terme.id);
  var segmentDeNombre = (nombre) => String(nombre).replace(".", ",");
  var dimension = (px) => `dimension/${px === 0 ? "none" : px}`;
  var DIMENSIONS = [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96];
  var TAILLES_DE_TEXTE = { "3xs": 10, xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 36, "5xl": 48, "6xl": 60, "7xl": 72, "8xl": 96 };
  var INTERLIGNES = { "3xs": 12, "2xs": 14, xs: 16, sm: 20, base: 22, lg: 24, xl: 28, "2xl": 32, "3xl": 36, "4xl": 40, "5xl": 48, "6xl": 60, "7xl": 72, "8xl": 96 };
  var GRAISSES = [400, 600, 700];
  var APPROCHES = { "5xs": -2.5, "4xs": -2, "3xs": -1.5, "2xs": -1, xs: -0.5, sm: -0.25, base: 0, lg: 0.25 };
  var nomDe = (echelle, valeur) => {
    const trouve = Object.entries(echelle).find(([, v]) => v === valeur);
    if (!trouve)
      throw new Error(`Aucun nom pour la valeur ${valeur}`);
    return trouve[0];
  };
  var PRIMITIVES = [
    ...DIMENSIONS.map((px) => ({ chemin: dimension(px), valeur: px })),
    { chemin: "dimension/full", valeur: 99999 },
    { chemin: "font-family/base", valeur: "Open Sans" },
    ...GRAISSES.map((graisse) => ({ chemin: `font-weight/${graisse}`, valeur: graisse })),
    ...Object.entries(TAILLES_DE_TEXTE).map(([taille, px]) => ({ chemin: `font-size/${taille}`, valeur: px })),
    ...Object.entries(INTERLIGNES).map(([taille, px]) => ({ chemin: `line-height/${taille}`, valeur: px })),
    ...Object.entries(APPROCHES).map(([taille, approche]) => ({ chemin: `letter-spacing/${taille}`, valeur: approche }))
  ];
  var SIZING = [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96];
  var RAYONS = { xs: 2, sm: 4, md: 6, lg: 8, xl: 12, "2xl": 16, "3xl": 24, "4xl": 32 };
  var versDimension = (px) => `primitives/${dimension(px)}`;
  var LAYOUT = [
    ...SIZING.map((px) => ({ chemin: `sizing/${segmentDeNombre(px / 4)}`, alias: versDimension(px) })),
    ...Object.entries(RAYONS).map(([taille, px]) => ({ chemin: `radius/${taille}`, alias: versDimension(px) })),
    { chemin: "radius/full", alias: "primitives/dimension/full" },
    { chemin: "stroke/outline-weight", alias: versDimension(1) },
    { chemin: "stroke/ring-weight", alias: versDimension(2) }
  ];
  var STYLES = {
    "display/lg": ["8xl", 96, 700, -2.5],
    "display/md": ["7xl", 72, 700, -2],
    "display/sm": ["6xl", 60, 700, -1.5],
    "headline/lg": ["5xl", 48, 700, -1],
    "headline/md": ["4xl", 40, 700, -0.5],
    "headline/sm": ["3xl", 36, 700, -0.5],
    "title/lg": ["2xl", 32, 600, -0.25],
    "title/md": ["xl", 28, 600, -0.25],
    "title/sm": ["lg", 24, 600, 0],
    "body/lg": ["base", 24, 600, 0],
    "body/md": ["base", 22, 400, 0],
    "body/sm": ["sm", 20, 400, 0],
    "label/lg": ["sm", 16, 600, 0],
    "label/md": ["xs", 14, 600, 0.25],
    "label/sm": ["3xs", 12, 600, 0.25]
  };
  var TYPOGRAPHY = Object.entries(STYLES).flatMap(([style, [taille, interligne, graisse, approche]]) => [
    { chemin: `${style}/font-size`, alias: `primitives/font-size/${taille}` },
    { chemin: `${style}/line-height`, alias: `primitives/line-height/${nomDe(INTERLIGNES, interligne)}` },
    { chemin: `${style}/font-weight`, alias: `primitives/font-weight/${graisse}` },
    { chemin: `${style}/letter-spacing`, alias: `primitives/letter-spacing/${nomDe(APPROCHES, approche)}` }
  ]);

  // packages/kit/dist/format/roles-de-rendu.js
  var ROLES2 = {
    background: { nature: "peinture", cssProperties: ["background-color"] },
    foreground: { nature: "peinture", usageDeContraste: "texte", cssProperties: ["color", "fill"] },
    icon: { nature: "peinture", usageDeContraste: "texte", cssProperties: ["color", "fill"] },
    border: { nature: "contour", usageDeContraste: "nonTexte", cssProperties: ["box-shadow", "border-color", "border-width"] },
    ring: {
      nature: "contour",
      usageDeContraste: "nonTexte",
      cssProperties: ["outline-color", "outline-width"],
      fallback: "box-shadow"
    }
  };
  function roleDeRendu2(identifiant) {
    return Object.prototype.hasOwnProperty.call(ROLES2, identifiant) ? ROLES2[identifiant] : null;
  }
  function identifiantsDeRoles2() {
    return Object.keys(ROLES2);
  }

  // packages/kit/dist/referentiel/contraste.js
  var SEUILS_PAR_USAGE2 = { texte: 4.5, nonTexte: 3 };
  var MINIMUMS_ADMIS2 = {
    texte: { min: SEUILS_PAR_USAGE2.texte, max: 21 },
    nonTexte: { min: SEUILS_PAR_USAGE2.nonTexte, max: 21 }
  };
  var SEUILS_PAR_ROLE2 = Object.fromEntries(identifiantsDeRoles2().flatMap((identifiant) => {
    var _a2;
    const usage = (_a2 = roleDeRendu2(identifiant)) === null || _a2 === void 0 ? void 0 : _a2.usageDeContraste;
    return usage ? [[identifiant, SEUILS_PAR_USAGE2[usage]]] : [];
  }));

  // packages/kit/dist/referentiel/kit-de-regles.js
  var MAITRES_DU_KIT_DE_REGLES = {
    conteneur: ".componentRules",
    section: ".rulesSection",
    regle: ".ruleItem"
  };
  var CALQUES_DU_KIT_DE_REGLES = {
    nomDuComposant: "component-name",
    contenu: "content",
    cible: "prop",
    icone: "icon",
    modifiable: "modifiable",
    strict: "strict"
  };
  var CALQUES_DE_CONTENU = [
    CALQUES_DU_KIT_DE_REGLES.contenu,
    CALQUES_DU_KIT_DE_REGLES.cible,
    CALQUES_DU_KIT_DE_REGLES.icone
  ];
  var CALQUES_LUS_PAR_TAG = {
    usage: [CALQUES_DU_KIT_DE_REGLES.contenu],
    do: [CALQUES_DU_KIT_DE_REGLES.contenu],
    dont: [CALQUES_DU_KIT_DE_REGLES.contenu],
    pairs: [CALQUES_DU_KIT_DE_REGLES.contenu],
    prop: [CALQUES_DU_KIT_DE_REGLES.contenu, CALQUES_DU_KIT_DE_REGLES.cible],
    boolean: [CALQUES_DU_KIT_DE_REGLES.contenu, CALQUES_DU_KIT_DE_REGLES.cible],
    default: [CALQUES_DU_KIT_DE_REGLES.cible],
    icons: [CALQUES_DU_KIT_DE_REGLES.icone]
  };
  var AIDES_A_MARQUER = {
    usage: CALQUES_DU_KIT_DE_REGLES.contenu,
    prop: CALQUES_DU_KIT_DE_REGLES.contenu,
    boolean: CALQUES_DU_KIT_DE_REGLES.contenu
  };
  function nomCompacte(nom) {
    return nom.replace(/#\d+:\d+/g, "").replace(/[\s_-]+/g, "").toLowerCase();
  }
  var MAITRES_COMPACTES = {
    conteneur: nomCompacte(MAITRES_DU_KIT_DE_REGLES.conteneur),
    section: nomCompacte(MAITRES_DU_KIT_DE_REGLES.section),
    regle: nomCompacte(MAITRES_DU_KIT_DE_REGLES.regle)
  };

  // packages/kit/dist/referentiel/natures.js
  var crans = new Set(CRANS.map(String));
  var numerosDePalette = new Set(NUMEROS_DE_PALETTE.map(String));
  var modesEtProfils = /* @__PURE__ */ new Set([...MODES, ...PROFILS]);
  var couleursAbsolues = new Set(REGISTRE_COULEURS_ABSOLUES.termes.map((terme) => terme.id));
  var motsDesRegistres = new Set([
    ...[...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre2) => registre2.termes.flatMap((terme) => {
      var _a2;
      return [terme.id, ...(_a2 = terme.toleres) !== null && _a2 !== void 0 ? _a2 : []];
    })),
    ...SYNONYMES_COURANTS.flat()
  ].map((mot) => mot.toLowerCase()));
  var developpementsSeuls = new Set(Object.values(ABREVIATIONS).map((mot) => mot.toLowerCase()).filter((mot) => !motsDesRegistres.has(mot)));

  // packages/kit/dist/referentiel/signes.js
  var TAILLES_DE_TUILE = "14 px dans un texte ou un bouton, 16 px dans une ligne (d\xE9faut), 24 px dans une bande de section.";
  var NOM_DE_TUILE = 'Sans option `titre`, la tuile est d\xE9corative et le mot \xE9crit \xE0 c\xF4t\xE9 nomme le signe. Quand rien n\u2019est \xE9crit \xE0 c\xF4t\xE9, passer `titre` avec le libell\xE9 du signe : la tuile prend alors `role="img"` et `aria-label`.';
  var teinteDe = (nom) => `Avec \`informe: true\`, la tuile prend la couleur \xAB ${nom} \xBB. Sans lui, elle reste grise : r\xE9server la couleur \xE0 un signe qui porte une information.`;
  var GRIS = "La famille n\u2019a pas de teinte : `informe` ne change rien et la tuile reste grise.";
  var poseDeTuile = (teinte, supplement = "") => ({
    fonction: `\`creerSigne(id, options)\` du socle (\`packages/plugin-socle/src/ui/Signe.ts\`).${supplement}`,
    tailles: TAILLES_DE_TUILE,
    teinte,
    nom: NOM_DE_TUILE
  });
  var FAMILLES_DE_SIGNES = [
    { id: "types-figma", libelle: "Type de variable Figma", teinte: null, pose: poseDeTuile(GRIS) },
    { id: "usage-couleur", libelle: "Usage d\u2019une couleur", teinte: "couleurs", pose: poseDeTuile(teinteDe("couleurs"), " Pour montrer la valeur d\u2019une couleur de token, passer `valeur` (et `clair` si elle est claire) : la tuile se remplit, `usage-stroke` devient un anneau, et la valeur prend le pas sur la teinte.") },
    { id: "usage-nombre", libelle: "Usage d\u2019un nombre", teinte: "tailles", pose: poseDeTuile(teinteDe("tailles")) },
    { id: "typographie", libelle: "Typographie", teinte: "texte", pose: poseDeTuile(teinteDe("texte")) },
    { id: "couche", libelle: "Couche UCM, dans l\u2019ordre de la library", teinte: "tokens", pose: poseDeTuile(teinteDe("tokens")) },
    { id: "etat-token", libelle: "\xC9tat d\u2019un token", teinte: "tokens", pose: poseDeTuile(teinteDe("tokens"), " `a-creer` re\xE7oit la classe `signe-absent`.") },
    { id: "rubrique-tokens", libelle: "Rubrique du mode Tokens", teinte: "tokens", pose: poseDeTuile(teinteDe("tokens"), ' Pour `a-creer`, `cran`, `rompue`, `mode` et `scope`, reprises par cette famille, passer `famille: "rubrique-tokens"` pour en prendre la teinte.') },
    { id: "objet-figma", libelle: "Objet de Figma", teinte: "variants", pose: poseDeTuile(teinteDe("variants")) },
    { id: "property", libelle: "Property de composant", teinte: "variants", pose: poseDeTuile(teinteDe("variants"), ' Pour `type-boolean`, `text` et `slot`, reprises par cette famille, passer `famille: "property"`.') },
    { id: "regles", libelle: "R\xE8gles d\u2019utilisation (.componentRules)", teinte: "regles", pose: poseDeTuile(teinteDe("regles"), ' Pour `prop-variant` et `type-boolean`, reprises par cette famille, passer `famille: "regles"`.') },
    { id: "type-de-terme", libelle: "Type de terme de Nomenclature", teinte: "regles", pose: poseDeTuile(teinteDe("regles"), ' Pour `palette`, `component`, `question` et `applique`, reprises par cette famille, passer `famille: "type-de-terme"`.') },
    { id: "proposition", libelle: "Sorte de proposition", teinte: null, pose: poseDeTuile(GRIS) },
    { id: "accessibilite", libelle: "Accessibilit\xE9", teinte: "a11y", pose: poseDeTuile(teinteDe("a11y")) },
    { id: "palettes", libelle: "Palettes", teinte: "couleurs", pose: poseDeTuile(teinteDe("couleurs"), ' Pour `mode`, repris par cette famille, passer `famille: "palettes"`.') },
    { id: "publication", libelle: "Publication", teinte: null, pose: poseDeTuile(GRIS) },
    {
      id: "verdict-palettes",
      libelle: "Verdicts et rep\xE8res de Palettes",
      teinte: "couleurs",
      pose: poseDeTuile(teinteDe("couleurs"), " Les verdicts \xAB tenu \xBB, \xAB \xE0 corriger \xBB et \xAB bloquant \xBB ne sont pas dans cette famille : ils prennent les ic\xF4nes d\u2019alerte du socle (`creerIcone`).")
    },
    {
      id: "pictogramme-palettes",
      libelle: "Pictogrammes des cartes de Palettes",
      teinte: null,
      pose: {
        fonction: "`creerSvgDuSigne(id, largeur)` du socle pose le trac\xE9 sur sa grille de 44 \xD7 28 ; UCM Palettes le ram\xE8ne \xE0 38 \xD7 24 px (`creerGlyphe`, `packages/plugin-palettes/src/ui/glyphes.ts`).",
        tailles: "38 \xD7 24 px dans l\u2019en-t\xEAte d\u2019une carte titr\xE9e. La grille est de 44 sur 28 (champs `grille` et `hauteur`) : le trait de 1,8 se r\xE8gle dans la feuille du plugin.",
        teinte: "Chaque forme porte un r\xF4le, la classe `glyphe-*` de son attribut `class`, et la feuille du plugin la peint de ses r\xF4les de couleur. Sans cette feuille, le trac\xE9 reste dans la couleur du texte.",
        nom: "Le pictogramme est d\xE9coratif (`aria-hidden`) : le titre de la carte le nomme."
      }
    },
    {
      id: "interface",
      libelle: "Interface des plugins",
      teinte: null,
      pose: {
        fonction: "`creerSvgDuSigne(id, taille)` pour un trac\xE9, `creerChevron(sens)` pour `chevron`, `creerGlyphe(id)` ou `glypheDe(id)` pour les sept signes dont le champ `glyphe` donne le caract\xE8re (`fermer`, `avant-apres`, `menu`, `ajouter`, `retirer`, `separateur`, `ecart`) ; tout vient de `packages/plugin-socle/src/ui/Signe.ts` et `Chevron.ts`. Le champ `glyphe` du signe donne le caract\xE8re qu\u2019un texte \xE9crit \xE0 la place du dessin. `creerSigne` ne pose pas ces signes dans une tuile.",
        tailles: "Un trac\xE9 prend le c\xF4t\xE9 en pixels que l\u2019appelant donne ; `creerChevron` pose 12 px. Un glyphe prend la taille du texte autour.",
        teinte: GRIS + " Le signe prend la couleur du texte qui l\u2019entoure (`currentColor`).",
        nom: "Le signe est d\xE9coratif (`aria-hidden`) : le bouton qui le porte garde son nom accessible, par exemple \xAB Fermer \xBB ou \xAB R\xE9glages \xBB."
      }
    }
  ];
  var tx = (texte, taille = 9, x = 8, y = 11.4, graisse = 650) => `<text x="${x}" y="${y}" font-size="${taille}" text-anchor="middle" font-weight="${graisse}">${texte}</text>`;
  var HEXA = "M8 1.8 13.4 4.9v6.2L8 14.2 2.6 11.1V4.9z";
  var DOC = '<path d="M4 1.8h5.5L12.5 4.8V14.2H4z"/><path d="M9.5 1.8v3h3"/>';
  var ETOILE = "M8 2.4 9.6 6.4 13.6 8 9.6 9.6 8 13.6 6.4 9.6 2.4 8 6.4 6.4z";
  var ETOILE_PETITE = "M8 5.2 8.8 7.2 10.8 8 8.8 8.8 8 10.8 7.2 8.8 5.2 8 7.2 7.2z";
  var GOUTTE = '<path d="M8 2s4.6 4.9 4.6 7.9a4.6 4.6 0 0 1-9.2 0C3.4 6.9 8 2 8 2z"/>';
  var BASCULE = '<rect x="1.5" y="4.5" width="13" height="7" rx="3.5"/><circle cx="11" cy="8" r="1.8" fill="currentColor"/>';
  var TEXTE_T = '<path d="M3.5 4.5V3h9v1.5M8 3v10M6.3 13h3.4"/>';
  var EMPLACEMENT = '<rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke-dasharray="2 1.6"/><path d="M8 6v4M6 8h4"/>';
  var pile = (etage) => [2, 6, 10, 14].map((y, rang) => rang === etage ? `<rect x="1.5" y="${y - 1.8}" width="13" height="3.6" rx="1" stroke="none" fill="currentColor"/>` : `<path d="M3 ${y}h10" stroke-width="1" opacity=".55"/>`).join("");
  var CADRE_LEGER = '<rect x="2.5" y="2.5" width="11" height="11" rx="1" stroke-width="1" opacity=".45" stroke-dasharray="1.6 1.4"/><rect x="6.2" y="6.2" width="3.6" height="3.6" rx=".5" fill="currentColor" stroke="none" opacity=".55"/>';
  var COTES = { haut: "M2.5 2.5h11", bas: "M2.5 13.5h11", gauche: "M2.5 2.5v11", droite: "M13.5 2.5v11" };
  var padding = (...cotes) => CADRE_LEGER + cotes.map((cote) => `<path d="${COTES[cote]}" stroke-width="2.2"/>`).join("");
  var famille = (id, entrees) => entrees.map(([signe, libelle, trace, sens]) => ({ id: signe, famille: id, libelle, sens, trace, mot: libelle }));
  var ENGRENAGE = '<path d="M495.9 166.6c3.2 8.7.5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6.3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z" fill="currentColor" stroke="none"/>';
  var EMPLOIS = {
    modifie: "Une ligne de changement dont la valeur change. Pour un nom qui change, prendre `avant-apres`.",
    degrade: "Une carte de styles de d\xE9grad\xE9. Pour une ombre, prendre `usage-effet`.",
    depot: "Un d\xE9p\xF4t GitHub ou GitLab dans le choix de la destination. Pour un fichier du d\xE9p\xF4t, prendre `fichier`.",
    telecharger: "La destination \xAB T\xE9l\xE9charger sur ce poste \xBB du pied de publication. Pour un d\xE9p\xF4t distant, prendre `depot`.",
    "type-color": "Une variable de type Color, dans une liste de types. Pour la couleur d\u2019un layer, prendre `usage-fill`.",
    "type-number": "Une variable de type Number. Pour dire ce que le nombre r\xE8gle, prendre le signe de la famille \xAB Usage d\u2019un nombre \xBB.",
    "type-string": "Une variable de type String. Pour un layer texte, prendre `text`.",
    "type-boolean": "Une variable de type Boolean, et une property bool\xE9enne de composant que la famille \xAB Property \xBB reprend. Pour un \xE9tat de la library, prendre `variable`.",
    "usage-fill": "La couleur qui peint le fond d\u2019un layer. Pour un contour, prendre `usage-stroke`.",
    "usage-texte": "La couleur qui peint un texte. Pour la police ou le corps, prendre un signe de \xAB Typographie \xBB.",
    "usage-icone": "La couleur qui peint une ic\xF4ne. Pour sa taille, prendre `taille-icone`.",
    "usage-stroke": "La couleur qui peint un contour. Pour son \xE9paisseur, prendre `stroke-weight`.",
    "champ-fill": "Le champ fill d\u2019un layer cit\xE9 sans sa couleur. Pour la couleur lue, prendre `usage-fill`.",
    "champ-stroke": "Le champ stroke d\u2019un layer cit\xE9 sans sa couleur. Pour la couleur lue, prendre `usage-stroke`.",
    "usage-effet": "La couleur d\u2019une ombre ou d\u2019un autre effet. Pour un fond, prendre `usage-fill`.",
    "usage-inconnue": "Une couleur dont la valeur ne se r\xE9sout pas. Une couleur lue se montre par son usage, jamais par ce signe.",
    padding: "Un padding identique sur les quatre c\xF4t\xE9s. Si un c\xF4t\xE9 diff\xE8re, prendre `padding-x`, `padding-y` ou le c\xF4t\xE9 seul.",
    "padding-x": "Un padding \xE0 gauche et \xE0 droite. Pour un seul c\xF4t\xE9, prendre `padding-left` ou `padding-right`.",
    "padding-y": "Un padding en haut et en bas. Pour un seul c\xF4t\xE9, prendre `padding-top` ou `padding-bottom`.",
    "padding-top": "Un padding en haut seulement. Pour haut et bas ensemble, prendre `padding-y`.",
    "padding-right": "Un padding \xE0 droite seulement. Pour gauche et droite ensemble, prendre `padding-x`.",
    "padding-bottom": "Un padding en bas seulement. Pour haut et bas ensemble, prendre `padding-y`.",
    "padding-left": "Un padding \xE0 gauche seulement. Pour gauche et droite ensemble, prendre `padding-x`.",
    gap: "L\u2019espace entre les enfants d\u2019un auto layout. Pour l\u2019espace entre le bord et le contenu, prendre `padding`.",
    width: "Une largeur fix\xE9e. Pour une hauteur, prendre `height`.",
    height: "Une hauteur fix\xE9e. Pour une largeur, prendre `width`.",
    "taille-icone": "Le c\xF4t\xE9 d\u2019une ic\xF4ne. Pour la largeur d\u2019un layer quelconque, prendre `width`.",
    radius: "Le rayon des coins d\u2019un layer. Pour l\u2019\xE9paisseur du contour, prendre `stroke-weight`.",
    "stroke-weight": "L\u2019\xE9paisseur d\u2019un contour. Pour sa couleur, prendre `usage-stroke`.",
    opacity: "L\u2019opacit\xE9 d\u2019un layer. Pour une couleur, prendre le signe de son usage.",
    "text-style": "Un style de texte de Figma, qui r\xE9unit police, corps et interligne. Pour un seul r\xE9glage, prendre le signe de ce r\xE9glage.",
    "font-family": "La famille de police d\u2019un texte. Pour son corps, prendre `font-size`.",
    "font-size": "Le corps d\u2019un texte. Pour l\u2019interligne, prendre `line-height`.",
    "font-weight": "La graisse d\u2019un texte. Pour la famille de police, prendre `font-family`.",
    "line-height": "La hauteur de ligne d\u2019un texte. Pour l\u2019espace entre les lettres, prendre `letter-spacing`.",
    "letter-spacing": "L\u2019espace entre les lettres. Pour l\u2019interligne, prendre `line-height`.",
    "couche-primitives": "La collection des valeurs brutes, premi\xE8re de la library. Pour une collection qui les lit, prendre `couche-layout`.",
    "couche-layout": "Les collections layout, typography, brands et utility, qui lisent primitives. Pour les r\xF4les de couleur par mode, prendre `couche-theme`.",
    "couche-theme": "La collection des r\xF4les de couleur par mode. Pour les tokens d\u2019un composant, prendre `couche-components`.",
    "couche-components": "La collection des tokens d\u2019un composant, derni\xE8re de la library. Pour une valeur partag\xE9e, prendre `couche-layout`.",
    variable: "Une variable li\xE9e \xE0 un layer, sans dire d\u2019o\xF9 elle vient. Pour sa provenance, prendre `library` ou `local`.",
    existe: "La variable que le plugin propose existe d\xE9j\xE0. Pour une variable \xE0 ajouter, prendre `a-creer`.",
    "a-creer": "La pr\xE9paration cr\xE9era la variable. Pour une variable d\xE9j\xE0 pr\xE9sente, prendre `existe`.",
    "en-dur": "Une valeur \xE9crite dans le layer, sans variable. Pour une cha\xEEne dont un maillon manque, prendre `rompue`.",
    alias: "Une variable qui renvoie \xE0 une autre. Pour une cha\xEEne dont un maillon manque, prendre `rompue`.",
    library: "Une variable d\u2019une library publi\xE9e. Pour une variable de ce fichier, prendre `local`.",
    local: "Une variable de ce fichier. Pour une variable d\u2019une library publi\xE9e, prendre `library`.",
    rompue: "Une cha\xEEne d\u2019alias dont une variable est introuvable. Pour une valeur sans variable, prendre `en-dur`.",
    ecart: "Figma rend une autre valeur que celle de la cha\xEEne. Pour un changement de valeur propos\xE9, prendre `avant-apres`. En texte, le caract\xE8re \xAB \u2260 \xBB (champ glyphe) remplace le dessin.",
    mode: "Un mode d\u2019une collection, Light ou Dark. Pour une palette enti\xE8re, prendre `palette`.",
    scope: "Le scope d\u2019une variable, au sens de Figma. Pour la collection qui la range, prendre `rangement`.",
    nom: "Le nom d\u2019une variable, dans la rubrique \xAB Noms \xBB du mode Tokens. Pour le dossier qui la range, prendre `rangement`.",
    valeurs: "Une valeur vide, ou deux variables de m\xEAme valeur. Pour une valeur \xE9crite dans le layer, prendre `en-dur`.",
    couches: "L\u2019ordre des couches, o\xF9 chacune lit celle du dessus. Pour une couche seule, prendre son signe de la famille \xAB Couche UCM \xBB.",
    types: "Le type Figma d\u2019une variable, en rubrique. Pour un type pr\xE9cis, prendre son signe de \xAB Type de variable Figma \xBB.",
    rangement: "Le dossier ou la collection o\xF9 la variable est rang\xE9e. Pour son nom, prendre `nom`.",
    "component-set": "Le jeu de variants d\u2019un composant. Pour un composant seul, prendre `component`.",
    component: "Un composant principal. Pour une copie pos\xE9e dans un frame, prendre `instance`.",
    variant: "Un variant du jeu, en plein. Pour une copie du composant, prendre `instance`, au contour seul.",
    instance: "Une instance d\u2019un composant, y compris imbriqu\xE9e. Pour le composant principal, prendre `component`.",
    frame: "Un frame. Pour un group, prendre `group`.",
    group: "Un group de layers. Pour un frame, prendre `frame`.",
    section: "Une section de Figma. Pour un frame, prendre `frame`.",
    rectangle: "Un rectangle. Pour un cadre qui contient des layers, prendre `frame`.",
    ellipse: "Une ellipse ou un cercle. Pour un trac\xE9 libre, prendre `vector`.",
    line: "Une ligne droite. Pour un trac\xE9 \xE0 courbes, prendre `vector`.",
    polygon: "Un polygone. Pour une \xE9toile, prendre `star`.",
    star: "Une \xE9toile \xE0 branches. Pour la couleur d\u2019une ic\xF4ne, prendre `usage-icone`.",
    boolean: "Une op\xE9ration bool\xE9enne de Figma. Pour un trac\xE9 simple, prendre `vector`.",
    text: "Un layer texte, et une property texte de composant que la famille \xAB Property \xBB reprend. Pour le style d\u2019un texte, prendre `text-style`.",
    vector: "Un trac\xE9 vectoriel : une courbe et ses deux points. Pour la couleur d\u2019une ic\xF4ne, prendre `usage-icone`.",
    slot: "Un emplacement \xE0 remplir, et une property slot que la famille \xAB Property \xBB reprend. Pour \xE9changer une instance, prendre `prop-swap`.",
    selection: "Les layers que le plugin a s\xE9lectionn\xE9s. Pour un objet pr\xE9cis, prendre son signe de \xAB Objet de Figma \xBB.",
    "prop-variant": "Une property de variant, comme Severity. Pour une property qui \xE9change une instance, prendre `prop-swap`.",
    "prop-swap": "Une property d\u2019\xE9change d\u2019instance. Pour une property de variant, prendre `prop-variant`.",
    regles: "L\u2019instance .componentRules pos\xE9e \xE0 c\xF4t\xE9 du composant. Pour une ligne de r\xE8gle, prendre le signe de son tag.",
    "tag-usage": "Le tag @usage, qui dit quand employer le composant. Pour un emploi pr\xE9cis, prendre `tag-do` ou `tag-dont`.",
    "tag-do": "Un emploi recommand\xE9, en gris. Pour un emploi \xE0 \xE9viter, prendre `tag-dont`.",
    "tag-dont": "Un emploi \xE0 \xE9viter, en gris. Pour un emploi recommand\xE9, prendre `tag-do`.",
    "tag-pairs": "Un composant qui va avec celui-ci. Pour les ic\xF4nes admises, prendre `tag-icons`.",
    "tag-icons": "Les ic\xF4nes qu\u2019un composant admet. Pour la couleur d\u2019une ic\xF4ne, prendre `usage-icone`.",
    "tag-default": "La valeur par d\xE9faut d\u2019une property. Pour une valeur impos\xE9e, prendre `strict`.",
    modifiable: "Une valeur que le d\xE9veloppeur peut changer. Pour une valeur impos\xE9e, prendre `strict`.",
    strict: "Une valeur impos\xE9e. Pour une valeur que le d\xE9veloppeur peut changer, prendre `modifiable`.",
    "a-completer": "Un texte d\u2019aide pas encore r\xE9dig\xE9. Un texte r\xE9dig\xE9 ne porte aucun signe.",
    remplace: "Un terme de Nomenclature qui en remplace un autre. Pour un terme qu\u2019aucune r\xE8gle ne d\xE9cide, prendre `sans-regle`.",
    "sans-regle": "Un terme qu\u2019aucune r\xE8gle ne d\xE9cide. Pour un terme qui en remplace un autre, prendre `remplace`.",
    correction: "Une proposition que le plugin applique lui-m\xEAme. Pour un choix du designer, prendre `question`.",
    question: "Une proposition o\xF9 le designer choisit. Pour une action dans Figma, prendre `a-faire`.",
    "a-faire": "Une proposition o\xF9 le designer agit dans Figma, hors du plugin. Pour une correction que le plugin applique, prendre `correction`.",
    modele: "Les liaisons d\u2019un variant copi\xE9es aux autres. Pour une correction ordinaire, prendre `correction`.",
    ignore: "Un constat que le plugin ne proposera plus. Pour une question remise \xE0 plus tard, prendre `plus-tard`.",
    "plus-tard": "Une question qui attend. Pour un constat \xE9cart\xE9, prendre `ignore`.",
    applique: "Une \xE9criture r\xE9ussie. Pour une \xE9criture annul\xE9e, prendre `defait`.",
    defait: "Une \xE9criture que le designer a annul\xE9e par Ctrl+Z. Pour une \xE9criture r\xE9ussie, prendre `applique`.",
    perime: "Le composant a chang\xE9 depuis l\u2019analyse. Pour relire l\u2019\xE9tat de Figma, prendre `synchroniser`.",
    information: "Un fait que l\u2019analyse n\u2019a pas mesur\xE9, sans geste attendu. Pour un constat \xE0 corriger, prendre `correction`.",
    contraste: "Un texte ou une ic\xF4ne sur son fond. Pour le contour du focus, prendre `focus`.",
    focus: "Le contour du focus clavier. Pour la surface tactile, prendre `cible`.",
    cible: "La surface qu\u2019un doigt touche. Pour le contour du focus, prendre `focus`.",
    palette: "Une palette de primitives. Pour un pas de cette palette, prendre `cran`.",
    cran: "Un pas de palette, de 50 \xE0 950. Pour la palette enti\xE8re, prendre `palette`.",
    contrat: "Le .contract.json publi\xE9. Pour les tokens, prendre `dtcg`.",
    dtcg: "Les tokens export\xE9s. Pour la feuille CSS, prendre `css`.",
    css: "La feuille des custom properties. Pour les tokens DTCG, prendre `dtcg`.",
    fichier: "Un fichier du d\xE9p\xF4t cit\xE9 par son chemin. Pour le contrat publi\xE9 en g\xE9n\xE9ral, prendre `contrat`.",
    fusion: "La demande de fusion ouverte, pull request ou merge request. Pour le num\xE9ro du kit, prendre `version`.",
    version: "Le num\xE9ro de @ucm-kit/core. Pour une demande de fusion, prendre `fusion`.",
    "carte-apercu": "Le pictogramme de la carte Aper\xE7u de Cr\xE9ation. Pour une palette seule, prendre `palette`.",
    "carte-reglage-global": "Le pictogramme de la carte du R\xE9glage global. Pour le pictogramme du Color shift, prendre `carte-color-shift`.",
    "carte-color-shift": "Le pictogramme de la carte du Color shift. Pour le R\xE9glage global, prendre `carte-reglage-global`.",
    "carte-garanties": "Le pictogramme de la carte des garanties. Pour un verdict de garantie, prendre l\u2019ic\xF4ne d\u2019alerte du socle.",
    "carte-interface-de-test": "Le pictogramme de la carte de l\u2019Interface de test. Pour une autre carte, prendre le pictogramme de cette carte.",
    "carte-fonds": "Le pictogramme de la carte des fonds. Pour la couleur d\u2019une nuance, prendre `palette`.",
    "carte-intensites": "Le pictogramme de la carte des intensit\xE9s, Soft et Vivid. Pour les modes Light et Dark, prendre `mode`.",
    "carte-courbes": "Le pictogramme de la carte des courbes. Pour un cran seul, prendre `cran`.",
    "carte-minimums": "Le pictogramme de la carte des minimums de contraste. Pour une paire de contraste seule, prendre `contraste`.",
    "carte-proches": "Le pictogramme de la carte des couleurs proches. Pour deux profils confondus \xE0 un cran, prendre `confondus`.",
    "carte-contenu": "Le pictogramme d\u2019un cadre de la planche. Pour la planche enti\xE8re, prendre `palette`.",
    butee: "Une valeur arr\xEAt\xE9e sur sa borne, dans la ligne fixe sous une r\xE9glette. Pour une garantie manqu\xE9e, prendre l\u2019ic\xF4ne d\u2019alerte \xAB bloquant \xBB du socle. En texte, le caract\xE8re \xAB \u22A3 \xBB (champ glyphe) remplace le dessin.",
    reference: "La r\xE9f\xE9rence d\u2019une palette, \xE0 son cran. Pour la palette enti\xE8re, prendre `palette`. En texte, le caract\xE8re \xAB \u25C6 \xBB (champ glyphe) remplace le dessin.",
    confondus: "Soft et Vivid presque identiques \xE0 un cran. Pour deux valeurs diff\xE9rentes, prendre `ecart`. En texte, le caract\xE8re \xAB \u2248 \xBB (champ glyphe) remplace le dessin.",
    chevron: "Une section qui se plie ou une liste qui s\u2019ouvre ; le lecteur le tourne pour les trois autres sens. Pour s\xE9parer deux niveaux d\u2019un chemin, prendre `separateur`.",
    fermer: "Fermer un panneau, un message ou une fen\xEAtre. Pour retirer un \xE9l\xE9ment d\u2019une liste, prendre `retirer`. En texte, le caract\xE8re \xAB \xD7 \xBB (champ glyphe) remplace le dessin.",
    "lien-externe": "Ouvrir une page hors du plugin. Pour une action dans le plugin, prendre l\u2019ic\xF4ne de cette action.",
    reglages: "Ouvrir la configuration du plugin. Pour les autres actions d\u2019une ligne, prendre `menu`.",
    poignee: "Le coin que le designer tire pour redimensionner la fen\xEAtre. Pour replier une section, prendre `chevron`.",
    loupe: "Lancer une recherche. Pour restreindre une liste par une cat\xE9gorie, \xE9crire le filtre en toutes lettres.",
    "tout-replier": "Replier toutes les sections sauf celle qui est ouverte. Pour une seule section, prendre `chevron`.",
    "panneau-lateral": "Montrer ou masquer le panneau lat\xE9ral. Pour fermer une fen\xEAtre, prendre `fermer`.",
    synchroniser: "Relire l\u2019\xE9tat de Figma. Pour dire qu\u2019une analyse est p\xE9rim\xE9e, prendre `perime`.",
    menu: "Ouvrir les autres actions d\u2019une ligne. Pour une action unique, prendre l\u2019ic\xF4ne de cette action. En texte, le caract\xE8re \xAB \u22EF \xBB (champ glyphe) remplace le dessin.",
    ajouter: "Ajouter un \xE9l\xE9ment. Pour retirer un \xE9l\xE9ment, prendre `retirer`. En texte, le caract\xE8re \xAB + \xBB (champ glyphe) remplace le dessin.",
    retirer: "Retirer un \xE9l\xE9ment d\u2019une liste. Pour fermer une fen\xEAtre, prendre `fermer`. En texte, le caract\xE8re \xAB \u2212 \xBB (champ glyphe) remplace le dessin.",
    "avant-apres": "Aller d\u2019une valeur d\u2019avant \xE0 la valeur d\u2019apr\xE8s. Pour un \xE9cart de rendu avec Figma, prendre `ecart`. En texte, le caract\xE8re \xAB \u2192 \xBB (champ glyphe) remplace le dessin.",
    separateur: "S\xE9parer deux niveaux d\u2019un chemin. Pour une section qui se plie, prendre `chevron`. En texte, le caract\xE8re \xAB \u203A \xBB (champ glyphe) remplace le dessin.",
    vide: "Une vue sans rien \xE0 montrer. Pour un terme sans r\xE8gle, prendre `sans-regle`."
  };
  var nb = (valeur) => Math.round(valeur * 100) / 100;
  var ATTRIBUTS_DE_ROLE = { "aplat-pale": ' stroke="none"', "aplat-marque": ' stroke="none"', losange: ' stroke="none"', axe: ' stroke-linecap="butt"' };
  var roleDe = (role) => {
    var _a2;
    return `class="glyphe-${role}"${(_a2 = ATTRIBUTS_DE_ROLE[role]) !== null && _a2 !== void 0 ? _a2 : ""}`;
  };
  var formeRect = (x, y, largeur, hauteur, role, rx = 1) => `<rect ${roleDe(role)} x="${nb(x)}" y="${nb(y)}" width="${nb(largeur)}" height="${nb(hauteur)}" rx="${rx}"/>`;
  var formeRond = (cx, cy, r, role) => `<circle ${roleDe(role)} cx="${nb(cx)}" cy="${nb(cy)}" r="${nb(r)}"/>`;
  var formeChemin = (d, role, extra = "") => `<path ${roleDe(role)}${extra} d="${d}"/>`;
  var formeLigne = (x1, y1, x2, y2, role, extra = "") => formeChemin(`M${x1} ${y1}L${x2} ${y2}`, role, extra);
  var PASTILLES = [0, 1, 2, 3, 4];
  var rampe = (y, role) => [0, 1, 2, 3, 4, 5].map((rang) => formeRect(3 + rang * 6.6, y + rang * 2.2, 4.6, 4, role)).join("");
  var pictogrammes = [
    // Une surface, une rangée de pastilles dont la troisième, de marque, porte le losange de la référence.
    ["carte-apercu", "aper\xE7u", "La carte Aper\xE7u de Cr\xE9ation : les nuances sur leur fond, la r\xE9f\xE9rence rep\xE9r\xE9e.", formeRect(4, 3, 36, 22, "fond", 2) + PASTILLES.map((rang) => formeRect(8 + rang * 6, 7, 4.6, 8, rang === 2 ? "aplat-marque" : "aplat-pale")).join("") + formeChemin("M22.3 17.5 L24.8 20 L22.3 22.5 L19.8 20 Z", "losange")],
    // Une rampe pâle, puis la même translatée, de marque.
    ["carte-reglage-global", "r\xE9glage global", "La carte du R\xE9glage global : une rampe, et la m\xEAme rampe d\xE9cal\xE9e.", rampe(6, "aplat-pale") + rampe(13, "aplat-marque")],
    // Deux bouts qui pivotent autour du losange de la référence.
    ["carte-color-shift", "Color shift", "La carte du Color shift : deux bouts de rampe qui pivotent autour de la r\xE9f\xE9rence.", formeLigne(4, 14, 40, 14, "axe") + formeChemin("M4 5L22 14L40 22", "trait-marque") + formeRond(4, 5, 2.6, "point") + formeRond(40, 22, 2.6, "point") + formeChemin("M22 10 L26 14 L22 18 L18 14 Z", "losange")],
    // Un texte posé sur un fond plein, et la coche de la garantie tenue.
    ["carte-garanties", "garanties", "La carte des garanties : un texte sur son fond, et la coche de la garantie tenue.", formeRect(4, 6, 20, 16, "aplat-marque", 2) + formeLigne(9, 14, 19, 14, "fond") + formeChemin("M28 14L32 19L40 8", "trait")],
    // Une fenêtre : sa barre, une ligne de texte et un bouton plein.
    ["carte-interface-de-test", "Interface de test", "La carte de l\u2019Interface de test : une fen\xEAtre, sa barre, une ligne et un bouton.", formeRect(4, 4, 36, 20, "fond", 2) + formeLigne(4, 9, 40, 9, "trait") + formeLigne(9, 14, 25, 14, "trait") + formeRect(9, 17, 14, 4, "aplat-marque", 2)],
    // Une page, et la pastille de son fond dans un coin.
    ["carte-fonds", "fonds", "La carte des fonds : une page, et la pastille de son fond.", formeRect(4, 4, 36, 20, "fond", 2) + formeRect(27, 13, 10, 8, "aplat-marque", 1.5)],
    // Soft et Vivid : un rond cerné, un rond plein.
    ["carte-intensites", "intensit\xE9s", "La carte des intensit\xE9s : Soft en rond cern\xE9, Vivid en rond plein.", formeRond(14, 14, 7, "trait-marque") + formeRond(30, 14, 7, "aplat-marque")],
    // La courbe de luminosité qui descend du clair au sombre, au-dessus de sa base.
    ["carte-courbes", "courbes", "La carte des courbes : la luminosit\xE9 qui descend du clair au sombre.", formeLigne(4, 24, 40, 24, "axe") + formeChemin("M4 5 C 16 6, 26 20, 40 21", "trait-marque") + formeRond(4, 5, 2, "aplat-marque") + formeRond(40, 21, 2, "aplat-marque")],
    // Des contrastes en barres, et le minimum en ligne tiretée.
    ["carte-minimums", "minimums", "La carte des minimums de contraste : des barres, et le minimum en ligne tiret\xE9e.", formeRect(7, 10, 5, 14, "aplat-marque") + formeRect(15, 14, 5, 10, "aplat-marque") + formeRect(23, 7, 5, 17, "aplat-marque") + formeRect(31, 17, 5, 7, "aplat-pale") + formeLigne(4, 13, 40, 13, "trait", ' stroke-dasharray="3 2"')],
    // Deux couleurs proches : deux ronds qui se recouvrent.
    ["carte-proches", "couleurs proches", "La carte des couleurs proches : deux ronds qui se recouvrent.", formeRond(17, 14, 8, "trait") + formeRond(27, 14, 8, "trait-marque")],
    // Un cadre de la planche : une rangée de pastilles, puis deux lignes de texte.
    ["carte-contenu", "contenu de la planche", "Un cadre de la planche : des pastilles, puis deux lignes de texte.", formeRect(4, 3, 36, 22, "fond", 2) + PASTILLES.map((rang) => formeRect(8 + rang * 6, 7, 4.6, 5, "aplat-marque")).join("") + formeLigne(8, 16, 36, 16, "trait") + formeLigne(8, 21, 28, 21, "trait")]
  ].map(([id, libelle, sens, trace]) => ({ id, famille: "pictogramme-palettes", libelle, sens, trace, grille: 44, hauteur: 28, mot: libelle }));
  var TEXTE_DE_L_ANALYSE_PERIMEE = "Le composant a chang\xE9 depuis l\u2019analyse.";
  var SIGNES_SANS_EMPLOI = [
    ...famille("types-figma", [
      ["type-color", "Color", GOUTTE, "Variable de type Color."],
      ["type-number", "Number", '<path d="M6.2 2.5 5 13.5M11 2.5l-1.2 11M2.8 6h10.7M2.5 10h10.7"/>', "Variable de type Number."],
      ["type-string", "String", '<path d="M4.5 4.5C3.4 5.3 3 6.5 3 8v3h2.6V8H3M10 4.5C8.9 5.3 8.5 6.5 8.5 8v3h2.6V8H8.5"/>', "Variable de type String."],
      ["type-boolean", "Boolean", BASCULE, "Variable de type Boolean."]
    ]),
    ...famille("usage-couleur", [
      ["usage-fill", "fill", "", "Couleur de fond d\u2019un layer."],
      ["usage-texte", "texte", tx("A", 9.5), "Couleur d\u2019un texte."],
      ["usage-icone", "ic\xF4ne", `<path d="${ETOILE}" fill="currentColor" stroke="none"/>`, "Couleur d\u2019une ic\xF4ne. L\u2019\xE9toile est le signe de l\u2019ic\xF4ne."],
      ["usage-stroke", "stroke", "", "Couleur d\u2019un contour."],
      ["champ-fill", "champ fill", '<rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>', "Le champ fill de Figma, cit\xE9 sans couleur : un carr\xE9 plein."],
      ["champ-stroke", "champ stroke", '<rect x="3.5" y="3.5" width="9" height="9" rx="2" stroke-width="2.2"/>', "Le champ stroke de Figma, cit\xE9 sans couleur : un carr\xE9 cern\xE9."],
      ["usage-effet", "shadow", '<rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1.5"/><path d="M13.5 5.5v7a1 1 0 0 1-1 1h-7"/>', "Couleur d\u2019un effet."],
      ["degrade", "d\xE9grad\xE9", '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><rect x="4.6" y="4.6" width="2.4" height="6.8" fill="currentColor" stroke="none"/><rect x="7.6" y="4.6" width="2" height="6.8" fill="currentColor" stroke="none" opacity=".55"/><rect x="10.2" y="4.6" width="1.4" height="6.8" fill="currentColor" stroke="none" opacity=".25"/>', "Un style de d\xE9grad\xE9. Pour une ombre, prendre `usage-effet`."],
      ["usage-inconnue", "couleur non lue", '<path d="M8 2s4.6 4.9 4.6 7.9a4.6 4.6 0 0 1-9.2 0C3.4 6.9 8 2 8 2z" stroke-dasharray="2 1.6"/>', "Couleur dont la valeur ne se r\xE9sout pas."]
    ]),
    ...famille("usage-nombre", [
      ["padding", "padding", padding("haut", "bas", "gauche", "droite"), "Les quatre c\xF4t\xE9s."],
      ["padding-x", "padding-x", padding("gauche", "droite"), "Left et right."],
      ["padding-y", "padding-y", padding("haut", "bas"), "Top et bottom."],
      ["padding-top", "padding-top", padding("haut"), "Top seul."],
      ["padding-right", "padding-right", padding("droite"), "Right seul."],
      ["padding-bottom", "padding-bottom", padding("bas"), "Bottom seul."],
      ["padding-left", "padding-left", padding("gauche"), "Left seul."],
      ["gap", "gap", '<rect x="2" y="3" width="4" height="10" rx="1"/><rect x="10" y="3" width="4" height="10" rx="1"/><path d="M7 8h2"/>', "\xC9cart entre les enfants d\u2019un auto layout."],
      ["width", "width", '<path d="M2 4v8M14 4v8M4.3 8h7.4M5.8 6.5 4.3 8l1.5 1.5M10.2 6.5 11.7 8l-1.5 1.5"/>', "Largeur fix\xE9e."],
      ["height", "height", '<path d="M4 2h8M4 14h8M8 4.3v7.4M6.5 5.8 8 4.3l1.5 1.5M6.5 10.2 8 11.7l1.5-1.5"/>', "Hauteur fix\xE9e."],
      ["taille-icone", "taille d\u2019ic\xF4ne", `<path d="M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5"/><path d="${ETOILE_PETITE}" fill="currentColor" stroke="none"/>`, "C\xF4t\xE9 d\u2019une ic\xF4ne."],
      ["radius", "radius", '<path d="M3 13.5V8.5a5.5 5.5 0 0 1 5.5-5.5h5"/>', "Rayon des coins."],
      ["stroke-weight", "stroke weight", '<path d="M2.5 3.8h11" stroke-width="1"/><path d="M2.5 7.8h11" stroke-width="1.9"/><path d="M2.5 12.2h11" stroke-width="2.8"/>', "\xC9paisseur d\u2019un contour."],
      ["opacity", "opacity", '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M2.5 2.5h5.5v5.5H2.5zM8 8h5.5v5.5H8z" fill="currentColor" stroke="none"/>', "Opacit\xE9 d\u2019un layer."]
    ]),
    ...famille("typographie", [
      ["text-style", "text style", tx("Aa", 10.5, 8, 12), "Style de texte de Figma."],
      ["font-family", "font family", tx("Ag", 10.5, 8, 11.6), "Famille de police."],
      ["font-size", "font size", tx("A", 5.5, 4.6, 12) + tx("A", 10.5, 10.6, 12), "Corps du texte."],
      ["font-weight", "font weight", tx("B", 11, 8, 12, 900), "Graisse."],
      ["line-height", "line height", '<path d="M2 4h7M2 8h7M2 12h7M12.5 3v10M11 4.5 12.5 3 14 4.5M11 11.5l1.5 1.5 1.5-1.5"/>', "Hauteur de ligne."],
      ["letter-spacing", "letter spacing", tx("AV", 7, 8, 8.5) + '<path d="M2.5 12.5h11M4 11l-1.5 1.5L4 14M12 11l1.5 1.5L12 14"/>', "Espace entre les lettres."]
    ]),
    ...famille("couche", [
      ["couche-primitives", "primitives", pile(0), "Valeurs brutes. Premi\xE8re collection."],
      ["couche-layout", "layout, typography, brands, utility", pile(1), "Valeurs partag\xE9es, lues dans primitives."],
      ["couche-theme", "theme", pile(2), "R\xF4les de couleur par mode."],
      ["couche-components", "components", pile(3), "Tokens d\u2019un composant. Derni\xE8re collection."]
    ]),
    ...famille("etat-token", [
      ["variable", "variable li\xE9e", `<path d="${HEXA}"/>`, "Une variable est li\xE9e. Signe de Figma."],
      ["existe", "existe", `<path d="${HEXA}"/><path d="m5.6 8.1 1.6 1.6 3.2-3.4"/>`, "La variable propos\xE9e existe d\xE9j\xE0."],
      ["a-creer", "\xE0 cr\xE9er", `<path d="${HEXA}" stroke-dasharray="2.2 1.6"/><path d="M8 5.6v4.8M5.6 8h4.8"/>`, "La pr\xE9paration cr\xE9era la variable."],
      ["en-dur", "valeur en dur", `<path d="${HEXA}" stroke-dasharray="2.2 1.6"/><path d="m4.5 11.5 7-7"/>`, "Aucune variable. La valeur est \xE9crite dans le layer."],
      ["alias", "alias", '<circle cx="3.5" cy="8" r="1.7" fill="currentColor"/><circle cx="12.5" cy="8" r="1.7" fill="currentColor"/><path d="M5.6 8h4.8"/>', "La variable renvoie \xE0 une autre."],
      ["library", "library", '<path d="M3 3.5A1.5 1.5 0 0 1 4.5 2h8.5v10H4.5A1.5 1.5 0 0 0 3 13.5zM3 13.5A1.5 1.5 0 0 0 4.5 15H13"/>', "Vient d\u2019une library publi\xE9e."],
      ["local", "locale", DOC, "Vient de ce fichier."],
      ["rompue", "cha\xEEne rompue", '<path d="M6.5 9.5 5 11a2.1 2.1 0 0 1-3-3l1.5-1.5M9.5 6.5 11 5a2.1 2.1 0 0 1 3 3l-1.5 1.5M5.5 2.5l.5 2M2.5 5.5l2 .5M10.5 13.5 10 11.5M13.5 10.5l-2-.5"/>', "Une variable de la cha\xEEne est introuvable."],
      ["ecart", "\xE9cart avec Figma", '<path d="M3 6.3h10M3 9.7h10M10.5 3l-5 10"/>', "Figma rend une autre valeur que la cha\xEEne."],
      ["mode", "mode", '<circle cx="8" cy="8" r="5.6"/><path d="M8 2.4a5.6 5.6 0 0 0 0 11.2z" fill="currentColor" stroke="none"/>', "Mode d\u2019une collection : Light, Dark."],
      ["scope", "scope", '<circle cx="8" cy="8" r="4.3"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"/>', "Scope de la variable, comme Figma le nomme."]
    ]),
    ...famille("rubrique-tokens", [
      ["nom", "nom", '<text x="8" y="11" font-size="7.5" text-anchor="middle" font-weight="650">a/b</text>', "Le nom d\u2019une variable, en segments s\xE9par\xE9s par des barres obliques."],
      ["valeurs", "valeurs", `<path d="${HEXA}"/><path d="M5.6 6.9h4.8M5.6 9.1h4.8"/>`, "Une valeur vide, ou deux variables de m\xEAme valeur."],
      ["couches", "couches", '<path d="M1.8 2.5h7.5M1.8 6.2h7.5M1.8 9.8h7.5M1.8 13.5h7.5"/><path d="M12.8 13V3.5M11.2 5.1l1.6-1.6 1.6 1.6"/>', "L\u2019ordre des couches. Chaque couche lit celle du dessus."],
      ["types", "types", '<rect x="2" y="2.2" width="5" height="5" rx="1"/><circle cx="11.5" cy="4.7" r="2.5"/><path d="M8 9.2l3.2 5H4.8z"/>', "Le type Figma d\u2019une variable (Color, Number, String, Boolean)."],
      ["rangement", "rangement", '<path d="M1.8 4.2a1 1 0 0 1 1-1h3.4l1.5 1.8h5.5a1 1 0 0 1 1 1v6.8a1 1 0 0 1-1 1H2.8a1 1 0 0 1-1-1z"/>', "Le dossier ou la collection o\xF9 la variable est rang\xE9e."]
    ]),
    ...famille("objet-figma", [
      ["component-set", "component set", '<rect x="1.2" y="1.2" width="13.6" height="13.6" rx="2" stroke-dasharray="2 1.6"/><path d="M8 3.6 9.4 5 8 6.4 6.6 5zM8 9.6 9.4 11 8 12.4 6.6 11zM5 6.6 6.4 8 5 9.4 3.6 8zM11 6.6 12.4 8 11 9.4 9.6 8z"/>', "Le jeu de variants : le cadre en pointill\xE9s de Figma autour du component."],
      ["component", "component", '<path d="M8 1.8 10.1 3.9 8 6 5.9 3.9zM8 10l2.1 2.1L8 14.2l-2.1-2.1zM3.9 5.9 6 8l-2.1 2.1L1.8 8zM12.1 5.9 14.2 8l-2.1 2.1L10 8z"/>', "Un composant principal. Signe de Figma."],
      ["variant", "variant", '<path d="M8 2.3 13.7 8 8 13.7 2.3 8z" fill="currentColor"/>', "Un variant du jeu."],
      ["instance", "instance", '<path d="M8 2.3 13.7 8 8 13.7 2.3 8z"/>', "Une instance, dont un composant imbriqu\xE9. Signe de Figma."],
      ["frame", "frame", '<path d="M5 2v12M11 2v12M2 5h12M2 11h12"/>', "Un frame."],
      ["group", "group", '<rect x="2.5" y="2.5" width="11" height="11" rx="1" stroke-dasharray="2 1.6"/>', "Un group."],
      ["section", "section", '<path d="M2.5 6h11v7.5h-11zM2.5 6V3h5v3"/>', "Une section de Figma, l\u2019\xE9tiquette pos\xE9e sur le canevas."],
      ["text", "text", TEXTE_T, "Un layer texte."],
      ["rectangle", "rectangle", '<rect x="3" y="3" width="10" height="10" rx="1"/>', "Un rectangle."],
      ["ellipse", "ellipse", '<circle cx="8" cy="8" r="5.2"/>', "Une ellipse."],
      ["line", "line", '<path d="M3.5 12.5 12.5 3.5"/>', "Une ligne."],
      ["polygon", "polygon", '<path d="M8 3 13.5 12.5h-11z"/>', "Un polygone."],
      ["star", "star", '<path d="m8 2.6 1.6 3.4 3.7.5-2.7 2.6.7 3.7L8 11l-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z"/>', "Une \xE9toile."],
      ["boolean", "boolean", '<rect x="2.5" y="2.5" width="7" height="7"/><rect x="6.5" y="6.5" width="7" height="7"/>', "Une op\xE9ration bool\xE9enne : deux formes combin\xE9es."],
      ["vector", "vector", '<path d="M3.5 11C3.5 5 12.5 11 12.5 5"/><rect x="2" y="11" width="3" height="3"/><rect x="11" y="2" width="3" height="3"/>', "Un trac\xE9 vectoriel : une courbe de B\xE9zier et ses deux points d\u2019ancrage, comme l\u2019outil Plume de Figma."],
      ["slot", "slot", EMPLACEMENT, "Un emplacement \xE0 remplir."],
      ["selection", "s\xE9lection de Figma", '<rect x="3.5" y="3.5" width="9" height="9"/><path d="M2 2h3v3H2zM11 2h3v3h-3zM2 11h3v3H2zM11 11h3v3h-3z" fill="currentColor" stroke="none"/>', "Les layers que le plugin a s\xE9lectionn\xE9s."]
    ]),
    ...famille("property", [
      ["prop-variant", "variant property", '<path d="M8 2.3 13.7 8 8 13.7 2.3 8z"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/>', "Property de variant : Severity, Variant."],
      ["prop-swap", "instance swap", '<path d="M8 4.6 11.4 8 8 11.4 4.6 8z"/><path d="M2.3 6.2A6 6 0 0 1 11 2.6M13.7 9.8A6 6 0 0 1 5 13.4"/>', "Property d\u2019\xE9change d\u2019instance."]
    ]),
    ...famille("regles", [
      ["regles", "instance de r\xE8gles", '<rect x="3" y="2" width="10" height="12" rx="1.5"/><path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3"/>', "L\u2019instance .componentRules pos\xE9e \xE0 c\xF4t\xE9 du composant."],
      ["tag-usage", "@usage", '<path d="M2.5 4h11M2.5 8h11M2.5 12h7"/>', "Quand employer le composant. Section G\xC9N\xC9RAL."],
      ["tag-do", "@do", '<circle cx="8" cy="8" r="5.8"/><path d="m5.3 8.2 1.8 1.8 3.6-3.8"/>', "Un emploi recommand\xE9. Gris : le vert dit un changement."],
      ["tag-dont", "@dont", '<circle cx="8" cy="8" r="5.8"/><path d="m5.9 5.9 4.2 4.2M10.1 5.9l-4.2 4.2"/>', "Un emploi \xE0 \xE9viter. Gris : le rouge dit un retrait."],
      ["tag-pairs", "@pairs", '<circle cx="6" cy="8" r="4"/><circle cx="10" cy="8" r="4"/>', "Un composant qui va avec celui-ci."],
      ["tag-icons", "@icons", `<path d="${ETOILE}"/>`, "Ic\xF4nes admises. L\u2019\xE9toile de l\u2019ic\xF4ne. Section ICONES."],
      ["tag-default", "@default", '<path d="M8 14.5V9.5M4.8 9.5h6.4L10 7.3V3H6v4.3z"/>', "Valeur par d\xE9faut d\u2019une property."],
      ["modifiable", "modifiable", '<path d="M10.5 2.5l3 3-8 8h-3v-3zM9 4l3 3"/>', "Le d\xE9veloppeur peut changer la valeur."],
      ["strict", "strict", '<rect x="3.5" y="7" width="9" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>', "La valeur est impos\xE9e."],
      ["a-completer", "[\xC0 compl\xE9ter]", tx("\u2026", 11, 8, 10.5), "Texte d\u2019aide pas encore r\xE9dig\xE9. Il ne part pas dans le contrat."]
    ]),
    ...famille("type-de-terme", [
      ["remplace", "remplace", '<path d="M2.5 4.5h7M2.5 11.5h7M9.5 4.5 13 8l-3.5 3.5M13 8H6"/>', "Le terme remplace un autre terme."],
      ["sans-regle", "sans r\xE8gle", '<circle cx="8" cy="8" r="5.5" stroke-dasharray="2.2 2"/>', "Aucune r\xE8gle ne d\xE9cide ce terme."]
    ]),
    ...famille("proposition", [
      ["correction", "correction", '<path d="M10.4 2.1a3.4 3.4 0 0 0-3.9 4.6L2.3 10.9a1.4 1.4 0 0 0 2 2l4.2-4.2a3.4 3.4 0 0 0 4.6-3.9l-2.1 2.1-1.9-.5-.5-1.9z"/>', "Le plugin l\u2019applique."],
      ["question", "question", tx("?", 12, 8, 12.4, 700), "Le designer choisit. Le type de terme \xAB \xC0 trancher \xBB la reprend en ambre : la teinte vient du lecteur, pas du trac\xE9."],
      ["a-faire", "\xE0 faire dans Figma", '<path d="M3.5 2.5 12.8 7.6 8.6 8.8 6.6 13z"/>', "Le designer agit dans Figma."],
      ["modele", "copie d\u2019un mod\xE8le", '<rect x="5" y="5" width="9" height="9" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/>', "Les liaisons d\u2019un variant juste copi\xE9es aux autres."],
      ["ignore", "ignor\xE9", '<path d="M1.8 8s2.3-4.2 6.2-4.2S14.2 8 14.2 8s-2.3 4.2-6.2 4.2S1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.8"/><path d="M2.8 13.2 13.2 2.8"/>', "Le constat ne sera plus propos\xE9."],
      ["plus-tard", "plus tard", '<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 1.5"/>', "La question attend."],
      ["applique", "appliqu\xE9", '<path d="m3 8.5 3.2 3.2L13 4.5"/>', "L\u2019\xE9criture a r\xE9ussi."],
      ["defait", "d\xE9fait", '<path d="M5.5 3.5 2.5 6.5l3 3M2.5 6.5h7a4 4 0 0 1 0 8H7"/>', "Le designer a fait Ctrl+Z."],
      ["perime", "analyse p\xE9rim\xE9e", '<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.3v3h-3"/>', TEXTE_DE_L_ANALYSE_PERIMEE],
      ["information", "information", '<circle cx="8" cy="8" r="5.8"/><path d="M8 7.2v4.2"/><circle cx="8" cy="4.8" r=".6" fill="currentColor" stroke="none"/>', "Ce que l\u2019analyse n\u2019a pas mesur\xE9 ; aucun geste attendu."]
    ]),
    ...famille("accessibilite", [
      ["contraste", "paire de contraste", '<rect x="2" y="2" width="8" height="8" rx="1" fill="currentColor"/><rect x="6" y="6" width="8" height="8" rx="1"/>', "Un texte ou une ic\xF4ne sur son fond."],
      ["focus", "anneau de focus", '<rect x="4.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="1.5" y="1.5" width="13" height="13" rx="3" stroke-dasharray="2 1.6"/>', "Le contour du focus clavier."],
      ["cible", "cible tactile", '<circle cx="8" cy="8" r="2" fill="currentColor"/><circle cx="8" cy="8" r="5.7"/>', "La surface qu\u2019un doigt touche."]
    ]),
    ...famille("palettes", [
      ["palette", "palette", '<rect x="1.5" y="4" width="4.3" height="8" rx="1" fill="currentColor" opacity=".35" stroke="none"/><rect x="5.85" y="4" width="4.3" height="8" fill="currentColor" opacity=".65" stroke="none"/><rect x="10.2" y="4" width="4.3" height="8" rx="1" fill="currentColor" stroke="none"/>', "Une palette de primitives."],
      ["cran", "cran", '<path d="M2 13.5h3v-3h3v-3h3v-3h3"/>', "Un pas de la palette : 50 \xE0 950."]
    ]),
    ...famille("publication", [
      ["depot", "d\xE9p\xF4t", '<rect x="2.5" y="2" width="11" height="12" rx="1.2"/><path d="M5 2v12M8 5.2 6.5 6.7 8 8.2M10.5 5.2 12 6.7l-1.5 1.5"/>', "Un d\xE9p\xF4t GitHub ou GitLab. Pour un fichier du d\xE9p\xF4t, prendre `fichier`."],
      ["telecharger", "t\xE9l\xE9charger", '<path d="M8 2v8M4.8 6.8 8 10l3.2-3.2M2.5 10v3.5h11V10"/>', "T\xE9l\xE9charge un artefact sur ce poste. Pour un d\xE9p\xF4t distant, prendre `depot`."],
      ["contrat", "contrat de composant", DOC + tx("{}", 5.5, 8.2, 12), "Le .contract.json publi\xE9."],
      ["dtcg", "tokens DTCG", '<path d="M8 1.5 13.5 4.4 8 7.3 2.5 4.4z"/><path d="m2.5 8 5.5 2.9L13.5 8M2.5 11.6l5.5 2.9 5.5-2.9"/>', "Les tokens export\xE9s."],
      ["css", "feuille CSS", DOC + tx("#", 6, 8.2, 12.2), "La feuille des custom properties."],
      ["fusion", "demande de fusion", '<circle cx="4" cy="3.5" r="1.6"/><circle cx="4" cy="12.5" r="1.6"/><circle cx="12" cy="12.5" r="1.6"/><path d="M4 5.1v5.8M4 6.5c0 3.5 8 2 8 4.4"/>', "La pull request ou la merge request ouverte."],
      ["fichier", "fichier du d\xE9p\xF4t", '<path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/>', "Un fichier du d\xE9p\xF4t : ucm.config.json, un contrat."],
      ["version", "version du kit", '<path d="M2 2h6l6 6-6 6-6-6z"/><circle cx="5.5" cy="5.5" r="1"/>', "Le num\xE9ro de @ucm-kit/core."]
    ]),
    ...famille("verdict-palettes", [
      ["butee", "but\xE9e", '<path d="M2.5 8h9M12.5 3.5v9"/>', "Une valeur qui s\u2019arr\xEAte sur la borne que le calcul de la palette impose."],
      ["reference", "r\xE9f\xE9rence", '<path d="M8 2.2 13.8 8 8 13.8 2.2 8z" fill="currentColor"/>', "La couleur de r\xE9f\xE9rence de la palette, \xE0 son cran."],
      ["confondus", "presque identiques", '<path d="M2 6.2q1.5-2 3 0t3 0 3 0 3 0M2 10.8q1.5-2 3 0t3 0 3 0 3 0"/>', "Soft et Vivid se confondent \xE0 un cran."]
    ]),
    ...pictogrammes,
    ...famille("interface", [
      ["chevron", "chevron", '<path d="M4 6 8 10 12 6"/>', "Un trac\xE9 qui pointe vers le bas ; le lecteur le tourne pour les trois autres sens."],
      ["fermer", "fermer", '<path d="M4.8 4.8l6.4 6.4M11.2 4.8l-6.4 6.4"/>', "Ferme le panneau, le message ou la fen\xEAtre."],
      ["lien-externe", "lien externe", '<path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"/>', "Ouvre une page hors du plugin."],
      ["reglages", "r\xE9glages", ENGRENAGE, "Ouvre la configuration du plugin."],
      ["poignee", "poign\xE9e de taille", '<path d="M15 6 L6 15 M15 11 L11 15"/>', "Coin que le designer tire pour changer la taille de la fen\xEAtre."],
      ["loupe", "loupe", '<circle cx="6.8" cy="6.8" r="4.9"/><path d="m10.5 10.5 4.3 4.3"/>', "Recherche."],
      ["tout-replier", "tout replier", '<path d="M4 2.5l4 3.5 4-3.5M4 13.5l4-3.5 4 3.5"/>', "Replie toutes les sections sauf celle qui est ouverte."],
      ["panneau-lateral", "panneau lat\xE9ral", '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M10 2.5v11"/>', "Montre ou masque le panneau lat\xE9ral."],
      ["synchroniser", "synchroniser", '<path d="M13.5 6.5A5.5 5.5 0 0 0 3.2 5M2.5 2.5v2.7h2.7M2.5 9.5A5.5 5.5 0 0 0 12.8 11M13.5 13.5v-2.7h-2.7"/>', "Relit l\u2019\xE9tat de Figma."],
      ["menu", "menu", '<circle cx="3" cy="8" r=".9" fill="currentColor"/><circle cx="8" cy="8" r=".9" fill="currentColor"/><circle cx="13" cy="8" r=".9" fill="currentColor"/>', "Ouvre les autres actions d\u2019une ligne."],
      ["ajouter", "ajouter", '<path d="M8 3v10M3 8h10"/>', "Ajoute un \xE9l\xE9ment."],
      ["retirer", "retirer", '<path d="M3 8h10"/>', "Retire un \xE9l\xE9ment."],
      ["modifie", "modifi\xE9", '<path d="m4 10.5 6.5-6.5 2 2L6 12.5l-3 .5zM9.5 5l2 2"/>', "Une valeur qui change. Pour un nom qui change, prendre `avant-apres`."],
      ["avant-apres", "avant, apr\xE8s", '<path d="M3.2 8h8.8M8.8 4.8 12 8l-3.2 3.2"/>', "Va d\u2019une valeur d\u2019avant \xE0 la valeur d\u2019apr\xE8s."],
      ["separateur", "s\xE9parateur de chemin", '<path d="m6 3.5 4.5 4.5L6 12.5"/>', "S\xE9pare deux niveaux d\u2019un chemin."],
      ["vide", "vide", '<path d="M8 1.5 14.5 8 8 14.5 1.5 8z" stroke-dasharray="1.1 1.1"/>', "Rien \xE0 montrer dans cette vue."]
    ]).map((signe) => signe.id === "reglages" ? { ...signe, grille: 512 } : signe)
  ];
  var GLYPHES_DES_SIGNES = {
    fermer: "\xD7",
    "avant-apres": "\u2192",
    menu: "\u22EF",
    ajouter: "+",
    retirer: "\u2212",
    separateur: "\u203A",
    ecart: "\u2260",
    butee: "\u22A3",
    reference: "\u25C6",
    confondus: "\u2248"
  };
  var SIGNES = SIGNES_SANS_EMPLOI.map((signe) => {
    const emploi = EMPLOIS[signe.id];
    if (!emploi)
      throw new Error(`Le signe \xAB ${signe.id} \xBB n\u2019a pas d\u2019emploi : ajouter son entr\xE9e \xE0 EMPLOIS.`);
    const glyphe = GLYPHES_DES_SIGNES[signe.id];
    return glyphe === void 0 ? { ...signe, emploi } : { ...signe, emploi, glyphe };
  });
  function svgDuSigne(id, taille = 16) {
    var _a2, _b2;
    const signe = SIGNES.find((candidat) => candidat.id === id);
    if (!signe)
      throw new Error(`Signe inconnu : \xAB ${id} \xBB. Les identifiants admis sont ceux de SIGNES.`);
    const largeur = (_a2 = signe.grille) !== null && _a2 !== void 0 ? _a2 : 16;
    const hauteur = (_b2 = signe.hauteur) !== null && _b2 !== void 0 ? _b2 : largeur;
    const hauteurRendue = Math.round(taille * hauteur / largeur * 100) / 100;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${taille}" height="${hauteurRendue}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${signe.trace}</svg>`;
  }

  // packages/kit/dist/referentiel/layers.js
  var MOTS_D_ICONE = ["icon", "ic\xF4ne", "glyph", "pictogram", "symbol"];
  var sansAccent = (texte) => texte.normalize("NFD").replace(/\p{M}/gu, "");
  var MOTS = new Set(MOTS_D_ICONE.map((mot) => sansAccent(mot)));

  // packages/kit/dist/referentiel/questions.js
  var _a;
  var _b;
  var _c;
  var comparer = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  var termesUcm = new Set([...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre2) => registre2.termes.map((terme) => terme.id.toLowerCase())));
  var ucmDeLaForme = /* @__PURE__ */ new Map();
  for (const registre2 of [...REGISTRES, ...REGISTRES_ARCHITECTURE])
    for (const terme of registre2.termes)
      for (const tolere of (_a = terme.toleres) !== null && _a !== void 0 ? _a : []) {
        const forme2 = tolere.toLowerCase();
        if (forme2 === terme.id.toLowerCase() || termesUcm.has(forme2))
          continue;
        ucmDeLaForme.set(forme2, ((_b = ucmDeLaForme.get(forme2)) !== null && _b !== void 0 ? _b : /* @__PURE__ */ new Set()).add(terme.id.toLowerCase()));
      }
  var ucmDuSynonyme = /* @__PURE__ */ new Map();
  for (const groupe of [...SYNONYMES_COURANTS.map((membres) => [...membres]), ...Object.entries(ABREVIATIONS).map(([court, long]) => [court, long])]) {
    const ucm = groupe.filter((mot) => termesUcm.has(mot));
    for (const mot of groupe)
      if (!termesUcm.has(mot))
        ucmDuSynonyme.set(mot, /* @__PURE__ */ new Set([...(_c = ucmDuSynonyme.get(mot)) !== null && _c !== void 0 ? _c : [], ...ucm]));
  }
  var singuliersDesComposes = /* @__PURE__ */ new Map();
  for (const composee of [...termesCompose()])
    for (const fin of ["s", "es"])
      singuliersDesComposes.set(composee + fin, composee);
  function clePaire(a, b) {
    return `paire:${[a, b].sort(comparer).join("|")}`;
  }
  var distinctsDuDictionnaire = new Set(MOTS_DISTINCTS.map(([a, b]) => clePaire(a, b)));
  var formesDuDictionnaire = new Set(FORMES_D_UN_MEME_MOT.map(([a, b]) => clePaire(a, b)));

  // packages/kit/dist/referentiel/mentions.js
  var SIGNES_DES_CHAMPS2 = {
    fill: "champ-fill",
    stroke: "champ-stroke",
    radius: "radius",
    height: "height",
    width: "width",
    padding: "padding",
    "padding-x": "padding-x",
    gap: "gap",
    opacity: "opacity",
    "couleur du texte": "usage-texte",
    "couleur de l\u2019ic\xF4ne": "usage-icone",
    effet: "usage-effet",
    "\xE9paisseur du stroke": "stroke-weight",
    "font size": "font-size"
  };
  var SIGNES_DES_SCOPES2 = {
    "Show in all": "scope",
    "All fills": SIGNES_DES_CHAMPS2.fill,
    "Frame fill": SIGNES_DES_CHAMPS2.fill,
    "Shape fill": SIGNES_DES_CHAMPS2.fill,
    "Text fill": SIGNES_DES_CHAMPS2["couleur du texte"],
    Stroke: SIGNES_DES_CHAMPS2.stroke,
    Effects: SIGNES_DES_CHAMPS2.effet,
    "Corner radius": SIGNES_DES_CHAMPS2.radius,
    "Width and height": SIGNES_DES_CHAMPS2.width,
    Gap: SIGNES_DES_CHAMPS2.gap,
    "Stroke weight": SIGNES_DES_CHAMPS2["\xE9paisseur du stroke"],
    Opacity: SIGNES_DES_CHAMPS2.opacity,
    "Font size": SIGNES_DES_CHAMPS2["font size"]
  };

  // packages/plugin-socle/src/ui/Signe.ts
  var ESPACE_SVG = "http://www.w3.org/2000/svg";
  var OUVERTURE_DU_SVG = /^<svg\b([^>]*)>/u;
  var ELEMENT_DU_TRACE = /<(path|rect|circle|text)\b([^>]*?)(?:\/>|>([^<]*)<\/\1>)/gu;
  var ATTRIBUT = /([\w:-]+)="([^"]*)"/gu;
  var attributsDe = (source) => [...source.matchAll(ATTRIBUT)].map(([, nom, valeur]) => [nom, valeur]);
  function creerSvgDuSigne(id, taille, { epaisseur } = {}) {
    const source = svgDuSigne(id, taille);
    const ouverture = OUVERTURE_DU_SVG.exec(source);
    if (!ouverture) throw new Error(`Le SVG du signe \xAB ${id} \xBB n'a pas la forme attendue.`);
    const trace = source.slice(ouverture[0].length, source.length - "</svg>".length);
    const svg = document.createElementNS(ESPACE_SVG, "svg");
    for (const [nom, valeur] of attributsDe(ouverture[1])) {
      if (nom === "xmlns") continue;
      svg.setAttribute(nom, nom === "stroke-width" && epaisseur !== void 0 ? String(epaisseur) : valeur);
    }
    let reconnu = 0;
    for (const [element, balise, attributs, texte] of trace.matchAll(ELEMENT_DU_TRACE)) {
      reconnu += element.length;
      const noeud = document.createElementNS(ESPACE_SVG, balise);
      for (const [nom, valeur] of attributsDe(attributs)) noeud.setAttribute(nom, valeur);
      if (texte !== void 0) noeud.textContent = texte;
      svg.append(noeud);
    }
    if (reconnu !== trace.length) throw new Error(`Le trac\xE9 du signe \xAB ${id} \xBB emploie un \xE9l\xE9ment que le socle ne sait pas poser.`);
    return svg;
  }
  var IDENTIFIANTS_DE_GLYPHES = ["fermer", "avant-apres", "menu", "ajouter", "retirer", "separateur", "ecart"];
  var GLYPHES = Object.fromEntries(IDENTIFIANTS_DE_GLYPHES.map((id) => {
    const glyphe = SIGNES.find((signe) => signe.id === id)?.glyphe;
    if (glyphe === void 0) throw new Error(`Le signe \xAB ${id} \xBB n'a pas de glyphe dans le kit.`);
    return [id, glyphe];
  }));
  function glypheDe(id) {
    return GLYPHES[id];
  }

  // packages/plugin-socle/src/ui/Chevron.ts
  function creerChevron(sens) {
    const svg = creerSvgDuSigne("chevron", 12);
    svg.setAttribute("class", "chevron-svg");
    if (sens === "ouvert") svg.classList.add("ouvert");
    if (sens === "replie") svg.classList.add("replie");
    if (sens === "suivant") svg.classList.add("suivant");
    if (sens === "retour") svg.classList.add("retour");
    return svg;
  }

  // packages/plugin-socle/src/ui/Mention.ts
  var COTE_DU_SIGNE = 11;
  function creerSigneDeMention(id) {
    const element = document.createElement("span");
    element.className = "mention-signe";
    element.append(creerSvgDuSigne(id, COTE_DU_SIGNE));
    return element;
  }
  function point() {
    const element = document.createElement("span");
    element.className = "mention-point";
    return element;
  }
  function coupure() {
    return document.createElement("wbr");
  }
  function separateur() {
    const element = document.createElement("span");
    element.className = "mention-sep";
    element.textContent = glypheDe("separateur");
    return element;
  }
  function poserLeRole(element, role) {
    if (role === "sujet") element.classList.add("mention-sujet");
    if (role === "piece") element.classList.add("mention-piece");
    if (role === "dependance") element.classList.add("mention-dependance");
    if (role === "layer") element.classList.add("mention-layer");
    if (role === "mode") element.classList.add("mention-mode");
    if (role === "champ") element.classList.add("mention-champ");
    if (role === "role") element.classList.add("mention-role");
    if (role === "token") element.classList.add("mention-token");
    if (role === "variable") element.classList.add("mention-variable");
    if (role === "collection") element.classList.add("mention-collection");
    if (role === "scope") element.classList.add("mention-scope");
    if (role === "en-dur") element.classList.add("mention-en-dur");
    if (role === "palette") element.classList.add("mention-palette");
    if (role === "fichier") element.classList.add("mention-fichier");
  }
  function poserLEncreDuPorteur(element, role) {
    if (role === "sujet") element.classList.add("mention-porteur-sujet");
    if (role === "piece") element.classList.add("mention-porteur-piece");
    if (role === "dependance") element.classList.add("mention-porteur-dependance");
  }
  function ecrireLaValeur(element, texte) {
    const egal = texte.indexOf("=");
    if (egal > 0) {
      const propriete = document.createElement("span");
      propriete.className = "mention-propriete";
      propriete.textContent = texte.slice(0, egal + 1);
      element.append(propriete, document.createTextNode(texte.slice(egal + 1)));
      return;
    }
    element.append(document.createTextNode(texte));
  }
  function partiesDeChemin(segment2) {
    const parties = segment2.parties ?? [{ texte: segment2.texte }];
    return parties.flatMap((partie, rang) => {
      const element = document.createElement("span");
      element.className = "mention-partie";
      if (rang === parties.length - 1) element.classList.add("mention-partie-fin");
      if (partie.marque === "retire") element.classList.add("mention-partie-retire");
      if (partie.marque === "retenu") element.classList.add("mention-partie-retenu");
      if (partie.marque === "cause") element.classList.add("mention-partie-cause");
      element.textContent = partie.texte;
      return rang === 0 ? [element] : [document.createTextNode("/"), coupure(), element];
    });
  }
  function segmentDeMention(segment2) {
    const element = document.createElement("span");
    element.className = "mention-seg";
    if (segment2.genre === "compte") element.classList.add("mention-compte");
    if (segment2.signe !== void 0) element.append(creerSigneDeMention(segment2.signe));
    if (segment2.genre === "nom") {
      if (segment2.role === "palette") element.append(point());
      const nom = document.createElement("span");
      nom.className = "mention-nom";
      nom.textContent = segment2.texte;
      element.append(nom);
    } else if (segment2.genre === "chemin") {
      element.append(...partiesDeChemin(segment2));
    } else if (segment2.genre === "collection") {
      element.classList.add("mention-collection-seg");
      element.append(document.createTextNode(segment2.texte));
    } else if (segment2.genre === "compte") {
      element.append(document.createTextNode(segment2.texte));
      const deplier = document.createElement("span");
      deplier.className = "mention-deplier";
      deplier.append(creerChevron());
      element.append(deplier);
    } else {
      ecrireLaValeur(element, segment2.texte);
    }
    return element;
  }
  function pastilleDeLayer(segments) {
    const pastille = document.createElement("span");
    pastille.className = "mention-seg";
    segments.forEach((segment2, rang) => {
      const element = document.createElement("span");
      if (segment2.genre === "ellipse") {
        element.className = "mention-ellipse";
        element.textContent = segment2.texte;
      } else if (segment2.genre === "porteur") {
        poserLEncreDuPorteur(element, segment2.role);
        if (segment2.signe !== void 0) element.append(creerSigneDeMention(segment2.signe));
        element.append(document.createTextNode(segment2.texte));
      } else {
        element.className = "mention-fin";
        if (segment2.signe !== void 0) element.append(creerSigneDeMention(segment2.signe));
        const nom = document.createElement("span");
        nom.className = "mention-nom";
        nom.textContent = segment2.texte;
        element.append(nom);
      }
      pastille.append(element);
      if (rang < segments.length - 1) pastille.append(separateur(), coupure());
    });
    return pastille;
  }
  function creerMention(mention) {
    const racine = document.createElement(mention.liste ? "button" : "span");
    racine.className = "mention";
    poserLeRole(racine, mention.role);
    if (mention.liste) {
      racine.type = "button";
      racine.setAttribute("aria-expanded", "false");
    }
    if (mention.survol !== void 0) racine.setAttribute("title", mention.survol);
    if (mention.attendu) racine.classList.add("mention-role-attendu");
    if (mention.sorte === "palette") {
      if (mention.couleurs !== void 0) {
        racine.style.setProperty("--fond-de-mention", mention.couleurs.fond);
        racine.style.setProperty("--encre-de-mention", mention.couleurs.encre);
        racine.style.setProperty("--point-de-mention", mention.couleurs.point);
      }
    }
    if (mention.sorte === "layer") {
      racine.append(pastilleDeLayer(mention.segments));
      return racine;
    }
    mention.segments.forEach((segment2, rang) => {
      if (rang > 0) racine.append(coupure());
      racine.append(segmentDeMention(segment2));
    });
    return racine;
  }

  // docs/notes/Recherches/Constats plus précis/Maquettes/mentions.ts
  window.MENTIONS = {
    collection: (nom) => creerMention(mentionDeCollection(nom)),
    variable: (collection, chemin) => creerMention(mentionDeVariable(collection, chemin)),
    mode: (collection, mode) => creerMention(mentionDeMode([{ collection, mode, modesDeLaCollection: 2, changeLeResultat: true }])),
    palette: (nom, rampe2) => creerMention(mentionDePalette(nom, rampe2 ? { rampe: rampe2 } : {}))
  };
})();
