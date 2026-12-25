/**
 * Les valeurs finales de `tokens.json` : chaque feuille sans aucune référence, par
 * mode de son axe, ou les refus qui l'en empêchent.
 *
 * La fonction est pure et ne dépend d'aucun module Node : le Worker du plugin et
 * la CLI l'exécutent. Elle ne juge pas l'état du fichier (`axesDeTokens` le
 * classe) ; elle lit les modes comme `valeurDansLeContexte` les lit. Les écritures
 * de sortie (hexadécimal, fichiers) sont celles des lots suivants.
 *
 * @typedef {'reference-nulle' | 'cycle' | 'deux-axes' | 'collection-etendue' | 'espace-de-couleur' | 'modes-illisibles' | 'type-absent' | 'type-illisible'} RaisonDeRefus
 *
 * @typedef {object} RefusDeSortie
 * @property {string} chemin Le chemin pointé du token refusé.
 * @property {RaisonDeRefus} raison
 * @property {string} detail Une phrase de designer qui nomme le token et ce qui l'empêche ; la conséquence et le geste sont ceux de l'écran.
 *
 * @typedef {object} TokenFinal Un token et sa valeur DTCG finale, sans référence.
 * @property {readonly string[]} chemin Les segments du chemin du token.
 * @property {string} type Le `$type` de la feuille, hérité du groupe au besoin.
 * @property {string | null} axe L'axe des modes, `null` sans axe.
 * @property {ReadonlyMap<string | null, unknown>} valeurs Mode vers valeur, dans
 *   l'ordre de `com.ucm.axes` ; une seule entrée de clé `null` sans axe.
 */
import { EXTENSION_SURCHARGES_TOKENS, resoudreReferencesDtcg } from "@ucm-kit/core/format";

import { axesDeTokens, conesDesAxes, contextesDesAxes, valeurDansLeContexte } from "./modes-tokens.mjs";
import { cheminDeReference, indexerTokensDtcg } from "./tokens-dtcg.mjs";

const estObjet = (valeur) => Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);

/** Vrai si `null` figure dans la valeur, à n'importe quelle profondeur. */
function contientNull(valeur) {
  const pile = [valeur];
  while (pile.length > 0) {
    const courante = pile.pop();
    if (courante === null) return true;
    if (typeof courante === "object") pile.push(...Object.values(courante));
  }
  return false;
}

const noms = (liste) => liste.map((nom) => `« ${nom} »`).join(", ");

/** Le cycle, refermé sur lui-même, écrit à partir du token quand il en fait partie. */
function depuis(chemin, cycle) {
  const boucle = cycle.slice(0, -1);
  const rang = boucle.indexOf(chemin);
  if (rang <= 0) return cycle;
  const tourne = [...boucle.slice(rang), ...boucle.slice(0, rang)];
  return [...tourne, tourne[0]];
}

const lieu = (chemin, mode) => (mode === null ? `« ${chemin} »` : `« ${chemin} » dans le mode « ${mode} »`);

/**
 * La valeur finale d'une feuille dans un mode : `{ valeur }`, ou la liste de ses refus.
 * Un contexte ne nomme que l'axe de la feuille, et les feuilles qu'elle atteint sont
 * du même axe ou sans axe.
 */
function valeurFinale(document, index, chemin, axe, mode) {
  const contexte = axe === null ? new Map() : new Map([[axe, mode]]);
  const brute = valeurDansLeContexte(document, chemin, contexte);
  if (brute === undefined) {
    return { refus: [{ raison: "reference-nulle", detail: `${lieu(chemin, mode)} n'a pas de valeur.` }] };
  }
  const resolution = resoudreReferencesDtcg(brute, (cible) => valeurDansLeContexte(document, cible, contexte));
  if (!resolution.resolue) {
    const refus = [];
    for (const absente of resolution.absentes) {
      const cible = cheminDeReference(absente);
      refus.push({
        raison: "reference-nulle",
        detail: index.has(cible)
          ? `${lieu(chemin, mode)} utilise « ${cible} », qui n'a pas de valeur${mode === null ? "" : " dans ce mode"}.`
          : `${lieu(chemin, mode)} utilise « ${cible} », qui est absente du fichier de tokens.`,
      });
    }
    if (resolution.cycles.length > 0) {
      refus.push({
        raison: "cycle",
        detail: `${lieu(chemin, mode)} mène à une boucle de liens : ${depuis(chemin, resolution.cycles[0]).join(" → ")}.`,
      });
    }
    return { refus };
  }
  if (contientNull(resolution.valeur)) {
    return { refus: [{ raison: "reference-nulle", detail: `${lieu(chemin, mode)} aboutit à une valeur manquante.` }] };
  }
  return { valeur: resolution.valeur };
}

/**
 * La valeur DTCG finale de chaque feuille de `tokens.json`, ou tous les refus du document.
 *
 * - L'axe d'un token est celui de sa feuille (`com.ucm.axis`), sinon l'axe unique
 *   que ses références atteignent dans `$value`, les modes et les surcharges ; les
 *   références de `com.ucm.aliasOpacity` et de `com.ucm.figmaStyle` ne comptent pas,
 *   car une couleur composée porte déjà sa couleur finale. Un token sans axe a une
 *   seule entrée, de clé `null`.
 * - Une valeur composée se résout champ par champ, dans le mode du token.
 * - Les tokens suivent l'ordre du document, les modes celui de `com.ucm.axes`.
 * - Un refus nomme le token : `reference-nulle` (valeur nulle, ou cible absente),
 *   `cycle`, `deux-axes` (la chaîne atteint deux axes), `collection-etendue`
 *   (la feuille ou sa chaîne dépend de la surcharge d'une extension). Un token
 *   donne au plus un refus par raison. `espace-de-couleur` appartient à l'écriture
 *   des valeurs.
 *
 * @param {unknown} document Le `tokens.json` lu.
 * @returns {{ readonly tokens: readonly TokenFinal[] } | { readonly refus: readonly RefusDeSortie[] }}
 */
export function tokensFinaux(document) {
  const index = indexerTokensDtcg(document);
  const { axes } = axesDeTokens(document);
  const axeParNom = new Map(axes.map((axe) => [axe.nom, axe]));
  const extensions = new Map(contextesDesAxes(document, axes)
    .filter((axe) => axe.parent !== undefined)
    .map((axe) => [axe.nom, axe.parent]));
  const cones = conesDesAxes(document, axes, { valeursSeules: true });
  const proprietaire = new Map();
  for (const axe of axes) for (const chemin of axe.feuilles) proprietaire.set(chemin, axe.nom);

  const tokens = [];
  const refus = [];
  for (const [chemin, feuille] of index) {
    const refuser = (raison, detail) => refus.push({ chemin, raison, detail });
    const atteints = [...(cones.get(chemin) ?? [])];

    const etendus = atteints.filter((nom) => extensions.has(nom));
    if (etendus.length > 0) {
      const surcharges = feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS];
      refuser("collection-etendue", estObjet(surcharges) && Object.keys(surcharges).length > 0
        ? `La valeur de « ${chemin} » change selon ${Object.keys(surcharges).length > 1 ? "les extensions" : "l'extension"} ${noms(Object.keys(surcharges))}.`
        : `« ${chemin} » utilise une variable dont la valeur change selon une extension de l'axe « ${extensions.get(etendus[0])} ».`);
      continue;
    }
    if (atteints.length > 1) {
      refuser("deux-axes", `La valeur de « ${chemin} » dépend des modes de ${atteints.length === 2 ? "deux" : atteints.length} axes : ${noms(atteints)}.`);
      continue;
    }

    const nomAxe = atteints[0] ?? proprietaire.get(chemin) ?? null;
    const modes = nomAxe === null ? [null] : axeParNom.get(nomAxe).modes;
    const valeurs = new Map();
    const raisonsVues = new Set();
    for (const mode of modes) {
      const finale = valeurFinale(document, index, chemin, nomAxe, mode);
      if (finale.refus === undefined) {
        valeurs.set(mode, finale.valeur);
        continue;
      }
      for (const { raison, detail } of finale.refus) {
        if (raisonsVues.has(raison)) continue;
        raisonsVues.add(raison);
        refuser(raison, detail);
      }
    }
    if (raisonsVues.size === 0) {
      tokens.push({ chemin: chemin.split("."), type: String(feuille.$type ?? ""), axe: nomAxe, valeurs });
    }
  }
  return refus.length > 0 ? { refus } : { tokens };
}
