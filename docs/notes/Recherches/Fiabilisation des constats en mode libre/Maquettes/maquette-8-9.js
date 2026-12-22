// Maquette 8.9 de P58 : la page Library de la Configuration, avant et après, et la question d'un dossier où aucune variable ne suit
// une règle d'alias. Les écrans sont ceux du plugin réel, figés par `extraire-galerie.mjs` ; « Aujourd'hui » reçoit la même library
// inventée que « Proposé ». Les aides viennent de `maquette-commun.js` (P46) et de `maquette-outils.js`.

const ETAT = 'library-aujourd-hui';
const CLASSE = G.etats[ETAT].classe;
const FEUILLE = `.config-liste:has(.repere-maquette) { overflow: visible; }
  .maquette-mode { display: inline-block; width: auto; margin: 0 4px; padding: 1px 6px; height: 22px; }
  .maquette-dossier { grid-template-columns: 14px minmax(0, 1fr) auto; }
  .maquette-suite { grid-template-columns: 12px 14px minmax(0, 1fr); }
  .maquette-detail { display: block; }
  .maquette-dossier .bascule { gap: 0; padding: 0; }
  .maquette-dossier .bascule-choix { height: 20px; padding: 0 8px; }`;

const sectionDe = (doc, titre) => [...doc.querySelectorAll('.config-titre')].find((h) => h.textContent === titre).parentElement;
const ligneAvec = (section, texte) => [...section.querySelectorAll('.config-ligne')].find((l) => l.textContent.includes(texte));

/** Une phrase dont les morceaux entre accents graves sont des noms : « Les styles `Mobile` suivent… ». */
function ecrire(doc, cible, texte) {
  cible.replaceChildren(...texte.split('`').map((morceau, rang) => (rang % 2 ? nom(doc, morceau) : morceau)));
  return cible;
}

/** Une phrase et son détail dessous, comme la ligne d'une paire de groupes. */
function phraseEtDetail(doc, phrase, detail) {
  const texte = el(doc, 'span');
  texte.append(ecrire(doc, el(doc, 'span', 'config-phrase'), phrase), ecrire(doc, el(doc, 'span', 'config-detail maquette-detail'), detail));
  return texte;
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
  phrase.append('Dossier ', nom(doc, dossier), ' pour le mode ', choix(doc, [...modes, 'Aucun mode'], mode));
  ligne.append(el(doc, 'span'), phrase, el(doc, 'span', 'config-detail'));
  return ligne;
}

/** La ligne unique des modes : un chevron, une case, une phrase. Dépliée, elle montre la collection puis chaque dossier. */
function ligneDesModes(doc, { phrase, cochee, detail, ouverte = false, collection, collections, associations }) {
  const bloc = el(doc, 'div');
  const ligne = el(doc, 'div', 'config-ligne maquette-suite');
  ligne.append(chevron(doc, ouverte, 'Modes des dossiers'), caseACocher(doc, cochee), phraseEtDetail(doc, phrase, detail));
  bloc.append(ligne);
  if (ouverte) {
    const choisir = el(doc, 'div', 'config-ligne config-groupe');
    const texte = el(doc, 'span', 'config-phrase');
    texte.append('Collection des variables ', choix(doc, collections, collection));
    choisir.append(el(doc, 'span'), texte, el(doc, 'span', 'config-detail'));
    bloc.append(choisir, ...associations);
  }
  return bloc;
}

const SUIVENT = { phrase: 'Proposer des variables de `Mise en page` pour les tailles', cochee: true, detail: 'Dossier `Mobile` pour le mode Mobile, `Tablette` pour le mode Tablette, `Bureau` pour le mode Bureau', collections: ['Mise en page', 'Mode'], collection: 'Mise en page' };
const MODES = ['Mobile', 'Tablette', 'Bureau'];

/** La page proposée. `modes` décrit la ligne des modes des styles. */
function proposee(modes) {
  const doc = lire(ETAT);
  const page = doc.getElementById('panneau-library');
  page.previousElementSibling.textContent = 'Cochez ce qu’Architect doit vérifier. Il affiche les problèmes dans le mode Tokens.';

  const alias = sectionDe(doc, 'Alias entre collections');
  alias.querySelector('.field-help').textContent = 'Un alias prend la valeur d’une autre variable. Une couleur ou une taille saisie à la main n’a pas d’alias.';
  const compte = (section, avant, phrase, detail) => {
    const ligne = ligneAvec(section, avant);
    ecrire(doc, ligne.querySelector('.config-phrase'), phrase);
    ligne.querySelector('.config-detail').textContent = detail;
    return ligne;
  };
  compte(alias, 'Chaque couleur de Mode', 'Signaler les couleurs de `Mode` sans alias vers les collections cochées', '23 variables');
  compte(alias, 'Chaque couleur de Btn', 'Signaler les couleurs de `Btn` sans alias vers `Mode`', '4 variables');
  const mesures = compte(alias, 'Chaque variable de Mise en page', 'Signaler les variables de `Mise en page` sans alias vers `Tailles`', '12 variables');
  const [premiere, seconde] = [...alias.querySelectorAll('.config-ligne')].filter((l) => l.textContent.includes('suit le mode'));
  const palettes = el(doc, 'div', 'config-ligne config-groupe');
  palettes.append(chevron(doc, false, 'Modes des dossiers'), phraseEtDetail(doc, 'Proposer les nuances de `Couleurs` selon le mode', 'Dossier `atelier` pour le mode Atelier, `boreal` pour le mode Boreal'));
  premiere.replaceWith(palettes);
  seconde.remove();

  const dossier = el(doc, 'div', 'config-ligne config-groupe maquette-dossier');
  const bascule = doc.querySelector('.config-paire .bascule').cloneNode(true);
  bascule.setAttribute('aria-label', 'Dossier texte');
  [...bascule.children].forEach((bouton, rang) => { bouton.textContent = ['C’est voulu', 'Signaler'][rang]; bouton.setAttribute('aria-pressed', 'false'); });
  dossier.append(el(doc, 'span'), phraseEtDetail(doc, 'Les 24 variables du dossier `texte` n’ont aucun alias vers `Tailles`. Faut-il les signaler ?', 'Dans les autres dossiers, 150 variables sur 162 en ont un.'), bascule);
  mesures.after(dossier);

  const groupes = sectionDe(doc, 'Comparer deux groupes');
  groupes.querySelector('.field-help').textContent = '« Comparer » signale les noms absents d’un des deux groupes. Architect signale aussi les alias d’un groupe vers l’autre.';
  groupes.querySelector('.config-detail').textContent = '3 différences, dont 1 gardée';

  const jeux = sectionDe(doc, 'Jeux de styles');
  jeux.querySelector('.config-titre').textContent = 'Styles par écran';
  jeux.querySelector('.field-help').textContent = 'Mobile/Titre/Grand, Tablette/Titre/Grand et Bureau/Titre/Grand sont trois versions du style Titre/Grand.';
  const [listeDesJeux] = jeux.querySelectorAll('.config-liste');
  jeux.querySelectorAll('.config-ligne select').forEach((s) => s.closest('.config-liste')?.parentElement.remove());
  const ligne = ligneDesModes(doc, { ...modes, associations: (modes.associations ?? []).map(([d, m]) => association(doc, d, modes.modes, m)) });
  listeDesJeux.replaceChildren(ligne);
  jeux.querySelector('.config-sous-titre').textContent = 'Cochez les propriétés à comparer d’un écran à l’autre. Si Police est cochée, Architect signale un Titre/Grand en Inter dans Mobile et en Arial dans Bureau.';
  const parChamp = ['aucun style', '1 style sur 12', '12 styles sur 12', '11 styles sur 12', 'aucun style', 'aucun style', 'aucun style'];
  jeux.querySelectorAll('.config-champ .config-detail').forEach((detail, rang) => { detail.textContent = parChamp[rang]; });

  const textes = sectionDe(doc, 'Textes des variables');
  textes.querySelector('.field-help').remove();
  textes.querySelector('.config-phrase').textContent = 'Signaler les textes qui commencent ou finissent par une espace';
  textes.querySelector('.config-detail').textContent = '4 textes';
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
    'Les 24 variables du dossier ', mentionDeVariable(doc, 'texte'), ' n’ont aucun alias vers ', mentionDeVariable(doc, 'Tailles'),
    '. Dans les autres dossiers, 150 variables sur 162 en ont un.');
  const [garder, signaler] = carte.querySelectorAll('.carte-constat-reponse-texte');
  garder.textContent = 'C’est voulu, ne pas les signaler';
  signaler.textContent = 'Signaler les 24 variables';
  repere(carte.querySelector('[data-forme="choix"]'), 8);
  carte.querySelector('.carte-constat-geste span:last-child').textContent = 'Choisissez une réponse';
  carte.querySelector('[aria-label^="Ouvrir la fiche"]')?.remove();
  monter('question', doc, { galerie: G, classe: G.etats['t-regle-d-alias-plusieurs-candidates'].classe, feuille: DEPLIE + FEUILLE });
}

aujourdhui();
propose();
etatDesJeux('deplie', { ...SUIVENT, ouverte: true, modes: MODES, associations: [['Mobile', 'Mobile'], ['Tablette', 'Tablette'], ['Bureau', 'Bureau']] });
etatDesJeux('non-reconnu', { phrase: 'Proposer des variables pour les tailles', cochee: false, detail: 'Choisissez la collection qui a un mode par taille d’écran.', ouverte: true, collections: ['Choisir', 'Mise en page', 'Mode'], collection: 'Choisir' });
questionDuDossier();
