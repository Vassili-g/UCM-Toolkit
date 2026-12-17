// La déclaration F (fonction du composant) dans l'onglet Composants de la Configuration réelle en structure libre
// (`configuration-collections-des-tokens`), et deux constats qu'elle ouvre dans le panneau réel de `t-libre`.
// Les noms de la library sont inventés : Button, sa propriété State, ses calques focus-ring et icon-left, la pièce Spinner.

function element(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function section(doc, titre, aide, ...contenu) {
  const bloc = element(doc, 'div', 'config-section');
  bloc.append(element(doc, 'h2', 'config-titre', titre), element(doc, 'p', 'field-help', aide), ...contenu);
  return bloc;
}

/** Une ligne de choix : son libellé, en `code` quand c'est un nom du fichier, et la liste réelle `select.input`. */
function choix(doc, libelle, { code = false, options, choisi = '' }) {
  const ligne = element(doc, 'div', 'config-ligne maquette-valeur');
  ligne.append(code ? element(doc, 'code', 'config-nom', libelle) : element(doc, 'span', 'maquette-phrase', libelle));
  const liste = element(doc, 'select', 'input');
  liste.setAttribute('aria-label', libelle);
  for (const option of ['À choisir', ...options]) {
    const o = element(doc, 'option', '', option);
    if (option === choisi) o.setAttribute('selected', '');
    liste.append(o);
  }
  ligne.append(liste);
  return ligne;
}

/** Une ligne à deux réponses, avec la bascule réelle du niveau de contraste ; `actif` vaut 0, 1 ou null sans réponse. */
function bascule(doc, modele, libelle, { code = false, detail = '', reponses, actif = null }) {
  const ligne = element(doc, 'div', 'config-ligne maquette-bascule');
  const texte = element(doc, 'span', 'maquette-phrase');
  texte.append(code ? element(doc, 'code', 'config-nom', libelle) : libelle);
  if (detail) texte.append(element(doc, 'span', 'config-detail maquette-sous', detail));
  const b = modele.cloneNode(true);
  b.setAttribute('aria-label', libelle);
  const boutons = b.querySelectorAll('.bascule-choix');
  boutons.forEach((bouton, rang) => {
    bouton.textContent = reponses[rang];
    bouton.setAttribute('aria-pressed', String(rang === actif));
  });
  ligne.append(texte, b);
  return ligne;
}

function configurationApres() {
  const doc = lire('configuration-collections-des-tokens');
  const modele = doc.querySelector('.bascule');

  const livrees = ['Tokens de Button', 'Variantes de Button'].map((titre) => section(doc, titre, 'Section livrée par 5.7-A et 5.7-B, inchangée.'));

  const interactif = element(doc, 'div', 'config-liste');
  interactif.append(bascule(doc, modele, 'Le designer clique sur ce composant', { reponses: ['Oui', 'Non'], actif: 0 }));
  const etats = element(doc, 'div', 'config-liste');
  etats.append(
    choix(doc, 'Propriété des états', { options: ['State', 'Size', 'Aucune'], choisi: 'State' }),
    choix(doc, 'Valeur du focus', { options: ['default', 'hover', 'pressed', 'focus', 'disabled', 'Aucune'], choisi: 'focus' }),
    choix(doc, 'Valeur désactivée', { options: ['default', 'hover', 'pressed', 'focus', 'disabled', 'Aucune'], choisi: 'disabled' }),
    choix(doc, 'Anneau du focus', { options: ['focus-ring', 'border', 'Aucun anneau'], choisi: 'focus-ring' }),
  );
  const pieces = element(doc, 'div', 'config-liste');
  const icone = bascule(doc, modele, 'icon-left', { code: true, detail: 'Instance de Icon/arrow-right', reponses: ['Couleur de Button', 'Sa couleur'], actif: 0 });
  pieces.append(
    icone,
    bascule(doc, modele, 'Spinner', { code: true, detail: 'Composant de ce fichier, 12 variantes de Button le contiennent', reponses: ['Couleur de Button', 'Sa couleur'] }),
  );
  const fonction = section(doc, 'Fonction de Button',
    'Architect a besoin de savoir à quoi servent les propriétés et les calques de Button pour mesurer son focus, sa taille de clic et ses contrastes. Choisissez chaque réponse dans les listes. Architect ne déduit aucune réponse des noms.',
    interactif, etats,
    element(doc, 'p', 'field-help maquette-intertitre', 'Icônes et composants placés dans Button'), pieces);
  repere(interactif, 2);
  repere(etats, 3);
  repere(icone, 4);
  repere(pieces.lastElementChild, 5);

  repere(ongletsDeConfiguration(doc, 'Composants', 'Les tokens de chaque composant et le mot de ses variantes.', [...livrees, fonction]), 1);
  doc.getElementById('collections-des-tokens')?.remove();
  return doc;
}

/** Une carte réelle de CONSTATS-UCM.html, réécrite : son composant, sa variante, sa phrase et son geste. */
function reecrire(source, { variante, phrase, consequence, geste }) {
  const carte = source.cloneNode(true);
  const sujet = carte.querySelector('.mention-sujet');
  sujet.querySelector('.mention-nom').textContent = 'Button';
  if (variante) {
    sujet.querySelector('.mention-seg').insertAdjacentHTML('afterend', `<wbr><span class="mention-seg">${variante}</span>`);
  }
  carte.querySelector('.carte-constat-phrase').innerHTML = phrase;
  const suite = carte.querySelector('.carte-constat-consequence');
  if (suite) suite.textContent = consequence ?? '';
  if (geste) carte.querySelector('.carte-constat-geste span:last-child').textContent = geste;
  return carte;
}

function panneauApres() {
  const doc = panneauSeul(lire('t-libre'));
  const liste = doc.querySelector('.liste-des-constats');
  const bloc = element(doc, 'div', 'section-element');
  bloc.dataset.element = 'couleurs';
  const bande = fragment(G.bandes.couleurs.bande).firstElementChild;
  bande.setAttribute('aria-expanded', 'true');

  const anneau = reecrire(carte('C89', 'C89 · À corriger · constat à faire').firstElementChild, {
    variante: 'State=focus, Size=small',
    phrase: 'Le layer <span class="mention mention-layer"><span class="mention-seg"><span class="mention-fin"><span class="mention-nom">focus-ring</span></span></span></span> manque dans cette variante. Vous avez choisi focus-ring comme anneau du focus de Button.',
    geste: 'Ajoutez l’anneau à cette variante dans Figma',
  });
  anneau.querySelector('.carte-constat-actions')?.remove();

  const couleur = reecrire(carte('C93', 'C93 · À corriger · correction').firstElementChild, {
    phrase: 'Relier 1 icône au token du texte de Button',
    consequence: 'L’icône icon-left garde la couleur de Icon/arrow-right. Vous avez choisi que cette icône prenne la couleur de Button.',
  });
  couleur.querySelector('.mention-sujet').lastElementChild.textContent = 'primary';
  couleur.querySelector('.mention-layer .mention-nom').textContent = 'icon-left';
  const [avant, apres] = couleur.querySelectorAll('.carte-constat-valeurs .carte-constat-ligne:not(.carte-constat-titres) .mention-token');
  for (const [mention, parties] of [[avant, ['icon', 'neutral', 'default']], [apres, ['button', 'primary', 'label']]]) {
    const seg = mention.querySelector('.mention-seg');
    seg.replaceChildren(seg.querySelector('.mention-signe'));
    seg.insertAdjacentHTML('beforeend', parties.map((partie, rang) => `<span class="mention-partie${rang === parties.length - 1 ? ' mention-partie-fin' : ''}">${partie}</span>`).join('/<wbr>'));
  }

  // L'anneau manquant vit dans la section Variants, la couleur de l'icône dans la section Couleurs.
  const blocVariants = element(doc, 'div', 'section-element');
  blocVariants.dataset.element = 'variants';
  const bandeVariants = fragment(G.bandes.variants.bande).firstElementChild;
  bandeVariants.setAttribute('aria-expanded', 'true');
  bandeVariants.querySelector('.nombre').textContent = '1';
  bande.querySelector('.nombre').textContent = '1';
  blocVariants.append(bandeVariants, anneau);
  bloc.append(bande, couleur);
  liste.replaceChildren(blocVariants, bloc);
  const sommaire = doc.querySelector('.sommaire-elements');
  const tout = sommaire.querySelector('[data-element="tout"]');
  tout.querySelector('.nombre').textContent = '2';
  const puces = ['variants', 'couleurs'].map((id) => {
    const puce = fragment(G.bandes[id].puce).firstElementChild;
    puce.querySelector('.nombre').textContent = '1';
    return puce;
  });
  sommaire.replaceChildren(tout, ...puces);
  const titre = doc.querySelector('.arch-resume-titre');
  titre.firstChild.textContent = 'Button ';
  titre.querySelector('.meta').textContent = '24 variantes, analysé à 14:26, 2 points';
  doc.querySelector('.alerte')?.remove();
  const pastille = doc.querySelector('.bouton-panneau .pastille-compte');
  if (pastille) pastille.textContent = '2';
  repere(anneau, 6);
  repere(couleur, 7);
  return doc;
}

const FEUILLE = `
  .config-ligne.maquette-valeur { grid-template-columns: 1fr minmax(0, 150px); cursor: default; }
  .config-ligne.maquette-bascule { grid-template-columns: 1fr auto; cursor: default; }
  .config-ligne.maquette-bascule .bascule { gap: 0; padding: 0; }
  .config-ligne.maquette-bascule .bascule-choix { height: 20px; padding: 0 8px; }
  .config-ligne .maquette-phrase code { padding: 0 2px; }
  .maquette-sous { display: block; }
  .maquette-intertitre { margin-top: 12px; }
  .config-liste { overflow: visible; }
`;
monter('apres', configurationApres(), { feuille: FEUILLE });
monter('panneau', panneauApres());
