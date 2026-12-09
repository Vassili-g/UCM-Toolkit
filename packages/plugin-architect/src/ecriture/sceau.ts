/**
 * Le sceau de validation : Architect le range dans les données partagées du composant, sous `CLE_DU_SCEAU` de `ESPACE_ARCHITECT`, quand
 * l'analyse n'a laissé aucun constat ouvert (P34). Le nœud est le jeu de variants, ou le composant autonome ; une pièce interne n'en
 * porte pas. L'empreinte est celle du composant Figma : la pose relit le nœud, le projette (`projeterLeComposant`) et hache la projection
 * (`empreinteDuComposant`), comme l'Exporter le fait pour juger. Le contrat de l'analyse n'y entre pas.
 *
 * Un fichier qui ne déclare pas `ucm` ne reçoit rien. Un sceau que `verdictDuSceau` juge `valide` garde sa date et n'est pas réécrit ;
 * tout autre état (absent, périmé, illisible, d'une version future, d'une autre version d'empreinte) est remplacé. Une écriture que Figma
 * refuse, un nœud introuvable, une projection qui lève ou un sceau de plus de 100 kB rendent « non posé » sans lever. `encore` est la garde
 * de génération : elle se relit après la projection, qui cède la main entre deux calques, juste avant d'écrire.
 */
import { CLE_DU_SCEAU, VERSION_DE_L_EMPREINTE, VERSION_DU_MOTEUR_DE_VALIDATION, VERSION_DU_SCEAU, ecrireLeSceau, empreinteDuComposant, lireLeSceau, verdictDuSceau, type SceauDeValidation } from '@ucm-kit/core/protocoles';
import { ESPACE_ARCHITECT, documentEnUcmComplet } from '@ucm-kit/core/referentiel';

import type { RaisonDeNonPose } from '../messages/sceau';
import type { Cession } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import type { PortDIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import { projeterLeComposant, type PortDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';

export interface NoeudDuSceau {
  readonly removed?: boolean;
  getSharedPluginData(espace: string, cle: string): string;
  setSharedPluginData(espace: string, cle: string, valeur: string): void;
}

/** Ce que la pose demande à `figma` : le parcours de la projection (le réglage des instances, la lecture d'un nœud) et les données de la racine. */
export interface PortDuSceau extends PortDeLaProjection {
  /** La racine porte la déclaration du fichier et les clés d'Ignorer, que la pose lit. */
  readonly root: PortDIgnores['root'];
  getNodeByIdAsync(id: string): Promise<(NoeudDuSceau & object) | null>;
}

/** Ce que la pose a décidé avant d'écrire : un refus et sa raison, ou le nœud à sceller avec les clés d'Ignorer rangées. */
export type DecisionDeLaPose =
  | { readonly pose: false; readonly raison: RaisonDeNonPose }
  | { readonly pose: true; readonly noeud: string; readonly ignores: readonly string[] };

/** `aucun` : rien à dire, hors UCM ou quand l'analyse a changé pendant la pose. */
export type ResultatDuSceau =
  | { readonly etat: 'aucun' }
  | { readonly etat: 'pose' | 'deja-valide'; readonly sceau: SceauDeValidation }
  | { readonly etat: 'non-pose'; readonly raison: RaisonDeNonPose };

const refus = (raison: RaisonDeNonPose): ResultatDuSceau => ({ etat: 'non-pose', raison });

export function estUcm(api: Pick<PortDuSceau, 'root'>): boolean {
  try {
    return documentEnUcmComplet(api.root);
  } catch {
    return false;
  }
}

export async function poserLeSceau(api: PortDuSceau, decision: DecisionDeLaPose, maintenant: () => string, encore: () => boolean, cession: Cession): Promise<ResultatDuSceau> {
  if (!estUcm(api)) return { etat: 'aucun' };
  if (!decision.pose) return refus(decision.raison);
  let noeud: Awaited<ReturnType<PortDuSceau['getNodeByIdAsync']>>;
  try {
    noeud = await api.getNodeByIdAsync(decision.noeud);
  } catch {
    return refus('ecriture-refusee');
  }
  if (!noeud || noeud.removed) return refus('ecriture-refusee');
  let empreinte: string;
  try {
    empreinte = empreinteDuComposant(await projeterLeComposant(noeud, api, cession));
  } catch {
    return refus('lecture-echouee');
  }
  try {
    if (!encore()) return { etat: 'aucun' };
    const actuel = { empreinte, ignores: [...decision.ignores].sort(), empreinteVersion: VERSION_DE_L_EMPREINTE, moteurVersion: VERSION_DU_MOTEUR_DE_VALIDATION };
    const lu = lireLeSceau(noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU));
    if (lu.etat === 'courant' && verdictDuSceau(lu, actuel) === 'valide') return { etat: 'deja-valide', sceau: lu.sceau };
    const sceau: SceauDeValidation = { version: VERSION_DU_SCEAU, ...actuel, date: maintenant() };
    const texte = ecrireLeSceau(sceau);
    noeud.setSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU, texte);
    if (noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU) !== texte) return refus('ecriture-refusee');
    return { etat: 'pose', sceau };
  } catch {
    return refus('ecriture-refusee');
  }
}
