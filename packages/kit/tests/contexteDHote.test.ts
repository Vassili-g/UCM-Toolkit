/**
 * P41, lot 2.2 : une pièce interne analysée seule (`.enveloppePastille`) n'a pas de propriétaire de tokens. Sans contexte d'hôte établi,
 * les branches de couleur se taisent (C49 et C50 mesurés, C66 couleur, C87 sur une sous-pièce, C88, C92) ; les contrôles qui ne lisent
 * pas ce propriétaire restent actifs. Avec un hôte `Pastille`, la même pièce garde ses constats. Chaque test pose le même relevé sous
 * le nom de l'hôte comme témoin : un contrôle qui se tait sans témoin ne prouve rien.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDesPieces, constatsDesCouleursDInstance, controlerLAccessibilite, controlerLaTypographie,
  contexteEtabli, couleursDeLaPieceSansHote, proprietaireDesTokens,
  type CatalogueDeReference, type CouleurDePieceJugee, type ContexteDHote, type LayerLu, type LiaisonLue, type PeintureLue,
  type PeintureDInstance, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const solide = (champ: 'fills' | 'strokes', v: number): PeintureLue =>
  ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(v) });
const dims = (largeur: number, hauteur: number) => ({ x: 0, y: 0, largeur, hauteur });
const lien = (champ: string, nom: string, porteur: string, plus: Partial<LiaisonLue> = {}): LiaisonLue =>
  ({ champ, indice: 0, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false }, ...plus });

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: ['icon/color/icon', 'pastille/color/primary/default/foreground'].map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente' as const })),
};

const contexte = (statut: 'unique' | 'choisi' = 'unique'): ContexteDHote => ({
  statut, hote: { id: 'pastille', nom: 'Pastille' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
});
const sansHote = (statut: 'aucun' | 'incomplet'): ContexteDHote => ({
  statut, occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 0, ...(statut === 'incomplet' ? { raison: 'borne' as const } : {}) },
});

const racine = (id: string, largeur: number, hauteur: number): LayerLu =>
  ({ id, nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(largeur, hauteur), peintures: [solide('fills', 1)], liaisons: [], valeursEnDur: [] });
const texte = (id: string, nom: string, fontSize: number, couleur: number, liaisons: LiaisonLue[] = []): LayerLu => ({
  id, nom, type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize, fontWeight: 400, peintures: [solide('fills', couleur)], liaisons }] },
});

/** La pièce : une variante Default aux couleurs mesurables, une variante Focus de 20 × 20 px sans anneau et un texte de 10 px. */
function piece(nom: string): ReleveDeComposant {
  const defaut: VariantLu = {
    id: 'vd', nom: 'State=Default', valeurs: { State: 'Default' }, modesEffectifs: {},
    layers: [
      racine('r', 40, 24),
      texte('t1', 'Label', 14, 0.6),
      texte('t2', 'Aide', 14, 0.6, [lien('fills', 'pastille/color/primary/default/foreground', 't2', { illisible: true })]),
      { id: 'bordure', nom: 'Bordure', type: 'RECTANGLE', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 24), peintures: [solide('strokes', 0.95)], strokeWeight: 1, liaisons: [], valeursEnDur: [] },
      {
        id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [solide('fills', 0.95)], valeursEnDur: [],
        liaisons: [lien('fills', 'icon/color/icon', 'icone')], instanceDe: { cle: 'lib', nom: 'Icon', distante: true, pilotee: null },
      },
      { id: 'glyphe', nom: 'icon', type: 'VECTOR', parent: 'r', visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [solide('fills', 0)], liaisons: [], valeursEnDur: [] },
    ],
  };
  const focus: VariantLu = {
    id: 'vf', nom: 'State=Focus', valeurs: { State: 'Focus' }, modesEffectifs: {},
    layers: [racine('rf', 20, 20), { ...texte('tf', 'Petit', 10, 0), parent: 'rf' }],
  };
  return {
    version: 1, jeu: { cle: `cle-${nom}`, id: `id-${nom}`, nom },
    proprietes: [{ nom: 'State', type: 'VARIANT', valeurs: ['Default', 'Focus'], defaut: 'Default' }],
    variants: [defaut, focus], lecture: { layersLus: 8, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const accessibilite = (nom: string, hote?: ContexteDHote) => controlerLAccessibilite(piece(nom), catalogue, { niveau: 'AA', ...(hote ? { hote } : {}) });
const typographie = (nom: string, hote?: ContexteDHote) => controlerLaTypographie(piece(nom), catalogue, hote);
const ids = (constats: readonly { id: string }[]): string[] => constats.map(({ id }) => id);

test('C49 : une pièce seule ne mesure aucun texte ni aucune icône, même liés à une variable illisible ; le texte de 10 px reste signalé', () => {
  const temoin = accessibilite('Pastille').filter(({ code }) => code === 'C49');
  assert.ok(temoin.some(({ faits }) => faits.usage === 'texte'), 'le témoin mesure un texte');
  assert.ok(temoin.some(({ faits }) => faits.usage === 'icone'), 'le témoin mesure une icône');
  const seul = accessibilite('.enveloppePastille').filter(({ code }) => code === 'C49');
  assert.deepEqual(ids(seul), ['C49:taille:Petit:10']);
});

test('C50 : une pièce seule ne mesure aucun contour, mais garde sans-anneau d’une variante Focus', () => {
  assert.ok(accessibilite('Pastille').some(({ code, faits }) => code === 'C50' && faits.usage === 'stroke'), 'le témoin mesure le contour');
  const seul = accessibilite('.enveloppePastille').filter(({ code }) => code === 'C50');
  assert.deepEqual(ids(seul), ['C50:sans-anneau']);
});

test('C52 : une pièce Focus de 20 × 20 px garde C52 sans contexte', () => {
  assert.ok(ids(accessibilite('.enveloppePastille')).includes('C52:20x20:24'));
});

test('C49 et C50 : avec un hôte établi, la pièce se mesure comme sous le nom de l’hôte', () => {
  const temoin = ids(accessibilite('Pastille'));
  assert.deepEqual(ids(accessibilite('.enveloppePastille', contexte())), temoin);
  assert.deepEqual(ids(accessibilite('.enveloppePastille', contexte('choisi'))), temoin);
});

test('C49 et C50 : sans hôte (aucun) ou avec une recherche incomplète, la pièce ne se mesure pas', () => {
  const seul = ids(accessibilite('.enveloppePastille'));
  assert.deepEqual(ids(accessibilite('.enveloppePastille', sansHote('aucun'))), seul);
  assert.deepEqual(ids(accessibilite('.enveloppePastille', sansHote('incomplet'))), seul);
});

test('C66 : une icône liée à icon/color/icon dans une pièce seule ne reçoit aucun C66 de couleur ; pas-une-instance reste', () => {
  const motifs = (constats: ReturnType<typeof typographie>) => constats.filter(({ code }) => code === 'C66').map(({ faits }) => `${String(faits.calque)}:${String(faits.motif)}`).sort();
  assert.deepEqual(motifs(typographie('Pastille')), ['Icon:couleur-hors-premier-plan', 'icon:couleur-sans-variable', 'icon:pas-une-instance']);
  assert.deepEqual(motifs(typographie('.enveloppePastille')), ['icon:pas-une-instance']);
  assert.deepEqual(motifs(typographie('.enveloppePastille', contexte())), ['Icon:couleur-hors-premier-plan', 'icon:couleur-sans-variable', 'icon:pas-une-instance']);
  assert.deepEqual(motifs(typographie('.enveloppePastille', sansHote('incomplet'))), ['icon:pas-une-instance']);
});

test('C67 : l’icône qu’aucune propriété ne pilote reste signalée sans contexte', () => {
  const c67 = typographie('.enveloppePastille').filter(({ code }) => code === 'C67');
  assert.ok(c67.length > 0 && c67.every(({ faits }) => faits.cause === 'icone-non-pilotee'));
});

function releveDInstances(nom: string): ReleveDeComposant {
  const poser = (id: string, plus: Partial<PeintureDInstance>): LayerLu => ({
    id, nom: `Signe ${id}`, type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [], liaisons: [], valeursEnDur: [],
    sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null },
    peinturesDInstance: [{
      calque: { id: `${id};trace`, nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
      posee: { peinture: solide('fills', 0.5), liaison: lien('fills', 'icon/color/icon', id) }, attendue: { peinture: solide('fills', 0.5), liaison: lien('fills', 'icon/color/icon', id) },
      ...plus,
    }],
  });
  return {
    version: 1, jeu: { cle: nom, id: nom, nom }, proprietes: [],
    variants: [{ id: 'v', nom: 'Size=Large', valeurs: {}, modesEffectifs: {}, layers: [
      poser('c92', { inchangee: true }),
      poser('c88', { posee: { peinture: solide('fills', 0.2), liaison: null } }),
    ] }],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

test('C92 : l’icône d’une pièce seule qui garde la couleur de son maître ne reçoit aucun C92 sans contexte', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('Pastille'), 'components').filter(({ code }) => code === 'C92').map(({ layers }) => layers), [['c92']]);
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('.enveloppePastille'), 'components'), []);
});

test('C88 : la peinture changée d’une instance d’une pièce seule ne reçoit aucun C88 sans contexte', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('Pastille'), 'components').filter(({ code }) => code === 'C88').map(({ layers }) => layers), [['c88']]);
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('.enveloppePastille'), 'components').filter(({ code }) => code === 'C88'), []);
});

test('C88 et C92 : avec un hôte établi, la pièce juge ses instances contre les tokens de l’hôte et nomme l’hôte', () => {
  const avec = constatsDesCouleursDInstance(releveDInstances('.enveloppePastille'), 'components', contexte());
  assert.deepEqual(avec.map(({ code }) => code).sort(), ['C88', 'C92']);
  assert.ok(avec.every(({ faits }) => faits.hote === 'Pastille'));
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('.enveloppePastille'), 'components', sansHote('aucun')), []);
  assert.deepEqual(constatsDesCouleursDInstance(releveDInstances('.enveloppePastille'), 'components', sansHote('incomplet')), []);
});

function releveDeSousPiece(nom: string): { releve: ReleveDeComposant; couleur: CouleurDePieceJugee } {
  return {
    releve: {
      version: 1, jeu: { cle: nom, id: nom, nom }, proprietes: [], variants: [], espaceDeCouleur: 'srgb',
      lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
      wrappers: [{ id: 'segment', cle: 'segment', nom: '.Segment', proprietes: [], variants: [{
        id: 'sv', nom: '.Segment', valeurs: {}, modesEffectifs: {}, liaisons: [], layers: [{
          id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(24, 24), peintures: [], valeursEnDur: [],
          liaisons: [{ champ: 'fills', indice: 0, porteur: 'fond', variable: { id: 'g', cle: 'g', nom: 'gris/300', collection: 'primitives', distante: false } }],
        }],
      }] }],
    },
    couleur: { variant: 'sv', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict: 'anomalie' },
  };
}

test('C87 : une sous-pièce d’une pièce seule ne reçoit aucun C87 sans contexte, et en reçoit un avec un hôte établi', () => {
  const temoin = releveDeSousPiece('Pastille');
  assert.equal(constatsDesCouleursDesPieces(temoin.releve, [temoin.couleur], 'components').length, 1);
  const seul = releveDeSousPiece('.enveloppePastille');
  assert.deepEqual(constatsDesCouleursDesPieces(seul.releve, [seul.couleur], 'components'), []);
  assert.deepEqual(constatsDesCouleursDesPieces(seul.releve, [seul.couleur], 'components', sansHote('aucun')), []);
  assert.deepEqual(constatsDesCouleursDesPieces(seul.releve, [seul.couleur], 'components', sansHote('incomplet')), []);
  const avec = constatsDesCouleursDesPieces(seul.releve, [seul.couleur], 'components', contexte());
  assert.equal(avec.length, 1);
  assert.equal(avec[0].faits.hote, 'Pastille');
});

test('C87 (P41, lot 3.2) : les variantes de la pièce seule se cherchent dans `releve.variants`, avec un hôte établi seulement', () => {
  const variantes: VariantLu[] = [{
    id: 'sv', nom: 'Format=Long', valeurs: {}, modesEffectifs: {},
    layers: [{
      id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(24, 24), peintures: [], valeursEnDur: [],
      liaisons: [{ champ: 'fills', indice: 0, porteur: 'fond', variable: { id: 'g', cle: 'g', nom: 'gris/300', collection: 'primitives', distante: false } }],
    }],
  }];
  const seule = { ...piece('.enveloppePastille'), variants: variantes, wrappers: [] };
  const couleur: CouleurDePieceJugee = { variant: 'sv', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict: 'anomalie' };
  assert.deepEqual(constatsDesCouleursDesPieces(seule, [couleur], 'components'), []);
  const [constat] = constatsDesCouleursDesPieces(seule, [couleur], 'components', contexte());
  assert.deepEqual(constat.faits, { piece: '.enveloppePastille', hote: 'Pastille', variante: 'Format=Long', calque: 'Fond', champ: 'fills', indice: 0, token: 'primitives.gris.300', origine: 'sans-token' });
  assert.deepEqual(constatsDesCouleursDesPieces(seule, [couleur], 'components', sansHote('incomplet')), []);
  // Un composant qui n'est pas une pièce garde ses seules sous-pièces.
  assert.deepEqual(constatsDesCouleursDesPieces({ ...seule, jeu: { ...seule.jeu, nom: 'Pastille' } }, [couleur], 'components', contexte()), []);
});

test('le contexte d’hôte : établi pour un hôte unique ou choisi, jamais pour aucun hôte ni pour une recherche incomplète', () => {
  assert.equal(contexteEtabli(contexte('unique')), true);
  assert.equal(contexteEtabli(contexte('choisi')), true);
  assert.equal(contexteEtabli(sansHote('aucun')), false);
  assert.equal(contexteEtabli(sansHote('incomplet')), false);
  assert.equal(contexteEtabli(undefined), false);
  assert.equal(couleursDeLaPieceSansHote(piece('.enveloppePastille'), undefined), true);
  assert.equal(couleursDeLaPieceSansHote(piece('.enveloppePastille'), contexte()), false);
  assert.equal(couleursDeLaPieceSansHote(piece('Pastille'), undefined), false, 'un composant qui n’est pas une pièce n’est jamais concerné');
  assert.equal(proprietaireDesTokens(piece('.enveloppePastille'), contexte()), 'Pastille');
  assert.equal(proprietaireDesTokens(piece('.enveloppePastille'), undefined), '.enveloppePastille');
  assert.equal(proprietaireDesTokens(piece('Alert'), contexte()), 'Alert', 'le contexte ne renomme pas un composant qui n’est pas une pièce');
});
