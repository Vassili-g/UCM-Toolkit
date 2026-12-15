/**
 * Génère `FORMAT-TOKENS-UCM.html`, la page qui dit au développeur d'un client comment lire `tokens.json` : pour chaque propriété de Figma que
 * l'Exporter lit, le champ publié, son type DTCG, son unité, un exemple, le sens de son absence et ce qui bloque la publication.
 *
 * Les clés et les versions viennent du kit. Chaque exemple est une valeur que le moteur de l'Exporter écrit sur le fichier de démonstration
 * (`demonstration.ts`), lue par son chemin JSON : un chemin absent du document fait échouer la génération. Ce que le designer lit pour un
 * cas qui bloque vient aussi du moteur (`blocages.ts`). La prose suit `docs/format/FORMAT.md`, Partie 2, qui reste l'autorité.
 *
 * La page est autonome et n'a autorité sur rien. `genererPageTokens` ne lit que le dépôt ; seul le lancement par `npm run vues` écrit le
 * fichier. Un `{{nom}}` du gabarit sans valeur fait échouer la génération.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SELECTION_TOKENS,
  EXTENSION_STYLE_FIGMA, EXTENSION_SURCHARGES_TOKENS, EXTENSION_VERSION_TOKENS, GROUPE_STYLES_TOKENS, nomsDeGraisseConnus, poidsDeGraisse, TOKENS_FORMAT_VERSION,
} from '@ucm-kit/core/format';
import { CHAMPS_DES_STYLES } from '@ucm-kit/core/referentiel';

import { blocagesDuMoteur, type BlocageLu } from './blocages';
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
  const blocages = blocagesDuMoteur();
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
  /** La valeur d'un cas fautif : le document que le moteur écrit malgré le blocage. */
  const exempleDuCas = (id: string, ...chemin: Cle[]): string => {
    const texte = lue(blocages[id].document, `blocage:${id}`, chemin);
    const { token, suite } = legendeDuChemin(chemin);
    return `<span class="exemple"><code>${echapper(texte)}</code><span class="chemin">${echapper(token)}${suite === '' ? '' : ` : ${echapper(suite)}`}</span></span>`;
  };
  const lien = (id: string, libelle: string): string => `<a href="#bloc-${id}">${avecCode(libelle)}</a>`;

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
  const ordre = (feuille: unknown) => Object.keys(feuille as object).map((cle) => `\`${cle}\``).join(', ');
  const feuilleDeVariable = ['theme', 'action', 'primary'];
  const section1 = `<section id="fichier">
<h2>1. Le fichier</h2>
<p>${avecCode('`tokens.json` suit le module de format DTCG `2025.10`. Il s’en écarte sur trois points : `"$type": "boolean"` et `"$type": "string"`, que le module ne définit pas, et `"$value": null`, écrit quand un alias vise une variable que le fichier ne publie pas.')}</p>
<p>${avecCode(`La racine, objet JSON de premier niveau, porte d’abord \`$extensions\`, avec la version du format dans \`${EXTENSION_VERSION_TOKENS}\` (\`${TOKENS_FORMAT_VERSION}\` aujourd’hui), puis les groupes de tokens. Chaque collection de variables a son groupe. Le groupe réservé \`${GROUPE_STYLES_TOKENS}\` contient les styles locaux.`)}</p>
<p>${avecCode('Le chemin d’un token suit le préfixe normalisé de sa collection, puis le nom de la variable. Ainsi, la variable `color/blue-600` de la collection `brand` s’écrit `brand.color.blue-600`. Une référence cite ce chemin entre accolades.')}</p>
<p>${avecCode(`Une feuille contient un token. Les clés d’une variable suivent l’ordre ${ordre(lueDirecte(feuilleDeVariable))}. Celles d’un style suivent l’ordre ${ordre(lueDirecte(corps))}. L’ordre des clés ne change pas la lecture du JSON. \`$description\` reprend la description Figma quand elle n’est pas vide.`)}</p>
<pre><code>${echapper(indente({ 'brand': { color: { 'blue-600': lueDirecte(['brand', 'color', 'blue-600']) } } }))}</code></pre>
<p>${avecCode('Style Dictionary 5 lit les valeurs des variables avec ses transforms standard, sauf les durées. Son groupe `css` n’a pas de transform de durée. Enregistrez le vôtre. Il ne lit pas les styles de dégradé du groupe `styles` et écrit `[object Object]` à leur place. Enregistrez un transform ou utilisez la feuille CSS de `ucm tokens css`. Style Dictionary 4 n’en lit aucune et écrit `[object Object]` à la place, sans faire échouer le build.')}</p>
</section>`;
  exemples.push({ source: 'demonstration', chemin: ['brand', 'color', 'blue-600'], valeur: lueDirecte(['brand', 'color', 'blue-600']), affichage: 'bloc' });
  exemples.push({ source: 'demonstration', chemin: feuilleDeVariable, valeur: lueDirecte(feuilleDeVariable), affichage: 'bloc' });
  exemples.push({ source: 'demonstration', chemin: corps, valeur: lueDirecte(corps), affichage: 'bloc' });

  // ---- 2. Les variables
  const lignesDeVariables = [
    { figma: '`COLOR`', type: 'color', unite: 'aucune', ex: exemple('brand', 'color', 'blue-600', '$value'),
      regle: '`colorSpace` vaut `srgb` ou `display-p3` selon le profil colorimétrique du document. Les canaux gardent leur précision, sans arrondi.',
      absence: '`alpha` est toujours écrit. Sans profil, le fichier utilise `srgb`. Le designer reçoit un avertissement.' },
    { figma: '`FLOAT` qui mesure une longueur', type: 'dimension', unite: '`px`', ex: exemple('spacing', 'space', '4', '$value'),
      regle: 'Un `FLOAT` donne une dimension, sauf dans les deux cas suivants. Les scopes précis `FONT_SIZE`, `LINE_HEIGHT`, `LETTER_SPACING` gardent la dimension.',
      absence: 'Zéro, une fraction et une valeur négative gardent leur nombre.' },
    { figma: '`FLOAT` sans unité', type: 'number', unite: 'aucune', ex: exemple('misc', 'z-index', 'modal', '$value'),
      regle: 'Le scope est `FONT_WEIGHT`. Sinon, la variable doit être disponible dans tous les scopes et avoir un segment de chemin égal à `fontweight`, `font-weight`, `z-index` ou `aspect-ratio`, tirets ignorés. Un alias prend le type de la racine de sa chaîne.',
      absence: 'Aucune unité n’est écrite.' },
    { figma: '`FLOAT` d’opacité', type: 'number', unite: 'fraction de 0 à 1', ex: exemple('brand', 'opacity', 'scrim', '$value'),
      regle: 'La valeur Figma est divisée par 100. Ainsi, 60 s’écrit `0.6`. Cette règle vaut si le scope est `OPACITY`, si un segment du chemin vaut `opacity` sans scope précis contraire, ou si une couleur composée cite la variable comme opacité.',
      absence: 'Les valeurs de mode et de surcharge suivent la même conversion.' },
    { figma: '`STRING` dont chaque valeur est un nom de graisse', type: 'number', unite: 'poids CSS', ex: exemple('typography', 'font-weight', 'bold', '$value'),
      regle: 'Le chemin contient le segment `fontweight` ou `font-weight`, et chaque mode porte un nom de la table ci-dessous ou un alias vers une graisse.',
      absence: 'Un nom libre ou la chaîne `"700"` reste en `string`, sans conversion. La chaîne `"700"` n’est pas un nom de graisse.' },
    { figma: '`STRING` d’une famille de police', type: 'fontFamily', unite: 'aucune', ex: exemple('typography', 'font', 'family', 'body', '$value'),
      regle: 'La preuve vaut pour toutes les variables reliées à celle-ci par des alias. Un text style local lie l’une d’elles par son champ `fontFamily`, ou l’une d’elles n’offre que le scope `FONT_FAMILY`, sans conflit. Le nom du token ne décide jamais.',
      absence: 'Sans preuve d’usage, ou avec un conflit, la variable reste en `string`.' },
    { figma: 'autre `STRING`', type: 'string', unite: 'aucune', ex: exemple('typography', 'font', 'label', 'variant', '$value'),
      regle: 'Toute autre chaîne garde sa valeur Figma.', absence: 'Aucune.' },
    { figma: '`BOOLEAN`', type: 'boolean', unite: 'aucune', ex: exemple('misc', 'feature', 'animations', '$value'),
      regle: 'Le booléen est recopié. Le module DTCG ne définit pas ce type.', absence: 'Aucune.' },
    { figma: '`TIMING`', type: 'duration', unite: '`s`', ex: exemple('motion', 'duration', 'fast', '$value'),
      regle: 'Le nombre de secondes de Figma est recopié sans conversion ni arrondi.', absence: 'Aucune.' },
    { figma: '`EASING` qui décrit une courbe cubique', type: 'cubicBezier', unite: 'aucune', ex: exemple('motion', 'easing', 'standard', '$value'),
      regle: 'Les quatre points `[x1, y1, x2, y2]` sont recopiés sans arrondi. Les abscisses sont entre 0 et 1. Les ordonnées sont libres. `LINEAR` donne `[0, 0, 1, 1]`.',
      absence: lien('easing-sans-courbe', 'Un ressort, `HOLD` ou un préréglage sans points est exclu du fichier, faute de courbe.') },
  ];
  const groupesDeGraisse = new Map<number, string[]>();
  for (const nom of nomsDeGraisseConnus()) {
    const poids = poidsDeGraisse(nom);
    if (poids === null) throw new Error(`poidsDeGraisse ne reconnaît plus « ${nom} », que nomsDeGraisseConnus liste (docs/inventaire/tokens/generer-page-tokens.ts)`);
    groupesDeGraisse.set(poids, [...(groupesDeGraisse.get(poids) ?? []), nom]);
  }
  const section2 = `<section id="variables">
<h2>2. Les variables</h2>
<p>${avecCode('Le `$type` dépend du type Figma de la variable, de ses scopes et de son chemin.')}</p>
${table(['Variable Figma', '<code>$type</code>', 'Unité', 'Exemple', 'Règle', 'Absence ou exclusion'],
    lignesDeVariables.map((entree) => ligne([avecCode(entree.figma), `<code class="type">${entree.type}</code>`, avecCode(entree.unite), entree.ex, avecCode(entree.regle), entree.absence.startsWith('<a ') ? entree.absence : avecCode(entree.absence)])))}
<h3>Les noms de graisse connus</h3>
<p>${avecCode('La comparaison ignore la casse et les séparateurs. Ainsi, `Semi Bold` vaut `semibold`. La comparaison ignore `italic`, `italique` et `oblique`. Ainsi, `Bold Italic` donne 700. La comparaison ignore les mots de chasse (`Condensed`, `Expanded`, `Narrow`, `Wide`…) associés à une graisse. Ainsi, `Condensed Bold` donne 700. `Condensed` seul reste inconnu. Un nom absent de la table est inconnu. Une variable de graisse dont une valeur nomme un italique ou une chasse reste un token `string`.')}</p>
${table(['Poids', 'Noms'], [...groupesDeGraisse].map(([poids, noms]) => ligne([`<code>${poids}</code>`, noms.map((nom) => `<code>${nom}</code>`).join(', ')])))}
</section>`;

  // ---- 3. Les alias et les couleurs composées
  const section3 = `<section id="alias">
<h2>3. Les alias et les couleurs composées</h2>
${table(['Cas Figma', 'Valeur publiée', 'Exemple'], [
    ligne(['Alias vers une variable', avecCode('Une référence `{chemin}` remplace la valeur finale, quel que soit le type. Sans alias, la feuille porte la valeur directe.'), exemple('spacing', 'space', 'card', '$value')]),
    ligne(['Alias dans un mode', avecCode('La référence du mode, dans `com.ucm.modes` (section 4).'), exemple('theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS, 'dark')]),
    ligne(['Couleur composée : une couleur et une opacité, dont l’une au moins est un alias', avecCode('`$value` et chaque mode portent la couleur finale. Son `alpha` multiplie l’alpha de la couleur littérale en fin de chaîne par l’opacité de chaque couleur composée traversée. Vous pouvez lire la couleur sans les extensions.'), exemple('theme', 'overlay', 'scrim', '$value')]),
    ligne(['Les références de cette couleur composée', avecCode(`Les références restent dans \`${EXTENSION_ALIAS_OPACITE_TOKENS}\`, un objet par nom de mode. \`reference\` n’existe que si la couleur est un alias, \`opacityReference\` que si l’opacité en est un, et \`opacity\` est toujours écrite, en fraction.`), exemple('theme', 'overlay', 'scrim', '$extensions', EXTENSION_ALIAS_OPACITE_TOKENS, 'light')]),
    ligne(['Alias vers une variable supprimée, une boucle, une variable que l’Exporter écarte', avecCode('`$value: null`. La publication est refusée tant qu’une feuille publiée porte `null` (section 7).'), exempleDuCas('valeur-absente', 'brand', 'color', 'orphan', '$value')]),
  ])}
<p>${avecCode('La résolution D2 traite les alias vers une variable exclue par le designer ou portée par une library décochée. La feuille cite la première variable publiée de la chaîne. À défaut, elle porte la valeur finale dans la forme de son `$type`.')}
${avecCode('D2 ne couvre pas les variables écartées par l’Exporter pour collision de chemin ou `EASING` sans courbe cubique. Un alias vers ces variables garde `$value: null`.')}</p>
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
<p>${avecCode(`\`$value\` porte la valeur du mode par défaut. Dans l’exemple, la collection \`theme\` a deux modes, \`${axeDuTheme.modes.join('` et `')}\`. \`$value\` porte la valeur du mode \`${axeDuTheme.default}\`.`)}</p>
<p>${avecCode(`Chaque mode se lit dans \`${EXTENSION_MODES_TOKENS}\`, sous son nom normalisé, dans la forme de \`$value\` définie par le \`$type\` de la feuille. Une collection à un seul mode ne publie que \`$value\`, sauf quand elle est un axe.`)}</p>
<p>${avecCode(`La racine déclare les axes dans \`${EXTENSION_AXES_TOKENS}\` : pour chaque axe, sa liste ordonnée de \`modes\` et son mode par défaut dans \`default\`. Lisez \`default\` sans déduire le mode par défaut de l’ordre. Chaque feuille d’un axe le nomme dans \`${EXTENSION_AXE_TOKENS}\`.`)}</p>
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
  interface LigneDeStyle { champ?: string; figma: string; publie: string; type: string; unite: string; ex: string; absence: string; bloque: string }
  const sansBlocage = 'Aucun.';
  const lignesDeStyle = (sorte: keyof typeof CHAMPS_DES_STYLES | undefined, id: string, entrees: readonly LigneDeStyle[]): string[] => entrees.map((entree) => {
    const libelle = sorte !== undefined && entree.champ !== undefined ? ` (« ${champDeStyle(sorte, entree.champ)} »)` : '';
    return ligne([avecCode(entree.figma) + libelle, avecCode(entree.publie), `<code class="type">${entree.type}</code>`, avecCode(entree.unite), entree.ex, avecCode(entree.absence), entree.bloque.startsWith('<a ') || entree.bloque === sansBlocage ? entree.bloque : avecCode(entree.bloque)], entree.champ === undefined ? undefined : `${id}-${entree.champ}`);
  });
  const entetesDeStyle = ['Propriété Figma', 'Champ publié', 'Type DTCG', 'Unité', 'Exemple', 'Absence', 'Ce qui bloque le style'];
  const valeurEnDur = lien('valeur-en-dur', 'Valeur en dur en structure UCM');

  const texteDeStyle: LigneDeStyle[] = [
    { champ: 'fontFamily', figma: '`fontName.family`', publie: '`$value.fontFamily`', type: 'fontFamily', unite: 'aucune', ex: exemple(...titre, '$value', 'fontFamily'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'fontSize', figma: '`fontSize`', publie: '`$value.fontSize`', type: 'dimension', unite: '`px`', ex: exemple(...titre, '$value', 'fontSize'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'fontStyle', figma: '`fontName.style`', publie: '`$value.fontWeight`, et `fontStyle` dans `com.ucm.figmaStyle`', type: 'number', unite: 'poids CSS',
      ex: `${exemple(...titre, '$value', 'fontWeight')}${exemple(...extStyle(...titre), 'fontStyle')}`,
      absence: '`fontStyle` absent de `com.ucm.figmaStyle` : le style de police est `Regular`, ou `fontWeight` cite une variable de graisse et le style ne nomme ni italique ni chasse.', bloque: lien('graisse-inconnue', 'Nom de graisse inconnu de la table') },
    { champ: 'lineHeight', figma: '`lineHeight`', publie: '`$value.lineHeight`, et `lineHeight` dans `com.ucm.figmaStyle` quand le rapport vient de pixels', type: 'number', unite: 'rapport à la taille',
      ex: `${exemple(...corps, '$value', 'lineHeight')}${exemple(...extStyle(...corps), 'lineHeight')}`,
      absence: '`lineHeight` absent de `com.ucm.figmaStyle` : l’interligne Figma était en pourcentage.', bloque: lien('interligne-auto', 'Interligne `AUTO`') },
    { champ: 'letterSpacing', figma: '`letterSpacing`', publie: '`$value.letterSpacing`, et `letterSpacing` dans `com.ucm.figmaStyle` s’il n’est pas nul', type: 'dimension', unite: '`px`',
      ex: `${exemple(...corps, '$value', 'letterSpacing')}${exemple(...extStyle(...corps), 'letterSpacing')}`,
      absence: '`letterSpacing` absent de `com.ucm.figmaStyle` : l’espacement valait 0.', bloque: lien('champ-absent', 'Champ absent ou illisible') },
    { champ: 'paragraphSpacing', figma: '`paragraphSpacing`', publie: '`paragraphSpacing` dans `com.ucm.figmaStyle`', type: 'number', unite: 'nombre de Figma, recopié',
      ex: exemple(...extStyle(...titre), 'paragraphSpacing'), absence: 'La valeur par défaut de Figma est 0.', bloque: sansBlocage },
    { champ: 'paragraphIndent', figma: '`paragraphIndent`', publie: '`paragraphIndent` dans `com.ucm.figmaStyle`', type: 'number', unite: 'nombre de Figma, recopié',
      ex: exemple(...extStyle(...lienTexte), 'paragraphIndent'), absence: 'La valeur par défaut de Figma est 0.', bloque: sansBlocage },
    { figma: '`textCase`', publie: '`textCase` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...titre), 'textCase'),
      absence: 'La valeur par défaut de Figma est `ORIGINAL`.', bloque: sansBlocage },
    { figma: '`textDecoration`', publie: '`textDecoration` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...lienTexte), 'textDecoration'),
      absence: 'La valeur par défaut de Figma est `NONE`.', bloque: sansBlocage },
    { figma: '`leadingTrim`', publie: '`leadingTrim` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...titre), 'leadingTrim'),
      absence: 'La valeur par défaut de Figma est `NONE`.', bloque: sansBlocage },
    { figma: '`description`', publie: '`$description`', type: 'string', unite: 'aucune', ex: exemple(...corps, '$description'),
      absence: 'Absent quand la description est vide.', bloque: sansBlocage },
  ];
  const ombreDeStyle: LigneDeStyle[] = [
    { champ: 'color', figma: '`color`', publie: '`$value[i].color`', type: 'color', unite: 'aucune', ex: exemple(...carte, '$value', 1, 'color'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'offsetX', figma: '`offset.x`', publie: '`$value[i].offsetX`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 0, 'offsetX'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'offsetY', figma: '`offset.y`', publie: '`$value[i].offsetY`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 0, 'offsetY'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'radius', figma: '`radius`', publie: '`$value[i].blur`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 1, 'blur'),
      absence: 'Toujours écrit.', bloque: `${lien('champ-absent', 'Champ absent ou illisible')}. ${valeurEnDur}.` },
    { champ: 'spread', figma: '`spread`', publie: '`$value[i].spread`', type: 'dimension', unite: '`px`', ex: exemple(...carte, '$value', 1, 'spread'),
      absence: 'Toujours écrit. Sans valeur Figma, il vaut `0`.', bloque: valeurEnDur },
    { figma: '`type` : `DROP_SHADOW` ou `INNER_SHADOW`', publie: '`$value[i].inset`', type: 'boolean', unite: 'aucune', ex: `${exemple(...carte, '$value', 0, 'inset')}${exemple(...carte, '$value', 1, 'inset')}`,
      absence: 'Toujours écrit.', bloque: lien('flou-de-calque', 'Un effet de flou, de calque ou d’arrière-plan') },
    { figma: '`blendMode`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Seul le mode « Normal » se publie.', bloque: lien('ombre-hors-normal', 'Un mode de fusion autre que « Normal »') },
    { figma: '`showShadowBehindNode`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Seule l’ombre cachée derrière les zones transparentes se publie.', bloque: lien('ombre-derriere-les-transparences', 'Une ombre visible derrière les zones transparentes') },
    { figma: '`visible`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Un effet masqué est exclu sans avertissement.', bloque: sansBlocage },
  ];
  const degradeDeStyle: LigneDeStyle[] = [
    { figma: '`gradientStops[i].color`', publie: '`$value[i].color`', type: 'color', unite: 'aucune', ex: exemple(...degrade, '$value', 1, 'color'),
      absence: 'Toujours écrit.', bloque: valeurEnDur },
    { figma: '`gradientStops[i].position`', publie: '`$value[i].position`', type: 'number', unite: 'fraction de 0 à 1', ex: exemple(...degrade, '$value', 1, 'position'),
      absence: 'Toujours écrit.', bloque: sansBlocage },
    { figma: '`type`', publie: '`gradientType` dans `com.ucm.figmaStyle`', type: 'string', unite: 'aucune', ex: exemple(...extStyle(...degrade), 'gradientType'),
      absence: 'Toujours écrit.', bloque: sansBlocage },
    { figma: '`gradientTransform`', publie: '`gradientTransform` dans `com.ucm.figmaStyle`', type: 'array', unite: 'matrice 2 × 3 de Figma', ex: exemple(...extStyle(...degrade), 'gradientTransform'),
      absence: 'Absent quand Figma ne donne pas la matrice.', bloque: sansBlocage },
    { figma: '`paints`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Un style de dégradé porte une seule peinture visible.', bloque: lien('plusieurs-peintures', 'Plusieurs peintures visibles') },
    { figma: '`blendMode`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Seul le mode « Normal » se publie.', bloque: lien('degrade-hors-normal', 'Un mode de fusion autre que « Normal »') },
    { figma: '`opacity`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Une opacité de 100 % ne change rien.', bloque: lien('opacite-du-degrade', 'Une opacité de dégradé différente de 100 %') },
    { figma: '`visible`', publie: 'aucun', type: 'aucun', unite: 'aucune', ex: 'aucun', absence: 'Une peinture masquée est exclue sans avertissement.', bloque: sansBlocage },
  ];
  const interlignePx = lueDirecte(extStyle(...corps))?.lineHeight?.value as number;
  const taillePx = (lueDirecte(['typography', 'font', 'size', 'body', '$value']) as { value: number }).value;
  const interlignePct = lueDirecte(['styles', 'typography', 'titre', 'section', '$value', 'lineHeight']) as number;
  const espacement = lueDirecte(extStyle(...corps))?.letterSpacing?.value as number;
  const espacementPx = (lueDirecte([...corps, '$value', 'letterSpacing']) as { value: number }).value;
  const section5 = `<section id="styles">
<h2>5. Les styles</h2>
<p>${avecCode(`Le groupe réservé \`${GROUPE_STYLES_TOKENS}\` contient les styles locaux de Figma, par sorte : \`typography\`, \`shadow\` et \`gradient\`. Les dossiers du nom Figma deviennent des groupes normalisés. Le style \`Corps/Texte\` donne \`styles.typography.corps.texte\`.`)}</p>
<p>${avecCode('Un champ lié à une variable cite son token par une référence `{chemin}`. Un champ sans liaison est une valeur en dur, sauf une valeur nulle (`0`), qui n’est jamais en dur. En structure libre, cette valeur est publiée avec un constat « à vérifier ». En structure UCM, elle bloque la publication. Un fichier déclare sa structure UCM avec UCM Architect. Sans déclaration, il est en structure libre.')}</p>
<p>${avecCode('Un effet ou une peinture masqué ne se publie pas. Un style de peinture sans dégradé reste hors du fichier. `$extensions["com.ucm.figmaStyle"]` contient les réglages sans champ DTCG qui diffèrent des valeurs par défaut de Figma. Les clés gardent les noms de Figma.')}</p>
<h3>Les textes</h3>
<p>${avecCode('Le `$value` d’un style de texte a cinq champs : `fontFamily`, `fontSize`, `fontWeight`, `lineHeight` et `letterSpacing`. `fontWeight` cite une variable de graisse seulement si son token est publié en `number`. Sinon, `fontWeight` porte le poids de la table de la section 2. `fontStyle` garde alors la référence. Quand `fontWeight` cite une variable de graisse, `fontStyle` garde le nom d’un style italique ou d’une chasse, que la variable ne porte pas. Quand la graisse et le style sont reliés à deux variables, `fontStyle` cite la variable de style. La chasse se lit dans ce nom par `chasseDuStyle` de `@ucm-kit/core/format` : `Condensed Bold` donne `condensed`, la valeur CSS de `font-stretch`.')}</p>
<ul>
<li>${avecCode(`L’interligne en pixels est divisé par la taille : ${interlignePx} px sur ${taillePx} px donnent \`${(lueDirecte([...corps, '$value', 'lineHeight']) as number)}\`.`)}</li>
<li>${avecCode(`L’interligne en pourcentage est divisé par 100 : ${interlignePct * 100} % donnent \`${interlignePct}\`.`)}</li>
<li>${avecCode(`L’espacement des lettres en pourcentage devient la taille multipliée par ce pourcentage, divisé par 100 : ${espacement} % de ${taillePx} px donnent \`${espacementPx} px\`.`)}</li>
</ul>
${table(entetesDeStyle, lignesDeStyle('texte', 'texte', texteDeStyle))}
<h3>Les ombres</h3>
<p>${avecCode('Le `$value` d’une ombre est un tableau qui suit l’ordre des effets de Figma. Chaque élément porte `color`, `offsetX`, `offsetY`, `blur`, `spread` et `inset`. `inset` vaut `true` pour une ombre interne et `false` pour une ombre portée. Le rayon de Figma devient `blur`.')}</p>
${table(entetesDeStyle, lignesDeStyle('ombre', 'ombre', ombreDeStyle))}
<h3>Les dégradés</h3>
<p>${avecCode('Le `$value` d’un dégradé est un tableau ordonné d’arrêts. Chaque arrêt porte une `color` et une `position` entre 0 et 1. Un style de dégradé contient une seule peinture visible. Plusieurs peintures ne forment pas un seul token.')}</p>
${table(entetesDeStyle, lignesDeStyle(undefined, 'degrade', degradeDeStyle))}
<p>${avecCode('Un style est refusé si son chemin normalisé est celui d’un autre style ou d’un dossier. La règle des collisions de variables s’applique (section 7).')}</p>
</section>`;

  // ---- 6. Les extensions
  const extensionsDuKit: { cle: string; ou: string; porte: string; absente: string; ex?: string }[] = [
    { cle: EXTENSION_VERSION_TOKENS, ou: 'racine', porte: 'Le numéro de version du format est un entier positif.',
      absente: 'Le fichier précède les versions décrites ici.', ex: exemple('$extensions', EXTENSION_VERSION_TOKENS) },
    { cle: EXTENSION_AXES_TOKENS, ou: 'racine, après la version', porte: 'Les axes : pour chaque préfixe de collection, `modes`, `default` et, pour les collections étendues, `extensions`.',
      absente: 'Aucune feuille ne porte de modes. La valeur est `{}` quand l’Exporter écarte tous les axes.', ex: exemple('$extensions', EXTENSION_AXES_TOKENS) },
    { cle: EXTENSION_SELECTION_TOKENS, ou: 'racine, après les axes', porte: 'Les collections, les libraries et les styles cochés ou exclus par le designer. Un lecteur de `tokens.json` l’ignore.',
      absente: 'L’export n’a pas de sélection.', ex: exemple('$extensions', EXTENSION_SELECTION_TOKENS, 'collections', 0) },
    { cle: EXTENSION_ID_TOKENS, ou: 'feuille de variable, première clé de `$extensions`', porte: 'La `key` Figma identifie la variable dans sa library et dans le fichier qui la consomme.',
      absente: 'La variable n’a pas de `key`.', ex: exemple('brand', 'color', 'blue-600', '$extensions', EXTENSION_ID_TOKENS) },
    { cle: EXTENSION_AXE_TOKENS, ou: 'feuille d’un axe', porte: 'Le nom de l’axe de la feuille.',
      absente: 'La collection n’est pas un axe, ou l’Exporter a écarté son axe.', ex: exemple('theme', 'surface', 'background', '$extensions', EXTENSION_AXE_TOKENS) },
    { cle: EXTENSION_MODES_TOKENS, ou: 'feuille d’un axe', porte: 'La valeur de chaque mode, sous son nom normalisé.',
      absente: 'La collection n’a qu’un mode et n’est pas un axe.', ex: exemple('theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS) },
    { cle: EXTENSION_SURCHARGES_TOKENS, ou: 'feuille surchargée par une collection étendue', porte: 'Les surcharges sont classées par extension, puis par mode : `{ "marque-b": { "dark": "{palette.bleu-nuit}" } }`. Les collections étendues de Figma demandent le plan Enterprise. Leur lecture est expérimentale.',
      absente: 'Aucune collection étendue ne surcharge la feuille.' },
    { cle: EXTENSION_ALIAS_OPACITE_TOKENS, ou: 'feuille de couleur composée', porte: 'Les références de la couleur composée et son opacité, par mode (section 3).',
      absente: 'La valeur n’est pas une couleur composée.', ex: exemple('theme', 'overlay', 'scrim', '$extensions', EXTENSION_ALIAS_OPACITE_TOKENS, 'light') },
    { cle: EXTENSION_STYLE_FIGMA, ou: 'feuille de style', porte: 'Les réglages de Figma sans champ DTCG (section 5).',
      absente: 'Tous les réglages ont leur valeur par défaut de Figma.', ex: exemple(...extStyle(...titre)) },
  ];
  const section6 = `<section id="extensions">
<h2>6. Les extensions <code>com.ucm.*</code></h2>
<p>${avecCode('Le module DTCG prévoit `$extensions`. Le préfixe `com.ucm` appartient à UCM. Vous pouvez ignorer `$extensions` pour lire les valeurs. `$value` porte la valeur finale, y compris pour une couleur composée.')}</p>
${table(['Clé', 'Emplacement', 'Contenu', 'Sens de l’absence', 'Exemple'], extensionsDuKit.map((entree) => ligne([`<code>${entree.cle}</code>`, avecCode(entree.ou), avecCode(entree.porte), avecCode(entree.absente), entree.ex ?? 'aucun'], `extension-${entree.cle}`)))}
</section>`;

  // ---- 7. Ce qui bloque la publication
  const casDeBlocage: { id: string; cas: string; effet: string }[] = [
    { id: 'valeur-absente', cas: 'Une feuille publiée porte `null` dans `$value`, un mode ou une surcharge : alias vers une variable supprimée, boucle d’alias, mode sans valeur.', effet: 'Aucun fichier. La publication et le téléchargement sont refusés.' },
    { id: 'collision-de-chemin', cas: 'Deux variables publiées donnent le même chemin.', effet: 'Aucun fichier. L’Exporter garde la première variable, écarte l’autre et refuse tout alias vers elle.' },
    { id: 'feuille-et-groupe', cas: 'Le chemin d’une variable sert aussi de groupe à une autre.', effet: 'Aucun fichier. La seconde variable est écartée, comme dans une collision de chemin.' },
    { id: 'prefixe-reserve', cas: `Le préfixe d’une collection publiée est \`${GROUPE_STYLES_TOKENS}\`, ou \`${GROUPE_STYLES_TOKENS}\` suivi d’autres segments. \`stylesheet\` et \`theme.styles\` restent admis.`, effet: 'Aucun fichier.' },
    { id: 'cible-illisible', cas: 'Figma renvoie une variable de library sans pouvoir la lire. Une valeur publiée la cite dans sa chaîne. Une cible que seule une collection exclue atteint ne bloque rien.', effet: 'Aucun fichier. La cible illisible empêche un export correct.' },
    { id: 'prefixe-partage', cas: 'Une collection de library publiée a le même préfixe qu’une autre collection publiée.', effet: 'Aucun fichier. Les variables des deux collections seraient indiscernables.' },
    { id: 'modes-perdus', cas: 'Une collection exclue a plusieurs modes, et une variable publiée d’une collection qui n’a pas ces modes la cite.', effet: 'Aucun fichier. Il ne garderait que la valeur d’un mode.' },
    { id: 'valeur-en-dur', cas: 'En structure UCM, un champ de style n’est lié à aucune variable. En structure libre, le style est publié avec un constat « à vérifier ».', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'interligne-auto', cas: 'L’interligne d’un style de texte est `AUTO`, que DTCG ne représente pas.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'graisse-inconnue', cas: 'Le nom du style de police ne figure pas dans la table des graisses.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'champ-absent', cas: 'Un champ requis du style est absent ou illisible.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'flou-de-calque', cas: 'Un style d’effet contient un flou de calque ou d’arrière-plan.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'ombre-hors-normal', cas: 'Une ombre n’est pas en mode de fusion « Normal ».', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'ombre-derriere-les-transparences', cas: 'Une ombre est visible derrière les zones transparentes.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'opacite-du-degrade', cas: 'Un dégradé a une opacité différente de 100 %.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'degrade-hors-normal', cas: 'Un dégradé n’est pas en mode de fusion « Normal ».', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'plusieurs-peintures', cas: 'Un style de dégradé porte plusieurs peintures visibles.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'modes-du-style', cas: 'Une valeur finale change entre les modes d’une collection exclue, et la résolution de l’alias perd cette différence.', effet: 'Le style est exclu. Le fichier est bloqué jusqu’à correction.' },
    { id: 'easing-sans-courbe', cas: 'Une variable `EASING` est un ressort, un `HOLD`, une courbe personnalisée sans ses quatre points, une abscisse hors de 0 à 1, ou un préréglage dont l’API ne joint pas les points. La publication continue.', effet: 'La variable est exclue. Tout alias qui la vise vaut `null` et bloque le fichier.' },
  ];
  const identifiantsDesCas = new Set(casDeBlocage.map(({ id }) => id));
  for (const id of Object.keys(blocages)) if (!identifiantsDesCas.has(id)) throw new Error(`Le cas de blocage « ${id} » n'a pas de ligne dans la page (docs/inventaire/tokens/generer-page-tokens.ts)`);
  const message = (cas: BlocageLu) => [cas.titre, ...(cas.elements.length === 0 ? [] : [`${cas.elements.join(' ; ')}.`]), cas.impact].map(echapper).join(' ');
  const section7 = `<section id="blocages">
<h2>7. Ce qui bloque la publication</h2>
<p>${avecCode('La publication et le téléchargement sont bloqués jusqu’à correction du fichier Figma par le designer. Chaque message vient de l’Exporter appliqué à un fichier fautif. Les noms cités viennent de ce fichier.')}</p>
${table(['Le cas', 'Ce que le designer voit', 'Ce que le développeur ne reçoit pas'], casDeBlocage.map(({ id, cas, effet }) => ligne([avecCode(cas), message(blocages[id]), avecCode(effet)], `bloc-${id}`)))}
</section>`;

  // ---- 8. Le fichier complet
  const section8 = `<section id="exemple">
<h2>8. Le fichier complet</h2>
<p>${avecCode('L’Exporter produit ce `tokens.json` complet depuis le fichier Figma de démonstration. Toutes les collections et tous les styles sont cochés. Les collections sont `brand`, `spacing`, `typography`, `misc`, `motion` et `theme`.')}</p>
<pre><code>${echapper(indente(document))}</code></pre>
</section>`;

  const sections: [string, string][] = [
    ['fichier', '1. Le fichier'], ['variables', '2. Les variables'], ['alias', '3. Les alias et les couleurs composées'], ['modes', '4. Les modes et les axes'],
    ['styles', '5. Les styles'], ['extensions', '6. Les extensions com.ucm.*'], ['blocages', '7. Ce qui bloque la publication'], ['exemple', '8. Le fichier complet'],
  ];
  const page = remplir(lire(dossier, 'gabarit.html'), {
    css: lire(dossier, 'page.css'),
    version: `<code>${TOKENS_FORMAT_VERSION}</code>`,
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
