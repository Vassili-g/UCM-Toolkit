/**
 * Relevé de P59, case 2.1 : ce que Figma répond aux cas F1, F6 à F9 et F16 à F20 de la recherche.
 *
 * Lancer : ouvrir un fichier Figma vide, Plugins, Development, « Import plugin from manifest… », choisir le `manifest.json` de ce
 * dossier, puis lancer « UCM, relevé de fidélité (P59) ». Le tableau s'affiche. « Copier le tableau » le met dans le presse-papiers.
 *
 * Le relevé demande une page de plus : un fichier du plan gratuit en a trois au plus.
 * Le relevé crée une page et une collection de variables, puis les supprime, même après une erreur. Il ne touche à rien d'autre.
 * Une réponse visuelle vient d'une image exportée par Figma, avec et sans le réglage mesuré : `ui.html` compte les pixels qui changent.
 *
 * Le code évite `?.`, `??`, `structuredClone`, `Object.hasOwn` et `.at`, que le sandbox de Figma ne connaît pas tous.
 */
const NOM = 'UCM, relevé P59 (page temporaire)';
const NOIR = { r: 0, g: 0, b: 0 };
const BLANC = { r: 1, g: 1, b: 1 };
const ROUGE = { r: 1, g: 0, b: 0 };
const COTE = 100;
const MARGE = 70;

const uni = (color, opacity) => ({ type: 'SOLID', color, opacity: opacity === undefined ? 1 : opacity });
const ombre = (extra) => Object.assign({ type: 'DROP_SHADOW', color: { r: 1, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 0 }, radius: 0, spread: 0, visible: true, blendMode: 'NORMAL' }, extra);
const nombre = (valeur) => (typeof valeur === 'number' ? String(Math.round(valeur * 100) / 100).replace('.', ',') : String(valeur));
const taille = (n) => `${nombre(n.width)} × ${nombre(n.height)}`;
const proche = (a, b, ecart) => typeof a === 'number' && Math.abs(a - b) <= (ecart === undefined ? 0.005 : ecart);

/* Échange avec la fenêtre : chaque image part avec un numéro, la mesure revient avec le même. */
const attentes = new Map();
let numero = 0;
let fenetrePrete;
const ouverture = new Promise((resolve) => { fenetrePrete = resolve; });
const recevoir = (message) => {
  if (message.type === 'prete') fenetrePrete();
  if (message.type === 'fermer') figma.closePlugin();
  if (message.type === 'mesure' && attentes.has(message.numero)) {
    const attente = attentes.get(message.numero);
    attentes.delete(message.numero);
    if (message.erreur) attente.reject(new Error(message.erreur));
    else attente.resolve(message.mesure);
  }
};

/** Les pixels qui changent entre deux images, par rapport au carré de 100 px : leur nombre, leur débord et la couleur au centre. */
function mesurer(avant, apres) {
  numero += 1;
  const mien = numero;
  return new Promise((resolve, reject) => {
    attentes.set(mien, { resolve, reject });
    figma.ui.postMessage({ type: 'mesurer', numero: mien, avant, apres, cadre: { x: MARGE, y: MARGE, cote: COTE } });
  });
}

/** Une vitrine blanche qui contient le layer mesuré à une place fixe. L'export de la vitrine montre ce que Figma dessine. */
function vitrine(page, layer) {
  const cadre = figma.createFrame();
  page.appendChild(cadre);
  cadre.resize(COTE + 2 * MARGE, COTE + 2 * MARGE);
  cadre.fills = [uni(BLANC)];
  cadre.clipsContent = true;
  cadre.appendChild(layer);
  layer.x = MARGE;
  layer.y = MARGE;
  return cadre;
}
const photographier = (cadre) => cadre.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } });

async function dessinDeLOmbre(page, layer, effet) {
  const cadre = vitrine(page, layer);
  layer.effects = [];
  const avant = await photographier(cadre);
  layer.effects = [effet];
  const apres = await photographier(cadre);
  const mesure = await mesurer(avant, apres);
  cadre.remove();
  return mesure;
}

/* ---- Les cas ---- */

async function f1(contexte) {
  const lignes = [];
  const champs = [['color', contexte.couleur], ['radius', contexte.nombre], ['offsetX', contexte.nombre], ['spread', contexte.nombre]];
  for (const [champ, variable] of champs) {
    const carre = figma.createRectangle();
    contexte.page.appendChild(carre);
    const lie = figma.variables.setBoundVariableForEffect(ombre({ radius: 4, spread: 6 }), champ, variable);
    carre.effects = [lie];
    const relu = carre.effects[0];
    const attendu = champ === 'spread' ? contexte.valeurDuNombre : 6;
    lignes.push({
      montage: `Ombre au spread de 6, variable liée à « ${champ} »`,
      reponse: `spread rendu par Figma ${nombre(lie.spread)}, puis relu ${nombre(relu.spread)}`,
      conclusion: proche(relu.spread, attendu) ? 'Le spread est gardé.' : `Le spread est perdu (attendu ${nombre(attendu)}). La correction 1.1 est nécessaire.`,
    });
    carre.remove();
  }
  return lignes;
}

async function f6(contexte) {
  const lignes = [];
  for (const [nom, opacite] of [['1', 1], ['0,5 posée à la main', 0.5]]) {
    const cadre = figma.createFrame();
    cadre.resize(COTE, COTE);
    const socle = vitrine(contexte.page, cadre);
    cadre.fills = [];
    const vide = await photographier(socle);
    cadre.fills = [figma.variables.setBoundVariableForPaint(uni(NOIR, opacite), 'color', contexte.transparente)];
    const relu = cadre.fills[0];
    const mesure = await mesurer(vide, await photographier(socle));
    const dessinee = 1 - mesure.centre[0] / 255;
    lignes.push({
      montage: `Fill lié à une variable noire à 6 %, opacité du fill ${nom}`,
      reponse: `opacity ${nombre(relu.opacity)}, couleur dessinée à ${nombre(dessinee * 100)} %`,
      conclusion: proche(relu.opacity, 0.06) ? 'Figma rend l’opacité de la variable. La perte actuelle est fausse (2.3).'
        : `Figma rend l’opacité du fill, pas celle de la variable.${proche(dessinee, 0.06 * opacite, 0.01) ? ' Les deux se multiplient au rendu.' : ''}`,
    });
    socle.remove();
  }
  return lignes;
}

async function f7(contexte) {
  const lignes = [];
  const lireTaille = (n) => (n.type === 'TEXT'
    ? `horizontal ${n.layoutSizingHorizontal}, vertical ${n.layoutSizingVertical}, textAutoResize ${n.textAutoResize}`
    : `horizontal ${n.layoutSizingHorizontal}, vertical ${n.layoutSizingVertical}, primaryAxisSizingMode ${n.primaryAxisSizingMode}, counterAxisSizingMode ${n.counterAxisSizingMode}`);
  for (const type of ['cadre', 'texte']) for (const mode of ['HUG', 'FILL']) {
    const composant = figma.createComponent();
    contexte.page.appendChild(composant);
    composant.layoutMode = 'HORIZONTAL';
    composant.primaryAxisSizingMode = 'FIXED';
    composant.counterAxisSizingMode = 'FIXED';
    composant.resize(300, 80);
    const propriete = composant.addComponentProperty('Voir', 'BOOLEAN', true);
    let enfant;
    if (type === 'texte') {
      enfant = contexte.texte('Texte');
      enfant.textAutoResize = 'WIDTH_AND_HEIGHT';
    } else {
      enfant = figma.createFrame();
      enfant.layoutMode = 'HORIZONTAL';
      enfant.appendChild(contexte.texte('Texte'));
    }
    composant.appendChild(enfant);
    enfant.layoutSizingHorizontal = mode;
    enfant.layoutSizingVertical = 'HUG';
    enfant.componentPropertyReferences = { visible: propriete };
    const visible = lireTaille(enfant);
    const instance = composant.createInstance();
    contexte.page.appendChild(instance);
    instance.setProperties({ [propriete]: false });
    const masque = instance.children[0];
    const relu = masque ? lireTaille(masque) : 'layer absent de l’instance';
    enfant.visible = false;
    const maitre = lireTaille(enfant);
    lignes.push({
      montage: `${type === 'texte' ? 'Texte' : 'Cadre'} en ${mode}, masqué par une propriété booléenne`,
      reponse: `visible : ${visible}. Masqué dans l’instance : ${relu}. Masqué dans le composant : ${maitre}`,
      conclusion: relu === visible && maitre === visible ? 'Le masquage ne change pas la réponse.' : 'Figma répond autrement quand le layer est masqué (2.4).',
    });
    instance.remove();
    composant.remove();
  }
  return lignes;
}

async function f8(contexte) {
  const lignes = [];
  for (const axe of ['layoutSizingHorizontal', 'layoutSizingVertical']) {
    const parent = figma.createFrame();
    contexte.page.appendChild(parent);
    parent.layoutMode = 'HORIZONTAL';
    parent.primaryAxisSizingMode = 'FIXED';
    parent.counterAxisSizingMode = 'FIXED';
    parent.resize(300, 120);
    const enfant = figma.createFrame();
    enfant.resize(40, 20);
    parent.appendChild(enfant);
    enfant.rotation = 90;
    enfant[axe] = 'FILL';
    const boite = enfant.absoluteBoundingBox;
    lignes.push({
      montage: `Cadre de 40 × 20 tourné de 90° dans un parent horizontal de 300 × 120, puis ${axe} = FILL`,
      reponse: `width × height ${taille(enfant)}, à l’écran ${boite ? taille(boite) : 'illisible'}, horizontal ${enfant.layoutSizingHorizontal}, vertical ${enfant.layoutSizingVertical}, layoutGrow ${enfant.layoutGrow}, layoutAlign ${enfant.layoutAlign}`,
      conclusion: axe === 'layoutSizingHorizontal'
        ? (proche(enfant.height, 300, 1) ? 'Fill horizontal parle du côté du parent : il étire la hauteur du layer (2.4).' : proche(enfant.width, 300, 1) ? 'Fill horizontal étire la largeur du layer.' : 'Fill n’étire aucun des deux côtés à 300.')
        : (proche(enfant.width, 120, 1) ? 'Fill vertical parle du côté du parent : il étire la largeur du layer (2.4).' : proche(enfant.height, 120, 1) ? 'Fill vertical étire la hauteur du layer.' : 'Fill n’étire aucun des deux côtés à 120.'),
    });
    parent.remove();
  }
  return lignes;
}

/** Les supports d'une ombre : un cadre avec ou sans fill, qui rogne ou non, et un rectangle comme témoin. */
const SUPPORTS = [
  ['Rectangle avec fill (témoin)', () => { const n = figma.createRectangle(); n.fills = [uni(BLANC)]; return n; }],
  ['Cadre avec fill, qui rogne', () => cadreDOmbre(true, true, false)],
  ['Cadre avec fill, qui ne rogne pas', () => cadreDOmbre(true, false, false)],
  ['Cadre sans fill, qui rogne', () => cadreDOmbre(false, true, false)],
  ['Cadre sans fill, qui ne rogne pas', () => cadreDOmbre(false, false, false)],
  ['Cadre sans fill, qui rogne, avec un enfant de 40 px', () => cadreDOmbre(false, true, true)],
  ['Cadre sans fill, qui ne rogne pas, avec un enfant de 40 px', () => cadreDOmbre(false, false, true)],
];
function cadreDOmbre(avecFill, rogne, avecEnfant) {
  const n = figma.createFrame();
  n.fills = avecFill ? [uni(BLANC)] : [];
  n.clipsContent = rogne;
  if (avecEnfant) {
    const enfant = figma.createRectangle();
    enfant.resize(40, 40);
    enfant.fills = [uni(NOIR)];
    n.appendChild(enfant);
    enfant.x = 30;
    enfant.y = 30;
  }
  return n;
}
const enMots = (mesure) => (mesure.pixels === 0 ? 'rien n’est dessiné'
  : `${mesure.pixels} px dessinés, de ${mesure.boite.gauche};${mesure.boite.haut} à ${mesure.boite.droite};${mesure.boite.bas} (le layer va de 0;0 à ${COTE};${COTE})`);

async function f9(contexte) {
  const lignes = [];
  for (const [nom, creer] of SUPPORTS) {
    const layer = creer();
    layer.resize(COTE, COTE);
    const mesure = await dessinDeLOmbre(contexte.page, layer, ombre({ spread: 10 }));
    const debord = mesure.pixels === 0 ? 0 : Math.max(-mesure.boite.gauche, -mesure.boite.haut, mesure.boite.droite - COTE, mesure.boite.bas - COTE);
    lignes.push({
      montage: `${nom}, ombre au spread de 10, sans flou ni décalage`, reponse: enMots(mesure),
      conclusion: debord >= 9 ? 'Le spread est dessiné.' : 'Le spread n’est pas dessiné autour du layer. Le code le rendrait en trop (2.5).',
    });
  }
  return lignes;
}

async function f16(contexte) {
  const lignes = [];
  for (const [nom, creer] of SUPPORTS) for (const type of ['DROP_SHADOW', 'INNER_SHADOW']) {
    const layer = creer();
    layer.resize(COTE, COTE);
    const mesure = await dessinDeLOmbre(contexte.page, layer, ombre({ type, offset: { x: 20, y: 0 } }));
    lignes.push({
      montage: `${nom}, ombre ${type === 'DROP_SHADOW' ? 'portée' : 'intérieure'} décalée de 20 px, sans flou`, reponse: enMots(mesure),
      conclusion: mesure.pixels > 0 ? 'L’ombre est dessinée.' : 'L’ombre n’est pas dessinée. Le contrat la publie en trop (2.6).',
    });
  }
  return lignes;
}

async function f17(contexte) {
  const lignes = [];
  const gestes = [['masqué', (enfant) => { enfant.visible = false; }], ['placé en absolu', (enfant) => { enfant.layoutPositioning = 'ABSOLUTE'; }], ['supprimé', (enfant) => { enfant.remove(); }]];
  for (const [nom, geste] of gestes) {
    const cadre = figma.createFrame();
    contexte.page.appendChild(cadre);
    cadre.layoutMode = 'HORIZONTAL';
    cadre.paddingLeft = cadre.paddingRight = cadre.paddingTop = cadre.paddingBottom = 8;
    const enfant = figma.createRectangle();
    enfant.resize(60, 30);
    cadre.appendChild(enfant);
    cadre.layoutSizingHorizontal = 'HUG';
    cadre.layoutSizingVertical = 'HUG';
    const avant = taille(cadre);
    geste(enfant);
    lignes.push({
      montage: `Cadre en Hug, padding de 8, seul enfant de 60 × 30 ${nom}`,
      reponse: `${avant} avant, ${taille(cadre)} après, horizontal ${cadre.layoutSizingHorizontal}, vertical ${cadre.layoutSizingVertical}`,
      conclusion: proche(cadre.width, 16, 0.5) ? 'Le cadre se réduit à son padding, comme en CSS.' : 'Figma garde une autre taille que le padding seul. Le code se réduirait (2.6).',
    });
    cadre.remove();
  }
  return lignes;
}

async function f18(contexte) {
  const lignes = [];
  const poses = [
    ['fills', (n, paint) => { n.fills = [paint]; }],
    ['setRangeFills', (n, paint) => { n.setRangeFills(0, n.characters.length, [paint]); }],
  ];
  for (const [nom, poser] of poses) {
    const texte = contexte.texte('MMM');
    texte.fontSize = 80;
    texte.fills = [];
    const socle = vitrine(contexte.page, texte);
    const vide = await photographier(socle);
    poser(texte, figma.variables.setBoundVariableForPaint(uni(NOIR, 1), 'color', contexte.transparente));
    const relu = texte.fills[0];
    const mesure = await mesurer(vide, await photographier(socle));
    const dessinee = 1 - mesure.plusSombre / 255;
    lignes.push({
      montage: `Texte noir lié par ${nom} à une variable noire à 6 %`,
      reponse: `opacity ${nombre(relu && relu.opacity)}, couleur dessinée à ${nombre(dessinee * 100)} %`,
      conclusion: dessinee < 0.1 ? 'Le texte prend l’opacité de la variable.' : 'Le texte reste plus opaque que la variable. La correction d’Architect change la couleur affichée (2.6).',
    });
    socle.remove();
  }
  return lignes;
}

async function f19(contexte) {
  const lignes = [];
  const encres = {};
  for (const graisse of [400, 450, 500]) {
    const variable = figma.variables.createVariable(`graisse-${graisse}`, contexte.collection, 'FLOAT');
    variable.setValueForMode(contexte.mode, graisse);
    const texte = contexte.texte('Hamburg');
    texte.fontSize = 40;
    const socle = vitrine(contexte.page, texte);
    texte.x = 5;
    texte.fills = [];
    const vide = await photographier(socle);
    texte.fills = [uni(NOIR)];
    texte.setBoundVariable('fontWeight', variable);
    const mesure = await mesurer(vide, await photographier(socle));
    encres[graisse] = mesure.encre;
    lignes.push({
      montage: `Texte en ${contexte.police.family}, graisse liée à une variable de ${graisse}`,
      reponse: `fontWeight ${nombre(texte.fontWeight)}, style « ${texte.fontName.style} », largeur ${nombre(texte.width)}, encre ${nombre(mesure.encre)}`,
      conclusion: graisse === 400 ? 'Témoin.' : '',
    });
    socle.remove();
  }
  const entre = encres[450] > encres[400] * 1.001 && encres[450] < encres[500] * 0.999;
  lignes[1].conclusion = entre ? 'Figma dessine une graisse entre 400 et 500.' : 'Figma ne dessine pas la graisse 450. Comparez fontWeight à ce qui est dessiné (2.6).';
  lignes[2].conclusion = 'Témoin.';
  return lignes;
}

async function f20(contexte) {
  const lignes = [];
  for (const dansUnJeu of [false, true]) {
    const composant = figma.createComponent();
    composant.name = dansUnJeu ? 'État=A' : 'Supprimé';
    contexte.page.appendChild(composant);
    let jeu = null;
    if (dansUnJeu) {
      const autre = figma.createComponent();
      autre.name = 'État=B';
      contexte.page.appendChild(autre);
      jeu = figma.combineAsVariants([composant, autre], contexte.page);
    }
    const instance = composant.createInstance();
    contexte.page.appendChild(instance);
    if (jeu) jeu.remove();
    else composant.remove();
    const maitre = await instance.getMainComponentAsync();
    let lu = 'aucun composant principal';
    if (maitre) {
      let parent = 'illisible';
      try { parent = maitre.parent ? maitre.parent.type : 'aucun'; } catch (erreur) { parent = `erreur (${erreur.message})`; }
      lu = `« ${maitre.name} », removed ${maitre.removed}, remote ${maitre.remote}, parent ${parent}`;
    }
    lignes.push({
      montage: dansUnJeu ? 'Instance dont le component set est supprimé' : 'Instance dont le composant est supprimé',
      reponse: `getMainComponentAsync : ${lu}`,
      conclusion: maitre ? 'Figma rend encore le composant supprimé. Le contrat le composerait (2.6).' : 'Figma ne rend plus le composant.',
    });
    instance.remove();
  }
  return lignes;
}

const CAS = [['F1', f1], ['F6', f6], ['F7', f7], ['F8', f8], ['F9', f9], ['F16', f16], ['F17', f17], ['F18', f18], ['F19', f19], ['F20', f20]];

async function relever() {
  figma.showUI(__html__, { width: 1000, height: 720, title: 'UCM, relevé de fidélité (P59)' });
  figma.ui.onmessage = recevoir;
  await ouverture;
  const depart = figma.currentPage;
  const lignes = [];
  let page = null;
  let collection = null;
  try {
    page = figma.createPage();
    page.name = NOM;
    collection = figma.variables.createVariableCollection('UCM relevé P59');
    const mode = collection.modes[0].modeId;
    const creer = (nom, type, valeur) => {
      const variable = figma.variables.createVariable(nom, collection, type);
      variable.setValueForMode(mode, valeur);
      return variable;
    };
    const police = { family: 'Inter', style: 'Regular' };
    for (const style of ['Regular', 'Medium']) await figma.loadFontAsync({ family: police.family, style });
    const contexte = {
      page, collection, mode, police, valeurDuNombre: 3,
      couleur: creer('couleur', 'COLOR', ROUGE), transparente: creer('transparente', 'COLOR', { r: 0, g: 0, b: 0, a: 0.06 }), nombre: creer('nombre', 'FLOAT', 3),
      texte: (caracteres) => {
        const n = figma.createText();
        page.appendChild(n);
        n.fontName = police;
        n.characters = caracteres;
        return n;
      },
    };
    await figma.setCurrentPageAsync(page);
    for (const [cas, lire] of CAS) {
      figma.ui.postMessage({ type: 'avancement', cas });
      try {
        for (const ligne of await lire(contexte)) lignes.push(Object.assign({ cas }, ligne));
      } catch (erreur) {
        lignes.push({ cas, montage: 'Le cas s’est arrêté', reponse: `erreur : ${erreur && erreur.message ? erreur.message : erreur}`, conclusion: 'Non mesuré.' });
      }
    }
  } catch (erreur) {
    lignes.push({ cas: 'Préparation', montage: 'Page, variables et police', reponse: `erreur : ${erreur && erreur.message ? erreur.message : erreur}`, conclusion: 'Rien n’est mesuré.' });
  }
  const restes = [];
  try { await figma.setCurrentPageAsync(depart); if (page) page.remove(); } catch (erreur) { restes.push(`la page « ${NOM} » (${erreur.message})`); }
  try { if (collection) collection.remove(); } catch (erreur) { restes.push(`la collection « UCM relevé P59 » (${erreur.message})`); }
  figma.ui.postMessage({ type: 'tableau', lignes, restes });
}

relever();
