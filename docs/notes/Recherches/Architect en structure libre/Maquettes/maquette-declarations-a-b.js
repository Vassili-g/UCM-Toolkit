// Les déclarations A (tokens du composant) et B (valeurs des variantes) sur la Configuration réelle en structure libre
// (`configuration-collections-des-tokens`), et la correction C22 qu'elles ouvrent sur le panneau réel de `t-libre`.
// Les noms de la library sont inventés : collection Tokens de la library Atelier, groupes base, feedback et button.

/** Le chevron réel des bandes du panneau, tourné par `aria-expanded` comme dans le plugin. */
function chevron(doc, ouvert) {
  const bouton = doc.createElement('button');
  bouton.type = 'button';
  bouton.className = 'chevron';
  bouton.setAttribute('aria-expanded', String(ouvert));
  bouton.append(fragment(G.bandes.couleurs.bande).querySelector('.chevron-svg'));
  return bouton;
}

/** Une rangée de l'arbre des collections : la case, le nom et le détail de `config-ligne`, précédés du chevron ou d'un retrait. */
function rangee(doc, { nom, detail, cochee = false, partielle = false, ouverte = null }) {
  const ligne = doc.createElement('label');
  ligne.className = `config-ligne maquette-arbre${ouverte === null ? ' maquette-groupe' : ''}`;
  const tete = ouverte === null ? doc.createElement('span') : chevron(doc, ouverte);
  const coche = doc.createElement('input');
  coche.type = 'checkbox';
  if (cochee) coche.setAttribute('checked', '');
  if (partielle) coche.dataset.partielle = '';
  const code = doc.createElement('code');
  code.className = 'config-nom';
  code.textContent = nom;
  const suite = doc.createElement('span');
  suite.className = 'config-detail';
  suite.textContent = detail;
  ligne.append(tete, coche, code, suite);
  return ligne;
}

/** Une valeur de propriété et le mot des tokens qui la porte : le texte « même nom », ou la liste réelle `select.input`. */
function valeur(doc, nom, { meme = false, choix = '', mots = [] }) {
  const ligne = doc.createElement('div');
  ligne.className = 'config-ligne maquette-valeur';
  const code = doc.createElement('code');
  code.className = 'config-nom';
  code.textContent = nom;
  if (meme) {
    const detail = doc.createElement('span');
    detail.className = 'config-detail';
    detail.textContent = 'Même nom';
    ligne.append(code, detail);
    return ligne;
  }
  const liste = doc.createElement('select');
  liste.className = 'input';
  liste.setAttribute('aria-label', `Mot des tokens pour ${nom}`);
  for (const mot of ['', ...mots, 'aucun']) {
    const option = doc.createElement('option');
    option.value = mot;
    option.textContent = mot === '' ? 'À choisir' : mot === 'aucun' ? 'Aucun token' : mot;
    if (mot === choix) option.setAttribute('selected', '');
    liste.append(option);
  }
  ligne.append(code, liste);
  return ligne;
}

function section(doc, titre, aide, ...contenu) {
  const bloc = doc.createElement('div');
  bloc.className = 'config-section';
  const h2 = doc.createElement('h2');
  h2.className = 'config-titre';
  h2.textContent = titre;
  const p = doc.createElement('p');
  p.className = 'field-help';
  p.textContent = aide;
  bloc.append(h2, p, ...contenu);
  return bloc;
}

function configurationApres() {
  const doc = lire('configuration-collections-des-tokens');
  const ancienne = doc.getElementById('collections-des-tokens');

  const arbre = doc.createElement('div');
  arbre.className = 'config-liste';
  arbre.append(
    rangee(doc, { nom: 'Btn', detail: 'Ce fichier', ouverte: false }),
    rangee(doc, { nom: 'Couleurs', detail: 'Ce fichier', ouverte: false }),
    rangee(doc, { nom: 'Tokens', detail: 'Atelier', partielle: true, ouverte: true }),
    rangee(doc, { nom: 'base', detail: '42 variables' }),
    rangee(doc, { nom: 'feedback', detail: '24 variables', cochee: true }),
    rangee(doc, { nom: 'button', detail: '36 variables' }),
  );
  const tokens = section(doc, 'Tokens d’Alert',
    'Architect cherche les tokens d’Alert dans les collections et les groupes cochés. Sans case cochée, il cherche « Alert » dans le nom des variables.',
    arbre);
  tokens.id = 'collections-des-tokens';

  const mots = ['positive', 'caution', 'danger'];
  const titre = doc.createElement('span');
  titre.className = 'field-label maquette-propriete';
  titre.textContent = 'Severity';
  const valeurs = doc.createElement('div');
  valeurs.className = 'config-liste';
  const erreur = valeur(doc, 'error', { mots });
  valeurs.append(
    valeur(doc, 'info', { meme: true }),
    valeur(doc, 'success', { choix: 'positive', mots }),
    valeur(doc, 'warning', { choix: 'caution', mots }),
    erreur,
  );
  const variantes = section(doc, 'Variantes d’Alert',
    'Architect relie chaque variante aux tokens dont le nom contient sa valeur. Quand le nom des tokens dit autre chose, choisissez le mot.',
    titre, valeurs);
  repere(valeurs, 3);
  repere(erreur, 4);

  // Les autres composants réglés, repliés sous le composant analysé. Carte n'a pas de choix propre : il garde celui du fichier (Q2).
  const autres = doc.createElement('div');
  autres.className = 'config-liste';
  autres.append(
    rangee(doc, { nom: 'Button', detail: 'Tokens/button · 2 mots choisis', ouverte: false }),
    rangee(doc, { nom: 'Carte', detail: 'Choix du fichier : Btn', ouverte: false }),
  );
  for (const coche of autres.querySelectorAll('input')) { coche.parentElement.classList.add('maquette-composant'); coche.remove(); }
  const suite = section(doc, 'Autres composants', 'Les composants déjà réglés dans ce fichier.', autres);
  repere(autres, 5);

  // Un onglet de plus dans la Configuration, entre Réglages et Historique : les déclarations A et B quittent Réglages.
  const onglets = doc.querySelector('.onglets[aria-label="Configuration"]');
  const [reglages, historique] = onglets.querySelectorAll('.onglet');
  const composants = reglages.cloneNode(true);
  composants.id = 'onglet-composants';
  composants.textContent = 'Composants';
  reglages.setAttribute('aria-selected', 'false');
  onglets.insertBefore(composants, historique);
  repere(onglets, 1);
  doc.querySelector('.onglets[aria-label="Configuration"] + .subtitle').textContent = 'Les tokens de chaque composant et le mot de ses variantes.';
  const panneau = doc.getElementById('panneau-reglages');
  panneau.id = 'panneau-composants';
  panneau.replaceChildren(tokens, variantes, suite);
  repere(arbre, 2);
  ancienne.remove();
  return doc;
}

/** La correction C22 que la déclaration B rend exacte, dans la carte réelle d'une correction (C93 de CONSTATS-UCM.html). */
function panneauApres() {
  const doc = panneauSeul(lire('t-libre'));
  const liste = doc.querySelector('.liste-des-constats');
  const bloc = doc.createElement('div');
  bloc.className = 'section-element';
  bloc.dataset.element = 'couleurs';
  const bande = fragment(G.bandes.couleurs.bande).firstElementChild;
  bande.setAttribute('aria-expanded', 'true');
  bande.querySelector('.nombre').textContent = '1';
  const correction = carte('C93', 'C93 · À corriger · correction').firstElementChild;
  correction.querySelector('.mention-sujet .mention-nom').textContent = 'Alert';
  correction.querySelector('.mention-sujet').lastElementChild.textContent = 'success';
  correction.querySelector('.mention-sujet').title = 'Severity=success';
  correction.querySelector('.mention-layer .mention-nom').textContent = 'Fond';
  correction.querySelector('.carte-constat-phrase').textContent = 'Relier 1 layer au token de sa variante';
  correction.querySelector('.carte-constat-consequence').textContent = 'Le fond de la variante success est lié au token de la variante error. Dans la Configuration, success prend le mot positive.';
  const [avant, apres] = correction.querySelectorAll('.carte-constat-valeurs .carte-constat-ligne:not(.carte-constat-titres) .mention-token');
  for (const [mention, mot] of [[avant, 'danger'], [apres, 'positive']]) {
    const parties = mention.querySelector('.mention-seg');
    parties.replaceChildren(parties.querySelector('.mention-signe'));
    parties.insertAdjacentHTML('beforeend',`<span class="mention-partie">feedback</span>/<wbr><span class="mention-partie">${mot}</span>/<wbr><span class="mention-partie mention-partie-fin">background</span>`);
  }
  correction.querySelector('.case').setAttribute('aria-label', 'feedback/positive/background');
  bloc.append(bande, correction);
  liste.replaceChildren(bloc);
  const sommaire = doc.querySelector('.sommaire-elements');
  const tout = sommaire.querySelector('[data-element="tout"]');
  tout.querySelector('.nombre').textContent = '1';
  const puce = fragment(G.bandes.couleurs.puce).firstElementChild;
  puce.querySelector('.nombre').textContent = '1';
  sommaire.replaceChildren(tout, puce);
  const titre = doc.querySelector('.arch-resume-titre');
  titre.firstChild.textContent = 'Alert ';
  titre.querySelector('.meta').textContent = '8 variantes, analysé à 14:26, 1 point';
  // L'alerte réelle des tokens lus nomme le groupe choisi, et son bouton ouvre la section A (Q4).
  doc.querySelector('.alerte-corps p').textContent = 'Tokens d’Alert lus dans Tokens/feedback.';
  doc.querySelector('.alerte-actions button span').textContent = 'Choisir les tokens d’Alert';
  const pastille = doc.querySelector('.bouton-panneau .pastille-compte');
  if (pastille) pastille.textContent = '1';
  repere(doc.querySelector('.alerte'), 6);
  repere(correction, 7);
  return doc;
}

// L'arbre reprend la rangée `config-ligne` avec une colonne de chevron ; un groupe se retire sous sa collection.
const FEUILLE = `
  .config-ligne.maquette-arbre { grid-template-columns: 20px 14px 1fr auto; }
  .config-ligne.maquette-composant { grid-template-columns: 20px 1fr auto; }
  .config-ligne.maquette-groupe { padding-left: calc(var(--espace-bloc) + 20px); }
  .config-ligne.maquette-arbre .chevron { height: 20px; }
  .config-ligne.maquette-valeur { grid-template-columns: 1fr minmax(0, 150px); cursor: default; }
  .config-ligne.maquette-valeur .config-detail { justify-self: end; }
  .maquette-propriete { display: block; margin: 4px 0; }
`;
const CASES = "document.querySelectorAll('[checked]').forEach((c) => { c.checked = true; }); document.querySelectorAll('[data-partielle]').forEach((c) => { c.indeterminate = true; });";
monter('avant', lire('configuration-collections-des-tokens'), { script: "document.querySelector('#collections-des-tokens input').checked = true;" });
monter('apres', configurationApres(), { script: CASES, feuille: FEUILLE });
monter('panneau', panneauApres());
