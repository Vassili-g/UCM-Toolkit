/**
 * La vue des variables d'un constat du mode Tokens : un état par écran de la maquette de P60. Chacun rejoue la suite d'un état voisin,
 * puis appuie sur la bascule d'une carte.
 */
const { ETATS: STRUCTURE } = require('./structure.cjs');
const { releveTerme, releveDeDeuxCollections, bilanDeDeuxCollections, fondsDuTerme, messages, bilans } = require('../recherche/donnees.cjs');
const { renommagesInterface } = require('../nomenclature/donnees.cjs');
const { structureAFaire } = require('../structure/donnees.cjs');
const { preferences, releve } = require('./aide.cjs');

const suiteDe = (id) => STRUCTURE.find((etat) => etat.id === id).atteinte;
/** Le focus, avant l'appui, amène la carte à l'écran : la capture la montre. */
function basculer(selecteur) {
  const bascule = `#panneau-a-appliquer ${selecteur} .carte-constat-bascule`;
  return [{ touche: { dans: bascule, cle: 'Shift' } }, { clic: bascule, attendre: '.carte-constat-montree' }];
}
const vue = (suite, selecteur) => [...suite, ...basculer(selecteur)];
/** Sans la structure, le voile de l'analyse reste sur l'écran. */
const structureSansConstat = { ...structureAFaire(1), constats: [], corrections: [] };
const nomsSeuls = (donnees, bilan) => [preferences(), releve(donnees), { message: messages.initial(true) }, { message: messages.bilan(1, bilan), attendre: '.liste' }, { message: structureSansConstat }];
/** La question bg ou background : la première des questions du bilan. */
const question = (donnees, bilan) => [...nomsSeuls(donnees, bilan), { clic: '[data-element="questions"]', attendre: '.carte.question' }, ...basculer('.question-proposition')];

/** Le renommage de bg seul, avec ses cinq noms en aperçu : la carte compte exactement ce que le relevé porte. */
const unRenommage = { ...renommagesInterface, questions: [], groupes: [{ ...renommagesInterface.groupes[0], variables: fondsDuTerme.length, apercu: fondsDuTerme }] };

/** La réponse à la demande de noms que l'appui sur la bascule envoie : sans elle, le tableau garde les noms d'aujourd'hui. */
const pageDuRenommage = messages.page(2, { generation: 1, groupe: 'terme:background', debut: 0, lignes: fondsDuTerme, total: fondsDuTerme.length });

const etat = (id, titre, quand, regarder, atteinte) => ({ id, titre, quand, regarder, existe: true, atteinte });

const ETATS = [
  etat('t-vue-variable-dans-un-mode', 'Tokens, vue d’une variable dans un mode', 'Le designer appuie sur « Voir la variable » de la variable sans valeur en Dark.',
    'La carte est cernée ; la puce nomme la variable et le mode ; la case de Dark est en avant.', vue(suiteDe('t-structure'), '[data-constat^="afaire:mode"]')),
  etat('t-vue-variable', 'Tokens, vue d’une variable', 'Le designer appuie sur « Voir la variable » du constat de type.',
    'La ligne primary/ring est en avant parmi les variables de son dossier.', vue(suiteDe('t-integrite-a-faire'), '[data-constat^="C82:type:"]')),
  etat('t-vue-collections', 'Tokens, vue de variables de deux collections', 'Le designer appuie sur la bascule de la question bg ou background.',
    'Les variables désignées sont seules, sous un intertitre par collection, theme puis Interface.', question(releveDeDeuxCollections(), bilanDeDeuxCollections)),
  etat('t-vue-longue-liste', 'Tokens, vue d’une longue liste de variables', 'La question bg ou background porte sur 55 variables de Interface.',
    'La liste des variables désignées défile dans le tableau ; la note dit leur nombre.', question(releveTerme(), { ...bilans.travail, collections: renommagesInterface.collections })),
  etat('t-vue-absente', 'Tokens, vue d’une variable absente', 'Le designer appuie sur « Voir le dossier » de la variable manquante de tertiary.',
    'Le dossier tertiary avec la ligne à créer en pointillés.', vue(suiteDe('t-integrite-a-faire'), '[data-constat^="C82:variable-absente:theme:tertiary"]')),
  etat('t-vue-absentes', 'Tokens, vue de plusieurs variables absentes', 'Le designer appuie sur « Voir les 11 dossiers » du premier rôle manquant.',
    'Chaque dossier sous son intertitre, avec ses variables puis la ligne à créer.', vue(suiteDe('t-variables-manquantes'), '.structure-liste')),
  etat('t-vue-dossier', 'Tokens, vue d’un dossier dans un mode', 'Le designer appuie sur « Voir le dossier » de la question de secondary en Light.',
    'Le dossier secondary ouvert, l’en-tête du mode light en avant, sans ligne en avant.', vue(suiteDe('t-sens-partage'), '[data-constat$=":m-light"]')),
  etat('t-vue-collection', 'Tokens, vue d’une collection', 'Le designer appuie sur « Voir la collection » du constat de theme sans Dark.',
    'La puce nomme la collection theme, et le tableau la montre entière.', vue(suiteDe('t-integrite-a-faire'), '[data-constat="C82:mode-du-theme:theme:dark"]')),
  etat('t-vue-style', 'Tokens, vue des variables d’un style', 'Le designer appuie sur la bascule du style dont les champs lient des variables absentes.',
    'La carte de style est cernée ; le tableau montre les deux variables que ses candidats désignent.', vue(suiteDe('t-style-lie-perime'), '.structure-liste')),
  etat('t-vue-a-cocher', 'Tokens, vue d’une correction à cocher', 'Le designer appuie sur la bascule de la carte de scopes à cocher.',
    'La carte reste décochée et cernée ; le tableau montre ses trois variables.', vue(suiteDe('t-structure'), '.section-element[data-element="scopes"]')),
  etat('t-vue-renommage', 'Tokens, vue d’un renommage', 'Le designer appuie sur « Voir les 5 variables » du renommage de bg.',
    'La carte de renommage est cernée ; le tableau montre les cinq variables que la carte compte, avec leur nom neuf en vert.',
    [...vue(nomsSeuls(releveTerme(), unRenommage), '.liste'), { message: pageDuRenommage }]),
];

module.exports = { ETATS };
