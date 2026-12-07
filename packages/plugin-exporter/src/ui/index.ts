
/**
 * Point d'entrée de l'interface UCM Contract Exporter.
 * Il assemble les vues et route les messages entre le DOM et le sandbox Figma.
 */
import type { Mode, PluginMessage, Provenance } from '../messages';
import type { CarteCommandeUi } from './components/CarteCommande';
import { createBarre } from './components/Barre';
import { montrerConfiguration, montrerTravail, type ElementsDeBascule } from 'ucm-plugin-socle/src/ui/EnTete';
import { createConfigurationPage } from './components/ConfigurationPage';
import type { OngletConfiguration } from './components/ConfigurationPage';
import { createCarteComposant } from './components/CarteComposant';
import { createCarteTokens } from './components/CarteTokens';
import { createPiedDePage } from './components/PiedDePage';
import { createResizeGrip } from 'ucm-plugin-socle/src/ui/ResizeGrip';
import { versSandbox } from './pont';

/**
 * `index.html` déclare ce conteneur, et ce bundle n'est chargé dans aucun autre
 * document. Son absence signalerait un gabarit cassé, que le build refuse déjà
 * (`tests/buildUi.test.ts`).
 */
const app = document.getElementById('app') as HTMLElement;
app.className = 'container';

/** Le contenu de l'écran de travail : la ligne de repli du dépôt, puis la vue du mode affiché. */
const travail = document.createElement('div');
travail.className = 'page-stack';

const composant = createCarteComposant({
  onAnalyser: () => demanderAnalyse(composant, 'analyser-composant'),
  onPublier: () => demanderPublication(composant),
  onCreer: () => demanderCreation(),
});

const tokens = createCarteTokens({
  onAnalyser: () => demanderAnalyse(tokens, 'analyser-tokens'),
  onPublier: () => demanderPublication(tokens),
});

const CARTES: Record<Mode, CarteCommandeUi> = { tokens, composant };

/** Une vue par mode : une seule est visible, selon `modeAffiche()`. */
function creerVue(mode: Mode, carte: CarteCommandeUi): HTMLDivElement {
  const vue = document.createElement('div');
  vue.className = 'page-stack';
  vue.setAttribute('data-vue', mode);
  vue.append(carte.element);
  return vue;
}
const vueTokens = creerVue('tokens', tokens);
const vueComposant = creerVue('composant', composant);

const depotRepli = document.createElement('p');
depotRepli.className = 'depot-repli';
depotRepli.hidden = true;

const configurationPage = createConfigurationPage();
const configPage = configurationPage.element;

/**
 * Les deux pages que la barre alterne. L'engrenage rouvre le dernier onglet consulté pendant la session, Général au
 * premier clic.
 */
function showConfiguration(onglet: OngletConfiguration = configurationPage.ongletActif()) {
  configurationPage.ouvrirOnglet(onglet);
  enConfiguration = true;
  montrerConfiguration(navigation());
  rafraichirLaBarre();
}

/** Les éléments que la bascule du socle montre ou masque. */
function navigation(): ElementsDeBascule {
  return { travail, configuration: configPage, settingsButton: barre.settingsButton, backButton: barre.backButton };
}

function showExports() {
  enConfiguration = false;
  montrerTravail(navigation());
  rafraichirLaBarre();
}

const barre = createBarre({
  onMode: (mode) => {
    modeCourant = mode;
    versSandbox({ type: 'mode', mode });
    rafraichirLaBarre();
  },
  onActualiser: () => {
    const mode = modeAffiche();
    demanderAnalyse(CARTES[mode], mode === 'tokens' ? 'analyser-tokens' : 'analyser-composant');
  },
  onSettings: () => showConfiguration(),
  onBack: showExports,
});

/** Le mode du dernier message `mode` ou du dernier clic sur la bascule. */
let modeCourant: Mode = 'tokens';
let enConfiguration = false;

/** Sans gestion des tokens, le mode Tokens n'existe pas : le mode Composant s'affiche, quoi que dise `modeCourant`. */
function modeAffiche(): Mode {
  return gestionDesTokens === true ? modeCourant : 'composant';
}

/** Recalcule la barre et la vue visible ; elle se relit après chaque message et chaque geste. */
function rafraichirLaBarre() {
  const mode = modeAffiche();
  vueTokens.hidden = mode !== 'tokens';
  vueComposant.hidden = mode !== 'composant';
  barre.mettreAJour({
    mode,
    bascule: gestionDesTokens === true,
    actualiser: !occupee && CARTES[mode].estAnalysee(),
    configuration: enConfiguration,
  });
}

let active: CarteCommandeUi = composant;
let occupee = false;

/** La destination du dernier `settings` reçu, `null` avant le premier. */
let destinationCourante: string | null = null;
/** Le réglage « Gérer les tokens » du dernier `settings`, `null` avant le premier. */
let gestionDesTokens: boolean | null = null;
/** Le numéro de la dernière analyse ou publication demandée. */
let operationLancee = 0;

/**
 * Un résultat s'affiche s'il vient de la dernière opération et de la
 * destination affichée. Un message sans provenance vient du routeur, hors de
 * toute opération.
 */
function resultatActuel({ destination, operation }: Partial<Provenance>): boolean {
  if (operation !== undefined && operation !== operationLancee) return false;
  return destination === undefined || destinationCourante === null || destination === destinationCourante;
}

/** La fin de la dernière opération libère l'interface, même quand son résultat est écarté. */
function finDeLOperation({ operation }: Partial<Provenance>): boolean {
  return operation === undefined || operation === operationLancee;
}

function occuper(valeur: boolean) {
  occupee = valeur;
  active.marquerOccupee(valeur);
  for (const carte of [composant, tokens]) carte.element.inert = valeur && carte !== active;
  app.setAttribute('aria-busy', String(valeur));
  rafraichirLaBarre();
}

function demanderAnalyse(
  carte: CarteCommandeUi,
  type: 'analyser-composant' | 'analyser-tokens',
) {
  if (occupee) return;
  active = carte;
  carte.reinitialiser();
  occuper(true);
  carte.ecrireNote('loading', 'Traitement en cours…');
  operationLancee += 1;
  versSandbox({ type, operation: operationLancee });
}

/**
 * La création des règles, seule demande qui écrive dans le document.
 *
 * `reinitialiser()` efface ici le résultat de l'analyse précédente, qui portait
 * sur un composant sans ses règles, et rend « Analyser le composant » de
 * nouveau disponible. Il ne s'appelle jamais au succès : il effacerait la note
 * qui dit combien de règles ont été posées.
 */
function demanderCreation() {
  if (occupee) return;
  active = composant;
  composant.reinitialiser();
  occuper(true);
  operationLancee += 1;
  versSandbox({ type: 'creer-regles', operation: operationLancee });
}

function demanderPublication(carte: CarteCommandeUi) {
  if (occupee) return;
  active = carte;
  occuper(true);
  operationLancee += 1;
  versSandbox({ type: 'publier', genre: carte === composant ? 'component' : 'tokens', operation: operationLancee });
}

travail.append(depotRepli, vueTokens, vueComposant);

/**
 * Le dernier état de connexion reçu. Aucun écran ne l'affiche depuis la disparition de la pastille : le pied de publication
 * en lira la destination (lot 3.4).
 */
const connexion: { dernier: Extract<PluginMessage, { type: 'connection' }> | null } = { dernier: null };

/**
 * Le pied de page porte la version de schéma que ce bundle produit, et la durée
 * de la dernière analyse.
 */
const piedDePage = createPiedDePage();

let interfaceMontee = false;

onmessage = (event: MessageEvent<{ pluginMessage?: PluginMessage }>) => {
  const message = event.data.pluginMessage;
  if (!message) return;

  if (message.type === 'mode') {
    modeCourant = message.mode;
    if (!interfaceMontee) {
      app.append(barre.element, travail, configPage, piedDePage.element, createResizeGrip(versSandbox));
      interfaceMontee = true;
    }
  }

  if (message.type === 'settings') {
    configurationPage.acceptRemoteSettings(message.settings);
    const { destination } = message.settings;
    // Un résultat décrit sa destination : il ne survit qu'à des réglages qui la gardent.
    if (destinationCourante !== null && destination !== destinationCourante) {
      composant.changerDeSujet();
      tokens.changerDeSujet();
    }
    destinationCourante = destination;
    // Réactivée, la carte revient vide : le sandbox relit les collections. Au
    // premier `settings`, le résumé a pu arriver avant lui et reste.
    if (message.settings.tokens && gestionDesTokens === false) tokens.attendreLeResume();
    gestionDesTokens = message.settings.tokens;
  }

  if (message.type === 'cible') {

    composant.afficher(message);
  }

  if (message.type === 'recherche-regles') composant.suivreLaRecherche(message.rang, message.total);

  if (message.type === 'tokens') tokens.afficher(message);

  if (message.type === 'format-tokens') tokens.annoncerFormat(message.texte);

  if (message.type === 'phase' && resultatActuel(message)) active.ecrireNote('loading', message.texte);

  if (message.type === 'avancement' && resultatActuel(message)) {
    active.ecrireAvancement(message.fraction, message.fait, message.total, message.resteMs);
  }

  if (message.type === 'mesure') piedDePage.afficherMesure(message.trace);

  if (message.type === 'verdict') {
    if (finDeLOperation(message)) occuper(false);
    if (resultatActuel(message)) {
      active.ecrireNote(message.etat, message.texte);
      const publier = active.proposerPublication(message.action);
      if (message.action) publier.focus();

      active.marquerAnalysee();
    }
  }

  if (message.type === 'depot') {
    depotRepli.textContent = message.repli ? message.ligne ?? '' : '';
    depotRepli.hidden = !depotRepli.textContent;
  }
  if (message.type === 'depot-enregistre') configurationPage.recevoirEnregistrement(message);
  if (message.type === 'depot-teste') configurationPage.recevoirTest(message);
  if (message.type === 'depots-illisibles') configurationPage.signalerDepotsIllisibles(message);
  if (message.type === 'connection') connexion.dernier = message;

  if (message.type === 'log' && resultatActuel(message)) active.compteRendu.ajouterPublication(message.text, message.level);

  if (message.type === 'diagnostic' && resultatActuel(message)) {
    active.compteRendu.ajouterDiagnostic(message);
  }

  if (message.type === 'schema-version') {
    piedDePage.afficherVersion(message.version);
  }

  if (message.type === 'status') {
    const actuel = resultatActuel(message);
    if (message.state === 'loading') {
      if (actuel) occuper(true);
    } else if (finDeLOperation(message)) {
      occuper(false);
    }
    if (actuel) active.ecrireNote(message.state, message.text);
  }

  if (message.type === 'download') {
    const link = document.createElement('a');
    const blob = new Blob([message.content], { type: 'application/json' });
    link.href = URL.createObjectURL(blob);
    link.download = message.filename || 'download.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
    if (resultatActuel(message)) {
      active.compteRendu.ajouterPublication(
        `Fichier téléchargé : ${message.filename || 'download.json'}`,
        'success',
      );
    }
  }

  if (message.type === 'demande' && resultatActuel(message)) {
    active.compteRendu.ajouterLien(message.libelle, message.url);
  }

  rafraichirLaBarre();
};

versSandbox({ type: 'ui-ready' });

window.addEventListener('error', (event: ErrorEvent) => {
  occuper(false);
  configurationPage.releaseSaveButton();
  active.ecrireNote('error', `Erreur UI : ${event.message}`);
  active.compteRendu.ajouterPublication(`Erreur UI : ${event.message}`, 'error');
});
