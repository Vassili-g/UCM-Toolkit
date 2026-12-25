/** Les textes des corrections du panneau des constats : cartes, faits relus, pied et écriture en cours. */
import { de } from './analyse';

const pluriel = (n: number): string => (n > 1 ? 's' : '');

/** Une liste de noms : « a », « a et b », « a, b et c ». */
const liste = (mots: readonly string[]): string => (mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}`);

/** Le nom que la fenêtre de Figma donne à un champ de l'API. */
const CHAMPS: Readonly<Record<string, string>> = {
  fills: 'Fill',
  strokes: 'Stroke',
  paddingLeft: 'Padding left',
  paddingRight: 'Padding right',
  paddingTop: 'Padding top',
  paddingBottom: 'Padding bottom',
  itemSpacing: 'Gap',
  counterAxisSpacing: 'Gap',
  cornerRadius: 'Radius',
  strokeWeight: 'Stroke weight',
  strokeTopWeight: 'Stroke weight',
  strokeRightWeight: 'Stroke weight',
  strokeBottomWeight: 'Stroke weight',
  strokeLeftWeight: 'Stroke weight',
  width: 'Width',
  height: 'Height',
};

/** Le champ d'une taille, dans la ligne grise d'une carte de tailles : left / right padding. */
const CHAMPS_DE_LA_CARTE: Readonly<Record<string, string>> = {
  paddingLeft: 'left / right padding',
  paddingRight: 'left / right padding',
  paddingTop: 'top / bottom padding',
  paddingBottom: 'top / bottom padding',
  itemSpacing: 'gap',
  counterAxisSpacing: 'gap',
  cornerRadius: 'radius',
  strokeWeight: 'stroke weight',
  strokeTopWeight: 'stroke weight',
  strokeRightWeight: 'stroke weight',
  strokeBottomWeight: 'stroke weight',
  strokeLeftWeight: 'stroke weight',
  width: 'width',
  height: 'height',
};

/** Le pied dit ce que la vue d'un seul élément ne montre pas : le total des cochées, dont la part visible. */
const dontDans = (cachees: { readonly dans: number; readonly element: string } | null): string => (cachees === null ? '' : cachees.dans === 0 ? `, aucune dans ${cachees.element}` : `, dont ${cachees.dans} dans ${cachees.element}`);

export const TEXTES_CORRECTIONS = {
  correctionsDuComposant: {
    lierLeTexte: 'Lier le texte aux tokens sans fond',
    enPixels: (valeur: number): string => `${valeur} px`,
    fois: (fois: number): string => `×${fois}`,
    lierLesLayers: (composant: string): string => `Lier les layers de ${composant} à leurs tokens`,
    utiliseLesTokensDe: (valeur: string, autre: string, _etat: boolean): string => `Les layers de ${valeur} utilisent les tokens de ${autre}`,
    variablesEnAttente: (nombre: number): string => (nombre === 1 ? '1 variable pas encore publiée.' : `${nombre} variables pas encore publiées.`),
    lier: (cible: string): string => `Lier \`${cible}\` à `,
    lierLeComposant: (composant: string): string => `Lier ${composant} à `,
    lierLeLayer: (layer: string | undefined): string => `Lier ${layer === undefined ? 'le layer' : layer} à `,
    // Le layer cité par sa mention : « Lier » + mention + « à », ou « Lier le radius de » + mention.
    lierLeLayerCite: { debut: 'Lier ', fin: ' à ' },
    // C93 : un radius ou un stroke weight lié sur un layer qui ne les dessine pas. Appliquer retire la liaison, et un radius revient à 0.
    retirerLesLiaisonsSansEffet: (nombre: number): string => (nombre === 1 ? 'Retirer 1 liaison qui ne dessine rien' : `Retirer ${nombre} liaisons qui ne dessinent rien`),
    // C92 et C88 hors UCM, sur la réponse « Couleur de {composant} » (5.15-F2) : la phrase dit le geste, la conséquence le fait et le choix du designer.
    relierAuTexte: (nombre: number, sorte: 'icone' | 'piece', composant: string): string =>
      `Relier ${nombre} ${sorte === 'icone' ? (nombre === 1 ? 'icône' : 'icônes') : (nombre === 1 ? 'composant placé' : 'composants placés')} au token du texte ${de(composant)}`,
    iconeDeclaree: { debut: 'L’icône ', milieu: (place: string): string => ` garde la couleur de ${place}. `, fin: (composant: string): string => `Vous avez choisi que cette icône prenne la couleur ${de(composant)}.` },
    pieceDeclaree: { debut: 'Le composant placé ', milieu: (place: string): string => ` garde des couleurs que ${place} ne tient pas des tokens de son hôte. `, fin: (composant: string): string => `Vous avez choisi que ce composant prenne la couleur ${de(composant)}.` },
    piecesDeclarees: (sorte: 'icone' | 'piece', composant: string): string => (sorte === 'icone'
      ? `Ces icônes gardent la couleur de leur composant. Vous avez choisi qu’elles prennent la couleur ${de(composant)}.`
      : `Ces composants placés gardent des couleurs que leur composant ne tient pas des tokens de son hôte. Vous avez choisi qu’ils prennent la couleur ${de(composant)}.`),
    creerLesRegles: (composant: string): string => `Créer l’instance de règles ${de(composant)}`,
    renommer: 'Renommer la valeur ',
    // C32, le mot d'un nom de token que le designer rattache à une valeur de variante (P55) : Appliquer le range dans le choix du composant.
    motDesigne: { debut: 'Le mot ', milieu: ' désignera ', fin: ' de ' },
    motDecoratif: { debut: 'Le mot ', fin: ' restera un mot de description qu’Architect ne vérifie pas' },
    motRetenu: (composant: string): string => `Architect retient ce choix pour ${composant} et ne pose plus la question.`,
    aucuneValeur: 'Aucune valeur',
    // L'encart porte l'ancien et le nouveau nom.
    renommerLeLayerSeul: 'Le layer sera renommé',
    // C104 : la réponse « Ce texte doit être modifiable » crée une propriété de texte et la relie au layer.
    rendreLeTexteModifiable: 'Le texte sera modifiable',
    aucunePropriete: 'aucune propriété de texte',
    lierLaTailleSeule: (famille: string): string => `Le ${famille} du layer sera lié à un token`,
    variantsDuLayer: (variants: number): string => `${variants} variantes`,
    sansNom: '(sans nom)',
    en: ' en ',
    copier: 'Copier les liaisons de ',
    // La ligne grise d'un alias de mode : « En » puis la mention du mode.
    enLeMode: 'En ',
    // La fin de la ligne grise d'une copie, après les mentions des variantes.
    liaisonsEtQuestions: (liaisons: number, questions: number): string => `, ${liaisons === 1 ? '1 liaison exacte' : `${liaisons} liaisons exactes`}, ${questions} cas dans Questions`,
    copieMeta: (variants: number, liaisons: number, questions: number): string => `${variants} variantes, ${liaisons} liaisons exactes, ${questions} cas dans Questions`,
    reglesMeta: (regles: number, proprietes: string, internes: { readonly nombre: number; readonly noms: string } | null = null): string => {
      const debut = `${regles} règle${pluriel(regles)}${proprietes === '' ? '' : ` : ${proprietes}`}. ${regles === 1 ? 'Elle sera placée' : 'Elles seront placées'} à côté du composant.`;
      if (internes === null) return `${debut} Les composants internes qui proposent un choix recevront aussi leurs règles sur leur page.`;
      if (internes.nombre === 0) return debut;
      return `${debut} ${internes.nombre === 1 ? `1 composant interne recevra aussi ses règles sur sa page : ${internes.noms}.` : `${internes.nombre} composants internes recevront aussi leurs règles sur leur page : ${internes.noms}.`}`;
    },
    ajouterLesRegles: (composant: string): string => `Ajouter les règles manquantes ${de(composant)}`,
    reglesAjouteesMeta: (regles: number): string => `${regles} règle${pluriel(regles)} ${regles === 1 ? 'portera' : 'porteront'} la mention [À compléter]. Rédigez ${regles === 1 ? 'cette règle' : 'ces règles'} ensuite dans Figma.`,
    valeursDeLaPropriete: (propriete: string, valeurs: string): string => `${propriete} : ${valeurs}`,
    // Où ira la règle, dit avant l'écriture : la mention du composant qui porte la propriété se place entre `debut` et `fin`.
    blocDeReglesExistant: (regles: number) => ({ debut: regles > 1 ? 'Les règles iront dans le bloc de règles de ' : 'La règle ira dans le bloc de règles de ', fin: '.' }),
    blocDeReglesACreer: { debut: 'Un bloc de règles sera créé pour ', fin: '.' },
    montrerLeBlocDeRegles: 'Montrer le bloc de règles',
    aucuneRegle: 'aucune règle',
    aucuneReponse: 'aucune réponse',
    choixIcone: (nature: string, choix: string): string => `${nature === 'taille' ? 'taille' : 'icône'} ${choix === 'strict' ? 'fixe' : 'modifiable'}`,
    ancienKit: 'Le kit de règles de ce fichier est ancien : il n’a pas encore ce choix dans @icons. Mettez-le à jour.',
    layers: (noms: readonly string[], inconnus: number): string => (noms.length === 0 ? `${inconnus} layer${pluriel(inconnus)}` : `layer${pluriel(noms.length)} ${liste(noms)}`),
    champDeLaCarte: (champ: string): string => CHAMPS_DE_LA_CARTE[champ] ?? champ,
    champDeFigma: (champ: string): string => CHAMPS[champ] ?? champ,
    famille: (champ: string): string => (/padding/i.test(champ) ? 'padding' : /spacing|gap/i.test(champ) ? 'gap' : /radius/i.test(champ) ? 'radius' : /stroke|borderWidth/i.test(champ) ? 'stroke weight' : /width/i.test(champ) ? 'width' : /height/i.test(champ) ? 'height' : 'taille'),
    enDur: (champ: string): string => (champ === 'fills' || champ === 'strokes' ? 'couleur en dur' : 'valeur en dur'),
    propriete: 'Propriété',
    regle: 'Règle',
    duLayer: (champ: string, layer: string): string => `${champ} du layer ${layer}`,
    nePlusProposer: (layers: number): string => (layers === 0 ? 'Ne plus proposer' : layers > 1 ? `Ne plus proposer pour ces ${layers} layers` : 'Ne plus proposer pour ce layer'),
    pied: (cartes: number, layers: number, blocs: number, regles: number, valeurs: number, cachees: { readonly dans: number; readonly element: string } | null = null, remplies = 0): { readonly gras: string; readonly suite: string } => ({
      gras: `${cartes} correction${pluriel(cartes)}`,
      suite: ` cochée${pluriel(cartes)}${dontDans(cachees)}${layers > 0 ? `, ${layers} layer${pluriel(layers)}` : ''}${blocs > 0 ? `, ${blocs} bloc${pluriel(blocs)} de règles` : ''}${regles > 0 ? `, ${regles} règle${pluriel(regles)}` : ''}${remplies > 0 ? `, ${remplies} règle${pluriel(remplies)} remplie${pluriel(remplies)}` : ''}${valeurs > 0 ? `, ${valeurs} valeur${pluriel(valeurs)} de variante` : ''}`,
    }),
    piedDeLaCopie: (liaisons: number, cachees: { readonly dans: number; readonly element: string } | null = null): { readonly gras: string; readonly suite: string } => ({ gras: `${liaisons} liaison${pluriel(liaisons)}`, suite: ` cochée${pluriel(liaisons)}${dontDans(cachees)}` }),
    aucuneCochee: 'Aucune correction cochée',
    toutCocher: 'Tout cocher',
    toutDecocher: 'Tout décocher',
    appliquer: 'Appliquer',
    appliquerTout: 'Appliquer tout',
    // Le bouton d'une carte de liaisons dit combien de liaisons il écrit ; une carte à une ligne garde « Appliquer ».
    appliquerLiaisons: (nombre: number): string => `Appliquer ${nombre} liaison${pluriel(nombre)}`,
    appliquerDeNouveau: 'Appliquer de nouveau',
    // Les colonnes de l'encart d'une carte appliquée, et celles qui nomment la ligne : la variante ou le layer.
    avantAppliquee: 'Avant',
    maintenant: 'Maintenant',
    colonneVariante: 'Variante',
    colonneLayer: 'Layer',
    appliquerLaCarte: (carte: string): string => `Appliquer : ${carte}`,
    ecritureEnCours: (liaisons: number): string => `Écriture de ${liaisons} liaison${pluriel(liaisons)} en cours.`,
    ecritureSansLiaison: 'Écriture en cours.',
    ctrlZ: 'Ctrl+Z dans Figma défait ce lot.',
  },
};
