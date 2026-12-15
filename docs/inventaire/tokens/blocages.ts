/**
 * Ce que le designer lit quand l'Exporter refuse une publication ou écarte un token, tiré du moteur : chaque cas fabrique un petit fichier
 * Figma fautif, l'exporte, et garde le point que le moteur écrit. Un cas qui ne produit plus son point, ou qui change de gravité, fait
 * échouer la génération de `FORMAT-TOKENS-UCM.html`.
 */
import { cocherUneCollection, cocherUneLibrary, rapprocherLeChoix, type EtatDuChoix } from '../../../packages/plugin-exporter/src/tokens/choix';
import { releverLesCollections, type ConstatDeCollection } from '../../../packages/plugin-exporter/src/tokens/collections';
import { construireLesTokens, type LectureDesVariables } from '../../../packages/plugin-exporter/src/tokens/exportTokens';
import { TEXTES } from '../../../packages/plugin-exporter/src/ui/textes';
import { lectureDuFichier } from '../../../packages/plugin-exporter/tests/aides/lectureDuFichier';
import { alias, collection, collectionDistante, rgba, variable, variableDistante } from '../../../packages/plugin-exporter/tests/fichierDeVariables';

/** Ce que le designer lit pour un cas : le titre du point, son impact, si la publication est refusée, et le document que le moteur écrit malgré tout. */
export interface BlocageLu { readonly titre: string; readonly elements: readonly string[]; readonly impact: string; readonly bloque: boolean; readonly document: Record<string, any> }

const commun = (id: string, name: string) => ({ id, key: `cle-${id}`, name, description: '', remote: false });
const effet = (champs: object) => ({ type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.2), offset: { x: 0, y: 4 }, radius: 8, spread: 0, visible: true, blendMode: 'NORMAL', boundVariables: {}, ...champs });

/** Un style de texte dont tout est lié ou lisible, sauf les champs que `champs` change. */
const texte = (champs: object) => ({
  ...commun('t', 'Corps/Texte'), fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16, lineHeight: { unit: 'PERCENT', value: 150 },
  letterSpacing: { unit: 'PERCENT', value: 0 }, textCase: 'ORIGINAL', textDecoration: 'NONE', paragraphSpacing: 0, paragraphIndent: 0, leadingTrim: 'NONE',
  boundVariables: {}, ...champs,
}) as unknown as TextStyle;
const ombres = (...effects: object[]) => ({ ...commun('e', 'Elevation/Carte'), boundVariables: {}, effects }) as unknown as EffectStyle;
const degrade = (champs: object) => ({ ...commun('p', 'Fond/Degrade'), boundVariables: {}, paints: [{ type: 'GRADIENT_LINEAR', visible: true, opacity: 1, blendMode: 'NORMAL',
  gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: rgba(0, 0, 0, 1), boundVariables: {} }, { position: 1, color: rgba(1, 1, 1, 1), boundVariables: {} }], ...champs }] }) as unknown as PaintStyle;

const aucuneVariable = () => ({ collections: [], variables: [] as Variable[] });
const avecStyles = (styles: { textStyles?: TextStyle[]; effectStyles?: EffectStyle[]; paintStyles?: PaintStyle[] }, plus: Partial<LectureDesVariables> = {}) =>
  lectureDuFichier({ ...aucuneVariable(), textStyles: [], ...styles }, plus);

interface Cas { readonly constat?: ConstatDeCollection['genre']; readonly lecture: LectureDesVariables; readonly choix?: (etat: EtatDuChoix) => EtatDuChoix; readonly porte: (titre: string) => boolean; readonly bloque: boolean }

const choixDe = (lecture: LectureDesVariables, changer: (etat: EtatDuChoix) => EtatDuChoix = (etat) => etat): EtatDuChoix =>
  changer(rapprocherLeChoix(releverLesCollections(lecture), null));

/** Le point du moteur qui répond à `porte`. Un seul point doit y répondre, avec la gravité attendue. */
function lire(id: string, cas: Cas): BlocageLu {
  if (cas.constat !== undefined) {
    // Une cible de library illisible n'est pas un point du fichier : le relevé des collections la constate, et la carte porte ce texte.
    const constats = releverLesCollections(cas.lecture).constats.filter(({ genre }) => genre === cas.constat);
    if (constats.length !== 1 || constats[0].bloquant !== cas.bloque) throw new Error(`Le cas « ${id} » devrait produire un constat de collection ${cas.bloque ? 'bloquant' : 'non bloquant'} (docs/inventaire/tokens/blocages.ts)`);
    const textes = TEXTES.constats.collection[cas.constat];
    return { titre: textes.quoi, elements: [], impact: textes.consequence, bloque: cas.bloque, document: JSON.parse(construireLesTokens(cas.lecture).content) };
  }
  const sortie = construireLesTokens(cas.lecture, cas.choix === undefined ? undefined : choixDe(cas.lecture, cas.choix));
  const points = [...sortie.parties.values()].filter((point) => cas.porte(point.titre));
  if (points.length !== 1) throw new Error(`Le cas « ${id} » devrait produire un point, il en produit ${points.length} (docs/inventaire/tokens/blocages.ts)`);
  const [point] = points;
  if ((point.severite === 'danger') !== cas.bloque) throw new Error(`Le cas « ${id} » ${cas.bloque ? 'ne bloque plus' : 'bloque désormais'} la publication (docs/inventaire/tokens/blocages.ts)`);
  return { titre: point.titre, elements: point.elements ?? [], impact: point.impact, bloque: cas.bloque, document: JSON.parse(sortie.content) };
}

/** Les cas, par identifiant. Chaque identifiant est celui d'une ligne de la page. */
function lesCas(): Readonly<Record<string, Cas>> {
  const doublon = collection('doublon', 'spacing', ['Default']);
  const groupe = collection('groupe', 'sizing', ['Default']);
  const reservee = collection('reservee', 'styles', ['Default']);
  const absente = collection('absente', 'brand', ['Default']);
  const mouvement = collection('mouvement', 'motion', ['Default']);
  const exclue = collection('exclue', 'primitives', ['Light', 'Dark']);
  const unique = collection('unique', 'components', ['Default']);
  const dimensions = collection('dimensions', 'sizes', ['Compact', 'Large']);
  const locale = collection('locale', 'brand', ['Default']);
  const distante = collectionDistante('distante', 'brand', ['Default'], 'cle-distante');
  const cible = variableDistante(distante, 'VariableID:cible/1', 'color/primary', 'COLOR', [rgba(0, 0, 1, 1)], 'cle-cible');
  const illisible = collectionDistante('illisible', 'shared', ['Default'], 'cle-illisible');
  const cibleIllisible = variableDistante(illisible, 'VariableID:cible/2', 'color/muted', 'COLOR', [alias('VariableID:absente/1')], 'cle-muette');

  const fichier = (collections: VariableCollection[], variables: Variable[], plus: Partial<LectureDesVariables> = {}) => lectureDuFichier({ collections, variables, textStyles: [] }, plus);
  const dimension = variable(dimensions, 'taille', 'size/body', 'FLOAT', [14, 18]);

  return {
    'valeur-absente': { bloque: true, porte: (t) => t.includes('pas de valeur dans un mode'),
      lecture: fichier([absente], [variable(absente, 'orpheline', 'color/orphan', 'COLOR', [alias('VariableID:supprimee/1')])]) },
    'collision-de-chemin': { bloque: true, porte: (t) => t.startsWith('Deux variables donnent le même nom'),
      lecture: fichier([doublon], [variable(doublon, 'a', 'space/4', 'FLOAT', [16]), variable(doublon, 'b', 'Space/4', 'FLOAT', [32])]) },
    'feuille-et-groupe': { bloque: true, porte: (t) => !t.startsWith('Deux variables donnent le même nom') && !t.includes('pas de valeur'),
      lecture: fichier([groupe], [variable(groupe, 'a', 'space', 'FLOAT', [16]), variable(groupe, 'b', 'space/4', 'FLOAT', [32])]) },
    'prefixe-reserve': { bloque: true, porte: (t) => t.includes('nom réservé'),
      lecture: fichier([reservee], [variable(reservee, 'a', 'size', 'FLOAT', [16])]) },
    'prefixe-partage': { bloque: true, porte: (t) => t.startsWith('Des collections donnent le même début de nom'),
      lecture: fichier([locale], [variable(locale, 'source', 'color/action', 'COLOR', [alias(cible.id)])], { collectionsDistantes: [distante], variablesDistantes: [cible] }),
      choix: (etat) => cocherUneLibrary(etat, 'cle-distante', true) },
    'cible-illisible': { bloque: true, porte: () => true, constat: 'variable-de-library-illisible',
      lecture: fichier([locale], [variable(locale, 'source', 'color/action', 'COLOR', [alias(cibleIllisible.id)])],
        { collectionsDistantes: [illisible], variablesDistantes: [cibleIllisible], variablesIllisibles: new Set(['VariableID:absente/1']) }) },
    'modes-perdus': { bloque: true, porte: (t) => t.includes('sans tous ses modes'),
      lecture: fichier([exclue, unique], [variable(exclue, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)]), variable(unique, 'bouton', 'button/bg', 'COLOR', [alias('rouge')])]),
      choix: (etat) => cocherUneCollection(etat, 'exclue', false) },
    'valeur-en-dur': { bloque: true, porte: (t) => t.includes('taille : sa valeur est en dur'),
      lecture: avecStyles({ textStyles: [texte({})] }, { structure: 'ucm' }) },
    'interligne-auto': { bloque: true, porte: (t) => t.includes('interligne : la valeur « Auto »'),
      lecture: avecStyles({ textStyles: [texte({ lineHeight: { unit: 'AUTO' } })] }) },
    'graisse-inconnue': { bloque: true, porte: (t) => t.includes('ne donne aucune graisse connue'),
      lecture: avecStyles({ textStyles: [texte({ fontName: { family: 'Inter', style: 'Display' } })] }) },
    'champ-absent': { bloque: true, porte: (t) => t.includes('sa valeur est illisible'),
      lecture: avecStyles({ textStyles: [texte({ fontSize: undefined, fontName: { family: 'Inter', style: 'Regular' } })] }) },
    'flou-de-calque': { bloque: true, porte: (t) => t.includes('flou de calque'),
      lecture: avecStyles({ effectStyles: [ombres(effet({}), { type: 'LAYER_BLUR', radius: 6, visible: true })] }) },
    'ombre-hors-normal': { bloque: true, porte: (t) => t.includes('mode de fusion'),
      lecture: avecStyles({ effectStyles: [ombres(effet({ blendMode: 'MULTIPLY' }))] }) },
    'ombre-derriere-les-transparences': { bloque: true, porte: (t) => t.includes('derrière les zones transparentes'),
      lecture: avecStyles({ effectStyles: [ombres(effet({ showShadowBehindNode: true }))] }) },
    'opacite-du-degrade': { bloque: true, porte: (t) => t.includes('opacité du dégradé'),
      lecture: avecStyles({ paintStyles: [degrade({ opacity: 0.5 })] }) },
    'degrade-hors-normal': { bloque: true, porte: (t) => t.includes('Fond/Degrade') && t.includes('mode de fusion'),
      lecture: avecStyles({ paintStyles: [degrade({ blendMode: 'MULTIPLY' })] }) },
    'plusieurs-peintures': { bloque: true, porte: (t) => t.includes('plusieurs peintures'),
      lecture: avecStyles({ paintStyles: [{ ...degrade({}), paints: [...degrade({}).paints, ...degrade({}).paints] } as unknown as PaintStyle] }) },
    'modes-du-style': { bloque: true, porte: (t) => t.includes('change entre les modes'),
      lecture: lectureDuFichier({ collections: [dimensions], variables: [dimension], textStyles: [texte({ boundVariables: { fontSize: alias('taille') } })] }),
      choix: (etat) => cocherUneCollection(etat, 'dimensions', false) },
    'easing-sans-courbe': { bloque: false, porte: (t) => t.startsWith('Variable « easing/hold »'),
      lecture: fichier([mouvement], [variable(mouvement, 'tenue', 'easing/hold', 'EASING', [{ type: 'HOLD' } as MotionEasing])]) },
  };
}

/** Les cas lus dans le moteur, par identifiant. */
export function blocagesDuMoteur(): Readonly<Record<string, BlocageLu>> {
  return Object.fromEntries(Object.entries(lesCas()).map(([id, cas]) => [id, lire(id, cas)]));
}
