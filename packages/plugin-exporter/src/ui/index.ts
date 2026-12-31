
/**
 * Point d'entrée de l'interface UCM Exporter.
 * Il assemble les vues et route les messages entre le DOM et le sandbox Figma. Le choix Tokens alimente aussi la feuille de revue.
 * Le pied ouvre la destination ou montre le constat bloquant du mode affiché.
 * Un écran de chargement tient la fenêtre jusqu'à la première vue prête : la vue Tokens après sa première lecture entière, la vue Composant
 * après son premier message de sujet, ou la vue d'un échec de lecture.
 */
import type { JugementTransmis, Mode, PluginMessage, Provenance, ReglagesPublics } from '../messages';
import type { VueDeCommande } from './components/CarteCommande';
import { createBarre } from './components/Barre';
import { createConfigurationPage } from './components/ConfigurationPage';
import { createEcranDeChargement } from 'ucm-plugin-socle/src/ui/EcranDeChargement';
import logo from '../../../../docs/marque/logos/ucm-exporter.svg';
import { createListeDesDepots } from './components/ListeDesDepots';
import { createVueComposant } from './components/VueComposant';
import { createCarteTokens } from './components/CarteTokens';
import { createPiedDePublication, DESTINATION_PAR_DEFAUT, type DestinationDuPied, type EtatDuPied } from './components/PiedDePublication';
import { TEXTES } from './textes';
import { createResizeGrip } from 'ucm-plugin-socle/src/ui/ResizeGrip';
import { versSandbox } from './pont';
import { creerCircuitDesTokens } from './calculDesTokensEcran';

let dernierRegard = -Infinity;
function signalerLeRegard(): void {
  const maintenant = Date.now();
  if (maintenant - dernierRegard < 1000) return;
  dernierRegard = maintenant;
  versSandbox({ type: 'regard' });
}
document.addEventListener('mouseenter', signalerLeRegard);
window.addEventListener('focus', signalerLeRegard);

/**
 * `index.html` déclare ce conteneur, et ce bundle n'est chargé dans aucun autre
 * document. Son absence signalerait un gabarit cassé, que le build refuse déjà
 * (`tests/buildUi.test.ts`).
 */
const app = document.getElementById('app') as HTMLElement;
app.className = 'container';
/** L'écran de chargement occupe la fenêtre dès l'ouverture : la barre, la vue et le pied restent cachés jusqu'à `finirLeChargement`. */
const chargement = createEcranDeChargement({ logo, marque: 'exporter', nomDeLaJauge: TEXTES.chargement.jauge });
app.setAttribute('data-chargement', '');
app.append(chargement.element);

/** Le contenu de l'écran de travail : la vue du mode affiché. */
const travail = document.createElement('div');
travail.className = 'travail';

const composant = createVueComposant({
  onCreer: () => demanderCreation(),
  onConfiguration: () => ouvrirLaGestion(),
  onTokens: () => { modeCourant = 'tokens'; versSandbox({ type: 'mode', mode: 'tokens' }); rafraichirLaBarre(); },
  onOuvrir: (url) => versSandbox({ type: 'open-external', url }),
  onTelecharger: telecharger,
});

const tokens = createCarteTokens({
  onChoix: (choix) => {
    lecturePendantPublication = false;
    oublier('tokens');
    tokens.reinitialiser();
    // Les changements affichés restent jusqu'au message du nouveau choix : la bande effacée ferait remonter les cartes sous le clic suivant.
    // Le contenu affiché n'est plus celui du choix : le pied attend l'empreinte du nouveau.
    contenuDesTokens = null;
    if (circuitDesTokensActif) circuitDesTokens.changer(choix);
    else versSandbox({ type: 'choix', choix });
    rafraichirLaBarre();
  },
  onActualiser: () => versSandbox({ type: 'actualiser' }),
});
// Avant la première lecture, la carte garde son attente : la première `vue-du-choix` la révèle d'un coup.
tokens.attendreLaPremiereLecture();

const CARTES: Record<Mode, VueDeCommande> = { tokens, composant };

/** Une vue par mode : une seule est visible, selon `modeAffiche()`. La vue du composant est elle-même son élément. */
const vueTokens = document.createElement('div');
vueTokens.className = 'page-stack';
vueTokens.setAttribute('data-vue', 'tokens');
vueTokens.append(tokens.element);
const vueComposant = composant.element;
vueComposant.setAttribute('data-vue', 'composant');

const configurationPage = createConfigurationPage({ onFermer: () => showExports() });
const configPage = configurationPage.element;

/** Les Réglages remplacent la zone de travail sous la barre, qui reste. Le pied se grise. */
function showConfiguration() {
  enConfiguration = true;
  travail.hidden = true;
  configPage.hidden = false;
  rafraichirLaBarre();
  configurationPage.fermer.focus();
}

function showExports(rendreLeFocus = true) {
  enConfiguration = false;
  configPage.hidden = true;
  travail.hidden = false;
  rafraichirLaBarre();
  if (rendreLeFocus) barre.settingsButton.focus();
}

/** Ce que chaque mode a appris de sa dernière opération : le geste que le verdict propose, puis le résultat d'une publication. */
interface SuiviDuMode {
  /** Le libellé du verdict, `null` quand il n'y a rien à publier, `undefined` sans verdict. */
  action: string | null | undefined;
  /** La ligne de succès d'une publication et le lien de sa demande. */
  resultat: { texte: string; url: string | null } | null;
  /** Le lien de la demande, reçu avant la ligne de succès. */
  demande: string | null;
  libelleDemande?: string;
  /** Le jugement du sceau de la dernière analyse ; absent hors structure UCM, où le sandbox n'en envoie aucun. */
  sceau?: JugementTransmis;
}
const suivi: Record<Mode, SuiviDuMode> = {
  tokens: { action: undefined, resultat: null, demande: null },
  composant: { action: undefined, resultat: null, demande: null },
};
function oublier(mode: Mode) {
  suivi[mode] = { action: undefined, resultat: null, demande: null };
}
const modeDeLaCarte = (carte: VueDeCommande): Mode => (carte === tokens ? 'tokens' : 'composant');

/** Vrai quand le choix de l'export de tokens n'est pas lu : Publier reste grisé jusqu'à un Actualiser réussi. */
let choixNonLu = false;
/** Le contenu que le choix affiché produit (5.7) : le pied en renvoie l'empreinte à Publier (5.8). `null` avant la première construction. */
let contenuDesTokens: Extract<PluginMessage, { type: 'contenu-construit' }> | null = null;
/** Une lecture de Publier rafraîchit les cartes, mais ne remplace pas l'empreinte annoncée avant ce geste. */
let empreinteDuPied: string | null = null;
let lecturePendantPublication = false;
let verificationDesTokens = false;
/** Une autre destination se lit : la vue des tokens reste affichée, grisée, et le pied tourne jusqu'au contenu construit. */
let relectureDesTokens = false;
/** Une autre destination relance l'analyse du composant affiché : sa vue reste, figée, et le pied tourne jusqu'au verdict. */
let reanalyseDuComposant = false;
let circuitDesTokensActif = false;
const circuitDesTokens = creerCircuitDesTokens({ rendre: recevoirMessage, versSandbox, attendre(enCours) {
  verificationDesTokens = enCours;
  if (enCours) contenuDesTokens = null;
  rafraichirLaBarre();
} });
/** Le nom du composant sélectionné, `null` sans composant exportable. */
let nomDuComposant: string | null = null;
/** Le dernier dépôt visé reçu ; son `repli` dit pourquoi l'export sera téléchargé. */
let depotVise: Extract<PluginMessage, { type: 'depot' }> | null = null;
/** L'opération en cours : seule une publication produit un résultat que le pied affiche. */
let operationEnCours: 'analyse' | 'creation' | 'publication' | null = null;

/** Les dépôts enregistrés et le tiroir qui les montre : le pied ouvre et referme le tiroir, la liste dit quelle vue y mettre. */
const depots = createListeDesDepots({
  auChoisir: () => pied.fermerLeTiroir(),
  auDemanderLaVue: (vue) => pied.montrerLaVue(vue),
  auFermerLAjout: (id) => {
    if (id !== null) {
      // Le dépôt est rangé ; le `settings` qui suit dit s'il est la destination et referme le tiroir ou rend la liste.
      depotAjoute = id;
      return;
    }
    if (depots.vueParDefaut() === 'destination') pied.montrerLaVue('destination');
    else pied.fermerLeTiroir();
  },
});

/** Le dépôt que le formulaire d'ajout vient d'enregistrer, tant que les réglages qui le contiennent n'ont pas été reçus. */
let depotAjoute: string | null = null;

/** Le dernier `settings` reçu : la destination du pied s'en déduit. */
let reglagesRecus: ReglagesPublics | null = null;

const pied = createPiedDePublication({
  onPublier: () => demanderPublication(CARTES[modeAffiche()]),
  onTelecharger: demanderLeTelechargement,
  onOuvrir: (url) => versSandbox({ type: 'open-external', url }),
  onBlocage: montrerLePointBloquant,
  onConnexion: ouvrirLaGestion,
  vues: { destination: depots.destination, gestion: depots.gestion, ajout: depots.nouvelAjout, parDefaut: depots.vueParDefaut },
});

function montrerLePointBloquant() {
  if (modeAffiche() === 'tokens') tokens.montrerPremierBloquant();
  else composant.element.querySelector<HTMLElement>('.ton-bloquant')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** La gestion des dépôts s'ouvre dans le tiroir, sur le dépôt actif quand sa connexion échoue. */
function ouvrirLaGestion() {
  pied.montrerLaVue('gestion');
  depots.montrerLActifEnEchec();
}

/**
 * Où l'export irait : le dépôt actif et sa branche, ou le poste, par choix du designer (export local) ou faute de dépôt actif.
 * Avant le premier `settings`, le poste.
 */
function destinationDuPied(): DestinationDuPied {
  if (reglagesRecus === null) return DESTINATION_PAR_DEFAUT;
  const { exportLocal, actif, depots: enregistres } = reglagesRecus;
  const depot = exportLocal ? undefined : enregistres.find(({ id }) => id === actif);
  if (depot === undefined) {
    const faute = depotVise !== null && depotVise.repli !== null ? depotVise.ligne : null;
    return { ...DESTINATION_PAR_DEFAUT, repli: exportLocal ? null : faute };
  }
  const refusee = connexion.dernier?.state === 'disconnected' ? connexion.dernier.pastille : null;
  const etat = connexion.dernier?.state;
  const point = etat === 'connected' || etat === 'checking' || etat === 'disconnected' ? etat : null;
  return { signe: 'depot', nom: depot.nom, branche: depot.baseBranch, repli: null, connexion: refusee, point };
}

/** Ce que le pied montre : `null` sans sujet. */
function etatDuPied(): EtatDuPied | null {
  const mode = modeAffiche();
  const carte = CARTES[mode];
  if (mode === 'tokens' ? tokens.resumeDuChoix() === null : !nomDuComposant) return null;
  const ceMode = active === carte;
  const ici = { quoi: mode === 'tokens' ? tokens.resumeDuChoix()! : composant.nomDuFichier() ?? '',
    ...(mode === 'tokens' && tokens.alerteDuChoix() ? { alerte: tokens.alerteDuChoix()! } : {}) };
  const { action, resultat } = suivi[mode];
  if (occupee && ceMode && operationEnCours === 'publication') return { sorte: 'en-cours', quoi: ici.quoi };
  if (resultat && !occupee) {
    if (mode === 'composant') return { sorte: 'publie' };
    return { sorte: 'resultat', texte: resultat.texte, ...(resultat.url ? { ouvrir: { url: resultat.url } } : {}) };
  }
  if (mode === 'tokens') return etatDuPiedDesTokens(ici);
  if (reanalyseDuComposant) return { sorte: 'desactive', ...ici, quoi: TEXTES.publication.verificationEnCours, raison: null, chargement: true };
  // Le refus reste celui du sandbox au départ de Publier : ici, le pied dit d'avance pourquoi il ne partira pas.
  const { sceau } = suivi[mode];
  if (sceau && sceau !== 'valide') return { sorte: 'desactive', ...ici, raison: sceau };
  if (composant.publicationBloquee()) return { sorte: 'bloque', quoi: TEXTES.publication.controleBloquant, cliquable: true };
  if (occupee || !carte.estAnalysee() || action === undefined) return { sorte: 'desactive', ...ici, raison: null };
  if (action === null) return { sorte: 'desactive', ...ici, raison: 'rien-a-publier' };
  return { sorte: 'pret', ...ici, libelle: action };
}

/**
 * Le pied du mode Tokens se déduit du contenu construit (5.7), sans analyse : il se grise tant qu'aucun contenu n'attend, quand
 * le choix ou le dépôt n'est pas lu (le téléchargement reste offert), quand le contenu est identique à la dernière publication
 * et qu'aucun fichier pour le code n'est à écrire ni à retirer, comme `publishArtifact` en juge.
 */
function etatDuPiedDesTokens(ici: { quoi: string; alerte?: string }): EtatDuPied {
  if (relectureDesTokens) return { sorte: 'desactive', ...ici, quoi: TEXTES.publication.lectureEnCours, raison: null, chargement: true };
  if (verificationDesTokens) return { sorte: 'desactive', ...ici, quoi: TEXTES.publication.verificationEnCours, raison: null, chargement: true };
  // Un point bloquant refuse aussi le téléchargement : le pied n'offre pas le bouton secondaire.
  if (!occupee && tokens.pointsBloquants() > 0) return { sorte: 'bloque', quoi: TEXTES.publication.pointsACorriger(tokens.pointsBloquants()), cliquable: true };
  if (choixNonLu) return { sorte: 'desactive', ...ici, raison: 'choix-non-lu', telecharger: true };
  if (tokens.aucuneCollection()) return { sorte: 'desactive', ...ici, raison: 'aucune-collection' };
  if (tokens.libraryIllisible()) return { sorte: 'desactive', ...ici, raison: 'library-illisible' };
  const construit = contenuDesTokens;
  if (occupee || construit === null) return { sorte: 'desactive', ...ici, raison: null };
  if (construit.erreur !== null) return { sorte: 'desactive', ...ici, quoi: construit.erreur, raison: null };
  if (construit.depot === 'non-lu') return { sorte: 'desactive', ...ici, raison: 'depot-non-lu', telecharger: true };
  const fichiersATraiter = construit.sorties?.fichiers.some(({ etat }) => etat !== 'inchange') ?? false;
  if (construit.verdict?.jumeau && !fichiersATraiter) return { sorte: 'desactive', ...ici, raison: 'rien-a-publier' };
  if (ici.alerte !== undefined) return { sorte: 'alerte', ...ici, alerte: ici.alerte };
  return { sorte: 'pret', ...ici };
}

const barre = createBarre({
  onMode: (mode) => {
    if (enConfiguration) showExports(false);
    if (mode === 'composant' && operationEnCours !== 'publication') quitterLesTokens();
    modeCourant = mode;
    versSandbox({ type: 'mode', mode });
    rafraichirLaBarre();
  },
  onActualiser: () => {
    if (enConfiguration) showExports(false);
    if (modeAffiche() === 'tokens') {
      if (lectureEnEchec) effacerLEchecDeLecture();
      versSandbox({ type: 'actualiser' });
    } else demanderAnalyse(composant);
  },
  onSettings: () => (enConfiguration ? showExports() : showConfiguration()),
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
    actualiser: !occupee && (CARTES[mode].estAnalysee() || (mode === 'tokens' && (tokens.resumeDuChoix() !== null || lectureEnEchec))),
  });
  pied.poserLaDestination(destinationDuPied());
  // Rien ne part pendant une publication, d'un mode ou de l'autre, ni derrière les Réglages ouverts.
  pied.geler(enConfiguration || (occupee && operationEnCours === 'publication'));
  pied.mettreAJour(etatDuPied());
}

let active: VueDeCommande = composant;
let occupee = false;
/** La lecture du mode Tokens a échoué hors de toute opération : la carte porte l'échec, et Actualiser relit. */
let lectureEnEchec = false;

/** Une relecture efface l'échec : la carte revient à « Lecture des variables… » tant qu'aucune lecture n'a réussi. */
function effacerLEchecDeLecture(): void {
  lectureEnEchec = false;
  if (tokens.resumeDuChoix() === null) tokens.sujet.hidden = false;
  tokens.attendreLaLecture();
}

/** La destination du dernier `settings` reçu, `null` avant le premier. */
let destinationCourante: string | null = null;
/** Le réglage « Gérer les tokens » du dernier `settings`, `null` avant le premier. */
let gestionDesTokens: boolean | null = null;
/** Le numéro de la dernière analyse ou publication demandée. */
let operationLancee = 0;
let composantId: string | undefined;
/** L'analyse que la sélection d'un autre composant a dépassée : ses résultats tardifs ne s'écrivent pas sur la nouvelle carte. */
let analyseDepassee: number | null = null;

/**
 * Un résultat s'affiche s'il vient de la dernière opération et de la
 * destination affichée. Un message sans provenance vient du routeur, hors de
 * toute opération.
 */
function resultatActuel({ destination, operation }: Partial<Provenance>): boolean {
  if (operation !== undefined && (operation !== operationLancee || operation === analyseDepassee)) return false;
  return destination === undefined || destinationCourante === null || destination === destinationCourante;
}

/** La fin de la dernière opération libère l'interface, même quand son résultat est écarté. */
function finDeLOperation({ operation }: Partial<Provenance>): boolean {
  return operation === undefined || operation === operationLancee;
}

function occuper(valeur: boolean) {
  occupee = valeur;
  if (!valeur) operationEnCours = null;
  if (!valeur && reanalyseDuComposant) {
    reanalyseDuComposant = false;
    composant.figer(false);
  }
  active.marquerOccupee(valeur);
  for (const carte of [composant, tokens]) carte.element.inert = valeur && carte !== active;
  app.setAttribute('aria-busy', String(valeur));
  rafraichirLaBarre();
}

function demanderAnalyse(carte: VueDeCommande) {
  if (occupee) return;
  active = carte;
  carte.reinitialiser();
  oublier(modeDeLaCarte(carte));
  operationEnCours = 'analyse';
  occuper(true);
  carte.ecrireNote('loading', 'Traitement en cours…');
  operationLancee += 1;
  versSandbox({ type: 'analyser-composant', operation: operationLancee, composantId });
}

/**
 * La création des règles, seule demande qui écrive dans le document.
 *
 * `reinitialiser()` efface ici le résultat de l'analyse précédente, qui portait
 * sur un composant sans ses règles. Il ne s'appelle jamais au succès : il effacerait la note
 * qui dit combien de règles ont été posées.
 */
function demanderCreation() {
  if (occupee) return;
  active = composant;
  composant.reinitialiser();
  oublier('composant');
  operationEnCours = 'creation';
  occuper(true);
  operationLancee += 1;
  versSandbox({ type: 'creer-regles', operation: operationLancee });
}

function demanderPublication(carte: VueDeCommande) {
  if (occupee) return;
  active = carte;
  oublier(modeDeLaCarte(carte));
  operationEnCours = 'publication';
  if (carte === composant) composant.commencerPublication();
  occuper(true);
  operationLancee += 1;
  versSandbox(carte === composant
    ? { type: 'publier', genre: 'component', operation: operationLancee, composantId }
    : { type: 'publier', genre: 'tokens', operation: operationLancee, empreinte: empreinteDuPied });
}

/** Le téléchargement du contenu affiché, sans lecture du dépôt : un résultat s'affiche comme celui d'une publication. */
function demanderLeTelechargement() {
  if (occupee) return;
  active = tokens;
  oublier('tokens');
  operationEnCours = 'publication';
  occuper(true);
  operationLancee += 1;
  versSandbox({ type: 'telecharger-tokens', operation: operationLancee, empreinte: empreinteDuPied });
}

travail.append(vueTokens, vueComposant);

/**
 * Le dernier état de connexion reçu : le pied de publication en lit la destination, et la page de configuration reste
 * ouverte sur le dépôt en échec.
 */
const connexion: { dernier: Extract<PluginMessage, { type: 'connection' }> | null } = { dernier: null };

/**
 * Rien ne paraît avant que le mode d'ouverture (`mode`) et le réglage « Gérer les tokens » (`settings`) soient connus : l'un
 * sans l'autre montrerait d'abord la vue Composant, puis basculerait. Sans réglages lisibles (`depots-illisibles`), la vue
 * Composant s'affiche.
 */
let interfaceMontee = false;
let modeRecu = false;
let reglagesAnnonces = false;

function monterSiPret() {
  if (interfaceMontee || !modeRecu || !reglagesAnnonces) return;
  app.append(barre.element, travail, configPage, pied.element, createResizeGrip(versSandbox));
  interfaceMontee = true;
}

/**
 * L'écran de chargement ne sert qu'à l'ouverture : il cède à la première vue prête, puis ne revient pas. Une relecture, un changement de
 * destination ou la réactivation de « Gérer les tokens » gardent l'attente de la carte Tokens.
 */
let chargementEnCours = true;
/** La première `vue-du-choix` est reçue : la vue Tokens montre ses collections. */
let premiereVueDesTokens = false;
/** Le premier `cible` ou `status` est reçu : la vue Composant montre son sujet, son vide ou son opération au lieu d'un état provisoire. */
let vueComposantRemplie = false;
/** Une lecture a échoué (statut d'erreur sans opération, réglages illisibles, erreur de l'interface) : la vue montre l'échec, l'écran cède. */
let echecDuChargement = false;

function finirLeChargement() {
  chargementEnCours = false;
  app.removeAttribute('data-chargement');
  app.setAttribute('data-apparait', '');
  chargement.terminer();
  versSandbox({ type: 'premiere-vue' });
}

/**
 * Lève l'écran dès que la première vue est prête. Sans réglages ni mode, un échec monte quand même la fenêtre : la vue Composant
 * porte alors son message, au lieu d'un écran sans fin.
 */
function leverLeChargementSiPret() {
  if (!chargementEnCours) return;
  if (echecDuChargement) {
    modeRecu = true;
    reglagesAnnonces = true;
    monterSiPret();
  }
  if (!interfaceMontee) return;
  if (echecDuChargement || (modeAffiche() === 'tokens' ? premiereVueDesTokens : vueComposantRemplie)) finirLeChargement();
}

/**
 * Le formulaire d'ajout a rangé un dépôt : devenu la destination, il referme le tiroir ; sinon le tiroir rend la liste des
 * destinations, où le nouveau dépôt attend d'être choisi. Un tiroir que le designer a refermé entre-temps reste fermé.
 */
function suivreLeDepotAjoute({ actif, exportLocal }: ReglagesPublics) {
  if (depotAjoute === null) return;
  const id = depotAjoute;
  depotAjoute = null;
  if (actif === id && !exportLocal) pied.fermerLeTiroir();
  else if (pied.tiroirOuvert()) pied.montrerLaVue('destination');
}

function finirLaRelecture(): void {
  relectureDesTokens = false;
  tokens.finirLaRelecture();
}

/** Les deux bascules en mode Composant ne l'appellent pas pendant une publication : le circuit rend la vérification qu'elle attend. */
function quitterLesTokens() {
  empreinteDuPied = null;
  lecturePendantPublication = false;
  circuitDesTokens.invalider();
  circuitDesTokensActif = false;
  verificationDesTokens = false;
}

onmessage = (event: MessageEvent<{ pluginMessage?: PluginMessage }>) => {
  const message = event.data.pluginMessage;
  if (!message) return;
  recevoirMessage(message);
};

/** Un message réécrit les vues sans déplacer l'écran : le défilement d'avant revient, borné par la nouvelle hauteur. */
function recevoirMessage(message: PluginMessage): void {
  const defilement = document.scrollingElement;
  const avant = defilement?.scrollTop ?? 0;
  traiterLeMessage(message);
  if (defilement && defilement.scrollTop !== avant) defilement.scrollTop = avant;
}

function traiterLeMessage(message: PluginMessage): void {
  if (message.type === 'lecture-tokens') {
    if (lectureEnEchec) effacerLEchecDeLecture();
    circuitDesTokensActif = true;
    lecturePendantPublication = operationEnCours === 'publication';
    if (operationEnCours !== 'publication') {
      oublier('tokens');
      // Le relevé d'avant ne reçoit plus aucun geste : les cases attendent grisées, sinon un clic se perdrait sans message.
      if (tokens.resumeDuChoix() !== null) {
        relectureDesTokens = true;
        tokens.attendreLaRelecture();
      }
    }
  }
  if (circuitDesTokens.recevoir(message)) return;

  if (message.type === 'collections') {
    if (operationEnCours !== 'publication') oublier('tokens');
    choixNonLu = true;
    contenuDesTokens = null;
    tokens.recevoirCollections(message.releve);
  }
  if (message.type === 'choix') {
    choixNonLu = message.nonLu;
    tokens.recevoirChoix(message);
  }

  if (message.type === 'avancement-de-la-lecture') {
    const etape = { texte: TEXTES.chargement[message.phase](message.fait, message.total), fait: message.fait, total: message.total };
    if (modeAffiche() === 'tokens' || !interfaceMontee) chargement.suivre(etape);
    tokens.suivreLaLecture(etape.texte);
  }

  if (message.type === 'vue-du-choix') {
    // Les cartes se montrent sans attendre le dépôt ni le contenu : cases et Publier restent grisés jusqu'à `contenu-construit`.
    if (tokens.attendSaPremiereLecture()) {
      relectureDesTokens = true;
      tokens.attendreLaRelecture();
    }
    tokens.recevoirVue(message.vue);
    premiereVueDesTokens = true;
    tokens.reveler();
  }
  if (message.type === 'contenu-construit') {
    verificationDesTokens = false;
    contenuDesTokens = message;
    if (!lecturePendantPublication) empreinteDuPied = message.empreinte;
    tokens.recevoirSorties(message.sorties);
    configurationPage.recevoirLesFichiers(message.sorties);
    tokens.recevoirAvertissements(message.warnings);
    tokens.recevoirBloquants(message.bloquants);
    tokens.recevoirAVerifier(message.aVerifier);
    finirLaRelecture();
    premiereVueDesTokens = true;
    tokens.reveler();
  }
  if (message.type === 'changements') tokens.recevoirChangements(message.changements);
  if (message.type === 'sorties-du-plugin') configurationPage.recevoirLeReglageDesFichiers(message);

  if (message.type === 'settings') {
    const { exportLocal, actif } = message.settings;
    const depot = exportLocal ? undefined : message.settings.depots.find(depot => depot.id === actif);
    tokens.recevoirBase(depot?.projet ?? null, depot?.baseBranch);
  }

  if (message.type === 'mode') {
    if (message.mode === 'composant' && operationEnCours !== 'publication') quitterLesTokens();
    modeCourant = message.mode;
    modeRecu = true;
    if (chargementEnCours && message.mode === 'composant') chargement.suivre({ texte: TEXTES.chargement.selection, fait: 0, total: 0 });
  }
  if (message.type === 'depots-illisibles') {
    reglagesAnnonces = true;
    echecDuChargement = true;
  }

  if (message.type === 'settings') {
    let relancerLAnalyse = false;
    configurationPage.acceptRemoteSettings(message.settings);
    depots.accepterReglages(message.settings);
    reglagesRecus = message.settings;
    suivreLeDepotAjoute(message.settings);
    const { destination } = message.settings;
    // Un résultat décrit sa destination : il ne survit qu'à des réglages qui la gardent.
    if (destinationCourante !== null && destination !== destinationCourante) {
      quitterLesTokens();
      // Le verdict dépend de la destination : le composant affiché s'analyse de nouveau, sans que sa vue disparaisse.
      relancerLAnalyse = modeAffiche() === 'composant' && composant.estAnalysee() && composantId !== undefined && !occupee;
      if (relancerLAnalyse) {
        reanalyseDuComposant = true;
        composant.figer(true);
      } else composant.changerDeSujet();
      // Rien ne disparaît : la vue des tokens affichée attend la lecture de la nouvelle destination, cases et Publier grisés.
      if (modeAffiche() === 'tokens' && message.settings.tokens && tokens.resumeDuChoix() !== null) {
        relectureDesTokens = true;
        tokens.attendreLaRelecture();
      } else {
        tokens.changerDeSujet();
        tokens.attendreLaPremiereLecture();
      }
      configurationPage.effacerLeFormat();
      oublier('tokens');
      oublier('composant');
    }
    destinationCourante = destination;
    if (relancerLAnalyse) demanderAnalyse(composant);
    // Réactivée, la carte revient vide : le sandbox relit les collections. Au
    // premier `settings`, le résumé a pu arriver avant lui et reste.
    if (message.settings.tokens && gestionDesTokens === false) {
      tokens.attendreLaLecture();
      tokens.attendreLaPremiereLecture();
      configurationPage.effacerLeFormat();
    }
    gestionDesTokens = message.settings.tokens;
    reglagesAnnonces = true;
  }

  // Un message sans sujet ne remplace pas le composant affiché : un clic sur un calque garde l'analyse et ce qu'elle publie.
  if (message.type === 'cible') vueComposantRemplie = true;
  if (message.type === 'cible' && composant.afficher(message)) {
    composantId = message.selectionId;
    nomDuComposant = message.cible?.nom ?? null;
    if (message.analyseAVenir) {
      if (operationEnCours === 'analyse') analyseDepassee = operationLancee;
      composant.reinitialiser();
      oublier('composant');
      composant.ecrireNote('loading', TEXTES.composant.analyse);
    }
  }

  monterSiPret();

  if (message.type === 'recherche-regles') composant.suivreLaRecherche(message.rang, message.total);

  if (message.type === 'format-tokens') configurationPage.annoncerFormat(message.texte);

  if (message.type === 'resume-composant' && resultatActuel(message)) composant.recevoirResume(message);
  if (message.type === 'echec-publication' && resultatActuel(message) && active === composant) composant.echouerPublication(message);
  if (message.type === 'phase' && resultatActuel(message)) {
    if (active === composant && operationEnCours === 'publication') composant.suivrePublication(message.texte);
    else active.ecrireNote('loading', message.texte);
  }

  if (message.type === 'avancement' && resultatActuel(message)) {
    active.ecrireAvancement(message.fraction, message.fait, message.total, message.resteMs);
  }

  if (message.type === 'mesure') configurationPage.afficherMesure(message.trace);

  if (message.type === 'sceau' && resultatActuel(message)) suivi[modeDeLaCarte(active)].sceau = message.jugement;

  if (message.type === 'verdict') {
    if (finDeLOperation(message)) occuper(false);
    if (resultatActuel(message)) {
      // Sans dépôt, le pied dit déjà où partent les tokens ; la vue Tokens n'en répète pas la phrase.
      if (!(active === tokens && message.code === 'sans-depot')) active.ecrireNote(message.etat, message.texte, message.refus);
      if (active === composant && message.code === 'identique') composant.afficherIdentique(message.texte);
      const { sceau } = suivi[modeDeLaCarte(active)];
      suivi[modeDeLaCarte(active)] = { action: message.action, resultat: null, demande: null, ...(sceau ? { sceau } : {}) };
      active.marquerAnalysee();
      rafraichirLaBarre();
      if (message.action) pied.bouton()?.focus();
    }
  }

  if (message.type === 'depot') {
    depotVise = message;
    tokens.recevoirModes(message.modes ?? {});
  }
  if (message.type === 'depot-enregistre') depots.recevoirEnregistrement(message);
  if (message.type === 'depot-teste') depots.recevoirTest(message);
  if (message.type === 'depots-illisibles') depots.signalerIllisible(message);
  if (message.type === 'connection') connexion.dernier = message;

  if (message.type === 'log' && resultatActuel(message)) active.compteRendu.ajouterPublication(message.text, message.level);

  if (message.type === 'diagnostic' && resultatActuel(message)) {
    active.compteRendu.ajouterDiagnostic(message);
  }

  if (message.type === 'schema-version') {
    configurationPage.afficherVersion(message.version);
  }

  if (message.type === 'status') {
    vueComposantRemplie = true;
    if (message.state === 'error' && message.operation === undefined && message.composantId === undefined) echecDuChargement = true;
    if (message.state === 'loading' && message.composantId !== undefined) {
      composantId = message.composantId;
      operationLancee = message.operation ?? operationLancee;
      analyseDepassee = null;
      active = composant;
      composant.reinitialiser();
      oublier('composant');
      operationEnCours = 'analyse';
    }
    // Un échec du routeur sans opération (lecture des variables ou du dépôt) s'écrit sur la carte du mode affiché : `active` peut être la carte masquée de l'autre mode.
    const echecDeLecture = message.state === 'error' && message.operation === undefined && message.composantId === undefined
      && operationEnCours === null && modeAffiche() === 'tokens';
    if (echecDeLecture) {
      active = tokens;
      finirLaRelecture();
      lectureEnEchec = true;
      // Avant toute lecture réussie, « Lecture des variables… » dirait que la lecture continue.
      if (tokens.resumeDuChoix() === null) tokens.sujet.hidden = true;
    }
    const actuel = resultatActuel(message);
    const operationFinie = operationEnCours;
    if (actuel && message.state !== 'loading' && active === composant && (operationEnCours === 'analyse' || operationEnCours === 'creation')) {
      composant.marquerAnalysee();
    }
    if (actuel && message.state === 'success' && operationEnCours === 'publication') {
      const mode = modeDeLaCarte(active);
      if (mode !== 'composant' || suivi[mode].action !== null) suivi[mode].resultat = { texte: message.text, url: suivi[mode].demande };
      if (active === composant && suivi[mode].action !== null) composant.terminerPublication(message.text,
        suivi[mode].demande ? { url: suivi[mode].demande!, libelle: suivi[mode].libelleDemande ?? TEXTES.composant.ouvrirDemande } : null);
    }
    if (message.state === 'loading') {
      if (actuel) occuper(true);
    } else if (finDeLOperation(message)) {
      occuper(false);
    }
    // La publication du composant a son résultat dans le corps ; une création garde sa note.
    const resultatDePublication = message.state === 'success' && active === composant && operationFinie === 'publication';
    if (actuel && !resultatDePublication) active.ecrireNote(message.state, message.text, message.refus);
  }

  if (message.type === 'download') {
    telecharger(message.filename, message.content);
    if (resultatActuel(message)) {
      if (active === composant) composant.garderTelechargement(message.filename, message.content);
      active.compteRendu.ajouterPublication(
        `Fichier téléchargé : ${message.filename || 'download.json'}`,
        'success',
      );
    }
  }

  if (message.type === 'demande' && resultatActuel(message)) {
    active.compteRendu.ajouterLien(message.libelle, message.url);
    suivi[modeDeLaCarte(active)].demande = message.url;
    suivi[modeDeLaCarte(active)].libelleDemande = message.libelle;
  }

  leverLeChargementSiPret();
  rafraichirLaBarre();
}

/** Le téléchargement initial et sa reprise utilisent le même contenu reçu du sandbox. */
function telecharger(filename: string, content: string) {
  const link = document.createElement('a');
  const blob = new Blob([content], { type: 'application/json' });
  link.href = URL.createObjectURL(blob);
  link.download = filename || 'download.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

versSandbox({ type: 'ui-ready' });

window.addEventListener('error', (event: ErrorEvent) => {
  echecDuChargement = true;
  leverLeChargementSiPret();
  occuper(false);
  depots.liberer();
  active.ecrireNote('error', `Erreur UI : ${event.message}`);
  active.compteRendu.ajouterPublication(`Erreur UI : ${event.message}`, 'error');
});
