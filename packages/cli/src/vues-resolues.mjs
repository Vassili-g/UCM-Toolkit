/**
 * La section « Vues résolues des pièces » de `ucm guide` : pour chaque pièce que
 * l'hôte pose, la vue de chaque combinaison que l'hôte atteint, calculée par
 * `resoudreOccurrence` du kit.
 *
 * Les combinaisons sont les valeurs des axes de la pièce que l'hôte expose par
 * une prop (`source` de la prop) et les états de son `stateModel`, croisées avec
 * les variants de l'hôte qui posent le slot. Un axe non exposé garde la valeur
 * que le renvoi cite ; l'état choisi remplace l'axe d'état. Les
 * variants de l'hôte qui rendent la même vue pour une combinaison se regroupent :
 * la couleur d'une peinture, que le renvoi pose, ne distingue pas deux vues.
 * Une résolution refusée ou non unique s'imprime avec la cause que le kit rend.
 */
import {
  axesAtteignables,
  contratDeLaPiece,
  nomFigmaDuVariant,
  resoudreOccurrence,
  slotAuChemin,
  vueExacteDuVariant,
} from "@ucm-kit/core/lecteurs";

const estObjet = (valeur) => Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
const memeChemin = (gauche, droite) => JSON.stringify(gauche) === JSON.stringify(droite);
const nomDuChemin = (chemin) => (chemin.length === 0 ? "racine" : chemin.join("/"));
const coordonnees = (valeurs) => Object.entries(valeurs ?? {}).map(([axe, valeur]) => `${axe}=${valeur}`).join(", ");

/** Un slot sans ses enfants ni son nom : ce que le kit y résout. */
function champsDuSlot(slot) {
  const { slot: _nom, figmaLayer: _calque, children: _enfants, ...champs } = slot;
  return JSON.stringify(champs);
}

function lignesDeLaStructure(slot, chemin = []) {
  return [
    `- \`${nomDuChemin(chemin)}\` : ${champsDuSlot(slot)}`,
    ...(slot.children ?? []).flatMap((enfant) => lignesDeLaStructure(enfant, [...chemin, enfant.slot])),
  ];
}

/** `fills.background` sur la racine : la couleur est celle du renvoi, sauf quand la référence résolue en diffère. */
function lignePeinture(peinture, renvoi) {
  const pose = peinture.cote === "fills" ? renvoi?.tokens?.[peinture.clePubliee] : renvoi?.strokes?.[peinture.clePubliee]?.color;
  const couleur = peinture.slotPath.length === 0 && pose === peinture.reference ? "" : ` = ${peinture.reference}`;
  const piece = peinture.slotPath.length === 0 ? "" : ` dans la pièce \`${nomDuChemin(peinture.slotPath)}\``;
  return `\`${peinture.cote}.${peinture.clePubliee}\` (rôle ${peinture.role}) sur ${peinture.chemins.map(nomDuChemin).join(", ")}${piece}${couleur}`;
}

/**
 * La vue d'une résolution en deux parties : ce qui ne dépend que de la variante
 * de la pièce (boîtes, typographie, icônes, pièces imbriquées) et les peintures,
 * que le renvoi de chaque variant de l'hôte distingue.
 */
function vueDeLaResolution(resolution, renvoi, { racine = true } = {}) {
  if (resolution.nonResolu) return { fixes: [`non résolue : ${resolution.nonResolu}`], peintures: [] };
  const vue = resolution.vue ?? {};
  const nom = nomFigmaDuVariant(resolution.contrat, resolution.variante);
  const fixes = [`variante \`${resolution.variante?.nodeId}\`${nom === undefined ? "" : ` « ${nom} »`}`, ...lignesDeLaStructure(vue.structure)];
  for (const entree of vue.typography ?? []) fixes.push(`typographie : ${JSON.stringify(entree)}`);
  for (const [champ, valeur] of Object.entries({ icônes: vue.icons, effets: vue.effects })) {
    if (estObjet(valeur) ? Object.keys(valeur).length > 0 : Array.isArray(valeur) && valeur.length > 0) fixes.push(`${champ} : ${JSON.stringify(valeur)}`);
  }
  for (const piece of resolution.pieces ?? []) {
    const interieure = vueDeLaResolution(piece.resolution, undefined, { racine: false });
    fixes.push(`pièce \`${nomDuChemin(piece.slotPath)}\` :`, ...interieure.fixes.map((ligne) => `  ${ligne}`));
  }
  return { fixes, peintures: racine ? (resolution.peintures ?? []).map((peinture) => lignePeinture(peinture, renvoi)) : [] };
}

/**
 * L'axe d'état de la pièce que l'hôte atteint à ce slot, avec ses états : le kit (`axesAtteignables`) décide s'il est
 * atteignable. Un axe que l'hôte expose aussi par une prop prend les états du `stateModel`.
 */
function axeDEtat(contrat, cle, slotPath) {
  const piece = contratDeLaPiece(contrat, cle);
  const axe = piece?.stateModel?.axis;
  const etats = axesAtteignables(contrat, piece, slotPath).get(axe);
  return etats === undefined ? undefined : { axe, valeurs: [...etats] };
}

/** Les axes de la pièce que l'hôte expose par une prop posée sur ce slot, avec les valeurs de cette prop. */
function axesExposes(contrat, cle, slotPath) {
  const axes = contratDeLaPiece(contrat, cle)?.structure?.variantAxes ?? [];
  const exposes = [];
  for (const [prop, definition] of Object.entries(contrat.props ?? {})) {
    const source = definition?.source;
    if (!source || !memeChemin(source.slotPath, slotPath) || !axes.includes(source.prop)) continue;
    if (Array.isArray(definition.values) && definition.values.length > 0 && !exposes.some((axe) => axe.axe === source.prop)) {
      exposes.push({ axe: source.prop, prop, valeurs: definition.values });
    }
  }
  return exposes;
}

function combinaisons(axes) {
  return axes.reduce(
    (produits, { axe, valeurs }) => produits.flatMap((produit) => valeurs.map((valeur) => ({ ...produit, [axe]: valeur }))),
    [{}],
  );
}

/** Les slots de pose de l'hôte, dans l'ordre des variants : une pièce et son slot, avec le renvoi de chaque variant. */
function posesDesPieces(contrat) {
  const poses = [];
  for (const variant of Array.isArray(contrat.variants) ? contrat.variants : []) {
    const structure = vueExacteDuVariant(contrat, variant)?.structure;
    for (const renvoi of Array.isArray(variant.pieces) ? variant.pieces : []) {
      const slot = structure ? slotAuChemin(structure, renvoi.slotPath) : undefined;
      if (typeof slot?.piece !== "string") continue;
      let pose = poses.find((existante) => existante.cle === slot.piece && memeChemin(existante.slotPath, renvoi.slotPath));
      if (!pose) {
        pose = { cle: slot.piece, slotPath: renvoi.slotPath, renvois: [] };
        poses.push(pose);
      }
      pose.renvois.push({ variant, renvoi, slot });
    }
  }
  return poses;
}

function resoudre(contrat, pose, { renvoi, slot }, valeurs, axeEtat) {
  try {
    const reglages = { ...valeurs };
    const options = { slot, valeurs: reglages };
    if (axeEtat) {
      options.etat = reglages[axeEtat.axe];
      delete reglages[axeEtat.axe];
    }
    return vueDeLaResolution(resoudreOccurrence(contrat, pose.cle, renvoi, options), renvoi);
  } catch (erreur) {
    return { fixes: [`refusée : ${erreur.message}`], peintures: [] };
  }
}

/**
 * Les variants de l'hôte d'un groupe, en boîtes de valeurs par axe : chaque axe
 * fusionne les boîtes qui ne diffèrent que par lui, jusqu'à ce qu'aucune
 * fusion ne reste. Un axe dont la boîte porte toutes les valeurs de l'hôte ne
 * s'écrit pas ; un groupe qui porte tous les variants s'écrit « tous ».
 */
export function variantsDeLHote(variants, tous) {
  if (variants.length === tous.length) return `tous les variants de l'hôte (${tous.length})`;
  const axes = [...new Set(variants.flatMap((variant) => Object.keys(variant.values ?? {})))];
  let boites = variants.map((variant) => axes.map((axe) => new Set([variant.values?.[axe]])));
  for (let fusion = true; fusion;) {
    fusion = false;
    for (let rang = 0; rang < axes.length; rang += 1) {
      const fusionnees = new Map();
      for (const boite of boites) {
        const cle = JSON.stringify(boite.map((valeurs, autre) => (autre === rang ? null : [...valeurs])));
        const deja = fusionnees.get(cle);
        if (deja) {
          for (const valeur of boite[rang]) deja[rang].add(valeur);
          fusion = true;
        } else fusionnees.set(cle, boite.map((valeurs) => new Set(valeurs)));
      }
      boites = [...fusionnees.values()];
    }
  }
  const completes = axes.map((axe) => new Set(tous.map((variant) => variant.values?.[axe])).size);
  return boites
    .map((boite) => boite.flatMap((valeurs, rang) => {
      if (valeurs.size === completes[rang]) return [];
      return [valeurs.size === 1 ? `${axes[rang]}=${[...valeurs][0]}` : `${axes[rang]} dans {${[...valeurs].join(", ")}}`];
    }).join(", "))
    .join(" ; ");
}

function regrouper(entrees, cle) {
  const groupes = new Map();
  for (const entree of entrees) {
    const clef = cle(entree);
    groupes.set(clef, [...(groupes.get(clef) ?? []), entree]);
  }
  return [...groupes.values()];
}

/** La vue d'une combinaison : les lignes communes, puis les peintures par groupe de variants de l'hôte. */
function lignesDeLaCombinaison(contrat, pose, valeurs, axeEtat) {
  const tous = pose.renvois.map(({ variant }) => variant);
  const vues = pose.renvois.map((entree) => ({ ...resoudre(contrat, pose, entree, valeurs, axeEtat), variant: entree.variant }));
  const posees = Object.keys(valeurs).length === 0 ? "variante citée par le renvoi" : coordonnees(valeurs);
  const lignes = [];
  const parFixes = regrouper(vues, ({ fixes }) => fixes.join("\n"));
  for (const groupe of parFixes) {
    const [{ fixes }] = groupe;
    const hote = parFixes.length === 1 ? "" : ` pour ${variantsDeLHote(groupe.map(({ variant }) => variant), tous)}`;
    lignes.push(`**${posees}**${hote}`, "", ...fixes.map((ligne) => (ligne.startsWith("- ") || ligne.startsWith("  ") ? ligne : `- ${ligne}`)));
    const parPeintures = regrouper(groupe, ({ peintures }) => peintures.join("\n")).filter(([{ peintures }]) => peintures.length > 0);
    if (parPeintures.length > 0) {
      lignes.push("- peintures, selon le variant de l'hôte :");
      for (const sousGroupe of parPeintures) {
        lignes.push(`  - ${variantsDeLHote(sousGroupe.map(({ variant }) => variant), tous)} : ${sousGroupe[0].peintures.join(" ; ")}`);
      }
    }
    lignes.push("");
  }
  return lignes;
}

function lignesDUnePose(contrat, pose) {
  const etat = axeDEtat(contrat, pose.cle, pose.slotPath);
  const axes = axesExposes(contrat, pose.cle, pose.slotPath).filter(({ axe }) => axe !== etat?.axe);
  const lignes = [`### ${pose.cle}, slot \`${nomDuChemin(pose.slotPath)}\``, ""];
  if (axes.length > 0 || etat === undefined) lignes.push(axes.length === 0
    ? "Aucun axe de la pièce n'est exposé par une prop de l'hôte : seule la variante que le renvoi cite est atteinte."
    : `Axes de la pièce que l'hôte expose : ${axes.map(({ axe, prop, valeurs }) => `\`${axe}\` (prop \`${prop}\` : ${valeurs.join(", ")})`).join(" ; ")}. Les autres axes gardent la valeur que le renvoi cite.`);
  if (axes.length > 0 || etat === undefined) lignes.push("");
  for (const valeurs of combinaisons(etat ? [...axes, { axe: etat.axe, valeurs: etat.valeurs }] : axes)) lignes.push(...lignesDeLaCombinaison(contrat, pose, valeurs, etat));
  return lignes;
}

/** La section, ou `""` quand l'hôte ne pose aucune pièce. */
export function vuesResoluesDesPieces(contrat) {
  const poses = posesDesPieces(contrat);
  if (poses.length === 0) return "";
  return [
    "## Vues résolues des pièces",
    "",
    "Calculées par `resoudreOccurrence` du kit pour chaque combinaison que l'hôte atteint. Employer ces valeurs, sans recopier celles d'une autre combinaison. Un axe absent d'un groupe de variants prend toutes ses valeurs. Une peinture sans `=` prend la couleur que le renvoi du variant de l'hôte pose pour sa clé.",
    "",
    ...poses.flatMap((pose) => lignesDUnePose(contrat, pose)),
  ].join("\n");
}
