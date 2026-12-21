// Maquette 2.1 de P57 : la question d'une propriété qu'une instance exposée remonte (Q3, D7) et la question d'un texte sans
// propriété de texte (Q4). Les écrans sont les états réels de la galerie sombre d'Architect, figés par `extraire-galerie.mjs` :
// le panneau Composant d'Alert (`i-garder`), la section d'un constat (`c-afaire-axe-non-expose`) et la carte de question du mode
// Tokens (`t-regle-d-alias-plusieurs-candidates`). Les outils `lire`, `repere` et `monter` viennent de la maquette commune de P46.

function el(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

const b = (doc, texte) => el(doc, 'b', '', texte);

/** Le panneau des constats déplié : la galerie lui donne la hauteur de la fenêtre. */
const DEPLIE = 'main, .corps, aside.panneau-lateral, .container, .page-stack, .liste-des-constats { height: auto !important; max-height: none !important; overflow: visible !important; }';

/** La carte de question réelle du mode Tokens, sur le sujet d'Alert. */
function question(doc, { phrase, reponses, geste }, groupe) {
  const modele = lire('t-regle-d-alias-plusieurs-candidates').querySelector('.constat-question');
  const carte = doc.importNode(modele, true);
  carte.removeAttribute('data-constat');
  // La mention réelle d'Alert, sans le variant : la question vaut pour le composant entier.
  const sujet = doc.importNode(lire('c-afaire-axe-non-expose').querySelector('.carte-constat-ou .mention-sujet'), true);
  sujet.removeAttribute('title');
  [...sujet.children].slice(1).forEach((seg) => seg.remove());
  sujet.querySelectorAll('wbr').forEach((w) => w.remove());
  carte.querySelector('.carte-constat-ou').replaceChildren(sujet);
  carte.querySelector('.carte-constat-phrase').replaceChildren(...phrase);
  const encart = carte.querySelector('[data-forme="choix"]');
  const ligne = encart.querySelector('.carte-constat-reponse');
  encart.querySelectorAll('.carte-constat-reponse').forEach((r) => r.remove());
  for (const texte of reponses) {
    const r = ligne.cloneNode(true);
    r.querySelector('input').name = groupe;
    r.querySelector('.carte-constat-reponse-texte').replaceChildren(texte);
    encart.append(r);
  }
  carte.querySelector('.carte-constat-geste span:last-child').textContent = geste;
  const ouvrir = carte.querySelector('[aria-label^="Ouvrir la fiche"]');
  ouvrir.textContent = 'Sélectionner';
  ouvrir.setAttribute('aria-label', 'Sélectionner');
  return carte;
}

/** Une section dépliée du panneau, sur le modèle réel de la section « Variants et layers » à un point. */
function section(doc, element, cartes) {
  const modele = lire('c-afaire-axe-non-expose').querySelector('.section-element[data-element="variants"]');
  const s = doc.importNode(modele, true);
  const tenue = doc.querySelector(`.section-element[data-element="${element}"]`);
  if (tenue) {
    s.dataset.element = element;
    const titre = tenue.querySelector('.titre').textContent;
    s.querySelector('.bande-element .titre').textContent = titre;
    s.querySelector('.bande-element .signe').replaceWith(tenue.querySelector('.signe').cloneNode(true));
    s.querySelector('.bande-element').setAttribute('aria-label', `${titre}, ${cartes.length} points`);
  }
  s.querySelector('.bande-element .nombre').textContent = String(cartes.length);
  s.querySelector('.carte-constat').replaceWith(...cartes);
  if (tenue) tenue.replaceWith(s);
  else doc.querySelector(".section-element[data-element=\"couleurs\"]").before(s);
  return s;
}

/** Le résumé et les puces de filtre suivent les nouvelles cartes : une puce par section, sur le modèle réel de la puce Couleurs. */
function compteurs(doc, sections, total) {
  const meta = doc.querySelector('.arch-resume-titre .meta');
  meta.textContent = meta.textContent.replace(/1 point$/, `${total} points`);
  const tout = doc.querySelector('.puce-element[data-element="tout"]');
  tout.querySelector('.nombre').textContent = String(total);
  tout.setAttribute('aria-label', `Tout, ${total} points`);
  let apres = doc.querySelector('.puce-element[data-element="couleurs"]');
  for (const [element, titre, nombre] of sections) {
    const puce = apres.cloneNode(true);
    puce.dataset.element = element;
    puce.setAttribute('aria-label', `${titre}, ${nombre} points`);
    puce.querySelector('span:not(.signe):not(.nombre)').textContent = titre;
    puce.querySelector('.nombre').textContent = String(nombre);
    const signe = doc.querySelector(`.section-element[data-element="${element}"] .bande-element .signe`).cloneNode(true);
    signe.classList.replace('signe-24', 'signe-14');
    puce.querySelector('.signe').replaceWith(signe);
    apres.after(puce);
    apres = puce;
  }
}

function panneau() {
  const doc = lire('i-garder');

  const taille = question(doc, {
    phrase: ['L’instance ', b(doc, 'Icon'), ' d’Alert montre la propriété ', b(doc, 'Size'), ' d’Icon. Le développeur pourra donc choisir la taille de l’icône. Toutes les variantes d’Alert posent ', b(doc, 'Medium'), '.'],
    reponses: ['La taille de l’icône est fixe', 'Le développeur peut choisir la taille'],
    geste: 'Dites si le développeur peut changer la taille de l’icône',
  }, 'q-taille');
  repere(taille.querySelector('.carte-constat-phrase'), 1);
  repere(taille.querySelector('[data-forme="choix"]'), 2);

  const glyphe = question(doc, {
    phrase: ['L’instance ', b(doc, 'Icon'), ' d’Alert montre la propriété ', b(doc, 'Glyph'), ' d’Icon. Le développeur pourra donc choisir l’icône. Les règles d’Alert donnent une icône fixe à chaque type.'],
    reponses: ['L’icône de chaque type est fixe', 'Le développeur peut choisir l’icône'],
    geste: 'Dites si le développeur peut changer l’icône',
  }, 'q-glyphe');
  repere(glyphe.querySelector('.carte-constat-phrase'), 3);
  section(doc, 'variants', [taille, glyphe]);

  const titre = question(doc, {
    phrase: ['Le texte ', b(doc, 'label'), ' (« Titre ») n’a pas de propriété de texte. Le développeur ne pourra pas le changer.'],
    reponses: ['Ce texte change d’une alerte à l’autre', 'Ce texte est toujours le même'],
    geste: 'Dites si le développeur doit pouvoir changer ce texte',
  }, 'q-titre');
  repere(titre.querySelector('.carte-constat-phrase'), 4);
  repere(titre.querySelector('[data-forme="choix"]'), 5);
  const description = question(doc, {
    phrase: ['Le texte ', b(doc, 'label-2'), ' (« Description ») n’a pas de propriété de texte. Le développeur ne pourra pas le changer.'],
    reponses: ['Ce texte change d’une alerte à l’autre', 'Ce texte est toujours le même'],
    geste: 'Dites si le développeur doit pouvoir changer ce texte',
  }, 'q-description');
  section(doc, 'texte', [titre, description]);

  compteurs(doc, [['texte', 'Texte', 2], ['variants', 'Variants et layers', 2]], 5);
  panneauSeul(doc);
  monter('panneau', doc, { classe: G.etats['i-garder'].classe, feuille: DEPLIE });
}

panneau();
