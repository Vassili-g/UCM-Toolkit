// La déclaration E (jeux de styles) sur la Configuration réelle en structure libre (`configuration-collections-des-tokens`,
// onglet Library livré par 5.7-C et 5.7-D), et les constats qu'elle ouvre dans le panneau réel du mode Tokens
// (`t-genres-physiques-hors-ucm`, section Textes). Les noms de la library sont inventés.

function element(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Une phrase où les noms de styles et de dossiers sont en `code`, comme les noms de la Configuration réelle. */
function phrase(doc, morceaux) {
  const span = element(doc, 'span', 'maquette-phrase');
  morceaux.forEach((morceau, rang) => span.append(rang % 2 ? element(doc, 'code', 'config-nom', morceau) : morceau));
  return span;
}

function section(doc, titre, aide, ...contenu) {
  const bloc = element(doc, 'div', 'config-section');
  bloc.append(element(doc, 'h2', 'config-titre', titre), element(doc, 'p', 'field-help', aide), ...contenu);
  return bloc;
}

/** Une case de champ : le nom du champ et le nombre de jeux où il est déjà identique. */
function champ(doc, nom, detail, cochee) {
  const ligne = element(doc, 'label', 'config-ligne maquette-champ');
  const coche = element(doc, 'input');
  coche.type = 'checkbox';
  if (cochee) coche.setAttribute('checked', '');
  ligne.append(coche, element(doc, 'span', 'maquette-phrase', nom), element(doc, 'span', 'config-detail', detail));
  return ligne;
}

/** Un jeu proposé : le nom commun et les dossiers qui le portent, puis les différences gardées. */
function jeu(doc, morceaux, detail) {
  const ligne = element(doc, 'div', 'config-ligne maquette-jeu');
  const texte = element(doc, 'span', 'maquette-phrase');
  texte.append(phrase(doc, morceaux), element(doc, 'span', 'config-detail maquette-sous', detail));
  ligne.append(texte);
  return ligne;
}

function configurationApres() {
  const doc = lire('configuration-collections-des-tokens');

  // Les deux sections livrées de Library, repliées à leur titre : la maquette porte sur la troisième.
  const livrees = ['Alias entre collections', 'Comparer deux groupes'].map((titre) => section(doc, titre, 'Section livrée par 5.7-C et 5.7-D, inchangée.'));

  const jeux = element(doc, 'div', 'config-liste');
  const titre = jeu(doc, ['', 'Titre/Grand', ' dans ', 'Bureau', ', ', 'Tablette', ' et ', 'Mobile'], '3 styles · 1 différence gardée');
  jeux.append(
    titre,
    jeu(doc, ['', 'Titre/Moyen', ' dans ', 'Bureau', ', ', 'Tablette', ' et ', 'Mobile'], '3 styles'),
    jeu(doc, ['', 'Corps/Normal', ' dans ', 'Bureau', ' et ', 'Tablette'], '2 styles'),
  );
  const champs = element(doc, 'div', 'config-liste');
  champs.append(
    champ(doc, 'Police', 'identique dans 3 jeux sur 3', true),
    champ(doc, 'Graisse', 'identique dans 2 jeux sur 3', true),
    champ(doc, 'Taille', 'identique dans 0 jeu sur 3', false),
    champ(doc, 'Interligne', 'identique dans 1 jeu sur 3', false),
    champ(doc, 'Espacement des lettres', 'identique dans 3 jeux sur 3', false),
  );
  const styles = section(doc, 'Jeux de styles',
    'Des styles comme Bureau/Titre/Grand et Mobile/Titre/Grand sont des versions d’un même style pour plusieurs écrans. Architect réunit en jeu les styles de texte qui portent le même nom dans des dossiers différents. Cochez les champs qui doivent rester identiques dans chaque jeu. Aucun champ n’est coché au départ. Le mode Tokens signalera chaque style dont un champ coché diffère des autres styles de son jeu.',
    jeux, element(doc, 'p', 'field-help maquette-intertitre', 'Champs identiques dans chaque jeu'), champs);
  repere(jeux, 2);
  repere(champs, 3);

  const espaces = element(doc, 'div', 'config-liste');
  espaces.append(champ(doc, 'Les textes des variables ne commencent ni ne finissent par une espace', '4 valeurs en ont une', false));
  const textes = section(doc, 'Textes des variables',
    'Une espace au début ou à la fin d’un texte peut être voulue. Cochez cette règle si vos textes n’en ont jamais. Le mode Tokens signalera alors chaque texte qui en a une.',
    espaces);
  repere(espaces, 4);

  repere(ongletsDeConfiguration(doc, 'Library', 'Les règles que suivent les variables de la library.', [...livrees, styles, textes]), 1);
  return doc;
}

/** La carte réelle d'un style (C95), réécrite : son ton, son style, sa phrase, son geste et ses boutons. */
function carteDeStyle(source, modeleDActions, { nom, texte, geste, boutons }) {
  const carte = source.cloneNode(true);
  carte.className = carte.className.replace(/ton-\w+/g, 'ton-verifier');
  const gravite = carte.querySelector('.gravite');
  gravite.className = gravite.className.replace(/ton-\w+/g, 'ton-verifier');
  gravite.lastChild.textContent = 'À vérifier';
  // L'icône d'« À vérifier » vient d'une carte réelle du même panneau.
  gravite.querySelector('.ico').replaceWith(modeleDActions.querySelector('.gravite .ico').cloneNode(true));
  carte.querySelector('.mention-nom').textContent = nom.split('/').join(' / ');
  carte.querySelector('.carte-constat-phrase').textContent = texte;
  carte.querySelector('.carte-constat-consequence')?.remove();
  carte.querySelector('[data-forme="champs"]')?.remove();
  for (const e of carte.querySelectorAll('.carte-constat-geste, .carte-constat-actions')) e.remove();
  const gesteReel = modeleDActions.querySelector('.carte-constat-geste').cloneNode(true);
  gesteReel.querySelector('span:last-child').textContent = geste;
  const actions = modeleDActions.querySelector('.carte-constat-actions').cloneNode(true);
  const modele = actions.querySelector('button');
  actions.replaceChildren(...boutons.map((libelle) => {
    const bouton = modele.cloneNode(true);
    bouton.removeAttribute('aria-label');
    bouton.querySelector('span').textContent = libelle;
    return bouton;
  }));
  carte.append(gesteReel, actions);
  return carte;
}

/** Le panneau du mode Tokens tel que 5.7-M le rend : la mention discrète de la structure remplace l'alerte hors UCM, Règles sort des onglets. */
function panneauLivre() {
  const doc = lire('t-genres-physiques-hors-ucm');
  const panneau = doc.querySelector('aside.panneau-lateral');
  doc.body.replaceChildren(panneau);
  const mention = doc.createElement('p');
  mention.className = 'subtitle maquette-structure';
  mention.append('Structure libre ');
  const changer = doc.createElement('button');
  changer.type = 'button';
  changer.className = 'btn-texte';
  changer.textContent = 'Changer';
  mention.append(changer);
  panneau.querySelector('.alerte').closest('.container').replaceWith(mention);
  panneau.querySelector('#onglet-regles').remove();
  return { doc, panneau };
}

function panneauApres() {
  const { doc, panneau } = panneauLivre();
  const alias = panneau.querySelector('.section-element[data-element="alias"]');
  const textes = panneau.querySelector('.section-element[data-element="textes"]');
  const modeleDActions = alias.querySelector('.carte-constat');
  const source = textes.querySelector('.carte-constat');
  const graisse = carteDeStyle(source, modeleDActions, {
    nom: 'Tablette/Titre/Grand',
    texte: 'La graisse de ce style est Regular. Les autres styles du jeu Titre/Grand ont la graisse Bold. Vous avez choisi une graisse identique dans chaque jeu.',
    geste: 'Changez la graisse du style dans Figma ou cliquez sur « Garder cette différence » si elle est voulue',
    boutons: ['Garder cette différence'],
  });
  const espace = carteDeStyle(source, modeleDActions, {
    nom: 'Contenu/bouton/envoyer',
    texte: 'Le texte de cette variable finit par une espace dans le mode Clair. Vous avez choisi des textes sans espace au début ni à la fin.',
    geste: 'Retirez l’espace dans la fenêtre Variables ou cliquez sur « Garder cette espace » si elle est voulue',
    boutons: ['Ouvrir la fiche', 'Garder cette espace'],
  });
  // La variable de texte prend la mention d'une variable, comme les cartes de la section Alias.
  espace.querySelector('.carte-constat-ou').replaceWith(modeleDActions.querySelector('.carte-constat-ou').cloneNode(true));
  const segs = espace.querySelectorAll('.mention-seg');
  segs[0].remove();
  segs[segs.length - 1].innerHTML = ['Contenu', 'bouton', 'envoyer'].map((partie, rang, tout) => `<span class="mention-partie${rang === tout.length - 1 ? ' mention-partie-fin' : ''}">${partie}</span>`).join('/<wbr>');

  source.parentElement.replaceChildren(graisse, espace);
  textes.querySelector('.bande-element .nombre').textContent = '2';
  alias.remove();
  panneau.querySelector('.section-element[data-element="modes"]')?.remove();
  const sommaire = panneau.querySelector('.sommaire-elements');
  for (const id of ['alias', 'modes']) sommaire.querySelector(`[data-element="${id}"]`)?.remove();
  sommaire.querySelector('[data-element="textes"] .nombre').textContent = '2';
  sommaire.querySelector('[data-element="tout"] .nombre').textContent = '2';
  panneau.querySelector('#onglet-a-appliquer .compte').textContent = '2';
  repere(graisse, 5);
  repere(espace, 6);
  return doc;
}

/** L'écran d'aujourd'hui : la carte C95 du titre est la seule carte qu'un style reçoit hors UCM. */
function panneauAvant() {
  return panneauLivre().doc;
}

const FEUILLE = `
  .config-ligne.maquette-jeu { grid-template-columns: 1fr; cursor: default; }
  .config-ligne .maquette-phrase code { padding: 0 2px; }
  .maquette-sous { display: block; }
  .maquette-intertitre { margin-top: 12px; }
`;
const CASES = "document.querySelectorAll('[checked]').forEach((c) => { c.checked = true; });";
const PANNEAU = 'body { margin: 0; } .panneau-lateral { height: 100vh; border-left: 0; } .maquette-structure { margin: 12px 16px 0; }';
monter('avant', panneauAvant(), { feuille: PANNEAU });
monter('apres', configurationApres(), { script: CASES, feuille: FEUILLE });
monter('panneau', panneauApres(), { feuille: PANNEAU });
