/**
 * Validation du graphe formé par les contrats UCM co-localisés.
 *
 * Ce module reste pur : il reçoit des documents déjà lus et renvoie les
 * diagnostics par chemin. La forme interne d'un contrat est contrôlée dans
 * `validation-contrat.mjs`.
 */
import { codeIdentifier } from "@ucm-kit/core/format";
import { validerAdressesDEchantillons } from "./validation-echantillons.mjs";
import { memeForme, versionAuMoins } from "./validation-contrat.mjs";
import {
  compositionsExactesDuVariant,
  contratDeLaPiece,
  resoudreSource,
  vueExacteDuVariant,
} from "./variant-views.mjs";

/** Vrai pour un objet JSON, mais pas pour un tableau ni `null`. */
function estObjet(valeur) {
  return Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
}

/** Vrai pour une chaîne renseignée. */
function estTexte(valeur) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/** Vrai pour un contrat qui déclare la 15.0 ou plus : lui seul porte des pièces. */
function porteDesPieces(contrat) {
  return versionAuMoins(contrat, 15, 0);
}

/** Les entrées de `pieces` d'un contrat 15.0, sous leur clé. */
function entreesDePieces(contrat) {
  if (!porteDesPieces(contrat) || !estObjet(contrat?.pieces)) return [];
  return Object.entries(contrat.pieces).filter(([, entree]) => estObjet(entree));
}

/** Les dépendances que posent les pièces d'un contrat : `composes` de chaque entrée (§2.8). */
export function composesDesPieces(contrat) {
  return entreesDePieces(contrat).flatMap(([, entree]) => (Array.isArray(entree.composes) ? entree.composes : []));
}

/** Relève les composants nommés par les slots, dans l'ordre des calques. */
function compositionsDesSlots(children) {
  const compositions = [];
  for (const child of Array.isArray(children) ? children : []) {
    if (!estObjet(child)) continue;
    if (typeof child.composes === "string" && child.composes.trim() !== "") {
      compositions.push(child.composes);
    }
    compositions.push(...compositionsDesSlots(child.children));
  }
  return compositions;
}

/** Même union ordonnée et même cardinalité maximale que l'Exporter depuis la 8.0. */
function dependancesDesVariants(contrat, variants) {
  const resultat = [];
  const maximumParSignature = new Map();
  for (const variant of Array.isArray(variants) ? variants : []) {
    const occurrences = new Map();
    for (const dependance of compositionsExactesDuVariant(contrat, variant)) {
      const signature = JSON.stringify([
        dependance?.component,
        dependance?.figmaLayer,
        dependance?.visibilityProp ?? null,
      ]);
      const occurrence = (occurrences.get(signature) ?? 0) + 1;
      occurrences.set(signature, occurrence);
      if (occurrence > (maximumParSignature.get(signature) ?? 0)) {
        maximumParSignature.set(signature, occurrence);
        resultat.push(dependance);
      }
    }
  }
  return resultat;
}

/** Ajoute un diagnostic une seule fois pour un contrat. */
function ajouter(erreurs, chemin, message) {
  const liste = erreurs.get(chemin) ?? [];
  if (!liste.includes(message)) liste.push(message);
  erreurs.set(chemin, liste);
}

/** Représentation déterministe d'un cycle, indépendante du point de départ du dfs. */
function cycleCanonique(cycle) {
  const sansRetour = cycle.slice(0, -1);
  const rotations = sansRetour.map((_, index) => [
    ...sansRetour.slice(index),
    ...sansRetour.slice(0, index),
  ]);
  rotations.sort((left, right) => left.join("\u0000").localeCompare(right.join("\u0000")));
  return [...rotations[0], rotations[0][0]];
}

/** Indexe les contrats par nom et signale chaque nom dupliqué. */
function indexerParNom(documents, erreurs) {
  const parNom = new Map();
  const parIdentifiant = new Map();
  for (const document of documents) {
    const nom = document.contrat?.name;
    if (typeof nom !== "string" || nom.trim() === "") continue;
    const liste = parNom.get(nom) ?? [];
    liste.push(document);
    parNom.set(nom, liste);

    const identifiant = codeIdentifier(nom);
    const memesIdentifiants = parIdentifiant.get(identifiant) ?? [];
    memesIdentifiants.push({ ...document, nom });
    parIdentifiant.set(identifiant, memesIdentifiants);
  }

  for (const [nom, doublons] of parNom) {
    if (doublons.length < 2) continue;
    for (const { chemin } of doublons) {
      ajouter(erreurs, chemin, `Plusieurs contrats déclarent le composant « ${nom} ».`);
    }
  }

  for (const [identifiant, doublons] of parIdentifiant) {
    const noms = [...new Set(doublons.map(({ nom }) => nom))];
    if (noms.length < 2) continue;
    for (const { chemin } of doublons) {
      ajouter(
        erreurs,
        chemin,
        `Les noms Figma ${noms.map((nom) => `« ${nom} »`).join(" et ")} donnent le même identifiant de code « ${identifiant} ».`,
      );
    }
  }
  return parNom;
}

/** L'arbre exact de chaque variant d'un propriétaire, hôte ou pièce, et les compositions que ce variant déclare. */
function validerLesArbresExacts(contrat, chemin, prefixe, erreurs) {
  for (const [index, variant] of (Array.isArray(contrat?.variants) ? contrat.variants : []).entries()) {
    const vue = vueExacteDuVariant(contrat, variant);
    const declares = compositionsExactesDuVariant(contrat, variant)
      .map((dependance) => dependance?.component);
    const slots = compositionsDesSlots(vue?.structure?.children);
    if (JSON.stringify(declares) !== JSON.stringify(slots)) {
      ajouter(
        erreurs,
        chemin,
        `${prefixe}variants[${index}].composes et son arbre exact ne décrivent pas la même séquence de dépendances.`,
      );
    }
  }
}

/** Vérifie les entrées `composes`, leurs cibles et leur miroir dans les slots. */
function validerDependances(documents, parNom, erreurs) {
  for (const { chemin, contrat } of documents) {
    const propres = Array.isArray(contrat?.composes) ? contrat.composes : [];
    // Le graphe voit aussi les dépendances des pièces : `Icon` n'est jamais une
    // dépendance de l'hôte seul. Le miroir des slots ne compare que `composes` de l'hôte.
    const dependances = [...propres, ...composesDesPieces(contrat)];
    const composantsDeclares = [];

    for (const [rang, dependance] of dependances.entries()) {
      const malFormee = (
        !estObjet(dependance)
        || typeof dependance.component !== "string"
        || dependance.component.trim() === ""
        || typeof dependance.figmaLayer !== "string"
        || dependance.figmaLayer.trim() === ""
        || (
          dependance.visibilityProp !== undefined
          && (
            typeof dependance.visibilityProp !== "string"
            || dependance.visibilityProp.trim() === ""
          )
        )
      );
      if (malFormee) {
        ajouter(
          erreurs,
          chemin,
          "Une entrée de `composes` est mal formée : `component` et `figmaLayer` sont obligatoires.",
        );
        continue;
      }

      if (rang < propres.length) composantsDeclares.push(dependance.component);
      if (!parNom.has(dependance.component)) {
        ajouter(
          erreurs,
          chemin,
          `La dépendance « ${dependance.component} » n’a aucun contrat local.`,
        );
      }
      if (dependance.component === contrat.name) {
        ajouter(erreurs, chemin, `Le composant « ${contrat.name} » se compose lui-même.`);
      }
    }

    const versionExacte = Number.parseInt(String(contrat?.meta?.contractVersion), 10) >= 8;
    if (versionExacte) {
      validerLesArbresExacts(contrat, chemin, "", erreurs);
      if (porteDesPieces(contrat)) {
        for (const cle of Object.keys(estObjet(contrat.pieces) ? contrat.pieces : {})) {
          validerLesArbresExacts(contratDeLaPiece(contrat, cle), chemin, `pieces.${cle}.`, erreurs);
        }
      }
    }
    const composantsDesSlots = versionExacte
      ? dependancesDesVariants(contrat, contrat?.variants).map((dependance) => dependance?.component)
      : compositionsDesSlots(contrat?.structure?.children);
    if (JSON.stringify(composantsDeclares) !== JSON.stringify(composantsDesSlots)) {
      ajouter(
        erreurs,
        chemin,
        versionExacte
          ? "`composes` et l’agrégat des dépendances exactes de `variants` ne décrivent pas la même séquence."
          : "`composes` et les slots récursifs de `structure.children` ne décrivent pas la même séquence de dépendances.",
      );
    }
  }
}

/** Signale chaque cycle sur tous ses contrats membres. */
function validerCycles(parNom, erreurs) {
  // Les noms dupliqués ne peuvent pas former un graphe non ambigu.
  const uniques = new Map(
    Array.from(parNom)
      .filter(([, entries]) => entries.length === 1)
      .map(([nom, entries]) => [nom, entries[0]]),
  );
  const visites = new Set();
  const actives = [];
  const positions = new Map();
  const cyclesVus = new Set();

  // Le parcours tient sa pile lui-même : une chaîne de 10 000 contrats épuisait
  // la pile de Node par récursion, et le contrôle levait au lieu de conclure.
  const rencontrer = (nom, pile) => {
    const indexActif = positions.get(nom);
    if (indexActif !== undefined) {
      const cycle = cycleCanonique([...actives.slice(indexActif), nom]);
      const cle = cycle.join("\u0000");
      if (cyclesVus.has(cle)) return;
      cyclesVus.add(cle);
      const message = `Cycle de composition détecté : ${cycle.join(" → ")}.`;
      for (const membre of cycle.slice(0, -1)) {
        const document = uniques.get(membre);
        if (document) ajouter(erreurs, document.chemin, message);
      }
      return;
    }
    if (visites.has(nom)) return;

    const document = uniques.get(nom);
    if (!document) return;
    positions.set(nom, actives.length);
    actives.push(nom);
    const composes = [
      ...(Array.isArray(document.contrat?.composes) ? document.contrat.composes : []),
      ...composesDesPieces(document.contrat),
    ];
    pile.push({ nom, composes, suivante: 0 });
  };

  for (const depart of uniques.keys()) {
    const pile = [];
    rencontrer(depart, pile);
    while (pile.length > 0) {
      const cadre = pile.at(-1);
      if (cadre.suivante < cadre.composes.length) {
        const dependance = cadre.composes[cadre.suivante];
        cadre.suivante += 1;
        if (typeof dependance?.component === "string" && uniques.has(dependance.component)) {
          rencontrer(dependance.component, pile);
        }
        continue;
      }
      pile.pop();
      actives.pop();
      positions.delete(cadre.nom);
      visites.add(cadre.nom);
    }
  }
}

/**
 * Les sources d'un propriétaire vers une dépendance, jugées contre le contrat
 * public de cette dépendance (§2.13, point 7).
 *
 * Le propriétaire est l'hôte ou une entrée de `pieces`, chaque source relative à
 * lui (§2.5). `resoudreSource` suit la source jusqu'au contrat autonome de la
 * dépendance, que le graphe lui donne : la clé publique, le type et les valeurs
 * se comparent à lui, l'hôte ne recopie rien d'elle. Une dépendance que le graphe
 * n'a pas, ou qu'il a deux fois, laisse le résultat incomplet : rien n'est refusé,
 * et rien n'est validé non plus. Un saut qui échoue avant la dépendance (slot
 * absent) relève du contrat seul.
 */
function validerLesSourcesVersDesDependances(document, dependances, refuser, incompleter) {
  const { contrat } = document;
  const proprietaires = [
    ["", contrat],
    ...entreesDePieces(contrat).map(([cle]) => [`pieces.${cle}.`, contratDeLaPiece(contrat, cle)]),
  ];
  for (const [prefixe, proprietaire] of proprietaires) {
    for (const [nom, prop] of Object.entries(estObjet(proprietaire?.props) ? proprietaire.props : {})) {
      const source = estObjet(prop) ? prop.source : undefined;
      if (!estObjet(source) || !estTexte(source.component)) continue;
      const chemin = `${prefixe}props.${nom}`;
      const resolution = resoudreSource(proprietaire, nom, dependances);
      if (resolution.nonResolu === "cycle-de-sources") {
        refuser(
          7,
          `${chemin}.source`,
          `La source de « ${chemin} » revient à une propriété déjà visitée. Le mainteneur doit corriger cette boucle avant la fusion.`,
        );
      }
      const saut = resolution.parcours[1];
      if (saut) {
        if (!memeForme(prop, saut.contrat?.props?.[saut.prop])) {
          refuser(
            7,
            `${chemin}.type`,
            `« ${chemin} » n’a pas le type et les valeurs de la propriété « ${source.prop} » de « ${source.component} ».`,
          );
        }
      } else if (resolution.nonResolu === "dependance-indisponible") {
        incompleter(7, `${chemin}.source`);
      } else if (resolution.nonResolu === "propriete-absente") {
        refuser(
          7,
          `${chemin}.source.prop`,
          `La source de « ${chemin} » vise « ${source.prop} », que le contrat de « ${source.component} » ne publie pas.`,
        );
      }
    }
  }
}

/** Les règles du graphe que la 15.0 ajoute, sur chaque contrat qui la déclare. */
function validerLesPiecesDuGraphe(documents, parNom, noter) {
  // Une dépendance dont le nom a deux contrats n'est pas désignée : elle reste indisponible.
  const dependances = Object.fromEntries(
    [...parNom].filter(([, liste]) => liste.length === 1).map(([nom, [seul]]) => [nom, seul.contrat]),
  );
  for (const document of documents) {
    if (!porteDesPieces(document.contrat)) continue;
    validerLesSourcesVersDesDependances(
      document,
      dependances,
      (point, chemin, message) => noter.refuser(document, point, chemin, message),
      (point, chemin) => noter.incompleter(document, point, chemin),
    );
  }
}

function analyserLeGraphe(documents) {
  const erreurs = new Map(documents.map(({ chemin }) => [chemin, []]));
  const refus = [];
  const incomplets = [];
  const parNom = indexerParNom(documents, erreurs);
  validerDependances(documents, parNom, erreurs);
  validerAdressesDEchantillons(
    documents,
    parNom,
    (chemin, message) => ajouter(erreurs, chemin, message),
  );
  validerLesPiecesDuGraphe(documents, parNom, {
    refuser(document, point, chemin, message) {
      if (!refus.some((r) => r.point === point && r.document === document.chemin && r.chemin === chemin)) {
        refus.push({ point, document: document.chemin, chemin });
      }
      ajouter(erreurs, document.chemin, message);
    },
    incompleter(document, point, chemin) {
      incomplets.push({ point, document: document.chemin, chemin });
    },
  });
  validerCycles(parNom, erreurs);
  return { erreurs, refus, incomplets };
}

/**
 * Vérifie les dépendances entre tous les contrats co-localisés.
 *
 * Invariants : un nom possède un seul contrat, chaque cible existe, les slots
 * et `composes` annoncent la même séquence, et le graphe reste acyclique. Pour
 * un contrat 15.0, les dépendances sont l'union de `composes` de l'hôte et de
 * celles de ses pièces.
 *
 * L'adressabilité des échantillons est une question distincte : « ce que la
 * maquette montre est-il atteignable ? » plutôt que « le graphe est-il sain ? » :
 * et vit dans `validation-echantillons.mjs`. Elle a besoin du même index par nom,
 * et le reçoit d'ici plutôt que de le reconstruire.
 *
 * Le point 7 de la 15.0 pour une source vers une dépendance se dit ici aussi, en
 * messages : lui seul exige plusieurs contrats. `refusDuGrapheDesContrats` rend les
 * mêmes refus avec leur point. Les points 9 et 12 se jugent sur le contrat seul, dans
 * `refusDesPieces`.
 */
export function validerGrapheDesContrats(documents) {
  return analyserLeGraphe(documents).erreurs;
}

/**
 * Les refus numérotés de la 15.0 que le graphe tranche (point 7, source vers une
 * dépendance), et ce qu'il n'a pas pu juger.
 *
 * `refus` liste `{ point, document, chemin }` : le chemin du document, puis celui
 * du champ dans son JSON. `incomplets` liste les sources vers une dépendance dont
 * le contrat manque au graphe, avec la même forme : ce n'est pas un refus, et ce
 * n'est pas une validation réussie de cette source (§2.5).
 */
export function refusDuGrapheDesContrats(documents) {
  const { refus, incomplets } = analyserLeGraphe(documents);
  return { refus, incomplets };
}
