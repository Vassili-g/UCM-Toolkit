/**
 * L'application : l'état, les gestes du designer et le rendu des zones. Les
 * zones reçoivent l'application entière ; elles lisent l'état et appellent un
 * geste, sans modifier l'état elles-mêmes.
 */
import { clesDesAncetres, clesDuChemin, segmentsDeGroupe, type NoeudDeGroupe } from '../groupes';
import { identifiantDe } from '../indexation';
import { TAILLE_COMPOSANT_PANNEAU_OUVERT, TAILLE_ETROITE, type Disposition } from '../fenetre';
import type { Preferences } from '../preferences';
import { contexteDeColonne, type Resultat } from '../resolution';
import type { VariableRelevee } from '../modele';
import type { IntentionDAnalyse } from '../messages/analyse';
import type { Constat } from '../messages/commun';
import type { MessageDeRapport } from '../messages/rapport';
import { analyseApplicable, selectionPermise, calculEnCours, noterLEnvoi, noterLaDemandeDAnalyse, demandeDAnalyseEnCours, selectionSurLAnalyse } from './composant/analyse';
import { FILTRES_PAR_DEFAUT, passeLesFiltres, type Etat, type Filtres, type Position } from './etat';
import { PREFIXE_TERME, retenirLesFormes } from './recherche/requete';
import { versSandbox } from './pont';
import type { Designation } from './tokens/designation';
import { nommerAvecLeTotal } from './tokens/lienVersLeTableau';
import { TEXTES } from './textes';
import { designationAJour, lieuDeDesignation } from './vueDuConstat';

/** Les zones de l'écran, rendues séparément. */
export type Zone = 'barre' | 'arbre' | 'table' | 'fiche' | 'vue' | 'pied';

export interface Composant {
  readonly element: HTMLElement;
  mettreAJour(): void;
}

/** Ce que la table sait d'un renommage coché : le nom entier après l'application, et la carte de Corrections qui propose chaque segment changé. */
export interface RenommageAffiche {
  readonly nouveau: string;
  /** Le rang d'un segment changé vers la clé de la carte qui le propose. */
  readonly cartes: ReadonlyMap<number, string>;
}

/** Les renommages cochés dans Corrections, que la table montre dans le nom de chaque variable. */
export interface RenommagesCoches {
  de(variable: string): RenommageAffiche | undefined;
  /** Le segment dont la carte vient d'être ouverte, `null` quand aucune carte n'est ciblée. */
  cible(): { readonly variable: string; readonly rang: number } | null;
  /** Ouvre la carte de Corrections qui propose ce segment. */
  ouvrir(variable: string, rang: number): void;
}

export interface Application {
  readonly etat: Etat;
  /** Branché par l'entrée une fois Nomenclature montée ; vide avant. */
  renommages: RenommagesCoches;
  /** Vrai quand le texte du champ de recherche vient d'un lien de l'écran et non de la frappe du designer : le champ prend alors la bordure bleue. */
  rechercheParLien: boolean;
  /** Rend les zones demandées, toutes par défaut. */
  rendre(zones?: readonly Zone[]): void;
  /** Le résultat d'une variable dans le contexte actif, ou dans celui d'une colonne de mode. */
  resultat(variable: string, mode?: string | null): Resultat;
  /** Le résultat d'une variable dans le contexte B. */
  nouvelleDemande(): number;
  /** Ouvre la fiche de la variable. */
  inspecter(variable: string): void;
  /** Ferme la fiche ; la ligne choisie du tableau perd son fond. */
  fermerLaFiche(): void;
  /** Montre la variable, désignée par son identifiant ou sa clé Figma, dans le tableau ; les filtres qui la masquent reviennent à leur défaut. */
  suivre(variable: string): void;
  /**
   * Montre dans le tableau ce que désigne la carte d'un constat ; rappeler la même carte ferme la vue. La désignation se relit dans le relevé
   * courant ; quand plus rien n'en reste, la vue ouverte se ferme et l'annonce le dit. `total` : voir `nommerAvecLeTotal`.
   */
  voir(carte: string, designation: Designation, total?: number): void;
  /** Remplace la désignation de la vue ouverte sur cette carte et rend le tableau, sans annonce ; sans effet sur une autre carte. */
  completerLaVue(carte: string, designation: Designation): void;
  /** Rend le lieu, la recherche et les filtres d'avant la vue ; la fiche reste telle quelle. */
  fermerLaVue(): void;
  ouvrirGroupe(collection: string, segments: readonly string[]): void;
  basculerRepli(cle: string): void;
  /** Replie toutes les sections de l'arbre, sauf celle qui est choisie et ses parents. */
  replierLesAutres(): void;
  /** Choisit le mode que la table lit pour une famille de collections. */
  choisirMode(famille: string, mode: string): void;
  /** Retire le filtre que la collection choisie pose sur la barre latérale. */
  enleverLeFiltre(): void;
  /** Ouvre la Configuration, ou la ferme quand elle est ouverte ; le mode et la fenêtre ne changent pas. */
  ouvrirLaConfiguration(): void;
  /** Vrai tant que la Configuration est ouverte. */
  configurationOuverte(): boolean;
  /** Ouvre la Configuration, ou la laisse ouverte, sur la section des collections des tokens de composant (structure libre). */
  ouvrirLesCollectionsDesTokens(): void;
  /** Pose la recherche que le designer tape dans le champ de l'arbre. */
  rechercher(texte: string): void;
  /** Écrit une recherche dans le champ de l'arbre, comme si le designer l'avait tapée, et ferme la fiche. */
  rechercherParLien(texte: string): void;
  /** Filtre le tableau sur un terme et sur les formes que sa fiche énumère. */
  rechercherLeTerme(mot: string, formes: readonly string[]): void;
  filtrer(filtres: Partial<Filtres>): void;
  /** Passe de l'explorateur de tokens à la vue composant, ou l'inverse. Le sandbox donne à la fenêtre la taille de la disposition. */
  changerDisposition(disposition: Disposition): void;
  /** Relit les variables du fichier, à l'ouverture comme au geste Actualiser. */
  actualiser(): void;
  /** Relit les variables que le plugin vient d'écrire, sans relancer les noms ni le suivi d'Actualiser ; rend le numéro de la demande. */
  relireApresUneEcriture(): number;
  /** Lance l'analyse du composant sélectionné ; `actualiser` dit au sandbox de ne reprendre aucun résultat précédent. */
  /** `hote` : l'hôte que le designer choisit pour juger une pièce interne posée par plusieurs composants. */
  analyser(intention?: IntentionDAnalyse, hote?: string): void;
  annulerAnalyse(): void;
  /** Écrit dans Figma les corrections cochées ; `liaisons` compte celles qui lient un layer, pour la ligne d'écriture en cours. Sans effet pendant une écriture ou sur une analyse périmée. */
  appliquer(ids: readonly string[], liaisons: number): void;
  /** Sélectionne ces layers dans Figma : seul geste du plugin qui change la sélection. `blocsDeRegles` mène aux blocs de ces composants. */
  selectionner(layers: readonly string[], blocsDeRegles?: readonly string[]): void;
  /** Range le choix de ne plus proposer la correction de ces constats : les constats restent, sans leur correction. */
  ignorerLaProposition(constats: readonly Constat[]): void;
  /** Répond à une question du moteur : `reponse` est la clé du candidat choisi, sinon son nom. Sans effet sur une analyse périmée. */
  repondre(question: string, reponse: string): void;
  /** Retire la réponse à une question : la correction qu'elle avait tirée quitte Corrections. */
  annulerLaReponse(question: string): void;
  /** Ce variant (son identifiant, celui des faits d'un constat C81) sert de modèle : le sandbox propose ses liaisons aux autres variants. Sans effet sur une analyse périmée. */
  servirDeModele(variant: string): void;
  /** Écarte ce constat de À faire dans Figma. Sans effet sur une analyse périmée ou sur une limite de lecture. */
  ignorer(constat: Constat, justification: string): void;
  /** Garde le constat tel quel : le sandbox le range dans la liste d'Ignorer, sans justification. Sans effet sur une analyse périmée ou un constat qui n'est pas `gardable`. */
  garder(constat: Constat): void;
  /** Rend ce constat à À faire dans Figma, qu'il soit ignoré ou gardé. */
  nePlusIgnorer(constat: Constat): void;
  /** Demande la description du composant analysé ; `auRetour` reçoit sa capture en JSON, ou `null` quand le sandbox n'a pu la lire. Une demande plus récente remplace celle-ci, dont la réponse est ignorée. Sans réponse au bout de `DELAI_DU_RAPPORT_DU_COMPOSANT_MS`, `auRetour` reçoit `null`. */
  preparerLeRapport(sujet: string, auRetour: (capture: string | null) => void): void;
  /** Demande les mesures du mode Tokens ; `auRetour` les reçoit en JSON, ou `null` quand le sandbox n'a pu les rendre. Même remplacement que `preparerLeRapport` ; sans réponse au bout de `DELAI_DU_RAPPORT_DE_TOKENS_MS`, `auRetour` reçoit `null`. */
  preparerLeRapportDeTokens(auRetour: (mesures: string | null) => void): void;
  /** La réponse du sandbox à `preparerLeRapport` ou à `preparerLeRapportDeTokens`. */
  recevoirLeRapport(message: MessageDeRapport): void;
  /** Ouvre ou ferme le panneau des constats ; la fenêtre prend la taille du mode sans le ranger. */
  basculerLePanneau(): void;
  /** Donne sa largeur à la vue Composant quand la frontière se tire ; la fenêtre ne change pas. */
  poserLaLargeurDeLaVue(largeur: number): void;
  annulerLecture(): void;
  /** Annonce un texte à la zone `aria-live` ; `zoneDeSecours` montre un texte à copier à la main. */
  annoncer(texte: string, zoneDeSecours?: string): void;
  /** Dit un texte aux seuls lecteurs d'écran, quand l'écran le montre déjà. */
  direAuLecteur(texte: string): void;
  rangerPreferences(preferences: Preferences): void;
  /** Fait défiler la table jusqu'à la variable. */
  montrerDansLaTable: (variable: string) => void;
}

export interface Branchements {
  readonly ouvrirLaConfiguration: () => void;
  /** Absents, la Configuration ne se ferme pas par le bouton de la barre et se lit fermée. */
  readonly fermerLaConfiguration?: () => void;
  readonly configurationOuverte?: () => boolean;
  /** Absent, le lien « Changer » de l'analyse ouvre seulement la Configuration. */
  readonly ouvrirLesCollectionsDesTokens?: () => void;
  readonly montrerDansLaTable: (variable: string) => void;
  /** Appelé après l'envoi de `lire-releve`, au geste Actualiser comme à l'ouverture : relance les noms et suit la fin de l'analyse. */
  readonly actualiser?: () => void;
  readonly rendre: (zones: readonly Zone[]) => void;
  readonly annoncer: (texte: string, zoneDeSecours?: string) => void;
  readonly direAuLecteur: (texte: string) => void;
  readonly disposer: (disposition: Disposition) => void;
}

/**
 * Le temps qu'une demande de rapport attend le sandbox avant de rendre `null` : un sandbox qui ne connaît pas la demande (code.js
 * plus ancien que ui.html) l'ignore sans répondre, et le lien resterait sur « Préparation du rapport… » sans fin. Le journal du mode
 * Tokens se rend en moins d'une milliseconde ; la capture d'un composant lit son arbre et peut durer plus longtemps.
 */
export const DELAI_DU_RAPPORT_DE_TOKENS_MS = 120_000;
export const DELAI_DU_RAPPORT_DU_COMPOSANT_MS = 120_000;

/** Les filtres courants, chacun de ceux qui masquent la variable revenu à son défaut. */
function filtresQuiMontrent(etat: Etat, variable: VariableRelevee): Filtres {
  const { filtres } = etat.position;
  const masque = (nom: keyof Filtres): boolean => !passeLesFiltres({ ...etat, position: { ...etat.position, filtres: { ...FILTRES_PAR_DEFAUT, [nom]: filtres[nom] } } }, variable);
  return {
    type: masque('type') ? FILTRES_PAR_DEFAUT.type : filtres.type,
    nature: masque('nature') ? FILTRES_PAR_DEFAUT.nature : filtres.nature,
    provenance: masque('provenance') ? FILTRES_PAR_DEFAUT.provenance : filtres.provenance,
  };
}

export function creerApplication(etat: Etat, branchements: () => Branchements): Application {
  let compteur = 0;
  type Rapport = 'composant' | 'tokens';
  const rapportsAttendus = new Map<Rapport, { readonly demande: number; readonly auRetour: (capture: string | null) => void; readonly minuterie: ReturnType<typeof setTimeout> }>();
  /**
   * Une demande remplace la précédente du même rapport, dont la minuterie s'arrête ; sans réponse au bout de `delai`, `auRetour` reçoit
   * `null`. Le rapport du composant et celui du mode Tokens s'attendent chacun de leur côté.
   */
  const attendreLeRapport = (rapport: Rapport, demande: number, delai: number, auRetour: (capture: string | null) => void): void => {
    clearTimeout(rapportsAttendus.get(rapport)?.minuterie);
    rapportsAttendus.set(rapport, { demande, auRetour, minuterie: setTimeout(() => app.recevoirLeRapport({ type: 'rapport-echoue', demande }), delai) });
  };
  const toutes: readonly Zone[] = ['barre', 'arbre', 'table', 'fiche', 'vue', 'pied'];

  /** `rechercheParLien` avant l'ouverture de la vue : sa fermeture rend la recherche telle que le champ la montrait. */
  let lienDAvant = false;
  const zonesDeLaVue: readonly Zone[] = ['arbre', 'table', 'fiche', 'vue'];
  /** Ferme la vue au profit d'un nouveau lieu : l'annonce qui la décrivait ne vaut plus. */
  const abandonnerLaVue = (): void => {
    if (!etat.vue) return;
    etat.vue = null;
    app.direAuLecteur('');
  };
  /** Ferme la vue avant une recherche : la collection et le dossier sous la recherche redeviennent ceux d'avant, les filtres courants restent. */
  const quitterLaVuePourChercher = (): Position => {
    const { vue, position } = etat;
    abandonnerLaVue();
    return vue ? { ...position, collection: vue.avant.collection, groupe: vue.avant.groupe } : position;
  };

  /** Envoie la lecture du relevé, la plus récente seule répondue, et rend son numéro. */
  const lireLeReleve = (): number => {
    const demande = app.nouvelleDemande();
    etat.lecture = { statut: 'en-cours', demande, phase: 'collections', fait: 0, total: 1 };
    versSandbox({ type: 'lire-releve', demande, ...(etat.releve === null ? { provisoire: true } : {}) });
    return demande;
  };

  const app: Application = {
    etat,
    renommages: { de: () => undefined, cible: () => null, ouvrir: () => {} },
    rechercheParLien: false,
    rendre(zones = toutes) {
      branchements().rendre(zones);
    },
    resultat(variable, mode = null) {
      const { resolveur, index, contexte } = etat;
      if (!resolveur || !index) throw new Error('aucun relevé');
      return resolveur.resoudre(variable, mode ? contexteDeColonne(index, contexte, mode) : contexte);
    },
    nouvelleDemande: () => {
      compteur += 1;
      return compteur;
    },
    inspecter(variable) {
      etat.position = { ...etat.position, inspectee: variable };
      app.rendre(['table', 'fiche', 'vue', 'barre']);
    },
    fermerLaFiche() {
      if (etat.position.inspectee === null) return;
      etat.position = { ...etat.position, inspectee: null };
      app.rendre(['table', 'fiche', 'vue', 'barre']);
    },
    suivre(cible) {
      const id = etat.index ? identifiantDe(etat.index, cible) : undefined;
      const variable = id === undefined ? undefined : etat.index!.variables.get(id);
      if (!variable) {
        abandonnerLaVue();
        etat.position = { ...etat.position, inspectee: cible };
        app.rendre();
        return;
      }
      for (const cle of clesDesAncetres(variable)) etat.replies.delete(cle);
      abandonnerLaVue();
      etat.position = { ...etat.position, collection: variable.collection, groupe: segmentsDeGroupe(variable.nom), recherche: '', filtres: filtresQuiMontrent(etat, variable), inspectee: variable.id };
      app.rendre();
      branchements().montrerDansLaTable(variable.id);
    },
    voir(carte, designee, total) {
      if (etat.vue?.carte === carte) {
        app.fermerLaVue();
        return;
      }
      const { index } = etat;
      if (!index) return;
      // Une carte garde la désignation de sa création : pendant une analyse, le relevé est plus récent qu'elle.
      const designation = designationAJour(designee, index);
      if (!designation) {
        app.fermerLaVue();
        app.direAuLecteur(TEXTES.vueFermeeParRelecture);
        return;
      }
      const { collection, groupe } = lieuDeDesignation(designation, index);
      if (!etat.vue) lienDAvant = app.rechercheParLien;
      etat.vue = { carte, designation, avant: etat.vue?.avant ?? etat.position };
      etat.position = { collection, groupe, recherche: '', filtres: FILTRES_PAR_DEFAUT, inspectee: null };
      app.rechercheParLien = false;
      for (const cle of clesDuChemin(collection, groupe)) etat.replies.delete(cle);
      app.rendre(zonesDeLaVue);
      // Le tableau défile de lui-même, sans prendre le focus : le bouton qui a ouvert la vue le garde.
      const { objet, aCreer } = nommerAvecLeTotal(designation, index, total);
      app.direAuLecteur(TEXTES.annonceDeVue(objet, aCreer));
    },
    completerLaVue(carte, designation) {
      const { vue, index } = etat;
      if (!vue || vue.carte !== carte || !index || JSON.stringify(vue.designation) === JSON.stringify(designation)) return;
      const enListe = lieuDeDesignation(vue.designation, index).liste;
      // La vue reste le même objet : le tableau ne défile qu'à l'ouverture d'une vue.
      Object.assign(vue, { designation });
      // Une désignation qui était déjà une liste le reste : seul le passage d'un dossier à un autre lieu déplace le tableau.
      if (!enListe) {
        const { collection, groupe } = lieuDeDesignation(designation, index);
        etat.position = { ...etat.position, collection, groupe };
        for (const cle of clesDuChemin(collection, groupe)) etat.replies.delete(cle);
      }
      app.rendre(['arbre', 'table', 'vue']);
    },
    fermerLaVue() {
      const { vue } = etat;
      if (!vue) return;
      etat.vue = null;
      etat.position = { ...vue.avant, inspectee: etat.position.inspectee };
      app.rechercheParLien = lienDAvant;
      app.rendre(zonesDeLaVue);
      app.direAuLecteur(TEXTES.tableauDAvant);
    },
    ouvrirGroupe(collection, segments) {
      abandonnerLaVue();
      etat.position = { ...etat.position, collection, groupe: [...segments], recherche: '' };
      etat.filtreDeLaBarre = true;
      app.rendre(['barre', 'arbre', 'table', 'vue', 'pied']);
    },
    replierLesAutres() {
      const { collection, groupe } = etat.position;
      const garde = (noeud: NoeudDeGroupe): boolean => noeud.collection === collection && noeud.segments.every((segment, rang) => segment === groupe[rang]);
      const replier = (noeud: NoeudDeGroupe): void => {
        if (noeud.enfants.length > 0 && !garde(noeud)) etat.replies.add(noeud.cle);
        for (const enfant of noeud.enfants) replier(enfant);
      };
      for (const arbre of etat.arbres) replier(arbre);
      app.rendre(['arbre']);
    },
    choisirMode(famille, mode) {
      etat.contexte = { ...etat.contexte, [famille]: mode };
      app.rendre(['table', 'fiche', 'vue']);
    },
    enleverLeFiltre() {
      etat.filtreDeLaBarre = false;
      app.rendre(['barre']);
    },
    ouvrirLaConfiguration() {
      const branchement = branchements();
      if (branchement.configurationOuverte?.()) branchement.fermerLaConfiguration?.();
      else branchement.ouvrirLaConfiguration();
    },
    configurationOuverte() {
      return branchements().configurationOuverte?.() ?? false;
    },
    ouvrirLesCollectionsDesTokens() {
      const branchement = branchements();
      if (branchement.ouvrirLesCollectionsDesTokens) branchement.ouvrirLesCollectionsDesTokens();
      else if (!branchement.configurationOuverte?.()) branchement.ouvrirLaConfiguration();
    },
    basculerRepli(cle) {
      if (etat.replies.has(cle)) etat.replies.delete(cle);
      else etat.replies.add(cle);
      app.rendre(['arbre']);
    },
    rechercher(texte) {
      app.rechercheParLien = false;
      etat.position = { ...quitterLaVuePourChercher(), recherche: texte };
      app.rendre(['arbre', 'table', 'vue', 'pied']);
    },
    rechercherParLien(texte) {
      app.rechercheParLien = true;
      etat.position = { ...quitterLaVuePourChercher(), recherche: texte, inspectee: null };
      app.rendre();
    },
    rechercherLeTerme(mot, formes) {
      retenirLesFormes(mot, formes);
      app.rechercherParLien(`${PREFIXE_TERME}${mot}`);
    },
    filtrer(filtres) {
      etat.position = { ...etat.position, filtres: { ...etat.position.filtres, ...filtres } };
      app.rendre(['table', 'vue']);
    },
    changerDisposition(disposition) {
      if (etat.disposition === disposition) return;
      versSandbox({ type: 'changer-disposition', disposition });
      branchements().disposer(disposition);
    },
    actualiser() {
      lireLeReleve();
      // L'analyse des noms part après la lecture des variables, qu'elle reprend pendant qu'elle lit (`sandbox/acquisition.ts`).
      branchements().actualiser?.();
      app.rendre(['barre', 'pied', 'table']);
    },
    relireApresUneEcriture() {
      const demande = lireLeReleve();
      app.rendre(['barre', 'pied']);
      return demande;
    },
    analyser(intention = 'analyser', hote) {
      if (demandeDAnalyseEnCours(etat) !== null) return;
      // La première analyse d'un composant ouvre le panneau des constats ; Actualiser et une nouvelle analyse du même composant le laissent tel quel.
      const premiere = etat.analyse === null || !selectionSurLAnalyse(etat.analyse, etat.composant.selection?.id ?? null);
      if (premiere && etat.disposition === 'etroite' && !etat.panneau.ouvert) app.basculerLePanneau();
      const demande = app.nouvelleDemande();
      const mesurer = (globalThis as typeof globalThis & { UCM_ARCHITECT_MESURER?: boolean }).UCM_ARCHITECT_MESURER === true;
      noterLaDemandeDAnalyse(etat, demande, mesurer);
      const capturer = (globalThis as typeof globalThis & { UCM_ARCHITECT_CAPTURER?: boolean }).UCM_ARCHITECT_CAPTURER === true;
      versSandbox({ type: 'analyser', demande, intention, ...(hote !== undefined ? { hote } : {}), ...(mesurer ? { mesurer: true } : {}), ...(capturer ? { capturer: true } : {}) });
      app.rendre(['vue', 'barre']);
    },
    annulerAnalyse() {
      const demande = demandeDAnalyseEnCours(etat);
      if (demande !== null) versSandbox({ type: 'annuler-analyse', demande });
      else if (etat.analyse && calculEnCours(etat.analyse)) versSandbox({ type: 'annuler-analyse', analyse: etat.analyse.identite });
    },
    appliquer(ids, liaisons) {
      const { analyse } = etat;
      if (!analyse || !analyseApplicable(analyse) || analyse.ecriture !== null || ids.length === 0) return;
      noterLEnvoi(etat, ids, liaisons);
      versSandbox({ type: 'appliquer-corrections', analyse: analyse.identite, ids });
      app.rendre(['barre', 'vue']);
    },
    selectionner(layers, blocsDeRegles = []) {
      const { analyse } = etat;
      if (selectionPermise(analyse) && layers.length + blocsDeRegles.length > 0) versSandbox({ type: 'selectionner', analyse: analyse!.identite, layers, ...(blocsDeRegles.length > 0 ? { blocsDeRegles } : {}) });
    },
    ignorerLaProposition(constats) {
      const { analyse } = etat;
      if (!analyse || !analyseApplicable(analyse)) return;
      for (const constat of constats) versSandbox({ type: 'ignorer', analyse: analyse.identite, constat: constat.id, portee: 'proposition' });
    },
    repondre(question, reponse) {
      const { analyse } = etat;
      if (analyse && analyseApplicable(analyse)) versSandbox({ type: 'repondre', analyse: analyse.identite, question, reponse });
    },
    annulerLaReponse(question) {
      const { analyse } = etat;
      if (analyse && analyseApplicable(analyse)) versSandbox({ type: 'annuler-reponse', analyse: analyse.identite, question });
    },
    servirDeModele(variant) {
      const { analyse } = etat;
      if (analyse && analyseApplicable(analyse)) versSandbox({ type: 'servir-de-modele', analyse: analyse.identite, variant });
    },
    ignorer(constat, justification) {
      const { analyse } = etat;
      if (!justification.trim()) return;
      if (analyse && analyseApplicable(analyse) && constat.limite !== true) versSandbox({ type: 'ignorer', analyse: analyse.identite, constat: constat.id, portee: 'constat', justification: justification.trim() });
    },
    garder(constat) {
      const { analyse } = etat;
      if (analyse && analyseApplicable(analyse) && constat.limite !== true && constat.gardable === true) versSandbox({ type: 'ignorer', analyse: analyse.identite, constat: constat.id, portee: 'garde' });
    },
    nePlusIgnorer(constat) {
      const { analyse } = etat;
      if (analyse && analyseApplicable(analyse)) versSandbox({ type: 'ne-plus-ignorer', analyse: analyse.identite, constat: constat.id });
    },
    preparerLeRapport(sujet, auRetour) {
      const demande = app.nouvelleDemande();
      attendreLeRapport('composant', demande, DELAI_DU_RAPPORT_DU_COMPOSANT_MS, auRetour);
      versSandbox({ type: 'preparer-le-rapport', demande, sujet });
    },
    preparerLeRapportDeTokens(auRetour) {
      const demande = app.nouvelleDemande();
      attendreLeRapport('tokens', demande, DELAI_DU_RAPPORT_DE_TOKENS_MS, auRetour);
      versSandbox({ type: 'preparer-le-rapport-de-tokens', demande });
    },
    recevoirLeRapport(message) {
      const attendu = [...rapportsAttendus].find(([, { demande }]) => demande === message.demande);
      if (!attendu) return;
      const [rapport, { auRetour, minuterie }] = attendu;
      clearTimeout(minuterie);
      rapportsAttendus.delete(rapport);
      auRetour(message.type === 'rapport-pret' ? message.capture : message.type === 'rapport-de-tokens-pret' ? message.mesures : null);
    },
    basculerLePanneau() {
      etat.panneau = { ...etat.panneau, ouvert: !etat.panneau.ouvert };
      // La library choisie dit si l'analyse peut partir : le panneau la demande à son ouverture.
      if (etat.panneau.ouvert) versSandbox({ type: 'lire-configuration' });
      const taille = etat.panneau.ouvert ? TAILLE_COMPOSANT_PANNEAU_OUVERT : TAILLE_ETROITE;
      versSandbox({ type: 'resize', largeur: taille.largeur, hauteur: taille.hauteur, fin: false });
      app.rendre(['barre', 'vue']);
    },
    poserLaLargeurDeLaVue(largeur) {
      etat.panneau = { ...etat.panneau, largeurDeLaVue: largeur };
      app.rendre(['vue']);
    },
    annulerLecture() {
      if (etat.lecture.statut !== 'en-cours') return;
      versSandbox({ type: 'annuler', demande: etat.lecture.demande });
    },
    annoncer(texte, zoneDeSecours) {
      branchements().annoncer(texte, zoneDeSecours);
    },
    direAuLecteur(texte) {
      branchements().direAuLecteur(texte);
    },
    rangerPreferences(preferences) {
      etat.preferences = preferences;
      versSandbox({ type: 'ranger-preferences', preferences });
    },
    montrerDansLaTable: (variable) => branchements().montrerDansLaTable(variable),
  };

  return app;
}
