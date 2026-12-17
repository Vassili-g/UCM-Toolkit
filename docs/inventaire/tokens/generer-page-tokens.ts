/**
 * Génère `FORMAT-TOKENS-UCM.html`, la page qui dit au développeur d'un client comment lire `tokens.json` : pour chaque propriété de Figma que
 * l'Exporter lit, le champ publié, son type DTCG, son unité, un exemple et le sens de son absence. Son lecteur est le développeur d'un client, qui
 * reçoit seulement l'export : la page ne parle ni des outils UCM ni de ce que voit le designer. Sa section 8 décrit les fichiers pour le code
 * que le dépôt reçoit à côté de `tokens.json`, écrits par `fichiersDeSortie` du kit sur le même fichier de démonstration.
 *
 * Les clés et les versions viennent du kit. Chaque exemple est une valeur que le moteur de l'Exporter écrit sur le fichier de démonstration
 * (`demonstration.ts`), lue par son chemin JSON : un chemin absent du document fait échouer la génération. La prose suit
 * `docs/format/FORMAT.md`, Partie 2, qui reste l'autorité.
 *
 * La page est autonome et n'a autorité sur rien. `genererPageTokens` ne lit que le dépôt ; seul le lancement par `npm run vues` écrit le
 * fichier. Un `{{nom}}` du gabarit sans valeur fait échouer la génération.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SELECTION_TOKENS,
  EXTENSION_STYLE_FIGMA, EXTENSION_SURCHARGES_TOKENS, EXTENSION_VERSION_TOKENS, GROUPE_STYLES_TOKENS, TOKENS_FORMAT_VERSION,
} from '@ucm-kit/core/format';
import { fichiersDeSortie } from '@ucm-kit/core/lecteurs';
import { CHAMPS_DES_STYLES } from '@ucm-kit/core/referentiel';

import { tokensDeDemonstration } from './demonstration';

const dossier = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(dossier, '..', '..', '..');
export const CHEMIN_DE_LA_PAGE_TOKENS = path.join(racine, 'FORMAT-TOKENS-UCM.html');

type Document = Record<string, any>;
type Cle = string | number;

// Copies de `generer-constats.ts`, où ces trois fonctions sont privées : ce fichier n'est pas du périmètre de ce lot.
const echapper = (texte: string): string => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const avecCode = (texte: string): string => echapper(texte).replace(/`([^`]+)`/g, '<code>$1</code>');
const lire = (...morceaux: string[]): string => readFileSync(path.join(...morceaux), 'utf8').replace(/\r\n/g, '\n');

/** Un exemple de la page : le chemin JSON où le moteur a écrit la valeur, et cette valeur. */
export interface ExempleDeLaPage { readonly source: string; readonly chemin: readonly Cle[]; readonly valeur: unknown; readonly affichage: 'cellule' | 'bloc' }

/** Une valeur JSON sur une ligne, avec des espaces : `{ "value": 16, "unit": "px" }`. */
export function enUneLigne(valeur: unknown): string {
  if (Array.isArray(valeur)) return valeur.length === 0 ? '[]' : `[${valeur.map(enUneLigne).join(', ')}]`;
  if (valeur !== null && typeof valeur === 'object') {
    const entrees = Object.entries(valeur);
    return entrees.length === 0 ? '{}' : `{ ${entrees.map(([cle, enfant]) => `${JSON.stringify(cle)}: ${enUneLigne(enfant)}`).join(', ')} }`;
  }
  return JSON.stringify(valeur);
}

/** Un document JSON indenté de deux espaces, où ce qui tient en `largeur` colonnes reste sur une ligne. */
export function indente(valeur: unknown, niveau = 0, largeur = 100): string {
  const ligne = enUneLigne(valeur);
  const marge = '  '.repeat(niveau);
  if (valeur === null || typeof valeur !== 'object' || marge.length + ligne.length <= largeur) return ligne;
  const interieur = '  '.repeat(niveau + 1);
  if (Array.isArray(valeur)) return `[\n${valeur.map((enfant) => `${interieur}${indente(enfant, niveau + 1, largeur)}`).join(',\n')}\n${marge}]`;
  return `{\n${Object.entries(valeur).map(([cle, enfant]) => `${interieur}${JSON.stringify(cle)}: ${indente(enfant, niveau + 1, largeur)}`).join(',\n')}\n${marge}}`;
}

/** La valeur d'un document à un chemin de clés, ou une erreur qui nomme le chemin : une ligne de la page ne peut pas citer ce que le moteur n'écrit pas. */
export function valeurDuChemin(document: Document, chemin: readonly Cle[]): unknown {
  let courant: unknown = document;
  for (const cle of chemin) {
    if (courant === null || typeof courant !== 'object' || !(cle in courant)) {
      throw new Error(`Le moteur n'écrit rien au chemin ${JSON.stringify(chemin)} du fichier de démonstration (docs/inventaire/tokens/generer-page-tokens.ts)`);
    }
    courant = (courant as Record<Cle, unknown>)[cle];
  }
  return courant;
}

/** Le chemin d'un token (ses clés jusqu'à la première clé `$`) et ce qui suit dans la feuille. */
function legendeDuChemin(chemin: readonly Cle[]): { token: string; suite: string } {
  const debut = chemin.findIndex((cle) => typeof cle === 'string' && cle.startsWith('$'));
  const fin = debut === -1 ? chemin.length : debut;
  const suite = chemin.slice(fin).map((cle, rang) => (typeof cle === 'number' ? `[${cle}]` : cle.includes('.') ? `["${cle}"]` : rang === 0 ? cle : `.${cle}`)).join('');
  return { token: chemin.slice(0, fin).join('.'), suite };
}

/** Une ligne de table. */
const ligne = (cellules: readonly string[], id?: string): string => `<tr${id === undefined ? '' : ` id="${id}"`}>${cellules.map((cellule) => `<td>${cellule}</td>`).join('')}</tr>`;
const table = (entetes: readonly string[], lignes: readonly string[]): string => `<table>\n<tr>${entetes.map((entete) => `<th>${entete}</th>`).join('')}</tr>\n${lignes.join('\n')}\n</table>`;

/** La page et les exemples qu'elle cite, chacun avec le chemin où le moteur l'a écrit. */
function construire(): { page: string; exemples: ExempleDeLaPage[] } {
  const demonstration = tokensDeDemonstration();
  const document = demonstration.document;
  const exemples: ExempleDeLaPage[] = [];

  const lue = (source: Document, nom: string, chemin: readonly Cle[]): string => {
    const valeur = valeurDuChemin(source, chemin);
    exemples.push({ source: nom, chemin, valeur, affichage: 'cellule' });
    return enUneLigne(valeur);
  };
  /** Une valeur du fichier de démonstration, avec le chemin du token et la clé de la feuille qui la porte. */
  const exemple = (...chemin: Cle[]): string => {
    const texte = lue(document, 'demonstration', chemin);
    const { token, suite } = legendeDuChemin(chemin);
    return `<span class="exemple"><code>${echapper(texte)}</code><span class="chemin">${echapper(token === '' ? 'racine' : token)}${suite === '' ? '' : ` : ${echapper(suite)}`}</span></span>`;
  };
  if (document.$extensions?.[EXTENSION_VERSION_TOKENS] !== TOKENS_FORMAT_VERSION) {
    throw new Error(`Le fichier de démonstration porte la version ${document.$extensions?.[EXTENSION_VERSION_TOKENS]} et non ${TOKENS_FORMAT_VERSION} (docs/inventaire/tokens/generer-page-tokens.ts)`);
  }
  const extStyle = (...chemin: Cle[]) => [...chemin, '$extensions', EXTENSION_STYLE_FIGMA] as Cle[];
  const corps = ['styles', 'typography', 'corps', 'texte'];
  const titre = ['styles', 'typography', 'titre', 'section'];
  const lienTexte = ['styles', 'typography', 'lien', 'texte'];
  const carte = ['styles', 'shadow', 'elevation', 'carte'];
  const degrade = ['styles', 'gradient', 'fond', 'degrade'];
  const lueDirecte = (chemin: readonly Cle[]) => valeurDuChemin(document, chemin) as any;

  // ---- 1. Le fichier
  const section1 = `<section id="fichier">
<h2>1. Le fichier</h2>
<p>${avecCode('`tokens.json` suit le module de format DTCG `2025.10`. Il ajoute deux types que le module ne définit pas, `"$type": "boolean"` et `"$type": "string"`.')}</p>
<p>${avecCode(`La racine, objet JSON de premier niveau, porte d’abord \`$extensions\`, avec la version du format dans \`${EXTENSION_VERSION_TOKENS}\` (\`${TOKENS_FORMAT_VERSION}\` aujourd’hui), puis les groupes de tokens. Chaque collection de variables a son groupe. Le groupe réservé \`${GROUPE_STYLES_TOKENS}\` contient les styles locaux.`)}</p>
<p>${avecCode('Le chemin d’un token suit le préfixe normalisé de sa collection, puis le nom de la variable. Ainsi, la variable `color/blue-600` de la collection `brand` s’écrit `brand.color.blue-600`. Une référence cite ce chemin entre accolades.')}</p>
<p>${avecCode('Un segment garde les caractères du nom Figma, en minuscules, les espaces remplacées par des tirets. Il peut contenir une parenthèse ou un `+`, commencer par un chiffre, ou valoir `-4`. Échappez ces caractères si vous faites du chemin un nom de custom property CSS.')}</p>
<p>${avecCode('Une feuille est l’objet JSON d’un token. `$description` reprend la description Figma quand elle n’est pas vide.')}</p>
<pre><code>${echapper(indente({ 'brand': { color: { 'blue-600': lueDirecte(['brand', 'color', 'blue-600']) } } }))}</code></pre>
<p>${avecCode('Style Dictionary 5 lit les variables avec ses transforms standard. Son groupe `css` n’a pas de transform de durée, donc enregistrez le vôtre. Il écrit `[object Object]` pour les dégradés du groupe `styles`. Enregistrez un transform pour eux. Style Dictionary 4 ne lit aucune valeur en objet (couleur, dimension, durée) et écrit `[object Object]`, sans faire échouer le build.')}</p>
</section>`;
  exemples.push({ source: 'demonstration', chemin: ['brand', 'color', 'blue-600'], valeur: lueDirecte(['brand', 'color', 'blue-600']), affichage: 'bloc' });

  // ---- 2. Les variables
  const lignesDeVariables = [
    { figma: '`COLOR`', type: 'color', unite: 'aucune', ex: exemple('brand', 'color', 'blue-600', '$value'),
      note: '`colorSpace` vaut `srgb` ou `display-p3`, selon le profil du document Figma. Les canaux gardent leur précision, sans arrondi. `alpha` est toujours écrit.' },
    { figma: '`FLOAT` qui mesure une longueur', type: 'dimension', unite: '`px`', ex: exemple('spacing', 'space', '4', '$value'),
      note: 'Zéro, une fraction et une valeur négative gardent leur nombre.' },
    { figma: '`FLOAT` sans unité', type: 'number', unite: 'aucune', ex: exemple('misc', 'z-index', 'modal', '$value'),
      note: 'Une graisse, un `z-index` ou un `aspect-ratio`.' },
    { figma: '`FLOAT` d’opacité', type: 'number', unite: 'fraction de 0 à 1', ex: exemple('brand', 'opacity', 'scrim', '$value'),
      note: 'La valeur de Figma divisée par 100. Ainsi, 60 s’écrit `0.6`.' },
    { figma: '`STRING` qui nomme une graisse', type: 'number', unite: 'poids CSS', ex: exemple('typography', 'font-weight', 'bold', '$value'),
      note: 'Le nom de Figma converti. Ainsi, `Bold` donne `700`. Une variable dont une valeur n’est pas un nom de graisse connu reste en `string`.' },
    { figma: '`STRING` d’une famille de police', type: 'fontFamily', unite: 'aucune', ex: exemple('typography', 'font', 'family', 'body', '$value'),
      note: 'Le nom de la famille seul, sans police de secours.' },
    { figma: 'autre `STRING`', type: 'string', unite: 'aucune', ex: exemple('typography', 'font', 'label', 'variant', '$value'),
      note: 'La valeur de Figma, même quand elle ressemble à un nombre (`"135"`).' },
    { figma: '`BOOLEAN`', type: 'boolean', unite: 'aucune', ex: exemple('misc', 'feature', 'animations', '$value'), note: 'Le booléen de Figma.' },
    { figma: '`TIMING`', type: 'duration', unite: '`s`', ex: exemple('motion', 'duration', 'fast', '$value'), note: 'Les secondes de Figma, sans arrondi.' },
    { figma: '`EASING`', type: 'cubicBezier', unite: 'aucune', ex: exemple('motion', 'easing', 'standard', '$value'),
      note: 'Les quatre points `[x1, y1, x2, y2]`. `LINEAR` donne `[0, 0, 1, 1]`.' },
  ];
  const section2 = `<section id="variables">
<h2>2. Les variables</h2>
<p>${avecCode('Le `$type` vient du type de la variable Figma et donne la forme de `$value`.')}</p>
${table(['Variable Figma', '<code>$type</code>', 'Unité', 'Exemple', 'À savoir'],
    lignesDeVariables.map((entree) => ligne([avecCode(entree.figma), `<code class="type">${entree.type}</code>`, avecCode(entree.unite), entree.ex, avecCode(entree.note)])))}
</section>`;

  // ---- 3. Les alias et les couleurs composées
  const section3 = `<section id="alias">
<h2>3. Les alias et les couleurs composées</h2>
${table(['Cas Figma', 'Valeur publiée', 'Exemple'], [
    ligne(['Alias vers une variable', avecCode('Une référence `{chemin}` remplace la valeur finale, quel que soit le type.'), exemple('spacing', 'space', 'card', '$value')]),
    ligne(['Alias dans un mode', avecCode('La référence du mode, dans `com.ucm.modes` (section 4).'), exemple('theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS, 'dark')]),
    ligne(['Couleur composée : une couleur et une opacité, dont l’une au moins est un alias', avecCode('`$value` et chaque mode portent la couleur finale. Son `alpha` multiplie l’alpha de la couleur littérale en fin de chaîne par l’opacité de chaque couleur composée traversée. Vous pouvez lire la couleur sans les extensions.'), exemple('theme', 'overlay', 'scrim', '$value')]),
    ligne(['Les références de cette couleur composée', avecCode(`\`${EXTENSION_ALIAS_OPACITE_TOKENS}\` garde les références, un objet par mode. \`reference\` cite la couleur quand elle est publiée, \`opacityReference\` cite l’opacité quand c’est une variable publiée. \`opacity\`, en fraction, est toujours écrite. Un mode sans objet porte une couleur directe.`), exemple('theme', 'overlay', 'scrim', '$extensions', EXTENSION_ALIAS_OPACITE_TOKENS, 'light')]),
  ])}
<p>${avecCode('Quand un alias vise une variable que le designer a exclue, ou une library décochée, la feuille cite la première variable publiée de la chaîne. À défaut, elle porte la valeur finale dans la forme de son `$type`.')}</p>
</section>`;

  // ---- 4. Les modes et les axes
  const axes = lueDirecte(['$extensions', EXTENSION_AXES_TOKENS]) as Record<string, { modes: string[]; default: string }>;
  const axeDuTheme = axes.theme;
  const modes = lueDirecte(['theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS]) as Record<string, unknown>;
  if (JSON.stringify(lueDirecte(['theme', 'surface', 'background', '$value'])) !== JSON.stringify(modes[axeDuTheme.default])) {
    throw new Error('`$value` ne porte plus la valeur du mode par défaut sur le fichier de démonstration (docs/inventaire/tokens/generer-page-tokens.ts)');
  }
  const section4 = `<section id="modes">
<h2>4. Les modes et les axes</h2>
<p>${avecCode('Une collection Figma à plusieurs modes devient un axe : des marques, des thèmes ou des tailles d’écran, selon le fichier. `$value` porte la valeur du mode par défaut de l’axe.')}</p>
<p>${avecCode(`Chaque mode se lit dans \`${EXTENSION_MODES_TOKENS}\`, sous son nom normalisé, dans la forme de \`$value\` définie par le \`$type\` de la feuille. Une collection à un seul mode ne publie que \`$value\`, sauf quand elle est un axe.`)}</p>
<p>${avecCode(`La racine déclare les axes dans \`${EXTENSION_AXES_TOKENS}\` : pour chaque axe, sa liste ordonnée de \`modes\` et son mode par défaut dans \`default\`. Lisez \`default\` sans déduire le mode par défaut de l’ordre. Chaque feuille d’un axe le nomme dans \`${EXTENSION_AXE_TOKENS}\`.`)}</p>
<p>${avecCode(`Dans l’exemple ci-dessous, l’axe \`theme\` a deux modes, \`${axeDuTheme.modes.join('` et `')}\`, et \`$value\` porte le mode \`${axeDuTheme.default}\`.`)}</p>
<pre><code>${echapper(indente({ $extensions: { [EXTENSION_AXES_TOKENS]: axes } }))}</code></pre>
<pre><code>${echapper(indente({ theme: { surface: { background: lueDirecte(['theme', 'surface', 'background']) } } }))}</code></pre>
</section>`;
  exemples.push({ source: 'demonstration', chemin: ['$extensions', EXTENSION_AXES_TOKENS], valeur: axes, affichage: 'bloc' });
  exemples.push({ source: 'demonstration', chemin: ['theme', 'surface', 'background'], valeur: lueDirecte(['theme', 'surface', 'background']), affichage: 'bloc' });

  // ---- 5. Les styles
  const champDeStyle = (sorte: keyof typeof CHAMPS_DES_STYLES, champ: string): string => {
    const definition = CHAMPS_DES_STYLES[sorte].find((entree) => entree.champ === champ);
    if (definition === undefined) throw new Error(`CHAMPS_DES_STYLES.${sorte} n'a plus de champ « ${champ} » (docs/inventaire/tokens/generer-page-tokens.ts)`);
    return definition.libelle;
  };
  interface LigneDeStyle { champ?: string; figma: string; publie: string; type: string; unite: string; ex: string; absence: string }
  const lignesDeStyle = (sorte: keyof typeof CHAMPS_DES_STYLES | undefined, id: string, entrees: readonly LigneDeStyle[]): string[] => entrees.map((entree) => {
    const libelle = sorte !== undefined && entree.champ !== undefined ? ` (« ${champDeStyle(sorte, entree.champ)} »)` : '';
    return ligne([avecCode(entree.figma) + libelle, avecCode(entree.publie), `<code class="type">${entree.type}</code>`, avecCode(entree.unite), entree.ex, avecCode(entree.absence)], entree.champ === undefined ? undefined : `${id}-${entree.champ}`);
  });
  const entetesDeStyle = ['Propriété Figma', 'Champ publié', 'Type DTCG', 'Unité', 'Exemple', 'Absence'];

  const texteDeStyle: LigneDeStyle[] = [
    { champ: 'fontFamily', figma: '`fontName.family`', publie: '`$value.fontFamily`', type: 'fontFamily', unite: 'aucune', ex: exemple(...titre, '$value', 'fontFamily'),
      absence: 'Toujours écrit. Le nom de la famille seul, sans police de secours.' },
    { champ: 'fontSize', figma: '`fontSize`', publie: '`$value.fontSize`', type: 'dimension', unite: '`px`', ex: exemple(...titre, '$value', 'fontSize'),
      absence: 'Toujours écrit.' },
    { champ: 'fontStyle', figma: '`fontName.style`', publie: '`$value.fontWeight`, et `fontStyle` dans `com.ucm.figmaStyle`', type: 'number', unite: 'poids CSS',
      ex: `${exemple(...titre, '$value', 'fontWeight')}${exemple(...extStyle(...titre), 'fontStyle')}`,
      absence: '`fontStyle` absent : le style n’est ni italique ni d’une autre chasse que normale.' },
    { champ: 'lineHeight', figma: '`lineHeight`', publie: '`$value.lineHeight`, et `lineHeight` dans `com.ucm.figmaStyle` quand le rapport vient de pixels', type: 'number', unite: 'rapport à la taille',
      ex: `${exemple(...corps, '$value', 'lineHeight')}${exemple(...extStyle(...corps), 'lineHeight')}`,
      absence: '`lineHeight` absent de `com.ucm.figmaStyle` : l’interligne Figma était en pourcentage.' },
    { champ: 'letterSpacing', figma: '`letterSpacing`', publie: '`$value.letterSpacing`, et `letterSpacing` dans `com.ucm.figmaStyle` s’il n’est pas nul', type: 'dimension', unite: '`px`',
      ex: `${exemple(...corps, '$value', 'letterSpacing')}${exemple(...extStyle(...corps), 'letterSpacing')}`,
      absence: '`letterSpacing` absent de `com.ucm.figmaStyle` : l’espacement valait 0.' },
    { champ: 'paragraphSpacing', figma: '`paragraphSpacing`', publie: '`paragraphSpacing` dans `com.ucm.figmaStyle`', type: 'number', unite: 'nombre de Figma, recopié',
      ex: exemple(...extStyle(...titre), 'paragraphSpacing'), absence: 'La valeur par défaut de Figma est 0.' },
    { champ: 'paragraphIndent', figma: '`paragraphIndent`', publie: '`paragraphIndent` dans `com.ucm.figmaStyle`', type: 'number', unite: 'nombre de Figma, recopié',
      ex: exemple(...extStyle(...lienTexte), 'paragraphIndent'), absence: 'La valeur par défaut de Figma est 0.' },
    { figma: '`textCase`', publie: '`textCase` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...titre), 'textCase'),
      absence: 'La valeur par défaut de Figma est `ORIGINAL`.' },
    { figma: '`textDecoration`', publie: '`textDecoration` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...lienTexte), 'textDecoration'),
      absence: 'La valeur par défaut de Figma est `NONE`.' },
    { figma: '`leadingTrim`', publie: '`leadingTrim` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...titre), 'leadingTrim'),
      absence: 'La valeur par défaut de Figma est `NONE`.' },
    { figma: '`description`', publie: '`$description`', type: 'string', unite: 'aucune', ex: exemple(...corps, '$description'),
      absence: 'Absent quand la description est vide.' },
  ];
  const ombreDeStyle: LigneDeStyle[] = [
    { champ: 'color', figma: '`color`', publie: '`$value[i].color`', type: 'color', unite: 'aucune', ex: exemple(...carte, '$value', 1, 'color'),
      absence: 'Toujours écrit.' },
    { champ: 'offsetX', figma: '`offset.x`', publie: '`$value[i].offsetX`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 0, 'offsetX'),
      absence: 'Toujours écrit.' },
    { champ: 'offsetY', figma: '`offset.y`', publie: '`$value[i].offsetY`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 0, 'offsetY'),
      absence: 'Toujours écrit.' },
    { champ: 'radius', figma: '`radius`', publie: '`$value[i].blur`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 1, 'blur'),
      absence: 'Toujours écrit.' },
    { champ: 'spread', figma: '`spread`', publie: '`$value[i].spread`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 1, 'spread'),
      absence: 'Toujours écrit. Sans valeur Figma, il vaut `0`.' },
    { figma: '`type` : `DROP_SHADOW` ou `INNER_SHADOW`', publie: '`$value[i].inset`', type: 'boolean', unite: 'aucune', ex: `${exemple(...carte, '$value', 0, 'inset')}${exemple(...carte, '$value', 1, 'inset')}`,
      absence: 'Toujours écrit.' },
  ];
  const degradeDeStyle: LigneDeStyle[] = [
    { figma: '`gradientStops[i].color`', publie: '`$value[i].color`', type: 'color', unite: 'aucune', ex: exemple(...degrade, '$value', 1, 'color'),
      absence: 'Toujours écrit.' },
    { figma: '`gradientStops[i].position`', publie: '`$value[i].position`', type: 'number', unite: 'fraction de 0 à 1', ex: exemple(...degrade, '$value', 1, 'position'),
      absence: 'Toujours écrit.' },
    { figma: '`type`', publie: '`gradientType` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...degrade), 'gradientType'),
      absence: 'Toujours écrit.' },
    { figma: '`gradientTransform`', publie: '`gradientTransform` dans `com.ucm.figmaStyle`', type: 'array', unite: 'matrice 2 × 3 de Figma', ex: exemple(...extStyle(...degrade), 'gradientTransform'),
      absence: 'Absent quand Figma ne donne pas la matrice. Pour un dégradé linéaire, l’angle CSS vaut `atan2(m[0][0], -m[0][1])` en degrés.' },
  ];
  const interlignePx = lueDirecte(extStyle(...corps))?.lineHeight?.value as number;
  const taillePx = (lueDirecte(['typography', 'font', 'size', 'body', '$value']) as { value: number }).value;
  const interlignePct = lueDirecte(['styles', 'typography', 'titre', 'section', '$value', 'lineHeight']) as number;
  const espacement = lueDirecte(extStyle(...corps))?.letterSpacing?.value as number;
  const espacementPx = (lueDirecte([...corps, '$value', 'letterSpacing']) as { value: number }).value;
  /** Un style entier, dans ses groupes, pour lire ses champs ensemble. */
  const styleComplet = (chemin: Cle[]): string => {
    exemples.push({ source: 'demonstration', chemin, valeur: lueDirecte(chemin), affichage: 'bloc' });
    const imbrique = chemin.reduceRight<unknown>((enfant, cle) => ({ [cle]: enfant }), lueDirecte(chemin));
    return `<pre><code>${echapper(indente(imbrique))}</code></pre>`;
  };
  const section5 = `<section id="styles">
<h2>5. Les styles</h2>
<p>${avecCode(`Le groupe réservé \`${GROUPE_STYLES_TOKENS}\` contient les styles locaux de Figma, par sorte : \`typography\`, \`shadow\` et \`gradient\`. Les dossiers du nom Figma deviennent des groupes normalisés. Le style \`Corps/Texte\` donne \`styles.typography.corps.texte\`.`)}</p>
<p>${avecCode('Un champ lié à une variable cite son token par une référence `{chemin}`. Un champ sans liaison porte sa valeur.')}</p>
<p>${avecCode('`$extensions["com.ucm.figmaStyle"]` contient les réglages sans champ DTCG qui diffèrent des valeurs par défaut de Figma. Les clés gardent les noms de Figma.')}</p>
<h3>Les textes</h3>
<p>${avecCode('Le `$value` d’un style de texte a cinq champs : `fontFamily`, `fontSize`, `fontWeight`, `lineHeight` et `letterSpacing`. `fontWeight` porte un poids numérique, ou cite une variable de graisse publiée en `number`.')}</p>
<p>${avecCode('Lisez `lineHeight` et `letterSpacing` dans `$value`. `com.ucm.figmaStyle` garde seulement la saisie de Figma, en pixels ou en pourcentage.')}</p>
<p>${avecCode('L’italique et la chasse se lisent dans `fontStyle`, rangé dans `com.ucm.figmaStyle`. Sa valeur est le nom du style Figma (`Bold Italic`), ou une référence vers la variable qui porte ce nom. Sa présence ne dit pas que le style est italique, seul le nom le dit. Un nom qui contient `Italic` ou `Oblique` donne `font-style: italic`. Un mot de chasse donne `font-stretch`. `Condensed` et `Expanded`, seuls ou précédés de `Semi`, `Extra` ou `Ultra`, donnent la valeur CSS du même nom (`SemiCondensed` donne `semi-condensed`). `Narrow` vaut `condensed`, `Compressed` vaut `extra-condensed`, `Extended` et `Wide` valent `expanded`.')}</p>
<ul>
<li>${avecCode(`L’interligne en pixels est divisé par la taille : ${interlignePx} px sur ${taillePx} px donnent \`${(lueDirecte([...corps, '$value', 'lineHeight']) as number)}\`.`)}</li>
<li>${avecCode(`L’interligne en pourcentage est divisé par 100 : ${interlignePct * 100} % donnent \`${interlignePct}\`.`)}</li>
<li>${avecCode(`L’espacement des lettres en pourcentage devient la taille multipliée par ce pourcentage, divisé par 100 : ${espacement} % de ${taillePx} px donnent \`${espacementPx} px\`.`)}</li>
</ul>
${styleComplet(corps)}
${table(entetesDeStyle, lignesDeStyle('texte', 'texte', texteDeStyle))}
<h3>Les ombres</h3>
<p>${avecCode('Le `$value` d’une ombre est un tableau qui suit l’ordre des effets de Figma. Chaque élément porte `color`, `offsetX`, `offsetY`, `blur`, `spread` et `inset`. `inset` vaut `true` pour une ombre interne et `false` pour une ombre portée. Le rayon de Figma devient `blur`.')}</p>
${styleComplet(carte)}
${table(entetesDeStyle, lignesDeStyle('ombre', 'ombre', ombreDeStyle))}
<h3>Les dégradés</h3>
<p>${avecCode('Le `$value` d’un dégradé est un tableau ordonné d’arrêts. Chaque arrêt porte une `color` et une `position` entre 0 et 1.')}</p>
${styleComplet(degrade)}
${table(entetesDeStyle, lignesDeStyle(undefined, 'degrade', degradeDeStyle))}
</section>`;

  // ---- 6. Les extensions
  const extensionsDuKit: { cle: string; ou: string; porte: string; absente: string; ex?: string }[] = [
    { cle: EXTENSION_VERSION_TOKENS, ou: 'racine', porte: 'Le numéro de version du format est un entier positif.',
      absente: 'Le fichier précède les versions décrites ici.', ex: exemple('$extensions', EXTENSION_VERSION_TOKENS) },
    { cle: EXTENSION_AXES_TOKENS, ou: 'racine, après la version', porte: 'Les axes : pour chaque préfixe de collection, `modes`, `default` et, pour les collections étendues, `extensions`.',
      absente: 'Aucune collection n’a plusieurs modes.', ex: exemple('$extensions', EXTENSION_AXES_TOKENS) },
    { cle: EXTENSION_SELECTION_TOKENS, ou: 'racine, après les axes', porte: 'Les collections, les libraries et les styles que le designer a cochés ou exclus. Sans effet sur les valeurs.',
      absente: 'L’export n’a pas de sélection.', ex: exemple('$extensions', EXTENSION_SELECTION_TOKENS, 'collections', 0) },
    { cle: EXTENSION_ID_TOKENS, ou: 'feuille de variable, première clé de `$extensions`', porte: 'La `key` Figma de la variable. Sans effet sur les valeurs.',
      absente: 'La variable n’a pas de `key`.', ex: exemple('brand', 'color', 'blue-600', '$extensions', EXTENSION_ID_TOKENS) },
    { cle: EXTENSION_AXE_TOKENS, ou: 'feuille d’un axe', porte: 'Le nom de l’axe de la feuille.',
      absente: 'La collection n’a qu’un mode.', ex: exemple('theme', 'surface', 'background', '$extensions', EXTENSION_AXE_TOKENS) },
    { cle: EXTENSION_MODES_TOKENS, ou: 'feuille d’un axe', porte: 'La valeur de chaque mode, sous son nom normalisé.',
      absente: 'La collection n’a qu’un mode et n’est pas un axe.', ex: exemple('theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS) },
    { cle: EXTENSION_SURCHARGES_TOKENS, ou: 'feuille surchargée par une collection étendue', porte: 'Les surcharges sont classées par extension, puis par mode : `{ "marque-b": { "dark": "{palette.bleu-nuit}" } }`.',
      absente: 'Aucune collection étendue ne surcharge la feuille.' },
    { cle: EXTENSION_ALIAS_OPACITE_TOKENS, ou: 'feuille de couleur composée', porte: 'Les références de la couleur composée et son opacité, par mode (section 3).',
      absente: 'La valeur n’est pas une couleur composée.', ex: exemple('theme', 'overlay', 'scrim', '$extensions', EXTENSION_ALIAS_OPACITE_TOKENS, 'light') },
    { cle: EXTENSION_STYLE_FIGMA, ou: 'feuille de style', porte: 'Les réglages de Figma sans champ DTCG (section 5).',
      absente: 'Tous les réglages ont leur valeur par défaut de Figma.', ex: exemple(...extStyle(...titre)) },
  ];
  const section6 = `<section id="extensions">
<h2>6. Les extensions <code>com.ucm.*</code></h2>
<p>${avecCode('Sans `$extensions`, vous lisez la valeur du mode par défaut de chaque token, couleurs composées comprises. Les autres modes sont dans `com.ucm.modes`.')}</p>
${table(['Clé', 'Emplacement', 'Contenu', 'Sens de l’absence', 'Exemple'], extensionsDuKit.map((entree) => ligne([`<code class="cle">${entree.cle}</code>`, avecCode(entree.ou), avecCode(entree.porte), avecCode(entree.absente), entree.ex ?? 'aucun'], `extension-${entree.cle}`)))}
</section>`;

  // ---- 7. Ce que le fichier ne contient pas
  const section7 = `<section id="absences">
<h2>7. Ce que le fichier ne contient pas</h2>
<p>${avecCode('L’Exporter refuse d’écrire un fichier qui contient une valeur `null`, une référence vers un token absent, une boucle d’alias ou deux tokens au même chemin. Le fichier que vous recevez n’en contient donc aucun.')}</p>
<p>Le fichier ne contient pas :</p>
<ul>
<li>${avecCode('les collections et les styles que le designer n’a pas cochés, nommés dans `com.ucm.selection` ;')}</li>
<li>${avecCode('les styles de couleur unie, dont les couleurs se lisent dans les variables ;')}</li>
<li>${avecCode('les effets et les peintures masqués dans Figma ;')}</li>
<li>${avecCode('les variables `EASING` sans courbe cubique (ressort, `HOLD`).')}</li>
</ul>
</section>`;

  // ---- 8. Les fichiers pour le code : ce que `fichiersDeSortie` écrit sur le même fichier de démonstration.
  const parType = fichiersDeSortie(document, { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' });
  const unique = fichiersDeSortie(document, { format: 'json', decoupage: 'fichier-unique', resolution: 'valeurs', dossier: 'src/tokens' });
  if ('refus' in parType || 'refus' in unique) {
    throw new Error('Le fichier de démonstration est refusé par fichiersDeSortie (docs/inventaire/tokens/generer-page-tokens.ts)');
  }
  const fichierDeCouleur = parType.fichiers.find(({ chemin }) => chemin === 'src/tokens/color.ts');
  if (!fichierDeCouleur) throw new Error('fichiersDeSortie n’écrit plus src/tokens/color.ts sur le fichier de démonstration');
  const sortie = JSON.parse(unique.fichiers[0].contenu) as Document;
  /** Une valeur du fichier JSON unique, avec le chemin de son token dans `tokens.json`. */
  const exempleDeSortie = (type: string, ...chemin: Cle[]): string => {
    const texte = lue(sortie, 'sortie', [type, ...chemin]);
    return `<span class="exemple"><code>${echapper(texte)}</code><span class="chemin">${echapper(chemin.join('.'))}</span></span>`;
  };
  const valeursDeSortie = [
    { type: 'color', sortie: 'chaîne hexadécimale en minuscules, `#rrggbb` opaque, `#rrggbbaa` translucide', ex: exempleDeSortie('color', 'theme', 'overlay', 'scrim', 'light') },
    { type: 'dimension', sortie: 'l’objet de `tokens.json`', ex: exempleDeSortie('dimension', 'spacing', 'space', '4') },
    { type: 'number', sortie: 'le nombre de `tokens.json`', ex: exempleDeSortie('number', 'misc', 'z-index', 'modal') },
    { type: 'fontFamily', sortie: 'la chaîne de `tokens.json`', ex: exempleDeSortie('fontFamily', 'typography', 'font', 'family', 'body') },
    { type: 'string', sortie: 'la chaîne de `tokens.json`', ex: exempleDeSortie('string', 'typography', 'font', 'label', 'variant') },
    { type: 'boolean', sortie: 'le booléen de `tokens.json`', ex: exempleDeSortie('boolean', 'misc', 'feature', 'animations') },
    { type: 'duration', sortie: 'l’objet de `tokens.json`', ex: exempleDeSortie('duration', 'motion', 'duration', 'fast') },
    { type: 'cubicBezier', sortie: 'le tableau de `tokens.json`', ex: exempleDeSortie('cubicBezier', 'motion', 'easing', 'standard') },
    { type: 'typography', sortie: 'l’objet de `tokens.json`, chaque champ en valeur finale', ex: exempleDeSortie('typography', ...corps) },
    { type: 'shadow', sortie: 'le tableau de `tokens.json`, couleurs en chaîne hexadécimale', ex: exempleDeSortie('shadow', ...carte) },
    { type: 'gradient', sortie: 'le tableau des arrêts, couleurs en chaîne hexadécimale', ex: exempleDeSortie('gradient', ...degrade) },
  ];
  const section8 = `<section id="sorties">
<h2>8. Les fichiers pour le code</h2>
<p>${avecCode('Le dépôt peut recevoir, à côté de `tokens.json`, des fichiers tirés de lui que le code emploie tels quels. La clé `sorties` de `ucm.config.json` les décrit quand le dépôt la déclare. Chaque valeur est finale : une référence est suivie jusqu’à sa valeur, mode par mode, et une couleur composée sort en sa couleur finale.')}</p>
<p>${avecCode('Avec `"decoupage": "type"`, chaque `$type` présent a son fichier, nommé d’après lui (`color.ts`, `dimension.ts`…). Avec `"decoupage": "fichier-unique"`, un seul fichier, `tokens.ts` ou `tokens.json`, porte tous les types. En TypeScript, chaque type est un export nommé `as const`. En JSON (`"format": "json"`), le fichier porte le même arbre, sans en-tête.')}</p>
<pre><code>${echapper(fichierDeCouleur.contenu.trimEnd())}</code></pre>
<p>${avecCode('L’arbre suit les chemins de `tokens.json`, groupes compris. Une clé qui n’est pas un identifiant TypeScript s’écrit entre guillemets. Un token dont la collection a des modes porte un objet avec une clé par mode, dans l’ordre de `com.ucm.axes`. Un token sans mode porte sa valeur seule. `$description` et `$extensions` ne sortent pas.')}</p>
${table(['<code>$type</code>', 'Valeur écrite', 'Exemple'], valeursDeSortie.map((entree) => ligne([`<code>${entree.type}</code>`, avecCode(entree.sortie), entree.ex], `sortie-${entree.type}`)))}
<p>${avecCode('L’en-tête ne porte ni date ni version, et deux productions sur le même `tokens.json` rendent les mêmes octets : un diff ne montre que les valeurs changées. Un token refusé (référence `null`, boucle d’alias, chaîne qui dépend des modes de deux collections, couleur `display-p3`) empêche tous les fichiers, et le refus nomme son chemin.')}</p>
</section>`;

  const sections: [string, string][] = [
    ['fichier', '1. Le fichier'], ['variables', '2. Les variables'], ['alias', '3. Les alias et les couleurs composées'], ['modes', '4. Les modes et les axes'],
    ['styles', '5. Les styles'], ['extensions', '6. Les extensions com.ucm.*'], ['absences', '7. Ce que le fichier ne contient pas'],
    ['sorties', '8. Les fichiers pour le code'],
  ];
  const page = remplir(lire(dossier, 'gabarit.html'), {
    css: lire(dossier, 'page.css'),
    sommaire: sections.map(([id, titreDeSection]) => `<li><a href="#${id}">${echapper(titreDeSection.replace(/^\d+\. /, ''))}</a></li>`).join(''),
    sections: [section1, section2, section3, section4, section5, section6, section7, section8].join('\n'),
  });
  return { page, exemples };
}

function remplir(gabarit: string, valeurs: Readonly<Record<string, string>>): string {
  const employes = new Set<string>();
  const page = gabarit.replace(/\{\{([\w-]+)\}\}/g, (_, nom: string) => {
    if (!(nom in valeurs)) throw new Error(`Le gabarit de la page des tokens demande {{${nom}}}, que generer-page-tokens.ts ne renseigne pas`);
    employes.add(nom);
    return valeurs[nom];
  });
  const inutiles = Object.keys(valeurs).filter((nom) => !employes.has(nom));
  if (inutiles.length > 0) throw new Error(`generer-page-tokens.ts renseigne ${inutiles.join(', ')} que le gabarit n'emploie pas`);
  return page;
}

/** Le contenu exact de `FORMAT-TOKENS-UCM.html`. */
export function genererPageTokens(): string {
  return construire().page;
}

/** Les exemples que la page cite, avec le chemin JSON où le moteur les a écrits : la source d'un test qui les relit dans un moteur neuf. */
export function exemplesDeLaPageTokens(): ExempleDeLaPage[] {
  return construire().exemples;
}
