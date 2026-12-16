// Les écrans reprennent les DOM figés par extraire-galerie.mjs, jeu sorties.
// Les noms, comptes et valeurs ajoutés sont inventés. Le script ne lit aucun fichier Figma ni aucun fichier d'un client.
const galerie = window.GALERIES.exporter;
const lire = (etat) => new DOMParser().parseFromString(galerie[etat].corps, 'text/html');
const clone = (element) => element.cloneNode(true);
const texte = (racine, selecteur, valeur) => { racine.querySelector(selecteur).textContent = valeur; };

// Icônes proposées. Les trois premières suivent les signes du kit : grille de 16, trait de 1,4.
const svg16 = (trace) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trace}</svg>`;
const DOC = '<path d="M4 1.8h5.5L12.5 4.8V14.2H4z"/><path d="M9.5 1.8v3h3"/>';
const ICONES = {
  // Fichiers produits : un document devant un second, pour une section de résultat et non une collection.
  fichiers: svg16('<path d="M6 1.8h4.5L13.5 4.8V12.2H6z"/><path d="M10.5 1.8v3h3"/><path d="M3.5 4.8v9.4H10"/>'),
  // Un fichier TypeScript : le document du kit et les lettres TS, comme `css` porte #.
  typescript: svg16(`${DOC}<text x="8.2" y="12.2" font-size="5.2" text-anchor="middle" font-weight="700" fill="currentColor" stroke="none">TS</text>`),
  // Le signe `dtcg` du kit, pour tokens.json.
  dtcg: svg16('<path d="M8 1.5 13.5 4.4 8 7.3 2.5 4.4z"/><path d="m2.5 8 5.5 2.9L13.5 8M2.5 11.6l5.5 2.9 5.5-2.9"/>'),
  // Actualiser plein, de la même famille que l'engrenage : Font Awesome Free Solid 6.7.2, arrows-rotate (f021).
  actualiser: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M105.1 202.6c7.7-21.8 20.2-42.3 37.8-59.8c62.5-62.5 163.8-62.5 226.3 0L386.3 160H352c-17.7 0-32 14.3-32 32s14.3 32 32 32H463.5c0 0 0 0 0 0h.4c17.7 0 32-14.3 32-32V80c0-17.7-14.3-32-32-32s-32 14.3-32 32v35.2L414.4 97.6c-87.5-87.5-229.3-87.5-316.8 0C73.2 122 55.6 150.7 44.8 181.4c-5.9 16.7 2.9 34.9 19.5 40.8s34.9-2.9 40.8-19.5zM39 289.3c-5 1.5-9.8 4.2-13.7 8.2c-4 4-6.7 8.8-8.1 14c-.3 1.2-.6 2.5-.8 3.8c-.3 1.7-.4 3.4-.4 5.1V432c0 17.7 14.3 32 32 32s32-14.3 32-32V396.9l17.6 17.5 0 0c87.5 87.4 229.3 87.4 316.7 0c24.4-24.4 42.1-53.1 52.9-83.7c5.9-16.7-2.9-34.9-19.5-40.8s-34.9 2.9-40.8 19.5c-7.7 21.8-20.2 42.3-37.8 59.8c-62.5 62.5-163.8 62.5-226.3 0l-.1-.1L125.6 352H160c17.7 0 32-14.3 32-32s-14.3-32-32-32H48.4c-1.6 0-3.2 .1-4.8 .3s-3.1 .5-4.6 1z"/></svg>',
};

// Un repère numéroté entoure un ajout ; chaque numéro a sa ligne de légende sous l'écran.
function reperer(element, numero) {
  element.classList.add('repere');
  element.dataset.repere = numero;
}

function nouvelleIconeActualiser(doc, numero) {
  const bouton = doc.querySelector('.barre-lecture .icon-button[title="Actualiser"]');
  bouton.innerHTML = ICONES.actualiser;
  if (numero) reperer(bouton, numero);
}

const FICHIERS = [
  ['dtcg', '.ucm/', 'tokens.json', '128 variables'],
  ['typescript', 'src/tokens/', 'color.ts', '86 couleurs'],
  ['typescript', 'src/tokens/', 'dimension.ts', '31 mesures'],
  ['typescript', 'src/tokens/', 'number.ts', '6 nombres'],
  ['typescript', 'src/tokens/', 'typography.ts', '5 styles de texte'],
];

function rangee(doc, icone, dossier, nom, contenu, changement) {
  const r = doc.createElement('div');
  r.className = 'rang-fichier';
  r.innerHTML = `<span class="signe">${ICONES[icone]}</span><div class="pile"><span class="nom-fichier"><span class="dossier-fichier">${dossier}</span>${nom}</span><span class="meta">${contenu}</span></div>`;
  if (changement) {
    const c = doc.createElement('span');
    c.className = `compte-changements${changement === 'retrait' ? ' compte-retraits' : ''}`;
    c.innerHTML = changement === 'retrait' ? 'à retirer du dépôt' : `<span class="nombre">${changement}</span> ${changement === 1 ? 'changement' : 'changements'}`;
    r.append(c);
  }
  return r;
}

/** La carte des fichiers envoyés : la carte d'une collection, sans case, avec l'icône des fichiers produits. */
function carteDesFichiers(doc, { changements = {}, retire = null } = {}) {
  const carte = clone(doc.querySelector('.tokens-collections .carte'));
  carte.classList.add('carte-fichiers');
  carte.querySelector('.tete input').remove();
  const bouton = carte.querySelector('.tete-bouton');
  bouton.setAttribute('aria-expanded', 'true');
  bouton.querySelector('.signe').innerHTML = ICONES.fichiers;
  texte(carte, '.nom', `${FICHIERS.length} fichiers`);
  texte(carte, '.meta', 'tokens.json et 4 fichiers TypeScript');
  const droite = carte.querySelector('.droite');
  const chevron = droite.querySelector('svg');
  chevron.querySelector('path').setAttribute('d', 'M4 6 8 10 12 6');
  droite.replaceChildren(chevron);
  const touches = Object.keys(changements).length + (retire ? 1 : 0);
  if (touches > 0) {
    const compte = doc.createElement('span');
    compte.className = 'compte-changements';
    compte.innerHTML = `<span class="nombre">${touches}</span> fichiers modifiés`;
    droite.prepend(compte);
  }
  const corps = doc.createElement('div');
  corps.className = 'noms-corps';
  for (const [icone, dossier, nom, contenu] of FICHIERS) corps.append(rangee(doc, icone, dossier, nom, contenu, changements[nom]));
  if (retire) corps.append(rangee(doc, 'typescript', 'src/tokens/', retire, 'plus aucune variable de ce type', 'retrait'));
  carte.append(corps);
  return carte;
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

/** La carte « theme » de tokens-constat-collection, avec le refus d'une variable qui dépend de deux collections à modes. */
function carteRefusee() {
  const carte = lire('tokens-constat-collection').querySelector('.carte:has(.carte-constat)');
  const constat = carte.querySelector('.carte-constat');
  texte(constat, '.carte-constat-phrase', 'Cette variable dépend de deux collections à modes, theme et brands.');
  texte(constat, '.carte-constat-consequence', 'Les fichiers TypeScript ne peuvent pas écrire sa valeur, car elle change avec les modes des deux collections.');
  constat.querySelector('.mention-variable .mention-partie').textContent = 'bouton';
  constat.querySelector('.mention-variable .mention-partie-fin').textContent = 'fond';
  texte(constat, '.carte-constat-geste > span:last-child', 'Dans la fenêtre Variables, liez-la à une variable d’une seule de ces deux collections, puis actualisez dans le plugin.');
  reperer(constat, 1);
  return carte;
}

function ecranTokens(id) {
  const doc = lire('tokens-changements-depliee');
  // L'état source garde la feuille des changements ouverte ; l'écran montre la vue sous elle.
  doc.querySelector('.feuille-voile')?.remove();
  doc.querySelector('.tokens-collections .carte.ecartee')?.remove();
  const variables = doc.querySelector('.tokens-collections');
  if (id === 'changements') {
    const bande = doc.querySelector('.bande-element');
    texte(bande, '.nombre', '8');
    bande.setAttribute('aria-label', 'Changements depuis la dernière publication, 8');
    const comptes = variables.querySelectorAll('.compte-changements');
    comptes[0].className = 'compte-changements';
    comptes[0].innerHTML = '<span class="nombre">1</span> changement';
  } else {
    doc.querySelector('.chg-section').replaceChildren();
    variables.querySelectorAll('.compte-changements').forEach((c) => c.remove());
  }
  const fichiers = id === 'changements'
    ? sectionDesFichiers(doc, { changements: { 'tokens.json': 8, 'color.ts': 6, 'dimension.ts': 2 }, retire: 'gradient.ts' })
    : sectionDesFichiers(doc);
  variables.after(fichiers);
  if (id === 'refus') {
    variables.querySelectorAll('.carte')[2].replaceWith(carteRefusee());
  } else {
    reperer(fichiers.querySelector('.carte-fichiers .tete-bouton .signe'), 1);
  }
  const pied = piedConnecte(doc, '128 variables · 5 fichiers', { bloque: id === 'refus' });
  reperer(pied.querySelector('.etat-de-publication'), 2);
  nouvelleIconeActualiser(doc);
  return doc;
}

// Un choix segmenté, fait de la bascule Tokens / Composant de la barre.
function choixSegmente(doc, libelle, choix, actif) {
  const bloc = doc.createElement('div');
  bloc.className = 'reglage-choix';
  const titre = doc.createElement('span');
  titre.className = 'field-label';
  titre.textContent = libelle;
  const bascule = clone(doc.querySelector('.header .bascule'));
  bascule.setAttribute('aria-label', libelle);
  const modele = bascule.firstElementChild;
  bascule.replaceChildren(...choix.map((nom) => {
    const b = clone(modele);
    b.textContent = nom;
    b.setAttribute('aria-pressed', String(nom === actif));
    return b;
  }));
  bloc.append(titre, bascule);
  return bloc;
}

function ecranReglages(id) {
  const doc = lire('configuration-onglet-general');
  const actif = id !== 'sans-sorties';
  const parDepot = id === 'par-depot';
  const premier = doc.querySelector('.reglages .reglage');
  const bloc = clone(premier);
  const interrupteur = bloc.querySelector('.interrupteur');
  interrupteur.id = 'fichiers-code';
  interrupteur.setAttribute('aria-checked', String(actif));
  interrupteur.setAttribute('aria-labelledby', 'fichiers-code-libelle');
  interrupteur.setAttribute('aria-describedby', 'fichiers-code-aide');
  const libelle = bloc.querySelector('.field-label');
  libelle.id = 'fichiers-code-libelle';
  libelle.textContent = 'Fichiers pour le code';
  const aide = bloc.querySelector('.field-help');
  aide.id = 'fichiers-code-aide';
  aide.textContent = actif
    ? 'En plus de tokens.json, la publication dépose dans design-system-v3 des fichiers que le code emploie tels quels.'
    : 'La publication dépose seulement tokens.json dans design-system-v3.';
  if (parDepot) interrupteur.disabled = true;
  if (actif) {
    const reglages = doc.createElement('div');
    reglages.className = 'reglage-sous';
    reglages.append(
      // Premier livrable : TypeScript et JSON, un fichier par type ou un seul. Valeurs reste masqué tant qu'il n'a qu'une valeur.
      choixSegmente(doc, 'Format', ['TypeScript', 'JSON'], 'TypeScript'),
      choixSegmente(doc, 'Fichiers', ['Un par type', 'Un seul'], 'Un par type'),
    );
    const champ = clone(lire('depots-actif-deplie').querySelectorAll('.carte-depot-corps label.field')[1]);
    texte(champ, '.field-label', 'Dossier');
    const saisie = champ.querySelector('input');
    saisie.setAttribute('value', 'src/tokens');
    saisie.setAttribute('placeholder', 'src/tokens');
    saisie.name = 'dossier';
    const note = doc.createElement('p');
    note.className = 'field-help';
    note.textContent = parDepot
      ? 'Le dépôt design-system-v3 impose ces réglages. Pour les changer, demandez à un développeur de modifier ucm.config.json.'
      : 'Ce choix vaut pour le dépôt design-system-v3, sauf si le dépôt impose ses propres réglages.';
    if (parDepot) {
      reglages.querySelectorAll('.bascule-choix').forEach((b) => { b.disabled = true; });
      saisie.setAttribute('readonly', '');
      reglages.classList.add('reglage-impose');
      reperer(note, 2);
    }
    reglages.append(champ, note);
    bloc.append(reglages);
  }
  premier.after(bloc);
  reperer(bloc, 1);
  nouvelleIconeActualiser(doc);
  return doc;
}

/** La barre seule, avant et après la nouvelle icône Actualiser. */
function ecranBarre(id) {
  const doc = lire('tokens-collections');
  if (id === 'barre-apres') nouvelleIconeActualiser(doc, 1);
  doc.querySelector('#app').replaceChildren(doc.querySelector('.header'));
  return doc;
}

/**
 * Le pied seul, avec le sélecteur du dépôt actif. Proposé : un point devant la branche dit l'état de la connexion, aux couleurs du
 * statut des cartes de dépôt (vert connecté, gris en vérification), et son infobulle reprend le libellé de la carte.
 */
function ecranConnexion(id) {
  const doc = lire('depots-actif-deplie');
  const pied = piedConnecte(doc, '128 variables · 5 fichiers');
  if (id !== 'connexion-avant') {
    const etat = id === 'connexion-verification' ? 'checking' : 'connected';
    const libelle = etat === 'checking' ? 'Connexion…' : 'Connecté';
    const selecteur = pied.querySelector('.selecteur-de-destination');
    const point = doc.createElement('span');
    point.className = 'point-de-connexion';
    point.dataset.state = etat;
    point.title = libelle;
    selecteur.querySelector('.nom-de-destination').after(point);
    selecteur.title += `, ${libelle.toLowerCase()}`;
    reperer(selecteur, 1);
  }
  doc.querySelector('#app').replaceChildren(pied);
  return doc;
}

const ECRANS = {
  fichiers: () => ecranTokens('fichiers'),
  changements: () => ecranTokens('changements'),
  refus: () => ecranTokens('refus'),
  reglages: () => ecranReglages('reglages'),
  'par-depot': () => ecranReglages('par-depot'),
  'sans-sorties': () => ecranReglages('sans-sorties'),
  'barre-avant': () => ecranBarre('barre-avant'),
  'barre-apres': () => ecranBarre('barre-apres'),
  'connexion-avant': () => ecranConnexion('connexion-avant'),
  'connexion-connecte': () => ecranConnexion('connexion-connecte'),
  'connexion-verification': () => ecranConnexion('connexion-verification'),
};

for (const [id, preparer] of Object.entries(ECRANS)) {
  const doc = preparer();
  const cadre = document.getElementById(id);
  const css = new URL('galerie/sorties-exporter.css', location.href).href;
  const ajustements = new URL('maquette-sorties-ecran.css', location.href).href;
  cadre.addEventListener('load', () => {
    const d = cadre.contentDocument;
    // La hauteur suit le contenu, pour montrer l'écran entier jusqu'au pied.
    const redimensionner = () => { cadre.style.height = '1px'; cadre.style.height = `${Math.ceil(d.getElementById('app').getBoundingClientRect().height + 2)}px`; };
    // Les instantanés ne portent aucun script du plugin : un clic ne simule aucun calcul.
    d.addEventListener('click', (e) => { if (e.target.closest('input, button')) e.preventDefault(); });
    requestAnimationFrame(redimensionner);
    cadre.dataset.pret = 'oui';
  });
  cadre.srcdoc = `<!doctype html><html lang="fr" class="${galerie['tokens-collections'].classe}"><head><meta charset="utf-8"><link rel="stylesheet" href="${css}"><link rel="stylesheet" href="${ajustements}"></head><body>${doc.body.innerHTML}</body></html>`;
}
