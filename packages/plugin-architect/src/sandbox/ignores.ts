/**
 * Le domaine `ignores` : écarter un constat (Ignorer), le garder tel quel (Garder, sans justification) ou sa proposition (Ne plus
 * proposer), et le rendre (Ne plus ignorer, Ne plus garder).
 *
 * Une identité qui n'est pas celle de l'analyse courante est ignorée. Le
 * rangement passe par `ecriture/ignores.ts`, une opération à la fois. Une
 * demande refusée (constat `limite`, hors UCM, proposition absente) n'écrit
 * rien et rend la liste telle qu'elle était. Le sandbox retire du lot
 * « Appliquer » la correction d'un constat écarté et la y remet avec lui ; la
 * réponse `ignores` sépare les constats ignorés des propositions retirées.
 * Écarter ne périme pas l'analyse ; une analyse périmée ne se laisse plus écarter. Une demande écrite
 * relance la pose du sceau (`sandbox/sceau.ts`) avec les clés rangées.
 */
import type { Constat } from '@ucm-kit/core/controles';

import { constatsIgnores, ignorerUnConstat, nePlusIgnorer, propositionsRetirees, type ResultatDIgnorer } from '../ecriture/ignores';
import { lireLesGardes, lireLesJustificationsDesIgnores, type PortDIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { PortDuSceau } from '../ecriture/sceau';
import type { DemandeDIgnores } from '../messages/ignores';
import { analyseFinaliseeNonPerimee, analyseCourante, constatDeLAnalyse, correctionsDuConstat, fixerUneCorrection, prendreLaPlaceDUneEcriture } from './analyse';
import type { Contexte, Traiter } from './contexte';
import { poserLeSceauDeLAnalyse, rangementDuSceauDeFigma, type Rangement as RangementDuSceau } from './sceau';

export const TYPES: readonly DemandeDIgnores['type'][] = ['ignorer', 'ne-plus-ignorer'];

/** Le rangement du domaine : le sandbox donne celui de Figma, les tests des doubles. */
export interface Rangement {
  ignorer(constat: Constat, portee: 'constat' | 'proposition' | 'garde', justification?: string): ResultatDIgnorer;
  nePlusIgnorer(id: string): ResultatDIgnorer;
}

export const rangementDeFigma = (api: PortDIgnores): Rangement => ({
  ignorer: (constat, portee, justification) => ignorerUnConstat(api, constat, portee, justification),
  nePlusIgnorer: (id) => nePlusIgnorer(api, id),
});

/** Après un Ignorer ou un Ne plus ignorer écrit, `sceau` pose le sceau si plus aucun constat ne reste ouvert (P34). */
export function traiterAvec(rangement: (contexte: Contexte) => Rangement, sceau: (contexte: Contexte) => RangementDuSceau = ({ figma }) => rangementDuSceauDeFigma(figma as unknown as PortDuSceau)): Traiter<DemandeDIgnores> {
  return async (demande, contexte) => {
    const courante = analyseCourante();
    if (!courante || courante.sujet !== demande.analyse.sujet || courante.generation !== demande.analyse.generation) return;
    if (!analyseFinaliseeNonPerimee(demande.analyse)) return;
    const place = await prendreLaPlaceDUneEcriture(demande.analyse);
    if ('occupe' in place) {
      contexte.envoyer({ type: 'occupe', analyse: await place.occupe });
      return;
    }
    try {
      const constat = constatDeLAnalyse(demande.analyse, demande.constat);
      if (!constat) return;
      const rangeur = rangement(contexte);
      const resultat = demande.type === 'ignorer' ? rangeur.ignorer(constat, demande.portee, demande.justification) : rangeur.nePlusIgnorer(constat.id);
      if (resultat.ecrit) {
        // Un constat ou une proposition écartés quittent le lot Appliquer ; Ne plus ignorer les y remet. Un C89 ou un C90 en porte plusieurs.
        for (const [id, correction] of correctionsDuConstat(constat)) fixerUneCorrection(demande.analyse, id, demande.type === 'ignorer' ? null : correction);
      }
      const propositions = propositionsRetirees(resultat.cles);
      const justifications = lireLesJustificationsDesIgnores(contexte.figma);
      const gardes = lireLesGardes(contexte.figma);
      contexte.envoyer({ type: 'ignores', analyse: demande.analyse, constats: constatsIgnores(resultat.cles), ...(propositions.length > 0 ? { propositions } : {}), ...(Object.keys(justifications).length ? { justifications } : {}), ...(gardes.length > 0 ? { gardes } : {}), ...(!resultat.ecrit && (resultat.motif === 'justification-vide' || resultat.motif === 'erreur') ? { refus: resultat.motif } : {}) });
      if (resultat.ecrit) await poserLeSceauDeLAnalyse(demande.analyse, contexte, sceau(contexte), resultat.cles);
    } finally {
      place.liberer();
    }
  };
}

export const traiter = traiterAvec(({ figma }) => rangementDeFigma(figma as unknown as PortDIgnores));
