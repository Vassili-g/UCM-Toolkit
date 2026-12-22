// Maquette 8.9 de P58 : la page Library de la Configuration, avant et après, et la question d'un dossier où aucune variable ne suit
// une règle d'alias. Les écrans sont ceux du plugin réel, figés par `extraire-galerie.mjs` ; « Aujourd'hui » reçoit la même library
// inventée que « Proposé ». Les aides viennent de `maquette-commun.js` (P46) et de `maquette-outils.js`.

const ETAT = 'library-aujourd-hui';
const CLASSE = G.etats[ETAT].classe;
const FEUILLE = `.config-liste:has(.repere-maquette) { overflow: visible; }
  .maquette-mode { display: inline-block; width: auto; margin: 0 4px; padding: 1px 6px; height: 22px; }
  .maquette-dossier { grid-template-columns: 14px minmax(0, 1fr) auto; }
  .maquette-suite { grid-template-columns: 12px 14px minmax(0, 1fr) auto; }
  .maquette-dossier .bascule { gap: 0; padding: 0; }
  .maquette-dossier .bascule-choix { height: 20px; padding: 0 8px; }`;

const sectionDe = (doc, titre) => [...doc.querySelectorAll('.config-titre')].find((h) => h.textContent === titre).parentElement;
const ligneAvec = (section, texte) => [...section.querySelectorAll('.config-ligne')].find((l) => l.textContent.includes(texte));

/** Une phrase dont les morceaux entre accents graves sont des noms : « Les styles `PETIT` suivent… ». */
function ecrire(doc, cible, texte) {
  cible.replaceChildren(...texte.split('`').map((morceau, rang) => (rang % 2 ? nom(doc, morceau) : morceau)));
  return cible;
}

/** Le chevron réel des listes de l'onglet Composants, replié ou déplié. */
function chevron(doc, ouvert, libelle) {
  const bouton = doc.importNode(lire('configuration-collections-des-tokens').querySelector('.config-depliage'), true);
  bouton.setAttribute('aria-expanded', String(ouvert));
  bouton.setAttribute('aria-label', libelle);
  return bouton;
}

function caseACocher(doc, cochee) {
  const coche = el(doc, 'input');
  coche.type = 'checkbox';
  coche.toggleAttribute('checked', cochee);
  return coche;
}

/** Une ligne « tel dossier suit tel mode », comme celles du plugin. */
function association(doc, dossier, modes, mode) {
  const ligne = el(doc, 'div', 'config-ligne config-groupe');
  const phrase = el(doc, 'span', 'config-phrase');
  phrase.append(nom(doc, dossier), ' suit le mode ', choix(doc, [...modes, 'Aucun mode'], mode));
  ligne.append(el(doc, 'span'), phrase, el(doc, 'span', 'config-detail'));
  return ligne;
}

/** La ligne unique des modes : un chevron, une case, une phrase. Dépliée, elle montre la collection puis chaque dossier. */
function ligneDesModes(doc, { phrase, cochee, detail, ouverte = false, collection, collections, associations }) {
  const bloc = el(doc, 'div');
  const ligne = el(doc, 'div', 'config-ligne maquette-suite');
  ligne.append(chevron(doc, ouverte, 'Modes des dossiers'), caseACocher(doc, cochee), ecrire(doc, el(doc, 'span', 'config-phrase'), phrase), el(doc, 'span', 'config-detail', detail));
  bloc.append(ligne);
  if (ouverte) {
    const choisir = el(doc, 'div', 'config-ligne config-groupe');
    const texte = el(doc, 'span', 'config-phrase');
    texte.append('Collection qui porte les modes ', choix(doc, collections, collection));
    choisir.append(el(doc, 'span'), texte, el(doc, 'span', 'config-detail'));
    bloc.append(choisir, ...associations);
  }
  return bloc;
}

const SUIVENT = { phrase: 'Les styles `PETIT`, `MOYEN` et `GRAND` suivent les modes de `Mise en page`', cochee: true, detail: '12 jeux', collections: ['Mise en page', 'Mode'], collection: 'Mise en page' };
const MODES = ['petit', 'moyen', 'grand'];

/** La page proposée. `modes` décrit la ligne des modes des styles. */
function proposee(modes) {
  const doc = lire(ETAT);
  const page = doc.getElementById('panneau-library');
  page.previousElementSibling.textContent = 'Cochez les règles que la library doit suivre. Le mode Tokens signale chaque écart.';

  const alias = sectionDe(doc, 'Alias entre collections');
  alias.querySelector('.field-help').remove();
  const ecarts = (section, texte, detail) => {
    const ligne = ligneAvec(section, texte);
    ligne.querySelector('.config-detail').textContent = detail;
    return ligne;
  };
  ecarts(alias, 'Chaque couleur de Mode', '23 écarts');
  ecarts(alias, 'Chaque couleur de Btn', '4 écarts');
  const mesures = ecarts(alias, 'Chaque variable de Mise en page', '12 écarts');
  const [premiere, seconde] = [...alias.querySelectorAll('.config-ligne')].filter((l) => l.textContent.includes('suit le mode'));
  const palettes = el(doc, 'div', 'config-ligne config-groupe');
  palettes.append(chevron(doc, false, 'Modes des dossiers'), ecrire(doc, el(doc, 'span', 'config-phrase'), 'Les dossiers `atelier` et `boreal` de `Couleurs` suivent les modes de `Mode`'));
  premiere.replaceWith(palettes);
  seconde.remove();

  const dossier = el(doc, 'div', 'config-ligne config-groupe maquette-dossier');
  const bascule = doc.querySelector('.config-paire .bascule').cloneNode(true);
  bascule.setAttribute('aria-label', 'Dossier texte');
  [...bascule.children].forEach((bouton, rang) => { bouton.textContent = ['Exclure', 'Signaler'][rang]; bouton.setAttribute('aria-pressed', 'false'); });
  dossier.append(el(doc, 'span'), ecrire(doc, el(doc, 'span', 'config-phrase'), 'Aucune des 24 variables du dossier `texte` ne suit cette règle'), bascule);
  mesures.after(dossier);

  const groupes = sectionDe(doc, 'Comparer deux groupes');
  groupes.querySelector('.field-help').textContent = '« Comparer » signale une variable présente dans un seul des deux groupes, et un alias qui va d’un groupe à l’autre.';
  groupes.querySelector('.config-detail').textContent = '3 écarts, dont 1 gardé';

  const jeux = sectionDe(doc, 'Jeux de styles');
  jeux.querySelector('.field-help').textContent = 'Un jeu réunit les styles de texte du même nom, comme PETIT/Titre/Grand et GRAND/Titre/Grand.';
  const [listeDesJeux] = jeux.querySelectorAll('.config-liste');
  jeux.querySelectorAll('.config-ligne select').forEach((s) => s.closest('.config-liste')?.parentElement.remove());
  const ligne = ligneDesModes(doc, { ...modes, associations: (modes.associations ?? []).map(([d, m]) => association(doc, d, modes.modes, m)) });
  listeDesJeux.replaceChildren(ligne);
  jeux.querySelector('.config-sous-titre').textContent = 'Cochez ce qui doit rester identique dans chaque jeu.';
  const parChamp = ['aucun écart', '1 écart', '12 écarts', '11 écarts', 'aucun écart', 'aucun écart', 'aucun écart'];
  jeux.querySelectorAll('.config-champ .config-detail').forEach((detail, rang) => { detail.textContent = parChamp[rang]; });

  const textes = sectionDe(doc, 'Textes des variables');
  textes.querySelector('.field-help').remove();
  textes.querySelector('.config-detail').textContent = '4 écarts';
  return { doc, page, alias, groupes, jeux, palettes, dossier, ligne, mesures };
}

function aujourdhui() {
  const doc = lire(ETAT);
  const jeux = sectionDe(doc, 'Jeux de styles');
  repere(jeux.querySelector('.config-liste'), 1);
  repere(jeux.querySelector('select').closest('.config-liste'), 2);
  repere(ligneAvec(sectionDe(doc, 'Alias entre collections'), 'Chaque variable de Mise en page'), 3);
  monter('aujourdhui', doc, { galerie: G, classe: CLASSE, feuille: DEPLIE + FEUILLE });
}

function propose() {
  const { doc, page, mesures, palettes, dossier, ligne } = proposee(SUIVENT);
  repere(page.previousElementSibling, 1);
  repere(palettes, 2);
  repere(mesures.querySelector('.config-detail'), 3);
  repere(dossier, 4);
  repere(ligne, 5);
  monter('propose', doc, { galerie: G, classe: CLASSE, feuille: DEPLIE + FEUILLE });
}

/** La section des jeux seule, dans deux états de la ligne des modes. */
function etatDesJeux(id, modes) {
  const { doc, jeux, ligne } = proposee(modes);
  for (const frere of [...jeux.parentElement.children]) if (frere !== jeux) frere.remove();
  jeux.querySelector('.config-sous-titre').remove();
  jeux.querySelectorAll('.config-liste')[1].remove();
  repere(ligne, id === 'deplie' ? 6 : 7);
  monter(id, doc, { galerie: G, classe: CLASSE, feuille: DEPLIE + FEUILLE });
}

/** Mode Tokens, Alias : une seule question pour les 24 variables du dossier, sur la forme de la carte réelle de question. */
function questionDuDossier() {
  const doc = seul(lire('t-regle-d-alias-plusieurs-candidates'), '.constat-question');
  const carte = doc.querySelector('.constat-question');
  carte.querySelector('.carte-constat-ou').replaceChildren(mentionDeVariable(doc, 'Mise en page/texte'));
  carte.querySelector('.carte-constat-phrase').replaceChildren(
    'Aucune des 24 variables de ce dossier n’est un alias de ', mentionDeVariable(doc, 'Tailles'),
    '. Dans les autres dossiers de ', mentionDeVariable(doc, 'Mise en page'), ', 150 variables sur 162 le sont.');
  const [garder, signaler] = carte.querySelectorAll('.carte-constat-reponse-texte');
  garder.textContent = 'Exclure ce dossier de la règle, c’est voulu';
  signaler.textContent = 'Signaler ses 24 variables';
  repere(carte.querySelector('[data-forme="choix"]'), 8);
  carte.querySelector('.carte-constat-geste span:last-child').textContent = 'Dites si ce dossier doit suivre la règle';
  carte.querySelector('[aria-label^="Ouvrir la fiche"]')?.remove();
  monter('question', doc, { galerie: G, classe: G.etats['t-regle-d-alias-plusieurs-candidates'].classe, feuille: DEPLIE + FEUILLE });
}

aujourdhui();
propose();
etatDesJeux('deplie', { ...SUIVENT, ouverte: true, modes: MODES, associations: [['PETIT', 'petit'], ['MOYEN', 'moyen'], ['GRAND', 'grand']] });
etatDesJeux('non-reconnu', { phrase: 'Les styles `Bureau`, `Tablette` et `Mobile` ne suivent aucun mode', cochee: false, detail: '12 jeux', ouverte: true, collections: ['Choisir', 'Mise en page', 'Mode'], collection: 'Choisir' });
questionDuDossier();
