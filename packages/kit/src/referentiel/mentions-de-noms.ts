/**
 * Les mentions qu'on construit depuis des noms écrits : un variant (`Teinte=Primaire, Forme=Ronde`), un layer connu par son nom, les
 * modes d'une étiquette de mesure (`Components en Mode 1, Theme en Dark`). Les règles d'une mention (valeurs communes, préfixe de
 * propriété, porteurs, modes) sont dans `mentions.ts` ; ce fichier seulement construit leur entrée à partir de ce qu'un panneau connaît,
 * sans relevé : les phrases des constats (`controles/phrasesDesConstats.ts`) et les cartes d'UCM Architect passent par lui.
 *
 * Un panneau connaît les variants par leur nom, dans l'ordre où le sandbox les rend : les propriétés du jeu se lisent dans cet ordre,
 * comme la section Variants de la vue Composant.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */
import { mentionDeLayer, mentionDeMode, mentionDeVariantes, type JeuDeMention, type Mention, type ModeDeCombinaison, type VariantDeMention } from './mentions.js';

/** Un variant que le panneau connaît : son identifiant et son nom de Figma. */
export interface VariantDuJeu {
  readonly id: string;
  readonly nom: string;
}

/** Les paires `Propriété=valeur` d'un nom de variant, dans l'ordre du nom. Vide quand un morceau n'a pas la forme, valeur absente comprise (`Severity=`) : une mention n'a pas de segment vide. */
export function pairesDuNom(nom: string): Array<[string, string]> {
  const paires: Array<[string, string]> = [];
  for (const morceau of nom.split(',')) {
    const egal = morceau.indexOf('=');
    if (egal <= 0) return [];
    const valeur = morceau.slice(egal + 1).trim();
    if (valeur === '') return [];
    paires.push([morceau.slice(0, egal).trim(), valeur]);
  }
  return paires;
}

const jeux = new WeakMap<readonly VariantDuJeu[], Map<string, JeuDeMention | null>>();

/**
 * Le jeu de variants d'un composant, tiré des noms de ses variants. `null` quand aucun nom n'a la forme `Propriété=valeur` : le composant
 * n'a pas de variants à citer. Les propriétés suivent l'ordre où leurs valeurs apparaissent.
 */
export function jeuDeMention(composant: string, variants: readonly VariantDuJeu[]): JeuDeMention | null {
  const parComposant = jeux.get(variants) ?? new Map<string, JeuDeMention | null>();
  jeux.set(variants, parComposant);
  if (parComposant.has(composant)) return parComposant.get(composant) ?? null;
  const proprietes = new Map<string, string[]>();
  const tous: VariantDeMention[] = [];
  for (const variant of variants) {
    const paires = pairesDuNom(variant.nom);
    if (paires.length === 0) continue;
    for (const [nom, valeur] of paires) {
      const valeurs = proprietes.get(nom) ?? [];
      if (!valeurs.includes(valeur)) valeurs.push(valeur);
      proprietes.set(nom, valeurs);
    }
    tous.push({ valeurs: Object.fromEntries(paires) });
  }
  const jeu: JeuDeMention | null = proprietes.size === 0 ? null : {
    jeu: { nom: composant },
    proprietes: [...proprietes].map(([nom, valeurs]) => ({ nom, type: 'VARIANT' as const, valeurs, defaut: valeurs[0] })),
    variants: tous,
  };
  parComposant.set(composant, jeu);
  return jeu;
}

/** La variante qu'un nom de variant désigne : ses paires, dans le jeu. */
function variantDeNom(nom: string): VariantDeMention | null {
  const paires = pairesDuNom(nom);
  return paires.length === 0 ? null : { valeurs: Object.fromEntries(paires) };
}

/**
 * La mention de ces variants d'un composant. Sans nom, tout le jeu : le constat vise chaque variante, ou le composant seul quand il n'a pas
 * de variants. `null` quand le jeu n'a pas de variants lisibles et qu'un nom autre que celui du composant est donné, ou qu'aucun nom ne se lit :
 * l'appelant garde alors le texte qu'il écrivait.
 */
export function mentionDesVariants(composant: string, variants: readonly VariantDuJeu[], noms: readonly string[]): Mention | null {
  const jeu = jeuDeMention(composant, variants);
  // Un composant sans variants n'a que lui-même pour variante : un constat sans variante, ou qui nomme le composant, le vise seul, et le kit le cite par son nom.
  if (jeu === null) return noms.every((nom) => nom === composant) ? mentionDeVariantes({ jeu: { nom: composant }, proprietes: [], variants: [] }, []) : null;
  if (noms.length === 0) return mentionDeVariantes(jeu, jeu.variants);
  const citees = noms.flatMap((nom) => { const variant = variantDeNom(nom); return variant === null ? [] : [variant]; });
  return citees.length === 0 ? null : mentionDeVariantes(jeu, citees);
}

/** La mention d'une variante écrite comme Figma la nomme (`Teinte=Primaire, Forme=Ronde`), ou `null` quand le jeu ne la lit pas. */
export function mentionDUneVariante(composant: string, variants: readonly VariantDuJeu[], nom: string): Mention | null {
  const variant = variantDeNom(nom);
  if (variant === null) return null;
  const connu = jeuDeMention(composant, variants);
  const jeu = connu !== null && Object.entries(variant.valeurs).every(([nom, valeur]) => connu.proprietes.some((p) => p.nom === nom && p.valeurs?.includes(valeur)))
    ? connu : jeuDeMention(composant, [...variants, { id: 'citation', nom }]);
  return jeu === null || variant === null ? null : mentionDeVariantes(jeu, [variant]);
}

/** Sans relevé, le kit cite le nom et le type connus, sans inventer de porteur. Un type inconnu (vide) ne pose aucun signe. */
export function mentionDuLayerNomme(nom: string, type = ''): Mention {
  return mentionDeLayer({ variants: [] }, {
    id: 'citation', nom, type, parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
  });
}

/** Le caractère sans largeur (U+2060) qui protège une virgule ou un « en » écrits dans un nom : la phrase s'affiche telle quelle, et le découpage l'ignore. */
const PROTECTION = '\u2060';

/** La part d'étiquette d'une collection : « Theme en Light ». `modesDeLEtiquette` la relit sans perte, quels que soient les deux noms. */
export function etiquetteDUnMode(collection: string, mode: string): string {
  const proteger = (nom: string): string => nom.replace(/,(?= |$)/g, `,${PROTECTION}`).replace(/(^| )en(?= )/g, `$1${PROTECTION}en`);
  return `${proteger(collection)} en ${proteger(mode)}`;
}

/** Les collections et les modes d'une étiquette de mesure : « Components en Mode 1, Theme en Dark ». Sans « en », le mode seul. */
export function modesDeLEtiquette(etiquette: string): { collection: string; mode: string }[] {
  return etiquette.split(', ').filter((partie) => partie !== '').map((partie) => {
    const rang = partie.lastIndexOf(' en ');
    const lire = (nom: string): string => nom.split(PROTECTION).join('');
    return rang < 0 ? { collection: '', mode: lire(partie) } : { collection: lire(partie.slice(0, rang)), mode: lire(partie.slice(rang + 4)) };
  });
}

/**
 * La mention des modes d'une mesure. Le kit n'écrit dans l'étiquette que les collections dont le mode change d'une combinaison mesurée
 * à l'autre (`combinaisonsDeModes` de `controles/accessibilite.ts`) : chaque collection de l'étiquette compte donc plusieurs modes et
 * change le résultat. Un panneau ne refait pas ce tri.
 */
export function mentionDesModes(etiquette: string | null): Mention | null {
  if (etiquette === null) return null;
  const combinaison: ModeDeCombinaison[] = modesDeLEtiquette(etiquette)
    .map(({ collection, mode }) => ({ collection, mode, modesDeLaCollection: 2, changeLeResultat: true }));
  return mentionDeMode(combinaison);
}

/** La mention d'un mode par son seul nom, tel que Figma le donne. `mentionDesModes` lit une étiquette de mesure, qu'elle coupe à « en » et aux virgules. */
export const mentionDuModeNomme = (nom: string): Mention | null => (nom === '' ? null : mentionDeMode([{ collection: '', mode: nom, modesDeLaCollection: 2, changeLeResultat: true }]));

/** Le texte d'une mention pour un nom accessible : ses segments, séparés d'une espace. */
export const texteDeLaMention = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join(' ');
