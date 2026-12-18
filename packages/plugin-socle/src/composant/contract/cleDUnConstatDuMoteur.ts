/** Les clés persistées des points du moteur, communes à Architect et à l’Exporter. */
import type { CodeDeConstat, Constat, TypeDAlerte } from '@ucm-kit/core/controles';
import type { FamilleDePoint } from './famillesDePoint';
import type { PointACorriger } from './localisation';

export const PREFIXE_DES_CONSTATS_DU_MOTEUR = 'moteur:';

/** Les codes que la table donne à un point du moteur ; chacun figure au catalogue des codes du kit (`CODES_DES_CONSTATS`). */
type CodeDuMoteur = Extract<CodeDeConstat, 'C30' | 'C34' | 'C35' | 'C41' | 'C42' | 'C44'>;

export interface Regle {
  readonly code: CodeDuMoteur;
  readonly famille: Constat['famille'];
  readonly type: TypeDAlerte;
  /** La famille du point dans le moteur. */
  readonly depuis: FamilleDePoint;
  /** Restreint la règle au titre du point sans ses noms entre « ». Absent avec `elements` : tout point de la famille. */
  readonly titre?: RegExp;
  /** Restreint la règle aux éléments du point. Un des deux motifs suffit. */
  readonly elements?: RegExp;
  /** Le constat peut se garder tel quel : l'état relevé peut être voulu, et le contrat décrit chaque variant exactement. */
  readonly gardable?: true;
}

const VARIABLE_INTROUVABLE = /[Vv]ariable introuvable/;

/** L'ordre compte : la première règle qui reconnaît le point l'emporte. */
export const TABLE_DU_MOTEUR: readonly Regle[] = [
  { code: 'C41', famille: 'liaisons', type: 'bloquant', depuis: 'variables', titre: VARIABLE_INTROUVABLE, elements: VARIABLE_INTROUVABLE },
  { code: 'C30', famille: 'liaisons', type: 'corriger', depuis: 'variables' },
  { code: 'C35', famille: 'visibilite', type: 'verifier', depuis: 'disposition', titre: /masqué/ },
  { code: 'C35', famille: 'visibilite', type: 'verifier', depuis: 'proprietes', titre: /pilote/ },
  // « Aucun variant » est un contrat déjà vide : bloquant. « Aucune propriété » et les collisions de noms, sans règle ici, tombent en C42 à vérifier.
  { code: 'C42', famille: 'export', type: 'bloquant', depuis: 'proprietes', titre: /aucun variant/ },
  // Une instance absente de certains variants n'y fait rien agir : le contrat les décrit exactement, l'absence peut être voulue (Garder).
  { code: 'C42', famille: 'export', type: 'verifier', depuis: 'proprietes', titre: /n’est que dans \d+ variants? sur \d+/, gardable: true },
  { code: 'C34', famille: 'variants', type: 'verifier', depuis: 'proprietes', titre: /n['’](?:a|ont) pas de variant|n['’]est pas reconnu|s['’]écrit/ },
  { code: 'C42', famille: 'export', type: 'verifier', depuis: 'non-exportes' },
  { code: 'C44', famille: 'regles', type: 'corriger', depuis: 'regles' },
];

/** Le titre d'un point sans les noms que le designer a écrits entre « et ». */
export const titreSansLesNoms = (titre: string): string => titre.replace(/«[^»]*»/g, '');

const CODE_DU_POINT_INCONNU: CodeDuMoteur = 'C42';

function regleDe(point: PointACorriger): Regle | null {
  const titre = titreSansLesNoms(point.titre);
  const elements = (point.elements ?? []).join(' ');
  return TABLE_DU_MOTEUR.find((regle) => regle.depuis === point.famille
    && ((!regle.titre && !regle.elements) || regle.titre?.test(titre) || regle.elements?.test(elements))) ?? null;
}

/** FNV-1a 32 bits, en base 36 : une empreinte courte et stable du contenu d'un point. */
function empreinte(texte: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i += 1) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Les canaux que les deux lecteurs reçoivent du moteur, avant tout filtrage. */
export interface PointsDuMoteur {
  readonly warnings: readonly string[];
  readonly parties: ReadonlyMap<string, PointACorriger>;
  readonly localisations: ReadonlyMap<string, readonly string[]>;
}

/** Déduplique les phrases et attribue le rang des jumelles selon leur texte, sans dépendre de leur ordre d’arrivée. */
export function constatsIdentifiesDuMoteur(moteur: PointsDuMoteur) {
  const entrees = [...new Set(moteur.warnings)].map((phrase) => {
    const point = moteur.parties.get(phrase);
    const regle = point ? regleDe(point) : null;
    const noeuds = moteur.localisations.get(phrase) ?? [];
    const code = regle?.code ?? CODE_DU_POINT_INCONNU;
    const elements = [...(point?.elements ?? [])].sort().join('\u001f');
    const base = `${PREFIXE_DES_CONSTATS_DU_MOTEUR}${code}:${empreinte(`${point?.titre ?? phrase}|${[...noeuds].sort().join(',')}${elements === '' ? '' : `|${elements}`}`)}`;
    return { phrase, point, regle, noeuds, code, base };
  });
  const jumelles = new Map<string, string[]>();
  for (const { base, phrase } of entrees) jumelles.set(base, [...(jumelles.get(base) ?? []), phrase]);
  const rangDe = (base: string, phrase: string): number => [...(jumelles.get(base) ?? [])].sort().indexOf(phrase) + 1;
  return entrees.map(({ base, ...entree }) => {
    const rang = rangDe(base, entree.phrase);
    return { ...entree, id: rang === 1 ? base : `${base}:${rang}` };
  });
}
