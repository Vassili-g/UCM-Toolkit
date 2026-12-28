/**
 * Les textes des cartes d'alias en structure libre (P58, étape 11) : ce qu'une correction change à l'écran, puis ce que le designer choisit.
 * La règle du fichier se dit une fois en tête de section (`regle`), sans supposer que le lecteur l'a choisie. Chaque phrase est au singulier
 * ou au pluriel selon le nombre de variables.
 */
import { enListe } from '@ucm-kit/core/controles';

const pl = (nombre: number, un: string, plusieurs: string): string => (nombre > 1 ? plusieurs : un);
const objets = (nombre: number, couleur: boolean): string => `${nombre} ${couleur ? pl(nombre, 'couleur', 'couleurs') : pl(nombre, 'variable', 'variables')}`;
const ou = (noms: readonly string[]): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} ou ${noms[noms.length - 1]}`);
/** Des modes de deux collections (« Dark, Nuit ») qui partagent le premier : il se dit une fois, les seconds entre parenthèses. */
function modesDeDeuxCollections(modes: readonly string[]): { readonly commun: string; readonly restes: readonly string[] } | null {
  const lus = modes.map((mode) => { const rang = mode.indexOf(', '); return rang < 0 ? null : [mode.slice(0, rang), mode.slice(rang + 2)]; });
  const commun = lus[0]?.[0];
  return modes.length > 1 && commun !== undefined && lus.every((lu) => lu?.[0] === commun) ? { commun, restes: lus.map((lu) => lu![1]) } : null;
}
function dansModes(modes: readonly string[]): string {
  if (modes.length > 3) return `dans ${modes.length} modes`;
  const deux = modesDeDeuxCollections(modes);
  return `dans ${deux ? `${deux.commun} (${enListe(deux.restes)})` : enListe(modes)}`;
}
const quelquesModes = (modes: readonly string[]): string => (modes.length < 2 ? modes.join('') : modes.length === 2 ? enListe(modes) : `${modes[0]} et ${modes.length - 1} autres modes`);

const LE_DOSSIER_DU_MODE = 'le dossier du mode';
/** « à dark », « au dossier du mode ». */
const vers = (destination: string): string => (destination === LE_DOSSIER_DU_MODE ? 'au dossier du mode' : `à ${destination}`);

export const TEXTES_ALIAS = {
  /** « Light et 3 autres modes » : les modes d'une ligne. */
  modes(modes: readonly string[]): string {
    const deux = modesDeDeuxCollections(modes);
    return deux ? `${deux.commun} (${quelquesModes(deux.restes)})` : quelquesModes(modes);
  },
  vers: (destination: string): string => `→ ${destination}`,
  /** Le titre « 2 couleurs de dark liées à light » en phrase, sous un titre qui parle des textes. */
  enPhrase: (titre: string, nombre: number): string => `${titre.replace(/ (liées?|sans lien) /, ` ${nombre > 1 ? 'sont' : 'est'} $1 `)}.`,
  sur: ' sur ',
  et: ' et ',
  aujourdhui: 'Aujourd’hui',
  /** L'en-tête de la colonne de droite : ce que la réponse montrée donne. */
  resultat: {
    relie: (...cibles: readonly string[]): string => `Relié à ${ou(cibles)}`,
    dossierDuMode: 'Relié au dossier du mode',
    commeLesAutres: (autres: number): string => (autres === 1 ? 'Comme l’autre mode' : 'Comme les autres modes'),
    quelques: (nombre: number, destination: string): string => `${nombre} ${pl(nombre, 'reliée', 'reliées')} ${vers(destination)}`,
    toutes: (destination: string): string => `Toutes reliées ${vers(destination)}`,
  },
  pertesAVerifier: 'À vérifier si ces couleurs se superposent dans vos maquettes.',
  contraste: (valeur: number): string => valeur.toFixed(1).replace('.', ','),
  voirLesAutres: (nombre: number): string => pl(nombre, 'Voir l’autre', `Voir les ${nombre} autres`),
  valider: 'Valider',
  composantDans: (collections: readonly string[]): string => `Composant dans ${enListe(collections)}`,

  regle: (nombre: number): string => (nombre === 1 ? 'Une règle d’alias s’applique dans ce fichier.' : `${nombre} règles d’alias s’appliquent dans ce fichier.`),
  modifier: 'Modifier',
  modifierLesRegles: 'Modifier les règles d’alias dans la Configuration',

  correction: {
    titre: (nombre: number, couleur: boolean, cibles: readonly string[]): string => `${objets(nombre, couleur)} à relier ${enListe(cibles)}`,
    vers: (destination: string): string => `à ${destination}`,
    versSonMode: 'au dossier de son mode',
    identique: (nombre: number, couleur: boolean): string => (couleur ? pl(nombre, 'La couleur reste identique à l’écran.', 'Les couleurs restent identiques à l’écran.') : pl(nombre, 'La valeur reste identique.', 'Les valeurs restent identiques.')),
    raisonDecochee: 'Plusieurs variables ont cette couleur.',
    decocheesParDossier: (nombre: number, dossier: string | null): string =>
      `${pl(nombre, '1 ligne arrive décochée', `${nombre} lignes arrivent décochées`)} : plusieurs variables ont cette couleur.${dossier === null ? '' : ` Architect propose celle du dossier ${dossier}.`}`,
    decocheesSansVoisine: (nombre: number, destination: string): string => `${pl(nombre, 'Une correction est décochée', `${nombre} corrections sont décochées`)} : aucune autre variable du même dossier n’est liée à ${destination}.`,
  },

  corriger: {
    memeValeur: (nombre: number, nom: string, couleur: boolean): string => `${nombre} variables ont la ${couleur ? 'couleur' : 'valeur'} de ${nom}`,
    choisirDansFigma: (cibles: readonly string[], lien: boolean): string => `La règle du fichier demande un lien vers ${ou(cibles)}. Choisissez la variable ou gardez ${lien ? 'le lien actuel' : 'la valeur'}.`,
    lieesA: (nombre: number, couleur: boolean, citees: readonly string[]): string => `${objets(nombre, couleur)} ${couleur || nombre === 1 ? pl(nombre, 'liée', 'liées') : 'liées'} à ${enListe(citees)}`,
    pasTrouvee: (nombre: number, cibles: readonly string[]): string => `La règle du fichier demande ${pl(nombre, 'un lien', 'des liens')} vers ${ou(cibles)}. Architect n’a pas trouvé ${pl(nombre, 'la variable à relier. Choisissez-la', 'les variables à relier. Choisissez-les')} ou gardez ${pl(nombre, 'le lien actuel', 'les liens actuels')}.`,
    sansLien: (nombre: number, couleur: boolean, cibles: readonly string[]): string => `${objets(nombre, couleur)} sans lien vers ${ou(cibles)}`,
    creerPourLesModes: (nombre: number, cibles: readonly string[], modes: number): string =>
      `Aucune variable de ${ou(cibles)} n’a ${pl(nombre, 'sa valeur', 'leurs valeurs')}${modes > 1 ? ` dans les ${modes} modes` : ''}. Créez ${pl(nombre, 'la variable', 'les variables')} dans Figma ou gardez ${pl(nombre, 'cette valeur', 'ces valeurs')}.`,
    absentes: (nombre: number, cibles: readonly string[]): string => `${nombre} ${pl(nombre, 'couleur sans variable correspondante', 'couleurs sans variable correspondante')} dans ${ou(cibles)}`,
    lecturePartielle: (cibles: readonly string[]): string => `Architect lit seulement les variables de ${ou(cibles)} déjà utilisées dans ce fichier. Vérifiez la library avant d’en créer.`,
    creerOuGarder: 'Créez les variables dans Figma ou gardez ces valeurs.',
    saisieAussi: (nom: string): string => `Même couleur que ${nom}, écrite sans lien elle aussi.`,
    boucle: (nom: string): string => `${nom} a cette couleur, mais elle dépend déjà de cette variable.`,
    ecartee: 'Une variable a cette couleur, mais Architect ne peut pas la relier ici.',
    ecartees: (noms: readonly string[]): string => `${enListe(noms)} ${pl(noms.length, 'a', 'ont')} cette couleur, mais Architect ne peut pas ${pl(noms.length, 'la', 'les')} relier ici.`,
    creerLesCouleurs: (nombre: number): string => pl(nombre, 'Cette couleur est écrite en hexadécimal. Créez la variable dans Figma ou gardez cette valeur.', 'Ces couleurs sont écrites en hexadécimal. Créez les variables dans Figma ou gardez ces valeurs.'),
    sansJumelle: (nombre: number, groupe: string, autre: string): string =>
      `Aucune variable du même nom n’existe dans ${groupe}. ${pl(nombre, 'Créez-la', 'Créez-les')} dans Figma ou gardez ${pl(nombre, 'le lien', 'les liens')} vers ${autre}.`,
  },

  /** La recherche d'une variable dans la carte, quand Architect n'en propose aucune. */
  choix: {
    choisir: 'Choisir une variable',
    pourLaLigne: 'Choisir la variable',
    description: (cibles: readonly string[], restantes: number): string => `Choisissez la variable de ${ou(cibles)} à relier.${restantes > 1 ? ` ${restantes} variables restent à relier.` : ''}`,
    titre: (cibles: readonly string[]): string => `Variables de ${ou(cibles)}`,
    rechercher: (cibles: readonly string[]): string => `Rechercher une variable dans ${ou(cibles)}`,
    vide: 'Aucune variable ne correspond à cette recherche.',
    differente: (nom: string, couleur: boolean): string => `${couleur ? 'La couleur' : 'La valeur'} de ${nom} est différente.`,
    passer: 'Passer cette variable',
    annuler: 'Annuler',
  },

  /** La même réponse pour les autres composants dans le même cas. */
  memeReponse: {
    titre: (nombre: number): string => `La même réponse pour ${pl(nombre, 'un autre composant', `${nombre} autres composants`)}`,
    description: (nombre: number, nom: string, reponse: string): string => `${pl(nombre, 'Ce composant présente', `Ces ${nombre} composants présentent`)} le même cas que ${nom}. La réponse était « ${reponse} ».`,
    appliquer: (nombre: number): string => `Appliquer ${pl(nombre, 'à l’autre composant', `aux ${nombre} autres composants`)}`,
    ici: 'Garder cette réponse ici',
  },

  garderLaValeur: (nombre: number): string => pl(nombre, 'Garder la valeur', 'Garder les valeurs'),
  garderLesLignes: (nombre: number): string => `Garder ${pl(nombre, 'cette variable', `ces ${nombre} variables`)}`,
  garderLeLien: (nombre: number): string => pl(nombre, 'Garder le lien actuel', 'Garder les liens actuels'),
  garderLeLienVers: (nombre: number, autre: string): string => pl(nombre, `Garder le lien vers ${autre}`, `Garder les liens vers ${autre}`),
  garderPour: (geste: string, noms: string): string => `${geste} : ${noms}`,

  candidates: {
    titre: (candidates: number, nom: string, couleur: boolean): string => `${candidates === 1 ? 'Une autre variable a' : `${candidates} variables ont`} la ${couleur ? 'couleur' : 'valeur'} de ${nom}`,
    description: (couleur: boolean): string => `Choisissez la variable à relier. ${couleur ? 'La couleur' : 'La valeur'} reste identique.`,
    changement: (couleur: boolean): string => `Choisissez la variable à relier. Celle des autres modes change ${couleur ? 'la couleur' : 'la valeur'}.`,
    autresModes: ' comme les autres modes',
  },

  groupes: {
    titre: (nombre: number, couleur: boolean, groupe: string, autre: string): string => `${objets(nombre, couleur)} de ${groupe} ${pl(nombre, 'liée', 'liées')} à ${autre}`,
    titreDuMode: (nombre: number, couleur: boolean, autre: string, modes: readonly string[]): string => `${objets(nombre, couleur)} ${pl(nombre, 'liée', 'liées')} à ${autre} ${dansModes(modes)}`,
    titreDesModes: (nombre: number, couleur: boolean): string => `${objets(nombre, couleur)} ${pl(nombre, 'liée', 'liées')} au dossier d’un autre mode`,
    existe: (groupe: string): string => `Une variable du même nom existe dans ${groupe}.`,
    existeDansLeMode: 'Une variable du même nom existe dans le dossier du mode.',
    relier: (groupe: string): string => `Relier à ${groupe}`,
    relierAuMode: 'Relier au dossier du mode',
    unAutreMode: 'un autre mode',
    leDossierDuMode: LE_DOSSIER_DU_MODE,
  },

  contrastes: {
    pertes: (geste: string): string => `${geste} rendrait des textes illisibles`,
    gains: (blancSurBlanc: boolean, modes: readonly string[]): string => `${blancSurBlanc ? 'Texte blanc sur blanc' : 'Texte illisible'} ${dansModes(modes)}`,
    pertesSansScopes: (modes: readonly string[]): string => `Tout relier ferait passer le contraste sous 3 ${dansModes(modes)}`,
    gainsSansScopes: (modes: readonly string[]): string => `Le contraste est sous 3 ${dansModes(modes)}`,
    sensInconnu: (encre: string, fond: string): string => `Architect compare ${encre} et ${fond}. Il ne sait pas si vos maquettes les posent ensemble.`,
    sensInconnuPluriel: 'Architect compare ces couleurs deux à deux. Il ne sait pas si vos maquettes les posent ensemble.',
  },

  partielle: {
    noms: (geste: string, relies: readonly string[], destination: string, gardes: readonly string[]): string => `${geste} ${enListe(relies)} ${vers(destination)} et garder ${enListe(gardes)}`,
    nombres: (geste: string, relies: number, destination: string, gardes: number): string => `${geste} ${pl(relies, '1 couleur', `${relies} couleurs`)} ${vers(destination)} et garder ${pl(gardes, 'l’autre lien', `les ${gardes} autres liens`)}`,
    toutes: (destination: string): string => `Relier toutes les couleurs ${vers(destination)}`,
    verbe: 'Relier',
  },

  attendu: {
    directes: (nombre: number, couleur: boolean, citees: readonly string[]): string => `${objets(nombre, couleur)} ${pl(nombre, 'liée', 'liées')} directement à ${enListe(citees)}`,
    memeNom: (cibles: readonly string[]): string => `Une variable du même nom existe dans ${ou(cibles)}.`,
    demande: (nombre: number, couleur: boolean, cibles: readonly string[]): string => `La règle du fichier demande ${pl(nombre, 'un lien', 'des liens')} vers ${ou(cibles)}. ${differente(nombre, couleur)}`,
    relier: (cibles: readonly string[]): string => `Relier à ${ou(cibles)}`,
    sansLienDans: (nombre: number, couleur: boolean, modes: readonly string[]): string => `${objets(nombre, couleur)} sans lien ${dansModes(modes)}`,
    ecrites: (nombre: number, couleur: boolean): string => (couleur ? pl(nombre, 'Elle est écrite en hexadécimal.', 'Elles sont écrites en hexadécimal.') : pl(nombre, 'Sa valeur est écrite à la main.', 'Leurs valeurs sont écrites à la main.')),
    repriseDesModes: 'La correction reprend le lien des autres modes.',
    differente: (nombre: number, couleur: boolean): string => differente(nombre, couleur),
    lier: (nombre: number, couleur: boolean): string => (couleur ? pl(nombre, 'Lier la couleur', 'Lier les couleurs') : pl(nombre, 'Lier la variable', 'Lier les variables')),
    blanches: (nombre: number, mode: string): string => `${nombre} ${pl(nombre, 'couleur est blanche', 'couleurs sont blanches')} dans ${mode} seulement`,
    blanchesDetail: (nombre: number, autres: number, cibles: readonly string[]): string =>
      `${pl(nombre, 'Cette couleur est écrite', `Les ${nombre} couleurs sont écrites`)} en hexadécimal. ${autres === 1 ? 'L’autre mode utilise' : `Les ${autres} autres modes utilisent`} des liens vers ${ou(cibles)}.`,
    reprendre: (autres: number): string => (autres === 1 ? 'Reprendre les liens de l’autre mode' : `Reprendre les liens des ${autres} autres modes`),
    garderBlanches: (nombre: number): string => pl(nombre, 'Garder la couleur blanche', 'Garder les couleurs blanches'),
  },

  dossier: {
    titre: (dossier: string, cibles: readonly string[]): string => `Le dossier ${dossier} n’est pas lié à ${ou(cibles)}`,
    description: (nombre: number, ailleurs: number, sur: number): string =>
      `${pl(nombre, 'Sa seule variable n’y est pas liée.', `Aucune de ses ${nombre} variables n’y est liée.`)} Dans les autres dossiers, ${ailleurs === 1 ? '1 variable' : `${ailleurs} variables`} sur ${sur} ${pl(ailleurs, 'l’est', 'le sont')}.`,
    nePlusSignaler: 'Ne plus signaler ce dossier',
    controler: (nombre: number): string => pl(nombre, 'Contrôler la variable', `Contrôler les ${nombre} variables`),
  },

  dossiersDeComposants: {
    titre: 'Réunir les constats par composant ?',
    description: (avant: number, apres: number): string => `Le panneau passe de ${avant} à ${apres} ${pl(apres, 'carte', 'cartes')}. Aucune variable ne change.`,
    reunir: 'Réunir',
    nombre: (nombre: number): string => pl(nombre, '1 dossier', `${nombre} dossiers`),
    nePasReunir: 'Ne pas réunir',
  },
};

function differente(nombre: number, couleur: boolean): string {
  return couleur ? pl(nombre, 'La variable proposée a une couleur différente.', 'Les variables proposées ont une couleur différente.') : pl(nombre, 'La variable proposée a une valeur différente.', 'Les variables proposées ont une valeur différente.');
}
