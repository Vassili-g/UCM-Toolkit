/**
 * La section « Textes du composant » de `ucm guide` : les textes d'illustration,
 * que l'écran remplace par une prop, et les textes finaux, que le code écrit
 * tels quels (FORMAT.md §9). Une prop `string` de l'hôte fait la différence.
 *
 * Un texte final vient de trois endroits de l'échantillon : `text`, que la
 * maquette écrit sans propriété de texte ; la prop de texte d'une dépendance ou
 * d'une pièce que son propriétaire n'expose pas ; l'écart d'une occurrence de
 * pièce. Un texte posé dans un calque d'une dépendance (`overrides`) n'a pas de
 * prop pour le recevoir : une troisième liste le fait rapporter au développeur.
 */
import { contratDeLaPiece, presenceDuTexte, vueExacteDuVariant } from "@ucm-kit/core/lecteurs";

import { variantsDeLHote } from "./vues-resolues.mjs";

const estObjet = (valeur) => Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
const liste = (valeur) => (Array.isArray(valeur) ? valeur : []);
const estUnTexte = (prop) => estObjet(prop) && prop.type === "string";
const memeChemin = (gauche, droite) => JSON.stringify(gauche) === JSON.stringify(droite);
/** Le texte entre guillemets français, sur une ligne : un saut de ligne de la maquette s'écrit `\n`. */
const cite = (valeur) => `« ${JSON.stringify(valeur).slice(1, -1).replaceAll("\\\"", "\"")} »`;

/** Le propriétaire expose-t-il cette prop de l'instance posée à ce slot ? */
const exposee = (proprietaire, slotPath, nom) => Object.values(estObjet(proprietaire?.props) ? proprietaire.props : {})
  .some((prop) => estObjet(prop?.source) && prop.source.prop === nom && memeChemin(prop.source.slotPath, slotPath));

/** Le code peut-il se passer de cette prop de texte ? */
const PRESENCES = { toujours: "obligatoire", masquable: "facultative", inconnue: "présence non vérifiée, le contrat de sa dépendance manque" };

const adresse = (chemin, prop) => `\`${chemin.join("/") || "racine"}\`${prop === undefined ? "" : `, prop \`${prop}\``}`;

/** Les textes finaux de l'usage d'une dépendance : ses props de texte que le propriétaire n'expose pas. */
function textesDesDependances(proprietaire, composes, prefixe, contratsParNom) {
  return liste(composes).flatMap((usage) => {
    const props = contratsParNom.get(usage?.component)?.props;
    if (!Array.isArray(usage?.slotPath) || !estObjet(usage.args)) return [];
    return Object.entries(usage.args)
      .filter(([nom, valeur]) => typeof valeur === "string" && estUnTexte(props?.[nom]) && !exposee(proprietaire, usage.slotPath, nom))
      .map(([nom, valeur]) => ({ ou: adresse([...prefixe, ...usage.slotPath], nom), valeur }));
  });
}

/** Les textes que l'hôte écrit dans un calque d'une dépendance : aucune prop de cette dépendance ne les reçoit. */
function textesSansProp(composes, prefixe) {
  return liste(composes).filter((usage) => Array.isArray(usage?.slotPath)).flatMap((usage) => liste(usage.overrides)
    .filter((ecart) => typeof ecart?.text === "string" && Array.isArray(ecart.figmaPath))
    .map((ecart) => ({ ou: `${adresse([...prefixe, ...usage.slotPath])}, layer « ${ecart.figmaPath.join(" / ")} » de ${usage.component}`, valeur: ecart.text, sansProp: true })));
}

/** La pièce que le slot de ce chemin pose, dans la vue exacte de ce variant. */
function pieceAuChemin(proprietaire, variant, slotPath) {
  let slot = vueExacteDuVariant(proprietaire, variant)?.structure;
  for (const segment of slotPath) slot = liste(slot?.children).find((enfant) => enfant?.slot === segment);
  return slot?.piece;
}

/** Les textes finaux d'un échantillon : les siens, ceux de ses dépendances, puis les écarts de ses occurrences de pièces. */
function textesDeLEchantillon(proprietaire, echantillon, contratsParNom, { prefixe = [], pieceDe = () => undefined, racine } = {}) {
  if (!estObjet(echantillon)) return [];
  const propres = liste(echantillon.text)
    .filter((texte) => Array.isArray(texte?.slotPath) && typeof texte.value === "string")
    .map((texte) => ({ ou: adresse([...prefixe, ...texte.slotPath]), valeur: texte.value }));
  const pieces = liste(echantillon.pieces).filter((ecart) => Array.isArray(ecart?.slotPath)).flatMap((ecart) => {
    const chemin = [...prefixe, ...ecart.slotPath];
    const piece = contratDeLaPiece(racine, pieceDe(ecart.slotPath));
    const props = Object.entries(estObjet(ecart.args) ? ecart.args : {})
      .filter(([nom, valeur]) => typeof valeur === "string" && (piece === undefined || estUnTexte(piece.props?.[nom])))
      .map(([nom, valeur]) => ({ ou: adresse(chemin, nom), valeur }));
    return [...props, ...textesDeLEchantillon(piece, ecart, contratsParNom, { prefixe: chemin, racine })];
  });
  return [
    ...propres, ...textesDesDependances(proprietaire, echantillon.composes, prefixe, contratsParNom),
    ...textesSansProp(echantillon.composes, prefixe), ...pieces,
  ];
}

/** Une ligne par adresse ; un texte qui change selon le variant donne une ligne par valeur, avec ses variants. */
function lignesDesTextesFinaux(proprietaire, prefixe, textesDuVariant) {
  const variants = liste(proprietaire?.variants);
  const adresses = new Map();
  for (const variant of variants) {
    for (const { ou, valeur } of textesDuVariant(variant)) {
      const valeurs = adresses.get(ou) ?? new Map();
      valeurs.set(valeur, [...(valeurs.get(valeur) ?? []), variant]);
      adresses.set(ou, valeurs);
    }
  }
  return [...adresses].flatMap(([ou, valeurs]) => (valeurs.size === 1
    ? [`- ${prefixe}${ou} : ${cite([...valeurs.keys()][0])}`]
    : [...valeurs].map(([valeur, porteurs]) => `- ${prefixe}${ou}, pour ${variantsDeLHote(porteurs, variants)} : ${cite(valeur)}`)));
}

/** Les props de texte d'une pièce qu'aucun propriétaire n'expose : leur texte dans chaque variant de la pièce. */
function textesNonExposes(piece, exposees, args) {
  return Object.entries(estObjet(piece?.props) ? piece.props : {})
    .filter(([nom, prop]) => estUnTexte(prop) && !exposees.has(nom))
    .flatMap(([nom, prop]) => {
      const valeur = typeof args?.[nom] === "string" ? args[nom] : prop.default;
      return typeof valeur === "string" ? [{ ou: `prop \`${nom}\``, valeur }] : [];
    });
}

/** Les props de chaque pièce qu'un propriétaire du contrat expose, par clé de pièce. */
function propsExposeesDesPieces(proprietaires) {
  const parPiece = new Map();
  for (const proprietaire of proprietaires) {
    for (const prop of Object.values(estObjet(proprietaire?.props) ? proprietaire.props : {})) {
      if (!estObjet(prop?.source) || !Array.isArray(prop.source.slotPath)) continue;
      for (const variant of liste(proprietaire.variants)) {
        const cle = pieceAuChemin(proprietaire, variant, prop.source.slotPath);
        if (cle !== undefined) parPiece.set(cle, (parPiece.get(cle) ?? new Set()).add(prop.source.prop));
      }
    }
  }
  return parPiece;
}

/** La section, ou `""` pour un contrat sans texte. */
export function textesDuComposant(contrat, contratsParNom = new Map()) {
  const dependances = Object.fromEntries(contratsParNom);
  const pieces = Object.keys(estObjet(contrat?.pieces) ? contrat.pieces : {}).map((cle) => [cle, contratDeLaPiece(contrat, cle)]);
  const illustrations = Object.entries(estObjet(contrat?.props) ? contrat.props : {})
    .filter(([, prop]) => estUnTexte(prop))
    .map(([nom, prop]) => `- prop \`${nom}\`, ${PRESENCES[presenceDuTexte(contrat, nom, dependances)]} : ${typeof prop.default === "string" ? `la maquette montre ${cite(prop.default)}` : "la maquette ne montre aucun texte"}`);

  const exposees = propsExposeesDesPieces([contrat, ...pieces.map(([, piece]) => piece)]);
  const finauxDe = (proprietaire, variant) => {
    const echantillon = contrat.samples?.[variant.sample];
    return textesDeLEchantillon(proprietaire, echantillon, contratsParNom, {
      pieceDe: (slotPath) => pieceAuChemin(proprietaire, variant, slotPath), racine: contrat,
    });
  };
  const lignes = (sansProp) => {
    const gardes = (textes) => textes.filter((texte) => Boolean(texte.sansProp) === sansProp);
    return [
      ...lignesDesTextesFinaux(contrat, "", (variant) => gardes(finauxDe(contrat, variant))),
      ...pieces.flatMap(([cle, piece]) => lignesDesTextesFinaux(piece, `pièce ${cle}, `, (variant) => gardes([
        ...finauxDe(piece, variant),
        ...textesNonExposes(piece, exposees.get(cle) ?? new Set(), contrat.samples?.[variant.sample]?.args),
      ]))),
    ];
  };
  const finaux = lignes(false);
  const aRapporter = lignes(true);
  if (illustrations.length === 0 && finaux.length === 0 && aRapporter.length === 0) return "";
  return [
    "## Textes du composant",
    "",
    ...(illustrations.length === 0 ? [] : ["Textes d'illustration. L'écran donne le vrai texte par la prop. Ne jamais les écrire dans le composant, même comme défaut :", "", ...illustrations, ""]),
    ...(finaux.length === 0 ? [] : ["Textes finaux. Ils ne sont pas modifiables. Les écrire tels quels dans le composant, sans créer de prop :", "", ...finaux, "", "Si un écran doit changer un de ces textes, la propriété de texte manque dans Figma. Le demander au développeur avant d'écrire la prop.", ""]),
    ...(aRapporter.length === 0 ? [] : ["Textes écrits dans une dépendance qui n'a pas de prop pour eux. Les rapporter au développeur :", "", ...aRapporter, ""]),
  ].join("\n");
}
