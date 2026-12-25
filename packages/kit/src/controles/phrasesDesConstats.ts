/**
 * La phrase d'un constat de composant, en morceaux : ce qui est constaté (`quoi`), sa conséquence et le geste à faire. Le calcul ne touche
 * ni au DOM ni à Figma. Les mots sont dans `textesDesConstats.ts` ; ce fichier choisit la phrase d'après le code et les faits du constat,
 * et cite chaque variante, layer, mode ou pièce par la mention du kit.
 *
 * Les codes du kit dont les faits donnent une phrase précise ont leur phrase ici. Un constat du moteur de l'exporteur dit lui-même ce
 * qu'il y a à faire (`titre`, `action`, `calque`, `elements`) : `phraseDeConstat` rend alors `null`, et le plugin garde ce titre.
 *
 * Le contexte (`ContexteDePhrase`) est en données pures : le composant, ses variants, le nom de ses layers et les liaisons du variant que
 * la vue lit. Un plugin le remplit, le kit ne dépend d'aucun type de plugin. Le lieu (ligne Où) se calcule chez le plugin, qui connaît
 * le relevé : `LieuDePhrase` dit seulement lequel.
 *
 * Trois faits que le kit ne rend pas encore complètent une mesure de texte ou d'icône : `premierPlan` et `fond` (la paire mesurée,
 * deux couleurs hexadécimales, le fond déjà composé) et `rapports` (les autres modes mesurés, un texte JSON de paires
 * `[étiquette du mode, rapport]`). Sans eux la mesure s'écrit sans échantillon, et les autres modes se réduisent à leur nombre.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */
import { sansSuffixeDePropriete } from '../format/names.js';
import { ecrireContraste, ecrireSeuil } from '../emplois/contraste.js';
import { morceauEmphase, morceauMention, morceauTexte, type Morceau } from '../referentiel/carte.js';
import { mentionDeComposantImbrique, mentionDeToken, type Mention } from '../referentiel/mentions.js';
import {
  mentionDesModes, mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, type VariantDuJeu,
} from '../referentiel/mentions-de-noms.js';
import { sorteDeLImbrique } from '../referentiel/composition.js';
import type { SorteDeModele } from './propagation.js';
import type { Constat } from './constat.js';
import { proprietesDeComposantDuChamp } from './corrections.js';
import { familleDeChampSansEffet } from './liaisonsSansEffet.js';
import { citationDeMention, GESTES_DE_STRUCTURE, MOTIF_DE_CITATION, scopeDeFigma, TEXTES_DES_CONSTATS, TEXTES_DU_VOCABULAIRE } from './textesDesConstats.js';
import { TEXTES_DES_PERTES_DES_PIECES } from './textesDesConstats.js';

const T = TEXTES_DES_CONSTATS.aFaireDuComposant;
const TC = TEXTES_DES_CONSTATS.carteDuComposant;
const TL = TEXTES_DES_CONSTATS.ancienneLibrary;
const TI = TEXTES_DES_CONSTATS.informationsDuPanneau;

/** Une liaison du variant que la vue affiche : le layer par son identifiant, le champ de Figma, la sorte du champ et le nom du token. */
export interface LiaisonDuVariantAffiche {
  readonly layer: string;
  readonly champ: string;
  readonly sorte: SorteDeModele;
  readonly token: string;
}

/** Ce que le kit sait du composant où le constat se lit, en données pures. */
export interface ContexteDePhrase {
  readonly composant: string;
  readonly variants: readonly VariantDuJeu[];
  /** Le nom d'un layer par son identifiant. */
  readonly layers: ReadonlyMap<string, string>;
  /** Les liaisons du variant que la vue lit : la carte d'un modèle (C81) en tire les layers et le token de chacun. Absent, la carte n'a pas de liste. */
  readonly liaisons?: readonly LiaisonDuVariantAffiche[];
}

/**
 * Où le constat se lit. `constat` : le plugin calcule la ligne depuis le constat (variants, puis layer), sans le layer quand `sansLayer`,
 * puis `apres`, des morceaux de texte. `texte` : une ligne fixe, vide quand le constat ne désigne aucun lieu.
 */
export type LieuDePhrase =
  | { readonly sorte: 'constat'; readonly sansLayer?: boolean; readonly apres?: readonly string[] }
  | { readonly sorte: 'texte'; readonly morceaux: readonly Morceau[] };

/**
 * La paire d'un token d'aujourd'hui et du token que la règle d'écriture en tire : le segment écrit autrement est remplacé par celui
 * qu'UCM attend. Sans ce segment une seule fois dans le chemin, la règle ne dit pas lequel remplacer : pas de paire.
 */
function pairePourUnSegment(token: string | null, segment: string | null, attendu: string | null): DetailDePhrase | null {
  if (token === null || segment === null || attendu === null || segment === attendu) return null;
  const parties = token.split('/');
  if (parties.filter((partie) => partie === segment).length !== 1) return null;
  const apres = parties.map((partie) => (partie === segment ? attendu : partie)).join('/');
  return { sorte: 'paire', avant: mentionDeToken(token, { retire: segment }), apres: mentionDeToken(apres, { retenu: attendu }), titreApres: 'attendu' };
}

/**
 * La paire d'un token au rôle qui ne convient pas au layer et du token que ce rôle donne : le dernier segment du chemin est le rôle, le
 * token à créer garde le reste du chemin. Un chemin dont le dernier segment n'est pas ce rôle n'a pas de paire.
 */
function pairePourUnRole(token: string | null, role: string | null, attendu: string): DetailDePhrase | null {
  if (token === null || role === null || attendu === '' || attendu === role) return null;
  const parties = token.split('/');
  if (parties.length < 2 || parties[parties.length - 1] !== role) return null;
  const apres = [...parties.slice(0, -1), attendu].join('/');
  return { sorte: 'paire', avant: mentionDeToken(token, { cause: role }), apres: mentionDeToken(apres, { retenu: attendu }), titreApres: 'a-creer' };
}

/** Une mesure de contraste d'un mode : son rapport écrit, et s'il atteint le seuil. */
export interface MesureDUnMode {
  readonly mode: string;
  readonly rapport: string;
  readonly tenu: boolean;
}

/**
 * Ce que la phrase ne dit pas et que la carte montre à part : la mesure, les autres modes mesurés, les alias à modifier, ou la paire
 * de tokens (celui d'aujourd'hui, celui qu'UCM attend). Le plugin pose les libellés. `mesure` et `autres-modes` donnent l'encart
 * mesure : `mesures` garde un rapport par mode, `lignes` le même texte pour un lecteur de texte. `paire` donne l'encart de valeurs :
 * `apres` est un token que le kit déduit du nom d'aujourd'hui par la règle d'écriture, jamais un token choisi parmi d'autres.
 */
export type DetailDePhrase =
  | { readonly sorte: 'mesure'; readonly rapport: string; readonly seuil: string; readonly modes: string; readonly tenu: boolean; readonly echantillon: { readonly premierPlan: string; readonly fond: string } | null }
  | { readonly sorte: 'autres-modes'; readonly lignes: readonly string[]; readonly mesures: readonly MesureDUnMode[] }
  | { readonly sorte: 'paire'; readonly avant: Mention; readonly apres: Mention; readonly titreApres: 'a-creer' | 'attendu' }
  | { readonly sorte: 'autres-modes-sous-le-seuil'; readonly texte: string }
  | { readonly sorte: 'alias'; readonly lignes: readonly string[] };

/** Une ligne de la liste d'un modèle : un layer, son champ et son token dans le variant modèle, sans le préfixe du composant. */
export interface LigneDeModele {
  readonly layer: string;
  readonly champ: string;
  readonly token: string;
}

/** Ce que porte la carte d'un modèle (C81) : le variant à envoyer au sandbox et la liste de ses liaisons, vide quand la vue ne lit pas ce variant. */
export interface ModeleDePhrase {
  readonly variant: string;
  readonly lignes: readonly LigneDeModele[];
}

export interface PhraseDeConstat {
  /** Ce qui est constaté, le masquage du layer en tête quand il est masqué. */
  readonly quoi: readonly Morceau[];
  /** Ce que le constat change ou n'est pas : « Recommandation », ou la note de renommage d'un nom de layer. */
  readonly consequence?: readonly Morceau[];
  /** Ce que le designer fait, à l'impératif. */
  readonly geste?: readonly Morceau[];
  readonly lieu: LieuDePhrase;
  readonly details: readonly DetailDePhrase[];
  /** Présent pour C81 : la carte propose les liaisons d'un variant modèle au lieu de décrire un geste dans Figma. */
  readonly modele?: ModeleDePhrase;
}

export interface InformationDePhrase {
  readonly quoi: readonly Morceau[];
  readonly lieu: LieuDePhrase;
}

/** Une phrase écrite : `citationDeMention(rang)` marque la place de la mention de ce rang dans `mentions`. */
interface Registre {
  readonly mentions: Mention[];
  readonly citer: (mention: Mention) => string;
}

const nouveauRegistre = (): Registre => {
  const mentions: Mention[] = [];
  return { mentions, citer: (mention) => { mentions.push(mention); return citationDeMention(mentions.length - 1); } };
};

type Contexte = ContexteDePhrase & { readonly citer: (mention: Mention) => string };

/** Ce qu'un choix de phrase rend, avant qu'on le découpe en morceaux : des chaînes où `citationDeMention` réserve la place des mentions. */
interface Contenu {
  readonly phrase: string;
  readonly lieu: LieuDePhrase;
  readonly geste?: string | null;
  readonly consequence?: string;
  readonly details?: readonly DetailDePhrase[];
  readonly modele?: ModeleDePhrase;
}

/**
 * Découpe une phrase en morceaux : chaque `citationDeMention(rang)` devient la mention de ce rang, un mot entre accents graves devient une
 * emphase (un chemin quand il porte une barre oblique), le reste du texte. Les accents graves se comptent par segment entre deux citations.
 */
export function morceauxDePhrase(phrase: string, mentions: readonly Mention[]): Morceau[] {
  const morceaux: Morceau[] = [];
  const texteEtEmphases = (texte: string): void => {
    texte.split('`').forEach((partie, rang) => {
      if (rang % 2 === 1) morceaux.push(morceauEmphase(partie));
      else if (partie !== '') morceaux.push(morceauTexte(partie));
    });
  };
  let curseur = 0;
  for (const trouvee of phrase.matchAll(MOTIF_DE_CITATION)) {
    const debut = trouvee.index ?? 0;
    texteEtEmphases(phrase.slice(curseur, debut));
    const mention = mentions[Number(trouvee[1])];
    if (mention !== undefined) morceaux.push(morceauMention(mention));
    curseur = debut + trouvee[0].length;
  }
  texteEtEmphases(phrase.slice(curseur));
  return morceaux;
}

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : typeof valeur === 'number' ? String(valeur) : null);
const nombre = (valeur: string | number | undefined): number | null => (typeof valeur === 'number' ? valeur : null);

function sansPrefixe(nom: string, composant: string): string {
  const prefixe = `${composant.toLowerCase()}/`;
  return nom.toLowerCase().startsWith(prefixe) ? nom.slice(prefixe.length) : nom;
}

const nomsMemorises = new WeakMap<ContexteDePhrase['variants'], { readonly nombre: number; readonly parId: ReadonlyMap<string, string> }>();

/** Les noms du contexte par identifiant, indexés une fois par liste : chaque carte d'un grand jeu relit les mêmes. Le premier doublon gagne. */
function nomsParId(variants: ContexteDePhrase['variants']): ReadonlyMap<string, string> {
  const connu = nomsMemorises.get(variants);
  if (connu?.nombre === variants.length) return connu.parId;
  const parId = new Map<string, string>();
  for (const { id, nom } of variants) if (!parId.has(id)) parId.set(id, nom);
  nomsMemorises.set(variants, { nombre: variants.length, parId });
  return parId;
}

/** Le nom Figma de chaque variant du constat, par identifiant ; l'identifiant lui-même quand le contexte ne connaît pas le variant. */
export function nomsDesVariants(constat: Constat, contexte: Pick<ContexteDePhrase, 'variants'>): string[] {
  const noms = nomsParId(contexte.variants);
  return constat.variants.map((variant) => noms.get(variant) ?? variant);
}

/** Le calque que le constat nomme (`faits.calque`), ou le seul nom que portent ses layers ; `null` sinon. */
export function calqueDe(constat: Constat, contexte: Pick<ContexteDePhrase, 'layers'>): string | null {
  const nomme = texte(constat.faits.calque);
  if (nomme !== null) return nomme;
  const noms = [...new Set(constat.layers.map((layer) => contexte.layers.get(layer)).filter((nom): nom is string => nom !== undefined))];
  return noms.length === 1 ? noms[0] : null;
}

/** Le fait où le sandbox range la mention du layer d'un constat, calculée là où le relevé existe. */
export const FAIT_DE_LA_MENTION_DU_LAYER = 'mentionDuLayer';

/** Le fait que C31 pose en structure libre : Ignorer n'y existe pas, sa carte ne le propose plus. Il ne compte pas parmi les coordonnées de la variante absente. */
export const FAIT_DE_LA_STRUCTURE_LIBRE = 'structureLibre';

/** La mention que le sandbox a rangée dans les faits d'un constat, ou `null` quand le constat n'en porte pas ou qu'elle est illisible. */
export function lireLaMentionDuLayer(faits: Constat['faits']): Mention | null {
  const brut = texte(faits[FAIT_DE_LA_MENTION_DU_LAYER]);
  if (brut === null) return null;
  try {
    const lue: unknown = JSON.parse(brut);
    const mention = lue as Partial<Mention> | null;
    return mention !== null && typeof mention === 'object' && mention.sorte === 'layer' && Array.isArray(mention.segments) ? (mention as Mention) : null;
  } catch {
    return null;
  }
}

function layerCite(constat: Constat, contexte: Contexte, nom?: string, type?: string): string {
  const mention = nom === undefined || nom === calqueDe(constat, contexte) ? lireLaMentionDuLayer(constat.faits) : null;
  const nomConnu = nom ?? calqueDe(constat, contexte) ?? '';
  const variante = contexte.variants.some((v) => v.nom === nomConnu) ? mentionDUneVariante(contexte.composant, contexte.variants, nomConnu) : null;
  return contexte.citer(variante ?? mention ?? mentionDuLayerNomme(nomConnu, type));
}
function varianteCitee(contexte: Contexte, nom: string): string {
  const mention = mentionDUneVariante(contexte.composant, contexte.variants, nom);
  return mention === null ? nom : contexte.citer(mention);
}
const modeCite = (contexte: Contexte, nom: string): string => { const mention = mentionDesModes(nom); return mention === null ? nom : contexte.citer(mention); };
const pieceCitee = (contexte: Contexte, nom: string): string => nom === '' ? '' : contexte.citer(mentionDeComposantImbrique(nom, sorteDeLImbrique({ nom, reglesTrouvees: false })));

const fixe = (phrase: string): LieuDePhrase => ({ sorte: 'texte', morceaux: phrase === '' ? [] : [morceauTexte(phrase)] });
const duConstat = (options: { readonly sansLayer?: boolean; readonly apres?: readonly string[] } = {}): LieuDePhrase => ({ sorte: 'constat', ...options });

/** Un rapport mesuré, écrit comme UCM Palettes l'écrit : tronqué à deux décimales, « 3,90:1 ». */
const rapportEnTexte = (valeur: number): string => `${ecrireContraste(valeur)}:1`;

/** Les couples [étiquette, rapport] du fait `rapports`, vide quand il manque ou n'est pas lisible. */
function rapportsMesures(valeur: string | null): [string, number][] {
  if (valeur === null) return [];
  try {
    const paires: unknown = JSON.parse(valeur);
    if (!Array.isArray(paires)) return [];
    return paires.flatMap((paire: unknown): [string, number][] => (Array.isArray(paire) && typeof paire[0] === 'string' && typeof paire[1] === 'number' ? [[paire[0], paire[1]]] : []));
  } catch {
    return [];
  }
}

/**
 * Réduit une étiquette de mesure (« Components en Mode 1, Theme en Light ») aux collections dont le mode change d'une mesure à l'autre
 * (« Theme en Light »). Le kit n'écrit déjà que celles-là (`combinaisonsDeModes`) ; cette lecture tient aussi pour des étiquettes qui
 * garderaient une collection à mode constant. Sans deux mesures de même forme à comparer, l'étiquette reste telle quelle.
 */
function modesQuiVarient(etiquettes: readonly string[]): (etiquette: string) => string {
  const decoupees = etiquettes.map((etiquette) => etiquette.split(', '));
  const taille = decoupees[0]?.length ?? 0;
  if (decoupees.length < 2 || !decoupees.every((parties) => parties.length === taille)) return (etiquette) => etiquette;
  const gardees = decoupees[0].map((_, rang) => decoupees.some((parties) => parties[rang] !== decoupees[0][rang]));
  if (!gardees.includes(true)) return (etiquette) => etiquette;
  return (etiquette) => {
    const parties = etiquette.split(', ');
    return parties.length === taille ? parties.filter((_, rang) => gardees[rang]).join(', ') : etiquette;
  };
}

/** Le mode du constat et ses autres mesures, réduits aux collections qui varient. */
function modesDuConstat(faits: Constat['faits']): { mode: string | null; rapports: [string, number][] } {
  const rapports = rapportsMesures(texte(faits.rapports));
  const mode = texte(faits.mode);
  // Le mode du constat compte parmi les mesures qu'on compare : une seule autre mesure suffit à voir quelle collection varie.
  const reduire = modesQuiVarient([...(mode === null ? [] : [mode]), ...rapports.map(([etiquette]) => etiquette)]);
  return { mode: mode === null ? null : reduire(mode), rapports: rapports.map(([etiquette, rapport]) => [reduire(etiquette), rapport]) };
}

/** Les modes d'un constat de contraste cités par la mention du kit : la phrase écrit la citation, la carte pose la mention. Sans mode qui varie, rien à citer. */
function modesCites(faits: Constat['faits'], contexte: Contexte): string | null {
  const mode = texte(faits.mode);
  const mesures = rapportsMesures(texte(faits.rapports)).map(([etiquette]) => etiquette);
  // Un relevé ancien peut garder une collection à mode constant : `modesQuiVarient` la retire, comme pour les lignes de mesure.
  const mention = mentionDesModes(mode === null ? null : modesQuiVarient([mode, ...mesures])(mode));
  return mention === null ? null : contexte.citer(mention);
}

/** Les autres modes mesurés, une ligne chacun : « intencial en Light : 7,1:1 ». Vide quand le fait manque ou n'est pas lisible. */
function lignesDesAutresModes(rapports: readonly [string, number][]): string[] {
  return rapports.filter(([etiquette]) => etiquette !== '').map(([etiquette, rapport]) => T.modeEtRapport(etiquette, rapportEnTexte(rapport)));
}

/** Les mêmes mesures, une par mode, avec leur état face au seuil. */
function mesuresDesModes(rapports: readonly [string, number][], seuil: number | null): MesureDUnMode[] {
  return rapports.filter(([etiquette]) => etiquette !== '').map(([mode, rapport]) => ({ mode, rapport: rapportEnTexte(rapport), tenu: seuil !== null && rapport >= seuil }));
}

/** Le détail mesure d'un constat de contraste : le rapport, le seuil, le mode et l'échantillon de la paire quand les faits le donnent. */
function detailDeMesure(faits: Constat['faits'], mode: string | null, mesure: { rapport: string; seuil: string }): DetailDePhrase {
  const premierPlan = texte(faits.premierPlan);
  const fond = texte(faits.fond);
  const rapport = nombre(faits.rapport);
  const seuil = nombre(faits.seuil);
  return { sorte: 'mesure', ...mesure, modes: mode ?? '', tenu: rapport !== null && seuil !== null && rapport >= seuil, echantillon: premierPlan !== null && fond !== null ? { premierPlan, fond } : null };
}

/**
 * Un échec mesuré sur la page, une carte ou la page Figma. La phrase porte la mesure et la garantie de Palettes : le mode s'écrit sans
 * le nom de sa collection, comme dans les autres phrases de contraste. Le geste dit ce qui reste à vérifier.
 */
function contrasteSurUnFond(constat: Constat, contexte: Contexte, fond: string, usage: string, mesure: { rapport: string; seuil: string }): Contenu {
  const { faits } = constat;
  const variable = texte(faits.variableDuTheme);
  const { mode, rapports } = modesDuConstat(faits);
  const cites = modesCites(faits, contexte);
  const base = T.contrasteSurUnFond(fond, usage, mesure.rapport, mesure.seuil, cites);
  let garantie: string;
  let geste: string;
  if (fond === 'page-figma') {
    garantie = T.aucuneGarantiePageFigma;
    geste = T.aucuneGarantieStatut(contexte.composant);
  } else if (variable === null) {
    garantie = T.aucuneGarantieHorsDuTheme;
    geste = T.aucuneGarantieStatut(contexte.composant);
  } else if (faits.garanti === 'oui') {
    garantie = T.garantiePourLaVariable(variable);
    geste = T.garantiePourLaVariableStatut;
  } else {
    garantie = T.sansGarantieSurLeFond(fond);
    geste = T.sansGarantieSurLeFondStatut(contexte.composant, fond);
  }
  const details: DetailDePhrase[] = [detailDeMesure(faits, mode, mesure)];
  const lignes = lignesDesAutresModes(rapports);
  if (usage !== 'stroke' && usage !== 'anneau' && lignes.length > 0) details.push({ sorte: 'autres-modes', lignes, mesures: mesuresDesModes(rapports, nombre(faits.seuil)) });
  return { phrase: `${base} ${garantie}`, lieu: duConstat(), geste, details };
}

function contraste(constat: Constat, contexte: Contexte): Contenu {
  const noms = nomsDesVariants(constat, contexte);
  const { faits } = constat;
  if (faits.anneauVisible === 0) {
    const anneau = texte(faits.anneauDuFocus);
    if (faits[FAIT_DE_LA_STRUCTURE_LIBRE] !== undefined && anneau !== null) {
      const pluriel = noms.length > 1;
      return { phrase: T.sansAnneauChoisi(anneau, contexte.citer(mentionDuLayerNomme(anneau)), contexte.composant, pluriel), lieu: duConstat({ sansLayer: true }), geste: T.sansAnneauChoisiStatut(pluriel) };
    }
    return { phrase: T.sansAnneau(noms.length > 1), lieu: duConstat(), geste: T.sansAnneauStatut };
  }
  const usage = texte(faits.usage) ?? 'texte';
  const rapport = nombre(faits.rapport);
  const seuil = nombre(faits.seuil);
  const mesure = rapport !== null && seuil !== null ? { rapport: rapportEnTexte(rapport), seuil: ecrireSeuil(seuil) } : null;
  const fondNomme = texte(faits.fondNomme);
  if (fondNomme !== null && mesure !== null) return contrasteSurUnFond(constat, contexte, fondNomme, usage, mesure);
  const { mode, rapports } = modesDuConstat(faits);
  const cites = modesCites(faits, contexte);
  // Le texte mesuré hors UCM : aucun fond de page ni garantie à citer, un seuil du WCAG, et les variantes inactives n'y sont pas tenues.
  if (faits[FAIT_DE_LA_STRUCTURE_LIBRE] !== undefined && (usage === 'texte' || usage === 'grand-texte') && mesure !== null) {
    return {
      phrase: T.manqueDeContrasteLibre(mesure.rapport, mesure.seuil, cites), lieu: duConstat(), geste: T.manqueDeContrasteLibreStatut,
      details: [detailDeMesure(faits, mode, mesure)],
    };
  }
  const phrase = T.manqueDeContraste(usage, cites);
  if (usage === 'stroke' || usage === 'anneau') {
    const calque = texte(faits.calque) ?? 'ring';
    return {
      phrase,
      lieu: duConstat({ sansLayer: mesure !== null }),
      details: mesure === null ? [] : [detailDeMesure(faits, mode, mesure)],
      geste: usage === 'anneau' ? T.manqueDeContrasteDeLAnneauStatut(calque) : gesteDuContour(faits, contexte),
    };
  }
  const details: DetailDePhrase[] = mesure === null ? [] : [detailDeMesure(faits, mode, mesure)];
  const lignes = lignesDesAutresModes(rapports);
  const autres = nombre(faits.autresModes);
  if (mesure !== null && lignes.length > 0) details.push({ sorte: 'autres-modes', lignes, mesures: mesuresDesModes(rapports, seuil) });
  else if (mesure !== null && autres !== null && autres > 0) details.push({ sorte: 'autres-modes-sous-le-seuil', texte: T.sousLeSeuil(autres) });
  return { phrase, lieu: duConstat(), geste: gesteDuContraste(faits, contexte), details };
}

/**
 * Le geste d'un contour sous le seuil : régler le token lié au contour (`tokenDuContour`), sans le préfixe du composant. Sans ce fait,
 * contour sans liaison ou constat plus ancien, aucun token n'est connu : le geste demande une autre couleur.
 */
function gesteDuContour(faits: Constat['faits'], contexte: Contexte): string {
  const token = texte(faits.tokenDuContour);
  return token === null ? T.manqueDeContrasteAutreCouleurStatut : T.manqueDeContrasteDuStrokeStatut(sansPrefixe(token, contexte.composant));
}

/**
 * Le geste d'un texte ou d'une icône sous le seuil sur le fond d'un layer. Seule une paire que la palette garantit se règle dans UCM
 * Palettes. Une paire hors garantie se corrige dans le dessin : lier à la variable que le thème garantit sur ce fond quand il en nomme
 * une, sinon choisir une couleur qui atteint le seuil. Sans le fait `paireGarantie` (constat plus ancien), le geste reste celui de la palette.
 */
function gesteDuContraste(faits: Constat['faits'], contexte: Contexte): string {
  if (faits.paireGarantie !== 'non') return T.manqueDeContrasteStatut;
  const variable = texte(faits.variableProposee);
  if (variable === null) return T.manqueDeContrasteAutreCouleurStatut;
  const token = texte(faits.tokenDuLayer);
  return token === null ? T.manqueDeContrasteReliezLeLayerStatut(variable) : T.manqueDeContrasteReliezLeTokenStatut(sansPrefixe(token, contexte.composant), variable);
}

/** Ce que l'accessibilité dit d'autre qu'un rapport : le texte sous 12 px (C49), l'anneau (C51) et la cible (C52). */
function accessibilite(constat: Constat, contexte: Contexte): Contenu | null {
  const { faits } = constat;
  const noms = nomsDesVariants(constat, contexte);
  switch (constat.code) {
    case 'C49':
      if (faits.fontSize === undefined) return null;
      return {
        phrase: T.texteTropPetit(layerCite(constat, contexte), nombre(faits.fontSize) ?? 0, nombre(faits.seuil) ?? 12),
        lieu: duConstat(),
        consequence: T.recommandation,
      };
    case 'C51':
      if (faits.strokeWeight === undefined) return null;
      return {
        phrase: T.anneauTropFin(nombre(faits.strokeWeight) ?? 0, nombre(faits.espaceRecommande) ?? 2, nombre(faits.epaisseurRecommandee) ?? 2),
        lieu: duConstat({ sansLayer: noms.length > 1 }),
        consequence: T.recommandation,
      };
    case 'C52': {
      if (faits.largeur === undefined) return null;
      const largeur = nombre(faits.largeur) ?? 0;
      const hauteur = nombre(faits.hauteur) ?? 0;
      const seuil = nombre(faits.seuil) ?? 0;
      const lieu = duConstat({ sansLayer: true });
      return constat.type === 'corriger'
        ? { phrase: T.zoneTropPetite(largeur, hauteur, seuil), lieu, geste: T.zoneTropPetiteStatut }
        : { phrase: T.cibleTactile(Math.min(largeur, hauteur), hauteur <= largeur, seuil, noms.length > 1), lieu, consequence: T.recommandation };
    }
    default:
      return null;
  }
}

const aucunGeste = null;

function precise(constat: Constat, contexte: Contexte, groupe: readonly Constat[]): Contenu | null {
  if (Object.prototype.hasOwnProperty.call(TEXTES_DES_PERTES_DES_PIECES, constat.code)) {
    const contenu = TEXTES_DES_PERTES_DES_PIECES[constat.code as keyof typeof TEXTES_DES_PERTES_DES_PIECES];
    return { ...contenu, lieu: duConstat() };
  }
  const { faits } = constat;
  const noms = nomsDesVariants(constat, contexte);
  switch (constat.code) {
    case 'C42':
      return faits.genre === 'premier-variant-hors-budget'
        ? { phrase: TI.premierVariantHorsBudget(Number(faits.layers), Number(faits.budget)), lieu: duConstat(), geste: aucunGeste }
        : null;
    case 'C20': {
      const [token, couche, cible] = [texte(faits.token) ?? '', texte(faits.couche) ?? '', texte(faits.cible)];
      const liste = (texte(faits.admises) ?? '').split(',').filter(Boolean);
      const admises = liste.length > 1 ? `${liste.slice(0, -1).join(', ')} ou ${liste[liste.length - 1]}` : liste.join('');
      // Un token distant ne se corrige pas dans ce fichier : la carte renvoie au mode Tokens de la library seulement quand le kit dit qu'il
      // corrigera ce token (`modeTokens`). Sinon (cran personnalisé, que le mode Tokens lit sans les axes du composant), elle garde le
      // remplaçant nommé et donne le geste dans la fenêtre Variables.
      const aCorrigerDansLaLibrary = groupe.every(({ faits }) => faits.distant !== undefined && faits.modeTokens === 1 && (texte(faits.remplacant) !== null || nombre(faits.enDur) !== null));
      const libraries = [...new Set(groupe.map(({ faits }) => texte(faits.library)))];
      const library = libraries.length === 1 ? libraries[0] : null;
      if (cible && groupe.length > 1) {
        return {
          phrase: T.mauvaisesCibles(groupe.length, couche),
          lieu: duConstat({ sansLayer: true }),
          geste: aCorrigerDansLaLibrary ? T.aliasDistantsStatut(library) : T.mauvaisesCiblesStatut(admises),
          details: [{ sorte: 'alias', lignes: groupe.map(({ faits }) =>
            T.ligneDAlias(texte(faits.token) ?? '', texte(faits.cible) ?? '', nombre(faits.nombreDeCalques) ?? 0, texte(faits.remplacant), nombre(faits.enDur))) }],
        };
      }
      const calques = nombre(faits.nombreDeCalques) ?? 0;
      const lieu = calques > 1
        ? duConstat({ sansLayer: true, apres: [T.layersConcernes(calques)] })
        : duConstat();
      return cible
        ? { phrase: T.mauvaiseCible(aCorrigerDansLaLibrary ? token : null, cible, couche), lieu,
          geste: aCorrigerDansLaLibrary ? T.aliasDistantStatut(library) : nombre(faits.enDur) !== null ? T.valeurEnDurStatut(contexte.citer(mentionDeToken(token)), nombre(faits.enDur)!) : T.mauvaiseCibleStatut(contexte.citer(mentionDeToken(token)), admises),
          ...(texte(faits.remplacant) || nombre(faits.enDur) !== null ? { details: [{ sorte: 'alias' as const, lignes: [T.ligneDAlias(token, cible, calques, texte(faits.remplacant), nombre(faits.enDur))] }] } : {}) }
        : { phrase: T.mauvaiseCouche(token, couche), lieu, geste: T.mauvaiseCoucheStatut(admises) };
    }
    case 'C31':
      if (faits[FAIT_DE_LA_STRUCTURE_LIBRE] !== undefined && (nombre(faits.combinaisonsAbsentes) ?? 0) > 1) return { phrase: T.variantsAbsentsGroupes(Object.entries(faits).filter(([nom]) => nom.startsWith('fixe:')).map(([nom, valeurs]) => `${nom.slice(5)} = ${valeurs}`), Number(faits.combinaisonsAbsentes)), lieu: fixe(T.sectionVariants), geste: T.variantAbsentLibreStatut };
      return { phrase: T.variantAbsent(varianteCitee(contexte, Object.entries(faits).filter(([propriete]) => propriete !== FAIT_DE_LA_MENTION_DU_LAYER && propriete !== FAIT_DE_LA_STRUCTURE_LIBRE && !(faits[FAIT_DE_LA_STRUCTURE_LIBRE] !== undefined && propriete === 'combinaisonsAbsentes')).map(([propriete, valeur]) => `${propriete}=${valeur}`).join(', '))), lieu: fixe(T.sectionVariants), geste: faits[FAIT_DE_LA_STRUCTURE_LIBRE] === undefined ? T.variantAbsentStatut : T.variantAbsentLibreStatut };
    case 'C32': {
      const token = sansPrefixe(texte(faits.token) ?? '', contexte.composant);
      if (faits.motif === 'forme-a-remplacer') return {
        phrase: groupe.map(({ faits: forme }) => T.tokenFormeARemplacer(sansPrefixe(texte(forme.token) ?? '', contexte.composant), texte(forme.segment) ?? '', texte(forme.terme) ?? '')).join(' '),
        lieu: fixe(T.sectionTokens),
        geste: groupe.map(({ faits: forme }) => T.tokenFormeARemplacerStatut(texte(forme.token) ?? '', texte(forme.nomPropose) ?? '', forme.distant === undefined ? undefined : texte(forme.library))).join('. '),
      };
      if (faits.motif === 'mot-inconnu') {
        const mot = texte(faits.mot) ?? '';
        // Le mot qui écrit le nom d'une propriété : la valeur recommandée dit quel composant la porte (`<jeu de la pièce>/<propriété>`, sinon l'hôte).
        const propriete = constat.question?.candidats.find((candidat) => candidat.recommande === true)?.cle?.split('\u0000')[0];
        const coupe = propriete?.lastIndexOf('/') ?? -1;
        return {
          phrase: propriete === undefined ? T.motInconnu(mot) : T.motNomDePropriete(mot, coupe > 0 ? propriete.slice(0, coupe) : contexte.composant),
          lieu: fixe(T.sectionTokens),
          consequence: T.motInconnuConsequence(nombre(faits.tokens) ?? 1),
        };
      }
      const tokens = [...new Set(groupe.map((membre) => sansPrefixe(texte(membre.faits.token) ?? '', contexte.composant)))];
      const statutIllisible = T.tokenIllisibleStatut(contexte.composant, sorteDuToken(faits), tokens.length > 1);
      if (tokens.length > 1) {
        const geste = faits.motif === 'nom-illisible' ? statutIllisible : faits.motif === 'sans-variant' ? T.tokensSansVariantStatut : faits.distant === undefined ? T.tokensInutilisesStatut : T.tokensInutilisesDistantsStatut(texte(faits.library));
        const phrase = faits.motif === 'nom-illisible' ? T.tokensIllisibles(tokens) : faits.motif === 'sans-variant' ? T.tokensSansVariant(tokens) : T.tokensInutilises(tokens);
        return { phrase, lieu: fixe(T.sectionTokens), geste };
      }
      if (faits.motif === 'nom-illisible') return { phrase: T.tokenIllisible(token), lieu: fixe(T.sectionTokens), geste: statutIllisible };
      return faits.motif === 'sans-variant'
        ? { phrase: T.tokenSansVariant(token), lieu: fixe(T.sectionTokens), geste: T.tokenSansVariantStatut }
        : { phrase: T.tokenInutilise(token), lieu: fixe(T.sectionTokens), geste: faits.distant === undefined ? T.tokenInutiliseStatut : T.tokenInutiliseDistantStatut(texte(faits.library)) };
    }
    case 'C33':
      return { phrase: T.variantSansToken(texte(faits.variant) !== null ? varianteCitee(contexte, texte(faits.variant)!) : (() => { const mention = mentionDesVariants(contexte.composant, contexte.variants, noms); return mention === null ? '' : contexte.citer(mention); })(), texte(faits.famille) ?? ''), lieu: fixe(T.sectionTokens), geste: T.variantSansTokenStatut };
    case 'C83': {
      const wrapper = texte(faits.wrapper);
      if (wrapper === null) return null;
      const proprietes = (texte(faits.proprietes) ?? '').split(', ').filter(Boolean);
      return {
        phrase: T.axeNonExpose(proprietes, wrapper, texte(faits.composant) ?? contexte.composant),
        lieu: duConstat({ sansLayer: true }),
        geste: T.axeNonExposeStatut(wrapper),
      };
    }
    case 'C84': {
      const [n, total] = [nombre(faits.n), nombre(faits.total)];
      if (n === null || total === null) return null;
      return { phrase: T.couleursSansVariant(n, total, texte(faits.axe), texte(faits.role)), lieu: fixe(T.sectionVariants), geste: T.couleursSansVariantStatut };
    }
    case 'C49':
    case 'C50':
      return accessibilite(constat, contexte) ?? contraste(constat, contexte);
    case 'C51':
    case 'C52':
      return accessibilite(constat, contexte);
    case 'C81':
      return modeleDeLiaisons(constat, contexte);
    case 'C64':
      return {
        phrase: T.sansTextStyle(layerCite(constat, contexte)),
        lieu: duConstat({ apres: texte(faits.styleAttendu) === null ? [] : [T.styleAttendu(texte(faits.styleAttendu) ?? '')] }),
        geste: T.sansTextStyleStatut,
      };
    case 'C66':
      return icone(constat, contexte);
    case 'C89':
      return nomParDefaut(constat, contexte);
    case 'C90':
      return texteQuiSuitSonContenu(constat, contexte);
    case 'C91':
      return layerSousPlusieursNoms(constat, contexte);
    case 'C104':
      return texteSansPropriete(constat, contexte);
    case 'C106': return { phrase: T.migrerLaRegleIcone(texte(faits.nature) ?? ''), lieu: duConstat(), geste: T.migrerLaRegleIconeGeste };
    case 'C105': {
      const nature = faits.nature === 'taille' || faits.nature === 'icone' ? faits.nature : 'autre';
      const textes = T.proprieteExposee[nature];
      const hote = texte(faits.composant) ?? contexte.composant;
      const valeur = texte(faits.valeurCommune);
      return {
        phrase: T.proprieteExposeePhrase(`\`${texte(faits.calque) ?? ''}\``, hote, `\`${texte(faits.proprieteFigma) ?? ''}\``, texte(faits.composantDeLInstance) ?? ''),
        lieu: duConstat({ sansLayer: true }),
        consequence: [textes.consequence, ...(valeur === null ? [] : [T.proprieteExposeeValeur(hote, `\`${valeur}\``)]), ...(faits.strict === 1 ? [T.proprieteExposeeStrict(hote)] : [])].join(' '),
        geste: textes.geste,
      };
    }
    case 'C87': {
      const hote = texte(faits.hote) ?? contexte.composant;
      return {
        phrase: T.couleurDePiece(pieceCitee(contexte, texte(faits.piece) ?? ''), hote, varianteCitee(contexte, texte(faits.variante) ?? ''), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.origine) ?? 'sans-token', texte(faits.token) ?? ''),
        lieu: fixe(''), geste: T.couleurDePieceStatut(hote),
      };
    }
    case 'C88': {
      const hote = texte(faits.hote) ?? contexte.composant;
      const composant = texte(faits.composant) ?? '';
      return {
        phrase: T.couleurDInstance(pieceCitee(contexte, texte(faits.piece) ?? ''), varianteCitee(contexte, texte(faits.variante) ?? ''), composant, layerCite(constat, contexte, texte(faits.instance) ?? '', 'INSTANCE'), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.origine) ?? 'en-dur', texte(faits.token) ?? '', hote),
        lieu: fixe(''), geste: T.couleurDInstanceStatut(hote, composant),
      };
    }
    case 'C92': {
      const hote = texte(faits.hote) ?? contexte.composant;
      // Une carte réunit les variantes où la même icône garde la couleur de son composant : elle en dit le nombre, non le nom de la première.
      const variantes = new Set(groupe.map(({ faits: dUn }) => texte(dUn.variante) ?? '')).size;
      return {
        phrase: T.couleurDIcone(pieceCitee(contexte, texte(faits.piece) ?? ''), varianteCitee(contexte, texte(faits.variante) ?? ''), layerCite(constat, contexte, texte(faits.instance) ?? '', 'INSTANCE'), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.token) ?? '', nombre(faits.sousInstance) === 1, variantes)
          + (constat.question?.candidats.length === 0 ? ` ${T.couleurDIconeSansCandidat(hote)}` : ''),
        lieu: fixe(''), geste: T.couleurDIconeStatut(hote),
      };
    }
    case 'C93': {
      // Une carte réunit toutes les liaisons sans effet du composant : elle en dit le nombre, et le layer seulement quand il n'y en a qu'une.
      const natures = new Set(groupe.map(({ faits: dUn }) => texte(dUn.nature) ?? ''));
      return {
        phrase: T.liaisonsSansEffet(groupe.length, natures, texte(faits.calque) ?? '', texte(faits.variable) ?? ''),
        lieu: duConstat({ sansLayer: true }), geste: T.liaisonsSansEffetStatut(groupe.length),
      };
    }
    default:
      return liaisonOuNom(constat, contexte);
  }
}

/**
 * Les faits `calque1`, `calque2`… d'un constat, du rang 1 au nombre que `faits[compte]` annonce, chacun avec son complément (`type1`, `reference1`).
 * Le kit écrit le nom et son complément dans deux faits : un nom peut finir par une parenthèse.
 */
const lignesDeNom = (constat: Constat, compte: string, prefixe: string, complement: string): Array<{ readonly nom: string; readonly suffixe: string }> =>
  Array.from({ length: nombre(constat.faits[compte]) ?? 0 }, (_, rang) => {
    const nom = texte(constat.faits[`${prefixe}${rang + 1}`]);
    return nom === null ? [] : [{ nom, suffixe: texte(constat.faits[`${complement}${rang + 1}`]) ?? '' }];
  }).flat();

/** Le composant interne dont le constat parle, ou `null` quand c'est l'hôte : la phrase le dit alors en tête. */
function composantInterne(constat: Constat, contexte: Contexte): string | null {
  const proprietaire = texte(constat.faits.proprietaire);
  return proprietaire !== null && proprietaire !== contexte.composant ? proprietaire : null;
}

const dansLInterne = (interne: string | null, phrase: string, contexte: Contexte): string => (interne === null ? phrase : T.dansLeComposantInterne(pieceCitee(contexte, interne), phrase));

/** Une carte qui porte une proposition (une correction ou une question) dit ce que le renommage change dans le contrat. */
const avecLaNote = (constat: Constat, geste: string): Pick<Contenu, 'geste' | 'consequence'> =>
  (constat.corrections !== undefined && constat.corrections.length > 0) || constat.question?.saisie !== undefined ? { geste, consequence: T.noteDeRenommage } : { geste };

/** La phrase qui dit pourquoi des layers ne reçoivent aucune proposition : une règle `@icons` les cite, les règles n'ont pas été lues, ou le composant n'a pas été lu en entier. Vide sinon. */
function phraseDesReglesDIcones(constat: Constat, contexte: Contexte): string {
  const liste = (fait: string): string[] => (texte(constat.faits[fait]) ?? '').split(', ').filter((nom) => nom !== '');
  const citees = liste('reglesIcones').map((nom) => layerCite(constat, contexte, nom));
  const nonLues = liste('reglesIconesNonLues').map((nom) => layerCite(constat, contexte, nom));
  return [
    ...(citees.length > 0 ? [T.reglesIcones(citees)] : []), ...(nonLues.length > 0 ? [T.reglesIconesNonLues(nonLues)] : []),
    // Le relevé n'a pas lu tout le composant : aucun nom n'est proposé, car il ne s'écrirait que sur les variants lus.
    ...(constat.faits.lectureIncomplete === 1 ? [T.lectureIncomplete] : []),
  ].join(' ');
}

const avecLesReglesDIcones = (constat: Constat, phrase: string, contexte: Contexte): string => {
  const regles = phraseDesReglesDIcones(constat, contexte);
  return regles === '' ? phrase : `${phrase} ${regles}`;
};

/** C89 : des layers gardent le nom que Figma leur a donné ; les règles `@icons` qui citent un layer le disent. */
function nomParDefaut(constat: Constat, contexte: Contexte): Contenu | null {
  const noms = lignesDeNom(constat, 'calques', 'calque', 'type').map(({ nom }) => nom);
  if (noms.length === 0) return null;
  const phrase = dansLInterne(composantInterne(constat, contexte), T.nomParDefaut(noms.map((nom) => layerCite(constat, contexte, nom))), contexte);
  return {
    phrase: avecLesReglesDIcones(constat, phrase, contexte),
    lieu: duConstat({ sansLayer: true }),
    ...avecLaNote(constat, T.nomParDefautStatut(noms.length)),
  };
}

/** C90 : des textes prennent le nom de leur contenu ; la propriété s'écrit sans son suffixe `#…`. */
function texteQuiSuitSonContenu(constat: Constat, contexte: Contexte): Contenu | null {
  const textes = lignesDeNom(constat, 'textes', 'texte', 'reference').map(({ nom, suffixe }) => ({ nom: layerCite(constat, contexte, nom, 'TEXT'), propriete: sansSuffixeDePropriete(suffixe) }));
  if (textes.length === 0) return null;
  return {
    phrase: avecLesReglesDIcones(constat, dansLInterne(composantInterne(constat, contexte), T.texteQuiSuitSonContenu(textes), contexte), contexte),
    lieu: duConstat({ sansLayer: true }),
    ...avecLaNote(constat, T.texteQuiSuitSonContenuStatut(textes.length)),
  };
}

/** Le nombre de variants qu'une liste « a, b, c » de noms de variants porte ; les noms contiennent eux-mêmes des virgules, d'où la recherche par nom connu. `null` quand un nom reste. */
function variantesDeLaListe(liste: string, connus: readonly string[]): string[] | null {
  let reste = `, ${liste}`;
  const trouvees: string[] = [];
  for (const nom of [...connus].sort((a, b) => b.length - a.length)) {
    const jeton = `, ${nom}`;
    for (let debut = reste.indexOf(jeton); debut >= 0; debut = reste.indexOf(jeton, debut + 1)) {
      const fin = debut + jeton.length;
      if (fin !== reste.length && reste[fin] !== ',') continue;
      reste = `${reste.slice(0, debut)}${reste.slice(fin)}`;
      trouvees.push(nom);
      break;
    }
  }
  return reste === '' && trouvees.length > 0 ? trouvees : null;
}

/**
 * C104 : un texte sans propriété de texte, avec le contenu qu'il montre. Les accents graves du contenu ne se lisent pas comme du code.
 * Avec une question, le geste invite à répondre ; sans elle, il dit quoi faire dans Figma.
 */
function texteSansPropriete(constat: Constat, contexte: Contexte): Contenu | null {
  const calque = texte(constat.faits.calque);
  if (calque === null || typeof constat.faits.texte !== 'string') return null;
  const propriete = texte(constat.faits.proprieteDInstance);
  if (propriete !== null) {
    return {
      phrase: T.texteDInstance(layerCite(constat, contexte, calque, 'INSTANCE'), constat.faits.texte.replace(/`/g, '’'), `\`${propriete}\``),
      lieu: duConstat({ sansLayer: true }),
      consequence: T.texteDInstanceConsequence,
      geste: T.texteDInstanceGeste,
    };
  }
  return {
    phrase: T.texteSansPropriete(layerCite(constat, contexte, calque, 'TEXT'), constat.faits.texte.replace(/`/g, '’')),
    lieu: duConstat({ sansLayer: true }),
    consequence: T.texteSansProprieteConsequence,
    geste: constat.question === undefined ? T.texteSansProprieteAFaire : T.texteSansProprieteGeste,
  };
}

/** C91 : une phrase par propriété qui pilote, sous des noms différents, le même layer dans plusieurs variants. */
function layerSousPlusieursNoms(constat: Constat, contexte: Contexte): Contenu | null {
  const connus = contexte.variants.map(({ nom }) => nom);
  const phrases = Array.from({ length: nombre(constat.faits.references) ?? 0 }, (_, rang) => {
    const propriete = sansSuffixeDePropriete(texte(constat.faits[`reference${rang + 1}`]) ?? '');
    const noms = Array.from({ length: nombre(constat.faits[`noms${rang + 1}`]) ?? 0 }, (_, j) => {
      const nom = texte(constat.faits[`nom${rang + 1}-${j + 1}`]);
      if (nom === null) return [];
      const variantes = variantesDeLaListe(texte(constat.faits[`variants${rang + 1}-${j + 1}`]) ?? '', connus);
      const mention = variantes === null ? null : mentionDesVariants(contexte.composant, contexte.variants, variantes);
      return [{ nom: layerCite(constat, contexte, nom), variants: mention === null ? null : contexte.citer(mention) }];
    }).flat();
    return propriete === '' || noms.length === 0 ? [] : [T.layerSousPlusieursNoms(propriete, noms)];
  }).flat();
  if (phrases.length === 0) return null;
  return {
    phrase: avecLesReglesDIcones(constat, dansLInterne(composantInterne(constat, contexte), phrases.join(' '), contexte), contexte),
    lieu: duConstat({ sansLayer: true }),
    ...avecLaNote(constat, T.layerSousPlusieursNomsStatut),
  };
}

/** Les lignes que le kit range dans `faits.lignes` (texte JSON) ; vide quand le fait manque ou n'est pas lisible. */
function lignesDuKit(valeur: string | number | undefined, composant: string): LigneDeModele[] {
  if (typeof valeur !== 'string') return [];
  try {
    const lignes: unknown = JSON.parse(valeur);
    if (!Array.isArray(lignes)) return [];
    return lignes.flatMap((ligne: unknown) => {
      const { layer, champ, token } = (ligne ?? {}) as Record<string, unknown>;
      return typeof layer === 'string' && typeof champ === 'string' && typeof token === 'string' ? [{ layer, champ: T.proprieteDeFigma(champ), token: sansPrefixe(token, composant) }] : [];
    });
  } catch {
    return [];
  }
}

/**
 * C81 : un variant lie déjà des layers que d'autres variants gardent en dur. `faits.modele` est l'identifiant de ce variant ; la ligne
 * de lieu porte sa mention. La liste vient de `faits.lignes`. Un relevé ancien n'en porte pas : la liste se tire alors des liaisons
 * du variant que la vue lit, et reste vide si le modèle n'est pas celui-là.
 */
function modeleDeLiaisons(constat: Constat, contexte: Contexte): Contenu {
  const { faits } = constat;
  const sorte: SorteDeModele = constat.famille === 'tailles' ? 'tailles' : 'couleurs';
  const layers = nombre(faits.layers) ?? constat.layers.length;
  const variant = texte(faits.modele) ?? constat.variants[0] ?? '';
  const nom = contexte.variants.find((candidat) => candidat.id === variant)?.nom ?? variant;
  const modeleCite = mentionDUneVariante(contexte.composant, contexte.variants, nom);
  const variantesCitees = constat.variants.length === 0 || (nombre(faits.variants) !== null && nombre(faits.variants) !== constat.variants.length) ? null : mentionDesVariants(contexte.composant, contexte.variants, nomsDesVariants(constat, contexte));
  const liaisons = contexte.liaisons ?? [];
  const duKit = lignesDuKit(faits.lignes, contexte.composant);
  const duVariantLu = constat.layers.flatMap((layer) => liaisons
    .filter((liaison) => liaison.sorte === sorte && liaison.layer === layer)
    .map((liaison) => ({ layer: contexte.layers.get(layer) ?? layer, champ: T.proprieteDeFigma(liaison.champ), token: sansPrefixe(liaison.token, contexte.composant) })));
  return {
    phrase: T.modeleEnDur(layers, sorte, variantesCitees === null ? nombre(faits.variants) ?? 0 : contexte.citer(variantesCitees)),
    lieu: { sorte: 'texte', morceaux: [morceauTexte(T.modeleLie), ...(modeleCite === null ? [] : [morceauMention(modeleCite)])] },
    geste: aucunGeste,
    modele: { variant, lignes: duKit.length > 0 ? duKit : duVariantLu },
  };
}

/** C66 : l'icône d'un variant, par motif. */
function icone(constat: Constat, contexte: Contexte): Contenu | null {
  const { faits } = constat;
  const lieu = duConstat();
  const token = texte(faits.variable) ?? '';
  // Les tokens que le variant prévoit, un par nom, écrits pour se mettre entre accents graves : « a` ou `b ».
  const attendu = (texte(faits.attendu) ?? '').split(',').filter(Boolean).join('` ou `');
  switch (faits.motif) {
    case 'pas-une-instance':
    case 'autre-composant':
      return { phrase: T.iconePasUneInstance, lieu, geste: T.iconePasUneInstanceStatut };
    case 'couleur-sans-variable':
      return { phrase: T.iconeSansCouleur, lieu, geste: attendu === '' ? T.iconeCouleurStatut : T.iconeCouleurAutreTokenStatut(attendu) };
    case 'couleur-hors-premier-plan':
      return attendu === ''
        ? { phrase: T.iconeCouleurHorsPremierPlan(token), lieu, geste: T.iconeCouleurStatut }
        : attendu.includes('` ou `') || token === ''
          ? { phrase: T.iconeCouleurAutreToken(token, attendu), lieu, geste: T.iconeCouleurAutreTokenStatut(attendu) }
          : { phrase: T.iconeCouleurAutreTokenPaire, lieu, geste: T.iconeCouleurAutreTokenPaireStatut, details: [{ sorte: 'paire', avant: mentionDeToken(token), apres: mentionDeToken(attendu), titreApres: 'attendu' }] };
    default:
      return null;
  }
}

/** Le champ peint d'un constat de liaison : « texte » pour une plage, sinon le fill ou le stroke. */
export const champPeint = (faits: Constat['faits']): string => (faits.plageDebut !== undefined ? 'texte' : T.proprieteDeFigma(texte(faits.champ) ?? 'fills'));

/**
 * Les constats de liaison et de nom qui restent sans proposition : une question sans candidat, ou un fait que seul Figma
 * corrige. La phrase dit le fait lu ; le geste dit où le régler.
 */
function liaisonOuNom(constat: Constat, contexte: Contexte): Contenu | null {
  const { faits } = constat;
  const surLeLayer = duConstat();
  const sansLayer = duConstat({ sansLayer: true });
  const token = (valeur: string | number | undefined): string => sansPrefixe(texte(valeur) ?? '', contexte.composant);
  const nombreDeTokens = nombre(faits.tokens) ?? 1;
  const sectionTokens = fixe(T.sectionTokens);
  const toutesLesVariantes = fixe(T.toutesLesVariantes);
  switch (constat.code) {
    case 'C7':
      return { phrase: T.valeurSansToken(varianteCitee(contexte, `${texte(faits.axe) ?? ''}=${texte(faits.valeur) ?? ''}`)), lieu: sectionTokens, geste: T.valeurSansTokenStatut };
    case 'C8':
    case 'C10':
      // Le côté variant : le kit nomme la valeur du jeu (`faits.valeur`) et son écriture UCM, sans token ni segment.
      if (faits.cote === 'variant') {
        return { phrase: TC.valeurDeVariant(texte(faits.valeur) ?? '', texte(faits.propriete) ?? '', texte(faits.attendu) ?? ''), lieu: fixe(T.sectionVariants), geste: aucunGeste };
      }
      {
        const paire = nombreDeTokens > 1 ? null : pairePourUnSegment(texte(faits.token), texte(faits.segment), texte(faits.attendu));
        return {
          phrase: paire === null ? T.formeToleree(token(faits.token), texte(faits.segment) ?? '', texte(faits.attendu) ?? '', nombreDeTokens) : T.formeTolereeDuToken(texte(faits.segment) ?? '', texte(faits.attendu) ?? ''),
          lieu: sectionTokens, geste: T.formeTolereeStatut(nombreDeTokens), ...(paire === null ? {} : { details: [paire] }),
        };
      }
    case 'C9': {
      const paire = nombreDeTokens > 1 ? null : pairePourUnSegment(texte(faits.token), texte(faits.segment), texte(faits.valeur));
      return {
        phrase: paire === null ? T.ecritureDuVariant(token(faits.token), texte(faits.segment) ?? '', texte(faits.valeur) ?? '', nombreDeTokens) : T.ecritureDuVariantDuToken(texte(faits.segment) ?? '', texte(faits.valeur) ?? ''),
        lieu: sectionTokens, geste: T.ecritureDuVariantStatut, ...(paire === null ? {} : { details: [paire] }),
      };
    }
    case 'C15':
    case 'C16':
    case 'C22': {
      const axe = texte(faits.axe) ?? '';
      if (constat.code === 'C22' && faits.motif === 'mot-de-variante') return {
        phrase: T.repriseDeTokens(constat.variants.length, axe, texte(faits.valeur) ?? '', texte(faits.mot) ?? ''),
        lieu: sectionTokens, geste: T.repriseDeTokensStatut(axe, texte(faits.valeur) ?? '', texte(faits.mot) ?? ''),
      };
      const attendu = constat.code === 'C22' ? texte(faits.attendu) : null;
      return {
        phrase: [T.autreValeur(champPeint(faits), token(faits.token), varianteCitee(contexte, `${axe}=${texte(faits.segment) ?? ''}`)), ...(texte(faits.mot) ? [T.motDeLaVariante(texte(faits.valeur) ?? '', texte(faits.mot)!)] : []), ...(attendu === null ? [] : [T.tokenAttenduAbsent(attendu)])].join(' '),
        lieu: surLeLayer, geste: attendu === null ? T.autreValeurStatut : T.tokenAttenduAbsentStatut,
      };
    }
    case 'C17':
    case 'C24': {
      // Deux layers du même nom sous un même parent : le kit ne sait pas lequel lier (E5.4).
      if (faits.modele !== undefined && nombre(faits.homonymes) !== null) {
        return { phrase: TC.homonymes(layerCite(constat, contexte), texte(faits.parent) === null ? null : layerCite(constat, contexte, texte(faits.parent)!)), lieu: sansLayer, geste: TC.homonymesStatut };
      }
      if (faits.modele !== undefined) return { phrase: T.sansModele(varianteCitee(contexte, texte(faits.modele) ?? '')), lieu: surLeLayer, geste: T.sansModeleStatut };
      const attendu = texte(faits.attendu) ?? '';
      // Le nom du layer annonce un autre rôle (`Divider`, `Ring`) : seul un renommage dans Figma peut changer la réponse (E5.3).
      if (attendu === 'divider' || attendu === 'ring') {
        return { phrase: TC.nomDeLayerDUnRole(layerCite(constat, contexte), attendu), lieu: sansLayer, geste: TC.nomDeLayerDUnRoleStatut(attendu) };
      }
      // Les constats d'une carte de groupe (D6) ne partagent pas leur token : la phrase dit le rôle seul.
      if (nombre(faits.tokensDuGroupe) !== null) {
        return { phrase: T.autreRoleDuGroupe(champPeint(faits), texte(faits.role) ?? '', attendu), lieu: surLeLayer, geste: T.autreRoleStatut(attendu) };
      }
      const paire = pairePourUnRole(texte(faits.token), texte(faits.role), attendu);
      return {
        phrase: paire === null ? T.autreRole(champPeint(faits), token(faits.token), texte(faits.role) ?? '', attendu) : T.autreRoleDuToken(champPeint(faits), texte(faits.role) ?? '', attendu),
        lieu: surLeLayer, geste: T.autreRoleStatut(attendu), ...(paire === null ? {} : { details: [paire] }),
      };
    }
    case 'C18':
      return { phrase: T.scopeAbsent(scopeDeFigma(texte(faits.portee) ?? '')), lieu: surLeLayer, geste: T.scopeAbsentStatut(contexte.citer(mentionDeToken(token(faits.token)))) };
    case 'C19':
      return { phrase: T.autreComposant(texte(faits.token) ?? ''), lieu: surLeLayer, geste: T.autreComposantStatut(texte(faits.composant) ?? contexte.composant) };
    case 'C21':
      return { phrase: faits.structure === 'libre'
        ? T.horsDeLaMajoriteLibre(token(faits.nom), nombre(faits.variantsDuToken) ?? 0, token(faits.exemple), nombre(faits.autres) ?? 0)
        : T.horsDeLaMajorite(token(faits.nom), nombre(faits.autres) ?? 0, token(faits.exemple)), lieu: surLeLayer, geste: faits.structure === 'libre' ? T.horsDeLaMajoriteLibreStatut : T.horsDeLaMajoriteStatut };
    case 'C25':
      return { phrase: T.peintureSansToken(champPeint(faits), layerCite(constat, contexte)), lieu: sansLayer, geste: T.peintureSansTokenStatut };
    case 'C29': {
      const illisible = faits.recherche === 'incomplete';
      const phrase = illisible ? T.tailleSansVariableIllisible : T.tailleSansVariable;
      return {
        phrase: phrase(T.proprieteDeFigma(texte(faits.champ) ?? ''), layerCite(constat, contexte), nombre(faits.valeur) ?? 0),
        lieu: sansLayer, geste: illisible ? T.tailleSansVariableIllisibleStatut : T.tailleSansVariableStatut,
      };
    }
    case 'C80': {
      const champ = texte(faits.champ) ?? '';
      const famille = texte(faits.familleDuGroupe);
      const lies = (texte(faits.champsDuGroupe) ?? '').split(',').filter(Boolean);
      const propriete = famille !== null ? (famille === 'epaisseur' ? 'stroke weight' : 'radius') : T.proprieteDeFigma(champ);
      // Sans mention du sandbox, le kit cite le nom connu.
      const layer = layerCite(constat, contexte);
      const phrase = famille !== null && lies.length > 0
        ? T.liaisonHorsDuComposantChamps(propriete, lies, layer, texte(faits.token) ?? '', texte(faits.couche) ?? '', contexte.composant)
        : famille !== null
          ? T.liaisonHorsDuComposantFamille(famille, layer, texte(faits.token) ?? '', texte(faits.couche) ?? '', contexte.composant)
          : T.liaisonHorsDuComposant(propriete, layer, texte(faits.token) ?? '', texte(faits.couche) ?? '', contexte.composant);
      // Une taille que la préparation sait créer : le token manque au composant. Une couleur, ou une taille sans propriété de token, se lie à la main.
      const geste = proprietesDeComposantDuChamp(champ).length > 0 ? T.liaisonHorsDuComposantSansTokenStatut(contexte.composant, propriete) : T.liaisonHorsDuComposantStatut;
      return { phrase, lieu: sansLayer, geste };
    }
    case 'C86': {
      const ancienne = token(faits.ancienne);
      const retiree = faits.motif === 'retiree';
      const motif = texte(faits.motifRemplacement);
      const sort = texte(faits.cleCible) !== null;
      const phrase = retiree ? TL.retiree(ancienne) : sort ? TL.remplacantHorsDuComposant(ancienne, token(faits.cibleNom), texte(faits.couche) ?? '', contexte.composant)
        : motif ? TL.sansRemplacementUnique(ancienne, motif) : TL.sansCorrection(ancienne, texte(faits.library));
      const mesures = nombre(faits.mesuresDeContraste);
      const propriete = T.proprieteDeFigma(texte(faits.champ) ?? '');
      const aCreer = proprietesDeComposantDuChamp(texte(faits.champ) ?? '').length > 0 && (!retiree || (!constat.correction && !constat.question));
      const geste = !sort && !retiree ? aucunGeste : aCreer ? T.liaisonHorsDuComposantSansTokenStatut(contexte.composant, propriete) : T.liaisonHorsDuComposantStatut;
      return { phrase: mesures ? `${phrase} ${TL.mesuresBloquees(mesures)}` : phrase, lieu: surLeLayer, geste };
    }
    case 'C43':
      if (faits.seulementInternes === 1) return { phrase: T.internesSansRegles(Number(faits.internes), texte(faits.nomsInternes) ?? ''), lieu: toutesLesVariantes, geste: T.internesSansReglesStatut(Number(faits.internes)) };
      return { phrase: T.sansRegles, lieu: toutesLesVariantes, geste: T.sansReglesStatut };
    case 'C45':
      if (faits.ecart === 'regle-renommee') return { phrase: T.regleRenommee(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: toutesLesVariantes, geste: T.regleRenommeeStatut(texte(faits.propriete) ?? '') };
      if (faits.ecart === 'renommee') return { phrase: T.reglesRenommees(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: toutesLesVariantes, geste: T.reglesRenommeesStatut };
      if (faits.ecart === 'valeur-inconnue') return { phrase: T.valeurInconnue(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: toutesLesVariantes, geste: T.valeurInconnueStatut };
      if (faits.ecart === 'sans-propriete' && faits.surUnAxe !== undefined) return { phrase: T.regleSurUnAxe(texte(faits.regle) ?? ''), lieu: toutesLesVariantes, geste: T.regleSurUnAxeStatut };
      if (faits.ecart === 'sans-propriete' && (texte(faits.regle) ?? '') === '') return { phrase: T.reglesSansNom, lieu: toutesLesVariantes, geste: T.regleSansProprieteStatut };
      if (faits.ecart === 'sans-propriete') return { phrase: T.regleSansPropriete(texte(faits.regle) ?? '', texte(faits.composant) ?? contexte.composant), lieu: toutesLesVariantes, geste: T.regleSansProprieteStatut };
      if (faits.ecart === 'sans-valeur') {
        const valeurs = texte(faits.valeurs) ?? '';
        return { phrase: T.valeursSansRegle(texte(faits.propriete) ?? '', valeurs), lieu: toutesLesVariantes, geste: T.valeursSansRegleStatut(valeurs) };
      }
      return { phrase: T.proprieteSansRegle(texte(faits.propriete) ?? ''), lieu: toutesLesVariantes, geste: T.proprieteSansRegleStatut };
    case 'C59':
      return { phrase: T.texteSansSurface(layerCite(constat, contexte), token(faits.variable)), lieu: sansLayer, geste: T.texteSansSurfaceStatut };
    case 'C60':
      return { phrase: T.aliasDUnAutreMode(modeCite(contexte, texte(faits.mode) ?? ''), texte(faits.cible) ?? ''), lieu: sectionTokens, geste: T.aliasDUnAutreModeStatut(contexte.citer(mentionDeToken(texte(faits.variable) ?? ''))) };
    case 'C63':
      return structure(constat, contexte);
    case 'C94':
      return { phrase: TEXTES_DU_VOCABULAIRE.constat(String(faits.segment ?? '')), lieu: sectionTokens,
        geste: constat.correction ? TEXTES_DU_VOCABULAIRE.renommer : constat.question ? TEXTES_DU_VOCABULAIRE.choisir : TEXTES_DU_VOCABULAIRE.admis(String(faits.admis ?? '')) };
    case 'C65': {
      const propriete = T.proprieteDeFigma(texte(faits.champ) ?? '');
      const layer = layerCite(constat, contexte);
      return faits.motif === 'mauvaise-collection'
        ? { phrase: T.typoHorsCollection(layer, propriete, texte(faits.collection) ?? ''), lieu: sansLayer, geste: T.typoHorsCollectionStatut }
        : { phrase: T.typoSansLiaison(layer, propriete), lieu: sansLayer, geste: T.typoSansLiaisonStatut };
    }
    case 'C67':
      return { phrase: T.iconeSansProperty(texte(faits.propriete) ?? ''), lieu: surLeLayer, geste: T.iconeSansPropertyStatut };
    default:
      return null;
  }
}

/** C63 : la structure d'une variable du composant, par genre, avec les gestes du mode Tokens. */
function structure(constat: Constat, contexte: Contexte): Contenu | null {
  const { faits } = constat;
  const G = GESTES_DE_STRUCTURE;
  const variable = texte(faits.variable) ?? '';
  const mode = modeCite(contexte, texte(faits.mode) ?? '');
  const sectionTokens = fixe(T.sectionTokens);
  switch (faits.genre) {
    case 'cible-inaccessible':
      return { phrase: TI.cibleInaccessible(texte(faits.collection) ?? '', Number(faits.cibles), Number(faits.alias)), lieu: sectionTokens, geste: aucunGeste };
    case 'alias-supprime':
      return { phrase: T.aliasSupprime, lieu: sectionTokens, geste: T.autreCibleDeVariable(contexte.citer(mentionDeToken(variable))) };
    case 'library-inactive':
      return { phrase: T.libraryInactive(variable), lieu: sectionTokens, geste: G.activerLaLibrary(texte(faits.library) ?? '') };
    case 'sans-valeur-en-mode':
      return { phrase: T.sansValeurEnMode(mode), lieu: sectionTokens, geste: T.donnerUneValeurAuToken(contexte.citer(mentionDeToken(variable))) };
    case 'couleur-sans-alias':
      return { phrase: T.couleurSansAlias, lieu: sectionTokens, geste: T.lierLeTokenALaCouleur(contexte.citer(mentionDeToken(variable))) };
    case 'taille-selon-le-mode':
      return {
        phrase: TC.tailleSelonLeMode(nombre(faits.valeurClair) ?? 0, nombre(faits.valeurSombre) ?? 0),
        lieu: sectionTokens, geste: TC.tailleSelonLeModeStatut(contexte.citer(mentionDeToken(sansPrefixe(variable, contexte.composant)))),
      };
    case 'deux-axes-de-style':
      return { phrase: TC.deuxAxesDeStyle((texte(faits.axes) ?? '').split(', ')), lieu: fixe(T.sectionVariants), geste: TC.deuxAxesDeStyleStatut };
    case 'style-et-dossier':
      return { phrase: TC.styleEtDossier(texte(faits.style) ?? '', texte(faits.dossier) ?? ''), lieu: sectionTokens, geste: TC.styleEtDossierStatut(texte(faits.attendu) ?? '') };
    case undefined: {
      // Le contournement du thème sans correction : le token est distant, ou aucun token de theme ne tient son cran.
      const cible = texte(faits.cible);
      if (cible === null) return null;
      const geste = faits.distant !== undefined ? T.contournementDistantStatut(texte(faits.library)) : T.contournementDuThemeStatut(contexte.citer(mentionDeToken(variable)));
      return { phrase: T.contournementDuTheme(faits.distant !== undefined ? variable : null, mode, cible), lieu: sectionTokens, geste };
    }
    default:
      return null;
  }
}

/** La sorte d'un token de C32 : `couleur` et `taille` viennent du kit ; tout autre token (un libellé, une opacité) est `autre`, que `components` ne range pas. */
export const sorteDuToken = (faits: Constat['faits']): 'couleur' | 'taille' | 'autre' => (faits.couleur === 1 ? 'couleur' : faits.taille === 1 ? 'taille' : 'autre');

/** Un rayon (`cornerRadius` et ses quatre coins) ou une épaisseur de contour (`strokeWeight` et ses quatre côtés), lus par le kit ; tout autre champ est sa propre famille. */
export const familleDuChamp = (champ: string): string => familleDeChampSansEffet(champ) ?? champ;

/** Le champ de la famille qui couvre à lui seul tous les coins ou tous les côtés. */
const CHAMP_UNIFORME = ['cornerRadius', 'strokeWeight'];

/**
 * Vrai quand chaque calque du groupe C80, dans chaque variant, a ses quatre coins ou ses quatre côtés liés : seul ce cas permet de dire « chaque coin ».
 * Un calque couvert par son champ uniforme (`cornerRadius`, `strokeWeight`) compte pour les quatre.
 */
function laFamilleEstEntiere(groupe: readonly Constat[]): boolean {
  const parCalque = new Map<string, Set<string>>();
  for (const { variants, layers, faits } of groupe) {
    const calque = JSON.stringify([variants, layers, texte(faits.surcharge)]);
    parCalque.set(calque, (parCalque.get(calque) ?? new Set<string>()).add(texte(faits.champ) ?? ''));
  }
  return [...parCalque.values()].every((champs) => [...champs].some((champ) => CHAMP_UNIFORME.includes(champ)) || champs.size === 4);
}

/** Le constat qui représente un groupe (D6) : les variants et les layers de tous, et un fait qui dit que leurs tokens diffèrent. */
export function constatDuGroupe(groupe: readonly Constat[]): Constat {
  const [premier] = groupe;
  if (groupe.length === 1) return premier;
  const tokens = new Set(groupe.map((constat) => texte(constat.faits.token) ?? ''));
  const champs = [...new Set(groupe.map((constat) => texte(constat.faits.champ) ?? ''))];
  // Un groupe C80 qui mêle plusieurs champs d'une famille nomme la famille quand chaque calque a tous ses coins (ou côtés) liés, sinon les champs liés.
  const famille: Constat['faits'] = premier.code !== 'C80' || champs.length < 2 ? {}
    : laFamilleEstEntiere(groupe) ? { familleDuGroupe: familleDuChamp(champs[0]) } : { familleDuGroupe: familleDuChamp(champs[0]), champsDuGroupe: champs.join(',') };
  return {
    ...premier,
    variants: [...new Set(groupe.flatMap((constat) => constat.variants))],
    layers: [...new Set(groupe.flatMap((constat) => constat.layers))],
    faits: { ...premier.faits, ...(tokens.size > 1 ? { tokensDuGroupe: tokens.size } : {}), ...famille },
  };
}

/** Le geste et la conséquence d'un contenu, en morceaux : une chaîne vide ou absente ne laisse rien. */
const enMorceaux = (phrase: string | null | undefined, mentions: readonly Mention[]): readonly Morceau[] | undefined =>
  phrase === null || phrase === undefined ? undefined : morceauxDePhrase(phrase, mentions);

/**
 * La phrase d'un constat à faire dans Figma, ou d'un groupe de constats que la même phrase réunit (D6). `null` quand les faits ne donnent
 * pas de phrase précise : le constat du moteur de l'exporteur garde son `titre` et son `action`, un autre une phrase générique.
 * Un layer masqué le dit avant le reste : le designer ne cherche pas un layer qu'il ne voit pas.
 */
export function phraseDeConstat(constat: Constat, contexte: ContexteDePhrase, groupe: readonly Constat[] = [constat]): PhraseDeConstat | null {
  const registre = nouveauRegistre();
  const dansLeRegistre: Contexte = { ...contexte, citer: registre.citer };
  const vu = constatDuGroupe(groupe);
  const exacte = precise(vu, dansLeRegistre, groupe);
  if (exacte === null) return null;
  const masque = TC.masquage(layerCite(vu, dansLeRegistre), texte(vu.faits.masque), texte(vu.faits.ancetre) === null ? null : layerCite(vu, dansLeRegistre, texte(vu.faits.ancetre)!));
  const quoi = masque === '' ? exacte.phrase : `${masque} ${exacte.phrase}`;
  const consequence = enMorceaux(exacte.consequence, registre.mentions);
  const geste = enMorceaux(exacte.geste, registre.mentions);
  return {
    quoi: morceauxDePhrase(quoi, registre.mentions),
    ...(consequence === undefined ? {} : { consequence }),
    ...(geste === undefined ? {} : { geste }),
    lieu: exacte.lieu,
    details: exacte.details ?? [],
    ...(exacte.modele === undefined ? {} : { modele: exacte.modele }),
  };
}

/** Le total de paires, sans passer par un nombre : le kit rend un compte plus grand que 2^53 en chiffres. */
function total(mesurees: string | number | undefined, nonMesurees: string): string {
  try {
    return String(BigInt(nonMesurees) + BigInt(texte(mesurees) ?? '0'));
  } catch {
    return nonMesurees;
  }
}

/** Repli quand le kit ne donne pas `faits.ecriture` : l'état exclu, écrit comme les variants l'écrivent (`Disabled`), pris dans le premier variant dont la valeur est « disabled ». */
function etatExclu(constat: Constat, contexte: ContexteDePhrase): string {
  for (const nom of nomsDesVariants(constat, contexte)) {
    for (const paire of nom.split(', ')) {
      const valeur = paire.slice(paire.indexOf('=') + 1);
      if (valeur.toLowerCase() === 'disabled') return valeur;
    }
  }
  return 'Disabled';
}

function contenuDInformation(constat: Constat, contexte: Contexte): { readonly phrase: string; readonly lieu: LieuDePhrase } {
  const { faits } = constat;
  const layer = (nom: string): string => contexte.citer(lireLaMentionDuLayer(faits)?.segments.at(-1)?.texte === nom ? lireLaMentionDuLayer(faits)! : mentionDuLayerNomme(nom));
  const variante = (nom: string): string => { const mention = mentionDUneVariante(contexte.composant, contexte.variants, nom); return mention === null ? nom : contexte.citer(mention); };
  const modes = (nom: string | null): string | null => { const mention = mentionDesModes(nom); return mention === null ? null : contexte.citer(mention); };
  const calque = texte(faits.calque) === null ? null : layer(texte(faits.calque)!);
  const sansLayer = (phrase: string): { phrase: string; lieu: LieuDePhrase } => ({ phrase, lieu: duConstat({ sansLayer: true }) });
  if (constat.code === 'C53') {
    const nombreExclu = typeof faits.variantsExclus === 'number' ? faits.variantsExclus : 1;
    const ecriture = texte(faits.ecriture) ?? etatExclu(constat, contexte);
    const paire = mentionDUneVariante(contexte.composant, contexte.variants, ecriture);
    const mention = paire ?? (constat.variants.length === nombreExclu ? mentionDesVariants(contexte.composant, contexte.variants, nomsDesVariants(constat, contexte)) : null);
    return sansLayer(TI.variantsExclus(ecriture, nombreExclu, mention === null ? undefined : contexte.citer(mention)));
  }
  // Les deux informations de C31 portent `faits.genre` : un variant absent (type `verifier`) y porte ses paires, dont un axe pourrait s'appeler `genre`.
  if (constat.code === 'C31' && faits.genre === 'au-dela-de-la-borne') return sansLayer(T.variantsAuDelaDeLaBorne(Number(faits.variants), Number(faits.combinaisons)));
  if (constat.code === 'C31' && faits.genre === 'et-autres') return sansLayer(faits[FAIT_DE_LA_STRUCTURE_LIBRE] === undefined ? T.variantsAbsentsRestants(Number(faits.autres)) : T.faitsDeVariantsAbsentsRestants(Number(faits.autres)));
  if (constat.code === 'C85') return sansLayer(TI.pieceInterne);
  if (constat.code === 'C42' && faits.genre === 'premier-variant-hors-budget') return sansLayer(TI.premierVariantHorsBudget(Number(faits.layers), Number(faits.budget)));
  if (constat.code === 'C63' && faits.genre === 'cible-inaccessible') return sansLayer(TI.cibleInaccessible(texte(faits.collection) ?? '', Number(faits.cibles), Number(faits.alias)));
  if (constat.code === 'C63' && faits.genre === 'propriete-par-defaut') {
    return { phrase: TI.proprieteParDefaut(texte(faits.propriete) ?? '', texte(faits.valeur), faits.nomParDefaut !== undefined), lieu: fixe('') };
  }
  if (constat.code === 'C67' && faits.cause === 'icone-non-pilotee') return sansLayer(TI.iconeNonPilotee(calque ?? ''));
  if (constat.code === 'C67' && faits.cause === 'exposition-manquante') return sansLayer(TI.exposerIcone(calque ?? ''));
  if (constat.code === 'C64' && faits.motif === 'styles-mixtes') return { phrase: TI.stylesMixtes(calque ?? ''), lieu: duConstat() };
  if (constat.code === 'C49' || constat.code === 'C50') {
    if (faits.cause === 'fond-de-repli') return { phrase: TI.fondDeRepli, lieu: duConstat() };
    if (faits.borne !== undefined) return { phrase: TI.pairesNonMesurees(texte(faits.combinaisonsNonMesurees) ?? '0', total(faits.combinaisonsMesurees, texte(faits.combinaisonsNonMesurees) ?? '0')), lieu: fixe('') };
    const cause = texte(faits.cause);
    const raison = texte(faits.raison) ?? '';
    const champ = texte(faits.champ) ?? 'fills';
    if (faits.variante !== undefined && faits.cibles !== undefined && cause !== null) {
      return sansLayer(TI.contrasteNonMesureDansLaVariante(
        variante(texte(faits.variante) ?? ''), Number(faits.cibles), (texte(faits.calques) ?? '').split(' / ').filter(Boolean).map(layer), cause, raison,
      ));
    }
    if (cause === 'mode-illisible') {
      const variable = texte(faits.variable);
      const variableLiee = texte(faits.variableLiee);
      if (variable !== null) return sansLayer(TI.contrasteBloqueParVariable(
        variable, raison, modes(texte(faits.modesVariable) ?? texte(faits.modeVariable)), Number(faits.nombreDeMesures ?? 1),
      ));
      if (variableLiee !== null) return sansLayer(TI.contrasteBloqueParAlias(variableLiee));
    }
    if (cause === 'fond-indetermine') {
      const phrase = TI.contrasteBloqueParFond(champ, calque, raison, texte(faits.calqueDeFond) === null ? null : layer(texte(faits.calqueDeFond)!), faits[FAIT_DE_LA_STRUCTURE_LIBRE] !== undefined);
      if (phrase !== null) return sansLayer(phrase);
    }
    if (cause !== null) return sansLayer(TI.contrasteNonMesure(champ, calque, cause));
  }
  const phrase = texte(faits.titre) ?? texte(faits.message) ?? T.sansPhrase(constat.code);
  return { phrase, lieu: duConstat() };
}

/**
 * Ce que la section Informations du panneau montre d'un constat `info` : sa phrase et son lieu. Une information dit ce que l'analyse n'a pas
 * pu ou pas voulu mesurer ; elle n'a ni sévérité, ni statut, ni geste. Le kit rend huit sortes d'information : les variants désactivés
 * exclus du contraste (C53), une limite de lecture du contraste (C49, C50), le fond de repli pris sur la page Figma (C49, C50), la borne
 * des combinaisons de modes (C49), une icône que les règles ne pilotent pas (C67, cause `icone-non-pilotee` ; la cause
 * `icones-permises-non-lues` reste dans le rapport), une icône dont le choix n'est pas exposé sur l'hôte (C67, cause `exposition-manquante`, de la même sorte), un texte à plusieurs text styles (C64), une pièce interne analysée seule (C85) et
 * une propriété de variant à une seule valeur ou au nom par défaut de Figma (C63). Un autre constat `info` garde la phrase qu'il porte,
 * ou une phrase générique.
 */
export function phraseDInformation(constat: Constat, contexte: ContexteDePhrase): InformationDePhrase {
  const registre = nouveauRegistre();
  const { phrase, lieu } = contenuDInformation(constat, { ...contexte, citer: registre.citer });
  return { quoi: morceauxDePhrase(phrase, registre.mentions), lieu };
}
