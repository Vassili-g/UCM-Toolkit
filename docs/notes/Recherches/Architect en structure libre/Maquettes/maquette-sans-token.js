// L'écran vient du DOM figé de la galerie sombre d'Architect (t-libre et t-libre-sans-token), les cartes de CONSTATS-UCM.html,
// les bandes et les puces des éléments d'autres états de la même galerie. Seuls le décompte et les repères sont écrits ici.
const G = window.GALERIE;
const lire = (etat) => new DOMParser().parseFromString(G.etats[etat].corps, 'text/html');
const fragment = (html) => document.createRange().createContextualFragment(html);

/** La carte réelle d'un constat, par sa légende dans CONSTATS-UCM.html. */
function carte(code, legende) {
  const trouvee = G.cartes[code].find((entree) => entree.legende === legende);
  if (!trouvee) throw new Error(`Carte absente : ${legende}`);
  return fragment(trouvee.html);
}

/** Les constats de la vague V1 montrés sans token du composant, rangés par élément dans l'ordre du panneau. */
const SECTIONS = [
  { id: 'couleurs', libelle: 'Couleurs', cartes: [['C21', 'C21 · À vérifier · constat à faire']] },
  { id: 'tailles', libelle: 'Tailles et forme', cartes: [['C93', 'C93 · À corriger · correction'], ['C18', 'C18 · À vérifier · constat à faire']] },
  { id: 'libraries', libelle: 'Variables d’une ancienne library', cartes: [['C86', 'C86 · À corriger · constat à faire']] },
  { id: 'variants', libelle: 'Variants et layers', cartes: [['C89', 'C89 · À corriger · constat à faire']] },
];
const pluriel = (n) => `${n} point${n > 1 ? 's' : ''}`;

function repere(element, numero) {
  element.classList.add('repere-maquette');
  element.dataset.repere = String(numero);
}

function ecranApres() {
  const doc = lire('t-libre');
  const total = SECTIONS.reduce((n, section) => n + section.cartes.length, 0);
  doc.querySelector('.arch-resume-titre .meta').textContent = `11 variantes, analysé à 14:26, ${pluriel(total)}`;
  // L'alerte prend la forme titre et texte de creerAlerte (socle) : le fait vérifié, puis sa conséquence et le geste.
  const ligne = doc.querySelector('.alerte-corps p');
  ligne.className = 'alerte-titre';
  ligne.textContent = 'Aucune variable n’a « Carte » dans son nom';
  const texte = doc.createElement('p');
  texte.textContent = 'Architect ne propose donc aucun token pour les couleurs et les tailles de Carte. Si ses tokens portent un autre nom, choisissez leurs collections.';
  ligne.after(texte);
  doc.querySelector('.alerte-actions button span').textContent = 'Choisir les collections';
  // La pastille du bouton compte les constats qui ne sont pas des informations : un par carte ici.
  doc.querySelector('.bouton-panneau .pastille-compte').textContent = String(total);
  repere(doc.querySelector('.alerte'), 1);

  const sommaire = doc.querySelector('.sommaire-elements');
  const tout = sommaire.querySelector('[data-element="tout"]');
  tout.querySelector('.nombre').textContent = String(total);
  tout.setAttribute('aria-label', `Tout, ${pluriel(total)}`);
  const liste = doc.querySelector('.liste-des-constats');
  sommaire.replaceChildren(tout);
  liste.replaceChildren();
  for (const section of SECTIONS) {
    const n = section.cartes.length;
    const puce = fragment(G.bandes[section.id].puce).firstElementChild;
    puce.querySelector('.nombre').textContent = String(n);
    puce.setAttribute('aria-label', `${section.libelle}, ${pluriel(n)}`);
    sommaire.append(puce);
    const bloc = doc.createElement('div');
    bloc.className = 'section-element';
    bloc.dataset.element = section.id;
    const bande = fragment(G.bandes[section.id].bande).firstElementChild;
    bande.setAttribute('aria-expanded', 'true');
    bande.setAttribute('aria-label', `${section.libelle}, ${pluriel(n)}`);
    bande.querySelector('.nombre').textContent = String(n);
    bloc.append(bande);
    for (const [code, legende] of section.cartes) bloc.append(carte(code, legende));
    liste.append(bloc);
  }
  // En structure libre, Ignorer est masqué (lot 2.4) : les boutons des cartes de test qui le proposent sortent.
  for (const bouton of liste.querySelectorAll('button')) if (bouton.textContent.trim().startsWith('Ignorer')) bouton.remove();
  repere(sommaire, 2);
  const geste = [...liste.querySelectorAll('.carte-constat-geste')].find((element) => element.textContent.includes('ignorez'));
  if (geste) repere(geste, 3);
  return doc;
}

/** Le panneau des constats seul : la vue du composant et la poignée le poussent hors du cadre étroit. */
function panneauSeul(doc) {
  const panneau = doc.querySelector('aside.arch-laterale');
  for (const frere of [...panneau.parentElement.children]) if (frere !== panneau) frere.remove();
  return doc;
}

function monter(id, doc) {
  panneauSeul(doc);
  const cadre = document.getElementById(id);
  const style = `<style>${G.feuille}</style><style>
    img[src^="blob:"] { visibility: hidden; }
    .repere-maquette { outline: 1px dashed #ff6fb5; outline-offset: 2px; position: relative; }
    .repere-maquette::after { content: attr(data-repere); position: absolute; top: -9px; right: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: #ff6fb5; color: #101113; font: 600 11px/16px system-ui, sans-serif; text-align: center; }
  </style>`;
  cadre.srcdoc = `<!doctype html><html class="${G.etats['t-libre'].classe}"><head><meta charset="utf-8">${style}</head><body>${doc.body.innerHTML}</body></html>`;
}

monter('avant', lire('t-libre-sans-token'));
monter('apres', ecranApres());
