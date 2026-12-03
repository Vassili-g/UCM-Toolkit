/** Familles à pièces du banc, ajoutées au générateur commun sans changer les tirages d'Architect. */
import { mulberry32, entier } from '../../../kit/tests/stress/commun/prng';
import { ajouterUnJeu, calqueDe, forcerUnMode, idDeCopie, instancier, poserUnCalque, poserUnePropriete, surcharger } from './capacites';
import { generer } from './generateur';
import { actualiserInventaires, actualiserLesCouleurs, alias, copie, dresserCarte, resoudreLesModes } from './modele';
import { ecrireReglesDuBanc } from './regles';
import type { DocumentGenere, Spec } from './types';
import { variantsDeLHote } from './verite';

export const FAMILLES_DE_PIECES = ['exposition', 'etats', 'echanges', 'slot', 'modes-forces', 'homonymes', 'selection-absente', 'selection-double', 'imbrication'] as const;
export type FamilleDePieces = typeof FAMILLES_DE_PIECES[number];

interface Options {
  famille?: FamilleDePieces;
  profondeur?: number;
  /** La pièce porte 90 variantes (3 tailles, 5 états, 6 tons) au lieu de 4 : la borne d'un jeu réel (`.Segment`). Absent, le document reste celui des graines existantes. */
  grandJeu?: boolean;
}

const TAILLES_DU_GRAND_JEU = ['Small', 'Medium', 'Large'];
const ETATS_DU_GRAND_JEU = ['Default', 'Hover', 'Pressed', 'Focus', 'Selected'];
const TONS_DU_GRAND_JEU = ['Neutral', 'Info', 'Warn', 'Alert', 'Ok', 'Brand'];

/** Une base sans pièce reste identique. Une base à pièces reçoit une famille à graine, encore attendue en 15.0 par le banc. */
export function genererComposantAPieces(graine: number, spec: Spec, options: Options = {}): DocumentGenere {
  if (!spec.anatomie.includes('piece-interne')) return generer(graine, spec);
  const profondeur = options.profondeur ?? 12;
  if (!Number.isInteger(profondeur) || profondeur < 3 || profondeur > 12) throw new Error('La profondeur dépliée doit être comprise entre 3 et 12.');
  const tirer = mulberry32(graine);
  const famille = options.famille ?? FAMILLES_DE_PIECES[entier(tirer, 0, FAMILLES_DE_PIECES.length - 1)];
  const doc = generer(graine, { ...spec, anatomie: spec.anatomie.filter((a) => a !== 'piece-interne') });
  doc.spec.anatomie = copie(spec.anatomie);
  doc.spec.pieces = { famille, profondeur };
  let numero = doc.noeuds.length;
  const creer = (id: string, type: string, nom: string, parent: string, props?: Record<string, any>) => poserUnCalque(doc, parent, { id, type, name: nom, props });
  const regles = (nom: string, axes: Spec['axes'] = [], booleens: string[] = []) => ecrireReglesDuBanc(creer, () => numero++, nom, 'bibliotheque', axes, booleens);
  const peinture = (id: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(id) } });
  const couleur = (etat: string) => {
    const name = `${doc.spec.nom}/Color/Primary/Filled/${etat}/background`;
    // Deux variables dont les noms ne diffèrent que par la casse donnent le même token : l'export refuse ce dessin (collision), le banc ne le tire pas.
    const connue = doc.variables.find((v) => v.variableCollectionId === 'c' && v.name.toLowerCase() === name.toLowerCase());
    if (connue) return connue.id;
    const id = `piece-fond-${etat}`;
    doc.variables.push({ id, key: `cle-${id}`, name, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': alias('theme-fond') } });
    return id;
  };
  for (const id of ['signe-a', 'signe-b']) {
    poserUnCalque(doc, 'bibliotheque', { id, type: 'COMPONENT', name: id === 'signe-a' ? 'Signe' : 'SigneBis', props: { key: `cle-${id}`, remote: false, componentPropertyDefinitions: {} } });
    poserUnCalque(doc, id, { id: `${id}-trait`, type: 'VECTOR', name: 'Trait' });
    regles(id === 'signe-a' ? 'Signe' : 'SigneBis');
  }
  const variantes: { id: string; valeurs: Record<string, string> }[] = options.grandJeu
    ? TAILLES_DU_GRAND_JEU.flatMap((Size) => ETATS_DU_GRAND_JEU.flatMap((State) => TONS_DU_GRAND_JEU.map((Tone) => ({ id: `cellule-${Size}-${State}-${Tone}`, valeurs: { Size, State, Tone } }))))
    : ['Small', 'Large'].flatMap((Size) => ['Default', 'Hover'].map((State) => ({ id: `cellule-${Size}-${State}`, valeurs: { Size, State } })));
  if (famille === 'selection-absente') variantes.pop();
  if (famille === 'selection-double') variantes.push({ id: 'cellule-double', valeurs: { ...variantes[variantes.length - 1].valeurs } });
  doc.variables.push(
    { id: 'piece-contour', key: 'cle-piece-contour', name: `${doc.spec.nom}/Color/Primary/Filled/Default/border`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['STROKE_COLOR'], valuesByMode: { 'c:Valeur': alias('theme-fond') } },
    { id: 'piece-epaisseur', key: 'cle-piece-epaisseur', name: `${doc.spec.nom}/Size/stroke-width`, variableCollectionId: 'c', resolvedType: 'FLOAT', scopes: ['STROKE_FLOAT'], valuesByMode: { 'c:Valeur': 1 } },
  );
  const cellule = ajouterUnJeu(doc, {
    id: 'piece-cellule', nom: '.Cellule', variantes: variantes.map((v, rang) => ({ ...v, props: {
      layoutMode: 'HORIZONTAL', itemSpacing: 8, fills: [peinture(couleur(v.valeurs.State))],
      strokes: [peinture('piece-contour')], strokeAlign: 'INSIDE', strokeWeight: 1,
      strokesIncludedInLayout: rang % 2 === 0, boundVariables: { strokeWeight: alias('piece-epaisseur') },
    } })),
  });
  Object.assign(cellule.props.componentPropertyDefinitions, {
    'Afficher#71:0': { type: 'BOOLEAN', defaultValue: true },
    'Texte#72:0': { type: 'TEXT', defaultValue: 'Texte inventé' },
    'Glyphe#73:0': { type: 'INSTANCE_SWAP', defaultValue: 'signe-a', preferredValues: [{ type: 'COMPONENT', key: 'cle-signe-a' }, { type: 'COMPONENT', key: 'cle-signe-b' }] },
  });
  regles('.Cellule', options.grandJeu
    ? [{ nom: 'Size', role: 'taille', valeurs: TAILLES_DU_GRAND_JEU }, { nom: 'State', role: 'etat', valeurs: ETATS_DU_GRAND_JEU }, { nom: 'Tone', role: 'libre', valeurs: TONS_DU_GRAND_JEU }]
    : [{ nom: 'Size', role: 'taille', valeurs: ['Small', 'Large'] }, { nom: 'State', role: 'etat', valeurs: ['Default', 'Hover'] }], ['Afficher#71:0']);
  let maitreImbrique: string | undefined;
  if (famille === 'imbrication' || famille === 'slot') {
    const nombre = famille === 'imbrication' ? profondeur - 3 : 1;
    for (let niveau = nombre; niveau >= 1; niveau--) {
      const id = `piece-niveau-${niveau}`;
      poserUnCalque(doc, 'bibliotheque', { id, type: 'COMPONENT', name: `.Puce${niveau}`, props: { key: `cle-${id}`, componentPropertyDefinitions: {}, layoutMode: 'HORIZONTAL' } });
      if (maitreImbrique) instancier(doc, { id: `${id}-enfant`, parent: id, maitre: maitreImbrique, name: '.Puce' });
      else poserUnCalque(doc, id, { id: `${id}-fond`, type: 'RECTANGLE', name: 'Fond', props: { fills: [peinture(couleur('Hover'))] } });
      maitreImbrique = id;
    }
  }
  for (const variante of variantes) {
    for (const rang of [0, ...(famille === 'homonymes' ? [1] : [])]) {
      poserUnCalque(doc, variante.id, {
        id: `${variante.id}-texte-${rang}`, type: 'TEXT', name: 'Texte',
        props: { characters: 'Texte inventé', fills: [peinture(couleur(variante.valeurs.State))], componentPropertyReferences: { visible: 'Afficher#71:0', characters: 'Texte#72:0' } },
      });
    }
    instancier(doc, { id: `${variante.id}-glyphe`, parent: variante.id, maitre: 'signe-a', name: 'Glyphe', props: { componentPropertyReferences: { mainComponent: 'Glyphe#73:0' } } });
    if (famille === 'slot') poserUnCalque(doc, variante.id, { id: `${variante.id}-slot`, type: 'SLOT', name: 'Contenu' });
    if (famille === 'imbrication' && maitreImbrique) instancier(doc, { id: `${variante.id}-piece`, parent: variante.id, maitre: maitreImbrique, name: '.Puce' });
  }
  for (const variant of variantsDeLHote(doc)) {
    const id = `piece-pose-${variant}`;
    const instance = instancier(doc, { id, parent: variant, maitre: variantes[0].id, name: '.Cellule', props: { isExposedInstance: famille === 'exposition' } });
    if (famille === 'exposition') {
      instancier(doc, { id: `${id}-seconde`, parent: variant, maitre: variantes[0].id, name: '.Cellule', props: { isExposedInstance: true } });
    }
    if (famille === 'echanges') poserUnePropriete(doc, id, 'Glyphe#73:0', 'signe-b');
    if (famille === 'slot' && maitreImbrique) instancier(doc, { id: `${id}-contenu`, parent: idDeCopie(id, `${variantes[0].id}-slot`), maitre: maitreImbrique, name: '.Puce' });
    if (famille === 'modes-forces') {
      instance.props.fills = [peinture('theme-fond')];
      forcerUnMode(doc, id, 't', 't:Dark');
    }
    if (famille === 'homonymes') surcharger(doc, id, idDeCopie(id, `${variantes[0].id}-texte-1`), 'fills', []);
  }
  resoudreLesModes(doc);
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  doc.oracle = dresserCarte(doc, doc.oracle.attendus, doc.oracle.infos);
  return doc;
}
