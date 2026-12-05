/**
 * Les couleurs du maître d'une pièce dans l'analyse (P22, case 8.2 ; forme 15.0, §2.7, D2, F30).
 *
 * Le jugement est celui de l'Exporter : `jugerLesCouleursDesPieces` (socle) relève les occurrences de chaque pièce et appelle le verdict
 * du kit. Architect le prend sur le résultat du moteur, avant que la session le retienne sans ses nœuds (`sansLesNoeuds`). Le relevé de
 * 8.1 dit ensuite le layer, le champ et l'indice de chaque emplacement en anomalie : le kit en fait un C87 (`constatsDesCouleursDesPieces`).
 *
 * Le dossier des composants est celui d'un fichier UCM. Un fichier libre n'a pas de dossier désigné (F17) : Architect n'y signale rien.
 */
import { constatsDesCouleursDesPieces, constatsDesCouleursDInstance, DOSSIER_DES_COMPOSANTS_UCM, type CatalogueDeReference, type ContexteDHote, type CouleurDePieceJugee, type Constat, type ReleveDeComposant } from '@ucm-kit/core/controles';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';

/**
 * Les couleurs en anomalie des pièces que l'hôte pose, jugées sur le dossier des composants UCM. Une couleur d'aperçu ou réelle n'a
 * aucun constat : la session ne retient que les anomalies. Un résultat sans pièce, comme celui d'un double de test, n'en a aucune.
 */
export function anomaliesDesPieces(interne: Pick<ResultatInterne, 'pourLaPublication'>): CouleurDePieceJugee[] {
  return couleursDesPieces(interne).filter(({ verdict }) => verdict === 'anomalie');
}

/** Tous les verdicts des couleurs des pièces que l'hôte pose, réelles, d'aperçu et en anomalie, et les aperçus d'icône tenus de leur dépendance. */
function couleursDesPieces(interne: Pick<ResultatInterne, 'pourLaPublication'>): CouleurDePieceJugee[] {
  if (!interne.pourLaPublication?.pieces?.size) return [];
  const { couleurs, tenues } = jugerLesCouleursDesPieces(interne as ResultatInterne, { dossierDesComposants: DOSSIER_DES_COMPOSANTS_UCM });
  // Une couleur qu'une icône tient de sa dépendance n'a de verdict que repeinte partout : réelle ou en anomalie, elle n'est pas jugée ici
  // (C92 la dit), et un verdict en anomalie ferait un C87.
  return [...couleurs, ...tenues.filter(({ verdict }) => verdict === 'apercu')]
    .map(({ variant, noeuds, champ, token, verdict, enDur, indice }) => ({ variant, noeuds, champ, token, verdict, ...(enDur ? { enDur, indice } : {}) }));
}

/**
 * Les verdicts des couleurs d'une pièce analysée seule : ceux que l'analyse de l'hôte rend pour les variantes de la pièce, `variantes`
 * étant les identifiants des variantes du maître. C'est le jugement du socle sur l'hôte, sans second calcul : la pièce et son hôte
 * rendent les mêmes verdicts.
 */
export function couleursDeLaPiece(interneDeLHote: Pick<ResultatInterne, 'pourLaPublication'>, variantes: ReadonlySet<string>): CouleurDePieceJugee[] {
  return couleursDesPieces(interneDeLHote).filter(({ variant }) => variantes.has(variant));
}

/** Les constats C87 d'une analyse : aucun dans un fichier qui ne suit pas l'architecture UCM. `hote` est le contexte d'une pièce analysée seule. */
export function constatsDesPieces(releve: ReleveDeComposant, anomalies: readonly CouleurDePieceJugee[] | undefined, architectureUcm: boolean, hote?: ContexteDHote): Constat[] {
  return constatsDesCouleursDesPieces(releve, anomalies ?? [], architectureUcm ? DOSSIER_DES_COMPOSANTS_UCM : undefined, hote);
}

/**
 * Les constats C88 et C92 d'une analyse (8.3) : les couleurs que l'hôte change dans une instance de pièce ou de dépendance, et les icônes qui
 * gardent celle de leur composant, aucun hors d'un fichier UCM. Avec le catalogue, chaque C92 reçoit le token de l'hôte du variant. Les `verdicts` sont ceux de l'hôte sur les
 * variantes de pièce : une couleur d'icône repeinte par chaque occurrence (verdict `apercu`) n'a pas de C92.
 */
export function constatsDesInstances(releve: ReleveDeComposant, architectureUcm: boolean, hote?: ContexteDHote, catalogue?: CatalogueDeReference, verdicts?: readonly CouleurDePieceJugee[]): Constat[] {
  return constatsDesCouleursDInstance(releve, architectureUcm ? DOSSIER_DES_COMPOSANTS_UCM : undefined, hote, catalogue, verdicts);
}

/** Un identifiant de calque lu sous une instance : `I<instance>;<calque>`, comme Figma nomme les calques d'une instance. */
const estSousLeCalque = (noeud: string, calque: string): boolean => noeud === calque || noeud.startsWith(`${calque};`) || noeud.startsWith(`I${calque};`);

/**
 * Retire d'une pièce analysée seule les constats C66 de couleur que le jugement de l'hôte remplace. C66 juge la liaison du maître de la
 * pièce ; l'hôte n'affiche pas cette liaison quand chaque occurrence repeint le calque, et seul ce cas est un verdict d'aperçu. Un calque
 * dont chaque verdict cité vaut `apercu` perd son C66. Un verdict `reelle` (le token est celui de l'hôte, la couleur part en production),
 * un verdict `anomalie` ou un calque que le jugement ne cite pas gardent leur constat : C66 juge alors la liaison que l'hôte affiche.
 */
export function sansLesCouleursJugeesParLHote(constats: readonly Constat[], couleurs: readonly CouleurDePieceJugee[], releve: Pick<ReleveDeComposant, 'variants'>): Constat[] {
  if (couleurs.length === 0) return [...constats];
  // Un constat de typographie nomme les variantes par leur nom, le jugement par leur identifiant.
  const estUnApercu = (nomDeVariante: string, calque: string): boolean => releve.variants.some(({ id, nom }) => {
    if (nom !== nomDeVariante) return false;
    const citees = couleurs.filter(({ variant, noeuds }) => variant === id && noeuds.some((noeud) => estSousLeCalque(noeud, calque)));
    return citees.length > 0 && citees.every(({ verdict }) => verdict === 'apercu');
  });
  return constats.filter((constat) => {
    if (constat.code !== 'C66' || !String(constat.faits.motif ?? '').startsWith('couleur') || constat.layers.length === 0) return true;
    return !constat.layers.every((calque) => constat.variants.some((variante) => estUnApercu(variante, calque)));
  });
}
