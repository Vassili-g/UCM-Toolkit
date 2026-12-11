/** Banc manuel P48. Les erreurs ne publient que leur étape, jamais leur message ou les données du fichier. */
import { lireLesVariables, type LectureDesVariables } from '../tokens/exportTokens';
import { instantaneDeLaLecture, serialiserLInstantane } from '../tokens/instantane';
import { creerCalculsTokens, compterLeFichier, parcourirLesChamps } from './calculTokens';
import { ECRAN_DU_BANC } from './ecran';
import { creerMesures, type Mesure } from './mesures';
import { mesurerLeComposant, tailleEnOctets } from './composant';
import { mesurerLaLecture } from './lecture';
import type { BilanDuWorker } from './clientTravailleur';

/** Protocole privé de l'écran du banc, indépendant des demandes du plugin normal. */
function ouvrirLEcran() {
  let pret = false;
  let numero = 0;
  let attente: { numero: number; longueur: number; resolve: () => void; reject: () => void; timer: ReturnType<typeof setTimeout> } | null = null;
  let recevoirWorker: ((bilan: BilanDuWorker) => void) | undefined;
  let recevoirTaches: ((bilan: unknown) => void) | undefined;
  // L'écran rend la longueur reçue, pas le texte : un écho de l'instantané en recopiait plusieurs mégaoctets dans le sandbox.
  figma.ui.onmessage = (message: { type?: string; numero?: number; longueur?: number; bilan?: any }) => {
    if (message?.type === 'pret') pret = true;
    if (message?.type === 'worker-resultat') recevoirWorker?.(message.bilan);
    if (message?.type === 'taches-ecran-resultat') recevoirTaches?.(message.bilan);
    if (message?.type !== 'retour' || !attente || message.numero !== attente.numero) return;
    const courante = attente;
    attente = null;
    clearTimeout(courante.timer);
    if (message.longueur === courante.longueur) courante.resolve(); else courante.reject();
  };
  figma.showUI(ECRAN_DU_BANC, { width: 680, height: 460, themeColors: false });
  const debut = Date.now();
  return {
    async worker(texte: string): Promise<BilanDuWorker & { retourVersSandboxMs?: number }> {
      if (!pret) return { cause: 'indisponible' };
      return new Promise(resolve => {
        const timer = setTimeout(() => { recevoirWorker = undefined; resolve({ cause: 'echec' }); }, 600000);
        recevoirWorker = bilan => {
          clearTimeout(timer);
          recevoirWorker = undefined;
          resolve('cause' in bilan ? bilan : { ...bilan, retourVersSandboxMs: Date.now() - bilan.envoyeA });
        };
        try { figma.ui.postMessage({ type: 'worker', demande: 1, texte, envoyeA: Date.now() }); }
        catch { clearTimeout(timer); recevoirWorker = undefined; resolve({ cause: 'echec' }); }
      });
    },
    async taches(action?: 'debut-signature' | 'fin-signature'): Promise<unknown> {
      if (!pret) return { methode: 'indisponible' };
      return new Promise(resolve => {
        const timer = setTimeout(() => { recevoirTaches = undefined; resolve({ methode: 'indisponible' }); }, 10000);
        recevoirTaches = bilan => { clearTimeout(timer); recevoirTaches = undefined; resolve(bilan); };
        try { figma.ui.postMessage({ type: 'taches-ecran', action }); }
        catch { clearTimeout(timer); recevoirTaches = undefined; resolve({ methode: 'indisponible' }); }
      });
    },
    async transfert(texte: string): Promise<void> {
      // L'écran est créé au départ. Le premier message confirme qu'il peut recevoir le transfert.
      if (!pret) throw new Error();
      return new Promise((resolve, rejeter) => {
        const courant = ++numero;
        const reject = () => rejeter(new Error());
        const timer = setTimeout(() => { attente = null; reject(); }, 10000);
        attente = { numero: courant, longueur: texte.length, resolve, reject, timer };
        try { figma.ui.postMessage({ type: 'transfert', numero: courant, texte }); }
        catch { clearTimeout(timer); attente = null; reject(); }
      });
    },
    /** Annonce l'étape qui commence, avec le bilan déjà pris, que l'écran garde téléchargeable. */
    etape(etape: string, bilan: unknown) {
      const secondes = Math.round((Date.now() - debut) / 1000);
      console.log('[ucm:banc-p48:etape]', secondes, etape);
      try { figma.ui.postMessage({ type: 'etape', etape, secondes, texte: JSON.stringify(bilan, null, 2) }); } catch { /* écran fermé */ }
    },
    montrer(bilan: unknown) {
      const texte = JSON.stringify(bilan);
      console.log('[ucm:banc-p48]', texte);
      figma.ui.postMessage({ type: 'bilan', texte: JSON.stringify(bilan, null, 2) });
    },
  };
}

/**
 * Une sélection absente ne déclenche aucun parcours de composant. Un échec laisse les autres mesures aller au bout.
 * Les deux sources se mesurent l'une après l'autre, et le texte de l'instantané se libère avant les calculs.
 */
export async function lancerLeBanc(): Promise<void> {
  const selection = figma.currentPage.selection;
  const composant = selection.length === 1 && (selection[0].type === 'COMPONENT' || selection[0].type === 'COMPONENT_SET') ? selection[0] : null;
  const ecran = ouvrirLEcran();
  const mesures = creerMesures();
  const bilan: Record<string, unknown> = { version: 2, editorType: figma.editorType, erreursGlobales: [] };
  const erreurs = bilan.erreursGlobales as number[];
  let lecture: LectureDesVariables | undefined;
  let instantane: LectureDesVariables | undefined;
  try {
    ecran.etape('lecture des variables', bilan);
    bilan.lireLesVariables = await mesures.mesurer(lireLesVariables, (valeur) => { lecture = valeur; });
    bilan.getLocalVariablesAsync = await mesures.mesurer(() => figma.variables.getLocalVariablesAsync());
    if (lecture) {
      ecran.etape('lecture décomposée', bilan);
      try { bilan.lectureDecomposee = await mesurerLaLecture(lecture); } catch { erreurs.push(5); }
      ecran.etape('instantané', bilan);
      bilan.proprietesHote = await mesures.mesurer(() => parcourirLesChamps(lecture!));
      // Le parcours de la copie demande une première acquisition, hors des six constructions mesurées ensuite.
      try { instantane = instantaneDeLaLecture(lecture); } catch { erreurs.push(2); }
      if (instantane) bilan.proprietesInstantane = await mesures.mesurer(() => parcourirLesChamps(instantane!));
      bilan.constructionInstantane = await mesures.mesurer(() => instantaneDeLaLecture(lecture!), (valeur) => { instantane = valeur; });
      if (instantane) {
        bilan.comptes = compterLeFichier(instantane);
        ecran.etape('transfert vers l’écran', bilan);
        await mesurerLeTransfert(instantane, bilan, mesures, ecran);
      }
      const sources = [lecture, instantane];
      const noms = ['lecture', 'instantane'] as const;
      const calculs = sources.map((source) => source ? creerCalculsTokens(source) : null);
      for (let rang = 0; rang < calculs.length; rang++) {
        const source = calculs[rang];
        const resultat: Record<string, Mesure> = {};
        bilan[noms[rang]] = resultat;
        if (source) for (const calcul of source.calculs) {
          ecran.etape(`${noms[rang]} · ${calcul.etape}`, bilan);
          resultat[calcul.etape] = await mesures.mesurer(calcul.calculer, calcul.retenir);
        }
      }
      bilan.egalites = calculs[0] && calculs[1] ? calculs[0].comparer(calculs[1]) : null;
      const worker = bilan.worker as BilanDuWorker | undefined;
      if (worker && !('cause' in worker) && calculs[1]) {
        bilan.egalitesWorker = calculs[1].comparer({ sorties: () => worker.sorties });
      }
      bilan.longueursContenu = calculs.map((source) => source?.longueurs() ?? []);
    } else erreurs.push(1);
  } catch { erreurs.push(3); }
  lecture = undefined;
  instantane = undefined;
  if (composant) {
    ecran.etape('signature du composant', bilan);
    try { bilan.composant = await mesurerLeComposant(composant, mesures, { tachesEcran: {
      commencer: () => ecran.taches('debut-signature'), terminer: () => ecran.taches('fin-signature'),
    } }); }
    catch { erreurs.push(4); }
  } else bilan.composant = null;
  bilan.tachesSynchrones = { ...mesures.taches(), methode: 'tranches-instrumentees' };
  bilan.tachesEcran = await ecran.taches();
  try { ecran.montrer(bilan); } catch {
    // La console garde les chiffres même si la fenêtre a été fermée pendant le banc.
    console.log('[ucm:banc-p48]', JSON.stringify(bilan));
  }
}

/** Le texte de l'instantané ne vit que le temps de sa mesure, pour laisser sa mémoire aux calculs qui suivent. */
async function mesurerLeTransfert(instantane: LectureDesVariables, bilan: Record<string, unknown>,
  mesures: ReturnType<typeof creerMesures>, ecran: ReturnType<typeof ouvrirLEcran>): Promise<void> {
  const pourTransfert = serialiserLInstantane(instantane);
  let texte: string | undefined;
  bilan.stringifyInstantane = await mesures.mesurer(() => JSON.stringify(pourTransfert), (valeur) => { texte = valeur; });
  if (texte === undefined) return;
  const envoye = texte;
  bilan.octetsInstantane = tailleEnOctets(envoye);
  bilan.transfert = { ...(await mesures.mesurer(() => ecran.transfert(envoye))), octets: bilan.octetsInstantane };
  ecran.etape('Worker de l’écran', bilan);
  bilan.worker = await ecran.worker(envoye);
}
