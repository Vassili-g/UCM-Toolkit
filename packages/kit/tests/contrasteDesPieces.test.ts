/**
 * P41, lot 3.4 : le contraste de toutes les variantes d'une pièce interne. Une vue reconstruite par variante porte les couleurs
 * réelles et les repeints prouvés de chaque occurrence ; C49 et C50 mesurent d'abord les fonds internes, puis les couches de l'hôte
 * sous l'occurrence. Une couleur ou un fond que rien ne prouve laisse la mesure indéterminée, avec une couverture par variante et par
 * cause. Les composants sont inventés : un hôte `Groupe` et sa pièce `.Segment`, un hôte `Pastille` et sa pièce `.enveloppePastille`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLAccessibilite, controlerLeContrasteDeLaPiece, controlerLeContrasteDeLaPieceParEtapes, BORNE_DE_COMBINAISONS,
  type CatalogueDeReference, type ContexteDHote, type CouleurDePieceJugee, type CouleursDeLaPiece, type LayerLu, type LiaisonLue,
  type OccurrenceDeContraste, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const solide = (champ: 'fills' | 'strokes', v: number, indice = 0): PeintureLue =>
  ({ champ, indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(v) });
const dims = (largeur = 120, hauteur = 40) => ({ x: 0, y: 0, largeur, hauteur });
const lien = (champ: string, nom: string, porteur: string, indice = 0): LiaisonLue =>
  ({ champ, indice, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } });

const MODE = { id: 'm', nom: 'Light' };
const variable = (nom: string, v: number) => ({ cle: nom, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { m: { valeur: gris(v) } } });
const catalogue = (variables: Array<[string, number]>, modes = [MODE]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes, etat: 'lue' }],
  variables: variables.map(([nom, v]) => variable(nom, v)),
});
const CATALOGUE = catalogue([
  ['groupe/color/fond', 1], ['groupe/color/sombre', 0.1],
  ['groupe/color/default/foreground', 0.445], ['groupe/color/hover/foreground', 0.56], ['groupe/color/clair/foreground', 0.44],
  ['groupe/color/trace', 0.7],
]);
/** Le catalogue d'un thème qui offre une page et une carte : un repli que la pièce n'emprunte pas. */
const AVEC_REPLI: CatalogueDeReference = {
  ...CATALOGUE,
  collections: [...CATALOGUE.collections, { cle: 'theme', nom: 'theme', role: 'theme', modes: [{ id: 'light', nom: 'Light' }], etat: 'lue' }],
  fondsDElevation: { light: { page: { r: 1, g: 1, b: 1, a: 1 }, carte: { r: 1, g: 1, b: 1, a: 1 } } },
};

const hote = (statut: 'unique' | 'choisi' = 'unique'): ContexteDHote => ({
  statut, hote: { id: 'jeu-groupe', nom: 'Groupe' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
});

/** Le calque racine d'une variante : opaque (fond lié) ou transparent. */
const racine = (id: string, fond: string | null): LayerLu => ({
  id, nom: 'Racine', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(),
  peintures: fond ? [solide('fills', 1)] : [], liaisons: fond ? [lien('fills', fond, id)] : [], valeursEnDur: [],
});
const etiquette = (id: string, parent: string, token: string | null, v: number): LayerLu => ({
  id, nom: 'Label', type: 'TEXT', parent, visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', v)], liaisons: token ? [lien('fills', token, id)] : [] }] },
});
const variante = (id: string, etat: string, layers: LayerLu[]): VariantLu => ({ id, nom: `State=${etat}`, valeurs: { State: etat }, layers, modesEffectifs: {} });
const piece = (nom: string, variants: VariantLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: `cle-${nom}`, id: `id-${nom}`, nom },
  proprietes: [{ nom: 'State', type: 'VARIANT', valeurs: variants.map((v) => v.valeurs.State), defaut: 'Default' }],
  variants, lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

const reelle = (variant: string, noeud: string, token: string): CouleurDePieceJugee =>
  ({ variant, noeuds: [noeud], champ: 'fills', token, verdict: 'reelle' });
const occurrence = (instance: string, atteintes: string[], plus: Partial<OccurrenceDeContraste> = {}): OccurrenceDeContraste =>
  ({ instance, atteintes, repeints: [], incertains: [], ...plus });
const couleurs = (verdicts: CouleurDePieceJugee[], occurrences: OccurrenceDeContraste[]): CouleursDeLaPiece => ({ verdicts, occurrences });

const contraste = (releve: ReleveDeComposant, ctx: CouleursDeLaPiece | undefined, catalogueDuTest = CATALOGUE, contexte: ContexteDHote | null = hote()) =>
  controlerLeContrasteDeLaPiece(releve, catalogueDuTest, { niveau: 'AA', ...(contexte ? { hote: contexte } : {}), ...(ctx ? { couleurs: ctx } : {}) });
const c49 = (constats: ReturnType<typeof contraste>) => constats.filter(({ code, limite }) => code === 'C49' && !limite);
const couverture = (constats: ReturnType<typeof contraste>) => constats.filter(({ id }) => id.includes(':couverture:'));

/** `.Segment` : une variante Default posée par `Groupe`, une variante Hover que `Groupe` ne pose jamais ; les couleurs sont celles de l'hôte. */
function segment(foregroundHover: string): { releve: ReleveDeComposant; verdicts: CouleurDePieceJugee[] } {
  const defaut = variante('vd', 'Default', [racine('rd', 'groupe/color/fond'), etiquette('td', 'rd', 'groupe/color/default/foreground', 0.445)]);
  const hover = variante('vh', 'Hover', [racine('rh', 'groupe/color/fond'), etiquette('th', 'rh', foregroundHover, 0.56)]);
  return {
    releve: piece('.Segment', [defaut, hover]),
    verdicts: [
      reelle('vd', 'rd', 'components.groupe.color.fond'), reelle('vd', 'td', 'components.groupe.color.default.foreground'),
      reelle('vh', 'rh', 'components.groupe.color.fond'), reelle('vh', 'th', `components.${foregroundHover.replace(/\//g, '.')}`),
    ],
  };
}

test('P41 3.4 (1) : une variante Hover que l’hôte ne pose jamais, à 3,2, rend C49', () => {
  const { releve, verdicts } = segment('groupe/color/hover/foreground');
  const constats = contraste(releve, couleurs(verdicts, [occurrence('i1', ['vd'])]));
  const [mesure] = c49(constats);
  assert.equal(c49(constats).length, 1);
  assert.deepEqual(mesure.variants, ['State=Hover']);
  assert.ok(Number(mesure.faits.rapport) >= 3.2 && Number(mesure.faits.rapport) < 3.3, String(mesure.faits.rapport));
  assert.equal(mesure.faits.seuil, 4.5);
});

test('P41 3.4 (2) : la même variante à 4,8 ne rend rien', () => {
  const { releve, verdicts } = segment('groupe/color/default/foreground');
  assert.deepEqual(contraste(releve, couleurs(verdicts, [occurrence('i1', ['vd'])])), []);
});

test('P41 3.4 : le contraste d’une pièce sans contexte établi ou sans jugement de l’hôte ne se mesure pas', () => {
  const { releve, verdicts } = segment('groupe/color/hover/foreground');
  const ctx = couleurs(verdicts, [occurrence('i1', ['vd'])]);
  assert.deepEqual(contraste(releve, ctx, CATALOGUE, null), []);
  assert.deepEqual(contraste(releve, undefined), []);
  assert.deepEqual(contraste({ ...releve, jeu: { ...releve.jeu, nom: 'Groupe' } }, ctx), [], 'un composant qui n’est pas une pièce n’a pas ce contrôle');
  assert.deepEqual(contraste(releve, ctx, CATALOGUE, { statut: 'aucun', occurrences: [], correspondances: [], limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 0 } }), []);
});

test('P41 3.4 (3) : une variante au fond transparent sans occurrence ne se mesure pas, et rend sa couverture, sans emprunter la page du thème', () => {
  const transparente = variante('vt', 'Hover', [racine('rt', null), etiquette('tt', 'rt', 'groupe/color/default/foreground', 0.445)]);
  const releve = piece('.Segment', [variante('vd', 'Default', [racine('rd', 'groupe/color/fond'), etiquette('td', 'rd', 'groupe/color/default/foreground', 0.445)]), transparente]);
  const verdicts = [reelle('vt', 'tt', 'components.groupe.color.default.foreground')];
  // Avec le repli du thème, un texte à 0,56 passerait sur la page blanche : la pièce n'y mesure rien.
  const constats = contraste(releve, couleurs(verdicts, [occurrence('i1', ['vd'])]), AVEC_REPLI);
  assert.deepEqual(c49(constats), []);
  assert.deepEqual(constats.filter(({ faits }) => faits.cause === 'fond-de-repli'), []);
  const [info] = couverture(constats);
  assert.equal(couverture(constats).length, 1);
  assert.equal(info.type, 'info');
  assert.equal(info.limite, true);
  assert.equal(info.code, 'C49');
  assert.deepEqual(info.variants, ['State=Hover']);
  assert.equal(info.faits.cause, 'fond-externe-absent');
  assert.equal(info.faits.variante, 'State=Hover');
  assert.equal(info.faits.cibles, 1);
});

/** L'hôte `Groupe` : un cadre de fond `fond`, et l'instance de la pièce posée dessus. */
const decorDeLHote = (fond: string, instance: string): { layers: LayerLu[]; modesEffectifs: Record<string, string>; instance: string } => ({
  instance, modesEffectifs: {},
  layers: [
    { id: `cadre-${instance}`, nom: 'Cadre', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(300, 100), peintures: [solide('fills', 1)], liaisons: [lien('fills', fond, `cadre-${instance}`)], valeursEnDur: [] },
    { id: instance, nom: 'Segment', type: 'INSTANCE', parent: `cadre-${instance}`, visible: true, opacite: 1, dimensions: { x: 10, y: 10, largeur: 120, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [] },
  ],
});

test('P41 3.4 (4) : deux occurrences sur deux fonds donnent deux mesures distinctes, la pire se rend', () => {
  const transparente = variante('vt', 'Default', [racine('rt', null), etiquette('tt', 'rt', 'groupe/color/clair/foreground', 0.44)]);
  const releve = piece('.Segment', [transparente]);
  const verdicts = [reelle('vt', 'tt', 'components.groupe.color.clair.foreground')];
  const surBlanc = occurrence('i-blanc', ['vt'], { fond: decorDeLHote('groupe/color/fond', 'i-blanc') });
  const surSombre = occurrence('i-sombre', ['vt'], { fond: decorDeLHote('groupe/color/sombre', 'i-sombre') });
  assert.deepEqual(contraste(releve, couleurs(verdicts, [surBlanc])), [], 'sur blanc, 4,95 passe');
  const [seul] = c49(contraste(releve, couleurs(verdicts, [surSombre])));
  assert.ok(seul, 'sur fond sombre, 3,51 échoue');
  assert.equal(seul.faits.occurrence, 'i-sombre');
  const constats = contraste(releve, couleurs(verdicts, [surBlanc, surSombre]));
  assert.equal(c49(constats).length, 1, 'un constat par calque et par usage');
  assert.equal(c49(constats)[0].faits.occurrence, 'i-sombre', 'la mesure qui échoue est celle du fond sombre, non celle du fond blanc');
  assert.equal(Number(c49(constats)[0].faits.rapport) < 4.5, true);
  assert.deepEqual(couverture(constats), []);
});

test('P41 3.4 : le fond interne opaque suffit sans occurrence, et prime sur le fond de l’hôte', () => {
  const opaque = variante('vo', 'Default', [racine('ro', 'groupe/color/sombre'), etiquette('to', 'ro', 'groupe/color/clair/foreground', 0.44)]);
  const releve = piece('.Segment', [opaque]);
  const verdicts = [reelle('vo', 'ro', 'components.groupe.color.sombre'), reelle('vo', 'to', 'components.groupe.color.clair.foreground')];
  assert.equal(c49(contraste(releve, couleurs(verdicts, []))).length, 1, 'sans occurrence, 3,51 sur le fond propre');
  const surBlanc = occurrence('i-blanc', ['vo'], { fond: decorDeLHote('groupe/color/fond', 'i-blanc') });
  assert.equal(c49(contraste(releve, couleurs(verdicts, [surBlanc]))).length, 1, 'le fond interne opaque couvre celui de l’hôte');
});

/** `.enveloppePastille` : un texte gris d'aperçu (0,7), que chaque occurrence repeint. */
function enveloppe(fond: string | null): { releve: ReleveDeComposant; verdicts: CouleurDePieceJugee[] } {
  const releve = piece('.enveloppePastille', [variante('vp', 'Default', [racine('rp', fond), etiquette('tp', 'rp', null, 0.7)])]);
  return { releve, verdicts: [{ variant: 'vp', noeuds: ['tp'], champ: 'fills', token: 'libre:0.7,0.7,0.7@1', verdict: 'apercu', enDur: true, indice: 0 }] };
}
const repeintDuTexte = (pose: NonNullable<OccurrenceDeContraste['repeints'][number]['pose']>) =>
  [{ variante: 'vp', calque: 'tp', champ: 'fills' as const, indice: 0, pose }];

test('P41 3.4 : la couleur d’aperçu ne se mesure jamais, la couleur que l’occurrence pose, si', () => {
  const { releve, verdicts } = enveloppe('groupe/color/fond');
  const lieeAuClair = { genre: 'liee' as const, variable: 'groupe/color/clair/foreground' };
  const bon = occurrence('i1', ['vp'], { repeints: repeintDuTexte(lieeAuClair) });
  assert.deepEqual(contraste(releve, couleurs(verdicts, [bon])), [], 'le gris d’aperçu à 2,1 est repeint par un token à 4,95');
  const mauvais = occurrence('i2', ['vp'], { repeints: repeintDuTexte({ genre: 'libre', couleur: { r: 0.56, g: 0.56, b: 0.56 }, opacite: 1 }) });
  const [constat] = c49(contraste(releve, couleurs(verdicts, [mauvais])));
  assert.ok(constat, 'une couleur libre posée à 3,23 échoue');
  assert.ok(Number(constat.faits.rapport) < 3.3);
  const retiree = occurrence('i3', ['vp'], { repeints: repeintDuTexte({ genre: 'retiree' }) });
  assert.deepEqual(c49(contraste(releve, couleurs(verdicts, [retiree]))), [], 'un texte sans peinture n’a rien à mesurer');
});

test('P41 3.4 : une peinture liée que l’occurrence pose avec une opacité se mesure avec cette opacité', () => {
  const { releve, verdicts } = enveloppe('groupe/color/fond');
  const lieeAuClair = { genre: 'liee' as const, variable: 'groupe/color/clair/foreground' };
  assert.deepEqual(c49(contraste(releve, couleurs(verdicts, [occurrence('i1', ['vp'], { repeints: repeintDuTexte(lieeAuClair) })]))), [], 'à pleine opacité, 4,95 passe');
  const [constat] = c49(contraste(releve, couleurs(verdicts, [occurrence('i2', ['vp'], { repeints: repeintDuTexte({ ...lieeAuClair, opacite: 0.5 }) })])));
  assert.ok(constat, 'le même token à 50 % d’opacité sur le fond blanc passe sous 4,5');
  assert.ok(Number(constat.faits.rapport) < 4.5);
});

test('P41 3.4 : un aperçu sans repeint prouvé ne se mesure pas et rend sa couverture', () => {
  const { releve, verdicts } = enveloppe('groupe/color/fond');
  const sansRepeint = contraste(releve, couleurs(verdicts, []));
  assert.deepEqual(c49(sansRepeint), []);
  assert.deepEqual(couverture(sansRepeint).map(({ faits }) => faits.cause), ['apercu-sans-repeint']);
  const incertain = occurrence('i1', ['vp'], { incertains: [{ variante: 'vp', calque: 'tp', champ: 'fills', indice: 0 }] });
  const lu = contraste(releve, couleurs(verdicts, [incertain]));
  assert.deepEqual(c49(lu), []);
  assert.deepEqual(couverture(lu).map(({ faits }) => faits.cause), ['apercu-sans-repeint']);
});

test('P41 3.4 : une peinture libre sans verdict ne se mesure pas', () => {
  const { releve } = enveloppe('groupe/color/fond');
  const constats = contraste(releve, couleurs([], [occurrence('i1', ['vp'])]));
  assert.deepEqual(c49(constats), []);
  assert.deepEqual(couverture(constats).map(({ faits }) => faits.cause), ['couleur-non-jugee']);
});

test('P41 3.4 : une variante désactivée n’est pas mesurée (C53 la compte déjà), les autres le sont', () => {
  const grise = variante('vx', 'Disabled', [racine('rx', 'groupe/color/fond'), etiquette('tx', 'rx', 'groupe/color/hover/foreground', 0.56)]);
  const { releve, verdicts } = segment('groupe/color/hover/foreground');
  const avec = { ...releve, variants: [...releve.variants, grise] };
  const constats = contraste(avec, couleurs([...verdicts, reelle('vx', 'tx', 'components.groupe.color.hover.foreground')], [occurrence('i1', ['vd'])]));
  assert.deepEqual(c49(constats).flatMap(({ variants }) => variants), ['State=Hover']);
});

test('P41 3.4 : la borne de 5 000 combinaisons vaut pour toutes les vues', () => {
  const modes = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, nom: `Mode ${i}` }));
  const tout = catalogue([], modes);
  tout.variables = [variable('groupe/color/fond', 1), variable('groupe/color/default/foreground', 0.445)].map((v) => ({
    // Une valeur qui change avec le mode : sans elle, la collection est inerte et n'entre pas dans le produit.
    ...v, valeurs: Object.fromEntries(modes.map(({ id }, rang) => [id, { valeur: gris(v.nom.endsWith('fond') ? 1 : 0.4 + rang * 0.001) }])),
  }));
  const variants = Array.from({ length: 90 }, (_, i) => variante(`v${i}`, `Etat${i}`, [racine(`r${i}`, 'groupe/color/fond'), etiquette(`t${i}`, `r${i}`, 'groupe/color/default/foreground', 0.445)]));
  const verdicts = variants.flatMap((v) => [reelle(v.id, `r${v.id.slice(1)}`, 'components.groupe.color.fond'), reelle(v.id, `t${v.id.slice(1)}`, 'components.groupe.color.default.foreground')]);
  const constats = contraste(piece('.Segment', variants), couleurs(verdicts, [occurrence('i1', variants.map((v) => v.id))]), tout);
  const borne = constats.find(({ id }) => id === 'C49:borne');
  assert.ok(borne, '90 variantes × 60 modes dépassent la borne');
  assert.equal(borne.faits.borne, BORNE_DE_COMBINAISONS);
  assert.equal(borne.faits.combinaisonsMesurees, BORNE_DE_COMBINAISONS);
  assert.equal(borne.faits.combinaisonsNonMesurees, 90 * 60 - BORNE_DE_COMBINAISONS);
});

test('P41 3.4 : la voie par étapes rend les mêmes constats, et le contrôle général ne mesure toujours pas une pièce sans contexte', () => {
  const { releve, verdicts } = segment('groupe/color/hover/foreground');
  const ctx = couleurs(verdicts, [occurrence('i1', ['vd'])]);
  const calcul = controlerLeContrasteDeLaPieceParEtapes(releve, CATALOGUE, { niveau: 'AA', hote: hote(), couleurs: ctx });
  let etapes = 0;
  let etape = calcul.next();
  while (!etape.done) { etapes += 1; etape = calcul.next(); }
  assert.ok(etapes > 0);
  assert.deepEqual(etape.value, contraste(releve, ctx));
  assert.deepEqual(controlerLAccessibilite(releve, CATALOGUE, { niveau: 'AA' }).filter(({ code, limite }) => code === 'C49' && !limite), [], 'le contrôle général se tait sans hôte');
});
