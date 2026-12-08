/**
 * Les états des mentions (P42, lot 3) : une par sorte et par rôle, dans la phrase ou le lieu d'une carte du panneau des constats, jouée
 * dans l'interface compilée. Les cartes sont celles de la maquette v3 (A, C92 dans Corrections ; B, C80, C, C49 et D, C42 dans À faire).
 * Les composants sont inventés (`tests/fixturesDePastille.ts`) : `Pastille`, sa pièce `.enveloppePastille`, ses dépendances
 * `Pictogramme`, `Medaillon` et `Cadre`, et `Etiquette` dont Type et Size valent Default. Chaque état porte un seul constat : la mention
 * est calculée par les fonctions du kit, côté sandbox pour les layers (`avecLesMentionsDeLayers`) et côté interface pour les variantes
 * et les modes.
 *
 * Deux états n'existent pas, faute d'une carte qui les cite. La pièce interne et la dépendance citées seules viennent de
 * `mentionDeComposantImbrique` ; les textes d'Architect qui parlent d'un composant interne (C87, C88) restent dans les textes qui citent
 * leur nom entre guillemets. La pièce et la dépendance se voient donc comme porteurs d'un layer (`m-layer-piece`,
 * `m-layer-dependance`, `m-layer-deux-porteurs`).
 *
 * Les états portent `cadre: 'panneau-520'` ou `'panneau-340'`, les deux largeurs du panneau dans la maquette : leur galerie ouvre une fenêtre qui
 * laisse au panneau cette largeur (`build-galerie.cjs`).
 */
const path = require('path');
const { IDENTITE, composantSansVariant, alertEnJeu } = require('../composant/donnees.cjs');
const { compiler, preferences, etroite, choisir, composant, apercu } = require('./aide.cjs');

const pastille = compiler(path.resolve(__dirname, '../../tests/fixturesDePastille.ts'), 'galerie-pastille');

/** La lecture de Pastille dans son jeu de 54 variants, et celle d'Etiquette dans son jeu de 4 ; Pastille seule n'a aucun variant. */
const lectureDe = (nom, variants) => ({ ...alertEnJeu, sujet: { ...alertEnJeu.sujet, nom, variant: variants[0].nom, variants } });
const lecturePastille = lectureDe('Pastille', pastille.variants);
const lectureEtiquette = lectureDe('Etiquette', pastille.variantsDEtiquette);
const lecturePastilleSeule = { ...composantSansVariant, sujet: { ...composantSansVariant.sujet, nom: 'Pastille' } };

/** Le sandbox calcule la mention du layer de chaque constat avant de l'envoyer. */
const constatsDe = (constat) => pastille.constatsDePastille([constat]);
const puceTout = { clic: '.puce-element[data-element="tout"]' };
const variantsDuLieu = { clic: '.carte-constat-ou button.mention-sujet' };

/** Ouvre le panneau des constats d'un composant qui n'a qu'un constat, et pose la carte. */
const carte = (lecture, constat, variants, ...apres) => [
  preferences(), etroite, choisir(lecture), composant(lecture), apercu(lecture),
  { message: { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsDe(constat), lecture: null, variants } },
  { message: { type: 'ignores', analyse: IDENTITE, constats: [] } }, { clic: '.bouton-panneau' }, puceTout, ...apres,
];

const etat = (id, titre, quand, regarder, atteinte, cadre = 'panneau-520') => ({ id, titre, quand, regarder, existe: true, atteinte, disposition: 'etroite', cadre });

const ETATS = [
  etat('m-composant', 'Mention, composant sans variants', 'Une carte du contraste cite un composant qui n’a aucun variant : Pastille seul.',
    'Le lieu dit « Pastille », sans valeur ni nombre, dans le violet du sujet. Le clic ne fait rien.',
    carte(lecturePastilleSeule, pastille.C49_TOUT, [{ id: lecturePastilleSeule.sujet.id, nom: 'Pastille' }])),
  etat('m-variante', 'Mention, une variante', 'Une carte cite une variante de Pastille, qui a quatre propriétés.',
    'Une pastille par valeur, dans l’ordre des propriétés du jeu ; la paire de Figma s’affiche au survol. Le clic ne fait rien.',
    carte(lecturePastille, pastille.C42, pastille.variants)),
  etat('m-variante-etroite', 'Mention, une variante, panneau de 340 px', 'La même carte dans un panneau de 340 px.',
    'La mention passe à la ligne entre deux valeurs, jamais au milieu d’une valeur.',
    carte(lecturePastille, pastille.C42, pastille.variants), 'panneau-340'),
  etat('m-variante-prefixe', 'Mention, valeur partagée par deux propriétés', 'Une carte cite la variante d’Etiquette dont Type et Size valent Default.',
    'Les deux valeurs s’écrivent Type=Default et Size=Default, le nom de la propriété plus discret ; jamais « Default » seul.',
    carte(lectureEtiquette, pastille.C42_ETIQUETTE, pastille.variantsDEtiquette)),
  etat('m-variantes-repliee', 'Mention, plusieurs variantes, repliée', 'Une carte cite 18 variantes de Pastille qui partagent « Ronde ».',
    'Le nombre porte un chevron qui pointe à droite ; aucune liste n’est visible sous la carte.',
    carte(lecturePastille, pastille.C80, pastille.variants)),
  etat('m-variantes-depliee', 'Mention, plusieurs variantes, dépliée', 'Le designer clique sur « 18 variantes ».',
    'Le chevron pointe vers le bas ; la liste montre trois variantes, puis « Voir les 15 autres ».',
    carte(lecturePastille, pastille.C80, pastille.variants, variantsDuLieu)),
  etat('m-variantes-toutes', 'Mention, toutes les variantes', 'Une carte du contraste ne nomme aucune variante : elle vise tout le jeu de Pastille.',
    'Le lieu dit « toutes les variantes » ; il n’a ni chevron ni liste.',
    carte(lecturePastille, pastille.C49_TOUT, pastille.variants)),
  etat('m-layer-sans-porteur', 'Mention, layer sans porteur', 'Une carte cite le texte « Libelle » du composant analysé.',
    'Une pastille grise : le signe du type de layer et son nom, aucun séparateur ni porteur.',
    carte(lecturePastille, pastille.C49, pastille.variants)),
  etat('m-layer-piece', 'Mention, layer porté par une pièce', 'Une carte cite le layer « Contour » que porte « .enveloppePastille ».',
    'Le porteur garde le lilas de la pièce dans la pastille du layer, suivi de « › » ; le layer reste gris.',
    carte(lecturePastille, pastille.C80, pastille.variants)),
  etat('m-layer-dependance', 'Mention, layer porté par une dépendance', 'La carte de Corrections lie le tracé « Trait » de la dépendance « Pictogramme ».',
    'Le porteur garde le gris de la dépendance, suivi de « › » ; le nom du layer porte le signe du type de layer. Les 8 variantes se déplient.',
    carte(lecturePastille, pastille.C92, pastille.variants)),
  etat('m-layer-deux-porteurs', 'Mention, layer à deux porteurs', 'La carte de Corrections lie « Trait » dans « Pictogramme » dans « .enveloppePastille ».',
    'Chaque porteur garde l’encre de son rôle, lilas puis gris ; un « › » suit chacun, dont le dernier devant le nom.',
    carte(lecturePastille, pastille.C92_DEUX_PORTEURS, pastille.variants)),
  etat('m-layer-deux-porteurs-etroit', 'Mention, layer à deux porteurs, panneau de 340 px', 'La même carte dans un panneau de 340 px.',
    'La ligne se coupe après un « › », jamais dans un porteur ni dans le nom.',
    carte(lecturePastille, pastille.C92_DEUX_PORTEURS, pastille.variants), 'panneau-340'),
  etat('m-layer-abrege', 'Mention, layer aux porteurs abrégés', 'La carte de Corrections lie « Trait » dans quatre porteurs imbriqués.',
    'Le premier porteur, « … », le dernier ; le chemin complet s’affiche au survol.',
    carte(lecturePastille, pastille.C92_ABREGE, pastille.variants)),
  etat('m-mode', 'Mention, mode', 'Une carte du contraste cite le mode « Dark » de la collection Theme.',
    'Une pastille bleu pâle dans la phrase ; la collection s’affiche au survol. Une collection à un seul mode n’est jamais citée.',
    carte(lecturePastille, pastille.C49, pastille.variants)),
];

module.exports = { ETATS };
