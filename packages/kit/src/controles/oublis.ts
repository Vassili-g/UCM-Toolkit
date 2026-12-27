/** Matrice des variants et couverture des tokens du catalogue. */
import { natureDuChamp } from '../referentiel/architecture.js';
import { formeReconnue } from '../referentiel/reconnaissance.js';
import type { CatalogueDeReference } from './catalogue.js';
import { ecrireLesNoms, type Constat, type Question } from './constat.js';
import { axesDesProprietes, axesDuReleve, axesDuReleveParEtapes, constatDuComposant, estLaFamilleTaille, estUnePieceInterne, estUneProprieteDePiece, formesARemplacerDuToken, memeValeurDAxe, motsInconnusDuToken, piecesDeLHote, proprietesDeVariantsLibres, roleDesTokensPourLesValeurs, tokensDuComposantParEtapes, type AxeDuComposant, type TokenDuComposant } from './nommage.js';
import { lectureComplete, type LiaisonLue, type ReleveDeComposant, type VariantLu, type WrapperLu } from './releve.js';
import { enListe } from './textesDesConstats.js';
import { FAIT_DE_LA_STRUCTURE_LIBRE } from './phrasesDesConstats.js';
import { estDistante, libraryDuToken } from './remplacantDAlias.js';

function* tokenDuVariant(
  token: TokenDuComposant, variant: VariantLu,
  axes: ReturnType<typeof axesDuReleve>,
): Generator<void, boolean> {
  for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, NonNullable<typeof axes[AxeDuComposant]>][]) {
    yield;
    let segment: string | undefined;
    for (const [rang, partie] of token.lecture.entries()) {
      yield;
      if (partie.role !== axe) continue;
      segment = token.segments[rang];
      break;
    }
    if (segment && !(variant.valeurs[propriete.nom] && memeValeurDAxe(axe, segment, variant.valeurs[propriete.nom]))) return false;
  }
  return true;
}

/** Un axe qu'un wrapper de dimensions porte et que l'hôte ne porte pas : les tokens qui ont un segment de ce rôle se lient dans ce wrapper. */
interface AxeDeWrapper {
  wrapper: WrapperLu;
  propriete: NonNullable<ReturnType<typeof axesDuReleve>[AxeDuComposant]>;
}

/** Le rôle d'un axe de wrapper que l'hôte porte aussi reste à l'hôte. */
function* axesDesWrappers(releve: ReleveDeComposant, axes: ReturnType<typeof axesDuReleve>): Generator<void, Map<AxeDuComposant, AxeDeWrapper[]>> {
  const portes = new Map<AxeDuComposant, AxeDeWrapper[]>();
  for (const wrapper of releve.wrappers ?? []) {
    yield;
    for (const [role, propriete] of Object.entries(axesDesProprietes(wrapper.proprietes)) as [AxeDuComposant, AxeDeWrapper['propriete']][]) {
      yield;
      if (axes[role]) continue;
      const groupe = portes.get(role) ?? [];
      groupe.push({ wrapper, propriete });
      portes.set(role, groupe);
    }
  }
  return portes;
}

/**
 * C83 : un wrapper porte un axe que l'hôte n'a pas et aucun variant de l'hôte n'en expose l'instance, donc l'axe ne se choisit pas depuis
 * l'hôte. Seul `expose === false` accuse : `'inconnu'` et l'absence de lecture ne disent rien. Les layers visés sont les instances du
 * wrapper (`instanceDe.cle` vaut la clé du jeu), une par variant de l'hôte qui la pose. En structure libre (`libre`), aucun rôle ne se lit : un axe est une
 * propriété de variant du wrapper, et l'hôte l'a quand il porte une propriété de variant de même nom (`formeReconnue`).
 */
function* constatsDesAxesNonExposes(releve: ReleveDeComposant, axes: ReturnType<typeof axesDuReleve>, constats: Constat[], libre: boolean): Generator<void, void> {
  const nomsDeLHote = new Set(releve.proprietes.filter((propriete) => propriete.type === 'VARIANT').map((propriete) => formeReconnue(propriete.nom)));
  for (const wrapper of releve.wrappers ?? []) {
    yield;
    if (wrapper.expose !== false) continue;
    const absents: string[] = [];
    if (libre) {
      for (const propriete of wrapper.proprietes) {
        yield;
        if (propriete.type === 'VARIANT' && !nomsDeLHote.has(formeReconnue(propriete.nom))) absents.push(propriete.nom);
      }
    } else {
      for (const [role, propriete] of Object.entries(axesDesProprietes(wrapper.proprietes)) as [AxeDuComposant, NonNullable<typeof axes[AxeDuComposant]>][]) {
        yield;
        if (!axes[role]) absents.push(propriete.nom);
      }
    }
    if (!absents.length) continue;
    const variants: string[] = [];
    const layers: string[] = [];
    for (const variant of releve.variants) {
      yield;
      for (const layer of variant.layers) {
        yield;
        if (layer.instanceDe?.cle !== wrapper.cle) continue;
        if (!variants.includes(variant.id)) variants.push(variant.id);
        layers.push(layer.id);
      }
    }
    constats.push(constatDuComposant('C83', 'variants', 'verifier', wrapper.id, {
      wrapper: wrapper.nom, proprietes: ecrireLesNoms(absents), nombreDeProprietes: absents.length, composant: releve.jeu.nom,
    }, variants, layers));
  }
}

/** Au-delà de ce produit de valeurs, le plugin ne cherche plus les variants absents (Q-F5-7). */
const BORNE_DE_LA_MATRICE = 4096;
/** Sous la borne, les premiers constats de variant absent ; le reste se compte dans une ligne « Et N autres » (Q-F5-7). */
const PLAFOND_DE_CONSTATS_DE_LA_MATRICE = 200;

const SEPARATEUR_DE_VALEURS = '';

interface MatriceDesVariants {
  readonly noms: string[];
  /** Les valeurs distinctes de chaque axe, dans l'ordre déclaré : une valeur répétée ne fait qu'une combinaison (N-38). */
  readonly valeurs: string[][];
  /** Le produit des valeurs distinctes. */
  readonly total: number;
}

function* matriceDeclaree(axes: ReleveDeComposant['proprietes']): Generator<void, MatriceDesVariants> {
  const noms: string[] = [];
  const valeurs: string[][] = [];
  let total = 1;
  for (const axe of axes) {
    yield;
    if (axe.type !== 'VARIANT' || !axe.valeurs?.length) continue;
    const distinctes = new Set<string>();
    const liste: string[] = [];
    for (const valeur of axe.valeurs) {
      yield;
      if (distinctes.has(valeur)) continue;
      distinctes.add(valeur);
      liste.push(valeur);
    }
    noms.push(axe.nom);
    valeurs.push(liste);
    total *= liste.length;
  }
  return { noms, valeurs, total };
}

/** Les combinaisons de la matrice, la dernière propriété variant le plus vite, chacune écrite pour chaque nom d'axe. */
function* combinaisons(matrice: MatriceDesVariants): Generator<void, Record<string, string>[]> {
  let resultat: Record<string, string>[] = [{}];
  for (const [rang, nom] of matrice.noms.entries()) {
    yield;
    const suivantes: Record<string, string>[] = [];
    for (const combinaison of resultat) {
      for (const valeur of matrice.valeurs[rang]) {
        yield;
        const suivante: Record<string, string> = {};
        for (const autre of Object.keys(combinaison)) {
          yield;
          Object.defineProperty(suivante, autre, { value: combinaison[autre], enumerable: true, writable: true, configurable: true });
        }
        Object.defineProperty(suivante, nom, { value: valeur, enumerable: true, writable: true, configurable: true });
        suivantes.push(suivante);
      }
    }
    resultat = suivantes;
  }
  return resultat;
}

/** La clé d'un jeu de valeurs sur les axes de la matrice ; `undefined` quand le variant n'écrit pas toutes les valeurs. */
function cleDeValeurs(noms: readonly string[], valeurs: Readonly<Record<string, string | undefined>>): string | undefined {
  const parties: string[] = [];
  for (const nom of noms) {
    const valeur = valeurs[nom];
    if (valeur === undefined) return undefined;
    parties.push(valeur);
  }
  return parties.join(SEPARATEUR_DE_VALEURS);
}

function* visiterLesLiaisonsDesWrappers(releve: ReleveDeComposant, visiter: (liaison: LiaisonLue) => void): Generator<void, void> {
  for (const wrapper of releve.wrappers ?? []) {
    yield;
    for (const variant of wrapper.variants) {
      yield;
      for (const liaison of variant.liaisons) {
        yield;
        visiter(liaison);
      }
    }
  }
}

/**
 * Les natures de token qu'une liaison illisible peut lier : sa variable ne s'est pas lue, donc tout token de la nature du champ peut être
 * celui qu'elle lie (E-33). Un champ de typographie se lie à `typography`, jamais à un token du composant : il ne protège aucun token.
 */
function* naturesDesLiaisonsIllisibles(releve: ReleveDeComposant): Generator<void, { couleur: boolean; autre: boolean }> {
  const natures = { couleur: false, autre: false };
  const noter = (liaison: { illisible?: true; champ: string }): void => {
    if (!liaison.illisible) return;
    const nature = natureDuChamp(liaison.champ, '');
    if (nature === 'couleur') natures.couleur = true;
    else if (nature === 'dimension') natures.autre = true;
  };
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      yield;
      for (const liaison of layer.liaisons) {
        yield;
        noter(liaison);
      }
      for (const plage of layer.texte?.plages ?? []) {
        yield;
        for (const liaison of plage.liaisons) {
          yield;
          noter(liaison);
        }
      }
    }
  }
  yield* visiterLesLiaisonsDesWrappers(releve, noter);
  return natures;
}

function* nomsDesLayers(releve: ReleveDeComposant): Generator<void, Set<string>> {
  const noms = new Set<string>();
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      yield;
      noms.add(formeReconnue(layer.nom));
    }
  }
  return noms;
}

/** Vrai pour un token de couleur dont aucun segment n'est une palette et dont un segment d'élément ne désigne aucun layer du composant. */
function estUnePaletteHorsRegistre(token: TokenDuComposant, nomsDeLayers: ReadonlySet<string>): boolean {
  if (!nomsDeLayers.size || token.lecture.some((segment) => segment.role === 'palette')) return false;
  if (!token.lecture.some((segment) => segment.role === 'famille' && segment.terme === 'color')) return false;
  return token.lecture.some((segment) => segment.role === 'element' && !nomsDeLayers.has(formeReconnue(segment.segment)));
}

/** Une valeur déclarée peut manquer sur le canvas ou appartenir à plusieurs axes. */
function* valeursDeVariantParNom(releve: ReleveDeComposant): Generator<void, Map<string, boolean | null>> {
  const valeursLues = new Map<string, Set<string>>();
  for (const variant of releve.variants) {
    for (const [nom, valeur] of Object.entries(variant.valeurs)) {
      yield;
      const lues = valeursLues.get(nom) ?? new Set<string>();
      lues.add(formeReconnue(valeur));
      valeursLues.set(nom, lues);
    }
  }
  const valeurs = new Map<string, boolean | null>();
  for (const axe of releve.proprietes) {
    if (axe.type !== 'VARIANT') continue;
    for (const valeur of new Set(axe.valeurs ?? [])) {
      yield;
      const cle = formeReconnue(valeur);
      valeurs.set(cle, valeurs.has(cle) ? null : valeursLues.get(axe.nom)?.has(cle) ?? false);
    }
  }
  return valeurs;
}

/** Ce que la lecture d'un token dit de ses variants : aucun variant ne le porte. */
interface LectureDuToken {
  readonly sansVariant: boolean;
}

/**
 * La règle « le token correspond à un variant », une seule fois : C32 `sans-variant` et C84 la lisent. Un token correspond quand un
 * variant a la valeur de chaque axe que le token écrit ; un rôle que l'hôte n'a pas se cherche dans les variants du wrapper qui le porte ;
 * une palette hors registre ne correspond à rien (N-40).
 */
function* lireLeToken(
  token: TokenDuComposant, releve: ReleveDeComposant, axes: ReturnType<typeof axesDuReleve>,
  portes: Map<AxeDuComposant, AxeDeWrapper[]>, nomsDeLayers: { valeur: Set<string> | undefined },
): Generator<void, LectureDuToken> {
  let sansVariant = true;
  for (const variant of releve.variants) {
    yield;
    if (!(yield* tokenDuVariant(token, variant, axes))) continue;
    sansVariant = false;
    break;
  }
  // Les rôles que l'hôte n'a pas, un wrapper les porte : le token ne vaut que si un variant du wrapper a ce segment.
  const rolesVus = new Set<string>();
  for (const [rang, segment] of token.lecture.entries()) {
    yield;
    const porteurs = portes.get(segment.role as AxeDuComposant);
    if (!porteurs || rolesVus.has(segment.role)) continue;
    rolesVus.add(segment.role);
    let porte = false;
    for (const { wrapper, propriete } of porteurs) {
      yield;
      for (const variant of wrapper.variants) {
        yield;
        const valeur = variant.valeurs[propriete.nom];
        if (!valeur || !memeValeurDAxe(segment.role as AxeDuComposant, token.segments[rang], valeur)) continue;
        porte = true;
        break;
      }
    }
    if (!porte) sansVariant = true;
  }
  // Un élément écrit dans une couleur désigne un layer du composant (corrections.ts) : le segment qui n'en désigne aucun, à la place d'une palette, nomme une palette hors registre (N-40).
  if (!sansVariant && axes.palette) {
    if (!nomsDeLayers.valeur) nomsDeLayers.valeur = yield* nomsDesLayers(releve);
    if (estUnePaletteHorsRegistre(token, nomsDeLayers.valeur)) sansVariant = true;
  }
  return { sansVariant };
}

/** Les codes que C84 remplace : une lecture fausse des axes les multiplie. C32 ne se tait que pour le motif `sans-variant`. */
const CODES_DE_LA_CASCADE: readonly string[] = ['C7', 'C13', 'C33'];

/**
 * D10 : un seul constat C84 quand la moitié au moins des tokens de couleur lus du composant ne correspond à aucun variant. Le rapport
 * se calcule sur `lireLeToken`, la fonction même de C32 `sans-variant`. Sans variant lu, rien ne correspond et rien ne se compare.
 * `faits.axe` et `faits.role` disent, pour un axe qui a un rôle, que ses valeurs sont écrites dans les tokens à la position d'un autre rôle.
 */
function* constatDeLaCascade(releve: ReleveDeComposant, catalogue: CatalogueDeReference, lectures: ReadonlyMap<TokenDuComposant, LectureDuToken>): Generator<void, Constat | null> {
  if (!releve.variants.length) return null;
  let total = 0;
  let sansVariant = 0;
  for (const [token, lecture] of lectures) {
    yield;
    if (!token.lecture.some((segment) => segment.role === 'famille' && segment.terme === 'color')) continue;
    total += 1;
    if (lecture.sansVariant) sansVariant += 1;
  }
  if (!total || sansVariant * 2 < total) return null;
  const faits: Record<string, string | number> = { n: sansVariant, total };
  for (const propriete of releve.proprietes) {
    yield;
    const role = roleDesTokensPourLesValeurs(releve, catalogue, propriete);
    if (!role) continue;
    faits.axe = propriete.nom;
    faits.role = role;
    break;
  }
  return constatDuComposant('C84', 'variants', 'verifier', releve.jeu.cle, faits);
}

/**
 * Le silence de D10, à l'endroit où les constats des familles se rassemblent : C84 présent, C7, C13, C33 et C32 `sans-variant` n'en sont
 * que la cascade. Les autres constats, dont C32 `inutilise` et `nom-illisible`, restent.
 */
export function sansLaCascadeDesVariants(constats: readonly Constat[]): Constat[] {
  if (!constats.some(({ code }) => code === 'C84')) return [...constats];
  return constats.filter(({ code, faits }) => !CODES_DE_LA_CASCADE.includes(code) && !(code === 'C32' && faits.motif === 'sans-variant'));
}

/**
 * C32 porte la sorte du token, pour qu'Architect groupe ses cartes sans relire le nom : `couleur: 1` pour un token `COLOR`, `taille: 1` pour un
 * `FLOAT` que la famille `Size` du composant range (deuxième segment), rien pour tout autre token (un libellé, une opacité) que `components` ne range pas.
 */
const sorteDuToken = (token: TokenDuComposant): { couleur?: 1; taille?: 1 } => {
  if (token.variable.type === 'COLOR') return { couleur: 1 };
  return token.variable.type === 'FLOAT' && estLaFamilleTaille(token.variable.nom.split('/')[1] ?? '') ? { taille: 1 } : {};
};

/**
 * Les valeurs que le mot peut désigner (P55, D5), une par candidat `Propriété = valeur` : celles des pièces que le nom d'un token cite d'abord (Q2),
 * puis celles de l'hôte, sans les propriétés dont le nom porte déjà une valeur (D4). Un mot qui écrit le nom d'une propriété recommande la valeur
 * `true` de cette propriété, que la carte coche d'avance (Q3). `cle` vaut `<propriété>\u0000<valeur>`, la propriété d'une pièce s'écrit `<jeu>/<propriété>`.
 */
function candidatsDuMot(releve: ReleveDeComposant, forme: string, porteurs: readonly TokenDuComposant[]): Question['candidats'] {
  const prises = new Set(porteurs.flatMap((token) => (token.valeursLibres ?? []).flatMap(({ proprietes }) => proprietes)));
  const nommees = piecesDeLHote(releve).filter((piece) => porteurs.some((token) => token.segments.some((segment) => formeReconnue(segment) === piece.forme)));
  const groupes = [
    ...nommees.map((piece) => ({ prefixe: `${piece.nom}/`, proprietes: piece.proprietes })),
    { prefixe: '', proprietes: proprietesDeVariantsLibres(releve) },
  ];
  const candidats: NonNullable<Question['candidats']> = [];
  for (const { prefixe, proprietes } of groupes) {
    for (const propriete of proprietes) {
      if (prises.has(propriete.nom)) continue;
      const libelle = propriete.nom.slice(prefixe.length);
      for (const valeur of propriete.valeurs) {
        const recommande = formeReconnue(libelle) === forme && formeReconnue(valeur) === 'true';
        const candidat = { nom: `${libelle} = ${valeur}`, cle: `${propriete.nom}\u0000${valeur}`, ...(recommande ? { recommande: true as const } : {}) };
        if (recommande) candidats.unshift(candidat); else candidats.push(candidat);
      }
    }
  }
  return [...candidats, { nom: 'Aucune valeur', cle: '' }];
}

/**
 * C32 `mot-inconnu` (P55, D5) : un constat par mot et par composant, avec la question de ce qu'il désigne. `faits.token` nomme le premier token qui
 * porte le mot, `faits.tokens` leur nombre. Un mot déclaré décoratif (`motsDecoratifs`) ou valeur d'une propriété (`motsDesVariants`) n'en reçoit pas.
 */
function* constatsDesMotsInconnus(releve: ReleveDeComposant, catalogue: CatalogueDeReference, tokens: readonly TokenDuComposant[]): Generator<void, Constat[]> {
  const mots = new Map<string, { mot: string; porteurs: TokenDuComposant[] }>();
  for (const token of tokens) {
    yield;
    for (const { mot } of motsInconnusDuToken(releve, catalogue, token)) {
      const forme = formeReconnue(mot);
      const groupe = mots.get(forme) ?? { mot, porteurs: [] };
      if (!groupe.porteurs.includes(token)) groupe.porteurs.push(token);
      mots.set(forme, groupe);
    }
  }
  const constats: Constat[] = [];
  for (const [forme, { mot, porteurs }] of mots) {
    yield;
    const constat = constatDuComposant('C32', 'tokens', 'verifier', `mot-inconnu:${forme}`, { motif: 'mot-inconnu', mot, token: porteurs[0].variable.nom, tokens: porteurs.length });
    constats.push({ ...constat, question: { id: constat.id, candidats: candidatsDuMot(releve, forme, porteurs) } });
  }
  return constats;
}

export function controlerOublis(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Constat[] {
  const calcul = controlerOublisParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * C85 (D22) : le constat d'une pièce interne analysée seule, rendu à la place des contrôles qui supposent un propriétaire de tokens ou
 * de règles (nommage, mapping, couches, oublis). Il se rend aussi quand un hôte est établi : seules les branches de couleur lisent le
 * contexte d'hôte (`estUnePieceInterne`). `composant` nomme la pièce.
 */
export function constatDePieceInterne(releve: Pick<ReleveDeComposant, 'jeu'>): Constat {
  return constatDuComposant('C85', 'tokens', 'info', releve.jeu.cle, { composant: releve.jeu.nom });
}

interface FaitAbsent { valeurs: (string[] | null)[]; membres: number[] }

/** Une projection complète prouve un cube absent. Les axes à une valeur ne multiplient pas les projections. */
function* regrouperAbsences(matrice: MatriceDesVariants, absentes: Record<string, string>[]): Generator<void, FaitAbsent[]> {
  let niveau: FaitAbsent[] = absentes.map((valeurs, rang) => ({ valeurs: matrice.noms.map(nom => [valeurs[nom]]), membres: [rang] }));
  const candidats = [...niveau];
  while (niveau.length) {
    const suivants = new Map<string, FaitAbsent>();
    for (let axe = 0; axe < matrice.noms.length; axe++) {
      const groupes = new Map<string, FaitAbsent[]>();
      for (const fait of niveau) {
        yield;
        if (fait.valeurs[axe] === null) continue;
        const valeurs = fait.valeurs.map((valeur, rang) => rang === axe ? null : valeur);
        const cle = JSON.stringify(valeurs);
        const groupe = groupes.get(cle) ?? [];
        groupe.push(fait);
        groupes.set(cle, groupe);
      }
      for (const [cle, groupe] of groupes) {
        yield;
        if (groupe.length !== matrice.valeurs[axe].length) continue;
        suivants.set(cle, { valeurs: groupe[0].valeurs.map((valeur, rang) => rang === axe ? null : valeur), membres: groupe.flatMap(fait => fait.membres) });
      }
    }
    niveau = [...suivants.values()];
    candidats.push(...niveau);
  }
  candidats.sort((a, b) => a.valeurs.filter(Boolean).length - b.valeurs.filter(Boolean).length || b.membres.length - a.membres.length);
  const libres = new Set(absentes.map((_, rang) => rang));
  let faits: FaitAbsent[] = [];
  for (const candidat of candidats) {
    yield;
    let disponible = true;
    for (const membre of candidat.membres) { yield; if (!libres.has(membre)) { disponible = false; break; } }
    if (!disponible) continue;
    faits.push(candidat);
    for (const membre of candidat.membres) { yield; libres.delete(membre); }
  }
  let fusion = true;
  while (fusion) {
    fusion = false;
    for (let axe = 0; axe < matrice.noms.length; axe++) {
      const groupes = new Map<string, FaitAbsent>();
      const suivants: FaitAbsent[] = [];
      for (const fait of faits) {
        yield;
        if (fait.valeurs[axe] === null) { suivants.push(fait); continue; }
        const cle = JSON.stringify(fait.valeurs.map((valeurs, rang) => rang === axe ? null : valeurs));
        const precedent = groupes.get(cle);
        if (!precedent) { groupes.set(cle, fait); suivants.push(fait); continue; }
        const valeurs = new Set([...precedent.valeurs[axe]!, ...fait.valeurs[axe]!]);
        precedent.valeurs[axe] = matrice.valeurs[axe].filter(valeur => valeurs.has(valeur));
        precedent.membres.push(...fait.membres);
        fusion = true;
      }
      faits = suivants;
    }
  }
  return faits;
}

/** Cède pendant la construction de la matrice et entre les vérifications de couverture. */
export function* controlerOublisParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  if (estUnePieceInterne(releve)) return [constatDePieceInterne(releve)];
  const constats: Constat[] = [];
  if (!lectureComplete(releve)) return constats;
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  const tokens = yield* tokensDuComposantParEtapes(releve, catalogue);
  let collection: CatalogueDeReference['collections'][number] | undefined;
  for (const entree of catalogue.collections) {
    yield;
    if (entree.role !== 'components') continue;
    collection = entree;
    break;
  }

  const declaree = yield* matriceDeclaree(releve.proprietes);
  if (declaree.total > BORNE_DE_LA_MATRICE) {
    constats.push(constatDuComposant('C31', 'variants', 'info', 'au-dela-de-la-borne', {
      genre: 'au-dela-de-la-borne', variants: releve.variants.length, combinaisons: declaree.total,
    }));
  } else if (declaree.noms.length) {
    // Un jeu de clés suffit : chaque combinaison se cherche une fois, sans parcourir les variants (N-41).
    const presentes = new Set<string>();
    for (const variant of releve.variants) {
      yield;
      const cle = cleDeValeurs(declaree.noms, variant.valeurs);
      if (cle !== undefined) presentes.add(cle);
    }
    const matrice = yield* combinaisons(declaree);
    const manquantes: Record<string, string>[] = [];
    for (const combinaison of catalogue.architecture === 'libre' ? matrice : []) {
      yield;
      if (!presentes.has(cleDeValeurs(declaree.noms, combinaison)!)) manquantes.push(combinaison);
    }
    const faitsLibres = catalogue.architecture === 'libre' ? yield* regrouperAbsences(declaree, manquantes) : null;
    if (faitsLibres) {
      for (const fait of faitsLibres.slice(0, PLAFOND_DE_CONSTATS_DE_LA_MATRICE)) {
        yield;
        const combinaison = manquantes[fait.membres[0]];
        const coordonnees = declaree.noms.map(nom => `${nom}=${combinaison[nom]}`).join(',');
        const fixes = Object.fromEntries(declaree.noms.flatMap((nom, rang) => fait.valeurs[rang] === null ? [] : [[`fixe:${nom}`, fait.valeurs[rang]!.join(' ou ')]]));
        const proprietesFixees = enListe(Object.entries(fixes).map(([nom, valeurs]) => `${nom.slice(5)} = ${valeurs}`));
        const groupe = fait.membres.length > 1;
        constats.push(constatDuComposant('C31', 'variants', 'verifier', groupe ? `groupe:${JSON.stringify(fait.valeurs)}` : coordonnees,
          { ...(groupe ? { proprietesFixees, ...fixes } : combinaison), combinaisonsAbsentes: fait.membres.length, [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 }));
      }
      if (faitsLibres.length > PLAFOND_DE_CONSTATS_DE_LA_MATRICE) constats.push(constatDuComposant('C31', 'variants', 'info', 'et-autres', { genre: 'et-autres', autres: faitsLibres.length - PLAFOND_DE_CONSTATS_DE_LA_MATRICE, [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 }));
    }
    let absentes = 0;
    for (const combinaison of faitsLibres ? [] : matrice) {
      yield;
      if (presentes.has(cleDeValeurs(declaree.noms, combinaison)!)) continue;
      absentes += 1;
      if (absentes > PLAFOND_DE_CONSTATS_DE_LA_MATRICE) continue;
      const coordonnees: string[] = [];
      for (const nom of declaree.noms) {
        yield;
        coordonnees.push(`${nom}=${combinaison[nom]}`);
      }
      constats.push(constatDuComposant('C31', 'variants', 'verifier', coordonnees.join(','), catalogue.architecture === 'libre' ? { ...combinaison, [FAIT_DE_LA_STRUCTURE_LIBRE]: 1 } : combinaison));
    }
    if (absentes > PLAFOND_DE_CONSTATS_DE_LA_MATRICE) {
      constats.push(constatDuComposant('C31', 'variants', 'info', 'et-autres', { genre: 'et-autres', autres: absentes - PLAFOND_DE_CONSTATS_DE_LA_MATRICE }));
    }
  }

  yield* constatsDesAxesNonExposes(releve, axes, constats, catalogue.architecture === 'libre');

  if (collection?.etat !== 'lue') return constats;
  const liees = new Set<string>();
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      yield;
      for (const liaison of layer.liaisons) {
        yield;
        // Une liaison illisible n'a pas de clé : elle ne lie aucun token connu (E-33).
        if (!liaison.illisible) liees.add(liaison.variable.cle);
      }
    }
  }
  yield* visiterLesLiaisonsDesWrappers(releve, (liaison) => {
    if (!liaison.illisible) liees.add(liaison.variable.cle);
  });
  const illisibles = yield* naturesDesLiaisonsIllisibles(releve);
  const portes = yield* axesDesWrappers(releve, axes);
  const nomsDeLayers = { valeur: undefined as Set<string> | undefined };
  const lectures = new Map<TokenDuComposant, LectureDuToken>();
  for (const token of tokens) {
    yield;
    if (token.lecture.length) lectures.set(token, yield* lireLeToken(token, releve, axes, portes, nomsDeLayers));
  }
  const cascade = yield* constatDeLaCascade(releve, catalogue, lectures);
  if (cascade) constats.push(cascade);
  let valeursDeVariant: Map<string, boolean | null> | undefined;
  for (const token of tokens) {
    yield;
    let lecture = lectures.get(token);
    if (!lecture && token.valeursLibres !== undefined) {
      // Un token lu librement (D1) n'est illisible que par son dernier segment : il est sans variant quand une valeur qu'il écrit n'est portée par aucun variant.
      valeursDeVariant ??= yield* valeursDeVariantParNom(releve);
      // Une valeur que le nom lit dans une pièce (`.Cellule/Selected`) ne se compare pas aux variants de l'hôte.
      lecture = { sansVariant: token.valeursLibres.some(({ rang, proprietes }) => !proprietes.every((nom) => estUneProprieteDePiece(releve, nom)) && valeursDeVariant!.get(formeReconnue(token.segments[rang])) === false) };
    }
    if (!lecture) {
      constats.push(constatDuComposant('C32', 'tokens', 'verifier', token.variable.cle, { token: token.variable.nom, motif: 'nom-illisible', ...sorteDuToken(token) }));
      continue;
    }
    const origine = estDistante(catalogue, token.variable) ? { distant: 1, ...(libraryDuToken(catalogue, token.variable) ? { library: libraryDuToken(catalogue, token.variable)! } : {}) } : {};
    for (const [rang, forme] of formesARemplacerDuToken(token).entries()) {
      yield;
      constats.push(constatDuComposant('C32', 'tokens', 'verifier', `${token.variable.cle}:forme-a-remplacer:${rang}`, {
        token: token.variable.nom, motif: 'forme-a-remplacer', ...forme, ...sorteDuToken(token),
        ...origine,
      }));
    }
    const { sansVariant } = lecture;
    const liee = liees.has(token.variable.cle);
    // Une liaison illisible de sa nature peut être celle qui lie le token : il n'est pas accusé d'être inutilisé (E-33).
    if (!sansVariant && liee) continue;
    if (!sansVariant && (illisibles.couleur || illisibles.autre) && (token.variable.type === 'COLOR' ? illisibles.couleur : illisibles.autre)) continue;
    constats.push(constatDuComposant('C32', 'tokens', 'verifier', token.variable.cle, {
      token: token.variable.nom, motif: sansVariant ? 'sans-variant' : 'inutilise', ...sorteDuToken(token),
      // Un token inutilisé d'une library se supprime dans le fichier de cette library, que la carte nomme.
      ...(!sansVariant ? origine : {}),
    }));
  }

  constats.push(...(yield* constatsDesMotsInconnus(releve, catalogue, tokens)));

  const familles = new Map<string, TokenDuComposant[]>();
  for (const token of tokens) {
    yield;
    if (!token.lecture.length) continue;
    let famille: string | undefined;
    for (const segment of token.lecture) {
      yield;
      if (segment.role !== 'famille') continue;
      famille = segment.terme;
      break;
    }
    if (!famille) continue;
    const groupe = familles.get(famille) ?? [];
    groupe.push(token);
    familles.set(famille, groupe);
  }
  for (const variant of releve.variants) {
    yield;
    for (const [famille, groupe] of familles) {
      yield;
      let couvert = false;
      for (const token of groupe) {
        yield;
        if (!(yield* tokenDuVariant(token, variant, axes))) continue;
        couvert = true;
        break;
      }
      if (couvert) continue;
      constats.push(constatDuComposant('C33', 'variants', 'verifier', `${variant.id}:${famille}`, {
        variant: variant.nom, famille,
      }, [variant.id]));
    }
  }
  return constats;
}
