/**
 * Les données de l'état des cartes d'alias d'un fichier en structure libre (P58, 9.2 à 9.5) : une correction qui fait perdre un contraste, deux
 * dossiers d'un même composant dans une carte, un mode croisé et une question à plus de 12 candidates. Les constats sortent des vrais
 * contrôles du kit, sur des collections et des noms inventés ; l'explorateur reprend les mêmes variables sous les mêmes identifiants.
 */
const { compiler, constructeur, alias, couleur } = require('../etats/aide.cjs');

const { controlerLesAliasAttendus, controlerLesModesCroises, poserLesEffetsDAlias } =
  compiler(require('path').resolve(__dirname, '../../../kit/src/controles/index.ts'), 'galerie-structure-libre');

const MODES = [['ambiance:clair', 'clair'], ['ambiance:sombre', 'sombre']];
const variable = (collection, nom, valeurs) => ({ cle: `${collection}/${nom}`, nom, collection, type: 'COLOR', etat: 'presente', valeurs });
const hex = (texte) => ({ r: parseInt(texte.slice(1, 3), 16) / 255, g: parseInt(texte.slice(3, 5), 16) / 255, b: parseInt(texte.slice(5, 7), 16) / 255, a: 1 });
const teinte = (nom, valeur) => variable('teintes', nom, { 'teintes:v': { valeur: hex(valeur) } });
const vers = (clair, sombre) => ({
  'ambiance:clair': clair.startsWith('#') ? { valeur: hex(clair) } : { alias: `teintes/${clair}` },
  'ambiance:sombre': sombre.startsWith('#') ? { valeur: hex(sombre) } : { alias: `teintes/${sombre}` },
});

const NUANCES = ['100', '200', '300', '400', '500', '600'];
const CLAIRS = ['#e8f1ff', '#c4dbff', '#8fb9ff', '#4d8dff', '#1f63e0', '#123f94'];
const SOMBRES = ['#0d1830', '#16294f', '#234583', '#3a6cc4', '#6f9cec', '#c9dcff'];
const TEINTES = [
  ...NUANCES.map((nuance, rang) => teinte(`clair/bleu/${nuance}`, CLAIRS[rang])),
  ...NUANCES.map((nuance, rang) => teinte(`sombre/bleu/${nuance}`, SOMBRES[rang])),
  ...Array.from({ length: 13 }, (_, rang) => teinte(`reperes/gris-${rang + 1}`, '#777777')),
];
const AMBIANCE = [
  ...NUANCES.map((nuance) => variable('ambiance', `fond/${nuance}`, vers(`clair/bleu/${nuance}`, `sombre/bleu/${nuance}`))),
  // Le mode sombre cite le dossier clair ; revenir au dossier sombre ferait perdre au texte son contraste avec son fond.
  variable('ambiance', 'lien/fond', vers('clair/bleu/600', 'sombre/bleu/200')),
  variable('ambiance', 'lien/texte', vers('clair/bleu/100', 'clair/bleu/100')),
  variable('ambiance', 'lien/survol', vers('clair/bleu/500', 'clair/bleu/500')),
  // Deux dossiers d'un même composant, aux valeurs saisies à la main.
  variable('ambiance', 'bouton/plein/fond', vers('clair/bleu/600', 'sombre/bleu/600')),
  variable('ambiance', 'bouton/plein/texte', vers('#e8f1ff', '#0d1830')),
  variable('ambiance', 'bouton/contour/trait', vers('#1f63e0', '#6f9cec')),
  variable('ambiance', 'bouton/contour/texte', vers('#123f94', '#c9dcff')),
  // Treize teintes portent cette valeur, et aucune voisine ne les départage.
  variable('ambiance', 'separateur/trait', vers('#777777', '#777777')),
];
/** Les composants d'un fichier dont le designer a coché le dossier `pieces` : trois ont le même fond du mauvais mode, « carton » a trois défauts. */
const PIECES = [
  ...['fond', 'ligne', 'signe'].flatMap((usage) => NUANCES.map((nuance) => variable('ambiance', `${usage}/${nuance}`, vers(`clair/bleu/${nuance}`, `sombre/bleu/${nuance}`)))),
  ...['badge', 'onglet', 'puce'].map((nom) => variable('ambiance', `pieces/${nom}/fond`, vers('clair/bleu/200', 'clair/bleu/200'))),
  variable('ambiance', 'pieces/carton/fond', vers('clair/bleu/300', 'clair/bleu/300')),
  variable('ambiance', 'pieces/carton/texte', vers('#123f94', '#c9dcff')),
  variable('ambiance', 'pieces/carton/trait', vers('#1f63e0', '#6f9cec')),
  variable('ambiance', 'pieces/carton/ombre', vers('#3b2a5c', '#a58fd0')),
  variable('ambiance', 'pieces/carton/reflet', vers('#5c2a3b', '#d08fa5')),
];
const DOSSIER_DES_PIECES = { collection: 'ambiance', dossier: 'pieces' };
const DOSSIERS_PROPOSES = [{ ...DOSSIER_DES_PIECES, sousDossiers: 4 }, { collection: 'mesures', dossier: 'gabarits', sousDossiers: 4 }];

const catalogue = {
  version: 1, architecture: 'libre', library: null,
  collections: [
    { cle: 'ambiance', nom: 'ambiance', role: null, etat: 'lue', modes: MODES.map(([id, nom]) => ({ id, nom })) },
    { cle: 'teintes', nom: 'teintes', role: null, etat: 'lue', modes: [{ id: 'teintes:v', nom: 'valeur' }] },
  ],
  variables: [...TEINTES, ...AMBIANCE],
};

const REGLE = { source: 'ambiance', cible: 'teintes', type: 'COLOR' };
function constatsDe(lu, dossiers = [], regles = [REGLE]) {
  const constats = [...controlerLesModesCroises(lu), ...controlerLesAliasAttendus(lu, regles)];
  poserLesEffetsDAlias(lu, constats, dossiers);
  return constats;
}

/** Le relevé de l'explorateur : les mêmes variables, dont les valeurs se rangent par nom de mode. */
function releveLibre(lu = catalogue) {
  const c = constructeur('Projet libre');
  for (const collection of lu.collections) c.collection(collection.cle, collection.nom, collection.modes.map(m => m.nom));
  const nomDuMode = Object.fromEntries(lu.collections.flatMap(c => c.modes.map(m => [m.id, m.nom])));
  const enHex = (teinteLue) => `#${['r', 'g', 'b'].map((canal) => Math.round(teinteLue[canal] * 255).toString(16).padStart(2, '0')).join('')}`;
  for (const { cle, nom, collection, valeurs, scopes } of lu.variables) {
    c.variable(cle, collection, nom, 'COLOR', Object.fromEntries(Object.entries(valeurs).map(([mode, entree]) => [nomDuMode[mode], entree.alias === undefined ? couleur(enHex(entree.valeur)) : alias(entree.alias)])), { cle, ...(scopes ? { scopes } : {}) });
  }
  return { ...c.releve(), luA: new Date(2026, 0, 1, 14, 0).getTime() };
}

/** Ce que le sandbox répond : ces constats, et les corrections de chacun. */
const reponseDe = (constats, plus = {}) => ({ type: 'structure', demande: 1, constats, corrections: constats.flatMap((constat) => constat.corrections ?? []), ignores: { constats: [], roles: [] }, ...plus });
const reponse = reponseDe(constatsDe(catalogue));

/** Le fichier à composants : `choisis` est la réponse à la question des dossiers, `null` avant elle ; `sans` retire les constats d'un composant déjà répondu. */
const cataloguePieces = { ...catalogue, variables: [...TEINTES, ...PIECES] };
const releveDesPieces = () => releveLibre(cataloguePieces);
function reponseDesPieces({ choisis = [DOSSIER_DES_PIECES], demande = 1, sans } = {}) {
  const constats = constatsDe(cataloguePieces, choisis ?? []).filter(({ faits }) => sans === undefined || !String(faits.variable).startsWith(`pieces/${sans}/`));
  return reponseDe(constats, { demande, reglesDAlias: [REGLE], dossiersDeComposants: { choisis, proposes: DOSSIERS_PROPOSES } });
}

module.exports = { releveLibre, reponse, releveDesPieces, reponseDesPieces, hex, variable, constatsDe, reponseDe };
