/**
 * Mesure la parité entre un contrat UCM et une implémentation TypeScript.
 *
 * Le vérificateur de types résout les membres hérités et les alias d'import.
 * L'adaptateur ne compare que ce que le contrat gouverne : les props qu'il
 * déclare, les BOOLEAN réellement lues et les dépendances composées rendues.
 * Un axe à plusieurs valeurs sans défaut exige une prop obligatoire.
 *
 * Un composant est une fonction ou une classe. Une classe lit ses props par
 * `this.props` et par le paramètre de son constructeur.
 *
 * Les pièces internes se lisent dans le même programme : `<Pièce>Props` se
 * compare quand une interface ou un alias de ce nom existe dans les fichiers du
 * programme, exportée ou non. Sans cette interface, la pièce se juge par
 * l'hôte : ses props exposées se comparent dans `<Hôte>Props`, et ses autres
 * props sont fixées par les renvois. Une pièce
 * du contrat (`pieces` de `lireApiPublique`) ne compte jamais comme une
 * dépendance : elle se déplie par sa déclaration, que le vérificateur résout à
 * travers les imports et les ré-exports. Une déclaration introuvable ou hors du
 * programme rend la pièce non comparée, avec ses dépendances.
 */
import { existsSync } from "node:fs";
import { basename, extname, join } from "node:path";

import { codeIdentifier } from "@ucm-kit/core/format";
import { composesDesPieces, dependancesAttendues } from "@ucm-kit/core/lecteurs";
import ts from "typescript";

import { lecteurDuCode } from "./usages.mjs";
import { axeSansDefaut } from "./types-variants.mjs";

/**
 * Nom de l'interface qui porte l'API publique du composant : `<identifiant>Props`.
 * Sans identifiant, c'est le nom de base du fichier. Un motif tel que
 * `{dir}/{id}/index.tsx` appelle le fichier `index` : l'identifiant du contrat
 * est alors le seul nom du composant.
 */
export function nomInterfaceAttendue(fichierComposant, identifiant = basename(fichierComposant, extname(fichierComposant))) {
  return `${identifiant}Props`;
}

/** Nom textuel d'une clé de binding, quand elle est statiquement connaissable. */
function nomDeBinding(noeud) {
  return ts.isIdentifier(noeud) || ts.isStringLiteral(noeud) || ts.isNumericLiteral(noeud)
    ? noeud.text
    : null;
}

/**
 * Fonction ou classe portée par une expression, à travers les emballages usuels.
 * Avec un vérificateur, un identifiant se résout vers la fonction du même fichier qu'il désigne
 * (`forwardRef(ButtonImpl)`, `export default ButtonImpl`) ; `vus` coupe un cycle d'alias.
 */
function fonctionEmballee(noeud, verificateur, vus = new Set()) {
  if (!noeud) return null;
  if (ts.isArrowFunction(noeud) || ts.isFunctionExpression(noeud) || ts.isClassExpression(noeud)) return noeud;
  if (ts.isIdentifier(noeud) && verificateur) {
    const symbole = verificateur.getSymbolAtLocation(noeud);
    if (!symbole || vus.has(symbole)) return null;
    vus.add(symbole);
    for (const declaration of symbole.declarations ?? []) {
      if (estDeclarationDeComposant(declaration)) return declaration;
      if (ts.isVariableDeclaration(declaration)) {
        const fonction = fonctionEmballee(declaration.initializer, verificateur, vus);
        if (fonction) return fonction;
      }
    }
    return null;
  }
  if (!ts.isCallExpression(noeud)) return null;
  for (const argument of noeud.arguments) {
    const fonction = fonctionEmballee(argument, verificateur, vus);
    if (fonction) return fonction;
  }
  return null;
}

/** Une fonction ou une classe déclarée. */
const estDeclarationDeComposant = (noeud) => ts.isFunctionDeclaration(noeud) || ts.isClassDeclaration(noeud);

/** Ce qu'un composant exécute : le corps d'une fonction, chaque membre d'une classe. */
const corpsDuComposant = (composant) => (composant && ts.isClassLike(composant) ? composant : composant?.body);

/** Recherche la fonction ou la classe qui porte le même nom que le fichier, ou l'export par défaut. */
function trouverFonctionComposant(source, nomComposant, verificateur) {
  let nommee = null;
  let parDefaut = null;

  ts.forEachChild(source, (noeud) => {
    if (estDeclarationDeComposant(noeud) && noeud.name?.text === nomComposant) {
      nommee = noeud;
      return;
    }
    // `export default function (…)` n'est pas une affectation d'export : c'est
    // une déclaration, anonyme ou nommée autrement que le fichier.
    if (
      estDeclarationDeComposant(noeud)
      && noeud.modifiers?.some((modificateur) => modificateur.kind === ts.SyntaxKind.DefaultKeyword)
    ) {
      parDefaut = noeud;
      return;
    }
    if (ts.isExportAssignment(noeud) && !noeud.isExportEquals) {
      parDefaut = fonctionEmballee(noeud.expression, verificateur);
      return;
    }
    if (!ts.isVariableStatement(noeud)) return;
    for (const declaration of noeud.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === nomComposant) {
        nommee = fonctionEmballee(declaration.initializer, verificateur) ?? nommee;
      }
    }
  });

  return nommee ?? parDefaut;
}

/** Vrai si un symbole local est réellement lu dans le corps du composant. */
function symboleLuDans(noeud, symbole, verificateur) {
  let lu = false;
  const visiter = (enfant) => {
    if (lu) return;
    // Le nom d'une décomposition déclare le symbole, il ne le lit pas.
    if (ts.isIdentifier(enfant) && !(ts.isBindingElement(enfant.parent) && enfant.parent.name === enfant)) {
      const symboleValeur = ts.isShorthandPropertyAssignment(enfant.parent)
        ? verificateur.getShorthandAssignmentValueSymbol(enfant.parent)
        : verificateur.getSymbolAtLocation(enfant);
      if (symboleValeur === symbole) {
        lu = true;
        return;
      }
    }
    ts.forEachChild(enfant, visiter);
  };
  visiter(noeud);
  return lu;
}

/** Le paramètre qui porte les props : celui de la fonction, ou celui du constructeur de la classe. */
function parametreDesProps(composant) {
  if (!ts.isClassLike(composant)) return composant.parameters[0];
  return composant.members.find((membre) => ts.isConstructorDeclaration(membre) && membre.body)?.parameters[0];
}

/** Vrai pour `this.props`. */
const estThisProps = (expression) => ts.isPropertyAccessExpression(expression)
  && expression.expression.kind === ts.SyntaxKind.ThisKeyword
  && expression.name.text === "props";

/** Relève les props effectivement consommées par la fonction ou la classe du composant. */
function propsConsommees(fonction, nomsProps, verificateur) {
  const consommees = new Set();
  const corps = corpsDuComposant(fonction);
  if (!corps) return consommees;
  const parametre = parametreDesProps(fonction);
  const enClasse = ts.isClassLike(fonction);
  if (!parametre && !enClasse) return consommees;

  // Une prop décomposée compte si la variable locale est lue.
  // Le reste d'une décomposition (`...rest`) n'est pas lu en bloc : ses lectures `rest.label` ou `const { label } = rest` comptent.
  const restes = new Set();
  const releverLaDecomposition = (motif) => {
    for (const element of motif.elements) {
      if (element.dotDotDotToken && ts.isIdentifier(element.name)) {
        const reste = verificateur.getSymbolAtLocation(element.name);
        if (reste) restes.add(reste);
        continue;
      }
      if (element.dotDotDotToken || !ts.isIdentifier(element.name)) continue;
      const nom = nomDeBinding(element.propertyName ?? element.name);
      const symbole = verificateur.getSymbolAtLocation(element.name);
      if (nom && symbole && symboleLuDans(corps, symbole, verificateur)) consommees.add(nom);
    }
  };

  if (parametre && ts.isObjectBindingPattern(parametre.name)) {
    releverLaDecomposition(parametre.name);
    if (!enClasse && restes.size === 0) return consommees;
  }

  const symboleParametre = parametre && ts.isIdentifier(parametre.name)
    ? verificateur.getSymbolAtLocation(parametre.name)
    : undefined;
  if (!symboleParametre && !enClasse && restes.size === 0) return consommees;

  const estLeParametre = (expression) => (
    (enClasse && estThisProps(expression))
    || (ts.isIdentifier(expression) && nomsDesProps.has(verificateur.getSymbolAtLocation(expression)))
  );
  const estLeReste = (expression) => ts.isIdentifier(expression) && restes.has(verificateur.getSymbolAtLocation(expression));
  const estUneSourceDeProps = (expression) => estLeParametre(expression) || estLeReste(expression);
  // Une constante locale peut reprendre les props entières : `const p = this.props`.
  const nomsDesProps = new Set(symboleParametre ? [symboleParametre] : []);
  const visiter = (noeud) => {
    if (ts.isVariableDeclaration(noeud) && ts.isIdentifier(noeud.name) && noeud.initializer && estLeParametre(noeud.initializer)) {
      nomsDesProps.add(verificateur.getSymbolAtLocation(noeud.name));
    } else if (ts.isPropertyAccessExpression(noeud) && estUneSourceDeProps(noeud.expression)) {
      consommees.add(noeud.name.text);
    } else if (
      ts.isElementAccessExpression(noeud)
      && estUneSourceDeProps(noeud.expression)
      && noeud.argumentExpression
      && ts.isStringLiteral(noeud.argumentExpression)
    ) {
      consommees.add(noeud.argumentExpression.text);
    } else if (
      (ts.isJsxSpreadAttribute(noeud) || ts.isSpreadAssignment(noeud))
      && estLeParametre(noeud.expression)
    ) {
      for (const nom of nomsProps) consommees.add(nom);
    } else if (
      (ts.isCallExpression(noeud) || ts.isNewExpression(noeud))
      && noeud.expression.kind !== ts.SyntaxKind.SuperKeyword
      && (noeud.arguments ?? []).some(estLeParametre)
    ) {
      // Des props passées entières à une fonction ou un hook : l'adaptateur ne
      // suit pas cet usage, il ne peut donc accuser aucune prop d'être sans effet.
      // `super(props)` est obligatoire dans une classe et n'en lit aucune.
      for (const nom of nomsProps) consommees.add(nom);
    } else if (
      ts.isVariableDeclaration(noeud)
      && ts.isObjectBindingPattern(noeud.name)
      && noeud.initializer
      && estUneSourceDeProps(noeud.initializer)
    ) {
      releverLaDecomposition(noeud.name);
    }
    ts.forEachChild(noeud, visiter);
  };
  visiter(corps);
  return consommees;
}

/** Vrai si une instruction quitte toujours la fonction : ce qui la suit ne se rend pas avec elle. */
function quitteLaFonction(instruction) {
  if (ts.isReturnStatement(instruction) || ts.isThrowStatement(instruction)) return true;
  if (ts.isBlock(instruction)) return instruction.statements.some(quitteLaFonction);
  if (ts.isIfStatement(instruction)) {
    return Boolean(instruction.elseStatement) && quitteLaFonction(instruction.thenStatement) && quitteLaFonction(instruction.elseStatement);
  }
  return false;
}

/** Additionne des occurrences rendues ensemble. */
function additionnerRendus(...releves) {
  const somme = new Map();
  for (const releve of releves) {
    for (const [nom, occurrences] of releve) {
      somme.set(nom, (somme.get(nom) ?? 0) + occurrences);
    }
  }
  return somme;
}

/** Garde, composant par composant, la cardinalité maximale de vues alternatives. */
function maximumRendus(...releves) {
  const maximum = new Map();
  for (const releve of releves) {
    for (const [nom, occurrences] of releve) {
      maximum.set(nom, Math.max(maximum.get(nom) ?? 0, occurrences));
    }
  }
  return maximum;
}

/** Fonction ou classe portée par le symbole d'une balise locale. */
function fonctionLocale(symbole, verificateur) {
  for (const declaration of symbole?.declarations ?? []) {
    if (estDeclarationDeComposant(declaration)) return declaration;
    if (ts.isVariableDeclaration(declaration)) {
      const fonction = fonctionEmballee(declaration.initializer, verificateur);
      if (fonction) return fonction;
    }
  }
  return null;
}

/**
 * La forme qu'une occurrence prend pour être comptée, dite au développeur par
 * le message de cardinalité. Elle décrit `composantsRendus` : le kit
 * l'affiche, il ne la recopie pas.
 */
export const FORME_DU_COMPTAGE = "une occurrence par balise JSX du composant importé, écrite dans le composant ou dans une fonction locale du même fichier";

/** Vrai pour `<Controls.Button>` quand `Controls` vient d'un `import * as Controls` : le membre est un composant importé, comme `<Button>`. */
function estMembreDUnEspaceImporte(balise, verificateur) {
  if (!ts.isPropertyAccessExpression(balise) || !ts.isIdentifier(balise.expression)) return false;
  return Boolean(verificateur.getSymbolAtLocation(balise.expression)?.declarations?.some(ts.isNamespaceImport));
}

/**
 * Relève les composants rendus par une fonction et ses vues locales.
 *
 * Les frères s'additionnent. Les branches alternatives gardent leur maximum,
 * comme le `composes` global du contrat. Une vue locale est dépliée jusqu'aux
 * composants importés et n'est jamais prise pour une dépendance contractuelle.
 */
function composantsRendus(fonction, verificateur, nomsDePieces = new Set(), piecesIntrouvables = new Set(), sourcesDesPieces = new Map()) {
  const enCours = new Set();
  // Une fonction locale écrite dans le corps et posée comme balise se compte par sa balise, pas aussi par son écriture.
  let balisesPosees = null;
  const estPoseeCommeBalise = (symbole) => {
    if (!symbole) return false;
    if (balisesPosees === null) {
      balisesPosees = new Set();
      const lire = (noeud) => {
        const nom = ts.isJsxSelfClosingElement(noeud) || ts.isJsxOpeningElement(noeud) ? noeud.tagName : null;
        if (nom && ts.isIdentifier(nom)) balisesPosees.add(verificateur.getSymbolAtLocation(nom));
        ts.forEachChild(noeud, lire);
      };
      lire(fonction.getSourceFile());
    }
    return balisesPosees.has(symbole);
  };
  // Le nom d'un export par défaut est celui de sa déclaration : `getName()` rend alors « default ».
  const nomDeLaCible = (cible, repli) => {
    const nom = cible.getName();
    if (nom !== "default") return nom;
    const declaration = cible.declarations?.[0]?.name;
    return declaration && ts.isIdentifier(declaration) ? declaration.text : repli;
  };

  const releverFonction = (fonctionLue) => {
    const corps = corpsDuComposant(fonctionLue);
    if (!corps || enCours.has(fonctionLue)) return new Map();
    enCours.add(fonctionLue);
    const rendus = releverNoeud(corps);
    enCours.delete(fonctionLue);
    return rendus;
  };

  const releverBalise = (baliseLue) => {
    const membreImporte = estMembreDUnEspaceImporte(baliseLue, verificateur);
    const balise = membreImporte ? baliseLue.name : baliseLue;
    // Même règle que TypeScript : une balise est intrinsèque si elle commence par a-z ou contient un tiret.
    if (!ts.isIdentifier(balise) || (!membreImporte && /^[a-z]/.test(balise.text)) || balise.text.includes("-")) return new Map();
    const symbole = verificateur.getSymbolAtLocation(balise);
    const alias = Boolean(symbole && symbole.flags & ts.SymbolFlags.Alias);
    const cible = alias ? verificateur.getAliasedSymbol(symbole) : symbole;
    const nomDeLaPiece = [alias ? nomDeLaCible(cible, balise.text) : balise.text, balise.text]
      .find((nom) => nomsDePieces.has(nom));
    if (nomDeLaPiece) {
      const fonctionDeLaPiece = fonctionLocale(cible, verificateur);
      if (corpsDuComposant(fonctionDeLaPiece)) {
        sourcesDesPieces.set(nomDeLaPiece, fonctionDeLaPiece.getSourceFile());
        return releverFonction(fonctionDeLaPiece);
      }
      piecesIntrouvables.add(nomDeLaPiece);
      return new Map();
    }
    const locale = symbole && !alias && !membreImporte
      ? fonctionLocale(symbole, verificateur)
      : null;
    if (locale) return releverFonction(locale);

    let nom = balise.text;
    if (alias) nom = nomDeLaCible(cible, nom);
    return new Map([[nom, 1]]);
  };

  /**
   * Les rendus d'une suite d'instructions. Les branches d'un `if` et les cas d'un `switch` s'excluent, et une branche qui
   * quitte la fonction exclut aussi la suite : `if (a) return <X />; return <Y />;` se compte comme `a ? <X /> : <Y />`.
   */
  function releverLaSuite(instructions) {
    if (instructions.length === 0) return new Map();
    const [premiere, ...reste] = instructions;
    if (ts.isIfStatement(premiere)) {
      const suite = releverLaSuite(reste);
      const branche = (instruction) => {
        if (!instruction) return suite;
        const rendus = releverLaSuite([instruction]);
        return quitteLaFonction(instruction) ? rendus : additionnerRendus(rendus, suite);
      };
      return additionnerRendus(
        releverNoeud(premiere.expression),
        maximumRendus(branche(premiere.thenStatement), branche(premiere.elseStatement)),
      );
    }
    if (ts.isSwitchStatement(premiere)) {
      const suite = releverLaSuite(reste);
      const { clauses } = premiere.caseBlock;
      // Un cas court jusqu'à son `break`, sa sortie de la fonction ou la fin du bloc.
      const chemins = clauses.map((_, rang) => {
        const executees = [];
        for (const instruction of clauses.slice(rang).flatMap((clause) => [...clause.statements])) {
          if (ts.isBreakStatement(instruction)) break;
          executees.push(instruction);
          if (quitteLaFonction(instruction)) return releverLaSuite(executees);
        }
        return additionnerRendus(releverLaSuite(executees), suite);
      });
      if (!clauses.some(ts.isDefaultClause)) chemins.push(suite);
      return additionnerRendus(releverNoeud(premiere.expression), maximumRendus(...chemins));
    }
    if (ts.isBlock(premiere)) {
      const rendus = releverLaSuite([...premiere.statements]);
      return quitteLaFonction(premiere) ? rendus : additionnerRendus(rendus, releverLaSuite(reste));
    }
    // Rien ne s'exécute après la sortie ; une fonction déclarée plus bas reste écrite dans le composant.
    const suivantes = quitteLaFonction(premiere) ? reste.filter(ts.isFunctionDeclaration) : reste;
    return additionnerRendus(releverNoeud(premiere), releverLaSuite(suivantes));
  }

  function releverNoeud(noeud) {
    if (ts.isFunctionDeclaration(noeud) && noeud.name && estPoseeCommeBalise(verificateur.getSymbolAtLocation(noeud.name))) return new Map();
    if (
      ts.isVariableDeclaration(noeud)
      && ts.isIdentifier(noeud.name)
      && fonctionEmballee(noeud.initializer)
      && estPoseeCommeBalise(verificateur.getSymbolAtLocation(noeud.name))
    ) return new Map();
    if (ts.isBlock(noeud)) return releverLaSuite([...noeud.statements]);
    if (ts.isIfStatement(noeud) || ts.isSwitchStatement(noeud)) return releverLaSuite([noeud]);
    if (ts.isConditionalExpression(noeud)) {
      return maximumRendus(releverNoeud(noeud.whenTrue), releverNoeud(noeud.whenFalse));
    }
    if (
      ts.isBinaryExpression(noeud)
      && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken]
        .includes(noeud.operatorToken.kind)
    ) {
      return releverNoeud(noeud.right);
    }
    // Une balise écrite dans un attribut (`icon={<Icon />}`) est écrite dans le composant.
    if (ts.isJsxSelfClosingElement(noeud)) {
      return additionnerRendus(releverBalise(noeud.tagName), releverNoeud(noeud.attributes));
    }
    if (ts.isJsxElement(noeud)) {
      return additionnerRendus(
        releverBalise(noeud.openingElement.tagName),
        releverNoeud(noeud.openingElement.attributes),
        ...noeud.children.map(releverNoeud),
      );
    }

    const enfants = [];
    // `forEachChild` s'arrête si le callback rend une valeur truthy. La forme
    // en bloc est donc nécessaire : `enfants.push(...)` rendrait sa longueur
    // et couperait le parcours au premier enfant.
    ts.forEachChild(noeud, (enfant) => {
      enfants.push(releverNoeud(enfant));
    });
    return additionnerRendus(...enfants);
  }

  return releverFonction(fonction);
}

/** Lit le `tsconfig.json` racine, précondition explicite de l'adaptateur. */
function optionsTypeScript(racine) {
  const chemin = join(racine, "tsconfig.json");
  if (!existsSync(chemin)) {
    throw new Error(`L'adaptateur TypeScript exige un tsconfig.json à la racine du repository : ${chemin}`);
  }
  const config = ts.readConfigFile(chemin, ts.sys.readFile);
  if (config.error) {
    const message = ts.flattenDiagnosticMessageText(config.error.messageText, "\n");
    throw new Error(`Le tsconfig.json du repository est illisible : ${message}`);
  }
  const analysee = ts.parseJsonConfigFileContent(config.config, ts.sys, racine);
  if (analysee.errors.length > 0) {
    const message = analysee.errors
      .map((erreur) => ts.flattenDiagnosticMessageText(erreur.messageText, "\n"))
      .join("\n");
    throw new Error(`Le tsconfig.json du repository est invalide : ${message}`);
  }
  return analysee.options;
}

/**
 * Famille d'un membre de type, assez grossière pour juger la compatibilité avec
 * un contrat. `indeterminee` couvre ce que le vérificateur ne sait pas
 * résoudre (`any` d'un alias ou d'un import introuvable, paramètre de type) :
 * ce n'est ni une compatibilité ni une contradiction.
 */
function familleDeType(item) {
  const { flags } = item;
  if (flags & (ts.TypeFlags.String | ts.TypeFlags.StringLiteral | ts.TypeFlags.TemplateLiteral | ts.TypeFlags.StringMapping)) {
    return "texte";
  }
  if (flags & (ts.TypeFlags.Number | ts.TypeFlags.NumberLiteral | ts.TypeFlags.BigInt | ts.TypeFlags.BigIntLiteral)) {
    return "nombre";
  }
  if (flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) return "booleen";
  if (flags & ts.TypeFlags.Null) return "nulle";
  if (flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never | ts.TypeFlags.Instantiable)) {
    return "indeterminee";
  }
  return "autre";
}

/** La valeur d'un littéral de texte, de nombre ou de booléen, écrite comme le contrat l'écrit ; `null` pour tout autre type. */
function valeurLitterale(item, verificateur) {
  if (item.isStringLiteral() || item.isNumberLiteral()) return String(item.value);
  return item.flags & ts.TypeFlags.BooleanLiteral ? verificateur.typeToString(item) : null;
}

/**
 * Vrai pour un type qui accepte `true` et `false`, et au plus des mots en plus : une case à cocher se déclare
 * `boolean | "indeterminate"`. Un littéral booléen seul passe aussi.
 */
function estTypeBooleen(significatifs) {
  const booleens = significatifs.filter(({ flags }) => flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral));
  if (booleens.length === 0) return false;
  if (booleens.length === significatifs.length) return true;
  const complet = booleens.length === 2 || booleens.some(({ flags }) => flags & ts.TypeFlags.Boolean);
  return complet && significatifs.every((item) => booleens.includes(item) || item.isStringLiteral());
}

/**
 * Les membres d'un type de props, avec leurs types et leur caractère facultatif. `getPropertiesOfType` rend seulement les
 * membres communs aux branches d'une union : une prop de quelques branches s'ajoute, facultative, avec le type de chacune.
 */
function membresDuType(type, noeud, verificateur) {
  const typeDe = (membre) => verificateur.getTypeOfSymbolAtLocation(membre, membre.valueDeclaration ?? noeud);
  const membres = new Map(verificateur.getPropertiesOfType(type).map((membre) => [
    membre.getName(), { types: [typeDe(membre)], facultative: Boolean(membre.flags & ts.SymbolFlags.Optional) },
  ]));
  const communs = new Set(membres.keys());
  for (const branche of type.isUnion() ? type.types : []) {
    for (const membre of verificateur.getPropertiesOfType(branche)) {
      const nom = membre.getName();
      if (communs.has(nom)) continue;
      const typeDuMembre = typeDe(membre);
      const deja = membres.get(nom);
      if (!deja) membres.set(nom, { types: [typeDuMembre], facultative: true });
      else if (!deja.types.includes(typeDuMembre)) deja.types.push(typeDuMembre);
    }
  }
  return membres;
}

/** Vrai pour une interface ou un alias de type : ce qui peut déclarer une `<Nom>Props`. */
function estDeclarationDeProps(noeud) {
  return ts.isInterfaceDeclaration(noeud) || ts.isTypeAliasDeclaration(noeud);
}

/**
 * Relève les membres d'une interface de props : type, valeurs littérales,
 * familles et usage dans `fonction`. Pour une pièce (`usageInconnuSansFonction`),
 * une fonction absente rend l'usage inconnu, donc « utilisée » : le code que
 * l'adaptateur ne retrouve pas ne peut pas accuser une prop de n'avoir aucun
 * effet. L'hôte, lui, est jugé par `fonctionTrouvee`.
 */
function relevePropsDeLInterface(noeud, fonction, verificateur, usageInconnuSansFonction = false) {
  const type = verificateur.getTypeAtLocation(noeud.name);
  const membres = membresDuType(type, noeud, verificateur);
  const consommees = propsConsommees(fonction, [...membres.keys()], verificateur);
  const inconnu = usageInconnuSansFonction && !fonction;
  return Object.fromEntries(Array.from(membres, ([nom, { types, facultative }]) => {
    // Un paramètre de type (`T extends string`) vaut sa contrainte : c'est elle que l'appelant doit tenir.
    const resolus = types.flatMap((item) => (item.isUnion() ? item.types : [item]))
      .map((item) => (item.flags & ts.TypeFlags.Instantiable ? verificateur.getBaseConstraintOfType(item) ?? item : item));
    const significatifs = [...new Set(resolus.flatMap((item) => (item.isUnion() ? item.types : [item])))]
      .filter((item) => !(item.flags & ts.TypeFlags.Undefined));
    const litteraux = significatifs.filter((item) => !(item.flags & ts.TypeFlags.Null)).map((item) => valeurLitterale(item, verificateur));
    // Le texte écrit dans le source ne dit rien d'un alias : `Ton | undefined`
    // masque autant une union complète qu'une union amputée. La résolution,
    // elle, rend les littéraux même dérivés d'un `as const`, et ne rend rien
    // d'un type élargi, donc silence plutôt que faux positif.
    const valeurs = litteraux.length > 0 && !litteraux.includes(null) ? litteraux : null;
    return [nom, {
      facultative,
      type: estTypeBooleen(significatifs) ? "boolean" : "autre",
      typescript: [...new Set(types.map((item) => verificateur.typeToString(item)))].join(" | "),
      valeurs,
      familles: significatifs.length > 0
        ? [...new Set(significatifs.map(familleDeType))].sort()
        : ["indeterminee"],
      utilisee: inconnu || consommees.has(nom),
    }];
  }));
}

/**
 * Les `<Nom>Props` du programme, hors celle de l'hôte, par nom d'interface :
 * le fichier de l'hôte d'abord, puis les fichiers du projet qu'il importe. Le
 * premier nom rencontré l'emporte. La fonction d'une pièce porte le nom de
 * l'interface sans son suffixe, dans le fichier qui déclare l'interface.
 */
function interfacesDeProps(sourceHote, nomHote, declarations, sourcesDesPieces = new Map()) {
  const interfaces = {};
  const hote = declarations.filter(({ source }) => source === sourceHote);
  for (const { source, nom, relever } of [...hote, ...declarations]) {
    // Une déclaration de l'hôte passe deux fois : la seconde trouve son nom déjà pris.
    if (nom === nomHote || nom in interfaces || (source !== sourceHote && horsDuProjet(source))) continue;
    interfaces[nom] = relever();
  }
  // Une pièce rendue se compare à l'interface du module qui porte sa fonction, jamais à celle d'un homonyme d'un autre module.
  for (const [piece, sourceDeLaPiece] of sourcesDesPieces) {
    const nom = `${piece}Props`;
    const declaration = declarations.find((candidate) => candidate.source === sourceDeLaPiece && candidate.nom === nom);
    if (declaration) interfaces[nom] = declaration.relever();
    else delete interfaces[nom];
  }
  return interfaces;
}

const horsDuProjet = (source) => source.isDeclarationFile || /[\\/]node_modules[\\/]/.test(source.fileName);

/** Les `<Nom>Props` des fichiers du projet et des hôtes. `relever` lit chaque interface une fois, quel que soit le nombre d'hôtes. */
function declarationsDeProps(programme, verificateur, hotes) {
  const declarations = [];
  for (const source of programme.getSourceFiles()) {
    if (horsDuProjet(source) && !hotes.has(source)) continue;
    ts.forEachChild(source, (noeud) => {
      if (!estDeclarationDeProps(noeud) || !noeud.name.text.endsWith("Props")) return;
      const nom = noeud.name.text;
      let releve = null;
      const relever = () => {
        if (releve === null) {
          mesuresDeLecture.interfaces += 1;
          const fonction = trouverFonctionComposant(source, nom.slice(0, -"Props".length), verificateur);
          releve = { props: relevePropsDeLInterface(noeud, fonction, verificateur, true), fonctionTrouvee: Boolean(fonction) };
        }
        return releve;
      };
      declarations.push({ source, nom, relever });
    });
  }
  return declarations;
}

/**
 * Nombre de programmes TypeScript créés et de `<Nom>Props` relevées par ce
 * module. Un test de lot les lit pour prouver qu'un appel de `lireApiPublique`
 * crée un seul programme et relève chaque interface une fois ; la porte publique
 * ne les expose pas.
 */
export const mesuresDeLecture = { programmes: 0, interfaces: 0 };

/**
 * Relève en un seul programme les API publiques des fichiers qui existent.
 * `identifiants` donne l'identifiant du contrat de chaque fichier ; un fichier
 * qu'il ne nomme pas prend son nom de base. `pieces` donne les identifiants des
 * pièces que le contrat de chaque fichier déclare.
 */
export function lireApiPublique(fichiers, racine, identifiants = new Map(), pieces = new Map()) {
  const api = new Map();
  const existants = fichiers.filter((fichier) => existsSync(fichier));
  if (existants.length === 0) return api;

  mesuresDeLecture.programmes += 1;
  const programme = ts.createProgram(existants, optionsTypeScript(racine));
  const verificateur = programme.getTypeChecker();
  const declarations = declarationsDeProps(programme, verificateur, new Set(existants.map((fichier) => programme.getSourceFile(fichier))));

  for (const fichier of existants) {
    const source = programme.getSourceFile(fichier);
    if (!source) continue;
    const nomComposant = identifiants.get(fichier) ?? basename(fichier, extname(fichier));
    const attendue = nomInterfaceAttendue(fichier, nomComposant);
    const fonction = trouverFonctionComposant(source, nomComposant, verificateur);
    let props = null;

    ts.forEachChild(source, (noeud) => {
      if (!estDeclarationDeProps(noeud) || noeud.name.text !== attendue) return;
      props = relevePropsDeLInterface(noeud, fonction, verificateur);
    });

    const piecesIntrouvables = new Set();
    const sourcesDesPieces = new Map();
    const composants = composantsRendus(fonction, verificateur, new Set(pieces.get(fichier) ?? []), piecesIntrouvables, sourcesDesPieces);
    api.set(fichier, {
      props,
      fonctionTrouvee: Boolean(fonction),
      composants,
      piecesIntrouvables: [...piecesIntrouvables].sort(),
      // Lu seulement quand un contrat déclare une pièce : chaque `relever` garde
      // son relevé, donc une lecture répétée ne relit aucune interface.
      get interfaces() { return interfacesDeProps(source, attendue, declarations, sourcesDesPieces); },
    });
  }

  return api;
}

/**
 * Juge le type d'une prop contre le type du contrat : `incorrect`,
 * `non-analyse` (le vérificateur n'a pas su résoudre le type), ou `null`
 * quand le type est compatible ou que le contrat ne gouverne pas ce type.
 *
 * Un type plus large mais compatible est accepté : `string` ou une union qui
 * contient une chaîne couvre un enum, comme une union plus large que ses
 * valeurs (voir `valeursNonImplementees`). Des nombres couvrent un enum de
 * nombres, et `boolean` un enum dont chaque valeur est `true` ou `false`.
 *
 * Un texte se refuse seulement quand aucune branche ne le porte et que toutes
 * sont des nombres ou des booléens : un élément React ou un objet de traduction
 * peut porter ce texte.
 */
function verdictDeType(propDuContrat, prop) {
  const typeContrat = propDuContrat?.type;
  if (typeContrat === "boolean") {
    if (prop.type === "boolean") return null;
    return Array.isArray(prop.familles) && prop.familles.every((famille) => famille === "indeterminee")
      ? "non-analyse"
      : "incorrect";
  }
  // Un relevé sans familles vient d'un lecteur qui ne les mesure pas : taire.
  if (!["enum", "string"].includes(typeContrat) || !Array.isArray(prop.familles)) return null;
  if (prop.familles.includes("texte")) return null;
  if (prop.familles.includes("indeterminee")) return "non-analyse";
  if (typeContrat === "string") return prop.familles.every((famille) => FAMILLES_SANS_TEXTE.has(famille)) ? "incorrect" : null;
  const attendues = Array.isArray(propDuContrat.values) ? propDuContrat.values : [];
  if (attendues.length === 0) return "incorrect";
  const couvertes = (valeur) => (prop.familles.includes("nombre") && estNombreEcrit(valeur))
    || (prop.familles.includes("booleen") && ["true", "false"].includes(valeur));
  return attendues.every(couvertes) ? null : "incorrect";
}

const FAMILLES_SANS_TEXTE = new Set(["nombre", "booleen", "nulle"]);
const estNombreEcrit = (valeur) => valeur !== "" && String(Number(valeur)) === valeur;

/**
 * Compare les props qu'un contrat déclare à celles d'une interface relevée.
 * `prefixe` nomme les props d'une pièce (`Segment.selected`) pour que l'écart
 * dise de quelle pièce il parle.
 */
function comparerLesProps(proprietes, props, prefixe = "") {
  const declarees = Object.entries(proprietes ?? {});
  const manquantes = declarees
    .filter(([, prop]) => prop?.type !== "enum" || prop.values?.length !== 1)
    .map(([nom]) => nom)
    .filter((nom) => !Object.hasOwn(props, nom))
    .sort()
    .map((nom) => `${prefixe}${nom}`);
  const verdictsDeType = declarees.flatMap(([nom, prop]) => {
    if (!Object.hasOwn(props, nom)) return [];
    const verdict = verdictDeType(prop, props[nom]);
    return verdict ? [{ verdict, prop: `${prefixe}${nom}`, attendu: prop.type, recu: props[nom].typescript }] : [];
  });
  const parProp = (gauche, droite) => gauche.prop.localeCompare(droite.prop);
  const typesIncorrects = verdictsDeType
    .filter(({ verdict }) => verdict === "incorrect")
    .map(({ prop, attendu, recu }) => ({ prop, attendu, recu }))
    .sort(parProp);
  const typesNonAnalyses = verdictsDeType
    .filter(({ verdict }) => verdict === "non-analyse")
    .map(({ prop, attendu, recu }) => ({ prop, attendu, recu }))
    .sort(parProp);
  const booleensNonUtilises = declarees
    .filter(([nom, prop]) => (
      Object.hasOwn(props, nom)
      && prop?.type === "boolean"
      && props[nom].type === "boolean"
      && props[nom].utilisee !== true
    ))
    .map(([nom]) => `${prefixe}${nom}`)
    .sort();
  const enums = declarees.filter(([nom, prop]) => (
    Object.hasOwn(props, nom) && prop?.type === "enum" && Array.isArray(prop.values)
  ));
  const facultativesSansDefaut = enums
    .filter(([nom, prop]) => axeSansDefaut(prop) && props[nom].facultative === true)
    .map(([nom]) => `${prefixe}${nom}`)
    .sort();
  // Une union plus large que le contrat ne se rapporte pas : accepter plus ne
  // contredit rien, et le dire ferait du contrat un plafond. Un type incorrect
  // se dit une fois, sans la liste de ses valeurs.
  const valeursNonImplementees = enums
    .filter(([nom, prop]) => Array.isArray(props[nom].valeurs) && verdictDeType(prop, props[nom]) === null)
    .map(([nom, prop]) => ({
      prop: `${prefixe}${nom}`,
      valeurs: prop.values.filter((valeur) => !props[nom].valeurs.includes(valeur)),
    }))
    .filter(({ valeurs }) => valeurs.length > 0)
    .sort(parProp);
  // Le même signal que `booleensNonUtilises`, sur le même relevé : le taire ici
  // quand on le dit là serait une incohérence, pas une décision.
  const enumsSansEffet = enums
    .filter(([nom, prop]) => prop.values.length > 1 && props[nom].utilisee !== true)
    .map(([nom, prop]) => ({ prop: `${prefixe}${nom}`, valeurs: [...prop.values] }))
    .sort(parProp);
  return { manquantes, typesIncorrects, typesNonAnalyses, valeursNonImplementees, booleensNonUtilises, enumsSansEffet, facultativesSansDefaut };
}

/** Compare le contrat au relevé TypeScript, sans rendre le diagnostic. */
export function ecartsDeParite(contrat, releve, nomInterface, options = {}) {
  const vide = {
    implementationAbsente: false,
    implementationNonLue: null,
    interfaceAbsente: null,
    fonctionAbsente: null,
    manquantes: [],
    typesIncorrects: [],
    typesNonAnalyses: [],
    valeursNonImplementees: [],
    booleensNonUtilises: [],
    enumsSansEffet: [],
    facultativesSansDefaut: [],
    compositionsIncorrectes: [],
  };
  if (!releve) {
    return options.presente
      ? { ...vide, implementationNonLue: options.chemin ?? nomInterface }
      : { ...vide, implementationAbsente: true };
  }

  const { props, composants = new Map(), fonctionTrouvee = true } = releve;
  if (props === null) return { ...vide, interfaceAbsente: nomInterface };
  if (!fonctionTrouvee) return { ...vide, fonctionAbsente: contrat?.name ?? nomInterface };

  const introuvables = new Set(releve.piecesIntrouvables ?? []);
  // Une pièce introuvable cache ses dépendances : elles ne se comparent pas,
  // ni manquantes ni en trop.
  const cachees = introuvables.size > 0
    ? new Set(composesDesPieces(contrat).map(({ component }) => component))
    : new Set();
  const attendues = dependancesAttendues(contrat);
  const compositionsIncorrectes = Array.from(attendues, ([component, attendu]) => ({
    component,
    attendu,
    rendu: composants.get(codeIdentifier(component)) ?? 0,
  }))
    .filter(({ component, attendu, rendu }) => rendu !== attendu && !cachees.has(component))
    .sort((gauche, droite) => gauche.component.localeCompare(droite.component));

  const comparaison = comparerLesProps(contrat?.props, props);
  const pieces = Object.entries(contrat?.pieces ?? {});
  const piecesNonComparees = [];
  for (const [cle, entree] of pieces) {
    const interfacePiece = releve.interfaces?.[`${cle}Props`];
    if (introuvables.has(cle)) {
      piecesNonComparees.push(cle);
      continue;
    }
    if (!interfacePiece) continue;
    const piece = comparerLesProps(entree?.props, interfacePiece.props, `${cle}.`);
    for (const genre of Object.keys(piece)) comparaison[genre].push(...piece[genre]);
  }

  return {
    ...vide,
    ...comparaison,
    compositionsIncorrectes,
    // Seulement avec un écart de cardinalité : un relevé conforme garde sa forme.
    ...(compositionsIncorrectes.length > 0 ? { formeDuComptage: FORME_DU_COMPTAGE } : {}),
    // Présent seulement avec des pièces : un contrat 14.0 garde sa forme.
    ...(pieces.length > 0 ? { piecesNonComparees } : {}),
  };
}

/** Surface que `@ucm-kit/core/lecteurs` attend d'un adaptateur. */
export const adaptateurTypeScript = Object.freeze({
  lireApiPublique,
  nomInterfaceAttendue,
  ecartsDeParite,
  lecteurDuCode,
});
