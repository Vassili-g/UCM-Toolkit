// Les formes viennent des DOM figés. Les champs et leurs valeurs sont des exemples inventés pour cette revue.
const etats = window.GALERIES.architect;
const lire = (etat) => new DOMParser().parseFromString(etats[etat].corps, 'text/html');
const structure = lire('t-structure');
const modele = lire('c-carte-modele');
const questions = lire('c-questions');
const texte = (balise, classe, contenu) => {
  const element = document.createElement(balise);
  element.className = classe;
  if (contenu) element.textContent = contenu;
  return element;
};
const champs = {
  taille: { nom: 'Taille', valeur: '27 px', collection: 'Mise en page', mode: 'Bureau', variables: ['mise-en-page/texte/titre-taille', 'mise-en-page/espaces/large', 'mise-en-page/texte/accroche-taille', 'mise-en-page/icones/grande-taille'] },
  interligne: { nom: 'Interligne', valeur: '39 px', collection: 'Mise en page', mode: 'Bureau', variables: ['mise-en-page/texte/titre-interligne', 'mise-en-page/texte/accroche-interligne'] },
  lettres: { nom: 'Espacement des lettres', valeur: '0,7 px', collection: 'Mise en page', mode: 'Bureau', variables: [] },
  couleur: { nom: 'Couleur', valeur: '#24364A', collection: 'Couleurs', mode: 'Clair', variables: ['couleurs/ombre/douce', 'couleurs/encre/discrete'] },
  corps: { nom: 'Taille', valeur: '19 px', collection: 'Mise en page', mode: 'Bureau', variables: ['mise-en-page/texte/corps-taille'] },
};

function candidat(nom, champ) {
  const ligne = questions.querySelector('.carte-constat-reponse').cloneNode(true);
  // La liste renseigne les valeurs égales. Retirer les réponses évite de suggérer une correction.
  ligne.classList.remove('carte-constat-choisi');
  ligne.replaceChildren(texte('span', '', ''), texte('span', 'carte-constat-reponse-texte', nom), texte('span', 'carte-constat-reponse-meta', champ.valeur));
  const lecture = document.createElement('div');
  lecture.className = ligne.className;
  lecture.append(...ligne.childNodes);
  return lecture;
}

function champEnDur(champ) {
  const bloc = texte('div', 'page-stack');
  const ligne = modele.querySelector('.carte-constat-ligne:not(.carte-constat-titres)').cloneNode(true);
  ligne.replaceChildren(texte('span', '', `${champ.nom}, ${champ.valeur} en dur.`));
  const encart = questions.querySelector('[data-forme="choix"]').cloneNode(false);
  encart.append(texte('div', 'carte-constat-colonne', 'Variables de même valeur'));
  encart.append(texte('div', 'carte-constat-consequence', `Collection ${champ.collection}. Mode ${champ.mode}.`));
  if (!champ.variables.length) encart.append(texte('div', 'carte-constat-liste-ligne', 'Aucune variable de même valeur.'));
  champ.variables.slice(0, 3).forEach(nom => encart.append(candidat(nom, champ)));
  if (champ.variables.length > 3) {
    const suite = document.createElement('details');
    suite.append(texte('summary', 'carte-constat-colonne', `Voir ${champ.variables.length - 3} autre variable`));
    champ.variables.slice(3).forEach(nom => suite.append(candidat(nom, champ)));
    encart.append(suite);
  }
  bloc.append(ligne, encart);
  return bloc;
}

function carte(nom, liste, ucm) {
  const carte = modele.querySelector('.carte-constat').cloneNode(true);
  const tete = carte.querySelector('.carte-constat-contexte');
  tete.append(texte('div', 'carte-constat-ou', nom));
  const quoi = carte.querySelector('.carte-constat-quoi');
  quoi.replaceChildren(texte('p', 'carte-constat-phrase', liste.length === 1 ? 'Un champ de ce style est en dur.' : `${liste.length} champs de ce style sont en dur.`));
  quoi.append(texte('p', 'carte-constat-consequence', ucm
    ? 'UCM Exporter refusera de publier ce style tant qu’un champ reste en dur.'
    : 'UCM Exporter peut publier ce style avec ses valeurs en dur.'));
  const listeDeChamps = texte('div', 'page-stack');
  liste.forEach(champ => listeDeChamps.append(champEnDur(champ)));
  const geste = carte.querySelector('.carte-constat-geste') || texte('div', 'carte-constat-geste');
  geste.replaceChildren(texte('span', 'carte-constat-geste-fleche', '→'), texte('span', '', 'Reliez chaque champ en dur à une variable dans Figma.'));
  carte.replaceChildren(tete, quoi, listeDeChamps, geste);
  return carte;
}

function categorie(nom, cartes) {
  const section = texte('section', 'section-element');
  const bande = structure.querySelector('.bande-element').cloneNode(true);
  // L'icône de la catégorie d'origine désigne un alias. Les catégories provisoires gardent le titre et le compte.
  bande.querySelector('.signe')?.replaceChildren();
  bande.querySelector('.titre').textContent = nom;
  bande.querySelector('.nombre').textContent = cartes.length;
  bande.setAttribute('aria-label', `${nom}, ${cartes.length} styles à corriger`);
  const liste = texte('div', 'structure-liste');
  liste.append(...cartes);
  bande.addEventListener('click', () => {
    liste.hidden = !liste.hidden;
    bande.setAttribute('aria-expanded', String(!liste.hidden));
    redimensionner();
  });
  section.append(bande, liste);
  return section;
}

function redimensionner() {
  document.querySelectorAll('iframe').forEach(frame => {
    if (frame.contentDocument?.body) frame.style.height = `${frame.contentDocument.body.scrollHeight + 4}px`;
  });
}

const titre = (ucm) => carte('Bureau / Titre / Grand', [champs.taille, champs.interligne, champs.lettres], ucm);
const ombre = (ucm) => carte('Mobile / Ombre / Douce', [champs.couleur], ucm);
const configurations = {
  libre: { ucm: false, categories: () => [categorie('Textes', [titre(false)])] },
  ucm: { ucm: true, categories: () => [categorie('Textes', [titre(true)])] },
  ombre: { ucm: true, categories: () => [categorie('Ombres', [ombre(true)])] },
  groupes: { ucm: false, categories: () => [categorie('Textes', [carte('Bureau / Corps / Normal', [champs.corps], false), carte('Tablette / Titre / Grand', [{ ...champs.taille, valeur: '25 px', mode: 'Tablette', variables: ['mise-en-page/texte/titre-taille'] }], false)]), categorie('Ombres', [ombre(false)])] },
};

Promise.all(Object.entries(configurations).map(async ([id, configuration]) => {
  const frame = document.getElementById(id);
  frame.srcdoc = `<!doctype html><html lang="fr" class="${etats['t-structure'].classe}"><head><meta charset="utf-8"><link rel="stylesheet" href="galerie/architect-styles-architect.css"><style>
  /* Le panneau est cadré seul pour comparer les constats, sans l'arbre des variables. */
  html, body { height: auto; min-height: 0; overflow: visible; }
  /* Le cadrage retire la hauteur de fenêtre de l'application réelle. */
  .application { height: auto; }
  /* Le panneau occupe la largeur de l'iframe au lieu d'une colonne de l'explorateur. */
  .panneau-lateral { width: auto; overflow: visible; border: 0; }
  /* Le contenu garde l'espacement de page du plugin sans hauteur minimale de fenêtre. */
  .revue-contenu { padding: var(--espace-page); }
  </style></head><body></body></html>`;
  await new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
  const doc = frame.contentDocument;
  const app = texte('div', 'application');
  const barre = structure.querySelector('.barre').cloneNode(true);
  barre.querySelectorAll('button').forEach(bouton => { bouton.disabled = true; });
  const panneau = texte('aside', 'panneau-lateral');
  const contenu = texte('div', 'page-stack revue-contenu');
  const onglets = structure.querySelector('.onglets').cloneNode(true);
  onglets.querySelectorAll('.badge, .nombre, .compte').forEach(e => e.remove());
  onglets.querySelectorAll('button').forEach(bouton => {
    bouton.disabled = true;
    if (bouton.textContent.includes('Constats')) bouton.textContent = 'Constats';
  });
  contenu.append(onglets, texte('div', 'carte-constat-consequence', configuration.ucm ? 'Structure UCM' : 'Structure libre'));
  contenu.append(...configuration.categories());
  panneau.append(contenu);
  app.append(barre, panneau);
  doc.body.append(app);
  doc.addEventListener('toggle', () => requestAnimationFrame(redimensionner), true);
  redimensionner();
})).then(() => { redimensionner(); document.documentElement.dataset.maquette = 'prete'; });
window.addEventListener('resize', redimensionner);
