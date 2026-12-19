/**
 * Le Worker des noms : il reçoit les travaux du sandbox (passés par l'écran), les confie à l'atelier qui garde l'état de chaque génération,
 * et rend le résultat avec les heures de son travail. Il ne lit ni n'écrit rien dans Figma ; le build en fait un second bundle, que
 * `calculDesNoms.ts` lance depuis une chaîne.
 *
 * Pendant un calcul de bilan il envoie une réponse `etape` à chaque étape (lexique, questions) : le navigateur les remet à l'écran sans attendre la fin.
 *
 * Il répond `demarre` dès que son script est évalué, pour que l'écran sache que le Worker vit, puis une réponse par requête, de la
 * même demande, génération et révision que la requête.
 */
import type { TravailDesNoms } from '../../messages/calculDesNoms';
import type { EtapeDesNoms } from '../../messages/nomenclature';
import { ouvrirLaFileDuTravailleur } from 'ucm-plugin-socle/src/fileDeTravailleur';
import { creerAtelier } from '../../nomenclature/atelier';

/** Le message que l'écran passe au Worker. */
export interface RequeteDuTravailleur {
  readonly type: 'travailler';
  readonly demande: number;
  readonly generation: number;
  readonly revision: string;
  readonly travail: TravailDesNoms;
}

export type ReponseDuTravailleur =
  | { readonly type: 'demarre' }
  /** Le calcul d'un bilan entre dans une étape ; l'écran la montre pendant que le Worker travaille encore. */
  | { readonly type: 'etape'; readonly demande: number; readonly generation: number; readonly revision: string; readonly etape: EtapeDesNoms }
  | { readonly type: 'resultat'; readonly demande: number; readonly generation: number; readonly revision: string; readonly resultat: unknown; readonly recuA: number; readonly calculDebutA: number; readonly calculFinA: number }
  | { readonly type: 'echec'; readonly demande: number; readonly generation: number; readonly revision: string };

/** La portée d'un Worker, réduite à ce que ce fichier emploie. */
interface Portee {
  postMessage(message: ReponseDuTravailleur): void;
  onmessage: ((evenement: { readonly data: RequeteDuTravailleur }) => void) | null;
}

export interface OptionsDuServiceDesCalculs {
  /**
   * Remet l'exécution d'un travail à plus tard, pour que les travaux arrivés entre-temps rejoignent la file. Absent, le travail
   * s'exécute à l'arrivée du message : un test d'atelier n'a pas de file à ordonner.
   */
  readonly differer?: (rappel: () => void) => void;
}

/**
 * Le Worker sert un travail à la fois. Les contrôles de structure (d'un fichier UCM ou hors UCM) passent avant les autres travaux en attente, car la structure s'affiche
 * la première : un calcul de noms arrivé avant eux ne les retarde que de ce qu'il a déjà commencé. Les autres travaux gardent leur ordre
 * d'arrivée, celui qui lie une génération de noms à ses lectures et ses simulations.
 */
export function servirLesCalculs(portee: Portee, options: OptionsDuServiceDesCalculs = {}): void {
  const atelier = creerAtelier();
  ouvrirLaFileDuTravailleur<RequeteDuTravailleur>(portee, {
    accepte: (message) => message?.type === 'travailler',
    choisir: (file) => Math.max(0, file.findIndex((requete) => requete.travail.sorte === 'controler' || requete.travail.sorte === 'controler-hors-ucm')),
    differer: options.differer,
    servir({ demande, generation, revision, travail }, recuA) {
      try {
        const calculDebutA = Date.now();
        const resultat = atelier.executer(travail, generation, (etape) => portee.postMessage({ type: 'etape', demande, generation, revision, etape }));
        portee.postMessage({ type: 'resultat', demande, generation, revision, resultat, recuA, calculDebutA, calculFinA: Date.now() });
      } catch {
        portee.postMessage({ type: 'echec', demande, generation, revision });
      }
    },
  });
  portee.postMessage({ type: 'demarre' });
}

// Le bundle du Worker l'exécute dans sa propre portée ; importé par un test ou par l'écran, le module ne fait rien.
if (typeof (globalThis as { importScripts?: unknown }).importScripts === 'function') servirLesCalculs(globalThis as unknown as Portee, { differer: (rappel) => { setTimeout(rappel, 0); } });
