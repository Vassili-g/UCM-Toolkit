/**
 * Un fichier Figma pour la pose du sceau : sa racine range la déclaration et les clés d'Ignorer, son composant range le sceau. Chaque
 * écriture entre dans `journal` ; `refuser` fait lever toute écriture, `introuvable` fait rendre `null` au nœud.
 */
import { CLES_D_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import type { PortDIgnores } from '../../src/ecriture/ignores';
import type { NoeudDuSceau, PortDuSceau } from '../../src/ecriture/sceau';
import { rangementDuSceauDeFigma } from '../../src/sandbox/sceau';

export interface OptionsDuFichier {
  /** Le texte de la déclaration d'architecture ; celle d'un fichier UCM par défaut. */
  readonly declaration?: string;
  readonly ignores?: readonly string[];
  readonly refuser?: boolean;
  readonly introuvable?: boolean;
}

export function fichierDeTest(options: OptionsDuFichier = {}) {
  const racine = new Map<string, string>([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, options.declaration ?? texteDeLArchitectureDuFichier(true)]]);
  if (options.ignores) racine.set(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.ignorer}`, JSON.stringify(options.ignores));
  const donneesDuNoeud = new Map<string, string>();
  const journal: string[] = [];
  const demandes: string[] = [];
  const noeud: NoeudDuSceau = {
    getSharedPluginData: (espace, cle) => donneesDuNoeud.get(`${espace}/${cle}`) ?? '',
    setSharedPluginData(espace, cle, valeur) {
      if (options.refuser) throw new Error('Figma refuse');
      journal.push(`${espace}/${cle}`);
      donneesDuNoeud.set(`${espace}/${cle}`, valeur);
    },
  };
  const api: PortDuSceau & PortDIgnores = {
    root: {
      getSharedPluginData: (espace, cle) => racine.get(`${espace}/${cle}`) ?? '',
      setSharedPluginData(espace, cle, valeur) {
        journal.push(`racine:${espace}/${cle}`);
        racine.set(`${espace}/${cle}`, valeur);
      },
    },
    async getNodeByIdAsync(id) {
      demandes.push(id);
      return options.introuvable ? null : noeud;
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
    /** Les identifiants de nœud que la pose a demandés à Figma. */
    demandes,
    /** Le sceau écrit sur le composant, ou `''`. */
    sceau: () => donneesDuNoeud.get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.sceauValidation}`) ?? '',
    rangement: () => rangementDuSceauDeFigma(api, maintenant),
  };
}
