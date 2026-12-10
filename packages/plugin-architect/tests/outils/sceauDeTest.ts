/**
 * Un fichier Figma pour la pose du sceau : sa racine range la déclaration et les clés d'Ignorer, son composant range le sceau. Les
 * nœuds sont ceux du double du `document` (`BaliseAction` par défaut), que la pose projette pour calculer l'empreinte : le test qui retouche
 * le document (`calqueDe(document, …).props`) voit la retouche à la pose suivante. La donnée partagée du nœud s'écrit dans ce fichier, pas
 * dans le double. Chaque écriture entre dans `journal` ; `refuser` fait lever toute écriture, `introuvable` fait rendre `null` au nœud.
 */
import { CLES_D_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import type { Cession } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import type { PortDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { doubleDuDocument } from '../../../plugin-socle/tests/generateur/double';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import type { PortDIgnores } from '../../src/ecriture/ignores';
import type { NoeudDuSceau, PortDuSceau } from '../../src/ecriture/sceau';
import { rangementDuSceauDeFigma } from '../../src/sandbox/sceau';
import { baliseAction } from '../../../plugin-socle/tests/generateur/baliseAction';

export interface OptionsDuFichier {
  /** Le texte de la déclaration d'architecture ; celle d'un fichier UCM par défaut. */
  readonly declaration?: string;
  readonly ignores?: readonly string[];
  readonly refuser?: boolean;
  readonly introuvable?: boolean;
  /** Le document dont la pose projette le jeu de variants. */
  readonly document?: DocumentGenere;
  /** La cession de la projection : rien ne cède par défaut ; un test y lève, ou retouche le fichier pendant la projection. */
  readonly cession?: Cession;
  /** Le texte du sceau que le jeu porte avant la pose, sans entrer dans `journal`. */
  readonly sceauDejaPose?: string;
}

export function fichierDeTest(options: OptionsDuFichier = {}) {
  const racine = new Map<string, string>([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, options.declaration ?? texteDeLArchitectureDuFichier(true)]]);
  if (options.ignores) racine.set(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.ignorer}`, JSON.stringify(options.ignores));
  const donneesDuNoeud = new Map<string, string>();
  if (options.sceauDejaPose !== undefined) donneesDuNoeud.set(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.sceauValidation}`, options.sceauDejaPose);
  const journal: string[] = [];
  const demandes: string[] = [];
  const document = options.document ?? baliseAction();
  let monde: { signature: string; figma: PortDeLaProjection & { getNodeByIdAsync(id: string): Promise<object | null> } } | null = null;
  let sansInvisibles = false;
  /** Le double du document tel qu'il est maintenant : relu quand le document a changé. */
  const figmaDuDocument = () => {
    const signature = JSON.stringify(document.noeuds);
    if (monde?.signature !== signature) monde = { signature, figma: doubleDuDocument(document).figma as NonNullable<typeof monde>['figma'] };
    return monde.figma;
  };
  const donnees: Pick<NoeudDuSceau, 'getSharedPluginData' | 'setSharedPluginData'> = {
    getSharedPluginData: (espace, cle) => donneesDuNoeud.get(`${espace}/${cle}`) ?? '',
    setSharedPluginData(espace, cle, valeur) {
      if (options.refuser) throw new Error('Figma refuse');
      journal.push(`${espace}/${cle}`);
      donneesDuNoeud.set(`${espace}/${cle}`, valeur);
    },
  };
  const enveloppe = (noeud: object): NoeudDuSceau & object => new Proxy(noeud, {
    get: (cible, cle) => (cle === 'getSharedPluginData' || cle === 'setSharedPluginData' ? donnees[cle] : Reflect.get(cible, cle)),
  }) as NoeudDuSceau & object;
  const api: PortDuSceau & PortDIgnores = {
    root: {
      getSharedPluginData: (espace, cle) => racine.get(`${espace}/${cle}`) ?? '',
      setSharedPluginData(espace, cle, valeur) {
        journal.push(`racine:${espace}/${cle}`);
        racine.set(`${espace}/${cle}`, valeur);
      },
    },
    get skipInvisibleInstanceChildren() { return monde ? monde.figma.skipInvisibleInstanceChildren : sansInvisibles; },
    set skipInvisibleInstanceChildren(valeur: boolean) { sansInvisibles = valeur; if (monde) monde.figma.skipInvisibleInstanceChildren = valeur; },
    async getNodeByIdAsync(id) {
      demandes.push(id);
      if (options.introuvable) return null;
      const noeud = await figmaDuDocument().getNodeByIdAsync(id);
      return noeud ? enveloppe(noeud) : null;
    },
  };
  // Chaque lecture de l'horloge avance d'une seconde : une date réécrite se distingue de celle qui est gardée.
  let secondes = 0;
  const maintenant = () => new Date(Date.UTC(2026, 11, 7, 10, 0, secondes++)).toISOString();
  return {
    api,
    journal,
    /** Range ces clés d'Ignorer à la racine, sans entrer dans `journal` : le designer les a rangées avant la demande. */
    rangerLesIgnores: (cles: readonly string[]) => racine.set(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.ignorer}`, JSON.stringify(cles)),
    /** Les identifiants de nœud que la pose a demandés à Figma : celui du sceau en premier, puis ceux que la projection lit (composants, cibles d'override). */
    demandes,
    /** Le sceau écrit sur le composant, ou `''`. */
    sceau: () => donneesDuNoeud.get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.sceauValidation}`) ?? '',
    rangement: () => rangementDuSceauDeFigma(api, maintenant, () => options.cession ?? { cederSiBesoin: () => undefined }),
  };
}
