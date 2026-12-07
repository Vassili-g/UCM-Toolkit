/**
 * Page de configuration de l'UI UCM Contract Exporter : deux onglets, Général
 * pour les réglages du poste, Dépôts pour la liste des dépôts.
 *
 * Le point d'entrée de l'UI ne conserve que le routage des messages Figma.
 */
import type { PluginMessage, ReglagesPublics } from '../../messages';
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { createInterrupteur } from 'ucm-plugin-socle/src/ui/Interrupteur';
import { copierTexte } from 'ucm-plugin-socle/src/ui/PressePapiers';
import { createListeDesDepots } from './ListeDesDepots';
import { createOnglets } from 'ucm-plugin-socle/src/ui/Onglets';
import { TEXTES } from '../textes';
import { versSandbox } from '../pont';

/** Les onglets de la configuration. */
export type OngletConfiguration = 'general' | 'depots';

/** La phrase sous les onglets, qui dit ce que l'onglet sélectionné règle. */
const DESCRIPTIONS: Record<OngletConfiguration, string> = {
  general: 'Les réglages du plugin sur ce poste.',
  depots: 'Configuration des dépôts sur lesquels sont exportés les contrats de composants et les tokens via Pull Request.',
};

/** Ce que le routeur UI pilote sur la page de configuration. */
export interface PageConfigurationUi {
  element: HTMLDivElement;
  acceptRemoteSettings(settings: ReglagesPublics): void;
  recevoirEnregistrement(message: Extract<PluginMessage, { type: 'depot-enregistre' }>): void;
  recevoirTest(message: Extract<PluginMessage, { type: 'depot-teste' }>): void;
  signalerDepotsIllisibles(message: Extract<PluginMessage, { type: 'depots-illisibles' }>): void;
  ouvrirOnglet(onglet: OngletConfiguration): void;
  ongletActif(): OngletConfiguration;
  montrerLActifEnEchec(): void;
  releaseSaveButton(): void;
  /** La version de schéma que ce bundle produit. */
  afficherVersion(version: string): void;
  /** La durée de la dernière analyse, dépliable étape par étape. */
  afficherMesure(trace: TraceDeMesure): void;
  /** Le module et la version du format que porte le fichier de tokens analysé. */
  annoncerFormat(texte: string): void;
  /** Le format appartient au fichier qu'une analyse a produit : il disparaît quand la suivante commence. */
  effacerLeFormat(): void;
}

/** « 850 ms » sous la seconde, « 4,2 s » au-delà. */
const duree = (ms: number): string => TEXTES.informations.duree(ms);

/** Ce que le plugin sait de lui-même : la version du schéma, la dernière analyse et le format de tokens lu. */
function creerInformations() {
  const element = document.createElement('div');
  element.className = 'infos-plugin';
  element.hidden = true;

  const version = document.createElement('p');
  version.className = 'infos-version';
  version.hidden = true;

  const mesure = document.createElement('details');
  mesure.className = 'infos-mesure';
  mesure.hidden = true;
  const resume = document.createElement('summary');
  const etapes = document.createElement('dl');
  etapes.className = 'infos-etapes';
  const copie = document.createElement('button');
  copie.type = 'button';
  copie.className = 'infos-copie';
  copie.textContent = TEXTES.informations.copierTrace;
  mesure.append(resume, etapes, copie);

  let traceAffichee = '';
  copie.addEventListener('click', () => {
    void copierTexte(traceAffichee);
    copie.textContent = TEXTES.informations.traceCopiee;
    setTimeout(() => {
      copie.textContent = TEXTES.informations.copierTrace;
    }, 1500);
  });

  const format = document.createElement('p');
  format.className = 'infos-format';
  format.hidden = true;

  element.append(version, mesure, format);

  return {
    element,
    afficherVersion(numero: string) {
      version.textContent = TEXTES.informations.version(numero);
      version.hidden = false;
      element.hidden = false;
    },
    afficherMesure(trace: TraceDeMesure) {
      traceAffichee = JSON.stringify(trace, null, 2);
      resume.textContent = TEXTES.informations.analyse(duree(trace.totalMs));
      etapes.replaceChildren(...trace.etapes.flatMap(({ nom, ms }) => {
        const terme = document.createElement('dt');
        terme.textContent = TEXTES.informations.etapes[nom] ?? nom;
        const valeur = document.createElement('dd');
        valeur.textContent = duree(ms);
        return [terme, valeur];
      }));
      mesure.hidden = false;
      element.hidden = false;
    },
    annoncerFormat(texte: string) {
      format.textContent = texte;
      format.hidden = false;
      element.hidden = false;
    },
    effacerLeFormat() {
      format.hidden = true;
    },
  };
}

export function createConfigurationPage(): PageConfigurationUi {
  const element = document.createElement('div');
  element.className = 'page-stack';
  element.hidden = true;

  const gestionDesTokens = createInterrupteur(
    'gerer-tokens',
    'Gérer les tokens',
    'Affiche la commande d’export des tokens. L’analyse d’un composant vérifie aussi que les tokens '
      + 'sont fusionnés dans le dépôt.',
    (valeur) => versSandbox({ type: 'gerer-tokens', valeur }),
  );
  // Visible sans dépôt : les exports sont alors téléchargés de toute façon.
  const exportLocal = createInterrupteur(
    'export-local',
    'Activer l’export local',
    'Les exports sont téléchargés sur votre poste, et aucune demande de fusion n’est ouverte.',
    (valeur) => versSandbox({ type: 'export-local', valeur }),
  );
  const panneauGeneral = document.createElement('div');
  panneauGeneral.className = 'page-stack';
  const informations = creerInformations();
  panneauGeneral.append(gestionDesTokens.element, exportLocal.element, informations.element);

  const depots = createListeDesDepots();
  const panneauDepots = depots.element;

  const description = document.createElement('p');
  description.className = 'subtitle';
  const onglets = createOnglets<OngletConfiguration>(
    'Configuration',
    [
      { id: 'general', libelle: 'Général', panneau: panneauGeneral },
      { id: 'depots', libelle: 'Dépôts', panneau: panneauDepots },
    ],
    (id) => { description.textContent = DESCRIPTIONS[id]; },
  );

  element.append(onglets.liste, description, panneauGeneral, panneauDepots);

  return {
    element,
    acceptRemoteSettings(settings: ReglagesPublics) {
      gestionDesTokens.poser(settings.tokens);
      exportLocal.poser(settings.exportLocal);
      depots.accepterReglages(settings);
    },
    recevoirEnregistrement: depots.recevoirEnregistrement,
    recevoirTest: depots.recevoirTest,
    signalerDepotsIllisibles: depots.signalerIllisible,
    ouvrirOnglet: onglets.selectionner,
    ongletActif: () => onglets.actif() ?? 'general',
    montrerLActifEnEchec: depots.montrerLActifEnEchec,
    releaseSaveButton: depots.liberer,
    afficherVersion: informations.afficherVersion,
    afficherMesure: informations.afficherMesure,
    annoncerFormat: informations.annoncerFormat,
    effacerLeFormat: informations.effacerLeFormat,
  };
}
