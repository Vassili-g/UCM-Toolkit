// La déclaration G (convention des noms) : l'onglet Règles du mode Tokens (`regles-noms`) et la catégorie Noms des constats
// (`t-renommages`) rouverts en structure libre, sans le référentiel UCM. Écrans figés par extraire-galerie-g.mjs.

const GG = window.GALERIE_G;
const lireG = (etat) => new DOMParser().parseFromString(GG.etats[etat].corps, 'text/html');

function element(doc, balise, classe, texte) {
  const e = doc.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le panneau latéral seul, sous la mention discrète de la structure livrée par 5.7-M. */
function panneauLibre(etat) {
  const doc = lireG(etat);
  const panneau = doc.querySelector('aside.panneau-lateral');
  doc.body.replaceChildren(panneau);
  const mention = element(doc, 'p', 'subtitle maquette-structure', 'Structure libre ');
  mention.append(element(doc, 'button', 'btn-texte', 'Changer'));
  panneau.querySelector('.container').prepend(mention);
  return { doc, panneau };
}

function reglesApres() {
  const { doc, panneau } = panneauLibre('regles-noms');
  // Les collections suivent l'écriture que le designer choisit, comme les groupes (Q6).
  const [, , collections] = panneau.querySelectorAll('.ecriture-regle');
  collections.querySelector('.jeton').textContent = 'minuscules-tirets';
  collections.querySelector('.ecriture-exemple').innerHTML = '<span class="ecriture-partie">mise-en-page</span>';
  repere(panneau.querySelector('.ecriture-regles'), 1);

  // Le vocabulaire ne garde que les règles du designer : aucun terme UCM, aucune section « Sans règle » de termes UCM (Q2).
  const background = panneau.querySelector('.ligne-terme[data-mot="background"] .origine');
  background.textContent = 'Personnalisé';
  panneau.querySelector('.liste-termes[aria-label="Sans règle"]')?.remove();
  repere(panneau.querySelector('.liste-termes[aria-label="Remplace"]'), 2);

  // Les noms publiés : une règle décochée au départ, qui montre le nom que l'Exporter publie (Q5).
  const section = element(doc, 'section', 'section-regles');
  const tete = element(doc, 'div', 'section-tete');
  const titre = element(doc, 'div');
  titre.append(element(doc, 'h2', '', 'Noms publiés'), element(doc, 'p', '', 'UCM Exporter publie chaque variable sous un nom CSS. Il change les caractères que CSS refuse.'));
  tete.append(titre);
  const ligne = element(doc, 'label', 'maquette-case');
  const coche = element(doc, 'input');
  coche.type = 'checkbox';
  ligne.append(coche, element(doc, 'span', '', 'Signaler les noms que l’Exporter change à la publication'), element(doc, 'span', 'meta', '7 noms'));
  section.append(tete, ligne);
  panneau.querySelector('#panneau-regles > .page-stack').append(section);
  repere(ligne, 3);
  return doc;
}

function constatsApres() {
  const { doc, panneau } = panneauLibre('t-renommages');
  // La question d'abréviation vient du registre UCM : elle sort hors UCM. La faute de frappe reste une question (Q3).
  const [abreviation, faute] = panneau.querySelectorAll('.questions-de-noms .carte.question');
  abreviation.remove();
  faute.querySelector('.origine')?.remove();
  repere(faute, 4);
  // La règle du vocabulaire vient du designer : son origine est « Personnalisé ».
  const vocabulaire = panneau.querySelector('.carte-ciblee');
  vocabulaire.querySelector('.origine').textContent = 'Personnalisé';
  vocabulaire.querySelector('.pastille-nouveau')?.remove();
  repere(vocabulaire, 5);
  repere([...panneau.querySelectorAll('.carte')].find((carte) => carte.textContent.includes('Écrire les variables')), 6);
  // Les nombres suivent la question retirée.
  panneau.querySelector('#onglet-a-appliquer .compte').textContent = '8';
  panneau.querySelector('.section-element[data-element="noms"] .bande-element .nombre').textContent = '5';
  const sommaire = panneau.querySelector('.sommaire-elements');
  sommaire.querySelector('[data-element="tout"] .nombre').textContent = '8';
  sommaire.querySelector('[data-element="noms"] .nombre').textContent = '5';
  const questions = sommaire.querySelector('[data-element="questions"] .nombre');
  if (questions) questions.textContent = '1';
  panneau.querySelector('.filtre-ligne')?.remove();
  return doc;
}

function monterG(id, doc, feuille = '', script = '') {
  const cadre = document.getElementById(id);
  const style = `<style>${GG.feuille}</style><style>
    img[src^="blob:"] { visibility: hidden; }
    body { margin: 0; } .panneau-lateral { height: 100vh; border-left: 0; } .maquette-structure { margin: 12px 16px 0; }
    .repere-maquette { outline: 1px dashed #ff6fb5; outline-offset: 2px; position: relative; overflow: visible !important; }
    .repere-maquette::after { content: attr(data-repere); position: absolute; top: -9px; right: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: #ff6fb5; color: #101113; font: 600 11px/16px system-ui, sans-serif; text-align: center; }
    ${feuille}
  </style>`;
  cadre.srcdoc = `<!doctype html><html class="${GG.etats['regles-noms'].classe}"><head><meta charset="utf-8">${style}</head><body>${doc.body.innerHTML}${script ? `<script>${script}<\/script>` : ''}</body></html>`;
}

monterG('regles', reglesApres(), '.maquette-case { display: grid; grid-template-columns: 14px 1fr auto; gap: 8px; align-items: center; padding: 8px 12px; border: 1px solid var(--bord, #3a3a3a); border-radius: 6px; }');
// Les renommages arrivent cochés, comme en UCM (Q4) : le HTML figé ne garde pas l'état des cases.
monterG('panneau', constatsApres(), '', "document.querySelectorAll('input.case').forEach((c) => { c.checked = true; });");
