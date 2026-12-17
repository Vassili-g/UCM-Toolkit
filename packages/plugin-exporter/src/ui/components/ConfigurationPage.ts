/**
 * Les Réglages de l'UI UCM Exporter : une page sans onglets, ouverte par l'engrenage de la barre et fermée par le
 * bouton à icône de sa tête. Le titre et sa rangée reprennent les styles d'en-tête du socle.
 * Elle porte « Gérer les tokens », les fichiers pour le code du dépôt actif et ce que le plugin sait de lui-même. Le tiroir de la destination
 * choisit l'export local et gère les dépôts.
 */
import type { ReglagesPublics } from '../../messages';
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { creerBoutonIcone } from 'ucm-plugin-socle/src/ui/EnTete';
import { createInterrupteur } from 'ucm-plugin-socle/src/ui/Interrupteur';
import { copierTexte } from 'ucm-plugin-socle/src/ui/PressePapiers';
import { TEXTES } from '../textes';
import { versSandbox } from '../pont';
import { creerReglageDesFichiers, type ReglageDesFichiersUi } from './ReglageDesFichiers';

/** Ce que le routeur UI pilote sur la page des Réglages. */
export interface PageConfigurationUi {
  element: HTMLElement;
  /** Le bouton à icône qui ferme la page : l'interface lui rend le focus à l'ouverture. */
  fermer: HTMLButtonElement;
  acceptRemoteSettings(settings: ReglagesPublics): void;
  /** La version de schéma que ce bundle produit. */
  afficherVersion(version: string): void;
  /** La durée de la dernière analyse, dépliable étape par étape. */
  afficherMesure(trace: TraceDeMesure): void;
  /** Le module et la version du format que porte le fichier de tokens analysé. */
  annoncerFormat(texte: string): void;
  /** Le format appartient au fichier qu'une analyse a produit : il disparaît quand la suivante commence. */
  effacerLeFormat(): void;
  /** Le réglage des fichiers pour le code que le sandbox a rangé (`sorties-du-plugin`). */
  recevoirLeReglageDesFichiers: ReglageDesFichiersUi['recevoirLeReglage'];
  /** Le réglage effectif des fichiers pour le code, tel que le dernier contenu construit le donne. */
  recevoirLesFichiers: ReglageDesFichiersUi['recevoirLesSorties'];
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

export function createConfigurationPage({ onFermer }: { onFermer: () => void }): PageConfigurationUi {
  const element = document.createElement('section');
  element.className = 'page-stack reglages';
  element.setAttribute('aria-label', TEXTES.reglages.titre);
  element.hidden = true;

  const tete = document.createElement('div');
  tete.className = 'header-topline';
  const titre = document.createElement('h2');
  titre.className = 'page-title';
  titre.textContent = TEXTES.reglages.titre;
  const fermer = creerBoutonIcone('fermer', { etiquette: TEXTES.reglages.fermer, infobulle: TEXTES.reglages.fermer }, onFermer);
  tete.append(titre, fermer);

  const gestionDesTokens = createInterrupteur(
    'gerer-tokens',
    'Gérer les tokens',
    'Affiche la commande d’export des tokens. L’analyse d’un composant vérifie aussi que les tokens '
      + 'sont fusionnés dans le dépôt.',
    (valeur) => versSandbox({ type: 'gerer-tokens', valeur }),
  );
  const fichiers = creerReglageDesFichiers({ auRegler: (reglage) => versSandbox({ type: 'regler-sorties', reglage }) });
  const informations = creerInformations();
  element.append(tete, gestionDesTokens.element, fichiers.element, informations.element);

  return {
    element,
    fermer,
    acceptRemoteSettings(settings: ReglagesPublics) {
      gestionDesTokens.poser(settings.tokens);
      const actif = settings.exportLocal || !settings.tokens ? undefined : settings.depots.find(({ id }) => id === settings.actif);
      fichiers.poserLeDepot(actif ? { id: actif.id, nom: actif.nom } : null);
    },
    recevoirLeReglageDesFichiers: fichiers.recevoirLeReglage,
    recevoirLesFichiers: fichiers.recevoirLesSorties,
    afficherVersion: informations.afficherVersion,
    afficherMesure: informations.afficherMesure,
    annoncerFormat: informations.annoncerFormat,
    effacerLeFormat: informations.effacerLeFormat,
  };
}
