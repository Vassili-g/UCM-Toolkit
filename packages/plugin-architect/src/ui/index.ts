/**
 * Point d'entrée de l'interface : la barre, puis l'un des deux modes, et la
 * réception des messages du sandbox. Une réponse dont la demande a été
 * remplacée est ignorée : elle ne remplace pas le sujet courant.
 *
 * La disposition large monte le mode Tokens : l'arbre, la table et le
 * panneau latéral, où l'écran de Nomenclature a pris la place de
 * l'inspecteur ; la fiche d'une variable s'ouvre en feuille sur ce panneau. La disposition étroite monte la vue composant. Le sandbox
 * annonce celle de l'ouverture, et la bascule de la barre passe de l'une à
 * l'autre.
 */
import { createResizeGrip } from 'ucm-plugin-socle/src/ui/ResizeGrip';
import logo from '../../../../docs/marque/logos/ucm-token-explorer.svg';

import type { Disposition } from '../fenetre';
import { identifiantDe, identifiantDuNom, nomEntier } from '../indexation';
import type { PluginMessage } from '../messages';
import type { MessageDePreparation } from '../messages/preparation';
import { estMessageDeNomenclature } from '../messages/nomenclature';
import { creerApplication, type Branchements, type Zone } from './application';
import { creerArbre } from './arbre';
import { creerBarre } from './barre';
import { acquitterLeRenduDeLAnalyse, noterLaDemandeDesLiaisons, preparationALier, recevoirUneAnalyse } from './composant/analyse';
import { creerCorpsDuComposant } from './composant/corps';
import { creerFiche } from './fiche';
import { monterPreparation } from './preparation';
import { monterCreation } from './preparation/creation';
import { accueilVisible, collectionDuFiltre, etatInitial, poserReleve, retirerLeReleveProvisoire } from './etat';
import { lieuxALire } from './lignesDuTableau';
import { monterNomenclature } from './nomenclature';
import { monterBibliotheque } from './bibliotheque';
import { creerOuverture } from './ouverture';
import { creerPied } from './pied';
import { heureLisible } from './textes/composant';
import { creerCalculateurDeNoms, estCalculDesNoms } from './nomenclature/calculDesNoms';
import { estReglesRecues } from './nomenclature/reglesRecues';
import { creerActualisation, etapeDeLaLecture, joindreLesReperes } from './tokens/actualisation';
import { monterStructure } from './structure';
import { estDansLaCollection } from './tokens/designationDesNoms';
import { creerLienVersLeTableau, type AccesAuTableau } from './tokens/lienVersLeTableau';
import { rampeDeLaPalette, type Noms } from './structure/lecture';
import { versSandbox } from './pont';
import { installerSurvol } from './survol';
import { creerTable } from './table';
import { TEXTES } from './textes';
import { creerVueComposant } from './vues/composant';
import { creerMentionDeStructure, estHorsUcm } from './vues/horsUcm';
import { estUneCapture, recevoirLaCapture } from './capture';
import { creerRegionParlee } from 'ucm-plugin-socle/src/ui/RegionParlee';

const etat = etatInitial();
let branchements: Branchements;
const app = creerApplication(etat, () => branchements);
const lienVersLeTableau = creerLienVersLeTableau(app);
/** Ce que les cartes de l'onglet Constats lisent pour montrer leurs variables dans le tableau. */
const tableau: AccesAuTableau = { lien: lienVersLeTableau, index: () => etat.index };

/** `index.html` déclare ce conteneur ; `tests/buildUi.test.ts` tient le gabarit. */
const racine = document.getElementById('app') as HTMLElement;
racine.className = 'application';

const ouverture = creerOuverture({ racine, logo, disposition: () => etat.disposition, envoyer: versSandbox });

const barre = creerBarre(app);
const arbre = creerArbre(app);
const table = creerTable(app);
const fiche = creerFiche(app);
const vueComposant = creerVueComposant(app);
const preparation = monterPreparation(etat);
const corpsComposant = creerCorpsDuComposant(app, vueComposant, preparation);
const panneau = document.createElement('div');
panneau.className = 'panneau';
panneau.append(table.element);

const accueil = document.createElement('div');
accueil.className = 'accueil';

const centre = document.createElement('main');
centre.className = 'centre';
centre.append(accueil, table.tete, panneau);

const pied = creerPied(app);

const annonce = document.createElement('div');
annonce.className = 'annonce';
annonce.setAttribute('role', 'status');
annonce.setAttribute('aria-live', 'polite');
const annonceTexte = document.createElement('span');
const secours = document.createElement('textarea');
secours.className = 'secours';
secours.readOnly = true;
secours.hidden = true;
secours.setAttribute('aria-label', TEXTES.copieRefusee);
annonce.append(annonceTexte, secours);

const ditAuLecteur = creerRegionParlee();

const lateral = document.createElement('aside');
lateral.className = 'panneau-lateral';
const hoteDeNomenclature = document.createElement('div');
const mentionDeStructure = creerMentionDeStructure(app);
lateral.append(mentionDeStructure.element, hoteDeNomenclature);
const nomenclature = monterNomenclature(hoteDeNomenclature, versSandbox, {
  appartient: (identite, collection) => estDansLaCollection(identite, collection, etat.index),
  enleverLeFiltre: () => app.enleverLeFiltre(),
  tableau,
  rechercherLeTerme: (mot, formes) => app.rechercherLeTerme(mot, formes),
  collerUnePreparation: () => {
    app.changerDisposition('etroite');
    // La zone de texte vit dans le panneau des constats, que le mode Composant garde fermé jusqu'à la première analyse.
    if (!etat.panneau.ouvert) app.basculerLePanneau();
    preparation.ouvrirPourColler();
  },
});
const creation = monterCreation({
  coquille: nomenclature.coquille,
  envoyer: versSandbox,
  nomDuFichier: () => etat.releve?.fichier ?? null,
  surCreation: nomenclature.noterLaCreation,
});

/** Le segment dont la carte vient d'être ouverte depuis la table ; il reste souligné tant que la carte est ciblée. */
let segmentCible: { readonly variable: string; readonly rang: number } | null = null;
nomenclature.renommages.abonner(() => app.rendre(['table']));
nomenclature.coquille.surChangement(() => {
  if (segmentCible === null || nomenclature.coquille.etat().carteDemandee !== null) return;
  segmentCible = null;
  app.rendre(['table']);
});

/** La mention disparaît dans la Configuration, qui porte la déclaration. */
function poserLaStructureDuFichier(): void {
  const enConfiguration = nomenclature.coquille.etat().ecran === 'configuration';
  mentionDeStructure.poser(etat.architecture, enConfiguration);
  nomenclature.coquille.poserArchitecture(etat.architecture);
}
nomenclature.coquille.surChangement(poserLaStructureDuFichier);
app.renommages = {
  // Un fichier hors UCM n'a aucun renommage : la table garde les noms d'aujourd'hui.
  de: (variable) => (estHorsUcm(etat.architecture) ? undefined : nomenclature.renommages.de(variable)),
  cible: () => segmentCible,
  ouvrir(variable, rang) {
    const carte = nomenclature.renommages.de(variable)?.cartes.get(rang);
    if (carte === undefined) return;
    segmentCible = { variable, rang };
    nomenclature.coquille.demanderUneCarte(carte);
    app.rendre(['table']);
  },
};

/** Ce que l'écran de structure sait du relevé : le nom entier d'une variable (collection, puis nom), par son identifiant ou sa clé, et l'inverse. */
const noms: Noms = {
  mode(collection, id) { return etat.index?.collections.get(collection)?.modes.find((mode) => mode.id === id)?.nom ?? null; },
  nom(cle) {
    const { index } = etat;
    const id = index ? identifiantDe(index, cle) : undefined;
    return index && id !== undefined ? nomEntier(index, index.variables.get(id)!) : null;
  },
  cle(nom) {
    return (etat.index ? identifiantDuNom(etat.index, nom) : undefined) ?? null;
  },
  rampe: (palette) => rampeDeLaPalette(etat.index, palette),
  modesDe(nom) {
    // Le nom d'une collection peut contenir « / » : la plus longue qui commence le nom entier est la sienne.
    const [collection] = [...(etat.index?.collections.values() ?? [])].filter((candidate) => nom.startsWith(`${candidate.nom}/`)).sort((a, b) => b.nom.length - a.nom.length);
    return collection ? collection.modes.length : null;
  },
};
/** L'actualisation du mode Tokens : le message de lecture dans l'onglet Constats, puis la durée de l'analyse à sa fin. */
const actualisation = creerActualisation({
  panneau: nomenclature.coquille.tokens,
  lecture: () => etat.lecture,
  relancerLesNoms: () => nomenclature.coquille.rafraichir(),
});
nomenclature.coquille.abonner((message) => {
  // Une analyse des noms que le designer ou l'ouverture vient de demander pendant l'actualisation compte comme celle qu'Actualiser relance.
  if (message.type === 'analyse-demandee') actualisation.attendreLesNoms();
  else if (message.type === 'bilan' || message.type === 'erreur') {
    // Les écouteurs passent après le rendu de l'écran : le repère vient avant la fin de l'actualisation qu'il peut déclencher.
    actualisation.noter('noms-rendus');
    actualisation.recevoir('noms');
  }
});
/** La lecture des variables qui suit une écriture ; si elle échoue ou s'annule, les constats se relisent quand même. */
let relectureApresEcriture: number | null = null;
const structure = monterStructure(nomenclature.coquille, {
  relireLesVariables: () => { relectureApresEcriture = app.relireApresUneEcriture(); },
  surLotDeVariables: nomenclature.noterLeLotDeVariables,
  envoyer: versSandbox, rangerLesRegles: (regles) => versSandbox({ type: 'ranger-regles-d-alias', regles }), noms, tableau, preparerLeRapport: (auRetour) => app.preparerLeRapportDeTokens((mesures) => auRetour(mesures === null ? null : joindreLesReperes(mesures, actualisation.reperes()))),
  horsUcm: () => estHorsUcm(etat.architecture),
  ouvrirLesRegles() {
    nomenclature.coquille.ouvrirLaConfiguration();
    nomenclature.montrerLaPageLibrary();
  },
  apresLaStructure: () => { actualisation.noter('structure-rendue'); actualisation.recevoir('structure'); },
});

/** Pose un nouveau relevé ; une vue de constat qu'il ferme s'annonce. */
function relire(releve: Parameters<typeof poserReleve>[1]): void {
  const ouverte = etat.vue !== null;
  poserReleve(etat, releve);
  // Le relevé vide d'un fichier qui tire ses variables d'une library précède celui de la library : aucune variable n'a quitté le fichier.
  if (ouverte && etat.vue === null && (releve.variables.length > 0 || !etat.bibliotheque)) app.direAuLecteur(TEXTES.vueFermeeParRelecture);
}

/** Le lieu dont la library importe les valeurs : le lieu ouvert, ou chaque dossier d'une liste de constats, tour à tour. */
let lieuSuivi: ReturnType<typeof lieuxALire>[number] = etat.position;

/** Un fichier sans variable locale montre la library dont il tire les siennes ; ses onglets de renommage se grisent, et l'alerte dit où les renommer. */
const bibliotheque = monterBibliotheque({
  envoyer: versSandbox,
  position: () => lieuSuivi,
  poser(releve, library) {
    etat.bibliotheque = library;
    relire(releve);
    const cle = library.cleDuFichierDesTokens;
    nomenclature.coquille.poserLaLibrary({ nom: library.nom, ouvrir: cle === null ? null : () => void window.open(`https://www.figma.com/design/${encodeURIComponent(cle)}`, '_blank', 'noopener') });
    app.rendre();
  },
});

/**
 * Les feuilles du socle couvrent la fenêtre. Ici elles ne couvrent que la barre latérale, où Nomenclature et la fiche d'une variable
 * les ouvrent : le tableau et l'arbre restent visibles. La feuille lit ces quatre marges (`fiche.css`) ; la place de la barre de
 * défilement reste libre, comme dans la maquette.
 */
function poserLaZoneDesFeuilles(): void {
  const style = document.documentElement.style;
  const marges = ['--lateral-haut', '--lateral-droite', '--lateral-bas', '--lateral-gauche'];
  if (!lateral.isConnected) {
    for (const marge of marges) style.removeProperty(marge);
    return;
  }
  const zone = lateral.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const valeurs = [zone.top, clientWidth - (zone.left + lateral.clientLeft + lateral.clientWidth), clientHeight - zone.bottom, zone.left + lateral.clientLeft];
  marges.forEach((marge, rang) => style.setProperty(marge, `${Math.max(0, valeurs[rang])}px`));
}
new ResizeObserver(poserLaZoneDesFeuilles).observe(lateral);
window.addEventListener('resize', poserLaZoneDesFeuilles);

/** La collection choisie dans l'arbre filtre la barre latérale : la coquille montre sa puce. */
function poserLeFiltre(): void {
  const collection = collectionDuFiltre(etat);
  const nom = collection ? etat.index?.collections.get(collection)?.nom : undefined;
  nomenclature.coquille.poserLeFiltre(collection && nom !== undefined ? { id: collection, nom } : null);
}

const corps = document.createElement('div');
corps.className = 'corps';
corps.append(arbre.element, centre, lateral);

/** La Configuration reprend la place de la vue ou du panneau du mode actif. */
function placerLaConfiguration(): void {
  const ouverte = nomenclature.coquille.etat().ecran === 'configuration';
  corps.classList.toggle('corps-configuration', ouverte && etat.disposition === 'large');
  racine.classList.toggle('application-configuration', ouverte);
  if (ouverte && etat.disposition === 'etroite') corpsComposant.poserConfiguration(hoteDeNomenclature);
  else {
    corpsComposant.poserConfiguration(null);
    if (hoteDeNomenclature.parentElement !== lateral) lateral.append(hoteDeNomenclature);
  }
  app.rendre(['barre']);
}
nomenclature.coquille.surChangement(placerLaConfiguration);

const bulle = installerSurvol(app);
const poignee = createResizeGrip(versSandbox);
ouverture.monter(barre.element, corps, pied.element, annonce, ditAuLecteur, bulle, poignee, preparation.element);

/** Monte le mode de la disposition sous la barre. L'annonce et la poignée restent dans les deux. */
function poserLaDisposition(disposition: Disposition): void {
  if (etat.disposition === disposition) return;
  etat.disposition = disposition;
  racine.classList.toggle('application-etroite', disposition === 'etroite');
  if (disposition === 'etroite') ouverture.monter(barre.element, corpsComposant.element, annonce, poignee, preparation.element);
  else ouverture.monter(barre.element, corps, pied.element, annonce, ditAuLecteur, bulle, poignee, preparation.element);
  placerLaConfiguration();
  app.rendre();
  corpsComposant.mettreAJour();
  vueComposant.activer();
}


function rendreAccueil(): void {
  const { lecture, index } = etat;
  accueil.hidden = !accueilVisible(lecture, Boolean(index));
  const parties: HTMLElement[] = [];
  const texte = document.createElement('p');
  texte.className = 'accueil-texte';
  if (lecture.statut === 'en-cours') texte.textContent = etapeDeLaLecture(lecture).texte;
  else if (lecture.statut === 'annulee') texte.textContent = TEXTES.lectureAnnulee;
  else if (lecture.statut === 'echouee') texte.textContent = etat.releve ? TEXTES.donneesAnciennes(heureLisible(etat.releve.luA)) : TEXTES.lectureEchouee(lecture.message);
  else texte.textContent = TEXTES.pret;
  parties.push(texte);
  if (lecture.statut !== 'en-cours' && !index) {
    const lire = document.createElement('button');
    lire.type = 'button';
    lire.className = 'btn btn-primary';
    lire.textContent = TEXTES.lire;
    lire.addEventListener('click', () => app.actualiser());
    parties.push(lire);
  }
  accueil.replaceChildren(...parties);
}

branchements = {
  rendre(zones: readonly Zone[]) {
    const demandees = new Set(zones);
    if (demandees.has('barre')) barre.mettreAJour();
    if (demandees.has('barre') || demandees.has('vue')) corpsComposant.mettreAJour();
    if (demandees.has('arbre')) arbre.mettreAJour();
    if (demandees.has('table')) table.mettreAJour();
    if (demandees.has('fiche')) fiche.mettreAJour();
    rendreAccueil();
    actualisation.rafraichir();
    if (demandees.has('pied') || demandees.has('barre')) pied.mettreAJour();
    poserLeFiltre();
    for (lieuSuivi of lieuxALire(etat)) bibliotheque.suivre();
    lienVersLeTableau.apresRendu();
  },
  montrerDansLaTable: (variable) => table.montrer(variable),
  actualiser: () => actualisation.commencer(),
  ouvrirLaConfiguration: () => nomenclature.coquille.ouvrirLaConfiguration(),
  fermerLaConfiguration: () => nomenclature.coquille.fermerLaConfiguration(),
  configurationOuverte: () => nomenclature.coquille.etat().ecran === 'configuration',
  ouvrirLesCollectionsDesTokens() {
    if (nomenclature.coquille.etat().ecran !== 'configuration') nomenclature.coquille.ouvrirLaConfiguration();
    nomenclature.montrerLesCollectionsDesTokens();
  },
  annoncer(texte, zoneDeSecours) {
    annonceTexte.textContent = texte;
    secours.hidden = zoneDeSecours === undefined;
    if (zoneDeSecours !== undefined) {
      secours.value = zoneDeSecours;
      secours.focus();
      secours.select();
    }
  },
  direAuLecteur(texte) {
    ditAuLecteur.textContent = texte;
  },
  disposer: poserLaDisposition,
};

/** Demande les liaisons d'une préparation rangée pour l'analyse retenue, une seule fois par analyse. */
function demanderLesLiaisons(): void {
  const aLier = preparationALier(etat);
  if (!aLier || !etat.analyse) return;
  noterLaDemandeDesLiaisons(etat);
  versSandbox({ type: 'lier-preparation', analyse: etat.analyse.identite, preparation: aLier.id });
}

/** Vrai quand la réponse vient de la lecture en cours ; une réponse d'une demande remplacée est ignorée. */
const demandeCourante = (demande: number): boolean => etat.lecture.statut === 'en-cours' && etat.lecture.demande === demande;

function recevoir(message: PluginMessage): void {
  const recueA = performance.now();
  if (new Set(['plan-de-preparation', 'preparations', 'preparation-texte', 'texte-refuse', 'variables-creees', 'liaisons-preparees']).has(message.type)) {
    preparation.recevoir(message as MessageDePreparation);
    if (message.type === 'preparations') {
      etat.preparations = message.preparations;
      creation.recevoirLesPreparations(message.preparations);
      demanderLesLiaisons();
    }
    if (message.type === 'variables-creees') creation.recevoirLeResultat(message);
    if (message.type === 'liaisons-preparees') {
      // La réponse d'une autre analyse est ignorée ici comme dans `recevoirUneAnalyse`.
      recevoirUneAnalyse(etat, message);
      vueComposant.mettreAJour();
      app.rendre(['barre']);
    }
    return;
  }
  if (estMessageDeNomenclature(message)) {
    if (message.type === 'bilan' || message.type === 'erreur') actualisation.noter('noms-recus');
    if (message.type === 'etape-des-noms') actualisation.etapeDesNoms(message.etape);
    if (message.type === 'lecture') actualisation.lectureDesNoms(message.lues, message.total);
    nomenclature.recevoir(message);
    return;
  }
  if (message.type === 'structure' || message.type === 'structure-appliquee') {
    actualisation.noter('structure-recue');
    structure.recevoir(message);
    return;
  }
  switch (message.type) {
    case 'preferences':
      etat.preferences = message.preferences;
      app.rendre(['arbre', 'table']);
      return;
    case 'preferences-rangees':
      return;
    case 'progression':
      if (demandeCourante(message.demande)) {
        etat.lecture = { statut: 'en-cours', demande: message.demande, phase: message.phase, fait: message.fait, total: message.total };
        ouverture.suivre('large', etapeDeLaLecture(etat.lecture));
        // Sous l'écran de chargement, rien d'autre ne se voit : la fenêtre ne se redessine pas à chaque compte.
        if (!ouverture.enCours()) app.rendre(['barre']);
      }
      return;
    case 'releve-provisoire':
      if (!demandeCourante(message.demande)) return;
      etat.releveProvisoire = true;
      relire(message.releve);
      app.rendre();
      ouverture.montrer('large');
      return;
    case 'releve':
      if (!demandeCourante(message.demande)) return;
      etat.lecture = { statut: 'attente' };
      actualisation.noter('releve-recu');
      // La taille se mesure après l'affichage : écrire tout le relevé en texte le retarderait.
      setTimeout(() => structure.noterLaTaille('releve', JSON.stringify(message).length), 0);
      etat.releveProvisoire = false;
      relire(message.releve);
      // Le fichier a des variables locales : la library s'oublie avant le rendu, sinon l'arbre garde son titre de library.
      if (message.releve.variables.length > 0 && etat.bibliotheque) {
        etat.bibliotheque = null;
        bibliotheque.quitter();
        nomenclature.coquille.poserLaLibrary(null);
      }
      app.rendre();
      structure.demander();
      actualisation.recevoir('releve');
      if (message.releve.variables.length === 0) {
        ouverture.suivre('large', { texte: TEXTES.lectureDeLaLibrary, fait: 0, total: 0 });
        bibliotheque.demander();
      } else ouverture.montrer('large');
      return;
    case 'bibliotheque':
    case 'valeurs':
      bibliotheque.recevoir(message);
      ouverture.montrer('large');
      return;
    case 'bibliotheque-illisible':
      ouverture.montrer('large');
      return;
    case 'lecture-echouee':
      // Une lecture échouée, celle du relevé ou de la structure, ferme le chargement : les constats reviennent sans durée.
      actualisation.abandonner();
      if (demandeCourante(message.demande)) {
        retirerLeReleveProvisoire(etat);
        etat.lecture = { statut: 'echouee', message: message.message };
        app.rendre();
        if (message.demande === relectureApresEcriture) structure.demander();
        ouverture.montrer('large');
      } else vueComposant.recevoirEchec(message.demande, message.message);
      return;
    case 'annulation':
      if (demandeCourante(message.demande)) {
        actualisation.abandonner();
        retirerLeReleveProvisoire(etat);
        etat.lecture = etat.releve ? { statut: 'attente' } : { statut: 'annulee' };
        app.rendre();
        if (message.demande === relectureApresEcriture) structure.demander();
        ouverture.montrer('large');
      }
      return;
    case 'selection':
      // La sélection que le plugin pose au clic sur un constat garde la vue où elle est : l'aperçu entoure déjà les layers.
      if (message.origine === 'plugin') return;
      vueComposant.poserLaSelectionDuPlugin([]);
      corpsComposant.oublierLaSelection();
      vueComposant.recevoirSelection(message.sujet, message.ignores);
      // Analyser se grise quand la sélection ne contient aucun composant : la barre relit la sélection.
      app.rendre(['barre']);
      ouverture.montrer('etroite');
      return;
    case 'disposition':
      poserLaDisposition(message.disposition);
      ouverture.suivre('etroite', { texte: TEXTES.lectureDeLaSelection, fait: 0, total: 0 });
      if (etat.composant.selectionConnue) ouverture.montrer('etroite');
      if (etat.releve !== null) ouverture.montrer('large');
      return;
    case 'declaration':
      etat.architecture = message.architecture;
      poserLaStructureDuFichier();
      app.rendre(['table', 'barre']);
      return;
    case 'analyse-commencee':
    case 'analyse-en-cours':
    case 'analyse-provisoire':
    case 'analyse':
    case 'perime':
    case 'occupe':
    case 'library-a-choisir':
    case 'corrections-appliquees':
    case 'ignores':
    case 'question-repondue':
    case 'modele-propose':
    case 'sceau':
      {
        const avant = etat.analyse?.identite;
        recevoirUneAnalyse(etat, message);
        // L'alerte des liaisons préparées dit l'analyse qui précède : une analyse neuve ou périmée la retire.
        if (message.type === 'perime' || etat.analyse?.identite !== avant) preparation.retirerLesLiaisons();
        if (message.type === 'analyse') demanderLesLiaisons();
      }
      vueComposant.mettreAJour();
      app.rendre(['barre']);
      acquitterLeRenduDeLAnalyse(etat, message, versSandbox, undefined, undefined, recueA);
      // Un seul objet par trace : `npm run mesure -- --traces` lit le tableau de ces objets copiés depuis la console.
      if (message.type === 'analyse' && message.mesure) console.info('Analyse : mesure sandbox', { type: 'analyse-mesuree', demande: message.demande, analyse: message.analyse, ...message.mesure });
      return;
    case 'configuration':
      etat.reference = { library: message.library?.cle ?? null, nom: message.library?.nom ?? null, candidates: message.candidates.length };
      nomenclature.recevoirConfiguration(message);
      app.rendre(['barre']);
      return;
    case 'structure-annulee':
      nomenclature.recevoirConfiguration(message);
      return;
    case 'regles-d-alias':
      nomenclature.recevoirConfiguration(message);
      if (message.dossiersDeComposants) structure.recevoirLesDossiers(message.dossiersDeComposants.choisis);
      return;
    case 'rapport-pret':
    case 'rapport-de-tokens-pret':
    case 'rapport-echoue':
      app.recevoirLeRapport(message);
      return;
    case 'non-construit':
      return;
    case 'composant':
      vueComposant.recevoirLecture(message.demande, message.lecture);
      return;
    case 'apercu-du-composant':
      vueComposant.recevoirApercu(message);
      return;
  }
}

/** Le calcul des noms que le sandbox confie à un Worker : le bilan lui revient par `versSandbox`, sans passer par l'écran de Nomenclature. */
const calculDesNoms = creerCalculateurDeNoms({ envoyer: versSandbox, surEtape: (_demande, etape) => actualisation.etapeDesNoms(etape) });
// Le Worker naît au montage : son démarrage (839 ms mesurés dans Figma) ne retarde plus la première analyse.
calculDesNoms.demarrer();

window.addEventListener('message', (evenement: MessageEvent) => {
  const brut: unknown = evenement.data?.pluginMessage;
  if (estCalculDesNoms(brut)) {
    calculDesNoms.recevoir(brut);
    return;
  }
  if (estReglesRecues(brut)) {
    nomenclature.poserLesReglesRecues(brut.regles);
    return;
  }
  if (estUneCapture(brut)) {
    recevoirLaCapture(brut);
    return;
  }
  const message = brut as PluginMessage | undefined;
  if (message && typeof message.type === 'string') recevoir(message);
});

app.rendre();
versSandbox({ type: 'lire-preferences' });
app.actualiser();
versSandbox({ type: 'lire-preparations' });
