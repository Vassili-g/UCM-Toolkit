// L'écran vient du DOM figé de la galerie sombre étroite d'Architect (c-questions) : la carte de question de liaison sert de modèle.
// Seuls les textes, les choix et les repères sont écrits ici.
const G = window.GALERIE;
const lire = (etat) => new DOMParser().parseFromString(G.etats[etat].corps, 'text/html');

function repere(element, numero) {
  element.classList.add('repere-maquette');
  element.dataset.repere = String(numero);
}

/** Le panneau des constats seul, ouvert sur la section Tokens du composant. */
function panneauDesTokens(doc, nombre) {
  const panneau = doc.querySelector('aside.arch-laterale');
  for (const frere of [...panneau.parentElement.children]) if (frere !== panneau) frere.remove();
  doc.querySelector('.arch-resume-titre').firstChild.textContent = 'StressTest ';
  doc.querySelector('.arch-resume-titre .meta').textContent = `3 variantes, analysé à 17:52, ${nombre} points`;
  // Seuls les points de la maquette restent : Tout et Tokens du composant.
  for (const puce of doc.querySelectorAll('.puce-element')) {
    if (puce.dataset.element !== 'tout' && puce.dataset.element !== 'tokens') { puce.remove(); continue; }
    const actif = puce.dataset.element === 'tokens';
    puce.classList.toggle('actif', actif);
    puce.setAttribute('aria-pressed', String(actif));
    puce.querySelector('.nombre').textContent = String(nombre);
  }
  doc.querySelector('.bouton-panneau .pastille-compte')?.replaceChildren(String(nombre));
  const liste = doc.querySelector('.liste-des-constats');
  const section = liste.querySelector('.section-element');
  for (const autre of [...liste.children]) if (autre !== section) autre.remove();
  section.dataset.element = 'tokens';
  const bande = section.querySelector('.bande-element');
  bande.querySelector('.titre').textContent = 'Tokens du composant';
  bande.querySelector('.nombre').textContent = String(nombre);
  bande.querySelector('.signe').className = 'signe signe-24 signe-informe signe-teinte-tokens';
  section.querySelector('.section-actions')?.remove();
  const modele = section.querySelector('[data-question]') ?? doc.querySelector('[data-question]');
  const gabarit = modele?.cloneNode(true);
  for (const carte of [...section.querySelectorAll('.carte-constat')]) carte.remove();
  return { doc, section, gabarit };
}

const el = (doc, tag, classe, texte) => {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
};

/** Le nom du token, segment par segment, le mot visé en surbrillance. */
function nomDuToken(doc, nom, mot, classeDuMot) {
  const mention = el(doc, 'span', 'mention mention-token');
  const seg = el(doc, 'span', 'mention-seg');
  seg.append(el(doc, 'span', 'mention-signe'));
  nom.split('/').forEach((partie, rang, tout) => {
    if (rang) seg.append('/', doc.createElement('wbr'));
    seg.append(el(doc, 'span', `mention-partie${partie === mot ? ` ${classeDuMot}` : ''}${rang === tout.length - 1 ? ' mention-partie-fin' : ''}`, partie));
  });
  mention.append(seg);
  return mention;
}

/** Une valeur de variante : le composant qui la porte, puis « Propriété = valeur ». */
function valeur(doc, composant, propriete, val) {
  const bloc = el(doc, 'span', 'valeur-designee');
  const sujet = el(doc, 'span', 'mention mention-sujet');
  const seg = el(doc, 'span', 'mention-seg');
  seg.append(el(doc, 'span', 'mention-nom', composant));
  sujet.append(seg);
  bloc.append(sujet, ` ${propriete} = ${val}`);
  return bloc;
}

const CHOIX = [['.Cellule', 'Selected', 'false'], ['.Cellule', 'Selected', 'true'], ['.Cellule', 'Size', 'Small'], ['.Cellule', 'Size', 'Large'], ['StressTest', 'Size', 'M']];

function question(gabarit, doc, { mot, token, phrase, choisi }) {
  const carte = gabarit.cloneNode(true);
  carte.dataset.question = `C32:mot-inconnu:${mot}`;
  const ou = carte.querySelector('.carte-constat-ou');
  ou.replaceChildren(ou.querySelector('.mention-sujet'));
  ou.querySelector('.mention-sujet').removeAttribute('title');
  ou.querySelectorAll('.mention-seg:not(:first-child), wbr').forEach((e) => e.remove());
  ou.querySelector('.mention-nom').textContent = 'StressTest';
  const quoi = carte.querySelector('.carte-constat-quoi');
  const p = quoi.querySelector('.carte-constat-phrase');
  p.replaceChildren(...phrase(doc));
  quoi.append(el(doc, 'p', 'carte-constat-consequence', 'Il figure dans le nom de 1 token. Une fois sa valeur choisie, Architect vérifie que ce token est relié dans les bonnes variantes.'));
  const encart = carte.querySelector('.carte-constat-encart');
  const actuel = encart.querySelector('.carte-constat-actuel');
  actuel.querySelector('.carte-constat-colonne').textContent = 'Token';
  actuel.lastElementChild.replaceChildren(nomDuToken(doc, token, mot, 'mention-partie-retenu'));
  encart.querySelector(':scope > .carte-constat-colonne').textContent = 'Désigne';
  const modeleReponse = encart.querySelector('.carte-constat-reponse');
  encart.querySelectorAll('.carte-constat-reponse').forEach((e) => e.remove());
  const reponses = [...CHOIX.map(([c, p2, v]) => valeur(doc, c, p2, v)), el(doc, 'span', 'aucune-valeur', 'Aucune valeur, un mot de description qu’Architect ne vérifie pas')];
  reponses.forEach((contenu, rang) => {
    const ligne = modeleReponse.cloneNode(true);
    ligne.classList.toggle('carte-constat-choisi', rang === choisi);
    ligne.querySelector('input').name = `groupe-${mot}`;
    if (rang === choisi) ligne.querySelector('input').setAttribute('checked', '');
    ligne.querySelector('.carte-constat-reponse-texte').replaceChildren(contenu);
    encart.append(ligne);
  });
  const actions = carte.querySelector('.carte-constat-actions');
  const bouton = actions.querySelector('[data-action]');
  bouton.dataset.action = 'retenir';
  bouton.querySelector('span').textContent = 'Retenir';
  bouton.setAttribute('aria-label', `Retenir la valeur du mot ${mot}`);
  if (choisi === undefined) bouton.setAttribute('disabled', '');
  [...actions.querySelectorAll('.btn-texte')].find((b) => b.textContent === 'Sélectionner')?.remove();
  return carte;
}

const phraseInconnu = (mot) => (doc) => {
  const b = el(doc, 'b', '', mot);
  return ['Le mot ', b, ' ne désigne aucune valeur de variante.'];
};
const phrasePropriete = (doc) => ['Le mot ', el(doc, 'b', '', 'Selected'), ' est le nom d’une propriété de .Cellule, pas une de ses valeurs.'];

function ecranQuestions() {
  const { doc, section, gabarit } = panneauDesTokens(lire('c-questions'), 2);
  const inconnu = question(gabarit, doc, { mot: 'Unselected', token: 'StressTest/Info/Cellule/Color/Unselected/background', phrase: phraseInconnu('Unselected') });
  const propriete = question(gabarit, doc, { mot: 'Selected', token: 'StressTest/Info/Cellule/Color/Selected/background', phrase: phrasePropriete, choisi: 1 });
  section.append(inconnu, propriete);
  repere(inconnu.querySelector('.carte-constat-phrase'), 1);
  repere(inconnu.querySelector('.carte-constat-reponse:last-of-type'), 2);
  repere(propriete.querySelector('.carte-constat-choisi'), 3);
  repere(inconnu.querySelector('[data-action]'), 4);
  return doc;
}

function ecranApres() {
  const { doc, section } = panneauDesTokens(lire('c-tranchee'), 2);
  const tranchee = lire('c-tranchee');
  const correction = [...tranchee.querySelectorAll('aside .carte-constat')].find((c) => c.querySelector('[data-action="appliquer"]') && c.querySelectorAll('.carte-constat-ligne').length > 2);
  const carte = doc.importNode(correction, true);
  const ou = carte.querySelector('.carte-constat-ou');
  ou.replaceChildren(ou.querySelector('.mention-sujet'));
  ou.querySelector('.mention-sujet').removeAttribute('title');
  ou.querySelectorAll('.mention-seg:not(:first-child), wbr').forEach((e) => e.remove());
  ou.querySelector('.mention-nom').textContent = 'StressTest';
  carte.querySelector('.carte-constat-phrase').replaceChildren('Le mot ', el(doc, 'b', '', 'Unselected'), ' désignera Selected = false de .Cellule');
  carte.querySelector('.carte-constat-consequence').textContent = 'Architect retient ce choix pour StressTest et ne pose plus la question.';
  const lignes = [...carte.querySelectorAll('.carte-constat-ligne:not(.carte-constat-titres)')];
  lignes.slice(1).forEach((l) => l.remove());
  const ligne = lignes[0];
  ligne.querySelector('input').setAttribute('checked', '');
  carte.querySelector('.carte-constat-titres input').setAttribute('checked', '');
  ligne.querySelector('.carte-constat-avant').replaceChildren(nomDuToken(doc, 'StressTest/Info/Cellule/Color/Unselected/background', 'Unselected', 'mention-partie-retenu'));
  ligne.querySelector('.carte-constat-apres').replaceChildren(valeur(doc, '.Cellule', 'Selected', 'false'));
  const appliquer = carte.querySelector('[data-action="appliquer"]');
  appliquer.removeAttribute('disabled');
  [...carte.querySelectorAll('.btn-texte')].find((b) => b.textContent === 'Sélectionner')?.remove();
  const { gabarit } = panneauDesTokens(lire('c-questions'), 2);
  const propriete = question(gabarit, doc, { mot: 'Selected', token: 'StressTest/Info/Cellule/Color/Selected/background', phrase: phrasePropriete, choisi: 1 });
  section.append(doc.importNode(carte, true), doc.importNode(propriete, true));
  repere(section.querySelector('.carte-constat-apres .valeur-designee'), 5);
  repere(section.querySelector('[data-action="appliquer"]'), 6);
  return doc;
}

function monter(id, doc) {
  const cadre = document.getElementById(id);
  const style = `<style>${G.feuille}</style><style>
    img[src^="blob:"] { visibility: hidden; }
    .valeur-designee { display: inline-flex; gap: 6px; align-items: center; }
    .aucune-valeur { color: var(--figma-color-text-secondary, #a0a0a0); }
    .repere-maquette { outline: 1px dashed #ff6fb5; outline-offset: 2px; position: relative; overflow: visible !important; }
    .repere-maquette::after { content: attr(data-repere); position: absolute; top: -9px; right: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: #ff6fb5; color: #101113; font: 600 11px/16px system-ui, sans-serif; text-align: center; }
  </style>`;
  cadre.srcdoc = `<!doctype html><html class="${G.etats['c-questions'].classe}"><head><meta charset="utf-8">${style}</head><body>${doc.body.innerHTML}</body></html>`;
}

monter('questions', ecranQuestions());
monter('apres', ecranApres());
