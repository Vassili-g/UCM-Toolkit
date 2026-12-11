/** Le banc réemploie le client du socle et mesure le démarrage sans recopier son protocole de repli. */
import { creerClientDeTravailleur, travailleurDepuisSource, type Travailleur, type CauseDeRepli } from 'ucm-plugin-socle/src/clientDeTravailleur';
import type { RequeteDuBanc, ReponseDuBanc } from './travailleur';

declare const __SOURCE_WORKER_BANC__: string | undefined;
type Reponse = ReponseDuBanc | { type: 'echec'; demande: number };
export type BilanDuWorker = { cause: CauseDeRepli } | (ReponseDuBanc & { demarrageMs: number | null; transfertSandboxVersWorkerMs: number; retourWorkerVersEcranMs: number });
type Options = {
  envoyer: (bilan: BilanDuWorker) => void;
  fabriquer?: () => Travailleur<RequeteDuBanc, Reponse> | null;
  planifier?: (rappel: () => void, ms: number) => () => void;
};

/** La date commune aux trois contextes mesure les transferts, performance.now mesure les calculs locaux. */
export function creerCalculateurDuBanc(options: Options) {
  let demarrageMs: number | null = null;
  return creerClientDeTravailleur<RequeteDuBanc, RequeteDuBanc, Reponse, RequeteDuBanc>({
    planifier: options.planifier,
    fabriquer() {
      const debut = Date.now();
      const worker = options.fabriquer ? options.fabriquer() : travailleurDepuisSource<RequeteDuBanc, Reponse>(
        typeof __SOURCE_WORKER_BANC__ === 'string' ? __SOURCE_WORKER_BANC__ : undefined);
      if (!worker) return null;
      // La façade observe demarre avant de le transmettre au client propriétaire du protocole.
      const facade: Travailleur<RequeteDuBanc, Reponse> = {
        postMessage: message => worker.postMessage(message), terminate: () => worker.terminate(),
        onmessage: null, onerror: null, onmessageerror: null,
      };
      worker.onmessage = event => {
        if (event.data.type === 'demarre') demarrageMs = Date.now() - debut;
        facade.onmessage?.(event);
        if (event.data.type !== 'demarre') worker.terminate();
      };
      worker.onerror = event => facade.onerror?.(event);
      worker.onmessageerror = event => facade.onmessageerror?.(event);
      return facade;
    },
    protocole: {
      suivre: message => message, requete: message => message, correspond: () => true,
      repondre(reponse, { suivi }) {
        if (reponse.type === 'echec') { options.envoyer({ cause: 'echec' }); return; }
        options.envoyer({ ...reponse, demarrageMs,
          transfertSandboxVersWorkerMs: reponse.recuA - suivi.envoyeA,
          retourWorkerVersEcranMs: Date.now() - reponse.envoyeA });
      },
      replier: (_suivi, cause) => options.envoyer({ cause }),
    },
  });
}
