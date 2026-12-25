/**
 * L'unique endroit où ce repository résout les renvois d'un contrat.
 *
 * Depuis la 11.0, un contrat ne recopie plus rien : une vue est un jeu de
 * renvois vers les catalogues de parties, `structure` renvoie au catalogue des
 * structures, le nom Figma d'un variant se rebâtit depuis une table
 * d'étiquettes, et deux champs qui se dérivaient (l'index des tokens, le
 * miroir des avertissements) ne sont plus publiés du tout.
 *
 * Tout cela se résout ici, et nulle part ailleurs. Un second résolveur, même
 * équivalent en apparence, finirait par lire une vue que le contrat ne contient
 * pas.
 */

import { nomFigmaReconstruit } from "@ucm-kit/core/format";
import { copieDeDonnees, possede } from "./donnees-du-sandbox.mjs";

/** Majeure du schéma déclaré, ou 0 si elle est illisible. */
function majeure(contrat) {
  const lu = Number.parseInt(String(contrat?.meta?.contractVersion), 10);
  return Number.isInteger(lu) ? lu : 0;
}

/** Résout un renvoi vers un catalogue, ou rend la valeur si elle est inline. */
function resoudre(catalogue, renvoi, defaut) {
  if (renvoi === undefined || renvoi === null) return defaut;
  if (typeof renvoi !== "string") return renvoi;
  const trouve = catalogue?.[renvoi];
  return trouve === undefined ? defaut : trouve;
}

/**
 * La vue exacte d'un variant. Inline en v8, cataloguée en bloc de la v9 à la
 * 10.3, cataloguée partie par partie depuis la 11.0. Depuis la 11.0, elle est
 * toujours rendue avec ses six parties : `effects`, que la 14.0 ajoute, vaut
 * `[]` quand la vue n'y renvoie pas.
 */
export function vueExacteDuVariant(contrat, variant) {
  if (majeure(contrat) < 9) return variant;
  const vue = contrat?.variantViews?.[variant?.view];
  if (!vue) return undefined;
  if (majeure(contrat) < 11) return vue;
  return {
    structure: resoudre(contrat.viewStructures, vue.structure, undefined),
    typography: resoudre(contrat.viewTypographies, vue.typography, []),
    composes: resoudre(contrat.viewComposes, vue.composes, []),
    icons: resoudre(contrat.viewIcons, vue.icons, {}),
    paintPlacements: resoudre(contrat.viewPaintPlacements, vue.paintPlacements, {}),
    effects: resoudre(contrat.viewEffects, vue.effects, []),
  };
}

/** Dépendances exactes d'un variant, quelle que soit sa représentation. */
export function compositionsExactesDuVariant(contrat, variant) {
  const vue = vueExacteDuVariant(contrat, variant);
  return Array.isArray(vue?.composes) ? vue.composes : [];
}

/**
 * La projection de référence, rendue comme le contrat l'écrivait jusqu'à la
 * 10.3 : l'arbre de slots, plus `sizes` et `variantAxes`.
 *
 * Depuis la 11.0, `structure` ne porte qu'un renvoi. Le résoudre ici évite que
 * chaque contrôle ait à savoir si la version qu'il lit recopie l'arbre ou le
 * désigne.
 */
export function projectionDeReference(contrat) {
  const structure = contrat?.structure;
  if (!structure || typeof structure !== "object") return structure;
  if (majeure(contrat) < 11) return structure;
  const { view, ...reste } = structure;
  const arbre = resoudre(contrat.viewStructures, view, undefined);
  return arbre ? { ...arbre, ...reste } : reste;
}

/**
 * Le nom Figma d'un variant.
 *
 * Il vit sur le variant jusqu'à la 10.3. Depuis la 11.0, il se rebâtit depuis
 * `figmaVariantLabels` : une étiquette par axe et par valeur, au lieu du même
 * nom recopié sur chaque combinaison. Le variant garde son `figmaName` dès
 * qu'une seule combinaison ne se reconstruit pas à l'identique, et la table est
 * alors absente : les deux chemins ne coexistent jamais.
 */
export function nomFigmaDuVariant(contrat, variant) {
  if (typeof variant?.figmaName === "string") return variant.figmaName;
  const etiquettes = contrat?.figmaVariantLabels;
  const axes = contrat?.structure?.variantAxes;
  if (!etiquettes || !Array.isArray(axes) || axes.length === 0) return undefined;
  return nomFigmaReconstruit(axes, etiquettes, variant?.values ?? {});
}

/**
 * L'identifiant du calque visé par une liaison native.
 *
 * Depuis la 11.0, la fin commune à toutes les occurrences d'une définition
 * (l'id du calque dans le composant maître, que Figma écrit après le dernier
 * point-virgule) est hissée dans la définition. La recoller redonne l'id exact.
 */
export function nodeIdDeLiaison(contrat, placement) {
  const suffixe = contrat?.propertyBindingDefinitions?.[placement?.definition]?.nodeSuffix;
  return typeof suffixe === "string" ? `${placement?.nodeId}${suffixe}` : placement?.nodeId;
}

/**
 * Les messages de l'export, dans l'ordre où il les a produits.
 *
 * Le contrat publiait la même liste deux fois : en texte brut sous
 * `meta.warnings`, en objets sous `meta.diagnostics`. Le miroir est parti en
 * 11.0. Aucun filtre sur `severity` : un diagnostic est un diagnostic, et
 * filtrer ferait disparaître en silence une sévérité ajoutée demain.
 */
export function messagesDExport(contrat) {
  const diagnostics = contrat?.meta?.diagnostics;
  if (Array.isArray(diagnostics)) {
    return diagnostics
      .map((diagnostic) => diagnostic?.message)
      .filter((message) => typeof message === "string");
  }
  return Array.isArray(contrat?.meta?.warnings) ? contrat.meta.warnings : [];
}

const CATALOGUES = ["pieces", "variantViews", "viewStructures", "viewTypographies", "viewComposes", "viewIcons", "viewPaintPlacements", "viewEffects", "propertyBindingDefinitions", "textStyles", "effectStyles", "samples"];
export const CHAMPS_DE_BOITE = Object.freeze(["sizing", "size", "structuralSize", "flexGrow", "alignSelf", "bounds", "rotation", "opacity", "position", "constraints", "inset", "columnStart", "columnSpan", "rowStart", "rowSpan", "gridColumn", "gridRow"]);
const meme = (a, b) => JSON.stringify(canonique(a)) === JSON.stringify(canonique(b));
const canonique = (v) => Array.isArray(v) ? v.map(canonique) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonique(v[k])])) : v;
const cleDuChemin = (chemin) => JSON.stringify(chemin);

/** La façade ne prête à une pièce aucun champ propre de l'hôte. */
export function contratDeLaPiece(contrat, cle) {
  const entree = contrat?.pieces?.[cle];
  if (!entree) return undefined;
  return {
    ...Object.fromEntries(CATALOGUES.filter((nom) => contrat[nom] !== undefined).map((nom) => [nom, contrat[nom]])),
    ...entree,
    meta: { contractVersion: contrat?.meta?.contractVersion },
    rendering: { roles: contrat?.rendering?.roles, keyRoles: entree.rendering?.keyRoles },
  };
}

/** Niveaux du chemin déplié, hôte et cadres compris, au-delà desquels une occurrence est refusée (§2.12, étape 9). */
export const PROFONDEUR_MAXIMALE_DES_PIECES = 12;

/** Codes que portent les refus de la pile : un lecteur lit le code, jamais le message. */
const CODE_CYCLE_DE_PIECES = "cycle-de-pieces";
const CODE_PROFONDEUR_DEPLIEE = "profondeur-depliee";

function refusDeLaPile(code, message, champs = {}) {
  return Object.assign(new Error(message), { code, ...champs });
}

/** Joint les identifiants d'instances et de liaisons avec un seul I initial. */
export function joindreNodeIds(parent, enfant) {
  return `I${parent.replace(/^I/, "")};${enfant.replace(/^I/, "")}`;
}

/** Le fond est le plus long préfixe, strict pour un ring, sans départage arbitraire. */
export function fondDesPeintures(chemins, role, fonds) {
  let retenu = null;
  for (const chemin of chemins) {
    for (const fond of fonds) {
      for (const candidat of fond.chemins) {
        const prefixe = candidat.length <= chemin.length && candidat.every((segment, rang) => segment === chemin[rang]);
        if (!prefixe || (role === "ring" && candidat.length === chemin.length)) continue;
        if (!retenu || candidat.length > retenu.longueur) retenu = { longueur: candidat.length, cles: new Set([fond.cle]) };
        else if (candidat.length === retenu.longueur) retenu.cles.add(fond.cle);
      }
    }
  }
  if (!retenu) return { nature: "page" };
  if (retenu.cles.size > 1) return { nature: "indetermine" };
  return { nature: "cle", cle: [...retenu.cles][0] };
}

function releverLesPeintures(resolution) {
  const peintures = [];
  let rang = 0;
  const visiter = (r, prefixe) => {
    if (r.nonResolu) return;
    const proprietaire = rang++;
    for (const [cote, feuille] of [["fills", "tokens"], ["strokes", "strokes"]]) {
      for (const [cle, valeur] of Object.entries(r.donnee[feuille] ?? {})) {
        const chemins = (r.vue.paintPlacements?.[cote]?.[cle] ?? []).filter((chemin) => cheminVisible(r, chemin)).map((chemin) => [...prefixe, ...chemin]);
        if (!chemins.length) continue;
        peintures.push({ cle: `${proprietaire}:${cle}`, clePubliee: cle, slotPath: prefixe, cote, role: r.contrat.rendering?.keyRoles?.[cote]?.[cle] ?? cle, reference: cote === "fills" ? valeur : valeur.color, chemins });
      }
    }
    for (const piece of r.pieces) if (cheminVisible(r, piece.slotPath)) visiter(piece.resolution, [...prefixe, ...piece.slotPath]);
  };
  visiter(resolution, []);
  const fonds = peintures.filter((p) => p.role === "background");
  resolution.peintures = peintures.map((p) => ({ ...p, fond: fondDesPeintures(p.chemins, p.role, fonds) }));
  return resolution;
}

function cheminVisible(resolution, chemin) {
  for (let longueur = 1; longueur <= chemin.length; longueur++) {
    const slot = slotAuChemin(resolution.vue.structure, chemin.slice(0, longueur));
    const reglee = resolution.visibilites?.find((x) => meme(x.slotPath, chemin.slice(0, longueur)));
    if (!slot || (reglee?.valeur ?? resolution.values?.[slot.visibilityProp]) === false) return false;
  }
  return true;
}

const AXES_DE_TAILLE = ["width", "height"];

/**
 * Le `size` du slot d'une pièce, une fois la variante résolue. Figma garde dans les surcharges de l'instance une valeur égale à celle
 * de sa variante, et la perd quand la variante change (A22d) : un axe que le slot pose comme l'axe `sizing` de la racine de la variante
 * citée prend l'axe de la racine de la variante résolue, ou retombe sur `Hug` quand cet axe n'est pas un jeton. Un axe différent reste
 * imposé par le slot. La forme courte, un carré, vaut pour les deux axes et reprend sa forme quand les deux axes sont égaux.
 */
function tailleQuiSuitLaVariante(size, racineCitee, racineResolue) {
  const posee = typeof size === "string" ? { width: size, height: size } : size;
  const taille = {};
  for (const axe of AXES_DE_TAILLE) {
    if (posee[axe] === undefined) continue;
    if (!meme(posee[axe], racineCitee.sizing?.[axe])) taille[axe] = posee[axe];
    else if (typeof racineResolue.sizing?.[axe] === "string" && /^\{.*\}$/.test(racineResolue.sizing[axe])) taille[axe] = racineResolue.sizing[axe];
  }
  if (taille.width !== undefined && taille.width === taille.height) return taille.width;
  return Object.keys(taille).length ? taille : undefined;
}

/**
 * La boîte de pose remplace aussi les champs absents du slot. `racineCitee`, donnée quand la variante résolue n'est pas celle que le
 * renvoi cite, laisse le `size` du slot suivre la variante résolue.
 */
function appliquerLaBoite(racine, slot, racineCitee) {
  const resultat = { ...racine };
  for (const champ of CHAMPS_DE_BOITE) {
    delete resultat[champ];
    if (slot[champ] !== undefined) resultat[champ] = copieDeDonnees(slot[champ]);
  }
  if (racineCitee && slot.size !== undefined) {
    const taille = tailleQuiSuitLaVariante(slot.size, racineCitee, racine);
    if (taille === undefined) delete resultat.size;
    else resultat.size = copieDeDonnees(taille);
  }
  return resultat;
}

export function slotAuChemin(arbre, chemin) {
  let slot = arbre;
  for (const cle of chemin) {
    slot = Array.isArray(slot?.children) ? slot.children.find((enfant) => enfant?.slot === cle) : undefined;
    if (!slot) return undefined;
  }
  return slot;
}

/**
 * Le slot d'une adresse, cherché dans la structure de référence puis dans la vue
 * de chaque variante : un slot posé dans une partie des variantes seulement
 * (exposition partielle) n'existe pas toujours dans la structure de référence.
 */
export function slotDuProprietaire(proprietaire, chemin) {
  const arbres = [
    projectionDeReference(proprietaire),
    ...(Array.isArray(proprietaire?.variants) ? proprietaire.variants : [])
      .map((variant) => vueExacteDuVariant(proprietaire, variant)?.structure),
  ];
  for (const arbre of arbres) {
    const slot = slotAuChemin(arbre, chemin);
    if (slot) return slot;
  }
  return undefined;
}

/**
 * Suit chaque source depuis son propriétaire, y compris dans un contrat autonome.
 *
 * `nonResolu` dit pourquoi la chaîne s'arrête : `cycle-de-sources`, `source-absente`
 * (la prop de départ ou le slot que la source vise n'existe pas),
 * `propriete-absente` (le slot est joint, mais le propriétaire suivant ne publie pas
 * la prop visée) ou `dependance-indisponible` (le contrat de la dépendance manque à
 * `dependances`). `parcours` garde chaque couple propriétaire et prop atteint.
 */
export function resoudreSource(contrat, prop, dependances = {}) {
  const visites = new Map();
  const facades = new Map();
  const parcours = [];
  let proprietaire = contrat;
  let cle = prop;
  for (;;) {
    const deja = visites.get(proprietaire) ?? new Set();
    if (deja.has(cle)) return { nonResolu: "cycle-de-sources", parcours };
    deja.add(cle);
    visites.set(proprietaire, deja);
    const definition = proprietaire?.props?.[cle];
    if (!definition) return { nonResolu: parcours.length > 0 ? "propriete-absente" : "source-absente", parcours };
    parcours.push({ contrat: proprietaire, prop: cle });
    if (!definition.source) return { contrat: proprietaire, prop: cle, parcours };
    const source = definition.source;
    const slot = slotDuProprietaire(proprietaire, source.slotPath);
    if (slot?.piece) {
      const entree = proprietaire.pieces?.[slot.piece];
      // Une entrée garde la même façade sur toute la chaîne, pour détecter une boucle.
      if (entree && !facades.has(entree)) facades.set(entree, contratDeLaPiece(proprietaire, slot.piece));
      proprietaire = facades.get(entree);
    } else if (slot?.composes && source.component === slot.composes) {
      proprietaire = dependances[source.component];
      if (!proprietaire) return { nonResolu: "dependance-indisponible", parcours };
    } else return { nonResolu: "source-absente", parcours };
    if (!proprietaire) return { nonResolu: "source-absente", parcours };
    cle = source.prop;
  }
}

const estPrefixe = (court, long) => court.length <= long.length && court.every((nom, rang) => nom === long[rang]);

/** Un variant montre le texte (`visible`), le montre sous un booléen réglable (`masquable`), ou ne le porte pas (`absent`). */
function presenceDansLeVariant(proprietaire, variant, prop, reglable) {
  const liaisons = (Array.isArray(variant?.bindings) ? variant.bindings : []).map((placement) => ({
    ...proprietaire.propertyBindingDefinitions?.[placement?.definition],
    nodeId: nodeIdDeLiaison(proprietaire, placement),
  }));
  const textes = liaisons.filter((liaison) => liaison.target === "characters" && liaison.prop === prop);
  if (textes.length === 0) return "absent";
  const booleens = liaisons.filter((liaison) => liaison.target === "visible" && reglable(liaison.prop));
  // À longueur égale, deux calques peuvent porter le même nom : l'identifiant les distingue.
  const masque = (texte) => booleens.some((booleen) => estPrefixe(booleen.figmaPath, texte.figmaPath)
    && (booleen.figmaPath.length < texte.figmaPath.length || booleen.nodeId === texte.nodeId));
  return textes.every(masque) ? "masquable" : "visible";
}

/** La même réponse pour le slot de l'instance qui porte le texte : ses cadres et lui-même. */
function presenceDuSlot(proprietaire, variant, slotPath, reglable) {
  const structure = vueExacteDuVariant(proprietaire, variant)?.structure;
  const slots = slotPath.map((_nom, rang) => slotAuChemin(structure, slotPath.slice(0, rang + 1)));
  if (slots.includes(undefined)) return "absent";
  return slots.some(({ visibilityProp }) => visibilityProp && reglable(visibilityProp)) ? "masquable" : "visible";
}

/**
 * Le texte d'une prop `string` : `toujours` affiché, `masquable` par une prop de l'hôte (un booléen, ou un axe dont une
 * valeur n'a pas ce texte), ou `inconnue` quand sa source ne se résout pas.
 *
 * La chaîne des sources se lit de l'hôte au propriétaire du texte. Un booléen ou un axe d'une pièce compte seulement si
 * l'hôte l'expose sur la même pose. L'axe d'état ne compte pas : le texte absent d'un état revient à l'état suivant.
 */
export function presenceDuTexte(contrat, prop, dependances = {}) {
  const { nonResolu, parcours } = resoudreSource(contrat, prop, dependances);
  if (nonResolu) return "inconnue";
  let reglable = () => true;
  for (const { contrat: proprietaire, prop: cle } of parcours) {
    const source = proprietaire.props[cle].source;
    const reglableIci = reglable;
    const groupes = new Map();
    for (const variant of Array.isArray(proprietaire.variants) ? proprietaire.variants : []) {
      const axes = Object.entries(variant.values ?? {}).filter(([axe]) => axe !== proprietaire.stateModel?.axis && reglableIci(axe));
      const groupe = JSON.stringify(axes);
      const presence = source
        ? presenceDuSlot(proprietaire, variant, source.slotPath, reglableIci)
        : presenceDansLeVariant(proprietaire, variant, cle, reglableIci);
      groupes.set(groupe, (groupes.get(groupe) ?? new Set()).add(presence));
    }
    if (groupes.size === 0 || [...groupes.values()].some((presences) => !presences.has("visible"))) return "masquable";
    reglable = (nom) => Object.entries(proprietaire.props).some(([exposee, definition]) => (
      definition?.source?.prop === nom && meme(definition.source.slotPath, source?.slotPath) && reglableIci(exposee)
    ));
  }
  return "toujours";
}

function indexerLaVue(contrat, donnee, vue) {
  const resultat = new Map();
  const visiter = (slot, chemin, noms, ambigu) => {
    const peintures = (cote, feuille) => Object.entries(vue.paintPlacements?.[cote] ?? {})
      .filter(([, chemins]) => chemins.some((p) => meme(p, chemin)))
      .filter(([cle]) => donnee[feuille]?.[cle] !== undefined)
      .map(([cle]) => ({ role: contrat.rendering?.keyRoles?.[cote]?.[cle] ?? cle, valeur: copieDeDonnees(donnee[feuille][cle]) }))
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    // Copie profonde : `poserUnChamp` écrit dans les champs imbriqués, que le catalogue du contrat partage.
    const champs = copieDeDonnees(Object.fromEntries(Object.entries(slot).filter(([cle]) => !["slot", "figmaLayer", "children", "piece"].includes(cle))));
    const donnees = {
      champs, fills: peintures("fills", "tokens"), strokes: peintures("strokes", "strokes"),
      typography: (vue.typography ?? []).filter((x) => meme(x.slotPath, chemin)).map(({ slotPath: _, ...reste }) => reste),
      effects: (vue.effects ?? []).filter((x) => meme(x.slotPath, chemin)).map(({ slotPath: _, ...reste }) => reste),
      icons: Object.values(vue.icons ?? {}).filter((x) => meme(x.slotPath, chemin)).map(({ slotPath: _, ...reste }) => reste),
    };
    if (slot.piece) donnees.renvoi = (donnee.pieces ?? []).find((r) => meme(r.slotPath, chemin));
    resultat.set(cleDuChemin(noms), { slot, chemin, noms, ambigu, donnees });
    const compte = new Map();
    const nombres = new Map();
    for (const enfant of slot.children ?? []) {
      const nom = enfant.figmaLayer ?? enfant.slot;
      nombres.set(nom, (nombres.get(nom) ?? 0) + 1);
    }
    for (const enfant of slot.children ?? []) {
      const nom = enfant.figmaLayer ?? enfant.slot;
      const rang = compte.get(nom) ?? 0;
      compte.set(nom, rang + 1);
      visiter(enfant, [...chemin, enfant.slot], [...noms, { nom, rang }], ambigu || nombres.get(nom) > 1);
    }
  };
  if (vue?.structure) visiter(vue.structure, [], [], false);
  return resultat;
}

function chercherIdentite(index, noms) {
  const candidats = [...index.values()].filter((x) => meme(x.noms.map((n) => n.nom), noms.map((n) => n.nom)));
  if (candidats.length > 1 || candidats[0]?.ambigu) throw new Error("appariement-ambigu");
  return candidats[0];
}

/** Les objets se comparent par champ, pour conserver les autres côtés et axes d'arrivée. */
function ecartsParChamp(avant, apres, chemin = []) {
  if (meme(avant, apres)) return [];
  if (Array.isArray(avant) && Array.isArray(apres) && avant.length === apres.length) {
    return avant.flatMap((valeur, rang) => ecartsParChamp(valeur, apres[rang], [...chemin, rang]));
  }
  if (avant && apres && !Array.isArray(avant) && !Array.isArray(apres) && typeof avant === "object" && typeof apres === "object") {
    return [...new Set([...Object.keys(avant), ...Object.keys(apres)])].flatMap((cle) => ecartsParChamp(avant[cle], apres[cle], [...chemin, cle]));
  }
  return [{ chemin, valeur: apres }];
}

function poserUnChamp(objet, chemin, valeur) {
  let parent = objet;
  for (const cle of chemin.slice(0, -1)) parent = parent[cle] ??= {};
  if (valeur === undefined) delete parent[chemin[chemin.length - 1]];
  else parent[chemin[chemin.length - 1]] = copieDeDonnees(valeur);
}

function champsComparables(calque) {
  const donnees = copieDeDonnees(calque.donnees);
  delete donnees.renvoi;
  // Les tailles calculées ne témoignent pas d'un réglage de l'hôte.
  delete donnees.champs.sizing;
  delete donnees.champs.structuralSize;
  if (!calque.noms.length) for (const champ of CHAMPS_DE_BOITE) delete donnees.champs[champ];
  return donnees;
}

function contenuDuRenvoi(racine, cle, reference, pile = []) {
  const contrat = contratDeLaPiece(racine, cle);
  if (!contrat || pile.includes(racine.pieces[cle])) return undefined;
  const vue = vueExacteDuVariant(contrat, reference);
  const variante = contrat.variants.find((v) => v.nodeId === reference.variant);
  return {
    coordonnees: variante?.values,
    calques: [...indexerLaVue(contrat, reference, vue).values()].map((calque) => ({
      noms: calque.noms,
      donnees: champsComparables(calque),
      ...(calque.donnees.renvoi ? { piece: contenuDuRenvoi(racine, calque.slot.piece, calque.donnees.renvoi, [...pile, racine.pieces[cle]]) } : {}),
    })),
  };
}

function reecrireLaVue(contrat, donnee, vue, index) {
  const nouveau = copieDeDonnees(donnee);
  const resultat = copieDeDonnees(vue);
  const cheminsGardes = new Set([...index.values()].map((x) => cleDuChemin(x.chemin)));
  const filtrer = (slot, chemin) => {
    if (slot.children) slot.children = slot.children.filter((enfant) => cheminsGardes.has(cleDuChemin([...chemin, enfant.slot])));
    for (const enfant of slot.children ?? []) filtrer(enfant, [...chemin, enfant.slot]);
  };
  filtrer(resultat.structure, []);
  resultat.paintPlacements = {};
  resultat.typography = [];
  resultat.effects = [];
  resultat.icons = {};
  delete nouveau.tokens;
  delete nouveau.strokes;
  const roles = copieDeDonnees(contrat.rendering?.keyRoles ?? {});
  for (const calque of index.values()) {
    const { chemin, donnees } = calque;
    const slot = slotAuChemin(resultat.structure, chemin);
    const identite = Object.fromEntries(Object.entries(slot).filter(([cle]) => ["slot", "figmaLayer", "children", "piece"].includes(cle)));
    for (const cle of Object.keys(slot)) delete slot[cle];
    Object.assign(slot, identite, donnees.champs);
    for (const [cote, feuille] of [["fills", "tokens"], ["strokes", "strokes"]]) {
      for (const { role, valeur } of donnees[cote]) {
        nouveau[feuille] ??= {};
        let cle = role;
        let rang = 2;
        while (possede(nouveau[feuille], cle) && !meme(nouveau[feuille][cle], valeur)) cle = `${role}-${rang++}`;
        nouveau[feuille][cle] = copieDeDonnees(valeur);
        ((resultat.paintPlacements[cote] ??= {})[cle] ??= []).push(chemin);
        (roles[cote] ??= {})[cle] = role;
      }
    }
    for (const champ of ["typography", "effects"]) resultat[champ].push(...donnees[champ].map((x) => ({ ...x, slotPath: chemin })));
    for (const icone of donnees.icons) resultat.icons[`icone-${Object.keys(resultat.icons).length}`] = { ...icone, slotPath: chemin };
  }
  return { donnee: nouveau, vue: resultat, contrat: { ...contrat, rendering: { ...contrat.rendering, keyRoles: roles } } };
}

function transfererLesEcarts(contrat, citee, source, cible, vueSource, vueCible) {
  const avant = indexerLaVue(contrat, citee, vueExacteDuVariant(contrat, citee));
  const apres = indexerLaVue(contrat, source, vueSource);
  const arrivee = indexerLaVue(contrat, cible, vueCible);
  const renvois = new Map();
  const retires = [];
  for (const [identite, calque] of avant) {
    if (apres.has(identite)) continue;
    if (calque.ambigu) throw new Error("appariement-ambigu");
    const destination = chercherIdentite(arrivee, calque.noms);
    if (destination) retires.push(destination.chemin);
  }
  for (const [identite, calque] of arrivee) {
    if (retires.some((chemin) => chemin.length <= calque.chemin.length && chemin.every((segment, rang) => segment === calque.chemin[rang]))) arrivee.delete(identite);
  }
  for (const [identite, calque] of apres) {
    const pose = avant.get(identite);
    if (!pose) continue;
    const ecarts = ecartsParChamp(champsComparables(pose), champsComparables(calque));
    if (calque.donnees.renvoi && pose.donnees.renvoi) {
      const contenuSource = contenuDuRenvoi(contrat, calque.slot.piece, calque.donnees.renvoi);
      const contenuPose = contenuDuRenvoi(contrat, pose.slot.piece, pose.donnees.renvoi);
      if (!meme(contenuSource, contenuPose)) renvois.set(identite, { source: calque.donnees.renvoi, pose: pose.donnees.renvoi });
    }
    if (!ecarts.length && !renvois.has(identite)) continue;
    if (calque.ambigu || pose.ambigu) throw new Error("appariement-ambigu");
    const destination = chercherIdentite(arrivee, calque.noms);
    if (!destination) continue;
    for (const ecart of ecarts) poserUnChamp(destination.donnees, ecart.chemin, ecart.valeur);
  }
  const resultat = reecrireLaVue(contrat, cible, vueCible, arrivee);
  // Chaque renvoi intérieur reste complet. Ses écarts se lisent contre sa propre variante citée.
  resultat.imposesInterieurs = [];
  for (const [identite, impose] of renvois) {
    const destination = chercherIdentite(arrivee, apres.get(identite).noms);
    if (destination?.donnees.renvoi) resultat.imposesInterieurs.push({ ...impose, cible: destination.donnees.renvoi, slotPath: destination.chemin });
  }
  return resultat;
}

function valeursPourLeSlot(contrat, valeurs, chemin, sources) {
  return Object.fromEntries(Object.entries(contrat.props ?? {}).flatMap(([cle, prop]) =>
    prop.source && !sources[cle]?.nonResolu && meme(prop.source.slotPath, chemin) && possede(valeurs, cle) ? [[prop.source.prop, valeurs[cle]]] : []));
}

function appliquerLesValeursLiees(resolution, liaisonsHeritees = []) {
  const { contrat, variante, values } = resolution;
  resolution.vue = copieDeDonnees(resolution.vue);
  const index = indexerLaVue(contrat, resolution.donnee, resolution.vue);
  resolution.visibilites = [];
  resolution.liaisonsInterieures = [];
  const propres = (variante?.bindings ?? []).flatMap((liaison) => {
    const definition = contrat.propertyBindingDefinitions?.[liaison.definition];
    return definition && possede(values, definition.prop) ? [{ ...definition, valeur: values[definition.prop] }] : [];
  });
  for (const reglage of [...propres, ...liaisonsHeritees]) {
    const cible = [...index.values()].filter((x) => meme(x.noms.map((n) => n.nom), reglage.figmaPath));
    if (cible.length !== 1) {
      const pieces = [...index.values()].filter((x) => x.slot.piece && x.noms.length < reglage.figmaPath.length && x.noms.every((n, rang) => n.nom === reglage.figmaPath[rang]));
      if (pieces.length === 1) resolution.liaisonsInterieures.push({ slotPath: pieces[0].chemin, reglage: { ...reglage, figmaPath: reglage.figmaPath.slice(pieces[0].noms.length) } });
      continue;
    }
    const slot = cible[0].slot;
    if (reglage.target === "visible") resolution.visibilites.push({ slotPath: cible[0].chemin, valeur: reglage.valeur });
    if (reglage.target === "mainComponent") {
      const valeur = reglage.valeur;
      if (slot.composes) slot.composes = valeur;
      for (const icone of Object.values(resolution.vue.icons ?? {})) if (meme(icone.slotPath, cible[0].chemin)) icone.figmaName = valeur;
    }
  }
}

function coordonneesDe(contrat, citee, options) {
  const axes = contrat.structure?.variantAxes ?? [];
  const valeurs = { ...citee.values };
  for (const axe of axes) if (possede(options.valeurs ?? {}, axe)) valeurs[axe] = options.valeurs[axe];
  Object.assign(valeurs, options.coordonnees);
  if (options.etat !== undefined) {
    const axe = contrat.stateModel?.axis;
    if (!axe) throw new Error("axe d'état absent");
    valeurs[axe] = options.etat;
  }
  return valeurs;
}

/**
 * Résout une occurrence complète, ou rend la cause de sélection ou d'appariement.
 * Les réglages `valeurs` viennent du code. `nodeId` choisit une variante par identité.
 * `occurrences` porte les demandes intérieures, indexées par identifiant d'instance.
 */
export function resoudreOccurrence(contrat, cle, renvoi, options = {}) {
  const slot = options.slot ?? slotAuChemin(projectionDeReference(contrat), renvoi.slotPath);
  if (!slot || slot.piece !== cle) throw new Error("slot de pose absent");
  return releverLesPeintures(ouvrirOccurrence(contrat, cle, renvoi, { ...options, slot }, { pile: [], profondeur: 1 + renvoi.slotPath.length }));
}

function joindreLesRenvois(renvois, parent) {
  return renvois?.map((r) => ({ ...r, nodeId: joindreNodeIds(parent, r.nodeId), ...(r.pieces ? { pieces: joindreLesRenvois(r.pieces, parent) } : {}) }));
}

function ouvrirOccurrence(racine, cle, renvoi, options, contexte) {
  const entree = racine.pieces?.[cle];
  if (!entree) throw new Error(`pièce absente : ${cle}`);
  if (contexte.pile.includes(entree)) throw refusDeLaPile(CODE_CYCLE_DE_PIECES, `cycle de pièces : ${cle}`, { piece: cle });
  const contrat = contratDeLaPiece(racine, cle);
  const citee = contrat.variants.find((v) => v.nodeId === renvoi.variant);
  if (!citee) return { nonResolu: "selection-non-unique", contrat, pieces: [] };
  const demandees = coordonneesDe(contrat, citee, options);
  const change = options.nodeId !== undefined || !meme(demandees, citee.values ?? {});
  const candidats = !change ? [citee] : contrat.variants.filter((v) => options.nodeId !== undefined ? v.nodeId === options.nodeId : meme(v.values ?? {}, demandees));
  if (candidats.length !== 1) return { nonResolu: "selection-non-unique", contrat, pieces: [] };
  const cible = candidats[0];
  let resolution = { contrat, donnee: renvoi, vue: vueExacteDuVariant(contrat, renvoi) };
  if (cible.nodeId !== citee.nodeId || contexte.baseReference) {
    try {
      const base = contexte.baseReference?.variant === cible.nodeId ? contexte.baseReference : cible;
      resolution = transfererLesEcarts(contrat, citee, renvoi, { ...base, variant: cible.nodeId, nodeId: renvoi.nodeId, slotPath: renvoi.slotPath }, resolution.vue, vueExacteDuVariant(contrat, base));
      if (base === cible && resolution.donnee.pieces) resolution.donnee.pieces = joindreLesRenvois(resolution.donnee.pieces, renvoi.nodeId);
    } catch (erreur) {
      if (erreur.message === "appariement-ambigu") return { nonResolu: erreur.message, contrat, pieces: [] };
      throw erreur;
    }
  }
  resolution.donnee = { ...resolution.donnee, values: { ...renvoi.values, ...options.valeurs } };
  resolution.values = resolution.donnee.values;
  resolution.variante = cible;
  const racineCitee = cible.nodeId === citee.nodeId ? undefined : vueExacteDuVariant(contrat, citee)?.structure;
  if (options.slot) resolution.vue = { ...resolution.vue, structure: appliquerLaBoite(resolution.vue.structure, options.slot, racineCitee) };
  return deplierLaResolution(racine, resolution, options, { pile: [...contexte.pile, entree], profondeur: contexte.profondeur, liaisons: contexte.liaisons });
}

/** Résout les pièces d'un variant sans changer la forme publiée ni les catalogues. */
export function resoudreVueDuVariant(contrat, variant, options = {}) {
  const donnee = typeof variant === "string" ? contrat.variants?.find((v) => v.nodeId === variant) : variant;
  if (!donnee) return { nonResolu: "selection-non-unique", contrat, pieces: [] };
  // Le défaut d'un échange est le composant préféré, non celui que le variant dessine : seul un réglage le remplace.
  const defautsPropres = Object.fromEntries(Object.entries(contrat.props ?? {}).filter(([, prop]) => !prop.source && prop.type !== "instance-swap" && prop.default !== undefined).map(([cle, prop]) => [cle, prop.default]));
  return releverLesPeintures(deplierLaResolution(contrat, { contrat, donnee, variante: donnee, vue: vueExacteDuVariant(contrat, donnee), values: { ...defautsPropres, ...donnee.values, ...options.valeurs } }, options, { pile: [], profondeur: 1 }));
}

function deplierLaResolution(racine, resolution, options, contexte) {
  appliquerLesValeursLiees(resolution, contexte.liaisons);
  const { contrat, donnee, vue, values } = resolution;
  if (!vue?.structure) throw new Error("vue absente");
  resolution.pieces = [];
  resolution.sources = {};
  for (const cle of Object.keys(contrat.props ?? {})) {
    if (!contrat.props[cle].source) continue;
    const source = resoudreSource(contrat, cle, options.dependances);
    resolution.sources[cle] = source;
    if (source.nonResolu === "cycle-de-sources") throw new Error("cycle de sources");
  }
  const visiter = (slot, chemin, profondeur) => {
    if (profondeur > PROFONDEUR_MAXIMALE_DES_PIECES) {
      throw refusDeLaPile(CODE_PROFONDEUR_DEPLIEE, `profondeur dépliée supérieure à ${PROFONDEUR_MAXIMALE_DES_PIECES}`);
    }
    if (slot.piece) {
      const reference = (donnee.pieces ?? []).find((r) => meme(r.slotPath, chemin));
      if (!reference) throw new Error(`renvoi absent : ${cleDuChemin(chemin)}`);
      const reglages = valeursPourLeSlot(contrat, values, chemin, resolution.sources);
      const demande = options.occurrences?.[reference.nodeId] ?? {};
      const impose = resolution.imposesInterieurs?.find((x) => meme(x.slotPath, chemin));
      let referenceEffective = reference;
      let transfert;
      if (impose) {
        const piece = contratDeLaPiece(racine, slot.piece);
        const source = piece.variants.find((v) => v.nodeId === impose.source.variant);
        const pose = piece.variants.find((v) => v.nodeId === impose.pose.variant);
        const arrivee = piece.variants.find((v) => v.nodeId === reference.variant);
        const axes = Object.fromEntries(Object.entries(source?.values ?? {}).filter(([axe, valeur]) => !meme(valeur, pose?.values?.[axe])));
        referenceEffective = { ...impose.source, nodeId: reference.nodeId };
        transfert = { ...arrivee?.values, ...axes };
      }
      const ouverte = ouvrirOccurrence(racine, slot.piece, referenceEffective, {
        occurrences: options.occurrences, dependances: options.dependances, ...demande, slot,
        valeurs: { ...reglages, ...demande.valeurs },
        coordonnees: { ...transfert, ...demande.coordonnees },
      }, { ...contexte, profondeur, baseReference: impose ? reference : undefined, liaisons: resolution.liaisonsInterieures.filter((x) => meme(x.slotPath, chemin)).map((x) => x.reglage) });
      resolution.pieces.push({ slotPath: chemin, nodeId: reference.nodeId, resolution: ouverte });
      return;
    }
    for (const enfant of slot.children ?? []) visiter(enfant, [...chemin, enfant.slot], profondeur + 1);
  };
  visiter(vue.structure, [], contexte.profondeur);
  resolution.bindings = (resolution.variante?.bindings ?? []).map((liaison) => ({ ...liaison, nodeId: donnee.variant ? joindreNodeIds(donnee.nodeId, nodeIdDeLiaison(contrat, liaison)) : nodeIdDeLiaison(contrat, liaison) }));
  delete resolution.liaisonsInterieures;
  delete resolution.imposesInterieurs;
  return resolution;
}

/**
 * Ce que la pile des occurrences refuse pour un variant : un cycle de pièces, ou
 * un chemin déplié de plus de `PROFONDEUR_MAXIMALE_DES_PIECES` niveaux (§2.12,
 * étape 9). Rend `undefined` quand la pile n'a rien à refuser, y compris quand la
 * résolution échoue pour une autre cause (renvoi ou vue absents), qui relève
 * d'un autre point de la validation.
 */
export function refusDeLaPileDesPieces(contrat, variant) {
  try {
    resoudreVueDuVariant(contrat, variant);
  } catch (erreur) {
    if (erreur?.code === CODE_CYCLE_DE_PIECES) return { refus: "cycle", piece: erreur.piece };
    if (erreur?.code === CODE_PROFONDEUR_DEPLIEE) return { refus: "profondeur", maximum: PROFONDEUR_MAXIMALE_DES_PIECES };
  }
  return undefined;
}
