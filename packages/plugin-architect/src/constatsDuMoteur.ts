/**
 * Les points à corriger du moteur de l'exporteur, traduits en `Constat` du kit.
 * En structure libre, C41 vient des suppressions prouvées dans le relevé, indépendamment des phrases du moteur.
 *
 * Le moteur ne donne aucun code à ses points : il les range par geste
 * (`FamilleDePoint`) et par phrase. La table du socle dit quel code C30, C34,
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
import type { Constat, ReleveDeComposant } from '@ucm-kit/core/controles';
import { natureDuChamp } from '@ucm-kit/core/referentiel';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { fieldLabel } from 'ucm-plugin-socle/src/composant/contract/nodeBindings';
import { sorteDuPointDeRegles } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { cleDeRegle } from 'ucm-plugin-socle/src/composant/contract/rulesModel';
import { CODES_DES_PERTES_DE_PIECE, constatsGardablesDuMoteur, titreSansLesNoms } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
export { TABLE_DU_MOTEUR } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';

import { ACTION_DU_C30_LIBRE } from './ui/textes/stylesEnDur';
export { ACTION_DU_C30_LIBRE };

/** Le champ de texte qu'un titre du moteur nomme avec ses mots, ou null ; `natureDuChamp` décide ensuite de sa nature. */
function champDeTexteDuTitre(nu: string): string | null {
  if (/\bfont\b/i.test(nu) || /style de /i.test(nu) && /texte/i.test(nu) || /\btext style/i.test(nu)) return 'fontFamily';
  if (/line ?height/i.test(nu)) return 'lineHeight';
  if (/letter ?spacing/i.test(nu)) return 'letterSpacing';
  return null;
}

/** La famille de ce qu'un point de variable lie, lue sur son titre sans les noms entre « ». */
function familleDeLaVariable(titre: string, calque?: string): Constat['famille'] {
  const nu = titreSansLesNoms(titre, calque);
  if (/\b(?:opacity|opacité)\b|effet|effect/i.test(nu)) return 'tokens';
  if (natureDuChamp(champDeTexteDuTitre(nu) ?? '', 'FLOAT') === 'typographie') return 'typographie';
  if (/padding|\bgap\b|radius|stroke ?weight|(?:min|max)(?:width|height)|\bwidth\b|\bheight\b|spacing/i.test(nu)) return 'tailles';
  return 'liaisons';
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
export function constatsDuMoteur(moteur: Pick<ResultatInterne, 'warnings' | 'parties' | 'localisations' | 'pertesDesPieces'>, variants: ReadonlySet<string> = new Set(), options?: { readonly releve: ReleveDeComposant; readonly architectureUcm: boolean }): Constat[] {
  const { points, pertes } = constatsGardablesDuMoteur(moteur);
  const constats = points.map(({ phrase, point, regle, noeuds, code, id, modeForce }): Constat => {
    if (point && modeForce) {
      return { id, code: CODES_DES_PERTES_DE_PIECE['mode-force'], type: 'verifier', famille: 'export',
        variants: noeuds.filter((id) => variants.has(id)), layers: noeuds.filter((id) => !variants.has(id)),
        gardable: true, faits: { titre: point.titre, perteDePiece: 1 } };
    }
    const faits: Record<string, string | number> = point
      ? { titre: point.titre, impact: point.impact, action: point.action, geste: point.famille, ...(point.calque ? { calque: point.calque } : {}), ...(point.elements?.length ? { elements: point.elements.join(', ') } : {}), ...(point.destinations?.length ? { destinations: JSON.stringify(point.destinations) } : {}) }
      : { message: phrase };
    return {
      id,
      code,
      type: point?.severite === 'danger' ? 'bloquant' : regle?.type ?? 'verifier',
      famille: point && (code === 'C30' || code === 'C41') ? familleDeLaVariable(point.titre, point.calque) : regle?.famille ?? 'export',
      variants: noeuds.filter((id) => variants.has(id)),
      layers: noeuds.filter((id) => !variants.has(id)),
      faits,
      ...(regle?.gardable ? { gardable: true as const } : {}),
    };
  });
  for (const { id, code, point, variants: variantesDeLaPerte, layers } of pertes) {
    constats.push({ id, code,
      type: 'verifier', famille: 'export', variants: variantesDeLaPerte, layers, gardable: true,
      faits: { titre: point.titre, propriete: point.propriete ?? '', perteDePiece: 1 } });
  }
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
      code: 'C41', type: 'bloquant', famille: natureDuChamp(liaison.champ, 'FLOAT') === 'typographie' ? 'typographie' : familleDeLaVariable(champ), variants: [variant.id], layers: [cible.id],
      faits: { variable: liaison.variable.id, champ: liaison.champ, issue: liaison.lecture, calque: cible.nom,
        titre: `Layer « ${cible.nom} », ${champ} : la variable liée a été supprimée.`,
        action: 'Remplacez la variable liée dans Figma.' },
    }];
  })));
  return [...libres.filter(({ code }) => code !== 'C41'), ...suppressions];
}

/** Le nom du layer que le point désigne, s'il en désigne un. */
const calqueDuPoint = ({ faits }: Constat): string | undefined => (typeof faits.calque === 'string' ? faits.calque : undefined);

const COINS = { 'top left': 'topLeftRadius', 'top right': 'topRightRadius', 'bottom left': 'bottomLeftRadius', 'bottom right': 'bottomRightRadius' } as const;
const COTES = { top: 'strokeTopWeight', right: 'strokeRightWeight', bottom: 'strokeBottomWeight', left: 'strokeLeftWeight' } as const;

/**
 * Les coins ou les côtés que C29 juge un par un. Un titre qui en nomme (« top left corner radius ») ne vaut que pour eux ; un titre qui nomme
 * le groupe vaut pour tous.
 */
function partiesDuGroupe(nu: string, groupe: string, parties: Readonly<Record<string, string>>): string[] {
  const nommees = Object.entries(parties).filter(([mot]) => new RegExp(`\\b${mot} ${groupe}`).test(nu)).map(([, champ]) => champ);
  return nommees.length > 0 ? nommees : Object.values(parties);
}

/** Les champs Figma qu'un point de variable nomme dans son titre, sans les noms entre « ». */
function champsDuPoint(titre: string, calque?: string): Set<string> {
  const nu = titreSansLesNoms(titre, calque);
  const champs = new Set<string>();
  const ajouter = (motif: RegExp, ...noms: string[]): void => { if (motif.test(nu)) for (const nom of noms) champs.add(nom); };
  ajouter(/\bfills?\b/, 'fills');
  ajouter(/\bstrokes?\b(?! ?weight)/i, 'strokes');
  ajouter(/stroke ?weight/i, 'strokeWeight', ...partiesDuGroupe(nu, 'stroke weight', COTES));
  ajouter(/\bpadding\b/, 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom');
  for (const nom of ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing', 'cornerRadius']) ajouter(new RegExp(`\\b${nom}\\b`), nom);
  ajouter(/vertical gap/, 'counterAxisSpacing');
  if (/(?<!vertical )\bgap\b/.test(nu)) champs.add('itemSpacing');
  ajouter(/\bradius\b/i, 'cornerRadius', ...partiesDuGroupe(nu, 'corner radius', COINS));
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
    if (constat.code !== 'C45' || (constat.faits.ecart !== 'renommee' && constat.faits.ecart !== 'regle-renommee' && constat.faits.ecart !== 'sans-propriete')) return [];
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
    const champs = champsDuPoint(String(constat.faits.titre ?? constat.faits.message ?? ''), calqueDuPoint(constat));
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
    return !(constat.code === 'C42' && constat.faits.geste === 'proprietes' && /aucune propriété de composant/.test(titreSansLesNoms(String(constat.faits.titre ?? ''), calqueDuPoint(constat))));
  });
}
