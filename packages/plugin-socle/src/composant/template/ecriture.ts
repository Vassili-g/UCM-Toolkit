/**
 * Poser dans le document les règles d'usage d'un composant.
 *
 * Seul fichier du moteur qui écrit dans Figma, et seul exclu de la loi du
 * document intact. La création d'un bloc se défait en supprimant le conteneur.
 * Il crée un ou plusieurs conteneurs en un seul geste (`creerLesReglesEnUnGeste`,
 * dont `creerLesRegles` est le cas d'une cible), ou complète un conteneur déjà rempli
 * sans retirer aucune règle rédigée (`ajouterLesRegles`). Un ajout `@fixed` peut aussi créer sa variante locale dans `.ruleItem`.
 *
 * Trois règles d'écriture, mesurées dans Figma (`SPEC.md`, « Comment l'écriture
 * range une règle »), et aucune n'est négociable :
 *
 * - une règle s'écrit hors de l'arbre, puis se range d'un seul geste. Un ajout
 *   dans un slot déjà imbriqué laisse une coquille à l'ancien chemin du node,
 *   et tout parcours du conteneur lève jusqu'à la fin de la session ;
 * - aucun handle de sous-calque ne se garde : son id est un chemin, et le
 *   chemin bouge dès qu'on écrit ailleurs dans l'instance. Chaque calque se
 *   retrouve juste avant usage ;
 * - une écriture se relit. Reçue par un handle périmé, elle est perdue sans
 *   lever, et le texte d'aide du maître partirait dans le contrat.
 *
 * Une section déjà rangée dans le conteneur ne reçoit donc jamais de règle, et
 * ne se copie pas non plus : mesuré, les règles d'un `clone()` de section remplie
 * gardent des chemins morts, et l'analyse ne les reconnaît plus. Elle se
 * reconstruit : ses règles se relisent (cible et description, telles qu'écrites),
 * une section neuve les reçoit avec les manquantes hors de l'arbre, puis prend
 * la place de l'ancienne d'un seul geste, comme à la création. Les anciennes restent jusqu'à la dernière garde.
 * Une signature des identités, de l'ordre et des textes protège cette relecture
 * pendant la préparation. Les gardes de l'appelant précèdent les écritures sans attente.
 */
import {
  CALQUES_DU_KIT_DE_REGLES,
  MAITRES_DU_KIT_DE_REGLES,
  MARQUEUR_A_COMPLETER,
  porteLeMarqueur,
} from '@ucm-kit/core/referentiel';
import { distribueSesEnfants } from '../analyse/acquisition';
import { porteLeNom } from '../contract/extractRules';
import { regleFixeDuBloc, etatDuChoixIcone, nomsDuChoixIcone, nomsDesChoixIcone, identiteDeRegle, completerLaSection, nombreDeRegles, reglesManquantes } from './modele';
import type { ElementDeModele, ModeleDeRegles, SectionDeModele } from './modele';
import type { SourcesDeCreation } from './sources';
import { varianteDuCatalogue } from './sources';
import type { RuleTag } from '../contract/extractRules';
import { ruleTagFromLayerName, ruleTagFromValue } from '../contract/rulesModel';
import type { Annonce } from '../annonce';

/** Nom du slot qui porte les sections d'un conteneur. */
const SLOT_DES_SECTIONS = 'Sections-Wrapper';
/** Nom du slot qui porte les règles d'une section. */
const SLOT_DES_REGLES = 'Rules-Wrapper';
/** Distance entre le composant et son conteneur, et entre le conteneur et un voisin. */
const ECART = 80;
/**
 * Borne des boucles qui retirent un enfant à la fois. Un retrait qui n'aboutit
 * pas ferait tourner Figma à vide ; la borne en fait une erreur, que le
 * designer voit.
 */
const TOURS_MAX = 200;

/** Ce que la création laisse au designer. */
export type ResultatDeCreation = {
  conteneur: InstanceNode;
  /** Nombre de règles posées, séparateurs exclus : ce qu'il reste à rédiger. */
  regles: number;
};

/** Un node retrouvé par son id, ou lui-même quand l'id ne résout plus. */
async function frais<T extends BaseNode>(node: T): Promise<T> {
  const vivant = await figma.getNodeByIdAsync(node.id).catch(() => null);
  return (vivant as T | null) ?? node;
}

/**
 * Le slot d'un nom donné, ou le premier que le node porte.
 *
 * Le repli sur le premier slot est ce qui fait tenir un maître dont le slot a
 * été renommé : la structure compte, pas le nom, et un conteneur n'en porte
 * qu'un à chaque niveau.
 */
function slotDe(node: SceneNode & ChildrenMixin, nom: string): SlotNode | null {
  const nomme = node.findOne(
    (enfant) => enfant.type === 'SLOT' && porteLeNom(enfant, nom),
  );
  return (nomme ?? node.findOne((enfant) => enfant.type === 'SLOT')) as SlotNode | null;
}

/** Le slot d'un porteur, retrouvé depuis lui : après un ajout, seul ce chemin le rend. */
async function slotFrais(porteur: InstanceNode, nom: string): Promise<SlotNode> {
  const slot = slotDe(await frais(porteur), nom);
  if (!slot) {
    throw new Error(
      `« ${porteur.name} » ne porte pas de slot « ${nom} ». Ce composant n'est pas celui `
        + `que « ${MAITRES_DU_KIT_DE_REGLES.conteneur} » attend.`,
    );
  }
  return slot;
}

/** Vide un slot, un enfant à la fois, en le retrouvant après chaque retrait. */
async function viderLeSlot(porteur: InstanceNode, nom: string): Promise<void> {
  for (let tour = 0; tour < TOURS_MAX; tour += 1) {
    const slot = await slotFrais(porteur, nom);
    if (slot.children.length === 0) return;
    slot.children[0].remove();
  }
  throw new Error(`Le slot « ${nom} » de « ${porteur.name} » ne se vide pas.`);
}

/**
 * Charge les polices de tous les textes d'un node, et refuse une police absente
 * du poste.
 *
 * Une police absente du poste ne se charge pas : `loadFontAsync` échoue et
 * toute écriture de texte est impossible. Mieux vaut refuser avant d'avoir rien
 * créé que s'arrêter au milieu.
 */
async function chargerLesPolices(node: SceneNode): Promise<void> {
  const textes = node.type === 'TEXT'
    ? [node]
    : 'findAll' in node
      ? (node.findAll((enfant) => enfant.type === 'TEXT') as TextNode[])
      : [];
  const vues = new Set<string>();
  for (const texte of textes) {
    if (texte.hasMissingFont) {
      throw new Error(
        `La police du layer « ${texte.name} » est absente de ce poste. Installez-la, `
          + 'puis recommencez.',
      );
    }
    const polices = texte.characters.length > 0
      ? texte.getRangeAllFontNames(0, texte.characters.length)
      : [texte.fontName as FontName];
    for (const police of polices) {
      const cle = `${police.family} ${police.style}`;
      if (vues.has(cle)) continue;
      vues.add(cle);
      await figma.loadFontAsync(police);
    }
  }
}

/** Le premier calque texte d'un nom donné, retrouvé dans le porteur. */
function calqueTexte(porteur: SceneNode & ChildrenMixin, nom: string): TextNode | null {
  return porteur.findOne(
    (enfant) => enfant.type === 'TEXT' && porteLeNom(enfant, nom),
  ) as TextNode | null;
}

/**
 * Écrit un texte dans un calque du porteur, puis relit.
 *
 * La seconde tentative n'est pas une superstition : un handle périmé avale
 * l'écriture sans rien dire, et la relecture est le seul témoin. Le calque est
 * retrouvé entre les deux, puisque c'est la péremption qu'on corrige.
 */
async function ecrireDans(
  porteur: InstanceNode,
  nomDuCalque: string,
  texte: string,
): Promise<void> {
  for (let essai = 0; essai < 2; essai += 1) {
    const calque = calqueTexte(await frais(porteur), nomDuCalque);
    if (!calque) {
      throw new Error(`« ${porteur.name} » ne porte pas de layer « ${nomDuCalque} ».`);
    }
    await chargerLesPolices(calque);
    calque.characters = texte;
    if (calque.characters === texte) return;
  }
  throw new Error(`Le layer « ${nomDuCalque} » n’a pas gardé le texte écrit.`);
}

/**
 * Écrit le nom d'un composant dans le calque `component-name` d'un conteneur dont le nom est vide ou resté marqué, sans toucher aux
 * règles qu'il porte. Le conteneur revendique alors ce composant.
 * Rend `false` si son nom a changé pendant le chargement des polices.
 */
export async function nommerLeConteneur(conteneur: InstanceNode, nom: string, valider?: () => void): Promise<boolean> {
  const initial = calqueTexte(await frais(conteneur), CALQUES_DU_KIT_DE_REGLES.nomDuComposant);
  if (!initial || (initial.characters.trim() !== '' && !porteLeMarqueur(initial.characters))) return false;
  const avant = initial.characters;
  await chargerLesPolices(initial);
  const vivant = await frais(conteneur);
  const calque = calqueTexte(vivant, CALQUES_DU_KIT_DE_REGLES.nomDuComposant);
  valider?.();
  if (vivant.removed || !calque || calque.characters !== avant) return false;
  ecrireSansAttendre(vivant, CALQUES_DU_KIT_DE_REGLES.nomDuComposant, nom);
  return true;
}

/** Les polices sont chargées avant la validation qui précède cet appel. */
function ecrireSansAttendre(porteur: InstanceNode, nom: string, texte: string): void {
  for (let essai = 0; essai < 2; essai += 1) {
    const calque = calqueTexte(porteur, nom);
    if (!calque) throw new Error(`« ${porteur.name} » ne porte pas de layer « ${nom} ».`);
    calque.characters = texte;
    if (calqueTexte(porteur, nom)?.characters === texte) return;
  }
  throw new Error(`Le layer « ${nom} » n’a pas gardé le texte écrit.`);
}

/** Le maître d'un élément du modèle, ou `null` pour un séparateur sans catalogue. */
function maitreDe(element: ElementDeModele, sources: SourcesDeCreation): ComponentNode | null {
  if (element.genre === 'separateur') return sources.separateur;
  const variante = sources.regles.get(element.tag);
  if (!variante) {
    throw new Error(
      `« ${MAITRES_DU_KIT_DE_REGLES.regle} » ne porte aucun exemple « @${element.tag} » dans `
        + `« ${MAITRES_DU_KIT_DE_REGLES.conteneur} ». Ajoutez-en un, puis recommencez.`,
    );
  }
  return variante;
}

/**
 * Préfixe du marqueur le calque `icon` d'une règle `@icons` dont le maître ne
 * le porte pas.
 *
 * Un maître antérieur y écrit `icon-name` seul, et la création l'accepte. Sans
 * le marqueur, l'analyse lirait la règle comme rédigée et réclamerait sa
 * politique d'icône au lieu de son texte. Un maître qui porte déjà le marqueur
 * n'est pas réécrit.
 */
async function marquerLeCalqueIcon(regle: InstanceNode): Promise<void> {
  const calque = calqueTexte(await frais(regle), CALQUES_DU_KIT_DE_REGLES.icone);
  if (!calque || porteLeMarqueur(calque.characters)) return;
  await ecrireDans(regle, CALQUES_DU_KIT_DE_REGLES.icone, `${MARQUEUR_A_COMPLETER} ${calque.characters}`);
}

/** Les deux lignes passent par cette écriture, avec relecture avant et après chaque visibilité. */
export async function remplirLeChoixIcone(regle: InstanceNode, nature: 'taille' | 'icone', reponse: 'strict' | 'modifiable', attendu?: string, valider?: () => void, noterEcriture?: () => void): Promise<void> {
  const vivant = await frais(regle);
  valider?.();
  if (attendu !== undefined && etatDuChoixIcone(vivant, nature) !== attendu) throw new ObjetChange();
  const noms = nomsDuChoixIcone(nature);
  if (noms.slice(0, 2).some((nom) => !vivant.findOne((n) => porteLeNom(n, nom)))) throw new ObjetChange();
  let signature = etatDuChoixIcone(vivant, nature);
  for (let i = 0; i < noms.length; i += 1) {
    const courant = await frais(regle);
    valider?.();
    if (etatDuChoixIcone(courant, nature) !== signature) throw new ObjetChange();
    const visible = i === (reponse === 'modifiable' ? 0 : 1);
    const n = courant.findOne((enfant) => porteLeNom(enfant, noms[i]));
    if (!n) continue;
    noterEcriture?.();
    n.visible = visible;
    signature = etatDuChoixIcone(courant, nature);
    if ((await frais(regle)).findOne((enfant) => porteLeNom(enfant, noms[i]))?.visible !== visible) throw new Error('Choix d’icône non écrit');
  }
}

/** Le retrait suit le remplissage réussi de la réponse ; une règle disparue ou déplacée reste intacte. */
export async function retirerLaRegleFixe(conteneur: InstanceNode, id: string, cible: string, valider: () => void): Promise<void> {
  const vivant = await frais(conteneur);
  valider();
  const regle = regleFixeDuBloc(vivant, id, cible);
  if (!regle) throw new ObjetChange();
  regle.remove();
}

/**
 * Pose une règle dans une section : créée hors de l'arbre, écrite, puis rangée.
 *
 * Un séparateur sans variante muette n'arrête rien : les règles se suivent
 * alors sans lui, et un groupe de moins se voit.
 */
async function poserUnElement(
  element: ElementDeModele,
  section: InstanceNode,
  sources: SourcesDeCreation,
  enAttente: Set<SceneNode>,
): Promise<void> {
  const maitre = maitreDe(element, sources);
  if (!maitre) return;
  const regle = maitre.createInstance();
  enAttente.add(regle);
  if (element.genre === 'regle' && element.cible !== undefined) {
    await ecrireDans(regle, CALQUES_DU_KIT_DE_REGLES.cible, element.cible);
  }
  if (element.genre === 'regle' && element.description !== undefined) {
    await ecrireDans(regle, CALQUES_DU_KIT_DE_REGLES.contenu, element.description);
  }
  if (element.genre === 'regle' && element.tag === 'icons') {
    if (element.icone === undefined) await marquerLeCalqueIcon(regle);
    else await ecrireDans(regle, CALQUES_DU_KIT_DE_REGLES.icone, element.icone);
    for (const [nom, visible] of Object.entries(element.visibilites ?? {})) {
      const calque = (await frais(regle)).findOne((n) => porteLeNom(n, nom));
      if (calque) calque.visible = visible;
    }
    if (element.choixIcone) await remplirLeChoixIcone(regle, element.choixIcone.nature, element.choixIcone.reponse);
  }
  (await slotFrais(section, SLOT_DES_REGLES)).appendChild(regle);
  enAttente.delete(regle);
  etirer(await slotFrais(section, SLOT_DES_REGLES));
}

/**
 * Étire le dernier enfant d'un slot à sa largeur.
 *
 * Mesuré : sans cette affectation, un node ajouté garde la largeur de son
 * variant, 689 px pour une règle, et déborde d'un slot de 526 px. Aucun
 * `slotSettings` ne le fait à sa place.
 */
function etirer(slot: SlotNode): void {
  const dernier = slot.children[slot.children.length - 1];
  if (dernier && 'layoutSizingHorizontal' in dernier) dernier.layoutSizingHorizontal = 'FILL';
}

/** Crée une section et la remplit, hors de l'arbre : elle reste à ranger. */
async function remplirUneSection(
  section: SectionDeModele,
  sources: SourcesDeCreation,
  enAttente: Set<SceneNode>,
): Promise<InstanceNode> {
  const maitre = sources.sections.get(section.tag);
  if (!maitre) {
    throw new Error(
      `« ${MAITRES_DU_KIT_DE_REGLES.conteneur} » ne range aucune section pour « @${section.tag} ». `
        + 'Ajoutez-y un exemple de cette règle, puis recommencez.',
    );
  }
  const instance = maitre.createInstance();
  enAttente.add(instance);
  await viderLeSlot(instance, SLOT_DES_REGLES);
  for (const element of section.elements) {
    await poserUnElement(element, instance, sources, enAttente);
  }
  return instance;
}

/** La page qui porte ce node, ou `null` quand sa chaîne de parents ne s'y rend pas. */
function pageDuNode(node: BaseNode): PageNode | null {
  let courant: BaseNode | null = node;
  while (courant && courant.type !== 'PAGE') courant = courant.parent;
  return courant?.type === 'PAGE' ? courant : null;
}

/** La section Figma la plus proche qui contienne ce node, ou `null`. */
function sectionAncetre(node: SceneNode): SectionNode | null {
  let courant: BaseNode | null = node.parent;
  while (courant && courant.type !== 'PAGE') {
    if (courant.type === 'SECTION') return courant;
    courant = courant.parent;
  }
  return null;
}

/** Vrai de deux rectangles qui se recouvrent, même d'un pixel. */
function chevauche(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width
    && a.y < b.y + b.height && b.y < a.y + a.height;
}

/**
 * Place le conteneur à droite du composant, dans la section qui le contient.
 *
 * Mesuré : posé à la distance voulue, le conteneur recouvre un voisin dès que
 * la page en porte un. Il glisse donc vers la droite tant qu'une boîte occupe
 * sa place. Un parent en auto layout est écarté : un ajout y décalerait les
 * voisins, ce qui est une modification du travail du designer, pas une pose.
 */
function placer(conteneur: InstanceNode, composant: ComponentNode | ComponentSetNode): void {
  const boite = composant.absoluteBoundingBox;
  if (!boite) return;
  // Figma crée une instance sur la page active : la pièce d'une autre page reçoit
  // son conteneur sur sa propre page, à côté de son maître.
  const page = pageDuNode(composant);
  if (page && page.id !== figma.currentPage.id) page.appendChild(conteneur);
  const hote = sectionAncetre(composant);
  if (hote && !('layoutMode' in hote && distribueSesEnfants(hote.layoutMode))) hote.appendChild(conteneur);

  const origine = conteneur.parent && 'absoluteBoundingBox' in conteneur.parent
    ? conteneur.parent.absoluteBoundingBox ?? { x: 0, y: 0 }
    : { x: 0, y: 0 };
  const voisins = (conteneur.parent?.children ?? [])
    .filter((node): node is SceneNode => node.id !== conteneur.id && 'absoluteBoundingBox' in node)
    .map((node) => node.absoluteBoundingBox)
    .filter((rect): rect is Rect => rect !== null);

  let x = boite.x + boite.width + ECART;
  for (let tour = 0; tour < TOURS_MAX; tour += 1) {
    const place = { x, y: boite.y, width: conteneur.width, height: conteneur.height };
    const gene = voisins.find((voisin) => chevauche(place, voisin));
    if (!gene) break;
    x = gene.x + gene.width + ECART;
  }
  conteneur.x = x - origine.x;
  conteneur.y = boite.y - origine.y;
}

/** Retire ce que le geste a laissé hors de l'arbre, sans lever. */
function retirerLesEnAttente(enAttente: Set<SceneNode>): void {
  for (const node of enAttente) {
    try {
      node.remove();
    } catch {
      // Un node déjà rangé, donc déjà mort sous son ancien chemin : rien à faire.
    }
  }
}

/** Ce que le geste interrompu n'a pas retiré du document. */
export class CreationInterrompue extends Error {
  constructor(message: string, readonly instancesRestantes: number, readonly instancesColleesTouchees: number, readonly cause?: unknown) {
    super(message);
    this.name = 'CreationInterrompue';
  }
}

/** Une cible modifiée pendant la préparation ne reçoit pas les règles préparées. */
export class ObjetChange extends Error {
  constructor() {
    super('objet-change');
    this.name = 'ObjetChange';
  }
}

/**
 * Défait un geste interrompu, et dit ce qu'il laisse.
 *
 * Tout ce que le geste a créé disparaît : les sections en attente et chaque
 * conteneur neuf. Une instance vierge que le designer avait collée ne se supprime
 * jamais : elle est son travail, pas celui du plugin. Elle n'est touchée qu'en
 * dernier, et le message ne parle d'elle que si le geste y avait déjà écrit ;
 * il parle de chacune de celles que le geste a touchées, remplies ou non jusqu'au bout.
 */
async function defaire(
  crees: readonly InstanceNode[],
  touches: readonly InstanceNode[],
  enAttente: Set<SceneNode>,
  erreur: unknown,
): Promise<CreationInterrompue> {
  retirerLesEnAttente(enAttente);
  let restes = 0;
  for (const conteneur of crees) {
    const id = conteneur.id;
    let refusee = false;
    try {
      conteneur.remove();
    } catch {
      refusee = true;
    }
    // La relecture tranche ; impossible, elle laisse le dernier mot au retrait : refusé, le conteneur compte comme resté.
    if ((await figma.getNodeByIdAsync(id).catch(() => (refusee ? conteneur : null))) !== null) restes += 1;
  }
  const cause = erreur instanceof Error ? erreur.message : 'La création n’a pas abouti.';
  const phrases: string[] = [];
  if (touches.length === 1) {
    phrases.push(
      'Le conteneur que vous aviez collé porte des règles créées pendant cette tentative. '
        + 'Supprimez ces règles, puis recommencez.',
    );
  } else if (touches.length > 1) {
    phrases.push(
      `${touches.length} conteneurs que vous aviez collés portent des règles créées pendant cette tentative. `
        + 'Supprimez ces règles dans chacun de ces conteneurs, puis recommencez.',
    );
  }
  if (restes === 1) {
    phrases.push('Le conteneur créé pendant cette tentative n’a pas pu être supprimé. Supprimez-le, puis recommencez.');
  } else if (restes > 1) {
    phrases.push(`${restes} conteneurs créés pendant cette tentative n’ont pas pu être supprimés. Supprimez-les, puis recommencez.`);
  }
  return new CreationInterrompue(phrases.length === 0
    ? `${cause} Rien n’a été laissé dans le document.`
    : `${cause} ${phrases.join(' ')}`, restes, touches.length, erreur);
}

/** Charge les polices du maître et de chaque variante à copier, une fois par maître : la même vérification avant toute écriture. */
async function chargerLesPolicesDesSources(sources: readonly SourcesDeCreation[]): Promise<void> {
  const vus = new Set<string>();
  for (const source of sources) {
    if (vus.has(source.maitre.id)) continue;
    vus.add(source.maitre.id);
    await chargerLesPolices(source.maitre);
    for (const variante of source.regles.values()) await chargerLesPolices(variante);
  }
}

/** Ce que le geste de création vise : un composant, le modèle de son bloc et les sources qui le posent. */
export type CibleDeCreation = {
  composant: ComponentNode | ComponentSetNode;
  modele: ModeleDeRegles;
  sources: SourcesDeCreation;
  /** Relit la cible après la préparation, sans attente avant la pose. */
  valider?: () => boolean | void;
};

/** Ce que le geste laisse au designer. */
export type ResultatDuGeste = {
  /** Le conteneur de chaque cible, dans l'ordre des cibles. */
  conteneurs: InstanceNode[];
  /** Nombre de règles posées, séparateurs exclus : ce qu'il reste à rédiger. */
  regles: number;
};

/**
 * Pose les règles de plusieurs composants d'un seul geste, et rend leurs conteneurs.
 *
 * Toutes les cibles et leurs sources sont prêtes avant la première écriture, et
 * toutes les sections se remplissent hors de l'arbre avant qu'un conteneur
 * se crée : une erreur de préparation ne laisse rien dans le document. Le
 * rangement suit, et une erreur y retire chaque conteneur que le geste a créé. Le
 * conteneur vierge d'une cible se remplit en dernier, après tous les autres.
 * Aucun `commitUndo` : le plugin n'ouvre pas de point d'annulation.
 *
 * `component-name` s'écrit en dernier, et ce n'est pas indifférent : tant qu'il
 * n'est pas écrit, le conteneur ne revendique le nom d'aucun composant. Une
 * création interrompue dont la suppression échoue laisse donc un conteneur
 * orphelin, que l'analyse signale, plutôt qu'un doublon qui ferait disparaître
 * les règles écrites ailleurs.
 */
export async function creerLesReglesEnUnGeste(
  demandees: readonly CibleDeCreation[],
  annoncer: Annonce,
): Promise<ResultatDuGeste> {
  // L'hôte et ses pièces lisent la même page et y voient le même conteneur vierge : la première cible le remplit, les autres en créent un.
  const pris = new Set<string>();
  const cibles = demandees.map((cible) => {
    const vierge = cible.sources.aRemplir;
    if (vierge && pris.has(vierge.id)) return { ...cible, sources: { ...cible.sources, aRemplir: null } };
    if (vierge) pris.add(vierge.id);
    return cible;
  });
  const total = cibles.reduce((somme, { modele }) => somme + nombreDeRegles(modele), 0);
  const enAttente = new Set<SceneNode>();
  const crees: InstanceNode[] = [];
  const touches: InstanceNode[] = [];
  const vierges = cibles.map(({ sources }) => sources.aRemplir ? signatureDuConteneur(sources.aRemplir) : null);
  try {
    annoncer('Vérification des polices…');
    await chargerLesPolicesDesSources(cibles.map(({ sources }) => sources));
    const pretes: InstanceNode[][] = [];
    let posees = 0;
    for (const { modele, sources } of cibles) {
      const sections: InstanceNode[] = [];
      for (const section of modele.sections) {
        annoncer(`Règles préparées : ${posees} sur ${total}…`);
        sections.push(await remplirUneSection(section, sources, enAttente));
        posees += section.elements.filter((element) => element.genre === 'regle').length;
      }
      pretes.push(sections);
    }

    annoncer(cibles.length > 1 ? 'Création des conteneurs…' : 'Création du conteneur…');
    const ordre = cibles.map((_, rang) => rang)
      .sort((a, b) => Number(cibles[a].sources.aRemplir !== null) - Number(cibles[b].sources.aRemplir !== null));
    const conteneurs = new Array<InstanceNode>(cibles.length);
    let regles = 0;
    for (const rang of ordre) {
      const { composant, modele, sources, valider } = cibles[rang];
      const remplissait = sources.aRemplir !== null;
      const vierge = sources.aRemplir ? await frais(sources.aRemplir) : null;
      if (vierge) await chargerLesPolices(vierge);
      if (valider?.() === false) {
        for (const section of pretes[rang]) { section.remove(); enAttente.delete(section); }
        continue;
      }
      if (vierge && (vierge.removed || signatureDuConteneur(vierge) !== vierges[rang])) throw new ObjetChange();
      const conteneur = vierge ?? sources.maitre.createInstance();
      if (remplissait) touches.push(conteneur);
      else crees.push(conteneur);
      const slot = slotDe(conteneur, SLOT_DES_SECTIONS);
      if (!slot) throw new Error('Sections-Wrapper absent');
      for (const enfant of [...slot.children]) enfant.remove();
      for (const instance of pretes[rang]) {
        slotDe(conteneur, SLOT_DES_SECTIONS)!.appendChild(instance);
        enAttente.delete(instance);
        etirer(slotDe(conteneur, SLOT_DES_SECTIONS)!);
      }
      ecrireSansAttendre(conteneur, CALQUES_DU_KIT_DE_REGLES.nomDuComposant, modele.nom);
      if (!remplissait) placer(conteneur, composant);
      conteneurs[rang] = conteneur;
      regles += nombreDeRegles(modele);
    }
    return { conteneurs: conteneurs.filter(Boolean), regles };
  } catch (erreur) {
    throw await defaire(crees, touches, enAttente, erreur);
  }
}

/** Pose les règles d'un composant, et rend le conteneur qui les porte : le geste d'une seule cible. */
export async function creerLesRegles(
  composant: ComponentNode | ComponentSetNode,
  modele: ModeleDeRegles,
  sources: SourcesDeCreation,
  annoncer: Annonce,
  valider?: () => void,
): Promise<ResultatDeCreation> {
  const { conteneurs, regles } = await creerLesReglesEnUnGeste([{ composant, modele, sources, valider }], annoncer);
  return { conteneur: conteneurs[0], regles };
}

/** L'ordre où le template range les sections d'un conteneur. */
const ORDRE_DES_SECTIONS: RuleTag[] = ['usage', 'prop', 'boolean', 'icons'];
/** Un tag hors de cet ordre (`default`, `do`, `pairs`…) est dans la documentation, que le template range en dernier. */
const rangDeLaSection = (tag: RuleTag): number => (ORDRE_DES_SECTIONS.includes(tag) ? ORDRE_DES_SECTIONS.indexOf(tag) : ORDRE_DES_SECTIONS.length);

/** L'absence d'une variante utilisable saute la correction avant toute pose. */
export class VarianteFixeAbsente extends Error {
  constructor() { super('la library des règles n’a pas de variante @fixed'); }
}

/**
 * Le nom de la variante `@fixed` : celui de `@default`, où la valeur du seul axe qui porte le tag change, avec la même écriture. Quand
 * plusieurs axes valent `default`, celui qui écrit le « @ » porte le tag ; sans lui, rien ne les départage et le nom est `null`.
 */
function nomDeLaVarianteFixe(nom: string): string | null {
  const axes = nom.split(',').map((axe) => ({ axe, valeur: axe.slice(axe.indexOf('=') + 1).trim() }));
  const candidats = axes.filter(({ valeur }) => ruleTagFromValue(valeur) === 'default');
  const marques = candidats.filter(({ valeur }) => valeur.startsWith('@'));
  const [porteur, autre] = marques.length > 0 ? marques : candidats;
  if (!porteur || autre) return null;
  return axes.map((axe) => (axe === porteur ? axe.axe.replace(/default(?=\s*$)/i, 'fixed') : axe.axe)).join(',');
}

/** Crée la variante locale après les relectures ; le retour défait sa création si la pose échoue. */
function preparerLaVarianteFixe(sources: SourcesDeCreation): () => void {
  const existante = varianteDuCatalogue(sources.regles, 'fixed') ?? sources.regles.get('fixed');
  if (existante) { sources.regles.set('fixed', existante); return () => {}; }
  const defaut = sources.regles.get('default');
  const catalogue = defaut?.parent;
  if (!defaut || defaut.removed || defaut.remote || catalogue?.type !== 'COMPONENT_SET' || catalogue.removed || catalogue.remote || !sources.sections.has('fixed')) throw new VarianteFixeAbsente();
  const nom = nomDeLaVarianteFixe(defaut.name);
  if (nom === null) throw new VarianteFixeAbsente();
  const largeur = catalogue.width;
  const hauteur = catalogue.height;
  const bas = Math.max(...catalogue.children.map((n) => n.y + n.height));
  let variante: ComponentNode | null = null;
  let agrandie = false;
  let nouvelleLargeur = largeur;
  let nouvelleHauteur = hauteur;
  const annuler = (): void => {
    variante?.remove();
    sources.regles.delete('fixed');
    if (agrandie && catalogue.width === nouvelleLargeur && catalogue.height === nouvelleHauteur) catalogue.resizeWithoutConstraints(largeur, hauteur);
  };
  try {
    variante = defaut.clone();
    // Figma pose la copie sur la page courante : elle rejoint le jeu avec son nom définitif, deux variantes de même nom étant en conflit.
    variante.name = nom;
    catalogue.appendChild(variante);
    const tag = calqueTexte(variante, '@default');
    const contenu = calqueTexte(variante, CALQUES_DU_KIT_DE_REGLES.contenu);
    if (!tag || !contenu) throw new VarianteFixeAbsente();
    tag.name = '@fixed';
    tag.characters = tag.characters.replace(/@default/gi, '@fixed');
    contenu.characters = 'Écrivez dans « prop » le nom de la propriété qui reste toujours la même, par exemple icon-left-size.';
    variante.x = defaut.x;
    variante.y = bas + ECART;
    if (catalogue.layoutMode === 'NONE') {
      nouvelleLargeur = Math.max(largeur, variante.x + variante.width);
      nouvelleHauteur = Math.max(hauteur, variante.y + variante.height);
      // `resize` appliquerait les contraintes des variantes voisines et les déplacerait.
      catalogue.resizeWithoutConstraints(nouvelleLargeur, nouvelleHauteur);
      agrandie = true;
    }
    sources.regles.set('fixed', variante);
    return annuler;
  } catch (erreur) { annuler(); throw erreur; }
}

/**
 * Où se range une section de ce tag : l'index de la dernière section du même
 * tag (`existante`, -1 s'il n'y en a pas), et l'index d'une section neuve,
 * qui suit la dernière du même tag, sinon la dernière d'un tag placé avant,
 * sinon la tête.
 *
 * Une section dont le maître n'est celui d'aucun tag connu est ignorée.
 */
async function placeDeLaSection(
  enfants: readonly SceneNode[],
  tag: RuleTag,
  sources: SourcesDeCreation,
): Promise<{ existante: number; index: number }> {
  const rang = rangDeLaSection(tag);
  let memeTag = -1;
  let avant = -1;
  for (let index = 0; index < enfants.length; index += 1) {
    const enfant = enfants[index];
    if (enfant.removed || enfant.type !== 'INSTANCE') continue;
    const maitre = await enfant.getMainComponentAsync().catch(() => null);
    if (!maitre) continue;
    for (const [autre, source] of sources.sections) {
      if (source.id !== maitre.id) continue;
      if (autre === tag) memeTag = index;
      else if (rangDeLaSection(autre) < rang) avant = index;
    }
  }
  return { existante: memeTag, index: (memeTag >= 0 ? memeTag : avant) + 1 };
}

/**
 * Relit les enfants du slot de règles d'une section rangée, dans l'ordre, sans
 * rien écrire : pour une règle, son tag, le texte de son calque de cible et celui
 * de son calque de description, tels qu'écrits ; pour une instance sans aucun de
 * ces deux calques, un séparateur, à sa place.
 *
 * Le tag se lit sur le calque `@tag`, sinon sur le variant, sinon c'est celui de
 * la section. Un enfant qui n'est pas une instance ne se recopie pas : il lève.
 * Seuls ces deux textes se recopient. La mise en forme interne d'un texte et les
 * propriétés de variant de la règle (hors tag) se perdent.
 */
async function relireLaSection(
  conteneur: InstanceNode,
  index: number,
  tag: RuleTag,
): Promise<ElementDeModele[]> {
  const section = (await slotFrais(conteneur, SLOT_DES_SECTIONS)).children[index];
  if (!section || section.type !== 'INSTANCE') {
    throw new Error(`La section « @${tag} » n’a pas pu être relue.`);
  }
  const elements: ElementDeModele[] = [];
  for (const enfant of (await slotFrais(section, SLOT_DES_REGLES)).children) {
    if (enfant.type !== 'INSTANCE') {
      throw new Error(`Un layer « ${enfant.name} » de la section « @${tag} » n’est pas une règle.`);
    }
    const cible = calqueTexte(enfant, CALQUES_DU_KIT_DE_REGLES.cible);
    const description = calqueTexte(enfant, CALQUES_DU_KIT_DE_REGLES.contenu);
    if (!cible && !description && tagDeLaRegle(enfant, tag) !== 'icons') {
      elements.push({ genre: 'separateur' });
      continue;
    }
    elements.push({
      genre: 'regle',
      tag: tagDeLaRegle(enfant, tag),
      cible: cible?.characters,
      description: description?.characters,
      ...(tagDeLaRegle(enfant, tag) === 'icons' ? {
        icone: calqueTexte(enfant, CALQUES_DU_KIT_DE_REGLES.icone)?.characters,
        visibilites: Object.fromEntries(nomsDesChoixIcone().flatMap((nom) => {
          const calque = enfant.findOne((n) => porteLeNom(n, nom));
          return calque ? [[nom, calque.visible !== false]] : [];
        })),
      } : {}),
    });
  }
  return elements;
}

/** Le tag d'une règle rangée : son calque `@tag`, son variant, sinon `parDefaut`. */
function tagDeLaRegle(regle: InstanceNode, parDefaut: RuleTag): RuleTag {
  const calque = regle.findOne(
    (enfant) => enfant.type === 'TEXT' && ruleTagFromLayerName(enfant.name) !== null,
  );
  const affiche = calque ? ruleTagFromLayerName(calque.name) : null;
  const range = Object.values(regle.variantProperties ?? {})
    .map(ruleTagFromValue)
    .find((valeur): valeur is RuleTag => valeur !== null) ?? null;
  return affiche ?? range ?? parDefaut;
}

/** Une section prête, hors de l'arbre : elle remplace l'ancienne section du tag, ou s'ajoute. */
type SectionPrete = { tag: RuleTag; instance: InstanceNode; remplace: boolean; recopie: string };
/** Une section remplacée : son id, et le contenu que la section neuve a recopié. */
type SectionRemplacee = { id: string; recopie: string; neuve: string };

/**
 * Identités, ordre et textes relus sans attente avant chaque remplacement. Une coquille (`removed`) est sautée sans être parcourue :
 * ranger une section laisse une coquille dans le conteneur, et le nom de ses calques lève « The node … does not exist ».
 */
function signatureDuConteneur(conteneur: InstanceNode): string {
  const lire = (node: SceneNode): unknown => [node.id, node.type, node.name,
    node.visible,
    node.type === 'TEXT' ? node.characters : null,
    node.type === 'INSTANCE' ? node.variantProperties : null,
    'children' in node ? node.children.filter((enfant) => !enfant.removed).map(lire) : null];
  return JSON.stringify(lire(conteneur));
}

/** Le contenu d'une section sans ses identités : l'id de ses calques est un chemin, qu'un rangement voisin déplace. */
function contenuDeLaSection(section: SceneNode): string {
  const lire = (node: SceneNode): unknown => [node.type, node.name, node.visible,
    node.type === 'TEXT' ? node.characters : null,
    node.type === 'INSTANCE' ? node.variantProperties : null,
    'children' in node ? node.children.filter((enfant) => !enfant.removed).map(lire) : null];
  return JSON.stringify(lire(section));
}

/** La section rangée, retrouvée dans le slot relu : son id devient un chemin qui finit par l'id qu'elle avait hors de l'arbre. */
function sectionRangee(enfants: readonly SceneNode[], idHorsDeLArbre: string, place: number): number {
  const rang = enfants.findIndex((enfant) => !enfant.removed && (enfant.id === idHorsDeLArbre || enfant.id.endsWith(`;${idHorsDeLArbre}`)));
  if (rang >= 0) return rang;
  const suivante = enfants.findIndex((enfant, index) => index >= place && !enfant.removed);
  if (suivante < 0) throw new ObjetChange();
  return suivante;
}

/**
 * Range une section prête dans le slot du conteneur. Une section qui en remplace
 * une prend son index, et l'ancienne ne part qu'une fois la neuve rangée.
 */
async function rangerLaSection(
  prete: SectionPrete,
  conteneur: InstanceNode,
  sources: SourcesDeCreation,
  enAttente: Set<SceneNode>,
  rangees: string[],
  anciennes: SectionRemplacee[],
  signature: { valeur: string; ecrit: boolean },
  valider?: () => void,
): Promise<void> {
  const { existante, index } = await placeDeLaSection(
    (await slotFrais(conteneur, SLOT_DES_SECTIONS)).children, prete.tag, sources,
  );
  const vivant = await frais(conteneur);
  const slot = slotDe(vivant, SLOT_DES_SECTIONS);
  if (!slot) throw new Error('Sections-Wrapper absent');
  valider?.();
  if (vivant.removed || signatureDuConteneur(vivant) !== signature.valeur) throw new ObjetChange();
  const remplace = prete.remplace && existante >= 0;
  const place = remplace ? existante : index;
  const idHorsDeLArbre = prete.instance.id;
  slot.insertChild(place, prete.instance);
  signature.ecrit = true;
  enAttente.delete(prete.instance);

  // Après l'insertion, la section change d'id et laisse une coquille : tout ce qui suit relit le conteneur et saute les coquilles.
  const enfants = (await slotFrais(conteneur, SLOT_DES_SECTIONS)).children;
  const rang = sectionRangee(enfants, idHorsDeLArbre, place);
  rangees.push(enfants[rang].id);
  if (remplace) {
    const ancienne = enfants.slice(rang + 1).find((enfant) => !enfant.removed);
    const apresInsertion = signatureDuConteneur(await frais(conteneur));
    const maitre = ancienne?.type === 'INSTANCE' ? await ancienne.getMainComponentAsync().catch(() => null) : null;
    const relu = await frais(conteneur);
    valider?.();
    if (!ancienne || !maitre || maitre.id !== sources.sections.get(prete.tag)?.id) {
      throw new Error(`La section « @${prete.tag} » n’a pas pu être remplacée par sa version complétée.`);
    }
    if (relu.removed || signatureDuConteneur(relu) !== apresInsertion) throw new ObjetChange();
    const aRetirer = slotDe(relu, SLOT_DES_SECTIONS)!.children.find((enfant) => enfant.id === ancienne.id && !enfant.removed);
    if (!aRetirer) throw new ObjetChange();
    anciennes.push({ id: aRetirer.id, recopie: prete.recopie, neuve: enfants[rang].id });
  }
  const relus = (await slotFrais(conteneur, SLOT_DES_SECTIONS)).children;
  const rangee = relus[sectionRangee(relus, idHorsDeLArbre, place)];
  if ('layoutSizingHorizontal' in rangee) rangee.layoutSizingHorizontal = 'FILL';
  signature.valeur = signatureDuConteneur(await frais(conteneur));
}

/**
 * Pose les règles manquantes dans un conteneur déjà rempli. Une section du même
 * tag se reconstruit avec ses règles relues et les manquantes, et prend la place
 * de l'ancienne ; sans section de ce tag, une section neuve se range après la
 * dernière d'un tag placé avant.
 * Ne vide rien, n'écrit pas `component-name`, ne déplace pas le conteneur.
 *
 * Tout se relit, puis tout se prépare hors de l'arbre, avant que la première
 * section se range : une erreur de lecture ou de préparation ne touche à rien du
 * conteneur. Le conteneur est le travail du designer : une erreur retire ce que
 * l'appel a posé, jamais le conteneur ni une section dont la nouvelle version
 * a déjà remplacé l'ancienne.
 */
export async function ajouterLesRegles(
  conteneur: InstanceNode,
  manquantes: ModeleDeRegles,
  sources: SourcesDeCreation,
  annoncer: Annonce,
  valider?: () => void,
): Promise<ResultatDeCreation> {
  annoncer('Vérification des polices…');
  sources = { ...sources, regles: new Map(sources.regles), sections: new Map(sources.sections) };
  const sectionDuDefaut = sources.sections.get('default');
  if (sectionDuDefaut) sources.sections.set('fixed', sectionDuDefaut);

  const enAttente = new Set<SceneNode>();
  const rangees: string[] = [];
  const anciennes: SectionRemplacee[] = [];
  const vivant = await frais(conteneur);
  const signature = { valeur: signatureDuConteneur(vivant), ecrit: false };
  await chargerLesPolicesDesSources([sources]);
  let annulerLaVariante: (() => void) | undefined;
  try {
    const aPreparer: Array<{ section: SectionDeModele; remplace: boolean; existante: number; ajoutees: number }> = [];
    for (const manquante of manquantes.sections) {
      const enfants = (await slotFrais(conteneur, SLOT_DES_SECTIONS)).children;
      const { existante } = await placeDeLaSection(enfants, manquante.tag, sources);
      // Deux tags peuvent partager un maître de section : le second complète la section que le premier prépare, sinon les deux copies remplaceraient la même.
      const partagee = existante >= 0 ? aPreparer.find((prevue) => prevue.existante === existante) : undefined;
      const relus = partagee ? partagee.section.elements : existante >= 0 ? await relireLaSection(conteneur, existante, manquante.tag) : [];
      const presentes = new Set(relus.flatMap((element) =>
        element.genre === 'regle' && (element.icone ?? element.cible) !== undefined ? [identiteDeRegle(element.tag, (element.icone ?? element.cible)!)] : []));
      const modeleRelu = reglesManquantes({ nom: manquantes.nom, sections: [manquante] }, presentes);
      const ajoutees = nombreDeRegles(modeleRelu);
      if (ajoutees === 0) continue;
      const section = modeleRelu.sections[0];
      if (partagee) {
        partagee.section = { ...partagee.section, elements: completerLaSection(relus, section).elements };
        partagee.ajoutees += ajoutees;
        continue;
      }
      aPreparer.push(existante >= 0
        ? {
            section: completerLaSection(relus, section),
            remplace: true,
            existante,
            ajoutees,
          }
        : { section, remplace: false, existante, ajoutees });
    }

    const reluAvantCreation = await frais(conteneur);
    valider?.();
    if (reluAvantCreation.removed || signatureDuConteneur(reluAvantCreation) !== signature.valeur) throw new ObjetChange();
    const sectionsRelues = slotDe(reluAvantCreation, SLOT_DES_SECTIONS)?.children ?? [];
    const recopies = aPreparer.map(({ remplace, existante }) => (remplace ? contenuDeLaSection(sectionsRelues[existante]) : ''));
    if (aPreparer.some(({ section }) => section.elements.some((e) => e.genre === 'regle' && e.tag === 'fixed'))) {
      if (!sectionDuDefaut) throw new VarianteFixeAbsente();
      annulerLaVariante = preparerLaVarianteFixe(sources);
    }
    const pretes: SectionPrete[] = [];
    let posees = 0;
    for (const [rang, { section, remplace, ajoutees }] of aPreparer.entries()) {
      annoncer(`Règles ajoutées : ${posees} sur ${nombreDeRegles(manquantes)}…`);
      const instance = await remplirUneSection(section, sources, enAttente);
      pretes.push({ tag: section.tag, instance, remplace, recopie: recopies[rang] });
      posees += ajoutees;
    }
    for (const prete of pretes) {
      await rangerLaSection(prete, conteneur, sources, enAttente, rangees, anciennes, signature, valider);
    }
    const relu = await frais(conteneur);
    // La garde suit la dernière attente : un nom ou un conteneur changé pendant la relecture doit encore la faire refuser.
    valider?.();
    if (relu.removed || signatureDuConteneur(relu) !== signature.valeur) throw new ObjetChange();
    // Les anciennes sections restent jusqu'à la dernière garde : une pose ou une relecture refusée peut encore retirer toutes les neuves.
    // La signature suit le conteneur d'un rangement à l'autre : seule cette comparaison voit une ancienne section retouchée entre-temps.
    for (const { id, recopie } of anciennes) {
      const ancienne = slotDe(relu, SLOT_DES_SECTIONS)?.children.find((n) => !n.removed && n.id === id);
      if (!ancienne || contenuDeLaSection(ancienne) !== recopie) throw new ObjetChange();
    }
    for (const { id } of anciennes) slotDe(relu, SLOT_DES_SECTIONS)!.children.find((n) => !n.removed && n.id === id)!.remove();
    return { conteneur, regles: posees };
  } catch (erreur) {
    retirerLesEnAttente(enAttente);
    annulerLaVariante?.();
    if (erreur instanceof VarianteFixeAbsente) throw erreur;
    if (erreur instanceof ObjetChange && !signature.ecrit) throw erreur;
    for (const id of rangees) {
      try {
        // Une ancienne section déjà retirée n'a plus que sa version neuve : la retirer effacerait les règles rédigées.
        const remplacee = anciennes.find(({ neuve }) => neuve === id);
        if (remplacee && !(await slotFrais(conteneur, SLOT_DES_SECTIONS)).children.some((n) => !n.removed && n.id === remplacee.id)) continue;
        (await figma.getNodeByIdAsync(id))?.remove();
      } catch {
        // Une section déjà partie : le résultat voulu est atteint.
      }
    }
    const cause = erreur instanceof Error ? erreur.message : 'L’ajout n’a pas abouti.';
    throw new Error(`${cause} Les règles déjà rédigées n’ont pas été touchées.`);
  }
}
