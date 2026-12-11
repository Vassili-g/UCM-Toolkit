/** Entrée dédiée au Blob du banc, sans API Figma. */
import { mesurerDansLeTravailleur, type RequeteDuBanc } from './travailleur';

const port = globalThis as unknown as { postMessage: (message: unknown) => void; onmessage: (event: { data: RequeteDuBanc }) => void };
port.onmessage = ({ data }) => {
  try { port.postMessage(mesurerDansLeTravailleur(data)); }
  catch { port.postMessage({ type: 'echec', demande: data.demande }); }
};
port.postMessage({ type: 'demarre' });
