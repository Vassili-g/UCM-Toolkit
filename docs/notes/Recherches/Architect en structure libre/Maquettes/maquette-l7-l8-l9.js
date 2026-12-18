// Les défauts L7, L8 et L9 du relevé de référence (case 6.1) : une règle d'alias à plusieurs collections cibles dans l'onglet Library
// (`configuration-library`), les cartes d'alias attendus regroupées par modes saisis et une couleur transparente dans tous les modes
// dans le mode Tokens (`t-regle-d-alias-hors-ucm`). Écrans figés par extraire-galerie-l.mjs. Les noms de la library sont inventés.

const GL = window.GALERIE_L;
const lireL = (etat) => new DOMParser().parseFromString(GL.etats[etat].corps, 'text/html');
const CLASSE = GL.etats['t-regle-d-alias-hors-ucm'].classe;

function element(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** La mention réelle d'une variable ou d'une collection : chaque segment du chemin, le dernier en évidence. */
const mention = (chemin) => `<span class="mention mention-variable"><span class="mention-seg">${chemin.split('/').map((partie, rang, tout) =>
  `<span class="mention-partie${rang === tout.length - 1 ? ' mention-partie-fin' : ''}">${partie}</span>`).join('/<wbr>')}</span></span>`;

// ---------- L8 : la règle d'alias accepte plusieurs collections ----------

function cible(doc, nom, complement, detail, cochee) {
  const ligne = element(doc, 'label', 'config-ligne maquette-cible');
  const coche = element(doc, 'input');
  coche.type = 'checkbox';
  if (cochee) coche.setAttribute('checked', '');
  const phrase = element(doc, 'span', 'config-phrase');
  phrase.append(element(doc, 'code', 'config-nom', nom));
  if (complement) phrase.append(complement);
  ligne.append(coche, phrase, element(doc, 'span', 'config-detail', detail));
  return ligne;
}

function configurationApres() {
  const doc = lireL('configuration-library');
  const section = doc.querySelector('#panneau-library .config-section');
  section.querySelector('.field-help').textContent = 'Un alias utilise la valeur d’une autre variable. Architect propose ces règles à partir des alias de vos collections. Cochez les règles que vos variables doivent suivre, puis les collections qu’un alias peut viser. Aucune règle n’est cochée au départ. Le mode Tokens signalera chaque variable qui ne suit pas une règle cochée.';
  const [mode] = section.querySelectorAll('.config-liste > .config-ligne');
  mode.querySelector('input').setAttribute('checked', '');
  const phrase = mode.querySelector('.config-phrase');
  phrase.replaceChildren('Chaque couleur de ', element(doc, 'code', 'config-nom', 'Mode'), ' est un alias d’une variable des collections cochées');
  mode.querySelector('.config-detail').textContent = '476 alias sur 499';
  const cibles = element(doc, 'div', 'config-liste maquette-cibles');
  const elleMeme = cible(doc, 'Mode', ' (la même collection)', '64 alias', true);
  cibles.append(cible(doc, 'Couleurs', '', '412 alias', true), elleMeme, cible(doc, 'Marques', '', '3 alias', false));
  mode.after(cibles);
  repere(cibles, 1);
  repere(elleMeme, 2);
  repere(mode.querySelector('.config-detail'), 3);
  return doc;
}

// ---------- L7 et L9 : le mode Tokens ----------

/** Une carte réelle réécrite : le chemin, la phrase et le geste ; `lignes` garde les lignes de l'encart des modes nommés. */
function reecrire(source, { chemin, phrase, geste, lignes, bouton }) {
  const carte = source.cloneNode(true);
  carte.removeAttribute('data-constat');
  carte.querySelector('.carte-constat-ou').innerHTML = mention(chemin);
  carte.querySelector('.carte-constat-phrase').innerHTML = phrase;
  const consequence = carte.querySelector('.carte-constat-consequence, .carte-constat-geste span:last-child');
  if (consequence) consequence.textContent = geste;
  if (lignes) {
    const [modele, ...autres] = carte.querySelectorAll('.carte-constat-encart .carte-constat-ligne:not(.carte-constat-titres)');
    autres.forEach((ligne) => ligne.remove());
    let derniere = modele;
    lignes.forEach((mode, rang) => {
      const ligne = rang === 0 ? modele : modele.cloneNode(true);
      ligne.querySelector('.carte-constat-qui').textContent = mode;
      ligne.querySelector('input').setAttribute('aria-label', mode);
      if (rang > 0) derniere.after(ligne);
      derniere = ligne;
    });
  }
  if (bouton) {
    const garder = carte.querySelector('[data-action="garder-un-ecart"]');
    garder.querySelector('span').textContent = bouton;
    garder.setAttribute('aria-label', `${bouton} : ${chemin}`);
    carte.querySelector('.carte-constat-actions .btn-texte').setAttribute('aria-label', `Ouvrir la fiche de ${chemin}`);
  }
  return carte;
}

function intertitre(doc, texte) {
  const bloc = element(doc, 'div', 'intertitre-structure');
  bloc.append(element(doc, 'h2', '', texte));
  return bloc;
}

const SIGNE_VALEURS = '<path d="M8 1.8 13.4 4.9v6.2L8 14.2 2.6 11.1V4.9z"></path><path d="M5.6 6.9h4.8M5.6 9.1h4.8"></path>';

function panneauApres() {
  const doc = lireL('t-regle-d-alias-hors-ucm');
  const panneau = doc.querySelector('aside.panneau-lateral');
  doc.body.replaceChildren(panneau);
  const sansCorrection = lireL('t-regle-d-alias-sans-correction').querySelector('.section-element[data-element="alias"] .carte-constat');
  const aVerifier = lireL('t-paires-de-groupes-hors-ucm').querySelector('.section-element[data-element="alias"] .carte-constat');

  const alias = panneau.querySelector('.section-element[data-element="alias"]');
  const groupe = alias.querySelector('.structure-liste > .structure-groupe');
  const modele = groupe.querySelector('.carte-constat');
  const regle = `Vous avez choisi que chaque couleur de ${mention('Mode')} soit un alias d’une variable de ${mention('Couleurs')} ou de ${mention('Mode')}.`;
  const visite = reecrire(modele, {
    chemin: 'Mode/lien/visite', lignes: ['marque-d'],
    phrase: `Cette couleur a une valeur saisie directement dans le mode marque-d. ${regle}`,
    geste: 'Remplacez la valeur par un alias de Couleurs ou de Mode dans ce mode',
  });
  const accent = reecrire(sansCorrection, {
    chemin: 'Mode/fond/accent',
    phrase: `Cette couleur a une valeur saisie directement dans le mode marque-d. ${regle}`,
    geste: 'Remplacez la valeur par un alias de Couleurs ou de Mode dans ce mode',
  });
  const bordure = reecrire(sansCorrection, {
    chemin: 'Mode/bordure/forte',
    phrase: `Cette couleur a une valeur saisie directement dans les modes marque-b et marque-c. ${regle}`,
    geste: 'Remplacez la valeur par un alias de Couleurs ou de Mode dans chacun de ces deux modes',
  });
  const premier = intertitre(doc, 'Saisies dans marque-d · 2 variables');
  groupe.replaceChildren(premier, visite, accent, intertitre(doc, 'Saisies dans marque-b et marque-c · 1 variable'), bordure);
  alias.querySelector('.bande-element .nombre').textContent = '3';
  alias.querySelector('.bande-element').setAttribute('aria-label', 'Alias, 3 constats');
  repere(premier, 4);
  repere(visite.querySelector('.carte-constat-phrase'), 5);

  // La couleur transparente dans tous les modes ouvre la catégorie Valeurs hors UCM.
  const valeurs = alias.cloneNode(true);
  valeurs.dataset.element = 'valeurs';
  valeurs.querySelector('.section-actions')?.remove();
  const bande = valeurs.querySelector('.bande-element');
  bande.querySelector('.signe svg').innerHTML = SIGNE_VALEURS;
  bande.querySelector('.titre').textContent = 'Valeurs';
  bande.querySelector('.nombre').textContent = '1';
  bande.setAttribute('aria-label', 'Valeurs, 1 constat');
  const transparente = reecrire(aVerifier, {
    chemin: 'Mode/bordure/assistant', bouton: 'Garder cette couleur',
    phrase: 'Cette couleur est transparente dans les quatre modes. Un remplissage ou un contour lié à cette variable ne se voit pas.',
    geste: 'Donnez-lui une opacité dans la fenêtre Variables ou cliquez sur « Garder cette couleur » si elle est voulue',
  });
  valeurs.querySelector('.structure-liste').replaceChildren(transparente);
  alias.after(valeurs);
  repere(transparente, 6);

  const sommaire = panneau.querySelector('.sommaire-elements');
  const puce = sommaire.querySelector('[data-element="alias"]');
  puce.querySelector('.nombre').textContent = '3';
  puce.setAttribute('aria-label', 'Alias, 3 constats');
  const puceValeurs = puce.cloneNode(true);
  puceValeurs.dataset.element = 'valeurs';
  puceValeurs.querySelector('svg').innerHTML = SIGNE_VALEURS;
  puceValeurs.querySelector('span:not(.signe):not(.nombre)').textContent = 'Valeurs';
  puceValeurs.querySelector('.nombre').textContent = '1';
  puceValeurs.setAttribute('aria-label', 'Valeurs, 1 constat');
  puce.after(puceValeurs);
  sommaire.querySelector('[data-element="tout"] .nombre').textContent = '4';
  const onglet = panneau.querySelector('#onglet-a-appliquer');
  onglet.querySelector('.compte').textContent = '4';
  onglet.setAttribute('aria-label', 'Constats, 4 constats');
  return doc;
}

const CASES = "document.querySelectorAll('[checked]').forEach((c) => { c.checked = true; });";
const avant = lireL('configuration-library');
avant.querySelector('#panneau-library .config-liste input').setAttribute('checked', '');
monter('avant', avant, { galerie: GL, classe: CLASSE, script: CASES });
monter('apres', configurationApres(), { galerie: GL, classe: CLASSE, script: CASES, feuille: '.maquette-cibles { margin-left: 24px; }' });
monter('panneau', panneauApres(), {
  galerie: GL, classe: CLASSE, script: "document.querySelectorAll('input.case').forEach((c) => { c.checked = false; });",
  feuille: 'body { margin: 0; } .panneau-lateral { height: 100vh; border-left: 0; }',
});
