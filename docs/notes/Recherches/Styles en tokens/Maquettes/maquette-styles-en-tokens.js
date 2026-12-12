// Les écrans reprennent les DOM figés par extraire-galerie.mjs, jeu styles-en-tokens.
// Les noms, comptes et valeurs ajoutés sont inventés. Le script ne lit aucun fichier Figma.
const galerie = window.GALERIES.exporter;
const lire = (etat) => new DOMParser().parseFromString(galerie[etat].corps, 'text/html');
const modeleDeplie = lire('tokens-collection-depliee').querySelector('.tokens-collections .carte:last-child');
const modeleConstate = lire('tokens-constat-collection').querySelector('.pastille-compte');
const modeleBloquant = lire('tokens-points-bloquants').querySelector('.tokens-alertes .carte-constat');
const modeleMention = lire('tokens-avertissements').querySelector('.alerte');
const clone = (element) => element.cloneNode(true);
const dossiers = ['Bureau', 'Tablette', 'Mobile'];
const noms = ['Titre / Grand', 'Titre / Moyen', 'Titre / Petit', 'Corps / Normal', 'Corps / Fort', 'Légende / Normal', 'Bouton / Normal', 'Note / Normal'];
const stylesDeTexte = dossiers.flatMap((dossier) => noms.map((nom) => `${dossier} / ${nom}`));
const enDur = noms.slice(0, 6).map((nom) => `Bureau / ${nom}`);
const tailles = [30, 26, 22, 16, 16, 13];
const texte = (doc, selecteur, valeur) => { doc.querySelector(selecteur).textContent = valeur; };
function compteBloquant(cible, nombre) {
  const badge = clone(modeleConstate);
  badge.textContent = nombre;
  badge.setAttribute('aria-label', `${nombre} styles à corriger`);
  cible.prepend(badge);
}
function carte(nom, nombre, lignes, ouverte, probleme) {
  const c = clone(modeleDeplie);
  texte(c, '.nom', nom);
  texte(c, '.meta', `${nombre} ${nombre === 1 ? 'style' : 'styles'}`);
  const choix = c.querySelector('.tete > input');
  choix.checked = true;
  choix.setAttribute('checked', '');
  choix.setAttribute('aria-label', `Publier les styles ${nom}`);
  const bouton = c.querySelector('.tete-bouton');
  bouton.setAttribute('aria-expanded', String(ouverte));
  c.querySelector('.chevron-svg path').setAttribute('d', 'M4 6 8 10 12 6');
  const corps = c.querySelector('.noms-corps');
  const rang = clone(corps.querySelector('.rang'));
  corps.replaceChildren();
  corps.hidden = !ouverte;
  const titre = document.createElement('p'); titre.className = 'sous'; titre.textContent = 'Dossiers'; corps.append(titre);
  for (const [dossier, compte] of lignes) {
    const r = clone(rang);
    r.querySelector('input').checked = true;
    r.querySelector('input').setAttribute('checked', '');
    r.querySelector('input').setAttribute('aria-label', `${nom}, ${dossier}`);
    r.querySelector('span').replaceChildren(document.createTextNode(dossier));
    const n = document.createElement('span'); n.className = 'compte'; n.textContent = compte; r.querySelector('span').append(n);
    if (probleme && dossier === 'Bureau') compteBloquant(r.querySelector('span'), probleme);
    corps.append(r);
  }
  if (probleme) compteBloquant(c.querySelector('.droite'), probleme);
  return c;
}
function mention(c) {
  const m = clone(modeleMention);
  texte(m, '.alerte-corps p', '6 styles portent des valeurs en dur. Ouvrez UCM Architect pour les lier à des variables.');
  c.querySelector('.noms-corps').append(m);
}
function alerte(doc, auto) {
  const a = clone(modeleBloquant);
  texte(a, '.carte-constat-phrase', auto
    ? 'Bureau / Titre / Grand, interligne Auto.'
    : '6 styles du dossier Bureau ont une taille en dur.');
  texte(a, '.carte-constat-consequence', auto
    ? 'Le développeur ne peut pas recevoir cet interligne.'
    : 'La structure UCM exige une taille liée à une variable.');
  const liste = a.querySelector('.carte-constat-encart');
  const ligne = clone(liste.firstElementChild); liste.replaceChildren();
  for (const valeur of auto ? ['Bureau / Titre / Grand, interligne Auto'] : enDur.map((nom, i) => `${nom}, taille ${tailles[i]} px`)) {
    const l = clone(ligne); l.textContent = valeur; liste.append(l);
  }
  texte(a, '.carte-constat-geste > span:last-child', auto
    ? 'Corrigez l’interligne du style dans Figma ou décochez le dossier Bureau.'
    : 'Dans Figma, liez la taille de ces styles à une variable ou décochez le dossier Bureau.');
  doc.querySelector('.tokens-alertes').replaceChildren(a);
}
function changements(doc, premier) {
  const modele = lire(premier ? 'tokens-changements-nouvelles' : 'tokens-changements-depliee');
  const bande = clone(modele.querySelector('.chg-section'));
  const titre = premier ? 'Changements avant le premier envoi' : 'Changements depuis la dernière publication';
  const total = premier ? 100 : 2;
  texte(bande, '.bande-element .titre', titre);
  texte(bande, '.bande-element .nombre', total);
  bande.querySelector('.bande-element').setAttribute('aria-label', `${titre}, ${total}`);
  bande.querySelector('.bande-element').title = premier ? 'Comparé à un premier envoi vide' : 'Comparé à la dernière publication';
  const liste = bande.querySelector('.chg-liste');
  const puces = clone(liste.querySelector('.sommaire-elements'));
  const ligne = clone(lire('tokens-changements-depliee').querySelector('.chg-rang'));
  liste.replaceChildren(puces);
  for (const p of puces.children) {
    const nature = p.dataset.element;
    const nombre = nature === 'tout' ? total : premier ? (nature === 'nouvelle' ? 100 : 0) : (['modifiee', 'retiree'].includes(nature) ? 1 : 0);
    const actif = premier ? nature === 'nouvelle' : nature === 'tout';
    p.classList.toggle('actif', actif); p.setAttribute('aria-pressed', String(actif));
    p.setAttribute('aria-label', `${p.firstElementChild.textContent}, ${nombre}`);
    p.lastElementChild.textContent = nombre;
  }
  const groupe = (nom) => { const g = doc.createElement('div'); g.className = 'chg-collection'; g.textContent = nom; liste.append(g); };
  const ajouter = (parent, nom, nature, avant = '', apres = '') => {
    const r = clone(ligne); r.dataset.nature = nature;
    r.className = `chg-rang${nature === 'nouvelle' ? ' chg-nouveau' : nature === 'retiree' ? ' chg-retire' : ''}`;
    r.children[0].textContent = nature === 'nouvelle' ? '+' : nature === 'retiree' ? '−' : '•';
    r.children[1].textContent = nom;
    r.children[2].replaceChildren();
    const val = r.children[3]; val.replaceChildren();
    if (avant) { const a = doc.createElement('span'); a.className = 'avant'; a.textContent = avant; val.append(a); }
    if (avant && apres) { const f = doc.createElement('span'); f.className = 'fleche'; f.textContent = '→'; val.append(f); }
    if (apres) { const n = doc.createElement('span'); n.textContent = apres; val.append(n); }
    parent.append(r);
  };
  if (premier) {
    groupe('Collections · 72 variables');
    for (const [nom, n] of [['Fondations', 21], ['Mesures', 29], ['Interface', 22]]) ajouter(liste, `${nom}, ${n} variables`, 'nouvelle');
    groupe('Styles · Textes · 24');
    stylesDeTexte.slice(0, 2).forEach(n => ajouter(liste, n, 'nouvelle'));
    const autres = doc.createElement('div'); autres.hidden = true;
    stylesDeTexte.slice(2).forEach(n => ajouter(autres, n, 'nouvelle'));
    const bouton = doc.createElement('button'); bouton.type = 'button'; bouton.className = 'btn-texte'; bouton.dataset.autres = ''; bouton.textContent = 'Afficher 22 autres changements';
    liste.append(bouton, autres);
    groupe('Styles · Ombres · 3');
    for (const n of ['Carte', 'Menu', 'Dialogue']) ajouter(liste, n, 'nouvelle');
    groupe('Styles · Dégradés · 1'); ajouter(liste, 'Aube', 'nouvelle');
  } else {
    groupe('Styles · Textes · 1'); ajouter(liste, 'Corps / Normal, taille', 'modifiee', '16 px', '18 px');
    groupe('Styles · Ombres · 1'); ajouter(liste, 'Menu', 'retiree');
  }
  doc.querySelector('.chg-section').replaceWith(bande);
}
function preparer(id) {
  const doc = lire('tokens-library-decochee');
  const variante = id === 'ucm' || id === 'auto';
  const zone = doc.querySelector('.tokens-collections');
  const entetes = zone.querySelectorAll('.intertitre');
  const libraries = doc.createElement('div'); libraries.className = 'tokens-collections';
  libraries.append(entetes[1], zone.querySelector('.carte:last-child'));
  const cartes = zone.querySelectorAll('.carte');
  [['Fondations', 21], ['Mesures', 29], ['Interface', 22]].forEach(([nom, compte], i) => {
    texte(cartes[i], '.nom', nom); texte(cartes[i], '.meta', `${compte} variables · Jour, Nuit`);
    cartes[i].querySelector('.tete > input').setAttribute('aria-label', `Publier la collection ${nom}`);
    cartes[i].querySelector('.chevron-svg path').setAttribute('d', 'M4 6 8 10 12 6');
  });
  const lib = libraries.querySelector('.nom'); lib.firstChild.textContent = 'Base partagée';
  libraries.querySelector('input').setAttribute('aria-label', 'Publier la library Base partagée');
  texte(libraries, '.meta', '17 variables citées · non publiée');
  const styles = doc.createElement('div'); styles.className = 'tokens-collections'; styles.dataset.styles = '';
  const titre = clone(entetes[0]); texte(titre, 'h2', 'Styles'); styles.append(titre);
  const textes = carte('Textes', 24, dossiers.map(n => [n, 8]), true, variante ? (id === 'auto' ? 1 : 6) : 0);
  if (id === 'libre' || id === 'verification') mention(textes);
  styles.append(textes, carte('Ombres', id === 'modifie' ? 2 : 3, [['Sans dossier', id === 'modifie' ? 2 : 3]], false));
  if (id !== 'modifie') styles.append(carte('Dégradés', 1, [['Sans dossier', 1]], false));
  zone.after(styles, libraries);
  const structure = doc.createElement('p'); structure.className = 'tokens-explication';
  structure.textContent = id === 'ucm' ? 'Structure UCM' : 'Structure libre';
  doc.querySelector('.vue-tokens').prepend(structure);
  doc.querySelector('.tokens-alertes').replaceChildren();
  if (variante) alerte(doc, id === 'auto');
  if (id === 'libre' || id === 'modifie') changements(doc, id === 'libre');
  const pied = clone(lire(variante ? 'tokens-points-bloquants' : id === 'verification' ? 'tokens-lecture-worker' : 'tokens-collections').querySelector('.pied-publication'));
  texte(pied, '.pub-quoi', variante ? (id === 'auto' ? '1 style à corriger' : '6 styles à corriger') : `72 variables et ${id === 'modifie' ? 26 : 28} styles`);
  texte(pied, '.pub-depot', 'exemple / interface');
  pied.querySelector('.pub-depot').removeAttribute('data-fichier');
  pied.querySelector('.pub-repli')?.remove();
  texte(pied, '.btn span', 'Publier');
  pied.querySelector('.btn').disabled = variante || id === 'verification';
  pied.dataset.etat = variante || id === 'verification' ? 'desactive' : 'pret';
  if (id === 'verification') {
    const raison = doc.createElement('p'); raison.className = 'pub-repli'; raison.setAttribute('role', 'status'); raison.textContent = 'Vérification en cours'; pied.append(raison);
  }
  doc.querySelector('.pied-publication').replaceWith(pied);
  if (id === 'auto') {
    const choix = doc.createElement('div'); choix.className = 'sommaire-elements'; choix.setAttribute('aria-label', 'Structure du fichier');
    for (const nom of ['Structure libre', 'Structure UCM']) {
      const b = doc.createElement('button'); b.type = 'button'; b.className = `puce-element${nom === 'Structure libre' ? ' actif' : ''}`;
      b.dataset.structure = nom; b.setAttribute('aria-pressed', String(nom === 'Structure libre')); b.textContent = nom; choix.append(b);
    }
    structure.replaceWith(choix);
  }
  return doc;
}
for (const id of ['libre', 'ucm', 'auto', 'modifie', 'verification']) {
  const doc = preparer(id);
  const cadre = document.getElementById(id);
  const css = new URL('galerie/exporter-styles-exporter.css', location.href).href;
  const ajustements = new URL('maquette-styles-en-tokens.css', location.href).href;
  cadre.addEventListener('load', () => {
    const d = cadre.contentDocument;
    // La hauteur calculée montre le pied et le contenu du plugin dans la page de revue.
    const redimensionner = () => { cadre.style.height = '1px'; cadre.style.height = `${Math.ceil(d.getElementById('app').getBoundingClientRect().height + 2)}px`; };
    // Les instantanés ne portent aucun script du plugin. Seuls les dépliages de revue sont actifs.
    d.addEventListener('click', e => {
      const b = e.target.closest('.tete-bouton');
      if (b) {
        const corps = b.closest('.carte').querySelector('.noms-corps');
        if (corps) { corps.hidden = !corps.hidden; b.setAttribute('aria-expanded', String(!corps.hidden)); b.querySelector('path').setAttribute('d', 'M4 6 8 10 12 6'); }
      }
      const autres = e.target.closest('[data-autres]');
      if (autres) { autres.nextElementSibling.hidden = !autres.nextElementSibling.hidden; autres.textContent = autres.nextElementSibling.hidden ? 'Afficher 22 autres changements' : 'Replier les changements'; }
      const s = e.target.closest('[data-structure]');
      if (s) for (const p of s.parentElement.children) { p.classList.toggle('actif', p === s); p.setAttribute('aria-pressed', String(p === s)); }
      redimensionner();
    });
    // Un instantané garde ses cases et ses filtres pour ne pas simuler un résultat de calcul absent.
    d.addEventListener('click', e => { if (e.target.closest('input, .puce-element:not([data-structure]), .bande-element, .pied-publication button')) e.preventDefault(); });
    requestAnimationFrame(redimensionner);
    cadre.dataset.pret = 'oui';
  });
  cadre.srcdoc = `<!doctype html><html lang="fr" class="${galerie['tokens-collections'].classe}"><head><meta charset="utf-8"><link rel="stylesheet" href="${css}"><link rel="stylesheet" href="${ajustements}"></head><body>${doc.body.innerHTML}</body></html>`;
}
