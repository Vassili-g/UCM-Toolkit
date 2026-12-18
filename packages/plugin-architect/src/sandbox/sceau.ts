/**
 * La pose du sceau de validation (P34) : après une analyse, et après Ignorer ou Ne plus ignorer, Architect scelle le composant quand
 * l'analyse est finalisée, non périmée, de statut final `complete` et sans constat visible `bloquant`, `corriger` ou `verifier`. Le sceau
 * porte l'empreinte du composant Figma, que `poserLeSceau` calcule en relisant le nœud : la décision ne dépend d'aucun contrat. Les constats visibles se recalculent avec les clés d'Ignorer rangées (celles que l'écriture vient de ranger, après
 * Ignorer) : « Ne plus proposer » laisse le constat ouvert, donc retient le sceau. Une correction écrite périme l'analyse : la pose attend
 * la réanalyse, aucune demande de correction n'appelle ce module. Le sceau garde les clés rangées telles quelles, sans projection.
 * Une projection du composant qui lève (`lecture-echouee`) rend « non posé ».
 *
 * La pose prend la place d'écriture comme Ignorer ; une opération en cours ne la fait pas attendre, la prochaine analyse posera. La marque
 * ne périme jamais l'analyse qui la pose : les nœuds qu'elle crée ou retire sont déclarés hors du sujet (`ecarterDuSujet`). Une
 * prélecture, qui n'a rien montré au designer, et une capture n'écrivent rien. Le résultat part en message `sceau`, sauf pour une pièce
 * interne, qui n'a pas de sceau, et hors d'un fichier déclaré `ucm`, où le sceau n'existe pas. Un nouveau constat ouvert ne retire pas
 * un sceau posé : son empreinte ne vaut plus, et l'Exporter le refuse.
 */
import type { Constat, ReleveDeComposant } from '@ucm-kit/core/controles';

import { separerLesIgnores } from '../ecriture/ignores';
import { lireLesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { Cession } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import { creerCessionDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { peutMarquer, poserLaMarque, type MarqueAPoser, type ResultatDeLaMarque, type SignalerLesNoeuds, type TonDeLaMarque } from '../ecriture/marque-du-sceau';
import { poserLeSceau, type DecisionDeLaPose, type PortDuSceau, type ResultatDuSceau } from '../ecriture/sceau';
import type { DemandeDAnalyse } from '../messages/analyse';
import type { IdentiteDAnalyse } from '../messages/commun';
import type { MessageDuSceau } from '../messages/sceau';
import { BUDGET_DE_CALCUL_DE_L_ANALYSE_MS, analyseCourante, analyseFinaliseeNonPerimee, constatsDeLAnalyse, ecarterDuSujet, releveDeLAnalyse, prendreLaPlaceDUneEcriture, sujetDuSceau, traiter as traiterLAnalyseSansSceau } from './analyse';
import type { Contexte, Traiter } from './contexte';
import { elementsDuPanneau, nombreDePoints } from '../ui/panneau/elements';
import { TEXTES_ANALYSE } from '../ui/textes/analyse';

/** Les types de constat qui retiennent le sceau : un écart établi, un fait à vérifier ou un blocage. */
export const TYPES_QUI_RETIENNENT_LE_SCEAU: ReadonlySet<Constat['type']> = new Set(['bloquant', 'corriger', 'verifier']);

/** Le rangement du sceau : le sandbox donne celui de Figma, les tests des doubles. */
export interface Rangement {
  /** Les clés d'Ignorer rangées ; `null` quand le fichier ne les rend pas. */
  ignores(): readonly string[] | null;
  poser(decision: DecisionDeLaPose, encore: () => boolean): Promise<ResultatDuSceau>;
  /** La marque visible du sceau dans Figma (lot 3.5) ; absente d'un rangement qui ne sait pas créer de calque. `signaler` reçoit les nœuds que la pose crée ou retire. */
  marquer?(marque: MarqueAPoser, encore: () => boolean, signaler?: SignalerLesNoeuds): Promise<ResultatDeLaMarque>;
}

/**
 * Le rangement de Figma. Il pose la marque visible quand `api` sait créer des calques (`figma`) ; les doubles du sceau seul, sans
 * `createFrame`, n'en posent aucune.
 */
export const rangementDuSceauDeFigma = (api: PortDuSceau, maintenant: () => string = () => new Date().toISOString(), cession: () => Cession = () => creerCessionDeLaProjection(BUDGET_DE_CALCUL_DE_L_ANALYSE_MS)): Rangement => ({
  ignores() {
    try {
      return lireLesIgnores(api, true);
    } catch {
      return null;
    }
  },
  poser: (decision, encore) => poserLeSceau(api, decision, maintenant, encore, cession()),
  ...(peutMarquer(api) ? { marquer: (marque: MarqueAPoser, encore: () => boolean, signaler?: SignalerLesNoeuds) => poserLaMarque(api, marque, encore, signaler) } : {}),
});

const rangementDeFigma = ({ figma }: Contexte): Rangement => rangementDuSceauDeFigma(figma as unknown as PortDuSceau);

/** Ce que la marque dit d'un message du sceau : le sceau posé ou déjà valide en `tenu`, tout refus en `verifier`. */
export function marqueDuMessage(message: MessageDuSceau): { readonly titre: string; readonly detail: string | null; readonly relance: string; readonly ton: TonDeLaMarque } {
  const { titres, details, relance } = TEXTES_ANALYSE.panneauDesConstats.sceau.marque;
  if (message.etat !== 'non-pose') return { titre: titres.valide, detail: details.valide(message.date), relance: relance.valide(message.date), ton: 'tenu' };
  if (message.raison === 'constats-ouverts') {
    return { titre: titres.pointsOuverts, detail: details.pointsOuverts(message.ouverts), relance: relance.pointsOuverts(message.ouverts), ton: 'verifier' };
  }
  return { titre: titres.nonValide, detail: details.nonValide, relance: relance.nonValide, ton: 'verifier' };
}

/** Les constats qui restent ouverts une fois les clés d'Ignorer appliquées, et qui retiennent le sceau. */
export const constatsQuiRetiennentLeSceau = (constats: readonly Constat[], cles: readonly string[]): Constat[] =>
  separerLesIgnores(constats, cles).visibles.filter(({ type }) => TYPES_QUI_RETIENNENT_LE_SCEAU.has(type));

/**
 * Le nombre de points que ces constats ouverts laissent au designer : les cartes que le panneau en tire (`elementsDuPanneau`), pas leurs constats. Les noms
 * des layers viennent du relevé de l'analyse ; sans relevé, les cartes se regroupent par les faits des constats.
 */
export function pointsDuSceau(constats: readonly Constat[], releve: ReleveDeComposant | null): number {
  const layers = new Map([...(releve?.variants ?? []), ...(releve?.wrappers ?? []).flatMap(({ variants }) => variants)].flatMap(({ layers: lus }) => (lus ?? []).map((layer) => [layer.id, layer.nom] as const)));
  const variants = (releve?.variants ?? []).map(({ id, nom }) => ({ id, nom }));
  return nombreDePoints(elementsDuPanneau(constats, { composant: releve?.jeu.nom ?? '', variants, layers, constats }));
}

/** `null` : rien à dire, une pièce interne ou une analyse qui n'est plus la courante. */
function decider(identite: IdentiteDAnalyse, cles: readonly string[] | null): DecisionDeLaPose | null {
  const sujet = sujetDuSceau(identite);
  if (!sujet || sujet.pieceInterne) return null;
  if (sujet.statut !== 'complete' || cles === null) return { pose: false, raison: 'analyse-partielle' };
  if (constatsQuiRetiennentLeSceau(constatsDeLAnalyse(identite), cles).length > 0) return { pose: false, raison: 'constats-ouverts' };
  return { pose: true, noeud: sujet.noeud, ignores: cles };
}

/**
 * Pose le sceau de l'analyse `identite`, envoie le résultat, puis pose la marque visible qui le dit. L'appelant tient la place d'écriture. `cles` : les clés d'Ignorer que
 * l'écriture vient de ranger ; sans elles, le fichier les rend.
 */
export async function poserLeSceauDeLAnalyse(identite: IdentiteDAnalyse, contexte: Contexte, rangement: Rangement, cles?: readonly string[]): Promise<void> {
  if (!analyseFinaliseeNonPerimee(identite)) return;
  const clesRangees = cles ?? rangement.ignores();
  const decision = decider(identite, clesRangees);
  if (!decision) return;
  const resultat = await rangement.poser(decision, () => analyseFinaliseeNonPerimee(identite));
  if (resultat.etat === 'aucun') return;
  if (resultat.etat === 'non-pose') {
    const message: MessageDuSceau = resultat.raison === 'constats-ouverts'
      ? { type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'constats-ouverts', ouverts: pointsDuSceau(constatsQuiRetiennentLeSceau(constatsDeLAnalyse(identite), clesRangees ?? []), releveDeLAnalyse(identite)) }
      : { type: 'sceau', analyse: identite, etat: 'non-pose', raison: resultat.raison };
    contexte.envoyer(message);
    await marquerLeComposant(identite, message, rangement);
    return;
  }
  const message: MessageDuSceau = { type: 'sceau', analyse: identite, etat: resultat.etat, date: resultat.sceau.date };
  contexte.envoyer(message);
  await marquerLeComposant(identite, message, rangement);
}

/** Après un message `sceau` : la marque dit la même chose dans Figma. Elle n'écrit rien pour une pièce interne, que `decider` a déjà écartée. */
async function marquerLeComposant(identite: IdentiteDAnalyse, message: MessageDuSceau, rangement: Rangement): Promise<void> {
  const sujet = sujetDuSceau(identite);
  if (!rangement.marquer || !sujet) return;
  try {
    await rangement.marquer({ noeud: sujet.noeud, ...marqueDuMessage(message), nomDuCalque: TEXTES_ANALYSE.panneauDesConstats.sceau.marque.nomDuCalque }, () => analyseFinaliseeNonPerimee(identite), (ids) => ecarterDuSujet(identite, ids));
  } catch {
    // La marque complète le sceau : un rangement qui lève ne change ni le sceau ni son message.
  }
}

/** Comme `poserLeSceauDeLAnalyse`, sous la place d'écriture : une opération en cours la laisse sans effet. */
export async function poserLeSceauSousVerrou(identite: IdentiteDAnalyse, contexte: Contexte, rangement: Rangement): Promise<void> {
  if (!analyseFinaliseeNonPerimee(identite)) return;
  const place = await prendreLaPlaceDUneEcriture(identite);
  if ('occupe' in place) return;
  try {
    await poserLeSceauDeLAnalyse(identite, contexte, rangement);
  } finally {
    place.liberer();
  }
}

/** Ajoute à un traitement de l'analyse la pose du sceau qui suit une demande d'Analyser ou d'Actualiser du designer. */
export function avecLaPoseDuSceau(traiter: Traiter<DemandeDAnalyse>, rangement: (contexte: Contexte) => Rangement): Traiter<DemandeDAnalyse> {
  return async (demande, contexte) => {
    await traiter(demande, contexte);
    if (demande.type !== 'analyser' || demande.origine === 'prelecture' || demande.capturer === true) return;
    const identite = analyseCourante();
    if (identite) await poserLeSceauSousVerrou(identite, contexte, rangement(contexte));
  };
}

export const traiterLAnalyse = avecLaPoseDuSceau(traiterLAnalyseSansSceau, rangementDeFigma);
