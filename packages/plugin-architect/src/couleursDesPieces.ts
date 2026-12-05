/**
 * Les couleurs du maître d'une pièce dans l'analyse (P22, case 8.2 ; forme 15.0, §2.7, D2, F30).
 *
 * Le jugement est celui de l'Exporter : `jugerLesCouleursDesPieces` (socle) relève les occurrences de chaque pièce et appelle le verdict
 * du kit. Architect le prend sur le résultat du moteur, avant que la session le retienne sans ses nœuds (`sansLesNoeuds`). Le relevé de
 * 8.1 dit ensuite le layer, le champ et l'indice de chaque emplacement en anomalie : le kit en fait un C87 (`constatsDesCouleursDesPieces`).
 *
 * Le dossier des composants est celui d'un fichier UCM. Un fichier libre n'a pas de dossier désigné (F17) : Architect n'y signale rien.
 */
import { constatsDesCouleursDesPieces, constatsDesCouleursDInstance, DOSSIER_DES_COMPOSANTS_UCM, type CouleurDePieceJugee, type Constat, type ReleveDeComposant } from '@ucm-kit/core/controles';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';

/**
 * Les couleurs en anomalie des pièces que l'hôte pose, jugées sur le dossier des composants UCM. Une couleur d'aperçu ou réelle n'a
 * aucun constat : la session ne retient que les anomalies. Un résultat sans pièce, comme celui d'un double de test, n'en a aucune.
 */
export function anomaliesDesPieces(interne: Pick<ResultatInterne, 'pourLaPublication'>): CouleurDePieceJugee[] {
  if (!interne.pourLaPublication?.pieces?.size) return [];
  return jugerLesCouleursDesPieces(interne as ResultatInterne, { dossierDesComposants: DOSSIER_DES_COMPOSANTS_UCM }).couleurs
    .filter(({ verdict }) => verdict === 'anomalie')
    .map(({ variant, noeuds, champ, token, verdict, enDur, indice }) => ({ variant, noeuds, champ, token, verdict, ...(enDur ? { enDur, indice } : {}) }));
}

/** Les constats C87 d'une analyse : aucun dans un fichier qui ne suit pas l'architecture UCM. */
export function constatsDesPieces(releve: ReleveDeComposant, anomalies: readonly CouleurDePieceJugee[] | undefined, architectureUcm: boolean): Constat[] {
  return constatsDesCouleursDesPieces(releve, anomalies ?? [], architectureUcm ? DOSSIER_DES_COMPOSANTS_UCM : undefined);
}

/** Les constats C88 d'une analyse (8.3) : les couleurs que l'hôte change dans une instance de pièce ou de dépendance, aucun hors d'un fichier UCM. */
export function constatsDesInstances(releve: ReleveDeComposant, architectureUcm: boolean): Constat[] {
  return constatsDesCouleursDInstance(releve, architectureUcm ? DOSSIER_DES_COMPOSANTS_UCM : undefined);
}
