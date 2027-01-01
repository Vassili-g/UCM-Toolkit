/**
 * Ce que la découpe d'un cadre (« Clip content ») retire du rendu de ses enfants : le contrat ne la publie pas.
 *
 * Figma active ce réglage sur chaque nouveau cadre. Il ne compte donc que s'il coupe quelque chose : un enfant qui sort du rectangle
 * du cadre, ou un enfant peint qui couvre un de ses coins arrondis.
 */
import { peintureVisible } from '@ucm-kit/core/controles';

type Calque = Readonly<Record<string, unknown>>;
type Matrice = readonly [readonly [number, number, number], readonly [number, number, number]];
/** Un disque : le centre de l'arc d'un coin et son rayon, nul pour un coin carré. */
type Disque = readonly [x: number, y: number, rayon: number];

/** Les lectures de Figma portent un bruit de flottant sous ce seuil, en pixels. */
const BRUIT = 0.01;
/** Un arc qui retire moins d'un demi-pixel d'un enfant ne se voit pas. */
const COUPE_INVISIBLE = 0.5;
const COINS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'] as const;
/** Les types que leur boîte arrondie dessine entièrement. Un texte ou un tracé laisse ses coins vides. */
const TYPES_EN_BOITE: ReadonlySet<unknown> = new Set(['FRAME', 'COMPONENT', 'INSTANCE', 'SLOT', 'RECTANGLE', 'ELLIPSE']);

const nombre = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);
const enfantsVisibles = (n: Calque): Calque[] => (Array.isArray(n.children) ? (n.children as Calque[]).filter((enfant) => enfant.visible !== false) : []);

/** La place d'un calque dans le cadre qui le contient ; `null` quand Figma n'en expose rien. */
function placeDe(n: Calque): Matrice | null {
  const t = n.relativeTransform;
  if (Array.isArray(t) && t.length === 2 && t.every((ligne) => Array.isArray(ligne) && ligne.length === 3 && ligne.every(nombre))) return t as unknown as Matrice;
  return nombre(n.x) && nombre(n.y) ? [[1, 0, n.x], [0, 1, n.y]] : null;
}

const point = (m: Matrice, x: number, y: number): [number, number] => [m[0][0] * x + m[0][1] * y + m[0][2], m[1][0] * x + m[1][1] * y + m[1][2]];

function composer(m: Matrice, n: Matrice): Matrice {
  const ligne = (i: 0 | 1): [number, number, number] => [
    m[i][0] * n[0][0] + m[i][1] * n[1][0], m[i][0] * n[0][1] + m[i][1] * n[1][1], m[i][0] * n[0][2] + m[i][1] * n[1][2] + m[i][2],
  ];
  return [ligne(0), ligne(1)];
}

/**
 * Vrai si un enfant visible sort des bornes du cadre, d'au moins un centième de pixel. Un cadre intérieur qui ne rogne pas laisse
 * sortir ses propres enfants : ceux qui portent une peinture comptent aussi, un groupe par la peinture de ses enfants.
 */
export function unEnfantDeborde(n: Calque): boolean {
  const { width: largeur, height: hauteur } = n;
  if (!nombre(largeur) || !nombre(hauteur)) return false;
  const sort = (enfant: Calque, repere: Matrice): boolean => {
    const { width, height } = enfant;
    return nombre(width) && nombre(height) && [[0, 0], [width, 0], [width, height], [0, height]].some(([cx, cy]) => {
      const [x, y] = point(repere, cx, cy);
      return x < -BRUIT || y < -BRUIT || x > largeur + BRUIT || y > hauteur + BRUIT;
    });
  };
  const deborde = (parent: Calque, repere: Matrice, direct: boolean): boolean => enfantsVisibles(parent).some((enfant) => {
    const place = placeDe(enfant);
    if (!place || enfant.opacity === 0) return false;
    const dansLeCadre = composer(repere, place);
    if ((direct || porteUnePeinture(enfant)) && sort(enfant, dansLeCadre)) return true;
    // La boîte d'un groupe contient déjà ses enfants ; un cadre qui rogne dit sa propre perte.
    if (enfant.type === 'GROUP' || enfant.clipsContent === true) return false;
    // Figma place l'enfant d'une opération booléenne dans le repère du cadre qui la contient, comme celui d'un groupe.
    return deborde(enfant, enfant.type === 'BOOLEAN_OPERATION' ? repere : dansLeCadre, false);
  });
  return deborde(n, [[1, 0, 0], [0, 1, 0]], true);
}

/** Les quatre rayons dessinés, du coin haut gauche au coin bas gauche. Deux rayons trop grands pour un côté se réduisent ensemble. */
function rayonsDe(n: Calque, largeur: number, hauteur: number): readonly number[] {
  if (n.type === 'ELLIPSE') return COINS.map(() => Math.min(largeur, hauteur) / 2);
  const lus = COINS.map((coin) => (nombre(n[coin]) ? n[coin] : nombre(n.cornerRadius) ? n.cornerRadius : 0));
  const [hg, hd, bd, bg] = lus;
  const facteur = Math.min(1, ...([[largeur, hg + hd], [largeur, bg + bd], [hauteur, hg + bg], [hauteur, hd + bd]]
    .map(([cote, somme]) => (somme > 0 ? cote / somme : 1))));
  return lus.map((rayon) => rayon * facteur);
}

/** Les disques des quatre coins d'un calque : sa boîte arrondie est leur enveloppe, même tournée. */
function disquesDe(n: Calque, place: Matrice): Disque[] {
  const { width: largeur, height: hauteur } = n;
  if (!nombre(largeur) || !nombre(hauteur)) return [];
  const [hg, hd, bd, bg] = rayonsDe(n, largeur, hauteur);
  return ([[hg, hg, hg], [largeur - hd, hd, hd], [largeur - bd, hauteur - bd, bd], [bg, hauteur - bg, bg]] as const)
    .map(([x, y, rayon]) => [...point(place, x, y), rayon] as const);
}

const aUnePeinture = (n: Calque): boolean => ['fills', 'strokes'].some((champ) => {
  const peintures = n[champ];
  return Array.isArray(peintures) && peintures.some((peinture: { visible?: boolean; opacity?: number }) => peintureVisible(peinture));
});

/** Un groupe n'a pas de peinture à lui : il en porte une si un de ses enfants visibles en porte une. */
const porteUnePeinture = (n: Calque): boolean => aUnePeinture(n) || (n.type === 'GROUP' && enfantsVisibles(n).some(porteUnePeinture));

/**
 * Les disques des calques peints sous `n`, dans le repère du cadre. Un calque sans peinture laisse voir ses enfants. Un cadre
 * intérieur arrondi qui rogne ne se descend pas : sa propre perte dit ses coins.
 */
function disquesPeints(n: Calque, repere: Matrice): Disque[] {
  return enfantsVisibles(n).flatMap((enfant) => {
    const place = placeDe(enfant);
    if (!place || enfant.opacity === 0 || enfant.isMask === true) return [];
    // Figma place l'enfant d'un groupe d'après le cadre qui contient le groupe.
    if (enfant.type === 'GROUP') return disquesPeints(enfant, repere);
    if (!TYPES_EN_BOITE.has(enfant.type)) return [];
    const dansLeCadre = composer(repere, place);
    if (aUnePeinture(enfant)) return disquesDe(enfant, dansLeCadre);
    const { width, height } = enfant;
    const rogneSesCoins = enfant.clipsContent === true && nombre(width) && nombre(height) && rayonsDe(enfant, width, height).some((rayon) => rayon > 0);
    return rogneSesCoins ? [] : disquesPeints(enfant, dansLeCadre);
  });
}

/** Vrai si un enfant peint couvre un coin arrondi du cadre au-delà de son arc. */
export function unEnfantCouvreUnCoinArrondi(n: Calque): boolean {
  const { width: largeur, height: hauteur } = n;
  if (!nombre(largeur) || !nombre(hauteur)) return false;
  const rayons = rayonsDe(n, largeur, hauteur);
  if (rayons.every((rayon) => rayon <= 0)) return false;
  const disques = disquesPeints(n, [[1, 0, 0], [0, 1, 0]]);
  return rayons.some((arc, coin) => disques.some(([x, y, rayon]) => {
    // Les distances du centre du disque au centre de l'arc, positives vers le coin.
    const versX = coin === 0 || coin === 3 ? arc - x : x - (largeur - arc);
    const versY = coin < 2 ? arc - y : y - (hauteur - arc);
    return versX > 0 && versY > 0 && Math.hypot(versX, versY) + rayon > arc + COUPE_INVISIBLE;
  }));
}
