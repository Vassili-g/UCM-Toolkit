/**
 * Le panneau d'une analyse, calculé une seule fois pour tous ceux qui en lisent le nombre de points : le panneau des constats le dessine,
 * la pastille de la barre en dit le nombre. Un seul calcul donne les cartes ; le nombre est celui de `nombreDePoints`.
 *
 * Le calcul ne touche pas au DOM. Il dépend de l'analyse reçue, de la lecture du composant (noms des layers, liaisons du variant lu), de la
 * library choisie et de l'index des variables : le dernier résultat se garde tant que ces quatre objets sont les mêmes.
 */
import { champDe, natureDe, type LectureDeComposant } from '../../composant';
import type { Constat } from '../../messages/commun';
import { cleDeCible } from '../../messages/questions';
import { aPreparer, type AnalyseRecue } from '../composant/analyse';
import { carteDesLiaisonsPreparees } from '../corrections/liaisons';
import type { ContexteDeCartes } from '../corrections/modele';
import type { Etat } from '../etat';
import { correctionsDuConstat, type LiaisonDuVariantAffiche } from '../ignores/modele';
import { elementsDuPanneau, nombreDePoints, type PanneauParElements } from './elements';

/** Les couleurs et les tailles que le variant lu lie à un token : de quoi lister, sur la carte d'un modèle, ce que le modèle lie. */
function liaisonsDuVariantLu(lecture: LectureDeComposant, index: Etat['composant']['index']): LiaisonDuVariantAffiche[] {
  return lecture.liaisons.flatMap((liaison) => {
    const { nature } = natureDe(liaison.propriete, '');
    const sorte = nature === 'couleur' ? 'couleurs' : nature === 'forme' || nature === 'espacement' || nature === 'taille' ? 'tailles' : null;
    if (sorte === null) return [];
    return [{ layer: liaison.calque, champ: champDe(liaison.propriete).champ, sorte, token: index?.variables.get(liaison.variable)?.nom ?? liaison.variable }];
  });
}

/** Le contexte où les cartes se calculent. Sans lecture du composant, le sujet de l'analyse nomme le composant et aucun layer n'est connu. */
function contexteDe(etat: Etat, lecture: LectureDeComposant | null, analyse: AnalyseRecue): ContexteDeCartes {
  return {
    composant: lecture?.sujet.nom ?? analyse.identite.sujet,
    variants: [...analyse.variants, ...(lecture?.sujet.variants ?? []).filter((variant) => !analyse.variants.some((lu) => lu.id === variant.id))],
    layers: new Map((lecture?.calques ?? []).map((calque) => [calque.id, calque.nom])),
    library: etat.reference?.nom ?? null,
    constats: analyse.constats,
    liaisons: lecture === null ? [] : liaisonsDuVariantLu(lecture, etat.composant.index),
  };
}

/**
 * Les constats que le panneau range : une question répondue porte déjà sa correction, et une correction écrite n'est plus un point.
 * La ligne de réponse de la question reste (`reponses`) pour que le designer puisse l'annuler. Une correction écrite quitte le constat,
 * qu'elle soit seule (`correction`) ou l'une de `corrections` : le constat part avec sa dernière correction, sauf s'il garde une cible
 * à saisie sans réponse.
 */
export function constatAvecSesReponses(constat: Constat, analyse: AnalyseRecue): Constat {
  const { question } = constat;
  if (question === undefined) return constat;
  // Une question à champ libre garde une réponse par cible : chacune est une correction de plus du constat.
  const saisies = (question.saisie?.cibles ?? []).flatMap((_, rang) => analyse.repondues[cleDeCible(question.id, rang)] ?? []);
  const reponse = analyse.repondues[question.id];
  if (saisies.length > 0) return { ...constat, corrections: [...(constat.corrections ?? []), ...saisies] };
  return reponse !== undefined ? { ...constat, correction: reponse } : constat;
}

/** Les constats que le panneau montre : ni ignorés, ni écrits, une question répondue portant sa correction. */
export function constatsAMontrer(analyse: AnalyseRecue): Constat[] {
  const ecrites = new Set(analyse.appliquees);
  return analyse.constats.flatMap((constat) => {
    const { question } = constat;
    const vu = constatAvecSesReponses(constat, analyse);
    const propositions = correctionsDuConstat(vu);
    const restantes = propositions.filter(({ id }) => !ecrites.has(id));
    if (restantes.length === propositions.length) return [vu];
    const sansReponse = (question?.saisie?.cibles ?? []).some((_, rang) => analyse.repondues[cleDeCible(question!.id, rang)] === undefined);
    if (restantes.length === 0 && !sansReponse) return [];
    return [{ ...vu, correction: undefined, corrections: restantes }];
  });
}

export interface PanneauDeLAnalyse {
  readonly contexte: ContexteDeCartes;
  readonly panneau: PanneauParElements;
}

let dernier: { readonly analyse: AnalyseRecue; readonly lecture: LectureDeComposant | null; readonly reference: Etat['reference']; readonly index: Etat['composant']['index']; readonly resultat: PanneauDeLAnalyse } | null = null;

/** L'analyse rangée par élément, avec le contexte de ses cartes. */
export function panneauDeLAnalyse(etat: Etat, lecture: LectureDeComposant | null, analyse: AnalyseRecue): PanneauDeLAnalyse {
  const { reference } = etat;
  const { index } = etat.composant;
  if (dernier !== null && dernier.analyse === analyse && dernier.lecture === lecture && dernier.reference === reference && dernier.index === index) return dernier.resultat;
  const contexte = contexteDe(etat, lecture, analyse);
  const preparee = analyse.liaisons === null ? null : carteDesLiaisonsPreparees(analyse.liaisons, analyse.appliquees, contexte);
  const panneau = elementsDuPanneau(constatsAMontrer(analyse), contexte, { reponses: analyse.repondues, preparee, sansTokens: aPreparer(analyse) });
  const resultat = { contexte, panneau };
  dernier = { analyse, lecture, reference, index, resultat };
  return resultat;
}

/** Le nombre de points que le designer traite dans cette analyse : les cartes ouvertes du panneau. */
export const pointsDeLAnalyse = (etat: Etat, lecture: LectureDeComposant | null, analyse: AnalyseRecue): number => nombreDePoints(panneauDeLAnalyse(etat, lecture, analyse).panneau);
