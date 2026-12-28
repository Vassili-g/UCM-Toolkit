/**
 * Contraste et accessibilité d'un composant (C49 à C53) sur le dessin Figma
 * relevé. Les seuils WCAG sont jugés sans arrondi, par `atteintLeSeuil`. La
 * cible, l'anneau UCM et la taille du texte sont des recommandations : le
 * dessin ne prouve pas la cible réelle. Un fond ou une couleur que le relevé
 * ne permet pas de calculer rend une limite, jamais un verdict.
 */
import { GARANTIES, seuilDeLaGarantie, seuilDuTexteGaranti, type MembreDeLaPaire } from '../emplois/garanties.js';
import { atteintLeSeuil, contraste, contrasteTronque } from '../emplois/contraste.js';
import { composer, couleurDansLeGamut, composanteDansLeGamut, hexaDeFigma, OPAQUE, PROFONDEUR_D_ALIAS, versRgb8, type Rgba } from '../emplois/couleur.js';
import { SEUILS_PAR_ROLE, SEUILS_PAR_USAGE, SEUIL_GRAND_TEXTE_AA, SEUIL_TEXTE_AAA } from '../referentiel/contraste.js';
import { etiquetteDUnMode } from '../referentiel/mentions-de-noms.js';
import { estUnAnneau, estUneIconeMesuree, estUnTraceDeLIcone } from '../referentiel/layers.js';
import { RECOMMANDATIONS } from '../referentiel/recommandations.js';
import type { CatalogueDeReference, CollectionDuCatalogue, CouleurResolue, FonctionDuComposant, VariableDuCatalogue } from './catalogue.js';
import { collectionDuCatalogue, fractionDeLOpacite, variableDuCatalogue } from './catalogue.js';
import { estLAxeDEtats, termeReconnu } from '../referentiel/reconnaissance.js';
import { paletteDuTheme, variableDuThemeReconnue } from '../referentiel/theme.js';
import { ETATS_FRANCAIS_INTERACTIFS, REGISTRE_ROLES } from '../referentiel/vocabulaire.js';
import { estUnePieceInterne, etatReconnu } from './nommage.js';
import { contexteEtabli, couleursDeLaPieceSansHote, type ContexteDHote } from './contexteDHote.js';
import { vuesDeLaPiece, type CouleursDeLaPiece } from './contrasteDesPieces.js';
import { FAIT_DE_LA_STRUCTURE_LIBRE } from './phrasesDesConstats.js';
import { ecritureDeLaDesactivation } from '../format/names.js';
import { ecritureDeLaDesactivationDeclaree, estUnVariantDuFocusDeclare } from './fonctionDuComposant.js';
import type { Constat } from './constat.js';
import { layersVisiblesDuVariant, lectureManquee, liaisonsPropres, peintureVisible, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant, type VariantLu } from './releve.js';

export type NiveauWcag = 'AA' | 'AAA';

/** Borne des mesures : variants × combinaisons de modes. Au-delà, un constat d'information compte le reste. */
export const BORNE_DE_COMBINAISONS = 5000;

/**
 * Entier naturel exact de taille quelconque, en tranches de six chiffres décimaux, la moins significative d'abord.
 * Le nombre de combinaisons de modes est un produit : au-delà de 2^53 un flottant l'arrondirait sans le dire.
 */
type Compte = number[];
const TRANCHE = 1_000_000;

const compte = (n: number): Compte => [n];
const estNul = (c: Compte): boolean => c.length === 1 && c[0] === 0;

function normaliser(c: Compte): Compte {
  while (c.length > 1 && c[c.length - 1] === 0) c.pop();
  return c;
}

/** `facteur` est un entier de moins de 2^31. */
function multiplier(c: Compte, facteur: number): Compte {
  const produit: Compte = [];
  let retenue = 0;
  for (const tranche of c) {
    const v = tranche * facteur + retenue;
    produit.push(v % TRANCHE);
    retenue = Math.floor(v / TRANCHE);
  }
  while (retenue > 0) {
    produit.push(retenue % TRANCHE);
    retenue = Math.floor(retenue / TRANCHE);
  }
  return normaliser(produit);
}

function additionner(a: Compte, b: Compte): Compte {
  const somme: Compte = [];
  let retenue = 0;
  for (let i = 0; i < Math.max(a.length, b.length) || retenue > 0; i++) {
    const v = (a[i] ?? 0) + (b[i] ?? 0) + retenue;
    somme.push(v % TRANCHE);
    retenue = Math.floor(v / TRANCHE);
  }
  return somme;
}

/** `petit` est un entier de moins d'une tranche, au plus égal à `c`. */
function retirer(c: Compte, petit: number): Compte {
  const reste = [...c];
  reste[0] -= petit;
  for (let i = 0; i < reste.length - 1 && reste[i] < 0; i++) {
    reste[i] += TRANCHE;
    reste[i + 1] -= 1;
  }
  return normaliser(reste);
}

/** Un nombre tant qu'il est exact (jusqu'à `Number.MAX_SAFE_INTEGER`), sinon la chaîne de ses chiffres. */
function compteEnFait(c: Compte): number | string {
  const chiffres = [...c].reverse().map((tranche, i) => (i === 0 ? String(tranche) : String(tranche).padStart(6, '0'))).join('');
  const maximum = String(Number.MAX_SAFE_INTEGER);
  return chiffres.length < maximum.length || (chiffres.length === maximum.length && chiffres <= maximum) ? Number(chiffres) : chiffres;
}

/** Seuils WCAG 2 : texte, grand texte, non-texte (1.4.11). Chaque valeur vient du référentiel de contraste. */
export const SEUILS_D_ACCESSIBILITE = {
  texte: { AA: SEUILS_PAR_USAGE.texte, AAA: SEUIL_TEXTE_AAA },
  grandTexte: { AA: SEUIL_GRAND_TEXTE_AA, AAA: SEUILS_PAR_USAGE.texte },
  nonTexte: SEUILS_PAR_USAGE.nonTexte,
} as const;

/** Recommandations UCM, hors seuils WCAG : 24 px en constat, 44 px au tactile, 12 px de texte. */
export const CIBLE_MINIMALE_PX = 24;
export const CIBLE_TACTILE_PX = 44;
export const TEXTE_MINIMAL_PX = 12;

export type Cause = 'fond-indetermine' | 'degrade' | 'image' | 'peinture-superposee' | 'mode-de-fusion' | 'flou-arriere-plan' | 'mode-illisible' | 'couleur-absente' | 'fond-de-repli' | 'couleur-hors-gamut' | 'calques-non-lus'
  | 'apercu-sans-repeint' | 'couleur-non-jugee' | 'fond-externe-absent';
/**
 * Une combinaison de modes. `sansTheme` n'existe que si les modes du thème sont entrés dans le produit pour le seul repli : la même
 * combinaison sans eux, pour une cible qui ne se mesure pas sur le repli.
 */
export type Combinaison = { modes: Map<string, string>; etiquette: string; sansTheme?: { etiquette: string; cle: string } };
export type Pile = { couches: Rgba[] } | { limite: Cause };
type RaisonDeLimite = 'liaison-illisible' | 'variable-inaccessible' | 'collection-inaccessible'
  | 'valeur-de-mode-absente' | 'valeur-non-couleur' | 'opacite-illisible' | 'chaine-alias-trop-longue' | 'modes-lus-partiellement'
  | 'fond-sans-opacite' | 'fond-partiel' | 'fond-couverture-inconnue' | 'fond-non-lu';
type DetailDeLimite = {
  raison: RaisonDeLimite; cleVariable?: string; variable?: string; variableLiee?: string; modeVariable?: string; calqueDeFond?: string;
};
type LimiteDetaillee = { limite: Cause; detail?: DetailDeLimite };
type PileDetaillee = { couches: Rgba[] } | LimiteDetaillee;
type CouleurDeLiaison = Rgba | (DetailDeLimite & { cleVariable: string });

type Cible = {
  layer: LayerLu; code: 'C49' | 'C50'; usage: 'texte' | 'grand-texte' | 'icone' | 'stroke' | 'anneau';
  champ: 'fills' | 'strokes'; peintures: PeintureLue[]; liaisons: LiaisonLue[]; seuil: number;
  /** Une lecture que le relevé a manquée interdit la mesure : la cible ne rend qu'une limite de cette cause, jamais une mesure ni un silence. */
  limiteLue?: LimiteDetaillee;
};
/** Un fond que le relevé ne permet pas de calculer. `sansRepli` : même la page et la carte du thème ne le remplacent pas. */
type LimiteDeFond = LimiteDetaillee & { sansRepli?: true };

const estEnStructureLibre = (catalogue: CatalogueDeReference): boolean => catalogue.architecture === 'libre';

function limiteDuLayer(layer: LayerLu): Cause | null {
  if (layer.blendMode !== undefined && layer.blendMode !== 'NORMAL' && layer.blendMode !== 'PASS_THROUGH') return 'mode-de-fusion';
  return layer.flouArrierePlan ? 'flou-arriere-plan' : null;
}

export function controlerLAccessibilite(
  releve: ReleveDeComposant,
  catalogue: CatalogueDeReference,
  options: { niveau: NiveauWcag; hote?: ContexteDHote },
): Constat[] {
  const calcul = controlerLAccessibiliteParEtapes(releve, catalogue, options);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * Ce que le contraste mesure : un variant, ou la vue reconstruite d'un variant de pièce (P41, lot 3.4, `contrasteDesPieces.ts`). Une vue
 * porte le même `id` et le même `nom` que sa variante : les constats la nomment comme elle.
 */
export interface VueDeContraste {
  readonly variant: VariantLu;
  /** Les layers dont les cibles se mesurent ; absent : tous. Une vue greffée dans l'hôte ne mesure que ceux de la pièce. */
  readonly layers?: ReadonlySet<string>;
  /** Vrai : ni la page ni la carte du thème ne remplacent un fond que la vue ne prouve pas. */
  readonly sansRepli?: boolean;
  /** Vrai : le fond de la vue est celui de la pièce seule, sans les couches de l'hôte. */
  readonly sansFondExterne?: boolean;
  /** Les layers dont la couleur n'est pas prouvée, avec la cause : leurs cibles rendent une limite. */
  readonly limites?: ReadonlyMap<string, Cause>;
  /**
   * Parmi eux, les layers dont les remplissages ne sont pas prouvés : ils peuvent faire fond à un autre layer. La preuve du fond s'arrête
   * sur eux avec leur cause, sauf quand une couche opaque prouvée, plus proche du layer mesuré, l'a déjà couverte.
   */
  readonly fondsInconnus?: ReadonlyMap<string, Cause>;
  /** L'instance de l'hôte dont la vue est celle ; elle nomme la mesure. */
  readonly occurrence?: string;
}

/** Ce que la mesure n'a pas pu couvrir, par variante, code et cause : le nombre de cibles et leurs calques. */
type Couverture = Map<string, { code: 'C49' | 'C50'; variante: string; cause: Cause; cibles: number; calques: Set<string>; raison?: string }>;

/** Le même calcul, découpé : une étape par variant, par cible et par combinaison de modes. */
export function* controlerLAccessibiliteParEtapes(
  releve: ReleveDeComposant,
  catalogue: CatalogueDeReference,
  options: { niveau: NiveauWcag; hote?: ContexteDHote },
): Generator<void, Constat[]> {
  const constats: Constat[] = [];
  const { desactives, mesures, ecriture } = variantsDuContraste(releve, estEnStructureLibre(catalogue) ? catalogue.fonctionDuComposant ?? {} : undefined);

  // C53 exclut le contraste, les cibles et l'anneau ; le texte sous 12 px se juge encore (Q-F7-10).
  if (desactives.length > 0) {
    constats.push({
      id: 'C53', code: 'C53', type: 'info', famille: 'contraste',
      variants: desactives.map((v) => v.nom), layers: [], faits: { variantsExclus: desactives.length, ecriture },
    });
  }

  const nonLus = new Set(releve.lecture.variantsNonLus);
  // En structure libre, aucune page de thème ni page Figma ne remplace un fond : le fichier prouve le fond ou la mesure s'arrête.
  const sansRepli = estEnStructureLibre(catalogue);
  constats.push(...yield* contrasteDesVues(mesures.map((variant) => ({ variant, sansRepli })), releve, catalogue, options.niveau, options.hote));
  constats.push(...yield* controlerLesCibles(mesures, estEnStructureLibre(catalogue) ? catalogue.fonctionDuComposant?.interactif === true : estInteractif(releve), releve));
  constats.push(...yield* controlerLeTexteMinimal(releve.variants.filter((v) => !nonLus.has(v.nom)), releve));
  constats.push(...yield* controlerLAnneau(mesures, catalogue, releve));
  return constats;
}

/**
 * Les variants que le contraste mesure, ceux qu'il exclut parce qu'ils sont désactivés, et l'écriture la plus répandue de la désactivation.
 * En structure libre (`declaration` donnée), aucun mot ne désigne une variante désactivée : seule la valeur que le designer a déclarée
 * désactivée l'exclut, et sans déclaration toutes se mesurent.
 */
function variantsDuContraste(releve: ReleveDeComposant, declaration?: FonctionDuComposant): { desactives: VariantLu[]; mesures: VariantLu[]; ecriture: string } {
  const desactives: VariantLu[] = [];
  const mesures: VariantLu[] = [];
  const ecritures = new Map<string, number>();
  const nonLus = new Set(releve.lecture.variantsNonLus);
  for (const v of releve.variants) {
    if (nonLus.has(v.nom)) continue;
    const ecrit = declaration ? ecritureDeLaDesactivationDeclaree(v, declaration) : ecritureDeLaDesactivation(v.valeurs);
    if (ecrit === null) { mesures.push(v); continue; }
    desactives.push(v);
    ecritures.set(ecrit, (ecritures.get(ecrit) ?? 0) + 1);
  }
  // Plusieurs écritures de la désactivation : la plus répandue, puis l'ordre alphabétique, pour que l'ordre des variants ne change pas le fait.
  const ecriture = [...ecritures].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))[0]?.[0] ?? '';
  return { desactives, mesures, ecriture };
}

/**
 * C49 et C50 mesurés sur des vues, sous la borne de combinaisons qu'elles se partagent. `couverture` est fournie pour une pièce : les
 * limites par calque n'y sont pas rendues, la couverture les compte par variante et par cause.
 */
function* contrasteDesVues(
  vues: readonly VueDeContraste[], releve: ReleveDeComposant, catalogue: CatalogueDeReference, niveau: NiveauWcag, hote?: ContexteDHote, couverture?: Couverture,
): Generator<void, Constat[]> {
  const limites = new Map<string, Constat>();
  const limitesParVariable = new Map<string, LimiteParVariable>();
  const groupes = new Map<string, GroupeMesure>();
  let reste = BORNE_DE_COMBINAISONS;
  let nonMesurees = compte(0);
  let mesureesTotal = 0;
  const variantsNonMesures = new Set<string>();
  for (const vue of vues) {
    yield;
    const { variant } = vue;
    const sansRepli = vue.sansRepli === true;
    let cibles = yield* ciblesDeContraste(variant, niveau, catalogue, releve, hote);
    if (vue.layers) cibles = cibles.filter((cible) => vue.layers!.has(cible.layer.id));
    // Un layer dont la couleur n'est pas prouvée ne se mesure pas : sa cible rend la limite de sa cause.
    if (vue.limites && vue.limites.size > 0) {
      cibles = cibles.map((cible) => (vue.limites!.has(cible.layer.id) && !cible.limiteLue ? { ...cible, limiteLue: { limite: vue.limites!.get(cible.layer.id)! } } : cible));
    }
    // Sans cible, le produit des modes ne mesure rien : la vue ne consomme aucune combinaison de la borne et ne rend pas C49:borne.
    if (cibles.length === 0) continue;
    const { prises, total } = yield* combinaisonsDeModes(variant, catalogue, Math.max(0, reste), cibles, sansRepli, vue.fondsInconnus);
    reste -= prises.length;
    mesureesTotal += prises.length;
    const sansMesure = retirer(total, prises.length);
    if (!estNul(sansMesure)) variantsNonMesures.add(variant.id);
    nonMesurees = additionner(nonMesurees, sansMesure);
    if (prises.length > 0) {
      yield* mesurerLeVariant(variant, cibles, prises, catalogue, niveau, groupes, limites, limitesParVariable, { sansRepli, couverture, occurrence: vue.occurrence, sansFondExterne: vue.sansFondExterne, fondsInconnus: vue.fondsInconnus });
    }
  }
  for (const { constat, modes, fonds, mesures, variants, calques } of limitesParVariable.values()) {
    yield;
    constat.variants = [...variants];
    constat.layers = [...calques];
    if (modes.size === 1) constat.faits.modeVariable = [...modes][0];
    if (modes.size > 1) constat.faits.modesVariable = [...modes].join(' / ');
    if (fonds.size === 1 && !fonds.has('')) constat.faits.calqueDeFond = [...fonds][0];
    if (mesures.size > 1) constat.faits.nombreDeMesures = mesures.size;
  }
  const constats = [...[...groupes.values()].map((g) => g.constat), ...(couverture ? [] : limites.values())];
  if (!estNul(nonMesurees)) {
    constats.push({
      id: 'C49:borne', code: 'C49', type: 'info', famille: 'contraste', variants: [], layers: [], limite: true,
      faits: { borne: BORNE_DE_COMBINAISONS, combinaisonsMesurees: mesureesTotal, combinaisonsNonMesurees: compteEnFait(nonMesurees), variantsNonMesures: variantsNonMesures.size },
    });
  }
  return constats;
}

/**
 * C49 et C50 d'une pièce interne sur toutes ses variantes (P41, lot 3.4). Rend les mesures sur les vues que `couleurs` autorise et la
 * couverture de ce qu'elles n'ont pas pu mesurer, rien sans hôte établi ni jugement de l'hôte. Les variantes désactivées n'y sont pas
 * mesurées : C53 les compte déjà dans `controlerLAccessibilite`. Les autres contrôles d'accessibilité restent ceux de cette fonction.
 */
export function* controlerLeContrasteDeLaPieceParEtapes(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference,
  options: { niveau: NiveauWcag; hote?: ContexteDHote; couleurs?: CouleursDeLaPiece },
): Generator<void, Constat[]> {
  const { hote, couleurs } = options;
  if (estEnStructureLibre(catalogue) || !estUnePieceInterne(releve) || !contexteEtabli(hote) || !couleurs) return [];
  const { mesures } = variantsDuContraste(releve);
  const vues = yield* vuesDeLaPiece(mesures, couleurs);
  const couverture: Couverture = new Map();
  const constats = yield* contrasteDesVues(vues, releve, catalogue, options.niveau, hote, couverture);
  return [...constats, ...constatsDeCouverture(couverture)];
}

export function controlerLeContrasteDeLaPiece(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference,
  options: { niveau: NiveauWcag; hote?: ContexteDHote; couleurs?: CouleursDeLaPiece },
): Constat[] {
  const calcul = controlerLeContrasteDeLaPieceParEtapes(releve, catalogue, options);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Un constat d'information par variante, code et cause : le nombre de cibles que la mesure n'a pas couvertes et leurs calques. */
function constatsDeCouverture(couverture: Couverture): Constat[] {
  return [...couverture.values()].map(({ code, variante, cause, cibles, calques, raison }): Constat => ({
    id: `${code}:couverture:${variante}:${cause}`, code, type: 'info', famille: 'contraste', variants: [variante], layers: [], limite: true,
    faits: { cause, variante, cibles, calques: calques.size, ...Object.fromEntries([...calques].map((calque, rang) => [`calque${rang + 1}`, calque])), ...(raison ? { raison } : {}) },
  }));
}

function etatDuVariant(variant: VariantLu): string | null {
  for (const [axe, valeur] of Object.entries(variant.valeurs)) if (estLAxeDEtats(axe)) return etatReconnu(valeur) ?? valeur.toLowerCase();
  return null;
}

function estInteractif(releve: ReleveDeComposant): boolean {
  return releve.proprietes.some((p) => p.type === 'VARIANT' && estLAxeDEtats(p.nom)
    && (p.valeurs ?? []).some((v) => {
      if (ETATS_FRANCAIS_INTERACTIFS.includes(v.trim().toLowerCase())) return true;
      const etat = etatReconnu(v);
      return etat !== undefined && etat !== 'default' && etat !== 'disabled';
    }));
}

/** Les layers visibles d'un variant, calculés une fois pour tous les contrôles d'accessibilité ; la liste est gelée. */
function layersVisibles(variant: VariantLu): readonly LayerLu[] {
  const memoire = memoireDuVariant(variant);
  memoire.visibles ??= Object.freeze(layersVisiblesDuVariant(variant));
  return memoire.visibles;
}

/**
 * Les calques lus sous les instances du variant que le designer voit : l'instance qui les porte et tous ses ancêtres sont visibles,
 * comme tout calque lu. Seul C49 les mesure.
 */
function calquesDInstanceVisibles(variant: VariantLu): readonly LayerLu[] {
  const dans = variant.dansInstances;
  if (!dans || dans.length === 0) return [];
  const memoire = memoireDuVariant(variant);
  if (!memoire.visiblesDInstance) {
    const lus = new Set(dans);
    memoire.visiblesDInstance = Object.freeze(layersVisiblesDuVariant({ ...variant, layers: [...tousLesCalques(variant)] }).filter((layer) => lus.has(layer)));
  }
  return memoire.visiblesDInstance;
}

/** Le grand texte commence à 24 px, ou à 14 pt (56/3 px) en graisse 700 ou plus ; 18,66 px reste un petit texte (Q-F7-3). */
function estGrandTexte(fontSize: number, fontWeight: number): boolean {
  return fontSize >= 24 || (fontSize >= 56 / 3 && fontWeight >= 700);
}

/** Le seuil de contraste d'une plage de texte : celui du grand texte quand sa taille et sa graisse le permettent, sinon celui du texte. */
export function seuilDeLaPlage(plage: { readonly fontSize: number; readonly fontWeight: number }, niveau: NiveauWcag): { grand: boolean; seuil: number } {
  const grand = estGrandTexte(plage.fontSize, plage.fontWeight);
  return { grand, seuil: grand ? SEUILS_D_ACCESSIBILITE.grandTexte[niveau] : SEUILS_D_ACCESSIBILITE.texte[niveau] };
}

/** Les ancêtres d'un layer, du plus proche à la racine. Un cycle de `parent` s'arrête au premier layer déjà vu. */
function ancetresDuLayer(variant: VariantLu, layer: LayerLu): LayerLu[] {
  const parId = memoireDuVariant(variant).parId;
  const ancetres: LayerLu[] = [];
  const vus = new Set<string>([layer.id]);
  for (let courant = layer.parent ? parId.get(layer.parent) : undefined; courant && !vus.has(courant.id); courant = courant.parent ? parId.get(courant.parent) : undefined) {
    vus.add(courant.id);
    ancetres.push(courant);
  }
  return ancetres;
}

/** Les remplissages, le mode de fusion ou les effets d'un ancêtre n'ont pas été lus : son fond est inconnu. */
function lectureDuFondManquee(releve: Pick<ReleveDeComposant, 'lecture'>, variant: VariantLu, layer: LayerLu): boolean {
  if (releve.lecture.manquees.length === 0) return false;
  return ancetresDuLayer(variant, layer).some((ancetre) => ['fills', 'blendMode', 'effects'].some((champ) => lectureManquee(releve, ancetre.id, champ)));
}

/**
 * Un frère du layer ou d'un de ses ancêtres, plus bas que lui dans l'empilement, visible et dont la boîte touche celle du layer, n'a pas
 * eu ses remplissages lus : il peut faire fond, et la preuve du fond ne le voit pas, faute de peinture lue. Sans cette lecture, le
 * layer serait mesuré sur un fond qui ignore ce frère.
 */
function frereNonLu(releve: Pick<ReleveDeComposant, 'lecture'>, variant: VariantLu, layer: LayerLu): LayerLu | null {
  if (!releve.lecture.manquees.some((manquee) => manquee.champ === 'fills')) return null;
  const boite = layer.dimensions;
  if (!boiteLue(boite)) return null;
  const ordre = ordreDuVariant(variant);
  for (const reference of [layer, ...ancetresDuLayer(variant, layer)]) {
    if (reference.parent === null) continue;
    const mien = ordre.rang.get(reference.id) ?? 0;
    for (const { frere, rang } of ordre.enfants.get(reference.parent) ?? []) {
      if (rang >= mien || !frere.visible || !peutPeindre(frere.type) || !boiteLue(frere.dimensions) || !lectureManquee(releve, frere.id, 'fills')) continue;
      if (opaciteEffective(variant, frere) > 0 && seRecouvrent(frere.dimensions, boite)) return frere;
    }
  }
  return null;
}

/**
 * Les modes d'un layer sont ceux qu'il force et que ses ancêtres forcent. Quand la lecture de ces modes a été manquée sur le layer, sur
 * un de ses ancêtres hors racine ou sur un frère qui lui sert de fond, et qu'une couleur du layer ou de son fond est liée à une variable,
 * la mesure dirait la couleur d'un mode que le layer ne subit peut-être pas.
 */
function lectureDesModesManquee(releve: Pick<ReleveDeComposant, 'lecture'>, variant: VariantLu, layer: LayerLu): boolean {
  if (!releve.lecture.manquees.some((manquee) => manquee.champ === 'explicitVariableModes')) return false;
  const fonds = fondsPeintsSous(variant, layer);
  const lie = liaisonsDeCouleur(layer).length > 0 || fonds.some((fond) => liaisonsPropres(fond.layer).some((liaison) => liaison.champ === 'fills'));
  if (!lie) return false;
  return [layer, ...ancetresDuLayer(variant, layer), ...fonds.map((fond) => fond.layer)]
    .some((concerne) => concerne.parent !== null && lectureManquee(releve, concerne.id, 'explicitVariableModes'));
}

/** Ce qui interdit la mesure d'un layer sans qu'il soit exclu : le frère qui fait fond, ou les modes, n'ont pas été lus. */
function limiteDeLecture(releve: Pick<ReleveDeComposant, 'lecture'>, variant: VariantLu, layer: LayerLu): LimiteDetaillee | null {
  const frere = frereNonLu(releve, variant, layer);
  if (frere) return { limite: 'fond-indetermine', detail: { raison: 'fond-non-lu', calqueDeFond: frere.nom } };
  return lectureDesModesManquee(releve, variant, layer) ? { limite: 'mode-illisible', detail: { raison: 'modes-lus-partiellement' } } : null;
}

/** Un contour compte quand son épaisseur n'est pas nulle et qu'une de ses peintures se voit. */
function aUnContourVisible(layer: LayerLu): boolean {
  return aUnePeintureVisible(layer, 'strokes') && (layer.strokeWeight ?? 0) > 0;
}

function aUnePeintureVisible(layer: LayerLu, champ: 'fills' | 'strokes'): boolean {
  return layer.peintures.some((p) => p.champ === champ && peintureVisible(p));
}

/* ---------- Couleurs et modes ---------- */

/** `variables` reçoit, par collection, les variables que les chaînes d'alias atteignent. */
function collectionsAtteintes(
  catalogue: CatalogueDeReference, cle: string, vues: Set<string>, atteintes: Map<string, CollectionDuCatalogue>,
  variables?: Map<string, VariableDuCatalogue[]>,
): void {
  if (vues.has(cle)) return;
  vues.add(cle);
  const variable = variableDuCatalogue(catalogue, cle);
  if (variable === 'absente') return;
  const collection = collectionDuCatalogue(catalogue, variable.collection);
  if (collection !== 'absente') {
    atteintes.set(collection.cle, collection);
    if (variables) variables.set(collection.cle, [...(variables.get(collection.cle) ?? []), variable]);
  }
  for (const valeur of Object.values(variable.valeurs ?? {})) {
    if ('alias' in valeur) collectionsAtteintes(catalogue, valeur.alias, vues, atteintes, variables);
    // Le mode de la variable FLOAT d'une opacité aliasée change la couleur : sa collection entre dans la clôture.
    if (valeur.opacite && 'alias' in valeur.opacite) collectionsAtteintes(catalogue, valeur.opacite.alias, vues, atteintes, variables);
  }
}

/** Aucun mode de la collection ne change une valeur que les variables atteintes lisent : elle sort du produit des modes (Q-F7-11). */
function collectionInerte(collection: CollectionDuCatalogue, variables: readonly VariableDuCatalogue[]): boolean {
  if (collection.modes.length < 2 || collection.etat !== 'lue') return false;
  return variables.every((variable) => {
    if (variable.etat !== 'presente' || !variable.valeurs) return false;
    const valeurs = collection.modes.map((mode) => variable.valeurs![mode.id]);
    if (valeurs.some((valeur) => valeur === undefined)) return false;
    const signature = JSON.stringify(valeurs[0]);
    return valeurs.every((valeur) => JSON.stringify(valeur) === signature);
  });
}

/** Un fond de page ou d'élévation du thème sert à mesurer une cible dont les ancêtres ne portent aucun fond opaque. */
function leRepliSertA(variant: VariantLu, cible: Cible, catalogue: CatalogueDeReference, sansRepli = false, fondsInconnus?: ReadonlyMap<string, Cause>): boolean {
  if (sansRepli || !catalogue.fondsDElevation || Object.keys(catalogue.fondsDElevation).length === 0) return false;
  // Chaque calque du fond se lit dans ses propres modes forcés, comme la mesure (D18).
  const fond = fondDetaille(variant, cible.layer, catalogue, { modes: new Map(), etiquette: '' }, fondsInconnus);
  return 'limite' in fond && fond.limite === 'fond-indetermine' && !fond.sansRepli;
}

function liaisonsDeCouleur(layer: LayerLu): LiaisonLue[] {
  const plages = (layer.texte?.plages ?? []).flatMap((p) => p.liaisons);
  return [...layer.liaisons, ...plages].filter((l) => l.champ === 'fills' || l.champ === 'strokes');
}

function modeEffectif(variant: VariantLu, collection: CollectionDuCatalogue): string | null {
  const brut = variant.modesEffectifs[collection.cle] ?? variant.modesEffectifs[collection.nom];
  if (brut === undefined) return null;
  return collection.modes.find((m) => m.id === brut || m.nom === brut)?.id ?? null;
}

/**
 * Les modes qu'un calque affiche en structure libre tant qu'il n'en force aucun : le mode par défaut de chaque collection, sinon son
 * premier mode. `combinaisonDuLayer` y superpose les modes que le calque ou ses ancêtres posent. C25 lit cette combinaison ; C49 part
 * d'elle et y fait varier les modes des collections que ses couleurs atteignent.
 */
export function combinaisonDesModesParDefaut(catalogue: CatalogueDeReference): Combinaison {
  const modes = new Map<string, string>();
  for (const collection of catalogue.collections) {
    const mode = collection.modeParDefaut ?? collection.modes[0]?.id;
    if (mode !== undefined) modes.set(collection.cle, mode);
  }
  return { modes, etiquette: '' };
}

/**
 * Le mode effectif du variant d'abord, puis les autres modes de chaque collection atteinte. En structure libre, le mode par défaut de la
 * collection d'abord : le fichier ne dit pas dans quel mode un composant se pose, donc tous se mesurent (P58, 13.2).
 * Rend les `limite` premières combinaisons dans l'ordre du produit (la première collection varie le plus lentement) et le
 * nombre total, calculé sans produire le produit : l'espace suit `limite`, pas le produit.
 * Le total est un `Compte` exact : un produit peut dépasser les entiers qu'un flottant représente.
 */
function* combinaisonsDeModes(
  variant: VariantLu, catalogue: CatalogueDeReference, limite: number, cibles: readonly Cible[], sansRepli = false, fondsInconnus?: ReadonlyMap<string, Cause>,
): Generator<void, { prises: Combinaison[]; total: Compte }> {
  const parDefaut = estEnStructureLibre(catalogue) ? combinaisonDesModesParDefaut(catalogue).modes : null;
  const atteintes = new Map<string, CollectionDuCatalogue>();
  const variables = new Map<string, VariableDuCatalogue[]>();
  const vues = new Set<string>();
  const mesurables = [...layersVisibles(variant), ...calquesDInstanceVisibles(variant)];
  for (const layer of mesurables) {
    for (const liaison of liaisonsDeCouleur(layer)) collectionsAtteintes(catalogue, liaison.variable.cle, vues, atteintes, variables);
  }
  // Une collection forcée sur chaque layer qui l'atteint ne varie pour aucun : seules celles qu'un layer hérite du composant entrent dans le produit (D18).
  if (aDesModesForces(variant)) {
    const heritables = new Set<string>();
    const vuesHeritees = new Set<string>();
    for (const layer of mesurables) {
      const forces = forcesDuLayer(variant, layer, catalogue);
      const propres = new Map<string, CollectionDuCatalogue>();
      for (const liaison of liaisonsDeCouleur(layer)) collectionsAtteintes(catalogue, liaison.variable.cle, forces.size === 0 ? vuesHeritees : new Set<string>(), propres);
      for (const cle of propres.keys()) if (!forces.has(cle)) heritables.add(cle);
    }
    for (const cle of [...atteintes.keys()]) if (!heritables.has(cle)) atteintes.delete(cle);
  }
  for (const [cle, collection] of atteintes) if (collectionInerte(collection, variables.get(cle) ?? [])) atteintes.delete(cle);
  // Dès que le repli sert, les modes du thème entrent dans le produit, même si aucune couleur ne les atteint (Q-F7-6).
  const theme = catalogue.collections.find((c) => c.role === 'theme' && c.etat === 'lue');
  const themeDuRepli = theme && !atteintes.has(theme.cle) && cibles.some((cible) => !cible.limiteLue && leRepliSertA(variant, cible, catalogue, sansRepli, fondsInconnus)) ? theme : null;
  if (themeDuRepli) atteintes.set(themeDuRepli.cle, themeDuRepli);
  const colonnes: { collection: CollectionDuCatalogue; modes: CollectionDuCatalogue['modes'] }[] = [];
  let total = compte(1);
  for (const collection of atteintes.values()) {
    const effectif = parDefaut ? parDefaut.get(collection.cle) : modeEffectif(variant, collection);
    const modes = [...collection.modes].sort((a, b) => Number(b.id === effectif) - Number(a.id === effectif));
    if (modes.length === 0) continue;
    colonnes.push({ collection, modes });
    total = multiplier(total, modes.length);
  }
  const rangs = colonnes.map(() => 0);
  const voulues = total.length === 1 ? Math.min(total[0], limite) : limite;
  const choisies: number[][] = [];
  for (let n = 0; n < voulues; n++) {
    yield;
    choisies.push([...rangs]);
    for (let i = colonnes.length - 1; i >= 0; i--) {
      rangs[i] += 1;
      if (rangs[i] < colonnes[i].modes.length) break;
      rangs[i] = 0;
    }
  }
  // Seule une collection dont le mode change d'une combinaison mesurée à l'autre s'écrit dans l'étiquette : « Mode 1, Light, Mode 1 »
  // où trois collections n'ont qu'un mode ne dit rien au designer.
  const varie = colonnes.map((_, i) => choisies.some((rang) => rang[i] !== choisies[0][i]));
  const prises: Combinaison[] = [];
  for (const rang of choisies) {
    yield;
    const modes = new Map<string, string>(parDefaut ?? []);
    const etiquettes: string[] = [];
    const sansTheme: string[] = [];
    const sansThemeModes: string[] = [];
    for (let i = 0; i < colonnes.length; i++) {
      const { collection } = colonnes[i];
      const mode = colonnes[i].modes[rang[i]];
      modes.set(collection.cle, mode.id);
      const etiquette = etiquetteDUnMode(collection.nom, mode.nom);
      if (varie[i]) etiquettes.push(etiquette);
      if (collection !== themeDuRepli) { if (varie[i]) sansTheme.push(etiquette); sansThemeModes.push(mode.id); }
    }
    prises.push({
      modes, etiquette: etiquettes.join(', '),
      ...(themeDuRepli ? { sansTheme: { etiquette: sansTheme.join(', '), cle: sansThemeModes.join(SEPARATEUR) } } : {}),
    });
  }
  return { prises, total };
}

interface MemoireDesCouleurs {
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombreDeVariables: number;
  readonly collections: readonly CollectionDuCatalogue[];
  readonly nombreDeCollections: number;
  readonly clotures: Map<string, CollectionDuCatalogue[]>;
  readonly couleurs: Map<string, CouleurDeLiaison>;
  /** Par clé de variable : les alphas que ses modes peuvent rendre, alias et opacités composées suivis. */
  readonly alphas: Map<string, ReadonlySet<number>>;
}

const memoiresDesCouleurs = new WeakMap<CatalogueDeReference, MemoireDesCouleurs>();
/** Séparateur des éléments d'une clé de mémoire, et marque d'une collection sans mode : aucun identifiant ne les contient. */
const SEPARATEUR = String.fromCharCode(1);
const SANS_MODE = String.fromCharCode(2);
/** Au-delà, la mémoire des couleurs est vidée en entier. */
const PLAFOND_DE_COULEURS = 100_000;

/** Même règle de validité que l'index des variables : les tableaux `variables` et `collections`, avec leurs longueurs. */
function memoireDesCouleurs(catalogue: CatalogueDeReference): MemoireDesCouleurs {
  const { variables, collections } = catalogue;
  const connue = memoiresDesCouleurs.get(catalogue);
  if (connue && connue.variables === variables && connue.nombreDeVariables === variables.length
    && connue.collections === collections && connue.nombreDeCollections === collections.length) return connue;
  const neuve = {
    variables, nombreDeVariables: variables.length, collections, nombreDeCollections: collections.length,
    clotures: new Map<string, CollectionDuCatalogue[]>(), couleurs: new Map<string, CouleurDeLiaison>(), alphas: new Map<string, ReadonlySet<number>>(),
  };
  memoiresDesCouleurs.set(catalogue, neuve);
  return neuve;
}

/** Le mode qu'une combinaison choisit pour une collection : le sien, sinon l'effectif du variant, sinon le premier. */
function modeDeLaCollection(variant: VariantLu, combinaison: Combinaison, collection: CollectionDuCatalogue): string | undefined {
  return combinaison.modes.get(collection.cle) ?? modeEffectif(variant, collection) ?? collection.modes[0]?.id;
}

/** Un layer, hors la racine du variant, pose-t-il un mode ? Sans cela, aucune combinaison n'a de mode propre à un layer. */
function aDesModesForces(variant: VariantLu): boolean {
  const memoire = memoireDuVariant(variant);
  memoire.sansModeForce ??= !tousLesCalques(variant).some((l) => l.parent !== null && l.modesExplicites && Object.keys(l.modesExplicites).length > 0);
  return !memoire.sansModeForce;
}

/**
 * Les modes qu'un layer subit sans les tirer du composant : ceux qu'il pose et ceux de ses ancêtres, le plus proche l'emportant, par clé de
 * collection du catalogue. La racine du variant n'en pose pas : ses modes sont `modesEffectifs`. Une collection ou un mode que le catalogue
 * ne connaît pas est ignoré, et le layer suit alors le variant. Un cycle de `parent` s'arrête au premier layer déjà vu.
 */
function forcesDuLayer(variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference): ReadonlyMap<string, string> {
  const memoire = memoireDuVariant(variant);
  const bruts: Record<string, string>[] = [];
  const vus = new Set<string>();
  for (let courant: LayerLu | undefined = layer; courant && courant.parent !== null && !vus.has(courant.id); courant = memoire.parId.get(courant.parent)) {
    vus.add(courant.id);
    if (courant.modesExplicites) bruts.unshift(courant.modesExplicites);
  }
  const forces = new Map<string, string>();
  for (const brut of bruts) {
    for (const [nom, mode] of Object.entries(brut)) {
      const collection = catalogue.collections.find((c) => (c.cle === nom || c.nom === nom) && c.etat === 'lue');
      const id = collection?.modes.find((m) => m.id === mode || m.nom === mode)?.id;
      if (collection && id !== undefined) forces.set(collection.cle, id);
    }
  }
  return forces;
}

/** La combinaison telle que ce layer la subit : ses modes forcés remplacent ceux de la combinaison (D18). Sans mode forcé, la même combinaison. */
export function combinaisonDuLayer(variant: VariantLu, layer: LayerLu, combinaison: Combinaison, catalogue: CatalogueDeReference): Combinaison {
  if (!aDesModesForces(variant)) return combinaison;
  const forces = forcesDuLayer(variant, layer, catalogue);
  if (forces.size === 0) return combinaison;
  return { ...combinaison, modes: new Map([...combinaison.modes, ...forces]) };
}

/** Les collections que la chaîne d'alias d'une variable peut atteindre, tous modes confondus, calculées une fois par catalogue. */
function clotureDeLaVariable(catalogue: CatalogueDeReference, memoire: MemoireDesCouleurs, cle: string): CollectionDuCatalogue[] {
  let cloture = memoire.clotures.get(cle);
  if (!cloture) {
    const atteintes = new Map<string, CollectionDuCatalogue>();
    collectionsAtteintes(catalogue, cle, new Set(), atteintes);
    cloture = [...atteintes.values()];
    memoire.clotures.set(cle, cloture);
  }
  return cloture;
}

/**
 * La couleur d'une liaison dans une combinaison, alias suivis jusqu'à `PROFONDEUR_D_ALIAS` renvois. Elle ne dépend, pour un catalogue donné, que de
 * la variable, du nombre de renvois déjà faits et du mode choisi pour chaque collection que sa chaîne d'alias peut atteindre
 * (`collectionsAtteintes`, tous modes confondus) : deux combinaisons ou deux variants qui s'accordent sur ces modes partagent le
 * résultat, rendu gelé.
 */
export function couleurDeLiaison(
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string, profondeur = 0,
): Rgba | 'mode-illisible' {
  const resultat = couleurDeLiaisonDetaillee(catalogue, variant, combinaison, cle, profondeur);
  return 'raison' in resultat ? 'mode-illisible' : resultat;
}

function couleurDeLiaisonDetaillee(
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string, profondeur = 0,
): CouleurDeLiaison {
  if (profondeur > PROFONDEUR_D_ALIAS) return { raison: 'chaine-alias-trop-longue', cleVariable: cle };
  const memoire = memoireDesCouleurs(catalogue);
  const contexte = clotureDeLaVariable(catalogue, memoire, cle).map((collection) => modeDeLaCollection(variant, combinaison, collection) ?? SANS_MODE).join(SEPARATEUR);
  const signature = `${profondeur}${SEPARATEUR}${cle}${SEPARATEUR}${contexte}`;
  const connue = memoire.couleurs.get(signature);
  if (connue !== undefined) return connue;
  const couleur = resoudreLaCouleur(catalogue, variant, combinaison, cle, profondeur);
  if (memoire.couleurs.size >= PLAFOND_DE_COULEURS) memoire.couleurs.clear();
  memoire.couleurs.set(signature, couleur);
  return couleur;
}

function resoudreLaCouleur(
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string, profondeur: number,
): CouleurDeLiaison {
  const variable = variableDuCatalogue(catalogue, cle);
  if (variable === 'absente') return { raison: 'variable-inaccessible', cleVariable: cle };
  const source = { cleVariable: cle, variable: variable.nom };
  const collection = collectionDuCatalogue(catalogue, variable.collection);
  if (collection === 'absente' || collection.etat !== 'lue') return { raison: 'collection-inaccessible', ...source };
  const modeId = modeDeLaCollection(variant, combinaison, collection);
  const chargee = variable.etat === 'presente' && variable.valeurs !== undefined;
  const valeur = chargee && modeId !== undefined ? variable.valeurs?.[modeId] : undefined;
  const nomDuMode = (): string | undefined => collection.modes.find(({ id }) => id === modeId)?.nom ?? modeId;
  // Une couleur composée (`{ color, opacity }`) : l'alpha de la couleur finale est multiplié par la fraction ; une cible d'opacité illisible n'invente aucune valeur.
  const sansLire = (): CouleurDeLiaison => ({ raison: 'opacite-illisible', ...source, ...(nomDuMode() ? { modeVariable: nomDuMode()! } : {}) });
  const fraction = valeur?.opacite ? fractionDeLOpacite(catalogue, valeur.opacite, (cible) => modeDeLaCollection(variant, combinaison, cible)) : 1;
  if (valeur && 'alias' in valeur) {
    const cible = couleurDeLiaisonDetaillee(catalogue, variant, combinaison, valeur.alias, profondeur + 1);
    if ('raison' in cible) return cible;
    if (fraction === null) return sansLire();
    return fraction === 1 ? cible : Object.freeze({ r: cible.r, g: cible.g, b: cible.b, a: cible.a * fraction });
  }
  const c = valeur?.valeur as Partial<Rgba> | null;
  if (c && typeof c === 'object' && typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number') {
    if (fraction === null) return sansLire();
    return Object.freeze({ r: c.r, g: c.g, b: c.b, a: (typeof c.a === 'number' ? c.a : 1) * fraction });
  }
  const mode = nomDuMode();
  const raison = !chargee ? 'variable-inaccessible' : !valeur ? 'valeur-de-mode-absente' : 'valeur-non-couleur';
  return { raison, ...source, ...(mode ? { modeVariable: mode } : {}) };
}

/** Les alphas que les modes de la variable peuvent rendre. Une valeur illisible n'en ajoute aucun ; un cycle d'alias s'arrête à la variable déjà vue. */
function alphasDeLaVariable(catalogue: CatalogueDeReference, cle: string): ReadonlySet<number> {
  const memoire = memoireDesCouleurs(catalogue).alphas;
  const connus = memoire.get(cle);
  if (connus) return connus;
  const alphas = new Set<number>();
  memoire.set(cle, alphas);
  const variable = variableDuCatalogue(catalogue, cle);
  if (variable === 'absente' || variable.etat !== 'presente' || !variable.valeurs) return alphas;
  const rangs = Math.max(1, ...catalogue.collections.map(({ modes }) => modes.length));
  for (const valeur of Object.values(variable.valeurs)) {
    const { opacite } = valeur;
    const fractions = opacite === undefined ? [1] : Array.from({ length: 'fraction' in opacite ? 1 : rangs }, (_, rang) => fractionDeLOpacite(catalogue, opacite, ({ modes }) => modes[rang]?.id));
    const couleur = 'valeur' in valeur ? valeur.valeur as Partial<Rgba> | null : null;
    const bases = 'alias' in valeur ? alphasDeLaVariable(catalogue, valeur.alias) : couleur && typeof couleur === 'object' ? [couleur.a ?? 1] : [];
    for (const base of bases) for (const fraction of fractions) if (fraction !== null) alphas.add(base * fraction);
  }
  return alphas;
}

/** Deux opacités égales à un demi-pas de 8 bits près : Figma rend 0,05999999865889549 pour 6 %. */
const memeAlpha = (a: number, b: number): boolean => Math.abs(a - b) < 0.5 / 255;

/**
 * L'opacité que le designer a posée sur une peinture liée, en plus de celle de sa variable. Figma rend comme opacité d'une peinture liée
 * l'alpha de la variable dans le mode du layer (mesuré, P59 F6) : cette opacité est déjà dans la couleur résolue, et la multiplier la
 * compterait deux fois. Elle se reconnaît dans n'importe quel mode, car la combinaison mesurée n'est pas toujours celle du layer.
 */
function opaciteEnPlusDeLaVariable(catalogue: CatalogueDeReference, cle: string, opacite: number, alpha: number): number {
  if (opacite === 1 || memeAlpha(opacite, alpha)) return 1;
  return [...alphasDeLaVariable(catalogue, cle)].some((connu) => memeAlpha(opacite, connu)) ? 1 : opacite;
}

/**
 * Les couches unies d'une liste de peintures, de la plus haute à la première opaque. `opaciteDuLayer` est l'opacité effective du
 * layer : le produit de la sienne et de celles de ses ancêtres. Une peinture d'alpha effectif nul n'est pas une couche.
 */
export function pileDePeintures(
  peintures: PeintureLue[], liaisons: LiaisonLue[], opaciteDuLayer: number,
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison,
): Pile {
  const resultat = pileDetaillee(peintures, liaisons, opaciteDuLayer, catalogue, variant, combinaison);
  return 'limite' in resultat ? { limite: resultat.limite } : resultat;
}

function pileDetaillee(
  peintures: PeintureLue[], liaisons: LiaisonLue[], opaciteDuLayer: number,
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison,
): PileDetaillee {
  const couches: Rgba[] = [];
  for (let i = peintures.length - 1; i >= 0; i--) {
    const p = peintures[i];
    if (!peintureVisible(p)) continue;
    if (p.type !== 'SOLID') {
      // Des remplissages superposés priment sur le dégradé ou l'image : ce qui se voit est leur somme (N-46).
      if (couches.length > 0 || peintures.slice(0, i).some(peintureVisible)) return { limite: 'peinture-superposee' };
      return { limite: p.type.startsWith('GRADIENT') ? 'degrade' : p.type === 'IMAGE' || p.type === 'VIDEO' ? 'image' : 'peinture-superposee' };
    }
    if (p.blendMode !== 'NORMAL' && p.blendMode !== 'PASS_THROUGH') return { limite: 'mode-de-fusion' };
    const liaison = liaisons.find((l) => l.champ === p.champ && (l.indice ?? 0) === p.indice);
    let couleur: Rgba | undefined = p.couleur;
    let opacite = p.opacite;
    if (liaison?.illisible) return { limite: 'mode-illisible', detail: { raison: 'liaison-illisible' } };
    if (liaison) {
      const lue = couleurDeLiaisonDetaillee(catalogue, variant, combinaison, liaison.variable.cle);
      if ('raison' in lue) {
        const variableLiee = !lue.variable && liaison.variable.nom ? liaison.variable.nom : undefined;
        return { limite: 'mode-illisible', detail: { ...lue, ...(variableLiee ? { variableLiee } : {}) } };
      }
      couleur = lue;
      opacite = opaciteEnPlusDeLaVariable(catalogue, liaison.variable.cle, opacite, lue.a);
    }
    if (!couleur) return { limite: 'couleur-absente' };
    const a = couleur.a * opacite * opaciteDuLayer;
    if (!couleurDansLeGamut(couleur) || !composanteDansLeGamut(a)) return { limite: 'couleur-hors-gamut' };
    if (a === 0) continue;
    couches.push({ r: couleur.r, g: couleur.g, b: couleur.b, a });
    if (a >= OPAQUE) break;
  }
  return { couches };
}

/**
 * Mémoire d'un variant : ses layers par identifiant, les layers visibles et les fonds déjà calculés. Elle vaut tant que le tableau
 * `layers` est le même avec la même longueur ; un layer modifié en place sans changer le tableau n'est pas vu.
 */
interface MemoireDuVariant {
  readonly layers: readonly LayerLu[];
  readonly nombreDeLayers: number;
  /** Les calques lus sous les instances (`VariantLu.dansInstances`), tableau et longueur comme `layers`. */
  readonly dansInstances: readonly LayerLu[] | undefined;
  readonly nombreDInstance: number;
  readonly parId: Map<string, LayerLu>;
  /** L'opacité effective de chaque layer déjà demandée : le produit des opacités de la chaîne qui monte jusqu'à la racine. */
  readonly opacites: Map<string, number>;
  /**
   * Par identifiant du layer de référence, puis du layer mesuré : les frères plus bas du premier qui peuvent faire fond sous le
   * second, du plus proche au plus bas. Le layer mesuré est le layer de référence, ou un de ses descendants.
   */
  readonly freres: Map<string, readonly FondPeint[]>;
  /** Par identifiant d'un layer : un de ses ancêtres, lui compris, a un frère plus bas qui peut faire fond. */
  readonly chainesAvecFreres: Map<string, boolean>;
  /** Par identifiant de layer : tous les fonds peints sous lui, dans l'ordre où le fond se compose. */
  readonly fondsSous: Map<string, readonly FondPeint[]>;
  /** Par identifiant de layer : ce que la preuve du fond parcourt sous lui, dans l'ordre (`etapesDuFond`). */
  readonly etapes: Map<string, readonly EtapeDuFond[]>;
  visibles?: readonly LayerLu[];
  /** Les calques lus sous les instances que le layer de leur instance et ses ancêtres laissent visibles. */
  visiblesDInstance?: readonly LayerLu[];
  /** Vrai quand aucun layer hors racine ne pose de mode. */
  sansModeForce?: boolean;
  /** Le rang de chaque layer parmi ses frères, tous les enfants de chaque parent, et ceux qui peuvent faire fond. */
  ordre?: {
    readonly rang: ReadonlyMap<string, number>;
    readonly enfants: ReadonlyMap<string, readonly { frere: LayerLu; rang: number }[]>;
    readonly candidats: ReadonlyMap<string, readonly { frere: LayerLu; rang: number }[]>;
  };
  fonds?: FondsMemorises;
}

/**
 * Ce que la preuve établit de la boîte d'un layer sous un fond peint : `tout` quand la forme peinte la couvre en entier, `partie` quand
 * elle la touche sans la couvrir, `inconnue` quand la forme (tracé, étoile, polygone) ne permet aucun calcul.
 */
export type CouvertureDuFond = 'tout' | 'partie' | 'inconnue';

/**
 * Un layer qui peint sous un autre, avec sa preuve (D17, D30) : un ancêtre, couvert par construction, un frère plus bas dans l'ordre
 * d'empilement dont la boîte touche celle du layer, ou un frère d'un ancêtre plus bas que lui, dont la boîte touche celle du layer.
 */
export interface FondPeint { readonly layer: LayerLu; readonly couvre: CouvertureDuFond }

/** Les fonds d'un variant pour un catalogue, avec la même règle de validité que l'index des variables. */
interface FondsMemorises {
  readonly catalogue: CatalogueDeReference;
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombreDeVariables: number;
  readonly collections: readonly CollectionDuCatalogue[];
  readonly nombreDeCollections: number;
  /** Par identifiant du premier ancêtre : les collections que les liaisons de remplissage de sa chaîne peuvent atteindre. */
  readonly chaines: Map<string, CollectionDuCatalogue[]>;
  readonly fonds: Map<string, Rgba | LimiteDeFond>;
}

/** Les layers de l'hôte, puis les calques lus sous ses instances : la chaîne des parents, les opacités, les modes et les fonds les parcourent ensemble. */
function tousLesCalques(variant: VariantLu): readonly LayerLu[] {
  return variant.dansInstances && variant.dansInstances.length > 0 ? [...variant.layers, ...variant.dansInstances] : variant.layers;
}

const memoiresDesVariants = new WeakMap<VariantLu, MemoireDuVariant>();
/** Au-delà, les fonds d'un variant sont vidés en entier. */
const PLAFOND_DE_FONDS = 50_000;

function memoireDuVariant(variant: VariantLu): MemoireDuVariant {
  const { layers, dansInstances } = variant;
  const connue = memoiresDesVariants.get(variant);
  if (connue && connue.layers === layers && connue.nombreDeLayers === layers.length
    && connue.dansInstances === dansInstances && connue.nombreDInstance === (dansInstances?.length ?? 0)) return connue;
  const neuve: MemoireDuVariant = {
    layers, nombreDeLayers: layers.length, dansInstances, nombreDInstance: dansInstances?.length ?? 0,
    parId: new Map(tousLesCalques(variant).map((l) => [l.id, l] as const)), opacites: new Map(), freres: new Map(), fondsSous: new Map(), etapes: new Map(), chainesAvecFreres: new Map(),
  };
  memoiresDesVariants.set(variant, neuve);
  return neuve;
}

/** L'opacité qui s'applique à un layer : la sienne multipliée par celles de tous ses ancêtres (Q-F7-2). Un cycle de `parent` s'arrête au premier layer déjà vu. */
function opaciteEffective(variant: VariantLu, layer: LayerLu): number {
  const memoire = memoireDuVariant(variant);
  const connue = memoire.opacites.get(layer.id);
  if (connue !== undefined) return connue;
  let produit = 1;
  const vus = new Set<string>();
  let courant: LayerLu | undefined = layer;
  while (courant && !vus.has(courant.id)) {
    vus.add(courant.id);
    produit *= courant.opacite;
    courant = courant.parent ? memoire.parId.get(courant.parent) : undefined;
  }
  memoire.opacites.set(layer.id, produit);
  return produit;
}

/** Les formes dont la boîte, éventuellement à coins arrondis, est la forme peinte. */
const FORMES_A_BOITE = new Set(['RECTANGLE', 'FRAME', 'COMPONENT', 'INSTANCE']);
/** Les formes peintes dont le relevé ne permet pas de dire ce qu'elles couvrent de leur boîte. */
const FORMES_SANS_PREUVE = new Set(['VECTOR', 'STAR', 'POLYGON', 'BOOLEAN_OPERATION', 'LINE']);
/** Les boîtes du relevé sont absolues et en pixels ; cette tolérance absorbe l'arrondi des flottants. */
const TOLERANCE_DE_BOITE = 0.01;

const boiteLue = (d: LayerLu['dimensions'] | undefined): d is LayerLu['dimensions'] =>
  d !== undefined && [d.x, d.y, d.largeur, d.hauteur].every(Number.isFinite) && d.largeur > 0 && d.hauteur > 0;

type Boite = LayerLu['dimensions'];

/** Les quatre coins de la boîte : haut gauche, haut droit, bas droit, bas gauche. */
const coinsDe = (b: Boite): readonly (readonly [number, number])[] => [[b.x, b.y], [b.x + b.largeur, b.y], [b.x + b.largeur, b.y + b.hauteur], [b.x, b.y + b.hauteur]];

/** Les quatre coins de `boite` sont dans l'ellipse inscrite dans `forme`, à la tolérance de boîte près. */
function ellipseCouvre(forme: Boite, boite: Boite): boolean {
  const rx = forme.largeur / 2;
  const ry = forme.hauteur / 2;
  const cx = forme.x + rx;
  const cy = forme.y + ry;
  return coinsDe(boite).every(([x, y]) => ((x - cx) / (rx + TOLERANCE_DE_BOITE)) ** 2 + ((y - cy) / (ry + TOLERANCE_DE_BOITE)) ** 2 <= 1);
}

/**
 * La boîte est dans celle du rectangle et ne touche aucun coin que l'arrondi retire. Seul le coin de `boite` le plus proche d'un coin
 * du rectangle peut sortir de la forme arrondie : il sort quand il est dans le carré du rayon et à plus d'un rayon du centre de l'arc.
 */
function rectangleCouvre(forme: LayerLu, boite: Boite): boolean {
  const f = forme.dimensions;
  if (!boiteContient(f, boite)) return false;
  const plafond = Math.min(f.largeur, f.hauteur) / 2;
  const rayons = (forme.rayons ?? [0, 0, 0, 0]).map((r) => (Number.isFinite(r) ? Math.min(Math.max(r, 0), plafond) : 0));
  const [px, py] = [boite.x, boite.y];
  const [qx, qy] = [boite.x + boite.largeur, boite.y + boite.hauteur];
  const coins: readonly (readonly [number, number, number, number])[] = [
    [px, py, f.x + rayons[0], f.y + rayons[0]],
    [qx, py, f.x + f.largeur - rayons[1], f.y + rayons[1]],
    [qx, qy, f.x + f.largeur - rayons[2], f.y + f.hauteur - rayons[2]],
    [px, qy, f.x + rayons[3], f.y + f.hauteur - rayons[3]],
  ];
  return coins.every(([x, y, cx, cy], rang) => {
    const r = rayons[rang];
    if (r <= 0) return true;
    const dansLeCarre = (rang === 0 || rang === 3 ? x < cx : x > cx) && (rang < 2 ? y < cy : y > cy);
    return !dansLeCarre || (x - cx) ** 2 + (y - cy) ** 2 <= (r + TOLERANCE_DE_BOITE) ** 2;
  });
}

/** La boîte de `forme` contient celle de `boite`, coins arrondis ignorés. */
const boiteContient = (forme: Boite, boite: Boite): boolean =>
  boite.x >= forme.x - TOLERANCE_DE_BOITE && boite.y >= forme.y - TOLERANCE_DE_BOITE
  && boite.x + boite.largeur <= forme.x + forme.largeur + TOLERANCE_DE_BOITE && boite.y + boite.hauteur <= forme.y + forme.hauteur + TOLERANCE_DE_BOITE;

/**
 * Ce que la forme peinte du frère couvre de la boîte du layer ; la boîte du frère touche déjà celle du layer. Un tracé, une étoile ou un
 * polygone dont la boîte ne contient pas celle du layer n'est pas un fond (une icône à côté d'un texte) ; s'il la contient, la forme est
 * peut-être un fond que le relevé ne permet pas de mesurer : `null` écarte le frère, `inconnue` le garde sans preuve.
 */
function couvertureDe(frere: LayerLu, boite: Boite): CouvertureDuFond | null {
  // Un rayon refusé n'est pas un coin droit : la boîte contenue peut toucher un coin que l'arrondi retire (D17).
  if (FORMES_A_BOITE.has(frere.type) && frere.rayonsIllisibles) return boiteContient(frere.dimensions, boite) ? 'inconnue' : 'partie';
  if (FORMES_A_BOITE.has(frere.type)) return rectangleCouvre(frere, boite) ? 'tout' : 'partie';
  if (frere.type === 'ELLIPSE') return ellipseCouvre(frere.dimensions, boite) ? 'tout' : 'partie';
  return boiteContient(frere.dimensions, boite) ? 'inconnue' : null;
}

/** Les deux boîtes ont une surface commune, à la tolérance de boîte près. */
function seRecouvrent(a: Boite, b: Boite): boolean {
  const largeur = Math.min(a.x + a.largeur, b.x + b.largeur) - Math.max(a.x, b.x);
  const hauteur = Math.min(a.y + a.hauteur, b.y + b.hauteur) - Math.max(a.y, b.y);
  return largeur > TOLERANCE_DE_BOITE && hauteur > TOLERANCE_DE_BOITE;
}

/** Ce qui peut peindre sous un layer : une forme à remplissage, texte et groupe exclus. */
const peutPeindre = (type: string): boolean => FORMES_A_BOITE.has(type) || type === 'ELLIPSE' || FORMES_SANS_PREUVE.has(type);

/**
 * Les frères d'un layer de référence, plus bas que lui dans l'ordre d'empilement (l'ordre du tableau `layers` est celui de Figma, du
 * bas vers le haut), qui montrent un remplissage visible sous la boîte du layer mesuré, du plus proche au plus bas, chacun avec ce que
 * sa forme couvre. Le layer mesuré est la référence elle-même, ou un descendant : la couverture se mesure sur sa boîte, pas sur celle
 * de la référence (D30). Une boîte que le relevé n'a pas lue (sans position) ne donne aucun frère (Q-F7-4).
 */
function fondsPeintsDesFreres(variant: VariantLu, reference: LayerLu, mesure: LayerLu = reference): readonly FondPeint[] {
  const memoire = memoireDuVariant(variant);
  const cle = reference === mesure ? reference.id : `${reference.id}${SEPARATEUR}${mesure.id}`;
  const connus = memoire.freres.get(cle);
  if (connus) return connus;
  const ordre = ordreDuVariant(variant);
  const trouves: FondPeint[] = [];
  // Une racine n'a pas de frère : le relevé d'un variant porte une seule racine.
  if (reference !== mesure && !reference.parent) { memoire.freres.set(cle, trouves); return trouves; }
  const boite = mesure.dimensions;
  const candidats = ordre.candidats.get(reference.parent ?? '') ?? [];
  const mien = ordre.rang.get(reference.id) ?? 0;
  if (boiteLue(boite)) {
    for (let i = candidats.length - 1; i >= 0; i--) {
      if (candidats[i].rang >= mien) continue;
      const frere = candidats[i].frere;
      if (!seRecouvrent(frere.dimensions, boite)) continue;
      const couvre = couvertureDe(frere, boite);
      if (couvre) trouves.push({ layer: frere, couvre });
    }
  }
  memoire.freres.set(cle, trouves);
  return trouves;
}

/** Le rang de chaque layer parmi ses frères, et pour chaque parent les frères qui peuvent faire fond (lus une fois par variant). */
function ordreDuVariant(variant: VariantLu): NonNullable<MemoireDuVariant['ordre']> {
  const memoire = memoireDuVariant(variant);
  if (!memoire.ordre) {
    const rang = new Map<string, number>();
    const enfants = new Map<string, { frere: LayerLu; rang: number }[]>();
    const candidats = new Map<string, { frere: LayerLu; rang: number }[]>();
    const compteurs = new Map<string, number>();
    for (const l of tousLesCalques(variant)) {
      const parent = l.parent ?? '';
      const n = compteurs.get(parent) ?? 0;
      compteurs.set(parent, n + 1);
      rang.set(l.id, n);
      const tous = enfants.get(parent);
      if (tous) tous.push({ frere: l, rang: n });
      else enfants.set(parent, [{ frere: l, rang: n }]);
      if (!peutPeindre(l.type) || !l.visible || !aUnePeintureVisible(l, 'fills') || opaciteEffective(variant, l) === 0 || !boiteLue(l.dimensions)) continue;
      const liste = candidats.get(parent);
      if (liste) liste.push({ frere: l, rang: n });
      else candidats.set(parent, [{ frere: l, rang: n }]);
    }
    memoire.ordre = { rang, enfants, candidats };
  }
  return memoire.ordre;
}

/**
 * Vrai quand un ancêtre du layer a, plus bas que lui, un frère qui peut faire fond : le fond du layer dépend alors de sa boîte, et ne
 * se partage plus avec ses frères. Se juge sans boîte, une fois par parent.
 */
function unAncetreAUnFrerePlusBas(variant: VariantLu, parent: string): boolean {
  const memoire = memoireDuVariant(variant);
  const ordre = ordreDuVariant(variant);
  const chaine: string[] = [];
  let reponse = false;
  for (let id: string | undefined = parent; id; ) {
    const connue = memoire.chainesAvecFreres.get(id);
    if (connue !== undefined) { reponse = connue; break; }
    if (chaine.includes(id)) break;
    chaine.push(id);
    const ancetre = memoire.parId.get(id);
    if (!ancetre?.parent) break;
    const mien = ordre.rang.get(ancetre.id) ?? 0;
    if ((ordre.candidats.get(ancetre.parent) ?? []).some((c) => c.rang < mien)) { reponse = true; break; }
    id = ancetre.parent;
  }
  for (const id of chaine) memoire.chainesAvecFreres.set(id, reponse);
  return reponse;
}

/**
 * Ce que la preuve du fond parcourt sous un layer, dans l'ordre où le fond se compose : ses frères plus bas, puis chaque ancêtre suivi de
 * ses propres frères plus bas que lui (D30). Les frères sont déjà filtrés par la boîte et la forme (`fondsPeintsDesFreres`). Un ancêtre
 * entre ici même sans peinture : c'est l'appelant qui juge ce qu'il en lit. `fondsPeintsSous` (C59) et `couchesDuFond` (C49) lisent
 * cette seule énumération.
 */
type EtapeDuFond = { readonly freres: readonly FondPeint[] } | { readonly ancetre: LayerLu };

function* etapesDuFondParEtapes(variant: VariantLu, layer: LayerLu): Generator<void, readonly EtapeDuFond[]> {
  const memoire = memoireDuVariant(variant);
  const connues = memoire.etapes.get(layer.id);
  if (connues) return connues;
  const etapes: EtapeDuFond[] = [{ freres: fondsPeintsDesFreres(variant, layer) }];
  const vus = new Set<string>();
  for (let courant = layer.parent ? memoire.parId.get(layer.parent) : undefined; courant && !vus.has(courant.id); courant = courant.parent ? memoire.parId.get(courant.parent) : undefined) {
    yield;
    vus.add(courant.id);
    etapes.push({ ancetre: courant }, { freres: fondsPeintsDesFreres(variant, courant, layer) });
  }
  memoire.etapes.set(layer.id, etapes);
  return etapes;
}

function etapesDuFond(variant: VariantLu, layer: LayerLu): readonly EtapeDuFond[] {
  const calcul = etapesDuFondParEtapes(variant, layer);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * La lecture du fond peint sous un layer, que C49 (contraste) et C59 (surface) partagent (D17) : d'abord ses frères plus bas dont la
 * boîte touche la sienne, du plus proche au plus bas, puis ses ancêtres visibles et peints, du plus proche à la racine. Chaque fond dit
 * ce que sa forme couvre de la boîte du layer ; un ancêtre est couvert par construction. Un fond qui ne couvre pas (`partie`,
 * `inconnue`) ne prouve rien : le contraste devient une limite, et C59 ne dit rien d'une surface qu'il ne peut ni voir ni exclure.
 */
export function fondsPeintsSous(variant: VariantLu, layer: LayerLu): readonly FondPeint[] {
  const connus = memoireDuVariant(variant).fondsSous.get(layer.id);
  if (connus) return connus;
  const calcul = fondsPeintsSousParEtapes(variant, layer);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** `fondsPeintsSous`, qui cède à chaque ancêtre lu : une chaîne profonde reste annulable. */
export function* fondsPeintsSousParEtapes(variant: VariantLu, layer: LayerLu): Generator<void, readonly FondPeint[]> {
  const memoire = memoireDuVariant(variant);
  const connus = memoire.fondsSous.get(layer.id);
  if (connus) return connus;
  const fonds: FondPeint[] = [];
  const etapes = yield* etapesDuFondParEtapes(variant, layer);
  for (const etape of etapes) {
    if ('freres' in etape) { fonds.push(...etape.freres); continue; }
    // Une peinture d'ancêtre se lit par étape : une chaîne profonde reste annulable.
    yield;
    if (etape.ancetre.visible && aUnePeintureVisible(etape.ancetre, 'fills') && opaciteEffective(variant, etape.ancetre) > 0) fonds.push({ layer: etape.ancetre, couvre: 'tout' });
  }
  memoire.fondsSous.set(layer.id, fonds);
  return fonds;
}

function fondsDuVariant(memoire: MemoireDuVariant, catalogue: CatalogueDeReference): FondsMemorises {
  const { variables, collections } = catalogue;
  const connus = memoire.fonds;
  if (connus && connus.catalogue === catalogue && connus.variables === variables && connus.nombreDeVariables === variables.length
    && connus.collections === collections && connus.nombreDeCollections === collections.length) return connus;
  const neufs: FondsMemorises = {
    catalogue, variables, nombreDeVariables: variables.length, collections, nombreDeCollections: collections.length,
    chaines: new Map(), fonds: new Map(),
  };
  memoire.fonds = neufs;
  return neufs;
}

/** Les collections des variables liées aux remplissages de tous les ancêtres de départ, dans l'ordre de la chaîne. */
function collectionsDeLaChaine(
  parId: ReadonlyMap<string, LayerLu>, depart: string, catalogue: CatalogueDeReference,
): CollectionDuCatalogue[] {
  const memoireDesModes = memoireDesCouleurs(catalogue);
  const collections = new Map<string, CollectionDuCatalogue>();
  const vus = new Set<string>();
  let courant = depart ? parId.get(depart) : undefined;
  while (courant && !vus.has(courant.id)) {
    vus.add(courant.id);
    for (const liaison of liaisonsPropres(courant)) {
      if (liaison.champ !== 'fills') continue;
      for (const collection of clotureDeLaVariable(catalogue, memoireDesModes, liaison.variable.cle)) collections.set(collection.cle, collection);
    }
    courant = courant.parent ? parId.get(courant.parent) : undefined;
  }
  return [...collections.values()];
}

/**
 * Le fond d'un layer : les remplissages de ses frères plus bas dont la forme couvre sa boîte, puis ceux de ses ancêtres, composés jusqu'à
 * la première couche opaque. `combinaison` est celle du variant : chaque calque qui peint le fond la voit à travers ses propres modes
 * forcés (`combinaisonDuLayer` de ce calque), jamais à travers ceux du layer mesuré. Sans frère de fond, le fond ne dépend que de la
 * chaîne des ancêtres, donc du premier d'entre eux, et du mode choisi pour chaque collection que leurs liaisons peuvent atteindre : les
 * layers de même parent, dans toute combinaison qui s'accorde sur ces modes, partagent le résultat, rendu gelé. Avec un frère de fond
 * ou un ancêtre qui en a un plus bas que lui, le résultat se calcule à chaque appel. Opacités, peintures et visibilités sont celles du
 * tableau `layers` du variant.
 */
export function fondEffectif(
  variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison,
): Rgba | { limite: Cause; sansRepli?: true } {
  const resultat = fondDetaille(variant, layer, catalogue, combinaison);
  if (!('limite' in resultat) || !resultat.detail) return resultat;
  const { limite, sansRepli } = resultat;
  return sansRepli ? { limite, sansRepli } : { limite };
}

function fondDetaille(
  variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison, fondsInconnus?: ReadonlyMap<string, Cause>,
): Rgba | LimiteDeFond {
  // Les fonds inconnus sont ceux d'une vue : la mémoire du variant, qu'une autre vue peut partager, ne les garde pas.
  if (fondsInconnus && fondsInconnus.size > 0) return calculerLeFond(variant, layer, catalogue, combinaison, fondsInconnus);
  const memoire = memoireDuVariant(variant);
  if (fondsPeintsDesFreres(variant, layer).length > 0 || unAncetreAUnFrerePlusBas(variant, layer.parent || '')) return Object.freeze(calculerLeFond(variant, layer, catalogue, combinaison));
  const fonds = fondsDuVariant(memoire, catalogue);
  const depart = layer.parent || '';
  let collections = fonds.chaines.get(depart);
  if (!collections) {
    collections = collectionsDeLaChaine(memoire.parId, depart, catalogue);
    fonds.chaines.set(depart, collections);
  }
  const signature = [depart, ...collections.map((collection) => modeDeLaCollection(variant, combinaison, collection) ?? SANS_MODE)].join(SEPARATEUR);
  const connu = fonds.fonds.get(signature);
  if (connu !== undefined) return connu;
  const fond = Object.freeze(calculerLeFond(variant, layer, catalogue, combinaison));
  if (fonds.fonds.size >= PLAFOND_DE_FONDS) fonds.fonds.clear();
  fonds.fonds.set(signature, fond);
  return fond;
}

function calculerLeFond(
  variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison, fondsInconnus?: ReadonlyMap<string, Cause>,
): Rgba | LimiteDeFond {
  const pile = couchesDuFond(variant, layer, catalogue, combinaison, fondsInconnus);
  if ('limite' in pile) return pile;
  return composer(pile.couches, null) ?? { limite: 'fond-indetermine', detail: { raison: 'fond-sans-opacite' } };
}

/**
 * Les couches sous un layer, de la plus haute à la première opaque comprise, sur les étapes de `etapesDuFond` : ses frères de fond, du
 * plus proche au plus bas, puis ses ancêtres, chacun suivi de ses propres frères de fond (D30). Un frère qui ne couvre pas la boîte
 * (`partie` ou `inconnue`) laisse le fond indéterminé, et la page du thème ne le remplace pas. `combinaison` est celle du variant :
 * chaque calque qui fait fond la lit dans ses propres modes forcés. Un calque de `fondsInconnus` (la vue ne prouve pas ses remplissages)
 * arrête la pile avec sa cause : seule une couche opaque prouvée, déjà posée, le couvre.
 */
function couchesDuFond(
  variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison, fondsInconnus?: ReadonlyMap<string, Cause>,
): { couches: Rgba[] } | LimiteDeFond {
  const couches: Rgba[] = [];
  const peindre = (calque: LayerLu): LimiteDeFond | 'opaque' | null => {
    const inconnu = fondsInconnus?.get(calque.id);
    if (inconnu) return { limite: inconnu };
    const limite = limiteDuLayer(calque);
    if (limite) return { limite };
    const fills = calque.peintures.filter((p) => p.champ === 'fills');
    const pile = pileDetaillee(fills, liaisonsPropres(calque), opaciteEffective(variant, calque), catalogue, variant, combinaisonDuLayer(variant, calque, combinaison, catalogue));
    if ('limite' in pile) return pile.detail ? { ...pile, detail: { ...pile.detail, calqueDeFond: calque.nom } } : pile;
    couches.push(...pile.couches);
    return pile.couches.some((c) => c.a >= OPAQUE) ? 'opaque' : null;
  };
  for (const etape of etapesDuFond(variant, layer)) {
    let arret: ReturnType<typeof peindre> = null;
    if ('ancetre' in etape) {
      if (etape.ancetre.visible) arret = peindre(etape.ancetre);
    } else {
      for (const { layer: frere, couvre } of etape.freres) {
        if (couvre !== 'tout') return { limite: 'fond-indetermine', sansRepli: true, detail: { raison: couvre === 'partie' ? 'fond-partiel' : 'fond-couverture-inconnue', calqueDeFond: frere.nom } };
        arret = peindre(frere);
        if (arret) break;
      }
    }
    if (arret) return arret === 'opaque' ? { couches } : arret;
  }
  return { couches };
}

type NomDeFond = 'page' | 'carte' | 'page-figma';
/** Un fond de mesure : `nom` est absent quand le fond vient des fills du variant. */
type FondDeMesure = { nom?: NomDeFond; couleur: Rgba };

const enOpaque = (c: CouleurResolue): Rgba => ({ r: c.r, g: c.g, b: c.b, a: 1 });

/** Un fond de page ou d'élévation d'alpha inférieur à 1 n'est pas un fond : il laisse voir ce qu'il y a dessous (Q-F7-1). */
function causeDuFondDeRepli(fonds: readonly CouleurResolue[]): Cause | null {
  if (!fonds.every(couleurDansLeGamut)) return 'couleur-hors-gamut';
  return fonds.some((fond) => (fond.a ?? 1) < OPAQUE) ? 'fond-indetermine' : null;
}

/**
 * Les fonds que le thème ou la page Figma offrent à un layer sans fond opaque, `null` quand le catalogue n'en donne aucun, ou la
 * limite quand celui qui s'applique n'est pas lisible comme fond. Les fonds d'élévation du mode priment, même translucides : la page
 * Figma ne les remplace pas.
 */
function fondsDeRepli(catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison): FondDeMesure[] | LimiteDetaillee | null {
  const theme = catalogue.collections.find((c) => c.role === 'theme' && c.etat === 'lue');
  const mode = theme ? modeDeLaCollection(variant, combinaison, theme) : undefined;
  const elevation = mode !== undefined ? catalogue.fondsDElevation?.[mode] : undefined;
  if (elevation) {
    const cause = causeDuFondDeRepli([elevation.page, elevation.carte]);
    if (cause) return { limite: cause, ...(cause === 'fond-indetermine' ? { detail: { raison: 'fond-sans-opacite' } } : {}) };
    return [{ nom: 'page', couleur: enOpaque(elevation.page) }, { nom: 'carte', couleur: enOpaque(elevation.carte) }];
  }
  if (catalogue.fondDeLaPageFigma) {
    const cause = causeDuFondDeRepli([catalogue.fondDeLaPageFigma]);
    if (cause) return { limite: cause, ...(cause === 'fond-indetermine' ? { detail: { raison: 'fond-sans-opacite' } } : {}) };
    return [{ nom: 'page-figma', couleur: enOpaque(catalogue.fondDeLaPageFigma) }];
  }
  return null;
}

/**
 * Les fonds sur lesquels mesurer un layer : celui des fills du variant s'il est opaque, sinon la page et la carte du thème dans le
 * mode que le layer subit, sinon la page Figma. Les couches translucides des ancêtres se composent sur chacun. `combinaison` est celle
 * du variant : chaque calque du fond la lit dans ses propres modes forcés, et le repli dans ceux du layer mesuré.
 */
function fondsDeMesure(
  variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison, sansRepli = false, fondsInconnus?: ReadonlyMap<string, Cause>,
): { fonds: FondDeMesure[] } | LimiteDetaillee {
  const fond = fondDetaille(variant, layer, catalogue, combinaison, fondsInconnus);
  if (!('limite' in fond)) return { fonds: [{ couleur: fond }] };
  if (fond.limite !== 'fond-indetermine' || fond.sansRepli || sansRepli) return fond;
  const bases = fondsDeRepli(catalogue, variant, combinaisonDuLayer(variant, layer, combinaison, catalogue));
  if (!bases) return fond;
  if ('limite' in bases) return bases;
  const pile = couchesDuFond(variant, layer, catalogue, combinaison, fondsInconnus);
  const couches = 'couches' in pile ? pile.couches : [];
  return { fonds: bases.map((base) => ({ nom: base.nom, couleur: composer(couches, base.couleur) ?? base.couleur })) };
}

/**
 * La variable du thème que l'alias du premier plan atteint, avec sa palette et le mode du thème que la combinaison lui donne : une
 * garantie ne vaut que pour deux membres de la même palette et du même mode (`seuilDuTexteGaranti`).
 */
export function variableDuThemeAtteinte(
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string,
): MembreDeLaPaire | null {
  return lireLaVariableDuTheme(catalogue, variant, combinaison, cle)?.membre ?? null;
}

/** Une variable du thème atteinte : son membre de paire, son nom tel que Figma l'écrit (`Info/Vivid/Solid/default`) et la clé de sa collection. */
type VariableDuThemeLue = { membre: MembreDeLaPaire; nom: string; collection: string };

function lireLaVariableDuTheme(
  catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison, cle: string,
): VariableDuThemeLue | null {
  for (let profondeur = 0; profondeur <= PROFONDEUR_D_ALIAS; profondeur++) {
    const variable = variableDuCatalogue(catalogue, cle);
    if (variable === 'absente') return null;
    const collection = collectionDuCatalogue(catalogue, variable.collection);
    if (collection !== 'absente' && collection.role === 'theme') {
      const reconnue = variableDuThemeReconnue(variable.nom);
      return reconnue
        ? { membre: { variable: reconnue, palette: paletteDuTheme(variable.nom) ?? '', mode: modeDeLaCollection(variant, combinaison, collection) ?? '' }, nom: variable.nom, collection: variable.collection }
        : null;
    }
    if (collection === 'absente') return null;
    const mode = modeDeLaCollection(variant, combinaison, collection);
    const valeur = mode !== undefined ? variable.valeurs?.[mode] : undefined;
    if (!valeur || !('alias' in valeur)) return null;
    cle = valeur.alias;
  }
  return null;
}

/**
 * Garanti seulement quand la garantie de la variable du thème vise le même type de seuil (texte, qui vaut aussi pour une icône, ou non-texte), le niveau demandé
 * et ce fond. Les garanties du thème se jugent au niveau AA : un texte demandé en AAA n'est pas couvert. La page Figma n'est jamais
 * garantie (Q-F7-7).
 */
function estGaranti(variableDuTheme: MembreDeLaPaire | null, fond: NomDeFond, usage: Cible['usage'], niveau: NiveauWcag): boolean {
  if (!variableDuTheme || fond === 'page-figma') return false;
  const texte = usage === 'texte' || usage === 'grand-texte';
  if (texte && niveau !== 'AA') return false;
  // Une icône se juge au seuil du texte : le thème garantit « texte et icônes » sur les mêmes variables.
  const seuilAttendu = texte || usage === 'icone' ? 'texte' : 'nonTexte';
  return seuilDeLaGarantie(variableDuTheme.variable, fond === 'page' ? { fondDeLaPage: true } : { fondDeLaCarte: true }) === seuilAttendu;
}

/** La variable du thème que peint le fond d'un layer : seulement quand un seul calque, opaque et lié par un seul remplissage, fait le fond. */
export function variableDuThemeDuFond(variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison): MembreDeLaPaire | null {
  return lireLaVariableDuThemeDuFond(variant, layer, catalogue, combinaison)?.membre ?? null;
}

function lireLaVariableDuThemeDuFond(variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference, combinaison: Combinaison): VariableDuThemeLue | null {
  for (const etape of etapesDuFond(variant, layer)) {
    // Un ancêtre couvre le layer par construction ; un frère dit ce que sa forme couvre. Aucune sonde `in` sur un LayerLu : la projection des contrôles la compterait comme une lecture.
    const entrees: readonly { readonly layer: LayerLu; readonly couvre: FondPeint['couvre'] }[] = 'ancetre' in etape
      ? (etape.ancetre.visible ? [{ layer: etape.ancetre, couvre: 'tout' }] : []) : etape.freres;
    for (const { layer: calque, couvre } of entrees) {
      if (couvre !== 'tout') return null;
      if (limiteDuLayer(calque)) return null;
      const fills = calque.peintures.filter((p) => p.champ === 'fills');
      const vue = combinaisonDuLayer(variant, calque, combinaison, catalogue);
      const pile = pileDetaillee(fills, liaisonsPropres(calque), opaciteEffective(variant, calque), catalogue, variant, vue);
      if ('limite' in pile) return null;
      if (pile.couches.length === 0) continue;
      const liaisons = liaisonsPropres(calque).filter((l) => l.champ === 'fills');
      if (pile.couches.length !== 1 || pile.couches[0].a < OPAQUE || fills.length !== 1 || liaisons.length !== 1) return null;
      return lireLaVariableDuTheme(catalogue, variant, vue, liaisons[0].variable.cle);
    }
  }
  return null;
}

/**
 * Le seuil d'un texte ou d'une icône de couleur `cleDuPremier` sur le fond donné : celui de la garantie du thème qui contient la paire
 * (`seuilDuTexteGaranti`), sans jamais dépasser `seuil`, celui du WCAG. Une paire hors garantie, un premier plan translucide ou lié
 * deux fois, un fond qui n'est pas peint par un seul calque lié au thème gardent `seuil`. Le niveau AA seul s'y prête : l'appelant
 * n'y recourt pas au niveau AAA. `pile` est celle du premier plan, `vue` ses modes, `produit` ceux du fond.
 */
export function seuilDeLaPaireGarantie(
  catalogue: CatalogueDeReference, variant: VariantLu, premier: { cle: string; vue: Combinaison; pile: Pile },
  fond: { nom: 'page' | 'carte' } | { layer: LayerLu; produit: Combinaison }, seuil: number,
): number {
  if (!('couches' in premier.pile) || premier.pile.couches.length !== 1 || premier.pile.couches[0].a < OPAQUE) return seuil;
  const variableDuPremier = variableDuThemeAtteinte(catalogue, variant, premier.vue, premier.cle);
  if (!variableDuPremier) return seuil;
  const membre = 'nom' in fond
    ? (fond.nom === 'page' ? { fondDeLaPage: true as const } : { fondDeLaCarte: true as const })
    : variableDuThemeDuFond(variant, fond.layer, catalogue, fond.produit);
  const garantie = membre ? seuilDuTexteGaranti(variableDuPremier, membre) : null;
  return garantie === null ? seuil : Math.min(seuil, garantie === 'texte' ? SEUILS_D_ACCESSIBILITE.texte.AA : SEUILS_D_ACCESSIBILITE.nonTexte);
}

/* ---------- C49 et C50 ---------- */

/** Le rôle de chaque token que le layer lie lui-même (une surcharge d'instance n'est pas le layer) ; c'est la seconde moitié de la définition d'un anneau (Q-F7-9). */
function rolesLiesDuLayer(layer: LayerLu, catalogue: CatalogueDeReference): string[] {
  const roles: string[] = [];
  for (const liaison of liaisonsPropres(layer)) {
    const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
    if (variable === 'absente') continue;
    const role = termeReconnu(REGISTRE_ROLES, variable.nom.split('/').at(-1) ?? '')?.id;
    if (role) roles.push(role);
  }
  return roles;
}

/**
 * Une icône mesurée, ou un tracé dont un ancêtre, jusqu'au layer de l'hôte, en est une : l'icône d'une bibliothèque est une instance dont
 * le `Vector` porte la couleur. Seuls les calques lus sous une instance reçoivent cette seconde règle.
 */
function estUneIconeEnInstance(variant: VariantLu, layer: LayerLu): boolean {
  if (estUneIconeMesuree(layer)) return true;
  const parId = memoireDuVariant(variant).parId;
  const vus = new Set<string>([layer.id]);
  for (let ancetre = layer.parent ? parId.get(layer.parent) : undefined; ancetre && !vus.has(ancetre.id); ancetre = ancetre.parent ? parId.get(ancetre.parent) : undefined) {
    vus.add(ancetre.id);
    if (estUnTraceDeLIcone(layer, estUneIconeMesuree(ancetre))) return true;
  }
  return false;
}

/**
 * Cède par layer visible et par plage de texte ; la liste rendue est celle de la voie synchrone. Un layer d'opacité effective nulle
 * et une plage vide n'ont rien à mesurer. Une pièce interne sans hôte établi n'a aucune cible : ses fonds et ses tokens sont ceux d'un
 * composant que l'analyse ne connaît pas (P41, lot 2.2). C49 d'un texte sous 12 px, C50 `sans-anneau`, C51 et C52 ne passent pas par là.
 */
function* ciblesDeContraste(
  variant: VariantLu, niveau: NiveauWcag, catalogue: CatalogueDeReference, releve: Pick<ReleveDeComposant, 'lecture' | 'jeu'>, hote?: ContexteDHote,
): Generator<void, Cible[]> {
  const cibles: Cible[] = [];
  if (couleursDeLaPieceSansHote(releve, hote)) return cibles;
  const ceDeLHote = layersVisibles(variant);
  const sousLesInstances = new Set(calquesDInstanceVisibles(variant));
  // Les calques lus sous une instance suivent ceux de l'hôte : une limite de fond partagée garde le code de la première cible (D31).
  for (const layer of sousLesInstances.size === 0 ? ceDeLHote : [...ceDeLHote, ...sousLesInstances]) {
    yield;
    const enInstance = sousLesInstances.has(layer);
    if (opaciteEffective(variant, layer) === 0) continue;
    // L'instance dont le budget de lecture est épuisé garde des textes et des icônes que le relevé n'a pas lus : une limite, pas un silence.
    if (layer.type === 'INSTANCE' && lectureManquee(releve, layer.id, 'calques')) {
      cibles.push({ layer, code: 'C49', usage: 'texte', champ: 'fills', peintures: [], liaisons: [], seuil: SEUILS_D_ACCESSIBILITE.texte[niveau], limiteLue: { limite: 'calques-non-lus' } });
    }
    if (lectureManquee(releve, layer.id, 'blendMode') || lectureManquee(releve, layer.id, 'effects')) continue;
    // Ce que le relevé dit ne pas avoir lu n'est pas un fait : ni le layer, ni le fond qu'il demande ne se jugent (N-54).
    if (lectureDuFondManquee(releve, variant, layer)) continue;
    // Un frère qui peut faire fond sans avoir été lu, ou des modes illisibles : le layer se mesure sur un fond ou dans un mode que le relevé ne prouve pas.
    const limiteLue = limiteDeLecture(releve, variant, layer);
    const poser = (cible: Cible): void => { cibles.push(limiteLue ? { ...cible, limiteLue } : cible); };
    if (layer.type === 'TEXT') {
      if (lectureManquee(releve, layer.id, 'texte') || lectureManquee(releve, layer.id, 'fills')) continue;
      for (const plage of layer.texte?.plages ?? []) {
        yield;
        if (plage.fin <= plage.debut) continue;
        const { grand, seuil } = seuilDeLaPlage(plage, niveau);
        poser({
          layer, code: 'C49', usage: grand ? 'grand-texte' : 'texte', champ: 'fills',
          peintures: plage.peintures, liaisons: plage.liaisons, seuil,
        });
      }
      continue;
    }
    // En structure libre, une icône se reconnaît à son nom ou à son rôle, deux conventions UCM : C49 n'y mesure que le texte. L'anneau est
    // celui que le designer a déclaré (`estLAnneau`), et C50 ne mesure que lui.
    const libre = estEnStructureLibre(catalogue);
    const anneau = estLAnneau(layer, catalogue);
    if (libre && !anneau) continue;
    if (!libre && (enInstance ? estUneIconeEnInstance(variant, layer) : estUneIconeMesuree(layer)) && !anneau && aUnePeintureVisible(layer, 'fills') && !lectureManquee(releve, layer.id, 'fills')) {
      poser({
        layer, code: 'C49', usage: 'icone', champ: 'fills', peintures: layer.peintures.filter((p) => p.champ === 'fills'),
        liaisons: liaisonsPropres(layer), seuil: SEUILS_PAR_ROLE.icon ?? SEUILS_D_ACCESSIBILITE.texte.AA,
      });
    }
    // Un contour et un anneau sous une instance sont ceux d'un composant que l'hôte n'a pas dessiné : C50 ne les juge pas.
    if (enInstance) continue;
    if (lectureManquee(releve, layer.id, 'strokes') || (!anneau && lectureManquee(releve, layer.id, 'fills'))) continue;
    if (aUnContourVisible(layer)) {
      poser({
        layer, code: 'C50', usage: anneau ? 'anneau' : 'stroke', champ: 'strokes',
        peintures: layer.peintures.filter((p) => p.champ === 'strokes'), liaisons: liaisonsPropres(layer), seuil: SEUILS_D_ACCESSIBILITE.nonTexte,
      });
    } else if (anneau && aUnePeintureVisible(layer, 'fills')) {
      // Un anneau rempli sans contour se mesure sur son remplissage (Q-F7-9, N-59).
      poser({
        layer, code: 'C50', usage: 'anneau', champ: 'fills',
        peintures: layer.peintures.filter((p) => p.champ === 'fills'), liaisons: liaisonsPropres(layer), seuil: SEUILS_D_ACCESSIBILITE.nonTexte,
      });
    }
  }
  return cibles;
}

type GroupeMesure = { constat: Constat; pire: number };
type LimiteParVariable = {
  constat: Constat; modes: Set<string>; fonds: Set<string>; mesures: Set<string>; variants: Set<string>; calques: Set<string>;
};

/** Les combinaisons qui ne diffèrent que par le mode du thème n'en font qu'une, la première, étiquetée sans le thème. */
function sansLeTheme(combinaisons: Combinaison[]): Combinaison[] {
  const vues = new Set<string>();
  const gardees: Combinaison[] = [];
  for (const combinaison of combinaisons) {
    const { etiquette, cle } = combinaison.sansTheme!;
    if (vues.has(cle)) continue;
    vues.add(cle);
    gardees.push({ modes: combinaison.modes, etiquette });
  }
  return gardees;
}

/** L'unique liaison du champ mesuré, `null` quand la cible en a deux ou aucune. */
function liaisonUnique(cible: Cible): LiaisonLue | null {
  const liaisons = cible.liaisons.filter((liaison) => liaison.champ === cible.champ);
  return liaisons.length === 1 ? liaisons[0] : null;
}

/**
 * Le seuil d'une mesure : celui de la cible, sauf pour un texte ou une icône que le thème garantit sur ce fond, au niveau AA. La page
 * Figma n'est jamais garantie (Q-F7-7).
 */
function seuilDeLaMesure(
  cible: Cible, niveau: NiveauWcag, catalogue: CatalogueDeReference, variant: VariantLu, produit: Combinaison, vue: Combinaison,
  fond: FondDeMesure, pile: { couches: Rgba[] },
): number {
  const liaison = liaisonUnique(cible);
  if (estEnStructureLibre(catalogue) || niveau !== 'AA' || !liaison || fond.nom === 'page-figma' || cible.usage === 'stroke' || cible.usage === 'anneau') return cible.seuil;
  const surLeFond = fond.nom === undefined ? { layer: cible.layer, produit } : { nom: fond.nom };
  return seuilDeLaPaireGarantie(catalogue, variant, { cle: liaison.variable.cle, vue, pile }, surLeFond, cible.seuil);
}

function* mesurerLeVariant(
  variant: VariantLu, cibles: readonly Cible[], toutes: Combinaison[], catalogue: CatalogueDeReference, niveau: NiveauWcag,
  groupes: Map<string, GroupeMesure>, limites: Map<string, Constat>, limitesParVariable: Map<string, LimiteParVariable>,
  options: { sansRepli?: boolean; couverture?: Couverture; occurrence?: string; sansFondExterne?: boolean; fondsInconnus?: ReadonlyMap<string, Cause> } = {},
): Generator<void, void> {
  const { sansRepli = false, couverture, occurrence, sansFondExterne = false, fondsInconnus } = options;
  for (const cible of cibles) {
    yield;
    // Les modes du thème n'entrent dans la mesure d'une cible que si le repli la mesure ; sinon ils ne changent rien à ce qu'elle lit.
    const combinaisons = !toutes[0]?.sansTheme || leRepliSertA(variant, cible, catalogue, sansRepli, fondsInconnus) ? toutes : sansLeTheme(toutes);
    type Mesure = { pire: { rapport: number; seuil: number; etiquette: string; premierPlan: string; fond: string; combinaison: Combinaison; paire: Record<string, string> | null } | null; echecs: number; rapports: [string, number][] };
    const mesures = new Map<NomDeFond | '', Mesure>();
    const causes = new Map<string, LimiteDetaillee>();
    const retenirLaLimite = (obstacle: LimiteDetaillee): void => {
      const { detail, limite } = obstacle;
      const groupement = detail ? JSON.stringify([limite, detail.raison, detail.cleVariable, detail.modeVariable, detail.calqueDeFond]) : limite;
      if (!causes.has(groupement)) causes.set(groupement, obstacle);
    };
    let enRepli = false;
    for (const choix of combinaisons) {
      yield;
      const limite = limiteDuLayer(cible.layer);
      if (cible.limiteLue) { retenirLaLimite(cible.limiteLue); continue; }
      if (limite) { retenirLaLimite({ limite }); continue; }
      // Le layer mesure sa couleur dans les modes qu'il force, l'étiquette reste celle de la combinaison (D18) ; son fond lit la combinaison du variant.
      const combinaison = combinaisonDuLayer(variant, cible.layer, choix, catalogue);
      const choisis = fondsDeMesure(variant, cible.layer, catalogue, choix, sansRepli, fondsInconnus);
      if ('limite' in choisis) { retenirLaLimite(choisis); continue; }
      const pile = pileDetaillee(cible.peintures, cible.liaisons, opaciteEffective(variant, cible.layer), catalogue, variant, combinaison);
      if ('limite' in pile) { retenirLaLimite(pile); continue; }
      if (pile.couches.length === 0) continue;
      for (const fond of choisis.fonds) {
        const premier = composer(pile.couches, fond.couleur);
        if (!premier) continue;
        if (fond.nom === 'page-figma') enRepli = true;
        if (cible.usage === 'stroke' && leRemplissageAtteintLeSeuil(variant, cible, catalogue, combinaison, fond.couleur)) continue;
        const rapport = contraste(versRgb8(premier), versRgb8(fond.couleur));
        const mesure = mesures.get(fond.nom ?? '') ?? { pire: null, echecs: 0, rapports: [] };
        mesures.set(fond.nom ?? '', mesure);
        mesure.rapports.push([combinaison.etiquette, contrasteTronque(rapport)]);
        const seuil = seuilDeLaMesure(cible, niveau, catalogue, variant, choix, combinaison, fond, pile);
        if (atteintLeSeuil(rapport, seuil)) continue;
        mesure.echecs++;
        if (!mesure.pire || rapport < mesure.pire.rapport) {
          const paire = fond.nom === undefined ? faitsDeLaPaire(cible, niveau, catalogue, variant, choix, combinaison, pile) : null;
          mesure.pire = { rapport, seuil, etiquette: combinaison.etiquette, premierPlan: hexaDeFigma(premier), fond: hexaDeFigma(fond.couleur), combinaison, paire };
        }
      }
    }
    if (couverture) {
      for (const { limite: cause, detail } of causes.values()) {
        // Un fond transparent que ni la pièce ni l'hôte ne complètent : la couche manquante est celle de l'hôte, non un défaut de la pièce.
        const causeDite: Cause = sansFondExterne && cause === 'fond-indetermine' && detail?.raison === 'fond-sans-opacite' ? 'fond-externe-absent' : cause;
        const cle = `${cible.code}|${variant.nom}|${causeDite}`;
        const connue = couverture.get(cle) ?? { code: cible.code, variante: variant.nom, cause: causeDite, cibles: 0, calques: new Set<string>(), ...(detail?.raison ? { raison: detail.raison } : {}) };
        connue.cibles += 1;
        connue.calques.add(cible.layer.nom);
        couverture.set(cle, connue);
      }
    }
    if (enRepli) {
      const existant = limites.get('fond-de-repli');
      if (existant) {
        if (!existant.variants.includes(variant.nom)) existant.variants.push(variant.nom);
        if (!existant.layers.includes(cible.layer.id)) existant.layers.push(cible.layer.id);
      } else {
        limites.set('fond-de-repli', {
          id: 'fond-de-repli', code: cible.code, type: 'info', famille: 'contraste', variants: [variant.nom], layers: [cible.layer.id],
          faits: { cause: 'fond-de-repli', fond: hexaDeFigma(enOpaque(catalogue.fondDeLaPageFigma!)) }, limite: true,
        });
      }
    }
    // L'identifiant ne porte ni la plage de texte ni le niveau : un constat ignoré le reste quand le texte ou le niveau change (Q-F7-12).
    const base = `${cible.code}:${cible.layer.nom}:${cible.usage}`;
    for (const [groupement, { limite: cause, detail }] of causes) {
      const parVariable = detail?.cleVariable !== undefined;
      const cle = parVariable
        ? `contraste:limite:${JSON.stringify([cause, detail.raison, detail.cleVariable])}`
        : `${base}:limite:${groupement}`;
      const existant = limites.get(cle);
      if (parVariable) {
        let groupe = limitesParVariable.get(cle);
        if (!groupe) {
          const constat: Constat = {
            id: cle, code: cible.code, type: 'info', famille: 'contraste', variants: [], layers: [],
            faits: { cause, champ: cible.champ, usage: cible.usage, calque: cible.layer.nom, raison: detail.raison, cleVariable: detail.cleVariable!,
              ...(detail.variable ? { variable: detail.variable } : {}), ...(detail.variableLiee ? { variableLiee: detail.variableLiee } : {}) },
            limite: true,
          };
          groupe = { constat, modes: new Set(), fonds: new Set(), mesures: new Set(), variants: new Set(), calques: new Set() };
          limitesParVariable.set(cle, groupe);
          limites.set(cle, constat);
        }
        if (detail.modeVariable) groupe.modes.add(detail.modeVariable);
        groupe.fonds.add(detail.calqueDeFond ?? '');
        groupe.mesures.add(JSON.stringify([variant.id, cible.layer.id, cible.champ, cible.usage]));
        groupe.variants.add(variant.nom);
        groupe.calques.add(cible.layer.id);
        continue;
      }
      if (existant) {
        if (!existant.variants.includes(variant.nom)) existant.variants.push(variant.nom);
        if (!existant.layers.includes(cible.layer.id)) existant.layers.push(cible.layer.id);
      } else {
        limites.set(cle, {
          id: cle, code: cible.code, type: 'info', famille: 'contraste', variants: [variant.nom], layers: [cible.layer.id],
          faits: { cause, champ: cible.champ, usage: cible.usage, calque: cible.layer.nom, ...detail, ...(estEnStructureLibre(catalogue) ? { [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 } : {}) }, limite: true,
        });
      }
    }
    for (const [nom, { pire, echecs, rapports }] of mesures) {
      if (!pire) continue;
      const libre = estEnStructureLibre(catalogue);
      const paire = libre ? `:${pire.premierPlan.slice(1).toLowerCase()}:${pire.fond.slice(1).toLowerCase()}` : '';
      const cle = `${base}${nom ? `:${nom}` : ''}${paire}`;
      const existant = groupes.get(cle);
      const sur = nom ? surUnFondNomme(cible, nom, niveau, catalogue, variant, pire.combinaison) : null;
      // Aucune garantie du thème en structure libre : l'échec se vérifie, et la phrase du constat le dit par ce fait.
      const contour = faitsDuContour(cible, catalogue);
      const faitsDeBase = contour ? { ...(sur?.faits ?? pire.paire ?? {}), ...contour } : sur?.faits ?? pire.paire ?? undefined;
      const faitsSur = occurrence || libre ? { ...(faitsDeBase ?? {}), ...(occurrence ? { occurrence } : {}), ...(libre ? { [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 } : {}) } : faitsDeBase;
      const typeDeLEchec = sur?.type ?? (libre ? 'verifier' : 'corriger');
      if (existant) {
        if (!existant.constat.variants.includes(variant.nom)) existant.constat.variants.push(variant.nom);
        if (!existant.constat.layers.includes(cible.layer.id)) existant.constat.layers.push(cible.layer.id);
        if (pire.rapport >= existant.pire) continue;
        existant.pire = pire.rapport;
        existant.constat.faits = faitsDeContraste(cible, niveau, pire, echecs, rapports, faitsSur);
        existant.constat.type = typeDeLEchec;
        continue;
      }
      groupes.set(cle, {
        pire: pire.rapport,
        constat: {
          id: cle, code: cible.code, type: typeDeLEchec, famille: 'contraste', variants: [variant.nom], layers: [cible.layer.id],
          faits: faitsDeContraste(cible, niveau, pire, echecs, rapports, faitsSur),
        },
      });
    }
  }
}

/**
 * Le contour d'un layer dont le remplissage atteint 3:1 sur le fond est décoratif et reste muet (Q-F7-8). Un remplissage absent,
 * masqué, ou que le relevé ne permet pas de calculer ne couvre pas le contour : il se mesure sur le fond des ancêtres.
 */
function leRemplissageAtteintLeSeuil(
  variant: VariantLu, cible: Cible, catalogue: CatalogueDeReference, combinaison: Combinaison, fond: Rgba,
): boolean {
  const fills = cible.layer.peintures.filter((p) => p.champ === 'fills');
  const pile = pileDePeintures(fills, liaisonsPropres(cible.layer), opaciteEffective(variant, cible.layer), catalogue, variant, combinaison);
  if ('limite' in pile || pile.couches.length === 0) return false;
  const rempli = composer(pile.couches, fond);
  return rempli !== null && atteintLeSeuil(contraste(versRgb8(rempli), versRgb8(fond)), cible.seuil);
}

/** Sévérité et faits d'un échec sur la page, la carte ou la page Figma : le garanti se corrige, le reste se vérifie. */
function surUnFondNomme(
  cible: Cible, fond: NomDeFond, niveau: NiveauWcag, catalogue: CatalogueDeReference, variant: VariantLu, combinaison: Combinaison,
): { type: 'corriger' | 'verifier'; faits: Record<string, string> } {
  let variableDuTheme: MembreDeLaPaire | null = null;
  for (const liaison of cible.liaisons) {
    if (liaison.champ !== cible.champ) continue;
    variableDuTheme = variableDuThemeAtteinte(catalogue, variant, combinaison, liaison.variable.cle);
    if (variableDuTheme) break;
  }
  const garanti = estGaranti(variableDuTheme, fond, cible.usage, niveau);
  return {
    type: garanti ? 'corriger' : 'verifier',
    faits: { fondNomme: fond, variableDuTheme: variableDuTheme?.variable ?? '', garanti: garanti ? 'oui' : 'non' },
  };
}

/** Une variable de dossier écrite comme son homologue du fichier : un segment prend la majuscule quand celui de `modele` à la même place l'a. */
function ecrireCommeLe(modele: string[], dossier: string): string[] {
  return dossier.split('/').map((segment, rang) => {
    const ecrit = modele[Math.min(rang, modele.length - 1)] ?? '';
    return ecrit !== '' && ecrit.charAt(0) === ecrit.charAt(0).toUpperCase() && ecrit.charAt(0) !== ecrit.charAt(0).toLowerCase()
      ? segment.charAt(0).toUpperCase() + segment.slice(1) : segment;
  });
}

/**
 * Ce que le thème garantit pour un texte ou une icône posé sur le fond d'un layer (ni la page ni la carte), pour dire au designer où agir.
 * `paireGarantie` vaut `oui` quand une garantie de la palette contient la paire : c'est la palette qui la manque. Sinon la palette n'y
 * peut rien. `variableProposee` nomme alors, comme Figma l'écrit, la variable de la même palette et du même mode que la garantie fait
 * tenir sur ce fond au seuil du texte (la première de `GARANTIES` ; au niveau AA seul, les garanties se jugent à ce niveau) ; `tokenDuLayer`
 * nomme le token du composant qui peint le layer, absent quand le layer est lié au thème lui-même. Rien en structure libre, ni pour un contour.
 */
function faitsDeLaPaire(
  cible: Cible, niveau: NiveauWcag, catalogue: CatalogueDeReference, variant: VariantLu, produit: Combinaison, vue: Combinaison,
  pile: { couches: Rgba[] },
): Record<string, string> | null {
  if (estEnStructureLibre(catalogue) || (cible.usage !== 'texte' && cible.usage !== 'grand-texte' && cible.usage !== 'icone')) return null;
  const liaison = liaisonUnique(cible);
  const opaque = pile.couches.length === 1 && pile.couches[0].a >= OPAQUE;
  const premier = liaison && opaque ? lireLaVariableDuTheme(catalogue, variant, vue, liaison.variable.cle) : null;
  const fond = lireLaVariableDuThemeDuFond(variant, cible.layer, catalogue, produit);
  if (premier && fond && seuilDuTexteGaranti(premier.membre, fond.membre) !== null) return { paireGarantie: 'oui' };
  const faits: Record<string, string> = { paireGarantie: 'non' };
  if (niveau === 'AA' && fond) {
    const garantie = GARANTIES.find((g) => g.seuil === 'texte' && g.fonds.some((membre) => 'variable' in membre && membre.variable === fond.membre.variable));
    if (garantie) {
      const segments = fond.nom.split('/');
      const taille = fond.membre.variable.split('/').length;
      const proposee = [...segments.slice(0, -taille), ...ecrireCommeLe(segments.slice(-taille), garantie.premier.variable)].join('/');
      if (proposee !== premier?.nom) faits.variableProposee = proposee;
    }
  }
  if (faits.variableProposee && liaison) {
    const lie = variableDuCatalogue(catalogue, liaison.variable.cle);
    const collection = lie === 'absente' ? 'absente' : collectionDuCatalogue(catalogue, lie.collection);
    if (collection === 'absente' || collection.role !== 'theme') faits.tokenDuLayer = lie === 'absente' ? liaison.variable.nom : lie.nom;
  }
  return faits;
}

/**
 * Le token lié au contour mesuré (`tokenDuContour`), comme Figma l'écrit : l'action de C50 dit de régler celui-là, et non un token
 * `border` que le contour n'a peut-être pas. Absent quand le contour n'a pas une seule liaison : aucun token à nommer.
 */
function faitsDuContour(cible: Cible, catalogue: CatalogueDeReference): Record<string, string> | null {
  if (cible.usage !== 'stroke') return null;
  const liaison = liaisonUnique(cible);
  if (!liaison) return null;
  const lie = variableDuCatalogue(catalogue, liaison.variable.cle);
  const nom = lie === 'absente' ? liaison.variable.nom : lie.nom;
  return nom ? { tokenDuContour: nom } : null;
}

function faitsDeContraste(
  cible: Cible, niveau: NiveauWcag, pire: { rapport: number; seuil: number; etiquette: string; premierPlan: string; fond: string },
  echecs: number, rapports: [string, number][], sur: Record<string, string | number> = {},
): Constat['faits'] {
  return {
    ...sur,
    usage: cible.usage, champ: cible.champ, calque: cible.layer.nom, rapport: contrasteTronque(pire.rapport),
    seuil: pire.seuil, niveau, mode: pire.etiquette, autresModes: echecs - 1,
    premierPlan: pire.premierPlan, fond: pire.fond, rapports: JSON.stringify(rapports),
  };
}

/* ---------- C50 (anneau absent) et C51 ---------- */

function estEnFocus(variant: VariantLu): boolean {
  return etatDuVariant(variant)?.startsWith('focus') ?? false;
}

/** En structure libre, l'anneau est le calque que le designer a choisi, par son nom ; en structure UCM, celui que le nom ou le rôle désigne. */
function estLAnneau(layer: LayerLu, catalogue: CatalogueDeReference): boolean {
  if (estEnStructureLibre(catalogue)) return typeof catalogue.fonctionDuComposant?.anneauDuFocus === 'string' && layer.nom === catalogue.fonctionDuComposant.anneauDuFocus;
  return estUnAnneau(layer, rolesLiesDuLayer(layer, catalogue));
}

function* anneauxDuVariant(variant: VariantLu, catalogue: CatalogueDeReference, releve: Pick<ReleveDeComposant, 'lecture'>): Generator<void, LayerLu[]> {
  const anneaux: LayerLu[] = [];
  for (const layer of layersVisibles(variant)) {
    yield;
    if (!estLAnneau(layer, catalogue) || layer.type === 'TEXT' || opaciteEffective(variant, layer) === 0) continue;
    // Un anneau dont les peintures n'ont pas été lues existe : le dire absent serait un faux constat (N-54).
    if (aUnePeintureQuiSeVoit(layer) || peintureDeSurchargeNonLue(layer) || lectureManquee(releve, layer.id, 'fills') || lectureManquee(releve, layer.id, 'strokes') || (yield* unDescendantSePeint(variant, layer))) anneaux.push(layer);
  }
  return anneaux;
}

/**
 * Les épaisseurs de contour à juger sur un anneau : la sienne quand il a un contour visible, sinon celle de chaque calque que ses
 * surcharges peignent d'un contour visible sous l'instance. Un anneau sans contour visible n'a pas d'épaisseur à juger (N-59), et une
 * épaisseur non lue n'est pas jugée.
 */
function epaisseursDuContourDeLAnneau(anneau: LayerLu): number[] {
  if (aUnePeintureVisible(anneau, 'strokes')) return anneau.strokeWeight === undefined ? [] : [anneau.strokeWeight];
  const poids = new Map<string, number>();
  for (const { surcharge } of anneau.liaisons) {
    if (surcharge?.strokeWeight === undefined || poids.has(surcharge.id)) continue;
    if (surcharge.peintures?.some((p) => p.champ === 'strokes' && peintureVisible(p))) poids.set(surcharge.id, surcharge.strokeWeight);
  }
  return [...new Set(poids.values())];
}

const aUnePeintureQuiSeVoit = (layer: LayerLu): boolean =>
  layer.peintures.some((p) => peintureVisible(p) && (layer.liaisons.some((l) => l.champ === p.champ && (l.indice ?? 0) === p.indice) || (p.couleur?.a ?? 1) !== 0))
  || layer.liaisons.some((l) => l.surcharge?.peintures?.some((p) => peintureVisible(p) && (layer.liaisons.some((m) => m.surcharge?.id === l.surcharge?.id && m.champ === p.champ && (m.indice ?? 0) === p.indice) || (p.couleur?.a ?? 1) !== 0)));

/**
 * Vrai quand le relevé n'a pas lu les peintures du calque que la surcharge lie. Un anneau dans ce cas reste un anneau
 * et C50 ne le dit pas absent : une peinture non lue ne dit rien du dessin.
 */
const peintureDeSurchargeNonLue = (layer: LayerLu): boolean =>
  layer.liaisons.some((l) => l.surcharge !== undefined && l.surcharge.peintures === undefined && (l.champ === 'fills' || l.champ === 'strokes' || l.champ.startsWith('fills.') || l.champ.startsWith('strokes.')));

/** Une instance d'anneau sans peinture propre est un anneau quand un de ses descendants visibles se peint (Q-F7-9, N-58). */
function* unDescendantSePeint(variant: VariantLu, anneau: LayerLu): Generator<void, boolean> {
  const parId = memoireDuVariant(variant).parId;
  for (const layer of layersVisibles(variant)) {
    yield;
    if (layer === anneau || layer.type === 'TEXT' || !(aUnePeintureQuiSeVoit(layer) || peintureDeSurchargeNonLue(layer)) || opaciteEffective(variant, layer) === 0) continue;
    const vus = new Set<string>();
    for (let parent = layer.parent ? parId.get(layer.parent) : undefined; parent && !vus.has(parent.id); parent = parent.parent ? parId.get(parent.parent) : undefined) {
      if (parent === anneau) return true;
      vus.add(parent.id);
    }
  }
  return false;
}

function* controlerLAnneau(variants: VariantLu[], catalogue: CatalogueDeReference, releve: Pick<ReleveDeComposant, 'lecture'>): Generator<void, Constat[]> {
  const constats: Constat[] = [];
  const recommandation = RECOMMANDATIONS.find((r) => r.id === 'anneau-de-focus');
  const epaisseur = Number(recommandation?.parametres.epaisseur ?? 2);
  const espace = Number(recommandation?.parametres.espace ?? 2);
  const libre = estEnStructureLibre(catalogue);
  const fonction = catalogue.fonctionDuComposant;
  // Hors UCM, aucun nom ne désigne le focus : sans valeur du focus ni anneau choisis, rien n'est jugé.
  const jugeLeFocus = (variant: VariantLu): boolean => (libre ? typeof fonction?.anneauDuFocus === 'string' && estUnVariantDuFocusDeclare(variant, fonction) : estEnFocus(variant));
  const sansAnneau: VariantLu[] = [];
  for (const variant of variants) {
    yield;
    if (jugeLeFocus(variant) && (yield* anneauxDuVariant(variant, catalogue, releve)).length === 0) sansAnneau.push(variant);
  }
  if (sansAnneau.length > 0) {
    const racines: LayerLu[] = [];
    const noms: string[] = [];
    const identifiants: string[] = [];
    for (const variant of sansAnneau) {
      yield;
      noms.push(variant.nom);
      for (const layer of variant.layers) {
        yield;
        if (layer.parent !== null) continue;
        racines.push(layer);
        identifiants.push(layer.id);
      }
    }
    constats.push({
      id: 'C50:sans-anneau', code: 'C50', type: 'corriger', famille: 'contraste',
      variants: noms, layers: identifiants,
      faits: libre
        ? { anneauVisible: 0, variantsEnFocus: sansAnneau.length, anneauDuFocus: fonction!.anneauDuFocus!, [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 }
        : { anneauVisible: 0, variantsEnFocus: sansAnneau.length, ...(racines[0] ? { calque: racines[0].nom } : {}) },
    });
  }
  const fins = new Map<string, Constat>();
  // C51 n'est pas ouvert hors UCM : l'épaisseur de l'anneau n'y est pas jugée.
  for (const variant of libre ? [] : variants) {
    yield;
    const anneaux = yield* anneauxDuVariant(variant, catalogue, releve);
    for (const anneau of anneaux) {
      yield;
      for (const poids of epaisseursDuContourDeLAnneau(anneau)) {
        if (poids === epaisseur) continue;
        const id = `C51:${anneau.nom}:${poids}`;
        const existant = fins.get(id);
        if (existant) {
          if (!existant.variants.includes(variant.nom)) existant.variants.push(variant.nom);
          existant.layers.push(anneau.id);
          continue;
        }
        fins.set(id, {
          id, code: 'C51', type: 'verifier', famille: 'contraste', variants: [variant.nom], layers: [anneau.id],
          faits: { calque: anneau.nom, strokeWeight: poids, epaisseurRecommandee: epaisseur, espaceRecommande: espace },
        });
      }
    }
  }
  constats.push(...fins.values());
  return constats;
}

/* ---------- C52 et texte sous 12 px ---------- */

function* controlerLesCibles(variants: VariantLu[], interactif: boolean, releve: ReleveDeComposant): Generator<void, Constat[]> {
  if (!interactif) return [];
  const groupes = new Map<string, Constat>();
  for (const variant of variants) {
    yield;
    let racine: LayerLu | undefined;
    for (const layer of variant.layers) {
      yield;
      if (layer.parent === null) { racine = layer; break; }
    }
    if (!racine || lectureManquee(releve, racine.id, 'dimensions')) continue;
    const { largeur, hauteur } = racine.dimensions;
    const minimum = Math.min(largeur, hauteur);
    const seuil = minimum < CIBLE_MINIMALE_PX ? CIBLE_MINIMALE_PX : minimum < CIBLE_TACTILE_PX ? CIBLE_TACTILE_PX : null;
    if (seuil === null) continue;
    const id = `C52:${largeur}x${hauteur}:${seuil}`;
    const existant = groupes.get(id);
    if (existant) { existant.variants.push(variant.nom); existant.layers.push(racine.id); continue; }
    groupes.set(id, {
      id, code: 'C52', type: seuil === CIBLE_MINIMALE_PX ? 'corriger' : 'verifier', famille: 'contraste',
      variants: [variant.nom], layers: [racine.id], faits: { largeur, hauteur, seuil },
    });
  }
  return [...groupes.values()];
}

function* controlerLeTexteMinimal(variants: VariantLu[], releve: Pick<ReleveDeComposant, 'lecture'>): Generator<void, Constat[]> {
  const groupes = new Map<string, Constat>();
  for (const variant of variants) {
    yield;
    for (const layer of layersVisibles(variant)) {
      yield;
      if (layer.type !== 'TEXT' || lectureManquee(releve, layer.id, 'texte')) continue;
      for (const plage of layer.texte?.plages ?? []) {
        yield;
        if (plage.fin <= plage.debut || plage.fontSize >= TEXTE_MINIMAL_PX) continue;
        const id = `C49:taille:${layer.nom}:${plage.fontSize}`;
        const existant = groupes.get(id);
        if (existant) {
          if (!existant.variants.includes(variant.nom)) existant.variants.push(variant.nom);
          existant.layers.push(layer.id);
          continue;
        }
        groupes.set(id, {
          id, code: 'C49', type: 'verifier', famille: 'contraste', variants: [variant.nom], layers: [layer.id],
          faits: { calque: layer.nom, fontSize: plage.fontSize, seuil: TEXTE_MINIMAL_PX },
        });
      }
    }
  }
  return [...groupes.values()];
}
