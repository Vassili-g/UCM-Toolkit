/**
 * Les contrôles de structure du côté sandbox : `controler` confie les deux contrôles du kit au Worker de l'interface, par le port du calcul
 * des noms (`distant.ts`), et les mène lui-même quand le Worker manque ou ne répond pas ; `controlerHorsUcm` fait de même pour les contrôles
 * d'un fichier hors UCM et `calculerLaLibrary` pour la page Library de la Configuration. Le repli est celui de G1b : port absent, Worker
 * impossible, démarrage muet, échec ou délai. Les deux voies appellent `controlesDeStructure.ts` (fichier UCM), `controlesHorsUcm.ts` (fichier
 * hors UCM) ou `pageLibrary.ts`, donc rendent les mêmes constats ou le même message, dans le même ordre.
 *
 * Le port est celui de `sandbox/nomenclature.ts` : l'interface renvoie toutes les réponses du Worker sous les types `noms-calcules` et
 * `noms-non-calcules`, et un seul port les range. Les demandes de contrôle prennent donc un numéro de plus de `DEMANDES_DE_CONTROLE`, pour ne
 * jamais croiser celui d'une demande de Nomenclature : les deux domaines numérotent chacun à part.
 *
 * Le journal du mode Tokens note les deux contrôles (`controler-le-catalogue`, `controler-l-integrite`) avec la voie qui les a menés et, pour
 * le Worker, `worker-transfert`, `worker-demarrage` et `worker-retour`. Il ne note pas `worker-calcul` : les deux contrôles le couvrent déjà.
 * Hors UCM, il note les étapes `structure-genres`, `structure-alias`, `structure-jeux`, `structure-paires` et `structure-styles` que le calcul
 * a menées, chacune avec sa voie et la cause du repli, entre les mêmes phases `worker-*`.
 *
 * Le module n'importe pas `figma`.
 */
import { noterUnPassageDeTokens, type PassageANoter, type VoieDuCalcul } from '../lecture';
import type { Constat } from '@ucm-kit/core/controles';
import type { CauseDeRepli, ResultatDuTravail, TravailDesNoms } from '../messages/calculDesNoms';
import { controlerEtMesurer, type ConstatsDeStructure, type EntreeDesControles, type HeuresDesControles } from './controlesDeStructure';
import { controlerHorsUcm, type ConstatsHorsUcm, type EntreeHorsUcm, type EtapeMesuree } from './controlesHorsUcm';
import type { PortDeCalculDistant } from './distant';
import { calculerLaPageLibrary, type EntreeDeLaPageLibrary, type MessageDeLaPageLibrary } from './pageLibrary';

/** Les numéros des demandes de contrôle commencent ici ; les demandes de Nomenclature restent très en dessous. */
export const DEMANDES_DE_CONTROLE = 2 ** 30;
/** Les numéros des pages Library, entre ceux de Nomenclature et ceux des contrôles. */
export const DEMANDES_DE_LIBRARY = 2 ** 29;

/**
 * Le délai, en millisecondes, après lequel le sandbox mène les contrôles lui-même. Les contrôles de 2 415 variables prennent 2,6 s dans le
 * sandbox de Figma, ceux d'un fichier hors UCM 7 s : attendre 120 s un Worker muet coûterait plus que le calcul qu'il remplace.
 */
export const DELAI_DES_CONTROLES_DISTANTS = 15_000;

export interface IssueDesControles {
  readonly constats: ConstatsDeStructure;
  /** Qui a mené les contrôles. */
  readonly voie: VoieDuCalcul;
  /** Pourquoi le sandbox les a menés quand le Worker avait été tenté. */
  readonly repli?: CauseDeRepli;
}

export interface IssueDesControlesHorsUcm {
  readonly constats: readonly Constat[];
  readonly dossiersProposes: ConstatsHorsUcm['dossiersProposes'];
  /** Qui a mené les contrôles. */
  readonly voie: VoieDuCalcul;
  /** Pourquoi le sandbox les a menés quand le Worker avait été tenté. */
  readonly repli?: CauseDeRepli;
}

export interface IssueDeLaPageLibrary {
  readonly message: MessageDeLaPageLibrary;
  /** Qui a calculé la page. */
  readonly voie: VoieDuCalcul;
  /** Pourquoi le sandbox l'a calculée quand le Worker avait été tenté. */
  readonly repli?: CauseDeRepli;
}

export interface OptionsDesControlesDistants {
  /** Le port du calcul hors du sandbox ; `null` quand le sandbox n'en a pas, les contrôles s'y font alors. */
  readonly port: PortDeCalculDistant | null;
  readonly delai?: number;
  readonly maintenant?: () => number;
  /** Range un passage dans le journal du mode Tokens. */
  readonly noter?: (passage: PassageANoter) => void;
}

export interface ControlesDistants {
  /** Les constats des deux contrôles de `entree`, pour la demande de structure `demande`. Ne lève que si le contrôle du kit lève, comme avant le Worker. */
  controler(demande: number, entree: EntreeDesControles): Promise<IssueDesControles>;
  /** Les constats d'un fichier hors UCM sur `entree`, pour la demande de structure `demande`. Ne lève que si un contrôle du kit lève, comme avant le Worker. */
  controlerHorsUcm(demande: number, entree: EntreeHorsUcm): Promise<IssueDesControlesHorsUcm>;
  /**
   * La page Library de `entree`, pour la page demandée `numero`. Sans réponse du Worker, le sandbox ne calcule pas une page que `remplacee`
   * dit remplacée : il rend `null`.
   */
  calculerLaLibrary(numero: number, entree: EntreeDeLaPageLibrary, remplacee?: () => boolean): Promise<IssueDeLaPageLibrary | null>;
}

export function creerControlesDistants(options: OptionsDesControlesDistants): ControlesDistants {
  const maintenant = options.maintenant ?? Date.now;
  const noter = options.noter ?? noterUnPassageDeTokens;
  const delai = options.delai ?? DELAI_DES_CONTROLES_DISTANTS;

  const noterLesControles = (demande: number, heures: HeuresDesControles, voie: VoieDuCalcul, repli?: CauseDeRepli): void => {
    const suite = { demande, voie, ...(repli ? { repli } : {}) };
    noter({ phase: 'controler-le-catalogue', debut: heures.catalogue.debut, fin: heures.catalogue.fin, ...suite });
    noter({ phase: 'controler-l-integrite', debut: heures.integrite.debut, fin: heures.integrite.fin, ...suite });
  };

  const noterLesEtapes = (demande: number, etapes: readonly EtapeMesuree[], voie: VoieDuCalcul, repli?: CauseDeRepli): void => {
    const suite = { demande, voie, ...(repli ? { repli } : {}) };
    for (const { phase, debut, fin } of etapes) noter({ phase, debut, fin, ...suite });
  };

  /**
   * Confie `travail` au Worker. Rend son résultat quand il est de la sorte attendue, après avoir noté le transfert et le démarrage, appelé
   * `noterLeCalcul` puis noté le retour ; rend sinon la cause du repli.
   */
  const confier = async <S extends ResultatDuTravail['sorte']>(
    demande: number, travail: TravailDesNoms, sorte: S, noterLeCalcul: (resultat: Extract<ResultatDuTravail, { sorte: S }>) => void, base = DEMANDES_DE_CONTROLE,
  ): Promise<{ readonly resultat: Extract<ResultatDuTravail, { sorte: S }> } | { readonly repli?: CauseDeRepli }> => {
    if (!options.port) return {};
    try {
      const requete = options.port.calculer({ demande: base + demande, generation: demande, travail, delai });
      const issue = await requete.issue;
      if (issue.type === 'calcule' && issue.resultat.sorte === sorte) {
        const { mesure, envoyeA, recuA } = issue;
        const resultat = issue.resultat as Extract<ResultatDuTravail, { sorte: S }>;
        // Le transfert court jusqu'au Worker quand il tournait déjà ; sinon il s'arrête à l'interface et le démarrage prend la suite.
        noter({ phase: 'worker-transfert', debut: envoyeA, fin: mesure.demarrage ? mesure.recuA : mesure.travailleurRecuA, demande });
        if (mesure.demarrage) noter({ phase: 'worker-demarrage', debut: mesure.recuA, fin: mesure.travailleurRecuA, demande });
        noterLeCalcul(resultat);
        noter({ phase: 'worker-retour', debut: mesure.calculFinA, fin: recuA, demande });
        return { resultat };
      }
      return { repli: issue.type === 'repli' ? issue.cause : 'echec' };
    } catch {
      return { repli: 'echec' };
    }
  };

  return {
    async controler(demande, entree) {
      const tentative = await confier(demande, { sorte: 'controler', entree }, 'constats', (resultat) => noterLesControles(demande, resultat.heures, 'worker'));
      if ('resultat' in tentative) {
        const { resultat } = tentative;
        return { constats: { catalogue: resultat.catalogue, integrite: resultat.integrite }, voie: 'worker' };
      }
      const { repli } = tentative;
      const { heures, ...constats } = controlerEtMesurer(entree, maintenant);
      noterLesControles(demande, heures, 'sandbox', repli);
      return { constats, voie: 'sandbox', ...(repli ? { repli } : {}) };
    },
    async controlerHorsUcm(demande, entree) {
      const tentative = await confier(demande, { sorte: 'controler-hors-ucm', entree }, 'constats-hors-ucm', (resultat) => noterLesEtapes(demande, resultat.heures, 'worker'));
      if ('resultat' in tentative) return { constats: tentative.resultat.constats, dossiersProposes: tentative.resultat.dossiersProposes, voie: 'worker' };
      const { repli } = tentative;
      const { constats, heures, dossiersProposes } = controlerHorsUcm(entree, maintenant);
      noterLesEtapes(demande, heures, 'sandbox', repli);
      return { constats, dossiersProposes, voie: 'sandbox', ...(repli ? { repli } : {}) };
    },
    async calculerLaLibrary(numero, entree, remplacee = () => false) {
      const tentative = await confier(numero, { sorte: 'calculer-la-library', entree }, 'page-library', () => {}, DEMANDES_DE_LIBRARY);
      if ('resultat' in tentative) return { message: tentative.resultat.message, voie: 'worker' };
      if (remplacee()) return null;
      const { repli } = tentative;
      return { message: calculerLaPageLibrary(entree), voie: 'sandbox', ...(repli ? { repli } : {}) };
    },
  };
}
