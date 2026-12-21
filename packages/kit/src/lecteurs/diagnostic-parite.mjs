/**
 * Juge et rédige l'écart contrat ↔ code sans le mesurer. La mesure dépend de la
 * stack et reste dans l'adaptateur ; le noyau ne connaît que la forme du relevé.
 */
import { libelleNombre, rendreDiagnostic } from "./diagnostic-markdown.mjs";
import { resoudreVueDuVariant } from "./variant-views.mjs";
import { TYPES_D_ALERTE } from "@ucm-kit/core/referentiel";

const GLYPHES = Object.fromEntries(TYPES_D_ALERTE.map(({ id, texte }) => [id, texte]));

/** Ajoute à `compte` les dépendances nommées de `liste`, une par entrée. */
function compterLesDependances(compte, liste) {
  for (const dependance of Array.isArray(liste) ? liste : []) {
    if (typeof dependance?.component === "string") {
      compte.set(dependance.component, (compte.get(dependance.component) ?? 0) + 1);
    }
  }
  return compte;
}

/** Dépendances d'une occurrence résolue et de toutes les pièces qu'elle déplie. */
function compterUneResolution(compte, resolution) {
  if (!resolution || resolution.nonResolu) return compte;
  compterLesDependances(compte, resolution.vue?.composes);
  for (const piece of resolution.pieces ?? []) compterUneResolution(compte, piece.resolution);
  return compte;
}

/**
 * Les dépendances que le code doit rendre, par composant (§2.8, F27).
 *
 * Sans pièces, c'est le comptage des entrées de `composes`. Avec des pièces,
 * chaque variant de l'hôte compte les dépendances de sa vue effective, pièces
 * dépliées : une pièce posée deux fois compte deux fois ses dépendances, et
 * seule la variante qu'un renvoi cite est lue. Le contrat garde, composant par
 * composant, le maximum entre variants, jamais la somme.
 */
export function dependancesAttendues(contrat) {
  const variants = Array.isArray(contrat?.variants) ? contrat.variants : [];
  const aDesPieces = contrat?.pieces && typeof contrat.pieces === "object" && Object.keys(contrat.pieces).length > 0;
  if (!aDesPieces || variants.length === 0) return compterLesDependances(new Map(), contrat?.composes);

  const maximum = new Map();
  for (const variant of variants) {
    let compte;
    try {
      compte = compterUneResolution(new Map(), resoudreVueDuVariant(contrat, variant));
    } catch {
      // Une pile refusée (cycle, profondeur) l'est déjà par la validation du contrat.
      continue;
    }
    for (const [composant, nombre] of compte) maximum.set(composant, Math.max(maximum.get(composant) ?? 0, nombre));
  }
  return maximum;
}

/**
 * Ce relevé de parité porte-t-il un écart ?
 *
 * L'écart accuse le code, pas le contrat : le geste correctif appartient à un
 * développeur, jamais à l'export ni au designer qui l'a produit.
 *
 * `implementationAbsente` n'est même pas un écart : un contrat peut être
 * versionné avant le début de l'implémentation.
 *
 * `implementationNonLue` non plus, et pour une raison différente qui mérite
 * d'être écrite : là, il n'y a personne à qui adresser un geste correctif. Le
 * code est peut-être parfait : c'est l'adaptateur qui ne sait pas le lire, ou
 * il n'y en a aucun. Transformer sa propre limite en reproche serait le pire
 * des deux mondes.
 */
export function pariteEnEcart(ecarts) {
  return Boolean(ecarts.interfaceAbsente)
    || Boolean(ecarts.fonctionAbsente)
    || ecarts.manquantes.length > 0
    || ecarts.typesIncorrects.length > 0
    || (ecarts.valeursNonImplementees ?? []).length > 0
    || (ecarts.facultativesSansDefaut ?? []).length > 0
    || ecarts.booleensNonUtilises.length > 0
    || enumsAvecChoix(ecarts).length > 0
    || ecarts.compositionsIncorrectes.length > 0;
}

/** Vrai si une implémentation existante porte un écart contrat ↔ code. */
export function aUnEcartDeParite(bilan) {
  return pariteEnEcart(bilan.parite);
}

/**
 * Avertit qu'une implémentation s'écarte du contrat qu'elle devrait suivre.
 *
 * Réexporter depuis Figma n'y changerait rien, et une implémentation régénérée
 * à froid est attendue en écart tant que la mesure n'a pas été refaite.
 *
 * Le périmètre suit la même règle que les autres états informatifs : sur une
 * pull request, seuls les contrats qu'elle modifie parlent (cf.
 * `perimetre-rapport.mjs`), de sorte qu'un export de tokens ne mentionne aucun
 * composant. Sur la branche principale et en local, où le lecteur est un
 * développeur, tous les écarts restent affichés.
 */
export function sectionEcartsDeParite(bilans) {
  return bilans.filter(aUnEcartDeParite).flatMap((bilan) => [
    "",
    ...rendreDiagnostic({
      severity: "warning",
      title: `Le code est en retard sur le contrat : \`${bilan.fichier}\``,
      summary: "Le contrat est valide. C'est l'implémentation qui ne le suit pas encore.",
      detailsTitle: "Écarts détectés",
      // Une pièce non comparée n'est pas un écart : `limitesDeLecture` de
      // `controle-repository.mjs` la dit, une seule fois, sur la ligne du terminal.
      details: ecartsIdentifiesDeParite(bilan.parite).map(({ texte }) => texte),
      action: bilan.parite.fonctionAbsente
        ? "Un développeur doit nommer la fonction comme le fichier ou l'exporter par défaut."
        : "Un développeur doit mettre à jour l'API ou le rendu du composant pour suivre le contrat.",
      status: "**Votre design n'est pas en cause** et réexporter depuis Figma n'y changerait rien.",
    }),
  ]);
}

/**
 * Chaque écart du relevé, identifié par un genre et ses coordonnées, pour
 * qu'une dérogation puisse viser un écart exact.
 *
 * Une interface ou une fonction absente rend tout le reste faux : chaque prop
 * paraîtrait manquante et chaque dépendance non rendue. Elle est donc seule,
 * et non dérogeable : aucune autre comparaison n'a eu lieu.
 *
 * `niveau` vaut `"ecart"` ou `"avertissement"`. Une composition rendue au
 * moins une fois, mais pas le nombre de fois attendu, avertit : le comptage est
 * statique et ignore les boucles. Rendue zéro fois, c'est un écart.
 */
export function ecartsIdentifiesDeParite(parite) {
  if (parite.interfaceAbsente) {
    return [{
      genre: "interface-absente",
      coordonnees: { interface: parite.interfaceAbsente },
      derogeable: false,
      niveau: "ecart",
      texte: `L'interface \`${parite.interfaceAbsente}\` est absente.`,
    }];
  }
  if (parite.fonctionAbsente) {
    return [{
      genre: "fonction-introuvable",
      coordonnees: { fonction: parite.fonctionAbsente },
      derogeable: false,
      niveau: "ecart",
      texte: `La fonction \`${parite.fonctionAbsente}\` est introuvable.`,
    }];
  }
  const ecart = (genre, coordonnees, texte) => ({ genre, coordonnees, derogeable: true, niveau: "ecart", texte });
  return [
    ...parite.manquantes.map((prop) => ecart(
      "prop-absente",
      { prop },
      `La propriété \`${prop}\` de Figma n'existe pas dans le code : le composant ne peut pas la recevoir.`,
    )),
    ...parite.typesIncorrects.map(({ prop, attendu, recu }) => ecart(
      "type-incorrect",
      { prop },
      attendu === "boolean"
        ? `La propriété \`${prop}\` vaut oui ou non dans Figma, et le code attend \`${recu}\`.`
        : attendu === "enum"
          ? `La propriété \`${prop}\` propose des variantes dans Figma, et le code attend \`${recu}\`.`
          : `La propriété \`${prop}\` n'a pas dans le code le type que le contrat déclare : le code attend \`${recu}\`.`,
    )),
    ...(parite.valeursNonImplementees ?? []).flatMap(({ prop, valeurs }) => valeurs.map((valeur) => ecart(
      "valeur-non-implementee",
      { prop, valeur },
      `La variante \`${valeur}\` n'est pas implémentée dans le code.`,
    ))),
    ...(parite.facultativesSansDefaut ?? []).map((prop) => ecart(
      "facultative-sans-defaut",
      { prop },
      `La propriété \`${prop}\` n'a pas de valeur par défaut dans le design, donc l'écran choisit sa valeur. Déclarer \`${prop}\` obligatoire dans l'interface.`,
    )),
    ...parite.booleensNonUtilises.map((prop) => ecart(
      "booleen-sans-effet",
      { prop },
      `La propriété \`${prop}\` de Figma n'a aucun effet dans le code : l'activer ou non ne change rien à l'affichage.`,
    )),
    ...enumsAvecChoix(parite).map(({ prop, valeurs }) => ecart(
      "enum-sans-effet",
      { prop },
      `La propriété \`${prop}\` de Figma n'a aucun effet dans le code : ${consequenceSansEffet(valeurs)}.`,
    )),
    // Le comptage ne suit pas une boucle. Dire cette limite dans le message
    // même évite qu'un écart attendu se lise comme une faute.
    ...parite.compositionsIncorrectes.map(({ component, attendu, rendu }) => {
      const texte = `Le contrat déclare ${libelleNombre(attendu, "occurrence")} de \`${component}\`, mais le composant en rend ${rendu}. `
        + (parite.formeDuComptage ? `Le contrôle compte ${parite.formeDuComptage}. ` : "")
        + `Le comptage est statique ; si les occurrences viennent d'une boucle, cet écart est attendu.`;
      return rendu === 0
        ? ecart("composition-non-rendue", { composant: component }, texte)
        : {
          genre: "composition-comptage",
          coordonnees: { composant: component },
          derogeable: false,
          niveau: "avertissement",
          texte,
        };
    }),
  ];
}

/** Énumère en français : « `a`, `b` et `c` ». */
function listeDeValeurs(valeurs) {
  const citees = valeurs.map((valeur) => `\`${valeur}\``);
  return citees.length < 2
    ? citees.join("")
    : `${citees.slice(0, -1).join(", ")} et ${citees[citees.length - 1]}`;
}

/** Les propriétés à plusieurs valeurs offrent un choix que le code doit rendre. */
function enumsAvecChoix(parite) {
  return (parite.enumsSansEffet ?? []).filter(({ valeurs }) => valeurs.length > 1);
}

/** La conséquence d'un choix dont les valeurs ne changent aucun rendu. */
function consequenceSansEffet(valeurs) {
  return `${listeDeValeurs(valeurs)} s'affichent de la même façon`;
}

/** Rappel terminal, sous son propre verdict : l'écart n'entre pas dans le compte des contrats fautifs. */
export function resumeTerminalEcartsDeParite(bilans) {
  const concernes = bilans.filter(aUnEcartDeParite);
  return concernes.length === 0
    ? null
    : `${GLYPHES.corriger.brut} ${libelleNombre(concernes.length, "composant")} en retard sur ${concernes.length === 1 ? "son" : "leur"} contrat.` +
      "\n  Un développeur doit mettre à jour l'API ou le rendu ; le code doit rendre exactement la cardinalité déclarée, ni moins ni plus." +
      "\n  Ne réexportez pas depuis Figma : le contrat est valide.";
}
