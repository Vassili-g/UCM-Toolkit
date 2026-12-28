/**
 * L'échantillon est-il joignable ?
 *
 * `samples` n'est pas normatif : aucun contrôle ne le compare au code, et ce
 * module n'en change rien. Il ne demande jamais si une valeur est juste : la
 * maquette du jour de l'export n'engage personne. Il demande si un lecteur peut
 * l'atteindre : une clé qui ne désigne aucune prop, un calque qui ne désigne
 * aucun slot, une dépendance imbriquée que son propriétaire ne déclare pas sont
 * des adresses mortes. Le consommateur ne peut alors ni les appliquer ni les
 * signaler, et l'écart ne se voit qu'à l'écran : c'est exactement ainsi que des
 * sous-composants se sont retrouvés mal configurés sans qu'aucun contrôle ne
 * bronche.
 *
 * La forme d'un échantillon vit ailleurs, dans `validation-contrat.mjs` : ici on
 * suppose la forme acquise et on joint les adresses. La moitié de ces jointures
 * traverse deux contrats, l'autre reste dans un seul ; les rassembler tient à ce
 * qu'elles répondent toutes à la même question, et à ce qu'un `masterPath` et un
 * `slotPath` ne se contrôlent pas dans deux endroits différents.
 *
 * Le réglage par défaut d'un échange (`defaultArgs`, 15.2) se joint ici aussi : ses clés sont celles d'`args`, et la question la même.
 *
 * Le geste attendu est presque toujours le même : réexporter. Deux contrats qui
 * ne se joignent plus sont, dans l'immense majorité des cas, deux exports pris à
 * des dates différentes.
 */
import { compositionsExactesDuVariant, contratDeLaPiece, projectionDeReference, slotAuChemin, slotDuProprietaire, vueExacteDuVariant } from "./variant-views.mjs";
import { versionAuMoins } from "./validation-contrat.mjs";

/** Vrai pour un objet JSON, mais pas pour un tableau ni `null`. */
function estObjet(valeur) {
  return Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
}

function estTexte(valeur) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/**
 * La surface publique qu'un contrat offre à `args`, clés et valeurs admises.
 *
 * `props` ne suffit pas : l'axe d'états n'est pas une prop et vit dans
 * `stateModel`, alors qu'`args` le porte sous sa clé pour que le lecteur puisse
 * retrouver le variant. C'est l'exacte répartition que l'Exporter publie, et la
 * refaire ici serait la seule façon de la contredire.
 */
function surfacePublique(contrat) {
  const surface = new Map();
  for (const [cle, prop] of Object.entries(estObjet(contrat?.props) ? contrat.props : {})) {
    if (estObjet(prop)) surface.set(cle, prop);
  }
  const axe = contrat?.stateModel?.axis;
  if (estTexte(axe) && !surface.has(axe)) {
    surface.set(axe, {
      type: "enum",
      values: Object.keys(estObjet(contrat?.stateModel?.states) ? contrat.stateModel.states : {}),
    });
  }
  return surface;
}

/**
 * Le slot que désigne un chemin, ou la raison pour laquelle il n'en désigne pas
 * exactement un.
 *
 * Deux frères peuvent porter le même nom de slot : l'exiger unique est le fond
 * du contrôle, pas un détail d'implémentation. Un chemin qui joint deux slots ne
 * dit pas où poser ce qu'il porte.
 */
function slotDuChemin(children, chemin) {
  let niveau = Array.isArray(children) ? children : [];
  let courant = null;
  for (const segment of chemin) {
    const trouves = niveau.filter((child) => estObjet(child) && child.slot === segment);
    if (trouves.length !== 1) return { erreur: trouves.length, segment };
    courant = trouves[0];
    niveau = Array.isArray(courant.children) ? courant.children : [];
  }
  return { slot: courant };
}

/** Signature d'une dépendance : le couple que deux contrats partagent. */
function signature(dependance) {
  return `${dependance?.component}\u0000${dependance?.figmaLayer}`;
}

/** Combien de fois chaque signature apparaît dans une liste de dépendances. */
function cardinalites(dependances) {
  const compte = new Map();
  for (const dependance of Array.isArray(dependances) ? dependances : []) {
    if (!estObjet(dependance)) continue;
    const cle = signature(dependance);
    compte.set(cle, (compte.get(cle) ?? 0) + 1);
  }
  return compte;
}

/**
 * Chaque clé d'`args` désigne-t-elle une prop que la dépendance publie ?
 *
 * `args` est une projection fermée de la surface publique : l'Exporter n'y laisse
 * entrer que ce que le modèle de propriétés a accepté. Une clé qui ne joint rien
 * n'est donc pas une tolérance, c'est la preuve que les deux contrats ne
 * décrivent plus le même composant.
 *
 * Le contrôle est une inclusion, jamais une couverture : `args` est publié comme
 * un sous-ensemble, et plusieurs types de props n'y entrent structurellement
 * jamais, un `slot`, dont le contenu libre n'est pas une valeur, et une prop
 * d'icône runtime, que les règles `@icons` fabriquent sans porteur Figma.
 */
function validerArgs(instance, dependance, ajouter, pose = "Le sample pose") {
  const surface = surfacePublique(dependance);
  const nom = instance.component;
  for (const [cle, valeur] of Object.entries(estObjet(instance.args) ? instance.args : {})) {
    const prop = surface.get(cle);
    if (!prop) {
      ajouter(
        `${pose} « ${cle} » sur la dépendance « ${nom} », dont le contrat ne publie `
          + `aucune prop ni axe d'états de ce nom. Réexportez les deux composants depuis `
          + `Figma ; si l'écart persiste, la propriété a été renommée d'un seul côté.`,
      );
      continue;
    }
    if (prop.type === "slot") {
      ajouter(
        `${pose} « ${cle} » sur la dépendance « ${nom} », dont la prop est un slot : `
          + `son contenu libre n'est pas une valeur qu'un développeur puisse reconstruire. `
          + `Réexportez les deux composants depuis Figma.`,
      );
      continue;
    }
    if (typeof valeur === "boolean" && prop.type !== "boolean") {
      ajouter(
        `${pose} le booléen « ${cle} » sur la dépendance « ${nom} », dont la prop est `
          + `de type « ${prop.type} ». Réexportez les deux composants depuis Figma.`,
      );
      continue;
    }
    if (typeof valeur === "string" && prop.type === "boolean") {
      ajouter(
        `${pose} le texte « ${cle} » sur la dépendance « ${nom} », dont la prop est `
          + `un booléen. Réexportez les deux composants depuis Figma.`,
      );
      continue;
    }
    if (
      typeof valeur === "string"
      && prop.type === "enum"
      && !(Array.isArray(prop.values) ? prop.values : []).includes(valeur)
    ) {
      const admises = (Array.isArray(prop.values) ? prop.values : [])
        .map((option) => `« ${option} »`).join(", ") || "aucune valeur";
      ajouter(
        `${pose} « ${cle} = ${valeur} » sur la dépendance « ${nom} », dont le contrat `
          + `n'admet que ${admises}. Réexportez les deux composants depuis Figma.`,
      );
    }
  }
}

/**
 * Les emplacements d'icône de la dépendance dans chaque vue que `args` permet : une `Map` par vue, du chemin de slot au nom de calque.
 *
 * Le calque du maître change avec le variant posé (« circle-info », « circle-check »), alors que `icons.<clé>.slot` reste le même : la vue de
 * référence ne répond que pour elle. Une vue place l'icône par son `slotPath`, ou par `icons.<clé>.slot` quand elle ne l'écrit pas. Une icône
 * qu'aucune vue ne situe garde `figmaName`, qui nommait le calque avant que F21 ne lui fasse nommer le glyphe affiché.
 */
function emplacementsDesIcones(dependance, args) {
  const icones = Object.entries(estObjet(dependance.icons) ? dependance.icons : {});
  const situees = new Set();
  const lire = (structure, posees) => {
    const places = new Map();
    for (const [cle, icone] of icones) {
      const chemin = Array.isArray(posees?.[cle]?.slotPath) ? posees[cle].slotPath : estTexte(icone?.slot) ? [icone.slot] : null;
      const slot = chemin ? slotAuChemin(structure, chemin) : undefined;
      if (!slot) continue;
      situees.add(cle);
      places.set(`slot:${chemin.join("/")}`, estTexte(slot.figmaLayer) ? slot.figmaLayer : slot.slot);
    }
    return places;
  };
  const variants = (Array.isArray(dependance.variants) ? dependance.variants : []).filter(estObjet).map((variant) => {
    const vue = vueExacteDuVariant(dependance, variant);
    const permis = Object.entries(estObjet(variant.values) ? variant.values : {})
      .every(([axe, valeur]) => args?.[axe] === undefined || String(args[axe]) === String(valeur));
    return { permis, places: vue?.structure ? lire(vue.structure, vue.icons) : null };
  }).filter(({ places }) => places);
  const reference = lire(projectionDeReference(dependance), undefined);
  const permises = variants.filter(({ permis }) => permis);
  const vues = (permises.length ? permises : variants).map(({ places }) => places);
  if (!vues.length) vues.push(reference);
  for (const [cle, icone] of icones) {
    if (!situees.has(cle) && estTexte(icone?.figmaName)) for (const places of vues) places.set(`icone:${cle}`, icone.figmaName);
  }
  return vues;
}

/**
 * Chaque `masterPath` joint-il exactement une icône de sa dépendance ?
 *
 * C'est le contrôle que seul un lecteur du graphe peut faire, et celui dont
 * l'absence a coûté le plus cher : `swaps` publie un chemin de calques du maître
 * de la dépendance, et le consommateur doit en joindre le dernier segment au
 * calque d'une icône du contrat de cette dépendance pour trouver la prop à
 * renseigner. Ce calque est celui du slot de l'icône dans la vue du variant posé,
 * non `figmaName` : celui-ci nomme le glyphe que l'icône affiche (F21). Les
 * définitions par glyphe d'un même calque partagent leur slot et comptent pour
 * une seule icône. Zéro ou plusieurs réponses rendent cette prop indécidable
 * sans casser la compilation.
 *
 * Ce que ce contrôle ne dit pas : quelle icône est la bonne.
 */
function validerRemplacements(instance, dependance, ajouter) {
  if (!Array.isArray(instance.swaps) || !instance.swaps.length) return;
  const vues = emplacementsDesIcones(dependance, estObjet(instance.args) ? instance.args : undefined);
  for (const swap of instance.swaps) {
    if (!estObjet(swap) || !Array.isArray(swap.masterPath)) continue;
    const calque = swap.masterPath[swap.masterPath.length - 1];
    if (typeof calque !== "string") continue;
    const jointes = Math.max(...vues.map((places) => [...places.values()].filter((nom) => nom === calque).length));
    if (jointes === 1) continue;
    const constat = jointes === 0
      ? "ne joint aucune icône de son contrat"
      : `joint ${jointes} icônes de son contrat`;
    ajouter(
      `Le remplacement « ${calque} » de la dépendance « ${instance.component} » `
        + `${constat}. Le designer doit faire correspondre ce nom de layer à une seule `
        + `icône de « ${instance.component} », puis réexporter les contrats concernés.`,
    );
  }
}

/**
 * Une dépendance imbriquée est-elle une dépendance de son propriétaire immédiat ?
 *
 * C'est la contrepartie contrôlable de la règle d'adressage : les `composes`
 * d'une `SampleInstance` se rapprochent des dépendances directes de son
 * propriétaire, dans l'ordre, par le couple `component` + `figmaLayer`. Si ce
 * couple n'existe pas chez le propriétaire, le lecteur n'a aucune position où
 * poser ce qu'il porte, et la seule issue serait la recherche globale par nom
 * que le protocole interdit.
 *
 * La cardinalité se compare au `composes` global de la dépendance : l'union
 * ordonnée à cardinalité maximale. On ne sait pas quel variant de la dépendance
 * le parent a instancié ; exiger moins serait faux, exiger un variant précis
 * serait invérifiable.
 */
function validerImbrications(instance, dependance, ajouter) {
  const declarees = cardinalites(dependance.composes);
  const observees = cardinalites(instance.composes);
  for (const [cle, observee] of observees) {
    const [composant, calque] = cle.split("\u0000");
    const declaree = declarees.get(cle) ?? 0;
    if (declaree === 0) {
      ajouter(
        `Le sample situe « ${composant} » sur le layer « ${calque} » à l'intérieur de la `
          + `dépendance « ${instance.component} », dont le contrat ne déclare aucune `
          + `dépendance de ce nom sur ce layer. Réexportez les deux composants depuis `
          + `Figma ; si l'écart persiste, ce layer porte dans la maquette un composant `
          + `que « ${instance.component} » ne contient pas.`,
      );
      continue;
    }
    if (observee > declaree) {
      ajouter(
        `Le sample situe ${observee} occurrences de « ${composant} » sur le layer `
          + `« ${calque} » à l'intérieur de la dépendance « ${instance.component} », qui `
          + `n'en déclare que ${declaree}. Réexportez les deux composants depuis Figma.`,
      );
    }
  }
}

/**
 * Les racines d'un échantillon se posent-elles sur les slots du variant ?
 *
 * Deux jointures, toutes deux internes au contrat. La séquence d'abord : les
 * racines suivent, dans l'ordre, les dépendances exactes du variant. On exige
 * une SOUS-SÉQUENCE, pas une égalité, une dépendance que l'arbre publié ne
 * situe pas est retirée de l'échantillon sous un simple avertissement de
 * l'Exporter, et transformer cette dégradation douce en erreur dure violerait la
 * seule promesse que `samples` ait jamais faite : ne jamais rien dégrader. Le
 * désordre et l'invention restent attrapés, l'omission est tolérée.
 *
 * Le `slotPath` ensuite : il doit désigner exactement un slot de la vue exacte,
 * et ce slot doit composer le même composant. C'est l'adresse par laquelle le
 * lecteur pose la dépendance ; deux réponses ou zéro ne lui en donnent aucune.
 */
function validerRacines(contrat, variant, cle, echantillon, ajouter) {
  const vue = vueExacteDuVariant(contrat, variant);
  const racines = Array.isArray(echantillon.composes) ? echantillon.composes : [];
  const exactes = compositionsExactesDuVariant(contrat, variant);

  let curseur = 0;
  for (const racine of racines) {
    if (!estObjet(racine)) continue;
    const cible = signature(racine);
    let position = curseur;
    while (position < exactes.length && signature(exactes[position]) !== cible) position += 1;
    if (position >= exactes.length) {
      ajouter(
        `Le sample « ${cle} » situe « ${racine.component} » sur le layer `
          + `« ${racine.figmaLayer} », que les dépendances exactes de ce variant ne `
          + `contiennent pas dans cet ordre. Réexportez ce composant depuis Figma.`,
      );
      continue;
    }
    curseur = position + 1;

    if (!Array.isArray(racine.slotPath)) continue;
    const resolution = slotDuChemin(vue?.structure?.children, racine.slotPath);
    if (resolution.erreur !== undefined) {
      const chemin = racine.slotPath.join(" / ");
      ajouter(
        `Le slotPath « ${chemin} » du sample « ${cle} » désigne `
          + `${resolution.erreur} slot(s) de la vue exacte au segment `
          + `« ${resolution.segment} », au lieu d'un seul. Réexportez ce composant `
          + `depuis Figma.`,
      );
      continue;
    }
    if (resolution.slot?.composes !== racine.component) {
      ajouter(
        `Le slotPath « ${racine.slotPath.join(" / ")} » du sample « ${cle} » `
          + `désigne un slot qui compose « ${resolution.slot?.composes ?? "rien"} », pas `
          + `« ${racine.component} ». Réexportez ce composant depuis Figma.`,
      );
    }
  }
}

/**
 * Chaque `text` se pose-t-il sur un slot que le variant publie ?
 *
 * C'est le canal qui porte le contenu réellement affiché, et le plus volumineux
 * d'un composé. Un chemin qui ne joint aucun slot rend ce contenu inatteignable
 * : le lecteur voit le texte, mais ne sait pas où l'écrire.
 */
function validerTextes(contrat, variant, cle, echantillon, ajouter) {
  const vue = vueExacteDuVariant(contrat, variant);
  for (const texte of Array.isArray(echantillon.text) ? echantillon.text : []) {
    if (!estObjet(texte) || !Array.isArray(texte.slotPath)) continue;
    const resolution = slotDuChemin(vue?.structure?.children, texte.slotPath);
    if (resolution.erreur === undefined) continue;
    ajouter(
      `Le slotPath « ${texte.slotPath.join(" / ")} » d'un texte du sample `
        + `« ${cle} » désigne ${resolution.erreur} slot(s) de la vue exacte au segment `
        + `« ${resolution.segment} », au lieu d'un seul. Réexportez ce composant depuis `
        + `Figma.`,
    );
  }
}

/** Deux adresses de slots sont-elles la même suite de segments ? */
function memeAdresse(a, b) {
  return Array.isArray(a) && Array.isArray(b) && JSON.stringify(a) === JSON.stringify(b);
}

/** Le propriétaire expose-t-il cette prop de la pièce posée à ce slot ? */
function exposeeAuSlot(proprietaire, slotPath, nom) {
  return Object.values(estObjet(proprietaire?.props) ? proprietaire.props : {}).some((prop) => (
    estObjet(prop)
    && estObjet(prop.source)
    && prop.source.component === undefined
    && prop.source.prop === nom
    && memeAdresse(prop.source.slotPath, slotPath)
  ));
}

/** Un `PieceSample` ne s'écrit que s'il change quelque chose (§2.10). */
function porteUnEcart(echantillon) {
  const plein = (valeur) => (Array.isArray(valeur) ? valeur.length > 0 : estObjet(valeur) && Object.keys(valeur).length > 0);
  return [echantillon.args, echantillon.text, echantillon.composes, echantillon.pieces].some(plein);
}

/**
 * Les écarts d'occurrence d'un échantillon visent-ils des renvois qui existent ?
 *
 * C'est le point 3 que la table de 1.11 donne au §2.10, que le §2.13 ne numérote
 * pas : un `PieceSample` est adressé par le `slotPath` d'un renvoi du variant qui
 * cite l'échantillon, une fois par renvoi, et ne dit que ce que l'occurrence
 * change. Un texte de propriété nomme une propriété `TEXT` que le propriétaire
 * n'expose pas à ce slot (celle qu'il expose se règle sur sa propre prop), et un
 * texte ou une dépendance s'adresse dans la vue exacte du renvoi.
 *
 * Un échantillon que plusieurs variants citent est jugé contre chacune : il ne
 * porte l'écart d'un slot que si chaque variant porte le renvoi de ce slot.
 *
 * `index` est celui que `validation-contrat.mjs` construit pour ses propres
 * points : `renvois` (porteur de renvoi, propriétaire, entrée et vue de chacun)
 * et `facade` (le contrat que lit une pièce). Rend les chemins refusés.
 */
export function cheminsRefusesDesEchantillonsDePieces(contrat, index) {
  const { renvois, facade } = index;
  const parRenvoi = new Map(renvois.map((entree) => [entree.renvoi, entree]));
  const refus = new Set();
  const refuser = (chemin) => refus.add(chemin);

  const juger = (ecarts, porteur, chemin) => {
    if (!Array.isArray(ecarts)) {
      refuser(chemin);
      return;
    }
    const adressees = [];
    for (const [rang, ecart] of ecarts.entries()) {
      const ici = `${chemin}[${rang}]`;
      if (!estObjet(ecart)) {
        refuser(ici);
        continue;
      }
      const renvoi = (Array.isArray(porteur.pieces) ? porteur.pieces : [])
        .find((candidat) => memeAdresse(candidat?.slotPath, ecart.slotPath));
      if (!renvoi || adressees.some((vue) => memeAdresse(vue, ecart.slotPath))) {
        refuser(`${ici}.slotPath`);
        continue;
      }
      adressees.push(ecart.slotPath);
      if (!porteUnEcart(ecart)) refuser(ici);

      const entree = parRenvoi.get(renvoi);
      const piece = entree?.cle ? facade(entree.cle) : undefined;
      const racine = entree?.vue?.structure?.children;
      if (ecart.args !== undefined && !estObjet(ecart.args)) refuser(`${ici}.args`);
      for (const [nom, valeur] of Object.entries(estObjet(ecart.args) ? ecart.args : {})) {
        const prop = piece?.props?.[nom];
        const admise = typeof valeur === "string"
          && prop?.type === "string"
          && !exposeeAuSlot(entree.proprietaire, ecart.slotPath, nom);
        if (piece && !admise) refuser(`${ici}.args.${nom}`);
      }
      if (ecart.text !== undefined && !Array.isArray(ecart.text)) refuser(`${ici}.text`);
      for (const [position, texte] of (Array.isArray(ecart.text) ? ecart.text : []).entries()) {
        const ceTexte = `${ici}.text[${position}]`;
        if (!estObjet(texte)) {
          refuser(ceTexte);
          continue;
        }
        if (typeof texte.value !== "string") refuser(`${ceTexte}.value`);
        if (!Array.isArray(texte.slotPath)) refuser(`${ceTexte}.slotPath`);
        else if (entree?.vue && slotDuChemin(racine, texte.slotPath).erreur !== undefined) {
          refuser(`${ceTexte}.slotPath`);
        }
      }
      if (ecart.composes !== undefined && !Array.isArray(ecart.composes)) refuser(`${ici}.composes`);
      for (const [position, dependance] of (Array.isArray(ecart.composes) ? ecart.composes : []).entries()) {
        const cetteDependance = `${ici}.composes[${position}]`;
        if (!estObjet(dependance)) refuser(cetteDependance);
        else if (!Array.isArray(dependance.slotPath)) refuser(`${cetteDependance}.slotPath`);
        else if (entree?.vue) {
          // Le slot doit exister et composer la dépendance que l'écart règle, comme pour un échantillon de l'hôte.
          const { slot, erreur } = slotDuChemin(racine, dependance.slotPath);
          if (erreur !== undefined || slot?.composes !== dependance.component) refuser(`${cetteDependance}.slotPath`);
        }
      }
      if (ecart.pieces !== undefined) juger(ecart.pieces, renvoi, `${ici}.pieces`);
    }
  };

  const echantillons = estObjet(contrat?.samples) ? contrat.samples : {};
  const porteurs = [
    ...(Array.isArray(contrat?.variants) ? contrat.variants : []),
    ...Object.values(estObjet(contrat?.pieces) ? contrat.pieces : {})
      .flatMap((entree) => (Array.isArray(entree?.variants) ? entree.variants : [])),
  ];
  for (const variant of porteurs) {
    const cle = estObjet(variant) ? variant.sample : undefined;
    const pieces = estObjet(echantillons[cle]) ? echantillons[cle].pieces : undefined;
    if (pieces !== undefined) juger(pieces, variant, `samples.${cle}.pieces`);
  }
  return [...refus];
}

/**
 * Joint toutes les adresses des échantillons, à toute profondeur.
 *
 * `parNom` vient du graphe : un composant absent ou ambigu y est déjà signalé, et
 * en reparler ici doublerait le message sans rien apprendre. `ajouter` est celui
 * du graphe aussi, qui dédoublonne par contrat : un même échantillon partagé par
 * plusieurs variants ne produit donc qu'un constat.
 */
export function validerAdressesDEchantillons(documents, parNom, ajouter) {
  validerLesReglagesDesDefauts(documents, parNom, ajouter);
  // Le parcours tient sa pile lui-même, dans l'ordre de la récursion d'origine :
  // un échantillon imbriqué 10 000 fois épuisait la pile de Node, et le contrôle
  // levait au lieu de conclure.
  const visiter = (racine, chemin) => {
    const noter = (message) => ajouter(chemin, message);
    const pile = [racine];
    while (pile.length > 0) {
      const instance = pile.pop();
      if (!estObjet(instance)) continue;
      const cibles = parNom.get(instance.component) ?? [];
      const dependance = cibles.length === 1 ? cibles[0].contrat : null;

      if (dependance) {
        validerArgs(instance, dependance, noter);
        validerRemplacements(instance, dependance, noter);
        validerImbrications(instance, dependance, noter);
      }

      const enfants = Array.isArray(instance.composes) ? instance.composes : [];
      for (let index = enfants.length - 1; index >= 0; index -= 1) pile.push(enfants[index]);
    }
  };

  for (const { chemin, contrat } of documents) {
    const avecPieces = versionAuMoins(contrat, 15, 0);
    const echantillons = estObjet(contrat?.samples) ? contrat.samples : {};
    const pile = Object.values(echantillons).reverse();
    while (pile.length > 0) {
      const echantillon = pile.pop();
      if (!estObjet(echantillon)) continue;
      for (const instance of Array.isArray(echantillon.composes) ? echantillon.composes : []) {
        visiter(instance, chemin);
      }
      if (avecPieces && Array.isArray(echantillon.pieces)) pile.push(...[...echantillon.pieces].reverse());
    }

    // Une paire vue + échantillon vaut pour tous les variants qui la partagent :
    // quatre-vingt-dix variants au rendu identique ne doivent pas produire
    // quatre-vingt-dix fois le même constat.
    const proprietaires = [contrat, ...Object.keys(avecPieces && estObjet(contrat?.pieces) ? contrat.pieces : {})
      .map((cle) => contratDeLaPiece(contrat, cle))];
    for (const proprietaire of proprietaires) {
      const paires = new Set();
      for (const variant of Array.isArray(proprietaire?.variants) ? proprietaire.variants : []) {
        const cle = variant?.sample;
        const echantillon = echantillons[cle];
        if (!estObjet(echantillon)) continue;
        const paire = `${variant?.view}\u0000${cle}`;
        if (paires.has(paire)) continue;
        paires.add(paire);
        const noter = (message) => ajouter(chemin, message);
        validerRacines(proprietaire, variant, cle, echantillon, noter);
        validerTextes(proprietaire, variant, cle, echantillon, noter);
      }
    }
  }
}

/**
 * Chaque clé du réglage par défaut d'un échange désigne-t-elle une prop que la dépendance publie ? (15.2)
 *
 * `defaultArgs` a la forme d'`args` et se juge de même : la dépendance est celle que `default` nomme, et un contrat absent ou
 * ambigu dans le graphe laisse le réglage sans jugement, comme pour un échantillon. L'hôte et chaque pièce portent leurs propres props.
 */
function validerLesReglagesDesDefauts(documents, parNom, ajouter) {
  for (const { chemin, contrat } of documents) {
    const proprietaires = [
      ["", contrat],
      ...Object.keys(versionAuMoins(contrat, 15, 0) && estObjet(contrat?.pieces) ? contrat.pieces : {})
        .map((cle) => [`pieces.${cle}.`, contratDeLaPiece(contrat, cle)]),
    ];
    for (const [prefixe, proprietaire] of proprietaires) {
      for (const [nom, prop] of Object.entries(estObjet(proprietaire?.props) ? proprietaire.props : {})) {
        if (!estObjet(prop) || prop.type !== "instance-swap" || !estObjet(prop.defaultArgs) || !estTexte(prop.default)) continue;
        const cibles = parNom.get(prop.default) ?? [];
        if (cibles.length !== 1) continue;
        validerArgs(
          { component: prop.default, args: prop.defaultArgs },
          cibles[0].contrat,
          (message) => ajouter(chemin, message),
          `Le réglage par défaut de « ${prefixe}props.${nom} » pose`,
        );
      }
    }
  }
}
