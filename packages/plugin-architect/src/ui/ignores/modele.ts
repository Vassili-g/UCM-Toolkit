/**
 * Ce que l'onglet À faire dans Figma montre d'un constat : l'intertitre de sa famille, sa phrase, son lieu et où le régler. Le calcul ne
 * touche pas au DOM. La phrase, sa conséquence et son geste viennent du kit (`phraseDeConstat`, `controles/phrasesDesConstats.ts`), en
 * `Morceau[]` que la carte commune du socle dessine telle quelle (`./carte.ts`) ; ce fichier calcule le lieu. `morceauxDuTexte` y reconnaît
 * les paires de Figma (`Severity=info, Variant=standard`) et les chemins de token (`colors/info/filled/border`) dans le titre d'un constat
 * du moteur de l'exporteur et dans le titre d'une question. La phrase ne cite les variantes que par leur mention, dans la phrase ou la ligne
 * de lieu.
 *
 * Un constat du moteur de l'exporteur dit lui-même ce qu'il y a à faire (`titre`, `impact`, `action`, `calque`, `elements`) ; un autre garde une
 * phrase générique. Ce que le plugin n'a pas pu mesurer (limite de lecture, borne des combinaisons, variants désactivés) est une
 * information, pas une carte : `../panneau/informations.ts` l'écrit.
 */
import { phraseDeConstat, constatDuGroupe, calqueDe, nomsDesVariants, familleDuChamp, champPeint, sorteDuToken, type ContexteDePhrase, type DetailDePhrase, type LieuDePhrase, type LiaisonDuVariantAffiche, type LigneDeModele } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, morceauEmphase, morceauMention, morceauTexte, type Mention, type Morceau } from '@ucm-kit/core/referentiel';

import { PREFIXE_DES_CONSTATS_DU_MOTEUR, type Constat, type Correction } from '../../messages/commun';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { type MorceauDeLieu } from '../composant/variants';
import { mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { carteDeQuestion } from '../questions/modele';
import { TEXTES } from '../textes';
import { MOTIF_DE_CITATION, citationDeMention } from '../textes/commun';

const T = TEXTES.aFaireDuComposant;

/** Le kit possède ces trois noms ; le panneau, les cartes de corrections et les tests les lisent ici. */
export { nomsDesVariants, type LiaisonDuVariantAffiche, type LigneDeModele };



export type SectionDAFaire = 'tokens' | 'variants' | 'contraste' | 'typographie' | 'visibilite';

/** L'ordre des intertitres. */
export const SECTIONS_D_A_FAIRE: readonly SectionDAFaire[] = ['tokens', 'variants', 'contraste', 'typographie', 'visibilite'];

const SECTION_DE_LA_FAMILLE: Readonly<Record<Constat['famille'], SectionDAFaire>> = {
  liaisons: 'tokens', tailles: 'tokens', tokens: 'tokens', regles: 'tokens', variants: 'variants', contraste: 'contraste',
  typographie: 'typographie', visibilite: 'visibilite', export: 'visibilite',
};

/** Du texte, un mot cité, un variant écrit comme Figma le nomme, un chemin de token, ou une mention (layer, mode, variantes) que le socle dessine. */
export type MorceauDeTexte = string | { readonly code: string } | { readonly variant: string } | { readonly chemin: string } | { readonly mention: Mention };

/** Ce que le kit sait du composant où le constat se lit : son nom, ses variants, le nom de ses layers et les liaisons du variant que la vue lit. */
export type ContexteDAFaire = ContexteDePhrase;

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
  /** La phrase sans mise en forme (noms accessibles, tests). */
  readonly phrase: string;
  readonly quoi: readonly Morceau[];
  /** Ce que le constat change ou n'est pas ; absent quand la phrase n'en dit rien. */
  readonly consequence?: readonly Morceau[];
  /** Ce que le designer fait ; absent d'un constat sans geste. */
  readonly geste?: readonly Morceau[];
  /** Où le constat se lit : les mentions du lieu, séparées par `, `, que `./carte.ts` range dans la ligne Où ; vide quand le constat ne désigne aucun lieu. */
  readonly lieu: readonly MorceauDeLieu[];
  /** Les lignes que le kit range sous la phrase : la mesure, les autres modes, les alias à modifier. */
  readonly details: readonly DetailDePhrase[];
  /** Présent pour C81 : la carte propose les liaisons d'un variant modèle au lieu de décrire un geste dans Figma. */
  readonly modele?: ModeleDeCarte;
}

const PAIRES = '\\p{Lu}[\\p{L}\\p{M}\\p{N}]*=[\\p{L}\\p{M}\\p{N}_-]+';
const MOTIF = new RegExp(`(${PAIRES}(?:, ${PAIRES})*)|((?<![\\p{L}\\p{M}\\p{N}_=])[\\p{Ll}\\p{M}\\p{N}-]+(?:/[\\p{Ll}\\p{M}\\p{N},.{}-]+)+)`, 'gu');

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

/**
 * Un texte du constat, du moteur de l'exporteur ou d'une question, en `Morceau[]` : un mot cité devient une emphase, un chemin de token
 * aussi, une paire de Figma la mention de sa variante quand le composant la connaît.
 */
export function versLesMorceaux(texte: string | readonly MorceauDeTexte[], contexte: Pick<ContexteDAFaire, 'composant' | 'variants'>): Morceau[] {
  const morceaux = typeof texte === 'string' ? morceauxDuTexte(texte) : texte;
  return morceaux.map((morceau): Morceau => {
    if (typeof morceau === 'string') return morceauTexte(morceau);
    if ('code' in morceau) return morceauEmphase(morceau.code);
    if ('chemin' in morceau) return morceauEmphase(morceau.chemin);
    if ('mention' in morceau) return morceauMention(morceau.mention);
    const mention = mentionDUneVariante(contexte.composant, contexte.variants, morceau.variant);
    return mention === null ? morceauTexte(morceau.variant) : morceauMention(mention);
  });
}

/** Le lieu que le kit annonce : une ligne fixe, ou celle que `lieuDe` calcule depuis le constat. */
export function lieuDeLaPhrase(lieu: LieuDePhrase, constat: Constat, contexte: ContexteDAFaire): MorceauDeLieu[] {
  if (lieu.sorte === 'constat') return lieuDe(constat, contexte, { sansLayer: lieu.sansLayer, apres: lieu.apres });
  return lieu.morceaux.map((morceau): MorceauDeLieu => ('texte' in morceau ? morceau.texte : 'mention' in morceau ? { mention: morceau.mention } : morceau.emphase));
}

/**
 * Le calque que peint une surcharge (`faits.surcharge`, aussi celui que C92 peint) : c'est lui que Sélectionner vise, pas le layer lu, qui
 * peut être l'instance entière. Sans surcharge, le layer du constat. Un constat du moteur de l'exporteur range la racine d'un variant dans
 * `variants` et non dans `layers` (`constatsDuMoteur`) : Sélectionner vise les deux, sinon un point écrit pour tous les variants n'a aucune cible.
 */
export function layersASelectionner(constat: Constat): readonly string[] {
  const peint = texte(constat.faits.surcharge);
  if (peint !== null) return [peint];
  return constat.id.startsWith(PREFIXE_DES_CONSTATS_DU_MOTEUR) ? [...new Set([...constat.variants, ...constat.layers])] : constat.layers;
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
  // Une partie vide (le composant n'a pas de variantes à citer) ne laisse pas sa virgule en tête de la ligne.
  return parties.filter((partie) => partie.length > 0).flatMap((partie, rang) => (rang === 0 ? partie : [', ', ...partie]));
}


/**
 * La carte d'un constat à faire dans Figma, ou d'un groupe de constats que la même carte réunit (D6, voir `regrouperLesConstats`). La phrase
 * précise vient du kit ; sans elle, le constat garde son titre, celui de sa question, ou la phrase générique. Le statut d'avant est le geste,
 * puis la conséquence après un point : le panneau le lit encore ainsi, jusqu'à la carte commune.
 */
export function carteDAFaire(constat: Constat, contexte: ContexteDAFaire, groupe: readonly Constat[] = [constat]): CarteDAFaire {
  const section = SECTION_DE_LA_FAMILLE[constat.famille];
  const vu = constatDuGroupe(groupe);
  const aSelectionner = [...new Set(groupe.flatMap(layersASelectionner))];
  const exacte = phraseDeConstat(constat, contexte, groupe);
  if (exacte) {
    return {
      constat, groupe, aSelectionner, section, details: exacte.details,
      ...(exacte.modele === undefined ? {} : { modele: exacte.modele }),
      phrase: aplatirLesMorceaux(exacte.quoi),
      quoi: exacte.quoi,
      ...(exacte.consequence === undefined ? {} : { consequence: exacte.consequence }),
      ...(exacte.geste === undefined ? {} : { geste: exacte.geste }),
      lieu: lieuDeLaPhrase(exacte.lieu, vu, contexte),
    };
  }
  const { faits } = vu;
  // Un constat ignoré qui porte une question (C12, C13) n'a pas de phrase propre : il garde le titre de sa question.
  const question = carteDeQuestion(vu, contexte);
  const phrase = texte(faits.titre) ?? texte(faits.message) ?? carteDeQuestion(vu, contexte)?.titreEnTexte ?? T.sansPhrase(vu.code);
  const elements = texte(faits.elements);
  const listeApresTitre = constat.id.startsWith('moteur:') && /:\s*$/.test(phrase) && elements !== null;
  const noms = nomsDesVariants(vu, contexte);
  const nomme = noms.length > 0 && noms.every((nom) => phrase.includes(nom));
  const duTitre = texte(faits.titre) === null && texte(faits.message) === null && question;
  const action = texte(faits.action);
  const impact = texte(faits.impact);
  const lireTexte = (contenu: string | readonly MorceauDeTexte[]): Morceau[] => constat.code === 'C42' && constat.gardable === true && typeof contenu === 'string' ? [morceauTexte(contenu)] : versLesMorceaux(contenu, contexte);
  return {
    constat, groupe, aSelectionner, section, phrase, details: [],
    quoi: lireTexte(duTitre ? question.titre.map((m) => typeof m === 'string' || 'mention' in m ? m : 'chemin' in m ? { chemin: m.chemin } : { code: 'retire' in m ? m.retire : m.retenu }) : listeApresTitre ? `${phrase} ${elements}.` : phrase),
    ...(impact === null ? {} : { consequence: lireTexte(impact) }),
    ...(action === null ? {} : { geste: lireTexte(action) }),
    lieu: lieuDe(vu, contexte, { variantsDansLaPhrase: nomme, apres: elements === null || listeApresTitre ? [] : [elements] }),
  };
}

/**
 * Les corrections qu'un constat porte : la correction seule, puis celles d'un constat à plusieurs cibles (C89, C90) ou les réponses à saisie
 * que le panneau y range. Tout lecteur des corrections d'un constat passe par cette aide : lire `correction` seul oublie `corrections`.
 */
export const correctionsDuConstat = (constat: Pick<Constat, 'correction' | 'corrections'>): readonly Correction[] => [...(constat.correction ? [constat.correction] : []), ...(constat.corrections ?? [])];

/** Les constats à faire dans Figma : ni correction (seule ou multiple), ni question à trancher. Une question sans candidat ne se répond pas : elle reste ici, sauf la question à saisie, où le designer écrit un nom. */
export const estAFaire = (constat: Constat): boolean => correctionsDuConstat(constat).length === 0 && (constat.question === undefined || (constat.question.candidats.length === 0 && constat.question.saisie === undefined));


/** Le chemin du calque pour une clé de groupe : la racine d'un variant porte le nom de son variant (voir `lieuDe`), donc elle compte pour un seul chemin. */
function cheminDuGroupe(constat: Constat, contexte: ContexteDAFaire): string | null {
  const chemin = cheminDuCalque(constat, contexte);
  return chemin !== null && nomsDesVariants(constat, contexte).includes(chemin) ? 'racine' : chemin;
}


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
