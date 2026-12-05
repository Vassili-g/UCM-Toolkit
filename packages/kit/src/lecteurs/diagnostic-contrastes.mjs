/**
 * Le diagnostic des contrastes d'`ucm check` : la mesure de chaque couleur d'un
 * contrat contre son fond, sans table d'usages ni nom de collection imposé.
 *
 * Chaque couleur d'un variant se lit par le premier alias de son token dans
 * `tokens.json`, puis se résout dans chaque combinaison des modes dont elle
 * dépend, la marque et le thème le plus souvent. Son fond suit la règle de
 * FORMAT.md, section 2. Un texte ou une icône sous 4,5:1, un contour ou un
 * anneau sous 3:1, donne un constat. Une couleur translucide se compose sur son
 * fond, comme le fait C49. Une couleur Display P3, une composante hors de
 * [0, 1] ou une chaîne de plus de `PROFONDEUR_D_ALIAS` alias ne se juge pas :
 * elle donne une ligne « Couleur non vérifiée ». Le contraste vient de
 * `@ucm-kit/core/emplois`, comme dans UCM Palettes. Un variant désactivé ne se
 * mesure pas, comme dans C53 : `ecritureDeLaDesactivation` le reconnaît.
 *
 * Une paire que le thème garantit se juge au seuil de sa garantie : un texte ou une icône liés à une variable du thème, sur un fond lié à
 * une variable du thème, tiennent le seuil de la garantie qui contient cette paire (`seuilDuTexteGaranti`), jamais plus que le seuil de
 * leur rôle. Le lecteur relie un chemin du contrat à une variable du thème en suivant ses alias jusqu'à une racine que
 * `collectionUcmReconnue` lit comme `theme`, puis par `variableDuThemeReconnue` et `paletteDuTheme`. Une paire sans cette chaîne, ou de deux palettes, garde le seuil de son rôle.
 *
 * Limite : le contrat ne dit pas si un texte est en grand corps, où le seuil
 * descend à 3:1. Un texte en grand corps peut donc être signalé à tort ; un
 * faux signal reste une information. Le diagnostic ne bloque jamais la fusion.
 */
import { atteintLeSeuil, composer, contraste, couleurDansLeGamut, ecrireContraste, ecrireSeuil, OPAQUE, PROFONDEUR_D_ALIAS, seuilDuTexteGaranti, versRgb8 } from "@ucm-kit/core/emplois";
import { ecritureDeLaDesactivation, natureDuRoleDuContrat, valeurDuToken } from "@ucm-kit/core/format";
import { collectionUcmReconnue, SEUILS_PAR_ROLE, SEUILS_PAR_USAGE, SEUIL_GRAND_TEXTE_AA, paletteDuTheme, variableDuThemeReconnue } from "@ucm-kit/core/referentiel";

import { libelleNombre, rendreDiagnostic } from "./diagnostic-markdown.mjs";
import { axesDeTokens, conesDesAxes, valeurDansLeContexte } from "./modes-tokens.mjs";
import { cheminDeReference } from "./tokens-dtcg.mjs";
import { fondDesPeintures as fondDe, resoudreVueDuVariant, vueExacteDuVariant } from "./variant-views.mjs";
import { TYPES_D_ALERTE } from "@ucm-kit/core/referentiel";
import { versionAuMoins } from "./validation-contrat.mjs";

const GLYPHES = Object.fromEntries(TYPES_D_ALERTE.map(({ id, texte }) => [id, texte]));

/** Au-delà de ce nombre de contextes, la mesure se limite au défaut et à un mode par axe. */
const CONTEXTES_AU_PLUS = 32;

/** Le contraste que chaque rôle de couleur doit atteindre contre son fond. */
const SEUILS = SEUILS_PAR_ROLE;

/**
 * La nature des rôles qu'un côté du contrat peut porter : les clés de `tokens`
 * sont des peintures, celles de `strokes` des contours. La nature de chaque rôle
 * se lit dans la table du contrat (`natureDuRoleDuContrat`).
 */
const NATURE_DU_COTE = { fills: "peinture", strokes: "contour" };

/** Pourquoi une couleur n'est pas vérifiée, telle que la ligne du rapport l'écrit. */
const CAUSES_D_ECART = {
  "display-p3": "couleur Display P3, hors du périmètre d'UCM",
  "hors-limites": "valeur hors des limites d'une couleur",
  "alias-trop-longs": `plus de ${PROFONDEUR_D_ALIAS} alias à suivre`,
};

/** Le nom qu'un axe prend dans un message. */
const NOMS_DES_AXES = { brand: "marque", theme: "thème" };

const estObjet = (valeur) => Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);

/**
 * Le premier alias d'une référence de contrat, lu dans le contexte par défaut :
 * ce que la couleur vise dans `tokens.json`. `null` quand le token manque.
 */
function premierAlias(document, reference) {
  const chemin = cheminDeReference(reference);
  if (chemin === null || !estObjet(document)) return null;
  const valeur = valeurDansLeContexte(document, chemin, {});
  if (valeur === undefined) return null;
  return { chemin, vise: cheminDeReference(valeur) };
}

/**
 * Une couleur DTCG en composantes de 0 à 1, comme C49 la juge : `{ couleur }`,
 * `{ ecart }` quand elle est écartée avec sa cause, `null` quand le document
 * ne porte pas une couleur lisible. La forme se lit par `valeurDuToken` : une
 * chaîne hexadécimale ou une couleur sans `alpha` n'est pas mesurée, comme la
 * projection la saute et comme `ucm tokens css` la refuse.
 */
function lireLaCouleur(valeur) {
  const lue = valeurDuToken("color", valeur);
  if ("refus" in lue) return null;
  if (lue.valeur.colorSpace === "display-p3") return { ecart: "display-p3" };
  const [r, g, b] = lue.valeur.components;
  const couleur = { r, g, b, a: lue.valeur.alpha };
  return couleurDansLeGamut(couleur) ? { couleur } : { ecart: "hors-limites" };
}

/** La couleur qu'un chemin prend dans un contexte, alias suivis jusqu'à `PROFONDEUR_D_ALIAS` renvois, comme C49. */
function couleurDansLeContexte(document, chemin, contexte) {
  let courant = chemin;
  for (let renvois = 0; renvois <= PROFONDEUR_D_ALIAS; renvois++) {
    const valeur = valeurDansLeContexte(document, courant, contexte);
    const alias = cheminDeReference(valeur);
    if (alias === null) return lireLaCouleur(valeur);
    courant = alias;
  }
  return { ecart: "alias-trop-longs" };
}

/** Ce que le document lit une fois : ses axes et les axes dont dépend chaque feuille. */
const lectures = new WeakMap();
function lectureDe(document) {
  if (!lectures.has(document)) {
    const { axes } = axesDeTokens(document);
    lectures.set(document, { axes, cones: conesDesAxes(document, axes) });
  }
  return lectures.get(document);
}

/**
 * Les contextes où mesurer deux couleurs : chaque combinaison des modes des
 * axes dont elles dépendent, la marque et le thème le plus souvent. Au delà de
 * `CONTEXTES_AU_PLUS`, le défaut puis un mode de plus par axe.
 */
function contextesDeMesure(document, chemins) {
  const { axes, cones } = lectureDe(document);
  const touches = new Set(chemins.flatMap((chemin) => [...(cones.get(chemin) ?? [])]));
  const concernes = axes.filter((axe) => touches.has(axe.nom));
  const nombre = concernes.reduce((produit, axe) => produit * axe.modes.length, 1);
  if (nombre > CONTEXTES_AU_PLUS) {
    return [{}, ...concernes.flatMap((axe) => axe.modes.filter((mode) => mode !== axe.defaut).slice(0, 1).map((mode) => ({ [axe.nom]: mode })))];
  }
  return concernes.reduce((contextes, axe) => contextes.flatMap((contexte) => axe.modes.map((mode) => ({ ...contexte, [axe.nom]: mode }))), [{}]);
}

/** Le contexte tel que le rapport le cite : « marque acme, thème dark » ; « contexte par défaut » sans mode. */
const nomDuContexte = (contexte) => Object.entries(contexte)
  .sort(([axe]) => (axe === "brand" ? -1 : 0))
  .map(([axe, mode]) => `${NOMS_DES_AXES[axe] ?? axe} ${mode}`)
  .join(", ") || "contexte par défaut";

/**
 * La variable du thème qu'un chemin atteint dans un contexte, avec sa palette, alias suivis jusqu'à `PROFONDEUR_D_ALIAS` renvois ;
 * `null` quand la chaîne ne rejoint aucune racine lue comme `theme`, ou que son nom n'est pas une variable du thème. Le mode est celui
 * du contexte, le même pour les deux couleurs d'une paire.
 */
function variableDuThemeAtteinte(document, chemin, contexte) {
  let courant = chemin;
  for (let renvois = 0; renvois <= PROFONDEUR_D_ALIAS; renvois++) {
    const [racine, ...nom] = courant.split(".");
    if (collectionUcmReconnue(racine) === "theme") {
      const variable = variableDuThemeReconnue(nom.join("/"));
      return variable ? { variable, palette: paletteDuTheme(nom.join("/")) ?? "", mode: nomDuContexte(contexte) } : null;
    }
    const alias = cheminDeReference(valeurDansLeContexte(document, courant, contexte));
    if (alias === null) return null;
    courant = alias;
  }
  return null;
}

/** Le seuil d'un texte ou d'une icône opaque, `seuil` au plus, quand le thème garantit la paire que ses alias atteignent dans ce contexte. */
function seuilDeLaPaire(document, couleur, fond, contexte, seuil) {
  const premier = variableDuThemeAtteinte(document, couleur, contexte);
  const surLeFond = premier === null ? null : variableDuThemeAtteinte(document, fond, contexte);
  if (premier === null || surLeFond === null) return seuil;
  const garantie = seuilDuTexteGaranti(premier, surLeFond);
  return garantie === null ? seuil : Math.min(seuil, SEUILS_PAR_USAGE[garantie]);
}

/**
 * Le contraste d'une couleur sur son fond dans chaque contexte. `valeur` vaut `null` pour une couleur non jugée, et `ecarts` dit
 * lesquelles des deux couleurs sont écartées, avec leur cause. Une couleur translucide se compose sur son fond ; un fond
 * translucide n'a rien dessous à composer et ne se juge pas. `seuil` est celui du rôle ; il baisse au seuil de la garantie du thème quand
 * `seuil` est celui du texte et que la paire est garantie.
 */
function mesurer(document, couleur, fond, seuil) {
  return contextesDeMesure(document, [couleur, fond]).map((contexte) => {
    const lues = [couleur, fond].map((chemin) => ({ chemin, lue: couleurDansLeContexte(document, chemin, contexte) }));
    const ecarts = lues.filter(({ lue }) => lue?.ecart).map(({ chemin, lue }) => ({ chemin, cause: lue.ecart }));
    const [premierPlan, base] = lues.map(({ lue }) => lue?.couleur);
    const composee = premierPlan && base && base.a >= OPAQUE ? composer([premierPlan], base) : null;
    const garanti = seuil === SEUILS_PAR_USAGE.texte && premierPlan?.a >= OPAQUE ? seuilDeLaPaire(document, couleur, fond, contexte, seuil) : seuil;
    return { contexte: nomDuContexte(contexte), valeur: composee ? contraste(versRgb8(composee), versRgb8(base)) : null, ecarts, seuil: garanti };
  });
}

/** Le rôle d'une clé de couleur : celui de `rendering.keyRoles`, sinon la clé elle-même. */
function roleDeLaCle(contrat, cote, cle) {
  return contrat?.rendering?.keyRoles?.[cote]?.[cle] ?? cle;
}

/** La 14.0 garde ses placements ; la 15.0 lit les chemins et rôles que le résolveur déplie. */
function peinturesDuVariant(contrat, variant) {
  if (versionAuMoins(contrat, 15, 0)) {
    const resolution = resoudreVueDuVariant(contrat, variant);
    const desactivees = [];
    const visiter = (r, prefixe) => {
      if (ecritureDeLaDesactivation(r.variante?.values ?? {}) !== null) desactivees.push(prefixe);
      for (const p of r.pieces) visiter(p.resolution, [...prefixe, ...p.slotPath]);
    };
    visiter(resolution, []);
    return (resolution.peintures ?? []).map((peinture) => ({
      ...peinture,
      desactivee: desactivees.some((chemin) => chemin.every((slot, i) => slot === peinture.slotPath[i])),
    }));
  }
  const placements = vueExacteDuVariant(contrat, variant)?.paintPlacements ?? {};
  return [
    ...Object.entries(variant.tokens ?? {}).map(([cle, reference]) => ({ cle, cote: "fills", reference })),
    ...Object.entries(variant.strokes ?? {}).map(([cle, trait]) => ({ cle, cote: "strokes", reference: trait?.color })),
  ].map((peinture) => ({
    ...peinture,
    role: roleDeLaCle(contrat, peinture.cote, peinture.cle),
    chemins: Array.isArray(placements[peinture.cote]?.[peinture.cle]) ? placements[peinture.cote][peinture.cle] : [],
  }));
}

/** Les coordonnées d'un variant, telles que le rapport les cite : « color=primary, state=hover ». */
const nomDuVariant = (variant) => Object.entries(variant?.values ?? {}).map(([axe, valeur]) => `${axe}=${valeur}`).join(", ") || "variant unique";

/**
 * Les constats d'un contrat : chaque couleur sous le seuil de son rôle contre
 * son fond, dans au moins un contexte. Un constat porte le variant, la clé, son
 * rôle et sa référence, ce qu'elle vise, la clé du fond, et les contextes où
 * elle passe sous le seuil avec leur contraste et le seuil de ce contexte (la
 * garantie du thème baisse le seuil d'un contexte, pas des autres). Le seuil du
 * constat est le plus grand des seuils de ses mesures. Une couleur sans
 * fond `background` dans le variant, ou dont un contexte ne se juge pas, ne
 * donne aucun constat pour ce contexte. Une couleur écartée donne en plus un
 * constat de nature `non-verifiee`, une fois par chemin et par cause.
 */
export function constatsDesContrastes(contrat, document) {
  if (!estObjet(document) || !Array.isArray(contrat?.variants)) return [];
  const constats = [];
  const nonVerifiees = new Map();
  for (const variant of contrat.variants) {
    if (ecritureDeLaDesactivation(variant?.values ?? {}) !== null) continue;
    const couleurs = peinturesDuVariant(contrat, variant).flatMap((couleur) => {
      const { role } = couleur;
      const lu = typeof couleur.reference === "string" ? premierAlias(document, couleur.reference) : null;
      if (natureDuRoleDuContrat(contrat.rendering, role) !== NATURE_DU_COTE[couleur.cote] || !lu) return [];
      return [{ ...couleur, lu }];
    });
    const fonds = couleurs.filter((couleur) => couleur.role === "background");

    for (const couleur of couleurs) {
      if (couleur.desactivee) continue;
      const seuil = SEUILS[couleur.role];
      if (seuil === undefined) continue;
      const fond = fondDe(couleur.chemins, couleur.role, fonds);
      if (fond.nature !== "cle") continue;
      const fondDeLaCouleur = fonds.find((candidat) => candidat.cle === fond.cle);
      const mesures = mesurer(document, couleur.lu.chemin, fondDeLaCouleur.lu.chemin, seuil);
      for (const { chemin, cause } of mesures.flatMap(({ ecarts }) => ecarts)) nonVerifiees.set(JSON.stringify([chemin, cause]), { nature: "non-verifiee", chemin, cause });
      const sousLeSeuil = mesures.filter((mesure) => mesure.valeur !== null && !atteintLeSeuil(mesure.valeur, mesure.seuil));
      if (sousLeSeuil.length === 0) continue;
      constats.push({
        nature: "contraste",
        variant: nomDuVariant(variant),
        cle: couleur.clePubliee ?? couleur.cle,
        ...(couleur.slotPath?.length ? { slotPath: couleur.slotPath } : {}),
        role: couleur.role,
        reference: couleur.reference,
        vise: couleur.lu.vise,
        fond: fondDeLaCouleur.clePubliee ?? fond.cle,
        seuil: Math.max(...sousLeSeuil.map((mesure) => mesure.seuil)),
        mesures: sousLeSeuil,
      });
    }
  }
  return [...constats, ...nonVerifiees.values()];
}

/** Un contraste à deux décimales tronquées, comme UCM Palettes l'affiche : « 4,49:1 ». */
const contrasteEcrit = (valeur) => `${ecrireContraste(valeur)}:1`;

/** La phrase d'un constat, pour le designer. */
function phraseDuConstat(fichier, constat) {
  const seuils = new Set(constat.mesures.map((mesure) => mesure.seuil ?? constat.seuil));
  const parMesure = seuils.size > 1;
  const mesures = constat.mesures
    .map(({ contexte, valeur, seuil }) => `${contrasteEcrit(valeur)} (${contexte}${parMesure ? `, sous ${ecrireSeuil(seuil)}` : ""})`)
    .join(", ");
  const vise = constat.vise ? `, qui vise \`${constat.vise}\`` : "";
  const adresse = constat.slotPath ? `, pièce à l'adresse \`${JSON.stringify(constat.slotPath)}\`` : "";
  return `**\`${fichier}\`**, ${constat.variant}${adresse}, clé \`${constat.cle}\`${vise} : ${mesures} sur le fond \`${constat.fond}\`${parMesure ? "" : `, sous ${ecrireSeuil(constat.seuil)}`}.`;
}

/** Les constats de contraste d'un bilan, sans les lignes « non vérifiée ». */
const constatsSousLeSeuil = (bilan) => (bilan.contrastes ?? []).filter((constat) => constat.nature === "contraste");

/** La ligne d'une couleur écartée, telle que le rapport l'écrit. */
const ligneNonVerifiee = ({ chemin, cause }) => `Couleur non vérifiée : \`${chemin}\`, ${CAUSES_D_ECART[cause]}.`;

/** Les couleurs écartées de tous les bilans, une ligne par chemin et par cause : un token partagé par plusieurs contrats se dit une fois. */
function lignesNonVerifiees(bilans) {
  const lignes = bilans.flatMap((bilan) => (bilan.contrastes ?? []).filter((constat) => constat.nature === "non-verifiee").map(ligneNonVerifiee));
  return [...new Set(lignes)];
}

/**
 * La section du rapport : les couleurs sous leur seuil de contraste, puis les
 * couleurs qu'on n'a pas pu mesurer, deux informations qui ne bloquent jamais
 * la fusion.
 */
export function sectionContrastes(bilans) {
  return [...sectionSousLeSeuil(bilans), ...sectionNonVerifiees(bilans)];
}

function sectionNonVerifiees(bilans) {
  const details = lignesNonVerifiees(bilans);
  if (details.length === 0) return [];
  return rendreDiagnostic({
    severity: "info",
    title: "Des couleurs n'ont pas été vérifiées",
    count: details.length,
    itemSingular: "couleur",
    summary: "Le contraste de ces couleurs n'a pas été mesuré.",
    detailsTitle: "Couleurs non vérifiées",
    details,
    action: "Dans Figma, vérifiez le contraste de ces couleurs.",
    status: "Cette information ne bloque pas la fusion.",
  });
}

function sectionSousLeSeuil(bilans) {
  const concernes = bilans.filter((bilan) => constatsSousLeSeuil(bilan).length > 0);
  if (concernes.length === 0) return [];
  const total = concernes.reduce((somme, bilan) => somme + constatsSousLeSeuil(bilan).length, 0);
  const details = concernes.flatMap((bilan) => constatsSousLeSeuil(bilan).map((constat) => phraseDuConstat(bilan.fichier, constat)));
  return rendreDiagnostic({
    severity: "info",
    title: "Des couleurs passent sous le contraste attendu",
    count: total,
    itemSingular: "couleur",
    summary: `Chaque couleur est mesurée contre le fond de son composant, dans chaque marque et chaque thème où elle change. Le seuil est de ${ecrireSeuil(SEUILS_PAR_USAGE.texte)} pour un texte ou une icône, et de ${ecrireSeuil(SEUILS_PAR_USAGE.nonTexte)} pour un contour ou un anneau. Un texte en grand corps tient à partir de ${ecrireSeuil(SEUIL_GRAND_TEXTE_AA)}, et le contrat ne dit pas la taille d'un texte : si c'est le cas ici, ne changez rien.`,
    detailsTitle: "Couleurs à vérifier",
    details,
    action: "Dans Figma, vérifiez ces couleurs. Si l'une est trop pâle pour son fond, choisissez-en une plus contrastée, puis réexportez le composant concerné.",
    status: "Cette information ne bloque pas la fusion.",
  });
}

/** Le rappel du terminal : le nombre de couleurs sous leur seuil, sans bloquer. */
export function resumeTerminalContrastes(bilans) {
  const total = bilans.reduce((somme, bilan) => somme + constatsSousLeSeuil(bilan).length, 0);
  return total === 0
    ? null
    : `${GLYPHES.info.brut} ${libelleNombre(total, "couleur")} sous le contraste attendu dans les contrats. `
      + "Vérifiez-les dans Figma. Ce point ne bloque pas la fusion.";
}
