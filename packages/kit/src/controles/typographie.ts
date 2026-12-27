/**
 * Typographie et icônes d'un composant (C64 à C67) sur le dessin Figma relevé.
 * Un style ou une liaison « attendu » est celui que tous les autres variants
 * portent pour un layer de même nom, et seulement s'ils sont au moins deux et
 * unanimes : sinon aucun constat de régularité, jamais une proposition par
 * ressemblance. Une variable que le catalogue ne permet pas de situer n'est
 * jamais jugée.
 */
import { CHAMPS_DE_TYPOGRAPHIE } from '../referentiel/architecture.js';
import { collectionDuChampDeTypographie } from '../referentiel/reference.js';
import { estUneIconeCertaine, estUneInstanceDIcone, motDIconeCertainDansLeNom, nomDIcone } from '../referentiel/layers.js';
import { formeReconnue } from '../referentiel/reconnaissance.js';
import type { CatalogueDeReference } from './catalogue.js';
import { collectionDuCatalogue, variableDuCatalogue } from './catalogue.js';
import type { Constat } from './constat.js';
import { couleursDeLaPieceSansHote, proprietaireDesTokens, type ContexteDHote } from './contexteDHote.js';
import { axesDuReleveParEtapes, estLaFamilleCouleur, roleDuToken, tokensDuComposantParEtapes, tokenVautPourLeLayer, type TokenDuComposant } from './nommage.js';
import type { LayerLu, LiaisonLue, ReleveDeComposant, VariantLu } from './releve.js';
import { identiteDuCalque, layersVisiblesDuVariant, lectureManquee, peintureVisible } from './releve.js';

/** Au moins deux autres variants, pour qu'un « autre » ne soit pas simplement l'unique voisin. */
const AUTRES_MINIMUM = 2;
/** Les rôles de token dont la couleur est celle d'une icône (C17 les admet pour son fond, ou son trait sans fill visible). */
const ROLES_DE_PREMIER_PLAN: readonly string[] = ['icon', 'foreground'];

type Source = { variant: VariantLu; layer: LayerLu };

/** Les règles lues par Architect précisent C67 ; sans règle unique, la limite du relevé reste visible. */
export function adapterLesExpositionsIcones(releve: ReleveDeComposant, constats: readonly Constat[], regles: readonly { iconName: string; policy: 'modifiable' | 'strict' }[]): Constat[] {
  if (regles.length === 0) return [...constats];
  const noms = new Set(regles.map(({ iconName }) => iconName));
  const icones = new Map<string, Source[]>();
  for (const variant of releve.variants) {
    for (const layer of layersVisiblesDuVariant(variant)) {
      if (!noms.has(nomDIcone(layer.nom))) continue;
      const liste = icones.get(layer.nom) ?? [];
      liste.push({ variant, layer });
      icones.set(layer.nom, liste);
    }
  }
  // La règle identifie aussi une icône dont le composant ne porte aucun mot d'icône dans son nom.
  const calcul = controlerLesReglesIcones(icones, releve);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  const avecLesRegles = [...constats.filter((constat) => constat.code !== 'C67' || !noms.has(nomDIcone(String(constat.faits.calque)))), ...etape.value];
  return avecLesRegles.flatMap((constat) => {
    if (constat.code !== 'C67') return [constat];
    const politiques = new Set(regles.filter((regle) => regle.iconName === nomDIcone(String(constat.faits.calque))).map((regle) => regle.policy));
    if (politiques.size !== 1) return [constat];
    if (politiques.has('strict') && constat.faits.cause !== undefined) return [];
    if (!politiques.has('modifiable') || constat.faits.cause !== 'exposition-manquante') return [constat];
    const expositions = releve.variants.flatMap((variant) => variant.layers.flatMap((layer) =>
      layer.nom === constat.faits.calque && layer.instanceDe?.pilotee === null && layer.instanceDe.exposee === false && layer.instanceDe.declareUnEchange === true
        ? [{ layer: layer.id, parent: layer.parent, variant: variant.id, maitre: layer.instanceDe.cle, nom: layer.nom }] : []));
    if (expositions.length === 0 || !constat.layers.every((id) => expositions.some(({ layer }) => layer === id))) return [constat];
    const nom = String(constat.faits.calque);
    return [{ ...constat, type: 'corriger' as const, limite: undefined, correction: {
      id: constat.id, sorte: 'exposition-instance' as const, cible: { layer: expositions[0].layer, layers: expositions.map(({ layer }) => layer) },
      avant: nom, apres: { nom }, aRelire: { avant: nom, regle: 'La règle @icons déclare cette icône modifiable.', expositions },
    } }];
  });
}

export function controlerLaTypographie(releve: ReleveDeComposant, catalogue: CatalogueDeReference, hote?: ContexteDHote): Constat[] {
  const calcul = controlerLaTypographieParEtapes(releve, catalogue, hote);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

export function* controlerLaTypographieParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference, hote?: ContexteDHote): Generator<void, Constat[]> {
  const variants = releve.variants;
  const constats: Constat[] = [];
  const textes = yield* sources(variants, (l) => l.type === 'TEXT');
  const icones = yield* sources(variants, estUneIconeCertaine);
  constats.push(...(yield* controlerLesTextes(textes, releve, catalogue)));
  constats.push(...(yield* controlerLesLiaisonsDeTexte(textes, catalogue)));
  constats.push(...(yield* controlerLesIcones(icones, releve, catalogue, hote)));
  constats.push(...(yield* controlerLesReglesIcones(icones, releve)));
  return constats;
}

function* sources(variants: VariantLu[], garde: (l: LayerLu) => boolean): Generator<void, Map<string, Source[]>> {
  const parNom = new Map<string, Source[]>();
  for (const variant of variants) {
    for (const layer of layersVisiblesDuVariant(variant)) {
      yield;
      if (!garde(layer)) continue;
      const liste = parNom.get(layer.nom) ?? [];
      liste.push({ variant, layer });
      parNom.set(layer.nom, liste);
    }
  }
  return parNom;
}

/** Une même sorte de constat sur plusieurs variants devient un seul constat. */
function ajouter(groupes: Map<string, Constat>, id: string, source: Source, faits: Constat['faits'], base: Omit<Constat, 'id' | 'variants' | 'layers' | 'faits'>): void {
  const existant = groupes.get(id);
  if (existant) {
    // Les variants d'un même constat n'attendent pas tous le même token : le constat ne nomme alors aucun token attendu.
    if (existant.faits.attendu !== undefined && existant.faits.attendu !== faits.attendu) delete existant.faits.attendu;
    if (!existant.variants.includes(source.variant.nom)) existant.variants.push(source.variant.nom);
    existant.layers.push(source.layer.id);
    return;
  }
  groupes.set(id, { ...base, id, variants: [source.variant.nom], layers: [source.layer.id], faits });
}

/** Les liaisons d'un champ, sur le layer ou sur ses plages de texte. */
function liaisonsDuChamp(layer: LayerLu, champs: readonly string[]): LiaisonLue[] {
  const plages = (layer.texte?.plages ?? []).flatMap((p) => p.liaisons);
  return [...layer.liaisons, ...plages].filter((l) => champs.includes(l.champ));
}

type Lieu = { collection: string; role: string | null } | null;

/** Une liaison illisible est liée, sans lieu connu : aucun contrôle ne la juge. */
function lieuDeLaVariable(catalogue: CatalogueDeReference, liaison: LiaisonLue): Lieu {
  if (liaison.illisible) return null;
  const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
  const cleDeCollection = variable === 'absente' ? liaison.variable.collection : variable.collection;
  const collection = collectionDuCatalogue(catalogue, cleDeCollection);
  if (collection === 'absente') return null;
  return { collection: collection.nom, role: collection.role };
}

/** Valeurs d'un champ sur les sources d'un groupe, comptées une fois ; chaque source retire sa propre part à la lecture. */
export type Frequences<V> = { total: number; parValeur: Map<V, number> };

/** Cède toutes les 256 sources parcourues. */
export function* frequencesDuChamp<T, V>(sources: readonly T[], lire: (s: T) => V, retenue: (s: T) => boolean = () => true): Generator<void, Frequences<V>> {
  const parValeur = new Map<V, number>();
  let total = 0;
  let parcourues = 0;
  for (const source of sources) {
    parcourues += 1;
    if (parcourues % 256 === 0) yield;
    if (!retenue(source)) continue;
    const valeur = lire(source);
    parValeur.set(valeur, (parValeur.get(valeur) ?? 0) + 1);
    total += 1;
  }
  return { total, parValeur };
}

/**
 * Les autres sources portent toutes la même valeur : elle est rendue, sinon `undefined` (`null` reste une valeur).
 * `propre` est la valeur de la source jugée, qui doit figurer dans les fréquences.
 */
export function valeurUnanimeHorsContribution<V>(frequences: Frequences<V>, propre: V): V | undefined {
  if (frequences.total - 1 < AUTRES_MINIMUM) return undefined;
  const disparait = frequences.parValeur.get(propre) === 1;
  if (frequences.parValeur.size - (disparait ? 1 : 0) !== 1) return undefined;
  for (const [valeur, nombre] of frequences.parValeur) {
    if (valeur !== propre || nombre > 1) return valeur;
  }
  return undefined;
}

/** Toutes les sources comptées portent la même valeur, et elles sont au moins `AUTRES_MINIMUM`. */
function valeurUnanime<V>(frequences: Frequences<V>): V | undefined {
  if (frequences.total < AUTRES_MINIMUM || frequences.parValeur.size !== 1) return undefined;
  return frequences.parValeur.keys().next().value;
}

/* ---------- C64 ---------- */

const styleDuTexte = (s: Source): string | null => s.layer.texte?.style ?? null;

/**
 * Où un texte se compare : parmi les textes de même nom qui ont la même valeur de l'axe de taille (Q-F6-2, sans axe de taille, tous
 * ensemble), et à la même identité dans son variant (D16, N-44) : même chemin, même rang à chaque niveau parmi les homonymes de même parent, masqués
 * ou non. Deux layers homonymes d'un variant, ou de deux parents, ne mêlent donc pas leurs styles.
 */
function groupesDeComparaison(liste: readonly Source[], axeDeTaille: string | undefined): { cles: Map<Source, string>; groupes: Map<string, Source[]> } {
  const cles = new Map<Source, string>();
  const groupes = new Map<string, Source[]>();
  for (const source of liste) {
    const cle = `${axeDeTaille === undefined ? '' : source.variant.valeurs[axeDeTaille] ?? ''}|${identiteDuCalque(source.variant, source.layer).cle}`;
    cles.set(source, cle);
    const groupe = groupes.get(cle) ?? [];
    groupe.push(source);
    groupes.set(cle, groupe);
  }
  return { cles, groupes };
}

function* controlerLesTextes(textes: Map<string, Source[]>, releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  const groupes = new Map<string, Constat>();
  const base = { code: 'C64', type: 'verifier', famille: 'typographie' } as const;
  const information = { code: 'C64', type: 'info', famille: 'typographie' } as const;
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  // Un texte à styles mixtes ou sans style n'a pas de style à comparer : il ne pèse pas sur les fréquences. Le second reçoit son propre constat.
  const jugeable = (s: Source): boolean => s.layer.texte !== undefined && s.layer.texte.stylesMixtes !== true && styleDuTexte(s) !== null;
  for (const [nom, liste] of textes) {
    const comparaison = groupesDeComparaison(liste, axes.taille?.nom);
    const styles = new Map<string, Frequences<string | null>>();
    for (const [cle, groupe] of comparaison.groupes) styles.set(cle, yield* frequencesDuChamp(groupe, styleDuTexte, jugeable));
    for (const source of liste) {
      yield;
      const { layer } = source;
      if (layer.texte === undefined) continue;
      if (layer.texte.stylesMixtes === true) {
        ajouter(groupes, `C64:${nom}:styles-mixtes`, source, { calque: nom, motif: 'styles-mixtes' }, information);
        continue;
      }
      const typographie = liaisonsDuChamp(layer, CHAMPS_DE_TYPOGRAPHIE).some((l) => l.illisible || lieuDeLaVariable(catalogue, l)?.role === 'typography');
      const lu = layer.texte.style;
      if (lu === null && !typographie) {
        ajouter(groupes, `C64:${nom}:sans-style`, source, { calque: nom, motif: 'sans-style-ni-variables' }, base);
        continue;
      }
      const frequences = styles.get(comparaison.cles.get(source)!)!;
      // Un texte lié à des variables de typography, sans style, se compare à l'unanimité de ceux qui en ont un.
      const attendu = lu === null ? valeurUnanime(frequences) : valeurUnanimeHorsContribution(frequences, lu);
      if (attendu && lu !== attendu) {
        ajouter(groupes, `C64:${nom}:style:${attendu}:${lu ?? 'aucun'}`, source,
          { calque: nom, motif: 'style-different', styleAttendu: attendu, styleLu: lu ?? 'aucun' }, base);
      }
    }
  }
  return [...groupes.values()];
}

/* ---------- C65 ---------- */

/** Ce que la source porte sur un champ : liaison du calque, liaison que son style apporte (C65 ne la juge pas, D12), ou rien. */
type Liaison = 'liee' | 'style' | null;
function liaisonDuChamp(s: Source, champ: string): Liaison {
  const liaisons = liaisonsDuChamp(s.layer, [champ]);
  if (liaisons.length === 0) return null;
  return liaisons.every((l) => l.provenance === 'style') ? 'style' : 'liee';
}

/**
 * Les huit champs de `CHAMPS_DE_TYPOGRAPHIE` se jugent comme la taille et la graisse (Q-F6-7). Un texte se compare aux textes de même
 * identité dans leur variant (D16, comme C64) : un `Label` sous `Header` et un `Label` sous `Footer` ne mêlent pas leurs liaisons.
 * L'identité porte le rang parmi les homonymes, donc chaque variant ne compte qu'une fois par groupe : une majorité se compte en variants.
 */
function* controlerLesLiaisonsDeTexte(textes: Map<string, Source[]>, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  const groupes = new Map<string, Constat>();
  for (const [nom, toutes] of textes) {
    const parIdentite = new Map<string, Source[]>();
    for (const source of toutes) {
      const cle = identiteDuCalque(source.variant, source.layer).cle;
      const groupe = parIdentite.get(cle) ?? [];
      groupe.push(source);
      parIdentite.set(cle, groupe);
    }
    for (const liste of parIdentite.values()) yield* controlerLesLiaisonsDuGroupe(nom, liste, catalogue, groupes);
  }
  return [...groupes.values()];
}

function* controlerLesLiaisonsDuGroupe(nom: string, liste: readonly Source[], catalogue: CatalogueDeReference, groupes: Map<string, Constat>): Generator<void, void> {
  const base = { code: 'C65', type: 'verifier', famille: 'typographie' } as const;
  const lues = new Map<string, Liaison[]>();
  const liees = new Map<string, Frequences<'liee' | null>>();
  for (const champ of CHAMPS_DE_TYPOGRAPHIE) {
    const duChamp = liste.map((s) => liaisonDuChamp(s, champ));
    lues.set(champ, duChamp);
    const rang = new Map(liste.map((s, i) => [s, i]));
    // Un texte dont la liaison vient du style ne compte ni comme lié ni comme délié.
    liees.set(champ, yield* frequencesDuChamp(liste, (s) => (duChamp[rang.get(s)!] === null ? null : 'liee'), (s) => duChamp[rang.get(s)!] !== 'style'));
  }
  for (const [indice, source] of liste.entries()) {
    yield;
    for (const champ of CHAMPS_DE_TYPOGRAPHIE) {
      const propre = lues.get(champ)![indice];
      const attendue = collectionDuChampDeTypographie(champ);
      for (const liaison of liaisonsDuChamp(source.layer, [champ])) {
        if (liaison.provenance === 'style') continue;
        const lieu = lieuDeLaVariable(catalogue, liaison);
        if (lieu === null || lieu.role === null || lieu.role === attendue) continue;
        ajouter(groupes, `C65:${nom}:${champ}:mauvaise-collection:${liaison.variable.nom}`, source,
          { calque: nom, champ, motif: 'mauvaise-collection', variable: liaison.variable.nom, collection: lieu.collection, collectionAttendue: attendue }, base);
      }
      if (propre !== null) continue;
      const parVariant = valeurUnanimeHorsContribution(liees.get(champ)!, null);
      if (parVariant === 'liee') {
        ajouter(groupes, `C65:${nom}:${champ}:sans-liaison`, source, { calque: nom, champ, motif: 'sans-liaison-comme-les-autres' }, base);
      }
    }
  }
}

/* ---------- C66 ---------- */

/**
 * L'icône est une instance d'`Icon` et son remplissage suit un token de premier plan du composant. Sa taille ne se juge pas : la
 * propriété `Size` de l'instance ne se compare pas à celle du variant (P41, décision 6). Dans le composant d'icône lui-même
 * (`motDIconeCertainDansLeNom` du jeu : `Icon`, pas `IconButton`), le glyphe est le dessin et ne peut pas être une instance d'Icon.
 * La couleur se juge dans `couleurDeLIcone`, que le contexte d'hôte garde.
 */
function* controlerLesIcones(icones: Map<string, Source[]>, releve: ReleveDeComposant, catalogue: CatalogueDeReference, hote?: ContexteDHote): Generator<void, Constat[]> {
  const groupes = new Map<string, Constat>();
  const base = { code: 'C66', type: 'verifier', famille: 'typographie' } as const;
  if (icones.size === 0) return [];
  const couleur = yield* lecteurDeLaCouleurDesIcones(releve, catalogue, groupes, hote);
  const composantDIcone = motDIconeCertainDansLeNom(releve.jeu.nom);
  for (const [nom, liste] of icones) {
    for (const source of liste) {
      yield;
      const { layer } = source;
      if (!composantDIcone && !estUneInstanceDIcone(layer)) {
        const composant = layer.instanceDe?.nom;
        ajouter(groupes, `C66:${nom}:${composant === undefined ? 'pas-une-instance' : `autre-composant:${composant}`}`, source,
          { calque: nom, motif: composant === undefined ? 'pas-une-instance' : 'autre-composant', ...(composant === undefined ? {} : { composant }) }, base);
      }
      couleur?.(source, nom);
    }
  }
  return [...groupes.values()];
}

/**
 * C66 `couleur-sans-variable` et `couleur-hors-premier-plan` : la branche couleur de `controlerLesIcones`. Une pièce interne sans hôte
 * établi n'a pas de tokens de premier plan à comparer : la garde rend `null` avant de charger axes et tokens, et seuls `pas-une-instance`
 * et `autre-composant` se jugent (P41, lot 2.2). Le propriétaire des tokens est l'hôte du contexte pour une pièce.
 */
function* lecteurDeLaCouleurDesIcones(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference, groupes: Map<string, Constat>, hote?: ContexteDHote,
): Generator<void, ((source: Source, nom: string) => void) | null> {
  if (couleursDeLaPieceSansHote(releve, hote)) return null;
  const base = { code: 'C66', type: 'verifier', famille: 'typographie' } as const;
  const proprietaire = proprietaireDesTokens(releve, hote);
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  const tokens = yield* tokensDuComposantParEtapes(proprietaire === releve.jeu.nom ? releve : { ...releve, jeu: { ...releve.jeu, nom: proprietaire } }, catalogue);
  const parCle = new Map(tokens.map((token) => [token.variable.cle, token]));
  const candidats = new Map<string, string>();
  /** Les tokens de premier plan qui valent pour ce layer de ce variant, par nom et séparés par une virgule. */
  const attenduPour = (source: Source): string => {
    const cle = `${source.variant.id}|${formeReconnue(source.layer.nom)}`;
    let noms = candidats.get(cle);
    if (noms === undefined) {
      noms = tokens
        .filter((token) => estUnTokenDePremierPlan(token) && tokenVautPourLeLayer(token, axes, source.variant, source.layer.nom))
        .map((token) => token.variable.nom).join(',');
      candidats.set(cle, noms);
    }
    return noms;
  };
  return (source, nom) => {
    const { layer } = source;
    // Des fills illisibles ne prouvent aucune absence de couleur ; le trait ne se juge qu'après une absence de fill visible prouvée et une lecture du trait réussie.
    if (lectureManquee(releve, layer.id, 'fills')) return;
    if (!layer.peintures.some((p) => p.champ === 'fills' && peintureVisible(p)) && lectureManquee(releve, layer.id, 'strokes')) return;
    // Sans fill visible, le trait d'une icône à tracé tient lieu de couleur (Q-F6-5).
    const champ = tientLieuDeCouleur(layer) ? 'strokes' : 'fills';
    const couleurs = layer.liaisons.filter((l) => l.champ === champ);
    const attendu = attenduPour(source);
    if (couleurs.length === 0) {
      ajouter(groupes, `C66:${nom}:couleur-sans-variable`, source, { calque: nom, motif: 'couleur-sans-variable', ...(attendu ? { attendu } : {}) }, base);
    }
    for (const liaison of couleurs) {
      if (estUnPremierPlan(catalogue, parCle, liaison) !== false) continue;
      ajouter(groupes, `C66:${nom}:couleur:${liaison.variable.nom}`, source,
        { calque: nom, motif: 'couleur-hors-premier-plan', variable: liaison.variable.nom, ...(attendu ? { attendu } : {}) }, base);
    }
  };
}

/** Un token que la grammaire ne lit pas (`Hôte/Info/Puce/Color/icon`) se juge par la famille `Color` qu'un de ses segments d'intérieur écrit et par son dernier segment. */
function estUnTokenDePremierPlan(token: TokenDuComposant): boolean {
  const { variable } = token;
  const enCouleur = token.lecture.length > 0 ? estLaFamilleCouleur(token.segments[1] ?? '') : token.valeursLibres !== undefined && token.segments.slice(1, -1).some(estLaFamilleCouleur);
  return variable.type === 'COLOR' && variable.etat === 'presente' && enCouleur && ROLES_DE_PREMIER_PLAN.includes(roleDuToken(token) ?? '');
}

/** Un layer sans fill visible dont un trait se voit : ce trait porte la couleur de l'icône. */
function tientLieuDeCouleur(layer: LayerLu): boolean {
  return !layer.peintures.some((p) => p.champ === 'fills' && peintureVisible(p)) && layer.peintures.some((p) => p.champ === 'strokes' && peintureVisible(p));
}

/**
 * Vrai si la liaison vise un token de premier plan du composant. `null` quand la variable ne se situe pas : un fichier sans rôle de
 * collection ou une variable absente du catalogue n'est jamais jugé.
 */
function estUnPremierPlan(catalogue: CatalogueDeReference, tokens: ReadonlyMap<string, TokenDuComposant>, liaison: LiaisonLue): boolean | null {
  const lieu = lieuDeLaVariable(catalogue, liaison);
  if (lieu === null || lieu.role === null) return null;
  const token = tokens.get(liaison.variable.cle);
  return token !== undefined && estUnTokenDePremierPlan(token);
}

/* ---------- C67 ---------- */

/** Le relevé ne porte pas les règles `@icons` : il ne juge que la propriété qui pilote l'icône, et dit sa limite pour le reste. */
function* controlerLesReglesIcones(icones: Map<string, Source[]>, releve: ReleveDeComposant): Generator<void, Constat[]> {
  const groupes = new Map<string, Constat>();
  const declarees = new Set(releve.proprietes.filter((p) => p.type === 'INSTANCE_SWAP').map((p) => p.nom));
  for (const [nom, liste] of icones) {
    for (const source of liste) {
      yield;
      const propriete = source.layer.instanceDe?.pilotee ?? null;
      if (propriete !== null && !declarees.has(propriete)) {
        ajouter(groupes, `C67:${nom}:propriete-absente`, source,
          { calque: nom, motif: 'propriete-absente', propriete }, { code: 'C67', type: 'verifier', famille: 'regles' });
        continue;
      }
      const { exposee, declareUnEchange } = source.layer.instanceDe ?? {};
      // Sans propriété sur l'hôte, une icône dont le composant a son propre échange se choisit depuis chaque instance de l'hôte, à condition que l'instance soit exposée.
      if (propriete === null && declareUnEchange === true && exposee === true) continue;
      const faits: Constat['faits'] = propriete !== null
        ? { calque: nom, cause: 'icones-permises-non-lues', propriete }
        : { calque: nom, cause: declareUnEchange === true && exposee === false ? 'exposition-manquante' : 'icone-non-pilotee' };
      ajouter(groupes, `C67:${nom}:limite:${String(faits.cause)}`, source, faits,
        { code: 'C67', type: 'info', famille: 'regles', limite: true });
    }
  }
  return [...groupes.values()];
}
