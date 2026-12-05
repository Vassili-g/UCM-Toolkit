/**
 * Les états des mentions (P42, lot 2) : une par sorte et par rôle, dans la phrase d'une carte, à 520 px et à 340 px.
 *
 * Aucune carte d'Architect ne cite encore une mention par `creerMention` du socle : le lot 3 (textes en morceaux, cartes de corrections
 * et de constats) les y pose. Ces états sont donc absents (`existe: false`) et nomment ce lot, comme la loi de la galerie l'exige.
 * Le lot 3 les rend atteignables : chacun joue alors le message qui amène la carte, avec une mention construite par les fonctions du
 * kit (`mentionDeVariantes`, `mentionDeLayer`, `mentionDeMode`, `mentionDeComposantImbrique`) sur les composants inventés `Pastille`,
 * `.enveloppePastille`, `Pictogramme`, `Trait` et `Etiquette` (Type et Size à Default).
 */
const LOT = 'Lot 3';
const REGARDER_LA_PASTILLE = 'La pastille suit le rôle : violet pour le composant et ses variantes, contour lilas sans fond pour la pièce, gris pour la dépendance et le layer, bleu pâle pour le mode. Le signe du kit précède le nom.';

const etat = (id, titre, quand, regarder = REGARDER_LA_PASTILLE) => ({ id, titre, quand, regarder, existe: false, attendu: LOT });

const ETATS = [
  etat('m-composant', 'Mention, composant analysé', 'Une carte cite « Pastille » sans variante : le composant analysé, à 520 px.'),
  etat('m-variante', 'Mention, une variante', 'Une carte cite une variante de Pastille (quatre propriétés), à 520 px.', 'Une pastille par valeur, dans l’ordre des propriétés du jeu ; la paire Figma complète s’affiche au survol. Le clic ne fait rien.'),
  etat('m-variante-etroite', 'Mention, une variante, panneau de 340 px', 'La même phrase dans un panneau de 340 px.', 'La mention passe à la ligne entre deux pastilles, jamais au milieu d’une valeur.'),
  etat('m-variante-prefixe', 'Mention, valeur partagée par deux propriétés', 'Une carte cite une variante d’Etiquette dont Type et Size valent Default.', 'Les deux valeurs s’écrivent Type=Default et Size=Default, le nom de la propriété plus discret ; jamais « Default » seul.'),
  etat('m-variantes-repliee', 'Mention, plusieurs variantes, repliée', 'Une carte cite 18 variantes de Pastille qui partagent « Ronde ».', 'Le nombre porte un chevron qui pointe à droite ; aucune liste n’est visible.'),
  etat('m-variantes-depliee', 'Mention, plusieurs variantes, dépliée', 'Le designer clique sur « 18 variantes ».', 'Le chevron pointe vers le bas ; la liste montre trois variantes, puis « Voir les 15 autres ».'),
  etat('m-variantes-toutes', 'Mention, toutes les variantes', 'Une carte cite toutes les variantes de Pastille, sans valeur commune.', 'La mention dit « toutes les variantes » ; elle n’a ni chevron ni liste.'),
  etat('m-piece', 'Mention, pièce interne', 'Une carte cite la pièce « .enveloppePastille ».', 'Un contour lilas sans fond, le signe d’une instance.'),
  etat('m-dependance', 'Mention, dépendance', 'Une carte cite la dépendance « Pictogramme ».', 'Une pastille grise, le signe d’une instance.'),
  etat('m-layer-sans-porteur', 'Mention, layer sans porteur', 'Une carte cite le texte « Libelle » du composant analysé.', 'Une pastille grise : le signe du type de layer et son nom, aucun séparateur.'),
  etat('m-layer-piece', 'Mention, layer porté par une pièce', 'Une carte cite le layer « Etiquette » que porte « .enveloppePastille ».', 'Le porteur garde le lilas de la pièce dans la pastille grise du layer, suivi de « › ».'),
  etat('m-layer-deux-porteurs', 'Mention, layer à deux porteurs', 'Une carte cite « Trait » dans « Pictogramme » dans « .enveloppePastille », à 520 px.', 'Chaque porteur garde l’encre de son rôle, lilas puis gris ; un « › » suit chacun, dont le dernier devant le nom.'),
  etat('m-layer-deux-porteurs-etroit', 'Mention, layer à deux porteurs, panneau de 340 px', 'La même phrase dans un panneau de 340 px.', 'La ligne se coupe après un « › », jamais dans un porteur ni dans le nom.'),
  etat('m-layer-abrege', 'Mention, layer aux porteurs abrégés', 'Une carte cite « Trait » dans quatre porteurs imbriqués.', 'Le premier porteur, « … », le dernier ; le chemin complet s’affiche au survol.'),
  etat('m-mode', 'Mention, mode', 'Une carte cite le mode « Dark » de la collection Theme, à 520 px.', 'Une pastille bleu pâle ; la collection s’affiche au survol.'),
];

module.exports = { ETATS };
