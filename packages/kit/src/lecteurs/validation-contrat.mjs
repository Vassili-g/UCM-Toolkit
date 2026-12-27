/**
 * Validation minimale de la forme d'un contrat UCM.
 *
 * Ce module reste pur : il ne lit aucun fichier et ne connaît aucun autre
 * contrat. Il vérifie uniquement les champs dont un consommateur a besoin
 * pour interpréter sans ambiguïté la version déclarée.
 */

import {
  CODE_APPARIEMENT_AMBIGU,
  CODE_SELECTION_NON_UNIQUE,
  codeIdentifier,
  estUneValeurDesactivee,
  isTokenReference,
} from "@ucm-kit/core/format";
import { cheminsRefusesDesEchantillonsDePieces } from "./validation-echantillons.mjs";
import {
  PROFONDEUR_MAXIMALE_DES_PIECES,
  contratDeLaPiece,
  joindreNodeIds,
  messagesDExport,
  nomFigmaDuVariant,
  projectionDeReference,
  refusDeLaPileDesPieces,
  resoudreOccurrence,
  resoudreSource,
  slotAuChemin,
  slotDuProprietaire,
  vueExacteDuVariant,
} from "./variant-views.mjs";

/** Vrai pour un objet JSON, mais pas pour un tableau ni `null`. */
function estObjet(valeur) {
  return Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
}

/** Lit un chemin pointé sans lever sur un maillon absent. */
function lire(objet, chemin) {
  return chemin
    .split(".")
    .reduce((valeur, cle) => (valeur == null ? undefined : valeur[cle]), objet);
}

const CHAMPS_COMMUNS = [
  ["name", (valeur) => typeof valeur === "string" && valeur.trim() !== ""],
  ["meta.contractVersion", (valeur) => typeof valeur === "string" && valeur !== ""],
  ["structure", estObjet],
];

/**
 * Ce que la 11.0 cesse de publier, et qu'aucune version antérieure ne peut
 * omettre.
 *
 * `tokensUsed` était l'index des références du contrat, `meta.warnings` le
 * miroir mot pour mot de `meta.diagnostics` : deux champs qui se dérivent du
 * contrat terminé, et que la 11.0 ne recopie plus. `props`, `icons`, `composes`
 * et `structure.children` cessent d'être écrits quand ils sont vides, à la règle
 * commune des valeurs neutres.
 */
const CHAMPS_JUSQUA_10_3 = [
  ["props", estObjet],
  ["structure.children", Array.isArray],
  ["tokensUsed", Array.isArray],
  ["meta.warnings", Array.isArray],
  ["icons", estObjet],
  ["composes", Array.isArray],
  ["structure.variantAxes", Array.isArray],
];

const CHAMPS_VERSION_4 = [
  ["meta.exportedAt", (valeur) => typeof valeur === "string" && valeur !== ""],
  ["meta.figma", estObjet],
  ["stateModel", (valeur) => valeur === undefined || valeur === null || estObjet(valeur)],
  ["rendering.roles", estObjet],
  ["intent", (valeur) => valeur === undefined || valeur === null || estObjet(valeur)],
];

const CHAMPS_INDEX_HISTORIQUES = [
  ["structure.variantTokens", estObjet],
  ["structure.variantStrokes", estObjet],
];

const CHAMPS_VERSION_8 = [
  ["meta.coverage", estObjet],
  ["variants", Array.isArray],
];

/**
 * Le catalogue des structures, qui n'existe qu'en 11.0 : `structure` et chaque
 * vue y renvoient. C'est le seul champ que la 11.0 ajoute et qui ne peut pas
 * manquer, sans lui, plus aucun arbre de slots n'est atteignable.
 */
const CHAMPS_VERSION_8_SEULE = [
  ["propertyBindings", Array.isArray],
];

const CHAMPS_VERSION_9 = [
  ["variantViews", estObjet],
];

const CHAMPS_VERSION_9_JUSQUA_10_3 = [
  ["propertyBindingDefinitions", estObjet],
];

/** Majeure numérique d'une version, ou null si elle est illisible. */
function versionMajeure(contrat) {
  const majeure = Number.parseInt(String(contrat?.meta?.contractVersion).split(".")[0], 10);
  return Number.isInteger(majeure) ? majeure : null;
}

/** Vrai si le schéma déclaré atteint une version majeure/mineure donnée. */
export function versionAuMoins(contrat, majeureAttendue, mineureAttendue) {
  const resultat = /^(\d+)\.(\d+)$/.exec(String(contrat?.meta?.contractVersion));
  if (!resultat) return false;
  const majeure = Number(resultat[1]);
  const mineure = Number(resultat[2]);
  return majeure > majeureAttendue
    || (majeure === majeureAttendue && mineure >= mineureAttendue);
}

/**
 * Ce que la version déclarée autorise, relevé une seule fois.
 *
 * Chaque champ répond à « cette version publie-t-elle ce champ ». Les passer un
 * par un finissait par faire six paramètres positionnels à chaque validateur,
 * et un appel dans le mauvais ordre y serait passé inaperçu.
 */
function capacitesDuContrat(contrat) {
  return {
    recursion43: versionAuMoins(contrat, 4, 3),
    flex44: versionAuMoins(contrat, 4, 4),
    // La 4.7 introduit `sizing` et `size` ; seule la forme du dimensionnement
    // change en 4.8, les côtés nommés d'un `size` restant identiques. La 5.2
    // n'en change pas les clés non plus, seulement les valeurs qu'un axe accepte.
    dimensionnement: versionAuMoins(contrat, 4, 7),
    // La 5.3 ajoute `bounds` au composant et à chaque slot. Facultatif là où
    // `sizing` est requis : une absence de borne est une information complète,
    // alors qu'un comportement absent resterait à deviner.
    bornes53: versionAuMoins(contrat, 5, 3),
    // La 5.4 publie le passage à la ligne, sur le composant comme sur ses slots
    // conteneurs. Additif : un composant qui ne déborde pas produit le même JSON.
    wrap54: versionAuMoins(contrat, 5, 4),
    // La 6.0 décrit deux dispositions que le contrat se contentait d'avertir.
    grille60: versionAuMoins(contrat, 6, 0),
    absolu60: versionAuMoins(contrat, 6, 0),
    // La 7.0 donne à la grille ce qui décide vraiment de la boîte d'un enfant :
    // la taille de ses pistes, et la cellule où chacun s'ancre.
    pistes70: versionAuMoins(contrat, 7, 0),
    // La 10.0 conserve les pistes FIXED en pixels, autorise les groupes par
    // côté clairsemés et situe chaque peinture dans la vue exacte.
    pistesFixes10: versionAuMoins(contrat, 10, 0),
    cotesPartiels10: versionAuMoins(contrat, 10, 0),
    peinturesSituees10: versionAuMoins(contrat, 10, 0),
    // La 10.1 étend l'exception pixel des grilles de la piste à la cellule : une
    // piste qui hug n'a aucune valeur à publier, la mesure ne vit que sur
    // l'enfant.
    celluleQuiHug101: versionAuMoins(contrat, 10, 1),
    // La 10.2 publie ce que la maquette montre. La forme seule est validée :
    // que le catalogue existe et que chaque renvoi désigne une entrée réelle.
    // Rien de son contenu n'est confronté au code : c'est la promesse même du
    // champ, et la contrôler ici en ferait une obligation déguisée.
    echantillons102: versionAuMoins(contrat, 10, 2),
    // La 10.3 ouvre le seul canal qu'une icône substituée dans une dépendance
    // ait jamais eu : `swaps`. Même réserve que ci-dessus : on contrôle qu'un
    // remplacement est adressable, jamais ce qu'il montre. Que `masterPath`
    // désigne une icône réelle du contrat de la dépendance est une question
    // entre deux contrats, et vit donc dans `validation-graphe-contrats.mjs`.
    remplacements103: versionAuMoins(contrat, 10, 3),
    // La 11.0 ne recopie plus rien : une vue est cinq renvois vers cinq
    // catalogues de parties, `structure` renvoie au catalogue des structures, le
    // nom Figma d'un variant se rebâtit depuis une table d'étiquettes, et les
    // valeurs vides ne sont plus écrites. `variant-views.mjs` résout tout cela ;
    // ce drapeau ne sert qu'à savoir ce qu'un champ absent signifie.
    catalogues110: versionAuMoins(contrat, 11, 0),
  };
}

/** Valide les cibles de visibilité imbriquées d'un arbre de slots. */
function validerVisibilites(children, prefixe, invalides) {
  for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
    if (!estObjet(child)) continue;
    const chemin = `${prefixe}[${index}]`;
    if (
      child.visibilityTargets !== undefined
      && (
        !Array.isArray(child.visibilityTargets)
        || child.visibilityTargets.some((target) => (
          !estObjet(target)
          || typeof target.visibilityProp !== "string"
          || target.visibilityProp.trim() === ""
          || !Array.isArray(target.figmaPath)
          || target.figmaPath.length === 0
          || target.figmaPath.some(
            (segment) => typeof segment !== "string" || segment.trim() === "",
          )
        ))
      )
    ) {
      invalides.push(`${chemin}.visibilityTargets`);
    }
    validerVisibilites(child.children, `${chemin}.children`, invalides);
  }
}

/** Vrai pour une chaîne renseignée. */
function estTexte(valeur) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/** Une typographie est un text style nommé ou un groupe non vide de références. */
function typographieValide(typography) {
  return estTexte(typography)
    || (
      estObjet(typography)
      && Object.keys(typography).length > 0
      && Object.values(typography).every(estTexte)
    );
}

const JUSTIFY_CONTENT = new Set([
  "flex-start",
  "center",
  "flex-end",
  "space-between",
]);
const ALIGN_ITEMS = new Set(["flex-start", "center", "flex-end", "baseline"]);
const ALIGN_SELF = new Set(["flex-start", "center", "flex-end", "stretch"]);

/**
 * La 4.4 ajoute les deux axes d'un auto-layout, qui forment une paire Figma.
 * Leur absence commune reste valide : un node sans auto-layout linéaire ne les
 * possède pas. En revanche, un seul axe rend le placement des enfants ambigu.
 */
function validerConteneurFlex(container, prefixe, invalides, flex44) {
  const hasJustify = container?.justifyContent !== undefined;
  const hasAlign = container?.alignItems !== undefined;
  if (!flex44) {
    if (hasJustify) invalides.push(`${prefixe}.justifyContent`);
    if (hasAlign) invalides.push(`${prefixe}.alignItems`);
    return;
  }
  if (hasJustify && !JUSTIFY_CONTENT.has(container.justifyContent)) {
    invalides.push(`${prefixe}.justifyContent`);
  }
  if (hasAlign && !ALIGN_ITEMS.has(container.alignItems)) {
    invalides.push(`${prefixe}.alignItems`);
  }
  if (hasJustify && !hasAlign) invalides.push(`${prefixe}.alignItems`);
  if (hasAlign && !hasJustify) invalides.push(`${prefixe}.justifyContent`);
}

/**
 * Le passage à la ligne et l'espace entre les lignes, introduits par la 5.4.
 *
 * `wrap` ne vaut que `true` : le contrat ne publie que les exceptions, et une
 * absence dit déjà « une seule ligne ». `rowGap` n'a de sens que sous `wrap`, et
 * son absence y vaut le `gap`, comme dans Figma, comme en CSS.
 */
function validerWrap(container, prefixe, invalides, capacites) {
  const aWrap = container?.wrap !== undefined;
  const aRowGap = container?.rowGap !== undefined && container.rowGap !== null;
  if (!capacites.wrap54) {
    if (aWrap) invalides.push(`${prefixe}.wrap`);
    if (aRowGap) invalides.push(`${prefixe}.rowGap`);
    return;
  }
  if (aWrap && container.wrap !== true) invalides.push(`${prefixe}.wrap`);
  if (aRowGap && !isTokenReference(container.rowGap)) invalides.push(`${prefixe}.rowGap`);
  // Une grille a des lignes sans passer à la ligne : son `rowGap` les espace, et
  // exiger `wrap` à côté refuserait toute grille correctement tokenisée.
  if (aRowGap && !aWrap && !estGrille(container, capacites)) {
    invalides.push(`${prefixe}.rowGap`);
  }
}

/** Vrai pour un conteneur que le contrat décrit comme une grille (6.0). */
function estGrille(container, capacites) {
  return Boolean(capacites.grille60) && container?.layout === "grid";
}

/** Vrai pour un entier positif : un nombre de pistes, une place dans la grille. */
function estEntierPositif(valeur) {
  return Number.isInteger(valeur) && valeur >= 1;
}

/**
 * Une piste de grille : comportement CSS en 7.0, puis valeur structurelle FIXED
 * en pixels en 10.0. `auto` reste le repli explicite d'une piste API illisible.
 */
function pisteValide(piste, pistesFixes10) {
  if (!pistesFixes10) return piste === null || estTexte(piste);
  return typeof piste === "string" && (
    /^\d+(?:\.\d+)?fr$/.test(piste)
    || piste === "fit-content(100%)"
    || /^\d+(?:\.\d+)?px$/.test(piste)
    || piste === "auto"
  );
}

/**
 * La grille de la 6.0, complétée par ses pistes en 7.0.
 *
 * Les champs de grille sont refusés hors d'une grille : ils y décriraient une
 * disposition que `layout` contredit. `columns` et `rows` restent facultatifs
 * (Figma ne les expose pas toujours) mais un tableau de pistes qui ne compte pas
 * autant d'entrées que de pistes annoncées décrirait une autre grille.
 */
function validerGrille(container, prefixe, invalides, capacites) {
  const CHAMPS = ["columns", "rows", "columnGap", "columnSizes", "rowSizes"];
  if (!estGrille(container, capacites)) {
    // `null` n'affirme rien : c'est la convention du contrat partout ailleurs,
    // et `rowGap` est déjà lu ainsi. Seule une valeur décrirait ici une grille
    // que `layout` contredit.
    for (const champ of CHAMPS) {
      const valeur = container?.[champ];
      if (valeur !== undefined && valeur !== null) invalides.push(`${prefixe}.${champ}`);
    }
    return;
  }
  for (const champ of ["columns", "rows"]) {
    if (container[champ] !== undefined && !estEntierPositif(container[champ])) {
      invalides.push(`${prefixe}.${champ}`);
    }
  }
  if (
    container.columnGap !== undefined
    && container.columnGap !== null
    && !isTokenReference(container.columnGap)
  ) {
    invalides.push(`${prefixe}.columnGap`);
  }
  for (const [champ, compte] of [["columnSizes", "columns"], ["rowSizes", "rows"]]) {
    const pistes = container[champ];
    if (pistes === undefined) continue;
    if (
      !capacites.pistes70
      || !Array.isArray(pistes)
      || pistes.length === 0
      || !pistes.every((piste) => pisteValide(piste, capacites.pistesFixes10))
      || (estEntierPositif(container[compte]) && pistes.length !== container[compte])
    ) {
      invalides.push(`${prefixe}.${champ}`);
    }
  }
}

/**
 * Mesure structurelle qu'un enfant donne à une piste de grille qui hug (10.1).
 *
 * Ce n'est pas `size`, et les confondre ferait passer `"15px"` pour un token à
 * résoudre : ce champ ne porte jamais de référence, seulement des pixels, et
 * seulement sur les axes où la piste se dimensionne sur son contenu. La forme est
 * toujours un objet, y compris pour un carré : la forme courte de `size` sert à
 * ne pas répéter une référence, et il n'y en a aucune ici.
 */
function mesureStructurelleValide(valeur) {
  if (!estObjet(valeur)) return false;
  const entrees = Object.entries(valeur);
  return entrees.length > 0 && entrees.every(([axe, mesure]) => (
    (axe === "width" || axe === "height")
    && typeof mesure === "string"
    && /^\d+(?:\.\d+)?px$/.test(mesure)
  ));
}

const CONTRAINTES_HORIZONTALES = new Set(["left", "center", "right", "stretch", "scale"]);
const CONTRAINTES_VERTICALES = new Set(["top", "center", "bottom", "stretch", "scale"]);

/**
 * Place d'un slot que le flux Flex ne décrit pas : sa cellule de grille (6.0,
 * complétée par les ancres en 7.0) ou ses bords d'accroche hors flux (6.0).
 *
 * Les ancres sont comptées à partir de 1, comme `grid-column-start` : c'est ce
 * qui permet de les poser telles quelles, sans retraduire l'indexation de Figma.
 */
function validerPlacement(child, chemin, invalides, capacites) {
  for (const champ of ["columnSpan", "rowSpan"]) {
    if (child[champ] !== undefined && (!capacites.grille60 || !estEntierPositif(child[champ]))) {
      invalides.push(`${chemin}.${champ}`);
    }
  }
  for (const champ of ["columnStart", "rowStart"]) {
    if (child[champ] !== undefined && (!capacites.pistes70 || !estEntierPositif(child[champ]))) {
      invalides.push(`${chemin}.${champ}`);
    }
  }
  if (
    child.structuralSize !== undefined
    && (!capacites.celluleQuiHug101 || !mesureStructurelleValide(child.structuralSize))
  ) {
    invalides.push(`${chemin}.structuralSize`);
  }
  if (child.justifySelf !== undefined && (!capacites.grille60 || !ALIGN_SELF.has(child.justifySelf))) {
    invalides.push(`${chemin}.justifySelf`);
  }
  if (child.position !== undefined && (!capacites.absolu60 || child.position !== "absolute")) {
    invalides.push(`${chemin}.position`);
  }
  if (child.constraints !== undefined) {
    const contraintes = child.constraints;
    if (
      !capacites.absolu60
      || !estObjet(contraintes)
      || !CONTRAINTES_HORIZONTALES.has(contraintes.horizontal)
      || !CONTRAINTES_VERTICALES.has(contraintes.vertical)
    ) {
      invalides.push(`${chemin}.constraints`);
    }
  }
}

/** Les exceptions de flux d'un slot direct sont introduites par la 4.4. */
function validerItemFlex(child, prefixe, invalides, flex44) {
  if (child.alignSelf !== undefined && (!flex44 || !ALIGN_SELF.has(child.alignSelf))) {
    invalides.push(`${prefixe}.alignSelf`);
  }
  if (child.flexGrow !== undefined && (!flex44 || child.flexGrow !== 1)) {
    invalides.push(`${prefixe}.flexGrow`);
  }
}

/**
 * Le dimensionnement du composant, dans les trois formes que ce repo accepte.
 *
 * La 4.8 emploie le vocabulaire CSS et les propriétés concernées ; la 4.7
 * portait les axes Figma. La 5.2 ouvre chaque axe à une référence de token,
 * pour la dimension figée qu'une variable nomme : elle décrit le composant au
 * lieu de présenter le component set. Un contrat déjà fusionné reste valide
 * dans sa version, comme la 4.2 le reste face à la récursion de la 4.3 : il
 * gagnera la forme courante à son prochain réexport.
 */
const SIZING_PAR_VERSION = {
  47: { cles: ["horizontal", "vertical"], valeurs: new Set(["fill", "hug"]), tokens: false },
  48: { cles: ["width", "height"], valeurs: new Set(["stretch", "fit-content"]), tokens: false },
  52: { cles: ["width", "height"], valeurs: new Set(["stretch", "fit-content"]), tokens: true },
};

/**
 * Le composant porte seul son dimensionnement, et le porte toujours.
 *
 * Ce champ est ce qui rend une absence lisible ailleurs : sans lui, un slot
 * sans `flexGrow` couvre aussi bien un contenu qui se suffit qu'une largeur
 * imposée. Les deux propriétés sont donc requises ensemble : une seule
 * laisserait l'autre à deviner.
 */
function validerSizingDuComposant(
  structure,
  invalides,
  formeAttendue,
  prefixe = "structure",
) {
  const sizing = structure?.sizing;
  if (!formeAttendue) {
    if (sizing !== undefined) invalides.push(`${prefixe}.sizing`);
    return;
  }
  const { cles, valeurs, tokens } = formeAttendue;
  const axeValide = (axe) => valeurs.has(axe) || (tokens && isTokenReference(axe));
  if (!estObjet(sizing) || !cles.every((cle) => axeValide(sizing[cle]))) {
    invalides.push(`${prefixe}.sizing`);
  }
}

/**
 * Taille figée d'un slot : un carré garde la référence seule, sinon chaque
 * côté figé est nommé.
 *
 * Un objet vide décrirait un slot qui prétend porter une dimension sans en
 * donner aucune : l'ambiguïté même que ce champ sert à lever.
 */
function tailleValide(size, cotesNommes) {
  if (isTokenReference(size)) return true;
  if (!cotesNommes || !estObjet(size)) return false;
  const cotes = Object.entries(size);
  return cotes.length > 0
    && cotes.every(([cote, valeur]) =>
      (cote === "width" || cote === "height") && isTokenReference(valeur));
}

const CLES_DE_BORNES = new Set(["minWidth", "maxWidth", "minHeight", "maxHeight"]);

/**
 * Bornes de taille de la 5.3, sur le composant comme sur un slot.
 *
 * Elles ne se confondent pas avec `size` : une borne s'applique quel que soit le
 * menu de dimensionnement, et le cas courant est un layer qui remplit son axe
 * sans dépasser une largeur. Chaque côté est nommé et tokenisé : un objet vide
 * annoncerait des bornes sans en donner aucune, alors que le contrat omet
 * simplement le champ quand il n'en publie pas.
 */
function bornesValides(bounds) {
  if (!estObjet(bounds)) return false;
  const entrees = Object.entries(bounds);
  return entrees.length > 0
    && entrees.every(([cle, valeur]) => CLES_DE_BORNES.has(cle) && isTokenReference(valeur));
}

/** Avant la 5.3, `bounds` n'existe pas : sa présence est une forme inconnue. */
function validerBornes(porteur, chemin, invalides, bornes53) {
  if (porteur?.bounds === undefined) return;
  if (!bornes53 || !bornesValides(porteur.bounds)) invalides.push(`${chemin}.bounds`);
}

/**
 * Valide l'arbre textuel introduit en 4.3.
 *
 * Chaque enfant récursif reste un vrai slot traçable. Un conteneur peut omettre
 * son layout lorsque Figma n'expose pas d'auto-layout applicable, mais il ne
 * peut pas porter en même temps une typographie qui n'appartiendrait qu'à une
 * de ses feuilles.
 */
function validerStructure(children, prefixe, invalides, capacites) {
  // Un slot est une adresse relative à son parent. Deux enfants homonymes la
  // rendent ambiguë : qui descend un `slotPath`, un chemin de peinture ou un
  // `icons.*.slot` retient le premier des deux, et rend le mauvais calque sans
  // qu'aucun contrôle ne l'en avertisse. L'unicité ne se demande qu'entre
  // enfants d'un même parent, un chemin distinguant deux homonymes de niveaux
  // différents.
  const slotsDuNiveau = new Set();
  for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
    const chemin = `${prefixe}[${index}]`;
    if (!estObjet(child)) {
      invalides.push(chemin);
      continue;
    }
    if (!estTexte(child.slot)) invalides.push(`${chemin}.slot`);
    else if (slotsDuNiveau.has(child.slot)) invalides.push(`${chemin}.slot`);
    else slotsDuNiveau.add(child.slot);
    if (capacites.pieces150 && child.figmaLayer !== undefined && typeof child.figmaLayer !== "string") {
      invalides.push(`${chemin}.figmaLayer`);
    }
    // Une prop absente de `props` reste admise : l'Exporter la range parmi les pertes de portabilité du contrat.
    if (child.visibilityProp !== undefined && !estTexte(child.visibilityProp)) invalides.push(`${chemin}.visibilityProp`);
    validerItemFlex(child, chemin, invalides, capacites.flex44);
    validerPlacement(child, chemin, invalides, capacites);
    if (child.size !== undefined && !tailleValide(child.size, capacites.dimensionnement)) {
      invalides.push(`${chemin}.size`);
    }
    validerDimensionsLaterales(child, chemin, invalides, capacites.cotesPartiels10);
    validerBornes(child, chemin, invalides, capacites.bornes53);
    validerWrap(child, chemin, invalides, capacites);
    validerGrille(child, chemin, invalides, capacites);
    if (child.typography !== undefined && !typographieValide(child.typography)) {
      invalides.push(`${chemin}.typography`);
    }

    if (child.children === undefined) {
      if (child.layout !== undefined) invalides.push(`${chemin}.layout`);
      if (child.gap !== undefined) invalides.push(`${chemin}.gap`);
      if (child.wrap !== undefined) invalides.push(`${chemin}.wrap`);
      if (child.justifyContent !== undefined) invalides.push(`${chemin}.justifyContent`);
      if (child.alignItems !== undefined) invalides.push(`${chemin}.alignItems`);
      continue;
    }
    validerConteneurFlex(child, chemin, invalides, capacites.flex44);
    if (!capacites.recursion43 || !Array.isArray(child.children) || child.children.length === 0) {
      invalides.push(`${chemin}.children`);
      continue;
    }
    if (child.typography !== undefined) invalides.push(`${chemin}.typography`);
    if (child.layout !== undefined && !layoutsAcceptes(capacites).has(child.layout)) {
      invalides.push(`${chemin}.layout`);
    }
    if (child.gap !== undefined && child.gap !== null && !isTokenReference(child.gap)) {
      invalides.push(`${chemin}.gap`);
    }
    validerStructure(child.children, `${chemin}.children`, invalides, capacites);
  }
}

/** Les dispositions qu'un conteneur peut annoncer ; la grille arrive en 6.0. */
function layoutsAcceptes(capacites) {
  return capacites.grille60 ? LAYOUTS_AVEC_GRILLE : LAYOUTS_FLEX;
}

const LAYOUTS_FLEX = new Set(["flex-row", "flex-column"]);
const LAYOUTS_AVEC_GRILLE = new Set(["flex-row", "flex-column", "grid"]);

/** Les deux tokens de paragraphe, que la 13.0 ajoute à `TypographyTokens`. */
const TOKENS_TYPOGRAPHIQUES_130 = ["paragraphSpacing", "paragraphIndent"];

const CHAMPS_TYPOGRAPHIQUES = new Set([
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  ...TOKENS_TYPOGRAPHIQUES_130,
]);

/** Tous les chemins de slots réellement publiés par `structure.children`. */
function cheminsDeSlots(children, prefixe = [], resultat = new Set()) {
  for (const child of Array.isArray(children) ? children : []) {
    if (!estObjet(child) || !estTexte(child.slot)) continue;
    const chemin = [...prefixe, child.slot];
    resultat.add(JSON.stringify(chemin));
    cheminsDeSlots(child.children, chemin, resultat);
  }
  return resultat;
}

const COTES_RADIUS = new Set(["topLeft", "topRight", "bottomRight", "bottomLeft"]);
const COTES_PADDING_X = new Set(["left", "right"]);
const COTES_PADDING_Y = new Set(["top", "bottom"]);

function refsLateralesValides(valeur, cotes, partiels) {
  if (isTokenReference(valeur)) return true;
  if (!estObjet(valeur)) return false;
  const entrees = Object.entries(valeur);
  return entrees.length > 0
    && (partiels || entrees.length === cotes.size)
    && entrees.every(([cote, ref]) => cotes.has(cote) && isTokenReference(ref));
}

/** Valide radius et padding à toute profondeur, y compris leurs formes partielles v10. */
function validerDimensionsLaterales(porteur, prefixe, invalides, partiels) {
  if (
    porteur?.radius !== undefined
    && porteur.radius !== null
    && !refsLateralesValides(porteur.radius, COTES_RADIUS, partiels)
  ) invalides.push(`${prefixe}.radius`);

  if (porteur?.padding === undefined) return;
  const padding = porteur.padding;
  if (
    !estObjet(padding)
    || (!Object.hasOwn(padding, "x") && !Object.hasOwn(padding, "y"))
    || (Object.hasOwn(padding, "x") && padding.x !== null && !refsLateralesValides(padding.x, COTES_PADDING_X, partiels))
    || (Object.hasOwn(padding, "y") && padding.y !== null && !refsLateralesValides(padding.y, COTES_PADDING_Y, partiels))
  ) invalides.push(`${prefixe}.padding`);
}

/**
 * Les cibles de visibilité et les typographies des slots hors de la vue de référence, que `lireLeContrat` juge sous `structure`.
 * Un slot peut n'exister que dans une de ces vues. La vue de référence se lit sur le contrat reçu : la forme canonique ne la nomme plus.
 */
function champsInvalidesDesAutresVues(contrat) {
  const invalides = [];
  for (const [cle, structure] of Object.entries(estObjet(contrat?.viewStructures) ? contrat.viewStructures : {})) {
    if (cle === contrat.structure?.view) continue;
    const prefixe = `viewStructures.${cle}.children`;
    validerVisibilites(structure?.children, prefixe, invalides);
    refuserTypographiesDeSlots(structure?.children, prefixe, invalides);
  }
  return invalides;
}

/** La 4.6 retire toute ancienne description typographique portée par un slot. */
function refuserTypographiesDeSlots(children, prefixe, invalides) {
  for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
    if (!estObjet(child)) continue;
    const chemin = `${prefixe}[${index}]`;
    if (child.typography !== undefined) invalides.push(`${chemin}.typography`);
    refuserTypographiesDeSlots(child.children, `${chemin}.children`, invalides);
  }
}

/** Valide le catalogue de styles et renvoie ses clés exploitables. */
function validerTextStyles(textStyles, invalides) {
  const cles = new Set();
  for (const [cle, definition] of Object.entries(estObjet(textStyles) ? textStyles : {})) {
    const prefixe = `textStyles.${cle}`;
    if (!estTexte(cle) || !estObjet(definition)) {
      invalides.push(prefixe);
      continue;
    }
    cles.add(cle);
    if (!estTexte(definition.figmaName)) invalides.push(`${prefixe}.figmaName`);
    // Depuis la 13.0, un style sans variable n'a pas de `tokens` et publie ses
    // `literals`. `validerTypographie130` refuse `literals` avant la 13.0.
    if (definition.tokens === undefined && estObjet(definition.literals)) continue;
    if (
      !estObjet(definition.tokens)
      || Object.keys(definition.tokens).length === 0
      || Object.entries(definition.tokens).some(
        ([champ, valeur]) => !CHAMPS_TYPOGRAPHIQUES.has(champ) || !isTokenReference(valeur),
      )
    ) {
      invalides.push(`${prefixe}.tokens`);
    }
  }
  return cles;
}

/**
 * Valide l'arbre parallèle aux axes et les liens feuille → slot → style.
 * Comme les autres arbres de variantes, un set sans axe garde un niveau de
 * repli `variant` pour ne perdre aucun variant.
 */
function validerVariantTypography(
  node,
  profondeur,
  profondeurAttendue,
  prefixe,
  slots,
  styles,
  stylesUtilises,
  invalides,
) {
  if (profondeur === profondeurAttendue) {
    if (!Array.isArray(node)) {
      invalides.push(prefixe);
      return;
    }
    const cheminsVus = new Set();
    for (const [index, usage] of node.entries()) {
      const chemin = `${prefixe}[${index}]`;
      if (
        !estObjet(usage)
        || !Array.isArray(usage.slotPath)
        || usage.slotPath.length === 0
        || usage.slotPath.some((segment) => !estTexte(segment))
      ) {
        invalides.push(`${chemin}.slotPath`);
        continue;
      }
      const cleChemin = JSON.stringify(usage.slotPath);
      if (!slots.has(cleChemin) || cheminsVus.has(cleChemin)) {
        invalides.push(`${chemin}.slotPath`);
      }
      cheminsVus.add(cleChemin);
      if (!estTexte(usage.style) || !styles.has(usage.style)) {
        invalides.push(`${chemin}.style`);
      } else {
        stylesUtilises.add(usage.style);
      }
    }
    return;
  }

  if (!estObjet(node) || Object.keys(node).length === 0) {
    invalides.push(prefixe);
    return;
  }
  for (const [cle, enfant] of Object.entries(node)) {
    if (!estTexte(cle)) invalides.push(`${prefixe}.${cle}`);
    validerVariantTypography(
      enfant,
      profondeur + 1,
      profondeurAttendue,
      `${prefixe}.${cle}`,
      slots,
      styles,
      stylesUtilises,
      invalides,
    );
  }
}

/**
 * La 4.5 place la font size de chaque taille dans `structure.sizes`.
 * Une font size sur un slot resterait celle du seul variant de référence et
 * contredirait la carte complète dès que les tailles divergent.
 */
function validerFontSizesParTaille(children, prefixe, invalides) {
  for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
    if (!estObjet(child)) continue;
    const chemin = `${prefixe}[${index}]`;
    if (estObjet(child.typography) && child.typography.fontSize !== undefined) {
      invalides.push(`${chemin}.typography.fontSize`);
    }
    validerFontSizesParTaille(child.children, `${chemin}.children`, invalides);
  }
}

/**
 * Slots publiés par le contrat, toutes structures confondues et à toute
 * profondeur.
 *
 * Une icône peut n'exister que dans un variant que la projection de référence
 * ne montre pas : c'est la raison d'être même de `icons.<clé>.slot`. La
 * chercher dans la seule projection de référence refuse donc exactement le cas
 * que ce champ existe pour décrire, et le premier contrat à en porter une l'a
 * prouvé. L'autorité côté producteur balaie `viewStructures` en entier
 * (`UCM-Toolkit/tests/lois.ts`) ; ce relevé fait la même chose.
 *
 * Un contrat antérieur à la 11.0 n'a pas de catalogue de structures : le
 * relevé se réduit alors à sa projection, c'est-à-dire à son unique arbre.
 */
function slotsPubliesDuContrat(contrat, projection) {
  const slots = new Set();
  const relever = (children) => {
    for (const child of Array.isArray(children) ? children : []) {
      if (!estObjet(child)) continue;
      if (estTexte(child.slot)) slots.add(child.slot);
      relever(child.children);
    }
  };
  for (const structure of Object.values(
    estObjet(contrat?.viewStructures) ? contrat.viewStructures : {},
  )) relever(structure?.children);
  relever(projection?.children);
  return slots;
}

/**
 * Valide les champs optionnels des icônes.
 *
 * `slot` est vérifié contre les slots réels : c'est lui qui situe une icône que
 * le variant de référence ne contient pas, donc absente de `children`. Un slot
 * qui n'existe nulle part la rendrait impossible à placer : exactement le
 * silence que ce champ existe pour supprimer.
 */
function validerIcones(icons, slots, props, invalides) {
  for (const [cle, icon] of Object.entries(estObjet(icons) ? icons : {})) {
    if (icon?.policy === "modifiable") {
      const runtimeProp = icon.runtimeProp;
      const prop = estTexte(runtimeProp) && estObjet(props) ? props[runtimeProp] : null;
      if (!estTexte(runtimeProp) || !estObjet(prop) || !["icon", "instance-swap"].includes(prop.type)) {
        invalides.push(`icons.${cle}.runtimeProp`);
      }
    }
    if (
      icon?.variants !== undefined
      && (
        !Array.isArray(icon.variants)
        || icon.variants.length === 0
        || icon.variants.some((variant) => (
          !estObjet(variant)
          || Object.keys(variant).length === 0
          || Object.values(variant).some(
            (valeur) => typeof valeur !== "string" || valeur.trim() === "",
          )
        ))
      )
    ) {
      invalides.push(`icons.${cle}.variants`);
    }
    if (icon?.slot !== undefined && (!estTexte(icon.slot) || !slots.has(icon.slot))) {
      invalides.push(`icons.${cle}.slot`);
    }
    if (icon?.size !== undefined && !estTexte(icon.size)) {
      invalides.push(`icons.${cle}.size`);
    }
  }
}

/**
 * Valide la forme de chaque prop, et pas seulement celle du bloc `props`.
 *
 * Sans ce contrôle, une prop `enum` sans `values` traversait le garde-fou au
 * vert, puis faisait lever une `TypeError` au générateur de types : un plantage
 * de script au lieu d'un diagnostic, alors que l'ordre voulu est justement
 * « diagnostiquer avant de produire ». Le défaut appartient à l'export : c'est
 * ici qu'il doit être nommé.
 *
 * On vérifie aussi que le défaut d'un enum fait partie de ses valeurs : un
 * défaut hors liste rend le composant impossible à typer sans le trahir.
 */
function validerProps(props, invalides, booleensComplets = false) {
  for (const [nom, prop] of Object.entries(estObjet(props) ? props : {})) {
    if (!estObjet(prop) || typeof prop.type !== "string" || prop.type === "") {
      invalides.push(`props.${nom}.type`);
      continue;
    }
    if (booleensComplets && prop.type === "boolean" && typeof prop.default !== "boolean") {
      invalides.push(`props.${nom}.default`);
    }
    if (prop.type !== "enum") continue;
    if (
      !Array.isArray(prop.values)
      || prop.values.length === 0
      || prop.values.some((valeur) => typeof valeur !== "string" || valeur.trim() === "")
    ) {
      invalides.push(`props.${nom}.values`);
      continue;
    }
    if (prop.default !== undefined && !prop.values.includes(prop.default)) {
      invalides.push(`props.${nom}.default`);
    }
  }
}

function validerTokensExacts(tokens, prefixe, invalides) {
  if (!estObjet(tokens)) return;
  for (const [cle, valeur] of Object.entries(tokens)) {
    if (!estTexte(cle) || !isTokenReference(valeur)) invalides.push(`${prefixe}.${cle}`);
  }
}

function largeurDeStrokeValide(width, partiels = false) {
  if (width === undefined) return true;
  if (width === null || isTokenReference(width)) return true;
  if (!estObjet(width)) return false;
  const cotes = new Set(["top", "right", "bottom", "left"]);
  const entrees = Object.entries(width);
  return entrees.length > 0
    && (partiels || entrees.length === cotes.size)
    && entrees.every(([cote, valeur]) => cotes.has(cote) && isTokenReference(valeur));
}

function validerStrokesExacts(strokes, prefixe, invalides, partiels = false) {
  if (!estObjet(strokes)) return;
  for (const [cle, stroke] of Object.entries(strokes)) {
    if (
      !estObjet(stroke)
      || !isTokenReference(stroke.color)
      || !largeurDeStrokeValide(stroke.width, partiels)
      || (stroke.align !== undefined && !["inside", "center", "outside"].includes(stroke.align))
      || (Object.hasOwn(stroke, "inLayout") && (stroke.inLayout !== true || stroke.align !== "inside"))
    ) invalides.push(`${prefixe}.${cle}`);
  }
}

const TYPES_DE_PROPS_V8 = new Set([
  "enum", "boolean", "string", "icon", "instance-swap", "slot",
]);
const TYPES_DE_COMPOSANTS_FIGMA = new Set(["COMPONENT", "COMPONENT_SET"]);

function valeursPrefereesValides(valeurs) {
  return Array.isArray(valeurs) && valeurs.every((valeur) => (
    estObjet(valeur)
    && TYPES_DE_COMPOSANTS_FIGMA.has(valeur.type)
    && estTexte(valeur.key)
    && (valeur.name === undefined || typeof valeur.name === "string")
  ));
}

/** Le compte des valeurs préférées que le contrat 15.1 omet : un entier strictement positif, absent quand il vaudrait 0. */
function compteOmisValide(compte) {
  return Number.isInteger(compte) && compte > 0;
}

/** Le réglage de l'instance par défaut d'un échange (15.2) : un objet de textes et de booléens, comme `args`. */
function reglageDuDefautValide(reglage) {
  return estObjet(reglage) && Object.values(reglage).every((valeur) => typeof valeur === "string" || typeof valeur === "boolean");
}

/** La v8 porte enfin les deux types de component properties jusque-là perdus. */
function validerPropsV8(props, invalides) {
  for (const [nom, prop] of Object.entries(estObjet(props) ? props : {})) {
    const prefixe = `props.${nom}`;
    if (!estObjet(prop) || !TYPES_DE_PROPS_V8.has(prop.type)) {
      invalides.push(`${prefixe}.type`);
      continue;
    }
    // Le schéma déclare `default` et `preferredValues` facultatifs et refuse `null` : l'exporteur omet `default`
    // quand Figma n'en donne pas. Une absence est donc valide, et une valeur présente doit avoir la bonne forme.
    if (prop.type === "instance-swap") {
      if (prop.default !== undefined && !estTexte(prop.default)) invalides.push(`${prefixe}.default`);
      if (prop.defaultArgs !== undefined && !reglageDuDefautValide(prop.defaultArgs)) invalides.push(`${prefixe}.defaultArgs`);
      if (prop.preferredValues !== undefined && !valeursPrefereesValides(prop.preferredValues)) {
        invalides.push(`${prefixe}.preferredValues`);
      }
      if (prop.preferredValuesOmitted !== undefined && !compteOmisValide(prop.preferredValuesOmitted)) {
        invalides.push(`${prefixe}.preferredValuesOmitted`);
      }
    }
    if (prop.type === "slot") {
      if (prop.default !== undefined && !["string", "boolean"].includes(typeof prop.default)) {
        invalides.push(`${prefixe}.default`);
      }
      if (prop.preferredValues !== undefined && !valeursPrefereesValides(prop.preferredValues)) {
        invalides.push(`${prefixe}.preferredValues`);
      }
      if (prop.preferredValuesOmitted !== undefined && !compteOmisValide(prop.preferredValuesOmitted)) {
        invalides.push(`${prefixe}.preferredValuesOmitted`);
      }
      if (prop.settings !== undefined && !estObjet(prop.settings)) {
        invalides.push(`${prefixe}.settings`);
      }
    }
  }
}

function signatureDeValeurs(valeurs) {
  return JSON.stringify(
    Object.entries(estObjet(valeurs) ? valeurs : {}).sort(([gauche], [droite]) =>
      gauche.localeCompare(droite)),
  );
}

/** Valide un arbre racine portable sans les anciens arbres parallèles. */
function validerStructureDeVariant(structure, prefixe, invalides, capacites, formeDuSizing) {
  if (!estObjet(structure)) return;
  if ((!capacites.pieces150 || structure.layout !== undefined) && !layoutsAcceptes(capacites).has(structure.layout)) {
    invalides.push(`${prefixe}.layout`);
  }
  if (structure.gap !== undefined && structure.gap !== null && !isTokenReference(structure.gap)) invalides.push(`${prefixe}.gap`);
  validerConteneurFlex(structure, prefixe, invalides, capacites.flex44);
  validerWrap(structure, prefixe, invalides, capacites);
  validerGrille(structure, prefixe, invalides, capacites);
  validerSizingDuComposant(structure, invalides, formeDuSizing, prefixe);
  validerDimensionsLaterales(structure, prefixe, invalides, capacites.cotesPartiels10);
  validerBornes(structure, prefixe, invalides, capacites.bornes53);
  // Un conteneur sans slot n'écrit plus `children: []` depuis la 11.0.
  if (structure.children === undefined && capacites.catalogues110) return;
  if (!Array.isArray(structure.children)) invalides.push(`${prefixe}.children`);
  else validerStructure(structure.children, `${prefixe}.children`, invalides, capacites);
}

function validerPlacementsDePeinture(vue, prefixe, invalides, slots, requis, capacites) {
  if (!requis) return;
  const placements = vue?.paintPlacements;
  if (!estObjet(placements)) {
    invalides.push(`${prefixe}.paintPlacements`);
    return;
  }
  for (const champ of ["fills", "strokes"]) {
    const groupe = placements[champ];
    // Depuis la 11.0, un groupe vide n'est pas écrit : un composant qui ne
    // peint aucun contour n'a pas de `strokes`, et l'absence le dit.
    if (groupe === undefined && capacites.catalogues110) continue;
    if (!estObjet(groupe)) {
      invalides.push(`${prefixe}.paintPlacements.${champ}`);
      continue;
    }
    for (const [cle, chemins] of Object.entries(groupe)) {
      const vus = new Set();
      if (
        !estTexte(cle)
        || !Array.isArray(chemins)
        || chemins.some((chemin) => {
          const signature = JSON.stringify(chemin);
          const valide = Array.isArray(chemin)
            && chemin.every(estTexte)
            && (chemin.length === 0 || slots.has(signature))
            && !vus.has(signature);
          vus.add(signature);
          return !valide;
        })
      ) invalides.push(`${prefixe}.paintPlacements.${champ}.${cle}`);
    }
  }
}

/** Valide une vue exacte, inline en v8 ou cataloguée en v9. */
function validerVueExacte(contrat, vue, prefixe, invalides, capacites, formeDuSizing) {
  if (!estObjet(vue)) {
    invalides.push(prefixe);
    return;
  }
  if (!estObjet(vue.structure)) invalides.push(`${prefixe}.structure`);
  else validerStructureDeVariant(
    vue.structure, `${prefixe}.structure`, invalides, capacites, formeDuSizing,
  );
  const slots = cheminsDeSlots(vue?.structure?.children);
  validerPlacementsDePeinture(
    vue,
    prefixe,
    invalides,
    slots,
    capacites.peinturesSituees10,
    capacites,
  );
  if (!Array.isArray(vue.typography)) invalides.push(`${prefixe}.typography`);
  else {
    for (const [usageIndex, usage] of vue.typography.entries()) {
      if (
        !estObjet(usage)
        || !Array.isArray(usage.slotPath)
        || !slots.has(JSON.stringify(usage.slotPath))
        || !estTexte(usage.style)
        || !Object.hasOwn(contrat.textStyles ?? {}, usage.style)
      ) invalides.push(`${prefixe}.typography[${usageIndex}]`);
    }
  }
  if (!Array.isArray(vue.composes)) invalides.push(`${prefixe}.composes`);
  else {
    for (const [composeIndex, compose] of vue.composes.entries()) {
      if (
        !estObjet(compose)
        || !estTexte(compose.component)
        || !estTexte(compose.figmaLayer)
        || (compose.visibilityProp !== undefined && !estTexte(compose.visibilityProp))
      ) invalides.push(`${prefixe}.composes[${composeIndex}]`);
    }
  }
  if (!estObjet(vue.icons)) invalides.push(`${prefixe}.icons`);
  else {
    for (const [iconKey, placement] of Object.entries(vue.icons)) {
      if (
        !Object.hasOwn(contrat.icons ?? {}, iconKey)
        || !estObjet(placement)
        || !estTexte(placement.figmaName)
        || !Array.isArray(placement.slotPath)
        || !slots.has(JSON.stringify(placement.slotPath))
      ) invalides.push(`${prefixe}.icons.${iconKey}`);
    }
  }
}

/** Cohérence de la projection portable exacte introduite en 8.0 et normalisée en 9.0. */
/**
 * Forme du catalogue d'échantillons et intégrité de ses renvois.
 *
 * Le catalogue est un objet, chaque `variants[].sample` désigne une entrée qui
 * existe, aucune entrée n'est orpheline, et la forme d'un remplacement est
 * contrôlée à toute profondeur. C'est exactement ce qu'on contrôle pour
 * `variantViews`, et c'est tout ce que ce module-ci contrôlera jamais : le
 * contenu d'un échantillon n'engage personne.
 *
 * « Ce module-ci » n'est pas une clause de style. Une question voisine se pose
 * ailleurs, dans `validation-echantillons.mjs` : ce contenu qui n'engage
 * personne est-il seulement atteignable ? Une clé d'`args` qui ne désigne
 * aucune prop, un `slotPath` qui ne désigne aucun slot sont des adresses
 * mortes, et un lecteur ne peut ni les appliquer ni les signaler. Vérifier
 * qu'une adresse joint quelque chose ne revient jamais à exiger ce qu'elle
 * porte : c'est la seule raison pour laquelle ces contrôles-là peuvent exister
 * sans rendre l'échantillon normatif.
 */
function validerEchantillons(contrat, invalides, capacites) {
  if (!estObjet(contrat?.samples)) {
    invalides.push("samples");
    return;
  }
  const utilisees = new Set();
  // Un échantillon se cite depuis une variante de l'hôte ou d'une pièce.
  for (const [prefixe, variants] of variantsDesProprietaires(contrat, capacites)) {
    for (const [index, variant] of variants.entries()) {
      const cle = variant?.sample;
      if (cle === undefined) continue;
      if (!estTexte(cle) || !Object.hasOwn(contrat.samples, cle)) {
        invalides.push(`${prefixe}variants[${index}].sample`);
        continue;
      }
      utilisees.add(cle);
    }
  }
  for (const cle of Object.keys(contrat.samples)) {
    if (!utilisees.has(cle)) signalerUnOrphelin(invalides, `samples.${cle}`, capacites);
  }
  if (!capacites?.remplacements103) return;
  for (const [cle, echantillon] of Object.entries(contrat.samples)) {
    if (capacites.pieces150 && !estObjet(echantillon)) invalides.push(`samples.${cle}`);
    validerRemplacements(echantillon?.composes, `samples.${cle}.composes`, invalides);
    // Les écarts des pièces, à toute profondeur : chacun règle aussi des dépendances.
    const ecarts = [{ pieces: echantillon?.pieces, base: `samples.${cle}.pieces` }];
    while (capacites.pieces150 && ecarts.length > 0) {
      const { pieces, base } = ecarts.pop();
      for (const [rang, piece] of (Array.isArray(pieces) ? pieces : []).entries()) {
        validerRemplacements(piece?.composes, `${base}[${rang}].composes`, invalides);
        ecarts.push({ pieces: piece?.pieces, base: `${base}[${rang}].pieces` });
      }
    }
  }
}

/**
 * Forme des remplacements d'instance, à toute profondeur de composition.
 *
 * La récursion n'est pas un luxe : une dépendance imbriquée porte ses propres
 * `swaps`, et l'icône du bouton d'une alerte est exactement ce cas. S'arrêter
 * au premier niveau laisserait passer sans contrôle la moitié des composés.
 *
 * `masterPath` doit être non vide : c'est un chemin de calques du maître de la
 * dépendance, cible comprise, et un chemin vide ne désigne rien qu'un
 * consommateur puisse joindre. Ce qu'il désigne réellement se vérifie contre le
 * contrat de la dépendance, donc ailleurs.
 */
function validerRemplacements(composes, prefixe, invalides) {
  // Le parcours tient sa pile lui-même, dans l'ordre de la récursion d'origine :
  // un échantillon imbriqué 10 000 fois épuisait la pile de Node.
  const empiler = (pile, liste, base) => {
    const instances = Array.isArray(liste) ? liste : [];
    for (let index = instances.length - 1; index >= 0; index -= 1) {
      pile.push({ instance: instances[index], chemin: `${base}[${index}]` });
    }
  };
  const pile = [];
  empiler(pile, composes, prefixe);
  while (pile.length > 0) {
    const { instance, chemin } = pile.pop();
    if (!estObjet(instance)) continue;
    if (instance.swaps !== undefined) {
      const malForme = (
        !Array.isArray(instance.swaps)
        || instance.swaps.some((swap) => (
          !estObjet(swap)
          || !Array.isArray(swap.masterPath)
          || swap.masterPath.length === 0
          || !swap.masterPath.every(estTexte)
          || !estTexte(swap.component)
        ))
      );
      if (malForme) invalides.push(`${chemin}.swaps`);
    }
    empiler(pile, instance.composes, `${chemin}.composes`);
  }
}

function validerVersion8(contrat, invalides, capacites, formeDuSizing) {
  validerPropsV8(contrat?.props, invalides);
  // Les catalogues appartiennent à la racine : l'hôte les juge seul, une entrée de pièce non.
  if (capacites.echantillons102 && !capacites.entree) validerEchantillons(contrat, invalides, capacites);
  const version9 = versionMajeure(contrat) >= 9;
  // Sans axe, la 11.0 n'écrit pas `variantAxes` : un `COMPONENT` seul n'a rien
  // à nommer, et l'absence dit exactement cela.
  const axes = Array.isArray(contrat?.structure?.variantAxes)
    ? contrat.structure.variantAxes
    : [];
  // FORMAT.md : `props.<axe>` et `variantAxes` ne divergent pas. Sans sa prop, un axe
  // laisse le code sans rien à comparer, et le contrat cassé passerait pour conforme.
  const axeDEtats = contrat?.stateModel?.axis;
  for (const axe of axes) {
    if (!estTexte(axe) || axe === axeDEtats) continue;
    if (contrat?.props?.[axe]?.type !== "enum") invalides.push(`props.${axe}`);
  }
  const variants = Array.isArray(contrat?.variants) ? contrat.variants : [];
  if (variants.length === 0) invalides.push("variants");
  const signatures = new Set();
  const vuesUtilisees = new Set();

  if (version9 && estObjet(contrat?.variantViews) && !capacites.entree) {
    for (const viewId of Object.keys(contrat.variantViews)) {
      // La vue est résolue avant d'être validée : depuis la 11.0 elle n'est
      // qu'un jeu de renvois, et c'est l'arbre au bout du renvoi qui se contrôle.
      const vue = vueExacteDuVariant(contrat, { view: viewId });
      if (!estObjet(vue) || !estObjet(vue.structure)) {
        invalides.push(`variantViews.${viewId}`);
        continue;
      }
      // Une vue de pièce se juge contre les icônes de sa pièce, non contre celles de l'hôte.
      for (const juge of jugesDeLaVue(contrat, viewId, capacites)) {
        validerVueExacte(juge, vue, `variantViews.${viewId}`, invalides, capacites, formeDuSizing);
      }
    }
  }

  for (const [index, variant] of variants.entries()) {
    const prefixe = `variants[${index}]`;
    if (!estObjet(variant)) {
      invalides.push(prefixe);
      continue;
    }
    if (!estTexte(variant.nodeId)) invalides.push(`${prefixe}.nodeId`);
    // Depuis la 11.0 le nom Figma peut vivre dans `figmaVariantLabels` plutôt
    // que sur le variant. Ce qui compte est qu'il soit atteignable.
    if (!estTexte(nomFigmaDuVariant(contrat, variant))) invalides.push(`${prefixe}.figmaName`);
    const valeurs = capacites.catalogues110 && variant.values === undefined && axes.length === 0
      ? {}
      : variant.values;
    if (
      !estObjet(valeurs)
      || Object.values(valeurs).some((valeur) => !estTexte(valeur))
      || new Set(Object.keys(valeurs)).size !== axes.length
      || axes.some((axe) => !Object.hasOwn(valeurs, axe))
    ) invalides.push(`${prefixe}.values`);
    // Deux nodes peuvent porter accidentellement les mêmes coordonnées Figma.
    // La v8 les conserve tous les deux dans l'ordre et le diagnostic de
    // l'Exporter nomme l'ambiguïté.
    signatures.add(signatureDeValeurs(variant.values));
    if (version9) {
      if (!estTexte(variant.view) || !Object.hasOwn(contrat.variantViews ?? {}, variant.view)) {
        invalides.push(`${prefixe}.view`);
      } else {
        vuesUtilisees.add(variant.view);
      }
      // Avant la 10.2, `sample` n'existe pas : sa présence est une forme
      // inconnue, au même titre que les champs de vue inlinés depuis la 9.0.
      if (!capacites.echantillons102 && variant.sample !== undefined) {
        invalides.push(`${prefixe}.sample`);
      }
      for (const legacyField of [
        "structure", "typography", "composes", "icons", "paintPlacements", "effects",
      ]) {
        if (variant[legacyField] !== undefined) invalides.push(`${prefixe}.${legacyField}`);
      }
    } else {
      validerVueExacte(contrat, variant, prefixe, invalides, capacites, formeDuSizing);
    }
    // Une feuille sans couleur ne s'écrit plus depuis la 11.0 : `{}` et
    // l'absence disent la même chose, et l'absence ne coûte rien à lire.
    const feuilleAbsenteAdmise = capacites.catalogues110;
    if (variant.tokens === undefined && feuilleAbsenteAdmise) {
      // Rien à valider : le variant ne lie aucune couleur.
    } else if (!estObjet(variant.tokens)) invalides.push(`${prefixe}.tokens`);
    else validerTokensExacts(variant.tokens, `${prefixe}.tokens`, invalides);
    if (variant.strokes === undefined && feuilleAbsenteAdmise) {
      // idem : aucun contour lié.
    } else if (!estObjet(variant.strokes)) invalides.push(`${prefixe}.strokes`);
    else validerStrokesExacts(
      variant.strokes,
      `${prefixe}.strokes`,
      invalides,
      capacites.cotesPartiels10,
    );
    if (capacites.peinturesSituees10 && version9) {
      const vue = vueExacteDuVariant(contrat, variant);
      for (const [champ, feuilles] of [["fills", variant.tokens], ["strokes", variant.strokes]]) {
        const clesPlacees = Object.keys(vue?.paintPlacements?.[champ] ?? {}).sort();
        const clesFeuille = Object.keys(estObjet(feuilles) ? feuilles : {}).sort();
        if (JSON.stringify(clesPlacees) !== JSON.stringify(clesFeuille)) {
          invalides.push(`variantViews.${variant.view}.paintPlacements.${champ}`);
        }
      }
    }
  }

  if (version9 && estObjet(contrat?.variantViews) && !capacites.entree) {
    // Avec des pièces, une vue se cite aussi depuis une variante de pièce ou un renvoi.
    const citees = capacites.pieces150 ? capacites.usages.vues : vuesUtilisees;
    for (const viewId of Object.keys(contrat.variantViews)) {
      if (!citees.has(viewId)) signalerUnOrphelin(invalides, `variantViews.${viewId}`, capacites);
    }
  }

  const enumProps = Object.entries(estObjet(contrat?.props) ? contrat.props : {})
    .filter(([name, prop]) => axes.includes(name) && estObjet(prop) && prop.type === "enum");
  for (const [index, variant] of variants.entries()) {
    for (const [name, prop] of enumProps) {
      const value = variant?.values?.[name];
      if (!estTexte(value) || !Array.isArray(prop.values) || !prop.values.includes(value)) {
        invalides.push(`variants[${index}].values.${name}`);
      }
    }
  }
  // La règle ne porte que sur les axes qui déclarent un défaut. Un axe sans
  // défaut n'est pas incomplet : le contrat n'en publie un que si le designer
  // l'a écrit, et l'exiger de tous ferait de l'absence une faute.
  const avecDefaut = enumProps.filter(([, prop]) => prop.default !== undefined);
  if (avecDefaut.length > 0) {
    const defaults = Object.fromEntries(avecDefaut.map(([name, prop]) => [name, prop.default]));
    const hasDefaultCombination = variants.some((variant) =>
      Object.entries(defaults).every(([name, value]) => variant?.values?.[name] === value));
    if (!hasDefaultCombination) invalides.push("variants.defaults");
  }

  // Filet, pas garantie. Le moteur construit les clés de `structure.sizes` et
  // les valeurs de la prop depuis le même axe Figma : les deux ensembles y sont
  // égaux, et ce contrôle ne peut rien y attraper. Il ne mord que sur un
  // contrat écrit à la main ou produit par un tiers. La prop qui sélectionne le
  // catalogue se retrouve comme le format le décrit, par ses valeurs ; zéro ou
  // plusieurs candidates ne donnent aucun verdict, parce que l'ambiguïté se
  // signale au consommateur et ne se tranche pas ici.
  const tailles = estObjet(contrat?.structure?.sizes) ? Object.keys(contrat.structure.sizes) : [];
  if (tailles.length > 0) {
    const candidates = Object.entries(estObjet(contrat?.props) ? contrat.props : {})
      .filter(([, prop]) => (
        estObjet(prop)
        && prop.type === "enum"
        && Array.isArray(prop.values)
        && tailles.every((cle) => prop.values.includes(cle))
      ));
    if (candidates.length === 1) {
      const [nom, prop] = candidates[0];
      if (prop.default !== undefined && !tailles.includes(prop.default)) {
        invalides.push(`props.${nom}.default`);
      }
    }
  }

  if (version9) {
    const definitions = estObjet(contrat?.propertyBindingDefinitions)
      ? contrat.propertyBindingDefinitions
      : {};
    const definitionsUtilisees = new Set();
    for (const [definitionId, definition] of capacites.entree ? [] : Object.entries(definitions)) {
      // Une définition vise la prop du propriétaire dont une variante la lie.
      const proprietaires = capacites.pieces150
        ? capacites.usages.definitions.get(definitionId) ?? [contrat]
        : [contrat];
      if (
        !estObjet(definition)
        || !estTexte(definition.prop)
        || proprietaires.some((proprietaire) => !Object.hasOwn(proprietaire.props ?? {}, definition.prop))
        || !estTexte(definition.figmaPropName)
        || !new Set(["visible", "characters", "mainComponent"]).has(definition.target)
        || !Array.isArray(definition.figmaPath)
        || definition.figmaPath.some((segment) => !estTexte(segment))
      ) invalides.push(`propertyBindingDefinitions.${definitionId}`);
    }
    for (const [variantIndex, variant] of variants.entries()) {
      if (variant?.bindings === undefined) continue;
      if (!Array.isArray(variant.bindings)) {
        invalides.push(`variants[${variantIndex}].bindings`);
        continue;
      }
      for (const [bindingIndex, binding] of variant.bindings.entries()) {
        const prefixe = `variants[${variantIndex}].bindings[${bindingIndex}]`;
        if (
          !estObjet(binding)
          || !estTexte(binding.definition)
          || !Object.hasOwn(definitions, binding.definition)
          || !estTexte(binding.nodeId)
        ) invalides.push(prefixe);
        else definitionsUtilisees.add(binding.definition);
      }
    }
    const citees = capacites.pieces150 ? capacites.usages.definitions : definitionsUtilisees;
    for (const definitionId of capacites.entree ? [] : Object.keys(definitions)) {
      if (!citees.has(definitionId)) {
        signalerUnOrphelin(invalides, `propertyBindingDefinitions.${definitionId}`, capacites);
      }
    }
  } else {
    const bindings = Array.isArray(contrat?.propertyBindings) ? contrat.propertyBindings : [];
    for (const [index, binding] of bindings.entries()) {
      const prefixe = `propertyBindings[${index}]`;
      if (
        !estObjet(binding)
        || !estTexte(binding.prop)
        || !Object.hasOwn(contrat.props ?? {}, binding.prop)
        || !estTexte(binding.figmaPropName)
        || !new Set(["visible", "characters", "mainComponent"]).has(binding.target)
        || !estTexte(binding.nodeId)
        || !Array.isArray(binding.figmaPath)
        || binding.figmaPath.some((segment) => !estTexte(segment))
        || !estObjet(binding.variant)
        || !signatures.has(signatureDeValeurs(binding.variant))
      ) invalides.push(prefixe);
    }
  }

  // Les pertes d'une pièce vivent dans les métadonnées de l'hôte : l'entrée n'a pas de `meta`.
  if (capacites.entree) return;
  const diagnostics = Array.isArray(contrat?.meta?.diagnostics)
    ? contrat.meta.diagnostics
    : [];
  if (diagnostics.some((diagnostic) => (
    !estObjet(diagnostic)
    || !estTexte(diagnostic.code)
    || !new Set(capacites.pieces150 ? ["warning"] : ["info", "warning", "error"]).has(diagnostic.severity)
    || !estTexte(diagnostic.message)
  ))) invalides.push("meta.diagnostics");
  if (capacites.pieces150) for (const [index, diagnostic] of diagnostics.entries()) {
    const chemin = `meta.diagnostics[${index}]`;
    if (diagnostic?.contractPath !== undefined && typeof diagnostic.contractPath !== "string") invalides.push(`${chemin}.contractPath`);
    if (diagnostic?.figma !== undefined) {
      if (!estObjet(diagnostic.figma)) invalides.push(`${chemin}.figma`);
      else for (const champ of ["nodeId", "nodeName", "variantName", "property"]) {
        if (diagnostic.figma[champ] !== undefined && typeof diagnostic.figma[champ] !== "string") invalides.push(`${chemin}.figma.${champ}`);
      }
    }
  }
  if (
    !new Set(["complete", "partial"]).has(contrat?.meta?.coverage?.portable)
  ) invalides.push("meta.coverage");
}

const CATALOGUES_DE_VUES_11 = {
  structure: "viewStructures",
  typography: "viewTypographies",
  composes: "viewComposes",
  icons: "viewIcons",
  paintPlacements: "viewPaintPlacements",
  effects: "viewEffects",
};

/**
 * La forme canonique d'un contrat : ses renvois résolus, ses élisions rendues.
 *
 * Ce geste n'est pas une compatibilité dormante, et n'est propre à aucune
 * version : c'est une normalisation, qui rétablit ce que l'élision a retiré (un
 * groupe de peintures vide, un `children` absent) pour qu'un seul validateur
 * voie une seule forme.
 *
 * L'objet rendu ne réécrit pas `meta.contractVersion` : un contrat qui
 * circulerait en affirmant une version qui n'est pas la sienne ferait supprimer
 * par un élagage « au raisonnement sur les gates » le chemin qui valide tout le
 * reste. La grammaire de lecture est choisie par `champsInvalidesDuContrat`, en
 * un seul endroit nommé, et ne voyage pas avec la donnée.
 */
function formeCanonique(contrat) {
  const vueDeReference = contrat?.viewStructures?.[contrat?.structure?.view];
  // Matérialiser, c'est rendre à la forme 10.3 ce que la 11.0 a cessé d'écrire.
  // Un groupe de peintures vide n'est plus publié depuis la 11.0 : le rétablir
  // ici évite que le validateur 10.3 (qui a le droit d'exiger les deux groupes
  //) lise une élision comme une absence.
  const auxDeuxGroupes = (vue) => (estObjet(vue) ? {
    ...vue,
    paintPlacements: vue.paintPlacements === undefined || estObjet(vue.paintPlacements)
      ? { fills: {}, strokes: {}, ...vue.paintPlacements }
      : vue.paintPlacements,
    ...auxEnfants(vue.structure),
  } : vue);

  // Même geste pour l'arbre : un conteneur dont aucun descendant ne porte
  // d'information publiable n'a pas de `children`, un `[]` ne s'écrivant pas.
  // Sans ce rétablissement, le validateur 10.3 (qui a le droit de l'exiger)
  // refuserait un contrat parfaitement valide, et le refus porterait sur un
  // composant qu'aucun contrat existant n'a encore produit. Une valeur présente
  // qui n'est pas une liste reste telle quelle : la masquer la ferait accepter.
  const auxEnfants = (structure) => (estObjet(structure)
    ? { structure: { ...structure, children: structure.children === undefined ? [] : structure.children } }
    : {});
  const variantViews = Object.fromEntries(
    Object.keys(estObjet(contrat?.variantViews) ? contrat.variantViews : {}).map((view) => [
      view,
      auxDeuxGroupes(vueExacteDuVariant(contrat, { view })),
    ]),
  );
  const optionnel = (cle, neutre) => (
    Object.hasOwn(contrat ?? {}, cle) ? contrat[cle] : neutre
  );

  return {
    ...contrat,
    meta: {
      ...contrat?.meta,
      warnings: [],
      diagnostics: Array.isArray(contrat?.meta?.diagnostics) ? contrat.meta.diagnostics : [],
    },
    props: optionnel("props", {}),
    variantViews,
    propertyBindingDefinitions: optionnel("propertyBindingDefinitions", {}),
    variants: (Array.isArray(contrat?.variants) ? contrat.variants : []).map((variant) => ({
      ...variant,
      figmaName: nomFigmaDuVariant(contrat, variant),
      values: Object.hasOwn(variant ?? {}, "values") ? variant.values : {},
      tokens: Object.hasOwn(variant ?? {}, "tokens") ? variant.tokens : {},
      strokes: Object.hasOwn(variant ?? {}, "strokes") ? variant.strokes : {},
    })),
    structure: {
      ...vueDeReference,
      children: vueDeReference?.children === undefined ? [] : vueDeReference.children,
      ...(estObjet(contrat?.structure?.sizes) ? { sizes: contrat.structure.sizes } : {}),
      variantAxes: contrat?.structure?.variantAxes === undefined ? [] : contrat.structure.variantAxes,
    },
    stateModel: optionnel("stateModel", null),
    icons: optionnel("icons", {}),
    textStyles: optionnel("textStyles", {}),
    composes: optionnel("composes", []),
    samples: optionnel("samples", {}),
    intent: optionnel("intent", null),
    tokensUsed: [],
  };
}

/** Vérifie les renvois et les seules obligations propres à la forme 11.0. */
/** Côtés d'accroche d'un layer hors du flux, et forme de la distance publiée. */
const COTES_INSET = new Set(["top", "right", "bottom", "left"]);
const DISTANCE_INSET = /^-?\d+(?:\.\d+)?px$/;
const ROTATION = /^-?\d+(?:\.\d+)?deg$/;

/**
 * Valide le placement hors du flux et la rotation, introduits par la 12.0.
 *
 * Pourquoi ces deux-là sont contrôlés alors que le validateur ne double jamais
 * le schéma : `inset` complète une famille (`position` et `constraints`) que
 * ce fichier vérifie déjà depuis la 6.0, et laisser le troisième membre sans
 * contrôle serait un oubli, pas une politique. Quant à `rotation`, sa valeur
 * part telle quelle dans un `transform` : mal formée, elle produit un CSS que
 * le navigateur ignore sans erreur ni repli, la perte visuelle muette que
 * `tokenVar` existe déjà pour empêcher ailleurs.
 *
 * Le contrôle vit ici, dans le validateur de la forme déclarée et non dans la
 * passe canonique, parce que celle-ci se lit selon la grammaire pivot 10.3 :
 * une capacité « au moins 12.0 » y serait toujours fausse, et le contrôle
 * toujours muet.
 */
function validerPlacement120(contrat, invalides) {
  const place120 = versionAuMoins(contrat, 12, 0);

  const validerRotation = (valeur, chemin) => {
    if (valeur === undefined) return;
    if (!place120 || !estTexte(valeur) || !ROTATION.test(valeur)) invalides.push(chemin);
  };

  const validerInset = (valeur, chemin) => {
    if (valeur === undefined) return;
    if (
      !place120
      || !estObjet(valeur)
      || Object.keys(valeur).length === 0
      || Object.entries(valeur).some(([cote, distance]) => (
        !COTES_INSET.has(cote) || !estTexte(distance) || !DISTANCE_INSET.test(distance)
      ))
    ) invalides.push(chemin);
  };

  const parcourir = (children, prefixe) => {
    for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
      if (!estObjet(child)) continue;
      const chemin = `${prefixe}[${index}]`;
      validerInset(child.inset, `${chemin}.inset`);
      validerRotation(child.rotation, `${chemin}.rotation`);
      parcourir(child.children, `${chemin}.children`);
    }
  };

  for (const [vue, structure] of Object.entries(
    estObjet(contrat?.viewStructures) ? contrat.viewStructures : {},
  )) {
    if (!estObjet(structure)) continue;
    validerRotation(structure.rotation, `viewStructures.${vue}.rotation`);
    parcourir(structure.children, `viewStructures.${vue}.children`);
  }
}

/**
 * Valide `rendering.keyRoles`, introduit par la 12.0.
 *
 * C'est un renvoi, pas une valeur : la résolution publiée par le format est
 * `roles[keyRoles[côté][clé] ?? clé]`. Un rôle nommé là et absent de `roles`
 * rend donc `undefined`, et le rendu de cette couleur disparaît sans un mot :
 * le contrat valide un défaut au lieu de le nommer. Tous les autres renvois de
 * ce contrat sont vérifiés ici ; celui-ci n'a aucune raison d'y échapper.
 */
function validerKeyRoles120(contrat, invalides) {
  const keyRoles = contrat?.rendering?.keyRoles;
  if (keyRoles === undefined) return;
  if (!versionAuMoins(contrat, 12, 0) || !estObjet(keyRoles)) {
    invalides.push("rendering.keyRoles");
    return;
  }
  const roles = estObjet(contrat?.rendering?.roles) ? contrat.rendering.roles : {};
  for (const [cote, table] of Object.entries(keyRoles)) {
    if (!["fills", "strokes"].includes(cote) || !estObjet(table)) {
      invalides.push(`rendering.keyRoles.${cote}`);
      continue;
    }
    for (const [cle, role] of Object.entries(table)) {
      if (!estTexte(role) || !Object.hasOwn(roles, role)) {
        invalides.push(`rendering.keyRoles.${cote}.${cle}`);
      }
    }
  }
}

/** Les clés de `literals`, et les valeurs CSS que chacune accepte. */
const LITTERAUX_TYPOGRAPHIQUES = {
  textTransform: new Set(["uppercase", "lowercase", "capitalize"]),
  fontVariantCaps: new Set(["small-caps", "all-small-caps"]),
  textDecorationLine: new Set(["underline", "line-through"]),
  fontStyle: new Set(["italic"]),
  textWrapStyle: new Set(["balance", "pretty"]),
  textBox: new Set(["trim-both cap alphabetic"]),
};

/** Les champs d'usage lus sur le calque, `lineClamp` excepté, et leurs valeurs CSS. */
const USAGES_TYPOGRAPHIQUES = {
  textAlign: new Set(["center", "right", "justify"]),
  alignContent: new Set(["center", "end"]),
  textOverflow: new Set(["ellipsis"]),
};

/**
 * Valide ce que la 13.0 ajoute à la typographie : deux tokens et `literals` sur
 * un style, quatre champs sur un usage.
 *
 * Le validateur ne double pas le schéma d'ordinaire. Ces valeurs font
 * exception, parce qu'elles partent telles quelles dans une déclaration CSS :
 * `text-transform: upper` est ignoré par le navigateur sans erreur ni repli.
 *
 * Même emplacement que `validerPlacement120`, pour la même raison : la passe
 * canonique se lit selon la grammaire pivot, où une capacité « au moins 13.0 »
 * serait toujours fausse.
 */
function validerTypographie130(contrat, invalides) {
  const typographie130 = versionAuMoins(contrat, 13, 0);

  for (const [cle, definition] of Object.entries(
    estObjet(contrat?.textStyles) ? contrat.textStyles : {},
  )) {
    if (!estObjet(definition)) continue;
    const prefixe = `textStyles.${cle}`;
    for (const champ of TOKENS_TYPOGRAPHIQUES_130) {
      if (!typographie130 && definition.tokens?.[champ] !== undefined) {
        invalides.push(`${prefixe}.tokens.${champ}`);
      }
    }
    const literals = definition.literals;
    if (literals === undefined) continue;
    if (!typographie130 || !estObjet(literals) || Object.keys(literals).length === 0) {
      invalides.push(`${prefixe}.literals`);
      continue;
    }
    for (const [champ, valeur] of Object.entries(literals)) {
      if (!Object.hasOwn(LITTERAUX_TYPOGRAPHIQUES, champ)
        || !LITTERAUX_TYPOGRAPHIQUES[champ].has(valeur)) {
        invalides.push(`${prefixe}.literals.${champ}`);
      }
    }
  }

  for (const [vue, usages] of Object.entries(
    estObjet(contrat?.viewTypographies) ? contrat.viewTypographies : {},
  )) {
    for (const [index, usage] of (Array.isArray(usages) ? usages : []).entries()) {
      if (!estObjet(usage)) continue;
      const prefixe = `viewTypographies.${vue}[${index}]`;
      for (const [champ, valeurs] of Object.entries(USAGES_TYPOGRAPHIQUES)) {
        if (usage[champ] === undefined) continue;
        if (!typographie130 || !valeurs.has(usage[champ])) invalides.push(`${prefixe}.${champ}`);
      }
      if (usage.lineClamp !== undefined && (
        !typographie130 || !Number.isInteger(usage.lineClamp) || usage.lineClamp < 1
      )) invalides.push(`${prefixe}.lineClamp`);
      // FORMAT.md, champs d'usage : `textOverflow` se publie seulement avec `lineClamp`.
      if (usage.textOverflow !== undefined && usage.lineClamp === undefined) invalides.push(`${prefixe}.textOverflow`);
    }
  }
}

/** Les champs qu'un effet porte selon son type, `type` excepté. */
const CHAMPS_D_EFFET = {
  "drop-shadow": new Set(["color", "offsetX", "offsetY", "blur", "spread"]),
  "inner-shadow": new Set(["color", "offsetX", "offsetY", "blur", "spread"]),
  "layer-blur": new Set(["blur"]),
  "backdrop-blur": new Set(["blur"]),
};

/** Valide un effet d'un effect style : un type connu, et ses seuls champs, en références. */
function validerEffet(effet, prefixe, invalides) {
  if (!estObjet(effet) || !Object.hasOwn(CHAMPS_D_EFFET, effet.type)) {
    invalides.push(prefixe);
    return;
  }
  for (const [champ, valeur] of Object.entries(effet)) {
    if (champ === "type") continue;
    if (!CHAMPS_D_EFFET[effet.type].has(champ) || !isTokenReference(valeur)) {
      invalides.push(`${prefixe}.${champ}`);
    }
  }
}

/**
 * Valide ce que la 14.0 ajoute pour les effets : le catalogue `effectStyles`,
 * le catalogue `viewEffects` et le renvoi `effects` d'une vue.
 *
 * Un usage joint un calque de la vue qui le cite, `[]` désignant la racine, et
 * un style du catalogue ; un style qu'aucun usage ne cite est refusé, comme un
 * text style. L'existence du renvoi et les entrées orphelines de `viewEffects`
 * relèvent de `CATALOGUES_DE_VUES_11`.
 */
function validerEffets140(contrat, invalides, contexte) {
  const effets140 = versionAuMoins(contrat, 14, 0);
  const styles = contrat?.effectStyles;
  const catalogue = contrat?.viewEffects;
  if (styles !== undefined && (!effets140 || !estObjet(styles))) invalides.push("effectStyles");
  if (catalogue !== undefined && (!effets140 || !estObjet(catalogue))) invalides.push("viewEffects");

  for (const [cle, definition] of Object.entries(estObjet(styles) ? styles : {})) {
    const prefixe = `effectStyles.${cle}`;
    if (!estObjet(definition)) {
      invalides.push(prefixe);
      continue;
    }
    if (!estTexte(definition.figmaName)) invalides.push(`${prefixe}.figmaName`);
    if (!Array.isArray(definition.effects) || definition.effects.length === 0) {
      invalides.push(`${prefixe}.effects`);
      continue;
    }
    for (const [index, effet] of definition.effects.entries()) {
      validerEffet(effet, `${prefixe}.effects[${index}]`, invalides);
    }
  }

  const stylesCites = new Set();
  for (const [viewId, renvois] of Object.entries(
    estObjet(contrat?.variantViews) ? contrat.variantViews : {},
  )) {
    const reference = renvois?.effects;
    if (reference === undefined) continue;
    if (!effets140) invalides.push(`variantViews.${viewId}.effects`);
    const usages = estObjet(catalogue) ? catalogue[reference] : undefined;
    if (usages === undefined) continue;
    if (!Array.isArray(usages)) {
      invalides.push(`viewEffects.${reference}`);
      continue;
    }
    const slots = cheminsDeSlots(vueExacteDuVariant(contrat, { view: viewId })?.structure?.children);
    for (const [index, usage] of usages.entries()) {
      if (estTexte(usage?.style)) stylesCites.add(usage.style);
      if (
        !estObjet(usage)
        || !Array.isArray(usage.slotPath)
        || !usage.slotPath.every(estTexte)
        || (usage.slotPath.length > 0 && !slots.has(JSON.stringify(usage.slotPath)))
        || !estTexte(usage.style)
        || !Object.hasOwn(estObjet(styles) ? styles : {}, usage.style)
      ) invalides.push(`viewEffects.${reference}[${index}]`);
    }
  }
  for (const cle of Object.keys(estObjet(styles) ? styles : {})) {
    if (!stylesCites.has(cle)) signalerUnOrphelin(invalides, `effectStyles.${cle}`, contexte);
  }
}

/**
 * Valide `opacity`, que la 14.0 ajoute au composant et à chaque slot : une
 * référence de token, jamais un nombre.
 */
function validerOpacite140(contrat, invalides) {
  const opacite140 = versionAuMoins(contrat, 14, 0);

  const validerOpacite = (valeur, chemin) => {
    if (valeur === undefined) return;
    if (!opacite140 || !isTokenReference(valeur)) invalides.push(chemin);
  };

  const parcourir = (children, prefixe) => {
    for (const [index, child] of (Array.isArray(children) ? children : []).entries()) {
      if (!estObjet(child)) continue;
      const chemin = `${prefixe}[${index}]`;
      validerOpacite(child.opacity, `${chemin}.opacity`);
      parcourir(child.children, `${chemin}.children`);
    }
  };

  for (const [vue, structure] of Object.entries(
    estObjet(contrat?.viewStructures) ? contrat.viewStructures : {},
  )) {
    if (!estObjet(structure)) continue;
    validerOpacite(structure.opacity, `viewStructures.${vue}.opacity`);
    parcourir(structure.children, `viewStructures.${vue}.children`);
  }
}

function champsInvalidesDeLaFormeCanonique(contrat, contexte) {
  const invalides = [];
  const requis = [
    ["name", estTexte],
    ["meta.contractVersion", estTexte],
    ["meta.exportedAt", estTexte],
    ["meta.figma", estObjet],
    ...(contexte.pieces ? [["meta.figma.fileName", estTexte], ["meta.figma.nodeId", estTexte]] : []),
    ["meta.coverage", estObjet],
    ["viewStructures", estObjet],
    ["variantViews", estObjet],
    ["variants", Array.isArray],
    ["structure", estObjet],
    ["structure.view", estTexte],
    ["rendering.roles", estObjet],
  ];
  for (const [chemin, valide] of requis) {
    if (!valide(lire(contrat, chemin))) invalides.push(chemin);
  }
  if (contrat?.meta?.diagnostics !== undefined && !Array.isArray(contrat.meta.diagnostics)) {
    invalides.push("meta.diagnostics");
  }
  for (const interdit of ["tokensUsed", "meta.warnings"]) {
    if (lire(contrat, interdit) !== undefined) invalides.push(interdit);
  }
  for (const champ of Object.keys(estObjet(contrat?.structure) ? contrat.structure : {})) {
    if (!["view", "sizes", "variantAxes"].includes(champ)) invalides.push(`structure.${champ}`);
  }

  const utilises = Object.fromEntries(
    Object.values(CATALOGUES_DE_VUES_11).map((catalogue) => [catalogue, new Set()]),
  );
  const referenceStructure = contrat?.structure?.view;
  if (estTexte(referenceStructure)) utilises.viewStructures.add(referenceStructure);
  // La structure de référence d'une pièce est aussi une entrée du catalogue.
  if (contexte.pieces) {
    for (const entree of Object.values(estObjet(contrat?.pieces) ? contrat.pieces : {})) {
      if (estTexte(entree?.structure?.view)) utilises.viewStructures.add(entree.structure.view);
    }
  }

  for (const [viewId, renvois] of Object.entries(
    estObjet(contrat?.variantViews) ? contrat.variantViews : {},
  )) {
    if (!estObjet(renvois)) {
      invalides.push(`variantViews.${viewId}`);
      continue;
    }
    for (const [champ, catalogue] of Object.entries(CATALOGUES_DE_VUES_11)) {
      const reference = renvois[champ];
      if (champ === "structure" && !estTexte(reference)) {
        invalides.push(`variantViews.${viewId}.structure`);
        continue;
      }
      if (reference === undefined && champ !== "structure") continue;
      if (
        !estTexte(reference)
        || !estObjet(contrat?.[catalogue])
        || !Object.hasOwn(contrat[catalogue], reference)
      ) {
        invalides.push(`variantViews.${viewId}.${champ}`);
        continue;
      }
      utilises[catalogue].add(reference);
    }
  }

  for (const [catalogue, references] of Object.entries(utilises)) {
    const entrees = estObjet(contrat?.[catalogue]) ? Object.keys(contrat[catalogue]) : [];
    for (const reference of entrees) {
      if (!references.has(reference)) {
        signalerUnOrphelin(invalides, `${catalogue}.${reference}`, { refus: contexte.refus });
      }
    }
  }
  if (
    estTexte(referenceStructure)
    && !Object.hasOwn(estObjet(contrat?.viewStructures) ? contrat.viewStructures : {}, referenceStructure)
  ) invalides.push("structure.view");

  for (const [definitionId, definition] of Object.entries(
    estObjet(contrat?.propertyBindingDefinitions) ? contrat.propertyBindingDefinitions : {},
  )) {
    if (definition?.nodeSuffix !== undefined && !estTexte(definition.nodeSuffix)) {
      invalides.push(`propertyBindingDefinitions.${definitionId}.nodeSuffix`);
    }
  }

  const etiquettes = contrat?.figmaVariantLabels;
  if (etiquettes !== undefined && (!estObjet(etiquettes) || !estObjet(etiquettes.axes)
    || !estObjet(etiquettes.values))) {
    invalides.push("figmaVariantLabels");
  }

  validerPlacement120(contrat, invalides);
  validerKeyRoles120(contrat, invalides);
  validerTypographie130(contrat, invalides);
  validerEffets140(contrat, invalides, contexte);
  validerOpacite140(contrat, invalides);
  return invalides;
}

/** Métadonnées d'export que seule la racine porte : une entrée de pièce n'a pas de `meta`. */
const METADONNEES_DE_LA_RACINE = new Set(["meta.exportedAt", "meta.figma", "meta.coverage"]);

/** Un chemin qui désigne un catalogue de la racine garde son adresse, même rendu par une entrée. */
const CHEMIN_DE_CATALOGUE = /^(variantViews|view[A-Z]\w*|propertyBindingDefinitions|textStyles|effectStyles|samples)(\.|\[|$)/;

/** Champs de flux intérieur, que la racine de la vue d'une pièce porte et que son slot ne porte jamais (§2.3). */
const CHAMPS_DE_FLUX_INTERIEUR = [
  "layout", "justifyContent", "alignItems", "wrap", "gap", "rowGap", "columnGap",
  "padding", "radius", "columns", "rows", "columnSizes", "rowSizes",
];

/** Plafond des combinaisons d'axes qu'un renvoi explore pour le point 14. */
const COMBINAISONS_MAXIMALES = 4096;

/** Code d'une perte de projection, que l'export publie avec `coverage.portable` à `partial`. */
const CODE_DE_PERTE = "UCM_PORTABLE_PROJECTION_WARNING";

/**
 * Une entrée de catalogue que rien ne cite (point 10).
 *
 * Elle reste un chemin invalide pour tous les lecteurs ; `refus` reçoit en plus
 * le point, quand l'appelant le collecte.
 */
function signalerUnOrphelin(invalides, chemin, contexte) {
  invalides.push(chemin);
  contexte?.refus?.push({ point: 10, chemin });
}

/** Les variantes de l'hôte, puis celles de chaque pièce quand le contrat en pose. */
function variantsDesProprietaires(contrat, capacites) {
  const groupes = [["", Array.isArray(contrat?.variants) ? contrat.variants : []]];
  if (!capacites?.pieces150) return groupes;
  for (const [cle, entree] of Object.entries(estObjet(contrat?.pieces) ? contrat.pieces : {})) {
    if (estObjet(entree)) groupes.push([`pieces.${cle}.`, Array.isArray(entree.variants) ? entree.variants : []]);
  }
  return groupes;
}

/** Les contrats contre lesquels une vue se juge : l'hôte, ou la pièce dont une variante ou un renvoi la cite. */
function jugesDeLaVue(contrat, viewId, capacites) {
  const proprietaires = capacites.pieces150 ? capacites.usages.vues.get(viewId) : undefined;
  if (!proprietaires?.size) return [contrat];
  return [...proprietaires].map((cle) => (cle === null ? contrat : contratDeLaPiece(contrat, cle)));
}

/**
 * Chaque variante de l'hôte et des pièces, puis chaque renvoi à toute profondeur.
 *
 * Un renvoi se lit dans la vue de son porteur (variante ou renvoi parent) : le
 * slot de ce chemin nomme la pièce, donc l'entrée dont il décrit l'occurrence.
 * Un cycle de pièces arrête le parcours sans refus, que le point 9 prononcera.
 */
function indexerLesPieces(contrat) {
  const entrees = estObjet(contrat?.pieces) ? contrat.pieces : {};
  const facades = new Map();
  const facade = (cle) => {
    if (!facades.has(cle)) facades.set(cle, contratDeLaPiece(contrat, cle));
    return facades.get(cle);
  };
  const renvois = [];
  const porteurs = [];
  const parcourir = (proprietaire, cleProprietaire, porteur, chemin, vue, pile) => {
    const arbre = vue?.structure;
    porteurs.push({ porteur, chemin, arbre, proprietaire, cleProprietaire });
    for (const [index, renvoi] of (Array.isArray(porteur.pieces) ? porteur.pieces : []).entries()) {
      if (!estObjet(renvoi)) continue;
      const cheminDuRenvoi = `${chemin}.pieces[${index}]`;
      const slot = Array.isArray(renvoi.slotPath) ? slotAuChemin(arbre, renvoi.slotPath) : undefined;
      const cle = estTexte(slot?.piece) && estObjet(entrees[slot.piece]) ? slot.piece : undefined;
      const vueDuRenvoi = estTexte(renvoi.view) ? vueExacteDuVariant(contrat, renvoi) : undefined;
      renvois.push({ renvoi, chemin: cheminDuRenvoi, proprietaire, cleProprietaire, slot, cle, vue: vueDuRenvoi });
      if (cle && !pile.includes(cle) && pile.length < PROFONDEUR_MAXIMALE_DES_PIECES) {
        parcourir(facade(cle), cle, renvoi, cheminDuRenvoi, vueDuRenvoi, [...pile, cle]);
      }
    }
  };
  for (const [index, variant] of (Array.isArray(contrat?.variants) ? contrat.variants : []).entries()) {
    if (estObjet(variant)) parcourir(contrat, null, variant, `variants[${index}]`, vueExacteDuVariant(contrat, variant), []);
  }
  for (const [cle, entree] of Object.entries(entrees)) {
    if (!estObjet(entree)) continue;
    for (const [index, variant] of (Array.isArray(entree.variants) ? entree.variants : []).entries()) {
      if (!estObjet(variant)) continue;
      parcourir(facade(cle), cle, variant, `pieces.${cle}.variants[${index}]`, vueExacteDuVariant(contrat, variant), [cle]);
    }
  }
  return { renvois, porteurs, facade };
}

/**
 * Ce que les variantes de l'hôte, des pièces et leurs renvois citent : les vues
 * (avec la pièce qui les cite) et les définitions de liaison (avec le contrat dont
 * elles visent les props).
 */
function usagesDuContrat(contrat) {
  const index = indexerLesPieces(contrat);
  const vues = new Map();
  const definitions = new Map();
  const citerUneVue = (vue, cle) => {
    if (!estTexte(vue)) return;
    if (!vues.has(vue)) vues.set(vue, new Set());
    vues.get(vue).add(cle);
  };
  const citerLesLiaisons = (variant, proprietaire) => {
    for (const liaison of Array.isArray(variant?.bindings) ? variant.bindings : []) {
      if (!estTexte(liaison?.definition)) continue;
      const deja = definitions.get(liaison.definition) ?? [];
      if (!deja.includes(proprietaire)) definitions.set(liaison.definition, [...deja, proprietaire]);
    }
  };
  for (const variant of Array.isArray(contrat?.variants) ? contrat.variants : []) {
    citerUneVue(variant?.view, null);
    citerLesLiaisons(variant, contrat);
  }
  for (const [cle, entree] of Object.entries(estObjet(contrat?.pieces) ? contrat.pieces : {})) {
    if (!estObjet(entree)) continue;
    for (const variant of Array.isArray(entree.variants) ? entree.variants : []) {
      citerUneVue(variant?.view, cle);
      citerLesLiaisons(variant, index.facade(cle));
    }
  }
  for (const { renvoi, cle } of index.renvois) citerUneVue(renvoi.view, cle ?? null);
  return { vues, definitions, index };
}

/** Les adresses des slots `piece` d'un arbre, à toute profondeur. */
function cheminsDesSlotsDePiece(children, prefixe = [], resultat = new Set()) {
  for (const child of Array.isArray(children) ? children : []) {
    if (!estObjet(child) || !estTexte(child.slot)) continue;
    const chemin = [...prefixe, child.slot];
    if (child.piece !== undefined) resultat.add(JSON.stringify(chemin));
    cheminsDesSlotsDePiece(child.children, chemin, resultat);
  }
  return resultat;
}

/** Les clés de peinture qu'une vue place à une adresse qui existe, d'un côté (`fills` ou `strokes`). */
function clesPlaceesParLaVue(vue, cote) {
  const slots = cheminsDeSlots(vue?.structure?.children);
  const groupe = estObjet(vue?.paintPlacements?.[cote]) ? vue.paintPlacements[cote] : {};
  return Object.entries(groupe)
    .filter(([, chemins]) => Array.isArray(chemins) && chemins.some((chemin) => (
      Array.isArray(chemin) && (chemin.length === 0 || slots.has(JSON.stringify(chemin)))
    )))
    .map(([cle]) => cle)
    .sort();
}

/**
 * Axes qu'un renvoi peut faire changer : ceux que le propriétaire expose à ce slot, et l'axe d'états de la pièce. Le moteur 15.0 l'appelle
 * pour juger les couleurs d'une pièce (une occurrence peut montrer les variantes que ces axes atteignent) : une seule lecture.
 */
export function axesAtteignables(proprietaire, facade, slotPath) {
  const axes = new Map();
  const variantAxes = Array.isArray(facade?.structure?.variantAxes) ? facade.structure.variantAxes : [];
  for (const prop of Object.values(estObjet(proprietaire?.props) ? proprietaire.props : {})) {
    const source = prop?.source;
    if (!estObjet(source) || source.component !== undefined) continue;
    if (JSON.stringify(source.slotPath) !== JSON.stringify(slotPath)) continue;
    const cible = facade?.props?.[source.prop];
    if (
      estObjet(cible)
      && cible.type === "enum"
      && cible.source === undefined
      && variantAxes.includes(source.prop)
      && Array.isArray(cible.values)
    ) axes.set(source.prop, cible.values);
  }
  const etats = facade?.stateModel;
  if (estTexte(etats?.axis) && variantAxes.includes(etats.axis) && estObjet(etats.states)) {
    axes.set(etats.axis, Object.keys(etats.states));
  }
  return axes;
}

/** Les coordonnées que prend la pièce quand chaque axe atteignable prend chacune de ses valeurs. */
function* combinaisonsDAxes(axes, depart) {
  const entrees = [...axes.entries()];
  let produites = 0;
  const descendre = function* (rang, courante) {
    if (rang === entrees.length) {
      produites += 1;
      yield courante;
      return;
    }
    const [axe, valeurs] = entrees[rang];
    for (const valeur of valeurs) {
      if (produites >= COMBINAISONS_MAXIMALES) return;
      yield* descendre(rang + 1, { ...courante, [axe]: valeur });
    }
  };
  yield* descendre(0, depart);
}

/**
 * Chaque renvoi imbriqué prolonge l'identifiant de son renvoi parent (§2.4, point
 * 12) : un seul `I` initial, puis la chaîne du parent, puis l'identifiant de
 * l'enfant. Un renvoi direct, d'une variante de l'hôte ou d'une pièce, n'encode
 * pas son parent Figma : seul son texte se contrôle.
 */
function refuserLesIdentifiantsImbriques(contrat, entrees, refuser) {
  const parcourir = (renvois, chemin, parent) => {
    for (const [index, renvoi] of (Array.isArray(renvois) ? renvois : []).entries()) {
      if (!estObjet(renvoi)) continue;
      const cheminDuRenvoi = `${chemin}[${index}]`;
      const identifiant = renvoi.nodeId;
      if (!estTexte(identifiant)) {
        refuser(12, `${cheminDuRenvoi}.nodeId`);
      } else if (parent !== undefined) {
        const debut = joindreNodeIds(parent, "");
        const prolonge = identifiant.length > debut.length
          && identifiant.startsWith(debut)
          && identifiant === joindreNodeIds(parent, identifiant.slice(debut.length));
        if (!prolonge) refuser(12, `${cheminDuRenvoi}.nodeId`);
      }
      parcourir(renvoi.pieces, `${cheminDuRenvoi}.pieces`, estTexte(identifiant) ? identifiant : undefined);
    }
  };
  const porteurs = [
    ["", contrat?.variants],
    ...Object.entries(entrees).filter(([, entree]) => estObjet(entree)).map(([cle, entree]) => [`pieces.${cle}.`, entree.variants]),
  ];
  for (const [prefixe, variants] of porteurs) {
    for (const [index, variant] of (Array.isArray(variants) ? variants : []).entries()) {
      if (estObjet(variant)) parcourir(variant.pieces, `${prefixe}variants[${index}].pieces`, undefined);
    }
  }
}

/** Deux props de même type et de mêmes valeurs. */
export const memeForme = (gauche, droite) => (
  gauche?.type === droite?.type && JSON.stringify(gauche?.values) === JSON.stringify(droite?.values)
);

/** Préfixe le chemin d'une entrée de pièce, sauf s'il désigne un catalogue de la racine. */
const cheminDeLEntree = (base, chemin) => (CHEMIN_DE_CATALOGUE.test(chemin) ? chemin : `${base}.${chemin}`);

/**
 * Les pertes d'état que les renvois d'un contrat 15.0 exigent, avec leur code et leur chemin.
 * Les diagnostics présents ne changent pas ce résultat. Les autres refus ne sont pas jugés.
 */
export function pertesDEtatAttendues(contrat) {
  if (!versionAuMoins(contrat, 15, 0)) return [];
  const { renvois, facade } = indexerLesPieces(contrat);
  const pertes = [];
  // Les variants de chaque pièce, rangés une fois par leurs valeurs : une pièce se cite dans beaucoup de renvois.
  const variantsParValeurs = new Map();
  const rangerLesVariants = (cle, variantes) => {
    const connus = variantsParValeurs.get(cle);
    if (connus) return connus;
    const ranges = new Map();
    for (const variant of variantes) {
      const signature = signatureDeValeurs(variant?.values);
      if (ranges.has(signature)) ranges.get(signature).push(variant);
      else ranges.set(signature, [variant]);
    }
    variantsParValeurs.set(cle, ranges);
    return ranges;
  };
  for (const { renvoi, chemin, proprietaire, cle, slot } of renvois) {
    if (!cle || !Array.isArray(renvoi.slotPath)) continue;
    const piece = facade(cle);
    const variantes = Array.isArray(piece.variants) ? piece.variants : [];
    const citee = variantes.find((variant) => variant?.nodeId === renvoi.variant);
    if (!citee) continue;
    const depart = estObjet(citee.values) ? citee.values : {};
    const signatureDeDepart = signatureDeValeurs(depart);
    const parValeurs = rangerLesVariants(cle, variantes);
    let selection = false;
    let appariement = false;
    for (const demandees of combinaisonsDAxes(axesAtteignables(proprietaire, piece, renvoi.slotPath), depart)) {
      const signature = signatureDeValeurs(demandees);
      if (signature === signatureDeDepart) continue;
      const trouvees = parValeurs.get(signature) ?? [];
      if (trouvees.length !== 1) {
        selection = true;
      } else if (!appariement) {
        try {
          const ouverte = resoudreOccurrence(contrat, cle, renvoi, { slot, nodeId: trouvees[0].nodeId });
          appariement = ouverte.nonResolu === "appariement-ambigu";
        } catch {
          // Une vue ou une pile que la résolution refuse relève des autres points.
        }
      }
      if (selection && appariement) break;
    }
    if (selection) pertes.push({ code: CODE_SELECTION_NON_UNIQUE, chemin });
    if (appariement) pertes.push({ code: CODE_APPARIEMENT_AMBIGU, chemin });
  }

  return pertes;
}

/**
 * Les refus de la forme 15.0 (FORME-CONTRAT-15, §2.13) que le contrat seul tranche
 * en forme : points 1 à 8, 11 et 14 à 16, et le point 3 pour les échantillons de
 * pièces (§2.10), plus les points 9 et 12. Le point 10 passe par les contrôles de
 * catalogue, le point 7 d'une source vers une dépendance par le graphe
 * (`validation-graphe-contrats.mjs`), qui voit plusieurs contrats, le point 13
 * par le texte.
 *
 * Chaque pièce se juge aussi comme un contrat de la 14.0, avec les catalogues de la
 * racine : la façade de lecture lui prête ses catalogues, pas ses métadonnées.
 * Rend les chemins refusés, et note chaque refus dans `contexte.refus`.
 */
function validerLesPieces(contrat, contexte) {
  const invalides = [];
  const refuser = (point, chemin) => {
    invalides.push(chemin);
    if (!contexte.refus.some((refus) => refus.point === point && refus.chemin === chemin)) {
      contexte.refus.push({ point, chemin });
    }
  };
  const { renvois, porteurs, facade } = contexte.usages.index;
  if (contrat.pieces !== undefined && !estObjet(contrat.pieces)) invalides.push("pieces");
  const entrees = estObjet(contrat.pieces) ? contrat.pieces : {};
  const structures = estObjet(contrat.viewStructures) ? contrat.viewStructures : {};
  const vues = estObjet(contrat.variantViews) ? contrat.variantViews : {};
  const diagnostics = Array.isArray(contrat.meta?.diagnostics) ? contrat.meta.diagnostics : [];
  // Une perte se reconnaît à son code et à son chemin, jamais à son message.
  const perteDuRenvoi = (chemin, code) => diagnostics.some((diagnostic) => (
    estObjet(diagnostic) && diagnostic.contractPath === chemin && diagnostic.code === code
  ));

  // Points 4, 8 et 11, puis chaque pièce lue comme un contrat de la 14.0.
  const cleDeLHote = codeIdentifier(typeof contrat.name === "string" ? contrat.name : "");
  if (contrat.structure?.sizes !== undefined) refuser(11, "structure.sizes");
  for (const [cle, entree] of Object.entries(entrees)) {
    const base = `pieces.${cle}`;
    if (!estObjet(entree)) {
      invalides.push(base);
      continue;
    }
    if (!estTexte(entree.name) || cle !== codeIdentifier(entree.name) || cle === cleDeLHote) refuser(8, base);
    if (entree.structure?.sizes !== undefined) refuser(11, `${base}.structure.sizes`);
    if (!estTexte(entree.nodeId)) invalides.push(`${base}.nodeId`);
    if (!estTexte(entree.structure?.view) || !Object.hasOwn(structures, entree.structure.view)) {
      invalides.push(`${base}.structure.view`);
    }
    const nodeIds = new Set();
    for (const [index, variant] of (Array.isArray(entree.variants) ? entree.variants : []).entries()) {
      if (estTexte(variant?.nodeId) && nodeIds.has(variant.nodeId)) refuser(4, `${base}.variants[${index}].nodeId`);
      nodeIds.add(variant?.nodeId);
    }
    const piece = facade(cle);
    const locaux = lireLeContrat(formeCanonique(piece), GRAMMAIRE_PIVOT, {
      refus: contexte.refus, pieces: true, entree: cle,
    });
    validerKeyRoles120(piece, locaux);
    for (const chemin of locaux) invalides.push(cheminDeLEntree(base, chemin));
  }

  // Point 1 : le slot d'une pièce.
  const verifierLesSlots = (slots, chemin) => {
    for (const [index, slot] of (Array.isArray(slots) ? slots : []).entries()) {
      if (!estObjet(slot)) continue;
      const cheminDuSlot = `${chemin}[${index}]`;
      if (slot.piece !== undefined) {
        if (!estTexte(slot.piece) || !Object.hasOwn(entrees, slot.piece)) refuser(1, `${cheminDuSlot}.piece`);
        if (slot.composes !== undefined) refuser(1, `${cheminDuSlot}.composes`);
        if (slot.children !== undefined) refuser(1, `${cheminDuSlot}.children`);
        for (const champ of CHAMPS_DE_FLUX_INTERIEUR) {
          if (slot[champ] !== undefined && slot[champ] !== null) refuser(1, `${cheminDuSlot}.${champ}`);
        }
      }
      verifierLesSlots(slot.children, `${cheminDuSlot}.children`);
    }
  };
  for (const [vue, structure] of Object.entries(structures)) {
    verifierLesSlots(structure?.children, `viewStructures.${vue}.children`);
  }

  // Point 3 : les renvois d'un porteur couvrent exactement les slots `piece` de sa vue.
  for (const { porteur, chemin, arbre } of porteurs) {
    if (porteur.pieces !== undefined && !Array.isArray(porteur.pieces)) {
      refuser(3, `${chemin}.pieces`);
      continue;
    }
    if (!arbre) continue;
    const attendus = cheminsDesSlotsDePiece(arbre.children);
    const vus = new Set();
    for (const [index, renvoi] of (porteur.pieces ?? []).entries()) {
      const signature = JSON.stringify(renvoi?.slotPath);
      if (vus.has(signature) || !attendus.has(signature)) refuser(3, `${chemin}.pieces[${index}].slotPath`);
      vus.add(signature);
    }
    if ([...attendus].some((attendu) => !vus.has(attendu))) refuser(3, `${chemin}.pieces`);
  }
  // Point 3 encore : les écarts d'occurrence d'un échantillon visent des renvois du variant qui le cite (§2.10).
  for (const chemin of cheminsRefusesDesEchantillonsDePieces(contrat, contexte.usages.index)) refuser(3, chemin);

  // Point 9 : aucun cycle de pièces, et au plus 12 niveaux sur le chemin déplié de chaque variante de l'hôte.
  if (Object.keys(entrees).length > 0) {
    const liens = new Map(Object.keys(entrees).map((cle) => [cle, new Set()]));
    for (const { cleProprietaire, cle } of renvois) {
      if (cleProprietaire && cle) liens.get(cleProprietaire)?.add(cle);
    }
    const terminees = new Set();
    for (const depart of liens.keys()) {
      const actives = new Set();
      const pile = [[depart, false]];
      while (pile.length > 0) {
        const [cle, sortie] = pile.pop();
        if (sortie) {
          actives.delete(cle);
          terminees.add(cle);
        } else if (actives.has(cle)) {
          refuser(9, `pieces.${cle}`);
        } else if (!terminees.has(cle)) {
          actives.add(cle);
          pile.push([cle, true]);
          for (const cible of liens.get(cle) ?? []) pile.push([cible, false]);
        }
      }
    }
    for (const [index, variant] of (Array.isArray(contrat.variants) ? contrat.variants : []).entries()) {
      if (estObjet(variant) && refusDeLaPileDesPieces(contrat, variant)) refuser(9, `variants[${index}]`);
    }
  }
  // Point 12 : l'identifiant de chaque renvoi imbriqué prolonge celui de son parent.
  refuserLesIdentifiantsImbriques(contrat, entrees, refuser);

  // Points 2, 4, 5 et 6 : chaque renvoi, jugé contre l'entrée que son slot nomme.
  const atteintes = new Set();
  for (const { renvoi, chemin, cle, vue } of renvois) {
    if (cle) {
      atteintes.add(cle);
      const variantes = Array.isArray(facade(cle).variants) ? facade(cle).variants : [];
      if (!estTexte(renvoi.variant) || !variantes.some((variant) => variant?.nodeId === renvoi.variant)) {
        refuser(4, `${chemin}.variant`);
      }
    }
    if (!estTexte(renvoi.view) || !Object.hasOwn(vues, renvoi.view)) refuser(4, `${chemin}.view`);
    validerTokensExacts(renvoi.tokens, `${chemin}.tokens`, invalides);
    validerStrokesExacts(renvoi.strokes, `${chemin}.strokes`, invalides, true);
    for (const [cote, champ] of [["fills", "tokens"], ["strokes", "strokes"]]) {
      if (renvoi[champ] !== undefined && !estObjet(renvoi[champ])) {
        refuser(5, `${chemin}.${champ}`);
        continue;
      }
      const placees = vue ? clesPlaceesParLaVue(vue, cote) : undefined;
      if (placees && JSON.stringify(placees) !== JSON.stringify(Object.keys(renvoi[champ] ?? {}).sort())) {
        refuser(5, `${chemin}.${champ}`);
      }
    }
    if (!cle) continue;
    const piece = facade(cle);
    const desactiveVientDeLAxe = Object.keys(piece.stateModel?.states ?? {}).some(estUneValeurDesactivee);
    const api = Object.entries(estObjet(piece.props) ? piece.props : {})
      .filter(([nom, prop]) => estObjet(prop) && (prop.type === "boolean" || prop.type === "instance-swap")
        && !(desactiveVientDeLAxe && nom === "disabled" && prop.type === "boolean" && prop.source === undefined));
    if (renvoi.values !== undefined && !estObjet(renvoi.values)) {
      refuser(6, `${chemin}.values`);
      continue;
    }
    const posees = renvoi.values ?? {};
    for (const [nom, valeur] of Object.entries(posees)) {
      const prop = api.find(([cleDeLaProp]) => cleDeLaProp === nom)?.[1];
      if (!prop || typeof valeur !== (prop.type === "boolean" ? "boolean" : "string")) {
        refuser(6, `${chemin}.values.${nom}`);
      }
    }
    for (const [nom, prop] of api) {
      if (Object.hasOwn(posees, nom)) continue;
      // Un échange que l'export ne sait pas nommer reste absent quand le renvoi porte une perte.
      // Aucun code ni champ ne dit que la perte vise cet échange : toute perte du renvoi l'excuse.
      const excuse = prop.type === "instance-swap"
        && contrat.meta?.coverage?.portable === "partial"
        && perteDuRenvoi(chemin, CODE_DE_PERTE);
      if (!excuse) refuser(6, `${chemin}.values.${nom}`);
    }
  }
  for (const cle of Object.keys(entrees)) {
    if (!atteintes.has(cle)) refuser(2, `pieces.${cle}`);
  }

  // Points 7 et 16 : les sources de chaque propriétaire, relatives à lui.
  const proprietaires = [
    ["", contrat],
    ...Object.entries(entrees).filter(([, entree]) => estObjet(entree)).map(([cle]) => [`pieces.${cle}.`, facade(cle)]),
  ];
  for (const [prefixe, proprietaire] of proprietaires) {
    const signatures = new Set();
    for (const [nom, prop] of Object.entries(estObjet(proprietaire.props) ? proprietaire.props : {})) {
      if (!estObjet(prop) || prop.source === undefined) continue;
      const chemin = `${prefixe}props.${nom}`;
      const source = prop.source;
      if (
        !estObjet(source)
        || !Array.isArray(source.slotPath)
        || !source.slotPath.every(estTexte)
        || !estTexte(source.prop)
      ) {
        refuser(7, `${chemin}.source`);
        continue;
      }
      const signature = JSON.stringify([source.slotPath, source.prop, source.component ?? null]);
      if (signatures.has(signature)) refuser(16, chemin);
      signatures.add(signature);
      const slot = slotDuProprietaire(proprietaire, source.slotPath);
      if (estTexte(slot?.piece) && estObjet(entrees[slot.piece])) {
        if (source.component !== undefined) refuser(7, `${chemin}.source.component`);
        const cible = facade(slot.piece).props?.[source.prop];
        if (!estObjet(cible)) refuser(7, `${chemin}.source.prop`);
        else if (!memeForme(prop, cible)) refuser(7, `${chemin}.type`);
      } else if (estTexte(slot?.composes)) {
        // La clé publique et le type se lisent dans le contrat de la dépendance, au graphe.
        if (source.component !== slot.composes) refuser(7, `${chemin}.source.component`);
      } else {
        refuser(7, `${chemin}.source.slotPath`);
      }
      let resolution;
      try {
        resolution = resoudreSource(proprietaire, nom);
      } catch {
        resolution = undefined;
      }
      if (resolution?.nonResolu === "cycle-de-sources") refuser(7, `${chemin}.source`);
    }
  }

  // Point 14 : une sélection sans variante unique, ou un appariement ambigu, porte une perte au renvoi.
  for (const { code, chemin } of pertesDEtatAttendues(contrat)) {
    if (!perteDuRenvoi(chemin, code)) refuser(14, chemin);
  }

  // Point 15 : une perte regroupée porte l'adresse du calque et le nombre de variantes qui la contiennent.
  for (const [index, diagnostic] of diagnostics.entries()) {
    const chemin = estObjet(diagnostic) && typeof diagnostic.contractPath === "string" ? diagnostic.contractPath : "";
    const regroupee = /^(?:pieces\.([^.[\]]+)\.)?variants$/.exec(chemin);
    if (!regroupee) continue;
    const cheminDeLaPerte = `meta.diagnostics[${index}]`;
    if (!Array.isArray(diagnostic.slotPath) || !diagnostic.slotPath.every(estTexte)) {
      refuser(15, `${cheminDeLaPerte}.slotPath`);
      continue;
    }
    const contenantes = variantesDeLaPerteRegroupee(contrat, diagnostic);
    const annonce = /Dans (\d+) variantes\.$/.exec(typeof diagnostic.message === "string" ? diagnostic.message : "");
    if (!annonce || Number(annonce[1]) !== contenantes.length) refuser(15, `${cheminDeLaPerte}.message`);
  }
  return invalides;
}

/** Les variantes du propriétaire dont la vue contient l'adresse de la perte, dans leur ordre publié. */
export function variantesDeLaPerteRegroupee(contrat, diagnostic) {
  const regroupee = /^(?:pieces\.([^.[\]]+)\.)?variants$/.exec(diagnostic?.contractPath ?? "");
  if (!regroupee || !Array.isArray(diagnostic?.slotPath) || !diagnostic.slotPath.every(estTexte)) return [];
  const proprietaire = regroupee[1] === undefined ? contrat : contratDeLaPiece(contrat, regroupee[1]);
  return (Array.isArray(proprietaire?.variants) ? proprietaire.variants : []).filter((variant) => (
    estObjet(variant) && slotAuChemin(vueExacteDuVariant(proprietaire, variant)?.structure, diagnostic.slotPath)
  ));
}

/**
 * Les clés répétées d'un texte JSON, lues avant son décodage (point 13).
 *
 * `JSON.parse` garde le dernier membre d'une clé répétée : après lui, plus aucune
 * validation de l'objet ne voit le doublon. Le parcours lit une clé par son écriture
 * décodée (`"a"` et `"a"` sont la même) et s'arrête au premier défaut de
 * syntaxe, que `JSON.parse` signalera.
 */
export function clesRepeteesDuTexte(texte) {
  const repetees = [];
  const signalees = new Set();
  let position = 0;
  const finDeTexte = new Error("fin du texte");
  const sauterLesEspaces = () => {
    while (position < texte.length && " \t\n\r".includes(texte[position])) position += 1;
  };
  const lireUneChaine = () => {
    const debut = position;
    position += 1;
    while (position < texte.length && texte[position] !== '"') position += texte[position] === "\\" ? 2 : 1;
    if (position >= texte.length) throw finDeTexte;
    position += 1;
    return JSON.parse(texte.slice(debut, position));
  };
  const lireUneValeur = (chemin) => {
    sauterLesEspaces();
    const signe = texte[position];
    if (signe === "{") lireUnObjet(chemin);
    else if (signe === "[") lireUnTableau(chemin);
    else if (signe === '"') lireUneChaine();
    else {
      const debut = position;
      while (position < texte.length && !",}] \t\n\r".includes(texte[position])) position += 1;
      if (position === debut) throw finDeTexte;
    }
  };
  const lireUnObjet = (chemin) => {
    const cles = new Set();
    position += 1;
    sauterLesEspaces();
    if (texte[position] === "}") {
      position += 1;
      return;
    }
    for (;;) {
      sauterLesEspaces();
      if (texte[position] !== '"') throw finDeTexte;
      const cle = lireUneChaine();
      const cheminDeLaCle = chemin === "" ? cle : `${chemin}.${cle}`;
      if (cles.has(cle) && !signalees.has(cheminDeLaCle)) {
        signalees.add(cheminDeLaCle);
        repetees.push({ point: 13, chemin: cheminDeLaCle });
      }
      cles.add(cle);
      sauterLesEspaces();
      if (texte[position] !== ":") throw finDeTexte;
      position += 1;
      lireUneValeur(cheminDeLaCle);
      sauterLesEspaces();
      if (texte[position] === ",") {
        position += 1;
        continue;
      }
      if (texte[position] === "}") {
        position += 1;
        return;
      }
      throw finDeTexte;
    }
  };
  const lireUnTableau = (chemin) => {
    position += 1;
    sauterLesEspaces();
    if (texte[position] === "]") {
      position += 1;
      return;
    }
    for (let rang = 0; ; rang += 1) {
      lireUneValeur(`${chemin}[${rang}]`);
      sauterLesEspaces();
      if (texte[position] === ",") {
        position += 1;
        continue;
      }
      if (texte[position] === "]") {
        position += 1;
        return;
      }
      throw finDeTexte;
    }
  };
  try {
    lireUneValeur("");
  } catch {
    // Texte tronqué ou invalide : les doublons déjà lus restent rendus.
  }
  return repetees;
}

/**
 * La version selon laquelle les contrôles de ce fichier sont écrits.
 *
 * Ce pivot est une grammaire, non la version d'un contrat. Les contrôles
 * sémantiques (arbres, peintures, icônes, bindings) ont été écrits quand la
 * 10.3 était la forme courante, et la forme canonique est justement celle
 * qu'ils savent lire. Le pivot est donc un fait sur le validateur ; le laisser
 * dans `meta.contractVersion` en faisait un fait sur la donnée, et c'est ce
 * glissement-là qui rendait l'élagage dangereux.
 */
const GRAMMAIRE_PIVOT = "10.3";

/**
 * Retourne les champs absents ou mal formés pour la version déclarée.
 *
 * La 4.0 a ajouté des blocs que le code consomme directement. Les accepter
 * implicitement comme `{}` ou `[]` transformerait un export tronqué en faux
 * contrat simple.
 *
 * `grammaire` est un détail interne : la fonction s'appelle avec un seul
 * argument. Une forme canonique se lit selon le pivot, et cette substitution
 * ne dure que le temps de la lecture : le contrat, lui, garde sa version
 * réelle, celle qu'un message d'erreur doit pouvoir citer.
 */
export function champsInvalidesDuContrat(contrat, grammaire = null) {
  return lireLeContrat(contrat, grammaire, { refus: [] });
}

/**
 * Les refus numérotés d'un contrat 15.0, dans l'ordre où la validation les
 * rencontre : le point du §2.13 de la forme, et le chemin que
 * `champsInvalidesDuContrat` rend aussi.
 *
 * Une version antérieure à la 15.0 n'a aucun refus de pièce. Les entrées
 * orphelines d'un catalogue (point 10) en font partie, comptées sur l'hôte et
 * les pièces ensemble.
 */
export function refusDesPieces(contrat) {
  if (!versionAuMoins(contrat, 15, 0)) return [];
  const contexte = { refus: [] };
  lireLeContrat(contrat, null, contexte);
  return contexte.refus;
}

/**
 * Le modèle d'états couvre l'axe qu'il nomme : chaque variant porte un état publié, et `precedence` range ces états une fois chacun.
 * Un état absent laisserait des variants que le code n'a aucun moyen de choisir.
 */
function validerLesEtats(lu, invalides) {
  const etats = lu?.stateModel;
  if (!estObjet(etats) || !estObjet(etats.states) || !estTexte(etats.axis)) return;
  const publies = Object.keys(etats.states);
  for (const [index, variant] of (Array.isArray(lu.variants) ? lu.variants : []).entries()) {
    const valeur = variant?.values?.[etats.axis];
    if (valeur !== undefined && !publies.includes(valeur)) invalides.push(`variants[${index}].values.${etats.axis}`);
  }
  const rangs = Array.isArray(etats.precedence) ? etats.precedence : [];
  if (rangs.length !== publies.length || publies.some((etat) => !rangs.includes(etat))) invalides.push("stateModel.precedence");
}

/**
 * `contexte.refus` reçoit les refus numérotés. `contexte.pieces` dit que le
 * contrat déclare la 15.0 : la grammaire pivot, qui lit une forme canonique
 * déclarée en 10.3, ne le sait plus. `contexte.entree` dit que le contrat lu est
 * la façade d'une pièce, jugée avec les contrôles de la 14.0 sans les
 * catalogues ni les métadonnées de la racine.
 */
function lireLeContrat(contrat, grammaire, contexte) {
  // La substitution est ici, une fois, nommée. Elle ne quitte pas cette portée.
  const lu = grammaire === null
    ? contrat
    : { ...contrat, meta: { ...contrat?.meta, contractVersion: grammaire } };
  const major = versionMajeure(lu);
  if (grammaire === null && major >= 11) {
    const avecPieces = versionAuMoins(contrat, 15, 0);
    const lecture = {
      ...contexte,
      pieces: avecPieces,
      usages: avecPieces ? usagesDuContrat(contrat) : undefined,
    };
    const invalides = [
      ...champsInvalidesDeLaFormeCanonique(contrat, lecture),
      ...lireLeContrat(formeCanonique(contrat), GRAMMAIRE_PIVOT, lecture),
      ...champsInvalidesDesAutresVues(contrat),
      ...(avecPieces ? validerLesPieces(contrat, lecture) : []),
    ];
    return [...new Set(invalides)];
  }
  const champs = [
    ...CHAMPS_COMMUNS,
    ...(major < 11 ? CHAMPS_JUSQUA_10_3 : []),
    ...(major >= 4 ? CHAMPS_VERSION_4 : []),
    ...(major >= 4 && major < 9 ? CHAMPS_INDEX_HISTORIQUES : []),
    ...(major >= 8 ? CHAMPS_VERSION_8 : []),
    ...(major >= 8 && major < 11 ? [["meta.diagnostics", Array.isArray]] : []),
    ...(major === 8 ? CHAMPS_VERSION_8_SEULE : []),
    ...(major >= 9 ? CHAMPS_VERSION_9 : []),
    ...(major >= 9 && major < 11 ? CHAMPS_VERSION_9_JUSQUA_10_3 : []),
  ];
  const invalides = champs
    .filter(([chemin]) => !(contexte.entree && METADONNEES_DE_LA_RACINE.has(chemin)))
    .filter(([chemin, valide]) => !valide(lire(lu, chemin)))
    .map(([chemin]) => chemin);

  if (major >= 9) {
    for (const legacyPath of [
      "propertyBindings",
      "structure.variantTokens",
      "structure.variantStrokes",
      "structure.variantTypography",
    ]) {
      if (lire(lu, legacyPath) !== undefined) invalides.push(legacyPath);
    }
  }

  validerProps(lu?.props, invalides, Boolean(contexte.pieces));
  if (contexte.pieces && estObjet(lu?.stateModel)) {
    const etats = lu.stateModel;
    if (!estTexte(etats.axis)) invalides.push("stateModel.axis");
    if (!estObjet(etats.states)) invalides.push("stateModel.states");
    else for (const [cle, etat] of Object.entries(etats.states)) {
      if (!estObjet(etat)) invalides.push(`stateModel.states.${cle}`);
      else for (const champ of ["selector", "description"]) {
        if (etat[champ] !== undefined && typeof etat[champ] !== "string") invalides.push(`stateModel.states.${cle}.${champ}`);
      }
    }
    if (!Array.isArray(etats.precedence) || !etats.precedence.every(estTexte)) invalides.push("stateModel.precedence");
  }
  if (grammaire !== null || contexte.entree) validerLesEtats(lu, invalides);
  const capacites = {
    ...capacitesDuContrat(lu),
    pieces150: Boolean(contexte.pieces) && !contexte.entree,
    entree: Boolean(contexte.entree),
    usages: contexte.usages,
    refus: contexte.refus,
  };
  const formeDuSizing = () => {
    if (versionAuMoins(lu, 5, 2)) return SIZING_PAR_VERSION[52];
    return SIZING_PAR_VERSION[versionAuMoins(lu, 4, 8) ? 48 : 47];
  };
  if (versionAuMoins(lu, 8, 0)) {
    validerVersion8(lu, invalides, capacites, formeDuSizing());
  }
  // `structure` ne recopie plus l'arbre depuis la 11.0 : elle renvoie au
  // catalogue. La projection résolue est la même valeur qu'avant, et tous les
  // contrôles qui suivent la lisent sans avoir à connaître la version.
  const projection = projectionDeReference(lu);
  validerConteneurFlex(projection, "structure", invalides, capacites.flex44);
  validerWrap(projection, "structure", invalides, capacites);
  validerGrille(projection, "structure", invalides, capacites);
  validerSizingDuComposant(
    projection,
    invalides,
    capacites.dimensionnement ? formeDuSizing() : null,
  );
  validerDimensionsLaterales(
    projection,
    "structure",
    invalides,
    capacites.cotesPartiels10,
  );
  validerBornes(projection, "structure", invalides, capacites.bornes53);
  validerStructure(projection?.children, "structure.children", invalides, capacites);
  if (
    versionAuMoins(lu, 4, 5)
    && !versionAuMoins(lu, 4, 6)
    && estObjet(projection?.sizes)
  ) {
    validerFontSizesParTaille(projection.children, "structure.children", invalides);
  }
  if (versionAuMoins(lu, 4, 6)) {
    if (!estObjet(lu?.textStyles)) invalides.push("textStyles");
    if (major < 9 && !estObjet(projection?.variantTypography)) {
      invalides.push("structure.variantTypography");
    }
    refuserTypographiesDeSlots(
      projection?.children,
      "structure.children",
      invalides,
    );
    for (const [taille, dimensions] of Object.entries(
      estObjet(projection?.sizes) ? projection.sizes : {},
    )) {
      validerDimensionsLaterales(
        dimensions,
        `structure.sizes.${taille}`,
        invalides,
        capacites.cotesPartiels10,
      );
      if (estObjet(dimensions) && dimensions.fontSize !== undefined) {
        invalides.push(`structure.sizes.${taille}.fontSize`);
      }
    }

    // Les styles de texte appartiennent à la racine : l'hôte les juge, avec les vues de ses pièces.
    if (capacites.entree) {
      // Rien à juger ici pour une entrée.
    } else if (major >= 9 && estObjet(lu?.textStyles) && estObjet(lu?.variantViews)) {
      const styles = validerTextStyles(lu.textStyles, invalides);
      const stylesUtilises = new Set();
      for (const viewId of Object.keys(lu.variantViews)) {
        const vue = vueExacteDuVariant(lu, { view: viewId });
        for (const usage of Array.isArray(vue?.typography) ? vue.typography : []) {
          if (estTexte(usage?.style)) stylesUtilises.add(usage.style);
        }
      }
      for (const style of styles) {
        if (!stylesUtilises.has(style)) signalerUnOrphelin(invalides, `textStyles.${style}`, capacites);
      }
    } else if (estObjet(lu?.textStyles) && estObjet(projection?.variantTypography)) {
      const styles = validerTextStyles(lu.textStyles, invalides);
      const stylesUtilises = new Set();
      validerVariantTypography(
        projection.variantTypography,
        0,
        Math.max(Array.isArray(projection.variantAxes)
          ? projection.variantAxes.length
          : 0, 1),
        "structure.variantTypography",
        cheminsDeSlots(projection.children),
        styles,
        stylesUtilises,
        invalides,
      );
      for (const style of styles) {
        if (!stylesUtilises.has(style)) signalerUnOrphelin(invalides, `textStyles.${style}`, capacites);
      }
    }
  }
  validerVisibilites(projection?.children, "structure.children", invalides);
  validerIcones(
    lu?.icons,
    slotsPubliesDuContrat(lu, projection),
    lu?.props,
    invalides,
  );
  return invalides;
}
