/**
 * Le Worker des tokens : il reçoit les requêtes de l'écran, les confie à l'atelier qui garde la lecture de la génération, et rend chaque
 * résultat avec les heures de son travail. Il ne lit ni n'écrit rien dans Figma et n'importe rien de `code.ts` ; le build en fait un
 * second bundle, que `calculDesTokens.ts` lance depuis une chaîne (`scripts/build-ui-js.cjs`).
 *
 * Il répond `demarre` dès que son script est évalué, puis une réponse par requête servie, de la même demande et de la même génération.
 * Une requête que le client a remplacée (`remplaceLaDemande`) quitte la file sans réponse.
 */
import type { RequeteDeTokens, ReponseDuTravailleurDeTokens } from '../messages';
import { ouvrirLaFileDuTravailleur } from 'ucm-plugin-socle/src/fileDeTravailleur';
import { creerAtelierDeTokens } from './calculDesTokensAtelier';
import { remplaceLaDemande } from './calculDesTokensRemplacement';

/** La portée d'un Worker, réduite à ce que ce fichier emploie. */
interface Portee {
  postMessage(message: ReponseDuTravailleurDeTokens): void;
  onmessage: ((evenement: { readonly data: RequeteDeTokens }) => void) | null;
}

export interface OptionsDuServiceDesCalculsDeTokens {
  /**
   * Remet l'exécution d'une requête à plus tard, pour que celles arrivées entre-temps rejoignent la file. Absent, la requête s'exécute
   * à l'arrivée du message : un test n'a pas de file à ordonner.
   */
  readonly differer?: (rappel: () => void) => void;
}

const TYPES_SERVIS: ReadonlySet<string> = new Set<RequeteDeTokens['type']>(['lecture', 'depot', 'contrats', 'vue', 'contenu', 'verifier']);

/** La lecture passe avant tout : une requête n'a de sens que sur sa lecture. Le dépôt la suit : il change le choix que la vue montre. La vue passe avant le contenu : elle met les cartes à jour, le contenu vient ensuite. */
const RANG: Record<RequeteDeTokens['type'], number> = { lecture: 0, depot: 1, vue: 2, contrats: 3, contenu: 3, verifier: 3 };

/** Le Worker sert une requête à la fois, sans interrompre celle qui a commencé ; à rang égal, l'ordre d'arrivée décide. */
export function servirLesCalculsDeTokens(portee: Portee, options: OptionsDuServiceDesCalculsDeTokens = {}): void {
  const atelier = creerAtelierDeTokens();
  ouvrirLaFileDuTravailleur<RequeteDeTokens>(portee, {
    accepte: (message) => message != null && TYPES_SERVIS.has(message.type),
    choisir: (file) => file.reduce((rang, requete, i) => (RANG[requete.type] < RANG[file[rang].type] ? i : rang), 0),
    remplace: remplaceLaDemande,
    differer: options.differer,
    servir(requete, recuA) {
      const { demande, generation } = requete;
      const calculDebutA = Date.now();
      try {
        portee.postMessage({ ...atelier.servir(requete), demande, generation, recuA, calculDebutA, calculFinA: Date.now() });
      } catch {
        portee.postMessage({ type: 'echec', demande, generation, recuA, calculDebutA, calculFinA: Date.now() });
      }
    },
  });
  portee.postMessage({ type: 'demarre' });
}

// Le bundle du Worker l'exécute dans sa propre portée ; importé par un test, le module ne fait rien.
if (typeof (globalThis as { importScripts?: unknown }).importScripts === 'function') servirLesCalculsDeTokens(globalThis as unknown as Portee, { differer: (rappel) => { setTimeout(rappel, 0); } });
