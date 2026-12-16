// Les écrans reprennent les DOM figés par extraire-galerie.mjs, jeu sorties.
// Les noms, comptes et valeurs ajoutés sont inventés. Le script ne lit aucun fichier Figma ni aucun fichier d'un client.
const galerie = window.GALERIES.exporter;
const lire = (etat) => new DOMParser().parseFromString(galerie[etat].corps, 'text/html');
const clone = (element) => element.cloneNode(true);
const texte = (racine, selecteur, valeur) => { racine.querySelector(selecteur).textContent = valeur; };
const CHEVRON_BAS = 'M4 6 8 10 12 6';

// Un repère numéroté entoure un ajout ; chaque numéro a sa ligne de légende sous l'écran.
function reperer(element, numero) {
  element.classList.add('repere');
  element.dataset.repere = numero;
}

const FICHIERS = [
  ['.ucm/', 'tokens.json', '128 variables'],
  ['src/tokens/', 'color.ts', '86 couleurs'],
  ['src/tokens/', 'dimension.ts', '31 mesures'],
  ['src/tokens/', 'number.ts', '6 nombres'],
  ['src/tokens/', 'typography.ts', '5 styles de texte'],
];

/** La carte des fichiers envoyés, faite de la carte d'une collection sans sa case. */
function carteDesFichiers(doc, { changements = {}, retire = null } = {}) {
  const carte = clone(doc.querySelector('.tokens-collections .carte'));
  carte.classList.remove('ecartee');
  const tete = carte.querySelector('.tete');
  const vide = doc.createElement('span');
  vide.setAttribute('aria-hidden', 'true');
  tete.querySelector('input').replaceWith(vide);
  const bouton = carte.querySelector('.tete-bouton');
  bouton.setAttribute('aria-expanded', 'true');
  bouton.querySelector('.signe').remove();
  texte(carte, '.nom', `${FICHIERS.length} fichiers`);
  texte(carte, '.meta', 'tokens.json et 4 fichiers TypeScript');
  const droite = carte.querySelector('.droite');
  const chevron = droite.querySelector('svg');
  chevron?.querySelector('path')?.setAttribute('d', CHEVRON_BAS);
  droite.replaceChildren(...(chevron ? [chevron] : []));
  const touches = Object.keys(changements).length + (retire ? 1 : 0);
  if (touches > 0) {
    const compte = doc.createElement('span');
    compte.className = 'compte-changements';
    compte.innerHTML = `<span class="nombre">${touches}</span> fichiers modifiés`;
    droite.prepend(compte);
  }

  const corps = doc.createElement('div');
  corps.className = 'noms-corps';
  for (const [dossier, nom, contenu] of FICHIERS) {
    corps.append(rangee(doc, dossier, nom, contenu, changements[nom]));
  }
  if (retire) corps.append(rangee(doc, 'src/tokens/', retire, 'plus aucune variable de ce type', 'retrait'));
  carte.append(corps);
  return carte;
}

function rangee(doc, dossier, nom, contenu, changement) {
  const r = doc.createElement('div');
  r.className = 'rang-fichier';
  const pile = doc.createElement('div');
  pile.className = 'pile';
  pile.innerHTML = `<span class="nom-fichier"><span class="dossier-fichier">${dossier}</span>${nom}</span><span class="meta">${contenu}</span>`;
  r.append(pile);
  if (changement) {
    const c = doc.createElement('span');
    c.className = `compte-changements${changement === 'retrait' ? ' compte-retraits' : ''}`;
    c.innerHTML = changement === 'retrait' ? 'à retirer du dépôt' : `<span class="nombre">${changement}</span> ${changement === 1 ? 'changement' : 'changements'}`;
    r.append(c);
  }
  return r;
}

function sectionDesFichiers(doc, options) {
  const section = doc.createElement('div');
  section.className = 'tokens-collections';
  const titre = clone(doc.querySelector('.tokens-collections .intertitre'));
  texte(titre, 'h2', 'Fichiers envoyés');
  section.append(titre, carteDesFichiers(doc, options));
  return section;
}

/** Le pied d'un dépôt connecté : le sélecteur de destination de depots-actif-deplie, sans son tiroir. */
function piedConnecte(doc, resume, { bloque = false } = {}) {
  const pied = clone(lire('depots-actif-deplie').querySelector('.pied-de-publication'));
  pied.querySelector('.tiroir-de-destination').remove();
  pied.querySelector('.selecteur-de-destination').setAttribute('aria-expanded', 'false');
  if (bloque) {
    const etat = clone(lire('tokens-points-bloquants').querySelector('.etat-de-publication'));
    etat.querySelector('.ligne-fixe-texte').textContent = '1 point à corriger';
    pied.querySelector('.etat-de-publication').replaceWith(etat);
  } else {
    texte(pied, '.etat-de-publication .ligne-fixe-texte', resume);
  }
  const bouton = pied.querySelector('.btn-primary');
  texte(bouton, 'span', 'Publier');
  bouton.disabled = bloque;
  doc.querySelector('.pied-de-publication').replaceWith(pied);
  return pied;
}

function ecranTokens(id) {
  const doc = lire('tokens-changements-depliee');
  // L'état source garde la feuille des changements ouverte ; l'écran montre la vue sous elle.
  doc.querySelector('.feuille-voile')?.remove();
  doc.querySelector('.tokens-collections .carte.ecartee')?.remove();
  const variables = doc.querySelector('.tokens-collections');
  if (id === 'fichiers' || id === 'refus') {
    doc.querySelector('.chg-section').replaceChildren();
    variables.querySelectorAll('.compte-changements').forEach((c) => c.remove());
  } else {
    const bande = doc.querySelector('.bande-element');
    texte(bande, '.nombre', '8');
    bande.setAttribute('aria-label', 'Changements depuis la dernière publication, 8');
    const comptes = variables.querySelectorAll('.compte-changements');
    comptes[0].className = 'compte-changements';
    comptes[0].innerHTML = '<span class="nombre">1</span> changement';
  }
  const fichiers = id === 'changements'
    ? sectionDesFichiers(doc, { changements: { 'tokens.json': 8, 'color.ts': 6, 'dimension.ts': 2 }, retire: 'gradient.ts' })
    : sectionDesFichiers(doc);
  variables.after(fichiers);
  reperer(fichiers, 1);

  if (id === 'refus') {
    const alerte = clone(lire('tokens-points-bloquants').querySelector('.tokens-alertes .carte-constat'));
    texte(alerte, '.carte-constat-phrase', 'Une variable dépend de deux collections à modes, « theme » et « brands » :');
    texte(alerte, '.carte-constat-consequence', 'Les fichiers TypeScript ne peuvent pas écrire sa valeur, car elle change avec les modes des deux collections.');
    const liste = alerte.querySelector('.carte-constat-encart');
    liste.replaceChildren(liste.firstElementChild);
    liste.firstElementChild.textContent = 'theme / bouton/fond';
    texte(alerte, '.carte-constat-geste > span:last-child', 'Dans Figma, liez cette variable à une variable d’une seule de ces deux collections, puis actualisez dans le plugin.');
    doc.querySelector('.tokens-alertes').replaceChildren(alerte);
    reperer(alerte, 2);
  }
  const pied = piedConnecte(doc, '128 variables · 5 fichiers', { bloque: id === 'refus' });
  reperer(pied.querySelector('.etat-de-publication'), id === 'refus' ? 3 : 2);
  return doc;
}

function ecranReglage(id) {
  const doc = lire('depots-actif-deplie');
  const info = doc.querySelector('.destination-info');
  const lignes = id === 'reglage'
    ? ['Contrats dans src/components, tokens dans .ucm/tokens.json.', 'Fichiers TypeScript dans src/tokens : un fichier par type de variable, avec les valeurs finales de chaque mode.']
    : ['Contrats dans src/components, tokens dans src/tokens/tokens.json.', 'Seul tokens.json est envoyé. Un développeur peut ajouter des fichiers TypeScript dans ucm.config.json.'];
  const fin = info.lastElementChild;
  info.replaceChildren(...lignes.map((l) => { const p = doc.createElement('p'); p.textContent = l; return p; }), fin);
  reperer(info, 1);
  return doc;
}

const ECRANS = {
  fichiers: () => ecranTokens('fichiers'),
  changements: () => ecranTokens('changements'),
  refus: () => ecranTokens('refus'),
  reglage: () => ecranReglage('reglage'),
  'sans-sorties': () => ecranReglage('sans-sorties'),
};

for (const [id, preparer] of Object.entries(ECRANS)) {
  const doc = preparer();
  const cadre = document.getElementById(id);
  const css = new URL('galerie/sorties-exporter.css', location.href).href;
  const ajustements = new URL('maquette-sorties-ecran.css', location.href).href;
  cadre.addEventListener('load', () => {
    const d = cadre.contentDocument;
    // La hauteur suit le contenu, pour montrer l'écran entier jusqu'au pied.
    // Le tiroir des dépôts se pose sur la fenêtre du plugin : ces écrans gardent la hauteur de la galerie, 760 px.
    const hauteurMinimale = d.querySelector('.tiroir-de-destination') ? 760 : 0;
    const redimensionner = () => { cadre.style.height = '1px'; cadre.style.height = `${Math.max(hauteurMinimale, Math.ceil(d.getElementById('app').getBoundingClientRect().height + 2))}px`; };
    // Les instantanés ne portent aucun script du plugin : un clic ne simule aucun calcul.
    d.addEventListener('click', (e) => { if (e.target.closest('input, button')) e.preventDefault(); });
    requestAnimationFrame(redimensionner);
    cadre.dataset.pret = 'oui';
  });
  cadre.srcdoc = `<!doctype html><html lang="fr" class="${galerie['tokens-collections'].classe}"><head><meta charset="utf-8"><link rel="stylesheet" href="${css}"><link rel="stylesheet" href="${ajustements}"></head><body>${doc.body.innerHTML}</body></html>`;
}
