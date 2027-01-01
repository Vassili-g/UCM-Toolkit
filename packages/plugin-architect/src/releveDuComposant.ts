/**
 * Le relevé complet d'un jeu de variants : tous ses variants, leurs layers,
 * peintures, liaisons, textes, valeurs sans variable et instances avec leurs propriétés de variant, tels que
 * les contrôles du kit les lisent (`ReleveDeComposant`). Rien n'est écrit
 * dans le document, et aucune variable n'est importée.
 *
 * La vue Composant lit le seul variant par défaut (`lectureDuComposant.ts`) ;
 * ce relevé en reprend le parcours : une instance sous la racine est une
 * frontière, ses calques ne sont pas des layers du variant, et les liaisons que le parent y pose
 * se rattachent au layer de l'instance, qui en est le porteur. Seuls les textes et les icônes visibles d'une instance, leurs ancêtres
 * et les frères de ces ancêtres qui peuvent peindre se lisent en plus, dans `VariantLu.dansInstances` : C49 les mesure (D31), aucun
 * autre contrôle ne les voit, et ils ne comptent pas dans le budget des layers (`lireLesCalquesDeLInstance`).
 *
 * Le budget compte les layers de variants, racine comprise, comme S3. Un
 * variant se lit en entier ou pas du tout ; le premier se lit toujours. Une
 * lecture qui échoue est comptée dans `lecture.manquees` et ne devient jamais
 * un constat : une variable liée qui ne se lit pas reste une liaison
 * (`illisible`), et une boîte illisible ne donne aucune valeur en dur de taille.
 *
 * Le wrapper de dimensions d'un variant fait partie du composant : quand le relevé en rencontre un qui est le variant
 * d'un jeu, il lit les layers de ses variants après ceux de l'hôte (`ReleveDeComposant.wrappers`). Un composant seul se
 * lit comme une pièce à un variant. Le curseur de budget est commun à l'hôte et aux pièces, sans nouvelle exemption.
 * Chaque wrapper garde son origine (`WrapperLu.distante`, lue par `remote`) : la Préparation n'écrit que dans le maître local d'un wrapper que le designer déclare propre à l'hôte.
 * Une instance dont la comparaison au maître s'arrête (plafond, maître ou peinture illisible) garde sa cause dans `LayerLu.nonLuSousInstance`, et le relevé porte
 * `lecture.emplacementsLus` : sans cette preuve, la couverture des emplacements est inconnue (`couvertureDesEmplacements`).
 *
 * Une liaison se découpe en `champ`, `indice` et `plage` : `fills[0]` donne
 * le champ `fills` et l'indice 0 ; `fills[0].gradientStops[1].color` donne
 * `fills.gradientStops[1].color` et l'indice 0. Une liaison de texte garde sa
 * plage et figure à la fois dans `layer.liaisons` et dans `texte.plages`.
 */
import { cheminDuCalquePeint, cleDeLaPiecePlacee, epaisseurSeVoit, instanceAComparerAuMaitre, layersVisiblesDuVariant, peintureVisible, type EmplacementInventorie, type LayerLu, type LiaisonLue, type NonLuSousInstance, type PeintureLue, type ReleveDeComposant, type VariantLu, type WrapperLu } from '@ucm-kit/core/controles';
import { estUneDependance, estUneIconeCertaine, estUneIconeJugee, estUnTraceDeLIcone } from '@ucm-kit/core/referentiel';
import { copierLaMiseEnPage, copierLesPeinturesParEtapes, distribueSesEnfants, lectureNative, lireLesPeinturesParEtapes, lireLesSegmentsCooperatif, lireLesSegmentsParEtapes, type ChampDeMiseEnPage, type ChampsDeMiseEnPage, type EtatDesSegments, type LecteurDeChamp, type PlageLue } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import { champDe, type ChampDeSegment, type EtatEcrit, type MaitreLu, type ModeDeCollectionLu, type PeintureLue as PeintureCopiee, type TableDesChamps } from 'ucm-plugin-socle/src/composant/analyse/faits';
import { creerMemoireDeRessources, type MemoireDeRessources } from 'ucm-plugin-socle/src/composant/analyse/ressources';
import { admettreDansLeBudget, BUDGET_DE_LAYERS_PAR_DEFAUT, creerBudgetDeLayers, parcourirLesLayers, type BudgetDeLayers, type EtapeDeLayer } from 'ucm-plugin-socle/src/composant/contract/budget';
import { espacementSansEffet } from 'ucm-plugin-socle/src/composant/contract/nodeBindings';
import { compter } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { cleDeCollectionDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';
import { AnalyseAnnulee, creerContexteCooperatif, type ContexteCooperatif, type JetonDAnnulation } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';

import { estSupprimee } from './lecture';
import { liaisonsDuNoeudCooperatives, liaisonsDuStyle, type NoeudLu, type SegmentsPartages, type StyleLu } from './consommateurs';
import { decouper, estUneDependanceDeLImbrique, LiaisonsDesMaitres, marquerLImbrique } from './imbriquesDuReleve';
import { liaisonsDesSurcharges, type PortDuComposant } from './lectureDuComposant';
import { PAIRES_PAR_RELEVE, peinturesDeLInstance, type ImbriqueDeLaPiece, type LecteurDePeintures, type PeinturesDuCalque } from './peinturesDesInstances';
import type { EspaceDuReleve } from './modele';

type LiaisonDeStyle = { propriete: string; variable: string };

export interface OptionsDuReleve {
  readonly progresser?: (fait: number, total: number) => void;
  /** Défaut : `BUDGET_DE_LAYERS_PAR_DEFAUT`. */
  readonly budgetDeLayers?: number;
  readonly jeton?: JetonDAnnulation;
  /** Le budget que l'analyse partage avec le moteur et les contrôles ; sans lui, le relevé en crée un qui cède par `port.pause`. */
  readonly cooperation?: ContexteCooperatif;
  /** L'espace du document ; le sandbox le lit dans `figma.root.documentColorProfile`. */
  readonly espaceDeCouleur?: EspaceDuReleve;
  /** La mémoire de ressources de la demande, que le moteur lit après lui ; sans elle, le relevé garde la sienne. */
  readonly ressources?: MemoireDeRessources;
  /** La mémoire de champs de la demande (`name`, `parent`, `children`, `fills`, `strokes`, `boundVariables`…), que les dépendances et le moteur lisent aussi ; sans elle, chaque lecture est directe. */
  readonly champs?: LecteurDeChamp;
  /** Vrai quand un conteneur de règles nomme le composant de ce maître sur sa page : l'instance est une dépendance. Sans lui, aucune instance n'en est une. */
  readonly reglesTrouvees?: (maitre: NoeudLu) => boolean;
  /** Charge la page du maître avant ses enfants et le classement de son composant. Une fois par maître. */
  readonly preparerLeMaitre?: (maitre: NoeudLu) => Promise<void>;
  /**
   * Les lignes (`cleDeLaPiecePlacee`) que le designer a répondues « Couleur de {composant} », en structure libre seulement (P46, 5.15-F2b) :
   * une instance dont la ligne y figure, même simple détail, se compare à son maître comme une dépendance. Sans lui, rien de plus ne se lit.
   */
  readonly piecesADeclarer?: ReadonlySet<string>;
}

export type IssueDuReleve =
  | { readonly statut: 'lu'; readonly releve: ReleveDeComposant }
  | { readonly statut: 'annule' }
  | { readonly statut: 'sans-sujet' };

type Manquee = ReleveDeComposant['lecture']['manquees'][number];
type Brut = Record<string, unknown>;
type Etape = EtapeDeLayer<NoeudLu>;

const estUnNombre = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);
const estUnObjet = (valeur: unknown): valeur is Brut => typeof valeur === 'object' && valeur !== null;
const messageDErreur = (erreur: unknown): string => (erreur instanceof Error ? erreur.message : String(erreur));
const champLu = (noeud: NoeudLu, champ: string, lire: LecteurDeChamp = lectureNative): unknown => {
  compter('proprietesDuReleve');
  return lire(noeud, champ);
};

const estUnVariant = (noeud: NoeudLu, lire: LecteurDeChamp = lectureNative): boolean => noeud.type === 'COMPONENT' && lire<NoeudLu | null>(noeud, 'parent')?.type === 'COMPONENT_SET';

/**
 * Les layers d'un variant, racine d'abord ; une instance sous la racine n'est pas descendue. C'est `parcourirLesLayers` du budget, la
 * fonction que le moteur emploie pour compter : le relevé et le moteur coupent au même variant (Q-F89-19).
 */
async function parcourir(racine: NoeudLu, cooperation: ContexteCooperatif, lire: LecteurDeChamp): Promise<Etape[]> {
  const etapes: Etape[] = [];
  const parcours = parcourirLesLayers<NoeudLu>(racine, (noeud) => lire<readonly NoeudLu[] | undefined>(noeud, 'children'), (noeud) => noeud.type === 'INSTANCE');
  for (let etape = parcours.next(); !etape.done; etape = parcours.next()) {
    await cooperation.cederSiBesoin();
    etapes.push(etape.value);
  }
  return etapes;
}

/**
 * Les peintures d'un champ copié. Un champ que le nœud n'expose pas n'a aucune peinture ; une valeur mixte ou une lecture
 * refusée est une manquée : le relevé ne dit pas quelles peintures le layer porte.
 */
async function peinturesDe(champ: 'fills' | 'strokes', copie: EtatEcrit<readonly PeintureCopiee[]>, layer: string, manquees: Manquee[], cooperation: ContexteCooperatif): Promise<PeintureLue[]> {
  if (copie.etat === 'refuse' && copie.raison === 'absent') return [];
  if (copie.etat !== 'acquis') {
    manquees.push({ layer, champ, motif: 'peintures mixtes ou illisibles' });
    return [];
  }
  const peintures: PeintureLue[] = [];
  for (const [indice, peinture] of copie.valeur.entries()) {
    await cooperation.cederSiBesoin();
    const lue: PeintureLue = {
      champ,
      indice,
      type: peinture.type,
      visible: peintureVisible(peinture),
      opacite: estUnNombre(peinture.opacity) ? peinture.opacity : 1,
      blendMode: peinture.blendMode ?? 'NORMAL',
    };
    if (peinture.color) lue.couleur = { r: peinture.color.r, g: peinture.color.g, b: peinture.color.b, a: estUnNombre(peinture.color.a) ? peinture.color.a : 1 };
    peintures.push(lue);
  }
  return peintures;
}

/** Copie des champs de mise en page, une lecture chacun, comptée comme les autres propriétés du relevé. */
const miseEnPage = <K extends ChampDeMiseEnPage>(noeud: NoeudLu, champs: readonly K[], lire?: LecteurDeChamp) => copierLaMiseEnPage(noeud, champs, () => compter('proprietesDuReleve'), lire);

/**
 * Le nombre fini d'un champ copié ; `undefined` sinon. Un champ mixte ou absent n'est pas une valeur en dur. Une
 * lecture qui a levé est consignée dans `manquees` et ne devient jamais un constat.
 */
function nombreDe<K extends ChampDeMiseEnPage>(table: TableDesChamps<Pick<ChampsDeMiseEnPage, K>>, champ: K, layer: string, manquees: Manquee[]): number | undefined {
  const etat = champDe(table, champ);
  if (etat.etat === 'acquis') return estUnNombre(etat.valeur) ? etat.valeur : undefined;
  if (etat.etat === 'refuse' && etat.raison === 'leve') manquees.push({ layer, champ, motif: etat.message ?? 'lecture refusée' });
  return undefined;
}

const CHAMPS_NUMERIQUES = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing'] as const;
const COTES_DU_CONTOUR = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] as const;
const RAYONS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const;

/** Le rayon commun du layer, ou ses quatre rayons quand il n'a pas de rayon commun ; chacun `undefined` quand il ne se lit pas. */
/** `echange` : le composant déclare une propriété INSTANCE_SWAP. `textes` : le texte par défaut de chaque propriété TEXT. */
interface DeclarationsDuMaitre { readonly echange: boolean; readonly textes: ReadonlyMap<string, string> }

interface RayonsLus { readonly commun: number | undefined; readonly coins: readonly (number | undefined)[] }

function lireLesRayons(noeud: NoeudLu, manquees: Manquee[]): RayonsLus {
  const commun = nombreDe(miseEnPage(noeud, ['cornerRadius']), 'cornerRadius', noeud.id, manquees);
  if (commun !== undefined) return { commun, coins: [] };
  const coins = miseEnPage(noeud, RAYONS);
  return { commun, coins: RAYONS.map((coin) => nombreDe(coins, coin, noeud.id, manquees)) };
}

/** Les quatre rayons de coin (haut gauche, haut droit, bas droit, bas gauche) quand le relevé les lit tous ; sinon aucun. */
function rayonsDuLayer({ commun, coins }: RayonsLus): LayerLu['rayons'] {
  if (commun !== undefined) return [commun, commun, commun, commun];
  const [hg, hd, bg, bd] = coins;
  return [hg, hd, bd, bg].every((valeur) => valeur !== undefined) ? [hg!, hd!, bd!, bg!] : undefined;
}

/** Lit les rayons de coin du layer et les pose dans `layer.rayons`, ou `rayonsIllisibles` quand Figma en refuse un. */
function poserLesRayons(noeud: NoeudLu, layer: LayerLu, manquees: Manquee[]): RayonsLus {
  const dejaManquees = manquees.length;
  const rayons = lireLesRayons(noeud, manquees);
  const coins = rayonsDuLayer(rayons);
  if (coins) layer.rayons = coins;
  // Un rayon que Figma a refusé n'est pas un coin droit : le layer le dit, la preuve du fond ne le lira pas droit (D17).
  else if (manquees.length > dejaManquees) layer.rayonsIllisibles = true;
  return rayons;
}

/** Les champs numériques qu'aucune variable ne lie sur ce layer ; lit aussi ses rayons de coin, liés ou non, dans `layer.rayons`. */
async function valeursEnDur(noeud: NoeudLu, liaisons: readonly LiaisonLue[], dimensions: LayerLu['dimensions'] | null, epaisseur: number | undefined, layer: LayerLu, manquees: Manquee[], cooperation: ContexteCooperatif): Promise<LayerLu['valeursEnDur']> {
  const liees = new Set<string>();
  for (const liaison of liaisons) {
    await cooperation.cederSiBesoin();
    if (!liaison.plage && !liaison.surcharge) liees.add(liaison.champ);
  }
  const liee = (...champs: string[]): boolean => champs.some((champ) => liees.has(champ));
  const valeurs: LayerLu['valeursEnDur'] = [];
  const ajouter = (champ: string, valeur: unknown, ...aussi: string[]) => {
    if (estUnNombre(valeur) && !liee(champ, ...aussi)) valeurs.push({ champ, valeur });
  };
  const mode = champDe(miseEnPage(noeud, ['layoutMode']), 'layoutMode');
  if (mode.etat === 'acquis' && distribueSesEnfants(mode.valeur)) {
    const espacements = miseEnPage(noeud, CHAMPS_NUMERIQUES);
    for (const champ of CHAMPS_NUMERIQUES) {
      if (espacementSansEffet(noeud as unknown as SceneNode, champ)) continue;
      ajouter(champ, nombreDe(espacements, champ, noeud.id, manquees));
    }
  }
  const rayons = poserLesRayons(noeud, layer, manquees);
  if (rayons.commun !== undefined) ajouter('cornerRadius', rayons.commun, ...RAYONS);
  else for (const [rang, coin] of RAYONS.entries()) ajouter(coin, rayons.coins[rang], 'cornerRadius');
  // Figma donne une épaisseur (1 par défaut) à tout layer, même sans contour : sans contour visible, elle ne se voit pas. Le kit juge (`epaisseurSeVoit`).
  if (epaisseurSeVoit(layer)) {
    if (epaisseur !== undefined) ajouter('strokeWeight', epaisseur, ...COTES_DU_CONTOUR);
    else {
      // Des côtés différents n'ont pas d'épaisseur commune : chaque côté dessiné se juge seul.
      const cotes = miseEnPage(noeud, COTES_DU_CONTOUR);
      for (const cote of COTES_DU_CONTOUR) {
        const valeur = nombreDe(cotes, cote, noeud.id, manquees);
        if (valeur !== 0) ajouter(cote, valeur, 'strokeWeight');
      }
    }
  }
  if (dimensions) {
    if (!liee('width')) valeurs.push({ champ: 'width', valeur: dimensions.largeur });
    if (!liee('height')) valeurs.push({ champ: 'height', valeur: dimensions.hauteur });
  }
  return valeurs;
}

/** `null` quand la boîte ne se lit pas : la manquée est consignée, le layer garde des dimensions nulles. */
function dimensionsDe(noeud: NoeudLu, manquees: Manquee[]): LayerLu['dimensions'] | null {
  let motif = 'boîte illisible';
  try {
    const boite = noeud.absoluteBoundingBox;
    if (boite) return { x: boite.x, y: boite.y, largeur: boite.width, hauteur: boite.height };
    const [x, y, largeur, hauteur] = ['x', 'y', 'width', 'height'].map((champ) => champLu(noeud, champ));
    if (estUnNombre(x) && estUnNombre(y) && estUnNombre(largeur) && estUnNombre(hauteur)) return { x, y, largeur, hauteur };
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    motif = messageDErreur(erreur);
  }
  manquees.push({ layer: noeud.id, champ: 'dimensions', motif });
  return null;
}

/**
 * Garde en mémoire les variables, collections et styles déjà demandés, et la lecture en cours de chacun : une même variable
 * ne se lit jamais deux fois, même si deux demandes se croisent.
 */
class Lecteur implements LecteurDePeintures {
  private locales: Promise<ReadonlySet<string> | null> | undefined;
  private readonly issues = new Map<string, NonNullable<LiaisonLue['lecture']>>();
  private readonly demandees = new Set<string>();
  private readonly styles = new Map<string, string | null>();
  private readonly ressources: MemoireDeRessources;
  /** Les liaisons des composants principaux, que la provenance d'une liaison d'instance compare à la sienne. */
  readonly maitres: LiaisonsDesMaitres;
  /** Les jeux des wrappers de dimensions rencontrés dans les variants de l'hôte. */
  readonly jeuxDeWrappers = new Map<string, NoeudLu>();
  readonly maitresDeWrappersLus = new Set<string>();
  /** Pour chaque composant principal, s'il n'a que des tracés : une lecture par composant principal pour tout le relevé. */
  private readonly dessins = new Map<string, Promise<boolean>>();
  /** Ce que les définitions de chaque composant principal disent ; `undefined` quand la lecture a levé. Une lecture par composant principal. */
  private readonly declarations = new Map<string, DeclarationsDuMaitre | undefined>();
  private readonly liaisonsDesStyles = new Map<string, Promise<LiaisonDeStyle[] | null>>();
  /** Pour chaque composant principal de wrapper, ce que disent les `isExposedInstance` de ses instances dans les variants de l'hôte. */
  readonly expositions = new Map<string, boolean | 'inconnu'>();
  private readonly maitresPrepares = new Map<string, Promise<void>>();
  /** Vrai d'un maître dont le composant a ses règles : l'instance est alors une dépendance. Jugé une fois par maître. */
  readonly reglesTrouvees: (maitre: NoeudLu) => boolean;
  /** Les calques que la visite des instances peut encore parcourir pour tout le relevé ; vide, le relevé le consigne une seule fois. */
  calquesRestants = CALQUES_VISITES_PAR_RELEVE;
  /** Les calques que la comparaison des instances à leur maître peut encore lire pour tout le relevé (8.3). */
  pairesRestantes = PAIRES_PAR_RELEVE;

  constructor(
    private readonly port: PortDuComposant,
    readonly manquees: Manquee[],
    readonly cooperation: ContexteCooperatif,
    ressources?: MemoireDeRessources,
    /** Ce qui lit un champ de nœud : la mémoire de la demande, ou l'accès direct. */
    readonly lire: LecteurDeChamp = lectureNative,
    reglesTrouvees: (maitre: NoeudLu) => boolean = () => false,
    private readonly preparerLeMaitre?: OptionsDuReleve['preparerLeMaitre'],
    /** Les lignes répondues « Couleur de {composant} » : une instance de ces lignes se compare à son maître (5.15-F2b). */
    readonly piecesADeclarer: ReadonlySet<string> = new Set(),
  ) {
    const jugees = new Map<string, boolean>();
    this.reglesTrouvees = (maitre) => {
      let trouvees = jugees.get(maitre.id);
      if (trouvees === undefined) {
        trouvees = reglesTrouvees(maitre);
        jugees.set(maitre.id, trouvees);
      }
      return trouvees;
    };
    this.maitres = new LiaisonsDesMaitres(cooperation, lire);
    this.ressources = ressources ?? creerMemoireDeRessources({
      lectures: () => ({
        getVariableByIdAsync: (id) => this.port.variables.getVariableByIdAsync(id),
        getVariableCollectionByIdAsync: (id) => this.port.variables.getVariableCollectionByIdAsync(id),
        getStyleByIdAsync: (id) => this.port.getStyleByIdAsync(id),
      }),
      champsDeVariable: ['key', 'name', 'variableCollectionId'],
      champsDeCollection: ['name', 'modes'],
      cooperation,
      propager: (erreur) => erreur instanceof AnalyseAnnulee,
    });
  }

  /** `null` quand la collection ne se lit pas : la manquée est consignée, une seule fois par collection. */
  async collection(id: string): Promise<{ nom: string; modes: readonly ModeDeCollectionLu[] } | null> {
    const fait = await this.ressources.collection(id);
    if (fait.etat.etat === 'refuse') {
      if (fait.etat.raison === 'leve' && !this.demandees.has(`collection ${id}`)) this.manquees.push({ champ: `collection ${id}`, motif: fait.etat.message ?? '' });
      this.demandees.add(`collection ${id}`);
      return null;
    }
    this.demandees.add(`collection ${id}`);
    const { name, modes } = fait.etat.valeur;
    return { nom: name?.etat === 'acquis' ? name.valeur : '', modes: modes?.etat === 'acquis' ? modes.valeur : [] };
  }

  private async variable(id: string, layer: string, champ: string): Promise<LiaisonLue['variable'] | null> {
    const premiere = !this.demandees.has(`variable ${id}`);
    this.demandees.add(`variable ${id}`);
    const fait = await this.ressources.variable(id);
    if (fait.etat.etat === 'refuse') {
      this.issues.set(id, fait.etat.raison === 'leve' ? 'refusee' : 'introuvable');
      this.manquees.push({ layer, champ, motif: premiere && fait.etat.raison === 'leve' ? fait.etat.message ?? '' : 'variable illisible' });
      return null;
    }
    if (fait.provenance.origine === 'locale') {
      this.locales ??= this.port.variables.getLocalVariablesAsync()
        .then((variables) => new Set(variables.map((variable) => variable.id)), () => null);
      const locales = await this.locales;
      if (locales !== null && estSupprimee({ id, remote: false }, locales)) this.issues.set(id, 'supprimee');
    }
    const { key, name, variableCollectionId } = fait.etat.valeur;
    const identifiant = variableCollectionId?.etat === 'acquis' ? variableCollectionId.valeur : '';
    const collection = await this.collection(identifiant);
    const distante = fait.provenance.origine === 'distante';
    const collectionCle = distante ? cleDeCollectionDeBibliotheque(identifiant) : null;
    return {
      id,
      cle: key?.etat === 'acquis' ? key.valeur : '',
      nom: name?.etat === 'acquis' ? name.valeur : '',
      collection: collection?.nom ?? identifiant,
      distante,
      ...(collectionCle === null ? {} : { collectionCle }),
    };
  }

  async liaisons(brutes: ReadonlyArray<{ propriete: string; variable: string }>, porteur: string): Promise<LiaisonLue[]> {
    const liaisons: LiaisonLue[] = [];
    for (const { propriete, variable } of brutes) {
      await this.cooperation.cederSiBesoin();
      const lue = await this.variable(variable, porteur, propriete);
      liaisons.push(
        lue
          ? { ...decouper(propriete), porteur, variable: lue, ...(this.issues.has(variable) ? { lecture: this.issues.get(variable) } : {}) }
          : { ...decouper(propriete), porteur, illisible: true, lecture: this.issues.get(variable), variable: { id: variable, cle: '', nom: '', collection: '', distante: false } },
      );
    }
    return liaisons;
  }

  async style(id: string, layer: string): Promise<string | null> {
    if (!this.styles.has(id)) {
      const { etat } = await this.ressources.style(id);
      const nom = etat.etat === 'acquis' ? etat.valeur.name : undefined;
      const motif = etat.etat === 'refuse' ? etat : nom?.etat === 'refuse' ? nom : null;
      if (motif?.raison === 'leve') this.manquees.push({ layer, champ: 'textStyleId', motif: motif.message ?? '' });
      this.styles.set(id, nom?.etat === 'acquis' && typeof nom.valeur === 'string' ? nom.valeur : null);
    }
    return this.styles.get(id) ?? null;
  }

  /** Le maître de l'instance, son jeu et le nœud natif ; un refus rend la phrase de la manquée `instanceDe`. */
  async maitre(instance: NoeudLu): Promise<{ maitre: MaitreLu; natif: NoeudLu } | { motif: string }> {
    const lu = await this.ressources.maitre(instance as { id: string; getMainComponentAsync?(): Promise<object | null> });
    if (lu.etat === 'refuse') return { motif: lu.raison === 'leve' ? lu.message ?? '' : 'composant source introuvable' };
    const maitre = lu.natif as NoeudLu;
    let preparation = this.maitresPrepares.get(maitre.id);
    if (!preparation) {
      preparation = this.preparerLeMaitre?.(maitre) ?? Promise.resolve();
      this.maitresPrepares.set(maitre.id, preparation);
    }
    await preparation;
    this.cooperation.verifier();
    const fait = await this.ressources.faitDuMaitre(instance.id, lu.natif);
    if (fait.etat.etat === 'acquis') return { maitre: fait.etat.valeur, natif: lu.natif as NoeudLu };
    return { motif: fait.etat.etat === 'refuse' && fait.etat.raison === 'leve' ? fait.etat.message ?? '' : 'composant source introuvable' };
  }

  /** Les enfants d'un calque que la comparaison des instances descend ; un type sans enfants n'est pas lu. */
  enfants(noeud: NoeudLu, manquees: Manquee[]): readonly NoeudLu[] {
    if (!TYPES_A_ENFANTS.has(noeud.type)) return [];
    try {
      compter('proprietesDuReleve');
      return this.lire<readonly NoeudLu[] | undefined>(noeud, 'children') ?? [];
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: 'children', motif: messageDErreur(erreur) });
      return [];
    }
  }

  /**
   * Les remplissages et contours d'un calque avec la variable de chaque peinture. Une peinture mixte ou illisible, ou des liaisons
   * qui ne se lisent pas, rendent `null` : le calque est inconnu, jamais « sans peinture ».
   */
  async peinturesDuCalque(noeud: NoeudLu, manquees: Manquee[]): Promise<PeinturesDuCalque | null> {
    const compterLaLecture = () => compter('proprietesDuReleve');
    const locales: Manquee[] = [];
    const copies = {
      fills: await lireLesPeinturesParEtapes(noeud, 'fills', this.cooperation, compterLaLecture, this.lire),
      strokes: await lireLesPeinturesParEtapes(noeud, 'strokes', this.cooperation, compterLaLecture, this.lire),
    };
    const peintures = { fills: await peinturesDe('fills', copies.fills, noeud.id, locales, this.cooperation), strokes: await peinturesDe('strokes', copies.strokes, noeud.id, locales, this.cooperation) };
    if (locales.length > 0) {
      manquees.push(...locales);
      return null;
    }
    let liaisons: LiaisonLue[];
    try {
      liaisons = await this.liaisons((await liaisonsDuNoeudCooperatives(noeud, this.cooperation, copies, undefined, this.lire)).filter(estUneLiaisonDeCouleur), noeud.id);
      for (const [champDeStyle, prefixe] of [['fillStyleId', 'fills'], ['strokeStyleId', 'strokes']] as const) {
        await this.cooperation.cederSiBesoin();
        const style = champLu(noeud, champDeStyle, this.lire);
        if (typeof style !== 'string' || style === '') continue;
        const portees = await liaisonsDeStylePourLeCalque(this, style, noeud.id, champDeStyle, prefixe);
        if (!portees) return null;
        for (const liaison of await this.liaisons(portees, noeud.id)) {
          await this.cooperation.cederSiBesoin();
          if (!liaisons.some((lue) => lue.champ === liaison.champ && lue.indice === liaison.indice)) liaisons.push({ ...liaison, provenance: 'style' });
        }
      }
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: 'liaisons', motif: messageDErreur(erreur) });
      return null;
    }
    const avecLiaison = (champ: 'fills' | 'strokes') => peintures[champ].map((peinture) => ({ peinture, liaison: liaisons.find((liaison) => liaison.champ === champ && liaison.indice === peinture.indice) ?? null }));
    return { fills: avecLiaison('fills'), strokes: avecLiaison('strokes') };
  }

  /**
   * Vrai quand le composant de l'instance déclare une propriété INSTANCE_SWAP : le jeu du composant principal s'il en a un (Figma refuse
   * `componentPropertyDefinitions` sur un variant), sinon le composant seul. `undefined` quand la lecture lève ou ne rend pas de définitions, et la
   * manquée est consignée sur le premier layer qui la demande.
   */
  declareUnEchange(maitre: NoeudLu, layer: string, manquees: Manquee[]): boolean | undefined {
    return this.declarationsDe(maitre, layer, manquees)?.echange;
  }

  private declarationsDe(maitre: NoeudLu, layer: string, manquees: Manquee[]): DeclarationsDuMaitre | undefined {
    if (this.declarations.has(maitre.id)) return this.declarations.get(maitre.id);
    let declarees: DeclarationsDuMaitre | undefined;
    try {
      const parent = this.lire<NoeudLu | null | undefined>(maitre, 'parent');
      const definitions = champLu(parent?.type === 'COMPONENT_SET' ? parent : maitre, 'componentPropertyDefinitions', this.lire);
      if (estUnObjet(definitions)) {
        const lues = Object.entries(definitions).flatMap(([nom, definition]) => (estUnObjet(definition) ? [{ nom, type: definition.type, defaut: definition.defaultValue }] : []));
        declarees = {
          echange: lues.some(({ type }) => type === 'INSTANCE_SWAP'),
          textes: new Map(lues.flatMap(({ nom, type, defaut }) => (type === 'TEXT' && typeof defaut === 'string' ? [[nom, defaut] as const] : []))),
        };
      }
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer, champ: 'componentPropertyDefinitions', motif: messageDErreur(erreur) });
    }
    this.declarations.set(maitre.id, declarees);
    return declarees;
  }

  /**
   * Les textes que l'hôte écrit dans une instance par une propriété de texte du composant posé : la valeur diffère du défaut et un texte
   * visible la montre (C104). `componentProperties` se lit seulement quand le composant déclare une propriété de texte.
   */
  async textesPoses(instance: NoeudLu, maitre: NoeudLu, manquees: Manquee[]): Promise<{ propriete: string; valeur: string }[]> {
    const declares = this.declarationsDe(maitre, instance.id, manquees)?.textes;
    if (!declares || declares.size === 0) return [];
    try {
      const proprietes = champLu(instance, 'componentProperties', this.lire);
      if (!estUnObjet(proprietes)) return [];
      const ecrits = [...declares].flatMap(([propriete, defaut]) => {
        const posee = proprietes[propriete];
        return estUnObjet(posee) && typeof posee.value === 'string' && posee.value !== defaut ? [{ propriete, valeur: posee.value.slice(0, 200) }] : [];
      });
      if (ecrits.length === 0) return [];
      const montrees = await this.proprietesMontrees(instance);
      return ecrits.filter(({ propriete }) => montrees.has(propriete));
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: instance.id, champ: 'componentProperties', motif: messageDErreur(erreur) });
      return [];
    }
  }

  /** Les propriétés de texte qu'un texte visible de l'instance montre. Les textes d'une instance posée dedans citent les propriétés de leur propre composant. */
  private async proprietesMontrees(instance: NoeudLu): Promise<Set<string>> {
    const montrees = new Set<string>();
    const aVisiter: NoeudLu[] = [...(this.lire<readonly NoeudLu[] | undefined>(instance, 'children') ?? [])];
    while (aVisiter.length > 0) {
      await this.cooperation.cederSiBesoin();
      const noeud = aVisiter.pop() as NoeudLu;
      compter('proprietesDuReleve');
      if (this.lire(noeud, 'visible') === false || noeud.type === 'INSTANCE') continue;
      if (noeud.type === 'TEXT') {
        const references = champLu(noeud, 'componentPropertyReferences', this.lire);
        if (estUnObjet(references) && typeof references.characters === 'string') montrees.add(references.characters);
      } else aVisiter.push(...(this.lire<readonly NoeudLu[] | undefined>(noeud, 'children') ?? []));
    }
    return montrees;
  }

  /** Vrai quand chaque descendant visible du composant principal est un tracé, ou un groupe ou un cadre qui n'en contient que, avec un tracé au moins. */
  dessinDe(maitre: NoeudLu): Promise<boolean> {
    let lu = this.dessins.get(maitre.id);
    if (!lu) {
      lu = this.parcourirLeDessin(maitre);
      this.dessins.set(maitre.id, lu);
    }
    return lu;
  }

  private async parcourirLeDessin(maitre: NoeudLu): Promise<boolean> {
    let traces = 0;
    const aVisiter: NoeudLu[] = [...(this.lire<readonly NoeudLu[] | undefined>(maitre, 'children') ?? [])];
    while (aVisiter.length > 0) {
      await this.cooperation.cederSiBesoin();
      const noeud = aVisiter.pop() as NoeudLu;
      compter('proprietesDuReleve');
      if (this.lire(noeud, 'visible') === false) continue;
      if (noeud.type === 'VECTOR' || noeud.type === 'BOOLEAN_OPERATION') traces += 1;
      else if (noeud.type === 'GROUP' || noeud.type === 'FRAME') aVisiter.push(...(this.lire<readonly NoeudLu[] | undefined>(noeud, 'children') ?? []));
      else return false;
    }
    return traces > 0;
  }

  /** Les liaisons que porte un style, une lecture par style ; `null` quand le style ne se lit pas. Un refus qui lève est consigné une seule fois. */
  liaisonsDuStyle(id: string, layer: string, champ: string): Promise<LiaisonDeStyle[] | null> {
    let lu = this.liaisonsDesStyles.get(id);
    if (!lu) {
      lu = this.ressources.styleNatif(id).then((natif) => {
        if (natif.etat === 'refuse') {
          if (natif.raison === 'leve') this.manquees.push({ layer, champ, motif: natif.message ?? '' });
          return null;
        }
        return liaisonsDuStyle(natif.natif as StyleLu);
      });
      this.liaisonsDesStyles.set(id, lu);
    }
    return lu;
  }

  /** Les modes effectifs du calque. Une lecture qui lève est consignée dans `manquees` et ne rend aucun mode, plutôt que d'arrêter le relevé. */
  async modes(noeud: NoeudLu, manquees: Manquee[]): Promise<Record<string, string>> {
    let effectifs: Readonly<Record<string, string>>;
    try {
      effectifs = this.lire<Readonly<Record<string, string>> | undefined>(noeud, 'resolvedVariableModes') ?? {};
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: 'resolvedVariableModes', motif: messageDErreur(erreur) });
      return {};
    }
    return this.nommerLesModes(effectifs);
  }

  /**
   * Les modes que le calque pose lui-même (`explicitVariableModes`), par nom de collection comme `modes`. Vide, sans autre lecture, quand le
   * calque n'en pose aucun ; `undefined` quand la lecture lève (le calque suit alors le variant) et la manquée est consignée.
   */
  async modesExplicites(noeud: NoeudLu, manquees: Manquee[]): Promise<Record<string, string> | undefined> {
    let explicites: unknown;
    try {
      explicites = this.lire<unknown>(noeud, 'explicitVariableModes');
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: 'explicitVariableModes', motif: messageDErreur(erreur) });
      return undefined;
    }
    if (!estUnObjet(explicites) || Object.keys(explicites).length === 0) return {};
    return this.nommerLesModes(explicites as Readonly<Record<string, string>>);
  }

  /** Premier identifiant de collection lu sous chaque nom : un second identifiant prouve deux collections homonymes. */
  private readonly collectionParNom = new Map<string, string>();
  private readonly nomsDeCollectionPartages = new Set<string>();

  /**
   * Les modes par nom de collection. Deux collections homonymes se rangent par identifiant, et par clé publiée pour une collection de
   * library : le nom commun ne désigne aucune des deux. Un nom peut être `__proto__` : chaque entrée est une propriété propre.
   */
  private async nommerLesModes(effectifs: Readonly<Record<string, string>>): Promise<Record<string, string>> {
    const lus: Array<{ id: string; nom: string; mode: string }> = [];
    for (const idDeCollection of Object.keys(effectifs)) {
      await this.cooperation.cederSiBesoin();
      const idDeMode = effectifs[idDeCollection];
      const collection = await this.collection(idDeCollection);
      if (!collection) continue;
      let nom: string | undefined;
      for (let rang = collection.modes.length - 1; rang >= 0 && nom === undefined; rang -= 1) if (collection.modes[rang].modeId === idDeMode) nom = collection.modes[rang].name;
      const connue = this.collectionParNom.get(collection.nom);
      if (connue === undefined) this.collectionParNom.set(collection.nom, idDeCollection);
      else if (connue !== idDeCollection && !this.nomsDeCollectionPartages.has(collection.nom)) {
        this.nomsDeCollectionPartages.add(collection.nom);
        // L'homonymie se découvre parfois après le rendu de tables déjà rangées sous le nom commun : elles se reprennent par identifiant.
        for (const table of this.tablesRendues) if (table.lus.some((lu) => lu.nom === collection.nom)) this.ranger(table);
      }
      lus.push({ id: idDeCollection, nom: collection.nom, mode: nom ?? idDeMode });
    }
    const table = { modes: {} as Record<string, string>, lus };
    this.tablesRendues.push(table);
    this.ranger(table);
    return table.modes;
  }

  /** Les tables rendues, gardées pour être reprises par identifiant quand une homonymie apparaît plus tard. */
  private readonly tablesRendues: Array<{ readonly modes: Record<string, string>; readonly lus: ReadonlyArray<{ id: string; nom: string; mode: string }> }> = [];

  private ranger(table: { readonly modes: Record<string, string>; readonly lus: ReadonlyArray<{ id: string; nom: string; mode: string }> }): void {
    for (const entree of Object.keys(table.modes)) delete table.modes[entree];
    const identifiants = new Set(table.lus.map((lu) => lu.id));
    for (const { id, nom, mode } of table.lus) {
      const cle = cleDeCollectionDeBibliotheque(id);
      // Un nom qui est l'identifiant d'une autre collection de la table écraserait l'entrée de celle-ci : la collection se range alors par son identifiant.
      const nomAmbigu = this.nomsDeCollectionPartages.has(nom) || (identifiants.has(nom) && nom !== id);
      const cles = !nomAmbigu ? [nom] : cle === null ? [id] : [id, cle];
      for (const entree of cles) Object.defineProperty(table.modes, entree, { value: mode, enumerable: true, configurable: true, writable: true });
    }
  }
}

/** Les champs de segments du relevé : `fontSize`, `fontWeight`, `fills` et `textStyleId` pour les plages, `boundVariables` et `fills` pour les liaisons. */
const CHAMPS_DE_SEGMENT: readonly ChampDeSegment[] = ['fontSize', 'fontWeight', 'fills', 'boundVariables', 'textStyleId'];

/**
 * Les segments d'un calque texte, lus par un seul appel natif pour les liaisons de plage et pour les plages du texte.
 * `parEtapes` sert les liaisons, `cooperatif` les plages, qui reprennent la lecture déjà faite si les liaisons l'ont menée jusque-là.
 */
class SegmentsDuTexte {
  private lus: EtatDesSegments | undefined;

  constructor(private readonly noeud: NoeudLu) {}

  readonly parEtapes: SegmentsPartages = () => this.etapes();

  private *etapes(): Generator<undefined, EtatDesSegments> {
    if (this.lus) return this.lus;
    const lus = yield* lireLesSegmentsParEtapes(this.noeud, CHAMPS_DE_SEGMENT);
    this.lus = lus;
    return lus;
  }

  async cooperatif(cooperation: ContexteCooperatif): Promise<EtatDesSegments> {
    if (this.lus) return this.lus;
    const lus = await lireLesSegmentsCooperatif(this.noeud, CHAMPS_DE_SEGMENT, cooperation);
    this.lus = lus;
    return lus;
  }
}

async function texteDe(lecteur: Lecteur, noeud: NoeudLu, liaisons: readonly LiaisonLue[], manquees: Manquee[], partages: SegmentsDuTexte): Promise<LayerLu['texte']> {
  const lus = await partages.cooperatif(lecteur.cooperation);
  let segments: readonly PlageLue[] = [];
  if (lus.etat === 'acquis') segments = lus.valeur;
  else if (lus.raison === 'leve') manquees.push({ layer: noeud.id, champ: 'texte', motif: lus.message ?? '' });
  const identifiants = new Set<unknown>();
  const styleDuTexte = lecteur.lire(noeud, 'textStyleId');
  if (typeof styleDuTexte === 'string') identifiants.add(styleDuTexte);
  else for (const segment of segments) {
    await lecteur.cooperation.cederSiBesoin();
    identifiants.add(segment.valeurs.textStyleId);
  }
  const premier = identifiants.values().next().value;
  const unique = identifiants.size === 1 && typeof premier === 'string' && premier !== '' ? premier : null;
  if (unique) {
    try {
      const portees = await liaisonsDuStyleDuCalque(lecteur, unique, noeud.id, 'textStyleId', null);
      if (portees) for (const liaison of liaisons) if (liaison.provenance !== 'composant-principal' && !liaison.surcharge && portees.has(cleDeStyle(liaison.champ, liaison.indice, liaison.variable.id))) liaison.provenance = 'style';
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: 'textStyleId', motif: messageDErreur(erreur) });
    }
  }
  const liaisonsParPlage = new Map<string, LiaisonLue[]>();
  for (const liaison of liaisons) {
    await lecteur.cooperation.cederSiBesoin();
    if (!liaison.plage) continue;
    const cle = `${liaison.plage.debut}:${liaison.plage.fin}`;
    const groupe = liaisonsParPlage.get(cle) ?? [];
    groupe.push(liaison);
    liaisonsParPlage.set(cle, groupe);
  }
  const plages: NonNullable<LayerLu['texte']>['plages'] = [];
  for (const segment of segments) {
    await lecteur.cooperation.cederSiBesoin();
    const { fontSize, fontWeight, fills } = segment.valeurs;
    plages.push({
      debut: segment.debut,
      fin: segment.fin,
      fontSize: estUnNombre(fontSize) ? fontSize : 0,
      fontWeight: estUnNombre(fontWeight) ? fontWeight : 0,
      peintures: await peinturesDe('fills', await copierLesPeinturesParEtapes(fills, lecteur.cooperation), noeud.id, manquees, lecteur.cooperation),
      liaisons: liaisonsParPlage.get(`${segment.debut}:${segment.fin}`) ?? [],
    });
  }
  return {
    style: unique ? await lecteur.style(unique, noeud.id) : null,
    ...(identifiants.size > 1 ? { stylesMixtes: true } : {}),
    plages,
  };
}

async function instanceDe(noeud: NoeudLu, lecteur: Lecteur, manquees: Manquee[]): Promise<{ instanceDe: NonNullable<LayerLu['instanceDe']>; natif: NoeudLu } | undefined> {
  const lu = await lecteur.maitre(noeud);
  if ('motif' in lu) {
    manquees.push({ layer: noeud.id, champ: 'instanceDe', motif: lu.motif });
    return undefined;
  }
  let valeurs: Record<string, string> | undefined;
  try {
    const propres = champLu(noeud, 'variantProperties', lecteur.lire);
    if (estUnObjet(propres)) {
      valeurs = {};
      for (const nom of Object.keys(propres)) {
        await lecteur.cooperation.cederSiBesoin();
        Object.defineProperty(valeurs, nom, { value: String(propres[nom]), enumerable: true, configurable: true, writable: true });
      }
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    valeurs = undefined;
    manquees.push({ layer: noeud.id, champ: 'variantProperties', motif: messageDErreur(erreur) });
  }
  let dessin: boolean | undefined;
  try {
    dessin = await lecteur.dessinDe(lu.natif);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: noeud.id, champ: 'dessin', motif: messageDErreur(erreur) });
  }
  let exposee: boolean | undefined;
  try {
    const lue = champLu(noeud, 'isExposedInstance', lecteur.lire);
    if (typeof lue === 'boolean') exposee = lue;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: noeud.id, champ: 'isExposedInstance', motif: messageDErreur(erreur) });
  }
  const declareUnEchange = lecteur.declareUnEchange(lu.natif, noeud.id, manquees);
  try {
    const references = champLu(noeud, 'componentPropertyReferences', lecteur.lire);
    const pilotee = estUnObjet(references) && typeof references.mainComponent === 'string' ? references.mainComponent : null;
    const visibilitePar = estUnObjet(references) && typeof references.visible === 'string' ? references.visible : null;
    const publie = lu.maitre.jeu ?? lu.maitre;
    return {
      instanceDe: { cle: publie.key, nom: publie.nom, distante: lu.maitre.remote, pilotee, ...(valeurs === undefined ? {} : { valeurs }), ...(dessin === undefined ? {} : { dessin }), visibilitePar,
        ...(exposee === undefined ? {} : { exposee }), ...(declareUnEchange === undefined ? {} : { declareUnEchange }) },
      natif: lu.natif,
    };
  } catch (erreur) {
    manquees.push({ layer: noeud.id, champ: 'instanceDe', motif: messageDErreur(erreur) });
    return undefined;
  }
}

type InstancesDeSurcharge = NonNullable<NonNullable<LiaisonLue['surcharge']>['instances']>;

/** Les instances entre le layer lu et le calque que la surcharge lie, de la plus externe à la plus interne, sans l'un ni l'autre. */
async function instancesEntre(lu: NoeudLu, porteur: NoeudLu, lecteur: Lecteur, manquees: Manquee[]): Promise<InstancesDeSurcharge> {
  const chaine: InstancesDeSurcharge = [];
  let courant = lecteur.lire<NoeudLu | null>(porteur, 'parent');
  while (courant && courant.id !== lu.id) {
    await lecteur.cooperation.cederSiBesoin();
    if (courant.type === 'INSTANCE') {
      const instance = await instanceDe(courant, lecteur, manquees);
      chaine.unshift({ nom: lecteur.lire<string>(courant, 'name'), type: courant.type, ...(instance ? { instanceDe: instance.instanceDe } : {}) });
    }
    courant = lecteur.lire<NoeudLu | null>(courant, 'parent');
  }
  return chaine;
}

/**
 * Le rang de chaque calque de l'instance parmi les calques visibles qui ont le même chemin (`cheminDuCalquePeint`), dans l'ordre du dessin,
 * non liés compris : C21 range la liaison d'un tracé homonyme par cette place, la même d'une taille à l'autre. Un calque masqué, et ce qu'il
 * contient, ne décale aucun rang : le maître d'une seule taille peut en porter un de plus (T7-1). Limite : un tracé visible non lié de plus
 * dans un seul maître décale encore ses homonymes suivants. La visite s'arrête quand les
 * calques demandés ont leur rang. `null` quand l'instance dépasse `CALQUES_VISITES_PAR_INSTANCE` calques ou qu'une lecture échoue : la
 * liaison n'a alors pas de rang, et le kit compte les homonymes liés du layer.
 */
async function rangsDesHomonymes(instance: NoeudLu, demandes: ReadonlySet<string>, lecteur: Lecteur): Promise<Map<string, number> | null> {
  const rangs = new Map<string, number>();
  const vus = new Map<string, number>();
  const aVisiter: { noeud: NoeudLu; instances: readonly { nom: string }[] }[] = [];
  const empiler = (parent: NoeudLu, instances: readonly { nom: string }[]): void => {
    if (!TYPES_A_ENFANTS.has(parent.type)) return;
    const enfants = lecteur.lire<readonly NoeudLu[] | undefined>(parent, 'children') ?? [];
    compter('proprietesDuReleve');
    for (let rang = enfants.length - 1; rang >= 0; rang -= 1) aVisiter.push({ noeud: enfants[rang], instances });
  };
  try {
    empiler(instance, []);
    let visites = 0;
    while (aVisiter.length > 0 && rangs.size < demandes.size) {
      await lecteur.cooperation.cederSiBesoin();
      const { noeud, instances } = aVisiter.pop() as (typeof aVisiter)[number];
      if (visites >= CALQUES_VISITES_PAR_INSTANCE) return null;
      visites += 1;
      const nom = lecteur.lire<string>(noeud, 'name');
      compter('proprietesDuReleve');
      const chemin = cheminDuCalquePeint(instances, nom);
      const rang = vus.get(chemin) ?? 0;
      if (lecteur.lire<boolean | undefined>(noeud, 'visible') === false) {
        if (demandes.has(noeud.id)) rangs.set(noeud.id, rang);
        continue;
      }
      vus.set(chemin, rang + 1);
      if (demandes.has(noeud.id)) rangs.set(noeud.id, rang);
      empiler(noeud, noeud.type === 'INSTANCE' ? [...instances, { nom }] : instances);
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return null;
  }
  return rangs.size < demandes.size ? null : rangs;
}

/**
 * La peinture visible du calque que la surcharge lie : ses `fills` et `strokes` (type, visibilité, opacité) et son épaisseur de
 * contour. Un champ dont la lecture lève ou rend une valeur mixte est consigné dans `manquees` sur le calque peint, jamais sur l'hôte, et les
 * peintures restent absentes : non lues, elles ne disent pas que le calque ne peint rien.
 */
async function peinturesDeLaSurcharge(porteur: NoeudLu, lecteur: Lecteur, manquees: Manquee[]): Promise<{ peintures?: PeintureLue[]; strokeWeight?: number }> {
  const compterLaLecture = () => compter('proprietesDuReleve');
  const locales: Manquee[] = [];
  const peintures: PeintureLue[] = [];
  for (const champ of ['fills', 'strokes'] as const) {
    const lues = await lireLesPeinturesParEtapes(porteur, champ, lecteur.cooperation, compterLaLecture, lecteur.lire);
    peintures.push(...(await peinturesDe(champ, lues, porteur.id, locales, lecteur.cooperation)));
  }
  const strokeWeight = nombreDe(miseEnPage(porteur, ['strokeWeight'], lecteur.lire), 'strokeWeight', porteur.id, manquees);
  manquees.push(...locales);
  return { ...(locales.length === 0 ? { peintures } : {}), ...(strokeWeight !== undefined ? { strokeWeight } : {}) };
}

/** Garde, par composant principal de wrapper, ce que dit `isExposedInstance` : vrai l'emporte, puis `'inconnu'`, puis faux. */
function noterLExposition(instance: NoeudLu, maitre: NoeudLu, lecteur: Lecteur, manquees: Manquee[]): void {
  let lue: boolean | 'inconnu';
  try {
    const exposee = champLu(instance, 'isExposedInstance', lecteur.lire);
    lue = typeof exposee === 'boolean' ? exposee : 'inconnu';
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    // `instanceDe` a déjà lu ce champ sur ce calque et consigné la même manquée.
    if (!manquees.some((m) => m.layer === instance.id && m.champ === 'isExposedInstance')) manquees.push({ layer: instance.id, champ: 'isExposedInstance', motif: messageDErreur(erreur) });
    lue = 'inconnu';
  }
  const avant = lecteur.expositions.get(maitre.id);
  if (avant === true || lue === true) lecteur.expositions.set(maitre.id, true);
  else lecteur.expositions.set(maitre.id, avant === 'inconnu' || lue === 'inconnu' ? 'inconnu' : false);
}

const cleDeStyle = (champ: string, indice: number | undefined, variable: string): string => JSON.stringify([champ, indice ?? null, variable]);

/** Les liaisons du style, par champ de calque (`paints` du style devient `prefixe`, `fills` ou `strokes`) : clés de `cleDeStyle`. */
async function liaisonsDuStyleDuCalque(lecteur: Lecteur, style: string, layer: string, champDeStyle: string, prefixe: string | null): Promise<Set<string> | null> {
  const liaisons = await liaisonsDeStylePourLeCalque(lecteur, style, layer, champDeStyle, prefixe);
  if (!liaisons) return null;
  const portees = new Set<string>();
  for (const { propriete, variable } of liaisons) {
    const { champ, indice } = decouper(propriete);
    portees.add(cleDeStyle(champ, indice, variable));
  }
  return portees;
}

async function liaisonsDeStylePourLeCalque(lecteur: Lecteur, style: string, layer: string, champDeStyle: string, prefixe: string | null): Promise<LiaisonDeStyle[] | null> {
  const liaisons = await lecteur.liaisonsDuStyle(style, layer, champDeStyle);
  if (!liaisons) return null;
  const resultat: LiaisonDeStyle[] = [];
  for (const { propriete, variable } of liaisons) {
    await lecteur.cooperation.cederSiBesoin();
    if (prefixe === null) resultat.push({ propriete, variable });
    else if (propriete.startsWith('paints[') || propriete.startsWith('paints.') || propriete === 'paints') resultat.push({ propriete: `${prefixe}${propriete.slice('paints'.length)}`, variable });
  }
  return resultat;
}

async function taillesDesSurcharges(port: PortDuComposant, instance: NoeudLu, surcharges: readonly { id: string; overriddenFields: readonly string[] }[], lecteur: Lecteur, manquees: Manquee[]): Promise<NonNullable<LayerLu['taillesDInstance']>> {
  const tailles: NonNullable<LayerLu['taillesDInstance']> = [];
  const admis = new Set<string>([...CHAMPS_NUMERIQUES, ...RAYONS, ...COTES_DU_CONTOUR, 'cornerRadius', 'strokeWeight', 'width', 'height']);
  const vues = new Set<string>();
  for (const surcharge of surcharges) {
    await lecteur.cooperation.cederSiBesoin();
    if (surcharge.id === instance.id) continue;
    const champs: string[] = [];
    for (const champ of surcharge.overriddenFields) {
      await lecteur.cooperation.cederSiBesoin();
      const cle = `${surcharge.id}:${champ}`;
      if (!admis.has(champ) || vues.has(cle)) continue;
      vues.add(cle);
      champs.push(champ);
    }
    if (champs.length === 0) continue;
    try {
      const noeud = await port.getNodeByIdAsync(surcharge.id);
      if (!noeud) throw new Error('calque introuvable');
      const liees = champLu(noeud, 'boundVariables', lecteur.lire);
      const peintes = await lecteur.peinturesDuCalque(noeud, manquees);
      if (!peintes) continue;
      const calque: NonNullable<LayerLu['taillesDInstance']>[number]['calque'] = {
        id: noeud.id, nom: lecteur.lire<string>(noeud, 'name'), type: noeud.type,
        peintures: [...peintes.fills, ...peintes.strokes].map(({ peinture }) => peinture),
      };
      for (const [champ, destination] of [['effects', 'effetVisible'], ['clipsContent', 'decoupe']] as const) {
        await lecteur.cooperation.cederSiBesoin();
        try {
          const valeur = champLu(noeud, champ, lecteur.lire);
          if (champ === 'effects' && Array.isArray(valeur)) calque.effetVisible = valeur.some((effet) => effet.visible !== false);
          else if (destination === 'decoupe' && typeof valeur === 'boolean') calque.decoupe = valeur;
        } catch (erreur) {
          if (erreur instanceof AnalyseAnnulee) throw erreur;
          manquees.push({ layer: noeud.id, champ, motif: messageDErreur(erreur) });
        }
      }
      for (const champ of champs) {
        await lecteur.cooperation.cederSiBesoin();
        const autres = champ === 'cornerRadius' ? RAYONS : RAYONS.includes(champ as typeof RAYONS[number]) ? ['cornerRadius']
          : champ === 'strokeWeight' ? COTES_DU_CONTOUR : [];
        if (estUnObjet(liees) && [champ, ...autres].some((cle) => liees[cle] !== undefined)) continue;
        try {
          const valeur = champLu(noeud, champ, lecteur.lire);
          if (estUnNombre(valeur)) tailles.push({ calque, champ, valeur });
        } catch (erreur) {
          if (erreur instanceof AnalyseAnnulee) throw erreur;
          manquees.push({ layer: noeud.id, champ, motif: messageDErreur(erreur) });
        }
      }
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: surcharge.id, champ: 'taillesDInstance', motif: messageDErreur(erreur) });
    }
  }
  return tailles;
}

/**
 * Marque `provenance: 'style'` une liaison de `fills` ou de `strokes` que le style du calque porte aussi : même champ, même
 * variable. Un texte marque ses liaisons de typographie dans `texteDe`. Une liaison que le composant principal marque déjà,
 * une liaison de surcharge ou de plage ne change pas.
 */
async function marquerLesLiaisonsDeStyle(noeud: NoeudLu, layer: LayerLu, lecteur: Lecteur, manquees: Manquee[]): Promise<void> {
  for (const [champDeStyle, prefixe] of [['fillStyleId', 'fills'], ['strokeStyleId', 'strokes']] as const) {
    const candidates = layer.liaisons.filter((liaison) => !liaison.surcharge && !liaison.plage && liaison.provenance !== 'composant-principal' && (liaison.champ === prefixe || liaison.champ.startsWith(`${prefixe}.`)));
    if (candidates.length === 0) continue;
    try {
      const style = champLu(noeud, champDeStyle, lecteur.lire);
      if (typeof style !== 'string' || style === '') continue;
      const portees = await liaisonsDuStyleDuCalque(lecteur, style, noeud.id, champDeStyle, prefixe);
      if (!portees) continue;
      for (const liaison of candidates) if (portees.has(cleDeStyle(liaison.champ, liaison.indice, liaison.variable.id))) liaison.provenance = 'style';
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ: champDeStyle, motif: messageDErreur(erreur) });
    }
  }
}

/** Ce qu'un calque lu sous une instance sait de cette instance. Il ne porte aucune provenance de liaison : aucun contrôle ne la lit sous une instance. */
interface DansUneInstance {
  /** Ce que la visite a déjà lu du composant d'un calque qui est lui-même une instance. */
  readonly instanceDe?: LayerLu['instanceDe'];
}

/** Seules les liaisons de remplissage et de contour servent à la mesure d'un calque lu sous une instance. */
const estUneLiaisonDeCouleur = ({ propriete }: { propriete: string }): boolean => {
  const { champ } = decouper(propriete);
  return champ === 'fills' || champ === 'strokes';
};

/** Les formes dont la boîte est la forme peinte : seules elles portent des rayons de coin dont la preuve du fond a besoin. */
const FORMES_A_RAYONS = new Set(['RECTANGLE', 'FRAME', 'COMPONENT', 'INSTANCE']);

const REFERENCES_DE_PROPRIETE = ['characters', 'visible', 'mainComponent'] as const;

/**
 * Ce que le nommage lit du calque : les références de propriété (`references`), l'auto layout (`autoLayout`) et `autoRename` d'un texte.
 * Une lecture refusée est consignée dans `manquees` et laisse le champ absent ; un champ que Figma ne rend pas pour ce type reste absent.
 */
async function proprietesDeNommage(noeud: NoeudLu, layer: LayerLu, lecteur: Lecteur, manquees: Manquee[]): Promise<void> {
  try {
    const lues = champLu(noeud, 'componentPropertyReferences', lecteur.lire);
    if (estUnObjet(lues)) {
      const references: NonNullable<LayerLu['references']> = {};
      for (const cle of REFERENCES_DE_PROPRIETE) {
        await lecteur.cooperation.cederSiBesoin();
        const reference = lues[cle];
        if (typeof reference === 'string') references[cle] = reference;
      }
      if (Object.keys(references).length > 0) layer.references = references;
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: layer.id, champ: 'componentPropertyReferences', motif: messageDErreur(erreur) });
  }
  const mode = champDe(miseEnPage(noeud, ['layoutMode'], lecteur.lire), 'layoutMode');
  if (mode.etat === 'acquis' && typeof mode.valeur === 'string') layer.autoLayout = distribueSesEnfants(mode.valeur);
  else if (mode.etat === 'refuse' && mode.raison === 'leve') manquees.push({ layer: layer.id, champ: 'layoutMode', motif: mode.message ?? 'lecture refusée' });
}

/** `TextNode.autoRename` et le contenu du texte en entier (C104 le compare comme l'écriture, et le cite coupé à 200 caractères) : absents quand Figma ne rend pas le type attendu, consignés quand la lecture lève. */
function autoRenameDuTexte(noeud: NoeudLu, texte: NonNullable<LayerLu['texte']>, lecteur: Lecteur, manquees: Manquee[]): void {
  for (const champ of ['autoRename', 'characters'] as const) {
    try {
      const lu = champLu(noeud, champ, lecteur.lire);
      if (champ === 'autoRename' && typeof lu === 'boolean') texte.autoRename = lu;
      if (champ === 'characters' && typeof lu === 'string') texte.contenu = lu;
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: noeud.id, champ, motif: messageDErreur(erreur) });
    }
  }
}

async function lireLeLayer(port: PortDuComposant, lecteur: Lecteur, etape: Etape, manquees: Manquee[], dansInstance?: DansUneInstance): Promise<LayerLu> {
  const { noeud, parent, frontiere } = etape;
  const dimensions = dimensionsDe(noeud, manquees);
  const [id, nom, type] = [noeud.id, lecteur.lire<string>(noeud, 'name'), noeud.type];
  const visible = champLu(noeud, 'visible', lecteur.lire) !== false;
  const opacite = estUnNombre(champLu(noeud, 'opacity', lecteur.lire)) ? champLu(noeud, 'opacity', lecteur.lire) as number : 1;
  const compterLaLecture = () => compter('proprietesDuReleve');
  const fills = await lireLesPeinturesParEtapes(noeud, 'fills', lecteur.cooperation, compterLaLecture, lecteur.lire);
  const layer: LayerLu = {
    id,
    nom,
    type,
    parent,
    visible,
    opacite,
    dimensions: dimensions ?? { x: 0, y: 0, largeur: 0, hauteur: 0 },
    peintures: await peinturesDe('fills', fills, noeud.id, manquees, lecteur.cooperation),
    liaisons: [],
    valeursEnDur: [],
  };
  try {
    const mode = champLu(noeud, 'blendMode', lecteur.lire);
    layer.blendMode = typeof mode === 'string' ? mode : 'NORMAL';
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: id, champ: 'blendMode', motif: messageDErreur(erreur) });
  }
  try {
    const effets = champLu(noeud, 'effects', lecteur.lire);
    layer.flouArrierePlan = false;
    // Un champ que le nœud n'expose pas n'a aucun effet ; une valeur d'une autre forme n'est pas lue, et le kit la compte comme un effet.
    if (effets === undefined || Array.isArray(effets)) layer.effetVisible = false;
    if (Array.isArray(effets)) for (const effet of effets) {
      await lecteur.cooperation.cederSiBesoin();
      if (!estUnObjet(effet) || effet.visible === false) continue;
      layer.effetVisible = true;
      if (effet.type === 'BACKGROUND_BLUR') layer.flouArrierePlan = true;
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    delete layer.flouArrierePlan;
    delete layer.effetVisible;
    manquees.push({ layer: id, champ: 'effects', motif: messageDErreur(erreur) });
  }
  try {
    const decoupe = champLu(noeud, 'clipsContent', lecteur.lire);
    if (typeof decoupe === 'boolean') layer.decoupe = decoupe;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: id, champ: 'clipsContent', motif: messageDErreur(erreur) });
  }
  const strokes = await lireLesPeinturesParEtapes(noeud, 'strokes', lecteur.cooperation, compterLaLecture, lecteur.lire);
  for (const peinture of await peinturesDe('strokes', strokes, noeud.id, manquees, lecteur.cooperation)) {
    await lecteur.cooperation.cederSiBesoin();
    layer.peintures.push(peinture);
  }
  const epaisseur = nombreDe(miseEnPage(noeud, ['strokeWeight'], lecteur.lire), 'strokeWeight', noeud.id, manquees);
  if (epaisseur !== undefined) layer.strokeWeight = epaisseur;
  const explicites = await lecteur.modesExplicites(noeud, manquees);
  if (explicites && Object.keys(explicites).length > 0) layer.modesExplicites = explicites;
  const segments = noeud.type === 'TEXT' ? new SegmentsDuTexte(noeud) : undefined;
  try {
    const brutes = await liaisonsDuNoeudCooperatives(noeud, lecteur.cooperation, { fills, strokes }, segments?.parEtapes, lecteur.lire);
    layer.liaisons = await lecteur.liaisons(dansInstance ? brutes.filter(estUneLiaisonDeCouleur) : brutes, noeud.id);
    if (dansInstance) {
      if (dansInstance.instanceDe) layer.instanceDe = dansInstance.instanceDe;
    } else if (frontiere) {
      const surcharges = champLu(noeud, 'overrides', lecteur.lire);
      if (Array.isArray(surcharges)) {
        const champs: string[] = [];
        for (const surcharge of surcharges) {
          await lecteur.cooperation.cederSiBesoin();
          if (surcharge.id !== noeud.id) continue;
          for (const champ of surcharge.overriddenFields) {
            await lecteur.cooperation.cederSiBesoin();
            champs.push(champ);
          }
        }
        layer.champsSurcharges = champs;
        layer.taillesDInstance = await taillesDesSurcharges(port, noeud, surcharges, lecteur, manquees);
      }
      const lues: LiaisonLue[] = [];
      const chaines = new Map<string, InstancesDeSurcharge>();
      const peintesParCalque = new Map<string, { peintures?: PeintureLue[]; strokeWeight?: number }>();
      const deSurcharge = await liaisonsDesSurcharges(port, noeud, true, lecteur.cooperation);
      const demandes = new Set(deSurcharge.filter(({ porteur }) => porteur.id !== noeud.id).map(({ porteur }) => porteur.id));
      const rangs = demandes.size > 0 ? await rangsDesHomonymes(noeud, demandes, lecteur) : null;
      for (const { propriete, variable, porteur } of deSurcharge) {
        await lecteur.cooperation.cederSiBesoin();
        let surcharge = {};
        if (porteur.id !== noeud.id) {
          let instances = chaines.get(porteur.id);
          if (!instances) {
            instances = await instancesEntre(noeud, porteur, lecteur, manquees);
            chaines.set(porteur.id, instances);
          }
          let peinte = peintesParCalque.get(porteur.id);
          if (!peinte) {
            peinte = await peinturesDeLaSurcharge(porteur, lecteur, manquees);
            peintesParCalque.set(porteur.id, peinte);
          }
          surcharge = { surcharge: { id: porteur.id, nom: porteur.name, type: porteur.type, instances, ...(rangs?.has(porteur.id) ? { rang: rangs.get(porteur.id) } : {}), ...peinte } };
        }
        lues.push(...(await lecteur.liaisons([{ propriete, variable }], noeud.id)).map((liaison) => ({ ...liaison, ...surcharge })));
      }
      const cle = (liaison: LiaisonLue): string => JSON.stringify([liaison.surcharge?.id ?? null, liaison.champ, liaison.indice, liaison.variable.id]);
      const connues = new Set<string>();
      for (const liaison of layer.liaisons) {
        await lecteur.cooperation.cederSiBesoin();
        connues.add(cle(liaison));
      }
      for (const liaison of lues) {
        await lecteur.cooperation.cederSiBesoin();
        if (!connues.has(cle(liaison))) layer.liaisons.push(liaison);
      }
      const instance = await instanceDe(noeud, lecteur, manquees);
      if (instance) {
        layer.instanceDe = instance.instanceDe;
        if (layer.instanceDe.exposee === false && layer.visible) {
          const textes = await lecteur.textesPoses(noeud, instance.natif, manquees);
          if (textes.length > 0) layer.instanceDe = { ...layer.instanceDe, textesPoses: textes };
        }
        await marquerLImbrique(layer, instance.instanceDe.nom, instance.natif, lecteur, manquees);
        // Une ligne répondue « Couleur de {composant} » se lit comme une dépendance, même posée comme simple instance (5.15-F2b).
        const declaree = !instanceAComparerAuMaitre(layer.sorte) && lecteur.piecesADeclarer.has(cleDeLaPiecePlacee(layer) ?? '');
        if (instanceAComparerAuMaitre(layer.sorte) || declaree) {
          // Les instances comparées sont des dépendances ou des pièces. Sous une pièce posée, les tracés des icônes gardent aussi leur peinture inchangée : C92 les juge (P41, décision 8).
          const imbriques = !estUneDependance(layer.sorte) && !declaree ? (interieure: NoeudLu) => classerUnImbrique(interieure, lecteur) : undefined;
          // L'inventaire de Préparation couvre les pièces posées et les icônes certaines : une dépendance qui n'est pas une icône possède ses couleurs.
          // Ce que la comparaison n'a pas lu sous elle se consigne avec sa cause (P31, 3.24) : l'index ne dit jamais complet ce qu'il n'a pas lu.
          const inventaire: EmplacementInventorie[] = [];
          const nonLues: NonLuSousInstance[] = [];
          const emplacements = await peinturesDeLInstance(id, noeud, instance.natif, lecteur, manquees, {
            garderInchangees: estUneIconeCertaine(layer), ...(imbriques ? { imbriques } : {}),
            ...(imbriques || estUneIconeCertaine(layer) ? { inventaire, nonLues } : {}),
          });
          if (emplacements.length > 0) layer.peinturesDInstance = emplacements;
          if (inventaire.length > 0) layer.inventaireDInstance = inventaire;
          if (nonLues.length > 0) layer.nonLuSousInstance = nonLues;
        }
        if (lecteur.maitresDeWrappersLus.has(instance.natif.id)) noterLExposition(noeud, instance.natif, lecteur, manquees);
      } else {
        // Sans son composant, rien n'a été comparé sous l'instance : la couverture des emplacements la nomme avec sa cause.
        const manquee = manquees.find(({ layer: refuse, champ }) => refuse === noeud.id && champ === 'instanceDe');
        layer.nonLuSousInstance = [{ cause: 'maitre-illisible', calque: noeud.id, motif: manquee?.motif ?? 'composant illisible' }];
      }
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: noeud.id, champ: 'liaisons', motif: messageDErreur(erreur) });
    // La comparaison au maître s'est arrêtée : la couverture des emplacements ne se dit pas complète.
    if (!dansInstance && frontiere) layer.nonLuSousInstance = [...(layer.nonLuSousInstance ?? []), { cause: 'maitre-illisible', calque: noeud.id, motif: messageDErreur(erreur) }];
  }
  if (dansInstance) {
    if (FORMES_A_RAYONS.has(type)) poserLesRayons(noeud, layer, manquees);
  } else {
    await marquerLesLiaisonsDeStyle(noeud, layer, lecteur, manquees);
    layer.valeursEnDur = await valeursEnDur(noeud, layer.liaisons, dimensions, epaisseur, layer, manquees, lecteur.cooperation);
  }
  if (segments) layer.texte = await texteDe(lecteur, noeud, layer.liaisons, manquees, segments);
  // Un calque lu sous une instance appartient à la dépendance ou à la pièce posée : le nommage ne le juge pas au titre de l'hôte.
  if (!dansInstance) {
    await proprietesDeNommage(noeud, layer, lecteur, manquees);
    if (layer.texte) autoRenameDuTexte(noeud, layer.texte, lecteur, manquees);
  }
  return layer;
}

/**
 * Ce qu'une instance sous une pièce posée est pour C92 : une icône certaine (le critère de `estUneIconeCertaine`, sur les faits que le relevé
 * lit d'une instance), avec le nom de son composant ; une dépendance qui n'est pas une icône (`sorteDeLImbrique`, comme `marquerLImbrique`), qui
 * garde ses couleurs ; ou ni l'une ni l'autre. Le parcours des correspondances consigne déjà un maître illisible : cette lecture n'ajoute
 * aucune manquée. Une sorte qui ne se décide pas (page du maître illisible) n'est pas une frontière.
 */
async function classerUnImbrique(noeud: NoeudLu, lecteur: Lecteur): Promise<ImbriqueDeLaPiece> {
  try {
    const lue = await instanceDe(noeud, lecteur, []);
    if (lue === undefined) return null;
    if (estUneIconeCertaine({ nom: lecteur.lire<string>(noeud, 'name'), type: noeud.type, instanceDe: lue.instanceDe })) return { icone: lue.instanceDe.nom };
    return estUneDependanceDeLImbrique(lue.instanceDe.nom, lue.natif, lecteur) ? 'frontiere' : null;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return null;
  }
}

/** Au plus ce nombre de calques se visite sous une instance ; au-delà, l'instance n'est pas lue et la manquée le dit. */
const CALQUES_VISITES_PAR_INSTANCE = 500;
/** Le budget de la visite pour tout le relevé : 10 000 calques, soit cinq fois celui des layers de l'hôte. */
const CALQUES_VISITES_PAR_RELEVE = 10_000;
/** Les formes qui peuvent peindre sous un texte ou une icône : celles de la preuve du fond du kit. */
const FORMES_QUI_PEIGNENT = new Set([...FORMES_A_RAYONS, 'ELLIPSE', 'VECTOR', 'STAR', 'POLYGON', 'BOOLEAN_OPERATION', 'LINE']);

/** Les types de calque qui portent des enfants : la visite ne lit pas `children` des autres. */
const TYPES_A_ENFANTS = new Set(['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE', 'BOOLEAN_OPERATION', 'SECTION', 'SLOT']);

/** Un calque que la visite a trouvé visible sous une instance, avant sa lecture complète. */
interface Visite {
  readonly noeud: NoeudLu;
  readonly parent: string;
  /** Un texte ou une icône : ce que C49 mesure. */
  readonly cible: boolean;
  readonly instanceDe?: LayerLu['instanceDe'];
}

/**
 * Les calques que C49 mesure sous une instance du variant (D31) : ses textes visibles, ses icônes visibles (`estUneIconeJugee`, ou un
 * tracé dans une telle icône), leurs ancêtres jusqu'au layer de l'instance pour la preuve du fond, et les frères de ces ancêtres qui
 * peuvent peindre dessous (D30). Une visite d'abord, sans peinture : une instance sans texte ni icône ne coûte que ses enfants.
 * Les calques gardés se lisent ensuite comme ceux de l'hôte, sans valeurs en dur ni liaisons autres que de couleur.
 *
 * Un texte ou une icône dont une lecture est refusée reste absent, et la manquée est consignée. Un ancêtre ou un frère illisible reste
 * dans le relevé avec sa manquée : C49 ne juge pas un fond que le relevé dit ne pas avoir lu. Un ancêtre qui ne se lit pas du tout
 * emporte ses descendants.
 */
async function lireLesCalquesDeLInstance(port: PortDuComposant, lecteur: Lecteur, hote: LayerLu, noeud: NoeudLu, manquees: Manquee[]): Promise<LayerLu[]> {
  const lu = await lecteur.maitre(noeud);
  if ('motif' in lu) return [];
  const visites: Visite[] = [];
  const aVisiter: { noeud: NoeudLu; parent: string; dansIcone: boolean }[] = [];
  const empiler = (parent: NoeudLu, id: string, dansIcone: boolean): void => {
    if (!TYPES_A_ENFANTS.has(parent.type)) return;
    const enfants = lecteur.lire<readonly NoeudLu[] | undefined>(parent, 'children') ?? [];
    compter('proprietesDuReleve');
    for (let rang = enfants.length - 1; rang >= 0; rang -= 1) aVisiter.push({ noeud: enfants[rang], parent: id, dansIcone });
  };
  try {
    empiler(noeud, hote.id, estUneIconeJugee(hote));
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: hote.id, champ: 'children', motif: messageDErreur(erreur) });
    return [];
  }
  let visitees = 0;
  while (aVisiter.length > 0) {
    await lecteur.cooperation.cederSiBesoin();
    const { noeud: courant, parent, dansIcone } = aVisiter.pop() as (typeof aVisiter)[number];
    if (visitees >= CALQUES_VISITES_PAR_INSTANCE) {
      manquees.push({ layer: hote.id, champ: 'calques', motif: `l'instance dépasse ${CALQUES_VISITES_PAR_INSTANCE} calques visités` });
      return [];
    }
    if (lecteur.calquesRestants <= 0) {
      manquees.push({ layer: hote.id, champ: 'calques', motif: `le relevé a visité ${CALQUES_VISITES_PAR_RELEVE} calques sous les instances : celle-ci n'est pas lue` });
      return [];
    }
    visitees += 1;
    lecteur.calquesRestants -= 1;
    try {
      if (champLu(courant, 'visible', lecteur.lire) === false) continue;
      const nom = lecteur.lire<string>(courant, 'name');
      const instance = courant.type === 'INSTANCE' ? await instanceDe(courant, lecteur, manquees) : undefined;
      const decrit = { nom, type: courant.type, ...(instance ? { instanceDe: instance.instanceDe } : {}) };
      const icone = courant.type !== 'TEXT' && (estUneIconeJugee(decrit) || estUnTraceDeLIcone(decrit, dansIcone));
      visites.push({ noeud: courant, parent, cible: courant.type === 'TEXT' || icone, ...(instance ? { instanceDe: instance.instanceDe } : {}) });
      empiler(courant, courant.id, dansIcone || (courant.type !== 'TEXT' && estUneIconeJugee(decrit)));
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      manquees.push({ layer: courant.id, champ: 'visible', motif: messageDErreur(erreur) });
    }
  }
  const cibles = visites.filter(({ cible }) => cible);
  if (cibles.length === 0) return [];
  const parentDe = new Map(visites.map(({ noeud: n, parent }) => [n.id, parent]));
  const ancetres = new Set<string>();
  for (const { parent } of cibles) {
    for (let id = parent; id !== hote.id && !ancetres.has(id); id = parentDe.get(id) ?? hote.id) ancetres.add(id);
  }
  const porteurs = new Set([hote.id, ...ancetres]);
  // Un frère d'un ancêtre ne se lit que s'il a un remplissage qui se voit : un cadre sans fond ne fait pas de fond (D30).
  const peutPeindreDessous = (n: NoeudLu): boolean => {
    try {
      compter('proprietesDuReleve');
      const fills = lecteur.lire<unknown>(n, 'fills');
      return !Array.isArray(fills) || fills.some((p) => estUnObjet(p) && peintureVisible({ visible: p.visible !== false, opacity: estUnNombre(p.opacity) ? p.opacity : 1 }));
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      return true;
    }
  };
  const retenus = visites.filter(({ noeud: n, parent, cible }) => cible || ancetres.has(n.id) || (porteurs.has(parent) && FORMES_QUI_PEIGNENT.has(n.type) && peutPeindreDessous(n)));
  const absents = new Set<string>();
  const lus: LayerLu[] = [];
  for (const { noeud: courant, parent, cible, instanceDe: deLInstance } of retenus) {
    await lecteur.cooperation.cederSiBesoin();
    if (absents.has(parent)) { absents.add(courant.id); continue; }
    const locales: Manquee[] = [];
    let layer: LayerLu | undefined;
    try {
      layer = await lireLeLayer(port, lecteur, { noeud: courant, parent, frontiere: false }, locales, { instanceDe: deLInstance });
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      locales.push({ layer: courant.id, champ: 'calque', motif: messageDErreur(erreur) });
    }
    manquees.push(...locales);
    const feuille = cible && !ancetres.has(courant.id);
    if (layer && !(feuille && locales.length > 0)) lus.push(layer);
    else if (!feuille) absents.add(courant.id);
  }
  return lus;
}

/** Les calques lus sous les instances visibles du variant, dans l'ordre des instances. Une dépendance a son propre contrat : ses calques ne sont pas lus. */
async function lireLesCalquesSousLesInstances(port: PortDuComposant, lecteur: Lecteur, etapes: readonly Etape[], variant: VariantLu, manquees: Manquee[]): Promise<LayerLu[]> {
  if (!etapes.some(({ frontiere }) => frontiere)) return [];
  const visibles = new Set(layersVisiblesDuVariant(variant).map(({ id }) => id));
  const lus: LayerLu[] = [];
  for (const [rang, { noeud, frontiere }] of etapes.entries()) {
    const hote = variant.layers[rang];
    if (!frontiere || !hote.instanceDe || estUneDependance(hote.sorte) || !visibles.has(hote.id)) continue;
    lus.push(...await lireLesCalquesDeLInstance(port, lecteur, hote, noeud, manquees));
  }
  return lus;
}

/** Les valeurs de variant d'un composant : `variantProperties`, sinon son nom `Propriété=Valeur, …`. */
async function valeursDuVariant(variant: NoeudLu, cooperation: ContexteCooperatif, lire: LecteurDeChamp): Promise<Record<string, string>> {
  const propres = champLu(variant, 'variantProperties', lire);
  if (estUnObjet(propres)) {
    const valeurs: Record<string, string> = {};
    for (const nom of Object.keys(propres)) {
      await cooperation.cederSiBesoin();
      Object.defineProperty(valeurs, nom, { value: String(propres[nom]), enumerable: true, configurable: true, writable: true });
    }
    return valeurs;
  }
  if (!estUnVariant(variant, lire)) return {};
  const valeurs: Record<string, string> = {};
  const nom = lire<string>(variant, 'name');
  let debut = 0;
  while (debut <= nom.length) {
    await cooperation.cederSiBesoin();
    const virgule = nom.indexOf(',', debut);
    const morceau = nom.slice(debut, virgule < 0 ? nom.length : virgule);
    const coupe = morceau.indexOf('=');
    if (coupe >= 0) Object.defineProperty(valeurs, morceau.slice(0, coupe).trim(), { value: morceau.slice(coupe + 1).trim(), enumerable: true, configurable: true, writable: true });
    if (virgule < 0) break;
    debut = virgule + 1;
  }
  return valeurs;
}

const TYPES_DE_PROPRIETE = new Set(['VARIANT', 'BOOLEAN', 'TEXT', 'INSTANCE_SWAP']);

async function proprietesDe(jeu: NoeudLu, manquees: Manquee[], cooperation: ContexteCooperatif, lire: LecteurDeChamp): Promise<ReleveDeComposant['proprietes']> {
  let definitions: unknown;
  try {
    definitions = champLu(jeu, 'componentPropertyDefinitions', lire);
  } catch (erreur) {
    manquees.push({ champ: 'componentPropertyDefinitions', motif: messageDErreur(erreur) });
    return [];
  }
  if (!estUnObjet(definitions)) return [];
  const proprietes: ReleveDeComposant['proprietes'] = [];
  for (const nom of Object.keys(definitions)) {
    await cooperation.cederSiBesoin();
    const definition = definitions[nom];
    if (!estUnObjet(definition) || typeof definition.type !== 'string' || !TYPES_DE_PROPRIETE.has(definition.type)) continue;
    const defaut = typeof definition.defaultValue === 'boolean' ? definition.defaultValue : String(definition.defaultValue ?? '');
    const options = definition.variantOptions;
    const valeurs: string[] = Array.isArray(options) ? new Array(options.length) : [];
    if (Array.isArray(options)) for (let rang = 0; rang < options.length; rang += 1) {
      await cooperation.cederSiBesoin();
      if (rang in options) valeurs[rang] = String(options[rang]);
    }
    proprietes.push({ nom, type: definition.type as ReleveDeComposant['proprietes'][number]['type'], ...(Array.isArray(definition.variantOptions) ? { valeurs } : {}), defaut });
  }
  return proprietes;
}

/** Les variants admis d'un propriétaire, avec les mêmes lectures et le même curseur pour l'hôte et les pièces. */
async function lireLesVariants(
  port: PortDuComposant, composants: readonly NoeudLu[], lecteur: Lecteur, curseur: BudgetDeLayers,
  variantsNonLus: string[], manquees: Manquee[], hote = false, progresser?: OptionsDuReleve['progresser'],
): Promise<VariantLu[]> {
  const { cooperation, lire } = lecteur;
  const variants: VariantLu[] = [];
  for (const [rang, composant] of composants.entries()) {
    await cooperation.cederSiBesoin();
    cooperation.verifier();
    let etapes: Etape[];
    try {
      etapes = await parcourir(composant, cooperation, lire);
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      admettreDansLeBudget(curseur, null, hote && rang === 0);
      manquees.push({ layer: composant.id, champ: 'children', motif: messageDErreur(erreur) });
      continue;
    }
    if (!admettreDansLeBudget(curseur, etapes.length, hote && rang === 0)) {
      variantsNonLus.push(composant.name);
      continue;
    }
    // Les modes du variant se lisent avant ses layers : deux collections homonymes sont alors connues quand un layer force l'une d'elles.
    const modesEffectifs = await lecteur.modes(composant, manquees);
    const layers: LayerLu[] = [];
    for (const etape of etapes) {
      await cooperation.cederSiBesoin();
      layers.push(await lireLeLayer(port, lecteur, etape, manquees));
    }
    const variant: VariantLu = { id: composant.id, nom: composant.name, valeurs: await valeursDuVariant(composant, cooperation, lire), layers, modesEffectifs };
    const dansInstances = await lireLesCalquesSousLesInstances(port, lecteur, etapes, variant, manquees);
    if (dansInstances.length > 0) variant.dansInstances = dansInstances;
    variants.push(variant);
    progresser?.(variants.length, composants.length);
  }
  return variants;
}

/** Les composants d'un propriétaire dans l'ordre de son set, ou le composant seul. */
async function composantsDuProprietaire(jeu: NoeudLu, cooperation: ContexteCooperatif, lire: LecteurDeChamp): Promise<NoeudLu[]> {
  if (jeu.type !== 'COMPONENT_SET') return [jeu];
  const composants: NoeudLu[] = [];
  for (const enfant of lire<readonly NoeudLu[] | undefined>(jeu, 'children') ?? []) {
    await cooperation.cederSiBesoin();
    if (enfant.type === 'COMPONENT') composants.push(enfant);
  }
  return composants;
}

/** Le propriétaire d'une pièce, ses axes et les layers complets de ses variants admis. */
async function lireUnWrapper(port: PortDuComposant, jeu: NoeudLu, lecteur: Lecteur, curseur: BudgetDeLayers, variantsNonLus: string[], manquees: Manquee[]): Promise<WrapperLu | null> {
  const { cooperation, lire } = lecteur;
  const manqueesDuJeu: Manquee[] = [];
  const proprietes = await proprietesDe(jeu, manqueesDuJeu, cooperation, lire);
  if (manqueesDuJeu.length > 0) throw new Error(manqueesDuJeu[0].motif);
  const composants = await composantsDuProprietaire(jeu, cooperation, lire);
  const lus = await lireLesVariants(port, composants, lecteur, curseur, variantsNonLus, manquees);
  if (lus.length === 0) return null;
  const variants = lus.map((variant) => ({ ...variant, liaisons: variant.layers.flatMap((layer) => layer.liaisons) }));
  // Seuls les variants que l'hôte instancie ont une lecture ; aucune lecture ne dit pas « non exposé ».
  let expose: boolean | 'inconnu' | undefined;
  for (const composant of composants) {
    await cooperation.cederSiBesoin();
    const lue = lecteur.expositions.get(composant.id);
    if (lue === undefined) continue;
    if (lue === true) {
      expose = true;
      break;
    }
    expose = lue === 'inconnu' || expose === 'inconnu' ? 'inconnu' : false;
  }
  expose ??= 'inconnu';
  // Local ou de library : une écriture dans le maître ne s'appuie que sur ce fait lu (P31, 3.22). Une lecture refusée ou non booléenne ne le donne pas.
  let distante: boolean | undefined;
  try {
    const lue = lire<unknown>(jeu, 'remote');
    if (typeof lue === 'boolean') distante = lue;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
  }
  return { id: jeu.id, cle: String(champLu(jeu, 'key', lire) ?? ''), nom: jeu.name, proprietes, expose, ...(distante === undefined ? {} : { distante }), variants };
}

/** Les wrappers que les variants de l'hôte instancient, dans l'ordre où le relevé les a rencontrés. */
async function lireLesWrappers(port: PortDuComposant, lecteur: Lecteur, hote: NoeudLu, curseur: BudgetDeLayers, variantsNonLus: string[], manquees: Manquee[]): Promise<WrapperLu[]> {
  const wrappers: WrapperLu[] = [];
  for (const jeu of lecteur.jeuxDeWrappers.values()) {
    await lecteur.cooperation.cederSiBesoin();
    if (jeu.id === hote.id) continue;
    try {
      const lu = await lireUnWrapper(port, jeu, lecteur, curseur, variantsNonLus, manquees);
      if (!lu) continue;
      wrappers.push(lu);
    } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      curseur.compteLeve = true;
      manquees.push({ layer: jeu.id, champ: 'wrapper', motif: messageDErreur(erreur) });
    }
  }
  return wrappers;
}

/**
 * Le relevé du jeu de variants qui contient `depart`. Un composant seul se
 * lit comme un jeu d'un variant. Une annulation ne rend aucun résultat partiel.
 */
export async function lireLeReleve(port: PortDuComposant, depart: NoeudLu, options: OptionsDuReleve = {}): Promise<IssueDuReleve> {
  try {
    return await lireLeReleveInterruptible(port, depart, options);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) return { statut: 'annule' };
    throw erreur;
  }
}

async function lireLeReleveInterruptible(port: PortDuComposant, depart: NoeudLu, options: OptionsDuReleve): Promise<IssueDuReleve> {
  const budget = options.budgetDeLayers ?? BUDGET_DE_LAYERS_PAR_DEFAUT;
  const cooperation = options.cooperation ?? creerContexteCooperatif({ jeton: options.jeton, respirer: () => port.pause() });
  const annule = (): boolean => options.jeton?.leve === true;
  const lire = options.champs ?? lectureNative;
  let sujet: NoeudLu | null = depart;
  while (sujet && !['COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(sujet.type)) {
    await cooperation.cederSiBesoin();
    sujet = lire<NoeudLu | null>(sujet, 'parent');
  }
  if (!sujet) return { statut: 'sans-sujet' };
  if (sujet.type === 'INSTANCE') {
    const maitre = await sujet.getMainComponentAsync?.().catch(() => null);
    if (!maitre) return { statut: 'sans-sujet' };
    sujet = maitre;
  }
  const parentDuVariant = sujet.type !== 'COMPONENT_SET' && estUnVariant(sujet, lire) ? lire<NoeudLu | null>(sujet, 'parent') : null;
  const jeu = sujet.type === 'COMPONENT_SET' ? sujet : parentDuVariant ?? sujet;
  const composants = await composantsDuProprietaire(jeu, cooperation, lire);
  if (composants.length === 0) return { statut: 'sans-sujet' };
  if (annule()) return { statut: 'annule' };

  const manquees: Manquee[] = [];
  const lecteur = new Lecteur(port, manquees, cooperation, options.ressources, lire, options.reglesTrouvees, options.preparerLeMaitre, options.piecesADeclarer);
  const variantsNonLus: string[] = [];
  const curseur = creerBudgetDeLayers(budget);
  const variants = await lireLesVariants(port, composants, lecteur, curseur, variantsNonLus, manquees, true, options.progresser);
  const proprietes = await proprietesDe(jeu, manquees, cooperation, lire);
  const wrappers = await lireLesWrappers(port, lecteur, jeu, curseur, variantsNonLus, manquees);
  cooperation.verifier();

  return {
    statut: 'lu',
    releve: {
      version: 1,
      jeu: { cle: String(champLu(jeu, 'key') ?? ''), id: jeu.id, nom: jeu.name },
      proprietes,
      variants,
      ...(wrappers.length > 0 ? { wrappers } : {}),
      lecture: { layersLus: curseur.lus, layersNonLus: curseur.compteLeve ? 'inconnu' : curseur.nonLus, variantsNonLus, manquees, emplacementsLus: true },
      espaceDeCouleur: options.espaceDeCouleur ?? 'srgb',
    },
  };
}
