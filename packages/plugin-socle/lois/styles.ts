/**
 * La loi des styles d'une interface de plugin : le DOM et les feuilles parlent
 * des mêmes classes, dans les deux sens, et aucune couleur n'est écrite hors
 * du bloc de rôles. Chaque plugin l'appelle depuis son propre test, avec ses
 * sources, ses feuilles et les valeurs de ses gabarits de classe.
 */
import fs from 'node:fs';
import path from 'node:path';

/** Le dossier des composants et de la feuille du socle. */
export const DOSSIER_UI_DU_SOCLE = path.resolve(__dirname, '..', 'src', 'ui');

/** Les sources `.ts` des composants du socle. */
export function sourcesDuSocle(): string[] {
  return fs
    .readdirSync(DOSSIER_UI_DU_SOCLE)
    .filter((nom) => nom.endsWith('.ts'))
    .map((nom) => path.join(DOSSIER_UI_DU_SOCLE, nom));
}

/** La feuille des rôles et des composants du socle, sans le langage visuel. */
export function feuilleDeBaseDuSocle(): string {
  return fs.readFileSync(path.join(DOSSIER_UI_DU_SOCLE, 'socle.css'), 'utf8');
}

/** Le langage visuel commun : chemins, jetons, alertes, changements, filtres. */
export function feuilleDuLangage(): string {
  return fs.readFileSync(path.join(DOSSIER_UI_DU_SOCLE, 'langage.css'), 'utf8');
}

/**
 * Les feuilles du socle, placées avant celle de chaque plugin : la base, puis
 * le langage. Les composants du socle posent les classes des deux.
 */
export function feuilleDuSocle(): string {
  return `${feuilleDeBaseDuSocle()}
${feuilleDuLangage()}`;
}

export interface EntreesLoiDesStyles {
  /** Le texte des sources qui posent des classes, composants du socle compris. */
  readonly source: string;
  /** Les feuilles, dans l'ordre où le build les concatène. */
  readonly feuille: string;
  /**
   * Ce que vaut la variable d'un gabarit de classe, lu à sa source : pour
   * `btn-${variant}`, la clé `variant` rend les variantes posées.
   */
  readonly valeursDeGabarit: Readonly<Record<string, () => string[]>>;
  /** Les classes que l'hôte pose, jamais le code du plugin. */
  readonly poseesParLHote: ReadonlySet<string>;
}

/**
 * Les variantes de bouton : celles que `VarianteBouton` déclare, puis chaque
 * valeur passée à `createButton`. Une variante déclarée compte comme posée : le
 * socle la stylise pour tous les plugins, même ceux qui ne l'emploient pas.
 */
export function variantesDeBouton(source: string): string[] {
  const declaration = /export type VarianteBouton =([^;]+);/.exec(source);
  const declarees = declaration ? [...declaration[1].matchAll(/'([^']+)'/g)].map((trouve) => trouve[1]) : [];
  const defaut = /variant = '([^']+)'/.exec(source);
  const passees = [...source.matchAll(/variant: '([^']+)'/g)].map((trouve) => trouve[1]);
  return [...new Set([...declarees, ...(defaut ? [defaut[1]] : []), ...passees])];
}

/**
 * Toutes les classes que l'interface peut poser : littérales, puis fabriquées.
 * Une variable de gabarit sans valeur lève : elle masquerait des classes.
 */
export function classesPosees({ source, valeursDeGabarit }: EntreesLoiDesStyles): Set<string> {
  const posees = new Set<string>();
  for (const affectation of source.matchAll(/className = '([^']+)'/g)) {
    for (const classe of affectation[1].split(/\s+/)) posees.add(classe);
  }
  // `el(balise, classe, texte)`, la fabrique d'éléments d'Architect.
  for (const fabrique of source.matchAll(/\bel\('[\w-]+', '([^']+)'/g)) {
    for (const classe of fabrique[1].split(/\s+/)) posees.add(classe);
  }
  // Un élément SVG n'a pas de `className` modifiable : il reçoit sa classe par
  // `setAttribute('class', …)` ou `classList.add(…)`, littéraux seulement.
  for (const attribut of source.matchAll(/setAttribute\('class', '([^']+)'\)/g)) {
    for (const classe of attribut[1].split(/\s+/)) posees.add(classe);
  }
  for (const ajout of source.matchAll(/classList\.(?:add|toggle)\(([^)]*)\)/g)) {
    const [premiere, ...autres] = [...ajout[1].matchAll(/'([^']+)'/g)].map((trouve) => trouve[1]);
    // `toggle` ne prend qu'une classe ; `add` les prend toutes.
    for (const classe of ajout[0].startsWith('classList.toggle') ? [premiere] : [premiere, ...autres]) {
      if (classe) posees.add(classe);
    }
  }
  // Les gabarits : `btn btn-${variant}` donne `btn`, puis une classe par valeur.
  for (const gabarit of source.matchAll(/className = `([^`]+)`/g)) {
    for (const morceau of gabarit[1].split(/\s+/)) {
      const fabrique = /^([a-z-]+)-\$\{(\w+)\}$/.exec(morceau);
      if (!fabrique) {
        posees.add(morceau);
        continue;
      }
      const valeurs = valeursDeGabarit[fabrique[2]]?.() ?? [];
      if (valeurs.length === 0) throw new Error(`aucune valeur trouvée pour ${morceau}`);
      for (const valeur of valeurs) posees.add(`${fabrique[1]}-${valeur}`);
    }
  }
  return posees;
}

/** Les classes que la feuille stylise, hors pseudo-classes et sélecteurs d'attribut. */
export function classesStylisees(feuille: string): Set<string> {
  const sansCommentaires = feuille.replace(/\/\*[\s\S]*?\*\//g, '');
  const stylisees = new Set<string>();
  for (const selecteur of sansCommentaires.matchAll(/\.([a-z][\w-]*)/g)) stylisees.add(selecteur[1]);
  return stylisees;
}

/** Les classes posées que rien ne stylise. */
export function classesSansRegle(entrees: EntreesLoiDesStyles): string[] {
  const stylisees = classesStylisees(entrees.feuille);
  return [...classesPosees(entrees)].filter((classe) => !stylisees.has(classe));
}

/** Les règles qui visent une classe que ni l'interface ni l'hôte ne pose. */
export function reglesMortes(entrees: EntreesLoiDesStyles): string[] {
  const posees = classesPosees(entrees);
  return [...classesStylisees(entrees.feuille)].filter(
    (classe) => !posees.has(classe) && !entrees.poseesParLHote.has(classe),
  );
}

/**
 * Les couleurs écrites après le bloc de rôles. Les replis vivent dans ce bloc,
 * en tête de la feuille du socle : une couleur écrite dans une règle est un
 * repli que personne ne relira au moment de vérifier les deux thèmes. Les blocs
 * de rôles du langage, entre `roles:debut` et `roles:fin`, sont le second
 * domicile des couleurs : ils suivent le socle dans la feuille concaténée.
 */
export function couleursHorsDesRoles(feuille: string): string[] {
  const apresLesRoles = feuille.slice(feuille.indexOf('* {')).replace(BLOC_DE_ROLES_DU_LANGAGE, '');
  return [...apresLesRoles.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((trouve) => trouve[0]);
}

/** Les repères qui ouvrent et ferment les blocs de rôles de `langage.css`. */
const BLOC_DE_ROLES_DU_LANGAGE = /\/\* roles:debut \*\/[\s\S]*?\/\* roles:fin \*\//g;

/**
 * Les classes que `langage.css` définit : celles de ses sélecteurs sans
 * ancêtre. Un sélecteur à ancêtre (`.diff .case`) place une classe d'ailleurs,
 * il ne la définit pas.
 */
export function classesDuLangage(): Set<string> {
  return new Set(selecteursSansAncetre(feuilleDuLangage().replace(BLOC_DE_ROLES_DU_LANGAGE, '')).flatMap(classesDe));
}

/**
 * Les sélecteurs d'une feuille qui redéfinissent une classe du langage : un
 * sélecteur sans ancêtre qui la nomme. Un sélecteur à ancêtre
 * (`.fiche-liste .diff`) place la classe dans une page, il ne la redessine pas ;
 * une négation (`:not(.jeton)`) n'en dessine aucune.
 */
export function redefinitionsDuLangage(feuilleDuPlugin: string): string[] {
  const langage = classesDuLangage();
  return selecteursSansAncetre(feuilleDuPlugin).filter((selecteur) => classesDe(selecteur).some((classe) => langage.has(classe)));
}

function selecteursSansAncetre(feuille: string): string[] {
  const sansCommentaires = feuille.replace(/\/\*[\s\S]*?\*\//g, '');
  const selecteurs: string[] = [];
  for (const regle of sansCommentaires.matchAll(/([^{}]+)\{/g)) {
    if (regle[1].trim().startsWith('@')) continue;
    for (const morceau of regle[1].split(',')) {
      const selecteur = morceau.trim();
      // Un espace hors crochets, ou `>`, `+`, `~` : un ancêtre ou un voisin.
      if (selecteur !== '' && !/[\s>+~]/.test(selecteur.replace(/\[[^\]]*\]/g, ''))) selecteurs.push(selecteur);
    }
  }
  return selecteurs;
}

function classesDe(selecteur: string): string[] {
  return [...selecteur.replace(/:not\([^)]*\)/g, '').matchAll(/\.([a-z][\w-]*)/g)].map((trouve) => trouve[1]);
}
