/** Les textes du panneau des constats, dont les collections lues et l'absence de token en structure libre. Les textes des cartes de Corrections sont dans `corrections.ts`. */

/** « de » devant une consonne, « d’ » devant une voyelle ou un h. */
export const de = (nom: string): string => (/^[aeiouyàâéèêîôûh]/i.test(nom) ? `d’${nom}` : `de ${nom}`);

/** Un nombre à la française, séparé par une espace simple : 2 000. */
const nombre = (valeur: number): string => String(valeur).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const MOTS: Readonly<Record<number, string>> = { 2: 'Deux', 3: 'Trois', 4: 'Quatre', 5: 'Cinq' };

/** « 08/12/2026 » : le jour d'une date ISO, à l'heure locale, jour et mois sur deux chiffres ; `null` quand le texte n'est pas une date. */
function dateNumerique(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const deux = (valeur: number): string => String(valeur).padStart(2, '0');
  return `${deux(date.getDate())}/${deux(date.getMonth() + 1)}/${date.getFullYear()}`;
}

import { TEXTE_DE_L_ANALYSE_PERIMEE } from '@ucm-kit/core/referentiel';
import { TEXTES as TEXTES_NOMENCLATURE } from './nomenclature';

export const TEXTES_ANALYSE = {
  panneauDesConstats: {
    aucunComposant: 'Sélectionnez un composant dans Figma.',
    collectionsDesTokens: (composant: string, collections: readonly string[]): string => `Tokens ${de(composant)} lus dans ${collections.join(', ')}.`,
    changerLesCollections: (composant: string): string => `Choisir les tokens ${de(composant)}`,
    sansTokenLibreTitre: (composant: string): string => `Aucune variable n’a « ${composant} » dans son nom`,
    sansTokenLibreTexte: (composant: string): string => `Architect ne propose donc aucun token pour les couleurs et les tailles de ${composant}. Si ses tokens portent un autre nom, choisissez leurs collections.`,
    libraryTitre: 'Choisissez la library de tokens.',
    libraryTexte: (libraries: number): string => `${MOTS[libraries] ?? libraries} libraries activées portent des variables. Aucune n’est encore liée à ce composant.`,
    ouvrirLaConfiguration: 'Ouvrir la Configuration',
    phases: {
      sujet: 'Lecture des variantes',
      releve: 'Lecture des variantes',
      catalogue: 'Lecture de la library',
      imbriques: 'Lecture des composants imbriqués',
      structure: 'Lecture de la structure',
      regles: 'Vérification des règles',
      controles: 'Vérification des règles',
      corrections: 'Vérification des règles',
      projection: 'Vérification des règles',
    },
    compteDeLecture: (phase: string, fait: number, total: number): string => `${phase} : ${fait} sur ${total}`,
    progression: (lus: number, total: number): string => `analyse en cours, ${lus} variantes sur ${total}`,
    arretee: 'analyse arrêtée',
    annulee: 'analyse annulée',
    provisoire: 'L’analyse des composants imbriqués est en cours. D’autres points peuvent s’ajouter.',
    arreteTitre: 'L’analyse s’est arrêtée.',
    arreteTexte: (message: string): string => `Message de l’exporteur : ${message.replace(/\.$/, '')}, puis cliquez Actualiser.`,
    arreteMeta: 'Aucun autre contrôle n’a été fait.',
    annuleeTitre: 'L’analyse a été annulée.',
    annuleeTexte: 'Cliquez Actualiser pour la relancer.',
    annuleeMeta: 'Aucun constat n’a été rendu.',
    aucunTitre: (nom: string, variants: number): string => `Aucun constat sur ${variants > 1 ? `les ${variants} variantes` : 'la variante'} ${de(nom)}.`,
    aucunMeta: 'Contrôlés : nommage, liaisons, tailles, tokens, variantes, contraste, typographie, règles d’usage, export.',
    aucunVisible: (ignores: number): string => `Aucun constat visible, ${ignores} ${ignores > 1 ? 'ignorés' : 'ignoré'}.`,
    /** L'état du sceau de validation (P34), sous le résumé du panneau. */
    sceau: {
      valide: 'Validé pour l’export.',
      /** `points` : les cartes ouvertes du panneau, le nombre que « Tout » et la pastille de la barre disent aussi. */
      pointsOuverts: (points: number): string => (points > 1
        ? `Pas encore validé pour l’export. ${points} points restent ouverts. Corrigez-les ou ignorez-les.`
        : 'Pas encore validé pour l’export. 1 point reste ouvert. Corrigez-le ou ignorez-le.'),
      analysePartielle: 'Pas validé pour l’export. L’analyse n’a pas tout lu. Relancez l’analyse.',
      lectureEchouee: 'Pas validé pour l’export. Architect n’a pas pu décrire ce composant. Relancez l’analyse. S’il reste, signalez-le par Rapport.',
      ecritureRefusee: 'Pas validé pour l’export. Figma n’a pas laissé enregistrer la validation. Vérifiez que vous pouvez modifier ce fichier, puis relancez l’analyse.',
      /**
       * La marque du sceau dans Figma (P34, lots 3.5 et 3.7) : le titre et le détail du calque témoin posé à côté du composant, et le texte
       * de la relaunch data du composant. Le sandbox les lit ici (`marqueDuMessage`). Le nom du bouton est aussi celui de `relaunchButtons`
       * dans `manifest.json`. La date s'écrit « 08/12/2026 » ; sans date lisible, le détail et le trait du témoin disparaissent.
       */
      marque: {
        nomDuCalque: 'Validation UCM',
        titres: { valide: 'Validé pour l’export', pointsOuverts: 'Pas encore validé pour l’export', nonValide: 'Pas validé pour l’export' },
        details: {
          valide: dateNumerique,
          pointsOuverts: (points: number): string => `${points} ${points > 1 ? 'points ouverts' : 'point ouvert'}`,
          nonValide: 'Relancez l’analyse',
        },
        /** Le texte de la relaunch data : une phrase par état, qui reprend le titre et le détail du témoin. */
        relance: {
          valide: (iso: string): string => {
            const date = dateNumerique(iso);
            return date === null ? 'Validé pour l’export.' : `Validé pour l’export le ${date}.`;
          },
          pointsOuverts: (points: number): string => `Pas encore validé pour l’export. ${points} ${points > 1 ? 'points ouverts' : 'point ouvert'}.`,
          nonValide: 'Pas validé pour l’export. Relancez l’analyse.',
        },
        boutonDeRelance: 'Ouvrir dans UCM Architect',
      },
    },
    partielleTitre: 'Analyse partielle.',
    /** Une ligne par cause ; jamais « N lus sur N » : le total d'une lecture partielle dépasse toujours ce qui a été lu. */
    partielleCauses: {
      variants: (lus: number, total: number): string => (total <= lus ? 'Le moteur n’a pas lu toutes les variantes.' : `Le moteur a lu ${lus} ${lus > 1 ? 'variantes' : 'variante'} sur ${total}.`),
      layers: (lus: number, total: number | null): string => (total === null || total <= lus ? 'Le moteur n’a pas lu tout le composant.' : `Le moteur a lu ${nombre(lus)} layers sur ${nombre(total)}.`),
      lectures: (nombreDeLectures: number): string => (nombreDeLectures > 1 ? `${nombre(nombreDeLectures)} lectures ont échoué.` : '1 lecture a échoué.'),
      regles: 'Les règles d’utilisation n’ont pas pu être lues.',
      niveau: 'Le niveau du fichier n’a pas pu être lu. Le niveau AA s’applique.',
      ignores: 'Les constats ignorés n’ont pas pu être lus. Ils s’affichent de nouveau.',
      /** Les textes de Nomenclature (Configuration) : la déclaration se dit de la même façon dans les deux modes. */
      declaration: (etat: 'illisible' | 'future'): string => (etat === 'future' ? `${TEXTES_NOMENCLATURE.architectureIllisible} ${TEXTES_NOMENCLATURE.architectureFuture}` : TEXTES_NOMENCLATURE.architectureIllisible),
      catalogue: (library: string | null): string => `Activez ${library === null ? 'la library de tokens' : `la library « ${library} »`} dans les libraries du fichier (Assets, Libraries), puis cliquez Actualiser.`,
    },
    /** Une déclaration illisible ou d'une version plus récente, dite même sous une analyse complète : l'analyse n'a pas jugé si le fichier suit UCM. */
    declarationIncertaine: (etat: 'illisible' | 'future'): string => (etat === 'future' ? `${TEXTES_NOMENCLATURE.architectureIllisible} ${TEXTES_NOMENCLATURE.architectureFuture}` : TEXTES_NOMENCLATURE.architectureIllisible),
    partielleTexte: 'Les constats portent sur la partie lue.',
    occupeTitre: 'Une opération est déjà en cours.',
    occupeTexte: 'L’écriture continue. Actualisez quand elle est finie.',
    rapport: 'Télécharger le rapport d’analyse',
    rapportInfobulle: 'Les points relevés et la description du composant, avec ses variables. Pour signaler un problème.',
    rapportEnCours: 'Préparation du rapport…',
    rapportEchoue: 'Le rapport n’a pas pu être préparé.',
    perimeTitre: TEXTE_DE_L_ANALYSE_PERIMEE,
    perimeTexte: 'Cliquez Actualiser pour relire.',
    perimeMeta: 'Les constats datent d’avant le changement.',
    /** Le designer a sélectionné un autre composant : rien n'a changé dans le document. */
    selectionTitre: 'Un autre composant est sélectionné.',
    selectionMeta: 'Les constats sont ceux du composant analysé.',
    selectionTexte: 'Cliquez Analyser pour analyser la sélection.',
    /**
     * Le composant qui pose un composant interne analysé seul (P41, lot 3.2).
     * Les couleurs du composant interne se jugent avec les tokens de ce composant.
     */
    hoteDeLaPiece: {
      unique: (nom: string): string => `Les couleurs de ce composant interne sont vérifiées dans « ${nom} ».`,
      choisi: (nom: string): string => `Les couleurs de ce composant interne sont vérifiées dans « ${nom} ». Vous avez choisi ce composant.`,
      plusieurs: 'Plusieurs composants utilisent ce composant interne. Choisissez celui qui sert de référence pour ses couleurs.',
      choisirUn: (nom: string): string => `Vérifier dans « ${nom} »`,
      aucun: 'Le plugin n’a trouvé aucun composant qui utilise ce composant interne. Ses couleurs ne sont pas vérifiées.',
      incomplet: {
        borne: 'La recherche du composant qui utilise ce composant interne s’est arrêtée avant la fin. Ses couleurs ne sont pas vérifiées.',
        annulation: 'La recherche du composant qui utilise ce composant interne a été annulée. Ses couleurs ne sont pas vérifiées.',
        lecture: 'Figma a refusé une lecture pendant la recherche du composant qui utilise ce composant interne. Ses couleurs ne sont pas vérifiées.',
      },
      masquees: 'Figma ignore les composants cachés dans une instance : une occurrence cachée peut manquer.',
    },
  },
};
