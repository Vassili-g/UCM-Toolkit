
import type { FigmaVariantLabels } from './types.js';
import { estLAxeDEtats, termeReconnu } from '../referentiel/reconnaissance.js';
import { REGISTRE_ETATS } from '../referentiel/vocabulaire.js';

/**
 * Normalise un chemin Figma en token : forme Unicode composée (`NFC`), `/` → `.`, espaces → `-`, minuscules.
 *
 * La forme composée vient en premier : un `é` saisi sous macOS (décomposé) et le même saisi sous Windows (composé) publient le
 * même chemin, comme `tokenCssVariable` leur donne déjà le même nom CSS.
 */
export function normalizeName(name: string): string {
  return name
    .normalize('NFC')
    .split('/')
    .map((segment) => segment.trim().replace(/\s+/g, '-').toLowerCase())
    .filter(Boolean)
    .join('.')
    .replace(/\.{2,}/g, '.');
}

/** Le nom d'une propriété de composant sans le suffixe `#12:3` que Figma génère. Un `#` écrit par le designer (« Item #1 ») reste. */
export function sansSuffixeDePropriete(nom: string): string {
  return nom.replace(/#\d+:\d+$/, '');
}

/** Normalise une valeur de variante (minuscules, espaces → tirets) : deux valeurs d'un même axe qui rendent le même texte se confondent dans le contrat. */
export function normalizePropValue(value: string): string {
  return normalizeName(value).replace(/\./g, '-');
}

const estTexteNonVide = (valeur: unknown): valeur is string => typeof valeur === 'string' && valeur.trim() !== '';

/**
 * Le nom Figma d'un variant, rebâti depuis les étiquettes que le contrat publie : `Axe=Valeur, Axe=Valeur`, dans l'ordre de `axes`.
 * Unique autorité : l'export la lit pour vérifier que la table rend chaque nom à l'identique, les lecteurs pour rebâtir le nom
 * que le variant ne porte plus. Elle rend `undefined` dès qu'un axe ou une valeur n'a pas d'étiquette, et une étiquette vide ou
 * blanche n'en est pas une : la table ne peut alors pas répondre, et le variant garde son nom entier.
 *
 * @param valeurs La valeur normalisée de chaque axe, telle que `etiquettes.values` l'indexe.
 * @example nomFigmaReconstruit(['size'], { axes: { size: 'Size' }, values: { size: { sm: 'Small' } } }, { size: 'sm' }) // → 'Size=Small'
 */
export function nomFigmaReconstruit(
  axes: readonly string[],
  etiquettes: FigmaVariantLabels,
  valeurs: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const propre = <T>(table: Readonly<Record<string, T>> | undefined, cle: string | undefined): T | undefined =>
    table !== undefined && table !== null && cle !== undefined && Object.prototype.hasOwnProperty.call(table, cle) ? table[cle] : undefined;
  const parties: string[] = [];
  for (const axe of axes) {
    const nomDAxe = propre(etiquettes.axes, axe);
    const etiquette = propre(propre(etiquettes.values, axe), valeurs[axe]);
    if (!estTexteNonVide(nomDAxe) || !estTexteNonVide(etiquette)) return undefined;
    parties.push(`${nomDAxe}=${etiquette}`);
  }
  return parties.join(', ');
}

/**
 * Le texte sans ses accents, après décomposition des caractères de compatibilité : le retrait que les noms de tokens et de code partagent.
 * Une marque d'une autre écriture (dakuten, voyelle du hindi) appartient à sa lettre : la recomposition la garde.
 */
export function sansAccent(texte: string): string {
  return texte.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

/** Produit l'identifiant TypeScript stable d'un nom Figma libre. */
export function codeIdentifier(name: string): string {
  const ascii = sansAccent(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  const words = ascii.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const identifier = words
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('');
  const safe = identifier || 'Component';
  return /^[0-9]/.test(safe) ? `Component${safe}` : safe;
}

/**
 * Projette un nom de token (son chemin) sur la propriété personnalisée CSS
 * qui le porte. C'est la troisième et dernière projection de nom du format,
 * après `normalizeName` (Figma → token) et `codeIdentifier` (Figma → code).
 *
 * **Elle est l'unique autorité.** Elle a vécu en trois exemplaires qu'aucun
 * test ne comparait : `tokenVar` chez le consommateur, le `name/kebab` de Style
 * Dictionary dans la chaîne de build, et une copie dans le script de contrôle
 * du consommateur. Elles divergeaient, et le défaut qu'elles produisaient était
 * muet. `tokenVar` rendait `var(--layouts-sizing-0,5)`, où la
 * virgule sépare en CSS une variable de sa valeur de repli ; le navigateur
 * lisait « variable `--layouts-sizing-0`, repli `5` », trouvait cette variable,
 * et rendait `0px` là où le contrat demandait `2px`. Pas d'erreur, pas de
 * repli, une valeur fausse et plausible.
 *
 * La règle, en une phrase : **accents retirés, minuscules, et toute suite de
 * caractères qui n'est ni une lettre ni un chiffre devient un seul tiret**, les
 * tirets de bord retirés. Les points du chemin y passent comme le reste.
 *
 * Les accents tombent parce qu'un même nom arrive sous deux formes Unicode. Le
 * `é` composé et le `e` suivi d'un accent combinant s'affichent pareil ; saisis
 * sous macOS et sous Windows, ils rendaient `--café-fond` et `--cafe-fond`, et
 * une référence écrite à la main pointait une variable absente, sans erreur.
 * Décomposer puis retirer les marques donne le même nom aux deux formes.
 *
 * Ce qu'elle N'est pas, et c'est délibéré : le `kebabCase` d'une bibliothèque
 * de casse. Celui de Style Dictionary coupe aussi sur les bosses de casse (
 * `semiBold` y devient `semi-bold`) un comportement qui appartient à une
 * bibliothèque JavaScript, pas au format. Un preset iOS ou une chaîne écrite
 * dans une autre langue doit pouvoir tenir cette règle sans importer
 * `change-case` ; c'est pourquoi elle s'énonce en une phrase. Sur le corpus
 * réel de 721 tokens, les deux rendent aujourd'hui exactement les mêmes noms :
 * ce choix ne renomme rien, il décide seulement de qui tranchera demain.
 *
 * *Borne connue :* la projection n'est pas une bijection. `50%` et `50`
 * rendent tous deux `50`, et le second l'emporterait en silence. Le format ne
 * peut pas l'empêcher (un nom CSS n'accepte pas tout), donc le consommateur
 * le contrôle : un test d'accord compare les deux sens et refuse deux chemins
 * distincts qui se rejoignent sur une même variable.
 *
 * @example tokenCssVariable('components.button.sizes.medium.gap')
 * // → '--components-button-sizes-medium-gap'
 * @example tokenCssVariable('layouts.sizing.0,5') // → '--layouts-sizing-0-5'
 */
export function tokenCssVariable(path: string): string {
  const kebab = sansAccent(path)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `--${kebab}`;
}

/**
 * L'attribut HTML qui porte le mode d'un axe : `data-` suivi de la propriété
 * personnalisée de l'axe sans ses deux tirets. Il dérive de `tokenCssVariable`
 * sans en recopier la règle ; `ucm.config.json` peut nommer un autre attribut.
 *
 * @example attributDeMode('color-brand-tokens') // → 'data-color-brand-tokens'
 */
export function attributDeMode(axe: string): string {
  return `data-${tokenCssVariable(axe).slice(2)}`;
}

/**
 * Le nom de l'axe que forment les collections étendues d'un axe. La feuille CSS
 * des tokens le déclare à côté des axes de `com.ucm.axes`, si bien qu'un axe
 * déclaré sous ce nom entre en collision avec lui.
 *
 * @example axeDesExtensions('color') // → 'color-extensions'
 */
export function axeDesExtensions(axe: string): string {
  return `${axe}-extensions`;
}

/**
 * Le début des propriétés que la feuille CSS des tokens fabrique pour les
 * collections étendues. Un token dont la propriété commence ainsi rend la
 * feuille impossible à générer.
 */
export const PREFIXE_DES_INTERMEDIAIRES = '--ucm-x-';

/**
 * Vrai pour la valeur d'axe d'états qui devient la prop publique `disabled`.
 *
 * La lecture est celle du registre des états (`REGISTRE_ETATS`) : son identifiant et ses formes tolérées, comparés par forme
 * reconnue comme partout ailleurs. `reconnaissance.ts` et `vocabulaire.ts` ne doivent pas importer `names.ts`, même par `layers.ts` qui l'importe : l'import formerait un cycle.
 *
 * Unique autorité sur cette orthographe : le modèle des props la consulte pour
 * fabriquer la prop, l'échantillon pour dire qu'une dépendance la porte, et le
 * modèle des règles pour ne pas documenter deux fois le même fait. Deux
 * expressions régulières jumelles finiraient par accepter des graphies
 * différentes, et le contrat annoncerait une prop que l'échantillon ne remplit
 * jamais.
 */
export function estUneValeurDesactivee(valeur: unknown): boolean {
  return termeReconnu(REGISTRE_ETATS, String(valeur))?.id === 'disabled';
}

/**
 * Comment les valeurs d'un variant le déclarent désactivé, écrit `Axe=Valeur` comme dans son nom, ou `null` s'il ne l'est pas :
 * une valeur de l'axe d'états que `estUneValeurDesactivee` reconnaît, un axe booléen `Disabled=True` ou `Enabled=False`.
 * `Inactive`, `read-only` et `dimmed` ne sont pas désactivés (Q-F7-10).
 *
 * Unique autorité sur le variant désactivé, que le contraste ne juge pas (WCAG 1.4.3, composant inactif) : C53 l'écarte dans
 * Architect, et le diagnostic des contrastes d'`ucm check` l'écarte dans la CI.
 */
export function ecritureDeLaDesactivation(valeurs: Readonly<Record<string, unknown>>): string | null {
  for (const [axe, valeur] of Object.entries(valeurs)) {
    const nom = axe.trim().toLowerCase();
    const booleen = String(valeur).trim().toLowerCase();
    if ((estLAxeDEtats(axe) && estUneValeurDesactivee(valeur))
      || (nom === 'disabled' && booleen === 'true') || (nom === 'enabled' && booleen === 'false')) return `${axe}=${String(valeur)}`;
  }
  return null;
}
