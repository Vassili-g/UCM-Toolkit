// Les déclarations C (liens entre collections) et D (branches parallèles) sur la Configuration réelle en structure libre
// (`configuration-collections-des-tokens`), et les constats qu'elles ouvrent dans le panneau réel du mode Tokens
// (`t-genres-physiques-hors-ucm`). Les noms de la library sont inventés.

function element(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Une phrase où les noms de collection et de groupe sont en `code`, comme les noms de la Configuration réelle. */
function phrase(doc, morceaux) {
  const span = element(doc, 'span', 'maquette-phrase');
  morceaux.forEach((morceau, rang) => span.append(rang % 2 ? element(doc, 'code', 'config-nom', morceau) : morceau));
  return span;
}

function regle(doc, morceaux, suivie, cochee = false) {
  const ligne = element(doc, 'label', 'config-ligne maquette-regle');
  const coche = element(doc, 'input');
  coche.type = 'checkbox';
  if (cochee) coche.setAttribute('checked', '');
  ligne.append(coche, phrase(doc, morceaux), element(doc, 'span', 'config-detail', suivie));
  return ligne;
}

/** Une paire de groupes proposée, avec la bascule réelle du niveau de contraste ; `choix` vaut null tant que le designer n'a pas répondu. */
function paire(doc, morceaux, communs, choix, modele) {
  const ligne = element(doc, 'div', 'config-ligne maquette-paire');
  const texte = element(doc, 'span', 'maquette-phrase');
  texte.append(phrase(doc, morceaux), element(doc, 'span', 'config-detail maquette-sous', communs));
  const bascule = modele.cloneNode(true);
  bascule.setAttribute('aria-label', 'Comparer les deux groupes');
  const [oui, non] = bascule.querySelectorAll('.bascule-choix');
  oui.textContent = 'Comparer';
  non.textContent = 'Indépendants';
  oui.setAttribute('aria-pressed', String(choix === 'oui'));
  non.setAttribute('aria-pressed', String(choix === 'non'));
  ligne.append(texte, bascule);
  return ligne;
}

function section(doc, titre, aide, ...contenu) {
  const bloc = element(doc, 'div', 'config-section');
  bloc.append(element(doc, 'h2', 'config-titre', titre), element(doc, 'p', 'field-help', aide), ...contenu);
  return bloc;
}

function configurationApres() {
  const doc = lire('configuration-collections-des-tokens');
  const modele = doc.querySelector('.bascule');

  const regles = element(doc, 'div', 'config-liste');
  regles.append(
    regle(doc, ['Chaque couleur de ', 'Mode', ' est un alias d’une variable de ', 'Couleurs'], '412 alias sur 499', true),
    regle(doc, ['Chaque variable de ', 'Btn', ' est un alias d’une variable de ', 'Mode'], '36 alias sur 40'),
  );
  const liens = section(doc, 'Alias entre collections',
    'Un alias utilise la valeur d’une autre variable. Architect propose ces règles à partir des alias de vos collections. Cochez les règles que vos variables doivent suivre. Aucune règle n’est cochée au départ. Le mode Tokens signalera chaque variable qui ne suit pas une règle cochée.',
    regles);
  repere(regles, 2);

  const paires = element(doc, 'div', 'config-liste');
  const enAttente = paire(doc, ['', 'Layout/desktop', ' et ', 'Layout/mobile'], '40 noms en commun sur 44', null, modele);
  paires.append(paire(doc, ['', 'Mode/clair', ' et ', 'Mode/sombre'], '118 noms en commun sur 121 · 1 différence gardée', 'oui', modele), enAttente);
  const branches = section(doc, 'Comparer deux groupes',
    'Des groupes comme Mode/clair et Mode/sombre peuvent contenir deux versions d’un thème sans utiliser les modes Figma. Architect propose les paires qui ont presque les mêmes noms de variables. Choisissez « Comparer » pour deux versions d’un thème ou « Indépendants » pour des groupes sans rapport. Le mode Tokens signalera les alias entre ces groupes et les noms présents d’un seul côté. Sans choix, Architect ne compare pas ces groupes. Les modes Figma d’une même collection se comparent sans réglage.',
    paires);
  repere(paires, 3);
  repere(enAttente, 4);

  // C et D ont leur onglet, Library, comme A et B ont l'onglet Composants (décision du mainteneur).
  repere(ongletsDeConfiguration(doc, 'Library', 'Les règles que suivent les variables de la library.', [liens, branches]), 1);
  return doc;
}

/** Une carte réelle du panneau Tokens, réécrite : son ton, le chemin de sa variable, sa phrase, son geste et ses boutons. */
function carteTokens(source, { ton, mot, chemin, texte, geste, boutons }) {
  const carte = source.cloneNode(true);
  carte.className = carte.className.replace(/ton-\w+/g, `ton-${ton}`);
  for (const e of carte.querySelectorAll('[class*="ton-"]')) e.className = e.className.replace(/ton-\w+/g, `ton-${ton}`);
  const gravite = carte.querySelector('.gravite');
  gravite.lastChild.textContent = mot;
  // L'icône suit le ton : celle d'« À corriger » vient d'une carte réelle de CONSTATS-UCM.html.
  if (ton === 'corriger') gravite.querySelector('.ico').replaceWith(carte.ownerDocument.importNode(fragment(G.cartes.C22[0].html).querySelector('.gravite .ico'), true));
  // Hors UCM, une collection n'a pas de rôle : la pastille de rôle sort de la mention (question Q5).
  const mention = carte.querySelector('.mention');
  const role = mention.querySelector('.mention-seg');
  const segs = mention.querySelectorAll('.mention-seg');
  const fin = segs[segs.length - 1];
  fin.innerHTML = chemin.split('/').map((partie, rang, tout) => `<span class="mention-partie${rang === tout.length - 1 ? ' mention-partie-fin' : ''}">${partie}</span>`).join('/<wbr>');
  if (segs.length > 1) role.remove();
  carte.querySelector('.carte-constat-phrase').textContent = texte;
  carte.querySelector('.carte-constat-geste span:last-child').textContent = geste;
  const actions = carte.querySelector('.carte-constat-actions');
  const modele = actions.querySelector('button');
  actions.replaceChildren(...boutons.map((libelle) => {
    const bouton = modele.cloneNode(true);
    bouton.removeAttribute('aria-label');
    bouton.querySelector('span') ? (bouton.querySelector('span').textContent = libelle) : (bouton.textContent = libelle);
    return bouton;
  }));
  return carte;
}

function panneauApres() {
  const doc = lire('t-genres-physiques-hors-ucm');
  const panneau = doc.querySelector('aside.panneau-lateral');
  doc.body.replaceChildren(panneau);
  // L'alerte hors UCM laisse place à une mention discrète de la structure, avec un bouton vers la Configuration (décision du
  // mainteneur). Règles, propre à la structure UCM, sort des onglets.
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
  repere(mention, 5);

  const alias = panneau.querySelector('.section-element[data-element="alias"]');
  const modes = panneau.querySelector('.section-element[data-element="modes"]');
  const modele = alias.querySelector('.carte-constat');
  const regle = carteTokens(modele, {
    ton: 'corriger', mot: 'À corriger', chemin: 'Mode/lien/visite',
    texte: 'Cette couleur a une valeur saisie directement dans les modes marque-c et marque-d. Vous avez choisi que chaque couleur de Mode soit un alias d’une variable de Couleurs.',
    geste: 'Remplacez la valeur par un alias de Couleurs dans chacun de ces deux modes', boutons: ['Ouvrir la fiche'],
  });
  const soeur = carteTokens(modele, {
    ton: 'verifier', mot: 'À vérifier', chemin: 'Mode/sombre/degrade/debut',
    texte: 'Cette variable du groupe sombre est un alias de Mode/clair/primaire. Vous avez choisi de comparer les groupes clair et sombre.',
    geste: 'Choisissez une variable du groupe sombre pour cet alias ou cliquez sur « Garder ce lien » si ce lien est voulu', boutons: ['Ouvrir la fiche', 'Garder ce lien'],
  });
  const manquante = carteTokens(modele, {
    ton: 'verifier', mot: 'À vérifier', chemin: 'Mode/sombre/puce/inactive',
    texte: 'Le groupe clair ne contient pas de variable nommée puce/inactive. Le nom le plus proche est Mode/clair/puce/non-choisie.',
    geste: 'Donnez le même nom aux deux variables si elles ont le même rôle ou cliquez sur « Garder cette différence »', boutons: ['Ouvrir la fiche', 'Garder cette différence'],
  });
  // Chaque carte vit dans le groupe de sa section : les nouvelles prennent la place des cartes d'origine.
  modele.parentElement.replaceChildren(regle, soeur);
  modes.querySelector('.carte-constat').replaceWith(manquante);
  alias.querySelector('.bande-element .nombre').textContent = '2';
  panneau.querySelector('.section-element[data-element="textes"]')?.remove();
  const sommaire = panneau.querySelector('.sommaire-elements');
  sommaire.querySelector('[data-element="textes"]')?.remove();
  sommaire.querySelector('[data-element="alias"] .nombre').textContent = '2';
  sommaire.querySelector('[data-element="tout"] .nombre').textContent = '3';
  repere(regle, 6);
  repere(soeur, 7);
  repere(manquante, 8);
  return doc;
}

const FEUILLE = `
  .config-ligne.maquette-regle .maquette-phrase code, .config-ligne.maquette-paire .maquette-phrase code { padding: 0 2px; }
  .config-ligne.maquette-paire { grid-template-columns: 1fr auto; cursor: default; }
  .config-ligne.maquette-paire .bascule { gap: 0; padding: 0; }
  .config-ligne.maquette-paire .bascule-choix { height: 20px; padding: 0 8px; }
  .maquette-sous { display: block; }
`;
const CASES = "document.querySelectorAll('[checked]').forEach((c) => { c.checked = true; });";
monter('avant', lire('configuration-collections-des-tokens'), { script: "document.querySelector('#collections-des-tokens input').checked = true;" });
monter('apres', configurationApres(), { script: CASES, feuille: FEUILLE });
monter('panneau', panneauApres(), { feuille: 'body { margin: 0; } .panneau-lateral { height: 100vh; border-left: 0; } .maquette-structure { margin: 12px 16px 0; }' });
