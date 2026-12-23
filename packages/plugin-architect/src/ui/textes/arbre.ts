/** Les textes de l'arbre et du tableau des tokens : la lecture du relevé, l'arbre, la table, la vue d'un constat, les valeurs et le survol. */
import { nombreLisible } from 'ucm-plugin-socle/src/ui/nombreLisible';
import type { TypeDeVariable } from '../../modele';
import type { ObjetDeVue, ResumeDeVue } from '../lignesDuTableau';
import type { OrigineDuMode, StatutDeResolution } from '../../resolution';

export { nombreLisible };

const variables = (nombre: number): string => `${nombreLisible(nombre)} variable${nombre > 1 ? 's' : ''}`;
const enumerer = (noms: readonly string[]): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`);
const enModes = (modes: readonly string[]): string => (modes.length === 0 ? '' : `, en ${enumerer(modes)}`);
/** Le nom d'un objet de vue avec son article : l'annonce et le bouton d'une carte le disent. */
export const ARTICLES = { variable: 'la variable', dossier: 'le dossier', collection: 'la collection' } as const;

/** La puce d'une vue : `type` en gris, `nom` en gras. Un compte n'a pas de partie grise. */
function puceDeVue(objet: ObjetDeVue): { readonly type: string; readonly nom: string } {
  if ('nombre' in objet) return { type: '', nom: objet.sorte === 'variables' ? variables(objet.nombre) : `${nombreLisible(objet.nombre)} dossiers` };
  return { type: objet.sorte, nom: `${objet.nom}${enModes(objet.modes)}` };
}

function annonceDeVue(objet: ObjetDeVue, aCreer: readonly string[]): string {
  const { type, nom } = puceDeVue(objet);
  const montre = `Le tableau montre ${type === '' ? nom : `${ARTICLES[type as keyof typeof ARTICLES]} ${nom}`}.`;
  if (aCreer.length === 0) return montre;
  return `${montre} ${aCreer.length === 1 ? `La variable ${aCreer[0]} est à créer.` : `${nombreLisible(aCreer.length)} variables sont à créer.`}`;
}

/** La note sous le titre pendant une vue. */
function noteDeVue({ liste, presentes, retenues, aCreer, dossiers, filtree }: ResumeDeVue): string {
  const suite = aCreer === 0 ? '' : `, ${nombreLisible(aCreer)} à créer`;
  if (filtree && presentes > 0) return `${nombreLisible(retenues)} variable${retenues > 1 ? 's' : ''} sur ${nombreLisible(presentes)}${suite}`;
  if (!liste) return `${variables(presentes)}${suite}`;
  if (aCreer === 0) return variables(presentes);
  if (presentes === 0) return `${variables(aCreer)} à créer dans ${nombreLisible(dossiers)} dossiers`;
  return `${variables(presentes + aCreer)}, dont ${nombreLisible(aCreer)} à créer`;
}

/** Le compte d'un intertitre du tableau pendant une vue. */
const compteDeLIntertitre = (presentes: number, aCreer: number): string => `${variables(presentes)}${aCreer === 0 ? '' : `, ${nombreLisible(aCreer)} à créer`}`;

export const TEXTES_ARBRE = {
  // Lecture
  pret: 'Lire les variables de ce fichier pour commencer.',
  lire: 'Lire les variables',
  lectureEnCours: 'Lecture des variables…',
  // Une étape, un texte : chacun suit l'événement du calcul qui le déclenche (`tokens/actualisation.ts`), jamais une minuterie.
  lectureDesCibles: 'Lecture des cibles des alias…',
  lectureDesCiblesAvecCompte: (lues: number, total: number) => `Lecture des cibles des alias, ${nombreLisible(lues)} sur ${nombreLisible(total)}`,
  lectureDeLaSelection: 'Lecture de la sélection…',
  lectureDeLaLibrary: 'Lecture des variables de la library…',
  /** Le bloc d'un alias dont la cible n'est pas encore lue, dans la fiche et au survol. */
  valeurEnLecture: { titre: 'Valeur en cours de lecture', detail: 'La variable visée par cet alias n’est pas encore lue.', action: 'La valeur s’affiche à la fin de la lecture.' },
  avancementDeLaLecture: 'Avancement de la lecture',
  /** Les variables acquises sur le total de l'inventaire ; les milliers se séparent d'une espace insécable. */
  lectureAvecCompte: (lues: number, total: number) => `Lecture des variables, ${nombreLisible(lues)} sur ${nombreLisible(total)}`,
  verificationDeLaStructure: 'Vérification des variables et des alias…',
  verificationDesNoms: 'Vérification des noms…',
  rechercheDesTermes: 'Recherche des termes à harmoniser…',
  verificationDesNomsContinue: 'La vérification des noms continue.',
  lectureAnnulee: 'Lecture annulée. Aucune donnée partielle n’est affichée.',
  lectureEchouee: (message: string) => `La lecture a échoué : ${message}. Actualisez pour réessayer.`,
  donneesAnciennes: (heure: string) => `Données lues à ${heure}, la dernière lecture a échoué. Actualisez pour réessayer.`,
  aucuneVariable: 'Ce fichier n’a aucune variable locale ni cible lisible.',
  perimetre: (variables: number, collections: number) => `${variables} variables · ${collections} collections`,
  fraicheur: (heure: string) => `Lu à ${heure}`,
  manquees: (nombre: number) => `${nombre} cible${nombre > 1 ? 's' : ''} non lue${nombre > 1 ? 's' : ''}`,
  // Arbre
  arbreEtiquette: 'Collections',
  replierLesAutres: 'Replier toutes les sections, sauf celle qui est choisie',
  replierLesAutresEtiquette: 'Replier les autres sections',
  deplier: (nom: string) => `Déplier ${nom}`,
  replier: (nom: string) => `Replier ${nom}`,
  segmentVide: '(sans nom)',
  largeurDe: (nom: string) => `Largeur de ${nom}`,
  largeurDeLArbre: 'Largeur des collections',
  largeurAide: 'Glissez pour régler la largeur. Double-cliquez pour rétablir la largeur par défaut.',
  distante: 'distante',
  etendue: 'étendue',
  // Table
  tableEtiquette: 'Variables',
  colonneNom: 'Nom',
  colonneType: 'Type',
  colonneValeur: 'Valeur ou alias direct',
  colonneResultat: 'Résultat',
  colonneContexte: 'Contexte actif',
  colonneCollection: 'Collection',
  vueCompacte: 'Vue compacte',
  vueCompacteAide: 'Une seule colonne : le contexte actif',
  resultatsDeRecherche: 'Résultats de recherche',
  rechercheGlobale: (nombre: number) => `${nombre} résultat${nombre > 1 ? 's' : ''} dans toutes les collections`,
  aucunResultat: 'Aucune variable ne correspond. Videz la recherche ou les filtres.',
  aucuneVariableIci: 'Ce groupe ne contient aucune variable.',
  compte: (nombre: number) => `${nombre} variable${nombre > 1 ? 's' : ''}`,
  suivreAlias: (nom: string) => `Suivre l’alias vers ${nom}`,
  ouvrir: (nom: string) => `Inspecter ${nom}`,
  filtres: 'Filtres',
  filtreType: 'Type',
  filtreNature: 'Valeur',
  filtreProvenance: 'Provenance',
  tous: 'Tous',
  natures: { toutes: 'Toutes', alias: 'Alias', directe: 'Valeur directe' },
  provenances: { toutes: 'Toutes', locale: 'Locales', distante: 'Distantes' },
  chemin: 'Emplacement',
  modesAffiches: 'Modes affichés',
  termeRenomme: (nom: string) => `Ouvrir la carte qui propose ${nom}`,
  // La vue d'un constat
  constatMontre: 'Constat montré',
  revenirAuTableau: 'Revenir au tableau d’avant',
  variablesDuConstat: 'Variables du constat',
  aCreer: 'à créer',
  enumerer,
  puceDeVue,
  annonceDeVue,
  noteDeVue,
  compteDeLIntertitre,
  tableauDAvant: 'Le tableau d’avant est affiché.',
  vueFermeeParRelecture: 'Les variables du constat ne sont plus dans le fichier. Le tableau d’avant est affiché.',
  // Valeurs
  types: { COLOR: 'Couleur', FLOAT: 'Nombre', STRING: 'Texte', BOOLEAN: 'Booléen', EASING: 'Courbe', TIMING: 'Durée' } satisfies Record<TypeDeVariable, string>,
  chaineVide: '(texte vide)',
  vrai: 'true',
  faux: 'false',
  nonPrisEnCharge: 'Valeur non prise en charge',
  statut: {
    resolu: 'Résolu',
    inaccessible: 'Cible inaccessible',
    'mode-absent': 'Mode absent',
    cycle: 'Cycle',
    'type-incompatible': 'Type incompatible',
    'non-pris-en-charge': 'Non pris en charge',
    interrompu: 'Chaîne interrompue',
  } satisfies Record<StatutDeResolution, string>,
  origine: {
    contexte: 'contexte',
    defaut: 'défaut',
    'calque-explicite': 'explicite sur le calque',
    'calque-herite': 'hérité par le calque',
  } satisfies Record<OrigineDuMode, string>,
  cibleInconnue: (id: string) => `Variable ${id}`,
  opaciteDeLAlias: (pourcentage: string) => `Alias à ${pourcentage} d’opacité`,
  opaciteLiee: (nom: string) => `Opacité liée à ${nom}`,
  // Survol
  chaineComplete: 'Chaîne complète',
  fermer: 'Fermer',
};
