/** Le circuit Tokens de l'écran : lecture unique, choix immédiat, réponses du Worker et repli par le sandbox. */
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import type { LectureDuModeTokens, PluginMessage, ReponseDeTokens, ReponseDuCalculDeTokens, RequeteDeTokens, UiRequest } from '../messages';
import { rapprocherLeChoix, type EtatDuChoix } from '../tokens/choix';
import type { ReleveDesCollections } from '../tokens/collections';
import { mesureDuWorker } from '../tokens/mesure';
import { creerCalculateurDeTokens, type OptionsDuCalculateurDeTokens } from './calculDesTokens';
import { remplaceLaDemande } from './calculDesTokensRemplacement';

interface OptionsDuCircuit {
  rendre(message: PluginMessage): void;
  versSandbox(message: UiRequest): void;
  attendre(enCours: boolean): void;
  calculateur?: Omit<OptionsDuCalculateurDeTokens, 'rendre'>;
  tracer?: (trace: ReturnType<typeof mesureDuWorker>) => void;
}

/** Les réponses suivent les mêmes messages de rendu que la galerie. Un repli n'envoie aucun instantané au sandbox. */
export function creerCircuitDesTokens(options: OptionsDuCircuit) {
  let lecture: LectureDuModeTokens | null = null;
  let releve: ReleveDesCollections | null = null;
  let demande = 0;
  let generation = -Infinity;
  const attendues = new Map<number, RequeteDeTokens>();
  const operations = new Map<number, number>();
  let verification: Extract<PluginMessage, { type: 'verification-tokens' }> | null = null;
  const calculateur = creerCalculateurDeTokens({ ...options.calculateur, rendre: recevoirReponse });
  calculateur.demarrer();

  function demander(requete: RequeteDeTokens) {
    for (const [numero, ancienne] of attendues) if (remplaceLaDemande(requete, ancienne)) {
      attendues.delete(numero);
      operations.delete(numero);
    }
    attendues.set(requete.demande, requete);
    calculateur.recevoir(requete);
  }

  function calculerLeChoix(choix: EtatDuChoix) {
    demander({ type: 'vue', choix, generation, demande: ++demande });
    demander({ type: 'contenu', choix, generation, demande: ++demande });
  }

  function verifier() {
    if (!verification || !releve || verification.generation !== generation) return;
    const numero = ++demande;
    operations.set(numero, verification.operation);
    const requete: RequeteDeTokens = { type: 'verifier', generation, demande: numero,
      choix: rapprocherLeChoix(releve, verification.choix), empreinte: verification.empreinte };
    verification = null;
    demander(requete);
  }

  function recevoirReponse(reponse: ReponseDeTokens | ReponseDuCalculDeTokens) {
    const requete = attendues.get(reponse.demande);
    if (!requete || !lecture || reponse.generation !== generation) return;
    if (reponse.type === 'non-calcule') {
      const repli = requete.type === 'lecture' || requete.type === 'depot' ? { type: 'lecture' as const, demande: requete.demande, generation } : requete;
      options.versSandbox({ type: 'calcul-tokens-repli', requete: repli });
      return;
    }
    attendues.delete(reponse.demande);
    if ('mesure' in reponse) {
      const trace = mesureDuWorker(requete.type, generation, reponse.mesure);
      if (options.tracer) options.tracer(trace);
      else console.log('[ucm:mesure-tokens]', JSON.stringify(trace));
    }
    switch (reponse.type) {
      case 'lue':
        // Le dépôt est arrivé pendant le relevé : sa réponse porte le choix à montrer.
        if ([...attendues.values()].some(({ type }) => type === 'depot')) break;
        releve = reponse.releve;
        options.rendre({ type: 'collections', releve });
        options.rendre({ type: 'choix', etat: reponse.etat, source: lecture.source, nonLu: lecture.nonLu, publication: lecture.publication });
        // Sans dépôt lu, le contenu n'aurait aucune base à comparer : les cartes suffisent.
        if (lecture.provisoire) { demander({ type: 'vue', choix: reponse.etat, generation, demande: ++demande }); break; }
        calculerLeChoix(reponse.etat);
        verifier();
        break;
      case 'vue':
        options.rendre({ type: 'vue-du-choix', vue: reponse.vue });
        break;
      case 'contenu':
        options.rendre({ type: 'contenu-construit', ...reponse.construit });
        options.rendre({ type: 'changements', changements: reponse.changements });
        if (reponse.annonce) options.rendre({ type: 'format-tokens', texte: reponse.annonce });
        options.attendre(false);
        break;
      case 'changements':
        options.rendre({ type: 'changements', changements: reponse.changements });
        break;
      case 'verifie': {
        const operation = operations.get(reponse.demande);
        operations.delete(reponse.demande);
        if (operation !== undefined && requete.type === 'verifier') options.versSandbox({ type: 'tokens-verifies',
          operation, generation, verdict: reponse.verdict, choix: requete.choix });
        break;
      }
    }
  }

  return {
    recevoir(message: PluginMessage): boolean {
      if (message.type === 'lecture-tokens') {
        if (message.generation < generation) return true;
        generation = message.generation;
        lecture = message;
        releve = null;
        options.attendre(true);
        demander({ type: 'lecture', demande: ++demande, generation, instantane: message.instantane, depot: message.depot,
          envoi: message.envoi, contrats: message.contrats, choix: message.choix });
        return true;
      }
      if (message.type === 'depot-des-tokens') {
        if (!lecture || message.generation !== generation) return true;
        const { type: _type, ...recu } = message;
        lecture = { ...lecture, ...recu, provisoire: undefined };
        options.attendre(true);
        demander({ type: 'depot', demande: ++demande, generation, depot: message.depot, envoi: message.envoi, choix: message.choix });
        return true;
      }
      if (message.type === 'contrats-tokens') {
        if (lecture && message.generation === generation) demander({ type: 'contrats', demande: ++demande, generation, contrats: message.contrats });
        return true;
      }
      if (message.type === 'verification-tokens') {
        if (lecture && message.generation === generation) { verification = message; verifier(); }
        return true;
      }
      if (message.type === 'reponse-tokens-repli') {
        recevoirReponse(message.reponse);
        return true;
      }
      return false;
    },
    changer(choix: SelectionDeTokens) {
      if (!lecture || !releve || lecture.nonLu || lecture.provisoire) return;
      options.attendre(true);
      options.versSandbox({ type: 'choix', choix });
      calculerLeChoix(rapprocherLeChoix(releve, choix));
    },
    invalider() {
      lecture = null;
      releve = null;
      attendues.clear();
      operations.clear();
      verification = null;
    },
  };
}
