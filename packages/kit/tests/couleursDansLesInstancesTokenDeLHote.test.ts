/**
 * P41, lot 2.4 : C92 propose le token de l'hôte du variant. Le rôle `icon` passe avant `foreground` ; un `foreground` unique ne se
 * propose que si le texte de la même occurrence n'emploie pas un autre token ; plusieurs candidats ou aucun donnent une question. Les
 * candidats viennent de `tokensDuComposant` et de `candidatsDeCouleur` (`corrections.ts`), jamais d'une seconde recherche.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDInstance,
  type CatalogueDeReference, type ContexteDHote, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant,
} from '../src/controles/index.js';

const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const lien = (nom: string, porteur: string, plus: Partial<LiaisonLue> = {}): LiaisonLue =>
  ({ champ: 'fills', indice: 0, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false }, ...plus });

const FOREGROUND = 'pastille/color/primary/default/foreground';
const ICONE = 'pastille/color/primary/default/icon';
const AUTRE = 'pastille/color/primary/default/border';

function catalogue(...noms: string[]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
    variables: ['icon/color/icon', ...noms].map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

const contexte = (): ContexteDHote => ({
  statut: 'unique', hote: { id: 'pastille', nom: 'Pastille' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
});

function texte(token: string | null): LayerLu {
  return {
    id: 'texte', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
    texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [gris], liaisons: token === null ? [] : [lien(token, 'texte')] }] },
  };
}

const emplacement = (plus: Partial<PeintureDInstance> = {}): PeintureDInstance => ({
  calque: { id: 'I10;12:1;12:2', nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: gris, liaison: lien('icon/color/icon', 'icone') }, attendue: { peinture: gris, liaison: lien('icon/color/icon', 'icone') },
  inchangee: true, ...plus,
});

const icone = (plus: Partial<PeintureDInstance> = {}): LayerLu => ({
  id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
  sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, peinturesDInstance: [emplacement(plus)],
});

/** La pièce `.enveloppePastille` : le variant `Palette=Primary, State=Default` de l'hôte, avec un texte facultatif. */
function piece(layers: LayerLu[], nom = '.enveloppePastille'): ReleveDeComposant {
  const valeurs = { Palette: 'Primary', State: 'Default' };
  return {
    version: 1, jeu: { cle: nom, id: nom, nom },
    proprietes: Object.entries(valeurs).map(([propriete, valeur]) => ({ nom: propriete, type: 'VARIANT' as const, valeurs: [valeur], defaut: valeur })),
    variants: [{ id: 'v0', nom: 'Palette=Primary, State=Default', valeurs, modesEffectifs: {}, layers }],
    lecture: { layersLus: layers.length, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const proposer = (releve: ReleveDeComposant, c: CatalogueDeReference, hote: ContexteDHote | null = contexte()) =>
  constatsDesCouleursDInstance(releve, 'components', hote ?? undefined, c);

test('C92 : une icône posée dans la pièce reçoit la correction vers le foreground de l’hôte quand le texte l’emploie aussi', () => {
  const [constat, ...autres] = proposer(piece([icone(), texte(FOREGROUND)]), catalogue(FOREGROUND));
  assert.equal(autres.length, 0);
  assert.equal(constat.code, 'C92');
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.correction, {
    id: constat.id, sorte: 'liaison',
    cible: { layer: 'I10;12:1;12:2', champ: 'fills', indice: 0, variable: 'icon/color/icon' },
    avant: 'icon/color/icon', apres: { cle: FOREGROUND, nom: FOREGROUND },
    aRelire: { axes: { Palette: 'Primary', State: 'Default' }, regle: constat.correction?.aRelire.regle, avant: 'icon/color/icon' },
  });
});

test('C92 : le token du rôle icon passe avant le foreground, même quand le texte emploie un autre token', () => {
  const [constat] = proposer(piece([icone(), texte(AUTRE)]), catalogue(FOREGROUND, ICONE, AUTRE));
  assert.equal(constat.question, undefined);
  assert.equal(constat.correction?.apres.nom, ICONE);
});

test('C92 : sans texte, un foreground unique donne la correction', () => {
  const [constat] = proposer(piece([icone()]), catalogue(FOREGROUND));
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
  assert.equal(constat.question, undefined);
});

test('C92 : un texte lié à un autre token de l’hôte transforme la correction en question', () => {
  const [constat] = proposer(piece([icone(), texte(AUTRE)]), catalogue(FOREGROUND, AUTRE));
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question, { id: constat.id, candidats: [{ cle: FOREGROUND, nom: FOREGROUND }] });
});

test('C92 : un texte sans liaison ne prouve pas que l’icône suit le texte : question', () => {
  const [constat] = proposer(piece([icone(), texte(null)]), catalogue(FOREGROUND));
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question?.candidats.length, 1);
});

test('C92 : deux candidats du même rôle donnent une question qui les liste', () => {
  const deux = catalogue(ICONE);
  deux.variables.push({ cle: 'autre-cle', nom: ICONE, collection: 'components', type: 'COLOR', etat: 'presente' });
  const [ambigu] = proposer(piece([icone()]), deux);
  assert.equal(ambigu.correction, undefined);
  assert.deepEqual(ambigu.question?.candidats.map(({ cle }) => cle), [ICONE, 'autre-cle']);
});

test('C92 : aucun token d’icône ni de foreground pour ce variant donne une question sans candidat', () => {
  const [constat] = proposer(piece([icone()]), catalogue(AUTRE, 'pastille/color/secondary/default/foreground'));
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question, { id: constat.id, candidats: [] });
});

test('C92 : sans contexte d’hôte sur la pièce seule, aucun C92, avec ou sans catalogue', () => {
  const c = catalogue(FOREGROUND);
  assert.deepEqual(proposer(piece([icone(), texte(FOREGROUND)]), c, null), []);
  assert.deepEqual(proposer(piece([icone()]), c, { ...contexte(), statut: 'incomplet', hote: undefined }), []);
});

test('C92 : une icône déjà liée au token de l’hôte ne rend rien', () => {
  const liee = icone({ posee: { peinture: gris, liaison: lien(FOREGROUND, 'icone') } });
  assert.deepEqual(proposer(piece([liee, texte(FOREGROUND)]), catalogue(FOREGROUND)), []);
});

test('C92 : une icône à la peinture en dur dans son maître reçoit la correction, sans token avant', () => {
  const enDur = icone({ posee: { peinture: gris, liaison: null }, attendue: { peinture: gris, liaison: null } });
  const [constat] = proposer(piece([enDur]), catalogue(FOREGROUND));
  assert.equal(constat.faits.origine, 'en-dur');
  assert.deepEqual(constat.correction?.cible, { layer: 'I10;12:1;12:2', champ: 'fills', indice: 0 });
  assert.equal(constat.correction?.avant, null);
  assert.equal(constat.correction?.aRelire.avant, null);
});

test('C92 : sans catalogue, le constat reste sans correction ni question', () => {
  const [constat] = constatsDesCouleursDInstance(piece([icone()]), 'components', contexte());
  assert.equal(constat.code, 'C92');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
});

test('C92 : l’hôte posé directement porte ses propres tokens, sans contexte', () => {
  const [constat] = proposer(piece([icone(), texte(FOREGROUND)], 'Pastille'), catalogue(FOREGROUND), null);
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
});

test('C88 ne reçoit ni correction ni question', () => {
  const changee = icone({ inchangee: undefined, posee: { peinture: gris, liaison: null } });
  const [constat] = proposer(piece([changee]), catalogue(FOREGROUND));
  assert.equal(constat.code, 'C88');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
});

/**
 * P41, lot 3.6 : le texte qui compte pour un `foreground` est celui de la même occurrence que l'icône. Une icône dans une pièce posée a
 * pour occurrence les calques lus sous cette instance (`dansInstances`) ; une icône posée dans le variant a pour occurrence les calques
 * du variant. Un texte d'une autre occurrence, lié à un autre token, ne change pas la proposition.
 */
const trace = (plus: Partial<PeintureDInstance> = {}): PeintureDInstance => emplacement({ calque: { id: 'I10:5;12:1;12:2', nom: 'Vector', type: 'VECTOR' }, ...plus });

/** Une pièce posée dans le variant : son instance porte les tracés d'icône que le maître de la pièce garde. */
const instanceDePiece = (id: string, emplacements: PeintureDInstance[] = [trace()]): LayerLu => ({
  id, nom: `Pose ${id}`, type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 24 }, peintures: [], liaisons: [], valeursEnDur: [],
  sorte: 'piece-interne', instanceDe: { cle: 'enveloppe', nom: '.enveloppePastille', distante: false, pilotee: null }, peinturesDInstance: emplacements,
});

const texteSous = (id: string, parent: string, token: string | null): LayerLu => ({ ...texte(token), id, parent });

function pieceAvecOccurrences(layers: LayerLu[], dansInstances: LayerLu[]): ReleveDeComposant {
  const releve = piece(layers, 'Pastille');
  releve.variants[0].dansInstances = dansInstances;
  return releve;
}

test('C92 : un tracé d’icône sous une pièce posée reçoit C92 et sa correction vers le foreground de l’hôte', () => {
  const [constat, ...autres] = proposer(pieceAvecOccurrences([instanceDePiece('p1')], [texteSous('t1', 'p1', FOREGROUND)]), catalogue(FOREGROUND), null);
  assert.equal(autres.length, 0);
  assert.equal(constat.code, 'C92');
  assert.deepEqual(constat.layers, ['p1']);
  assert.equal(constat.faits.sousInstance, 1, 'le constat dit que le layer est l’instance de la pièce, non l’icône');
  assert.equal(proposer(piece([icone()], 'Pastille'), catalogue(FOREGROUND), null)[0].faits.sousInstance, undefined);
  assert.equal(constat.correction?.cible.layer, 'I10:5;12:1;12:2');
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
});

test('C92 : un tracé inchangé sous une pièce posée qui n’est pas un tracé ne reçoit rien', () => {
  const texteInchange = trace({ calque: { id: 'I10:5;12:3', nom: 'Label', type: 'TEXT' } });
  assert.deepEqual(proposer(piece([instanceDePiece('p1', [texteInchange])], 'Pastille'), catalogue(FOREGROUND), null), []);
});

test('C92 : un texte d’aide hors de l’occurrence, lié à un autre token, ne bloque pas la correction', () => {
  const layers = [instanceDePiece('p1'), instanceDePiece('p2', [])];
  const dans = [texteSous('t1', 'p1', FOREGROUND), texteSous('aide', 'p2', AUTRE)];
  const [constat] = proposer(pieceAvecOccurrences([...layers, texte(AUTRE)], dans), catalogue(FOREGROUND, AUTRE), null);
  assert.equal(constat.question, undefined);
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
});

test('C92 : un texte de l’occurrence lié à un autre token donne une question, même nichée sous un cadre', () => {
  const cadre: LayerLu = { id: 'cadre', nom: 'Cadre', type: 'FRAME', parent: 'p1', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [] };
  const dans = [cadre, texteSous('t1', 'cadre', AUTRE)];
  const [constat] = proposer(pieceAvecOccurrences([instanceDePiece('p1')], dans), catalogue(FOREGROUND, AUTRE), null);
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question, { id: constat.id, candidats: [{ cle: FOREGROUND, nom: FOREGROUND }] });
});

test('C92 : pour une icône posée dans le variant, un texte lu sous une pièce n’est pas de son occurrence', () => {
  const dans = [texteSous('t1', 'p1', AUTRE)];
  const [constat] = proposer(pieceAvecOccurrences([icone(), instanceDePiece('p1', [])], dans), catalogue(FOREGROUND, AUTRE), null);
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
});

test('C92 : une pièce posée sans calque lu sous elle n’a pas de texte, la correction se propose', () => {
  const [constat] = proposer(piece([instanceDePiece('p1')], 'Pastille'), catalogue(FOREGROUND), null);
  assert.equal(constat.correction?.apres.nom, FOREGROUND);
});

test('C92 : la correction d’un tracé sous une pièce garde le chemin Figma complet, et le token d’icône passe avant', () => {
  const [constat] = proposer(pieceAvecOccurrences([instanceDePiece('p1')], [texteSous('t1', 'p1', AUTRE)]), catalogue(FOREGROUND, ICONE, AUTRE), null);
  assert.equal(constat.correction?.apres.nom, ICONE);
  assert.equal(constat.correction?.cible.layer, 'I10:5;12:1;12:2');
});

test('C92 : un tracé inchangé sous une dépendance qui n’est pas une icône ne reçoit rien, elle garde ses couleurs', () => {
  const badge: LayerLu = { ...instanceDePiece('p1'), sorte: 'dependance', instanceDe: { cle: 'badge', nom: 'Badge', distante: false, pilotee: null } };
  assert.deepEqual(proposer(piece([badge], 'Pastille'), catalogue(FOREGROUND), null), []);
});
