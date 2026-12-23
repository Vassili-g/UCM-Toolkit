/**
 * Le bouton qui relie une carte de l'onglet Constats au tableau des variables (P60). Son libellé et son nom accessible suivent ce que la
 * carte désigne (`nommerLaVue`, comme la puce), et son appui ouvre ou ferme la vue (`Application.voir`, qui l'annonce). La carte montrée se
 * lit sur `Etat.vue`, sa seule source. Aucune carte ne se redessine au changement de vue : son hôte s'abonne et la marque.
 *
 * Une carte de noms (`creerBasculeDeCarte`) change sa désignation après sa création : pages de noms lues, filtre de l'arbre, relevé relu.
 * Son bouton se met à jour en place et la vue ouverte sur elle se complète.
 */
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';
import { marquerLaCarteMontree, poserLaBascule } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { Index } from '../../indexation';
import type { Application } from '../application';
import { nommerLaVue, type VueNommee } from '../lignesDuTableau';
import { TEXTES } from '../textes';
import type { Designation, Issue } from './designation';

/** L'identifiant de l'action que `GestesDeCarte.action` reçoit au clic, et le nom du signe du bouton. */
export const ACTION_VOIR = 'voir-dans-le-tableau';

/** La clé d'une carte de noms dans la vue du tableau, d'après la clé de son groupe, de sa question ou de son nom publié. */
export const cleDeNom = (cle: string): string => `nom:${cle}`;

export interface LienVersLeTableau {
  /** Le bouton de la carte `carte`, enfoncé si sa vue est ouverte ; `null` : pas de bouton. `total` : voir `nommerAvecLeTotal`. */
  action(carte: string, issue: Issue, total?: number): ActionDeCarte | null;
  /** Ouvre la vue de la carte, ou la ferme quand elle est déjà ouverte. */
  basculer(carte: string, designation: Designation, total?: number): void;
  /** Remplace la désignation de la vue ouverte quand elle est celle de cette carte ; sinon ne fait rien. */
  completer(carte: string, designation: Designation): void;
  /** La clé de la carte montrée. */
  ouverte(): string | null;
  /** `rappel` est appelé quand la carte montrée change ; la fonction rendue désabonne. */
  surChangement(rappel: () => void): () => void;
  /** `rappel` est appelé après le rendu d'un nouveau relevé ; la fonction rendue désabonne. */
  surNouveauReleve(rappel: () => void): () => void;
}

/** Ce qu'une carte lit pour montrer ses variables dans le tableau. */
export interface AccesAuTableau {
  readonly lien: LienVersLeTableau;
  /** L'index du relevé, lu à la création de chaque carte ; `null`, la carte n'a pas de bouton. */
  readonly index: () => Index | null;
}

/** Le bouton de la carte `cle` et son appui. `designer` est appelé tout de suite : appeler à la création de la carte, jamais avant. */
export function relierUneCarte(tableau: AccesAuTableau | null, cle: string, designer: (index: Index) => Issue, total?: number): { readonly voir: ActionDeCarte | null; basculer(): void } {
  const index = tableau?.index();
  if (!tableau || !index) return { voir: null, basculer: () => {} };
  const issue = designer(index);
  return {
    voir: tableau.lien.action(cle, issue, total),
    basculer: () => { if (issue.sorte !== 'aucune') tableau.lien.basculer(cle, issue, total); },
  };
}

/**
 * Ce que le bouton et l'annonce nomment. `total` est le nombre de variables connu d'une désignation encore incomplète (des pages de
 * noms restent à lire) : il remplace le compte, le premier nom restant celui de la désignation.
 */
export function nommerAvecLeTotal(designation: Designation, index: Index, total?: number): VueNommee {
  const nommee = nommerLaVue(designation, index, TEXTES.segmentVide);
  if (total === undefined || total < 2 || designation.sorte !== 'variables') return nommee;
  return { ...nommee, objet: { sorte: 'variables', nombre: total, premier: designation.variables[0]!.nom } };
}

export interface BasculeDeCarte {
  /** Pose, met à jour ou retire le bouton sans redessiner la carte, et complète la vue ouverte sur elle. */
  relier(): void;
  /** Cerne la carte et enfonce son bouton quand la vue ouverte est la sienne, ou retire les deux. */
  marquer(): void;
}

export interface OptionsDeBascule {
  readonly tableau: AccesAuTableau | null;
  readonly cle: string;
  readonly carte: HTMLElement;
  /** La tête qui reçoit le bouton (`poserLaBascule`). */
  readonly tete: HTMLElement;
  readonly designer: (index: Index) => Issue;
  /** Le nombre de variables connu tant que la désignation est incomplète, `undefined` quand elle est complète. */
  readonly total?: () => number | undefined;
  /** Appelée après l'appui qui ouvre la vue de cette carte. */
  readonly apresLOuverture?: () => void;
}

/** Le bouton d'une carte dont la désignation change après sa création. `relier` se rappelle à chacun de ces changements. */
export function creerBasculeDeCarte({ tableau, cle, carte, tete, designer, total = () => undefined, apresLOuverture }: OptionsDeBascule): BasculeDeCarte {
  let bouton: HTMLButtonElement | null = null;
  let basculer = (): void => {};
  /** Vrai dès que la vue s'ouvre depuis cette carte : chaque page lue la complète. Une carte recréée attend d'avoir tout lu. */
  let ouverteIci = false;
  const marquer = (): void => {
    if (tableau) marquerLaCarteMontree(carte, tableau.lien.ouverte() === cle);
  };
  function appuyer(): void {
    basculer();
    if (tableau?.lien.ouverte() !== cle) return;
    ouverteIci = true;
    apresLOuverture?.();
  }
  return {
    marquer,
    relier() {
      const index = tableau?.index();
      if (!tableau || !index) return;
      const issue = designer(index);
      const connu = total();
      const lue = relierUneCarte(tableau, cle, () => issue, connu);
      basculer = lue.basculer;
      if (!lue.voir) {
        bouton?.remove();
        bouton = null;
      } else if (!bouton) {
        bouton = poserLaBascule(tete, lue.voir, appuyer);
      } else {
        // Le bouton garde son nœud, donc le focus : seuls son libellé, dernier enfant, et son nom accessible changent.
        bouton.childNodes[bouton.childNodes.length - 1]!.textContent = lue.voir.libelle;
        bouton.setAttribute('aria-label', lue.voir.nomAccessible!);
      }
      marquer();
      if (issue.sorte !== 'aucune' && (connu === undefined || ouverteIci)) tableau.lien.completer(cle, issue);
    },
  };
}

/** `apresRendu` suit chaque rendu de l'application : c'est le seul point qui prévient les abonnés, quel que soit le geste qui change la vue. */
export function creerLienVersLeTableau(app: Pick<Application, 'etat' | 'voir' | 'completerLaVue'>): LienVersLeTableau & { apresRendu(): void } {
  const abonnes = new Set<() => void>();
  const auReleve = new Set<() => void>();
  let annoncee: string | null = null;
  let indexAnnonce = app.etat.index;
  const ouverte = (): string | null => app.etat.vue?.carte ?? null;
  const abonner = (rappels: Set<() => void>, rappel: () => void): (() => void) => {
    rappels.add(rappel);
    return () => { rappels.delete(rappel); };
  };
  return {
    action(carte, issue, total) {
      const { index } = app.etat;
      if (issue.sorte === 'aucune' || !index) return null;
      const { libelle, nomAccessible } = TEXTES.voirDansLeTableau(nommerAvecLeTotal(issue, index, total).objet);
      return { id: ACTION_VOIR, libelle, nomAccessible, signe: ACTION_VOIR, enfoncee: carte === ouverte() };
    },
    basculer: (carte, designation, total) => app.voir(carte, designation, total),
    completer(carte, designation) {
      if (ouverte() === carte) app.completerLaVue(carte, designation);
    },
    ouverte,
    surChangement: (rappel) => abonner(abonnes, rappel),
    surNouveauReleve: (rappel) => abonner(auReleve, rappel),
    apresRendu() {
      // Le repère avance avant les rappels : ceux qui complètent la vue provoquent un rendu, qui repasse ici.
      const { index } = app.etat;
      if (index !== indexAnnonce) {
        indexAnnonce = index;
        for (const rappel of [...auReleve]) rappel();
      }
      const carte = ouverte();
      if (carte === annoncee) return;
      annoncee = carte;
      for (const rappel of [...abonnes]) rappel();
    },
  };
}
