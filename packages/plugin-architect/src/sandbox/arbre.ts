/** Le domaine `arbre` : la lecture du relevé des variables et son annulation. */
import { espaceDuProfil } from '@ucm-kit/core/format';

import { compterLesAppelsDuPort, lireLeReleveAcquis, lireLeVocabulaire, mesurerUnePhaseDeTokens, type PhaseDeLecture, type RacineDeNommage } from '../lecture';
import { cadencerLAvancement } from 'ucm-plugin-socle/src/cadenceDeLAvancement';
import { PREMIERE_VUE } from 'ucm-plugin-socle/src/traceDuDemarrage';

import type { DemandeDArbre } from '../messages/arbre';
import type { Releve } from '../modele';
import { commencerUneAcquisition } from './acquisition';
import type { Contexte, Traiter } from './contexte';
import { portDeLecture } from './lectureDeFigma';
import { avecLesLocalesDOuverture, demarrage } from './ouverture';

export const TYPES: readonly DemandeDArbre['type'][] = ['lire-releve', 'premiere-vue', 'annuler'];

/** Les demandes que l'interface a annulées, lectures du relevé et du composant confondues. */
export const annulees = new Set<number>();
let revision = 0;

function avecLeVocabulaire(releve: Releve, racine: RacineDeNommage): Releve {
  const vocabulaire = lireLeVocabulaire(racine);
  return vocabulaire ? { ...releve, vocabulaire } : releve;
}

const respirer = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

async function lireReleve(demande: number, avecProvisoire: boolean, { figma, envoyer }: Contexte): Promise<void> {
  // L'acquisition s'ouvre avant la première lecture : une demande de Nomenclature qui arrive pendant le relevé reprend ses locales.
  const acquisition = commencerUneAcquisition();
  const avancer = cadencerLAvancement<PhaseDeLecture>((avancement) => envoyer({ type: 'progression', demande, ...avancement }));
  try {
    const issue = await mesurerUnePhaseDeTokens('lire-releve', (appels) => lireLeReleveAcquis(compterLesAppelsDuPort(avecLesLocalesDOuverture(portDeLecture(figma)), appels), figma.root.name, revision + 1, {
      annulee: () => annulees.has(demande),
      progression: (phase, fait, total) => avancer({ phase, fait, total }),
    }, () => Date.now(), espaceDuProfil(figma.root.documentColorProfile), {
      apresLesLocales: (locales) => acquisition.offrirLesLocales(locales),
      respirer,
      ...(avecProvisoire ? { provisoire: (releve) => {
        envoyer({ type: 'releve-provisoire', demande, releve: avecLeVocabulaire(releve, figma.root) });
        demarrage.noter('variables');
      } } : {}),
    }), Date.now, demande);
    if (issue.statut === 'annule') {
      acquisition.annuler();
      envoyer({ type: 'annulation', demande });
      return;
    }
    revision += 1;
    acquisition.conclure({ revision, luA: issue.releve.luA, lues: issue.lues, idsLocaux: issue.idsLocaux });
    envoyer({ type: 'releve', demande, releve: avecLeVocabulaire(issue.releve, figma.root) });
    demarrage.noter('variables');
    demarrage.noter('alias');
  } catch (erreur) {
    acquisition.echouer();
    envoyer({ type: 'lecture-echouee', demande, message: erreur instanceof Error ? erreur.message : String(erreur) });
  } finally {
    annulees.delete(demande);
  }
}

export const traiter: Traiter<DemandeDArbre> = async (demande, contexte) => {
  switch (demande.type) {
    case 'lire-releve':
      await lireReleve(demande.demande, demande.provisoire === true, contexte);
      return;
    case 'premiere-vue':
      demarrage.noter(PREMIERE_VUE);
      return;
    case 'annuler':
      annulees.add(demande.demande);
      return;
  }
};
