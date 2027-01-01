
/**
 * Point d'entrée du plugin (côté « sandbox » Figma).
 * Rôle : afficher l'UI, écouter ses demandes d'export, lancer le bon
 * handler et lui renvoyer le fichier produit ou l'erreur.
 */
import { pointsGardesDuMoteur } from './pointsGardes';
import type { PointsDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { componentOwner, IndexModifie, oublierLaPage, pageDe } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { MARQUEUR_A_COMPLETER } from '@ucm-kit/core/referentiel';
import { conteneurSansAttendre, extractRules, hasUsableRules, homonymesSansAttendre } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ExtractedRules, ReleveDeSource } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { estUnePieceInterne } from 'ucm-plugin-socle/src/composant/contract/imbriques';
import { ETAPES_DE_L_ANALYSE, analyserLeComposant, getSelectedComponent, refusDuComposantSupprime, refuserLaPieceSeule } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import type { ResultatDAnalyse } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { creerInventairesDeLaDemande, type InventairesDeLaDemande } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import {
  abandonnerLaMesure, avancementCourant, avancer, compter, etape, fermerLaMesure, ouvrirLaMesure,
  retenirLeMaximum,
} from 'ucm-plugin-socle/src/composant/contract/mesure';
import type { EtapePrevue } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { CONTRACT_VERSION, NOM_CONFIGURATION } from '@ucm-kit/core/format';
import { TEXTES } from './ui/textes';
import { demanderLesLocales, lireLesVariables } from './tokens/exportTokens';
import { instantaneDeLaLecture, serialiserLInstantane } from './tokens/instantane';
import type { AvancementDesVariables, LectureDesVariables, LocalesDemandees, OptionsDeLectureDesVariables } from './tokens/exportTokens';
import { collectionsRacines } from './tokens/collections';
import { rangerLeChoix } from './tokens/choix';
import type { EtatDuChoix } from './tokens/choix';
import { aplatirLeContenu, cleDuDepot, cleDuFichier, resoudreLeChoix, selectionDeLaDernierePublication } from './tokens/rangement';
import type { CleDuPoste, EnvoiRange, SourceDuChoix } from './tokens/rangement';
import { REGLAGE_DU_PLUGIN_PAR_DEFAUT } from './tokens/sorties';
import type { ReglageDuPlugin } from './tokens/sorties';
import { rechercherLesContrats } from './tokens/contratsCitantLesTokens';
import type { ContratsCitantLesTokens } from './tokens/contratsCitantLesTokens';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import {
  activerDepot,
  cleDeDestination,
  DepotsIllisibles,
  DEPOTS_ILLISIBLES,
  ecrireExportLocal,
  ecrireGestionDesTokens,
  lireGestionDesTokens,
  lireConfigurationDe,
  lireInstantane,
  memeDepot,
  nomDuDepot,
  enregistrerDepot,
  identiteDuDepot,
  lireLeChoixDuPoste,
  rangerLeChoixDuPoste,
  lireLeDernierEnvoi,
  lireLeReglageDesSorties,
  ecrireLeReglageDesSorties,
  rangerLeDernierEnvoi,
  reinitialiserDepots,
  reprendreLAncienneConfiguration,
  supprimerDepot,
} from './config';
import type { ConfigurationDuDepot, Instantane } from './config';
import { publishArtifact, diagnostiquerConnexion, lireAvantEcriture, lireLeDepot, changementDuDepot } from './depot';
import type { ArtifactKind, EtatDuDepot, RepositoryLayout } from './depot';
import { ErreurDeDescription, ErreurDeForge } from './forges/forge';
import { forgeDe } from './forges';
import { TERMES } from './forges/termes';
import type { TermesDeForge } from './forges/termes';
import { ordreDesTokens, verdictDePrevol } from './prevol';
import { exigenceDeSceau, signatureDuDessin, signatureDUneVariante, enteteDuDessin, maitresLocauxDe, jugementTransmis, texteDuRefus, verdictDuComposant } from './sceau';
import { ceder } from './cession';
import { cadencerLAvancement } from 'ucm-plugin-socle/src/cadenceDeLAvancement';
import { ouvrirLaTraceDuDemarrage, PREMIERE_VUE } from 'ucm-plugin-socle/src/traceDuDemarrage';
import type { JugementDuSceau } from './sceau';
import { collecterReferences, sansEchantillon } from '@ucm-kit/core/lecteurs/navigateur';
import type { ControleDuComposant, ResumeDuComposant } from './messages';
import type { CodeVerdict } from './prevol';
import {
  chercherLaSourceDansLeDocument,
  offreDeCreation,
  resoudreLesSources,
  sourcesDeLaPiece,
} from 'ucm-plugin-socle/src/composant/template/sources';
import type { Offre } from 'ucm-plugin-socle/src/composant/template/sources';
import { modeleDeRegles, piecesAPoser, restreindreAuParent, surfaceDesReglesDuParent } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ContratLu } from 'ucm-plugin-socle/src/composant/template/modele';
import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';
import { creerLesReglesEnUnGeste } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { ConstatDeRefus, Mode, PluginMessage, Provenance, UiRequest } from './messages';
import { modeDOuverture } from './modeDOuverture';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';
import {
  etatDeCarte,
  etatDeConnexion,
  causeDepuisStatut,
  etatDuDepot,
  gesteApresEchecDePublication,
  refusDeDestinationChangee,
  textesDePublication,
  GESTE_DEPOTS_ILLISIBLES,
  COMPOSANT_PLUS_SELECTIONNE,
  OPERATION_DEJA_EN_COURS,
  REGLES_DEJA_POSEES,
  CIBLE_DES_REGLES_CHANGEE,
  nomDejaPris,
  TEXTES_DE_REPLI,
  TOKENS_DESACTIVES,
} from './connexion';
import { etatDeCible, detailDeCible } from './cible';
import { lireLaSelection } from './selection';
import type { CauseConnexion, CauseDeRepli, PrecisionConnexion } from './connexion';

import { TAILLE_PAR_DEFAUT, creerRedimensionnement, lireTaille } from './fenetre';
import { ouvrirMesureTokens } from './tokens/mesure';
import type { Declencheur } from './tokens/mesure';
import { creerAtelierDeTokens, type AtelierDeTokens } from './ui/calculDesTokensAtelier';
import type { CalculDeTokensEnRepli, LectureDuModeTokens } from './messages';

/*
 * La fenêtre s'ouvre à sa taille par défaut, puis reprend celle que le designer lui
 * a donnée. L'ordre est imposé : `showUI` est synchrone et doit partir tout de
 * suite, tandis que `clientStorage` est asynchrone. Ouvrir petit puis agrandir se
 * voit ; ne pas ouvrir du tout se voit bien davantage.
 */
const demarrage = ouvrirLaTraceDuDemarrage('exporter');
figma.showUI(__html__, {
  themeColors: false,
  width: TAILLE_PAR_DEFAUT.largeur,
  height: TAILLE_PAR_DEFAUT.hauteur,
});
const fenetre = creerRedimensionnement((taille) => figma.ui.resize(taille.largeur, taille.hauteur));
fenetre.poser(TAILLE_PAR_DEFAUT);
void lireTaille().then(fenetre.poserLue);

/** Porte typée unique vers l'UI ; aucun message sandbox ne la contourne. */
function versUi(message: PluginMessage): void {
  figma.ui.postMessage(message);
}

/**
 * Envoie un état (chargement / succès / erreur) à l'UI, avec trace dans le journal.
 * Sans provenance, l'état ne vient d'aucune opération.
 */
function postStatus(state: 'loading' | 'success' | 'info' | 'error', text: string, provenance: Partial<Provenance> = {}, refus?: ConstatDeRefus): void {
  versUi({ type: 'status', state, text, ...(refus ? { refus } : {}), ...provenance });
}

const ECHEC_GENERIQUE = 'La demande n’a pas abouti. Réessayez ; si l’erreur persiste, relancez le plugin.';

/**
 * Une panne qu'aucun message ne sait décrire.
 *
 * Le statut ne part qu'hors opération : pendant une analyse ou une publication,
 * il s'écrirait sur la carte à la place de la phase en cours, et le résultat de
 * l'opération le remplacerait aussitôt. L'opération pose son propre statut
 * d'échec dans son `catch`, avec le numéro qui va avec.
 */
function signalerEchec(): void {
  if (operationEnCours === null) postStatus('error', ECHEC_GENERIQUE);
  figma.notify(ECHEC_GENERIQUE, { error: true });
}

/**
 * Une panne survenue après le résultat d'une opération, dans un travail de fond
 * qu'elle a lancé. Elle ne s'écrit pas sur la carte : le succès d'une
 * publication y est acquis, et « la demande n'a pas abouti » par-dessus ferait
 * relancer une publication dont la demande de fusion est déjà ouverte.
 */
function notifierEchec(): void {
  figma.notify(ECHEC_GENERIQUE, { error: true });
}

/**
 * Met à jour l'indicateur de connexion toujours visible dans l'en-tête.
 *
 * Il prend une cause, jamais un état d'affichage : `etatDeConnexion` est seul à
 * décider ce que la pastille dit et quel geste elle demande.
 */
function postConnection(cause: CauseConnexion, precision: PrecisionConnexion = {}): void {
  versUi({ type: 'connection', ...etatDeConnexion(cause, precision) });
}

/**
 * Envoie les chemins effectifs et leur autorité : le `ucm.config.json` du
 * repository, ou les défauts du kit quand il n'en a pas.
 */
function postDepot(layout: RepositoryLayout | null, cible: ConfigurationDuDepot | CauseDeRepli, tokens: boolean): void {
  versUi({ type: 'depot', ...etatDuDepot(layout, depotVise(cible), tokens) });
}

/** Le dépôt visé tel que `etatDuDepot` le lit, ou la cause du repli. */
function depotVise(cible: ConfigurationDuDepot | CauseDeRepli) {
  return typeof cible === 'string'
    ? cible
    : { forge: TERMES[cible.forge].forge, projet: cible.projet, baseBranch: cible.baseBranch };
}

/** Pourquoi un instantané ne vise aucun dépôt. */
function repliDe({ depots, exportLocal }: Instantane): CauseDeRepli {
  if (exportLocal) return 'debranche';
  return depots.length === 0 ? 'aucun-depot' : 'aucun-actif';
}

/**
 * Génération du test de chaque carte. Enregistrer ou supprimer un dépôt
 * périme le test de ce dépôt, et de lui seul : enregistrer B ne périme pas un
 * test de A.
 *
 * Aucune entrée n'en sort, pas même à la suppression de son dépôt. L'interface
 * tient la même carte des générations pour écarter un résultat plus ancien que
 * celui qu'elle affiche ; vider celle-ci seule ferait repartir de zéro un dépôt
 * réenregistré, et l'interface écarterait alors tous ses tests.
 */
const generationsDesDepots = new Map<string, number>();

function perimerLeTestDe(id: string): number {
  const generation = (generationsDesDepots.get(id) ?? 0) + 1;
  generationsDesDepots.set(id, generation);
  return generation;
}

/** Le résultat du test d'un dépôt, pour sa seule carte. */
function postDepotTeste(
  id: string,
  generation: number,
  cause: CauseConnexion,
  precision: PrecisionConnexion,
  destination: ReturnType<typeof etatDuDepot>['resume'],
): void {
  versUi({ type: 'depot-teste', id, generation, ...etatDeCarte(cause, precision), destination });
}

/**
 * Teste un dépôt qui n'est pas actif, pour sa seule carte : la pastille et la
 * destination des exports restent celles du dépôt actif.
 */
async function testerDepot(id: string): Promise<void> {
  const generation = perimerLeTestDe(id);
  const lu = await parLaFile(() => lireConfigurationDe(id));
  if (!lu || generationsDesDepots.get(id) !== generation) return;
  const termes = TERMES[lu.config.forge];
  postDepotTeste(id, generation, 'verification', { termes }, null);
  const diagnostic = await diagnostiquerConnexion(forgeDe(lu.config));
  if (generationsDesDepots.get(id) !== generation) return;
  const destination = etatDuDepot(diagnostic.layout, depotVise(lu.config), lu.tokens).resume;
  postDepotTeste(id, generation, diagnostic.cause, { statut: diagnostic.statut, detail: diagnostic.detail, branche: diagnostic.branche, termes }, destination);
}

/** Un point bloquant de l'export, dans la forme que l'interface rend par la carte commune des constats. */
function diagnosticDuPoint(point: PointACorriger, provenance: Provenance): PluginMessage {
  return {
    type: 'diagnostic',
    ...(point.severite ? { severite: point.severite } : {}),
    famille: point.famille,
    ...(point.calque ? { calque: point.calque } : {}),
    titre: point.titre,
    ...(point.elements ? { elements: [...point.elements] } : {}),
    impact: point.impact,
    action: point.action,
    ...provenance,
  };
}

/** Envoie le fichier généré à l'UI pour déclencher le téléchargement local. */
function postDownload(filename: string, content: string, provenance: Partial<Provenance> = {}): void {
  versUi({ type: 'download', filename, content, ...provenance });
}

/**
 * Ouvre une URL dans le navigateur par défaut. Seul le sandbox peut le faire :
 * l'iframe de l'UI est isolée, un `target="_blank"` n'y aboutit nulle part.
 * On n'ouvre que du `https://`, le sandbox ne relaie pas aveuglément ce que
 * l'iframe lui demande.
 */
function openExternal(url: string): void {
  if (url.startsWith('https://')) figma.openExternal(url);
}

/*
 * La file du stockage de configuration.
 *
 * Le routeur traite les messages en parallèle. Chaque écriture de la
 * configuration, et chaque lecture qui prépare une analyse, une publication ou
 * `settings`, attend la fin de la tâche précédente : une lecture n'observe
 * jamais une écriture à moitié faite dans cette fenêtre. Un rejet ne bloque pas
 * la tâche suivante. Les appels réseau partent après la sortie de la file. Deux
 * fenêtres du plugin ne partagent pas cette file. La taille de la fenêtre n'y
 * passe pas : elle s'écrit à chaque geste de la poignée et ne décide d'aucune
 * destination.
 *
 * La reprise des clés du plugin à un seul dépôt ouvre la file : aucune lecture
 * de la configuration ne la précède. Un échec la laisse à la prochaine
 * ouverture.
 */
let fileDuStockage: Promise<unknown> = reprendreLAncienneConfiguration().catch(() => undefined);

function parLaFile<T>(tache: () => Promise<T>): Promise<T> {
  const resultat = fileDuStockage.then(tache);
  fileDuStockage = resultat.catch(() => undefined);
  return resultat;
}

/**
 * Génération du test de connexion. Tout test lancé l'incrémente, et une
 * mutation de la configuration aussi, avant sa première attente : un test dont
 * la génération n'est plus la dernière ne poste rien.
 */
let generationDeConnexion = 0;

/** La dernière clé de destination envoyée à l'interface dans `settings`. */
let destinationAnnoncee: string | null = null;
/** Vrai quand la liste des dépôts illisible a empêché la lecture d'ouverture du mode Tokens : le premier `settings` la relance. */
let lectureDOuvertureEmpechee = false;
/** Le dépôt actif du dernier `settings`. */
let actifAnnonce: string | null = null;

/**
 * Envoie les réglages publics et leur destination. Une destination qui change
 * sous une analyse en cours l'annule : son verdict décrirait l'ancienne. En mode
 * Tokens, elle relit les tokens : l'écran vide sa carte à ce `settings`, et le
 * choix rangé comme la base comparée dépendent de la destination.
 */
function annoncerReglages(instantane: Instantane): void {
  if (
    destinationDeLAnalyse !== null
    && instantane.destination !== destinationDeLAnalyse
    && !publicationEnCours
  ) {
    annulation ??= 'reglages';
  }
  const destinationChangee = destinationAnnoncee !== null && instantane.destination !== destinationAnnoncee;
  destinationAnnoncee = instantane.destination;
  actifAnnonce = instantane.actif;
  versUi({
    type: 'settings',
    settings: {
      destination: instantane.destination,
      tokens: instantane.tokens,
      exportLocal: instantane.exportLocal,
      actif: instantane.actif,
      depots: instantane.depots,
    },
  });
  void annoncerLesSorties(instantane);
  if ((destinationChangee || lectureDOuvertureEmpechee) && instantane.tokens && mode === 'tokens') {
    lectureDOuvertureEmpechee = false;
    void lireLeModeTokens().catch(signalerEchec);
  }
}

/**
 * Envoie le réglage des fichiers pour le code du dépôt actif, après `settings` : l'écran l'efface en changeant de dépôt.
 * Sans dépôt valide ou sans gestion des tokens, l'écran n'a pas ce réglage et rien ne part.
 */
async function annoncerLesSorties(instantane: Instantane): Promise<void> {
  const { config, valid } = instantane.validation;
  if (!instantane.tokens || !valid || !config) return;
  const reglage = await reglageDesSortiesDuDepot(config);
  versUi({ type: 'sorties-du-plugin', depot: identiteDuDepot(config), reglage, champsInvalides: [] });
}

/**
 * Teste la forge du dépôt actif de l'instantané : la pastille, la destination
 * des exports et la carte de ce dépôt. Le jeton reste exclusivement dans ce
 * sandbox. En export local, l'instantané ne porte aucune configuration : aucun
 * test ne part.
 */
async function testerConnexion(instantane: Instantane, generation: number): Promise<void> {
  const { actif, validation, tokens } = instantane;
  // Un jeton enregistré que `validateSettings` refuse se dit sur le dépôt actif, avec sa raison.
  if (actif && !validation.valid && validation.errors.jeton) {
    const precision = { raisonDuJeton: validation.errors.jeton };
    postConnection('jeton-refuse', precision);
    postDepotTeste(actif, perimerLeTestDe(actif), 'jeton-refuse', precision, null);
    postDepot(null, repliDe(instantane), tokens);
    return;
  }
  if (!actif || !validation.valid || !validation.config) {
    postConnection('non-configure', { repli: repliDe(instantane) });
    postDepot(null, repliDe(instantane), tokens);
    return;
  }
  const termes = TERMES[validation.config.forge];
  const nom = nomDuDepot(validation.config.projet);
  const generationDeCarte = perimerLeTestDe(actif);
  postConnection('verification', { termes, nom });
  postDepotTeste(actif, generationDeCarte, 'verification', { termes }, null);
  const diagnostic = await diagnostiquerConnexion(forgeDe(validation.config));
  if (generation !== generationDeConnexion) return;
  const precision = { statut: diagnostic.statut, detail: diagnostic.detail, branche: diagnostic.branche, termes };
  postConnection(diagnostic.cause, { ...precision, nom });
  postDepot(diagnostic.layout, validation.config, tokens);
  if (generationsDesDepots.get(actif) === generationDeCarte) {
    const destination = etatDuDepot(diagnostic.layout, depotVise(validation.config), tokens).resume;
    postDepotTeste(actif, generationDeCarte, diagnostic.cause, precision, destination);
  }
}

/**
 * Relit la configuration, l'envoie à l'interface, puis teste la forge.
 *
 * `reglages: false` n'envoie `settings` que si la destination a changé : après
 * un enregistrement refusé, le formulaire garde ainsi la saisie à corriger.
 */
async function refreshConfiguration({ reglages = true } = {}): Promise<void> {
  const generation = (generationDeConnexion += 1);
  let instantane: Instantane;
  try {
    instantane = await parLaFile(lireInstantane);
  } catch (erreur) {
    if (!(erreur instanceof DepotsIllisibles)) throw erreur;
    if (generation === generationDeConnexion) annoncerDepotsIllisibles();
    return;
  }
  if (generation !== generationDeConnexion) return;
  if (reglages || instantane.destination !== destinationAnnoncee) annoncerReglages(instantane);
  await testerConnexion(instantane, generation);
}

/**
 * Dit que la liste des dépôts de ce poste ne se lit plus, et où la réparer.
 *
 * Sans ce message, l'erreur remontait à `signalerEchec()` : le designer lisait
 * « la demande n'a pas abouti » sur une panne qui ne vient d'aucune demande, et
 * aucun écran ne lui offrait de sortie.
 */
function annoncerDepotsIllisibles(): void {
  postConnection('depots-illisibles');
  versUi({ type: 'depots-illisibles', texte: DEPOTS_ILLISIBLES, geste: GESTE_DEPOTS_ILLISIBLES });
}

/**
 * Aligne l'interface sur une destination relue par une opération. Un écart
 * vient d'une autre fenêtre du plugin : la pastille doit nommer le dépôt que
 * le verdict vise.
 */
function suivreLaDestination(instantane: Instantane): void {
  if (instantane.destination === destinationAnnoncee) return;
  const generation = (generationDeConnexion += 1);
  annoncerReglages(instantane);
  void testerConnexion(instantane, generation).catch(signalerEchec);
}

/** Ce qui sépare la destination d'une analyse de celle qu'un instantané désigne. */
function changementDeDestination(avant: string, { validation, destination, exportLocal }: Instantane) {
  if (memeDepot(avant, destination)) return 'tokens' as const;
  if (exportLocal) return 'local' as const;
  return { nom: validation.config ? nomDuDepot(validation.config.projet) : null };
}

/** Jeton anti-course : seule la dernière analyse de sélection met à jour la note. */
let selectionToken = 0;

/**
 * Ce que la carte dit d'un composant dont aucune règle n'est exportable.
 *
 * Deux situations s'y rejoignent, et le geste n'est pas le même : le composant
 * n'a pas de conteneur, ou il vient d'en recevoir un dont les règles attendent
 * leur texte. Une création qui vient de réussir se ferait démentir par le
 * constat de l'absence, et le designer chercherait un conteneur qu'il a sous
 * les yeux.
 */
function avertissementDesRegles(regles: ExtractedRules, nomDuComposant: string): string {
  if (regles.aRediger === 0) {
    return `Le composant « ${nomDuComposant} » n’a pas ses règles d’usage. Créez-les dans Figma, puis `
      + 'complétez-les pour documenter ses propriétés.';
  }
  return regles.aRediger === 1
    ? `La règle posée porte encore « ${MARQUEUR_A_COMPLETER} », donc elle n’est pas exportée. `
      + 'Rédigez-la dans Figma, puis relancez l’analyse.'
    : `Les ${regles.aRediger} règles posées portent encore « ${MARQUEUR_A_COMPLETER} », donc `
      + 'aucune n’est exportée. Rédigez-les dans Figma, puis relancez l’analyse.';
}

/**
 * L'offre de la page active, corrigée par ce que le parcours du document sait.
 *
 * Tant que le parcours court, `sans-source` reste affichée et le bouton reste
 * inactif : promettre une création que le document ne porte peut-être pas la
 * ferait échouer au clic. L'offre est reposée quand le parcours finit.
 */
function offreSelonLeDocument(offre: Offre | null): Offre | null {
  if (offre !== 'sans-source') return offre;
  // Le parcours repart quand sa source a disparu, et la carte remontre alors sa
  // recherche plutôt qu'un bouton qui échouerait au clic.
  // Le parcours relancé repose la carte en finissant, comme celui de
  // l'ouverture : sans ce relevé, la note de recherche resterait affichée
  // jusqu'au prochain changement de sélection.
  if (oublierUneSourceDisparue()) {
    void lancerLeParcours().then(() => reportSelectionState()).catch(signalerEchec);
  }
  if (!parcoursAcheve) return offre;
  return sourceDuDocument ? 'creer' : 'document-sans-source';
}

/**
 * Analyse la sélection courante et prévient l'utilisateur avant toute action.
 * Les règles enrichissent la documentation ; elles ne conditionnent pas la capture.
 */
async function reportSelectionState(): Promise<void> {
  if (mode !== 'composant') return;
  const sujet = sujetDeSelection();
  if (sujet && sujet.id !== sujetAffiche?.composant.id && !estUnePieceRetenue(sujet)) programmerAnalyse(sujet);
  else if (!sujet && sujetAnnonce) programmerAnalyse(sujetAnnonce.composant);
  // La carte montre déjà le composant annoncé : revenir au précédent l'effacerait.
  if (sujetAnnonce) return;
  if (sujetAffiche) {
    await afficherLeSujet(sujetAffiche.composant);
    return;
  }
  if (sujet) return;
  const etat = etatDeCible(await lireLaSelection(figma.currentPage.selection));
  versUi({ type: 'cible', ...etat, detail: detailDeCible(etat.cible), offre: null, avertissement: null });
}

/**
 * Le sujet sélectionné est une pièce interne que le dessin affiché retient : elle garde l'hôte affiché, comme au `selectionchange`.
 * Les trois retours à `reportSelectionState` (fin du parcours, retour en mode Composant, création des règles) suivent la même règle.
 */
function estUnePieceRetenue(sujet: ComponentNode | ComponentSetNode): boolean {
  return estUnePieceInterne(sujet.name) && retenirLaSelection().length > 0;
}

function sujetDeSelection(): ComponentNode | ComponentSetNode | null {
  const selection = figma.currentPage.selection;
  if (selection.length !== 1) return null;
  const [node] = selection;
  if (node.type === 'COMPONENT_SET') return node;
  return node.type === 'COMPONENT' ? componentOwner(node) : null;
}

async function afficherLeSujet(component: ComponentNode | ComponentSetNode, inventaires?: InventairesDeLaDemande): Promise<void> {
  const token = (selectionToken += 1);
  const lue = await lireLaSelection([component]);
  if (token !== selectionToken) return;
  const etat = etatDeCible(lue);
  const selectionId = component.id;
  versUi({
    type: 'cible', ...etat, selectionId, detail: detailDeCible(etat.cible),
    offre: null, avertissement: null,
  });
  if (!etat.cible) return;

  const page = sujetAffiche?.page ?? figma.currentPage;
  const scan = () => extractRules(component, page, inventaires);
  const rules = await (inventaires ? inventaires.reglesDeLaPage(page, component, scan) : scan());

  // La sélection a pu changer pendant la lecture asynchrone : on abandonne alors.
  if (token !== selectionToken) return;
  const offre = offreSelonLeDocument(offreDeCreation(rules.releve));
  const exploitables = hasUsableRules(rules);
  const avertissement = exploitables ? null : avertissementDesRegles(rules, component.name);
  if (!exploitables || offre !== null) {
    versUi({ type: 'cible', ...etat, selectionId, detail: detailDeCible(etat.cible), offre, avertissement });
  }
  if (!rules.releve.conteneurDuComposant || !analyseDuSujet || piecesAPoser(analyseDuSujet).length === 0) return;
  versUi({ type: 'cible', ...etat, selectionId, detail: detailDeCible(etat.cible), offre: 'creer-internes', avertissement });
}

/** Immobilité exigée avant d'analyser une sélection. */
const SELECTION_DEBOUNCE_MS = 200;
const RETOUCHE_DEBOUNCE_MS = 800;
let selectionTimer: number | null = null;
let sujetAffiche: { composant: ComponentNode | ComponentSetNode; page: PageNode } | null = null;
let identifiantsDuSujet = new Set<string>();
let analyseDuSujet: Extract<ResultatDAnalyse, { etat: 'complete' }>['interne'] | null = null;
/** Le sujet que la carte montre depuis la sélection, jusqu'au début de son analyse. */
let sujetAnnonce: { composant: ComponentNode | ComponentSetNode; page: PageNode } | null = null;
let selectionEnAttente: { composant: ComponentNode | ComponentSetNode; page: PageNode; prete: boolean; retouche: boolean } | null = null;
let derniereOperation = 0;

function releverLesIdentifiantsDuSujet(composant: ComponentNode | ComponentSetNode): Set<string> {
  const identifiants = new Set<string>();
  const pile: BaseNode[] = [composant];
  while (pile.length > 0) {
    const noeud = pile.pop()!;
    if (noeud.removed) continue;
    identifiants.add(noeud.id);
    if ('children' in noeud) pile.push(...noeud.children);
  }
  return identifiants;
}

function programmerAnalyse(composant: ComponentNode | ComponentSetNode, retouche = false): void {
  if (!retouche && selectionEnAttente?.composant.id === composant.id) return;
  if (selectionTimer !== null) clearTimeout(selectionTimer);
  const page = [sujetAffiche, sujetAnnonce].find((sujet) => sujet?.composant.id === composant.id)?.page ?? figma.currentPage;
  selectionEnAttente = { composant, page, prete: false, retouche };
  // Une publication ou une création garde sa carte ; la sélection qui l'attend s'affiche au début de son analyse.
  if (!retouche && !publicationEnCours && operationEnCours !== 'regles') annoncerLeSujet(composant, page);
  if (!publicationEnCours) {
    analysesGardees.delete('component');
    if (operationEnCours === 'component') annulation ??= 'demandee';
  }
  selectionTimer = setTimeout(() => {
    selectionTimer = null;
    if (selectionEnAttente) selectionEnAttente.prete = true;
    void analyserLaSelectionEnAttente().catch(signalerEchec);
  }, retouche ? RETOUCHE_DEBOUNCE_MS : SELECTION_DEBOUNCE_MS);
}

/** Montre le sujet dès sa sélection, avec ce qui se lit sans parcourir le dessin. */
function annoncerLeSujet(composant: ComponentNode | ComponentSetNode, page: PageNode): void {
  sujetAnnonce = { composant, page };
  // Une lecture du sujet précédent, encore en attente, ne doit pas reprendre la carte.
  selectionToken += 1;
  const { cible } = etatDeCible([{ type: composant.type, name: composant.name }]);
  if (!cible) return;
  versUi({
    type: 'cible', selectionId: composant.id, detail: detailDeCible(cible), offre: null, avertissement: null, analyseAVenir: true,
    cible: composant.type === 'COMPONENT_SET' ? { ...cible, variants: composant.children.length } : cible,
  });
}

/** La sélection revient au sujet affiché : son analyse reprend si un autre sujet a pris la carte entre-temps. */
function revenirAuSujetAffiche(): void {
  if (selectionEnAttente?.retouche) return;
  if (sujetAnnonce && sujetAffiche && sujetAnnonce.composant.id !== sujetAffiche.composant.id) programmerAnalyse(sujetAffiche.composant);
  else if (!sujetAnnonce) selectionEnAttente = null;
}

async function analyserLaSelectionEnAttente(): Promise<void> {
  if (mode !== 'composant' || operationEnCours !== null || !selectionEnAttente?.prete) return;
  const sujet = selectionEnAttente;
  selectionEnAttente = null;
  await analyserComposant(sujet, ++derniereOperation);
}

figma.on('selectionchange', () => {
  if (mode !== 'composant') return;
  rangDeLaRelecture = 0;
  const sujet = sujetDeSelection();
  // Le dessin affiché contient aussi les composants que le sujet utilise. Une pièce interne fait partie de son contrat et le garde
  // affiché ; un composant qui a son propre contrat devient le sujet.
  const autreComposant = sujet !== null && sujet.id !== sujetAffiche?.composant.id && !estUnePieceInterne(sujet.name);
  if (retenirLaSelection().length > 0 && !autreComposant) {
    revenirAuSujetAffiche();
    return;
  }
  if (!sujet) return;
  if (sujet.id === sujetAffiche?.composant.id) {
    revenirAuSujetAffiche();
    return;
  }
  programmerAnalyse(sujet);
});

let retirerEcouteDePage: (() => void) | undefined;

function ecouterLesRetouches(): void {
  retirerEcouteDePage?.();
  retirerEcouteDePage = undefined;
  if (selectionEnAttente?.retouche) {
    selectionEnAttente = null;
    if (selectionTimer !== null) clearTimeout(selectionTimer);
    selectionTimer = null;
  }
  const page = figma.currentPage;
  if (typeof page.on !== 'function') return;
  const relancer = ({ nodeChanges }: NodeChangeEvent) => {
    if (mode !== 'composant' || operationEnCours !== null || publicationEnCours || !sujetAffiche || sujetAffiche.page.id !== page.id) return;
    if (selectionEnAttente && selectionEnAttente.composant.id !== sujetAffiche.composant.id) return;
    const toucheLeSujet = nodeChanges.some(({ type, node }) => {
      if (type === 'DELETE') return identifiantsDuSujet.has(node.id);
      let courant: BaseNode | RemovedNode | null = node;
      while (courant) {
        if (courant.id === sujetAffiche!.composant.id) return true;
        courant = 'parent' in courant ? courant.parent : null;
      }
      return false;
    });
    if (toucheLeSujet) programmerAnalyse(sujetAffiche.composant, true);
  };
  try {
    page.on('nodechange', relancer);
    retirerEcouteDePage = () => {
      try { page.off?.('nodechange', relancer); } catch { /* La page supprimée n'a plus d'écoute à retirer. */ }
    };
  } catch {
    retirerEcouteDePage = undefined;
  }
}

/** Une variante sélectionnée se relit par tour ; les variantes vues se relisent au retour sur le plugin. */
const RELECTURE_DE_LA_SELECTION_MS = 1500;
type DessinLu = {
  signature: string | null;
  entete: string | null;
  maitres: (ComponentNode | ComponentSetNode)[];
  parties: Map<string, { noeud: ComponentNode; signature: string }>;
};
let dessinAffiche: DessinLu | null = null;
const partiesVues = new Set<string>();
let rangDeLaRelecture = 0;

async function signatureDuSujet(composant: ComponentNode | ComponentSetNode, maitres: (ComponentNode | ComponentSetNode)[],
  suivi: Pick<NonNullable<Parameters<typeof signatureDuDessin>[3]>, 'pause' | 'avancer'> = {}): Promise<DessinLu> {
  const parties: DessinLu['parties'] = new Map();
  const entete = enteteDuDessin(figma.root, composant, maitres);
  const signature = await signatureDuDessin(figma.root, composant, maitres, {
    ...suivi,
    retenir: (noeud, signature) => {
      if (noeud.id) parties.set(noeud.id, { noeud: noeud as ComponentNode, signature });
    },
  });
  return { signature, entete, maitres, parties };
}

function partiesSelectionnees(): string[] {
  if (!dessinAffiche || !sujetAffiche) return [];
  const choisies = new Set<string>();
  for (const selection of figma.currentPage.selection) {
    let courant: BaseNode | null = selection;
    while (courant) {
      if (dessinAffiche.parties.has(courant.id)) { choisies.add(courant.id); break; }
      if (courant.type === 'COMPONENT_SET' && (courant.id === sujetAffiche.composant.id || dessinAffiche.maitres.some((maitre) => maitre.id === courant!.id))) {
        const variante = courant.defaultVariant ?? courant.children?.[0];
        if (variante && dessinAffiche.parties.has(variante.id)) choisies.add(variante.id);
        break;
      }
      courant = courant.parent;
    }
  }
  return [...choisies];
}

function retenirLaSelection(): string[] {
  if (!dessinAffiche && sujetAffiche) {
    for (const selection of figma.currentPage.selection) {
      let courant: BaseNode | null = selection;
      while (courant) {
        if (courant.type === 'COMPONENT') partiesVues.add(courant.id);
        if (courant.type === 'COMPONENT_SET' && courant.defaultVariant) partiesVues.add(courant.defaultVariant.id);
        courant = courant.parent;
      }
    }
  }
  const choisies = partiesSelectionnees();
  choisies.forEach((id) => partiesVues.add(id));
  return choisies;
}
let relectureTimer: number | null = null;
let relectureEnCours = false;
let ferme = false;

function programmerLaRelectureCiblee(): void {
  if (ferme || relectureTimer !== null) return;
  relectureTimer = setTimeout(() => {
    relectureTimer = null;
    void relireLesParties(false).catch(signalerEchec).finally(programmerLaRelectureCiblee);
  }, RELECTURE_DE_LA_SELECTION_MS);
}

function relecturePermise(): boolean {
  return !ferme && mode === 'composant' && operationEnCours === null && !publicationEnCours && !selectionEnAttente
    && sujetAffiche !== null && dessinAffiche?.signature != null;
}

async function relireLesParties(regard: boolean): Promise<void> {
  if (relectureEnCours || !relecturePermise()) return;
  const sujet = sujetAffiche!;
  const dessin = dessinAffiche!;
  const choisies = retenirLaSelection();
  const aRelire = regard ? [...partiesVues] : choisies.length ? [choisies[rangDeLaRelecture++ % choisies.length]] : [];
  if (aRelire.length === 0) return;
  relectureEnCours = true;
  try {
    for (const id of aRelire) {
      const partie = dessin.parties.get(id);
      if (!partie) continue;
      const signature = await signatureDUneVariante(partie.noeud, async () => {
        await ceder();
        if (dessin !== dessinAffiche || !relecturePermise()) throw new Error();
      });
      if (dessin !== dessinAffiche || !relecturePermise()) return;
      const entete = enteteDuDessin(figma.root, sujet.composant, dessin.maitres);
      if ((signature !== null && signature !== partie.signature) || (entete !== null && entete !== dessin.entete)) {
        programmerAnalyse(sujet.composant, true);
        return;
      }
    }
  } finally {
    relectureEnCours = false;
  }
}

ecouterLesRetouches();
figma.on('currentpagechange', ecouterLesRetouches);
figma.on('close', () => {
  ferme = true;
  retirerEcouteDePage?.();
  if (selectionTimer !== null) clearTimeout(selectionTimer);
  if (relectureTimer !== null) clearTimeout(relectureTimer);
});

/**
 * Ce qu'une analyse a produit, gardé pour la publication qui la consomme.
 * La publication réutilise ce contenu mais revérifie le dépôt, qui a pu changer.
 * Le conserver rend aussi une publication échouée reprenable.
 */
type AnalyseGardee = {
  kind: ArtifactKind;
  filename: string;
  content: string;
  warnings: string[];
  moteur?: PointsDuMoteur;
  succes: string;
  /** Les chiffres de la carte, comptés une fois sur le contrat terminé. */
  chiffres?: Pick<ResumeDuComposant, 'variants' | 'tokens' | 'pieces'>;
  /** La clé lue au pré-vol : une publication vers une autre destination est refusée. */
  destination: string;
  composantId?: string;
  dessin?: DessinLu;
  /** Le nœud qui porte le sceau, relu à la publication et au téléchargement. */
  noeud?: ComponentNode | ComponentSetNode;
  /** Ce que l'analyse a lu du sceau ; la publication le relit. L'interface en reçoit le jugement (message `sceau`). */
  sceau?: JugementDuSceau;
};

const analysesGardees = new Map<ArtifactKind, AnalyseGardee>();
let operationEnCours: ArtifactKind | 'regles' | null = null;
let publicationEnCours = false;
let mode = modeDOuverture(figma.currentPage.selection);
versUi({ type: 'mode', mode });

/** Le choix de l'export de tokens affiché : sa clé sur le poste, son état, d'où il vient et s'il est « non lu ». */
type ChoixDuMode = { cle: CleDuPoste; selection: SelectionDeTokens | null; source: SourceDuChoix; nonLu: boolean };

/** `destination` : la clé de destination lue avec le dépôt ; Publier refuse quand elle a changé. */
type LectureGardeeDesTokens = { generation: number; instantane: LectureDuModeTokens['instantane']; depot: EtatDuDepot; provisoire?: true; lecture: LectureDesVariables; choix: ChoixDuMode; destination: string; envoi: EnvoiRange | null; contrats?: ContratsCitantLesTokens; atelier?: AtelierDeTokens };
let lectureDuModeTokens: LectureGardeeDesTokens | null = null;
let generationDuModeTokens = 0;
type TokensVerifies = Extract<UiRequest, { type: 'tokens-verifies' }>;
let verificationDesTokens: { operation: number; generation: number; lu: LectureGardeeDesTokens; resoudre(resultat: TokensVerifies | null): void } | null = null;

function interrompreLaVerificationDesTokens(): void {
  verificationDesTokens?.resoudre(null);
  verificationDesTokens = null;
}

/** L'artefact dont la lecture du dépôt a besoin pour les tokens : son genre et son nom. */
const ARTEFACT_DES_TOKENS = { kind: 'tokens', filename: 'tokens.json' } as const;

/** Le refus quand Publier part malgré le pied grisé par le choix non lu. */
const CHOIX_NON_LU = TEXTES.publication.raisons.choixNonLu;

/** Figma se lit une fois, lentement ; la copie détachée porte ensuite tout calcul, la case, la vérification et l'envoi (P48, 1.0). */
async function lireEtCopierLesVariables(mesure: ReturnType<typeof ouvrirMesureTokens>, options: OptionsDeLectureDesVariables = {}): Promise<LectureDesVariables> {
  const lue = await mesure.attendre('lireLesVariables', () => lireLesVariables({ ...options, mesurerLesStyles: (lire) => mesure.attendre('lireLesStyles', lire) }));
  return mesure.mesurer('instantane', () => instantaneDeLaLecture(lue));
}

/** La destination lue et la lecture du dépôt qu'elle lance, sans l'attendre. `depot` vaut `null` sans gestion des tokens. */
type DepotDemande = { instantane: Instantane; forge: ReturnType<typeof forgeDe> | null; depot: Promise<EtatDuDepot> | null };

async function demanderLeDepot(utile: () => boolean = () => true): Promise<DepotDemande> {
  const instantane = await parLaFile(lireInstantane);
  if (!instantane.tokens || !utile()) return { instantane, forge: null, depot: null };
  const forge = instantane.validation.config ? forgeDe(instantane.validation.config) : null;
  // Le réglage des fichiers pour le code est rangé par dépôt ; un stockage illisible le laisse éteint.
  const reglagePlugin = await reglageDesSortiesDuDepot(instantane.validation.config);
  // Un `ucm.config.json` mal écrit refuse la publication, pas l'affichage : les variables se montrent et le dépôt se dit « non lu ».
  const depot = lireLeDepot(forge, ARTEFACT_DES_TOKENS, { reglagePlugin }).catch((erreur: unknown): EtatDuDepot => {
    if (erreur instanceof ErreurDeDescription) return { etat: 'non-lu', raison: erreur.message };
    throw erreur;
  });
  depot.catch(() => undefined);
  return { instantane, forge, depot };
}

/** Ce que l'ouverture demande avant que l'interface soit prête : le dépôt et les listes locales. La copie des variables, qui occupe Figma, attend l'interface. */
type DemandesDOuverture = { depot: Promise<DepotDemande>; locales: LocalesDemandees };

/** Vrai jusqu'à la première lecture montrée : elle seule s'affiche avant le dépôt, les suivantes gardent la vue déjà lue. */
let premiereLecture = true;
/** Le nombre de lectures du mode Tokens dont les variables ne sont pas encore montrées : le parcours des sources leur laisse le sandbox. */
let lecturesDesTokens = 0;

/** Retient le parcours des sources ; la fonction rendue le libère, une seule fois. */
function retenirLeParcours(): () => void {
  let retenu = true;
  lecturesDesTokens += 1;
  return () => {
    if (retenu) lecturesDesTokens -= 1;
    retenu = false;
  };
}

async function lireLeModeTokens(declencheur: Declencheur = 'ouverture', demandes: DemandesDOuverture | null = null): Promise<void> {
  const libererLeParcours = retenirLeParcours();
  try {
    await lireLesTokensPuisLeDepot(declencheur, demandes, libererLeParcours);
  } finally { libererLeParcours(); }
}

async function lireLesTokensPuisLeDepot(declencheur: Declencheur, demandes: DemandesDOuverture | null, libererLeParcours: () => void): Promise<void> {
  interrompreLaVerificationDesTokens();
  const mesure = ouvrirMesureTokens(declencheur);
  const generation = ++generationDuModeTokens;
  if (mode !== 'tokens') return;
  versUi({ type: 'avancement-de-la-lecture', phase: 'variables', fait: 0, total: 0 });
  const { instantane, forge, depot: depotDemande } = await (demandes?.depot
    ?? demanderLeDepot(() => mode === 'tokens' && generation === generationDuModeTokens));
  if (!depotDemande || mode !== 'tokens' || generation !== generationDuModeTokens) return;
  let depotLu: EtatDuDepot | null = null;
  const attenteDuDepot = depotDemande.then((lu) => (depotLu = lu));
  let echecDuDepot: { erreur: unknown } | null = null;
  attenteDuDepot.catch((erreur: unknown) => { echecDuDepot = { erreur }; });
  const lireLesVariablesDuFichier = lireEtCopierLesVariables(mesure, { locales: demandes?.locales, respirer: ceder, avancer: cadencerLAvancement((avancement) => versUi({ type: 'avancement-de-la-lecture', ...avancement })) });
  // Hors de la première lecture, la vue d'avant reste affichée : un choix sans dépôt la remplacerait par « tout coché ».
  const lecture = premiereLecture ? await lireLesVariablesDuFichier : (await Promise.all([attenteDuDepot, lireLesVariablesDuFichier]))[1];
  if (mode !== 'tokens' || generation !== generationDuModeTokens) return;
  // Les fichiers sans collection se reconnaissent par les styles ; les autres gardent leur clé déjà rangée.
  const cle = instantane.validation.config
    ? cleDuDepot(identiteDuDepot(instantane.validation.config))
    : cleDuFichier(figma.root.name, collectionsRacines(lecture).map(({ key }) => key),
      [...lecture.stylesDeTexte, ...lecture.stylesDEffet, ...lecture.stylesDePeinture].map(({ key }) => key));
  const poste = await parLaFile(() => lireLeChoixDuPoste(cle)).catch(() => null);
  if (mode !== 'tokens' || generation !== generationDuModeTokens) return;
  // Le dernier envoi rangé sert de base à 6.1 quand le dépôt ne rend pas de publication ; un stockage illisible n'en donne aucun.
  const envoi = await parLaFile(() => lireLeDernierEnvoi(cle)).catch(() => null);
  if (mode !== 'tokens' || generation !== generationDuModeTokens) return;
  const choixPour = (depot: EtatDuDepot): ChoixDuMode => {
    const resolu = resoudreLeChoix(poste, depot);
    return { cle, selection: resolu.choix, source: resolu.source, nonLu: resolu.nonLu };
  };
  // Une panne du dépôt déjà connue remonte ; plus tard, les collections sont affichées et le dépôt se dit « non lu ».
  if (echecDuDepot) throw (echecDuDepot as { erreur: unknown }).erreur;
  versUi({ type: 'avancement-de-la-lecture', phase: 'collections', fait: 0, total: 0 });
  const depotDeDepart: EtatDuDepot = depotLu ?? { etat: 'non-lu', raison: TEXTES.publication.lectureEnCours };
  const lu: NonNullable<typeof lectureDuModeTokens> = { generation, instantane: serialiserLInstantane(lecture), depot: depotDeDepart, lecture,
    // Le choix d'une lecture provisoire reste « non lu » dans le sandbox : ni case ni publication ne partent avant le dépôt.
    choix: { ...choixPour(depotDeDepart), ...(depotLu ? {} : { nonLu: true }) }, destination: instantane.destination, envoi, ...(depotLu ? {} : { provisoire: true as const }) };
  lectureDuModeTokens = lu;
  premiereLecture = false;
  versUi({ type: 'lecture-tokens', ...lecturePourLEcran(lu) });
  libererLeParcours();
  demarrage.noter('variables');
  mesure.fermer(lecture);
  if (lu.provisoire) {
    const recu = await attenteDuDepot.catch((): EtatDuDepot => ({ etat: 'non-lu', raison: ECHEC_GENERIQUE }));
    if (mode !== 'tokens' || lectureDuModeTokens !== lu || lu.generation !== generationDuModeTokens) return;
    lu.depot = recu;
    lu.choix = choixPour(recu);
    delete lu.provisoire;
    const { instantane: _instantane, ...reste } = lecturePourLEcran(lu);
    versUi({ type: 'depot-des-tokens', ...reste });
  }
  demarrage.noter('depot');
  const { depot } = lu;
  // La recherche des contrats suit l'affichage : jusqu'à 200 lectures de la forge ne retiennent ni l'écran ni la file
  // du stockage, où seuls passent la lecture et l'écriture de son cache (6.6).
  if (depot.etat !== 'lu') return;
  const stockage = {
    getAsync: (c: string) => parLaFile(() => figma.clientStorage.getAsync(c)),
    setAsync: (c: string, v: unknown) => parLaFile(() => figma.clientStorage.setAsync(c, v)),
  };
  const contrats = await rechercherLesContrats(forge, depot.layout.components, cle.cle, stockage).catch(() => undefined);
  if (contrats === undefined || mode !== 'tokens' || lectureDuModeTokens !== lu) return;
  lu.contrats = contrats;
  versUi({ type: 'contrats-tokens', generation: lu.generation, contrats });
}

/**
 * Le réglage des fichiers pour le code que le plugin a rangé pour le dépôt actif ; éteint sans dépôt. Un stockage illisible le laisse
 * éteint pour l'affichage seulement : `aPublier` rend l'échec, que la publication refuse comme un dépôt non lu.
 */
async function reglageDesSortiesDuDepot(config: ConfigurationDuDepot | null, { aPublier = false } = {}): Promise<ReglageDuPlugin> {
  if (!config) return REGLAGE_DU_PLUGIN_PAR_DEFAUT;
  const lecture = parLaFile(() => lireLeReglageDesSorties(cleDuDepot(identiteDuDepot(config))));
  return aPublier ? lecture : lecture.catch(() => REGLAGE_DU_PLUGIN_PAR_DEFAUT);
}

function lecturePourLEcran(lu: NonNullable<typeof lectureDuModeTokens>): LectureDuModeTokens {
  return { generation: lu.generation, instantane: lu.instantane, depot: lu.depot, envoi: lu.envoi, contrats: lu.contrats,
    // Une lecture provisoire grise la vue par `provisoire` : « choix non lu » dirait un échec.
    choix: lu.choix.selection, source: lu.choix.source, nonLu: lu.choix.nonLu && !lu.provisoire, ...(lu.provisoire ? { provisoire: true } : {}),
    publication: lu.depot.etat === 'lu' ? selectionDeLaDernierePublication(lu.depot) : null };
}

function calculerDansLeSandbox(requete: CalculDeTokensEnRepli): void {
  const lu = lectureDuModeTokens;
  if (!lu || mode !== 'tokens' || requete.generation !== lu.generation) return;
  const mesure = ouvrirMesureTokens('case');
  try {
    let lue;
    if (!lu.atelier) {
      lu.atelier = creerAtelierDeTokens(() => lu.lecture);
      lue = lu.atelier.servir({ ...lecturePourLEcran(lu), type: 'lecture', demande: requete.demande });
    }
    const resultat = requete.type === 'lecture'
      ? lue ?? lu.atelier.servir({ ...lecturePourLEcran(lu), type: 'lecture', demande: requete.demande })
      : mesure.mesurer(requete.type === 'verifier' ? 'verifierLExport' : requete.type === 'vue' ? 'vueDuChoix' : 'construireLeContenu', () => lu.atelier!.servir(requete));
    versUi({ type: 'reponse-tokens-repli', reponse: { ...resultat, demande: requete.demande, generation: requete.generation } });
  } finally { mesure.fermer(lu.lecture); }
}

/**
 * Range le réglage des fichiers pour le code du dépôt actif, puis relit le mode Tokens pour que le réglage effectif et les fichiers suivent.
 * Un réglage refusé ne s'écrit pas : la réponse rend le réglage resté rangé avec les champs refusés. Sans dépôt actif, rien ne s'écrit.
 */
async function reglerLesSorties(reglage: ReglageDuPlugin): Promise<void> {
  const { validation } = await parLaFile(lireInstantane);
  const { config } = validation;
  if (!config) return;
  const depot = identiteDuDepot(config);
  const resultat = await parLaFile(() => ecrireLeReglageDesSorties(cleDuDepot(depot), reglage)).catch(() => ({ etat: 'plein' as const }));
  const rangee = resultat.etat === 'range' ? reglage : await reglageDesSortiesDuDepot(config);
  versUi({ type: 'sorties-du-plugin', depot, reglage: rangee, champsInvalides: resultat.etat === 'invalide' ? resultat.champs : [] });
  if (resultat.etat === 'range' && mode === 'tokens') await lireLeModeTokens();
}

/** Chaque case changée range le choix entier. « Non lu », rien ne se range : un clic lèverait l'état sans la sélection publiée. */
async function changerLeChoix(choix: SelectionDeTokens): Promise<void> {
  const lu = lectureDuModeTokens;
  if (!lu || lu.choix.nonLu) return;
  lu.choix = { ...lu.choix, selection: choix };
  await parLaFile(() => rangerLeChoixDuPoste(lu.choix.cle, choix));
}

async function changerMode(nouveauMode: Mode): Promise<void> {
  const change = nouveauMode !== mode;
  // Une publication des tokens garde sa lecture et sa vérification : la bascule ne l'interrompt pas (SPEC, « Changer de mode »).
  const publieDesTokens = publicationEnCours && operationEnCours === 'tokens';
  if (nouveauMode !== mode) {
    if (!publieDesTokens) {
      interrompreLaVerificationDesTokens();
      generationDuModeTokens += 1;
      lectureDuModeTokens = null;
    }
    mode = nouveauMode;
    selectionEnAttente = null;
    if (operationEnCours === 'component' && !publicationEnCours) annulation ??= 'demandee';
  }
  versUi({ type: 'mode', mode });
  if (mode === 'composant') void reportSelectionState().catch(signalerEchec);
  else if (change && !publieDesTokens) await lireLeModeTokens();
}

/** La destination de l'analyse en cours, `null` hors analyse. */
let destinationDeLAnalyse: string | null = null;

/**
 * Le parcours des sources, lancé une fois par session et partagé par tous ceux
 * qui l'attendent. `null` tant qu'il n'a pas été lancé.
 */
let parcoursDesSources: Promise<ReleveDeSource | null> | null = null;
/** Ce que le parcours a trouvé, lisible une fois `parcoursAcheve` vrai. */
let sourceDuDocument: ReleveDeSource | null = null;
let parcoursAcheve = false;
/**
 * Vrai quand un clic attend le parcours.
 *
 * La création est une opération, et le parcours se suspend pendant une
 * opération : sans cette levée, un clic qui attend le parcours attendrait une
 * reprise que son propre `operationEnCours` empêche.
 */
let parcoursReclame = false;
/** Délai entre deux tentatives de reprise du parcours suspendu. */
const PAUSE_PARCOURS_MS = 150;

/**
 * Suspend le parcours tant qu'une opération demandée par le designer court, ou que le mode Tokens se lit.
 *
 * Le sandbox n'a qu'un fil : une page relevée pendant une analyse ou une lecture
 * la ralentit d'autant, et le designer attend son résultat.
 */
function laisserPasserLesOperations(): Promise<void> {
  const libre = () => (operationEnCours === null && lecturesDesTokens === 0) || parcoursReclame;
  if (libre()) return Promise.resolve();
  return new Promise((resolve) => {
    const reprendre = () => {
      if (libre()) resolve();
      else setTimeout(reprendre, PAUSE_PARCOURS_MS);
    };
    setTimeout(reprendre, PAUSE_PARCOURS_MS);
  });
}

/**
 * Lance le parcours des sources, ou rend celui qui court déjà.
 *
 * Un parcours en échec tient le document pour sans source : la carte le dira,
 * et le refus de `resoudreLesSources` reste le message qui compte au clic.
 */
function lancerLeParcours(): Promise<ReleveDeSource | null> {
  parcoursDesSources ??= chercherLaSourceDansLeDocument(
    laisserPasserLesOperations,
    (rang, total) => versUi({ type: 'recherche-regles', rang, total }),
  )
    .catch(() => null)
    .then((trouvee) => {
      sourceDuDocument = trouvee;
      parcoursAcheve = true;
      return trouvee;
    });
  return parcoursDesSources;
}

/** Vrai d'un node que Figma ne sert plus, ou qui refuse de dire s'il existe. */
function disparu(node: SceneNode | null): boolean {
  if (!node) return false;
  try {
    return node.removed;
  } catch {
    return true;
  }
}

/**
 * Oublie une source que le designer a supprimée depuis, et rend vrai quand le
 * parcours doit repartir.
 *
 * Le parcours garde un node d'une autre page pour toute la session. Sans cet
 * oubli, le bouton resterait actif sur un maître effacé, et le clic rendrait
 * au designer l'erreur brute de Figma sur un node inexistant.
 */
function oublierUneSourceDisparue(): boolean {
  if (!sourceDuDocument) return false;
  if (!disparu(sourceDuDocument.maitreLocal) && !disparu(sourceDuDocument.instanceSource)) {
    return false;
  }
  parcoursDesSources = null;
  sourceDuDocument = null;
  parcoursAcheve = false;
  return true;
}

/**
 * Le relevé complété par la source trouvée ailleurs dans le document, quand la
 * page active n'en porte aucune.
 *
 * Le conteneur vierge du relevé n'est jamais remplacé : il vit sur la page
 * active, là où le designer l'a posé, et la page distante ne fournit que les
 * maîtres.
 */
async function avecLaSourceDuDocument(releve: ReleveDeSource): Promise<ReleveDeSource> {
  if (releve.maitreLocal || releve.instanceSource) return releve;
  // Un maître supprimé depuis le parcours ferait échouer l'écriture sur une
  // erreur de Figma : le parcours repart plutôt que de le servir.
  oublierUneSourceDisparue();
  parcoursReclame = true;
  try {
    const distante = await lancerLeParcours();
    if (!distante) return releve;
    return {
      ...releve,
      maitreLocal: distante.maitreLocal,
      instanceSource: distante.instanceSource,
    };
  } finally {
    parcoursReclame = false;
  }
}

/**
 * L'annulation coopérative.
 *
 * Rien ne peut interrompre un appel Figma déjà parti. La demande est donc lue
 * là où le moteur annonce une étape, et à chaque respiration de ses boucles
 * longues (`respirer`). Le budget est un seuil entre ces points de contrôle,
 * sans garantie de délai maximal. Le designer ne la demande jamais directement :
 * `demandee` vient d'un changement de sélection, `reglages` d'une destination
 * qui a changé pendant l'analyse.
 */
class ExportAnnule extends Error {}
let annulation: 'demandee' | 'reglages' | null = null;

function verifierAnnulation(): void {
  if (annulation !== null) throw new ExportAnnule();
}

/**
 * Rend la main au sandbox, puis lit l'annulation.
 *
 * Le moteur l'appelle dans ses boucles longues, une fois son budget de calcul
 * écoulé : le `selectionchange` en attente passe pendant le `setTimeout`, et
 * l'analyse s'arrête à la respiration qui suit, sans attendre la fin de
 * l'étape.
 */
function respirer(): Promise<void> {
  verifierAnnulation();
  signalerAvancement();
  return rendreLaMain().then(verifierAnnulation);
}

/**
 * Laisse partir les messages en attente vers l'interface. Un `setTimeout(0)`
 * coûte environ 8 ms dans Figma.
 *
 * La promesse ne lève jamais : une annonce que le moteur n'attend pas ne
 * produit aucun rejet non géré, et l'annulation se lit à la respiration ou à
 * l'annonce suivante.
 */
function rendreLaMain(): Promise<void> {
  noterUnContact();
  const debut = Date.now();
  return new Promise<void>((resolve) => setTimeout(resolve, 0)).then(() => {
    compter('msEnRespiration', Date.now() - debut);
    dernierContact = Date.now();
  });
}

/**
 * Le dernier moment où l'analyse a rendu la main, donc laissé partir ses
 * messages. Le plus long intervalle entre deux contacts est le plus long
 * moment où la note de chargement n'a pas bougé.
 */
let dernierContact = 0;

function noterUnContact(): void {
  const maintenant = Date.now();
  retenirLeMaximum('plusLongSilenceMs', maintenant - dernierContact);
  dernierContact = maintenant;
}

/**
 * Les étapes d'une analyse de composant, de la signature du dessin à la lecture
 * du dépôt. Les poids suivent la trace d'un set de 90 variants, sur l'échelle de
 * `ETAPES_DE_L_ANALYSE`. Celles des tokens ne sont pas pesées : leur carte n'a
 * pas de barre.
 */
const ETAPES_DU_COMPOSANT: readonly EtapePrevue[] = [
  { nom: 'signature', poids: 60 }, { nom: 'sujet', poids: 8 }, ...ETAPES_DE_L_ANALYSE, { nom: 'controle', poids: 40 }, { nom: 'depot', poids: 6 },
];

/** La provenance de l'analyse en cours, et le dernier avancement envoyé. */
let avancementDeLAnalyse: { provenance: Provenance; envoye: string } | null = null;

/**
 * Envoie l'avancement à l'interface, au plus une fois par point de
 * pourcentage ou de compte. Le message part pendant la respiration qui suit :
 * le sandbox n'a qu'un fil, et l'interface ne le reçoit qu'une fois la main
 * rendue.
 */
function signalerAvancement(): void {
  const avancement = avancementCourant();
  if (!avancement || !avancementDeLAnalyse) return;
  const secondes = avancement.resteMs === undefined ? '' : Math.ceil(avancement.resteMs / 1000);
  const cle = `${Math.floor(avancement.fraction * 100)}:${avancement.fait ?? ''}/${avancement.total ?? ''}:${secondes}`;
  if (cle === avancementDeLAnalyse.envoye) return;
  avancementDeLAnalyse.envoye = cle;
  versUi({ type: 'avancement', ...avancement, ...avancementDeLAnalyse.provenance });
}

/**
 * Juge le sceau de validation du composant Figma : en structure UCM, il doit couvrir le composant ; hors structure UCM, rien ne se
 * lit ni ne se calcule. Lecture seule : l'Exporter n'écrit jamais le sceau.
 */
async function jugerLeSceau(noeud: ComponentNode | ComponentSetNode, jeton?: { readonly leve: boolean }): Promise<JugementDuSceau> {
  const exigence = exigenceDeSceau(figma.root);
  if (exigence === 'aucune') return { etat: 'exempte' };
  if (exigence === 'declaration-illisible') return { etat: 'declaration-illisible' };
  return { etat: 'verdict', verdict: await verdictDuComposant(figma.root, noeud, figma, jeton) };
}

/**
 * Le refus qui s'applique à la publication et au téléchargement local, relu sur le composant au moment du départ, ou `null`.
 * Les tokens et un composant sans nœud n'ont pas de sceau.
 */
async function refusDuSceau(analyse: AnalyseGardee): Promise<string | null> {
  if (analyse.kind !== 'component' || !analyse.noeud) return null;
  const maitres = await maitresLocauxDe(analyse.noeud).catch(() => []);
  const dessin = await signatureDuSujet(analyse.noeud, maitres);
  const change = dessin.signature === null || dessin.signature !== analyse.dessin?.signature;
  // La déclaration du fichier ne fait pas partie de la signature du dessin.
  const jugement = !change && analyse.sceau?.etat === 'verdict' && exigenceDeSceau(figma.root) === 'sceau'
    ? analyse.sceau : await jugerLeSceau(analyse.noeud);
  const refus = texteDuRefus(jugement);
  if (change) {
    programmerAnalyse(analyse.noeud, true);
    return refus ?? TEXTES.publication.composantModifie;
  }
  return refus;
}

/** L'artefact tel que le repository le reçoit. */
function artefactDe(analyse: AnalyseGardee) {
  return {
    kind: analyse.kind,
    filename: analyse.filename,
    content: analyse.content,
    warnings: analyse.warnings,
    ...(analyse.moteur ? { pointsGardes: pointsGardesDuMoteur(analyse.moteur, figma.root) } : {}),
  };
}

function postVerdict(
  analyse: AnalyseGardee,
  code: CodeVerdict,
  provenance: Provenance,
  precision: Omit<Parameters<typeof verdictDePrevol>[0], 'code' | 'genre'> = {},
): void {
  versUi({
    type: 'verdict',
    ...verdictDePrevol({ code, genre: analyse.kind, ...precision }),
    ...provenance,
  });
}

/** Les chiffres du contrat sérialisé, après compaction et élision. Les échantillons ne comptent pas comme tokens. */
function chiffresDuContrat(content: string): NonNullable<AnalyseGardee['chiffres']> {
  const contrat = JSON.parse(content);
  return {
    variants: contrat.variants?.length ?? 0,
    tokens: collecterReferences(sansEchantillon(contrat)).size,
    pieces: Object.keys(contrat.pieces ?? {}).length,
  };
}

/** Le résumé de la carte : les chiffres, et chaque contrôle jugé ou en cours. */
function postResumeComposant(analyse: AnalyseGardee, provenance: Provenance, chemin = analyse.filename, controles: ControleDuComposant[] = [], depot?: string): void {
  if (analyse.kind !== 'component') return;
  const chiffres = analyse.chiffres ??= chiffresDuContrat(analyse.content);
  const jugement = analyse.sceau ? jugementTransmis(analyse.sceau) : null;
  const sceauAttendu = !analyse.sceau && analyse.noeud !== undefined && exigenceDeSceau(figma.root) === 'sceau';
  const sceau: ControleDuComposant[] = sceauAttendu ? [{ cle: 'sceau', etat: 'en-cours' }] : jugement ? [{
    cle: 'sceau', etat: jugement === 'valide' ? 'tenu' : 'bloquant',
    ...(jugement !== 'valide' && jugement !== 'declaration-illisible' ? { cause: jugement } : {}),
    ...(jugement !== 'valide' ? { texte: texteDuRefus(analyse.sceau!) ?? '' } : {}),
  }] : [];
  versUi({
    type: 'resume-composant', filename: analyse.filename, chemin,
    ...(depot ? { depot } : {}),
    ...chiffres,
    controles: [...sceau, ...controles], ...provenance,
  });
}

/**
 * Premier temps : analyser. Rien n'est écrit ici, ni sur le poste ni sur la forge.
 * L'analyse refait tout le chemin de lecture (emplacement, immobilité, collision)
 * parce qu'un pré-vol qui annoncerait « rien à changer » sans avoir vu une collision
 * d'identifiant mentirait sur le seul point qui, lui, est un vrai refus.
 *
 * La destination se lit avant le premier message : chaque résultat la porte, et
 * l'interface écarte ceux d'une destination qu'elle n'affiche plus. Relue après
 * l'extraction, une destination différente annule l'analyse.
 */
async function analyserComposant(
  sujet: { composant: ComponentNode | ComponentSetNode; page: PageNode },
  operation: number,
): Promise<void> {
  if (operationEnCours === null) {
    sujetAffiche = sujet;
    identifiantsDuSujet = new Set();
    dessinAffiche = null;
    partiesVues.clear();
    rangDeLaRelecture = 0;
    retenirLaSelection();
    analyseDuSujet = null;
    selectionEnAttente = null;
    sujetAnnonce = null;
  }
  // La signature se lit avant l'analyse : une retouche faite pendant l'analyse la rend différente à la relecture suivante.
  let lue: DessinLu | undefined;
  await analyser(TEXTES.composant.analyse, 'Contrat généré', 'component', operation, async (annoncer, options) => {
    refusDuComposantSupprime(sujet.composant);
    const inventaires = creerInventairesDeLaDemande();
    etape('signature');
    // Le message part pendant l'attente des maîtres.
    void annoncer(TEXTES.composant.lectureDuDessin);
    const maitres = await maitresLocauxDe(sujet.composant).catch(() => []);
    verifierAnnulation();
    // L'en-tête de la signature se lit avant les règles d'usage, qui citent les propriétés du composant.
    const signature = signatureDuSujet(sujet.composant, maitres, {
      pause: async () => {
        await ceder();
        noterUnContact();
        verifierAnnulation();
      },
      avancer: (fait, total) => {
        avancer(fait, total);
        signalerAvancement();
      },
    });
    const sujetLu = afficherLeSujet(sujet.composant, inventaires);
    // Son échec se lit après la signature : sans ce lecteur, il serait un rejet non géré.
    sujetLu.catch(() => undefined);
    lue = await signature;
    verifierAnnulation();
    refusDuComposantSupprime(sujet.composant);
    dessinAffiche = lue;
    retenirLaSelection();
    etape('sujet');
    await sujetLu;
    verifierAnnulation();
    refuserLaPieceSeule(sujet.composant);
    const analyse = await analyserLeComposant(annoncer, { ...options, ...sujet, inventaires });
    verifierAnnulation();
    if (analyse.etat === 'annulee') throw new ExportAnnule();
    analyseDuSujet = analyse.interne;
    etape('sujet');
    await afficherLeSujet(sujet.composant, inventaires);
    return { ...analyse.export, moteur: analyse.interne };
  }, sujet.composant, () => lue);
  if (sujetAffiche !== sujet) return;
  identifiantsDuSujet = releverLesIdentifiantsDuSujet(sujet.composant);
  if (lue !== undefined) {
    dessinAffiche = lue;
    retenirLaSelection();
    programmerLaRelectureCiblee();
  }
}

async function analyser(
  loadingText: string,
  succes: string,
  artifactKind: ArtifactKind,
  operation: number,
  handler: (annoncer: Annonce, options: { respirer: () => Promise<void> }) => Promise<{
    filename: string;
    content: string;
    warningCount: number;
    warnings?: string[];
    moteur?: PointsDuMoteur;
  }>,
  composant?: ComponentNode | ComponentSetNode,
  dessin?: () => DessinLu | undefined,
): Promise<void> {
  const composantId = composant?.id;
  if (operationEnCours !== null) {
    postStatus('error', OPERATION_DEJA_EN_COURS, { operation });
    return;
  }
  operationEnCours = artifactKind;
  annulation = null;
  analysesGardees.delete(artifactKind);
  ouvrirLaMesure(artifactKind === 'component' ? ETAPES_DU_COMPOSANT : null);
  dernierContact = Date.now();
  let analyseProduite: AnalyseGardee | null = null;
  // Un stockage illisible n'empêche pas l'extraction : la lecture suivante lève
  // alors, et le fichier produit est téléchargé.
  const depart = await parLaFile(lireInstantane).catch(() => null);
  const provenance: Provenance = {
    destination: depart?.destination ?? destinationAnnoncee ?? cleDeDestination(null, true),
    operation,
  };
  destinationDeLAnalyse = provenance.destination;
  avancementDeLAnalyse = { provenance, envoye: '' };
  try {
    if (depart) suivreLaDestination(depart);
    versUi({ type: 'status', state: 'loading', text: loadingText, ...provenance, ...(composantId ? { composantId } : {}) });
    const result = await handler((texte) => {
      verifierAnnulation();
      versUi({ type: 'phase', texte, ...provenance });
      signalerAvancement();
      return rendreLaMain();
    }, { respirer });
    verifierAnnulation();

    const analyse: AnalyseGardee = {
      kind: artifactKind,
      filename: result.filename,
      content: result.content,
      warnings: result.warnings ?? [],
      ...(result.moteur ? { moteur: result.moteur } : {}),
      succes,
      destination: provenance.destination,
      ...(composantId ? { composantId } : {}),
      ...(composant ? { noeud: composant, dessin: dessin?.() } : {}),
    };
    analyseProduite = analyse;
    postResumeComposant(analyse, provenance);

    versUi({ type: 'phase', texte: TEXTES.composant.controle, ...provenance });
    etape('controle');
    signalerAvancement();
    const instantane = await parLaFile(lireInstantane);
    if (instantane.destination !== provenance.destination) annulation ??= 'reglages';
    verifierAnnulation();
    suivreLaDestination(instantane);
    const { validation } = instantane;
    const forge = validation.valid && validation.config ? forgeDe(validation.config) : null;
    // Le réseau répond pendant que le sandbox projette le composant pour juger le sceau.
    // Gestion des tokens désactivée, l'analyse ne lit pas l'état des tokens du
    // dépôt et le verdict ne porte aucune consigne à leur sujet.
    const lectureDuDepot = forge ? lireAvantEcriture(forge, artefactDe(analyse), { avecTokens: instantane.tokens }) : null;
    // Son échec se lit après le sceau : sans ce lecteur, il serait un rejet non géré.
    lectureDuDepot?.catch(() => undefined);
    const controlesDuDepot: ControleDuComposant[] = lectureDuDepot && instantane.tokens
      ? [{ cle: 'variables', etat: 'en-cours' }, { cle: 'tokens', etat: 'en-cours' }] : [];
    if (controlesDuDepot.length) postResumeComposant(analyse, provenance, analyse.filename, controlesDuDepot);
    if (composant) {
      noterUnContact();
      analyse.sceau = await jugerLeSceau(composant, { get leve() { return annulation !== null; } });
      verifierAnnulation();
      const jugement = jugementTransmis(analyse.sceau);
      if (jugement) versUi({ type: 'sceau', jugement, ...provenance });
      postResumeComposant(analyse, provenance, analyse.filename, controlesDuDepot);
    }
    if (!forge || !lectureDuDepot || !validation.config) {
      analysesGardees.set(artifactKind, analyse);
      postVerdict(analyse, 'sans-depot', provenance, { repli: repliDe(instantane) });
      return;
    }

    versUi({ type: 'phase', texte: 'Lecture du dépôt…', ...provenance });
    etape('depot');
    signalerAvancement();
    noterUnContact();
    const lecture = await lectureDuDepot;
    verifierAnnulation();

    postResumeComposant(analyse, provenance, lecture.path, lecture.tokens ? [
      { cle: 'variables', etat: lecture.refus ? 'bloquant' : 'tenu', ...(lecture.refus ? { texte: lecture.refus, chemins: lecture.variablesAbsentes } : {}) },
      { cle: 'tokens', etat: lecture.tokens === 'fusionnes' ? 'tenu' : 'verifier',
        ...(lecture.tokens !== 'fusionnes' ? ordreDesTokens(lecture.tokens, forge!.termes.demande) ?? {} : {}) },
    ] : [], nomDuDepot(validation.config.projet));

    if (lecture.refus) {
      postStatus('error', lecture.refus, provenance, { objets: lecture.objetsDuRefus });
      return;
    }
    if (lecture.jumeau) {
      // Le message indique où le contenu identique se trouve déjà.
      if (lecture.jumeau.url) {
        versUi({
          type: 'demande',
          url: lecture.jumeau.url,
          libelle: textesDePublication(forge.termes).lienVers(lecture.path),
          ...provenance,
        });
      }
      postVerdict(analyse, 'identique', provenance, { ou: lecture.jumeau.ou });
      return;
    }

    analysesGardees.set(artifactKind, analyse);
    postVerdict(analyse, 'a-publier', provenance, {
      chemin: lecture.path,
      source: lecture.layout.source,
      tokens: lecture.tokens,
      demande: forge.termes.demande,
      nom: nomDuDepot(validation.config.projet),
      fichierDesTokens: lecture.layout.tokens,
    });
  } catch (error) {
    if (error instanceof ExportAnnule || annulation !== null) {
      analyseProduite = null;
      analysesGardees.delete(artifactKind);
      await annoncerLAnnulation(provenance);
      return;
    }
    if (error instanceof IndexModifie) {
      analyseProduite = null;
      analysesGardees.delete(artifactKind);
      postStatus('error', error.message, provenance);
      return;
    }
    // Le téléchargement de repli suit la règle de la publication : un composant que le sceau ne couvre pas ne part pas.
    if (analyseProduite) {
      const refus = await refusDuSceau(analyseProduite);
      if (refus === TEXTES.publication.composantModifie) {
        postStatus('error', refus, provenance);
        return;
      }
      if (!refus) postDownload(analyseProduite.filename, analyseProduite.content, provenance);
    }
    const message = error instanceof Error ? error.message : 'L’export a échoué sans précision. Relancez l’analyse ; si l’erreur persiste, contactez le mainteneur du plugin.';
    // Un `ucm.config.json` du dépôt mal formé refuse l'export : le fichier est l'objet du refus.
    postStatus('error', message, provenance, error instanceof ErreurDeDescription ? { objets: [{ sorte: 'fichier', chemin: NOM_CONFIGURATION }] } : undefined);
    figma.notify(message, { error: true });
  } finally {
    operationEnCours = null;
    destinationDeLAnalyse = null;
    avancementDeLAnalyse = null;
    // Sans contrat produit, l'analyse a été annulée ou a échoué dans le moteur :
    // sa trace est jetée, et le pied de page garde celle de la précédente.
    noterUnContact();
    const trace = analyseProduite ? fermerLaMesure(analyseProduite.content) : null;
    if (trace) {
      console.log('[ucm:mesure]', JSON.stringify(trace));
      versUi({ type: 'mesure', trace });
    } else {
      abandonnerLaMesure();
    }
    void analyserLaSelectionEnAttente().catch(signalerEchec);
  }
}

/**
 * Dit pourquoi une analyse s'est arrêtée. Une annulation par les réglages est
 * écrite sous la destination nouvelle : l'interface a vidé ses cartes pour
 * elle, et le texte doit y rester.
 */
async function annoncerLAnnulation(provenance: Provenance): Promise<void> {
  if (annulation !== 'reglages') {
    postStatus('error', 'Export annulé. Rien n’a été écrit.', provenance);
    return;
  }
  const actuel = await parLaFile(lireInstantane).catch(() => null);
  if (actuel) suivreLaDestination(actuel);
  postStatus(
    'error',
    'Analyse annulée : les réglages du plugin ont changé. Relancez l’analyse.',
    { destination: actuel?.destination ?? provenance.destination, operation: provenance.operation },
  );
}

/**
 * Range le choix entier et l'aplati d'un export de tokens envoyé ou téléchargé. Un échec de stockage ne remonte pas :
 * l'envoi est déjà fait, et un secours (échec de publication, configuration invalide, choix « non lu ») n'appelle pas cette fonction.
 */
async function rangerLEnvoi(lu: NonNullable<typeof lectureDuModeTokens>, etat: EtatDuChoix, contenu: string, date: string | null, sortis?: readonly string[]): Promise<void> {
  if (lu.choix.nonLu) return;
  const { cle } = lu.choix;
  const choix = rangerLeChoix(etat);
  await parLaFile(() => rangerLeChoixDuPoste(cle, choix)).catch(() => undefined);
  const aplati = aplatirLeContenu(contenu);
  if (aplati) await parLaFile(() => rangerLeDernierEnvoi(cle, aplati, choix, date, undefined, sortis)).catch(() => undefined);
}

/**
 * Second temps : publier ce que l'analyse a produit (un composant ; les tokens passent par `publierLesTokens`).
 *
 * `publishArtifact` refait la lecture du repository de son côté : l'analyse
 * informe, elle ne fait pas autorité. Entre les deux, quelqu'un a pu fusionner
 * ou ouvrir une branche.
 *
 * La publication garde la destination qu'elle a lue à son départ. Ses
 * résultats la portent : après une bascule, l'interface les écarte et se libère.
 */
async function publier(operation: number, composantId?: string): Promise<void> {
  if (operationEnCours !== null) {
    postStatus('error', OPERATION_DEJA_EN_COURS, { operation });
    return;
  }
  const analyse = analysesGardees.get('component');
  // Une retouche a effacé l'analyse et la relance déjà : le refus le dit, comme celui du sceau sur un dessin changé.
  if (!analyse && selectionEnAttente?.retouche && (composantId === undefined || selectionEnAttente.composant.id === composantId)) {
    postStatus('error', TEXTES.publication.composantModifie, { operation });
    return;
  }
  if (!analyse || (composantId !== undefined && analyse.composantId !== composantId)) {
    postStatus('error', 'Aucune analyse disponible. Relancez l’analyse avant de publier.', { operation });
    return;
  }
  operationEnCours = 'component';
  publicationEnCours = true;
  const provenance: Provenance = { destination: analyse.destination, operation };
  let termes: TermesDeForge | null = null;
  try {
    const refus = await refusDuSceau(analyse);
    if (refus) {
      postStatus('error', refus, provenance);
      return;
    }
    const instantane = await parLaFile(lireInstantane);
    if (analysesGardees.get('component') !== analyse) {
      postStatus('error', 'La sélection a changé. Analysez le composant sélectionné avant de publier.', provenance);
      return;
    }
    if (instantane.destination !== analyse.destination) {
      analysesGardees.delete('component');
      suivreLaDestination(instantane);
      postStatus(
        'error',
        refusDeDestinationChangee(changementDeDestination(analyse.destination, instantane)),
        { destination: instantane.destination, operation },
      );
      return;
    }
    const { validation } = instantane;
    if (!validation.valid || !validation.config) {
      postDownload(analyse.filename, analyse.content, provenance);
      versUi({ type: 'log', text: TEXTES_DE_REPLI[repliDe(instantane)].journal, ...provenance });
      postStatus('success', `${analyse.succes}. Téléchargement terminé.`, provenance);
      figma.notify(`${analyse.succes}. Téléchargement terminé.`);
      return;
    }
    const forge = forgeDe(validation.config);
    termes = forge.termes;
    const textes = textesDePublication(termes);
    postStatus('loading', textes.enCours, provenance);
    versUi({ type: 'phase', texte: TEXTES.tokens.lectureDepot(nomDuDepot(validation.config.projet)), ...provenance });
    const publication = await publishArtifact(forge, artefactDe(analyse), new Date(), (texte) => {
      versUi({ type: 'phase', texte, ...provenance });
    });
    if (publication.status === 'unchanged') {
      // Le dépôt a bougé entre l'analyse et la publication : c'est exactement le
      // cas que la revérification existe pour attraper.
      if (publication.pullRequestUrl) {
        versUi({ type: 'demande', url: publication.pullRequestUrl, libelle: textes.lienVers(publication.path), ...provenance });
      }
      postVerdict(analyse, 'identique', provenance, { ou: publication.ou });
      postStatus('success', `Aucun changement pour ${publication.path} (${publication.ou}).`, provenance);
      figma.notify(textes.aucunChangement);
      return;
    }

    versUi({ type: 'demande', url: publication.pullRequestUrl, libelle: textes.lienVers(publication.path), ...provenance });
    // Une demande d'export est faite pour être relue tout de suite par le designer
    // qui vient de l'ouvrir : on l'amène dessus sans lui demander un clic.
    openExternal(publication.pullRequestUrl);
    // Le succès est acquis dès que la forge a répondu : il se poste avant le
    // rafraîchissement, qui ne concerne plus cette opération. L'attendre tenait
    // l'interface occupée pendant tout le test de connexion, et un rejet de sa
    // lecture faisait annoncer en échec une demande de fusion déjà ouverte.
    postStatus('success', textes.creee(analyse.succes), provenance);
    figma.notify(textes.creee(analyse.succes));
    // Après une bascule, la connexion affichée est celle du nouveau dépôt, que
    // son propre test décrit déjà.
    if (destinationAnnoncee === analyse.destination) void refreshConfiguration().catch(notifierEchec);
  } catch (error) {
    await signalerEchecDePublication(error, termes, analyse, provenance);
  } finally {
    operationEnCours = null;
    publicationEnCours = false;
    void analyserLaSelectionEnAttente().catch(signalerEchec);
  }
}

/**
 * Ce que le designer lit quand une publication échoue : le fichier part en téléchargement, le verdict dit le geste. L'analyse est
 * gardée : la publication se réessaie sans repasser par Figma, vers la même destination seulement. Sans termes, l'échec précède la
 * lecture de la configuration, et aucune forge n'a été appelée. Sans contenu (`null`), l'échec précède la construction : rien ne part.
 */
async function signalerEchecDePublication(
  error: unknown,
  termes: TermesDeForge | null,
  fichier: { filename: string; content: string | null; destination: string },
  provenance: Provenance,
): Promise<void> {
  const message = error instanceof Error ? error.message : 'Erreur inconnue.';
  const statut = error instanceof ErreurDeForge ? error.status : null;
  const brancheIntrouvable = error instanceof ErreurDeForge ? error.brancheIntrouvable ?? null : null;
  const horsLigne = error instanceof ErreurDeForge && error.horsLigne;
  // La réponse de la forge est un fait de publication ; le verdict dit ce que le
  // designer a entre les mains.
  const textes = termes ? textesDePublication(termes) : null;
  // La dernière lecture du sandbox passe avant le statut d'échec : celui-ci
  // libère l'interface, et une demande envoyée dans cette fenêtre se heurtait
  // à `operationEnCours` sans recevoir de réponse.
  // Un stockage illisible ne dit pas que la destination a changé.
  const destinationActuelle = await parLaFile(lireInstantane).then(
    ({ destination }) => destination,
    () => fichier.destination,
  );
  versUi({
    type: 'log',
    text: textes ? textes.echecDansLeJournal(message) : `Échec de la publication : ${message}`,
    ...provenance,
  });
  if (fichier.content !== null) postDownload(fichier.filename, fichier.content, provenance);
  const sansFichier = fichier.content === null;
  postStatus('error', textes?.echec ?? (sansFichier ? ECHEC_GENERIQUE : 'Échec de la publication. Le fichier a été téléchargé sur votre poste.'), provenance);
  const geste = termes
    ? gesteApresEchecDePublication(statut, termes, message, brancheIntrouvable, horsLigne)
    : 'La demande n’a pas abouti. Réessayez ; si l’erreur persiste, relancez le plugin.';
  versUi({ type: 'echec-publication', cause: termes && (statut !== null || horsLigne)
    ? etatDeConnexion(
      brancheIntrouvable !== null ? 'branche-introuvable' : causeDepuisStatut(statut),
      { statut, termes, ...(brancheIntrouvable !== null ? { branche: brancheIntrouvable } : {}) },
    ).pastille : TEXTES.composant.echecPublication, geste,
    reponse: message, forge: termes?.forge ?? '', ...provenance });
  versUi({
    type: 'verdict',
    code: 'a-publier',
    texte: `Échec de la publication. ${geste}`,
    action: destinationActuelle === fichier.destination ? 'Réessayer la publication' : null,
    etat: 'error',
    ...provenance,
  });
  figma.notify(textes?.echecNotifie ?? (sansFichier ? ECHEC_GENERIQUE : 'Échec de la publication : fichier téléchargé localement.'), { error: true });
}

/** Les refus qui précèdent la publication des tokens. */
const TOKENS_NON_LUS = TEXTES.tokens.tokensNonLus;
const DEPOT_NON_LU = TEXTES.publication.raisons.depotNonLu;
const REFUS_DU_DEPOT: Record<NonNullable<ReturnType<typeof changementDuDepot>>, string> = {
  'historique-perdu': TEXTES.tokens.historiquePerdu,
  'publication-changee': TEXTES.tokens.publicationChangee,
};
const SUCCES_DES_TOKENS = 'Tokens exportés';

/**
 * Le contenu vérifié d'une publication tombée avant sa vérification (un stockage ou une lecture de Figma qui échoue), pour le
 * téléchargement de secours. `null` quand la vérification refuse ou ne se relit pas : rien ne se télécharge.
 */
async function contenuDeSecours(lu: NonNullable<typeof lectureDuModeTokens>, empreinte: string | null, operation: number): Promise<string | null> {
  try {
    const resultat = await lireEtVerifierLesTokens(lu, empreinte, 'telecharger', operation);
    return resultat?.verdict.ok ? resultat.verdict.contenu : null;
  } catch {
    return null;
  }
}

async function lireEtVerifierLesTokens(lu: NonNullable<typeof lectureDuModeTokens>, empreinte: string | null, declencheur: 'publier' | 'telecharger', operation: number): Promise<TokensVerifies | null> {
  const mesure = ouvrirMesureTokens(declencheur);
  let lecture: LectureDesVariables | null = null;
  try {
    lecture = await lireEtCopierLesVariables(mesure);
    if (lectureDuModeTokens !== lu || (mode !== 'tokens' && !publicationEnCours) || lu.generation !== generationDuModeTokens) return null;
    const instantane = serialiserLInstantane(lecture);
    // Comparés ici seulement : écrire les deux textes à l'ouverture retarderait l'affichage.
    if (JSON.stringify(instantane) !== JSON.stringify(lu.instantane)) {
      lu.lecture = lecture;
      lu.instantane = instantane;
      lu.atelier = undefined;
      lu.generation = ++generationDuModeTokens;
      versUi({ type: 'lecture-tokens', ...lecturePourLEcran(lu) });
    }
    return await new Promise<TokensVerifies | null>((resoudre) => {
      verificationDesTokens = { operation, generation: lu.generation, lu, resoudre };
      versUi({ type: 'verification-tokens', generation: lu.generation, operation, empreinte, choix: lu.choix.selection });
    });
  } finally { mesure.fermer(lecture); }
}

/**
 * Publie les tokens du choix affiché, ou, avec `telechargement`, les télécharge sans lire le dépôt. Le contenu est celui d'une
 * lecture neuve de Figma : la vérification le refuse quand son empreinte n'est plus celle du pied, ou quand un point bloquant ou
 * la garde de l'export filtré le refuse. La relecture du dépôt compare ensuite la dernière publication à celle que le designer voyait.
 * Un téléchargement voulu (export local) range son aplati ; un secours, ou un téléchargement demandé, n'en range aucun (M3).
 */
async function publierLesTokens(operation: number, empreinte: string | null, telechargement: boolean): Promise<void> {
  if (operationEnCours !== null) {
    postStatus('error', OPERATION_DEJA_EN_COURS, { operation });
    return;
  }
  // Gardé avant toute attente : une bascule de mode vide `lectureDuModeTokens`, la publication range quand même.
  const lu = lectureDuModeTokens;
  if (!lu) {
    postStatus('error', TOKENS_NON_LUS, { operation });
    return;
  }
  if (lu.choix.nonLu && !telechargement) {
    postStatus('error', CHOIX_NON_LU, { destination: lu.destination, operation });
    return;
  }
  operationEnCours = 'tokens';
  publicationEnCours = true;
  const provenance: Provenance = { destination: lu.destination, operation };
  let termes: TermesDeForge | null = null;
  let verifie: string | null = null;
  try {
    const instantane = await parLaFile(lireInstantane);
    if (!instantane.tokens) {
      suivreLaDestination(instantane);
      postStatus('error', TOKENS_DESACTIVES, { destination: instantane.destination, operation }, { objets: [] });
      return;
    }
    if (instantane.destination !== lu.destination) {
      suivreLaDestination(instantane);
      postStatus(
        'error',
        refusDeDestinationChangee(changementDeDestination(lu.destination, instantane), { depuis: 'l’affichage', geste: 'Le plugin charge le choix du nouveau dépôt. Vérifiez les cases dans le plugin avant de publier.' }),
        { destination: instantane.destination, operation },
      );
      // Le choix du nouveau dépôt se charge.
      await lireLeModeTokens();
      return;
    }
    const { validation } = instantane;
    const config = telechargement || !validation.valid ? null : validation.config;
    const affiche = lu.depot;
    if (config && affiche.etat !== 'lu') {
      postStatus('error', DEPOT_NON_LU, provenance);
      return;
    }
    const resultat = await lireEtVerifierLesTokens(lu, empreinte, telechargement ? 'telecharger' : 'publier', operation);
    // Une relecture des variables a changé de génération : sans statut terminal, l'interface resterait occupée.
    if (!resultat) {
      postStatus('error', TEXTES.publication.raisons.lectureRelue, provenance);
      return;
    }
    const { verdict: controle, choix } = resultat;
    if (!controle.ok) {
      for (const point of controle.points) versUi(diagnosticDuPoint(point, provenance));
      postStatus('error', controle.refus, provenance);
      return;
    }
    verifie = controle.contenu;
    if (!config || affiche.etat !== 'lu') {
      postDownload('tokens.json', controle.contenu, provenance);
      if (!telechargement) {
        // Le téléchargement voulu (export local) range son aplati ; celui d'une configuration invalide est un secours (M3).
        if (instantane.exportLocal) await rangerLEnvoi(lu, choix, controle.contenu, new Date().toISOString());
        versUi({ type: 'log', text: TEXTES_DE_REPLI[repliDe(instantane)].journal, ...provenance });
      }
      postStatus('success', `${SUCCES_DES_TOKENS}. Téléchargement terminé.`, provenance);
      figma.notify(`${SUCCES_DES_TOKENS}. Téléchargement terminé.`);
      return;
    }
    const forge = forgeDe(config);
    termes = forge.termes;
    const textes = textesDePublication(termes);
    postStatus('loading', textes.enCours, provenance);
    versUi({ type: 'phase', texte: TEXTES.tokens.lectureDepot(nomDuDepot(config.projet)), ...provenance });
    // Un réglage qui ne se relit pas retirerait en silence les fichiers de code que l'écran a montrés : la publication le refuse.
    const reglagePlugin = await reglageDesSortiesDuDepot(config, { aPublier: true }).catch(() => null);
    if (!reglagePlugin) {
      postStatus('error', DEPOT_NON_LU, provenance);
      return;
    }
    const relu = await lireLeDepot(forge, ARTEFACT_DES_TOKENS, { reglagePlugin });
    if (relu.etat !== 'lu') throw new ErreurDeForge(relu.etat === 'non-lu' ? relu.raison : DEPOT_NON_LU);
    const changement = changementDuDepot(affiche, relu);
    if (changement) {
      // Les changements se recalculent sur la lecture neuve : le designer les voit avant de republier.
      if (lectureDuModeTokens === lu) {
        lu.depot = relu;
        lu.atelier = undefined;
        lu.generation = ++generationDuModeTokens;
        versUi({ type: 'lecture-tokens', ...lecturePourLEcran(lu) });
      }
      postStatus('error', REFUS_DU_DEPOT[changement], provenance);
      return;
    }
    // Le dernier envoi rangé dit quels `.json` la dernière publication a sortis ; la lecture de l'affichage a pu le laisser derrière elle.
    const dernier = await parLaFile(() => lireLeDernierEnvoi(lu.choix.cle)).catch(() => null);
    const publication = await publishArtifact(
      forge,
      { kind: 'tokens', filename: 'tokens.json', content: controle.contenu, warnings: controle.warnings },
      new Date(),
      (texte) => { versUi({ type: 'phase', texte, ...provenance }); },
      { depot: relu, sortis: dernier?.sortis },
    );
    // Sans sortie réglée, la mémoire des fichiers sortis reste celle de la dernière publication qui en avait.
    const sortis = publication.sortis ?? dernier?.sortis;
    if (publication.status === 'unchanged') {
      if (publication.pullRequestUrl) {
        versUi({ type: 'demande', url: publication.pullRequestUrl, libelle: textes.lienVers(publication.path), ...provenance });
      }
      postStatus('success', `Aucun changement pour ${publication.path} (${publication.ou}).`, provenance);
      figma.notify(textes.aucunChangement);
      await rangerLEnvoi(lu, choix, controle.contenu, publication.creeeLe, sortis);
      return;
    }
    versUi({ type: 'demande', url: publication.pullRequestUrl, libelle: textes.lienVers(publication.path), ...provenance });
    openExternal(publication.pullRequestUrl);
    postStatus('success', textes.creee(SUCCES_DES_TOKENS), provenance);
    figma.notify(textes.creee(SUCCES_DES_TOKENS));
    await rangerLEnvoi(lu, choix, controle.contenu, publication.creeeLe, sortis);
    if (destinationAnnoncee === lu.destination) void refreshConfiguration().catch(notifierEchec);
  } catch (error) {
    verifie ??= await contenuDeSecours(lu, empreinte, operation);
    await signalerEchecDePublication(error, termes, { filename: 'tokens.json', content: verifie, destination: lu.destination }, provenance);
  } finally {
    operationEnCours = null;
    publicationEnCours = false;
    // La bascule vers le mode Composant a laissé la lecture à la publication : elle la rend avec l'opération.
    if (mode !== 'tokens' && lectureDuModeTokens === lu) {
      generationDuModeTokens += 1;
      lectureDuModeTokens = null;
    }
    void analyserLaSelectionEnAttente().catch(signalerEchec);
  }
}

/**
 * Les clés publiques que le composant sélectionné déclare lui-même. Ce qu'une
 * pièce interne lui prête s'y ajoute plus tard, à l'appel.
 *
 * Elles se lisent sur la même source et par la même fonction que la surface
 * publiée : un axe que la couche sémantique renomme porte donc ici la clé
 * publiée, et non son nom Figma.
 *
 * Figma refuse `componentPropertyDefinitions` sur un variant et renvoie à son
 * component set. Un relevé qui lève ne restreint rien, et le template pose
 * alors ce que le contrat porte.
 */
function clesDeclareesPar(
  composant: ComponentNode | ComponentSetNode,
): ReadonlySet<string> | null {
  const porteur = composant.type === 'COMPONENT' ? componentOwner(composant) : composant;
  if (!porteur) return null;
  try {
    const { props } = extractContractPropertyModel(porteur.componentPropertyDefinitions, []);
    return new Set(Object.keys(props));
  } catch {
    return null;
  }
}

/**
 * Le seul geste du plugin qui écrive dans le document.
 *
 * Il ne lit aucun dépôt et ne publie rien : le contrat sert de modèle, jamais
 * d'artefact. Ses messages ne portent donc pas de destination, et l'interface
 * les accepte sans elle.
 *
 * L'annulation ne l'atteint pas. Elle a été écrite pour une analyse, qu'un
 * changement de sélection rend caduque ; ici, elle laisserait un conteneur à
 * moitié posé sur un geste que le designer n'a pas demandé. Le retour arrière
 * de la création, c'est Ctrl+Z, qui la défait d'un coup.
 *
 * Le geste pose le bloc du composant, puis celui de chaque composant interne qui
 * laisse un choix et n'a pas encore son bloc, chacun sur la page de son maître :
 * `piecesAPoser` les désigne, et le template les écrit en une seule fois.
 */
async function creerRegles(operation: number): Promise<void> {
  if (operationEnCours !== null) {
    postStatus('error', OPERATION_DEJA_EN_COURS, { operation });
    return;
  }
  operationEnCours = 'regles';
  const provenance = { operation };
  const annoncer: Annonce = (etape) => versUi({ type: 'phase', texte: etape, ...provenance });
  try {
    postStatus('loading', 'Création des règles d’usage…', provenance);
    // La carte offre la création pour son sujet : le jeu, même quand le designer a sélectionné une de ses variantes ou un de ses layers.
    // Une pièce interne sélectionnée garde la carte de son hôte affichée : la création vise cet hôte.
    const selectionne = sujetDeSelection();
    const pieceDeLaCarte = selectionne !== null && sujetAffiche !== null && estUnePieceInterne(selectionne.name);
    const composant = (pieceDeLaCarte ? null : selectionne) ?? sujetAffiche?.composant ?? getSelectedComponent();
    const page = (sujetAffiche?.composant.id === composant.id ? sujetAffiche.page : null) ?? figma.currentPage;
    sujetAffiche ??= { composant, page };
    annoncer('Lecture de la page…');
    const lues = await extractRules(composant, page);
    // Un conteneur créé pour l'un de deux homonymes ne serait lu par aucun.
    if (lues.homonymes?.length) {
      postStatus('error', nomDejaPris(lues.homonymes), provenance);
      return;
    }
    const releve = await avecLaSourceDuDocument(lues.releve);
    const { sources, refus } = await resoudreLesSources(releve);
    if (!sources) {
      postStatus('error', refus ?? ECHEC_GENERIQUE, provenance);
      return;
    }

    annoncer(TEXTES.composant.analyse);
    // Le contrat que le développeur recevra est ce que les règles documentent :
    // le modèle se lit dessus, jamais sur les propriétés Figma brutes, qui
    // ignorent la couche sémantique.
    const analyse = await analyserLeComposant(annoncer, { composant, page });
    // Sans jeton, l'analyse ne s'annule pas.
    if (analyse.etat === 'annulee') throw new Error(ECHEC_GENERIQUE);
    const contrat = JSON.parse(analyse.export.content) as ContratLu;
    const clesDuParent = clesDeclareesPar(composant);
    // Ce que le contrat publie sans que le parent le déclare vient d'un
    // composant imbriqué. La place de ce composant dit s'il revient au parent :
    // sa propre architecture lui prête ses propriétés pour de bon, un composant
    // publié reprendra les siennes dès qu'il aura ses règles.
    const { imbriques } = analyse.export;
    const surface = surfaceDesReglesDuParent(clesDuParent, imbriques.auParent, analyse.interne.taillesDIconesExposees);
    const propre = surface ? restreindreAuParent(contrat, surface) : contrat;
    const seulementInternes = releve.conteneurDuComposant;
    const cibles: CibleDeCreation[] = seulementInternes ? [] : [{ composant, modele: modeleDeRegles(composant.name, propre), sources }];
    for (const piece of piecesAPoser(analyse.interne)) {
      const sourcesDeLaCible = sourcesDeLaPiece(sources, piece.releve);
      if (sourcesDeLaCible) cibles.push({ composant: piece.composant, modele: piece.modele, sources: sourcesDeLaCible });
    }

    if (cibles.length === 0) {
      postStatus('info', REGLES_DEJA_POSEES, provenance);
      return;
    }
    // L'analyse et la lecture des pages durent : un composant a pu recevoir son bloc, changer de nom ou disparaître pendant ce temps.
    for (const cible of cibles) {
      const nom = cible.composant.name;
      cible.valider = () => {
        const { composant: vise } = cible;
        const pageDuBloc = vise.removed ? null : pageDe(vise);
        if (vise.removed || vise.name !== nom || (pageDuBloc && conteneurSansAttendre(vise, pageDuBloc))) throw new Error(CIBLE_DES_REGLES_CHANGEE);
        // L'instance vierge reste sur la page lue au clic : un composant déplacé ailleurs ne la remplirait pas à côté de lui.
        const vierge = cible.sources.aRemplir;
        if (vierge && pageDuBloc && pageDe(vierge) !== pageDuBloc) throw new Error(CIBLE_DES_REGLES_CHANGEE);
        if (pageDuBloc) {
          const homonymes = homonymesSansAttendre(vise, pageDuBloc);
          if (homonymes.length > 0) throw new Error(nomDejaPris(homonymes));
        }
      };
    }
    const resultat = await creerLesReglesEnUnGeste(cibles, annoncer);
    // Le conteneur posé déclare le composant comme dépendance UCM. La page
    // gardée par l'index l'ignore encore, et `nodechange` arrive par lots : chaque
    // page qui a reçu un bloc s'oublie.
    const pagesTouchees = new Set<PageNode | null>([page, ...cibles.map((cible) => pageDe(cible.composant))]);
    for (const touchee of pagesTouchees) if (touchee) oublierLaPage(touchee);
    // Le contrat suivant ne dira plus la même chose : garder l'analyse d'avant
    // ferait publier un contrat sans les règles qu'on vient de poser.
    analysesGardees.delete('component');
    analyseDuSujet = null;
    if (figma.currentPage !== page) await figma.setCurrentPageAsync(page);
    page.selection = [composant];
    // Le cadrage ne montre que des nodes de la page courante : les blocs des
    // composants internes posés sur d'autres pages n'y entrent pas.
    figma.viewport.scrollAndZoomIntoView([
      composant,
      ...resultat.conteneurs.filter((_, rang) => (!seulementInternes && rang === 0) || pageDe(cibles[rang].composant) === page),
    ]);
    const internes = cibles.length - (seulementInternes ? 0 : 1);
    postStatus(
      'success',
      seulementInternes
        ? `${resultat.regles} règle${resultat.regles > 1 ? 's' : ''} posée${resultat.regles > 1 ? 's' : ''} pour ${internes} composant${internes > 1 ? 's' : ''} interne${internes > 1 ? 's' : ''}. Rédigez-${resultat.regles > 1 ? 'les' : 'la'} dans Figma, puis relancez l’analyse.`
        : internes === 0
        ? `${resultat.regles} règle${resultat.regles > 1 ? 's' : ''} posée${resultat.regles > 1 ? 's' : ''}. Rédigez-${resultat.regles > 1 ? 'les' : 'la'} dans Figma, puis relancez l’analyse.`
        : `${resultat.regles} règle${resultat.regles > 1 ? 's' : ''} posée${resultat.regles > 1 ? 's' : ''}, dont celles de ${internes} composant${internes > 1 ? 's' : ''} interne${internes > 1 ? 's' : ''}. `
          + 'Rédigez-les dans Figma, puis relancez l’analyse.',
      provenance,
    );
  } catch (erreur) {
    const message = erreur instanceof Error ? erreur.message : ECHEC_GENERIQUE;
    postStatus('error', message, provenance);
    figma.notify(message, { error: true });
  } finally {
    operationEnCours = null;
    // Le bouton disparaît une fois le conteneur posé : le relevé le dit.
    await reportSelectionState();
    // La sélection retenue pendant la création, déjà prête, n'a plus de délai pour la lancer.
    void analyserLaSelectionEnAttente().catch(signalerEchec);
  }
}

/**
 * Montre les calques dont un avertissement parle : sélection, puis cadrage.
 *
 * **Rien n'est écrit dans le document.** Une sélection et un cadrage sont un
 * état de l'éditeur, et les actions d'un plugin ne rejoignent l'historique
 * d'annulation que si `commitUndo()` est appelé : ce que ce plugin ne fait
 * jamais. La décision et ses sources sont dans `SPEC.md`.
 *
 * **Un node introuvable est ignoré, sans un mot.** Le designer a pu supprimer
 * un calque entre l'export et le clic, et le message d'origine est toujours là,
 * avec le nom du calque. Les calques retrouvés sont sélectionnés.
 *
 * **La page doit être la bonne avant de sélectionner.** Un node vit sur une
 * page, et `currentPage.selection` n'accepte que des nodes de la page courante :
 * sélectionner sans basculer lèverait, sur un composant exporté depuis une
 * autre page, le cas normal quand le designer a navigué depuis. Les calques
 * d'un point appartiennent au composant exporté, donc à sa page : la page est
 * celle du premier calque retrouvé, et un calque d'une autre page est écarté.
 */
async function montrerLesCalques(nodeIds: readonly string[]): Promise<void> {
  const lus = await Promise.all(
    nodeIds.map((nodeId) => figma.getNodeByIdAsync(nodeId).catch(() => null)),
  );
  const retrouves = lus.filter((node): node is BaseNode => node !== null && !node.removed);
  const page = retrouves.length > 0 ? pageDe(retrouves[0]) : null;
  if (!page) return;
  if (page !== figma.currentPage) await figma.setCurrentPageAsync(page);

  const cibles = retrouves.filter((node) => pageDe(node) === page) as SceneNode[];
  figma.currentPage.selection = cibles;
  figma.viewport.scrollAndZoomIntoView(cibles);
}

/** Routeur des demandes de l'UI vers le bon handler. */
async function traiterMessage(message: UiRequest): Promise<void> {
  if ('operation' in message) derniereOperation = Math.max(derniereOperation, message.operation);
  if (message.type === 'mode') {
    if (message.mode === 'tokens' || message.mode === 'composant') await changerMode(message.mode);
    return;
  }

  if (message.type === 'actualiser') {
    await lireLeModeTokens('actualiser');
    return;
  }

  if (message.type === 'ui-ready') {
    // L'iframe peut manquer le message envoyé au chargement du sandbox.
    versUi({ type: 'mode', mode });
    // Figma peut servir un bundle plus ancien que celui du disque. Sans version
    // affichée, un export « sans changement » est indiscernable d'un plugin
    // périmé : on annonce d'emblée le schéma que ce code produit.
    //
    // Elle ne passe par aucun message de compte rendu : celui-ci se vide à
    // chaque export, si bien que le garde-fou disparaîtrait au premier clic,
    // avant le cas qu'il existe pour couvrir. L'UI la pose en pied de page, où
    // elle reste.
    versUi({ type: 'schema-version', version: CONTRACT_VERSION });
    // L'UI est prête : sélection, champs sauvegardés, test de la forge automatique,
    // et le mode Tokens. Le réglage des tokens se lit avant tout : désactivé,
    // les collections du fichier ne sont pas lues.
    // Le parcours des sources part avant toute lecture qui peut lever, et n'est
    // pas attendu : la carte s'affiche sur le relevé de la page active, et se
    // corrige quand le parcours finit. Lancé plus bas, une lecture de réglages
    // en échec laisserait la carte chercher jusqu'à la fermeture du plugin.
    demarrage.noter('interface');
    if (mode === 'tokens') demarrage.attendre('depot');
    const ouverture = lecturesDOuverture;
    lecturesDOuverture = null;
    const libererLeParcours = mode === 'tokens' ? retenirLeParcours() : () => undefined;
    void lancerLeParcours()
      .then(() => reportSelectionState())
      .catch(signalerEchec);
    let lectures: Promise<unknown>[];
    try {
      const gestionDesTokens = await (ouverture?.gestion ?? parLaFile(lireGestionDesTokens));
      const demandes = await ouverture?.demandes ?? null;
      if (!gestionDesTokens) await changerMode('composant');
      lectures = [
        gestionDesTokens && mode === 'tokens'
          // `refreshConfiguration` dit déjà cette panne par `depots-illisibles` : aucun statut générique ne la recouvre.
          ? lireLeModeTokens('ouverture', demandes).catch((erreur: unknown) => {
            if (!(erreur instanceof DepotsIllisibles)) throw erreur;
            lectureDOuvertureEmpechee = true;
          })
          : Promise.resolve(),
        reportSelectionState(),
        refreshConfiguration(),
      ];
    } finally { libererLeParcours(); }
    await Promise.all(lectures);
    return;
  }

  if (message.type === 'premiere-vue') {
    demarrage.noter(PREMIERE_VUE);
    return;
  }

  if (message.type === 'gerer-tokens') {
    generationDeConnexion += 1;
    try {
      await parLaFile(() => ecrireGestionDesTokens(message.valeur));
    } catch (erreur) {
      // L'interrupteur revient à l'état conservé.
      void refreshConfiguration().catch(() => undefined);
      throw erreur;
    }
    if (!message.valeur) await changerMode('composant');
    // La destination change : `annoncerReglages` annule une analyse en cours.
    await refreshConfiguration();
    return;
  }

  if (message.type === 'export-local') {
    // Un test lancé avant la bascule ne rétablit pas l'état connecté.
    generationDeConnexion += 1;
    try {
      await parLaFile(() => ecrireExportLocal(message.valeur));
    } catch (erreur) {
      // L'interrupteur revient à l'état conservé.
      void refreshConfiguration().catch(() => undefined);
      throw erreur;
    }
    // La destination change : une analyse en cours est annulée. Désactivé,
    // l'export local rend la destination au dernier dépôt actif, qui se teste.
    await refreshConfiguration();
    return;
  }

  if (message.type === 'enregistrer-depot') {
    const { requete, carte, id, settings } = message;
    if (id !== null) perimerLeTestDe(id);
    // Modifier le dépôt actif périme son test en cours ; enregistrer un autre
    // dépôt ne touche pas à la pastille.
    const actifModifie = id !== null && id === actifAnnonce;
    if (actifModifie) generationDeConnexion += 1;
    let enregistrement;
    try {
      enregistrement = await parLaFile(() => enregistrerDepot(settings, id));
    } catch {
      versUi({
        type: 'depot-enregistre', requete, carte, id,
        erreurs: { general: 'Le dépôt n’a pas été enregistré : le stockage du plugin a refusé l’écriture. Réessayez.' },
      });
      if (actifModifie) void refreshConfiguration({ reglages: false }).catch(() => undefined);
      return;
    }
    const { validation } = enregistrement;
    versUi({ type: 'depot-enregistre', requete, carte, id: enregistrement.id, erreurs: validation.errors });
    if (!validation.valid || !enregistrement.id) {
      if (actifModifie) await refreshConfiguration({ reglages: false });
      return;
    }
    // La liste change dans tous les cas. Actif, le dépôt enregistré se teste par
    // la pastille ; inactif ou en export local, pour sa seule carte, et la
    // pastille ne bouge pas.
    const instantane = await parLaFile(lireInstantane);
    if (instantane.actif === enregistrement.id && !instantane.exportLocal) {
      await refreshConfiguration();
      return;
    }
    if (instantane.destination === destinationAnnoncee) annoncerReglages(instantane);
    else suivreLaDestination(instantane);
    await testerDepot(enregistrement.id);
    return;
  }

  if (message.type === 'activer-depot') {
    generationDeConnexion += 1;
    try {
      await parLaFile(() => activerDepot(message.id));
    } finally {
      // La destination change : `annoncerReglages` annule une analyse en cours,
      // et une publication garde la destination lue à son départ. Le
      // rafraîchissement a lieu même sur un rejet : ces deux écritures ne sont
      // pas atomiques, et l'interface doit montrer ce que le stockage porte.
      await refreshConfiguration();
    }
    return;
  }

  if (message.type === 'open-external') {
    openExternal(message.url);
    return;
  }

  if (message.type === 'resize') {
    // L'UI envoie ce que le pointeur dit, sans rien borner : `tailleValide` est
    // la seule autorité sur ce qu'est une taille acceptable, et l'appliquer
    // comme la ranger passent par elle. Une borne recopiée dans l'UI serait la
    // seconde autorité au désaccord muet que ce dépôt referme partout ailleurs.
    await fenetre.demander(message);
    return;
  }

  if (message.type === 'montrer-les-calques') {
    await montrerLesCalques(message.nodeIds);
    return;
  }

  if (message.type === 'supprimer-depot') {
    perimerLeTestDe(message.id);
    generationDeConnexion += 1;
    try {
      await parLaFile(() => supprimerDepot(message.id));
    } finally {
      // L'entrée active retirée, aucun dépôt n'est actif : la destination
      // change, et la pastille le dit du même geste. Le rafraîchissement a lieu
      // même sur un rejet, puisque le retrait de l'entrée et celui du dépôt
      // actif sont deux écritures.
      await refreshConfiguration();
    }
    return;
  }

  if (message.type === 'reinitialiser-depots') {
    generationDeConnexion += 1;
    await parLaFile(reinitialiserDepots);
    // La liste redevient lisible : `settings` repart, et l'interface retrouve
    // l'onglet Dépôts et son bouton d'ajout.
    await refreshConfiguration();
    return;
  }

  if (message.type === 'regard') {
    await relireLesParties(true);
    return;
  }

  if (message.type === 'choix') {
    await changerLeChoix(message.choix);
    return;
  }

  if (message.type === 'regler-sorties') {
    await reglerLesSorties(message.reglage);
    return;
  }

  if (message.type === 'calcul-tokens-repli') {
    calculerDansLeSandbox(message.requete);
    return;
  }

  if (message.type === 'tokens-verifies') {
    const attente = verificationDesTokens;
    if (!attente || message.operation !== attente.operation || message.generation !== attente.generation
      || lectureDuModeTokens !== attente.lu || message.generation !== generationDuModeTokens) return;
    verificationDesTokens = null;
    attente.resoudre(message);
    return;
  }

  if (message.type === 'publier') {
    if (message.genre === 'tokens') await publierLesTokens(message.operation, message.empreinte, false);
    else await publier(message.operation, message.composantId);
    return;
  }

  if (message.type === 'telecharger-tokens') {
    await publierLesTokens(message.operation, message.empreinte, true);
    return;
  }

  if (message.type === 'creer-regles') {
    await creerRegles(message.operation);
    return;
  }

  if (message.type === 'analyser-composant') {
    const sujet = message.composantId
      ? sujetAffiche?.composant.id === message.composantId ? sujetAffiche : null
      : sujetAffiche ?? (() => {
        const composant = sujetDeSelection();
        return composant ? { composant, page: figma.currentPage } : null;
      })();
    if (sujet) await analyserComposant(sujet, message.operation);
    else postStatus('error', COMPOSANT_PLUS_SELECTIONNE, { operation: message.operation });
    return;
  }
}

/**
 * Les lectures lancées au chargement du code, que `ui-ready` prend une seule fois : la gestion des tokens, puis, en mode Tokens, le dépôt
 * et les listes locales. L'interface se monte pendant qu'elles s'exécutent. Rien ne part vers elle avant qu'elle soit prête.
 */
let lecturesDOuverture: { gestion: Promise<boolean>; demandes: Promise<DemandesDOuverture | null> } | null = (() => {
  const gestion = parLaFile(lireGestionDesTokens);
  // `ui-ready` attend `gestion` et reçoit son refus ; ici, il dit seulement que rien n'est demandé d'avance.
  const demandes = gestion.then((gere) => (gere && mode === 'tokens' ? { depot: demanderLeDepot(), locales: demanderLesLocales() } : null), () => null);
  void demandes.then((lancees) => lancees?.depot.catch(() => undefined));
  return { gestion, demandes };
})();

figma.ui.onmessage = async (message: UiRequest) => {
  if (!message || typeof message.type !== 'string') return;
  try {
    await traiterMessage(message);
  } catch {
    signalerEchec();
  }
};
