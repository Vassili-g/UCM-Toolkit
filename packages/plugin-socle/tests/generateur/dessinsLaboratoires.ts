/** Dessins inventés des laboratoires. Aucun constructeur ne lit un contrat ni une sortie du moteur. */
import { generer, tirerSpec } from './generateur';
import { ajouterUnJeu, calqueDe, echanger, forcerUnMode, idDeCopie, instancier, poserUnCalque, poserUnePropriete, surcharger, viderUnCalque } from './capacites';
import { actualiserInventaires, actualiserLesCouleurs, alias, copie, dresserCarte, ref, resoudreLesModes } from './modele';
import { ecrireReglesDuBanc } from './regles';
import type { DocumentGenere, Noeud, Spec } from './types';

const RACINE = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };
const VOIR = 'Voir#1:0';
const CHOIX = 'Motif#1:1';
export const jetonLaboratoire = (nom: string) => `{components.laboratoire.${nom}}`;
export const peintureLaboratoire = (nom: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(`labo-${nom}`) } });

export const GLYPHE_DE_SIGNE = 'Glyphe#7:0';

/** Donne à `Signe` (dessin `icone-hote`) une INSTANCE_SWAP qui pilote son glyphe, et expose chacune des instances `instances` (posées dans leur variant). */
export function exposerLeSigne(doc: DocumentGenere, instances: Array<[id: string, variant: string]>): void {
  calqueDe(doc, 'signe').props.componentPropertyDefinitions[GLYPHE_DE_SIGNE] = { type: 'INSTANCE_SWAP', defaultValue: 'etoile-maitre', preferredValues: [] };
  for (const rang of [0, 1]) calqueDe(doc, `glyphe-${rang}`).props.componentPropertyReferences = { mainComponent: GLYPHE_DE_SIGNE };
  for (const [id, variant] of instances) {
    calqueDe(doc, id).props.isExposedInstance = true;
    calqueDe(doc, variant).props.exposedInstances = [ref(id)];
  }
}

/** Le conteneur de règles qui nomme ce composant, et le maître `.ruleItem` dont chaque règle est une instance. */
function blocDeRegles(doc: DocumentGenere, bloc: string) {
  const conteneur = doc.noeuds.find((x) => x.name === '.componentRules' && x.type === 'INSTANCE' && x.children.some((id) => calqueDe(doc, id).props.characters === bloc));
  const modele = doc.noeuds.find((x) => x.name === '.ruleItem' && x.type === 'COMPONENT');
  if (!conteneur || !modele) throw new Error(`bloc de règles absent ${bloc}`);
  return { conteneur, modele };
}

/** Ajoute une règle `@fixed` au bloc de règles de ce composant, sur la prop `cible` (le texte de son calque `prop`). `rang` distingue deux règles de même cible. */
export function ajouterUneRegleFixe(doc: DocumentGenere, bloc: string, cible: string, rang = 0): void {
  const { conteneur, modele } = blocDeRegles(doc, bloc);
  const id = `regle-fixe-${bloc}-${cible}-${rang}`;
  const regle = poserUnCalque(doc, conteneur.id, { id, type: 'INSTANCE', name: '.ruleItem', props: { componentPropertyReferences: {}, componentProperties: {}, overrides: [] }, main: modele.id });
  poserUnCalque(doc, regle.id, { id: `${id}-tag`, type: 'TEXT', name: '@fixed', props: { characters: '@fixed', visible: true } });
  poserUnCalque(doc, regle.id, { id: `${id}-prop`, type: 'TEXT', name: 'prop', props: { characters: cible, visible: true } });
}

/** Ajoute une règle `@icons` au bloc de règles de ce composant : le bloc existe déjà, la règle prend la forme de celles que le banc écrit. */
export function ajouterUneRegleIcone(doc: DocumentGenere, bloc: string, icone: string, strict = false): void {
  const { conteneur, modele } = blocDeRegles(doc, bloc);
  const id = `regle-icone-${bloc}-${icone}`;
  const regle = poserUnCalque(doc, conteneur.id, { id, type: 'INSTANCE', name: '.ruleItem', props: { componentPropertyReferences: {}, componentProperties: {}, overrides: [] }, main: modele.id });
  const texte = (suffixe: string, nom: string, caracteres: string, visible = true) => poserUnCalque(doc, regle.id, { id: `${id}-${suffixe}`, type: 'TEXT', name: nom, props: { characters: caracteres, visible } });
  texte('tag', '@icons', '@icons');
  texte('nom', 'icon', icone);
  texte('strict', 'strict', 'strict', strict);
  texte('modifiable', 'modifiable', 'modifiable', !strict);
}

/** Ajoute la ligne de taille à la règle `@icons` de cette icône, indépendante de la ligne du glyphe. */
export function poserLaTailleDeLIcone(doc: DocumentGenere, bloc: string, icone: string, modifiable: boolean, strict: boolean): void {
  const regle = `regle-icone-${bloc}-${icone}`;
  for (const [nom, visible] of [['size-modifiable', modifiable], ['size-strict', strict]] as const) {
    poserUnCalque(doc, regle, { id: `${regle}-${nom}`, type: 'TEXT', name: nom, props: { characters: nom, visible } });
  }
}

/** Les primitives communes ajoutent seulement des nœuds et des règles au document du générateur. */
function atelier() {
  const graine = 22104;
  const doc = generer(graine, { ...tirerSpec(graine, 1), nom: 'Lanternon', anatomie: ['texte'], construction: ['direct'], variantes: 2, profondeur: 1, wrapperTaille: undefined, axes: [] });
  const texteModele = copie(doc.noeuds.find((n) => n.type === 'TEXT' && n.props.textStyleId)!.props);
  for (const id of ['v', 'v-bis']) {
    viderUnCalque(doc, id);
    Object.assign(calqueDe(doc, id).props, { ...RACINE, fills: [], strokes: [], boundVariables: {} });
  }
  doc.spec.anatomie.push('piece-interne');
  let compteur = 10000;
  const n = (id: string) => calqueDe(doc, id);
  const creer = (id: string, type: string, name: string, parent: string, props: Record<string, any> = {}) => poserUnCalque(doc, parent, { id, type, name, props });
  const regles = (nom: string, axes: Spec['axes'] = [], booleens: string[] = [], icones: { nom: string; strict: boolean }[] = []) => ecrireReglesDuBanc(creer, () => compteur++, nom, 'bibliotheque', axes, booleens, icones);
  for (const [rang, nom] of ['depart', 'arrivee', 'impose', 'troisieme', 'contour', 'etranger'].entries()) {
    doc.variables.push({ id: `labo-${nom}`, key: `cle-labo-${nom}`, name: `Laboratoire/${nom}`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: rang / 10, g: 0.3, b: 0.6, a: 1 } } });
  }
  for (const [nom, valeur] of [['largeur', 80], ['maitre', 20], ['opacite', 0.5], ['borne', 120], ['fin', 1], ['epais', 3]] as const) {
    doc.variables.push({ id: `labo-${nom}`, key: `cle-labo-${nom}`, name: `Laboratoire/${nom}`, variableCollectionId: 'c', resolvedType: 'FLOAT', scopes: ['ALL_SCOPES'], valuesByMode: { 'c:Valeur': valeur } });
  }
  const forme = (id: string, parent: string, nom: string, couleur = 'depart', props: Record<string, any> = {}) => creer(id, 'RECTANGLE', nom, parent, { fills: [peintureLaboratoire(couleur)], ...props });
  const texte = (id: string, parent: string, nom: string, couleur = 'depart') => {
    const props: Noeud['props'] = { ...copie(texteModele), characters: nom, fills: [peintureLaboratoire(couleur)], componentPropertyReferences: {} };
    for (const segment of props.segments ?? []) { segment.end = nom.length; segment.fills = copie(props.fills); }
    return creer(id, 'TEXT', nom, parent, props);
  };
  const simple = (id: string, nom: string, booleen = false) => {
    const x = creer(id, 'COMPONENT', nom, 'bibliotheque', { ...RACINE, key: `cle-${id}`, remote: false, componentPropertyDefinitions: booleen ? { [VOIR]: { type: 'BOOLEAN', defaultValue: true } } : {} });
    return x;
  };
  const jeu = (id: string, nom: string, axe = 'État', valeurs = ['Default', 'Hover'], booleen = false, avecRegles = true) => {
    const set = ajouterUnJeu(doc, { id, nom, variantes: valeurs.map((valeur, rang) => ({ id: `${id}-${rang}`, valeurs: { [axe]: valeur }, props: { ...RACINE, fills: [peintureLaboratoire(rang === 0 ? 'depart' : rang === 1 ? 'arrivee' : 'troisieme')] } })) });
    if (booleen) set.props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: true };
    if (avecRegles) regles(nom, [{ nom: axe, role: axe === 'État' ? 'etat' : axe === 'Size' ? 'taille' : 'libre', valeurs }], booleen ? [VOIR] : []);
    return set;
  };
  const poser = (id: string, parent: string, maitre: string, nom: string, expose = false) => {
    const x = instancier(doc, { id, parent, maitre, name: nom, props: { isExposedInstance: expose } });
    return x;
  };
  const pose = (maitre = 'cellule-0', expose = false, secondMaitre = maitre) => {
    poser('pose', 'v', maitre, '.Cellule', expose);
    poser('pose-bis', 'v-bis', secondMaitre, '.Cellule', expose);
  };
  const finir = () => {
    resoudreLesModes(doc);
    actualiserLesCouleurs(doc);
    actualiserInventaires(doc);
    doc.oracle = dresserCarte(doc, [], []);
    return doc;
  };
  return { doc, n, creer, regles, forme, texte, simple, jeu, poser, pose, finir };
}

export type DessinLaboratoire =
  | 'deux-tailles' | 'non-expose' | 'axes-propres' | 'prefixe' | 'detail' | 'exposition-partielle'
  | 'partage' | 'effacement' | 'imbrique' | 'liaison' | 'boite' | 'valeurs' | 'slot-hote' | 'slot-piece'
  | 'icones' | 'sans-choix' | 'contours' | 'source-deux-niveaux' | 'dependance-exposee' | 'echange-illisible'
  | 'selection-absente' | 'selection-double' | 'selection-double-identique' | 'matrice-clairsemee' | 'trois-niveaux' | 'axe-trois-niveaux'
  | 'echange-piece' | 'echange-expose' | 'structure-differente' | 'structure-imposee' | 'etat-impose' | 'etat-commun' | 'collision-piece'
  | 'collision-axe' | 'deux-expositions' | 'textes-differents' | 'textes-meme-valeur' | 'appariement'
  | 'bascule' | 'bascule-imposee' | 'bascule-commune' | 'intermediaire' | 'valeur-par-variant'
  | 'mode-inerte' | 'mode-efficace' | 'apercu' | 'glyphe' | 'piece-absente' | 'pose-arrivee' | 'axe-impose'
  | 'axe-egal' | 'perte-regroupee' | 'exposition-interieure' | 'apercus-remplaces' | 'apercu-sans-instance' | 'apercu-poses-separees' | 'apercu-axe-expose'
  | 'icones-bouton' | 'icones-bloc-propre' | 'icone-hote' | 'glyphe-sans-regles';

/** Un dessin neuf par appel. Les variantes non posées restent dans le document, avec leurs propres calques. */
export function dessinerLaboratoire(dessin: DessinLaboratoire): DocumentGenere {
  const a = atelier();
  const { doc, n, creer, regles, forme, texte, simple, jeu, poser, pose } = a;
  const peinture = peintureLaboratoire;
  const change = (instance: string, original: string, champ: 'fills' | 'visible' | 'characters', valeur: unknown) => surcharger(doc, instance, original === '' ? instance : idDeCopie(instance, original), champ, valeur);
  const cadrer = (booleen = false) => {
    jeu('cellule', '.Cellule', 'État', ['Default', 'Hover'], booleen);
    for (const rang of [0, 1]) {
      forme(`cadre-${rang}`, `cellule-${rang}`, 'Cadre', rang ? 'arrivee' : 'depart');
      texte(`texte-${rang}`, `cellule-${rang}`, 'Texte');
      if (booleen) n(`texte-${rang}`).props.componentPropertyReferences.visible = VOIR;
    }
  };
  const imbriquer = (profondeur: number, axe = false) => {
    if (axe) jeu('perle', '.Perle', 'Format', ['Court', 'Long']);
    else { simple('perle-0', '.Perle', true); forme('perle-fond', 'perle-0', 'Pastille', 'depart', { componentPropertyReferences: { visible: VOIR } }); regles('.Perle', [], [VOIR]); }
    simple('pastille-0', '.Pastille');
    poser('bas', 'pastille-0', 'perle-0', '.Perle', true);
    regles('.Pastille');
    if (profondeur === 3) {
      simple('cellule-0', '.Cellule');
      poser('milieu', 'cellule-0', 'pastille-0', '.Pastille', true);
      regles('.Cellule');
    }
    pose(profondeur === 3 ? 'cellule-0' : 'pastille-0', dessin !== 'intermediaire');
  };

  switch (dessin) {
    case 'deux-tailles': case 'non-expose': case 'axes-propres': case 'prefixe': case 'detail': {
      const nom = dessin === 'prefixe' ? '_Cellule' : dessin === 'detail' ? 'Cellule' : '.Cellule';
      const axe = dessin === 'prefixe' ? 'Format' : 'Size';
      const valeurs = dessin === 'prefixe' ? ['Zibule', 'Frimousse'] : ['Small', 'Large'];
      jeu('cellule', nom, axe, valeurs, false, dessin !== 'detail');
      for (const rang of [0, 1]) forme(`motif-${rang}`, `cellule-${rang}`, 'Motif', rang ? 'arrivee' : 'depart');
      for (const [rang, variant] of ['v', 'v-bis'].entries()) poser(rang ? 'pose-bis' : 'pose', variant, `cellule-${dessin === 'axes-propres' ? rang : 0}`, nom);
      if (dessin === 'axes-propres') {
        doc.spec.axes = [{ nom: 'Size', role: 'taille', valeurs: ['Small', 'Large'] }];
        n('jeu').props.componentPropertyDefinitions.Size = { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] };
        for (const [rang, variant] of ['v', 'v-bis'].entries()) { n(variant).props.variantProperties = { Size: valeurs[rang] }; n(variant).name = `Size=${valeurs[rang]}`; }
      }
      if (dessin === 'deux-tailles') {
        jeu('voile', '.Voile', 'Size', ['Small', 'Large']);
        for (const variant of ['v', 'v-bis']) poser(`voile-${variant}`, variant, 'voile-0', '.Voile');
      }
      break;
    }
    case 'exposition-partielle':
      jeu('cellule', '.Cellule', 'Format', ['Court', 'Long']); pose('cellule-0', true);
      n('pose-bis').props.isExposedInstance = false;
      break;
    case 'partage':
      simple('cellule-0', '.Cellule'); n('cellule-0').props.fills = [peinture('etranger')]; regles('.Cellule'); pose();
      simple('autre-hote', 'Girouette'); poser('autre-pose', 'autre-hote', 'cellule-0', '.Cellule'); regles('Girouette');
      break;
    case 'effacement':
      cadrer();
      for (const rang of [0, 1]) Object.assign(n(`cellule-${rang}`).props, { fills: [peinture('depart')], strokes: [peinture('contour')], strokeWeight: 1, strokeAlign: 'INSIDE', boundVariables: { strokeWeight: alias('labo-fin') } });
      pose(); change('pose', '', 'fills', []); n('pose').props.strokes = [];
      n('pose').props.overrides.push({ id: 'pose', overriddenFields: ['strokes'] });
      break;
    case 'source-deux-niveaux': case 'trois-niveaux': case 'axe-trois-niveaux': case 'intermediaire':
      imbriquer(dessin === 'source-deux-niveaux' || dessin === 'intermediaire' ? 2 : 3, dessin === 'source-deux-niveaux' || dessin === 'axe-trois-niveaux');
      if (dessin === 'trois-niveaux') poserUnePropriete(doc, idDeCopie('pose', idDeCopie('milieu', 'bas')), VOIR, false);
      if (dessin === 'intermediaire') poserUnePropriete(doc, idDeCopie('pose', 'bas'), VOIR, false);
      break;
    case 'imbrique': case 'pose-arrivee': case 'axe-impose': case 'axe-egal': case 'piece-absente': case 'exposition-interieure': {
      const absence = dessin === 'piece-absente' || dessin === 'exposition-interieure';
      cadrer();
      if (absence) { simple('perle-0', '.Perle', true); forme('pastille-0', 'perle-0', 'Pastille', 'depart', { componentPropertyReferences: { visible: VOIR } }); regles('.Perle', [], [VOIR]); }
      else jeu('perle', '.Perle', 'Format', ['T0', 'T1', 'T2']);
      for (const rang of [0, 1]) if (!absence || rang === 0) poser(`interieur-${rang}`, `cellule-${rang}`, `perle-${rang}`, '.Perle', true);
      pose();
      const interieur = idDeCopie('pose', 'interieur-0');
      if (dessin === 'imbrique') echanger(doc, interieur, 'perle-1');
      if (dessin === 'axe-impose') echanger(doc, interieur, 'perle-2');
      if (dessin === 'axe-egal') poserUnePropriete(doc, interieur, 'Format', 'T0');
      if (dessin === 'piece-absente') poserUnePropriete(doc, interieur, VOIR, false);
      break;
    }
    case 'liaison':
      cadrer(); pose();
      n('jeu').props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: true };
      for (const instance of ['pose', 'pose-bis']) n(idDeCopie(instance, 'texte-0')).props.componentPropertyReferences = { visible: VOIR };
      break;
    case 'boite':
      cadrer(); n('cellule-0').props.boundVariables = { width: alias('labo-maitre'), opacity: alias('labo-maitre'), maxWidth: alias('labo-maitre') }; n('cellule-0').props.rotation = -4;
      pose(); Object.assign(n('pose').props, { width: 80, opacity: 0.5, rotation: -12, maxWidth: 120, boundVariables: { width: alias('labo-largeur'), opacity: alias('labo-opacite'), maxWidth: alias('labo-borne') } });
      break;
    case 'valeurs': case 'echange-illisible': case 'echange-piece': case 'echange-expose': {
      cadrer(true); simple('signe-a', 'Signe'); forme('signe-fond', 'signe-a', 'Tracé'); simple('signe-b', 'Gemme'); forme('gemme-fond', 'signe-b', 'Tracé', 'arrivee'); regles('Signe'); regles('Gemme');
      if (dessin === 'echange-piece' || dessin === 'echange-expose') { simple('puce', '.Puce'); forme('puce-fond', 'puce', 'Fond', 'troisieme'); regles('.Puce'); }
      n('cellule').props.componentPropertyDefinitions[CHOIX] = { type: 'INSTANCE_SWAP', defaultValue: 'signe-a', ...(dessin === 'echange-expose' ? { preferredValues: [{ type: 'COMPONENT', key: 'cle-puce' }] } : {}) };
      for (const rang of [0, 1]) poser(`glyphe-${rang}`, `cellule-${rang}`, 'signe-a', 'Glyphe').props.componentPropertyReferences = { mainComponent: CHOIX };
      pose('cellule-0', dessin === 'echange-expose');
      poserUnePropriete(doc, 'pose', VOIR, false);
      poserUnePropriete(doc, 'pose', CHOIX, dessin.startsWith('echange-p') || dessin === 'echange-expose' ? 'puce' : 'signe-b');
      if (dessin === 'echange-illisible') n(idDeCopie('pose', 'glyphe-0')).main = 'maitre-absent';
      break;
    }
    case 'slot-hote':
      simple('cellule-0', '.Cellule'); regles('.Cellule');
      n('jeu').props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: false };
      n('jeu').props.componentPropertyDefinitions['Contenu#2:0'] = { type: 'SLOT', defaultValue: '' };
      creer('contenu', 'SLOT', 'Contenu', 'v', { ...RACINE, visible: false, componentPropertyReferences: { visible: VOIR } });
      poser('pose', 'contenu', 'cellule-0', '.Cellule');
      break;
    case 'slot-piece':
      simple('cellule-0', '.Cellule'); n('cellule-0').props.componentPropertyDefinitions['Ajout#2:0'] = { type: 'SLOT', defaultValue: '' };
      creer('ajout', 'SLOT', 'Ajout', 'cellule-0'); regles('.Cellule'); pose(); forme('remplissage', idDeCopie('pose', 'ajout'), 'Contenu fourni', 'impose');
      break;
    case 'icones': case 'dependance-exposee': {
      simple('cellule-0', '.Cellule'); jeu('signe', 'Signe', 'Motif', ['Etoile', 'Lune']);
      for (const rang of [0, 1]) { n(`signe-${rang}`).props.fills = []; forme(`trace-${rang}`, `signe-${rang}`, 'Tracé', rang ? 'arrivee' : 'depart'); }
      poser('glyphe', 'cellule-0', 'signe-0', 'Glyphe', dessin === 'dependance-exposee');
      regles('.Cellule', [], [], [{ nom: 'Glyphe', strict: false }]);
      pose('cellule-0', dessin === 'dependance-exposee');
      poser('pose-seconde', 'v', 'cellule-0', '.Cellule');
      for (const instance of ['pose', 'pose-seconde']) {
        const glyphe = idDeCopie(instance, 'glyphe');
        doc.spec.roles ??= {}; doc.spec.roles[glyphe] = 'icone';
        change(instance, idDeCopie('glyphe', 'trace-0'), 'fills', [peinture('impose')]);
      }
      if (dessin === 'dependance-exposee') poser('dependance-hote', 'v', 'signe-1', 'Glyphe hôte');
      break;
    }
    case 'sans-choix':
      ajouterUnJeu(doc, { id: 'cellule', nom: '.Cellule', variantes: [{ id: 'cellule-0', valeurs: { 'Property 1': 'Default' }, props: RACINE }] }); pose();
      break;
    case 'contours':
      jeu('cellule', '.Cellule', 'Position', ['Debut', 'Fin']);
      for (const rang of [0, 1]) Object.assign(n(`cellule-${rang}`).props, { strokes: [peinture('contour')], strokeAlign: 'INSIDE', individualStrokeWeights: true, boundVariables: { strokeTopWeight: alias('labo-fin'), [rang ? 'strokeRightWeight' : 'strokeLeftWeight']: alias('labo-fin') } });
      pose(); poser('pose-seconde', 'v', 'cellule-1', '.Cellule');
      break;
    case 'selection-absente': case 'selection-double': case 'selection-double-identique':
      jeu('cellule', '.Cellule', 'Size', ['Small', 'Large']);
      if (dessin === 'selection-absente') n('cellule').props.componentPropertyDefinitions.Size.variantOptions.push('Medium');
      else {
        const clone = creer('cellule-double', 'COMPONENT', 'Size=Large', 'cellule', copie(n('cellule-1').props));
        clone.props.key = 'cle-double';
        if (dessin === 'selection-double') clone.props.fills = [peinture('troisieme')];
      }
      pose('cellule-0', true);
      break;
    case 'matrice-clairsemee':
      ajouterUnJeu(doc, { id: 'cellule', nom: '.Cellule', variantes: [
        { id: 'cellule-0', valeurs: { Size: 'Small', Selected: 'False' }, props: RACINE },
        { id: 'cellule-1', valeurs: { Size: 'Small', Selected: 'True' }, props: RACINE },
        { id: 'cellule-2', valeurs: { Size: 'Large', Selected: 'False' }, props: RACINE },
      ] });
      regles('.Cellule', [{ nom: 'Size', role: 'taille', valeurs: ['Small', 'Large'] }, { nom: 'Selected', role: 'libre', valeurs: ['False', 'True'] }]);
      pose('cellule-1', true);
      break;
    case 'collision-piece':
      for (const cote of ['gauche', 'droite']) {
        creer(cote, 'FRAME', cote, 'bibliotheque');
        creer(`item-${cote}`, 'COMPONENT', '.Item', cote, { ...RACINE, key: `cle-item-${cote}`, componentPropertyDefinitions: {} });
        poser(`pose-${cote}`, 'v', `item-${cote}`, '.Item');
      }
      break;
    case 'collision-axe':
      jeu('cellule', '.Cellule', 'Size', ['Small', 'Large']); pose('cellule-0', true);
      n('jeu').props.componentPropertyDefinitions.Size = { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] };
      for (const [rang, variant] of ['v', 'v-bis'].entries()) n(variant).props.variantProperties.Size = rang ? 'Large' : 'Small';
      break;
    case 'deux-expositions': case 'valeur-par-variant':
      cadrer(true); pose('cellule-0', true); poserUnePropriete(doc, 'pose-bis', VOIR, false);
      if (dessin === 'deux-expositions') { poser('pose-seconde', 'v', 'cellule-0', '.Cellule', true); poserUnePropriete(doc, 'pose-seconde', VOIR, false); }
      break;
    case 'structure-imposee':
      cadrer();
      for (const rang of [0, 1]) forme(`ajout-${rang}`, `cellule-${rang}`, 'Ajout', 'depart');
      pose('cellule-0', true); change('pose', 'ajout-0', 'visible', false);
      break;
    case 'structure-differente': case 'textes-differents': case 'textes-meme-valeur': case 'appariement':
      cadrer();
      if (dessin === 'structure-differente') {
        forme('bord', 'cellule-0', 'Bord'); forme('halo', 'cellule-1', 'Halo', 'arrivee'); pose('cellule-0', true); change('pose', 'bord', 'fills', [peinture('impose')]);
      } else {
        texte('titre', 'cellule-0', 'Titre'); texte('sous-titre', 'cellule-0', 'Sous-titre');
        texte('arrivee-titre', 'cellule-1', dessin === 'appariement' ? 'Titre' : 'Sous-titre', dessin === 'textes-meme-valeur' ? 'depart' : 'arrivee');
        if (dessin === 'appariement') { texte('titre-double', 'cellule-0', 'Titre', 'troisieme'); texte('arrivee-double', 'cellule-1', 'Titre', 'troisieme'); }
        pose(); change('pose', dessin === 'appariement' ? 'titre-double' : 'titre', 'fills', [peinture('impose')]);
      }
      break;
    case 'etat-impose': case 'etat-commun': case 'bascule': case 'bascule-imposee': case 'bascule-commune':
      cadrer();
      if (dessin === 'etat-commun') n('cadre-1').props.fills = copie(n('cadre-0').props.fills);
      if (dessin === 'bascule-commune') n('cellule-1').props.fills = copie(n('cellule-0').props.fills);
      if (dessin.startsWith('etat-')) forme('halo', 'cellule-1', 'Halo', 'arrivee');
      pose('cellule-0', dessin.startsWith('bascule'));
      if (dessin !== 'bascule') change('pose', dessin.startsWith('etat-') ? 'cadre-0' : '', 'fills', [peinture('impose')]);
      break;
    case 'mode-inerte': case 'mode-efficace':
      cadrer(); pose();
      if (dessin === 'mode-efficace') n('pose-bis').props.fills = [{ ...peinture('depart'), boundVariables: { color: alias('theme-fond') } }];
      forcerUnMode(doc, 'pose-bis', 't', 't:Dark');
      break;
    case 'apercu':
      cadrer();
      doc.variables.push({ id: 'gris', key: 'cle-gris', name: 'grey/300', variableCollectionId: 'p', resolvedType: 'COLOR', scopes: [], valuesByMode: { 'p:Valeur': { r: 0.5, g: 0.5, b: 0.5, a: 1 } } });
      forme('halo', 'cellule-1', 'Halo', 'depart', { fills: [{ ...peinture('depart'), boundVariables: { color: alias('gris') } }] });
      pose('cellule-1', false, 'cellule-0'); change('pose', 'halo', 'fills', [peinture('impose')]);
      break;
    case 'apercus-remplaces': case 'apercu-sans-instance': case 'apercu-poses-separees': case 'apercu-axe-expose': {
      // 5.4 : le Halo de chaque variante peint le même gris, que l'hôte remplace dans toutes les occurrences qui peuvent le montrer.
      const etats = dessin === 'apercus-remplaces';
      if (etats) jeu('cellule', '.Cellule', 'État', ['Default', 'Hover', 'Pressed']);
      else jeu('cellule', '.Cellule', 'Format', ['Court', 'Long']);
      doc.variables.push({ id: 'gris', key: 'cle-gris', name: 'grey/300', variableCollectionId: 'p', resolvedType: 'COLOR', scopes: [], valuesByMode: { 'p:Valeur': { r: 0.5, g: 0.5, b: 0.5, a: 1 } } });
      for (const rang of etats ? [0, 1, 2] : [0, 1]) forme(`halo-${rang}`, `cellule-${rang}`, 'Halo', 'depart', { fills: [{ ...peinture('depart'), boundVariables: { color: alias('gris') } }] });
      // `apercu-poses-separees` : l'axe Format n'est pas atteignable, et la seconde occurrence cite Long sans repeindre son Halo.
      // `apercu-axe-expose` : les deux occurrences exposent l'axe Format, donc chacune peut montrer l'autre variante.
      pose('cellule-0', dessin === 'apercu-axe-expose', dessin === 'apercus-remplaces' || dessin === 'apercu-poses-separees' || dessin === 'apercu-axe-expose' ? 'cellule-1' : 'cellule-0');
      change('pose', 'halo-0', 'fills', [peinture('impose')]);
      if (dessin !== 'apercu-poses-separees' && dessin !== 'apercu-axe-expose') change('pose-bis', etats ? 'halo-1' : 'halo-0', 'fills', [peinture('arrivee')]);
      break;
    }
    case 'icones-bouton': case 'icones-bloc-propre': case 'icone-hote': {
      // 5.5 : la forme de Button. `Signe` est l'icône (une dépendance à règles) qui contient un glyphe ; la pièce `.Cellule` pose deux
      // instances de `Signe`, que l'hôte nomme dans ses règles `@icons`. `icones-bloc-propre` : pièce non exposée, règle dans son bloc.
      // `icone-hote` : l'hôte pose lui-même l'icône.
      simple('etoile-maitre', 'Etoile'); creer('etoile-trace', 'VECTOR', 'Tracé', 'etoile-maitre', { fills: [peinture('depart')] });
      simple('lune-maitre', 'Lune'); creer('lune-trace', 'VECTOR', 'Tracé', 'lune-maitre', { fills: [peinture('arrivee')] });
      jeu('signe', 'Signe', 'Taille', ['Petit', 'Grand']);
      for (const rang of [0, 1]) { n(`signe-${rang}`).props.fills = []; poser(`glyphe-${rang}`, `signe-${rang}`, 'etoile-maitre', 'Glyphe'); }
      const GAUCHE = 'IconLeft#2:0';
      const DROITE = 'IconRight#2:1';
      if (dessin === 'icone-hote') {
        n('jeu').props.componentPropertyDefinitions[GAUCHE] = { type: 'BOOLEAN', defaultValue: true };
        for (const variant of ['v', 'v-bis']) poser(`icone-${variant}`, variant, 'signe-0', 'icone-gauche').props.componentPropertyReferences = { visible: GAUCHE };
        ajouterUneRegleIcone(doc, 'Lanternon', 'icone-gauche');
        break;
      }
      simple('cellule-0', '.Cellule');
      Object.assign(n('cellule-0').props.componentPropertyDefinitions, { [GAUCHE]: { type: 'BOOLEAN', defaultValue: true }, [DROITE]: { type: 'BOOLEAN', defaultValue: true } });
      texte('texte-piece', 'cellule-0', 'Texte');
      for (const [id, propriete] of [['icone-gauche', GAUCHE], ['icone-droite', DROITE]]) poser(id, 'cellule-0', 'signe-0', id).props.componentPropertyReferences = { visible: propriete };
      // Le glyphe de la pièce est échangé sans être repeint ; l'autre icône est repeinte dans le maître de la pièce, sans ligne d'`overrides`.
      echanger(doc, idDeCopie('icone-gauche', 'glyphe-0'), 'lune-maitre');
      surcharger(doc, 'icone-droite', idDeCopie('icone-droite', idDeCopie('glyphe-0', 'etoile-trace')), 'fills', [peinture('troisieme')], false);
      regles('.Cellule', [], [GAUCHE, DROITE]);
      pose('cellule-0', dessin === 'icones-bouton');
      if (dessin === 'icones-bouton') for (const icone of ['icone-gauche', 'icone-droite']) ajouterUneRegleIcone(doc, 'Lanternon', icone);
      else { ajouterUneRegleIcone(doc, '.Cellule', 'icone-gauche'); ajouterUneRegleIcone(doc, 'Lanternon', 'icone-droite'); }
      // L'hôte repeint le glyphe échangé de la première occurrence ; la seconde le laisse tel qu'il est.
      change('pose', idDeCopie('icone-gauche', idDeCopie('glyphe-0', 'lune-trace')), 'fills', [peinture('impose')]);
      break;
    }
    case 'glyphe':
      cadrer(); jeu('signe', 'Signe', 'Motif', ['Etoile', 'Lune']);
      for (const rang of [0, 1]) { n(`signe-${rang}`).props.fills = []; forme(`trace-${rang}`, `signe-${rang}`, 'Tracé', rang ? 'arrivee' : 'depart'); }
      n('trace-1').type = 'ELLIPSE';
      for (const rang of [0, 1]) poser(`glyphe-${rang}`, `cellule-${rang}`, `signe-${rang}`, 'Glyphe');
      pose(); n(idDeCopie('pose', 'glyphe-0')).props.fills = [peinture('impose')];
      regles('.Cellule', [], [], [{ nom: 'Glyphe', strict: false }]);
      doc.spec.roles = Object.fromEntries(['glyphe-0', 'glyphe-1', idDeCopie('pose', 'glyphe-0'), idDeCopie('pose-bis', 'glyphe-0')].map((id) => [id, 'icone']));
      break;
    case 'glyphe-sans-regles':
      // Une icône sans règles posée dans la pièce : son tracé se décrit dans la pièce, et chaque occurrence l'hérite tel quel.
      cadrer(); simple('signe-0', 'Signe');
      creer('trace-0', 'VECTOR', 'Tracé', 'signe-0', {
        fills: [peinture('depart')], vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 10 Z' }], constraints: { horizontal: 'SCALE', vertical: 'SCALE' },
      });
      for (const rang of [0, 1]) poser(`glyphe-${rang}`, `cellule-${rang}`, 'signe-0', 'Glyphe');
      pose();
      break;
    case 'perte-regroupee':
      jeu('cellule', '.Cellule', 'Size', ['Small', 'Medium', 'Large', 'Huge']);
      for (const rang of [0, 1, 2]) forme(`contour-${rang}`, `cellule-${rang}`, 'Cadre', 'depart', { fills: [], strokes: [peinture('contour')], strokeWeight: 3, strokeAlign: 'INSIDE' });
      pose();
      break;
  }
  doc.spec.dessinLaboratoire = dessin;
  return a.finir();
}

/**
 * Une pièce `.Cellule` de `nombre` variantes (axe `Size`, valeurs `Taille1`, `Taille2`…), que l'hôte pose deux fois. Chaque variante a un
 * calque `Cadre` à contour de largeur 3, sans variable ; `reliees` donne les rangs dont la largeur est liée à une variable (la perte de
 * ces variantes ne se confond plus avec celle des autres). Les noms sont inventés : aucun composant d'un client.
 */
export function dessinerUnePieceALargeurAbsente(nombre: number, reliees: readonly number[] = []): DocumentGenere {
  const a = atelier();
  const { n, forme, jeu, pose, doc } = a;
  jeu('cellule', '.Cellule', 'Size', Array.from({ length: nombre }, (_, rang) => `Taille${rang + 1}`));
  for (let rang = 0; rang < nombre; rang++) {
    forme(`contour-${rang}`, `cellule-${rang}`, 'Cadre', 'depart', {
      fills: [], strokes: [peintureLaboratoire('contour')], strokeWeight: 3, strokeAlign: 'INSIDE',
      ...(reliees.includes(rang) ? { boundVariables: { strokeWeight: alias('labo-epais') } } : {}),
    });
  }
  pose();
  n('pose');
  doc.spec.dessinLaboratoire = 'perte-regroupee';
  return a.finir();
}
