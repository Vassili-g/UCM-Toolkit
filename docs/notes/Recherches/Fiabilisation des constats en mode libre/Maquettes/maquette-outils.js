// Les aides communes aux maquettes de P58 : poser un élément, isoler une carte, écrire une liste de choix, une variable ou un chemin.
// Charger après la maquette commune de P46.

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
