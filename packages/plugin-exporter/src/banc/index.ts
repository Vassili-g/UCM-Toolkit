/** Banc manuel P48. Les erreurs ne publient que leur étape, jamais leur message ou les données du fichier. */
import { lireLesVariables, type LectureDesVariables } from '../tokens/exportTokens';
import { instantaneDeLaLecture, serialiserLInstantane } from '../tokens/instantane';
import { creerCalculsTokens, compterLeFichier, parcourirLesChamps } from './calculTokens';
import { ECRAN_DU_BANC } from './ecran';
import { creerMesures, type Mesure } from './mesures';
import { mesurerLeComposant, tailleEnOctets } from './composant';

/** Protocole privé de l'écran du banc, indépendant des demandes du plugin normal. */
function ouvrirLEcran() {
  let pret = false;
  let numero = 0;
  let attente: { numero: number; texte: string; resolve: () => void; reject: () => void; timer: ReturnType<typeof setTimeout> } | null = null;
  figma.ui.onmessage = (message: { type?: string; numero?: number; texte?: string }) => {
    if (message?.type === 'pret') pret = true;
    if (message?.type !== 'retour' || !attente || message.numero !== attente.numero) return;
    const courante = attente;
    attente = null;
    clearTimeout(courante.timer);
    if (message.texte === courante.texte) courante.resolve(); else courante.reject();
  };
  figma.showUI(ECRAN_DU_BANC, { width: 680, height: 440, themeColors: false });
  return {
    async transfert(texte: string): Promise<void> {
      // L'écran est créé au départ. Le premier message confirme qu'il peut recevoir le transfert.
      if (!pret) throw new Error();
      return new Promise((resolve, rejeter) => {
        const courant = ++numero;
        const reject = () => rejeter(new Error());
        const timer = setTimeout(() => { attente = null; reject(); }, 10000);
        attente = { numero: courant, texte, resolve, reject, timer };
        try { figma.ui.postMessage({ type: 'transfert', numero: courant, texte }); }
        catch { clearTimeout(timer); attente = null; reject(); }
      });
    },
    montrer(bilan: unknown) {
      const texte = JSON.stringify(bilan);
      console.log('[ucm:banc-p48]', texte);
      figma.ui.postMessage({ type: 'bilan', texte: JSON.stringify(bilan, null, 2) });
    },
  };
}

/** Une sélection absente ne déclenche aucun parcours de composant. Un échec laisse les autres mesures aller au bout. */
export async function lancerLeBanc(): Promise<void> {
  const selection = figma.currentPage.selection;
  const composant = selection.length === 1 && (selection[0].type === 'COMPONENT' || selection[0].type === 'COMPONENT_SET') ? selection[0] : null;
  const ecran = ouvrirLEcran();
  const mesures = creerMesures();
  const bilan: Record<string, unknown> = { version: 1, editorType: figma.editorType, erreursGlobales: [] };
  const erreurs = bilan.erreursGlobales as number[];
  let lecture: LectureDesVariables | undefined;
  let instantane: LectureDesVariables | undefined;
  try {
    bilan.lireLesVariables = await mesures.mesurer(lireLesVariables, (valeur) => { lecture = valeur; });
    bilan.getLocalVariablesAsync = await mesures.mesurer(() => figma.variables.getLocalVariablesAsync());
    if (lecture) {
      bilan.proprietesHote = await mesures.mesurer(() => parcourirLesChamps(lecture!));
      // Le parcours de la copie demande une première acquisition, hors des six constructions mesurées ensuite.
      try { instantane = instantaneDeLaLecture(lecture); } catch { erreurs.push(2); }
      if (instantane) bilan.proprietesInstantane = await mesures.mesurer(() => parcourirLesChamps(instantane!));
      bilan.constructionInstantane = await mesures.mesurer(() => instantaneDeLaLecture(lecture!), (valeur) => { instantane = valeur; });
      let texte: string | undefined;
      if (instantane) {
        bilan.comptes = compterLeFichier(instantane);
        const pourTransfert = serialiserLInstantane(instantane);
        bilan.stringifyInstantane = await mesures.mesurer(() => JSON.stringify(pourTransfert), (valeur) => { texte = valeur; });
        if (texte !== undefined) bilan.octetsInstantane = tailleEnOctets(texte);
      }
      const sources = [lecture, instantane];
      const calculs = sources.map((source) => source ? creerCalculsTokens(source) : null);
      const resultats: Record<string, Mesure>[] = [];
      for (const source of calculs) {
        const resultat: Record<string, Mesure> = {};
        if (source) for (const calcul of source.calculs) resultat[calcul.etape] = await mesures.mesurer(calcul.calculer, calcul.retenir);
        resultats.push(resultat);
      }
      bilan.lecture = resultats[0];
      bilan.instantane = resultats[1];
      bilan.egalites = calculs[0] && calculs[1] ? calculs[0].comparer(calculs[1]) : null;
      bilan.longueursContenu = calculs.map((source) => source?.longueurs() ?? []);
      if (texte !== undefined) bilan.transfert = { ...(await mesures.mesurer(() => ecran.transfert(texte!))), octets: tailleEnOctets(texte) };
    } else erreurs.push(1);
  } catch { erreurs.push(3); }
  if (composant) {
    try { bilan.composant = await mesurerLeComposant(composant, mesures); }
    catch { erreurs.push(4); }
  } else bilan.composant = null;
  bilan.tachesSynchrones = { ...mesures.taches(), methode: 'tranches-instrumentees' };
  try { ecran.montrer(bilan); } catch {
    // La console garde les chiffres même si la fenêtre a été fermée pendant le banc.
    console.log('[ucm:banc-p48]', JSON.stringify(bilan));
  }
}
