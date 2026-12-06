/**
 * Ce que l'onglet À faire dans Figma montre d'un constat : l'intertitre de sa famille, sa phrase, son lieu et où le régler. Le calcul ne
 * touche pas au DOM. Chaque texte est une chaîne où les mots entre accents graves sont cités en code, sauf un chemin (il porte une barre
 * oblique), qui prend la puce de chemin ; `morceauxDuTexte` y reconnaît aussi les paires de Figma (`Severity=info, Variant=standard`) et les chemins de token (`colors/info/filled/border`). La phrase ne
 * cite les variantes par leur mention, dans la phrase ou la ligne de lieu.
 *
 * Les codes du kit dont les faits donnent une phrase précise ont leur phrase ici. Un constat du moteur de l'exporteur dit lui-même ce
 * qu'il y a à faire (`titre`, `action`, `calque`, `elements`) ; un autre garde une phrase générique.
 *
 * Contraste et accessibilité (C49 à C52) : le rapport s'écrit comme UCM Palettes l'écrit, tronqué à deux décimales ; une mesure s'écrit
 * « 3,90:1 » et son seuil « 4,5:1 ». Une recommandation (cible, anneau, texte sous 12 px) le dit dans son statut, jamais comme un manquement. Ce que
 * le plugin n'a pas pu mesurer (limite de lecture, borne des combinaisons, variants désactivés) est une information, pas une carte :
 * `../panneau/informations.ts` l'écrit.
 *
 * Trois faits que le kit ne rend pas encore complètent une mesure de texte ou d'icône : `premierPlan` et `fond` (la paire mesurée,
 * deux couleurs hexadécimales, le fond déjà composé) et `rapports` (les autres modes mesurés, un texte JSON de paires
 * `[étiquette du mode, rapport]`). Sans eux la mesure s'écrit sans échantillon, et les autres modes se réduisent à leur nombre.
 */
import { familleDeChampSansEffet, proprietesDeComposantDuChamp } from '@ucm-kit/core/controles';
import { ecrireContraste, ecrireSeuil } from '@ucm-kit/core/emplois';
import { mentionDeComposantImbrique, sorteDeLImbrique, type Mention } from '@ucm-kit/core/referentiel';

import type { Constat, Correction } from '../../messages/commun';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { type MorceauDeLieu } from '../composant/variants';
import { mentionDesModes, mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { carteDeQuestion } from '../questions/modele';
import { TEXTES } from '../textes';
import { citationDeMention, MOTIF_DE_CITATION } from '../textes/commun';

const T = TEXTES.aFaireDuComposant;
const TC = TEXTES.carteDuComposant;
const TL = TEXTES.ancienneLibrary;

/** La sorte de liaisons que porte une carte de modèle (C81) : les couleurs ou les tailles. */
export type SorteDeModele = 'couleurs' | 'tailles';

/** Une liaison du variant affiché : le layer par son identifiant, le champ de Figma, la sorte du champ et le nom du token. */
export interface LiaisonDuVariantAffiche {
  readonly layer: string;
  readonly champ: string;
  readonly sorte: SorteDeModele;
  readonly token: string;
}

export type SectionDAFaire = 'tokens' | 'variants' | 'contraste' | 'typographie' | 'visibilite';

/** L'ordre des intertitres. */
export const SECTIONS_D_A_FAIRE: readonly SectionDAFaire[] = ['tokens', 'variants', 'contraste', 'typographie', 'visibilite'];

const SECTION_DE_LA_FAMILLE: Readonly<Record<Constat['famille'], SectionDAFaire>> = {
  liaisons: 'tokens', tailles: 'tokens', tokens: 'tokens', regles: 'tokens', variants: 'variants', contraste: 'contraste',
  typographie: 'typographie', visibilite: 'visibilite', export: 'visibilite',
};

/** Du texte, un mot cité, un variant écrit comme Figma le nomme, un chemin de token, ou une mention (layer, mode, variantes) que le socle dessine. */
export type MorceauDeTexte = string | { readonly code: string } | { readonly variant: string } | { readonly chemin: string } | { readonly mention: Mention };

export interface ContexteDAFaire {
  /** Le registre de citations de la carte courante, absent hors de son calcul. */
  readonly citer?: (mention: Mention) => string;
  readonly composant: string;
  readonly variants: ReadonlyArray<{ readonly id: string; readonly nom: string }>;
  /** Le nom d'un layer par son identifiant. */
  readonly layers: ReadonlyMap<string, string>;
  /** Les liaisons du variant que la vue lit : la carte d'un modèle (C81) en tire les layers et le token de chacun. Absent, la carte n'a pas de liste. */
  readonly liaisons?: readonly LiaisonDuVariantAffiche[];
}

/** Une ligne de faits sous une carte ouverte : un libellé, puis un texte ou la paire mesurée (rapport, seuil, modes). */
export interface MesureDeCarte {
  readonly rapport: string;
  readonly seuil: string;
  readonly modes: string;
  /** La paire mesurée : le premier plan et son fond, quand le constat les porte. */
  readonly echantillon: { readonly premierPlan: string; readonly fond: string } | null;
}

export type FaitDeCarte =
  | { readonly libelle: string; readonly texte: string }
  | { readonly libelle: string; readonly lignes: readonly string[] }
  | { readonly libelle: string; readonly mesure: MesureDeCarte };

/** Une ligne de la liste d'un modèle : un layer, son champ et son token dans le variant modèle, sans le préfixe du composant. */
export interface LigneDeModele {
  readonly layer: string;
  readonly champ: string;
  readonly token: string;
}

/** Ce que porte la carte d'un modèle (C81) : le variant à envoyer au sandbox et la liste de ses liaisons, vide quand la vue ne lit pas ce variant. */
export interface ModeleDeCarte {
  readonly variant: string;
  readonly lignes: readonly LigneDeModele[];
}

export interface CarteDAFaire {
  /** Le constat que la carte montre : le premier de son groupe. */
  readonly constat: Constat;
  /** Les constats que la carte réunit (D6), dont `constat` ; Ignorer les écarte tous. */
  readonly groupe: readonly Constat[];
  /** Les layers que Sélectionner vise : le calque peint d'une surcharge quand le constat en porte un, sinon son layer. */
  readonly aSelectionner: readonly string[];
  readonly section: SectionDAFaire;
  readonly phrase: string;
  /** La phrase en morceaux quand elle cite une mention ; absent sinon, et `phrase` se découpe par `morceauxDuTexte`. `phrase` en garde le texte seul. */
  readonly morceaux?: readonly MorceauDeTexte[];
  /** La ligne grise sous la phrase ; vide quand le constat ne désigne aucun lieu. */
  readonly lieu: readonly MorceauDeLieu[];
  readonly statut: string | null;
  readonly morceauxDuStatut?: readonly MorceauDeTexte[];
  readonly faits: readonly FaitDeCarte[];
  /** Présent pour C81 : la carte propose les liaisons d'un variant modèle au lieu de décrire un geste dans Figma. */
  readonly modele?: ModeleDeCarte;
}

/** `phrase` écrit `citationDeMention(rang)` là où la mention de ce rang, dans `mentions`, se pose. */
type Contenu = Omit<CarteDAFaire, 'constat' | 'groupe' | 'aSelectionner' | 'section' | 'faits' | 'lieu' | 'morceaux'> & { readonly lieu: string | readonly MorceauDeLieu[]; readonly faits?: readonly FaitDeCarte[] };

const PAIRES = '[A-Z][A-Za-z0-9]*=[\\w-]+';
const MOTIF = new RegExp(`(${PAIRES}(?:, ${PAIRES})*)|((?<![\\w=])[a-z0-9-]+(?:/[a-z0-9,.{}-]+)+)`, 'g');

/** Découpe un texte : les accents graves citent un mot, ou un chemin quand il porte une barre oblique ; les variants et les chemins nus se reconnaissent dans le reste. */
export function morceauxDuTexte(texte: string): MorceauDeTexte[] {
  const morceaux: MorceauDeTexte[] = [];
  texte.split('`').forEach((partie, rang) => {
    if (rang % 2 === 1) {
      morceaux.push(partie.includes('/') ? { chemin: partie } : { code: partie });
      return;
    }
    let curseur = 0;
    for (const trouve of partie.matchAll(MOTIF)) {
      const debut = trouve.index ?? 0;
      if (debut > curseur) morceaux.push(partie.slice(curseur, debut));
      morceaux.push(trouve[1] === undefined ? { chemin: trouve[0] } : { variant: trouve[0] });
      curseur = debut + trouve[0].length;
    }
    if (curseur < partie.length) morceaux.push(partie.slice(curseur));
  });
  return morceaux.filter((morceau) => morceau !== '');
}

/** Découpe une phrase où `citationDeMention(rang)` marque la place d'une mention de `mentions` ; le reste passe par `morceauxDuTexte`. */
export function morceauxAvecMentions(phrase: string, mentions: readonly Mention[]): MorceauDeTexte[] {
  const morceaux: MorceauDeTexte[] = [];
  let curseur = 0;
  for (const trouvee of phrase.matchAll(MOTIF_DE_CITATION)) {
    const debut = trouvee.index ?? 0;
    morceaux.push(...morceauxDuTexte(phrase.slice(curseur, debut)));
    const mention = mentions[Number(trouvee[1])];
    if (mention !== undefined) morceaux.push({ mention });
    curseur = debut + trouvee[0].length;
  }
  morceaux.push(...morceauxDuTexte(phrase.slice(curseur)));
  return morceaux;
}

/** La phrase sans mise en forme, pour les noms accessibles et les tests : chaque mention y est son texte. */
export const phraseAplatie = (phrase: string, mentions: readonly Mention[]): string =>
  phrase.replace(MOTIF_DE_CITATION, (_, rang: string) => (mentions[Number(rang)] === undefined ? '' : texteDeLaMention(mentions[Number(rang)])));

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : typeof valeur === 'number' ? String(valeur) : null);

function sansPrefixe(nom: string, composant: string): string {
  const prefixe = `${composant.toLowerCase()}/`;
  return nom.toLowerCase().startsWith(prefixe) ? nom.slice(prefixe.length) : nom;
}

export function nomsDesVariants(constat: Constat, contexte: ContexteDAFaire): string[] {
  return constat.variants.map((variant) => contexte.variants.find((candidat) => candidat.id === variant)?.nom ?? variant);
}

function calqueDe(constat: Constat, contexte: ContexteDAFaire): string | null {
  const nomme = texte(constat.faits.calque);
  if (nomme !== null) return nomme;
  const noms = [...new Set(constat.layers.map((layer) => contexte.layers.get(layer)).filter((nom): nom is string => nom !== undefined))];
  return noms.length === 1 ? noms[0] : null;
}

/** Le modèle réserve une place dans la phrase ; le rendu pose la mention du kit. */
const citer = (contexte: ContexteDAFaire, mention: Mention): string => contexte.citer?.(mention) ?? texteDeLaMention(mention);
function layerCite(constat: Constat, contexte: ContexteDAFaire, nom?: string, type?: string): string {
  const mention = nom === undefined || nom === calqueDe(constat, contexte) ? lireLaMentionDuLayer(constat.faits) : null;
  const nomConnu = nom ?? calqueDe(constat, contexte) ?? '';
  const variante = contexte.variants.some((v) => v.nom === nomConnu) ? mentionDUneVariante(contexte.composant, contexte.variants, nomConnu) : null;
  return citer(contexte, variante ?? mention ?? mentionDuLayerNomme(nomConnu, type));
}
function varianteCitee(contexte: ContexteDAFaire, nom: string): string {
  const mention = mentionDUneVariante(contexte.composant, contexte.variants, nom);
  return mention === null ? nom : citer(contexte, mention);
}
const modeCite = (contexte: ContexteDAFaire, nom: string): string => { const mention = mentionDesModes(nom); return mention === null ? nom : citer(contexte, mention); };
const pieceCitee = (contexte: ContexteDAFaire, nom: string): string => nom === '' ? '' : citer(contexte, mentionDeComposantImbrique(nom, sorteDeLImbrique({ nom, reglesTrouvees: false })));

/**
 * Le calque que peint une surcharge (`faits.surcharge`, aussi celui que C92 peint) : c'est lui que Sélectionner vise, pas le layer lu, qui
 * peut être l'instance entière. Sans surcharge, le layer du constat.
 */
export function layersASelectionner(constat: Constat): readonly string[] {
  const peint = texte(constat.faits.surcharge);
  return peint === null ? constat.layers : [peint];
}

/**
 * Le chemin du calque peint, depuis le layer lu : les noms des instances traversées puis celui du calque. Le kit le range en chaîne
 * jointe par « › » (`faits.chemin`) ; un tableau de noms se lit de même. Sans chemin, le nom du calque, puis celui du layer.
 */
export function cheminDuCalque(constat: Constat, contexte: ContexteDAFaire): string | null {
  const brut: unknown = constat.faits.chemin;
  if (Array.isArray(brut)) {
    const noms = brut.filter((nom): nom is string => typeof nom === 'string' && nom !== '');
    if (noms.length > 0) return noms.join(' › ');
  }
  return texte(constat.faits.chemin) ?? calqueDe(constat, contexte);
}

/** Le lieu : les variants (sauf si la phrase les cite), le layer, puis ce que le constat désigne d'autre. */
export function lieuDe(constat: Constat, contexte: ContexteDAFaire, options: { readonly variantsDansLaPhrase?: boolean; readonly apres?: readonly string[]; readonly sansLayer?: boolean } = {}): MorceauDeLieu[] {
  const parties: MorceauDeLieu[][] = [];
  const noms = nomsDesVariants(constat, contexte);
  if (options.variantsDansLaPhrase !== true) {
    const variantes = mentionDesVariants(contexte.composant, contexte.variants, noms);
    parties.push(variantes === null ? [] : [{ mention: variantes }]);
  }
  const calque = options.sansLayer === true ? null : cheminDuCalque(constat, contexte);
  // Le layer racine d'un variant porte le nom du variant : le répéter n'apprend rien.
  if (calque !== null && !noms.includes(calque)) {
    const mentionDuLayer = lireLaMentionDuLayer(constat.faits);
    parties.push([{ mention: mentionDuLayer ?? mentionDuLayerNomme(calque) }]);
  }
  parties.push(...(options.apres ?? []).map((partie) => [partie]));
  return parties.flatMap((partie, rang) => (rang === 0 ? partie : [', ', ...partie]));
}

/** Un rapport mesuré, écrit comme UCM Palettes l'écrit : tronqué à deux décimales, « 3,90:1 ». */
const rapportEnTexte = (valeur: number): string => `${ecrireContraste(valeur)}:1`;

const nombre = (valeur: string | number | undefined): number | null => (typeof valeur === 'number' ? valeur : null);

/** Les modes d'une mesure, sans le nom de leur collection : « intencial en Dark » donne « Dark ». */
function modesEnPhrase(etiquette: string | null): string | null {
  if (etiquette === null) return null;
  return etiquette.split(', ').map((partie) => (partie.includes(' en ') ? partie.slice(partie.indexOf(' en ') + 4) : partie)).join(', ');
}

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
function modesCites(faits: Constat['faits'], contexte: ContexteDAFaire): string | null {
  const mode = texte(faits.mode);
  const mesures = rapportsMesures(texte(faits.rapports)).map(([etiquette]) => etiquette);
  // Un relevé ancien peut garder une collection à mode constant : `modesQuiVarient` la retire, comme pour les lignes de mesure.
  const mention = mentionDesModes(mode === null ? null : modesQuiVarient([mode, ...mesures])(mode));
  return mention === null ? null : citer(contexte, mention);
}

/** Les autres modes mesurés, une ligne chacun : « intencial en Light : 7,1:1 ». Vide quand le fait manque ou n'est pas lisible. */
function lignesDesAutresModes(rapports: readonly [string, number][]): string[] {
  return rapports.filter(([etiquette]) => etiquette !== '').map(([etiquette, rapport]) => T.modeEtRapport(etiquette, rapportEnTexte(rapport)));
}

/**
 * Un échec mesuré sur la page, une carte ou la page Figma. La phrase porte la mesure et la garantie de Palettes : le mode s'écrit sans
 * le nom de sa collection, comme dans les autres phrases de contraste. Le statut dit ce qui reste à vérifier.
 */
function contrasteSurUnFond(constat: Constat, contexte: ContexteDAFaire, fond: string, usage: string, mesure: { rapport: string; seuil: string }): Contenu {
  const { faits } = constat;
  const variable = texte(faits.variableDuTheme);
  const { mode, rapports } = modesDuConstat(faits);
  const cites = modesCites(faits, contexte);
  const base = T.contrasteSurUnFond(fond, usage, mesure.rapport, mesure.seuil, cites);
  let garantie: string;
  let statut: string;
  if (fond === 'page-figma') {
    garantie = T.aucuneGarantiePageFigma;
    statut = T.aucuneGarantieStatut(contexte.composant);
  } else if (variable === null) {
    garantie = T.aucuneGarantieHorsDuTheme;
    statut = T.aucuneGarantieStatut(contexte.composant);
  } else if (faits.garanti === 'oui') {
    garantie = T.garantiePourLaVariable(variable);
    statut = T.garantiePourLaVariableStatut;
  } else {
    garantie = T.sansGarantieSurLeFond(fond);
    statut = T.sansGarantieSurLeFondStatut(contexte.composant, fond);
  }
  const premierPlan = texte(faits.premierPlan);
  const couleurDuFond = texte(faits.fond);
  const echantillon = premierPlan !== null && couleurDuFond !== null ? { premierPlan, fond: couleurDuFond } : null;
  const detail: FaitDeCarte[] = usage === 'stroke' || usage === 'anneau' ? [] : [{ libelle: T.mesure, mesure: { ...mesure, modes: mode ?? '', echantillon } }];
  const lignes = lignesDesAutresModes(rapports);
  if (detail.length > 0 && lignes.length > 0) detail.push({ libelle: T.autresModes, lignes });
  return { phrase: `${base} ${garantie}`, lieu: lieuDe(constat, contexte), statut, faits: detail };
}

function contraste(constat: Constat, contexte: ContexteDAFaire): Contenu {
  const noms = nomsDesVariants(constat, contexte);
  const { faits } = constat;
  if (faits.anneauVisible === 0) {
    return { phrase: T.sansAnneau(noms.length > 1), lieu: lieuDe(constat, contexte), statut: T.sansAnneauStatut };
  }
  const usage = texte(faits.usage) ?? 'texte';
  const rapport = nombre(faits.rapport);
  const seuil = nombre(faits.seuil);
  const mesure = rapport !== null && seuil !== null ? { rapport: rapportEnTexte(rapport), seuil: ecrireSeuil(seuil) } : null;
  const fondNomme = texte(faits.fondNomme);
  if (fondNomme !== null && mesure !== null) return contrasteSurUnFond(constat, contexte, fondNomme, usage, mesure);
  const { mode, rapports } = modesDuConstat(faits);
  const cites = modesCites(faits, contexte);
  const phrase = T.manqueDeContraste(usage, cites);
  if (usage === 'stroke' || usage === 'anneau') {
    const calque = texte(faits.calque) ?? 'ring';
    return {
      phrase,
      lieu: lieuDe(constat, contexte, { sansLayer: mesure !== null, apres: mesure === null ? [] : [T.auLieuDe(mesure.rapport, mesure.seuil)] }),
      statut: usage === 'anneau' ? T.manqueDeContrasteDeLAnneauStatut(calque) : T.manqueDeContrasteDuStrokeStatut,
    };
  }
  const premierPlan = texte(faits.premierPlan);
  const fond = texte(faits.fond);
  const echantillon = premierPlan !== null && fond !== null ? { premierPlan, fond } : null;
  const detail: FaitDeCarte[] = mesure === null ? [] : [{ libelle: T.mesure, mesure: { ...mesure, modes: mode ?? '', echantillon } }];
  const lignes = lignesDesAutresModes(rapports);
  const autres = nombre(faits.autresModes);
  if (mesure !== null && lignes.length > 0) detail.push({ libelle: T.autresModes, lignes });
  else if (mesure !== null && autres !== null && autres > 0) detail.push({ libelle: T.autresModes, texte: T.sousLeSeuil(autres) });
  return { phrase, lieu: lieuDe(constat, contexte), statut: T.manqueDeContrasteStatut, faits: detail };
}

/** Ce que l'accessibilité dit d'autre qu'un rapport : le texte sous 12 px (C49), l'anneau (C51) et la cible (C52). */
function accessibilite(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const { faits } = constat;
  const noms = nomsDesVariants(constat, contexte);
  switch (constat.code) {
    case 'C49':
      if (faits.fontSize === undefined) return null;
      return {
        phrase: T.texteTropPetit(layerCite(constat, contexte), nombre(faits.fontSize) ?? 0, nombre(faits.seuil) ?? 12),
        lieu: lieuDe(constat, contexte),
        statut: T.recommandation,
      };
    case 'C51':
      if (faits.strokeWeight === undefined) return null;
      return {
        phrase: T.anneauTropFin(nombre(faits.strokeWeight) ?? 0, nombre(faits.espaceRecommande) ?? 2, nombre(faits.epaisseurRecommandee) ?? 2),
        lieu: lieuDe(constat, contexte, { sansLayer: noms.length > 1 }),
        statut: T.recommandation,
      };
    case 'C52': {
      if (faits.largeur === undefined) return null;
      const largeur = nombre(faits.largeur) ?? 0;
      const hauteur = nombre(faits.hauteur) ?? 0;
      const seuil = nombre(faits.seuil) ?? 0;
      const lieu = lieuDe(constat, contexte, { sansLayer: true });
      return constat.type === 'corriger'
        ? { phrase: T.zoneTropPetite(largeur, hauteur, seuil), lieu, statut: T.zoneTropPetiteStatut }
        : { phrase: T.cibleTactile(Math.min(largeur, hauteur), hauteur <= largeur, seuil, noms.length > 1), lieu, statut: T.recommandation };
    }
    default:
      return null;
  }
}

function precise(constat: Constat, contexte: ContexteDAFaire, groupe: readonly Constat[]): Contenu | null {
  const { faits } = constat;
  const noms = nomsDesVariants(constat, contexte);
  switch (constat.code) {
    case 'C42':
      return faits.genre === 'premier-variant-hors-budget'
        ? { phrase: TEXTES.informationsDuPanneau.premierVariantHorsBudget(Number(faits.layers), Number(faits.budget)), lieu: lieuDe(constat, contexte), statut: null }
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
          lieu: lieuDe(constat, contexte, { sansLayer: true }),
          statut: aCorrigerDansLaLibrary ? T.aliasDistantsStatut(library) : T.mauvaisesCiblesStatut(admises),
          faits: [{ libelle: T.aliasAModifier, lignes: groupe.map(({ faits }) =>
            T.ligneDAlias(texte(faits.token) ?? '', texte(faits.cible) ?? '', nombre(faits.nombreDeCalques) ?? 0, texte(faits.remplacant), nombre(faits.enDur))) }],
        };
      }
      const calques = nombre(faits.nombreDeCalques) ?? 0;
      const lieu = calques > 1
        ? lieuDe(constat, contexte, { sansLayer: true, apres: [T.layersConcernes(calques)] })
        : lieuDe(constat, contexte);
      return cible
        ? { phrase: T.mauvaiseCible(token, cible, couche), lieu,
          statut: aCorrigerDansLaLibrary ? T.aliasDistantStatut(library) : nombre(faits.enDur) !== null ? T.valeurEnDurStatut(nombre(faits.enDur)!) : T.mauvaiseCibleStatut(admises),
          ...(texte(faits.remplacant) || nombre(faits.enDur) !== null ? { faits: [{ libelle: T.aliasAModifier, lignes: [T.ligneDAlias(token, cible, calques, texte(faits.remplacant), nombre(faits.enDur))] }] } : {}) }
        : { phrase: T.mauvaiseCouche(token, couche), lieu, statut: T.mauvaiseCoucheStatut(admises) };
    }
    case 'C31':
      return { phrase: T.variantAbsent(varianteCitee(contexte, Object.entries(faits).filter(([propriete]) => propriete !== 'mentionDuLayer').map(([propriete, valeur]) => `${propriete}=${valeur}`).join(', '))), lieu: T.sectionVariants, statut: T.variantAbsentStatut };
    case 'C32': {
      const token = sansPrefixe(texte(faits.token) ?? '', contexte.composant);
      const tokens = [...new Set(groupe.map((membre) => sansPrefixe(texte(membre.faits.token) ?? '', contexte.composant)))];
      const statutIllisible = T.tokenIllisibleStatut(contexte.composant, sorteDuToken(faits), tokens.length > 1);
      if (tokens.length > 1) {
        const statut = faits.motif === 'nom-illisible' ? statutIllisible : faits.motif === 'sans-variant' ? T.tokensSansVariantStatut : faits.distant === undefined ? T.tokensInutilisesStatut : T.tokensInutilisesDistantsStatut(texte(faits.library));
        const phrase = faits.motif === 'nom-illisible' ? T.tokensIllisibles(tokens) : faits.motif === 'sans-variant' ? T.tokensSansVariant(tokens) : T.tokensInutilises(tokens);
        return { phrase, lieu: T.sectionTokens, statut };
      }
      if (faits.motif === 'nom-illisible') return { phrase: T.tokenIllisible(token), lieu: T.sectionTokens, statut: statutIllisible };
      return faits.motif === 'sans-variant'
        ? { phrase: T.tokenSansVariant(token), lieu: T.sectionTokens, statut: T.tokenSansVariantStatut }
        : { phrase: T.tokenInutilise(token), lieu: T.sectionTokens, statut: faits.distant === undefined ? T.tokenInutiliseStatut : T.tokenInutiliseDistantStatut(texte(faits.library)) };
    }
    case 'C33':
      return { phrase: T.variantSansToken(texte(faits.variant) !== null ? varianteCitee(contexte, texte(faits.variant)!) : (() => { const mention = mentionDesVariants(contexte.composant, contexte.variants, noms); return mention === null ? '' : citer(contexte, mention); })(), texte(faits.famille) ?? ''), lieu: T.sectionTokens, statut: T.variantSansTokenStatut };
    case 'C83': {
      const wrapper = texte(faits.wrapper);
      if (wrapper === null) return null;
      const proprietes = (texte(faits.proprietes) ?? '').split(', ').filter(Boolean);
      return {
        phrase: T.axeNonExpose(proprietes, wrapper, texte(faits.composant) ?? contexte.composant),
        lieu: lieuDe(constat, contexte, { sansLayer: true }),
        statut: T.axeNonExposeStatut(wrapper),
      };
    }
    case 'C84': {
      const [n, total] = [nombre(faits.n), nombre(faits.total)];
      if (n === null || total === null) return null;
      return { phrase: T.couleursSansVariant(n, total, texte(faits.axe), texte(faits.role)), lieu: T.sectionVariants, statut: T.couleursSansVariantStatut };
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
        lieu: lieuDe(constat, contexte, { apres: texte(faits.styleAttendu) === null ? [] : [T.styleAttendu(texte(faits.styleAttendu) ?? '')] }),
        statut: T.sansTextStyleStatut,
      };
    case 'C66':
      return icone(constat, contexte);
    case 'C89':
      return nomParDefaut(constat, contexte);
    case 'C90':
      return texteQuiSuitSonContenu(constat, contexte);
    case 'C91':
      return layerSousPlusieursNoms(constat, contexte);
    case 'C87': {
      const hote = texte(faits.hote) ?? contexte.composant;
      return {
        phrase: T.couleurDePiece(pieceCitee(contexte, texte(faits.piece) ?? ''), hote, varianteCitee(contexte, texte(faits.variante) ?? ''), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.origine) ?? 'sans-token', texte(faits.token) ?? ''),
        lieu: '', statut: T.couleurDePieceStatut(hote),
      };
    }
    case 'C88': {
      const hote = texte(faits.hote) ?? contexte.composant;
      const composant = texte(faits.composant) ?? '';
      return {
        phrase: T.couleurDInstance(pieceCitee(contexte, texte(faits.piece) ?? ''), varianteCitee(contexte, texte(faits.variante) ?? ''), composant, layerCite(constat, contexte, texte(faits.instance) ?? '', 'INSTANCE'), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.origine) ?? 'en-dur', texte(faits.token) ?? '', hote),
        lieu: '', statut: T.couleurDInstanceStatut(hote, composant),
      };
    }
    case 'C92': {
      const hote = texte(faits.hote) ?? contexte.composant;
      // Une carte réunit les variantes où la même icône garde la couleur de son composant : elle en dit le nombre, non le nom de la première.
      const variantes = new Set(groupe.map(({ faits: dUn }) => texte(dUn.variante) ?? '')).size;
      return {
        phrase: T.couleurDIcone(pieceCitee(contexte, texte(faits.piece) ?? ''), varianteCitee(contexte, texte(faits.variante) ?? ''), layerCite(constat, contexte, texte(faits.instance) ?? '', 'INSTANCE'), texte(faits.champ) ?? 'fills', layerCite(constat, contexte), texte(faits.token) ?? '', nombre(faits.sousInstance) === 1, variantes)
          + (constat.question?.candidats.length === 0 ? ` ${T.couleurDIconeSansCandidat(hote)}` : ''),
        lieu: '', statut: T.couleurDIconeStatut(hote),
      };
    }
    case 'C93': {
      // Une carte réunit toutes les liaisons sans effet du composant : elle en dit le nombre, et le layer seulement quand il n'y en a qu'une.
      const natures = new Set(groupe.map(({ faits: dUn }) => texte(dUn.nature) ?? ''));
      return {
        phrase: T.liaisonsSansEffet(groupe.length, natures, texte(faits.calque) ?? '', texte(faits.variable) ?? ''),
        lieu: lieuDe(constat, contexte, { sansLayer: true }), statut: T.liaisonsSansEffetStatut(groupe.length),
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
function composantInterne(constat: Constat, contexte: ContexteDAFaire): string | null {
  const proprietaire = texte(constat.faits.proprietaire);
  return proprietaire !== null && proprietaire !== contexte.composant ? proprietaire : null;
}

const dansLInterne = (interne: string | null, phrase: string, contexte: ContexteDAFaire): string => (interne === null ? phrase : T.dansLeComposantInterne(pieceCitee(contexte, interne), phrase));

/** Une carte qui porte une proposition (une correction ou une question) dit ce que le renommage change dans le contrat. */
const avecLaNote = (constat: Constat, statut: string): string =>
  (constat.corrections !== undefined && constat.corrections.length > 0) || constat.question?.saisie !== undefined ? `${statut}. ${T.noteDeRenommage}` : statut;

/** La phrase qui dit pourquoi des layers ne reçoivent aucune proposition : une règle `@icons` les cite, les règles n'ont pas été lues, ou le composant n'a pas été lu en entier. Vide sinon. */
function phraseDesReglesDIcones(constat: Constat, contexte: ContexteDAFaire): string {
  const liste = (fait: string): string[] => (texte(constat.faits[fait]) ?? '').split(', ').filter((nom) => nom !== '');
  const citees = liste('reglesIcones').map((nom) => layerCite(constat, contexte, nom));
  const nonLues = liste('reglesIconesNonLues').map((nom) => layerCite(constat, contexte, nom));
  return [
    ...(citees.length > 0 ? [T.reglesIcones(citees)] : []), ...(nonLues.length > 0 ? [T.reglesIconesNonLues(nonLues)] : []),
    // Le relevé n'a pas lu tout le composant : aucun nom n'est proposé, car il ne s'écrirait que sur les variants lus.
    ...(constat.faits.lectureIncomplete === 1 ? [T.lectureIncomplete] : []),
  ].join(' ');
}

const avecLesReglesDIcones = (constat: Constat, phrase: string, contexte: ContexteDAFaire): string => {
  const regles = phraseDesReglesDIcones(constat, contexte);
  return regles === '' ? phrase : `${phrase} ${regles}`;
};

/** C89 : des layers gardent le nom que Figma leur a donné ; les règles `@icons` qui citent un layer le disent. */
function nomParDefaut(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const noms = lignesDeNom(constat, 'calques', 'calque', 'type').map(({ nom }) => nom);
  if (noms.length === 0) return null;
  const phrase = dansLInterne(composantInterne(constat, contexte), T.nomParDefaut(noms.map((nom) => layerCite(constat, contexte, nom))), contexte);
  return {
    phrase: avecLesReglesDIcones(constat, phrase, contexte),
    lieu: lieuDe(constat, contexte, { sansLayer: true }),
    statut: avecLaNote(constat, T.nomParDefautStatut(noms.length)),
  };
}

/** C90 : des textes prennent le nom de leur contenu ; la propriété s'écrit sans son suffixe `#…`. */
function texteQuiSuitSonContenu(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const textes = lignesDeNom(constat, 'textes', 'texte', 'reference').map(({ nom, suffixe }) => ({ nom: layerCite(constat, contexte, nom, 'TEXT'), propriete: suffixe.replace(/#[^#]*$/, '') }));
  if (textes.length === 0) return null;
  return {
    phrase: avecLesReglesDIcones(constat, dansLInterne(composantInterne(constat, contexte), T.texteQuiSuitSonContenu(textes), contexte), contexte),
    lieu: lieuDe(constat, contexte, { sansLayer: true }),
    statut: avecLaNote(constat, T.texteQuiSuitSonContenuStatut(textes.length)),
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

/** C91 : une phrase par propriété qui pilote, sous des noms différents, le même layer dans plusieurs variants. */
function layerSousPlusieursNoms(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const connus = contexte.variants.map(({ nom }) => nom);
  const phrases = Array.from({ length: nombre(constat.faits.references) ?? 0 }, (_, rang) => {
    const propriete = (texte(constat.faits[`reference${rang + 1}`]) ?? '').replace(/#[^#]*$/, '');
    const noms = Array.from({ length: nombre(constat.faits[`noms${rang + 1}`]) ?? 0 }, (_, j) => {
      const nom = texte(constat.faits[`nom${rang + 1}-${j + 1}`]);
      if (nom === null) return [];
      const variantes = variantesDeLaListe(texte(constat.faits[`variants${rang + 1}-${j + 1}`]) ?? '', connus);
      const mention = variantes === null ? null : mentionDesVariants(contexte.composant, contexte.variants, variantes);
      return [{ nom: layerCite(constat, contexte, nom), variants: mention === null ? null : citer(contexte, mention) }];
    }).flat();
    return propriete === '' || noms.length === 0 ? [] : [T.layerSousPlusieursNoms(propriete, noms)];
  }).flat();
  if (phrases.length === 0) return null;
  return {
    phrase: avecLesReglesDIcones(constat, dansLInterne(composantInterne(constat, contexte), phrases.join(' '), contexte), contexte),
    lieu: lieuDe(constat, contexte, { sansLayer: true }),
    statut: avecLaNote(constat, T.layerSousPlusieursNomsStatut),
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
function modeleDeLiaisons(constat: Constat, contexte: ContexteDAFaire): Contenu {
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
    phrase: T.modeleEnDur(layers, sorte, variantesCitees === null ? nombre(faits.variants) ?? 0 : citer(contexte, variantesCitees)),
    lieu: [T.modeleLie(layers), ...(modeleCite === null ? [] : [{ mention: modeleCite }])],
    statut: null,
    modele: { variant, lignes: duKit.length > 0 ? duKit : duVariantLu },
  };
}

/** C66 : l'icône d'un variant, par motif. */
function icone(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const { faits } = constat;
  const lieu = lieuDe(constat, contexte);
  const token = texte(faits.variable) ?? '';
  // Les tokens que le variant prévoit, un par nom, écrits pour se mettre entre accents graves : « a` ou `b ».
  const attendu = (texte(faits.attendu) ?? '').split(',').filter(Boolean).join('` ou `');
  switch (faits.motif) {
    case 'pas-une-instance':
    case 'autre-composant':
      return { phrase: T.iconePasUneInstance, lieu, statut: T.iconePasUneInstanceStatut };
    case 'couleur-sans-variable':
      return { phrase: T.iconeSansCouleur, lieu, statut: attendu === '' ? T.iconeCouleurStatut : T.iconeCouleurAutreTokenStatut(attendu) };
    case 'couleur-hors-premier-plan':
      return attendu === ''
        ? { phrase: T.iconeCouleurHorsPremierPlan(token), lieu, statut: T.iconeCouleurStatut }
        : { phrase: T.iconeCouleurAutreToken(token, attendu), lieu, statut: T.iconeCouleurAutreTokenStatut(attendu) };
    default:
      return null;
  }
}

/** Le champ peint d'un constat de liaison : « texte » pour une plage, sinon le fill ou le stroke. */
const champPeint = (faits: Constat['faits']): string => (faits.plageDebut !== undefined ? 'texte' : T.proprieteDeFigma(texte(faits.champ) ?? 'fills'));

/**
 * Les constats de liaison et de nom qui restent sans proposition : une question sans candidat, ou un fait que seul Figma
 * corrige. La phrase dit le fait lu ; le statut dit le geste.
 */
function liaisonOuNom(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const { faits } = constat;
  const surLeLayer = lieuDe(constat, contexte);
  const sansLayer = lieuDe(constat, contexte, { sansLayer: true });
  const token = (valeur: string | number | undefined): string => sansPrefixe(texte(valeur) ?? '', contexte.composant);
  const nombreDeTokens = nombre(faits.tokens) ?? 1;
  switch (constat.code) {
    case 'C7':
      return { phrase: T.valeurSansToken(varianteCitee(contexte, `${texte(faits.axe) ?? ''}=${texte(faits.valeur) ?? ''}`)), lieu: T.sectionTokens, statut: T.valeurSansTokenStatut };
    case 'C8':
    case 'C10':
      // Le côté variant : le kit nomme la valeur du jeu (`faits.valeur`) et son écriture UCM, sans token ni segment.
      if (faits.cote === 'variant') {
        return { phrase: TC.valeurDeVariant(texte(faits.valeur) ?? '', texte(faits.propriete) ?? '', texte(faits.attendu) ?? ''), lieu: T.sectionVariants, statut: null };
      }
      return {
        phrase: T.formeToleree(token(faits.token), texte(faits.segment) ?? '', texte(faits.attendu) ?? '', nombreDeTokens),
        lieu: T.sectionTokens, statut: T.formeTolereeStatut(nombreDeTokens),
      };
    case 'C9':
      return {
        phrase: T.ecritureDuVariant(token(faits.token), texte(faits.segment) ?? '', texte(faits.valeur) ?? '', nombreDeTokens),
        lieu: T.sectionTokens, statut: T.ecritureDuVariantStatut,
      };
    case 'C15':
    case 'C16':
    case 'C22': {
      const axe = texte(faits.axe) ?? '';
      return {
        phrase: T.autreValeur(champPeint(faits), token(faits.token), varianteCitee(contexte, `${axe}=${texte(faits.segment) ?? ''}`), varianteCitee(contexte, `${axe}=${texte(faits.valeur) ?? ''}`)),
        lieu: surLeLayer, statut: T.autreValeurStatut,
      };
    }
    case 'C17':
    case 'C24': {
      // Deux layers du même nom sous un même parent : le kit ne sait pas lequel lier (E5.4).
      if (faits.modele !== undefined && nombre(faits.homonymes) !== null) {
        return { phrase: TC.homonymes(layerCite(constat, contexte), texte(faits.parent) === null ? null : layerCite(constat, contexte, texte(faits.parent)!)), lieu: lieuDe(constat, contexte, { sansLayer: true }), statut: TC.homonymesStatut };
      }
      if (faits.modele !== undefined) return { phrase: T.sansModele(varianteCitee(contexte, texte(faits.modele) ?? '')), lieu: surLeLayer, statut: T.sansModeleStatut };
      const attendu = texte(faits.attendu) ?? '';
      // Le nom du layer annonce un autre rôle (`Divider`, `Ring`) : seul un renommage dans Figma peut changer la réponse (E5.3).
      if (attendu === 'divider' || attendu === 'ring') {
        return { phrase: TC.nomDeLayerDUnRole(layerCite(constat, contexte), attendu), lieu: sansLayer, statut: TC.nomDeLayerDUnRoleStatut(attendu) };
      }
      // Les constats d'une carte de groupe (D6) ne partagent pas leur token : la phrase dit le rôle seul.
      if (nombre(faits.tokensDuGroupe) !== null) {
        return { phrase: T.autreRoleDuGroupe(champPeint(faits), texte(faits.role) ?? '', attendu), lieu: surLeLayer, statut: T.autreRoleStatut(attendu) };
      }
      return { phrase: T.autreRole(champPeint(faits), token(faits.token), texte(faits.role) ?? '', attendu), lieu: surLeLayer, statut: T.autreRoleStatut(attendu) };
    }
    case 'C18':
      return { phrase: T.scopeAbsent(token(faits.token), TEXTES.scopeDeFigma(texte(faits.portee) ?? '')), lieu: surLeLayer, statut: T.scopeAbsentStatut };
    case 'C19':
      return { phrase: T.autreComposant(texte(faits.token) ?? ''), lieu: surLeLayer, statut: T.autreComposantStatut(texte(faits.composant) ?? contexte.composant) };
    case 'C21':
      return { phrase: T.horsDeLaMajorite(token(faits.nom), nombre(faits.autres) ?? 0, token(faits.exemple)), lieu: surLeLayer, statut: T.horsDeLaMajoriteStatut };
    case 'C25':
      return { phrase: T.peintureSansToken(champPeint(faits), layerCite(constat, contexte)), lieu: sansLayer, statut: T.peintureSansTokenStatut };
    case 'C29': {
      const illisible = faits.recherche === 'incomplete';
      const phrase = illisible ? T.tailleSansVariableIllisible : T.tailleSansVariable;
      return {
        phrase: phrase(T.proprieteDeFigma(texte(faits.champ) ?? ''), layerCite(constat, contexte), nombre(faits.valeur) ?? 0),
        lieu: sansLayer, statut: illisible ? T.tailleSansVariableIllisibleStatut : T.tailleSansVariableStatut,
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
      const statut = proprietesDeComposantDuChamp(champ).length > 0 ? T.liaisonHorsDuComposantSansTokenStatut(contexte.composant, propriete) : T.liaisonHorsDuComposantStatut;
      return { phrase, lieu: sansLayer, statut };
    }
    case 'C86': {
      const ancienne = token(faits.ancienne);
      const motif = texte(faits.motifRemplacement);
      const sort = texte(faits.cleCible) !== null;
      const phrase = sort ? TL.remplacantHorsDuComposant(ancienne, token(faits.cibleNom), texte(faits.couche) ?? '', contexte.composant)
        : motif ? TL.sansRemplacementUnique(ancienne, motif) : TL.sansCorrection(ancienne, texte(faits.library));
      const mesures = nombre(faits.mesuresDeContraste);
      const propriete = T.proprieteDeFigma(texte(faits.champ) ?? '');
      const statut = !sort ? null : proprietesDeComposantDuChamp(texte(faits.champ) ?? '').length > 0 ? T.liaisonHorsDuComposantSansTokenStatut(contexte.composant, propriete) : T.liaisonHorsDuComposantStatut;
      return { phrase: mesures ? `${phrase} ${TL.mesuresBloquees(mesures)}` : phrase, lieu: surLeLayer, statut };
    }
    case 'C43':
      if (faits.seulementInternes === 1) return { phrase: T.internesSansRegles(Number(faits.internes), texte(faits.nomsInternes) ?? ''), lieu: TEXTES.variants.tous, statut: T.internesSansReglesStatut(Number(faits.internes)) };
      return { phrase: T.sansRegles, lieu: TEXTES.variants.tous, statut: T.sansReglesStatut };
    case 'C45':
      if (faits.ecart === 'regle-renommee') return { phrase: T.regleRenommee(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: TEXTES.variants.tous, statut: T.regleRenommeeStatut(texte(faits.propriete) ?? '') };
      if (faits.ecart === 'renommee') return { phrase: T.reglesRenommees(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: TEXTES.variants.tous, statut: T.reglesRenommeesStatut };
      if (faits.ecart === 'valeur-inconnue') return { phrase: T.valeurInconnue(texte(faits.regle) ?? '', texte(faits.propriete) ?? ''), lieu: TEXTES.variants.tous, statut: T.valeurInconnueStatut };
      if (faits.ecart === 'sans-propriete' && faits.surUnAxe !== undefined) return { phrase: T.regleSurUnAxe(texte(faits.regle) ?? ''), lieu: TEXTES.variants.tous, statut: T.regleSurUnAxeStatut };
      if (faits.ecart === 'sans-propriete' && (texte(faits.regle) ?? '') === '') return { phrase: T.reglesSansNom, lieu: TEXTES.variants.tous, statut: T.regleSansProprieteStatut };
      if (faits.ecart === 'sans-propriete') return { phrase: T.regleSansPropriete(texte(faits.regle) ?? '', texte(faits.composant) ?? contexte.composant), lieu: TEXTES.variants.tous, statut: T.regleSansProprieteStatut };
      if (faits.ecart === 'sans-valeur') {
        const valeurs = texte(faits.valeurs) ?? '';
        return { phrase: T.valeursSansRegle(texte(faits.propriete) ?? '', valeurs), lieu: TEXTES.variants.tous, statut: T.valeursSansRegleStatut(valeurs) };
      }
      return { phrase: T.proprieteSansRegle(texte(faits.propriete) ?? ''), lieu: TEXTES.variants.tous, statut: T.proprieteSansRegleStatut };
    case 'C59':
      return { phrase: T.texteSansSurface(layerCite(constat, contexte), token(faits.variable)), lieu: sansLayer, statut: T.texteSansSurfaceStatut };
    case 'C60':
      return { phrase: T.aliasDUnAutreMode(texte(faits.variable) ?? '', modeCite(contexte, texte(faits.mode) ?? ''), texte(faits.cible) ?? ''), lieu: T.sectionTokens, statut: T.aliasDUnAutreModeStatut };
    case 'C63':
      return structure(constat, contexte);
    case 'C65': {
      const propriete = T.proprieteDeFigma(texte(faits.champ) ?? '');
      const layer = layerCite(constat, contexte);
      return faits.motif === 'mauvaise-collection'
        ? { phrase: T.typoHorsCollection(layer, propriete, texte(faits.collection) ?? ''), lieu: sansLayer, statut: T.typoHorsCollectionStatut }
        : { phrase: T.typoSansLiaison(layer, propriete), lieu: sansLayer, statut: T.typoSansLiaisonStatut };
    }
    case 'C67':
      return { phrase: T.iconeSansProperty(texte(faits.propriete) ?? ''), lieu: surLeLayer, statut: T.iconeSansPropertyStatut };
    default:
      return null;
  }
}

/** C63 : la structure d'une variable du composant, par genre, avec les gestes du mode Tokens. */
function structure(constat: Constat, contexte: ContexteDAFaire): Contenu | null {
  const { faits } = constat;
  const variable = texte(faits.variable) ?? '';
  const mode = modeCite(contexte, texte(faits.mode) ?? '');
  switch (faits.genre) {
    case 'cible-inaccessible':
      return { phrase: TEXTES.informationsDuPanneau.cibleInaccessible(texte(faits.collection) ?? '', Number(faits.cibles), Number(faits.alias)), lieu: T.sectionTokens, statut: null };
    case 'alias-supprime':
      return { phrase: T.aliasSupprime(variable), lieu: T.sectionTokens, statut: TEXTES.autreCible };
    case 'library-inactive':
      return { phrase: T.libraryInactive(variable), lieu: T.sectionTokens, statut: TEXTES.activerLaLibrary(texte(faits.library) ?? '') };
    case 'sans-valeur-en-mode':
      return { phrase: T.sansValeurEnMode(variable, mode), lieu: T.sectionTokens, statut: TEXTES.donnerUneValeurEnMode(mode) };
    case 'couleur-sans-alias':
      return { phrase: T.couleurSansAlias(variable), lieu: T.sectionTokens, statut: TEXTES.lierALaCouleur };
    case 'taille-selon-le-mode':
      return {
        phrase: TC.tailleSelonLeMode(sansPrefixe(variable, contexte.composant), nombre(faits.valeurClair) ?? 0, nombre(faits.valeurSombre) ?? 0),
        lieu: T.sectionTokens, statut: TC.tailleSelonLeModeStatut,
      };
    case 'deux-axes-de-style':
      return { phrase: TC.deuxAxesDeStyle((texte(faits.axes) ?? '').split(', ')), lieu: T.sectionVariants, statut: TC.deuxAxesDeStyleStatut };
    case 'style-et-dossier':
      return { phrase: TC.styleEtDossier(texte(faits.style) ?? '', texte(faits.dossier) ?? ''), lieu: T.sectionTokens, statut: TC.styleEtDossierStatut(texte(faits.attendu) ?? '') };
    case undefined: {
      // Le contournement du thème sans correction : le token est distant, ou aucun token de theme ne tient son cran.
      const cible = texte(faits.cible);
      if (cible === null) return null;
      const statut = faits.distant !== undefined ? T.contournementDistantStatut(texte(faits.library)) : T.contournementDuThemeStatut;
      return { phrase: T.contournementDuTheme(variable, mode, cible), lieu: T.sectionTokens, statut };
    }
    default:
      return null;
  }
}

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
function constatDuGroupe(groupe: readonly Constat[]): Constat {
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

/** La carte d'un constat à faire dans Figma, ou d'un groupe de constats que la même carte réunit (D6, voir `regrouperLesConstats`). */
export function carteDAFaire(constat: Constat, contexte: ContexteDAFaire, groupe: readonly Constat[] = [constat]): CarteDAFaire {
  const section = SECTION_DE_LA_FAMILLE[constat.famille];
  const vu = constatDuGroupe(groupe);
  const aSelectionner = [...new Set(groupe.flatMap(layersASelectionner))];
  const mentions: Mention[] = [];
  contexte = { ...contexte, citer: (mention) => { mentions.push(mention); return citationDeMention(mentions.length - 1); } };
  const exacte = precise(vu, contexte, groupe);
  // Un layer masqué le dit avant le reste (Q-F3-1) : le designer ne cherche pas un layer qu'il ne voit pas.
  const masque = TC.masquage(layerCite(vu, contexte), texte(vu.faits.masque), texte(vu.faits.ancetre) === null ? null : layerCite(vu, contexte, texte(vu.faits.ancetre)!));
  if (exacte) {
    const contenu = exacte;
    const phrase = masque === '' ? exacte.phrase : `${masque} ${exacte.phrase}`;
    return {
      constat, groupe, aSelectionner, section, faits: [], ...contenu, phrase: phraseAplatie(phrase, mentions),
      ...(mentions.length > 0 ? { morceaux: morceauxAvecMentions(phrase, mentions) } : {}),
      ...(exacte.statut === null ? {} : { statut: phraseAplatie(exacte.statut, mentions), morceauxDuStatut: morceauxAvecMentions(exacte.statut, mentions) }),
      lieu: typeof exacte.lieu === 'string' ? (exacte.lieu === '' ? [] : [exacte.lieu]) : exacte.lieu,
    };
  }
  const { faits } = vu;
  // Un constat ignoré qui porte une question (C12, C13) n'a pas de phrase propre : il garde le titre de sa question.
  const question = carteDeQuestion(vu, contexte);
  const phrase = texte(faits.titre) ?? texte(faits.message) ?? carteDeQuestion(vu, contexte)?.titreEnTexte ?? T.sansPhrase(vu.code);
  const elements = texte(faits.elements);
  const noms = nomsDesVariants(vu, contexte);
  const nomme = noms.length > 0 && noms.every((nom) => phrase.includes(nom));
  return { constat, groupe, aSelectionner, section, phrase, ...(texte(faits.titre) === null && texte(faits.message) === null && question ? { morceaux: question.titre.map((m) => typeof m === 'string' || 'mention' in m ? m : 'chemin' in m ? { chemin: m.chemin } : { code: 'retire' in m ? m.retire : m.retenu }) } : {}), lieu: lieuDe(vu, contexte, { variantsDansLaPhrase: nomme, apres: elements === null ? [] : [elements] }), statut: texte(faits.action), faits: [] };
}

/**
 * Les corrections qu'un constat porte : la correction seule, puis celles d'un constat à plusieurs cibles (C89, C90) ou les réponses à saisie
 * que le panneau y range. Tout lecteur des corrections d'un constat passe par cette aide : lire `correction` seul oublie `corrections`.
 */
export const correctionsDuConstat = (constat: Pick<Constat, 'correction' | 'corrections'>): readonly Correction[] => [...(constat.correction ? [constat.correction] : []), ...(constat.corrections ?? [])];

/** Les constats à faire dans Figma : ni correction (seule ou multiple), ni question à trancher. Une question sans candidat ne se répond pas : elle reste ici, sauf la question à saisie, où le designer écrit un nom. */
export const estAFaire = (constat: Constat): boolean => correctionsDuConstat(constat).length === 0 && (constat.question === undefined || (constat.question.candidats.length === 0 && constat.question.saisie === undefined));

/** Un rayon (`cornerRadius` et ses quatre coins) ou une épaisseur de contour (`strokeWeight` et ses quatre côtés), lus par le kit ; tout autre champ est sa propre famille. */
const familleDuChamp = (champ: string): string => familleDeChampSansEffet(champ) ?? champ;

/** Le chemin du calque pour une clé de groupe : la racine d'un variant porte le nom de son variant (voir `lieuDe`), donc elle compte pour un seul chemin. */
function cheminDuGroupe(constat: Constat, contexte: ContexteDAFaire): string | null {
  const chemin = cheminDuCalque(constat, contexte);
  return chemin !== null && nomsDesVariants(constat, contexte).includes(chemin) ? 'racine' : chemin;
}

/** La sorte d'un token de C32 : `couleur` et `taille` viennent du kit ; tout autre token (un libellé, une opacité) est `autre`, que `components` ne range pas. */
const sorteDuToken = (faits: Constat['faits']): 'couleur' | 'taille' | 'autre' => (faits.couleur === 1 ? 'couleur' : faits.taille === 1 ? 'taille' : 'autre');

/**
 * La clé de groupe d'un constat C17 ou C24 sans correction ni question (D6) : le même code, le même champ peint, le même rôle lu, le même
 * rôle attendu et le même chemin de calque. C32 sans correction ni question se groupe par sorte de token (couleur, que le kit marque `couleur: 1`, taille, que le kit marque `taille: 1`, ou autre), motif, et library d'un token distant. `null` pour tout autre constat, qui garde sa carte. Un constat qui nomme un modèle ou des
 * homonymes a sa phrase propre et ne se groupe pas. Un C86 sans correction se groupe par ancienne variable, sa clé (deux variables de même nom portent chacune leurs mesures de contraste), library nommée et chemin de
 * calque : la même liaison dans chaque variant fait une carte. C80 sans correction se groupe par token lié, famille de champ (rayon, épaisseur du
 * contour) et chemin de calque. Pour C80 et C86, la racine d'un variant compte pour un seul chemin. C92 sans correction ni question se groupe par pièce,
 * token lié, champ peint et chemin du calque (l'instance, puis le calque). C20 réunit les alias qui visent la même collection et admettent les mêmes cibles.
 */
function cleDeGroupe(constat: Constat, contexte: ContexteDAFaire): string | null {
  // C93, à faire (« Ne plus proposer » sur la correction) ou ignoré : une seule carte par composant, comme sa carte de corrections.
  if (constat.code === 'C93') return JSON.stringify([constat.code]);
  if (constat.code === 'C20' && estAFaire(constat) && constat.limite !== true) {
    const { cible, couche, admises } = constat.faits;
    if (typeof cible === 'string' && cible && typeof couche === 'string' && couche && typeof admises === 'string' && admises) {
      return JSON.stringify([constat.code, couche, admises.split(',').sort()]);
    }
  }
  if (constat.code === 'C32' && estAFaire(constat) && constat.limite !== true) {
    const { token, motif, distant, library } = constat.faits;
    if (typeof token === 'string' && token && (motif === 'nom-illisible' || motif === 'sans-variant' || motif === 'inutilise')) {
      return JSON.stringify([constat.code, sorteDuToken(constat.faits), motif, distant ?? null, texte(library)]);
    }
  }
  if (constat.code === 'C86' && estAFaire(constat)) return JSON.stringify([constat.code, texte(constat.faits.ancienne), texte(constat.faits.cleVariable), texte(constat.faits.library), cheminDuGroupe(constat, contexte)]);
  if (constat.code === 'C80' && estAFaire(constat)) return JSON.stringify([constat.code, texte(constat.faits.token), familleDuChamp(texte(constat.faits.champ) ?? ''), cheminDuGroupe(constat, contexte)]);
  // C92 sans correction ni question se groupe par pièce, token lié, champ peint et chemin du calque (l'instance, puis le calque) : la même icône dans chaque variant fait une carte.
  if (constat.code === 'C92' && estAFaire(constat)) {
    const { faits } = constat;
    return JSON.stringify([constat.code, texte(faits.piece), texte(faits.token), texte(faits.origine), texte(faits.champ), texte(faits.indice), texte(faits.instance), texte(faits.calque), texte(faits.sousInstance)]);
  }
  if ((constat.code !== 'C17' && constat.code !== 'C24') || !estAFaire(constat) || constat.limite === true) return null;
  const { faits } = constat;
  if (faits.modele !== undefined || faits.homonymes !== undefined) return null;
  return JSON.stringify([constat.code, champPeint(faits), texte(faits.role), texte(faits.attendu), cheminDuCalque(constat, contexte)]);
}

/** Réunit les constats de même clé de groupe en une liste ; la liste prend la place de son premier constat. Les autres constats restent seuls. */
export function regrouperLesConstats(constats: readonly Constat[], contexte: ContexteDAFaire): Constat[][] {
  const groupes = new Map<string, Constat[]>();
  const sortie: Constat[][] = [];
  for (const constat of constats) {
    const cle = cleDeGroupe(constat, contexte);
    const existant = cle === null ? undefined : groupes.get(cle);
    if (existant) existant.push(constat);
    else {
      const nouveau = [constat];
      sortie.push(nouveau);
      if (cle !== null) groupes.set(cle, nouveau);
    }
  }
  return sortie;
}

/** Les cartes de ces constats, par intertitre puis dans l'ordre des constats. */
export function cartesDAFaire(constats: readonly Constat[], contexte: ContexteDAFaire): CarteDAFaire[] {
  const cartes = regrouperLesConstats(constats, contexte).map((groupe) => carteDAFaire(groupe[0], contexte, groupe));
  return SECTIONS_D_A_FAIRE.flatMap((section) => cartes.filter((carte) => carte.section === section));
}
