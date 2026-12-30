/**
 * `ucm tokens css` : la feuille CSS des tokens, écrite depuis `tokens.json`.
 *
 * La base se déclare sur `:root`. Chaque axe de modes reçoit une règle par mode
 * sur ses feuilles, une règle commune sur le reste de son cône, et un
 * croisement `@scope` pour chaque feuille d'un autre axe que ce cône atteint.
 * Toutes les règles ont la spécificité `(0,1,0)` et la feuille se charge hors
 * couche : entre deux attributs imbriqués, la proximité de `@scope` départage.
 * `tests/cascade/` le vérifie dans Chromium, Firefox et WebKit.
 *
 * Codes : 0 feuille écrite, 1 fichier de tokens refusé, 2 invocation ou
 * configuration fautive. Un refus laisse la feuille précédente en place.
 */
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import {
  EXTENSION_ALIAS_OPACITE_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_AXES_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SURCHARGES_TOKENS,
  EXTENSION_STYLE_FIGMA,
  MODE_DE_BASE,
  NOM_CONFIGURATION,
  PREFIXE_DES_INTERMEDIAIRES,
  attributDeMode,
  axeDesExtensions,
  etatDuFormatDeTokens,
  tokenCssVariable,
  valeurDuToken,
  referencesDtcgDansValeur,
  resoudreReferencesDtcg,
  casseEnCss,
  chasseDuStyle,
  estStyleItalique,
} from "@ucm-kit/core/format";
import {
  axesDeTokens,
  cheminDeReference,
  collecterReferences,
  contextesDesAxes,
  conesDesAxes,
  cyclesActifs,
  entreeAliasOpacite,
  indexerTokensDtcg,
  lireConfiguration,
  libelleNombre,
  lireJsonDuDepot,
  refusDesNomsCss,
  sansEchantillon,
} from "@ucm-kit/core/lecteurs";
import { FORMES_ANCIENNES_DES_COLLECTIONS } from "@ucm-kit/core/referentiel";

import { contratsDuDossier } from "./contrats.mjs";

export const USAGE_TOKENS = "ucm tokens css --out <fichier> [--sans-modes]\nucm tokens references [--verifier] <fichiers…>\nucm tokens sorties";
/** Les sous-commandes de `ucm tokens`, seule liste que l'aiguillage et les messages lisent. */
export const SOUS_COMMANDES_TOKENS = ["css", "references", "sorties"];
export const SOUS_COMMANDES_ATTENDUES = `ucm tokens attend une sous-commande : ${SOUS_COMMANDES_TOKENS.slice(0, -1).join(", ")} ou ${SOUS_COMMANDES_TOKENS.at(-1)}.`;

const possede = (objet, cle) => Object.prototype.hasOwnProperty.call(objet, cle);
const objet = (valeur) => typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);
const fini = (valeur) => typeof valeur === "number" && Number.isFinite(valeur);

/**
 * Une chaîne CSS entre guillemets. Les guillemets et les antislashs s'échappent,
 * et les trois caractères qui ferment une chaîne CSS, saut de ligne, retour et
 * saut de page, s'écrivent par leur code.
 */
function chaineCss(texte) {
  const echappe = texte
    .replace(/\\/g, "\\\\")
    .replace(/"/g, "\\\"")
    .replace(/\n/g, "\\a ")
    .replace(/\r/g, "\\d ")
    .replace(/\f/g, "\\c ");
  return `"${echappe}"`;
}

/**
 * L'écriture CSS d'un littéral de ce `$type`, ou `null` quand sa forme n'est pas celle du format. Une couleur, une
 * dimension et une durée rendent `{ refus }`, la phrase de `valeurDuToken` qui dit ce que le format attend.
 */
function litteral(type, valeur, repliDeFamille) {
  switch (type) {
    case "color": {
      const lue = valeurDuToken("color", valeur);
      if ("refus" in lue) return { refus: lue.refus.texte };
      const { colorSpace, components, alpha } = lue.valeur;
      return `color(${colorSpace} ${components.join(" ")} / ${alpha})`;
    }
    case "dimension": {
      const lue = valeurDuToken("dimension", valeur);
      return "refus" in lue ? { refus: lue.refus.texte } : `${lue.valeur.value}px`;
    }
    case "duration": {
      const lue = valeurDuToken("duration", valeur);
      return "refus" in lue ? { refus: lue.refus.texte } : `${lue.valeur.value}s`;
    }
    case "cubicBezier": {
      const courbe = Array.isArray(valeur) && valeur.length === 4 && valeur.every(fini)
        && valeur[0] >= 0 && valeur[0] <= 1 && valeur[2] >= 0 && valeur[2] <= 1;
      return courbe ? `cubic-bezier(${valeur.join(", ")})` : null;
    }
    case "number":
      return fini(valeur) ? String(valeur) : null;
    case "fontFamily": {
      const familles = typeof valeur === "string" ? [valeur] : valeur;
      const lisibles = Array.isArray(familles) && familles.length > 0
        && familles.every((famille) => typeof famille === "string" && famille !== "");
      if (!lisibles) return null;
      return [...familles.map(chaineCss), ...(repliDeFamille ? [repliDeFamille] : [])].join(", ");
    }
    case "string":
      return typeof valeur === "string" ? chaineCss(valeur) : null;
    case "boolean":
      return typeof valeur === "boolean" ? String(valeur) : null;
    case "inset":
      return typeof valeur === "boolean" ? (valeur ? "inset" : " ") : null;
    default:
      return null;
  }
}

/** Les noms de style de police que la référence atteint, dans `$value`, chaque mode et chaque surcharge de collection étendue de chaque maillon. */
function nomsDeStyleAtteints(reference, index, vus = new Set()) {
  const chemin = cheminDeReference(reference);
  if (chemin === null) return typeof reference === "string" ? [reference] : [];
  if (vus.has(chemin)) return [];
  vus.add(chemin);
  const feuille = index.get(chemin);
  if (feuille === undefined) return [];
  const surcharges = Object.values(feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS] ?? {}).flatMap((parMode) => Object.values(parMode ?? {}));
  const valeurs = [feuille.$value, ...Object.values(feuille.$extensions?.[EXTENSION_MODES_TOKENS] ?? {}), ...surcharges];
  return valeurs.flatMap((valeur) => nomsDeStyleAtteints(valeur, index, vus));
}

/** L'espace colorimétrique du premier arrêt lisible, littéral ou cité ; `srgb` par défaut. */
function espaceDesArrets(arrets, index) {
  for (const arret of arrets) {
    let couleur = arret?.color;
    // Les chemins vus arrêtent un cycle ; une chaîne d'alias se suit jusqu'au bout, comme la résolution des valeurs.
    const vus = new Set();
    for (let chemin = cheminDeReference(couleur); chemin !== null && !vus.has(chemin); chemin = cheminDeReference(couleur)) {
      vus.add(chemin);
      couleur = index.get(chemin)?.$value;
    }
    if (couleur?.colorSpace === "display-p3") return "display-p3";
    if (couleur?.colorSpace === "srgb") return "srgb";
  }
  return "srgb";
}

const TYPES_COMPOSES = ["typography", "shadow", "gradient"];

/**
 * Vrai quand la feuille déclare le nom CSS du token lui-même. Un style de texte se déclare par champ (`--nom-font-size`), et un dégradé en
 * losange ne se déclare pas : `var(--nom)` n'y trouverait aucune propriété.
 */
export function declareSonNom(chemin, index) {
  const feuille = index.get(chemin);
  if (!TYPES_COMPOSES.includes(feuille?.$type)) return true;
  return (proprietesDuStyle(chemin, feuille, () => "", index, []) ?? []).some(([nom]) => nom === tokenCssVariable(chemin));
}

/** Vrai pour une référence, ou pour un nombre fini. */
const nombreOuReference = (valeur) => fini(valeur) || cheminDeReference(valeur) !== null;

/** Vrai pour la matrice de Figma : deux lignes de trois nombres. */
const estMatrice = (valeur) => Array.isArray(valeur) && valeur.length === 2
  && valeur.every((ligne) => Array.isArray(ligne) && ligne.length === 3 && ligne.every(fini));

/** Les propriétés CSS d'un composé gardent les références de chaque champ. */
function proprietesDuStyle(chemin, feuille, convertir, index, notes) {
  const valeur = feuille.$value;
  const extension = feuille.$extensions?.[EXTENSION_STYLE_FIGMA] ?? {};
  const champ = (type, valeur) => convertir(chemin, { $type: type }, valeur);
  const cible = cheminDeReference(valeur);
  if (cible !== null) {
    const resolution = resoudreReferencesDtcg(valeur, (reference) => {
      const lue = index.get(reference)?.$value;
      return lue === undefined || cheminDeReference(lue) !== null ? lue : { chemin: reference };
    });
    if (!resolution.resolue) return null;
    const terminale = index.get(resolution.valeur.chemin);
    if (terminale.$type !== feuille.$type) return null;
    const proprietes = proprietesDuStyle(resolution.valeur.chemin, terminale, convertir, index, notes);
    return proprietes?.map(([nom]) => [
      `${tokenCssVariable(chemin)}${nom.slice(tokenCssVariable(resolution.valeur.chemin).length)}`,
      `var(${nom})`,
    ]) ?? null;
  }
  if (feuille.$type === "typography") {
    if (!valeur || typeof valeur !== "object" || Array.isArray(valeur)) return null;
    const champs = {
      "font-family": champ("fontFamily", valeur?.fontFamily),
      "font-size": champ("dimension", valeur?.fontSize),
      "font-weight": champ("number", valeur?.fontWeight),
      "line-height": champ("number", valeur?.lineHeight),
      "letter-spacing": champ("dimension", valeur?.letterSpacing),
    };
    if (extension.textCase !== undefined) {
      const { fontVariantCaps, textTransform } = casseEnCss(extension.textCase);
      if (fontVariantCaps) champs["font-variant-caps"] = fontVariantCaps;
      champs["text-transform"] = textTransform ?? "none";
    }
    if (extension.textDecoration !== undefined) {
      const decoration = new Map([["NONE", "none"], ["UNDERLINE", "underline"], ["STRIKETHROUGH", "line-through"]]).get(extension.textDecoration);
      if (decoration === undefined) return null;
      champs["text-decoration"] = decoration;
    }
    if (extension.fontStyle !== undefined && cheminDeReference(extension.fontStyle) === null) {
      champs["font-style"] = estStyleItalique(extension.fontStyle) ? "italic" : "normal";
    } else if (extension.fontStyle !== undefined) {
      // Un style de police lié à une variable : l'italique se lit dans chaque valeur que la chaîne atteint, mode par mode.
      const italiques = new Set(nomsDeStyleAtteints(extension.fontStyle, index).map(estStyleItalique));
      if (italiques.size === 1) champs["font-style"] = italiques.has(true) ? "italic" : "normal";
      // Aucun nom atteint : la variable est publiée en poids, donc sans italique, ou manque, ce que `ucm check` refuse.
      else if (italiques.size > 1) notes.push(`${chemin} : le style de police suit une variable dont l'italique change selon le mode. La feuille n'écrit pas font-style pour ce style.`);
    }
    if (extension.fontStyle !== undefined) {
      // La chasse se lit comme l'italique : le nom du style, ou chaque valeur que sa variable atteint.
      const chasses = new Set(nomsDeStyleAtteints(extension.fontStyle, index).map(chasseDuStyle));
      if (chasses.size === 1 && !chasses.has(null)) champs["font-stretch"] = [...chasses][0];
      else if (chasses.size > 1) notes.push(`${chemin} : le style de police suit une variable dont la chasse change selon le mode. La feuille n'écrit pas font-stretch pour ce style.`);
    }
    if (extension.paragraphIndent !== undefined) {
      const cibleRetrait = cheminDeReference(extension.paragraphIndent);
      if (cibleRetrait === null) champs["text-indent"] = `${champ("number", extension.paragraphIndent)}px`;
      else if (index.get(cibleRetrait)?.$type === "number") champs["text-indent"] = `calc(${champ("number", extension.paragraphIndent)} * 1px)`;
      else champs["text-indent"] = champ("dimension", extension.paragraphIndent);
    }
    if (extension.paragraphSpacing !== undefined) {
      notes.push(`${chemin} : l'espacement entre paragraphes n'a pas d'équivalent sur un style de texte en CSS. Aucune propriété n'est écrite pour ce champ.`);
    }
    if (extension.leadingTrim !== undefined) {
      champs["text-box-trim"] = extension.leadingTrim === "CAP_HEIGHT" ? "trim-both" : "none";
      if (extension.leadingTrim === "CAP_HEIGHT") champs["text-box-edge"] = "cap alphabetic";
    }
    return Object.entries(champs).map(([nom, texte]) => [tokenCssVariable(`${chemin}.${nom}`), texte]);
  }
  if (!Array.isArray(valeur) || valeur.length === 0 || !valeur.every(objet)) return null;
  // `initial` ne vaut que pour une propriété entière : au milieu d'une ombre ou d'un dégradé, il rend toute la déclaration invalide.
  const requis = feuille.$type === "shadow" ? ["offsetX", "offsetY", "blur", "spread", "color"] : ["color", "position"];
  if (!valeur.every((element) => requis.every((cle) => element[cle] !== undefined && element[cle] !== null))) return null;
  if (feuille.$type === "shadow") {
    const couches = valeur.map((couche) => [
      ...(cheminDeReference(couche.inset) !== null
        ? [`var(${tokenCssVariable(`${cheminDeReference(couche.inset)}.inset`)})`]
        : couche.inset ? ["inset"] : []),
      ...["offsetX", "offsetY", "blur", "spread"].map((cle) => champ("dimension", couche[cle])),
      champ("color", couche.color),
    ].join(" "));
    return [[tokenCssVariable(chemin), couches.join(", ")]];
  }
  if (feuille.$type === "gradient") {
    const type = extension.gradientType === undefined ? "GRADIENT_LINEAR" : extension.gradientType;
    if (type === "GRADIENT_DIAMOND") {
      notes.push(`${chemin} : le dégradé en losange n'a pas d'équivalent CSS. Aucune propriété n'est écrite pour ce style.`);
      return [];
    }
    if (!["GRADIENT_LINEAR", "GRADIENT_RADIAL", "GRADIENT_ANGULAR"].includes(type)) return null;
    const matrice = extension.gradientTransform ?? [[1, 0, 0], [0, 1, 0]];
    if (!estMatrice(matrice) || !valeur.every((arret) => nombreOuReference(arret.position))) return null;
    const angle = Math.atan2(matrice[0][0], -matrice[0][1]) * 180 / Math.PI;
    let geometrie = `linear-gradient(${angle}deg`;
    if (type === "GRADIENT_RADIAL") {
      geometrie = "radial-gradient(ellipse at center";
      notes.push(`${chemin} : le centre et le rayon du dégradé radial ne sont pas reproduits. Le CSS utilise ellipse at center.`);
    }
    if (type === "GRADIENT_ANGULAR") {
      const [[a, b, x], [c, d, y]] = matrice;
      const determinant = a * d - b * c;
      if (determinant === 0) return null;
      // La matrice Figma va de la boîte vers le dégradé. Son inverse replace le centre (0.5, 0.5).
      const centreX = (d * (0.5 - x) - b * (0.5 - y)) / determinant;
      const centreY = (a * (0.5 - y) - c * (0.5 - x)) / determinant;
      const angleDuTour = (90 + Math.atan2(-c / determinant, d / determinant) * 180 / Math.PI + 360) % 360;
      geometrie = `conic-gradient(from ${angleDuTour}deg at ${centreX * 100}% ${centreY * 100}%`;
    }
    // Un dégradé linéaire se lit dans l'espace des poignées : `t = a·x + b·y + c`, de 0 à 1 entre elles. Sur la ligne
    // CSS (longueur `L` de la boîte, centrée), la position d'un arrêt est `échelle · t + décalage`.
    let echelle = 1;
    let decalage = 0;
    if (type === "GRADIENT_LINEAR") {
      const [[a, b, c]] = matrice;
      const norme = Math.hypot(a, b);
      if (norme > 0) {
        const longueur = (Math.abs(a) + Math.abs(b)) / norme;
        echelle = 1 / (norme * longueur);
        decalage = 0.5 - ((a + b) / 2 + c) * echelle;
      }
    }
    const arrondi = (nombre) => Math.round(nombre * 1e6) / 1e6;
    const arrets = valeur.map((arret) => {
      const position = champ("number", arret.position);
      const pourcentage = cheminDeReference(arret.position) !== null
        ? (echelle === 1 && decalage === 0 ? `calc(${position} * 100%)` : `calc(${position} * ${arrondi(echelle * 100)}% + ${arrondi(decalage * 100)}%)`)
        : `${arrondi((arret.position * echelle + decalage) * 100)}%`;
      return `${champ("color", arret.color)} ${pourcentage}`;
    });
    // Figma mélange les arrêts dans l'espace du document. Sans espace nommé, CSS Color 4 mélange en Oklab dès qu'un arrêt est
    // écrit en `color()` : le milieu d'un rouge vers un bleu tournerait au mauve.
    return [[tokenCssVariable(chemin), `${geometrie} in ${espaceDesArrets(valeur, index)}, ${arrets.join(", ")})`]];
  }
  return null;
}

/**
 * L'attribut HTML de chaque axe, et ce que la configuration a de fautif.
 *
 * Un axe prend `modes[axe]`, sinon `attributDeMode(axe)`. Deux axes partagent
 * un attribut quand leurs ensembles de modes sont égaux ; leurs défauts peuvent
 * différer, et `notes` le dit. Une clé de `modes` qui ne nomme aucun axe, et
 * deux ensembles de modes différents sous un même attribut, vont dans `erreurs`.
 * Une clé qui reprend l'ancien nom d'une collection UCM (`color-brands`) est lue
 * sous le nom courant (`brands`) quand le fichier de tokens porte l'axe courant
 * et non l'ancien : `notes` demande de la renommer.
 */
export function attributsDesAxes(axes, modes = {}) {
  const erreurs = [];
  const notes = [];
  const nomsDAxes = new Set(axes.map((axe) => axe.nom));
  const effectifs = {};
  for (const cle of Object.keys(modes)) {
    if (nomsDAxes.has(cle)) {
      effectifs[cle] = modes[cle];
      continue;
    }
    const courante = possede(FORMES_ANCIENNES_DES_COLLECTIONS, cle) ? FORMES_ANCIENNES_DES_COLLECTIONS[cle] : undefined;
    if (courante === undefined || !nomsDAxes.has(courante)) {
      erreurs.push(`${NOM_CONFIGURATION}, modes.${cle} : aucun axe du fichier de tokens ne porte ce nom.`);
    } else if (possede(modes, courante)) {
      notes.push(`${NOM_CONFIGURATION}, modes.${cle} : ${NOM_CONFIGURATION} porte aussi modes.${courante}, qui l'emporte. `
        + `Supprimez modes.${cle}.`);
    } else {
      effectifs[courante] = modes[cle];
      notes.push(`${NOM_CONFIGURATION}, modes.${cle} : l'axe s'appelle maintenant « ${courante} », et la clé est lue sous ce nom. `
        + `Renommez-la modes.${courante}.`);
    }
  }

  const attributs = new Map();
  const parAttribut = new Map();
  for (const axe of axes) {
    const attribut = possede(effectifs, axe.nom) ? effectifs[axe.nom] : attributDeMode(axe.nom);
    attributs.set(axe.nom, attribut);
    parAttribut.set(attribut, [...(parAttribut.get(attribut) ?? []), axe]);
  }

  for (const [attribut, porteurs] of parAttribut) {
    if (porteurs.length < 2) continue;
    const [premier, ...autres] = porteurs;
    const noms = porteurs.map((axe) => `« ${axe.nom} »`).join(", ");
    const memesModes = autres.every((axe) => (
      axe.modes.length === premier.modes.length && axe.modes.every((mode) => premier.modes.includes(mode))
    ));
    if (!memesModes) {
      erreurs.push(`L'attribut « ${attribut} » porte les axes ${noms}, dont les modes diffèrent. `
        + `Nommez un attribut par axe dans la section modes de ${NOM_CONFIGURATION}.`);
    } else if (autres.some((axe) => axe.defaut !== premier.defaut)) {
      notes.push(`L'attribut « ${attribut} » porte les axes `
        + `${porteurs.map((axe) => `« ${axe.nom} » (défaut « ${axe.defaut} »)`).join(", ")} : `
        + "sans attribut, chaque axe garde son défaut.");
    }
  }
  return { attributs, erreurs, notes };
}

/** Les refus de deux axes au même nom : un axe déclaré porte celui de l'axe d'extension d'un autre. */
function axesHomonymes(axes) {
  const refus = [];
  const parNom = new Map();
  for (const axe of axes) {
    if (parNom.has(axe.nom)) {
      const parent = axe.parent ?? parNom.get(axe.nom).parent;
      refus.push(`Deux axes portent le nom « ${axe.nom} », dont l'axe d'extension de « ${parent} ».`);
    }
    parNom.set(axe.nom, axe);
  }
  return refus;
}

function regle(selecteur, declarations) {
  if (declarations.length === 0) return "";
  return `${selecteur} {\n${declarations.map(([nom, valeur]) => `  ${nom}: ${valeur};`).join("\n")}\n}\n`;
}

function bloc(racine, cible, declarations) {
  if (declarations.length === 0) return "";
  const lignes = declarations.map(([nom, valeur]) => `    ${nom}: ${valeur};`).join("\n");
  return `@scope (${racine}) {\n  :where(:scope, :scope *)${cible} {\n${lignes}\n  }\n}\n`;
}

/** Règles de style, déclarations et octets d'une feuille. */
export function statistiquesDeFeuille(css) {
  const lignes = css.split("\n");
  return {
    regles: lignes.filter((ligne) => ligne.endsWith(" {") && !ligne.startsWith("@scope")).length,
    declarations: lignes.filter((ligne) => /^\s*--[^:]+:/.test(ligne)).length,
    octets: Buffer.byteLength(css, "utf8"),
  };
}

const citees = (texte) => (texte === null ? [] : [...texte.matchAll(/var\((--[^)]+)\)/g)].map((trouve) => trouve[1]));

/** Toutes les valeurs qu'une variable déclare, un contexte après l'autre. */
function textesDe(variable) {
  if (variable.valeurs) return [...variable.valeurs.values()];
  if (variable.propres) return [variable.base, ...variable.propres.values()];
  return [variable.valeur];
}

/** La valeur d'une variable dans un contexte de son axe. */
function valeurDans(variable, contexte) {
  if (variable.valeurs) return variable.valeurs.get(contexte);
  return variable.propres.get(contexte) ?? variable.base;
}

/** Le début d'une phrase de refus : la feuille, et le mode et l'extension de la valeur. */
function lieuDeLaValeur(chemin, mode, extension) {
  if (mode === undefined) return `La feuille « ${chemin} »`;
  return `La feuille « ${chemin} », en mode « ${mode} »${extension ? ` de l'extension « ${extension} »` : ""},`;
}

/**
 * Les refus du graphe d'alias d'un document déjà lu : une cible absente, un
 * mode ou une surcharge qui cite une feuille d'un autre type, un cycle actif,
 * et l'arrêt de l'analyse des cycles à sa borne.
 *
 * `axes` porte les axes à générer, tels qu'`axesDeTokens` les rend. Une feuille
 * d'un de ces axes est lue dans chaque mode et chaque surcharge, toute autre
 * feuille dans sa `$value`. `ucm guide` pose la même question que la feuille.
 */
export function refusDuGrapheDesTokens(document, axes = []) {
  const index = indexerTokensDtcg(document);
  const refus = [];
  const proprietaire = new Map();
  for (const axe of axes) for (const chemin of axe.feuilles) proprietaire.set(chemin, axe);

  const juger = (chemin, feuille, valeur, mode, extension) => {
    const ou = lieuDeLaValeur(chemin, mode, extension);
    for (const reference of referencesDtcgDansValeur(valeur)) {
      const cible = cheminDeReference(reference);
      if (!index.has(cible)) {
        refus.push(`${ou} cite « ${cible} », absente du fichier de tokens.`);
      } else if (cheminDeReference(valeur) !== null && mode !== undefined && index.get(cible).$type !== feuille.$type) {
        refus.push(`${ou} cite « ${cible} », de type « ${index.get(cible).$type} » et non « ${feuille.$type} ».`);
      }
    }
  };

  for (const [chemin, feuille] of index) {
    juger(chemin, feuille, feuille.$extensions?.[EXTENSION_STYLE_FIGMA]);
    const axe = proprietaire.get(chemin);
    if (!axe) {
      juger(chemin, feuille, feuille.$value);
      continue;
    }
    const modes = feuille.$extensions[EXTENSION_MODES_TOKENS];
    for (const mode of axe.modes) juger(chemin, feuille, modes[mode], mode);
    const surcharges = feuille.$extensions[EXTENSION_SURCHARGES_TOKENS] ?? {};
    for (const extension of Object.keys(axe.extensions ?? {})) {
      if (!possede(surcharges, extension)) continue;
      for (const mode of axe.modes) {
        if (possede(surcharges[extension], mode)) juger(chemin, feuille, surcharges[extension][mode], mode, extension);
      }
    }
  }

  const { cycles, interrompue } = cyclesActifs(document, axes);
  if (interrompue) {
    refus.push("L'analyse des cycles d'alias s'est arrêtée à sa borne : la commande ne peut pas "
      + "établir qu'aucun cycle n'est actif.");
  }
  for (const cycle of cycles) refus.push(`Cycle d'alias : ${cycle.join(" → ")}.`);
  return refus;
}

/** Une phrase par chemin dont la feuille refuse le nom CSS (`refusDesNomsCss`). `ucm tokens references` dit les mêmes. */
export function phrasesDesNomsRefuses(chemins) {
  return refusDesNomsCss(chemins).flatMap(({ genre, nom, chemins: memes }) => {
    if (genre === "vide") return memes.map((chemin) => `La feuille « ${chemin} » ne donne aucun nom CSS.`);
    if (genre === "prefixe-reserve") {
      return memes.map((chemin) => `La feuille « ${chemin} » donne la propriété « ${nom} », dont le préfixe ${PREFIXE_DES_INTERMEDIAIRES} est réservé aux collections étendues.`);
    }
    return memes.slice(1).map((chemin) => `Les feuilles « ${memes[0]} » et « ${chemin} » donnent la même propriété CSS « ${nom} ».`);
  });
}

/**
 * La feuille d'un document de tokens déjà lu, sans en-tête ni écriture.
 *
 * `axes` porte les axes à générer, tels qu'`axesDeTokens` les rend ; vide, la
 * feuille ne déclare que la base. `attributs` associe chaque axe, axes
 * d'extension compris, à son attribut. Rend `{ css, refus, notes }` : un refus
 * empêche d'écrire, une note nomme une feuille sans valeur, déclarée `initial`
 * dans chaque contexte où elle n'en a pas.
 *
 * Une collection étendue se ramène aux axes simples. Pour chaque feuille
 * surchargée `f`, `--ucm-x-base--f` et `--ucm-x-<e>--f`, pour chaque extension
 * `e` qui la surcharge, appartiennent à l'axe parent ; `f` appartient à l'axe
 * d'extension, qui la déclare dans une règle de repli sur `base`, puis dans la
 * règle propre de chaque extension qui la surcharge elle-même ou par un ancêtre.
 */
export function feuilleDesTokens(document, { axes = [], attributs = new Map(), repliDeFamille } = {}) {
  const index = indexerTokensDtcg(document);
  const refus = [];
  const notes = [];
  const axesGeneres = contextesDesAxes(document, axes);
  refus.push(...axesHomonymes(axesGeneres));
  const axeParNom = new Map(axesGeneres.map((axe) => [axe.nom, axe]));

  // Le nom d'une extension entre dans ceux des intermédiaires : deux extensions
  // qui s'y rejoignent déclareraient la même propriété, et la dernière gagnerait.
  for (const axe of axes) {
    const parProjection = new Map();
    for (const extension of Object.keys(axe.extensions ?? {})) {
      const projection = tokenCssVariable(extension).slice(2);
      if (projection === "" || projection === MODE_DE_BASE) {
        refus.push(projection === ""
          ? `L'extension « ${extension} » de l'axe « ${axe.nom} » ne donne aucun nom CSS.`
          : `L'extension « ${extension} » de l'axe « ${axe.nom} » donne le nom CSS « base », réservé à la collection elle-même.`);
      } else if (parProjection.has(projection)) {
        refus.push(`Les extensions « ${parProjection.get(projection)} » et « ${extension} » de l'axe « ${axe.nom} » `
          + `donnent le même nom CSS « ${projection} ».`);
      } else {
        parProjection.set(projection, extension);
      }
    }
  }

  const proprietaire = new Map();
  for (const axe of axes) for (const chemin of axe.feuilles) proprietaire.set(chemin, axe);

  // CSS ne transforme pas true et false en mot-clé. La projection parallèle
  // suit les mêmes alias, modes et surcharges que le booléen publié.
  const insetLie = [...index.values()].some((feuille) => feuille.$type === "shadow"
    && Array.isArray(feuille.$value) && feuille.$value.some((couche) => cheminDeReference(couche?.inset) !== null));
  if (insetLie) {
    for (const [chemin, feuille] of [...index]) {
      if (feuille.$type !== "boolean") continue;
      const projection = `${chemin}.inset`;
      if (index.has(projection)) {
        refus.push(`La projection inset de « ${chemin} » rencontre la feuille « ${projection} ».`);
        continue;
      }
      index.set(projection, { ...feuille, $type: "inset" });
      if (proprietaire.has(chemin)) proprietaire.set(projection, proprietaire.get(chemin));
    }
  }

  refus.push(...phrasesDesNomsRefuses(index.keys()));

  // Une valeur citée par `opacityReference` est un pourcentage avant la version 3, une fraction ensuite.
  const versionDuFormat = etatDuFormatDeTokens(document).version;
  const echelleDeLOpacite = versionDuFormat !== undefined && versionDuFormat >= 3 ? "100%" : "1%";

  /**
   * L'écriture d'une couleur composée (alias et opacité) : `color-mix` multiplie l'alpha de la couleur par l'opacité.
   * Avec `reference`, la couleur est celle de la cible et suit son mode. Sans `reference`, elle est brute : sa
   * couleur d'origine est `valeur` dont l'alpha, qui porte déjà l'opacité du mode par défaut de sa variable, est
   * divisé par `opacity`. Dans les deux cas, une opacité liée suit le mode de l'axe de sa variable. `null` garde le
   * littéral : entrée absente (une entrée ne sert qu'au mode qu'elle nomme), cible ou opacité liée non déclarée,
   * couleur brute dont l'opacité ne permet pas de retrouver l'origine, surcharge d'extension (écrite en couleur
   * finale, sans entrée). Sans mode, `$value` lit l'entrée du mode par défaut de l'axe de la feuille.
   */
  const couleurComposee = (feuille, valeur, mode, extension, ou) => {
    if (extension !== undefined || feuille.$type !== "color" || !objet(feuille.$extensions?.[EXTENSION_ALIAS_OPACITE_TOKENS])) return null;
    const axe = feuille.$extensions[EXTENSION_AXE_TOKENS];
    const lu = mode ?? (typeof axe === "string" ? document.$extensions?.[EXTENSION_AXES_TOKENS]?.[axe]?.default : undefined);
    const entree = entreeAliasOpacite(feuille, lu);
    if (entree === undefined) return null;
    let couleur;
    if (entree.reference === undefined) {
      if (entree.opacityReference !== undefined && entree.opacity === 0) {
        // Une opacité nulle efface l'alpha de la couleur d'origine : la feuille ne peut pas la retrouver.
        notes.push(`${ou} : la couleur suit une opacité qui vaut 0 dans ce mode. La feuille écrit la couleur transparente, sans suivre les autres modes de l'opacité.`);
        return null;
      }
      if (entree.opacityReference === undefined || !fini(entree.opacity) || entree.opacity <= 0 || !fini(valeur?.alpha)) return null;
      couleur = litteral("color", { ...valeur, alpha: Math.min(1, Number((valeur.alpha / entree.opacity).toPrecision(10))) });
      if (typeof couleur !== "string") return null;
    } else {
      const citee = typeof entree.reference === "string" ? cheminDeReference(entree.reference) : null;
      if (citee === null || index.get(citee)?.$type !== "color") return null;
      couleur = `var(${tokenCssVariable(citee)})`;
    }
    let pourcentage;
    if (entree.opacityReference === undefined) {
      if (!fini(entree.opacity)) return null;
      pourcentage = `${Number((entree.opacity * 100).toPrecision(10))}%`;
    } else {
      const liee = typeof entree.opacityReference === "string" ? cheminDeReference(entree.opacityReference) : null;
      if (liee === null || index.get(liee)?.$type !== "number") return null;
      pourcentage = `calc(var(${tokenCssVariable(liee)}) * ${echelleDeLOpacite})`;
    }
    return `color-mix(in srgb, ${couleur} ${pourcentage}, transparent)`;
  };

  /** Le texte CSS d'une valeur, ou `null` quand elle ne se déclare pas. */
  const texteDe = (chemin, feuille, valeur, mode, extension) => {
    const ou = lieuDeLaValeur(chemin, mode, extension);
    // Sans déclaration, la propriété hériterait de la valeur d'un contexte
    // englobant. `initial` la rend absente, et le repli d'un `var()` s'applique.
    if (valeur === null || valeur === undefined) {
      notes.push(`${ou} n'a pas de valeur : elle se déclare initial, qu'un var() lit comme une valeur absente.`);
      return "initial";
    }
    // Une cible absente ou d'un autre type se refuse dans `refusDuGrapheDesTokens`.
    const cible = cheminDeReference(valeur);
    if (cible !== null) return `var(${tokenCssVariable(feuille.$type === "inset" ? `${cible}.inset` : cible)})`;
    const texte = litteral(feuille.$type, valeur, repliDeFamille);
    if (typeof texte === "string") return couleurComposee(feuille, valeur, mode, extension, ou) ?? texte;
    refus.push(texte === null
      ? `${ou} porte une valeur que le type « ${feuille.$type} » ne décrit pas.`
      : `${ou} porte une valeur que le type « ${feuille.$type} » ne décrit pas : ${texte.refus}`);
    return null;
  };

  const variables = [];
  for (const [chemin, feuille] of index) {
    const axe = proprietaire.get(chemin);
    const nom = tokenCssVariable(chemin);
    if (!axe) {
      if (TYPES_COMPOSES.includes(feuille.$type)) {
        const proprietes = proprietesDuStyle(chemin, feuille, texteDe, index, notes);
        if (proprietes === null) refus.push(`${lieuDeLaValeur(chemin)} porte une valeur que le type « ${feuille.$type} » ne décrit pas.`);
        for (const [nom, valeur] of proprietes ?? []) variables.push({ nom, axe: null, valeur, style: chemin });
        continue;
      }
      variables.push({ nom, axe: null, valeur: texteDe(chemin, feuille, feuille.$value) });
      continue;
    }
    const modes = feuille.$extensions[EXTENSION_MODES_TOKENS];
    const parMode = (valeurDuMode, extension) => new Map(axe.modes.map((mode) => (
      [mode, valeurDuMode(mode, extension)]
    )));
    const surcharges = feuille.$extensions[EXTENSION_SURCHARGES_TOKENS] ?? {};
    const extensions = Object.keys(axe.extensions ?? {});
    if (extensions.length === 0 || Object.keys(surcharges).length === 0) {
      variables.push({ nom, axe: axe.nom, valeurs: parMode((mode) => texteDe(chemin, feuille, modes[mode], mode)) });
      continue;
    }

    const suffixe = nom.slice(2);
    const intermediaire = (extension) => `${PREFIXE_DES_INTERMEDIAIRES}${tokenCssVariable(extension).slice(2)}--${suffixe}`;
    const plusProche = (extension) => {
      for (let courante = extension; courante !== undefined && courante !== MODE_DE_BASE; courante = axe.extensions[courante]?.parent) {
        if (possede(surcharges, courante)) return courante;
      }
      return MODE_DE_BASE;
    };

    variables.push({
      nom: intermediaire(MODE_DE_BASE),
      axe: axe.nom,
      valeurs: parMode((mode) => texteDe(chemin, feuille, modes[mode], mode)),
    });
    for (const extension of extensions) {
      if (!possede(surcharges, extension)) continue;
      const repli = `var(${intermediaire(plusProche(axe.extensions[extension].parent))})`;
      variables.push({
        nom: intermediaire(extension),
        axe: axe.nom,
        valeurs: parMode((mode) => (
          possede(surcharges[extension], mode)
            ? texteDe(chemin, feuille, surcharges[extension][mode], mode, extension)
            : repli
        ), extension),
      });
    }
    const propres = new Map();
    for (const extension of extensions) {
      const proche = plusProche(extension);
      if (proche !== MODE_DE_BASE) propres.set(extension, `var(${intermediaire(proche)})`);
    }
    variables.push({ nom, axe: axeDesExtensions(axe.nom), base: `var(${intermediaire(MODE_DE_BASE)})`, propres });
  }

  refus.push(...refusDuGrapheDesTokens(document, axes));

  const nomsDeclares = new Set();
  for (const { nom } of variables) {
    if (nomsDeclares.has(nom)) refus.push(`Plusieurs déclarations donnent la même propriété CSS « ${nom} ».`);
    nomsDeclares.add(nom);
  }

  if (refus.length > 0) return { css: "", refus, notes };

  // Les cônes se calculent sur les variables CSS, intermédiaires compris : une
  // surcharge qui cite une autre feuille surchargée rattache son intermédiaire
  // au cône de l'axe d'extension.
  const citants = new Map();
  for (const variable of variables) {
    for (const cite of textesDe(variable).flatMap(citees)) {
      if (!citants.has(cite)) citants.set(cite, []);
      citants.get(cite).push(variable.nom);
    }
  }
  const cones = conesDesAxes(document, axes);
  const coneDe = (axe) => {
    const atteintes = new Set();
    const pile = variables.filter((variable) => variable.axe === axe.nom || cones.get(variable.style)?.has(axe.nom)).map((variable) => variable.nom);
    for (const variable of variables) if (cones.get(variable.style)?.has(axe.nom)) atteintes.add(variable.nom);
    while (pile.length > 0) {
      for (const citant of citants.get(pile.pop()) ?? []) {
        if (atteintes.has(citant)) continue;
        atteintes.add(citant);
        pile.push(citant);
      }
    }
    return atteintes;
  };

  const declarer = (entrees) => entrees.filter(([, valeur]) => valeur !== null);
  const parDefaut = (variable) => (variable.axe === null ? variable.valeur : valeurDans(variable, axeParNom.get(variable.axe).defaut));
  // Un nom de mode normalisé garde les guillemets et les antislashs de Figma.
  const selecteurDe = (axe, mode) => `[${attributs.get(axe.nom)}=${chaineCss(mode)}]`;
  const tousLesContextes = (axe) => `:is(${axe.modes.map((mode) => selecteurDe(axe, mode)).join(", ")})`;

  let css = regle(":root", declarer(variables.map((variable) => [variable.nom, parDefaut(variable)])));

  for (const axe of axesGeneres) {
    const possedees = variables.filter((variable) => variable.axe === axe.nom);
    const tous = tousLesContextes(axe);
    if (axe.parent !== undefined) {
      css += regle(tous, declarer(possedees.map((variable) => [variable.nom, variable.base])));
      for (const extension of axe.modes.slice(1)) {
        css += regle(selecteurDe(axe, extension), possedees
          .filter((variable) => variable.propres.has(extension))
          .map((variable) => [variable.nom, variable.propres.get(extension)]));
      }
    } else {
      for (const mode of axe.modes) {
        css += regle(selecteurDe(axe, mode), declarer(possedees.map((variable) => [variable.nom, variable.valeurs.get(mode)])));
      }
    }

    const cone = coneDe(axe);
    const reste = variables.filter((variable) => variable.axe !== axe.nom && cone.has(variable.nom));
    css += regle(tous, declarer(reste.map((variable) => [variable.nom, parDefaut(variable)])));

    for (const autre of axesGeneres) {
      if (autre === axe) continue;
      const croisees = reste.filter((variable) => variable.axe === autre.nom);
      if (croisees.length === 0) continue;
      if (autre.parent !== undefined) {
        css += bloc(tousLesContextes(autre), tous, declarer(croisees.map((variable) => [variable.nom, variable.base])));
        for (const extension of autre.modes.slice(1)) {
          css += bloc(selecteurDe(autre, extension), tous, croisees
            .filter((variable) => variable.propres.has(extension))
            .map((variable) => [variable.nom, variable.propres.get(extension)]));
        }
      } else {
        for (const mode of autre.modes) {
          css += bloc(selecteurDe(autre, mode), tous, declarer(croisees.map((variable) => [variable.nom, variable.valeurs.get(mode)])));
        }
      }
    }
  }

  return { css, refus, notes };
}

/** Lit les arguments de `ucm tokens`, sans lever. */
export function lireArgumentsTokens(arguments_) {
  const [sousCommande, ...reste] = arguments_;
  if (sousCommande !== "css") {
    return {
      erreur: sousCommande === undefined
        ? SOUS_COMMANDES_ATTENDUES
        : `Sous-commande inconnue : ${sousCommande}`,
    };
  }

  const options = { out: null, sansModes: false };
  for (let i = 0; i < reste.length; i += 1) {
    const argument = reste[i];
    if (argument === "--sans-modes") {
      options.sansModes = true;
      continue;
    }
    if (argument === "--out") {
      const valeur = reste[i + 1];
      if (valeur === undefined || valeur.startsWith("--")) return { erreur: "--out attend un chemin de fichier." };
      options.out = valeur;
      i += 1;
      continue;
    }
    return { erreur: `Argument inconnu : ${argument}` };
  }
  if (options.out === null) return { erreur: "--out est obligatoire : il nomme la feuille à écrire." };
  return { options };
}

/** Les contrats du repository qui citent au moins une référence de token. */
function contratsQuiCitentDesTokens(racine, dossierComponents) {
  const cites = [];
  for (const chemin of contratsDuDossier(join(racine, dossierComponents))) {
    try {
      const contrat = lireJsonDuDepot(chemin);
      if (collecterReferences(sansEchantillon(contrat)).size > 0) cites.push(relative(racine, chemin).split("\\").join("/"));
    } catch {
      // Un contrat illisible relève d'`ucm check`.
    }
  }
  return cites;
}

/**
 * Vrai quand deux chemins désignent le même fichier existant. La comparaison
 * porte sur l'identité du fichier : sous Windows et macOS, `TOKENS.JSON` et
 * `tokens.json` sont deux chaînes pour un seul fichier.
 */
export function memeFichier(chemin, autre) {
  if (chemin === autre) return true;
  try {
    const premier = statSync(chemin, { bigint: true });
    const second = statSync(autre, { bigint: true });
    return premier.ino === second.ino && premier.dev === second.dev;
  } catch {
    return false;
  }
}

/**
 * Le document de `tokens.json`, ou `null` après avoir dit qu'il n'est pas du JSON valide, ou que sa version ne se lit pas.
 * Un `tokens.json` qui vaut `null` reste un document : l'appelant le juge.
 */
export function lireLesTokens(source, chemin, alerter) {
  let document;
  try {
    document = lireJsonDuDepot(source);
  } catch {
    alerter(`${chemin} est illisible : ce n'est pas du JSON valide. Exportez de nouveau les tokens depuis Figma.`);
    return null;
  }
  const refus = refusDuFormatDeTokens(document, chemin);
  if (refus === null) return { document };
  alerter(refus);
  return null;
}

/** Le refus d'un `tokens.json` de version future ou illisible, que chaque commande de tokens écrit avant de lire un token ; `null` pour un format lu. */
export function refusDuFormatDeTokens(document, chemin) {
  const format = etatDuFormatDeTokens(document);
  if (format.etat === "future") {
    return `${chemin} est dans la version ${format.version} du format de tokens, que cette commande ne lit pas. Un développeur doit mettre à jour @ucm-kit/cli.`;
  }
  return format.etat === "invalide" ? `${chemin} porte une marque de version illisible. Exportez de nouveau les tokens depuis Figma.` : null;
}

/**
 * Écrit un fichier terminé à sa place, par remplacement : une écriture interrompue ne laisse pas de demi-feuille.
 * Rend l'erreur du système quand l'écriture échoue, le fichier provisoire retiré.
 */
export function remplacer(cible, contenu, ecrireFichier) {
  const provisoire = `${cible}.${process.pid}.tmp`;
  try {
    mkdirSync(dirname(cible), { recursive: true });
    ecrireFichier(provisoire, contenu, "utf8");
    renameSync(provisoire, cible);
    return null;
  } catch (erreur) {
    rmSync(provisoire, { force: true });
    return erreur;
  }
}

/**
 * La commande `ucm tokens css`, et son code de sortie.
 *
 * Les sorties sont injectables : `ecrire` reçoit le compte rendu, `alerter`
 * les refus et les feuilles sans valeur.
 */
export function tokensCss(arguments_, {
  racine = process.cwd(),
  ecrire = console.log,
  alerter = console.error,
  ecrireFichier = writeFileSync,
} = {}) {
  const { options, erreur } = lireArgumentsTokens(arguments_);
  if (erreur) {
    alerter(`${erreur}\n\n${USAGE_TOKENS}`);
    return 2;
  }

  const { configuration, erreur: erreurConfiguration } = lireConfiguration(racine);
  if (erreurConfiguration) {
    alerter(erreurConfiguration);
    return 2;
  }

  const cible = resolve(racine, options.out);
  const source = resolve(racine, configuration.tokens);
  const lus = [source, resolve(racine, NOM_CONFIGURATION)];
  if (lus.some((lu) => memeFichier(cible, lu)) || cible.toLowerCase().endsWith(".contract.json")) {
    alerter(`--out désigne ${options.out}, que la commande lit : choisissez un fichier .css à part.`);
    return 2;
  }
  if (existsSync(cible) && statSync(cible).isDirectory()) {
    alerter(`--out désigne le dossier ${options.out} : nommez le fichier .css à écrire.`);
    return 2;
  }
  const echecDEcriture = (erreur) => {
    alerter(`${options.out} n'a pas pu être écrit (${erreur.code ?? erreur.message}) : la feuille précédente reste en place.`);
    return 2;
  };

  const cheminDansLEnTete = configuration.tokens.replaceAll("*/", "* /");
  const enTete = `/* Généré par ucm tokens css depuis ${cheminDansLEnTete}. Relancer la commande plutôt que modifier ce fichier. */\n`;

  if (!existsSync(source)) {
    const cites = contratsQuiCitentDesTokens(racine, configuration.components);
    if (cites.length > 0) {
      alerter(`${configuration.tokens} est introuvable, et ${cites.length === 1 ? "un contrat cite" : `${cites.length} contrats citent`} `
        + `des tokens : ${cites.join(", ")}. Exportez les tokens depuis Figma, ou corrigez le chemin tokens de ${NOM_CONFIGURATION}.`);
      return 1;
    }
    const echec = remplacer(cible, `${enTete}/* Aucun fichier de tokens, et aucun contrat ne cite de token : cette feuille ne déclare rien. */\n`, ecrireFichier);
    if (echec) return echecDEcriture(echec);
    ecrire(`${options.out} : aucun fichier de tokens, feuille vide écrite.`);
    return 0;
  }

  const lu = lireLesTokens(source, configuration.tokens, alerter);
  if (!lu) return 1;
  const { document } = lu;

  const { etat, axes, constats } = axesDeTokens(document);
  if (etat === "incoherent") {
    alerter([`${configuration.tokens} déclare des modes incohérents :`, ...constats.map(({ message }) => `  ${message}`)].join("\n"));
    return 1;
  }
  if ((etat === "anterieur" || etat === "axe-ecarte") && !options.sansModes) {
    const cause = etat === "anterieur"
      ? `${configuration.tokens} porte des modes sans déclarer ses axes : réexportez les tokens depuis Figma.`
      : [`${configuration.tokens} porte des modes que l'export n'a rattachés à aucun axe ; son compte rendu dit pourquoi :`,
        ...constats.map(({ message }) => `  ${message}`)].join("\n");
    alerter(`${cause}\nRelancez avec --sans-modes pour écrire la base seule.`);
    return 1;
  }

  const genereModes = etat === "complet" && !options.sansModes;
  const axesGeneres = genereModes ? axes : [];
  const homonymes = axesHomonymes(contextesDesAxes(document, axesGeneres));
  if (homonymes.length > 0) {
    alerter([`${configuration.tokens} ne donne pas de feuille CSS, et ${options.out} reste inchangé :`, ...homonymes.map((ligne) => `  ${ligne}`)].join("\n"));
    return 1;
  }
  // Une clé de `modes` se juge contre les axes déclarés. Un export antérieur n'en
  // déclare aucun, et un axe écarté n'y figure plus : la clé n'y prouve rien.
  const clesJugees = etat === "sans-modes" || etat === "complet";
  const { erreurs: clesInconnues } = attributsDesAxes(
    contextesDesAxes(document, axes),
    clesJugees ? configuration.modes : {},
  );
  const { attributs, erreurs, notes: notesDAttributs } = attributsDesAxes(
    contextesDesAxes(document, axesGeneres),
    genereModes ? configuration.modes : {},
  );
  const fautes = [...new Set([...(clesJugees ? clesInconnues : []), ...erreurs])];
  if (fautes.length > 0) {
    alerter(fautes.join("\n"));
    return 2;
  }

  const { css, refus, notes } = feuilleDesTokens(document, {
    axes: axesGeneres,
    attributs,
    repliDeFamille: configuration.css?.fontFamilyFallback,
  });
  for (const note of notes) alerter(note);
  if (refus.length > 0) {
    alerter([`${configuration.tokens} ne donne pas de feuille CSS, et ${options.out} reste inchangé :`, ...refus.map((ligne) => `  ${ligne}`)].join("\n"));
    return 1;
  }

  const contenu = `${enTete}${css}`;
  const echec = remplacer(cible, contenu, ecrireFichier);
  if (echec) return echecDEcriture(echec);
  const { regles, declarations, octets } = statistiquesDeFeuille(contenu);
  ecrire(`${options.out} : ${libelleNombre(regles, "règle")}, ${libelleNombre(declarations, "déclaration")}, ${libelleNombre(octets, "octet")}.`);
  for (const note of notesDAttributs) ecrire(note);
  if (genereModes) {
    for (const axe of contextesDesAxes(document, axes)) {
      ecrire(`Axe « ${axe.nom} » : attribut ${attributs.get(axe.nom)}, défaut « ${axe.defaut} ».`);
    }
  } else if (etat !== "sans-modes") {
    ecrire(`--sans-modes : la feuille ne déclare que la valeur par défaut de chaque token.`);
  }
  return 0;
}
