/** Les 25 constructions inventées de la confrontation. La sortie du moteur 15.0 se jugera contre ces dessins, après son activation. */
import { generer, tirerSpec } from './generateur';
import { ajouterUnJeu, calqueDe, echanger, forcerUnMode, idDeCopie, instancier, poserUnCalque, poserUnePropriete, surcharger } from './capacites';
import { actualiserInventaires, actualiserLesCouleurs, alias, copie, dresserCarte, mixte, ref, resoudreLesModes } from './modele';
import { ecrireReglesDuBanc } from './regles';
import type { DocumentGenere, Spec } from './types';

const NOMS = [
  'Bascule de Selected', 'Sélections absente et double', 'Deux expositions', 'Collision avec Size', 'Valeurs posées',
  'Trois niveaux exposés', 'Exposition partielle', 'Peintures imposées', 'Calque absent au survol', 'Calque renommé',
  'Frères homonymes', 'Aperçu non remplacé', 'Valeur égale au maître', 'Glyphe du survol', 'Visibilité, texte et échange',
  'Modes liés et sans liaison', 'SLOT rempli et exposé', 'Échanges vers une pièce', 'Identifiants de code en collision',
  'Dépendance exposée', 'Échelle et miroir', 'Racine sans auto layout', 'Ombre, bruit et flou', 'Texte sur tracé et répétition', 'Contours par côté',
];
const PERTES: Record<number, string[]> = {
  2: ['selection-non-unique'], 7: ['L6'], 11: ['appariement-ambigu'], 16: ['explicitVariableModes'], 17: ['SLOT'],
  18: ['INSTANCE_SWAP'], 21: ['scaleFactor', 'relativeTransform'], 22: ['height'], 23: ['color', 'NOISE', 'blurType'],
  24: ['TEXT_PATH', 'vectorPaths', 'textPathStartData', 'transformModifiers'], 25: ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'],
};
export const CAS_STRESS_TEST = NOMS.map((nom, rang) => ({
  numero: rang + 1, nom,
  attente: { type: rang === 12 ? 'ouverte' : rang === 18 ? 'refus' : 'rendu', pertes: PERTES[rang + 1] ?? [], attend: rang === 12 ? '1.6' : undefined, refus: rang === 18 ? 'F29' : undefined },
}));

/** Construit chaque cas séparément ; la construction 19 porte son propre hôte, `StressTestRefus`. */
export function construireStressTest(numero: number): { document: DocumentGenere; cellules: string[]; pastilles: string[] } {
  if (!CAS_STRESS_TEST.some((c) => c.numero === numero)) throw new Error(`Construction absente : ${numero}`);
  const graine = 2200 + numero;
  const nom = numero === 19 ? 'StressTestRefus' : 'StressTest';
  const doc = generer(graine, { ...tirerSpec(graine, 1), nom, anatomie: ['texte'], construction: ['direct'], variantes: 2, profondeur: 1, wrapperTaille: undefined, axes: [{ nom: 'Size', role: 'taille', valeurs: numero === 4 ? ['Small', 'Large'] : ['Small'] }] });
  if (numero === 4) {
    calqueDe(doc, 'v-bis').props.variantProperties.Size = 'Large';
    calqueDe(doc, 'v-bis').name = 'Size=Large, Configuration=B';
  }
  doc.spec.anatomie.push('piece-interne');
  doc.spec.constructionStressTest = numero;
  const texteModele = copie(doc.noeuds.find((n) => n.type === 'TEXT' && n.props.textStyleId)?.props ?? {});
  let compteur = doc.noeuds.length;
  const creer = (id: string, type: string, name: string, parent: string, props?: Record<string, any>) => poserUnCalque(doc, parent, { id, type, name, props });
  const regles = (nom: string, axes: Spec['axes'] = [], booleens: string[] = []) => ecrireReglesDuBanc(creer, () => compteur++, nom, 'bibliotheque', axes, booleens);
  const couleurs: Record<string, string> = {};
  const peinture = (id: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(couleurs[id] ?? id) } });
  for (const etat of ['Default', 'Hover', 'False', 'True', 'Left', 'Right', 'Impose', 'Double']) {
    const name = `${nom}/Color/Primary/Filled/${etat}/background`;
    const connue = doc.variables.find((v) => v.variableCollectionId === 'c' && v.name === name);
    couleurs[`stress-${etat}`] = connue?.id ?? `stress-${etat}`;
    if (!connue) doc.variables.push({ id: `stress-${etat}`, key: `cle-stress-${etat}`, name, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': alias(['Hover', 'True', 'Right', 'Impose'].includes(etat) ? 'theme-texte' : 'theme-fond') } });
  }
  if (numero === 12) doc.variables.push({ id: 'gris-apercu', key: 'cle-gris-apercu', name: 'grey/300', variableCollectionId: 'p', resolvedType: 'COLOR', scopes: [], valuesByMode: { 'p:Valeur': { r: 0.5, g: 0.5, b: 0.5, a: 1 } } });
  const taille = doc.variables.find((v) => v.variableCollectionId === 'l' && v.name === 'sizing/4')!.id;
  const forme = (id: string, parent: string, name: string, couleur = 'Default', props: Record<string, any> = {}) => creer(id, 'RECTANGLE', name, parent, { fills: [peinture(`stress-${couleur}`)], boundVariables: { width: alias(taille), height: alias(taille) }, ...props });
  const texte = (id: string, parent: string, name: string, couleur: string) => {
    const props: Record<string, any> = { ...copie(texteModele), componentPropertyReferences: {}, characters: name, fills: [peinture(`stress-${couleur}`)] };
    for (const segment of props.segments ?? []) { segment.end = name.length; segment.fills = copie(props.fills); }
    return creer(id, 'TEXT', name, parent, props);
  };
  const racine = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };
  for (const [id, name] of [['signe-a', 'Signe'], ['signe-b', 'SigneBis'], ['perle', '.Perle']]) {
    creer(id, 'COMPONENT', name, 'bibliotheque', { ...racine, key: `cle-${id}`, remote: false, componentPropertyDefinitions: id === 'perle' ? { 'Voir#9:0': { type: 'BOOLEAN', defaultValue: true } } : {} });
    forme(`${id}-fond`, id, 'Fond', 'Default', id === 'perle' ? { componentPropertyReferences: { visible: 'Voir#9:0' } } : {});
    regles(name, [], id === 'perle' ? ['Voir#9:0'] : []);
  }
  calqueDe(doc, 'signe-b-fond').type = 'ELLIPSE';
  ajouterUnJeu(doc, { id: 'puce', nom: '.Puce', variantes: ['Left', 'Right'].map((Position) => ({ id: `u-${Position}`, valeurs: { Position }, props: racine })) });
  for (const Position of ['Left', 'Right']) {
    forme(`u-${Position}-fond`, `u-${Position}`, 'Fond', Position);
    if (numero === 6) {
      const perle = instancier(doc, { id: `u-${Position}-perle`, parent: `u-${Position}`, maitre: 'perle', name: '.Perle', props: { isExposedInstance: true } });
      calqueDe(doc, `u-${Position}`).props.exposedInstances = [ref(perle.id)];
    }
  }
  regles('.Puce', [{ nom: 'Position', role: 'libre', valeurs: ['Left', 'Right'] }]);
  const axeTaille = numero === 4 ? 'Size' : 'Taille';
  const variantes = ['Small', 'Large'].flatMap((Taille) => ['False', 'True'].map((Selected) => ({ id: `c-${Taille}-${Selected}`, valeurs: { [axeTaille]: Taille, Selected } })));
  if (numero === 2) {
    variantes.pop();
    variantes.push({ id: 'c-double', valeurs: { [axeTaille]: 'Small', Selected: 'True' } });
  }
  const cellule = ajouterUnJeu(doc, { id: 'cellule', nom: '.Cellule', variantes: variantes.map((v) => ({ ...v, props: { ...racine, fills: [peinture(`stress-${v.id === 'c-double' ? 'Double' : v.valeurs.Selected}`)] } })) });
  cellule.props.componentPropertyDefinitions['Afficher#1:0'] = { type: 'BOOLEAN', defaultValue: true };
  if (numero === 17) cellule.props.componentPropertyDefinitions['Contenu#4:0'] = { type: 'SLOT', defaultValue: '' };
  if (numero === 18) cellule.props.componentPropertyDefinitions['Choix#4:0'] = { type: 'INSTANCE_SWAP', defaultValue: 'signe-a', preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-puce' }] };
  for (const v of variantes) {
    forme(`${v.id}-cadre`, v.id, 'Cadre', v.valeurs.Selected);
    const label = texte(`${v.id}-texte`, v.id, 'Texte', 'Default');
    label.props.componentPropertyReferences = { visible: 'Afficher#1:0' };
    const expose = numero === 6 || (numero === 7 && v.valeurs[axeTaille] === 'Small');
    const puce = instancier(doc, { id: `${v.id}-puce`, parent: v.id, maitre: 'u-Left', name: '.Puce', props: { isExposedInstance: expose } });
    if (expose) calqueDe(doc, v.id).props.exposedInstances = [ref(puce.id)];
    if (numero === 17) creer(`${v.id}-slot`, 'SLOT', 'Contenu', v.id);
    if (numero === 18) instancier(doc, { id: `${v.id}-choix`, parent: v.id, maitre: 'signe-a', name: 'Choix', props: { componentPropertyReferences: { mainComponent: 'Choix#4:0' } } });
    if (numero === 25) forme(`${v.id}-contour`, v.id, 'Contour', 'Default', { fills: [], strokes: [peinture('stress-Default')], strokeAlign: 'INSIDE', strokeWeight: mixte(), individualStrokeWeights: true, strokeTopWeight: 2, strokeRightWeight: 3, strokeBottomWeight: 2, strokeLeftWeight: 3 });
  }
  regles('.Cellule', [{ nom: axeTaille, role: 'taille', valeurs: ['Small', 'Large'] }, { nom: 'Selected', role: 'libre', valeurs: ['False', 'True'] }], ['Afficher#1:0']);
  ajouterUnJeu(doc, { id: 'pastille', nom: '.Pastille', variantes: ['Default', 'Hover'].map((etat) => ({ id: `p-${etat}`, valeurs: { 'État': etat }, props: racine })) });
  for (const etat of ['Default', 'Hover']) {
    const id = `p-${etat}`;
    forme(`${id}-cadre`, id, 'Cadre', etat);
    forme(`${id}-commun`, id, 'Commun', 'Default');
    texte(`${id}-titre`, id, numero === 10 && etat === 'Hover' ? 'Sous-titre' : 'Titre', numero === 10 ? 'Default' : etat);
    if (numero !== 10 && !(numero === 9 && etat === 'Hover')) texte(`${id}-sous-titre`, id, 'Sous-titre', etat);
    if (numero === 9 && etat === 'Hover') forme(`${id}-ajout`, id, 'Ajout', etat);
    if (numero === 11) for (const rang of [0, 1]) forme(`${id}-double-${rang}`, id, 'Doublon', etat);
    if (numero === 12 && etat === 'Hover') forme(`${id}-apercu`, id, 'Aperçu', etat, { fills: [peinture('gris-apercu')] });
    instancier(doc, { id: `${id}-glyphe`, parent: id, maitre: numero === 14 && etat === 'Hover' ? 'signe-b' : 'signe-a', name: 'Glyphe' });
  }
  regles('.Pastille', [{ nom: 'État', role: 'etat', valeurs: ['Default', 'Hover'] }]);
  if (numero === 21) calqueDe(doc, 'c-Small-False-cadre').props.relativeTransform = [[-1, 0, 16], [0, 1, 0]];
  if (numero === 22) Object.assign(calqueDe(doc, 'c-Small-False').props, { layoutMode: 'NONE', height: 44, layoutSizingVertical: 'FIXED', primaryAxisSizingMode: 'FIXED', counterAxisSizingMode: 'FIXED' });
  if (numero === 23) {
    const effects = [
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.3 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'NOISE', noiseType: 'MONOTONE', color: { r: 0, g: 0, b: 0, a: 1 }, noiseSize: 1, density: 0.5, visible: true, blendMode: 'NORMAL' },
      { type: 'LAYER_BLUR', radius: 8, visible: true, blurType: 'PROGRESSIVE', startRadius: 0, startOffset: { x: 0, y: 0 }, endOffset: { x: 1, y: 1 } },
    ] satisfies Effect[];
    doc.styles.push({ id: 'effets-stress', name: 'Effets inventés', type: 'EFFECT', props: { effects } });
    Object.assign(calqueDe(doc, 'c-Small-False').props, { effects: copie(effects), effectStyleId: 'effets-stress' });
  }
  if (numero === 24) {
    const depart = { segment: 0, position: 0 } satisfies TextPathStartData;
    const repetition = { type: 'REPEAT', repeatType: 'LINEAR', count: 3, unitType: 'PIXELS', offset: 20, axis: 'HORIZONTAL' } satisfies LinearRepeatModifier;
    creer('texte-chemin', 'TEXT_PATH', 'Texte sur tracé', 'c-Small-False', { ...copie(texteModele), vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 30 0' }], textPathStartData: depart });
    const groupe = creer('repetition', 'TRANSFORM_GROUP', 'Répétition', 'c-Small-False', { transformModifiers: [repetition] });
    forme('repetition-fond', groupe.id, 'Fond');
  }
  const cellules: string[] = [];
  const pastilles: string[] = [];
  for (const variant of ['v', 'v-bis']) {
    const cellule = instancier(doc, { id: `cellule-${variant}`, parent: variant, maitre: numero === 5 && variant === 'v-bis' ? 'c-Large-False' : 'c-Small-False', name: '.Cellule', props: { isExposedInstance: numero !== 7 || variant === 'v' } });
    cellules.push(cellule.id);
    const pastille = instancier(doc, { id: `pastille-${variant}`, parent: variant, maitre: numero === 12 && variant === 'v' ? 'p-Hover' : 'p-Default', name: '.Pastille' });
    pastilles.push(pastille.id);
    calqueDe(doc, variant).props.exposedInstances = cellule.props.isExposedInstance ? [ref(cellule.id)] : [];
    if (numero === 3) {
      const seconde = instancier(doc, { id: `cellule-${variant}-seconde`, parent: variant, maitre: 'c-Small-False', name: '.Cellule', props: { isExposedInstance: true } });
      cellules.push(seconde.id);
      calqueDe(doc, variant).props.exposedInstances.push(ref(seconde.id));
    }
  }
  const poser = (id: string, suffixe: string, champ: 'fills' | 'visible' | 'characters', valeur: unknown) => surcharger(doc, id, idDeCopie(id, suffixe), champ, valeur);
  if (numero === 5) poserUnePropriete(doc, cellules[1], 'Afficher#1:0', false);
  if (numero === 6) poser(cellules[0], idDeCopie('c-Small-False-puce', idDeCopie('u-Left-perle', 'perle-fond')), 'fills', [peinture('stress-Impose')]);
  if (numero === 8) for (const suffixe of ['cadre', 'commun']) poser(pastilles[0], `p-Default-${suffixe}`, 'fills', [peinture('stress-Impose')]);
  if (numero === 9) poser(pastilles[0], 'p-Default-cadre', 'fills', [peinture('stress-Impose')]);
  if (numero === 10) poser(pastilles[0], 'p-Default-titre', 'fills', [peinture('stress-Impose')]);
  if (numero === 11) poser(pastilles[0], 'p-Default-double-1', 'fills', [peinture('stress-Impose')]);
  if (numero === 12) poser(pastilles[0], 'p-Hover-apercu', 'fills', [peinture('stress-Impose')]);
  if (numero === 13) poser(pastilles[0], 'p-Default-cadre', 'fills', copie(calqueDe(doc, 'p-Default-cadre').props.fills));
  if (numero === 15) {
    poser(pastilles[0], 'p-Default-cadre', 'visible', false);
    poser(pastilles[0], 'p-Default-titre', 'characters', 'Texte saisi');
    echanger(doc, idDeCopie(pastilles[0], 'p-Default-glyphe'), 'signe-b');
  }
  if (numero === 16) {
    calqueDe(doc, pastilles[0]).props.fills = [peinture('theme-fond')];
    forcerUnMode(doc, pastilles[0], 't', 't:Dark');
    doc.collections.push({ id: 'sans-lien', key: 'cle-sans-lien', name: 'Sans liaison', modes: [{ modeId: 'sans-lien:base', name: 'Base' }, { modeId: 'sans-lien:autre', name: 'Autre' }], defaultModeId: 'sans-lien:base', variableIds: [] });
    forcerUnMode(doc, pastilles[1], 'sans-lien', 'sans-lien:autre');
  }
  if (numero === 17) instancier(doc, { id: 'cellule-slot-rempli', parent: idDeCopie(cellules[0], 'c-Small-False-slot'), maitre: 'u-Left', name: '.Puce' });
  if (numero === 18) {
    instancier(doc, { id: 'echange-non-expose', parent: 'v', maitre: 'signe-a', name: 'Choix' });
    echanger(doc, 'echange-non-expose', 'u-Left');
  }
  if (numero === 19) for (const dossier of ['a', 'b']) {
    creer(`dossier-${dossier}`, 'FRAME', `Dossier ${dossier}`, 'bibliotheque');
    const item = creer(`item-${dossier}`, 'COMPONENT', '.Item', `dossier-${dossier}`, { ...racine, key: `cle-item-${dossier}`, componentPropertyDefinitions: {} });
    instancier(doc, { id: `item-${dossier}-pose`, parent: 'v', maitre: item.id, name: '.Item' });
  }
  if (numero === 20) {
    creer('button', 'COMPONENT', 'Button', 'bibliotheque', { ...racine, key: 'cle-button', componentPropertyDefinitions: { 'Afficher#button:0': { type: 'BOOLEAN', defaultValue: true } } });
    regles('Button', [], ['Afficher#button:0']);
    instancier(doc, { id: 'button-pose', parent: 'v', maitre: 'button', name: 'Button', props: { isExposedInstance: true } });
    calqueDe(doc, 'v').props.exposedInstances.push(ref('button-pose'));
  }
  if (numero === 21) calqueDe(doc, cellules[0]).props.scaleFactor = 2;
  resoudreLesModes(doc);
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  doc.oracle = dresserCarte(doc, doc.oracle.attendus, doc.oracle.infos);
  return { document: doc, cellules, pastilles };
}
