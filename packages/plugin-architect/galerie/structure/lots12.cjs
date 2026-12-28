/** P58, étape 12 : valeurs, blancs, questions et contrastes sur des couleurs inventées. Les contrôles du kit produisent les cartes. */
const { hex, variable, constatsDe, reponseDe, releveLibre } = require('./libre.cjs');
const MODES = ['Corail', 'Marine', 'Bois'];
const collection = (cle, noms = MODES) => ({ cle, nom: cle, role: null, etat: 'lue', modes: noms.map(nom => ({ id: `${cle}:${nom}`, nom })) });
const regle = { source: 'Bureau', cible: 'Library', type: 'COLOR' };
const source = (nom, valeurs) => variable('Bureau', nom, Object.fromEntries(MODES.map((m, i) => [`Bureau:${m}`, valeurs[i].startsWith('#') ? { valeur: hex(valeurs[i]) } : { alias: `Library/${valeurs[i]}` }])));
const teinte = (nom, valeur) => variable('Library', nom, { 'Library:Valeur': { valeur: hex(valeur) } });
const fichier = variables => ({ version: 1, architecture: 'libre', library: null, collections: [collection('Bureau'), collection('Library', ['Valeur'])], variables });
const cas = (id, titre, quand, regarder, catalogue, regles = [regle]) => ({ id, titre, quand, regarder, releve: releveLibre(catalogue), reponse: reponseDe(constatsDe(catalogue, [], regles), { reglesDAlias: regles }) });

const nuances = [teinte('ton/a', '#112233'), teinte('ton/b', '#445566'), teinte('ton/c', '#778899')];
const valeurs = fichier([...nuances, source('secondaire/clair', ['#112233', '#445566', '#112233']), source('secondaire/autre', ['#123456', '#654321', '#123456'])]);
const blanches = fichier([...nuances, ...Array.from({ length: 5 }, (_, i) => source(`carte/couleur${i}`, ['#FFFFFF', 'ton/a', 'ton/a'])), source('carte/trait', ['#AABBCC', 'ton/a', 'ton/a'])]);
const choix = fichier([teinte('mousse/a', '#112233'), teinte('marine/a', '#112233'), ...['b','c','d'].map(n => teinte(`mousse/${n}`, '#112233')), teinte('ton/b', '#445566'), source('secondaire/clair', ['#112233', 'ton/b', 'ton/b'])]);
const absences = fichier([teinte('ton/a', '#445566'), source('carte/a', ['#112233', '#112233', '#112233'])]);
absences.collections[1].lectureEnPartie = true;
const ecartee = fichier([source('carte/a', ['#112233', '#112233', '#112233']), variable('Library', 'ton/a', { 'Library:Valeur': { alias: 'Bureau/carte/a' } })]);
function contrastes(scopes, nombre = 2) {
  const c = fichier([
    ...['a', 'b'].map(nom => variable('Library', `ton/${nom}`, Object.fromEntries(MODES.map((m, i) => [`Library:${m}`, { valeur: hex(nom === 'a' && i > 0 ? '#FFFFFF' : '#000000') }])))),
    source('carte/a', ['#FFFFFF', 'ton/a', 'ton/a']),
    ...Array.from({ length: nombre - 1 }, (_, i) => source(`carte/couleur${i}`, ['#000000', 'ton/b', 'ton/b'])),
  ]);
  c.collections[1] = collection('Library');
  if (scopes) { c.variables[2].scopes = ['TEXT_FILL']; c.variables[3].scopes = ['FRAME_FILL']; }
  return c;
}

module.exports = { CAS: [
  cas('valeurs', 'Tokens, chaque valeur et ses modes', 'Une variable a deux valeurs distinctes et une autre n’a aucune variable correspondante.', 'Chaque valeur a sa ligne. Les cases et le choix d’une variable restent sur les lignes.', valeurs),
  cas('blanches', 'Tokens, couleurs blanches dans un seul mode', 'Cinq couleurs blanches reprennent les liens des deux autres modes.', 'Les couleurs blanches ont leur carte. Le trait d’une autre couleur forme un autre défaut.', blanches),
  cas('choix', 'Tokens, même couleur ou lien des autres modes', 'Cinq variables ont la couleur actuelle et une troisième est liée dans les deux autres modes.', 'Chaque réponse donne sa couleur et son chemin. La dernière variable dit comme les autres modes. Garder la valeur reste possible.', choix),
  cas('lecture-partielle', 'Tokens, variables de library lues en partie', 'La library n’est connue que par ses variables utilisées.', 'La carte demande de vérifier la library avant de créer une variable.', absences),
  cas('ecartee', 'Tokens, variable écartée pour une boucle', 'La variable de même couleur cite déjà la source.', 'La carte dit pourquoi la variable de même couleur ne peut pas être reliée.', ecartee),
  cas('paire', 'Tokens, contraste sans scopes', 'Relier une couleur ferait passer le contraste sous 3 dans Corail.', 'La paire dit et. Garder vient en premier et son aperçu ne change pas les couleurs.', contrastes(false)),
  cas('texte', 'Tokens, contraste avec les scopes de Figma', 'Figma limite une variable au texte et l’autre aux fonds.', 'La paire dit sur et le titre parle de textes illisibles.', contrastes(true)),
  cas('pertes', 'Tokens, pertes à vérifier', 'Un dossier de cinq couleurs ne prouve aucune superposition.', 'Les pertes sont dans une liste secondaire, trois lignes puis Voir l’autre, avec les deux contrastes.', contrastes(false, 5)),
] };
module.exports.CAS.push({
  ...cas('choix-retenu', 'Tokens, aperçu après le choix', 'Le designer choisit le lien des autres modes.', 'La colonne de droite dit Avec cette réponse et montre la couleur de la variable des autres modes.', choix),
  gestes: [{ clic: '.carte-constat-reponse:nth-last-of-type(2) input' }],
});
