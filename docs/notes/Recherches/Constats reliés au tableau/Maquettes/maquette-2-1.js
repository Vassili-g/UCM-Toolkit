// Maquette 2.1 de P60 : le bouton « Voir la variable » des cartes du mode Tokens et la vue qu'il ouvre dans le tableau. Les écrans sont
// les états réels de la galerie sombre d'Architect, figés par `extraire-galerie.mjs` à la taille d'ouverture du plugin (1360 × 800) ;
// `lire`, `repere` et `monter` viennent de la maquette commune de P46, `el` de celle de P58.

const HAUTEUR = 40;
/** Les deux signes de la question Q3, sur la grille de 16. */
const SIGNES = {
  tableau: '<rect x="1.75" y="2.5" width="12.5" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M1.75 5.6h12.5" stroke="currentColor" stroke-width="1.3"/><rect x="3.6" y="7.6" width="8.8" height="2.6" rx="0.6" fill="currentColor"/>',
  oeil: '<path d="M1.4 8C3.3 4.9 5.5 3.5 8 3.5s4.7 1.4 6.6 4.5c-1.9 3.1-4.1 4.5-6.6 4.5S3.3 11.1 1.4 8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/>',
};
const signe = (nom, cote = 14) => fragment(`<svg class="voir-signe" viewBox="0 0 16 16" width="${cote}" height="${cote}" aria-hidden="true">${SIGNES[nom]}</svg>`);

/** Ce que la maquette ajoute à la feuille réelle. `--vue` est la teinte de la vue : le bleu de sélection du plugin, ou l'autre teinte de Q3. */
const FEUILLE = `
  :root { --vue: var(--texte-marque); }
  :root.teinte-b { --vue: #6ee7d8; }
  .voir { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border: 1px solid transparent; border-radius: 11px; background: none; color: var(--texte-second); cursor: pointer; font: inherit; font-size: var(--corps); font-weight: 600; white-space: nowrap; }
  .voir:hover { color: var(--texte); background: var(--fond-survol); }
  .voir[aria-pressed="true"] { border-color: var(--vue); background: color-mix(in srgb, var(--vue) 18%, var(--fond)); color: var(--texte); }
  .voir[aria-pressed="true"] .voir-signe { color: var(--vue); }
  .carte-constat-tete .voir { margin: -3px -4px -3px auto; }
  .question-entete .voir { margin: -3px 0 -3px auto; }
  .question-entete { align-items: center; }
  .carte .tete:has(> .voir) { display: flex; align-items: center; }
  .carte .tete:has(> .voir) .tete-bouton { flex: 1; min-width: 0; }
  .carte .tete > .voir { margin-right: 10px; }
  .carte-constat.carte-montree, .carte.carte-montree { box-shadow: inset 0 0 0 1px var(--vue); border-top-color: var(--vue); border-right-color: var(--vue); border-bottom-color: var(--vue); }
  .carte.carte-montree { border-left-color: var(--vue); }
  .vue-du-constat { display: flex; align-items: center; gap: 8px; min-width: 0; margin: 0 0 10px; color: var(--texte-second); font-size: var(--corps); }
  .vue-du-constat .puce-filtre { border: 1px solid var(--vue); background: color-mix(in srgb, var(--vue) 18%, var(--fond)); height: 22px; min-width: 0; }
  .vue-du-constat .puce-nom { overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
  .table-ligne.ligne-montree, .table-ligne.ligne-montree .cellule-nom { background: color-mix(in srgb, var(--vue) 13%, var(--fond)); }
  .table-ligne.ligne-montree .cellule-nom { box-shadow: inset 3px 0 0 var(--vue); }
  .cellule-valeur.case-montree { margin: 4px 6px; padding: 0 9px; border: 1px solid var(--vue); border-radius: 5px; background: color-mix(in srgb, var(--vue) 18%, var(--fond)); }
  .cellule-entete:first-child { z-index: 1; }
  .cellule-entete.mode-montre { box-shadow: inset 0 -2px 0 var(--vue); }
  .table-ligne.ligne-absente, .table-ligne.ligne-absente .cellule-nom { background: color-mix(in srgb, var(--vue) 7%, var(--fond)); }
  .table-ligne.ligne-absente { border: 1px dashed var(--vue); border-left: 0; }
  .table-ligne.ligne-absente .cellule-nom { box-shadow: inset 3px 0 0 var(--vue); }
  .mot-absent { color: var(--texte-second); font-size: var(--corps); }
  .table-ligne.ligne-intertitre { grid-template-columns: 1fr; align-items: center; background: var(--fond-bloc); }
  .intertitre { position: sticky; left: 0; display: flex; align-items: center; gap: 8px; width: 488px; padding: 0 var(--espace-page); font-size: var(--corps); }
  .intertitre-compte { margin-left: auto; color: var(--texte-second); }
`;

/** Les repères que le bord de leur zone couperait passent à gauche ; celui de la carte ne double pas son contour. */
const PLACES_DES_REPERES = `
  .carte-montree.repere-maquette { outline: 0; }
  .carte-montree.repere-maquette::after, .case-montree.repere-maquette::after { right: auto; left: -9px; }
  .arbre-choix.repere-maquette::after { right: 26px; }`;

/** Les cartes seules, sur deux colonnes de la largeur du panneau. */
const FEUILLE_DE_GRILLE = `
    html, body { height: auto; overflow: auto; background: var(--laterale-fond, var(--fond)); }
    .familles.panneau-lateral { position: static; display: grid; grid-template-columns: 592px 592px; gap: 18px 32px; width: auto; height: auto; padding: 20px; overflow: visible; border: 0; align-items: start; }
    .famille { min-width: 0; } .famille-nom { margin: 0 0 6px; color: var(--texte-second); font-size: var(--corps); }`;

/** Le bouton de la carte. `libelle` suit ce que la carte désigne. */
function bouton(doc, libelle, { ouvert = false, avec = 'tableau' } = {}) {
  const b = el(doc, 'button', 'voir');
  b.type = 'button';
  b.setAttribute('aria-pressed', String(ouvert));
  b.append(signe(avec), el(doc, 'span', '', libelle));
  return b;
}

/** Pose le bouton à sa place unique : la droite de la tête de la carte. Retire « Ouvrir la fiche » et l'ancien lien « Voir les N variables ». */
function poserLeBouton(carte, libelle, options = {}) {
  const doc = carte.ownerDocument;
  for (const b of carte.querySelectorAll('.carte-constat-actions button')) if (b.textContent.trim() === 'Ouvrir la fiche') b.remove();
  const actions = carte.querySelector('.carte-constat-actions');
  if (actions && actions.children.length === 0) actions.remove();
  for (const b of carte.querySelectorAll('button')) if (/^Voir les? \d* ?variables?$/.test(b.textContent.trim())) b.remove();
  const b = bouton(doc, libelle, options);
  const tete = carte.querySelector('.carte-constat-tete, .question-entete, .tete');
  const origine = tete.querySelector(':scope > .origine');
  if (origine) tete.insertBefore(b, origine);
  else tete.append(b);
  if (options.ouvert) carte.classList.add('carte-montree');
  return b;
}

/** La puce au-dessus du tableau, sur la forme de la puce de filtre du plugin. */
function poserLaPuce(doc, sorte, nomme) {
  const rangee = el(doc, 'div', 'vue-du-constat');
  const puce = el(doc, 'span', 'puce-filtre');
  const croix = el(doc, 'button', 'puce-x', '×');
  croix.type = 'button';
  croix.style.cssText = 'border:0;background:none;padding:0;cursor:pointer;font:inherit';
  croix.setAttribute('aria-label', 'Revenir au tableau d’avant');
  puce.append(...(sorte ? [el(doc, 'span', 'puce-type', sorte)] : []), el(doc, 'span', 'puce-nom', nomme), croix);
  rangee.append(el(doc, 'span', '', 'Constat montré'), puce);
  doc.querySelector('.table-tete').prepend(rangee);
  return rangee;
}

const ligneDe = (doc, chemin) => [...doc.querySelectorAll('.table-ligne')].find((l) => l.querySelector('.nom-de-token')?.dataset.chaine?.endsWith(chemin));

/** Range les lignes dans l'ordre donné, à la hauteur que la liste virtuelle exige. */
function poserLesLignes(doc, lignes) {
  const modele = doc.querySelector('.table-ligne');
  const espace = modele.parentElement;
  espace.replaceChildren(...lignes);
  lignes.forEach((ligne, rang) => { ligne.style.transform = `translateY(${rang * HAUTEUR}px)`; ligne.style.height = `${HAUTEUR}px`; });
  espace.style.height = `${lignes.length * HAUTEUR}px`;
}

function nommer(doc, ligne, chemin) {
  const parties = chemin.split('/');
  const ch = el(doc, 'span', 'ch');
  parties.forEach((partie, rang) => { if (rang) ch.append(el(doc, 'span', 'ch-groupe', '/')); ch.append(el(doc, 'span', rang === parties.length - 1 ? 'ch-variable' : 'ch-groupe', partie)); });
  ligne.querySelector('.nom-de-token').replaceChildren(ch);
  return ligne;
}

/** Une variable à créer : sa ligne en pointillés, à la place où elle sera. */
function ligneAbsente(doc, chemin, colonnes) {
  const ligne = el(doc, 'div', 'table-ligne ligne-absente');
  const nom = el(doc, 'div', 'cellule-nom');
  nom.append(el(doc, 'span', 'nom-de-token'));
  ligne.append(nom, el(doc, 'div', 'cellule-type', 'Couleur'));
  nommer(doc, ligne, chemin);
  for (let i = 0; i < colonnes; i += 1) { const c = el(doc, 'div', 'cellule-valeur'); c.append(el(doc, 'span', 'mot-absent', 'à créer')); ligne.append(c); }
  return ligne;
}

function intertitre(doc, mention, compte) {
  const ligne = el(doc, 'div', 'table-ligne ligne-intertitre');
  const texte = el(doc, 'div', 'intertitre');
  texte.append(mention, el(doc, 'span', 'intertitre-compte', compte));
  ligne.append(texte);
  return ligne;
}

/** La mention d'une collection ou d'un dossier, avec le signe que les cartes réelles donnent à `theme`. */
function mention(doc, collection, dossier) {
  const m = el(doc, 'span', 'mention mention-variable');
  const seg = el(doc, 'span', 'mention-seg mention-collection-seg');
  const signeReel = doc.querySelector('.carte-constat-ou .mention-signe');
  if (signeReel) seg.append(signeReel.cloneNode(true));
  seg.append(collection);
  m.append(seg);
  if (dossier) { const d = el(doc, 'span', 'mention-seg'); d.append(el(doc, 'span', 'mention-partie mention-partie-fin', dossier)); m.append(d); }
  return m;
}

/** Fait défiler la liste des constats jusqu'à la carte montrée, et le tableau jusqu'à la première case désignée, comme le fera le plugin. */
const DEFILER = `const c = document.querySelector('.carte-montree');
  const l = c?.closest('.liste-des-constats') ?? c?.closest('.panneau-lateral');
  for (let p = c?.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4 && getComputedStyle(p).overflowY !== 'visible') { p.scrollTop += c.getBoundingClientRect().top - p.getBoundingClientRect().top - 60; break; }
  const t = document.querySelector('.table-corps');
  const ligne = document.querySelector('.ligne-montree, .ligne-absente');
  if (t && ligne) { const bas = ligne.getBoundingClientRect().bottom - t.getBoundingClientRect().bottom; if (bas > 0) t.scrollTop += bas + 20; }
  const k = document.querySelector('.case-montree');
  if (t && k) { const droite = k.getBoundingClientRect().right - t.getBoundingClientRect().right; if (droite > 0) t.scrollLeft += droite + 8; }`;

const monterEcran = (id, doc, etat, { classe = '', script = '', feuille = '' } = {}) => monter(id, doc, { classe: `${G.etats[etat].classe} ${classe}`, feuille: FEUILLE + feuille, script: DEFILER + script });
const carteDe = (doc, debut) => doc.querySelector(`[data-constat^="${debut}"]`);
const titrer = (doc, { emplacement, titre, note }) => {
  if (emplacement !== undefined) doc.querySelector('.emplacement').textContent = emplacement;
  if (titre !== undefined) doc.querySelector('.table-titre').textContent = titre;
  if (note !== undefined) doc.querySelector('.table-tete .note').textContent = note;
};

/** Remplit chaque carte du panneau de son bouton fermé, avec le libellé que sa désignation donne. */
function boutonsFermes(doc, libelles, avec) {
  for (const [debut, libelle] of Object.entries(libelles)) { const c = carteDe(doc, debut); if (c && !c.querySelector('.voir')) poserLeBouton(c, libelle, { avec }); }
}
const INTEGRITE = {
  'C82:variable-absente': 'Voir le dossier', 'C82:cran-absent': 'Voir le dossier', 'C82:cran:': 'Voir la variable', 'C82:mode-du-theme:theme:dark': 'Voir la collection', 'C82:mode-du-theme:theme:les-deux': 'Voir la collection',
  'C82:valeur-directe:theme|tertiary/ring:m-light': 'Voir la variable', 'C82:valeur-directe:theme|tertiary/ring:m-dark': 'Voir la variable', 'C82:couches': 'Voir la variable', 'C82:valeur-directe:theme|primary': 'Voir la variable', 'C82:type': 'Voir la variable', 'C82:mal-rangee': 'Voir la variable',
};
const STRUCTURE = { 'afaire:alias': 'Voir la variable', 'afaire:library': 'Voir la variable', 'afaire:mode': 'Voir la variable', 'afaire:vide': 'Voir la variable', 'afaire:echelle': 'Voir les 2 variables', 'afaire:couche': 'Voir la variable' };
function boutonsDeStructure(doc, avec) {
  boutonsFermes(doc, STRUCTURE, avec);
  for (const c of doc.querySelectorAll('.carte-constat:not([data-constat])')) if (!c.querySelector('.voir')) poserLeBouton(c, c.textContent.includes('3 variables') ? 'Voir les 3 variables' : 'Voir la variable', { avec });
  const [bg, faute, colle] = doc.querySelectorAll('.question-proposition');
  if (bg && !bg.querySelector('.voir')) poserLeBouton(bg, 'Voir les 12 variables', { avec });
  if (faute && !faute.querySelector('.voir')) poserLeBouton(faute, 'Voir les 2 variables', { avec });
  if (colle && !colle.querySelector('.voir')) poserLeBouton(colle, 'Voir la variable', { avec });
}

// 1. Une variable dans un mode : la case de Dark, amenée à l'écran par le défilement du tableau.
function dansUnMode(id, { classe = '', avec = 'tableau', reperes = true, feuille = '' } = {}) {
  const doc = lire('mode');
  const b = poserLeBouton(carteDe(doc, 'afaire:mode'), 'Voir la variable', { ouvert: true, avec });
  boutonsDeStructure(doc, avec);
  const puce = poserLaPuce(doc, 'variable', 'neutral/page/foreground-subtle, en dark');
  const ligne = ligneDe(doc, 'foreground-subtle');
  ligne.classList.add('ligne-montree');
  const [, dark] = ligne.querySelectorAll('.cellule-valeur');
  dark.classList.add('case-montree');
  dark.replaceChildren(el(doc, 'span', 'mot-absent', 'Aucune valeur'));
  if (reperes) { repere(b, 1); repere(doc.querySelector('.carte-montree'), 2); repere(puce.querySelector('.puce-filtre'), 3); repere(dark, 4); repere(doc.querySelector('.arbre-choix[aria-current="true"]'), 5); }
  monterEcran(id, doc, 'mode', { classe, feuille: feuille + PLACES_DES_REPERES });
}

// 2. Une variable, sans mode : la ligne seule est en avant, dans son dossier.
function uneVariable() {
  const doc = lire('type');
  poserLeBouton(carteDe(doc, 'C82:type'), 'Voir la variable', { ouvert: true });
  boutonsFermes(doc, INTEGRITE);
  poserLaPuce(doc, 'variable', 'primary/ring');
  const ligne = ligneDe(doc, 'primary/ring');
  ligne.classList.add('ligne-montree');
  ligne.querySelector('.cellule-type').textContent = 'Nombre';
  monterEcran('variable', doc, 'type');
}

// 3. Six variables de deux collections : elles seules, sous un intertitre par collection, avec la colonne unique (R9).
function deuxCollections() {
  const doc = lire('noms');
  const cibleParLeTableau = doc.querySelector('.carte-ciblee');
  cibleParLeTableau.remove();
  const [question, faute] = doc.querySelectorAll('.question-proposition');
  question.querySelector('.meta').textContent = 'Abréviation · 6 variables à renommer · background déjà dans 40';
  poserLeBouton(question, 'Voir les 6 variables', { ouvert: true });
  poserLeBouton(faute, 'Voir les 2 variables');
  boutonsFermes(doc, STRUCTURE);
  const cartes = [...doc.querySelectorAll('.carte')].filter((c) => c.querySelector(':scope > .tete'));
  for (const c of cartes) {
    const texte = c.querySelector('.meta')?.textContent ?? '';
    const nombre = /^(\d+) variables/.exec(texte)?.[1];
    if (nombre) poserLeBouton(c, `Voir les ${nombre} variables`);
    else if (/^Collection/.test(texte)) poserLeBouton(c, 'Voir la collection');
  }
  doc.querySelector('.recherche').setAttribute('value', '');
  const [a, b, c, d, e] = doc.querySelectorAll('.table-ligne');
  const sixieme = e.cloneNode(true);
  const interface4 = [[a, 'Button/bg/default'], [b, 'Button/bg/hovered'], [c, 'Card/bg/default'], [d, 'Page/bg/default']].map(([l, n]) => nommer(doc, l, n));
  const theme2 = [[e, 'info/soft/bg'], [sixieme, 'danger/soft/bg']].map(([l, n]) => nommer(doc, l, n));
  poserLesLignes(doc, [intertitre(doc, mention(doc, 'Interface'), '4 variables'), ...interface4, intertitre(doc, mention(doc, 'theme'), '2 variables'), ...theme2]);
  titrer(doc, { emplacement: 'Interface et theme', titre: 'Variables du constat', note: '6 variables' });
  poserLaPuce(doc, '', '6 variables');
  const collection = doc.querySelector('.arbre-ligne');
  collection.querySelector('.chevron').replaceWith(doc.importNode(lire('mode').querySelector('.arbre-ligne .chevron'), true));
  const autre = collection.cloneNode(true);
  collection.querySelector('.arbre-compte').textContent = '4';
  autre.querySelector('.arbre-libelle').textContent = 'theme';
  autre.querySelector('.arbre-compte').textContent = '2';
  autre.style.transform = 'translateY(28px)';
  collection.after(autre);
  monterEcran('collections', doc, 'noms');
}

// 4. Deux cents variables d'une collection : les colonnes de mode restent, la liste défile.
function deuxCents() {
  const doc = lire('scopes');
  const source = lire('marques');
  const carte = [...doc.querySelectorAll('.carte-constat:not([data-constat])')].at(-1);
  carte.querySelector('.carte-constat-meta').textContent = '200 variables';
  carte.querySelector('.carte-constat-ou .mention-nom').textContent = 'brands';
  carte.querySelector('.carte-constat-phrase').textContent = 'Régler le scope de 200 variables';
  ['100', '200', '300'].forEach((nuance, rang) => {
    const seg = carte.querySelectorAll('.carte-constat-qui .mention-seg')[rang];
    const partie = (texte, classe = '') => el(doc, 'span', `mention-partie ${classe}`, texte);
    seg.replaceChildren(seg.querySelector('.mention-signe'), partie('primary'), '/', partie('light'), '/', partie(nuance, 'mention-partie-fin'));
  });
  const suite = el(doc, 'p', 'carte-constat-consequence', 'Afficher les 197 autres variables');
  suite.style.cssText = 'grid-column: 1 / -1; margin: 6px 0 2px';
  carte.querySelector('.carte-constat-encart').append(suite);
  poserLeBouton(carte, 'Voir les 200 variables', { ouvert: true });
  boutonsDeStructure(doc);
  doc.querySelector('.table').replaceWith(doc.importNode(source.querySelector('.table'), true));
  const tete = doc.querySelector('.table-tete');
  tete.replaceWith(doc.importNode(source.querySelector('.table-tete'), true));
  titrer(doc, { emplacement: 'brands', titre: 'Variables du constat', note: '200 variables' });
  doc.querySelector('.table-ligne').parentElement.style.height = `${200 * HAUTEUR}px`;
  poserLaPuce(doc, '', '200 variables');
  for (const l of doc.querySelectorAll('.arbre-ligne')) l.remove();
  const lignes = lire('noms').querySelector('.arbre-ligne');
  const brands = doc.importNode(lignes, true);
  brands.querySelector('.chevron').replaceWith(doc.importNode(lire('mode').querySelector('.arbre-ligne .chevron'), true));
  brands.querySelector('.arbre-libelle').textContent = 'brands';
  brands.querySelector('.arbre-compte').textContent = '200';
  doc.querySelector('.arbre-lignes .liste-espace, .arbre-lignes').append(brands);
  monterEcran('deux-cents', doc, 'scopes');
}

// 5. Une variable absente : le dossier où elle doit être, avec sa ligne en pointillés.
function absente() {
  const doc = lire('absente');
  const b = poserLeBouton(carteDe(doc, 'C82:variable-absente'), 'Voir le dossier', { ouvert: true });
  boutonsFermes(doc, INTEGRITE);
  poserLaPuce(doc, 'dossier', 'tertiary');
  const existante = doc.querySelector('.table-ligne');
  poserLesLignes(doc, [ligneAbsente(doc, 'solid/default', existante.querySelectorAll('.cellule-valeur').length), existante]);
  titrer(doc, { note: '1 variable, 1 à créer' });
  repere(b, 6);
  monterEcran('absente', doc, 'absente');
}

// 6. Onze variables absentes de onze dossiers (Q2) : chaque dossier avec ses variables (A), ou les onze lignes à créer seules (B).
const PALETTES = ['primary', 'secondary', 'neutral', 'success/soft', 'success/vivid', 'warning/soft', 'warning/vivid', 'danger/soft', 'danger/vivid', 'info/soft', 'info/vivid'];
function absentes(id, forme) {
  const doc = lire('absentes');
  const [carte, seconde, troisieme] = doc.querySelectorAll('.carte-constat');
  poserLeBouton(carte, forme === 'A' ? 'Voir les 11 dossiers' : 'Voir les 11 variables', { ouvert: true });
  poserLeBouton(seconde, forme === 'A' ? 'Voir les 11 dossiers' : 'Voir les 11 variables');
  poserLeBouton(troisieme, 'Voir le dossier');
  const reelles = [...doc.querySelectorAll('.table-ligne')];
  const colonnes = reelles[0].querySelectorAll('.cellule-valeur').length;
  const lignes = PALETTES.flatMap((palette) => {
    const creer = ligneAbsente(doc, forme === 'A' ? 'subtle' : `${palette}/surface/subtle`, colonnes);
    if (forme === 'B') return [creer];
    return [intertitre(doc, mention(doc, 'theme', `${palette}/surface`), `${reelles.length} variables, 1 à créer`), ...reelles.map((l) => l.cloneNode(true)), creer];
  });
  poserLesLignes(doc, lignes);
  titrer(doc, { emplacement: 'theme', titre: 'Variables du constat', note: '11 variables à créer dans 11 dossiers' });
  poserLaPuce(doc, '', forme === 'A' ? '11 dossiers' : '11 variables à créer');
  doc.querySelectorAll('.arbre-choix[aria-current="true"]').forEach((c) => c.setAttribute('aria-current', 'false'));
  monterEcran(id, doc, 'absentes', { script: `document.querySelector('.table-corps').scrollTop = 0;` });
}

// 7. Un dossier, dans un mode : le dossier ouvert et l'en-tête du mode en avant, sans ligne en avant.
function dossier() {
  const doc = lire('dossier');
  poserLeBouton(carteDe(doc, 'C82:sens-partage:theme:secondary:m-light'), 'Voir le dossier', { ouvert: true });
  poserLeBouton(carteDe(doc, 'C82:sens-partage:theme:secondary:m-dark'), 'Voir le dossier');
  poserLaPuce(doc, 'dossier', 'secondary, en light');
  doc.querySelectorAll('.cellule-entete')[2].classList.add('mode-montre');
  monterEcran('dossier', doc, 'dossier');
}

// 8. Une collection.
function collection() {
  const doc = lire('collection');
  poserLeBouton(carteDe(doc, 'C82:mode-du-theme:theme:dark'), 'Voir la collection', { ouvert: true });
  boutonsFermes(doc, INTEGRITE);
  poserLaPuce(doc, 'collection', 'theme');
  monterEcran('collection', doc, 'collection');
}

// 9. Le bouton sur chaque famille de carte, fermé à gauche et ouvert à droite.
function familles() {
  const structure = lire('mode');
  const noms = lire('noms');
  const doc = document.implementation.createHTMLDocument('');
  const parTitre = (d, texte) => [...d.querySelectorAll('.carte')].find((c) => c.querySelector(':scope > .tete') && c.textContent.includes(texte));
  const modeles = [
    ['Constat', carteDe(structure, 'afaire:alias'), 'Voir la variable'],
    ['Constat avec « Garder »', carteDe(lire('paire'), 'C63:c-puce'), 'Voir la variable'],
    ['Question avec réponses', carteDe(lire('absente'), 'C82:cran:'), 'Voir la variable'],
    ['Correction à cocher', [...structure.querySelectorAll('.carte-constat:not([data-constat])')].at(-1), 'Voir les 3 variables'],
    ['Style local', lire('style').querySelector('.carte-constat'), 'Voir les 2 variables'],
    ['Renommage', parTitre(noms, 'hovered'), 'Voir les 12 variables'],
    ['Question de nom', structure.querySelectorAll('.question-proposition')[1], 'Voir les 2 variables'],
    ['Constat ignoré ou gardé', carteDe(lire('ignoree'), 'C82:variable-absente:theme:primary/surface/divider'), 'Voir le dossier'],
  ];
  const grille = el(doc, 'div', 'familles panneau-lateral');
  for (const [famille, modele, libelle] of modeles) {
    for (const ouvert of [false, true]) {
      const c = doc.importNode(modele, true);
      c.classList.remove('carte-ciblee');
      poserLeBouton(c, libelle, { ouvert });
      const boite = el(doc, 'div', 'famille');
      boite.append(el(doc, 'p', 'famille-nom', ouvert ? `${famille}, vue ouverte` : famille), c);
      grille.append(boite);
    }
  }
  doc.body.append(grille);
  monterEcran('familles', doc, 'mode', { feuille: FEUILLE_DE_GRILLE });
}

// 10. Les deux places possibles du bouton (Q4) : la tête de la carte, ou la rangée d'actions en bas.
function places() {
  const doc = document.implementation.createHTMLDocument('');
  const structure = lire('mode');
  const grille = el(doc, 'div', 'familles panneau-lateral');
  const modeles = [[carteDe(lire('paire'), 'C63:c-puce'), 'Voir la variable'], [[...structure.querySelectorAll('.carte-constat:not([data-constat])')].at(-1), 'Voir les 3 variables']];
  for (const [modele, libelle] of modeles) {
    for (const place of ['A. En tête', 'B. Dans la rangée d’actions']) {
      const c = doc.importNode(modele, true);
      const b = poserLeBouton(c, libelle);
      if (place.startsWith('B')) {
        let actions = c.querySelector('.carte-constat-actions');
        if (!actions) { actions = el(doc, 'div', 'carte-constat-actions'); c.append(actions); }
        actions.append(b);
      }
      const boite = el(doc, 'div', 'famille');
      boite.append(el(doc, 'p', 'famille-nom', place), c);
      grille.append(boite);
    }
  }
  doc.body.append(grille);
  monterEcran('places', doc, 'mode', { feuille: FEUILLE_DE_GRILLE });
}

/** Le contraste WCAG de chaque teinte sur le fond du tableau, et du texte sur les fonds teintés, lu dans l'écran réel. */
function contrastes() {
  const cadre = document.getElementById('teinte-a');
  cadre.addEventListener('load', () => {
    const w = cadre.contentWindow;
    const toile = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { toile.clearRect(0, 0, 1, 1); toile.fillStyle = c; toile.fillRect(0, 0, 1, 1); return [...toile.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const rapport = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return ((h + 0.05) / (l + 0.05)).toFixed(1).replace('.', ','); };
    const lireLaCouleur = (valeur) => { const e = w.document.createElement('i'); e.style.color = valeur; w.document.body.append(e); const c = rgb(w.getComputedStyle(e).color); e.remove(); return c; };
    const corps = document.querySelector('#contrastes tbody');
    for (const [nom, teinte] of [['A, bleu de sélection', 'var(--texte-marque)'], ['B, turquoise', '#6ee7d8']]) {
      const fond = lireLaCouleur('var(--fond)');
      const ligne = lireLaCouleur(`color-mix(in srgb, ${teinte} 13%, var(--fond))`);
      const cas = lireLaCouleur(`color-mix(in srgb, ${teinte} 18%, var(--fond))`);
      const cellules = [nom, rapport(lireLaCouleur(teinte), fond), rapport(lireLaCouleur('var(--texte)'), ligne), rapport(lireLaCouleur('var(--texte-second)'), cas)];
      const rangee = document.createElement('tr');
      for (const c of cellules) rangee.append(Object.assign(document.createElement('td'), { textContent: c }));
      corps.append(rangee);
    }
  });
}

contrastes();
dansUnMode('mode');
uneVariable();
deuxCollections();
deuxCents();
absente();
absentes('absentes-a', 'A');
absentes('absentes-b', 'B');
dossier();
collection();
familles();
places();
dansUnMode('teinte-a', { reperes: false });
dansUnMode('teinte-b', { classe: 'teinte-b', avec: 'oeil', reperes: false });
