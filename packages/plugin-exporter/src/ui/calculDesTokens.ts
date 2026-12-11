/**
 * Le client du Worker des tokens. L'écran envoie une requête (`RequeteDeTokens` : la lecture, une vue, un contenu, un verdict) ; le client
 * la passe au Worker et rend à `rendre` sa réponse avec sa mesure, ou `non-calcule` et la cause quand le Worker ne la servira pas, après
 * quoi l'écran demande le calcul au sandbox (`calculDesTokensEcran.ts`).
 *
 * Le démarrage depuis un `Blob`, le délai de démarrage, les requêtes numérotées et le repli (`indisponible`, `demarrage`, `echec`) sont ceux
 * du socle (`ucm-plugin-socle/src/clientDeTravailleur`). Ce fichier fournit ce qui tient aux tokens : l'identité d'une réponse (demande et
 * génération) et la règle de remplacement (`calculDesTokensRemplacement.ts`). La génération courante est celle de la dernière lecture
 * envoyée : la réponse d'une autre génération est ignorée, comme celle d'une requête remplacée, et ne parvient jamais à `rendre`. Un
 * appelant n'envoie pas de requête d'une génération plus ancienne que sa dernière lecture.
 */
import { creerClientDeTravailleur, travailleurDepuisSource, type ClientDeTravailleur, type ProtocoleDeTravailleur, type Travailleur } from 'ucm-plugin-socle/src/clientDeTravailleur';
import type { ReponseDeTokens, ReponseDuTravailleurDeTokens, RequeteDeTokens } from '../messages';
import { remplaceLaDemande } from './calculDesTokensRemplacement';

export { DELAI_DE_DEMARRAGE } from 'ucm-plugin-socle/src/clientDeTravailleur';

/** Remplacé à la construction par la source du Worker (`scripts/build-ui-js.cjs`) ; absent sous Node, dans les tests et dans la galerie sans build. */
declare const __SOURCE_DU_WORKER_DE_TOKENS__: string | undefined;

/** Une réponse du Worker à une requête ; `demarre` n'en est pas une. */
type ReponseDemandee = Exclude<ReponseDuTravailleurDeTokens, { type: 'demarre' }>;

/** Ce que le client emploie d'un Worker : l'objet du navigateur, ou un faux dans un test. */
export type TravailleurDeTokens = Travailleur<RequeteDeTokens, ReponseDemandee>;

export interface OptionsDuCalculateurDeTokens {
  /** Reçoit chaque réponse rendue ou chaque repli ; une requête remplacée ou périmée n'en reçoit aucun. */
  readonly rendre: (reponse: ReponseDeTokens) => void;
  /** Crée le Worker ; lève ou rend `null` quand il est impossible. Par défaut, celui de la source embarquée. */
  readonly fabriquer?: () => TravailleurDeTokens | null;
  readonly maintenant?: () => number;
  readonly delaiDeDemarrage?: number;
  /** Rend la fonction qui annule le rappel. `setTimeout` par défaut. */
  readonly planifier?: (rappel: () => void, ms: number) => () => void;
}

export type CalculateurDeTokens = ClientDeTravailleur<RequeteDeTokens>;

/** Le Worker de la source embarquée, ou `null` quand le bundle n'en porte pas. */
function travailleurEmbarque(): TravailleurDeTokens | null {
  return travailleurDepuisSource<RequeteDeTokens, ReponseDemandee>(typeof __SOURCE_DU_WORKER_DE_TOKENS__ === 'string' ? __SOURCE_DU_WORKER_DE_TOKENS__ : undefined);
}

type Suivie = Pick<RequeteDeTokens, 'type' | 'demande' | 'generation'>;

export function creerCalculateurDeTokens(options: OptionsDuCalculateurDeTokens): CalculateurDeTokens {
  /** La génération de la dernière lecture envoyée : la seule dont une réponse compte. */
  let generationCourante = -Infinity;
  const protocole: ProtocoleDeTravailleur<RequeteDeTokens, RequeteDeTokens, ReponseDemandee, Suivie> = {
    suivre: (message) => {
      if (message.type === 'lecture') generationCourante = Math.max(generationCourante, message.generation);
      return { type: message.type, demande: message.demande, generation: message.generation };
    },
    requete: (message) => message,
    remplace: remplaceLaDemande,
    correspond: (reponse, suivi) => reponse.generation === suivi.generation && suivi.generation === generationCourante,
    repondre(reponse, { suivi, recuA, demarrage }) {
      // Un Worker qui ne tient pas la lecture de la génération courante, ou dont le calcul lève, ne sert pas la requête.
      if (reponse.type === 'perimee' || reponse.type === 'echec') {
        options.rendre({ type: 'non-calcule', demande: suivi.demande, generation: suivi.generation, requete: suivi.type, cause: 'echec' });
        return;
      }
      const { recuA: travailleurRecuA, calculDebutA, calculFinA, ...resultat } = reponse;
      options.rendre({ ...resultat, mesure: { recuA, demarrage, travailleurRecuA, calculDebutA, calculFinA } } as ReponseDeTokens);
    },
    replier: (suivi, cause) => options.rendre({ type: 'non-calcule', demande: suivi.demande, generation: suivi.generation, requete: suivi.type, cause }),
  };
  return creerClientDeTravailleur({ ...options, protocole, fabriquer: options.fabriquer ?? travailleurEmbarque });
}
