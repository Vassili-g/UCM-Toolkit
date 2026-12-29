import { codeIdentifier } from "@ucm-kit/core/format";

/** Vrai d'une prop enum non vide à valeurs textuelles : elle seule donne une union. */
export function donneUneUnion(prop) {
  return prop?.type === "enum"
    && Array.isArray(prop.values)
    && prop.values.length > 0
    && prop.values.every((valeur) => typeof valeur === "string");
}

/** Un axe à plusieurs valeurs sans défaut impose un choix à l'écran. */
export function axeSansDefaut(prop) {
  return prop?.type === "enum" && Array.isArray(prop.values) && prop.values.length > 1 && prop.default === undefined;
}

/** Produit le type discriminé des combinaisons d'enums réellement exportées. */
export function typeVariantesExactes(composant, nomsEnums, variants) {
  const combinaisons = [];
  const vues = new Set();
  for (const variant of Array.isArray(variants) ? variants : []) {
    const valeurs = Object.fromEntries(
      nomsEnums
        .filter((nom) => Object.hasOwn(variant?.values ?? {}, nom))
        .map((nom) => [nom, variant.values[nom]]),
    );
    if (Object.keys(valeurs).length !== nomsEnums.length) continue;
    const signature = JSON.stringify(valeurs);
    if (vues.has(signature)) continue;
    vues.add(signature);
    combinaisons.push(valeurs);
  }
  if (combinaisons.length === 0) return null;

  const membres = combinaisons.map((valeurs) => {
    const proprietes = Object.entries(valeurs)
      .map(([nom, valeur]) => `${JSON.stringify(nom)}: ${JSON.stringify(valeur)}`)
      .join("; ");
    return `  | { ${proprietes} }`;
  });
  return `/** Combinaisons de props réellement présentes dans Figma. */\n`
    + `export type ${composant}VariantProps =\n${membres.join("\n")};`;
}

/** Les enums d'API ne sont pas tous des axes : un wrapper peut en ajouter. */
export function nomsEnumsDeVariantes(nomsEnums, axes) {
  const axesPublies = new Set(Array.isArray(axes) ? axes : []);
  return nomsEnums.filter((nom) => axesPublies.has(nom));
}

/** Premier nom libre : le nom donné, sinon le plus petit suffixe entier à partir de 2. Le nom choisi entre dans `pris`. */
export function nomLibre(nom, pris) {
  let candidat = nom;
  for (let rang = 2; pris.has(candidat); rang += 1) candidat = `${nom}${rang}`;
  pris.add(candidat);
  return candidat;
}

/**
 * Type TypeScript d'une prop publique. Une prop dont le contrat ne dit pas le type de valeur (`slot`, `instance-swap`) reste un membre,
 * typé `unknown` : `ucm check` exige chaque prop du contrat, et une interface générée qui l'omettrait échouerait à son propre contrôle.
 */
function typeDeLaProp(composant, nom, prop, nomsTypes) {
  if (prop?.type === "boolean") return "boolean";
  if (prop?.type === "string" || prop?.type === "icon") return "string";
  if (donneUneUnion(prop)) {
    return nomsTypes.get(nom) ?? codeIdentifier(`${composant} ${nom}`);
  }
  return "unknown";
}

/**
 * `<Hôte>Props` d'un contrat qui pose des pièces : une clé préfixée d'une
 * instance exposée (`segment2Selected`) y est son propre membre. Un contrat sans
 * `pieces` n'a pas cette interface, pour que sa sortie reste celle de la 14.0.
 */
export function typePropsDeLHote(composant, contrat, nomsTypes = new Map()) {
  if (Object.keys(contrat?.pieces ?? {}).length === 0) return null;
  const membres = Object.entries(contrat?.props ?? {})
    .map(([nom, prop]) => `  ${/^[A-Za-z_$][\w$]*$/.test(nom) ? nom : JSON.stringify(nom)}${axeSansDefaut(prop) ? "" : "?"}: ${typeDeLaProp(composant, nom, prop, nomsTypes)};`);
  if (membres.length === 0) return null;
  return `/** Props publiques de l'hôte, dont les props exposées de ses pièces. */\n`
    + `export interface ${composant}Props {\n${membres.join("\n")}\n}`;
}
