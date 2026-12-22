/**
 * Le panneau des constats du mode Composant range ce que l'analyse dit par élément du composant : couleurs, tailles, texte, tokens,
 * variants, règles, accessibilité. Dans un élément, les cartes de corrections viennent d'abord, puis les questions, puis les constats
 * à faire dans Figma. Le calcul ne touche pas au DOM.
 *
 * L'élément d'un constat vient de son champ (`correction.cible.champ`, sinon `faits.champ`) par la nature que `natureDe` lui donne,
 * sinon de sa famille. Le contraste fait exception : ses constats portent le champ peint (`fills`, `strokes`), mais ils se rangent
 * dans l'accessibilité.
 *
 * Une carte reste entière : elle prend l'élément de son premier constat, et tous ses constats se rangent dans cet élément. Le nombre de
 * points d'un élément est le nombre de cartes ouvertes que le panneau y montre (un groupe de questions ou de constats à faire en est
 * une), pas celui de leurs constats : une carte de 180 constats est un point. `constats` garde chaque constat une fois.
 *
 * Une question garde sa carte : sa réponse ne change ni sa place ni le nombre de points. La correction tirée est l'`effet` du groupe,
 * jamais une carte de `corrections`. Une fois écrite, la carte reste, appliquée, tant que la ligne du lot tient, et ne compte plus.
 *
 * Un constat Bloquant est compté dans son élément (le nombre et l'icône) et se lit dans `bloquants`, pour l'en-tête de « Tout ».
 * L'élément garde ses cartes Bloquant (la vue d'un élément les montre) ; `sansLesBloquants` les retire pour « Tout », qui les montre
 * en tête par `enTete`. Une carte qui mêle des constats Bloquant et d'autres reste dans sa section.
 *
 * `constats` sont les constats visibles : ni ignorés, ni écrits. `reponses` dit la correction que chaque réponse a tirée.
 *
 * Le nombre de points du panneau (`nombreDePoints`) est le seul nombre que le designer lit : la pastille de la barre, la ligne du sceau, la
 * puce « Tout », les sections et la marque du sceau dans Figma le reprennent, jamais le nombre de constats.
 *
 * Un constat `info` n'est pas un point : il ne devient ni carte, ni nombre, ni puce, et n'entre pas dans « Tout ». Il se lit dans
 * `informations`, pour la dernière section du panneau, qui réunit ce que l'analyse n'a pas mesuré.
 *
 * Deux cartes ne viennent d'aucun constat : les liaisons d'une préparation et le composant sans token. Elles sont des points de
 * l'élément `tokens`, un chacune, et ne comptent pas dans `constats`.
 */
import { natureDe, type Nature } from '../../composant';
import type { Constat, Correction } from '../../messages/commun';
import { carteDeReponse, cartesDeCorrections, type CarteDeCorrections, type ContexteDeCartes } from '../corrections/modele';
import { carteDAFaire, correctionsDuConstat, estAFaire, regrouperLesConstats, type CarteDAFaire } from '../ignores/modele';
import { cartesDeQuestion, estUneQuestion, regrouperLesCartes, type CarteDeQuestion, type GroupeDeQuestions } from '../questions/modele';
import { ELEMENTS_DU_PANNEAU, type IdDElement } from '../textes/elements';

export { ELEMENTS_DU_PANNEAU, type IdDElement };

/**
 * Le signe de la bande et de la puce de chaque élément. La teinte vient de la famille du signe, sauf pour `type-color`, dont la famille
 * (`types-figma`) n'a pas de teinte : `signeDeLElement` y pose la teinte des couleurs.
 */
export const SIGNE_DE_L_ELEMENT: Readonly<Record<IdDElement, string>> = {
  couleurs: 'type-color', tailles: 'radius', texte: 'text-style', tokens: 'variable', libraries: 'library', variants: 'component-set', regles: 'regles', a11y: 'contraste',
};

export interface ElementDuPanneau {
  readonly id: IdDElement;
  readonly corrections: readonly CarteDeCorrections[];
  readonly questions: readonly GroupeDeQuestions[];
  readonly aFaire: readonly CarteDAFaire[];
  /** Les constats que l'élément range, dans l'ordre des constats. */
  readonly constats: readonly Constat[];
  /** Le nombre de cartes que l'élément montre, plus les deux cartes sans constat de `tokens`. */
  readonly points: number;
  /** Un de ses constats est Bloquant : la puce porte l'icône Bloquant. */
  readonly bloquant: boolean;
  /** Les liaisons d'une préparation, carte de corrections sans constat ; seulement dans `tokens`. */
  readonly preparee: CarteDeCorrections | null;
  /** Le composant n'a aucun token : la carte qui propose de les préparer ; seulement dans `tokens`. */
  readonly sansTokens: boolean;
}

/** Ce que le panneau sait au-delà des constats. */
export interface AjoutsAuPanneau {
  /** Les corrections que les réponses du designer ont tirées, par identifiant de question. */
  readonly reponses?: Readonly<Record<string, Correction>>;
  /** Les identifiants des corrections écrites. */
  readonly ecrites?: ReadonlySet<string>;
  /** La ligne du lot tient encore : les questions écrites restent, appliquées. */
  readonly montrerLesEcrites?: boolean;
  readonly preparee?: CarteDeCorrections | null;
  readonly sansTokens?: boolean;
}

export interface PanneauParElements {
  /** Les éléments qui ont des points, dans l'ordre du panneau : le sommaire et les sections. */
  readonly elements: readonly ElementDuPanneau[];
  /** Les constats Bloquant, dans l'ordre des constats, pour l'en-tête de « Tout ». */
  readonly bloquants: readonly Constat[];
  /** Les cartes de ces constats, rangées comme dans un élément : ce que « Tout » montre en tête. */
  readonly enTete: Pick<ElementDuPanneau, 'corrections' | 'questions' | 'aFaire'>;
  /** Les éléments sans constat, dans l'ordre du panneau. */
  readonly tenus: readonly IdDElement[];
  /** Les constats `info`, dans l'ordre des constats : les lignes de la section Informations. */
  readonly informations: readonly Constat[];
}

export const ELEMENT_DE_LA_FAMILLE: Readonly<Record<Constat['famille'], IdDElement>> = {
  liaisons: 'couleurs', tailles: 'tailles', typographie: 'texte', tokens: 'tokens', export: 'tokens',
  variants: 'variants', visibilite: 'variants', regles: 'regles', contraste: 'a11y',
};

const ELEMENT_DE_LA_NATURE: Readonly<Record<Nature, IdDElement | null>> = {
  couleur: 'couleurs', forme: 'tailles', espacement: 'tailles', taille: 'tailles', texte: 'texte', autre: null,
};

/** L'élément d'un constat : son champ, sinon sa famille. */
export function elementDuConstat(constat: Constat): IdDElement {
  if (constat.famille === 'contraste') return 'a11y';
  if (constat.code === 'C86') return 'libraries';
  const champ = correctionsDuConstat(constat)[0]?.cible.champ ?? constat.faits.champ;
  const parChamp = typeof champ === 'string' && champ !== '' ? ELEMENT_DE_LA_NATURE[natureDe(champ, '').nature] : null;
  return parChamp ?? ELEMENT_DE_LA_FAMILLE[constat.famille];
}

const estBloquant = (constat: Constat): boolean => constat.type === 'bloquant';
/** Une information : ce que l'analyse n'a pas pu ou pas voulu mesurer. Aucun geste n'est attendu, aucune carte ne la porte. */
export const estUneInformation = (constat: Pick<Constat, 'type'>): boolean => constat.type === 'info';
/** Une information que le designer ne peut pas traiter : le panneau la masque, le rapport de débogage la garde (C67 : le kit ne lit pas les icônes permises, une icône hors liste reste légitime). */
const estUneInformationMasquee = (constat: Constat): boolean => constat.code === 'C67' && constat.faits.cause === 'icones-permises-non-lues';
/** Une entrée reste dans sa section sauf si tous ses constats sont Bloquant. */
const garde = (constats: readonly Constat[]): boolean => !constats.every(estBloquant);

/** Les constats que porte une entrée : ceux d'une carte de corrections, d'un groupe de questions ou d'un constat à faire. */
type Entree = { readonly constats: readonly Constat[] };

export function elementsDuPanneau(tous: readonly Constat[], contexte: ContexteDeCartes, { reponses = {}, ecrites = new Set<string>(), montrerLesEcrites = false, preparee = null, sansTokens = false }: AjoutsAuPanneau = {}): PanneauParElements {
  const constats = tous.filter((constat) => !estUneInformation(constat));
  const corrections: Array<Entree & { carte: CarteDeCorrections }> = cartesDeCorrections(constats, { ...contexte, constats }).map((carte) => ({ carte, constats: carte.constats }));
  const cartesDeQuestions = constats.filter(estUneQuestion).flatMap((constat) => cartesDeQuestion(constat, contexte));
  const ecrite = (carte: CarteDeQuestion): boolean => reponses[carte.id] !== undefined && ecrites.has(reponses[carte.id].id);
  const appliquee = (groupe: GroupeDeQuestions): boolean => groupe.cartes.every(ecrite);
  // La correction que les réponses du groupe ont tirée, que la carte de la question montre.
  const avecSonEffet = (groupe: GroupeDeQuestions): GroupeDeQuestions => {
    const repondus = groupe.cartes.flatMap((carte) => (reponses[carte.id] === undefined ? [] : [{ ...carte.constat, correction: reponses[carte.id], corrections: undefined }]));
    if (repondus.length === 0) return groupe;
    const effet = carteDeReponse(groupe.carte.id, repondus, contexte);
    return { ...groupe, effet: appliquee(groupe) ? { ...effet, appliquee: true as const } : effet };
  };
  const questions: Array<Entree & { groupe: GroupeDeQuestions }> = regrouperLesCartes(cartesDeQuestions.filter((carte) => montrerLesEcrites || !ecrite(carte)), reponses, ecrites)
    .map((groupe) => ({ groupe: avecSonEffet(groupe), constats: groupe.cartes.map((carte) => carte.constat) }));
  // Les constats d'une question écrite n'attendent plus rien : ni section, ni en-tête des Bloquants.
  const regles = new Set(cartesDeQuestions.filter(ecrite).map((carte) => carte.constat));
  const aFaire: Array<Entree & { carte: CarteDAFaire }> = regrouperLesConstats(constats.filter(estAFaire), contexte).map((groupe) => ({ carte: carteDAFaire(groupe[0], contexte, groupe), constats: groupe }));

  const premier = (entree: Entree): IdDElement => elementDuConstat(entree.constats[0]);
  const rang = new Map(constats.map((constat, position) => [constat, position]));

  const elements = ELEMENTS_DU_PANNEAU.map((id): ElementDuPanneau => {
    const mesCorrections = corrections.filter((entree) => entree.constats.length > 0 && premier(entree) === id);
    const mesQuestions = questions.filter((entree) => premier(entree) === id);
    const mesAFaire = aFaire.filter((entree) => premier(entree) === id);
    const rangees = [...mesCorrections, ...mesQuestions, ...mesAFaire].flatMap((entree) => entree.constats).filter((constat) => !regles.has(constat));
    const tries = [...new Set(rangees)].sort((a, b) => (rang.get(a) ?? 0) - (rang.get(b) ?? 0));
    const ajouts = id === 'tokens' ? { preparee, sansTokens } : { preparee: null, sansTokens: false };
    return {
      id, corrections: mesCorrections.map((entree) => entree.carte), questions: mesQuestions.map((entree) => entree.groupe), aFaire: mesAFaire.map((entree) => entree.carte),
      constats: tries, points: mesCorrections.length + mesQuestions.filter((entree) => !appliquee(entree.groupe)).length + mesAFaire.length + (ajouts.preparee === null ? 0 : 1) + (ajouts.sansTokens ? 1 : 0), bloquant: tries.some(estBloquant), ...ajouts,
    };
  });
  return {
    elements: elements.filter((element) => element.points > 0 || element.questions.length > 0),
    bloquants: constats.filter((constat) => estBloquant(constat) && !regles.has(constat)),
    enTete: {
      corrections: elements.flatMap((element) => element.corrections.filter((carte) => !garde(carte.constats))),
      questions: elements.flatMap((element) => element.questions.filter((groupe) => !garde(groupe.cartes.map((carte) => carte.constat)))),
      aFaire: elements.flatMap((element) => element.aFaire.filter((carte) => !garde(carte.groupe))),
    },
    tenus: elements.filter((element) => element.points === 0 && element.questions.length === 0 && element.id !== 'libraries').map((element) => element.id),
    informations: tous.filter((constat) => estUneInformation(constat) && !estUneInformationMasquee(constat)),
  };
}

/** Le nombre de points d'un panneau : la somme des points de ses éléments, donc des cartes ouvertes. */
export const nombreDePoints = (panneau: Pick<PanneauParElements, 'elements'>): number => panneau.elements.reduce((somme, element) => somme + element.points, 0);

/** L'élément sans les cartes dont tous les constats sont Bloquant : « Tout » les montre en tête, hors des sections. Le nombre de points ne change pas. */
export function sansLesBloquants(element: ElementDuPanneau): ElementDuPanneau {
  return {
    ...element,
    corrections: element.corrections.filter((carte) => garde(carte.constats)),
    questions: element.questions.filter((groupe) => garde(groupe.cartes.map((carte) => carte.constat))),
    aFaire: element.aFaire.filter((carte) => garde(carte.groupe)),
  };
}
