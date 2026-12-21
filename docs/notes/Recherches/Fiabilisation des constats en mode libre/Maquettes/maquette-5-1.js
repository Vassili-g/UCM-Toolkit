// Maquette 5.1 de P58 : les modes des jeux de styles dans l'onglet Library (R6), la carte de correction d'un jeu dans le mode Tokens,
// et la question du champ lié au groupe d'un autre style (R14). Les écrans sont les états réels de la galerie sombre d'Architect,
// figés par `extraire-galerie.mjs` ; les outils `lire`, `repere` et `monter` viennent de la maquette commune de P46.
// Les noms de la library sont inventés.

function el(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le panneau des constats déplié : la galerie lui donne la hauteur de la fenêtre. */
const DEPLIE = 'main, .corps, aside.panneau-lateral, .container, .page-stack, .liste-des-constats { height: auto !important; max-height: none !important; overflow: visible !important; }';

const nom = (doc, texte) => el(doc, 'code', 'config-nom', texte);

/** Garde seulement `selecteur` et ses ancêtres : chaque frère, à chaque niveau, sort du document. */
function seul(doc, selecteur) {
  let e = doc.querySelector(selecteur);
  while (e && e !== doc.body) {
    for (const frere of [...e.parentElement.children]) if (frere !== e) frere.remove();
    e = e.parentElement;
  }
  return doc;
}

function choix(doc, options, choisie) {
  const s = el(doc, 'select', 'input maquette-mode');
  for (const o of options) {
    const opt = el(doc, 'option', '', o);
    if (o === choisie) opt.setAttribute('selected', '');
    s.append(opt);
  }
  return s;
}

/** Une mention de variable `a/b/c`, comme celles des cartes réelles. */
function mentionDeVariable(doc, chemin, signe) {
  const parties = chemin.split('/');
  const m = el(doc, 'span', 'mention mention-variable');
  const seg = el(doc, 'span', 'mention-seg');
  if (signe) seg.append(signe.cloneNode(true));
  parties.forEach((partie, rang) => {
    if (rang) seg.append('/', doc.createElement('wbr'));
    seg.append(el(doc, 'span', rang === parties.length - 1 ? 'mention-partie mention-partie-fin' : 'mention-partie', partie));
  });
  m.append(seg);
  return m;
}

/** Un chemin dans une réponse de question, comme `Couleurs/bleu/500` de la carte réelle. */
function chemin(doc, texte) {
  const c = el(doc, 'span', 'ch ch-inline');
  const parties = texte.split('/');
  parties.forEach((partie, rang) => {
    if (rang) c.append(el(doc, 'span', 'ch-groupe', '/'));
    c.append(el(doc, 'span', rang === parties.length - 1 ? 'ch-variable' : 'ch-groupe', partie));
  });
  return c;
}

// 1. Configuration, onglet Library, section « Jeux de styles » : le bloc des modes entre la liste des jeux et les champs identiques.
function configuration() {
  const doc = lire('configuration-library-jeux');
  const titre = [...doc.querySelectorAll('.config-titre')].find((h) => h.textContent === 'Jeux de styles');
  const section = titre.parentElement;
  const sousTitreDesChamps = section.querySelector('.config-sous-titre');

  const intertitre = el(doc, 'p', 'field-help config-sous-titre', 'Modes des jeux');
  const aide = el(doc, 'p', 'field-help', 'Quand chaque dossier de styles correspond à un mode d’une collection, une seule variable peut porter la taille d’un jeu dans tous les modes. Architect propose alors de lier les champs en dur à cette variable.');
  const liste = el(doc, 'div', 'config-liste');
  const regle = el(doc, 'label', 'config-ligne');
  const coche = el(doc, 'input');
  coche.type = 'checkbox';
  coche.setAttribute('checked', '');
  const phrase = el(doc, 'span', 'config-phrase');
  phrase.append('Les dossiers de styles suivent les modes de ', choix(doc, ['Mise en page', 'Couleurs'], 'Mise en page'));
  regle.append(coche, phrase, el(doc, 'span', 'config-detail', '2 dossiers sur 3 portent le nom d’un mode'));
  repere(regle, 1);

  const associations = el(doc, 'div', 'config-liste');
  for (const [dossier, mode, detail] of [['Bureau', 'Bureau', '12 styles'], ['Tablette', 'Tablette', '12 styles'], ['Mobile', 'Aucun mode', '8 styles, laissés en dur']]) {
    const ligne = el(doc, 'div', 'config-ligne config-groupe maquette-association');
    const texte = el(doc, 'span', 'config-phrase');
    texte.append(nom(doc, dossier), ' suit le mode ', choix(doc, ['Bureau', 'Tablette', 'Aucun mode'], mode));
    ligne.append(el(doc, 'span', 'maquette-retrait'), texte, el(doc, 'span', 'config-detail', detail));
    if (dossier === 'Mobile') repere(ligne, 2);
    associations.append(ligne);
  }
  liste.append(regle, associations);
  section.insertBefore(intertitre, sousTitreDesChamps);
  section.insertBefore(aide, sousTitreDesChamps);
  section.insertBefore(liste, sousTitreDesChamps);
  monter('configuration', doc, {
    classe: G.etats['configuration-library-jeux'].classe,
    feuille: `.maquette-mode { display: inline-block; width: auto; margin: 0 4px; padding: 1px 6px; height: 22px; }
      .maquette-association { grid-template-columns: 16px 1fr auto; }
      .maquette-retrait { width: 16px; }`,
    script: `document.querySelector('.config-sous-titre')?.closest('.config-section')?.scrollIntoView();`,
  });
}

// 2. Mode Tokens, Textes : une carte de correction par jeu, sur la forme de la carte réelle des liaisons de style (C96).
function correctionDuJeu() {
  const doc = seul(lire('t-style-lie-perime'), '.liste-des-constats');
  const carte = doc.querySelector('.carte-constat');
  const signeDeStyle = carte.querySelector('.carte-constat-ou .mention-signe');
  const signeDeVariable = carte.querySelector('.carte-constat-avant .mention-signe');

  const ou = carte.querySelector('.carte-constat-ou');
  const modele = ou.querySelector('.mention');
  ou.replaceChildren();
  for (const style of ['Bureau / Titre / Grand', 'Tablette / Titre / Grand']) {
    const mention = modele.cloneNode(true);
    mention.querySelector('.mention-nom').textContent = style;
    ou.append(mention, ' ');
  }
  repere(ou, 3);
  carte.querySelector('.carte-constat-phrase').textContent = 'Ces deux styles du jeu Titre/Grand ont 3 champs en dur. Une variable de Mise en page vaut leur valeur dans chaque mode.';
  const consequence = carte.querySelector('.carte-constat-consequence');
  consequence.textContent = 'Une fois le champ lié, le mode du cadre choisit la valeur. Un texte Tablette/Titre/Grand posé dans un cadre en mode Bureau passera de 24 px à 27 px.';
  repere(consequence, 4);

  const [, taille, interligne, espacement] = carte.querySelectorAll('.carte-constat-ligne');
  const remplir = (ligne, avant, apres, note) => {
    ligne.querySelector('.carte-constat-avant').replaceChildren(el(doc, 'span', 'carte-constat-discret', avant));
    const cible = ligne.querySelector('.carte-constat-apres');
    cible.replaceChildren(...(apres ? [mentionDeVariable(doc, apres, signeDeVariable)] : []), el(doc, 'span', 'carte-constat-discret', note));
  };
  remplir(taille, '27 px en Bureau, 24 px en Tablette', 'texte/titre-taille', ' Mêmes valeurs dans chaque mode.');
  remplir(interligne, '39 px en Bureau, 34 px en Tablette', 'texte/titre-interligne', ' Mêmes valeurs dans chaque mode.');
  remplir(espacement, '0,7 px en Bureau et en Tablette', null, 'Aucune variable de même valeur.');
  repere(taille.querySelector('.carte-constat-case'), 5);
  carte.querySelector('.carte-constat-geste span:last-child').textContent = 'Cochez les champs à lier, puis cliquez sur Appliquer. L’espacement des lettres reste en dur.';
  monter('correction', doc, { classe: G.etats['t-style-lie-perime'].classe, feuille: DEPLIE });
}

// 3. Mode Tokens, Ombres : la question du champ lié au groupe d'un autre style (R14), sur la forme de la carte réelle de question.
function questionDuStyle() {
  const doc = seul(lire('t-regle-d-alias-plusieurs-candidates'), '.liste-des-constats');
  const carte = doc.querySelector('.constat-question');
  const sujet = lire('t-style-lie-perime').querySelector('.carte-constat-ou .mention').cloneNode(true);
  sujet.querySelector('.mention-nom').textContent = 'Ombre / Niveau 4';
  carte.querySelector('.carte-constat-ou').replaceChildren(sujet);
  const phrase = carte.querySelector('.carte-constat-phrase');
  phrase.replaceChildren('L’étalement de cette ombre est lié à ', mentionDeVariable(doc, 'ombres/n1/etalement'), '. Ses trois autres champs sont liés à des variables de ', mentionDeVariable(doc, 'ombres/n4'), '.');
  repere(phrase, 6);
  const [premiere, seconde] = carte.querySelectorAll('.carte-constat-reponse-texte');
  premiere.replaceChildren('Lier l’étalement à ', chemin(doc, 'ombres/n4/etalement'), ' (8 px au lieu de 2 px)');
  seconde.replaceChildren('Garder ', chemin(doc, 'ombres/n1/etalement'), ', c’est voulu');
  repere(carte.querySelector('[data-forme="choix"]'), 7);
  carte.querySelector('.carte-constat-geste span:last-child').textContent = 'Choisissez la variable que l’étalement de cette ombre doit suivre';
  carte.querySelector('[aria-label^="Ouvrir la fiche"]')?.remove();
  monter('question', doc, { classe: G.etats['t-regle-d-alias-plusieurs-candidates'].classe, feuille: DEPLIE });
}

configuration();
correctionDuJeu();
questionDuStyle();
