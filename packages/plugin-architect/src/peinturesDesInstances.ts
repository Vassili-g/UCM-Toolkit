/**
 * Les peintures que l'hôte change dans une instance de pièce ou de dépendance (P22, case 8.3 ; forme 15.0, §2.8, D3 ; F20).
 *
 * L'appariement est celui du moteur : `correspondancesDeLaDependance` du socle donne chaque calque de l'instance et son calque dans le maître
 * du composant placé, après échange de glyphe. Le relevé lit les deux peintures et leurs liaisons. `peintureDInstanceChangee` du kit retient les
 * emplacements changés ; `constatsDesCouleursDInstance` les juge. Aucune règle de comparaison ne vit ici.
 *
 * Dans une dépendance (non une pièce posée), le calque d'un glyphe échangé se compare aussi à ce que le maître de la dépendance pose au même
 * emplacement (`origine` de la correspondance) : une peinture liée à cette variable n'est pas changée (P22, 12.15). Le choix est celui du kit
 * (`peinturesAttenduesDeLaDependance`), le même pour l'Exporter.
 *
 * Pour une icône certaine (P38, case 3.1), `garderInchangees` garde aussi les emplacements que `etatDeLaPeintureDInstance` dit inchangés, marqués
 * `inchangee: true` : C92 juge une icône qui garde la couleur de son maître. Pour une pièce posée (P41, décision 8), `imbriques` garde
 * l'emplacement inchangé de chaque tracé qui descend d'une icône de la pièce, et d'eux seuls : C87 juge les autres couleurs de la pièce.
 * Chaque emplacement d'un tel tracé, changé ou non, porte le nom du composant de l'icône (`icone`) : après un échange de glyphe, C92 reconnaît
 * ainsi le token de l'icône sur la peinture changée comme sur l'inchangée. Une dépendance qui n'est pas une icône (Badge, Avatar) possède ses
 * couleurs : sous elle, les peintures inchangées ne se gardent plus, même au fond d'une icône ; les peintures changées restent lues.
 * Les budgets comptent les mêmes paires avec ou sans option.
 *
 * `nonLues` (P31, 3.24) reçoit, avec l'inventaire, chaque lecture que la comparaison n'a pas faite sous l'instance et sa cause : un plafond atteint, un maître
 * illisible, des enfants ou une peinture que Figma refuse. Les lignes déjà lues restent dans `inventaire` ; ce qui n'a pas été lu n'a pas de ligne.
 *
 * `inventaire` (P31, 3.21) reçoit en plus toute peinture unie et visible de la pièce, changée ou non, avec son `etat` : la Préparation en dresse
 * l'index des emplacements. Il ne change ni le résultat, ni `inchangee`, que C92 lit : un tracé inchangé hors d'une icône reste absent du résultat.
 * Les peintures inchangées d'une dépendance imbriquée qui possède ses couleurs n'y entrent pas.
 *
 * Une instance de pièce se parcourt sous ses layers masqués (`imbriques` fourni) : C88 et C92 jugent un layer que l'hôte éteint comme un layer
 * visible, par le même parcours ; une icône masquée garde C92. Une dépendance ne descend pas sous un layer masqué.
 *
 * Une lecture refusée, des enfants en nombre différent ou un budget épuisé laissent l'emplacement inconnu : aucun constat.
 */
import { etatDeLaPeintureDInstance, peintureVisible, peinturesAttenduesDeLaDependance, type EmplacementInventorie, type NonLuSousInstance, type PeintureDInstance, type PeintureEtLiaison } from '@ucm-kit/core/controles';
import { estUnTraceDeLIcone } from '@ucm-kit/core/referentiel';
import type { LecteurDeChamp } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import { correspondancesDeLaDependance, type LecteursDeCorrespondance } from 'ucm-plugin-socle/src/composant/contract/extractSlotTokens';
import { AnalyseAnnulee, type ContexteCooperatif } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';

import type { NoeudLu } from './consommateurs';

/** Les peintures d'un calque, rangées par champ dans l'ordre de leur indice, chacune avec sa liaison lue (`null` : aucune). */
export type PeinturesDuCalque = Readonly<Record<'fills' | 'strokes', readonly PeintureEtLiaison[]>>;

type Manquee = { layer?: string; champ?: string; motif: string };

/** Ce que le parcours demande au relevé : ses lectures, sa mémoire de maîtres et son budget. */
export interface LecteurDePeintures {
  readonly cooperation: ContexteCooperatif;
  readonly lire: LecteurDeChamp;
  /** Les calques que le relevé peut encore comparer, tout le relevé ; vide, il le consigne et ne lit plus. */
  pairesRestantes: number;
  maitre(instance: NoeudLu): Promise<{ natif: NoeudLu } | { motif: string }>;
  /** Les enfants d'un calque ; vides quand il n'en a pas. Une lecture refusée est consignée dans `manquees`. */
  enfants(noeud: NoeudLu, manquees: Manquee[]): readonly NoeudLu[];
  /** `null` quand une peinture ou une liaison du calque ne se lit pas : la manquée est consignée. */
  peinturesDuCalque(noeud: NoeudLu, manquees: Manquee[]): Promise<PeinturesDuCalque | null>;
}

/** Au plus ce nombre de calques se compare sous une instance ; au-delà, l'instance n'est pas lue et la manquée le dit. */
export const PAIRES_PAR_INSTANCE = 500;
/** Le budget de la comparaison pour tout le relevé. */
export const PAIRES_PAR_RELEVE = 10_000;

const CHAMPS = ['fills', 'strokes'] as const;

/** Ce qu'une instance posée sous la pièce est pour C92 : une icône (le nom de son composant), une dépendance qui garde ses couleurs, ou ni l'une ni l'autre. */
export type ImbriqueDeLaPiece = { readonly icone: string } | 'frontiere' | null;

export interface OptionsDesPeintures {
  /** Garde l'emplacement inchangé de tout calque de l'instance : celle-ci est elle-même une icône. */
  readonly garderInchangees?: boolean;
  /** Classe une instance posée sous la pièce : les tracés d'une icône gardent leur emplacement inchangé. Appelée une fois par instance. */
  readonly imbriques?: (instance: NoeudLu) => Promise<ImbriqueDeLaPiece>;
  /** Reçoit l'inventaire de Préparation : chaque peinture unie et visible de l'instance, changée ou non. Sans lui, aucune n'est gardée en plus. */
  readonly inventaire?: EmplacementInventorie[];
  /** Reçoit ce que la comparaison n'a pas lu sous l'instance. Sans lui, la cause n'est consignée que dans les manquées. */
  readonly nonLues?: NonLuSousInstance[];
}

/**
 * Les emplacements d'une instance de pièce ou de dépendance, `instance` et `maitre` étant ses nœuds natifs, que l'hôte a peints autrement que
 * son composant placé. Tout ou rien : une instance dont la comparaison s'arrête ne rend aucun emplacement.
 */
export async function peinturesDeLInstance(
  hote: string, instance: NoeudLu, maitre: NoeudLu, lecteur: LecteurDePeintures, manquees: Manquee[], options: OptionsDesPeintures = {},
): Promise<PeintureDInstance[]> {
  const masque = (enfant: NoeudLu): boolean => {
    try { return lecteur.lire(enfant, 'visible') === false; } catch (erreur) {
      if (erreur instanceof AnalyseAnnulee) throw erreur;
      return false;
    }
  };
  const noter = (nonLu: NonLuSousInstance): void => { options.nonLues?.push(nonLu); };
  const maitreDe = async (noeud: NoeudLu, consigner: boolean): Promise<NoeudLu | null> => {
    const lu = await lecteur.maitre(noeud);
    if ('natif' in lu) return lu.natif;
    if (consigner) {
      manquees.push({ layer: noeud.id, champ: 'instanceDe', motif: lu.motif });
      noter({ cause: 'maitre-illisible', calque: noeud.id, motif: lu.motif });
    }
    return null;
  };
  // Le parcours lit les enfants d'un calque avant de rendre les siens : le parent d'un calque est connu quand le calque se compare.
  const parentDe = new Map<string, string>();
  const dansUneIcone = new Map<string, { readonly icone: string | null; readonly frontiere: boolean }>();
  const lecteurs: LecteursDeCorrespondance<NoeudLu> = {
    enfants: (noeud) => {
      const avant = manquees.length;
      const enfants = lecteur.enfants(noeud, manquees);
      if (manquees.length > avant) noter({ cause: 'enfants-illisibles', calque: noeud.id, motif: manquees[avant].motif });
      for (const enfant of enfants) parentDe.set(enfant.id, noeud.id);
      return enfants;
    },
    maitreDeLInstance: (enfant) => maitreDe(enfant, true),
    maitreDeLaContrepartie: (enfant) => maitreDe(enfant, false),
    // Un layer masqué d'une pièce se parcourt comme un layer visible : l'hôte peut le montrer par un booléen, et une icône masquée garde C92.
    ignore: (enfant) => options.imbriques === undefined && masque(enfant),
  };
  const emplacements: PeintureDInstance[] = [];
  let comparees = 0;
  for await (const { noeud, contrepartie, origine } of correspondancesDeLaDependance(instance, maitre, lecteurs)) {
    await lecteur.cooperation.cederSiBesoin();
    if (comparees >= PAIRES_PAR_INSTANCE) {
      const motif = `l'instance dépasse ${PAIRES_PAR_INSTANCE} calques comparés`;
      manquees.push({ layer: hote, champ: 'calques', motif });
      noter({ cause: 'plafond-instance', motif });
      return [];
    }
    if (lecteur.pairesRestantes <= 0) {
      const motif = `le relevé a comparé ${PAIRES_PAR_RELEVE} calques sous les instances : celle-ci n'est pas lue`;
      manquees.push({ layer: hote, champ: 'calques', motif });
      noter({ cause: 'plafond-releve', motif });
      return [];
    }
    comparees += 1;
    lecteur.pairesRestantes -= 1;
    const parent = parentDe.get(noeud.id);
    const dessus = parent === undefined ? undefined : dansUneIcone.get(parent);
    let situation = { icone: dessus?.icone ?? null, frontiere: dessus?.frontiere ?? false };
    // Une dépendance qui possède ses couleurs ferme la recherche : les icônes qu'elle contient sont les siennes. Une icône déjà reconnue au-dessus reste la plus proche.
    if (options.imbriques !== undefined && noeud.type === 'INSTANCE' && noeud.id !== instance.id && situation.icone === null && !situation.frontiere) {
      const classe = await options.imbriques(noeud);
      situation = classe === 'frontiere' ? { icone: null, frontiere: true } : classe === null ? situation : { icone: classe.icone, frontiere: false };
    }
    dansUneIcone.set(noeud.id, situation);
    const iconeDuTrace = dessus?.icone ?? null;
    const trace = iconeDuTrace !== null && estUnTraceDeLIcone(noeud, true);
    const garder = options.garderInchangees === true || trace;
    const avantLesPeintures = manquees.length;
    const posee = await lecteur.peinturesDuCalque(noeud, manquees);
    const attendue = posee ? await lecteur.peinturesDuCalque(contrepartie, manquees) : null;
    if (!posee || !attendue) {
      noter({ cause: 'peinture-illisible', calque: noeud.id, motif: manquees[avantLesPeintures]?.motif ?? 'lecture refusée' });
      continue;
    }
    // Une dépendance garde son glyphe échangé : seule une pièce posée compare toujours au maître du nouveau glyphe (T83-3).
    const origines = origine !== undefined && options.imbriques === undefined && CHAMPS.some((champ) => posee[champ].some(({ liaison }) => liaison)) ? await lecteur.peinturesDuCalque(origine, manquees) : null;
    for (const champ of CHAMPS) {
      const attendues = peinturesAttenduesDeLaDependance(posee[champ], attendue[champ], origines?.[champ] ?? null);
      for (const lue of posee[champ]) {
        const prevue = attendues.find(({ peinture }) => peinture.indice === lue.peinture.indice) ?? null;
        const etat = etatDeLaPeintureDInstance(lue, prevue);
        const emplacement: PeintureDInstance = {
          calque: { id: noeud.id, nom: lecteur.lire<string>(noeud, 'name'), type: noeud.type }, champ, indice: lue.peinture.indice, posee: lue, attendue: prevue,
          ...(trace && iconeDuTrace !== null ? { icone: iconeDuTrace } : {}),
        };
        // Une peinture que le designer ne voit pas ou qui n'est pas unie ne se lie pas : elle n'a pas de ligne. Une liaison illisible reste inventoriée, `inconnue`.
        if (options.inventaire && lue.peinture.type === 'SOLID' && peintureVisible(lue.peinture) && (etat === 'changee' || !situation.frontiere)) {
          options.inventaire.push({ ...emplacement, etat: etat === 'changee' ? 'changee' : etat === 'inchangee' ? 'inchangee' : 'inconnue' });
        }
        if (etat === 'inconnue' || (etat === 'inchangee' && !garder)) continue;
        emplacements.push({ ...emplacement, ...(etat === 'inchangee' ? { inchangee: true as const } : {}) });
      }
    }
  }
  return emplacements;
}
