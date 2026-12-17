/** Les écrans C95 et C96 sur des valeurs inventées, calculés par le contrôle du kit et rendus par les cartes du plugin. */
const path = require('path');
const { compiler, constructeur, nombre, couleur, preferences, releve } = require('./aide.cjs');
const { messages, bilans } = require('../nomenclature/donnees.cjs');
const { controlerLesStyles } = compiler(path.resolve(__dirname, '../../../kit/src/controles/styles.ts'), 'galerie-styles');

const catalogue = {
  version: 1, library: null, architecture: 'libre',
  collections: [
    { cle: 'mesures', nom: 'Mise en page', role: null, modes: [{ id: 'bureau', nom: 'Bureau' }, { id: 'tablette', nom: 'Tablette' }], etat: 'lue' },
    { cle: 'couleurs', nom: 'Couleurs', role: null, modes: [{ id: 'clair', nom: 'Clair' }], etat: 'lue' },
  ],
  variables: [
    ...[
      ['texte/titre-taille', 27, 25], ['espaces/large', 27, 24], ['texte/accroche-taille', 27, 23], ['icones/grande-taille', 27, 22],
      ['texte/titre-interligne', 39, 36], ['texte/accroche-interligne', 39, 35], ['texte/corps-taille', 19, 17],
    ].map(([nom, bureau, tablette]) => ({ cle: `mesures:${nom}`, nom, collection: 'mesures', type: 'FLOAT', etat: 'presente', valeurs: { bureau: { valeur: bureau }, tablette: { valeur: tablette } } })),
    ...['ombre/douce', 'encre/discrete'].map((nom) => ({ cle: `couleurs:${nom}`, nom, collection: 'couleurs', type: 'COLOR', etat: 'presente', valeurs: { clair: { valeur: '#24364A' } } })),
  ],
};

const titre = {
  sorte: 'texte', id: 'style:titre', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 }, liees: ['fontFamily', 'fontStyle'],
};
const ombre = {
  sorte: 'ombre', id: 'style:ombre', nom: 'Mobile/Ombre/Douce',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 36 / 255, g: 54 / 255, b: 74 / 255, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }],
};
const dossiers = [
  { ...titre, id: 'style:corps', nom: 'Bureau/Corps/Normal', taille: 19, liees: [...titre.liees, 'lineHeight', 'letterSpacing'] },
  { ...titre, id: 'style:tablette', nom: 'Tablette/Titre/Grand', taille: 25, liees: [...titre.liees, 'lineHeight', 'letterSpacing'] },
  ombre,
];

const liee = (champ, nom) => ({ champ, variable: { id: `V:ancienne-${champ}`, cle: `cle-ancienne-${champ}`, nom, collection: 'Mise en page', type: 'FLOAT', distante: true } });
/** Un titre dont trois champs lient des variables d'une library que le fichier n'a plus : la taille vaut la variable locale de même nom, l'interligne non, l'espacement n'en a pas. */
const titreLie = {
  ...titre, id: 'style:titre-lie', nom: 'Bureau/Titre/Grand', interligne: { unite: 'PIXELS', valeur: 42 },
  liees: ['fontFamily', 'fontStyle', 'fontSize', 'lineHeight', 'letterSpacing'],
  liaisons: [liee('fontSize', 'Texte/Titre-Taille'), liee('lineHeight', 'Texte/Titre-Interligne'), liee('letterSpacing', 'Texte/Titre-Espacement')],
};

function donneesDuReleve() {
  const fichier = constructeur('Atelier des styles');
  for (const collection of catalogue.collections) fichier.collection(collection.cle, collection.nom, collection.modes.map(({ nom }) => nom));
  for (const variable of catalogue.variables) {
    const collection = catalogue.collections.find(({ cle }) => cle === variable.collection);
    const valeurs = Object.fromEntries(collection.modes.map(({ id, nom }) => [nom, variable.type === 'COLOR' ? couleur(variable.valeurs[id].valeur) : nombre(variable.valeurs[id].valeur)]));
    fichier.variable(variable.cle, variable.collection, variable.nom, variable.type, valeurs);
  }
  return fichier.releve();
}

function ouvrir(styles, architecture, declaration = architecture) {
  const constats = controlerLesStyles({ styles, catalogue, architecture });
  return [
    preferences(), releve(donneesDuReleve()),
    { message: { type: 'declaration', architecture: declaration } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: constats.flatMap((constat) => (constat.correction ? [constat.correction] : [])), ignores: { constats: [], roles: [] } }, attendre: '#panneau-a-appliquer [data-element] .carte-constat' },
  ];
}

const ETATS = [
  {
    id: 't-style-texte-libre', titre: 'Styles, texte en structure libre', quand: 'Le style Bureau/Titre/Grand garde trois champs en dur.',
    regarder: 'Sous l’alerte, Textes montre la taille 27 px, l’interligne 39 px et l’espacement 0,7 px. La taille montre trois variables puis Voir 1 autre variable. La publication reste possible.',
    existe: true, atteinte: ouvrir([titre], 'libre'),
  },
  {
    id: 't-style-texte-ucm', titre: 'Styles, texte en structure UCM', quand: 'Le même style de texte appartient à un fichier déclaré UCM.',
    regarder: 'Dans Constats, Textes montre le refus de publication au-dessus des trois champs. Chaque candidate garde sa collection et son mode. Le repli de la taille garde la quatrième variable.',
    existe: true, atteinte: ouvrir([titre], 'ucm'),
  },
  {
    id: 't-style-ombre-ucm', titre: 'Styles, couleur d’une ombre en structure UCM', quand: 'Mobile/Ombre/Douce ne garde que sa couleur en dur.',
    regarder: 'Ombres montre seulement Couleur, #24364A en dur, avec deux variables du mode Clair de Couleurs. Le refus de publication précède le champ.',
    existe: true, atteinte: ouvrir([ombre], 'ucm'),
  },
  {
    id: 't-styles-dossiers', titre: 'Styles, dossiers en structure libre', quand: 'Deux textes et une ombre gardent leurs dossiers Bureau, Tablette et Mobile.',
    regarder: 'Textes compte deux cartes et Ombres une carte sous l’alerte. Les chemins des styles restent entiers. La taille du titre Tablette vaut 25 px, sa candidate indique le mode Tablette.',
    existe: true, atteinte: ouvrir(dossiers, 'libre'),
  },
  {
    id: 't-styles-hors-ucm', titre: 'Styles, fichier sans déclaration', quand: 'Le fichier sans déclaration UCM contient le titre et l’ombre.',
    regarder: 'Sous l’alerte hors UCM, les onglets restent accessibles. Constats montre les cartes de Textes et Ombres, sans autre catégorie.',
    existe: true, atteinte: ouvrir([titre, ombre], 'libre', 'absente'),
  },
  {
    id: 't-style-sans-candidat', titre: 'Styles, champ sans variable de même valeur', quand: 'Seul l’espacement des lettres du titre reste en dur.',
    regarder: 'L’encart Espacement des lettres, 0,7 px en dur dit Aucune variable de même valeur. Aucune case ni action de liaison ne paraît.',
    existe: true, atteinte: ouvrir([{ ...titre, liees: [...titre.liees, 'fontSize', 'lineHeight'] }], 'libre'),
  },
  {
    id: 't-style-lie-perime', titre: 'Styles, champs liés à des variables absentes du fichier', quand: 'Trois champs de Bureau/Titre/Grand lient des variables de l’ancienne library ; le fichier porte deux variables de même nom lu, en minuscules.',
    regarder: 'Textes montre une carte pour le style, avec trois lignes. La taille arrive cochée et dit Même valeur. ; l’interligne arrive décoché et montre 42 px puis 39 px ; l’espacement n’a pas de case et dit Aucune variable locale de même nom. Le geste dans Figma clôt la carte, et le pied compte deux corrections dont une cochée.',
    existe: true, atteinte: ouvrir([titreLie], 'ucm'),
  },
];

module.exports = { ETATS };
