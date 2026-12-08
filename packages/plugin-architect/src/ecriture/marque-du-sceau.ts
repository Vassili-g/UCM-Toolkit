/**
 * La marque visible du sceau dans Figma (P34, lot 3.5) : un calque témoin verrouillé à côté du composant, et la relaunch data du
 * composant. Les données partagées où vit le sceau ne se voient pas sur le canevas ; le témoin dit au designer, sans plugin ouvert, si
 * Architect a validé le composant pour l'export.
 *
 * Le témoin est un cadre posé dans le parent du component set (ou du composant autonome), au-dessus de son coin haut gauche. Ce n'est ni une
 * instance ni un descendant du composant : `porteeDuChangement` le classe hors du sujet, et le contrat que l'Exporter publie l'ignore.
 * Ses données partagées, sous `CLE_DU_TEMOIN` de `ESPACE_ARCHITECT`, portent l'identifiant du composant ; Architect le retrouve par elles
 * sur la page, jamais par son nom. Un témoin déplacé garde sa place, un témoin supprimé revient à la pose suivante, un texte et un ton
 * identiques n'écrivent rien.
 *
 * Les textes viennent de l'appelant (`src/ui/textes/analyse.ts`). Une écriture que Figma refuse, un nœud introuvable ou une police qui ne
 * charge pas ne lèvent pas et ne laissent aucun témoin partiel. Rien ne s'écrit hors d'un fichier déclaré `ucm`.
 */
import { ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { estUcm, type PortDuSceau } from './sceau';

/** La clé locale du témoin : le kit ne la connaît pas. Sa valeur est l'identifiant du composant que le témoin marque. */
export const CLE_DU_TEMOIN = 'temoin-du-sceau';

/** La commande du bouton de relance : celle de `relaunchButtons` dans `manifest.json`. Un lancement par ce bouton ouvre Architect comme un lancement ordinaire. */
export const COMMANDE_D_OUVERTURE = 'ouvrir-architect';

export type TonDeLaMarque = 'tenu' | 'verifier';

export interface MarqueAPoser {
  /** Le component set, ou le composant autonome, qui porte le sceau. */
  readonly noeud: string;
  readonly texte: string;
  readonly ton: TonDeLaMarque;
  /** Le nom du calque témoin dans le panneau des calques. */
  readonly nomDuCalque: string;
}

export interface ResultatDeLaMarque {
  readonly temoin: 'aucun' | 'cree' | 'mis-a-jour' | 'inchange' | 'refuse';
  readonly relance: 'aucune' | 'ecrite' | 'inchangee' | 'refusee';
}

/** Les tons du langage visuel (`--ton-tenu`, `--ton-verifier` de `plugin-socle/src/ui/langage.css`, valeurs sombres) en RGB de Figma : aucun module ne les expose en valeurs. Un test les compare à la feuille. */
export const COULEURS_DE_LA_MARQUE = {
  tenu: { r: 0x7f / 255, g: 0xdc / 255, b: 0x9c / 255 },
  verifier: { r: 0xe8 / 255, g: 0xcc / 255, b: 0x6a / 255 },
} as const;
/** `--texte-sur-ton` : l'encre posée sur la couleur du ton. */
export const ENCRE_DE_LA_MARQUE = { r: 0x1a / 255, g: 0x1a / 255, b: 0x1a / 255 } as const;

const POLICE = { family: 'Inter', style: 'Semi Bold' } as const;
const TAILLE_DU_TEXTE = 24;
const MARGE_VERTICALE = 12;
const MARGE_HORIZONTALE = 20;
const RAYON = 8;
/** Figma écrit le nom du composant juste au-dessus de son coin : le témoin se pose plus haut. */
const ECART_AU_COMPOSANT = 36;

interface Peinture { type: 'SOLID'; color: { r: number; g: number; b: number } }

interface Calque {
  readonly type: string;
  readonly removed?: boolean;
  readonly parent: Calque | null;
}

export interface TexteDeLaMarque extends Calque {
  characters: string;
  fontName: { family: string; style: string };
  fontSize: number;
  fills: Peinture[];
  remove(): void;
}

export interface CadreDeLaMarque extends Calque {
  readonly children: readonly Calque[];
  name: string;
  locked: boolean;
  fills: Peinture[];
  x: number;
  y: number;
  readonly height: number;
  layoutMode: string;
  layoutPositioning?: string;
  primaryAxisSizingMode: string;
  counterAxisSizingMode: string;
  paddingTop: number;
  paddingBottom: number;
  paddingLeft: number;
  paddingRight: number;
  cornerRadius: number;
  getSharedPluginData(espace: string, cle: string): string;
  setSharedPluginData(espace: string, cle: string, valeur: string): void;
  appendChild(texte: TexteDeLaMarque): void;
  remove(): void;
}

interface ConteneurDeLaMarque extends Calque {
  readonly layoutMode?: string;
  readonly parent: ConteneurDeLaMarque | null;
  appendChild(cadre: CadreDeLaMarque): void;
  loadAsync?(): Promise<void>;
  findAll(filtre: (noeud: Calque) => boolean): readonly Calque[];
  findAllWithCriteria?(criteres: { types: string[]; sharedPluginData: { namespace: string; keys: string[] } }): readonly Calque[];
}

/** Le composant qui porte le sceau : le jeu de variants, ou le composant autonome. */
export interface NoeudMarque extends Calque {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly parent: ConteneurDeLaMarque | null;
  getRelaunchData(): Record<string, string>;
  setRelaunchData(donnees: Record<string, string>): void;
}

export interface PortDeLaMarque extends Pick<PortDuSceau, 'root'> {
  getNodeByIdAsync(id: string): Promise<NoeudMarque | null>;
  createFrame(): CadreDeLaMarque;
  createText(): TexteDeLaMarque;
  loadFontAsync(police: { family: string; style: string }): Promise<void>;
}

/** Un port du sceau qui sait aussi créer des calques : le `figma` du plugin, pas les doubles du sceau seul. */
export const peutMarquer = (api: unknown): api is PortDeLaMarque => typeof (api as { createFrame?: unknown }).createFrame === 'function';

const AUCUNE: ResultatDeLaMarque = { temoin: 'aucun', relance: 'aucune' };
const REFUSEE: ResultatDeLaMarque = { temoin: 'refuse', relance: 'refusee' };

const peinture = (couleur: { r: number; g: number; b: number }): Peinture => ({ type: 'SOLID', color: { r: couleur.r, g: couleur.g, b: couleur.b } });
const memeCouleur = (fills: readonly Peinture[], couleur: { r: number; g: number; b: number }): boolean =>
  fills.length === 1 && fills[0].type === 'SOLID' && fills[0].color.r === couleur.r && fills[0].color.g === couleur.g && fills[0].color.b === couleur.b;

/** La page qui porte le nœud ; `null` quand sa chaîne de parents ne finit pas sur une page. */
function pageDe(noeud: Calque): ConteneurDeLaMarque | null {
  for (let courant: Calque | null = noeud; courant; courant = courant.parent) if (courant.type === 'PAGE') return courant as ConteneurDeLaMarque;
  return null;
}

/** Les témoins du composant `id` sur la page, retrouvés par leur donnée : le designer peut les renommer, les déplacer ou les ranger. */
function temoinsDe(page: ConteneurDeLaMarque, id: string): CadreDeLaMarque[] {
  const candidats = page.findAllWithCriteria
    ? page.findAllWithCriteria({ types: ['FRAME'], sharedPluginData: { namespace: ESPACE_ARCHITECT, keys: [CLE_DU_TEMOIN] } })
    : page.findAll((noeud) => noeud.type === 'FRAME');
  return (candidats as readonly CadreDeLaMarque[]).filter((cadre) => !cadre.removed && cadre.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN) === id);
}

function nouveauTexte(api: PortDeLaMarque, marque: MarqueAPoser): TexteDeLaMarque {
  const texte = api.createText();
  texte.fontName = POLICE;
  texte.fontSize = TAILLE_DU_TEXTE;
  texte.fills = [peinture(ENCRE_DE_LA_MARQUE)];
  texte.characters = marque.texte;
  return texte;
}

function retirer(calque: { remove(): void }): void {
  try { calque.remove(); } catch { /* Figma a déjà retiré le nœud, ou refuse : rien d'autre à défaire */ }
}

/** Crée le témoin, hors du document, puis le rattache en dernier : une écriture refusée avant le rattachement ne laisse rien sur la page. */
function creerLeTemoin(api: PortDeLaMarque, composant: NoeudMarque, parent: ConteneurDeLaMarque, marque: MarqueAPoser): void {
  const cadre = api.createFrame();
  try {
    cadre.name = marque.nomDuCalque;
    cadre.layoutMode = 'HORIZONTAL';
    cadre.primaryAxisSizingMode = 'AUTO';
    cadre.counterAxisSizingMode = 'AUTO';
    cadre.paddingTop = MARGE_VERTICALE;
    cadre.paddingBottom = MARGE_VERTICALE;
    cadre.paddingLeft = MARGE_HORIZONTALE;
    cadre.paddingRight = MARGE_HORIZONTALE;
    cadre.cornerRadius = RAYON;
    cadre.fills = [peinture(COULEURS_DE_LA_MARQUE[marque.ton])];
    cadre.appendChild(nouveauTexte(api, marque));
    cadre.setSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN, composant.id);
    if (cadre.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN) !== composant.id) throw new Error('donnée du témoin non rangée');
    cadre.locked = true;
    parent.appendChild(cadre);
    // Dans une mise en page automatique, le témoin sort de la grille : il ne déplace aucun frère du composant.
    if (parent.layoutMode !== undefined && parent.layoutMode !== 'NONE') cadre.layoutPositioning = 'ABSOLUTE';
    cadre.x = composant.x;
    cadre.y = composant.y - cadre.height - ECART_AU_COMPOSANT;
  } catch (erreur) {
    retirer(cadre);
    throw erreur;
  }
}

/** Met à jour le texte et le ton d'un témoin existant, sans toucher à sa position. `true` : le témoin a changé. */
function mettreAJourLeTemoin(api: PortDeLaMarque, cadre: CadreDeLaMarque, texte: TexteDeLaMarque, marque: MarqueAPoser): boolean {
  let change = false;
  if (texte.characters !== marque.texte) {
    if (texte.fontName.family === POLICE.family && texte.fontName.style === POLICE.style) {
      texte.characters = marque.texte;
    } else {
      // Le designer a changé la police : seule la police chargée par la pose se pose sans autre attente, donc le texte se remplace.
      cadre.appendChild(nouveauTexte(api, marque));
      retirer(texte);
    }
    change = true;
  }
  if (!memeCouleur(cadre.fills, COULEURS_DE_LA_MARQUE[marque.ton])) {
    cadre.fills = [peinture(COULEURS_DE_LA_MARQUE[marque.ton])];
    change = true;
  }
  return change;
}

function ecrireLeTemoin(api: PortDeLaMarque, composant: NoeudMarque, page: ConteneurDeLaMarque, marque: MarqueAPoser): ResultatDeLaMarque['temoin'] {
  try {
    const parent = composant.parent;
    if (!parent) return 'refuse';
    const existants = temoinsDe(page, composant.id);
    const avecTexte: { cadre: CadreDeLaMarque; texte: TexteDeLaMarque }[] = [];
    for (const cadre of existants) {
      const texte = cadre.children.find((enfant) => enfant.type === 'TEXT') as TexteDeLaMarque | undefined;
      // Un témoin dont le texte a été supprimé n'a plus rien à dire : il est remplacé.
      if (texte) avecTexte.push({ cadre, texte }); else retirer(cadre);
    }
    if (avecTexte.length === 0) {
      creerLeTemoin(api, composant, parent, marque);
      return 'cree';
    }
    const changes = avecTexte.map(({ cadre, texte }) => mettreAJourLeTemoin(api, cadre, texte, marque));
    return changes.includes(true) ? 'mis-a-jour' : 'inchange';
  } catch {
    return 'refuse';
  }
}

function ecrireLaRelance(composant: NoeudMarque, marque: MarqueAPoser): ResultatDeLaMarque['relance'] {
  try {
    const actuel = composant.getRelaunchData();
    if (Object.keys(actuel).length === 1 && actuel[COMMANDE_D_OUVERTURE] === marque.texte) return 'inchangee';
    composant.setRelaunchData({ [COMMANDE_D_OUVERTURE]: marque.texte });
    return 'ecrite';
  } catch {
    return 'refusee';
  }
}

/**
 * Pose la marque du composant `marque.noeud`. `encore` est la garde de génération du sceau : elle se relit après les lectures
 * asynchrones, juste avant d'écrire. La relaunch data et le témoin sont indépendants : une police qui ne charge pas ou une création
 * refusée n'empêche pas le bouton de relance.
 */
export async function poserLaMarque(api: PortDeLaMarque, marque: MarqueAPoser, encore: () => boolean): Promise<ResultatDeLaMarque> {
  if (!estUcm(api)) return AUCUNE;
  let composant: NoeudMarque | null;
  let page: ConteneurDeLaMarque | null;
  try {
    composant = await api.getNodeByIdAsync(marque.noeud);
    if (!composant || composant.removed) return REFUSEE;
    page = pageDe(composant);
    await page?.loadAsync?.();
  } catch {
    return REFUSEE;
  }
  const policeChargee = await api.loadFontAsync(POLICE).then(() => true, () => false);
  if (!encore() || !estUcm(api)) return AUCUNE;
  const relance = ecrireLaRelance(composant, marque);
  const temoin = policeChargee && page ? ecrireLeTemoin(api, composant, page, marque) : 'refuse';
  return { temoin, relance };
}
