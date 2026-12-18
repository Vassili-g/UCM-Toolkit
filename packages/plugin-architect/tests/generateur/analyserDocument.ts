/**
 * Le raccord du générateur commun à l'analyse d'Architect : le double du document vient du socle, l'analyse est celle du plugin
 * (`traiterAvec` et `LECTEURS_DE_FIGMA`), relevé et catalogue compris. `tirer` et `reduire` reçoivent cette fonction en paramètre.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';

import { doubleDuDocument, type ResultatDAnalyse } from '../../../plugin-socle/tests/generateur/double';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import { LECTEURS_DE_FIGMA, reinitialiserLAnalyse, traiterAvec, type Lecteurs } from '../../src/sandbox/analyse';
import { avecLaPoseDuSceau, type Rangement } from '../../src/sandbox/sceau';
import { CLES_D_ARCHITECT } from '@ucm-kit/core/referentiel';
import { avecLaDeclaration, avecLaDonneeDeLaRacine } from '../outils/declarationDuFichier';
import { lecteurDHotesDuDocument } from '../outils/hotesDuDocument';

/**
 * `garderLaSession` : la session et le choix d'hôte d'une analyse précédente restent. `hotes` : le port de la recherche d'hôtes lit le document décrit (le double de Figma n'a pas `getInstancesAsync`). `hote` : l'hôte que
 * le designer choisit. `messages` reçoit tous les messages du sandbox, provisoire compris. `declaration` : le texte que le fichier range pour sa
 * déclaration d'architecture (le double déclare `ucm`) ; `''` pour un fichier sans déclaration, `texteDeLArchitectureDuFichier(false)` pour un fichier libre.
 */
export interface OptionsDAnalyse { readonly garderLaSession?: boolean; readonly hotes?: boolean; readonly lecteurDHotes?: Lecteurs['hotes']; readonly hote?: string; readonly messages?: any[];
  /** L'identifiant d'un nœud dont la lecture du relevé lève : le relevé de l'hôte d'une pièce, que l'analyse lit pour le fond de ses occurrences. */
  readonly refuserLeReleveDe?: string;
  readonly declaration?: string; readonly reglesDUsage?: boolean;
  /** Les clés d'Ignorer que la racine du fichier range. */
  readonly ignores?: readonly string[];
  /** Les noms des collections de tokens de composant que la racine du fichier range (P46, 3.3). */
  readonly collectionsDuComposant?: readonly string[];
  /** Les choix propres par composant que la racine du fichier range (P46, 5.15) : `fonction`, `mots`, `unites`. */
  readonly choixDesComposants?: readonly object[];
  /** Le rangement du sceau : avec lui, l'analyse pose le sceau comme le fait le sandbox après une demande d'Analyser. */
  readonly sceau?: (contexte: any) => Rangement;
  /** Des lecteurs qui remplacent ceux de Figma : une lecture du fichier qui lève rend l'analyse partielle. */
  readonly lecteurs?: Partial<Lecteurs> }

/** L'analyse complète du document : le dernier message `analyse`, avec le relevé et le catalogue que les lecteurs ont lus. */
export async function analyserDocument(doc: DocumentGenere, options: OptionsDAnalyse = {}): Promise<ResultatDAnalyse> {
  const { figma: monde, journal } = doubleDuDocument(doc);
  const sansIgnores = options.declaration === undefined ? monde : avecLaDeclaration(monde, options.declaration);
  const avecIgnores = options.ignores === undefined ? sansIgnores : avecLaDonneeDeLaRacine(sansIgnores, CLES_D_ARCHITECT.ignorer, JSON.stringify(options.ignores));
  const avecLesCollections = options.collectionsDuComposant === undefined ? avecIgnores : avecLaDonneeDeLaRacine(avecIgnores, CLES_D_ARCHITECT.collectionsDuComposant, JSON.stringify(options.collectionsDuComposant));
  const avecLesRegles = options.reglesDUsage === undefined ? avecLesCollections : avecLaDonneeDeLaRacine(avecLesCollections, CLES_D_ARCHITECT.reglesDUsage, options.reglesDUsage ? 'true' : '');
  const figma = options.choixDesComposants === undefined ? avecLesRegles : avecLaDonneeDeLaRacine(avecLesRegles, CLES_D_ARCHITECT.collectionsParComposant, JSON.stringify(options.choixDesComposants));
  const globale = globalThis as { figma?: unknown };
  const precedent = globale.figma;
  globale.figma = figma;
  if (!options.garderLaSession) reinitialiserLAnalyse();
  oublierLIndexDuDocument();
  const messages: any[] = [];
  let releve: any;
  let catalogue: any;
  try {
    const analyser = traiterAvec({
      ...LECTEURS_DE_FIGMA,
      ...options.lecteurs,
      ...(options.lecteurDHotes ? { hotes: options.lecteurDHotes } : options.hotes ? { hotes: lecteurDHotesDuDocument(doc) } : {}),
      releve: async (...args: Parameters<typeof LECTEURS_DE_FIGMA.releve>) => {
        if (args[0].cle === options.refuserLeReleveDe) throw new Error('Lecture refusée par Figma.');
        const r = await LECTEURS_DE_FIGMA.releve(...args);
        // Le relevé du sujet se lit en premier : celui de l'hôte, lu ensuite pour le fond des occurrences, ne le remplace pas.
        if (r.statut === 'lu' && releve === undefined) releve = r.releve;
        return r;
      },
      catalogue: async (...args: Parameters<typeof LECTEURS_DE_FIGMA.catalogue>) => {
        catalogue = await LECTEURS_DE_FIGMA.catalogue(...args);
        return catalogue;
      },
    });
    const traiter = options.sceau ? avecLaPoseDuSceau(analyser, options.sceau) : analyser;
    const debut = performance.now();
    await traiter({ type: 'analyser', demande: 1, ...(options.hote !== undefined ? { hote: options.hote } : {}) }, { figma, envoyer: (m: any) => messages.push(m), surveillerLeDocument: () => [] } as any);
    options.messages?.push(...messages);
    const final = messages.find((m) => m.type === 'analyse');
    if (!final) throw new Error(`Analyse sans final ${JSON.stringify(messages)}`);
    return { statut: final.statut, constats: final.constats, releve, catalogue, lecture: final.lecture, causes: final.causes, dureeMs: performance.now() - debut, journal };
  } finally {
    globale.figma = precedent;
  }
}
