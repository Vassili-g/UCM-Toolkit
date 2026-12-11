/**
 * Le client du Worker des noms. Le sandbox envoie un travail (`calcul-des-noms`) : calcul du bilan, lecture, simulation, geste. Le client le
 * passe au Worker et rend au sandbox le résultat (`noms-calcules`), ou la raison pour laquelle il n'y en a pas (`noms-non-calcules`), après
 * quoi le sandbox travaille lui-même.
 *
 * Le démarrage depuis un `Blob`, le délai de démarrage, les requêtes numérotées et le repli (`indisponible`, `demarrage`, `echec`) sont ceux
 * du socle (`ucm-plugin-socle/src/clientDeTravailleur`). Ce fichier fournit ce qui tient aux noms : les messages, l'identité d'une réponse
 * (demande, génération, révision), les étapes d'un calcul de bilan et la règle de remplacement. Un nouveau calcul de bilan remplace ceux
 * qui attendent encore : la réponse d'une analyse remplacée, et toute réponse dont la demande, la génération ou la révision diffère, sont
 * ignorées.
 */
import { creerClientDeTravailleur, travailleurDepuisSource, type ClientDeTravailleur, type ProtocoleDeTravailleur, type Travailleur } from 'ucm-plugin-socle/src/clientDeTravailleur';
import type { EtapeDesNoms } from '../../messages/nomenclature';
import { estCalculDesNoms, type MesureDuCalculDistant, type MessageDeCalculDesNoms, type ReponseDuCalculDesNoms, type ResultatDuTravail } from '../../messages/calculDesNoms';
import type { ReponseDuTravailleur, RequeteDuTravailleur } from './calculDesNomsWorker';

export { estCalculDesNoms };
export { DELAI_DE_DEMARRAGE } from 'ucm-plugin-socle/src/clientDeTravailleur';

/** Remplacé à la construction par la source du Worker (`scripts/build-ui-js.cjs`) ; absent sous Node, dans les tests et dans la galerie sans build. */
declare const __SOURCE_DU_WORKER_DE_NOMS__: string | undefined;

/** Une réponse du Worker à une requête ; `demarre` n'en est pas une. */
type ReponseDemandee = Exclude<ReponseDuTravailleur, { type: 'demarre' }>;

/** Ce que le client emploie d'un Worker : l'objet du navigateur, ou un faux dans un test. */
export type TravailleurDeNoms = Travailleur<RequeteDuTravailleur, ReponseDemandee>;

export interface OptionsDuCalculateurDeNoms {
  /** Vers le sandbox (`versSandbox`). */
  readonly envoyer: (reponse: ReponseDuCalculDesNoms) => void;
  /** Crée le Worker ; lève ou rend `null` quand il est impossible. Par défaut, celui de la source embarquée. */
  readonly fabriquer?: () => TravailleurDeNoms | null;
  /** Reçoit chaque étape que le Worker annonce pour un calcul de bilan : l'écran la montre, le sandbox ne la voit pas. */
  readonly surEtape?: (demande: number, etape: EtapeDesNoms) => void;
  readonly maintenant?: () => number;
  readonly delaiDeDemarrage?: number;
  /** Rend la fonction qui annule le rappel. `setTimeout` par défaut. */
  readonly planifier?: (rappel: () => void, ms: number) => () => void;
}

export type CalculateurDeNoms = ClientDeTravailleur<MessageDeCalculDesNoms>;

/** Le Worker de la source embarquée, ou `null` quand le bundle n'en porte pas. */
function travailleurEmbarque(): TravailleurDeNoms | null {
  return travailleurDepuisSource<RequeteDuTravailleur, ReponseDemandee>(typeof __SOURCE_DU_WORKER_DE_NOMS__ === 'string' ? __SOURCE_DU_WORKER_DE_NOMS__ : undefined);
}

interface Suivie {
  readonly sorte: string;
  readonly demande: number;
  readonly generation: number;
  readonly revision: string;
}

const identite = (requete: Suivie) => ({ demande: requete.demande, generation: requete.generation, revision: requete.revision });

export function creerCalculateurDeNoms(options: OptionsDuCalculateurDeNoms): CalculateurDeNoms {
  const protocole: ProtocoleDeTravailleur<MessageDeCalculDesNoms, RequeteDuTravailleur, ReponseDemandee, Suivie> = {
    suivre: (message) => ({ sorte: message.travail.sorte, demande: message.demande, generation: message.generation, revision: message.revision }),
    requete: (message) => ({ type: 'travailler', demande: message.demande, generation: message.generation, revision: message.revision, travail: message.travail }),
    // Une analyse plus récente remplace celles qui attendent encore : leur réponse ne servirait plus.
    remplace: (nouvelle, ancienne) => nouvelle.sorte === 'calculer' && ancienne.sorte === 'calculer',
    correspond: (reponse, suivi) => reponse.generation === suivi.generation && reponse.revision === suivi.revision,
    intermediaire: (reponse) => reponse.type === 'etape',
    repondre(reponse, { suivi, recuA, demarrage }) {
      if (reponse.type === 'etape') {
        options.surEtape?.(reponse.demande, reponse.etape);
        return;
      }
      if (reponse.type === 'echec') {
        options.envoyer({ type: 'noms-non-calcules', ...identite(suivi), cause: 'echec' });
        return;
      }
      const mesure: MesureDuCalculDistant = {
        recuA, demarrage, travailleurRecuA: reponse.recuA, calculDebutA: reponse.calculDebutA, calculFinA: reponse.calculFinA,
      };
      options.envoyer({ type: 'noms-calcules', ...identite(suivi), resultat: reponse.resultat as ResultatDuTravail, mesure });
    },
    replier: (suivi, cause) => options.envoyer({ type: 'noms-non-calcules', ...identite(suivi), cause }),
  };
  return creerClientDeTravailleur({
    protocole,
    fabriquer: options.fabriquer ?? travailleurEmbarque,
    maintenant: options.maintenant,
    delaiDeDemarrage: options.delaiDeDemarrage,
    planifier: options.planifier,
  });
}
