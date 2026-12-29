/** Les écrans C95, C96 et les genres physiques de C63 sur des valeurs inventées, calculés par les contrôles du kit et rendus par les cartes du plugin. */
const path = require('path');
const { correctionsDe, compiler, constructeur, alias, nombre, couleur, preferences, releve } = require('./aide.cjs');
const { messages, bilans } = require('../nomenclature/donnees.cjs');
const { controlerLesStyles } = compiler(path.resolve(__dirname, '../../../kit/src/controles/styles.ts'), 'galerie-styles');
const { controlerLesGenresPhysiques } = compiler(path.resolve(__dirname, '../../../kit/src/controles/structure.ts'), 'galerie-genres-physiques');
const { controlerLesPairesDeGroupes } = compiler(path.resolve(__dirname, '../../../kit/src/controles/pairesDeGroupes.ts'), 'galerie-paires-de-groupes');
const { controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesJeuxDeStyles } = compiler(path.resolve(__dirname, '../../../kit/src/controles/jeuxDeStyles.ts'), 'galerie-jeux-de-styles');

const { controlerLesCouleursConfondues } = compiler(path.resolve(__dirname, '../../../kit/src/controles/couleursConfondues.ts'), 'galerie-couleurs-confondues');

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

function donneesDuReleve(lu = catalogue) {
  const fichier = constructeur('Atelier des styles');
  for (const collection of lu.collections.filter(({ etat }) => etat === 'lue')) fichier.collection(collection.cle, collection.nom, collection.modes.map(({ nom }) => nom));
  for (const variable of lu.variables.filter(({ etat }) => etat === 'presente')) {
    const collection = lu.collections.find(({ cle }) => cle === variable.collection);
    const valeurs = Object.fromEntries(collection.modes.flatMap(({ id, nom }) => {
      const valeur = variable.valeurs[id];
      if (!valeur) return [];
      if ('alias' in valeur) return [[nom, alias(valeur.alias)]];
      return [[nom, variable.type === 'COLOR' ? couleur(valeur.valeur, valeur.a ?? 1) : variable.type === 'STRING' ? { nature: 'texte', texte: valeur.valeur } : nombre(valeur.valeur)]];
    }));
    fichier.variable(variable.cle, variable.collection, variable.nom, variable.type, valeurs);
  }
  return fichier.releve();
}

/**
 * Un fichier hors UCM dont deux variables portent un genre de C63 que la lecture du fichier produit : un alias vers une variable
 * absente et une variable sans valeur pour le mode Tablette. Une cible non lue n'a pas de collection au catalogue : ni `library-inactive`
 * ni `cible-inaccessible` ne sortent d'une lecture, ils n'ont donc pas d'état ici.
 */
const catalogueDefaillant = {
  ...catalogue,
  variables: [
    ...catalogue.variables,
    { cle: 'couleurs:fonds/accent', nom: 'fonds/accent', collection: 'couleurs', type: 'COLOR', etat: 'presente', valeurs: { clair: { alias: 'couleurs:disparue' } } },
    { cle: 'mesures:espaces/moyen', nom: 'espaces/moyen', collection: 'mesures', type: 'FLOAT', etat: 'presente', valeurs: { bureau: { valeur: 24 } } },
  ],
};
const constatsPhysiques = () => controlerLesGenresPhysiques(catalogueDefaillant);

/**
 * Les règles d'alias de la Configuration (P46, 5.7-C) : Mode doit suivre Couleurs. `lien/visite` garde la valeur de `bleu/500` dans ses deux
 * modes (une correction par mode) ; `lien/rose` n'a aucune variable de même valeur dans Couleurs.
 */
const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const catalogueDeRegle = {
  version: 1, library: null, architecture: 'libre',
  collections: [
    { cle: 'couleurs-regle', nom: 'Couleurs', role: null, modes: [{ id: 'valeur', nom: 'Valeur' }], etat: 'lue' },
    { cle: 'mode-regle', nom: 'Mode', role: null, modes: [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }], etat: 'lue' },
  ],
  variables: [
    { cle: 'bleu', nom: 'bleu/500', collection: 'couleurs-regle', type: 'COLOR', etat: 'presente', valeurs: { valeur: { valeur: BLEU } } },
    { cle: 'gris', nom: 'gris/100', collection: 'couleurs-regle', type: 'COLOR', etat: 'presente', valeurs: { valeur: { valeur: GRIS } } },
    { cle: 'fond', nom: 'fond', collection: 'mode-regle', type: 'COLOR', etat: 'presente', valeurs: { clair: { alias: 'gris' }, sombre: { alias: 'gris' } } },
    { cle: 'visite', nom: 'lien/visite', collection: 'mode-regle', type: 'COLOR', etat: 'presente', valeurs: { clair: { valeur: BLEU }, sombre: { valeur: BLEU } } },
  ],
};
const sansBleu = { ...catalogueDeRegle, variables: catalogueDeRegle.variables.map((variable) => (variable.cle === 'visite' ? { ...variable, valeurs: { clair: { valeur: { r: 1, g: 0, b: 0.5, a: 1 } }, sombre: { valeur: { r: 1, g: 0, b: 0.5, a: 1 } } } } : variable)) };
const hexa = (c) => `#${[c.r, c.g, c.b].map((canal) => Math.round(canal * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const enHexa = (lu) => ({ ...lu, variables: lu.variables.map((variable) => ({ ...variable, valeurs: Object.fromEntries(Object.entries(variable.valeurs).map(([mode, valeur]) => [mode, 'valeur' in valeur ? { valeur: hexa(valeur.valeur), a: valeur.valeur.a ?? 1 } : valeur])) })) });
const modesDeMarque = ['marque-a', 'marque-b', 'marque-c', 'marque-d'].map((nom) => ({ id: nom, nom }));
const catalogueDeuxCibles = {
  ...catalogueDeRegle,
  collections: catalogueDeRegle.collections.map((c) => c.nom === 'Mode' ? { ...c, modes: modesDeMarque } : c),
  variables: [
    ...catalogueDeRegle.variables.filter((v) => v.collection !== 'mode-regle'),
    ...['lien/visite', 'fond/accent', 'bordure/forte'].map((nom, rang) => ({
      cle: `deux-cibles-${rang}`, nom, collection: 'mode-regle', type: 'COLOR', etat: 'presente',
      valeurs: Object.fromEntries(modesDeMarque.map(({ id }, index) => [id, (rang < 2 ? index === 3 : index === 1 || index === 2) ? { valeur: rang === 0 ? BLEU : { r: 1, g: 0, b: 0.5, a: 1 } } : { alias: 'gris' }])),
    })),
  ],
};
const REGLE = { source: 'Mode', cible: 'Couleurs', type: 'COLOR' };

function ouvrirUneRegle(lu, regles = [REGLE]) {
  const constats = controlerLesGenresPhysiques(lu, regles);
  const corrections = constats.flatMap((constat) => (constat.correction ? [constat.correction] : constat.corrections ?? []));
  return [
    preferences(), releve(donneesDuReleve(enHexa(lu))),
    { message: { type: 'declaration', architecture: 'absente' } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections, ignores: { constats: [], roles: [] }, reglesDAlias: regles }, attendre: '#panneau-a-appliquer [data-element] .carte-constat' },
  ];
}

/**
 * La question d'un dossier hors règle : la règle Mise en page vers Tailles est cochée, les 24 variables du dossier `texte` n'ont aucun alias
 * alors que 150 des 162 autres en ont un, comme la library de la maquette 8.9 de P58.
 */
const dePage = (cle, nom, valeurs) => ({ cle, nom, collection: 'page-dossier', type: 'FLOAT', etat: 'presente', valeurs: { bureau: valeurs } });
const catalogueDeDossier = {
  version: 1, library: null, architecture: 'libre',
  collections: [
    { cle: 'tailles-dossier', nom: 'Tailles', role: null, modes: [{ id: 'valeur', nom: 'Valeur' }], etat: 'lue' },
    { cle: 'page-dossier', nom: 'Mise en page', role: null, modes: [{ id: 'bureau', nom: 'Bureau' }], etat: 'lue' },
  ],
  variables: [
    { cle: 'taille-4', nom: 'taille/4', collection: 'tailles-dossier', type: 'FLOAT', etat: 'presente', valeurs: { valeur: { valeur: 4 } } },
    ...Array.from({ length: 24 }, (_, rang) => dePage(`texte-${rang}`, `texte/taille-${rang + 1}`, { valeur: 100 + rang })),
    ...Array.from({ length: 162 }, (_, rang) => dePage(`espaces-${rang}`, `espaces/pas-${rang + 1}`, rang < 150 ? { alias: 'taille-4' } : { valeur: 300 + rang })),
  ],
};
const REGLE_DE_PAGE = { source: 'Mise en page', cible: 'Tailles', type: null };

function ouvrirUnDossierHorsRegle() {
  const constats = controlerLesGenresPhysiques(catalogueDeDossier, [REGLE_DE_PAGE]);
  return [
    preferences(), releve(donneesDuReleve(catalogueDeDossier)),
    { message: { type: 'declaration', architecture: 'absente' } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [] }, reglesDAlias: [REGLE_DE_PAGE] }, attendre: '#panneau-a-appliquer [data-element] .carte-constat' },
  ];
}

/**
 * Les paires de groupes de la Configuration (P46, 5.7-D) : Mode/clair et Mode/sombre sont comparés. `sombre/degrade/debut` est un alias de
 * `clair/primaire` ; `sombre/puce/inactive` n'a pas d'homologue dans clair, dont `puce/non-choisie` est le nom le plus proche.
 */
const unMode = [{ id: 'valeur', nom: 'Valeur' }];
const dansMode = (cle, nom, valeurs = { valeur: { valeur: BLEU } }) => ({ cle, nom, collection: 'mode-paire', type: 'COLOR', etat: 'presente', valeurs });
const cataloguePaire = {
  version: 1, library: null, architecture: 'libre', collections: [{ cle: 'mode-paire', nom: 'Mode', role: null, modes: unMode, etat: 'lue' }],
  variables: [
    dansMode('c-primaire', 'clair/primaire'), dansMode('s-primaire', 'sombre/primaire'), dansMode('c-debut', 'clair/degrade/debut'),
    dansMode('s-debut', 'sombre/degrade/debut', { valeur: { alias: 'c-primaire' } }), dansMode('c-puce', 'clair/puce/non-choisie'), dansMode('s-puce', 'sombre/puce/inactive'),
  ],
};
const COMPARER = { collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };

function ouvrirDesPaires(choix) {
  const constats = controlerLesPairesDeGroupes(cataloguePaire, choix);
  return [
    preferences(), releve(donneesDuReleve(enHexa(cataloguePaire))),
    { message: { type: 'declaration', architecture: 'absente' } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [] } }, attendre: '#panneau-a-appliquer [data-element] .carte-constat' },
  ];
}

/**
 * Les jeux de styles et les textes des variables de la Configuration (P46, 5.14) : la graisse de Tablette/Titre/Grand est Regular, celle de
 * Bureau et de Mobile est Bold ; le texte de Contenu/bouton/envoyer finit par une espace en mode Clair.
 */
const catalogueDeJeux = {
  version: 1, library: null, architecture: 'libre', collections: [{ cle: 'textes', nom: 'Textes', role: null, modes: [{ id: 'clair', nom: 'Clair' }, { id: 'sombre', nom: 'Sombre' }], etat: 'lue' }],
  variables: [{ cle: 'textes:envoyer', nom: 'Contenu/bouton/envoyer', collection: 'textes', type: 'STRING', etat: 'presente', valeurs: { clair: { valeur: 'Envoyer ' }, sombre: { valeur: 'Envoyer' } } }],
};
const unStyleDuJeu = (dossier, graisse) => ({ sorte: 'texte', id: `jeu:${dossier}`, nom: `${dossier}/Titre/Grand`, famille: 'Famille X', graisse, taille: 27, interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [] });
const stylesDuJeu = [unStyleDuJeu('Bureau', 'Bold'), unStyleDuJeu('Tablette', 'Regular'), unStyleDuJeu('Mobile', 'Bold')];
const CHOIX_DES_JEUX = { champs: ['graisse'], espaces: true, exceptions: [] };

function ouvrirDesJeux() {
  const constats = [...controlerLesJeuxDeStyles(stylesDuJeu, CHOIX_DES_JEUX), ...controlerLesEspaces(catalogueDeJeux, CHOIX_DES_JEUX)];
  return [
    preferences(), releve(donneesDuReleve(catalogueDeJeux)),
    { message: { type: 'declaration', architecture: 'absente' } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [] } }, attendre: '#panneau-a-appliquer [data-element] .carte-constat' },
  ];
}

/** Les écarts gardés (5.17) : le constat rendu avec `garde: 'oui'` quitte les cartes à faire pour la section Gardés. */
const estGarde = (constat) => constat.faits.garde === 'oui';
function ouvrirDesEcartsGardes(lu, tous) {
  const constats = tous.filter((constat) => !estGarde(constat));
  const gardes = tous.filter(estGarde);
  return [
    preferences(), releve(donneesDuReleve(lu)),
    { message: { type: 'declaration', architecture: 'absente' } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [], gardes } }, attendre: '#panneau-a-appliquer [data-element="gardes"]' },
  ];
}

/** Une règle d'alias dont deux variables de Couleurs ont la valeur saisie de lien/visite dans les deux modes : la carte pose la question. */
const avecDeuxBleus = {
  ...catalogueDeRegle,
  variables: [...catalogueDeRegle.variables, { cle: 'azur', nom: 'azur/500', collection: 'couleurs-regle', type: 'COLOR', etat: 'presente', valeurs: { valeur: { valeur: BLEU } } }],
};

function ouvrir(styles, architecture, declaration = architecture, physiques = false) {
  const lu = physiques ? catalogueDefaillant : catalogue;
  const constats = [...(physiques ? constatsPhysiques() : []), ...controlerLesStyles({ styles, catalogue: lu, architecture })];
  return [
    preferences(), releve(donneesDuReleve(lu)),
    { message: { type: 'declaration', architecture: declaration } },
    { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [] } }, attendre: constats.length > 0 ? '#panneau-a-appliquer [data-element] .carte-constat' : '#panneau-a-appliquer .section-element' },
  ];
}

/** Deux noms de style rangés par écran, dont les tailles suivent des variables, et quatre ombres dont aucune variable n'a la couleur. */
function ouvrirParEcran() {
  const unStyle = (dossier, nom, taille) => ({ ...titre, id: `ecran:${dossier}/${nom}`, nom: `${dossier}/${nom}`, taille, interligne: undefined, espacement: undefined, liees: ['fontFamily', 'fontStyle'] });
  const uneOmbre = (nom, a) => ({ ...ombre, id: `ecran:${nom}`, nom, effets: [{ ...ombre.effets[0], couleur: { r: 0, g: 0, b: 0, a } }] });
  const lu = { ...catalogue, variables: catalogue.variables.filter(({ nom }) => nom === 'texte/titre-taille' || nom === 'texte/corps-taille') };
  const styles = [
    unStyle('Bureau', 'Titre/Grand', 27), unStyle('Tablette', 'Titre/Grand', 25), unStyle('Bureau', 'Corps/Normal', 19), unStyle('Tablette', 'Corps/Normal', 17),
    uneOmbre('Carte', 0.12), uneOmbre('Menu', 0.16), uneOmbre('Panneau', 0.16), uneOmbre('Fenetre', 0.25),
  ];
  const constats = controlerLesStyles({ styles, catalogue: lu, architecture: 'libre', choixDesJeux: { champs: [], espaces: false, exceptions: [] } });
  return [
    preferences(), releve(donneesDuReleve(lu)), { message: { type: 'declaration', architecture: 'libre' } }, { message: messages.initial(true) }, { message: messages.bilan(1, bilans.rienAFaire) },
    { message: { type: 'structure', demande: 1, constats, corrections: correctionsDe(constats), ignores: { constats: [], roles: [] } }, attendre: '#panneau-a-appliquer [data-element="textes"] .carte-constat' },
  ];
}

const modesTransparents = ['marque-a', 'marque-b', 'marque-c', 'marque-d'];
const catalogueTransparent = { version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'mode-transparent', nom: 'Mode', role: null, etat: 'lue', modes: modesTransparents.map(id => ({ id, nom: id })) }],
  variables: [{ cle: 'bordure-assistant', nom: 'bordure/assistant', collection: 'mode-transparent', type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modesTransparents.map(id => [id, { valeur: { r: 0, g: 0, b: 1, a: 0 } }])) }],
};
/** Trois dossiers de messages dont la bordure, le fond et le texte sont blancs dans la marque neutre. */
const catalogueConfondu = { version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'marques', nom: 'Marques', role: null, etat: 'lue', modes: ['rouge', 'verte', 'neutre'].map((id) => ({ id, nom: id })) }],
  variables: ['info', 'erreur', 'succes'].flatMap((dossier) => ['bordure', 'fond', 'texte'].map((nom) => ({ cle: `${dossier}-${nom}`, nom: `message/${dossier}/${nom}`, collection: 'marques', type: 'COLOR', etat: 'presente',
    valeurs: Object.fromEntries(['rouge', 'verte', 'neutre'].map((id) => { const v = nom === 'fond' || id === 'neutre' ? 1 : 0.1; return [id, { valeur: { r: v, g: v, b: v, a: 1 } }]; })) }))),
};
const ETATS = [
  {
    id: 't-hors-ucm-sans-constat', titre: 'Structure libre, aucun constat', quand: 'Le fichier sans déclaration UCM ne porte aucun style en dur ni défaut physique.',
    regarder: 'Structure libre et Changer précèdent Constats. Les sections Textes et Ombres montrent leur état vide. Règles ne paraît pas. Changer ouvre la Configuration.',
    existe: true, atteinte: ouvrir([], 'libre', 'absente'),
  },
  {
    id: 't-style-texte-libre', titre: 'Styles, texte en structure libre', quand: 'Le style Bureau/Titre/Grand garde trois champs en dur.',
    regarder: 'Sous Structure libre et Changer, Textes montre la taille 27 px, l’interligne 39 px et l’espacement 0,7 px. La taille montre trois variables puis Voir 1 autre variable. La publication reste possible.',
    existe: true, atteinte: ouvrir([titre], 'libre'),
  },
  {
    id: 't-style-texte-ucm', titre: 'Styles, texte en structure UCM', quand: 'Le même style de texte appartient à un fichier déclaré UCM.',
    regarder: 'Sous Structure UCM et Changer, Constats et Règles restent visibles. Textes montre le refus de publication au-dessus des trois champs. Chaque candidate garde sa collection et son mode. Le repli de la taille garde la quatrième variable.',
    existe: true, atteinte: ouvrir([titre], 'ucm'),
  },
  {
    id: 't-style-ombre-ucm', titre: 'Styles, couleur d’une ombre en structure UCM', quand: 'Mobile/Ombre/Douce ne garde que sa couleur en dur.',
    regarder: 'Ombres montre seulement Couleur, #24364A en dur, avec deux variables du mode Clair de Couleurs. Le refus de publication précède le champ.',
    existe: true, atteinte: ouvrir([ombre], 'ucm'),
  },
  {
    id: 't-styles-dossiers', titre: 'Styles, dossiers en structure libre', quand: 'Deux textes et une ombre gardent leurs dossiers Bureau, Tablette et Mobile.',
    regarder: 'Textes compte deux cartes et Ombres une carte sous Structure libre et Changer. Les chemins des styles restent entiers. La taille du titre Tablette vaut 25 px, sa candidate indique le mode Tablette.',
    existe: true, atteinte: ouvrir(dossiers, 'libre'),
  },
  {
    id: 't-styles-hors-ucm', titre: 'Styles, fichier sans déclaration', quand: 'Le fichier sans déclaration UCM contient le titre et l’ombre.',
    regarder: 'Structure libre et Changer précèdent Constats. Règles ne paraît pas. Constats montre les cartes de Textes et Ombres, sans autre catégorie.',
    existe: true, atteinte: ouvrir([titre, ombre], 'libre', 'absente'),
  },
  {
    id: 't-genres-physiques-hors-ucm', titre: 'Fichier sans déclaration, défauts physiques des variables', quand: 'Le fichier sans déclaration UCM contient deux variables en défaut et le titre aux champs en dur.',
    regarder: 'Sous Structure libre et Changer, Constats montre Alias avec une carte et Modes avec une carte, avant Textes. La carte d’alias dit que le token est lié à une variable introuvable. La carte de Modes dit que le token n’a pas de valeur en Tablette. Les chemins des variables ne portent aucune pastille de collection ni de rôle. Règles ne paraît pas. Aucune carte n’a de case, de bouton Ignorer ni de correction.',
    existe: true, atteinte: ouvrir([titre], 'libre', 'absente', true),
  },
  {
    id: 't-regle-d-alias-deux-cibles', titre: 'Règle d’alias, deux cibles et deux groupes de modes', quand: 'Mode admet Couleurs et Mode. Trois variables gardent des valeurs saisies.',
    regarder: 'Alias range les questions, puis À corriger, puis les corrections. La règle du fichier se dit une fois en tête de section. Les titres et les réponses citent Couleurs ou Mode.',
    existe: true, atteinte: ouvrirUneRegle(catalogueDeuxCibles, [REGLE, { ...REGLE, cible: 'Mode' }]),
  },
  {
    id: 't-regle-d-alias-hors-ucm', titre: 'Règle d’alias cochée, valeur saisie dans deux modes', quand: 'La règle « Chaque couleur de Mode est un alias d’une variable de Couleurs » est cochée ; lien/visite garde la valeur de bleu/500 dans clair et sombre.',
    regarder: 'Alias compte une carte de correction, « 1 couleur à relier à Couleurs », avec « La couleur reste identique à l’écran. » et une ligne cochée pour lien/visite. En tête de section, « Une règle d’alias s’applique dans ce fichier. » et Modifier. Aucun bouton Ignorer.',
    existe: true, atteinte: ouvrirUneRegle(catalogueDeRegle),
  },
  {
    id: 't-paires-de-groupes-hors-ucm', titre: 'Paire de groupes comparée, alias et noms d’un seul côté', quand: 'Mode/clair et Mode/sombre sont à Comparer ; sombre/degrade/debut est un alias de clair/primaire, puce/inactive et puce/non-choisie n’ont pas d’homologue.',
    regarder: 'Alias compte une carte sur le lien de sombre/degrade/debut vers clair, sans parler d’un choix du lecteur. Modes compte deux cartes, une par nom absent d’un groupe, avec Garder les noms actuels ou le geste équivalent. Aucun bouton Ignorer.',
    existe: true, atteinte: ouvrirDesPaires([COMPARER]),
  },
  {
    id: 't-jeux-de-styles-hors-ucm', titre: 'Jeu de styles et texte avec une espace', quand: 'Style de police est coché pour les jeux de styles, la règle des espaces est cochée ; Tablette/Titre/Grand est en Regular, Bureau et Mobile en Bold ; Contenu/bouton/envoyer finit par une espace en mode Clair.',
    regarder: 'Textes compte deux cartes. L’une nomme Tablette / Titre / Grand, avec une ligne décochée qui passe la graisse de Regular à Bold et le bouton Garder cette différence. L’autre nomme la variable Contenu / bouton / envoyer, avec une ligne cochée pour le mode Clair, le texte avec l’espace puis sans elle, et le bouton Garder cette espace. Aucun bouton Ignorer.',
    existe: true, atteinte: ouvrirDesJeux(),
  },
  {
    id: 't-regle-d-alias-plusieurs-candidates', titre: 'Règle d’alias cochée, deux variables de même valeur', quand: 'lien/visite garde la valeur de bleu/500 dans clair et sombre, et azur/500 a la même valeur dans Couleurs.',
    regarder: 'Alias compte une question, « 2 variables ont la couleur de visite », avec « Choisissez la variable à relier. La couleur reste identique. » et deux réponses, azur/500 et bleu/500, sans aucune cochée. Valider est grisé tant qu’aucune réponse n’est choisie.',
    existe: true, atteinte: ouvrirUneRegle(avecDeuxBleus),
  },
  {
    id: 't-dossier-hors-regle', titre: 'Dossier sans aucun alias, à trancher', quand: 'La règle Mise en page vers Tailles est cochée ; les 24 variables du dossier texte n’ont aucun alias vers Tailles, 150 des 162 autres en ont un.',
    regarder: 'Alias compte une question, « Le dossier texte n’est pas lié à Tailles », avec deux réponses, Ne plus signaler ce dossier et Contrôler les 24 variables, sans aucune cochée, et Valider grisé. Les douze autres variables sans lien ont leur carte à part.',
    existe: true, atteinte: ouvrirUnDossierHorsRegle(),
  },
  {
    id: 't-paire-gardee-hors-ucm', titre: 'Paire de groupes comparée, un lien gardé', quand: 'Mode/clair et Mode/sombre sont à Comparer ; le lien de sombre/degrade/debut est gardé, les deux noms d’un seul côté restent à vérifier.',
    regarder: 'Modes compte deux cartes à vérifier, avec Garder cette différence en bouton principal. Sous les constats, l’intertitre Gardés tels quels ouvre une carte à tête verte « Gardé tel quel » sur Mode/sombre/degrade/debut, dont le seul bouton est Ne plus garder. Alias ne compte plus de carte à faire.',
    existe: true, atteinte: ouvrirDesEcartsGardes(enHexa(cataloguePaire), controlerLesPairesDeGroupes(cataloguePaire, [{ ...COMPARER, exceptions: ['alias:sombre/degrade/debut'] }], { gardes: true })),
  },
  {
    id: 't-jeux-gardes-hors-ucm', titre: 'Jeu de styles gardé, texte avec une espace à corriger', quand: 'La graisse de Tablette/Titre/Grand est gardée ; Contenu/bouton/envoyer finit par une espace en mode Clair et reste à corriger.',
    regarder: 'Textes compte une carte sur Contenu / bouton / envoyer, avec une ligne cochée pour le mode Clair et le bouton Garder cette espace. Sous les constats, l’intertitre Gardés tels quels ouvre une carte à tête verte « Gardé tel quel » sur Tablette / Titre / Grand, dont le seul bouton est Ne plus garder.',
    existe: true, atteinte: ouvrirDesEcartsGardes(catalogueDeJeux, [
      ...controlerLesJeuxDeStyles(stylesDuJeu, { ...CHOIX_DES_JEUX, exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }] }, 'libre', { gardes: true }),
      ...controlerLesEspaces(catalogueDeJeux, CHOIX_DES_JEUX),
    ]),
  },
  {
    id: 't-regle-d-alias-sans-correction', titre: 'Règle d’alias cochée, valeur sans variable de même valeur', quand: 'lien/visite garde une couleur qu’aucune variable de Couleurs n’a.',
    regarder: 'La carte est À corriger : « 1 couleur absente de Couleurs », avec Garder la valeur et Choisir une variable.',
    existe: true, atteinte: ouvrirUneRegle(sansBleu),
  },
  {
    id: 't-style-sans-candidat', titre: 'Styles, champ sans variable de même valeur', quand: 'Seul l’espacement des lettres du titre reste en dur.',
    regarder: 'La carte dit « Aucune variable n’a cette valeur. UCM Exporter peut publier ce style ainsi. », liste la seule valeur 0,7 px et offre Garder la valeur.',
    existe: true, atteinte: ouvrir([{ ...titre, liees: [...titre.liees, 'fontSize', 'lineHeight'] }], 'libre'),
  },
  {
    id: 't-styles-par-ecran', titre: 'Styles, une question pour les styles rangés par écran', quand: 'Deux noms de style existent dans Bureau et Tablette, et des variables ont leurs tailles dans les modes de même nom.',
    regarder: 'Textes compte une seule question, « Les tailles de 2 styles sont écrites sans variable », sans réponse choisie. Les lignes montrent les valeurs qui changent dans un cadre sans mode. Ombres liste les quatre couleurs sans variable, une ligne par style.',
    existe: true, atteinte: ouvrirParEcran(),
  },
  {
    id: 't-style-lie-perime', titre: 'Styles, champs liés à des variables absentes du fichier', quand: 'Trois champs de Bureau/Titre/Grand lient des variables de l’ancienne library ; le fichier porte deux variables de même nom lu, en minuscules.',
    regarder: 'Textes montre une carte pour le style, avec trois lignes. La taille arrive cochée et dit Même valeur. ; l’interligne arrive décoché et montre 42 px puis 39 px ; l’espacement n’a pas de case et dit Aucune variable locale de même nom. Le geste dans Figma clôt la carte, et le pied compte deux corrections dont une cochée.',
    existe: true, atteinte: ouvrir([titreLie], 'ucm'),
  },
];

for (const gardee of [false, true]) {
  const choix = { champs: [], espaces: false, exceptions: gardee ? [{ transparente: 'Mode/bordure/assistant' }] : [] };
  const constats = controlerLesCouleursTransparentes(catalogueTransparent, choix, { gardes: true });
  const atteinte = ouvrirDesEcartsGardes(enHexa(catalogueTransparent), constats);
  atteinte[atteinte.length - 1].attendre = gardee ? '#panneau-a-appliquer [data-element="gardes"]' : '#panneau-a-appliquer [data-element="valeurs"] .carte-constat';
  ETATS.push({ id: gardee ? 't-couleur-transparente-gardee' : 't-couleur-transparente', titre: gardee ? 'Couleur transparente gardée' : 'Couleur transparente dans tous les modes', quand: 'Mode/bordure/assistant est transparente dans quatre modes.', regarder: gardee ? 'Gardés tels quels contient la couleur avec Ne plus garder.' : 'Valeurs contient une carte À vérifier avec Garder cette couleur et « Voir la variable » en tête.', existe: true, atteinte });
}
for (const gardee of [false, true]) {
  const exceptions = gardee ? ['info', 'erreur', 'succes'].map((dossier) => ({ confondues: `Marques/message/${dossier}`, mode: 'neutre' })) : [];
  const atteinte = ouvrirDesEcartsGardes(enHexa(catalogueConfondu), controlerLesCouleursConfondues(catalogueConfondu, { champs: [], espaces: false, exceptions }, { gardes: true }));
  atteinte[atteinte.length - 1].attendre = gardee ? '#panneau-a-appliquer [data-element="gardes"]' : '#panneau-a-appliquer [data-element="valeurs"] .carte-constat';
  ETATS.push({ id: gardee ? 't-couleurs-confondues-gardees' : 't-couleurs-confondues', titre: gardee ? 'Dossiers d’une seule couleur gardés' : 'Dossiers d’une seule couleur dans un mode', quand: 'Dans la marque neutre, la bordure, le fond et le texte de trois dossiers sont blancs.', regarder: gardee ? 'Gardés tels quels contient une carte avec les trois dossiers et Ne plus garder.' : 'Valeurs contient une carte À vérifier avec les trois dossiers, le mode neutre et Garder ces couleurs.', existe: true, atteinte });
}
module.exports = { ETATS };
