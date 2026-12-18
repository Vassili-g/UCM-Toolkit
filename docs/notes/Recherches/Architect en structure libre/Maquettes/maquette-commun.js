// Les outils communs aux maquettes de P46 : lire un état figé de la galerie, reprendre une carte réelle, poser un repère et
// monter un écran dans son iframe avec la feuille réelle d'Architect.
const G = window.GALERIE;
const lire = (etat) => new DOMParser().parseFromString(G.etats[etat].corps, 'text/html');
const fragment = (html) => document.createRange().createContextualFragment(html);

/** La carte réelle d'un constat, par sa légende dans CONSTATS-UCM.html. */
function carte(code, legende) {
  const trouvee = G.cartes[code].find((entree) => entree.legende === legende);
  if (!trouvee) throw new Error(`Carte absente : ${legende}`);
  return fragment(trouvee.html);
}

function repere(element, numero) {
  element.classList.add('repere-maquette');
  element.dataset.repere = String(numero);
}

/** Le panneau des constats seul : la vue du composant et la poignée le poussent hors du cadre étroit. */
function panneauSeul(doc) {
  const panneau = doc.querySelector('aside.arch-laterale');
  for (const frere of [...panneau.parentElement.children]) if (frere !== panneau) frere.remove();
  return doc;
}

/**
 * Les onglets de la Configuration retenus en 5.7 : Réglages, Composants (déclarations A et B), Library (C et D), Historique.
 * `choisi` est l'onglet ouvert ; son panneau reçoit `sections` à la place de celles de Réglages.
 */
function ongletsDeConfiguration(doc, choisi, sousTitre, sections) {
  const onglets = doc.querySelector('.onglets[aria-label="Configuration"]');
  const [reglages, historique] = onglets.querySelectorAll('.onglet');
  for (const [id, libelle] of [['composants', 'Composants'], ['library', 'Library']]) {
    const onglet = reglages.cloneNode(true);
    onglet.id = `onglet-${id}`;
    onglet.textContent = libelle;
    onglet.setAttribute('aria-selected', String(libelle === choisi));
    onglets.insertBefore(onglet, historique);
  }
  reglages.setAttribute('aria-selected', 'false');
  doc.querySelector('.onglets[aria-label="Configuration"] + .subtitle').textContent = sousTitre;
  const panneau = doc.getElementById('panneau-reglages');
  panneau.id = `panneau-${choisi.toLowerCase()}`;
  panneau.replaceChildren(...sections);
  return onglets;
}

/**
 * `script` s'exécute dans l'iframe : il pose ce que le HTML ne garde pas, comme une case cochée ou à moitié cochée.
 * `feuille` ajoute les règles des éléments que la maquette propose et que le plugin n'a pas encore. `galerie` et `classe` montent
 * l'écran d'une autre extraction que `galerie/p46-architect.js`.
 */
function monter(id, doc, { script: code = '', feuille = '', galerie = G, classe = G?.etats['t-libre'].classe } = {}) {
  const cadre = document.getElementById(id);
  const style = `<style>${galerie.feuille}</style><style>
    img[src^="blob:"] { visibility: hidden; }
    .repere-maquette { outline: 1px dashed #ff6fb5; outline-offset: 2px; position: relative; overflow: visible !important; }
    .repere-maquette::after { content: attr(data-repere); position: absolute; top: -9px; right: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: #ff6fb5; color: #101113; font: 600 11px/16px system-ui, sans-serif; text-align: center; }
    ${feuille}
  </style>`;
  const script = code ? `<script>${code}<\/script>` : '';
  cadre.srcdoc = `<!doctype html><html class="${classe}"><head><meta charset="utf-8">${style}</head><body>${doc.body.innerHTML}${script}</body></html>`;
}
