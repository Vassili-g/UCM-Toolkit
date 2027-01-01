/**
 * `ucm tokens references` remplace les références par les noms de `nomsCssDesTokens`.
 * Dans le code, chaque chaîne entière `"{chemin}"` devient `"var(--nom)"`.
 * Dans les valeurs des feuilles `.css`, `.scss` et `.less`, `{chemin}` devient `var(--nom)`.
 * Une référence entière entre guillemets y perd ses guillemets.
 * Dans le code, le repli d'une variable se remplace aussi : `"var(--ucm-icon-color, {chemin})"`.
 *
 * Dans le code, seule une chaîne dont tout le contenu est une référence se remplace. Une
 * référence absente de `tokens.json`, prise dans une chaîne plus longue ou un
 * gabarit, vers un token sans propriété CSS à son nom (un style de texte), ou passée en argument d'un appel reste en place et se nomme : le
 * code que la commande ne sait pas réécrire sans deviner revient au développeur.
 * Codes : 0 rien à signaler, 1 un cas laissé ou, avec `--verifier`, une
 * référence restante, 2 invocation ou configuration fautive.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, relative, resolve } from "node:path";

import { NOM_CONFIGURATION, isTokenReference, referencesDansUnTexte } from "@ucm-kit/core/format";
import { cheminDeReference, indexerTokensDtcg, libelleNombre, lireConfiguration, lireJsonDuDepot, nomsCssDesTokens } from "@ucm-kit/core/lecteurs";

import { catalogueDesAides } from "./aides.mjs";
import { conventionsLesPlusProches, lireConventions } from "./conventions.mjs";
import { declareSonNom, memeFichier, phrasesDesNomsRefuses, refusDuFormatDeTokens, remplacer } from "./tokens-css.mjs";

export const USAGE_REFERENCES = "ucm tokens references [--verifier] <fichiers…>";

const SECTION_DU_REPOSITORY = "resolution-token";

/** `var(--nom, {chemin})`, l'écriture que l'aide `icone-composant` demande à une dépendance. */
const REPLI_D_UNE_VARIABLE = /^(var\(--[\w-]+,\s*)(\{[^{}]+\})\)$/;

const remplacees = (nombre) => `${libelleNombre(nombre, "référence")} ${nombre === 1 ? "remplacée" : "remplacées"}`;

/** Lit les arguments de la commande, sans lever. */
export function lireArgumentsReferences(arguments_) {
  const options = { verifier: false, fichiers: [] };
  for (const argument of arguments_) {
    if (argument === "--verifier") options.verifier = true;
    else if (argument.startsWith("--")) return { erreur: `Argument inconnu : ${argument}` };
    else options.fichiers.push(argument);
  }
  if (options.fichiers.length === 0) return { erreur: "ucm tokens references attend au moins un fichier." };
  return { options };
}

const OUVRANTES = { ")": "(", "]": "[", "}": "{" };

/** Les mots du langage qu'une parenthèse suit sans être un appel. */
const MOTS_SANS_APPEL = new Set([
  "if", "for", "while", "switch", "catch", "with", "return", "typeof", "void", "delete", "await", "yield", "in", "of", "instanceof",
  "case", "do", "else", "throw", "default", "extends", "new", "as", "function",
]);

/** Vrai quand la parenthèse ouverte après `avant` porte les arguments d'un appel : un nom, un appel, un accès ou un type générique la précède. */
function ouvreUnAppel(avant) {
  if (/(?:\)|\]|\?\.|[^=\s]>)$/.test(avant)) return true;
  const nom = /([\w$\u00C0-\uFFFF]+)$/.exec(avant)?.[1];
  if (nom === undefined) return false;
  return !(MOTS_SANS_APPEL.has(nom) && !/\.\s*[\w$]+$/.test(avant)) && !/\bfunction\s*\*?\s*[\w$]+$/.test(avant);
}

/**
 * La position qui suit l'expression régulière ouverte à `debut`, ou -1 quand ce `/` est une division ou une balise. Une expression
 * régulière ne suit jamais une valeur (`a / b`, `f() / 2`), et elle se ferme sur sa ligne. `<` et `>` hors d'une flèche ouvrent du JSX.
 */
function finDeLExpressionReguliere(texte, debut) {
  const avant = texte.slice(Math.max(0, debut - 200), debut).trimEnd();
  const mot = /(?<!\.\s*)(?<![\w$\u00C0-\uFFFF])([\w$\u00C0-\uFFFF]+)$/.exec(avant)?.[1];
  if (mot !== undefined ? !MOTS_SANS_APPEL.has(mot) : /[)\]}"'`<\w$\u00C0-\uFFFF]$|(?<!=)>$/.test(avant)) return -1;
  let classe = false;
  for (let i = debut + 1; i < texte.length && texte[i] !== "\n"; i += 1) {
    if (texte[i] === "\\") i += 1;
    else if (texte[i] === "[") classe = true;
    else if (texte[i] === "]") classe = false;
    else if (texte[i] === "/" && !classe) return i + 1;
  }
  return -1;
}

/**
 * Les chaînes littérales d'un texte de code, commentaires et expressions régulières exclus. Un guillemet
 * non fermé sur sa ligne n'ouvre rien : une apostrophe de texte ne masque pas la suite du fichier.
 * `argument` : la chaîne est un argument direct d'un appel, à n'importe quel rang ; une valeur d'objet ou de liste, un attribut JSX et le
 * corps d'une flèche n'en sont pas un.
 */
function litteraux(texte) {
  const trouves = [];
  /** Les parenthèses, crochets et accolades ouverts ; une parenthèse dit si elle porte les arguments d'un appel. */
  const ouvertes = [];
  const argument = (debut) => ouvertes.at(-1)?.appel === true && !ouvertes.at(-1).fleche && !/[\w$-]=$/.test(texte.slice(Math.max(0, debut - 2), debut));
  let i = 0;
  while (i < texte.length) {
    const c = texte[i];
    if (c === "/" && texte[i + 1] === "/") {
      const fin = texte.indexOf("\n", i);
      i = fin === -1 ? texte.length : fin;
    } else if (c === "/" && texte[i + 1] === "*") {
      const fin = texte.indexOf("*/", i + 2);
      i = fin === -1 ? texte.length : fin + 2;
    } else if (c === "/") {
      const fin = finDeLExpressionReguliere(texte, i);
      i = fin === -1 ? i + 1 : fin;
    } else if (c === "\"" || c === "'") {
      let j = i + 1;
      while (j < texte.length && texte[j] !== c && texte[j] !== "\n") j += texte[j] === "\\" ? 2 : 1;
      if (texte[j] === c) {
        trouves.push({ debut: i, fin: j, guillemet: c, argument: argument(i) });
        i = j + 1;
      } else {
        i += 1;
      }
    } else if (c === "`") {
      let j = i + 1;
      let profondeur = 0;
      while (j < texte.length && !(texte[j] === "`" && profondeur === 0)) {
        if (texte[j] === "\\") {
          j += 2;
          continue;
        }
        if (texte[j] === "{" && texte[j - 1] === "$") profondeur += 1;
        else if (texte[j] === "}" && profondeur > 0) profondeur -= 1;
        j += 1;
      }
      trouves.push({ debut: i, fin: Math.min(j, texte.length), guillemet: "`" });
      i = j + 1;
    } else {
      if (c === "(") ouvertes.push({ signe: c, appel: ouvreUnAppel(texte.slice(Math.max(0, i - 200), i).trimEnd()) });
      else if (c === "[" || c === "{") ouvertes.push({ signe: c });
      // Dans un appel, le corps d'une flèche va de `=>` à la virgule suivante ou à la fin de l'appel.
      else if (c === "=" && texte[i + 1] === ">" && ouvertes.at(-1)?.appel) ouvertes.at(-1).fleche = true;
      else if (c === "," && ouvertes.at(-1)?.fleche) ouvertes.at(-1).fleche = false;
      else if (c in OUVRANTES) {
        // Un signe fermant sans ouvrant (texte JSX, expression régulière) ne ferme rien.
        const rang = ouvertes.findLastIndex(({ signe }) => signe === OUVRANTES[c]);
        if (rang !== -1) ouvertes.length = rang;
      }
      i += 1;
    }
  }
  return trouves;
}

/** Rend la ligne d'une position du texte, par recherche dans les sauts de ligne relevés une fois. */
function lecteurDeLignes(texte) {
  const sauts = [];
  for (let saut = texte.indexOf("\n"); saut !== -1; saut = texte.indexOf("\n", saut + 1)) sauts.push(saut);
  return (position) => {
    let bas = 0;
    let haut = sauts.length;
    while (bas < haut) {
      const milieu = (bas + haut) >> 1;
      if (sauts[milieu] < position) bas = milieu + 1;
      else haut = milieu;
    }
    return bas + 1;
  };
}

/** Le nom d'une variable `.scss` ou `.less` juste avant son `:`, à la racine, dans un bloc ou en argument nommé. */
const VARIABLE_DE_FEUILLE = /(?:^|[;{}(,\s/])[$@][\w-]+\s*$/;

/** L'adresse d'une `url()` sans guillemets, depuis sa parenthèse : elle peut contenir `//` et `/*`, qui n'y ouvrent aucun commentaire. */
const ADRESSE_NUE = /\(\s*[^\s"'()]*/y;

/** Les références hors commentaires. Celle qui n'est pas dans la valeur d'une déclaration porte `horsValeur`. */
function referencesDeFeuille(texte, scssOuLess) {
  const references = new Map([...texte.matchAll(referencesDansUnTexte())].map((match) => [match.index, match[0]]));
  const trouvees = [];
  let profondeur = 0;
  let parentheses = 0;
  let valeur = false;
  /** Le rang de la parenthèse qui contient un argument nommé : sa valeur finit avec elle. */
  let argumentDans = 0;
  let finDeLAdresse = 0;
  let i = 0;
  while (i < texte.length) {
    const c = texte[i];
    const dansUneAdresse = i < finDeLAdresse;
    if (!dansUneAdresse && c === "/" && texte[i + 1] === "*") {
      const fin = texte.indexOf("*/", i + 2);
      i = fin === -1 ? texte.length : fin + 2;
      continue;
    }
    if (!dansUneAdresse && scssOuLess && c === "/" && texte[i + 1] === "/") {
      const fin = texte.indexOf("\n", i);
      i = fin === -1 ? texte.length : fin;
      continue;
    }
    if (c === '"' || c === "'") {
      const debut = i;
      i += 1;
      while (i < texte.length && texte[i] !== c) i += texte[i] === "\\" ? 2 : 1;
      if (texte[i] === c) trouvees.push({ debut, fin: i, guillemet: c, horsValeur: !valeur });
    } else if (references.has(i) && (valeur || !"#@".includes(texte[i - 1] ?? " "))) {
      const reference = references.get(i);
      trouvees.push({ debut: i, fin: i + reference.length - 1, guillemet: "", horsValeur: !valeur });
      i += reference.length;
      continue;
    } else if (c === "(") {
      parentheses += 1;
      if (/(?<![\w-])url$/i.test(texte.slice(Math.max(0, i - 4), i))) {
        ADRESSE_NUE.lastIndex = i;
        finDeLAdresse = i + ADRESSE_NUE.exec(texte)[0].length;
      }
    } else if (c === ")") {
      if (argumentDans > 0 && parentheses === argumentDans) {
        valeur = false;
        argumentDans = 0;
      }
      parentheses = Math.max(0, parentheses - 1);
    } else if (scssOuLess && c === ":" && !valeur && VARIABLE_DE_FEUILLE.test(texte.slice(Math.max(0, i - 200), i))) {
      valeur = true;
      argumentDans = parentheses;
    } else if (parentheses === 0) {
      if (c === "{") {
        profondeur += 1;
        valeur = false;
      } else if (c === "}") {
        profondeur = Math.max(0, profondeur - 1);
        valeur = false;
      } else if (c === ";") {
        valeur = false;
      } else if (c === ":" && profondeur > 0) {
        valeur = true;
      }
    }
    i += 1;
  }
  return trouvees;
}

/** Le nom CSS de chaque chemin, lu dans la table que le kit donne. */
function nomsParChemin(parNom) {
  const parChemin = new Map();
  for (const [nom, chemins] of parNom) for (const chemin of chemins) parChemin.set(chemin, nom);
  return parChemin;
}

/** Le texte réécrit d'un fichier, ses références remplacées et ses cas laissés, chacun avec sa ligne. */
function traiter(texte, index, noms, extension) {
  let sortie = "";
  let curseur = 0;
  const remplacees = [];
  const laissees = [];
  const ligneDe = lecteurDeLignes(texte);
  const feuille = [".css", ".scss", ".less"].includes(extension);
  const candidats = feuille ? referencesDeFeuille(texte, extension !== ".css") : litteraux(texte);
  for (const { debut, fin, guillemet, argument, horsValeur } of candidats) {
    const chaine = texte.slice(debut + guillemet.length, fin + 1 - guillemet.length);
    const repli = guillemet === "`" ? null : REPLI_D_UNE_VARIABLE.exec(chaine);
    const contenu = repli ? repli[2] : chaine;
    const ligne = ligneDe(debut);
    if (horsValeur) {
      // Hors d'une valeur, une accolade peut ouvrir un bloc : seul un chemin de tokens.json y est une référence.
      for (const [reference] of contenu.matchAll(referencesDansUnTexte())) {
        if (index.has(cheminDeReference(reference))) laissees.push({ ligne, reference, raison: "hors de la valeur d'une déclaration" });
      }
    } else if (guillemet === "`") {
      for (const [reference] of contenu.matchAll(referencesDansUnTexte())) {
        laissees.push({ ligne, reference, raison: "dans un gabarit" });
      }
    } else if (isTokenReference(contenu)) {
      const chemin = cheminDeReference(contenu);
      if (argument) {
        laissees.push({ ligne, reference: contenu, raison: "passée en argument d'un appel" });
      } else if (!index.has(chemin)) {
        laissees.push({ ligne, reference: contenu, raison: "absente de tokens.json" });
      } else if (!declareSonNom(chemin, index)) {
        laissees.push({ ligne, reference: contenu, raison: index.get(chemin).$type === "typography"
          ? "sans propriété CSS à ce nom : citez un champ du style, comme sa taille"
          : "la feuille de tokens n'écrit aucune propriété pour ce style" });
      } else {
        const delimiteur = feuille ? "" : guillemet;
        const valeur = repli ? `${repli[1]}var(${noms.get(chemin)}))` : `var(${noms.get(chemin)})`;
        sortie += `${texte.slice(curseur, debut)}${delimiteur}${valeur}${delimiteur}`;
        curseur = fin + 1;
        remplacees.push({ ligne, reference: contenu });
      }
    } else {
      for (const [reference] of contenu.matchAll(referencesDansUnTexte())) {
        laissees.push({ ligne, reference, raison: "dans une chaîne plus longue" });
      }
    }
  }
  return { texte: sortie + texte.slice(curseur), remplacees, laissees };
}

/** Pour chaque fichier, son fichier de conventions s'il répond `## resolution-token`, sinon `null`. */
function conventionsQuiRepondent(racine, fichiers) {
  const aides = catalogueDesAides();
  return fichiers.map((fichier) => {
    const chemin = conventionsLesPlusProches(resolve(fichier, ".."), racine);
    return chemin !== null && lireConventions(readFileSync(chemin, "utf8"), aides).sections.has(SECTION_DU_REPOSITORY) ? chemin : null;
  });
}

/** La commande `ucm tokens references`, et son code de sortie. */
export function tokensReferences(arguments_, {
  racine = process.cwd(),
  ecrire = console.log,
  alerter = console.error,
  ecrireFichier = writeFileSync,
} = {}) {
  const { options, erreur } = lireArgumentsReferences(arguments_);
  if (erreur) {
    alerter(`${erreur}\n\n${USAGE_REFERENCES}`);
    return 2;
  }
  const { configuration, erreur: erreurConfiguration } = lireConfiguration(racine);
  if (erreurConfiguration) {
    alerter(erreurConfiguration);
    return 2;
  }

  const fichiers = options.fichiers.map((fichier) => resolve(racine, fichier));
  const rangAbsent = fichiers.findIndex((fichier) => !existsSync(fichier));
  if (rangAbsent !== -1) {
    alerter(`${options.fichiers[rangAbsent]} est introuvable.`);
    return 2;
  }
  // `src/*` désigne aussi les sous-dossiers : le lot se refuse avant la première écriture, jamais au milieu.
  const rangDossier = fichiers.findIndex((fichier) => !statSync(fichier).isFile());
  if (rangDossier !== -1) {
    alerter(`${options.fichiers[rangDossier]} n'est pas un fichier. Rien n'est écrit : passez seulement des fichiers, par exemple \`src/**/*.css\`.`);
    return 2;
  }

  // Le fichier de tokens garde ses alias DTCG : le réécrire en `var(--…)` le ferait refuser par `ucm tokens css`.
  const luesParLaCommande = [resolve(racine, configuration.tokens), resolve(racine, NOM_CONFIGURATION)];
  const rangLu = fichiers.findIndex((fichier) => luesParLaCommande.some((lu) => memeFichier(fichier, lu)) || fichier.toLowerCase().endsWith(".contract.json"));
  if (rangLu !== -1) {
    alerter(`${options.fichiers[rangLu]} est un fichier que la commande lit. Rien n'est écrit : passez seulement des fichiers de code.`);
    return 2;
  }

  // Les conventions d'un sous-dossier ne valent que pour ses fichiers : les autres fichiers du lot se vérifient.
  const conventionsParFichier = conventionsQuiRepondent(racine, fichiers);
  for (const conventions of new Set(conventionsParFichier.filter((chemin) => chemin !== null))) {
    const message = `${relative(racine, conventions)} porte une section « ## ${SECTION_DU_REPOSITORY} » : ce repository garde sa propre écriture.`;
    if (options.verifier) {
      if (conventionsParFichier.every((chemin) => chemin !== null)) {
        ecrire(`${message} Rien à vérifier.`);
        return 0;
      }
      const gardes = options.fichiers.filter((_, rang) => conventionsParFichier[rang] === conventions);
      ecrire(`${message} Non vérifié : ${gardes.join(", ")}.`);
      continue;
    }
    alerter(`${message} Rien n'est écrit.`);
    return 2;
  }

  const source = resolve(racine, configuration.tokens);
  if (!existsSync(source)) {
    alerter(`${configuration.tokens} est introuvable : exportez les tokens depuis Figma, ou corrigez le chemin tokens de ucm.config.json.`);
    return 2;
  }
  let document;
  try {
    document = lireJsonDuDepot(source);
  } catch {
    alerter(`${configuration.tokens} est illisible : ce n'est pas du JSON valide.`);
    return 2;
  }
  const refusDuFormat = refusDuFormatDeTokens(document, configuration.tokens);
  if (refusDuFormat !== null) {
    alerter(refusDuFormat);
    return 2;
  }
  const index = indexerTokensDtcg(document);
  // Les refus de `ucm tokens css` : une référence ne pointe jamais vers une propriété que la feuille refuse.
  const refusDesNoms = phrasesDesNomsRefuses(index.keys());
  if (refusDesNoms.length > 0) {
    alerter([
      `${configuration.tokens} donne un nom CSS que « ucm tokens css » refuse. Rien n'est écrit :`,
      ...refusDesNoms.map((phrase) => `  ${phrase}`),
    ].join("\n"));
    return 2;
  }
  const noms = nomsParChemin(nomsCssDesTokens(index));

  let aSignaler = 0;
  let remplaceesAuTotal = 0;
  // Tout le lot se lit avant la première écriture : un fichier illisible ne laisse aucun fichier réécrit.
  const lus = [];
  for (const [rang, fichier] of fichiers.entries()) {
    if (conventionsParFichier[rang] !== null) continue;
    try {
      lus.push({ fichier, nom: options.fichiers[rang], original: readFileSync(fichier, "utf8") });
    } catch {
      alerter(`${options.fichiers[rang]} est illisible. Rien n'est écrit.`);
      return 2;
    }
  }
  for (const { fichier, nom, original } of lus) {
    const resultat = traiter(original, index, noms, extname(fichier));
    for (const { ligne, reference, raison } of resultat.laissees) alerter(`${nom}:${ligne} : ${reference} reste en place, ${raison}.`);
    aSignaler += resultat.laissees.length;
    if (options.verifier) {
      for (const { ligne, reference } of resultat.remplacees) alerter(`${nom}:${ligne} : ${reference} reste à remplacer.`);
      aSignaler += resultat.remplacees.length;
    } else if (resultat.texte !== original) {
      const echec = remplacer(fichier, resultat.texte, ecrireFichier);
      if (echec) {
        alerter(`${nom} n'a pas pu être écrit (${echec.code ?? echec.message}) : le fichier d'origine reste en place.`);
        return 2;
      }
      remplaceesAuTotal += resultat.remplacees.length;
      ecrire(`${nom} : ${remplacees(resultat.remplacees.length)}.`);
    }
  }

  if (aSignaler > 0) return 1;
  ecrire(remplaceesAuTotal === 0 ? "Aucune référence à remplacer." : `${remplacees(remplaceesAuTotal)}.`);
  return 0;
}
