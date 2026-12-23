/**
 * Les constats à régler dans Figma, une carte commune du socle par constat (`creerCarteDeConstat`), rangés dans le conteneur de leur
 * famille : la section de la catégorie les montre sous sa bande. `./carte.ts` donne les données de chaque carte. Le geste d'un constat
 * se fait dans la fenêtre Variables de Figma. Les questions dont la réponse s'écrit (palette, cible de charte, variable gardée d'un
 * rôle en double) ont un bouton Choisir, qui envoie la réponse choisie.
 *
 * La bascule en tête de carte (P60, `tokens/lienVersLeTableau.ts`) montre dans le tableau les variables de tous les constats d'origine
 * de la carte, faite, ignorée ou gardée. Sa désignation se calcule à la création de la carte. Elle reste active quand `figer` grise le
 * reste, et la carte montrée se marque sans se redessiner.
 *
 * Ignorer (Q6) : la carte d'un rôle absent d'une palette offre sous « ⋯ » Ignorer pour cette palette et Ignorer dans tout le fichier ;
 * l'un et l'autre ouvrent le champ Justification d'abord, et le second clic, avec un texte, ignore.
 * Les constats ignorés pour leur palette et les rôles ignorés partout se rangent sous l'intertitre Ignorés, en cartes muettes, chacune
 * avec « Ne plus ignorer ». Les écarts de paire et de jeu que le designer a gardés (5.17) ont leur section Gardés avant les Ignorés : la carte
 * gardée du mode Composant, tête « Gardé tel quel », avec « Ne plus garder » pour seule action.
 *
 * Tant que les constats affichés sont ceux de la révision précédente (`figer`), les actions qui envoient un geste au sandbox sont
 * grisées : un geste sur un constat périmé écrirait ou relirait pour rien. La carte est dessinée de nouveau, elle ne porte aucun état.
 *
 * Un conteneur de plus de `SEUIL_DE_LISTE` cartes les range dans une liste virtuelle (`virtualisation.ts`) : seules les cartes à l'écran
 * existent dans le DOM. Une carte créée est gardée jusqu'à la lecture suivante.
 */
import { grouperLesCouches } from '@ucm-kit/core/controles';
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';
import { creerCarteDeConstat, figerLesReponses, marquerLaCarteMontree, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { creerCarteAvecJustification, afficherLaJustification } from '../ignores';
import type { JustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { Index } from '../../indexation';
import type { Constat } from '../../messages/commun';
import { creerSectionGardes } from '../panneau/rendu';
import { TEXTES } from '../textes';
import { designationDesConstats } from '../tokens/designation';
import { designationDuStyle } from '../tokens/designationDesCorrections';
import { ACTION_VOIR, type LienVersLeTableau } from '../tokens/lienVersLeTableau';
import { creerHoteDeCartes, type CarteDeSection } from '../virtualisation';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure, carteDuConstatGarde, carteDuConstatIgnore, carteDuRoleIgnore, choixDeLaReponse, creerIntertitre, sEcrit } from './carte';
import { GROUPES_DES_CARTES, type ConstatAFaire, type GroupeDeCarte, type GroupeDeConstat } from './lecture';
import { estUnConstatDeStyle } from './stylesEnDur';

/** Les actions d'une carte à faire qui ignorent : le champ Justification les précède toutes. */
const ACTIONS_QUI_IGNORENT: readonly string[] = ['ignorer', ACTIONS_DE_STRUCTURE.ignorerPourLaPalette, ACTIONS_DE_STRUCTURE.ignorerDansLeFichier];

/** Ce que le fichier écarte : les constats ignorés pour leur palette et les rôles ignorés dans tout le fichier. */
export interface IgnoresLus {
  readonly constats: readonly ConstatAFaire[];
  readonly roles: readonly string[];
  /** Les écarts de paire et de jeu gardés (5.17) : leur section précède les Ignorés. Absents, aucune section. */
  readonly gardes?: readonly ConstatAFaire[];
  readonly justifications?: JustificationsDesIgnores;
  readonly justificationsDesRoles?: Readonly<Record<string, string>>;
}

/** Ce que les cartes lisent pour montrer leurs variables dans le tableau. */
export interface AccesAuTableau {
  readonly lien: LienVersLeTableau;
  /** L'index du relevé, lu à la création de chaque carte ; `null`, la carte n'a pas de bouton. */
  readonly index: () => Index | null;
}

/** Les constats reçus du sandbox, liste par liste : les désignations des cartes les lisent. */
export interface ConstatsRecus {
  readonly constats: readonly Constat[];
  readonly ignores: readonly Constat[];
  readonly gardes: readonly Constat[];
}

const AUCUN_CONSTAT_RECU: ConstatsRecus = { constats: [], ignores: [], gardes: [] };

/** Les constats d'origine d'une carte : ceux qu'elle réunit, ceux de son groupe de couches, sinon le sien. La table se bâtit à la première demande. */
function originesDe(recus: readonly Constat[]): (carte: ConstatAFaire) => readonly Constat[] {
  let parId: Map<string, readonly Constat[]> | null = null;
  return (carte) => {
    if (carte.constatsDePaire) return carte.constatsDePaire;
    if (parId === null) {
      parId = new Map(recus.map((constat) => [constat.id, [constat]]));
      for (const groupe of grouperLesCouches(recus)) parId.set(groupe.id, groupe.constats.flatMap((id) => parId!.get(id) ?? []));
    }
    return parId.get(carte.id) ?? [];
  };
}

/** Les gestes d'Ignorer : chacun part au sandbox, qui range la clé puis relit la structure. */
export interface GestesDIgnorer {
  readonly ignorerPourLaPalette: (constat: string, justification: string) => void;
  readonly ignorerDansLeFichier: (role: string, justification: string) => void;
  readonly nePlusIgnorerLeConstat: (constat: string) => void;
  readonly nePlusIgnorerLeRole: (role: string) => void;
  /** Répond à une question de palette ou de charte ; absent, ces questions restent sans bouton Choisir. */
  readonly repondreAuLien?: (constat: string, choix: string) => void;
  /** Fusionne les variables d'un rôle en double dans celle que le designer garde ; absent, la question reste sans bouton Choisir. */
  readonly fusionner?: (constat: string, garder: string) => void;
  /** Garde l'écart de deux groupes à comparer que le constat signale (5.7-D) ; absent, la carte reste sans bouton Garder qui écrive. */
  readonly garderUnEcart?: (constat: string) => void;
  /** Garde le style qui diffère de son jeu ou le texte qui a une espace au bord (5.14) ; absent, la carte reste sans bouton Garder qui écrive. */
  readonly garderUnEcartDeJeu?: (constat: string) => void;
  /** Retire l'exception d'un écart gardé, paire ou jeu (5.17) ; absent, la carte gardée reste sans « Ne plus garder » qui écrive. */
  readonly nePlusGarderUnEcart?: (constat: string) => void;
}

export interface AFaire {
  cartesDAlias(): readonly CarteDeSection[];
  /**
   * Range les constats reçus dans le conteneur de leur groupe, et ceux qui sont ignorés dans le conteneur des Ignorés ; `null` tant
   * que le sandbox n'a pas répondu. `questions` nomme les constats qui posent une question : leur carte porte `constat-question`.
   */
  poser(constats: readonly ConstatAFaire[] | null, ignores?: IgnoresLus, questions?: ReadonlySet<string>, recus?: ConstatsRecus): void;
  /** Grise les actions des cartes affichées et de celles que la liste virtuelle créera ; `false` les rouvre. */
  figer(figees: boolean): void;
}

interface CartePosee {
  element: HTMLElement;
  /** La clé que le lien au tableau reconnaît : `constat:<id>`, ou `role:<rôle>` qui n'a pas de bouton. */
  readonly cle: string;
  readonly dessiner: () => HTMLElement;
}

export function monterAFaire(
  hotes: Readonly<Record<GroupeDeConstat, HTMLElement>> & { readonly textes?: HTMLElement; readonly ombres?: HTMLElement },
  hoteDesIgnores: HTMLElement,
  /** `null` : aucune carte n'a de bouton vers le tableau. */
  tableau: AccesAuTableau | null,
  gestes: GestesDIgnorer,
  /** Vrai quand la puce Questions du sommaire isole les cartes qui posent une question. */
  questionsSeules: () => boolean = () => false,
  /** Les couleurs d'une palette de `primitives`, pour l'aperçu de ses réponses. */
  rampe?: (palette: string) => readonly string[] | null,
  horsUcm: () => boolean = () => false,
  aliasARegrouper = false,
): AFaire {
  let justifications: JustificationsDesIgnores = {};
  let justificationsDesRoles: Readonly<Record<string, string>> = {};
  /** Les réponses choisies par le designer : un nouveau message ne les efface pas. */
  const choisies = new Map<string, string>();
  const lignes = Object.fromEntries(GROUPES_DES_CARTES.flatMap((groupe) => (hotes[groupe] === undefined ? [] : [[groupe, creerHoteDeCartes(hotes[groupe], questionsSeules)]]))) as Partial<Record<GroupeDeCarte, ReturnType<typeof creerHoteDeCartes>>>;
  const hoteDesCartesIgnorees = document.createElement('div');
  const ligneDesIgnores = creerHoteDeCartes(hoteDesIgnores);
  const ligneAvecGardes = creerHoteDeCartes(hoteDesCartesIgnorees);
  let gardesOuverts = false;
  let figees = false;
  let posees: CartePosee[] = [];
  let alias: CarteDeSection[] = [];

  tableau?.lien.surChangement(() => {
    const ouverte = tableau.lien.ouverte();
    for (const carte of posees) marquerLaCarteMontree(carte.element, carte.cle === ouverte);
  });

  /** Une carte dessinée d'après l'état d'aujourd'hui, suivie pour être redessinée quand `figer` change et marquée quand la vue change. */
  function suivre(cle: string, dessiner: () => HTMLElement): HTMLElement {
    const carte: CartePosee = { element: dessiner(), cle, dessiner };
    posees.push(carte);
    return carte.element;
  }

  const cleDe = (constat: ConstatAFaire): string => `constat:${constat.id}`;

  /** La bascule d'une carte de constat et son appui. La désignation se calcule ici, à la création de la carte. */
  function montrerDe(constat: ConstatAFaire, origines: (carte: ConstatAFaire) => readonly Constat[]): { readonly voir: ActionDeCarte | null; basculer(): void } {
    const index = tableau?.index();
    if (!tableau || !index) return { voir: null, basculer: () => {} };
    const constats = origines(constat);
    const issue = constats.some(estUnConstatDeStyle) ? designationDuStyle(constats, index) : designationDesConstats(constats, index);
    const cle = cleDe(constat);
    return {
      voir: tableau.lien.action(cle, issue),
      basculer: () => { if (issue.sorte !== 'aucune') tableau.lien.basculer(cle, issue); },
    };
  }

  function dessinerLaCarte(constat: ConstatAFaire, question: boolean, origines: (carte: ConstatAFaire) => readonly Constat[]): HTMLElement {
    const montrer = montrerDe(constat, origines);
    const donnees = carteDeConstatDeStructure(constat, { inactif: figees, question, horsUcm: horsUcm(), choisie: choisies.get(constat.id), voir: montrer.voir, ...(rampe === undefined ? {} : { rampe }) });
    const gestesDeLaCarte: GestesDeCarte = {
      reponseChoisie: (id) => {
        choisies.set(constat.id, id);
        // Choisir s'ouvre dès qu'une réponse est choisie, sans dessiner la carte de nouveau : la case cochée garde le focus.
        if (!figees) element.querySelectorAll('button').forEach((bouton) => { if (bouton.dataset.action === ACTIONS_DE_STRUCTURE.choisir) bouton.disabled = false; });
      },
      action(id) {
        if (id === ACTION_VOIR) montrer.basculer();
        else if (id === ACTIONS_DE_STRUCTURE.garderUnEcart && !figees) {
          const garder = constat.ecart === 'jeu' || constat.ecart === 'espace' || constat.ecart === 'transparente' ? gestes.garderUnEcartDeJeu : gestes.garderUnEcart;
          for (const membre of constat.constatsDePaire ?? [constat]) garder?.(membre.id);
        }
        else if (id === ACTIONS_DE_STRUCTURE.choisir) {
          const choix = choixDeLaReponse(constat, choisies.get(constat.id));
          if (choix?.lien) gestes.repondreAuLien?.(choix.lien.constat, choix.lien.choix);
          else if (choix?.fusion) gestes.fusionner?.(choix.fusion.constat, choix.fusion.garder);
        }
      },
    };
    const element: HTMLElement = creerCarteAvecJustification(donnees, gestesDeLaCarte, (texte, action) => {
      if (action === ACTIONS_DE_STRUCTURE.ignorerDansLeFichier && constat.role !== null) gestes.ignorerDansLeFichier(constat.role, texte);
      else gestes.ignorerPourLaPalette(constat.id, texte);
    }, ACTIONS_QUI_IGNORENT);
    element.dataset.constat = constat.id;
    if (question) element.classList.add('constat-question');
    // Une question dont le designer donne la réponse dans Figma garde ses réponses en aperçu : on ne les choisit pas d'ici.
    if (figees || !sEcrit(constat)) figerLesReponses(element, true);
    return element;
  }

  function dessinerLaCarteIgnoree(constat: ConstatAFaire, origines: (carte: ConstatAFaire) => readonly Constat[]): HTMLElement {
    const montrer = montrerDe(constat, origines);
    const element = creerCarteDeConstat(carteDuConstatIgnore(constat, { inactif: figees, voir: montrer.voir }), {
      action(id) {
        if (id === ACTION_VOIR) montrer.basculer();
        else if (id === ACTIONS_DE_STRUCTURE.nePlusIgnorer) gestes.nePlusIgnorerLeConstat(constat.id);
      },
    }, TEXTES.carteDeConstat);
    element.dataset.constat = constat.id;
    afficherLaJustification(element, justifications[constat.id]?.texte);
    return element;
  }

  function dessinerLaCarteGardee(constat: ConstatAFaire, origines: (carte: ConstatAFaire) => readonly Constat[]): HTMLElement {
    const montrer = montrerDe(constat, origines);
    const element = creerCarteDeConstat(carteDuConstatGarde(constat, { inactif: figees, horsUcm: horsUcm(), voir: montrer.voir }), {
      action(id) {
        if (id === ACTION_VOIR) montrer.basculer();
        else if (id === ACTIONS_DE_STRUCTURE.nePlusGarder) gestes.nePlusGarderUnEcart?.(constat.id);
      },
    }, TEXTES.carteDeConstat);
    element.dataset.constat = constat.id;
    return element;
  }

  function dessinerLaCarteDuRole(role: string): HTMLElement {
    const element = creerCarteDeConstat(carteDuRoleIgnore(role, { inactif: figees }), {
      action: (id) => { if (id === ACTIONS_DE_STRUCTURE.nePlusIgnorer) gestes.nePlusIgnorerLeRole(role); },
    }, TEXTES.carteDeConstat);
    afficherLaJustification(element, justificationsDesRoles[role]);
    return element;
  }

  return {
    cartesDAlias: () => alias,
    figer(suivantes) {
      if (suivantes === figees) return;
      figees = suivantes;
      for (const carte of posees) {
        const bascule = carte.element.querySelector('.carte-constat-bascule');
        const avaitLeFocus = bascule !== null && bascule === document.activeElement;
        const element = carte.dessiner();
        carte.element.replaceWith(element);
        carte.element = element;
        if (avaitLeFocus) element.querySelector<HTMLButtonElement>('.carte-constat-bascule')?.focus({ preventScroll: true });
      }
    },
    poser(constats, ignores, questions = new Set(), recus = AUCUN_CONSTAT_RECU) {
      justifications = ignores?.justifications ?? {};
      justificationsDesRoles = ignores?.justificationsDesRoles ?? {};
      posees = [];
      const aFaire = originesDe(recus.constats);
      const ignorees = originesDe(recus.ignores);
      const gardees = originesDe(recus.gardes);
      const carteAFaire = (constat: ConstatAFaire): CarteDeSection => ({
        cle: constat.id,
        question: questions.has(constat.id),
        creer: () => suivre(cleDe(constat), () => dessinerLaCarte(constat, questions.has(constat.id), aFaire)),
      });
      alias = (constats ?? []).filter((c) => c.aliasAttendu === true).map(carteAFaire);
      for (const groupe of GROUPES_DES_CARTES) {
        const duGroupe = (constats ?? []).filter((constat) => constat.groupe === groupe && (!aliasARegrouper || constat.aliasAttendu !== true));
        lignes[groupe]?.poser(duGroupe.map(carteAFaire), true);
      }
      const gardes = ignores?.gardes ?? [];
      const ignoresPosees = ignores !== undefined && (ignores.roles.length > 0 || ignores.constats.length > 0);
      const ecartes = ignoresPosees || gardes.length > 0;
      hoteDesIgnores.hidden = !ecartes;
      const dessinerLesGardes = () => {
        const section = gardes.length === 0 ? [] : [creerSectionGardes({
          ouverte: gardesOuverts,
          nombre: gardes.length,
          basculer: (ouverte) => {
            gardesOuverts = ouverte;
            dessinerLesGardes();
            hoteDesIgnores.querySelector<HTMLElement>('.bande-element')?.focus();
          },
          lignes: () => {
            const hote = document.createElement('div');
            creerHoteDeCartes(hote).poser(gardes.map((constat): CarteDeSection => ({ cle: `garde:${constat.id}`, creer: () => suivre(cleDe(constat), () => dessinerLaCarteGardee(constat, gardees)) })), true);
            return [hote];
          },
        })];
        hoteDesIgnores.replaceChildren(...section, hoteDesCartesIgnorees);
      };
      if (gardes.length > 0) dessinerLesGardes();
      (gardes.length > 0 ? ligneAvecGardes : ligneDesIgnores).poser(ignores && ignoresPosees
        ? [
            ...(ignoresPosees ? [{ cle: 'intertitre', intertitre: true, creer: () => creerIntertitre(TEXTES.aFaireDuComposant.ignores) } satisfies CarteDeSection] : []),
            ...ignores.roles.map((role): CarteDeSection => ({ cle: `role:${role}`, creer: () => suivre(`role:${role}`, () => dessinerLaCarteDuRole(role)) })),
            ...ignores.constats.map((constat): CarteDeSection => ({ cle: cleDe(constat), creer: () => suivre(cleDe(constat), () => dessinerLaCarteIgnoree(constat, ignorees)) })),
          ]
        : [], true);
    },
  };
}
