/**
 * La marque visible du sceau dans Figma (P34, lots 3.5 et 3.7) : un calque témoin verrouillé à côté du composant, et la relaunch data du
 * composant. Les données partagées où vit le sceau ne se voient pas sur le canevas ; le témoin dit au designer, sans plugin ouvert, si
 * Architect a validé le composant pour l'export.
 *
 * Le témoin est un cadre posé dans le parent du component set (ou du composant autonome), au-dessus de son coin haut gauche. Il reprend le
 * design « D revue » de `docs/notes/Recherches/Sceau de validation/MAQUETTE-DESIGN-DE-LA-MARQUE.html` (règles `.pE`), dont un test compare
 * chaque valeur aux constantes de ce fichier : pastille de 32 px de haut, logo d'Architect, point d'état, titre, puis, quand il y a un détail,
 * un trait et le détail. Ce n'est ni une instance ni un descendant du composant : `porteeDuChangement` classe sa création hors du sujet, et le
 * contrat que l'Exporter publie l'ignore. La suppression de l'ancien témoin ne se situe pas ainsi, son parent n'étant plus connu : la pose
 * donne à l'appelant, par `signaler`, les identifiants de chaque nœud qu'elle crée ou retire (descendants compris) avant qu'aucun
 * événement n'arrive, et l'analyse les tient pour hors du sujet. Ses données partagées, sous `CLE_DU_TEMOIN` de `ESPACE_ARCHITECT`, portent l'identifiant du
 * composant ; Architect le retrouve par elles sur la page, jamais par son nom. Un témoin déplacé garde sa place, un témoin supprimé revient à la
 * pose suivante, un témoin conforme n'écrit rien, un témoin qui diffère (titre, détail, ton ou structure d'une pose antérieure) est
 * remplacé par un témoin complet, à la même place, sous le même nom et avec le même verrou.
 *
 * Les textes viennent de l'appelant (`src/ui/textes/analyse.ts`). Le logo est le SVG que `scripts/build-code.cjs` embarque
 * (`__SVG_DU_LOGO_DE_LA_MARQUE__`). Tout ou rien : une écriture que Figma refuse, un nœud introuvable, une police ou un SVG qui ne
 * charge pas ne lèvent pas et ne laissent aucun témoin partiel ni enfant orphelin. Rien ne s'écrit hors d'un fichier déclaré `ucm`.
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
  readonly titre: string;
  /** `null` : rien à dire, le témoin n'a ni trait ni détail. */
  readonly detail: string | null;
  readonly ton: TonDeLaMarque;
  /** Le texte de la relaunch data du composant. */
  readonly relance: string;
  /** Le nom du calque témoin dans le panneau des calques. */
  readonly nomDuCalque: string;
}

/** Reçoit les identifiants des nœuds que la pose crée ou retire, à l'instant où elle les touche. */
export type SignalerLesNoeuds = (ids: readonly string[]) => void;

export interface ResultatDeLaMarque {
  readonly temoin: 'aucun' | 'cree' | 'mis-a-jour' | 'inchange' | 'refuse';
  readonly relance: 'aucune' | 'ecrite' | 'inchangee' | 'refusee';
}

interface Couleur { readonly r: number; readonly g: number; readonly b: number }
const rgb = (hex: number): Couleur => ({ r: ((hex >> 16) & 0xff) / 255, g: ((hex >> 8) & 0xff) / 255, b: (hex & 0xff) / 255 });

/** Les couleurs de la maquette « D revue » (`.pE`), en RGB de Figma : aucun module ne les expose en valeurs. Un test les compare à la maquette. */
export const COULEURS_DE_LA_MARQUE = {
  fond: rgb(0x1e1e1e),
  contour: rgb(0x3a3a3a),
  titre: rgb(0xffffff),
  trait: rgb(0x4a4a4a),
  detail: rgb(0xa3a3a3),
  point: { tenu: rgb(0x14ae5c), verifier: rgb(0xf2994a) },
} as const;

/** Les mesures de la maquette « D revue » (`.pE`), en pixels. */
export const MESURES_DE_LA_MARQUE = {
  hauteur: 32,
  ecart: 8,
  margeGauche: 6,
  margeDroite: 14,
  rayon: 16,
  contour: 1,
  logo: 20,
  point: 8,
  traitLargeur: 1,
  traitHauteur: 12,
  tailleDuTexte: 13,
  hauteurDeLigne: 16,
} as const;

const POLICE_DU_TITRE = { family: 'Inter', style: 'Semi Bold' } as const;
const POLICE_DU_DETAIL = { family: 'Inter', style: 'Regular' } as const;
/** Figma écrit le nom du composant juste au-dessus de son coin : le témoin se pose plus haut. */
const ECART_AU_COMPOSANT = 36;
/** À un millième près : Figma range les nombres en simple précision. */
const TOLERANCE = 1e-3;

/** Le SVG du logo d'Architect, embarqué par `scripts/build-code.cjs` ; `null` quand le build ne l'a pas fourni. */
declare const __SVG_DU_LOGO_DE_LA_MARQUE__: string | undefined;
const svgDuLogo = (): string | null => (typeof __SVG_DU_LOGO_DE_LA_MARQUE__ === 'string' && __SVG_DU_LOGO_DE_LA_MARQUE__ !== '' ? __SVG_DU_LOGO_DE_LA_MARQUE__ : null);

interface Peinture { type: 'SOLID'; color: { r: number; g: number; b: number } }

interface Calque {
  readonly id: string;
  readonly type: string;
  readonly children?: readonly Calque[];
  readonly removed?: boolean;
  readonly parent: Calque | null;
}

/** Un enfant du témoin : le logo (cadre issu du SVG), le point (ellipse), le trait (rectangle) ou un texte. */
export interface FormeDeLaMarque extends Calque {
  readonly width: number;
  readonly height: number;
  fills: Peinture[];
  resize(largeur: number, hauteur: number): void;
  remove(): void;
}

export interface TexteDeLaMarque extends FormeDeLaMarque {
  characters: string;
  fontName: { family: string; style: string };
  fontSize: number;
  lineHeight: { unit: 'PIXELS'; value: number };
}

export interface CadreDeLaMarque extends FormeDeLaMarque {
  readonly children: readonly FormeDeLaMarque[];
  name: string;
  locked: boolean;
  x: number;
  y: number;
  layoutMode: string;
  layoutPositioning?: string;
  primaryAxisSizingMode: string;
  counterAxisSizingMode: string;
  counterAxisAlignItems: string;
  itemSpacing: number;
  paddingTop: number;
  paddingBottom: number;
  paddingLeft: number;
  paddingRight: number;
  cornerRadius: number;
  strokes: Peinture[];
  strokeWeight: number;
  strokeAlign: string;
  getSharedPluginData(espace: string, cle: string): string;
  setSharedPluginData(espace: string, cle: string, valeur: string): void;
  appendChild(enfant: FormeDeLaMarque): void;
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
  createEllipse(): FormeDeLaMarque;
  createRectangle(): FormeDeLaMarque;
  createNodeFromSvg(svg: string): FormeDeLaMarque;
  loadFontAsync(police: { family: string; style: string }): Promise<void>;
}

/** Un port du sceau qui sait aussi créer des calques : le `figma` du plugin, pas les doubles du sceau seul. */
export const peutMarquer = (api: unknown): api is PortDeLaMarque => typeof (api as { createFrame?: unknown }).createFrame === 'function';

const AUCUNE: ResultatDeLaMarque = { temoin: 'aucun', relance: 'aucune' };
const REFUSEE: ResultatDeLaMarque = { temoin: 'refuse', relance: 'refusee' };

const peinture = (couleur: Couleur): Peinture => ({ type: 'SOLID', color: { r: couleur.r, g: couleur.g, b: couleur.b } });
const proche = (a: unknown, b: number): boolean => typeof a === 'number' && Math.abs(a - b) < TOLERANCE;
const memeCouleur = (fills: unknown, couleur: Couleur): boolean => {
  if (!Array.isArray(fills) || fills.length !== 1) return false;
  const [fill] = fills as Peinture[];
  return fill.type === 'SOLID' && proche(fill.color?.r, couleur.r) && proche(fill.color?.g, couleur.g) && proche(fill.color?.b, couleur.b);
};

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

/** L'identifiant du calque et ceux de ses descendants ; un calque qui lève à la lecture n'en donne aucun de plus. */
function identifiants(calque: Calque): string[] {
  try {
    return [calque.id, ...(calque.children ?? []).flatMap(identifiants)];
  } catch {
    return [];
  }
}

function retirer(calque: { remove(): void }): void {
  try { calque.remove(); } catch { /* Figma a déjà retiré le nœud, ou refuse : rien d'autre à défaire */ }
}

function reglerLeTexte(texte: TexteDeLaMarque, contenu: string, police: { family: string; style: string }, couleur: Couleur): void {
  texte.fontName = police;
  texte.fontSize = MESURES_DE_LA_MARQUE.tailleDuTexte;
  texte.lineHeight = { unit: 'PIXELS', value: MESURES_DE_LA_MARQUE.hauteurDeLigne };
  texte.fills = [peinture(couleur)];
  texte.characters = contenu;
}

/**
 * Le SVG du logo aux dimensions du témoin. Figma dessine un SVG à la taille de ses attributs `width` et `height` et met le `viewBox` à
 * l'échelle ; un `resize` du cadre importé, lui, ne garantit pas que ses vecteurs suivent. Le fichier de la marque déclare 512 × 512.
 */
export function svgALaTaille(svg: string, cote: number): string {
  return svg.replace(/<svg\b[^>]*>/, (balise) => balise
    .replace(/\swidth="[^"]*"/, ` width="${cote}"`)
    .replace(/\sheight="[^"]*"/, ` height="${cote}"`));
}

function reglerLaForme(forme: FormeDeLaMarque, largeur: number, hauteur: number, couleur: Couleur): void {
  forme.resize(largeur, hauteur);
  forme.fills = [peinture(couleur)];
}

/**
 * Construit un témoin complet, hors du document : ses enfants dans l'ordre de la maquette. Une écriture refusée retire le cadre et tout ce
 * qu'il porte, donc rien ne reste sur la page ni en orphelin.
 */
function construireLeCadre(api: PortDeLaMarque, marque: MarqueAPoser, signaler: SignalerLesNoeuds): CadreDeLaMarque {
  const m = MESURES_DE_LA_MARQUE;
  const svg = svgDuLogo();
  const crees: { remove(): void }[] = [];
  // Figma pose chaque nœud créé sur la page : un nœud créé se note aussitôt, pour être retiré si la suite échoue.
  const creer = <T extends Calque & { remove(): void }>(creation: () => T): T => { const noeud = creation(); crees.push(noeud); signaler(identifiants(noeud)); return noeud; };
  const cadre = creer(() => api.createFrame());
  try {
    if (svg === null) throw new Error('logo de la marque absent du build');
    cadre.name = marque.nomDuCalque;
    cadre.layoutMode = 'HORIZONTAL';
    // `resize` fixe les deux axes d'une mise en page automatique : les modes se règlent après.
    cadre.resize(m.margeGauche + m.logo + m.margeDroite, m.hauteur);
    cadre.primaryAxisSizingMode = 'AUTO';
    cadre.counterAxisSizingMode = 'FIXED';
    cadre.counterAxisAlignItems = 'CENTER';
    cadre.itemSpacing = m.ecart;
    cadre.paddingTop = 0;
    cadre.paddingBottom = 0;
    cadre.paddingLeft = m.margeGauche;
    cadre.paddingRight = m.margeDroite;
    cadre.cornerRadius = m.rayon;
    cadre.fills = [peinture(COULEURS_DE_LA_MARQUE.fond)];
    cadre.strokes = [peinture(COULEURS_DE_LA_MARQUE.contour)];
    cadre.strokeWeight = m.contour;
    cadre.strokeAlign = 'INSIDE';
    const logo = creer(() => api.createNodeFromSvg(svgALaTaille(svg, m.logo)));
    // Déjà à la taille : ce `resize` ne fait rien, sauf si Figma arrondit les dimensions de l'import.
    logo.resize(m.logo, m.logo);
    cadre.appendChild(logo);
    const point = creer(() => api.createEllipse());
    reglerLaForme(point, m.point, m.point, COULEURS_DE_LA_MARQUE.point[marque.ton]);
    cadre.appendChild(point);
    const titre = creer(() => api.createText());
    reglerLeTexte(titre, marque.titre, POLICE_DU_TITRE, COULEURS_DE_LA_MARQUE.titre);
    cadre.appendChild(titre);
    if (marque.detail !== null) {
      const trait = creer(() => api.createRectangle());
      reglerLaForme(trait, m.traitLargeur, m.traitHauteur, COULEURS_DE_LA_MARQUE.trait);
      cadre.appendChild(trait);
      const detail = creer(() => api.createText());
      reglerLeTexte(detail, marque.detail, POLICE_DU_DETAIL, COULEURS_DE_LA_MARQUE.detail);
      cadre.appendChild(detail);
    }
    // Le SVG importé porte des descendants que `creer` n'a pas vus.
    signaler(identifiants(cadre));
    return cadre;
  } catch (erreur) {
    for (const calque of crees.reverse()) retirer(calque);
    throw erreur;
  }
}

/** Le témoin existant dit-il déjà tout ce que la marque demande, au pixel et à la couleur près ? */
function estConforme(cadre: CadreDeLaMarque, marque: MarqueAPoser): boolean {
  const m = MESURES_DE_LA_MARQUE;
  const c = COULEURS_DE_LA_MARQUE;
  const forme = (enfant: FormeDeLaMarque | undefined, type: string, largeur: number, hauteur: number, couleur: Couleur): boolean =>
    enfant !== undefined && enfant.type === type && proche(enfant.width, largeur) && proche(enfant.height, hauteur) && memeCouleur(enfant.fills, couleur);
  const texte = (enfant: FormeDeLaMarque | undefined, contenu: string, police: { family: string; style: string }, couleur: Couleur): boolean => {
    const t = enfant as TexteDeLaMarque | undefined;
    return t !== undefined && t.type === 'TEXT' && t.characters === contenu && t.fontName?.family === police.family && t.fontName?.style === police.style
      && proche(t.fontSize, m.tailleDuTexte) && t.lineHeight?.unit === 'PIXELS' && proche(t.lineHeight?.value, m.hauteurDeLigne) && memeCouleur(t.fills, couleur);
  };
  const enfants = cadre.children;
  const attendus = marque.detail === null ? 3 : 5;
  const logo = enfants[0];
  return cadre.layoutMode === 'HORIZONTAL' && cadre.primaryAxisSizingMode === 'AUTO' && cadre.counterAxisSizingMode === 'FIXED' && cadre.counterAxisAlignItems === 'CENTER'
    && proche(cadre.height, m.hauteur) && proche(cadre.itemSpacing, m.ecart)
    && proche(cadre.paddingTop, 0) && proche(cadre.paddingBottom, 0) && proche(cadre.paddingLeft, m.margeGauche) && proche(cadre.paddingRight, m.margeDroite)
    && proche(cadre.cornerRadius, m.rayon) && memeCouleur(cadre.fills, c.fond) && memeCouleur(cadre.strokes, c.contour)
    && proche(cadre.strokeWeight, m.contour) && cadre.strokeAlign === 'INSIDE'
    && enfants.length === attendus
    && logo !== undefined && logo.type === 'FRAME' && proche(logo.width, m.logo) && proche(logo.height, m.logo)
    && forme(enfants[1], 'ELLIPSE', m.point, m.point, c.point[marque.ton])
    && texte(enfants[2], marque.titre, POLICE_DU_TITRE, c.titre)
    && (marque.detail === null
      || (forme(enfants[3], 'RECTANGLE', m.traitLargeur, m.traitHauteur, c.trait) && texte(enfants[4], marque.detail, POLICE_DU_DETAIL, c.detail)));
}

/**
 * Pose un témoin complet dans `parent`. Il est construit hors du document et rattaché en dernier : une écriture refusée avant le
 * rattachement ne laisse rien sur la page. `ancien` : le témoin qu'il remplace, dont il reprend la place, le nom et le verrou, et que la
 * fin de la pose retire ; un échec laisse l'ancien tel quel.
 */
function poserLeTemoin(api: PortDeLaMarque, composant: NoeudMarque, parent: ConteneurDeLaMarque, marque: MarqueAPoser, signaler: SignalerLesNoeuds, ancien?: CadreDeLaMarque): void {
  const cadre = construireLeCadre(api, marque, signaler);
  try {
    cadre.setSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN, composant.id);
    if (cadre.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN) !== composant.id) throw new Error('donnée du témoin non rangée');
    if (ancien) {
      cadre.name = ancien.name;
      cadre.locked = ancien.locked;
    } else {
      cadre.locked = true;
    }
    parent.appendChild(cadre);
    // Dans une mise en page automatique, le témoin sort de la grille : il ne déplace aucun frère du composant.
    if (ancien?.layoutPositioning === 'ABSOLUTE' || (parent.layoutMode !== undefined && parent.layoutMode !== 'NONE')) cadre.layoutPositioning = 'ABSOLUTE';
    cadre.x = ancien ? ancien.x : composant.x;
    cadre.y = ancien ? ancien.y : composant.y - MESURES_DE_LA_MARQUE.hauteur - ECART_AU_COMPOSANT;
  } catch (erreur) {
    retirer(cadre);
    throw erreur;
  }
  if (ancien) {
    // Les identifiants se relèvent avant le retrait : un nœud retiré ne donne plus ses enfants.
    signaler(identifiants(ancien));
    retirer(ancien);
  }
}

function ecrireLeTemoin(api: PortDeLaMarque, composant: NoeudMarque, page: ConteneurDeLaMarque, marque: MarqueAPoser, signaler: SignalerLesNoeuds): ResultatDeLaMarque['temoin'] {
  try {
    const parent = composant.parent;
    if (!parent) return 'refuse';
    const existants = temoinsDe(page, composant.id);
    if (existants.length === 0) {
      poserLeTemoin(api, composant, parent, marque, signaler);
      return 'cree';
    }
    let change = false;
    for (const cadre of existants) {
      if (estConforme(cadre, marque)) continue;
      // Le témoin remplacé reste là où le designer l'a rangé : son parent actuel, pas celui du composant.
      poserLeTemoin(api, composant, (cadre.parent ?? parent) as ConteneurDeLaMarque, marque, signaler, cadre);
      change = true;
    }
    return change ? 'mis-a-jour' : 'inchange';
  } catch {
    return 'refuse';
  }
}

function ecrireLaRelance(composant: NoeudMarque, marque: MarqueAPoser): ResultatDeLaMarque['relance'] {
  try {
    const actuel = composant.getRelaunchData();
    if (Object.keys(actuel).length === 1 && actuel[COMMANDE_D_OUVERTURE] === marque.relance) return 'inchangee';
    composant.setRelaunchData({ [COMMANDE_D_OUVERTURE]: marque.relance });
    return 'ecrite';
  } catch {
    return 'refusee';
  }
}

/**
 * Pose la marque du composant `marque.noeud`. `encore` est la garde de génération du sceau : elle se relit après les lectures
 * asynchrones, juste avant d'écrire. La relaunch data et le témoin sont indépendants : une police qui ne charge pas ou une création
 * refusée n'empêche pas le bouton de relance. `signaler` reçoit, de façon synchrone, les identifiants de chaque nœud créé ou retiré.
 */
export async function poserLaMarque(api: PortDeLaMarque, marque: MarqueAPoser, encore: () => boolean, signaler: SignalerLesNoeuds = () => {}): Promise<ResultatDeLaMarque> {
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
  const policesChargees = await Promise.all([POLICE_DU_TITRE, POLICE_DU_DETAIL].map((police) => api.loadFontAsync(police))).then(() => true, () => false);
  if (!encore() || !estUcm(api)) return AUCUNE;
  const relance = ecrireLaRelance(composant, marque);
  const temoin = policesChargees && page ? ecrireLeTemoin(api, composant, page, marque, signaler) : 'refuse';
  return { temoin, relance };
}
