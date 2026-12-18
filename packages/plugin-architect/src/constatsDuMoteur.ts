/**
 * Les points à corriger du moteur de l'exporteur, traduits en `Constat` du kit.
 * En structure libre, C41 vient des suppressions prouvées dans le relevé, indépendamment des phrases du moteur.
 *
 * Le moteur ne donne aucun code à ses points : il les range par geste
 * (`FamilleDePoint`) et par phrase. La table ci-dessous dit quel code C30, C34,
 * C35, C41, C42 ou C44 chaque règle prend, dans l'ordre où elle s'applique. Le
 * code suit le sens du point : les mots que la table cherche se lisent dans le
 * titre sans les noms entre « », que le designer a écrits (un calque nommé
 * « masqué » ne rend pas son point C35). Un point qu'aucune règle ne reconnaît
 * garde son contenu : il devient un constat C42, famille `export`, type
 * `verifier`, avec ses faits.
 *
 * Un point de variable (C30, C41) prend la famille de ce qu'il lie : tailles
 * pour une marge, un espacement, un rayon ou une épaisseur, typographie pour un
 * style de texte, tokens pour une opacité ou un effet, liaisons pour une
 * couleur. Le panneau le range dans l'élément de cette famille.
 *
 * Le moteur place un point sur des nœuds de Figma, sans dire s'ils sont des
 * variants ou des calques : un nœud qui est un variant du relevé va dans
 * `variants`, les autres dans `layers`.
 */
import type { CodeDeConstat, Constat, ReleveDeComposant, TypeDAlerte } from '@ucm-kit/core/controles';
import { natureDuChamp } from '@ucm-kit/core/referentiel';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import type { FamilleDePoint } from 'ucm-plugin-socle/src/composant/contract/famillesDePoint';
import { fieldLabel } from 'ucm-plugin-socle/src/composant/contract/nodeBindings';
import { sorteDuPointDeRegles } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { cleDeRegle } from 'ucm-plugin-socle/src/composant/contract/rulesModel';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { PREFIXE_DES_CONSTATS_DU_MOTEUR } from './messages/commun';

/** Les codes que la table donne à un point du moteur ; chacun figure au catalogue des codes du kit (`CODES_DES_CONSTATS`). */
type CodeDuMoteur = Extract<CodeDeConstat, 'C30' | 'C34' | 'C35' | 'C41' | 'C42' | 'C44'>;

interface Regle {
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
const titreSansLesNoms = (titre: string): string => titre.replace(/«[^»]*»/g, '');

const CODE_DU_POINT_INCONNU: CodeDuMoteur = 'C42';

/** Le geste d'un C30 en structure libre, à la place de « Reliez-la à une variable, puis réexportez » du moteur. */
export const ACTION_DU_C30_LIBRE = 'Une valeur écrite en dur peut rester ainsi. Liez-la à une variable si elle doit suivre vos tokens.';

function regleDe(point: PointACorriger): Regle | null {
  const titre = titreSansLesNoms(point.titre);
  const elements = (point.elements ?? []).join(' ');
  return TABLE_DU_MOTEUR.find((regle) => regle.depuis === point.famille
    && ((!regle.titre && !regle.elements) || regle.titre?.test(titre) || regle.elements?.test(elements))) ?? null;
}

/** Le champ de texte qu'un titre du moteur nomme avec ses mots, ou null ; `natureDuChamp` décide ensuite de sa nature. */
function champDeTexteDuTitre(nu: string): string | null {
  if (/\bfont\b/i.test(nu) || /style de /i.test(nu) && /texte/i.test(nu) || /\btext style/i.test(nu)) return 'fontFamily';
  if (/line ?height/i.test(nu)) return 'lineHeight';
  if (/letter ?spacing/i.test(nu)) return 'letterSpacing';
  return null;
}

/** La famille de ce qu'un point de variable lie, lue sur son titre sans les noms entre « ». */
function familleDeLaVariable(titre: string): Constat['famille'] {
  const nu = titreSansLesNoms(titre);
  if (/\b(?:opacity|opacité)\b|effet|effect/i.test(nu)) return 'tokens';
  if (natureDuChamp(champDeTexteDuTitre(nu) ?? '', 'FLOAT') === 'typographie') return 'typographie';
  if (/padding|\bgap\b|radius|stroke ?weight|(?:min|max)(?:width|height)|\bwidth\b|\bheight\b|spacing/i.test(nu)) return 'tailles';
  return 'liaisons';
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

/**
 * Les constats d'un export du moteur, un par phrase distincte. `variants` sont
 * les identifiants des variants du relevé.
 *
 * L'identifiant vient du contenu (titre, nœuds, éléments), jamais du rang des
 * phrases : Ignorer le range dans le document, et le moteur peut changer d'ordre
 * d'une analyse à l'autre. Deux points distincts n'ont donc aucun suffixe. Deux
 * phrases que le titre, les nœuds et les éléments ne distinguent pas (seuls
 * l'impact ou l'action diffèrent) prennent un rang dans l'ordre de leur texte,
 * non de leur arrivée.
 */
export function constatsDuMoteur(moteur: Pick<ResultatInterne, 'warnings' | 'parties' | 'localisations'>, variants: ReadonlySet<string> = new Set(), options?: { readonly releve: ReleveDeComposant; readonly architectureUcm: boolean }): Constat[] {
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
  const constats = entrees.map(({ phrase, point, regle, noeuds, code, base }): Constat => {
    const faits: Record<string, string | number> = point
      ? { titre: point.titre, impact: point.impact, action: point.action, geste: point.famille, ...(point.calque ? { calque: point.calque } : {}), ...(point.elements?.length ? { elements: point.elements.join(', ') } : {}), ...(point.destinations?.length ? { destinations: JSON.stringify(point.destinations) } : {}) }
      : { message: phrase };
    const rang = rangDe(base, phrase);
    return {
      id: (jumelles.get(base)?.length ?? 1) === 1 || rang === 1 ? base : `${base}:${rang}`,
      code,
      type: point?.severite === 'danger' ? 'bloquant' : regle?.type ?? 'verifier',
      famille: point && (code === 'C30' || code === 'C41') ? familleDeLaVariable(point.titre) : regle?.famille ?? 'export',
      variants: noeuds.filter((id) => variants.has(id)),
      layers: noeuds.filter((id) => !variants.has(id)),
      faits,
      ...(regle?.gardable ? { gardable: true as const } : {}),
    };
  });
  if (!options || options.architectureUcm) return constats;
  // Hors UCM, une valeur en dur peut se publier telle quelle : C30 garde le fait, à vérifier, sans l'obligation UCM de tout lier. Le champ
  // d'un style d'effets se juge au mode Tokens (C95) : le mode Composant ne le redit pas.
  const libres = constats.flatMap((constat): Constat[] => {
    if (constat.code !== 'C30') return [constat];
    if (/^Style d’effets «/.test(String(constat.faits.titre ?? ''))) return [];
    return [constat.type === 'bloquant' ? constat : { ...constat, type: 'verifier', faits: { ...constat.faits, action: ACTION_DU_C30_LIBRE } }];
  });
  const suppressions: Constat[] = options.releve.variants.flatMap((variant) => variant.layers.flatMap((layer) => layer.liaisons.flatMap((liaison): Constat[] => {
    if (liaison.lecture !== 'supprimee') return [];
    const cible = liaison.surcharge ?? layer;
    const champ = fieldLabel(liaison.champ);
    return [{
      id: `C41:${JSON.stringify([variant.id, cible.id, liaison.champ, liaison.indice, liaison.plage, liaison.variable.id])}`,
      code: 'C41', type: 'bloquant', famille: familleDeLaVariable(champ), variants: [variant.id], layers: [cible.id],
      faits: { variable: liaison.variable.id, champ: liaison.champ, issue: liaison.lecture, calque: cible.nom,
        titre: `Layer « ${cible.nom} », ${champ} : la variable liée a été supprimée.`,
        action: 'Remplacez la variable liée dans Figma.' },
    }];
  })));
  return [...libres.filter(({ code }) => code !== 'C41'), ...suppressions];
}

/** Les champs Figma qu'un point de variable nomme dans son titre, sans les noms entre « ». */
function champsDuPoint(titre: string): Set<string> {
  const nu = titreSansLesNoms(titre);
  const champs = new Set<string>();
  const ajouter = (motif: RegExp, ...noms: string[]): void => { if (motif.test(nu)) for (const nom of noms) champs.add(nom); };
  ajouter(/\bfills?\b/, 'fills');
  ajouter(/\bstrokes?\b(?! ?weight)/i, 'strokes');
  ajouter(/stroke ?weight/i, 'strokeWeight');
  ajouter(/\bpadding\b/, 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom');
  for (const nom of ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing', 'cornerRadius']) ajouter(new RegExp(`\\b${nom}\\b`), nom);
  ajouter(/vertical gap/, 'counterAxisSpacing');
  if (/(?<!vertical )\bgap\b/.test(nu)) champs.add('itemSpacing');
  ajouter(/\bradius\b/i, 'cornerRadius');
  return champs;
}

/**
 * Retire du moteur ce que le kit ou les règles disent déjà, pour qu'un défaut ne fasse qu'une carte. `constats` est la liste complète
 * de l'analyse, corrections comprises : C25 et C29 n'existent qu'après elles.
 *
 * - Un point C30 tombe quand un C25 ou un C29 porte le même layer (la racine d'un variant comprise) et le même champ (Q-F3-17). Le kit compte même si le designer a
 *   ignoré son constat : Ignorer ne fait pas revenir le doublon (Q-F89-12), car la clé suffit.
 * - Un point C30 de couleur tombe quand chaque calque qu'il nomme est la copie (`I…;<identifiant>`, dans une occurrence) d'un calque que C87 `en-dur`
 *   vise au même champ, chacun par un C87 ou par plusieurs : lier le maître à un token de l'hôte corrige les deux, et C87 le dit (P41, E-4). La perte « couleur non transmise »
 *   reste dans l'Exporter.
 * - Un point C44 qui dit qu'aucune instance de règles n'écrit le composant, qu'un conteneur ne nomme personne, ou qu'aucune règle d'usage
 *   n'est déclarée, tombe quand C43 le dit (Q-09, D23). Sans C43, il reste : il porte alors le geste.
 * - Un point C44 « Règle @prop « X » : aucune propriété de variante » tombe quand un C45 `renommee` ou `sans-propriete` nomme la même
 *   règle (D13) : la carte de C45 dit déjà la cause.
 */
export function sansLesDoublonsDuMoteur(constats: readonly Constat[]): Constat[] {
  const c43 = constats.some((constat) => constat.code === 'C43');
  const jugesParLeKit = constats.filter((constat) => constat.code === 'C25' || constat.code === 'C29');
  const peinturesLibresDites = constats.filter((constat) => constat.code === 'C87' && constat.faits.origine === 'en-dur');
  const reglesDitesParC45 = new Set(constats.flatMap((constat) => {
    if (constat.code !== 'C45' || (constat.faits.ecart !== 'renommee' && constat.faits.ecart !== 'sans-propriete')) return [];
    return [cleDeRegle(String(constat.faits.regle ?? ''))];
  }));
  return constats.filter((constat) => {
    if (constat.code === 'C44') {
      const titre = String(constat.faits.titre ?? '');
      const sorte = sorteDuPointDeRegles(titre);
      if (c43 && (sorte === 'aucune-instance' || sorte === 'orphelin-vide' || sorte === 'orphelin-marque' || sorte === 'usage-absent')) return false;
      return !(sorte === 'prop-sans-propriete' && reglesDitesParC45.has(cleDeRegle(/«\s*(.*?)\s*»/.exec(titre)?.[1] ?? '')));
    }
    if (constat.code !== 'C30') return true;
    const champs = champsDuPoint(String(constat.faits.titre ?? constat.faits.message ?? ''));
    // La racine d'un variant est un layer pour le kit et un variant pour le moteur : le point la nomme dans `variants`.
    const memeCalque = (kit: Constat): boolean => kit.layers.some((layer) => constat.layers.includes(layer) || constat.variants.includes(layer));
    // Une copie du calque dans une occurrence se nomme `I<instance>;<identifiant du calque du maître>`. Un point regroupe les pertes de même
    // phrase de plusieurs maîtres : plusieurs C87 peuvent le couvrir ensemble, chacun pour ses calques.
    const copieDUnePeintureLibre = (champ: string): boolean => constat.layers.length > 0 && constat.layers.every((layer) => layer.includes(';')
      && peinturesLibresDites.some((kit) => String(kit.faits.champ) === champ && kit.layers.includes(layer.slice(layer.lastIndexOf(';') + 1))));
    if ([...champs].some(copieDUnePeintureLibre)) return false;
    return !jugesParLeKit.some((kit) => champs.has(String(kit.faits.champ)) && memeCalque(kit));
  });
}

/**
 * Retire les points du moteur qui jugent un propriétaire que la pièce interne n'a pas (D22) : analysée seule, elle n'expose ni règles ni
 * propriétés de composant. Tombent les points C44 (règles) et le point C42 « aucune propriété de composant n'est définie ». Les points qui
 * jugent le dessin restent : C30 et C41 (liaisons, valeurs en dur), C34 (combinaisons de variants), C35 (calque masqué ou propriété qui ne
 * pilote rien) et les autres C42 (limites d'export).
 */
export function sansLesPointsDUnProprietaire(constats: readonly Constat[]): Constat[] {
  return constats.filter((constat) => {
    if (constat.code === 'C44') return false;
    return !(constat.code === 'C42' && constat.faits.geste === 'proprietes' && /aucune propriété de composant/.test(titreSansLesNoms(String(constat.faits.titre ?? ''))));
  });
}
