/** Le fil de l'écran observe ses tâches pendant les mesures du sandbox et du Worker. */
import { creerCalculateurDuBanc } from './clientTravailleur';

function observerLesTaches() {
  let plusLongueMs = 0;
  let plusDe50Ms = 0;
  const noter = (duree: number) => { plusLongueMs = Math.max(plusLongueMs, duree); if (duree > 50) plusDe50Ms++; };
  let arreter: () => void;
  let methode: string;
  try {
    if (!PerformanceObserver.supportedEntryTypes.includes('longtask')) throw new Error();
    const observer = new PerformanceObserver(liste => liste.getEntries().forEach(e => noter(e.duration)));
    observer.observe({ entryTypes: ['longtask'] });
    arreter = () => { observer.takeRecords().forEach(e => noter(e.duration)); observer.disconnect(); };
    methode = 'longtask';
  } catch {
    let attendu = performance.now() + 50;
    let timer: ReturnType<typeof setTimeout>;
    const battre = () => {
      const fin = performance.now();
      noter(Math.max(0, fin - attendu));
      attendu = fin + 50;
      timer = setTimeout(battre, 50);
    };
    timer = setTimeout(battre, 50);
    arreter = () => { noter(Math.max(0, performance.now() - attendu)); clearTimeout(timer); };
    methode = 'retard-setTimeout';
  }
  return () => { arreter(); return { methode, plusLongueMs, plusDe50Ms }; };
}

const envoyer = (message: unknown) => parent.postMessage({ pluginMessage: message }, '*');
const terminerLesTaches = observerLesTaches();
let terminerSignature: ReturnType<typeof observerLesTaches> | undefined;
const client = creerCalculateurDuBanc({ envoyer: bilan => envoyer({ type: 'worker-resultat', bilan }) });
client.demarrer();
addEventListener('message', ({ data }) => {
  const message = data.pluginMessage;
  if (message?.type === 'worker') client.recevoir(message);
  if (message?.type === 'taches-ecran') {
    if (message.action === 'debut-signature') {
      terminerSignature?.();
      terminerSignature = observerLesTaches();
      envoyer({ type: 'taches-ecran-resultat', bilan: { commence: true } });
      return;
    }
    const terminer = message.action === 'fin-signature' ? terminerSignature : terminerLesTaches;
    // Deux tours laissent le navigateur livrer la tâche qui a achevé les calculs.
    setTimeout(() => setTimeout(() => {
      const bilan = terminer?.() ?? { methode: 'indisponible' };
      if (message.action === 'fin-signature') terminerSignature = undefined;
      envoyer({ type: 'taches-ecran-resultat', bilan });
    }, 0), 0);
  }
});
