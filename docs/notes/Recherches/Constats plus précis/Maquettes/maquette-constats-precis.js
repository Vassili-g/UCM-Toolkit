// Les cartes viennent des DOM figés des galeries sombres d'Architect et de Palettes. Les mentions sont dessinées par les fonctions
// réelles du kit et du socle (galerie/p45-mentions.js). Les textes « après » sont provisoires : Codex les rédige au lot.
const G = window.GALERIES;
const M = window.MENTIONS;
const lire = (plugin, etat) => new DOMParser().parseFromString(G[plugin][etat].corps, 'text/html');
const texte = (balise, classe, contenu) => {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (contenu !== undefined) element.textContent = contenu;
  return element;
};
/** Une phrase faite de morceaux : une chaîne reste du texte, un élément (une mention) s'insère tel quel. */
const phrase = (balise, classe, morceaux) => {
  const element = texte(balise, classe);
  morceaux.forEach((morceau) => element.append(typeof morceau === 'string' ? document.createTextNode(morceau) : morceau));
  return element;
};

// La couleur d'une mention de palette vient de l'écran de Palettes : on reprend celle d'Ardoise, figée dans la galerie.
function paletteColoree(nom, style) {
  const mention = M.palette(nom);
  if (style) mention.setAttribute('style', style);
  return mention;
}
const STYLE_ARDOISE = '--fond-de-mention: #404143; --encre-de-mention: #abafb7; --point-de-mention: #8e949e;';
const STYLE_GRIS = '--fond-de-mention: #3f4042; --encre-de-mention: #b4b6ba; --point-de-mention: #9a9ca1;';
const STYLE_NEUTRE = '--fond-de-mention: #3b4046; --encre-de-mention: #aab3bd; --point-de-mention: #7f8a96;';

/* Point 3. Palette non copiée : la palette d'origine est nommée. */
function carteCopie(apres) {
  const carte = lire('palettes', 'copie-sans-couleur').querySelector('.constat-hote').cloneNode(true);
  if (!apres) return carte;
  const contexte = carte.querySelector('.carte-constat-contexte');
  const ou = texte('div', 'carte-constat-ou');
  ou.append(paletteColoree('gray', STYLE_GRIS));
  contexte.append(ou);
  carte.querySelector('.carte-constat-phrase').replaceChildren(...phrase('span', '', [
    texte('b', '', 'Palette non copiée'), '. Toutes ses variables sont liées à celles de ', paletteColoree('neutral', STYLE_NEUTRE), '.',
  ]).childNodes);
  carte.querySelector('.carte-constat-geste span:last-child').replaceChildren(...phrase('span', '', [
    'Copiez d’abord ', paletteColoree('neutral', STYLE_NEUTRE), ', puis gray.',
  ]).childNodes);
  return carte;
}

/* Point 4. Tokens non écrits : la collection passe dans sa mention. */
function carteCouche(apres) {
  const carte = lire('palettes', 'couche-interdite').querySelector('.constat-hote').cloneNode(true);
  if (!apres) return carte;
  carte.querySelector('.carte-constat-ou').append(M.collection('theme'));
  carte.querySelector('.carte-constat-phrase').replaceChildren(...phrase('span', '', [
    texte('b', '', 'Tokens non écrits'), '. Cette collection contient des variables liées à celles de ', M.collection('primitives'),
    '. Les couleurs d’une palette s’écrivent dans primitives.',
  ]).childNodes);
  return carte;
}

/* Point 1. Couches groupées : les modes passent dans un encart, la phrase ne les compte plus. */
function carteCouches(apres) {
  const doc = lire('architect', 't-couches-groupees');
  const carte = [...doc.querySelectorAll('#panneau-a-appliquer .carte-constat')].find((element) => /modes\./.test(element.textContent));
  const copie = carte.cloneNode(true);
  if (!apres) return copie;
  const phraseActuelle = copie.querySelector('.carte-constat-phrase');
  // La phrase garde ses mentions de collection ; seule la fin « , sur 2 modes. » devient un point.
  const dernier = [...phraseActuelle.childNodes].reverse().find((noeud) => noeud.nodeType === Node.TEXT_NODE && /modes?\./.test(noeud.textContent));
  if (dernier) dernier.textContent = '.';
  const encart = texte('div', 'carte-constat-encart p45-encart-modes');
  encart.append(phrase('div', 'carte-constat-liste-ligne', ['Dans les modes ', M.mode('theme', 'Light'), ' et ', M.mode('theme', 'Dark'), '.']));
  phraseActuelle.closest('.carte-constat-quoi').after(encart);
  return copie;
}

/* Point 2. Le geste nomme la variable, et le mode quand la ligne Où ne le cite pas déjà (`mode` nul). */
const enMode = (variable, mode) => (mode ? [' en mode ', M.mode(variable.collection, mode)] : []);
function carteLien(etat, apres, variable, mode, choisir) {
  const doc = lire('architect', etat);
  const carte = [...doc.querySelectorAll('#panneau-a-appliquer .carte-constat')].find((element) => /fenêtre Variables/.test(element.textContent));
  const copie = carte.cloneNode(true);
  if (!apres) return copie;
  const cible = [...copie.querySelectorAll('.carte-constat-geste span:last-child')].find((element) => /fenêtre Variables/.test(element.textContent));
  if (cible) {
    cible.replaceChildren(...phrase('span', '', choisir
      ? ['Dans la fenêtre Variables, choisissez à quelle variable lier ', M.variable(variable.collection, variable.chemin), ...enMode(variable, mode), '.']
      : ['Dans la fenêtre Variables, modifiez la liaison de ', M.variable(variable.collection, variable.chemin), ...enMode(variable, mode), '.']).childNodes);
  }
  return copie;
}

const CADRES = [
  { id: 'couches', plugin: 'architect', etat: 't-couches-groupees', carte: carteCouches },
  
  { id: 'question', plugin: 'architect', etat: 't-sens-partage', carte: (apres) => carteLien('t-sens-partage', apres, { collection: 'theme', chemin: 'secondary/solid/foreground' }, null, true) },
  { id: 'copie', plugin: 'palettes', etat: 'copie-sans-couleur', carte: carteCopie },
  { id: 'couche', plugin: 'palettes', etat: 'couche-interdite', carte: carteCouche },
];

function redimensionner(frame) {
  if (frame.contentDocument?.body) frame.style.height = `${frame.contentDocument.body.scrollHeight + 4}px`;
}

async function monter(frame, plugin, etat, element) {
  const classe = G[plugin][etat].classe;
  const ajout = G[plugin][etat].ajout ?? '';
  frame.srcdoc = `<!doctype html><html lang="fr" class="${classe}"><head><meta charset="utf-8"><link rel="stylesheet" href="galerie/p45-${plugin}.css"><style>${ajout}
  /* La carte est cadrée seule pour comparer avant et après, sans le reste de l'écran. */
  html, body { height: auto; min-height: 0; overflow: visible; }
  body { padding: 12px; }
  </style></head><body></body></html>`;
  await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  frame.contentDocument.body.append(frame.contentDocument.importNode(element, true));
  redimensionner(frame);
  setTimeout(() => redimensionner(frame), 300);
}

for (const { id, plugin, etat, carte } of CADRES) {
  if (!G[plugin]?.[etat]) continue;
  monter(document.getElementById(`${id}-avant`), plugin, etat, carte(false));
  monter(document.getElementById(`${id}-apres`), plugin, etat, carte(true));
}
