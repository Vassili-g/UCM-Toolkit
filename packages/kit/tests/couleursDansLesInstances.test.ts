/**
 * 8.3 (F20, P-a de P31) : une couleur laissée en dur ou liée hors du composant dans une instance de pièce ou de dépendance reçoit un constat C88,
 * après comparaison de l'instance au maître du composant placé. Le relevé d'Architect apparie les calques ; le kit juge.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDInstance, etatDeLaPeintureDInstance, peintureDInstanceChangee, peinturesAttenduesDeLaDependance, sansLesConstatsDesIconesCorrigees,
  type Constat,
  type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const rouge: PeintureLue = { ...gris, couleur: { r: 1, g: 0, b: 0, a: 1 } };

function liaison(id: string, collection: string, nom: string, plus: Partial<LiaisonLue> = {}): LiaisonLue {
  return { champ: 'fills', indice: 0, porteur: 'I', variable: { id, cle: `cle-${id}`, nom, collection, distante: false }, ...plus };
}

const duMaitre = liaison('maitre', 'components', 'Icon/color/icon');
const duHote = liaison('hote', 'components', 'Lanternon/color/signe');
const dUnAutre = liaison('autre', 'components', 'Autre/color/fond');
const duTheme = liaison('theme', 'theme', 'Color/Primary/Solid');

function entree(plus: Partial<PeintureDInstance> = {}): PeintureDInstance {
  return {
    calque: { id: 'I1;signe;trace', nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
    posee: { peinture: gris, liaison: null }, attendue: { peinture: gris, liaison: duMaitre },
    ...plus,
  };
}

function layer(id: string, peintures: PeintureDInstance[], plus: Partial<LayerLu> = {}): LayerLu {
  return {
    id, nom: `Signe ${id}`, type: 'INSTANCE', parent: 'racine', visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 10, hauteur: 10 }, peintures: [], liaisons: [], valeursEnDur: [],
    sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null },
    ...(peintures.length > 0 ? { peinturesDInstance: peintures } : {}), ...plus,
  };
}

function variant(id: string, layers: LayerLu[]): VariantLu {
  return { id, nom: `Format=${id}`, valeurs: {}, layers, modesEffectifs: {} };
}

function releve(dans: { hote?: LayerLu[]; piece?: LayerLu[] }): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'lanternon', id: 'jeu', nom: 'Lanternon' }, proprietes: [],
    variants: [variant('v0', dans.hote ?? [])],
    ...(dans.piece ? { wrappers: [{ id: 'cellule', cle: 'cellule', nom: '.Cellule', proprietes: [], variants: [{ id: 'c0', nom: 'Format=Long', valeurs: {}, liaisons: [], layers: dans.piece }] }] } : {}),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

test('8.3 : une icône dont la liaison a sauté dans une pièce reçoit un constat, au layer de l’instance', () => {
  const constats = constatsDesCouleursDInstance(releve({ piece: [layer('signe', [entree()])] }), 'components');
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.code, 'C88');
  assert.equal(constat.famille, 'liaisons');
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.layers, ['signe']);
  assert.deepEqual(constat.faits, {
    piece: '.Cellule', hote: 'Lanternon', variante: 'Format=Long', instance: 'Signe signe', composant: 'Icon', calque: 'Trace', champ: 'fills', indice: 0, origine: 'en-dur',
  });
});

test('8.3 : la même icône dans un variant de l’hôte reçoit le même constat, avec son variant', () => {
  const [constat] = constatsDesCouleursDInstance(releve({ hote: [layer('signe', [entree()])] }), 'components');
  assert.equal(constat.code, 'C88');
  assert.deepEqual(constat.variants, ['v0']);
  assert.equal(constat.faits.piece, undefined);
  assert.equal(constat.faits.variante, 'Format=v0');
});

test('8.3 : une icône échangée sans repeint n’a aucune entrée jugée changée : même liaison, même couleur', () => {
  assert.equal(peintureDInstanceChangee({ peinture: gris, liaison: duMaitre }, { peinture: gris, liaison: duMaitre }), false);
  assert.equal(peintureDInstanceChangee({ peinture: gris, liaison: null }, { peinture: gris, liaison: null }), false, 'deux gris libres identiques ne prouvent pas un repeint');
  assert.equal(peintureDInstanceChangee({ peinture: rouge, liaison: duMaitre }, { peinture: gris, liaison: duMaitre }), false, 'une nouvelle valeur résolue de la même liaison n’est pas une peinture posée');
  const entrees = [entree({ posee: { peinture: gris, liaison: duMaitre } }), entree({ posee: { peinture: gris, liaison: null }, attendue: { peinture: gris, liaison: null } })];
  assert.deepEqual(constatsDesCouleursDInstance(releve({ piece: [layer('signe', entrees)] }), 'components'), []);
});

test('8.3 : une liaison retirée se prouve même à couleur égale ; deux libres de couleurs différentes prouvent un repeint', () => {
  assert.equal(peintureDInstanceChangee({ peinture: gris, liaison: null }, { peinture: gris, liaison: duMaitre }), true);
  assert.equal(peintureDInstanceChangee({ peinture: rouge, liaison: null }, { peinture: gris, liaison: null }), true);
  assert.equal(peintureDInstanceChangee({ peinture: gris, liaison: null }, null), true, 'le maître n’a pas cette peinture');
});

test('8.3 : une peinture masquée, non unie ou dont la liaison est illisible ne prouve rien', () => {
  assert.equal(peintureDInstanceChangee({ peinture: { ...rouge, visible: false }, liaison: null }, { peinture: gris, liaison: duMaitre }), false);
  assert.equal(peintureDInstanceChangee({ peinture: { ...rouge, type: 'GRADIENT_LINEAR' }, liaison: null }, { peinture: gris, liaison: duMaitre }), false);
  assert.equal(peintureDInstanceChangee({ peinture: gris, liaison: { ...duHote, illisible: true } }, { peinture: gris, liaison: duMaitre }), false);
});

test('8.3 : une couleur liée à un token de l’hôte n’a aucun constat', () => {
  const posee = { peinture: gris, liaison: duHote };
  assert.equal(peintureDInstanceChangee(posee, { peinture: gris, liaison: duMaitre }), true);
  assert.deepEqual(constatsDesCouleursDInstance(releve({ piece: [layer('signe', [entree({ posee })])] }), 'components'), []);
});

for (const [origine, posee] of [['autre-composant', dUnAutre], ['hors-composant', duTheme]] as const) {
  test(`8.3 : une couleur liée hors du composant (${origine}) reçoit un constat avec son token`, () => {
    const constats = constatsDesCouleursDInstance(releve({ piece: [layer('signe', [entree({ posee: { peinture: gris, liaison: posee } })])] }), 'components');
    assert.equal(constats.length, 1);
    assert.equal(constats[0].faits.origine, origine);
    assert.equal(constats[0].faits.token, `${posee.variable.collection}.${posee.variable.nom.toLowerCase().replace(/\//g, '.')}`);
  });
}

test('8.3 : une liaison de surcharge que C80 ou C19 jugent déjà ne reçoit pas un second constat', () => {
  const surcharge = liaison('autre', 'components', 'Autre/color/fond', { porteur: 'signe', surcharge: { id: 'I1;signe;trace', nom: 'Trace', type: 'VECTOR' }, provenance: 'instance' });
  const jugee = layer('signe', [entree({ posee: { peinture: gris, liaison: dUnAutre } })], { liaisons: [surcharge] });
  assert.deepEqual(constatsDesCouleursDInstance(releve({ piece: [jugee] }), 'components'), []);
  const autreIndice = layer('signe', [entree({ indice: 1, posee: { peinture: { ...gris, indice: 1 }, liaison: dUnAutre } })], { liaisons: [surcharge] });
  assert.equal(constatsDesCouleursDInstance(releve({ piece: [autreIndice] }), 'components').length, 1, 'un autre indice reste un autre emplacement');
});

test('8.3 : fills et strokes, deux indices et deux calques sont des emplacements distincts', () => {
  const entrees = [
    entree(), entree({ indice: 1 }), entree({ champ: 'strokes' }), entree({ calque: { id: 'I1;signe;autre', nom: 'Trace', type: 'VECTOR' } }),
  ];
  const constats = constatsDesCouleursDInstance(releve({ piece: [layer('signe', entrees)] }), 'components');
  assert.equal(new Set(constats.map(({ id }) => id)).size, 4);
  assert.deepEqual(constats.map(({ faits }) => [faits.champ, faits.indice]), [['fills', 0], ['fills', 1], ['strokes', 0], ['fills', 0]]);
});

test('8.3 : deux instances et deux variants de même couleur gardent chacun leur constat', () => {
  const r = releve({ hote: [layer('a', [entree()]), layer('b', [entree()])], piece: [layer('a', [entree()])] });
  const constats = constatsDesCouleursDInstance(r, 'components');
  assert.equal(constats.length, 3);
  assert.equal(new Set(constats.map(({ id }) => id)).size, 3);
});

test('F17 : sans dossier désigné, aucun constat ; un relevé sans la lecture ne donne rien', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releve({ piece: [layer('signe', [entree()])] }), undefined), []);
  assert.deepEqual(constatsDesCouleursDInstance(releve({ piece: [layer('signe', [])] }), 'components'), []);
});

// P38, 2.1 : une icône certaine prend un token de l'hôte même quand elle ne change rien (règle Q-M) ; sinon C92.
const duBalise = liaison('balise', 'components', 'Balise-action/color/foreground');

function releveDe(hote: string, dans: { hote?: LayerLu[]; piece?: LayerLu[] }): ReleveDeComposant {
  const base = releve(dans);
  return { ...base, jeu: { ...base.jeu, nom: hote } };
}

const inchangee = (posee: PeintureDInstance['posee'] = { peinture: gris, liaison: duMaitre }): PeintureDInstance =>
  entree({ posee, attendue: { peinture: gris, liaison: duMaitre }, inchangee: true });

const icone = (peintures: PeintureDInstance[]): LayerLu => layer('icone', peintures);
const pastille = (peintures: PeintureDInstance[]): LayerLu =>
  layer('pastille', peintures, { instanceDe: { cle: 'pastille', nom: 'Pastille', distante: false, pilotee: null } });

test('P38 2.1 : une icône inchangée liée au token de son maître reçoit un C92 qui nomme l’instance, le calque et le token', () => {
  const constats = constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([inchangee()])] }), 'components');
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.code, 'C92');
  assert.equal(constat.id, 'C92:v0:icone:I1;signe;trace:fills:0');
  assert.equal(constat.famille, 'liaisons');
  assert.equal(constat.type, 'corriger');
  assert.deepEqual(constat.variants, ['v0']);
  assert.deepEqual(constat.layers, ['icone']);
  assert.deepEqual(constat.faits, {
    hote: 'BaliseAction', variante: 'Format=v0', instance: 'Signe icone', composant: 'Icon', calque: 'Trace', champ: 'fills', indice: 0,
    origine: 'autre-composant', token: 'components.icon.color.icon', surcharge: 'I1;signe;trace',
  });
});

test('P38 2.1 : une icône inchangée liée à un token de l’hôte ne reçoit rien', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([inchangee({ peinture: gris, liaison: duBalise })])] }), 'components'), []);
});

test('P38 2.1 : une icône inchangée sans liaison reçoit un C92 d’origine en-dur, sans token', () => {
  const emplacement = entree({ posee: { peinture: gris, liaison: null }, attendue: { peinture: gris, liaison: null }, inchangee: true });
  const [constat] = constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([emplacement])] }), 'components');
  assert.equal(constat.code, 'C92');
  assert.equal(constat.faits.origine, 'en-dur');
  assert.equal(constat.faits.token, undefined);
});

test('P38 2.1 : l’instance inchangée d’un composant qui n’est pas une icône ne reçoit rien', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [pastille([inchangee()])] }), 'components'), []);
});

test('P38 2.1 : le maître d’Icon analysé seul ne reçoit rien : son token est celui de l’hôte', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('Icon', { hote: [icone([inchangee()])] }), 'components'), []);
});

test('P38 2.1 : un emplacement changé donne C88 et jamais C92', () => {
  const constats = constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([entree()])] }), 'components');
  assert.deepEqual(constats.map(({ code }) => code), ['C88']);
});

test('P38 2.1 : sans dossier désigné, aucun C92', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([inchangee()])] }), undefined), []);
});

test('P38 2.1 : une icône d’une pièce reçoit un C92 sans variant', () => {
  const [constat] = constatsDesCouleursDInstance(releveDe('BaliseAction', { piece: [icone([inchangee()])] }), 'components');
  assert.equal(constat.code, 'C92');
  assert.deepEqual(constat.variants, []);
  assert.equal(constat.faits.piece, '.Cellule');
});

test('P38 2.1 : l’état d’un emplacement est changee, inchangee ou inconnue', () => {
  assert.equal(etatDeLaPeintureDInstance({ peinture: gris, liaison: null }, { peinture: gris, liaison: duMaitre }), 'changee');
  assert.equal(etatDeLaPeintureDInstance({ peinture: gris, liaison: duMaitre }, { peinture: rouge, liaison: duMaitre }), 'inchangee');
  assert.equal(etatDeLaPeintureDInstance({ peinture: gris, liaison: { ...duMaitre, illisible: true } }, { peinture: gris, liaison: duMaitre }), 'inconnue');
  assert.equal(etatDeLaPeintureDInstance({ peinture: { ...gris, visible: false }, liaison: null }, null), 'inconnue');
});

// Glyphe échangé : le maître du nouveau composant est peint en noir libre, l'emplacement est donc `changee` pour une liaison oubliée.
test('P38 2.1 : une icône au glyphe échangé dont le tracé garde le token de son composant reçoit C92, jamais C88', () => {
  const emplacement = entree({ posee: { peinture: gris, liaison: duMaitre }, attendue: { peinture: { ...gris, couleur: { r: 0, g: 0, b: 0, a: 1 } }, liaison: null } });
  assert.equal(peintureDInstanceChangee(emplacement.posee, emplacement.attendue), true);
  const constats = constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([emplacement])] }), 'components');
  assert.deepEqual(constats.map(({ code }) => code), ['C92']);
  assert.equal(constats[0].faits.token, 'components.icon.color.icon');
});

test('P38 2.1 : le même tracé lié au token d’un autre composant reste un C88', () => {
  const dUnePastille = liaison('pastille', 'components', 'Pastille/color/foreground');
  const emplacement = entree({ posee: { peinture: gris, liaison: dUnePastille }, attendue: { peinture: gris, liaison: null } });
  const constats = constatsDesCouleursDInstance(releveDe('BaliseAction', { hote: [icone([emplacement])] }), 'components');
  assert.deepEqual(constats.map(({ code }) => code), ['C88']);
  assert.equal(constats[0].faits.origine, 'autre-composant');
});

const c49Icone = (layers: string[]): Constat => ({ id: 'C49:Vector:icone', code: 'C49', type: 'corriger', famille: 'contraste', variants: ['v0'], layers, faits: { usage: 'icone', calque: 'Vector' } });
const c92 = (surcharge: string, avecCorrection: boolean): Constat => ({
  id: `C92:${surcharge}`, code: 'C92', type: 'corriger', famille: 'liaisons', variants: ['v0'], layers: ['icone'], faits: { surcharge },
  ...(avecCorrection ? { correction: { regle: 'r', ecritures: [] } as unknown as Constat['correction'] } : {}),
});

test('R-3 : le C49 d’une icône dont chaque layer porte un C92 corrigeable se retire, les autres restent', () => {
  const texte: Constat = { ...c49Icone(['a']), id: 'C49:Label:texte', faits: { usage: 'texte', calque: 'Label' } };
  const sans = (constats: Constat[]) => sansLesConstatsDesIconesCorrigees(constats).map((constat) => constat.id);
  assert.deepEqual(sans([c49Icone(['a', 'b']), c92('a', true), c92('b', true), texte]), ['C92:a', 'C92:b', 'C49:Label:texte'], 'tous les layers sont corrigés');
  assert.deepEqual(sans([c49Icone(['a', 'b']), c92('a', true), c92('b', false)]), ['C49:Vector:icone', 'C92:a', 'C92:b'], 'un C92 sans correction ne couvre rien');
  assert.deepEqual(sans([c49Icone(['a', 'b']), c92('a', true)]), ['C49:Vector:icone', 'C92:a'], 'un layer non couvert garde le constat entier : son rapport est le pire du groupe');
  assert.deepEqual(sans([c49Icone(['a']), texte]), ['C49:Vector:icone', 'C49:Label:texte'], 'sans C92, rien ne change');
});

const c66 = (layers: string[], motif = 'couleur-sans-variable'): Constat => ({ id: `C66:${layers.join('+')}`, code: 'C66', type: 'verifier', famille: 'typographie', variants: ['v0'], layers, faits: { motif } });

test('12.17 un tracé jugé par C92, avec ou sans correction, ne reçoit pas aussi C66 ; le C66 d\'un autre calque reste', () => {
  const sans = (constats: Constat[]) => sansLesConstatsDesIconesCorrigees(constats).map((constat) => constat.id);
  assert.deepEqual(sans([c92('a', false), c66(['icone'])]), ['C92:a'], 'C92 sans correction : une seule carte');
  assert.deepEqual(sans([c92('a', true), c66(['icone'])]), ['C92:a'], 'C92 avec correction : une seule carte');
  assert.deepEqual(sans([c92('a', false), c66(['icone'], 'couleur-hors-premier-plan')]), ['C92:a', 'C66:icone'], 'F4 : hors-premier-plan ne se retire qu\'avec une correction');
  assert.deepEqual(sans([c92('a', true), c66(['icone'], 'couleur-hors-premier-plan')]), ['C92:a']);
  assert.deepEqual(sans([c92('a', false), c66(['autre'])]), ['C92:a', 'C66:autre'], 'un autre calque garde son C66');
  assert.deepEqual(sans([c92('a', false), c66(['icone', 'autre'])]), ['C92:a', 'C66:icone+autre'], 'un layer non jugé garde le C66 entier');
});

test('12.15 un champ dont chaque peinture liée porte la variable que la dépendance pose à cet emplacement se compare à celle-ci', () => {
  const posee = { peinture: gris, liaison: duMaitre };
  const duGlyphe = { peinture: gris, liaison: null };
  const origine = { peinture: gris, liaison: duMaitre };
  assert.deepEqual(peinturesAttenduesDeLaDependance([posee], [duGlyphe], [origine]), [origine]);
  assert.equal(peintureDInstanceChangee(posee, duGlyphe), true);
  assert.equal(peintureDInstanceChangee(posee, origine), false);
});

test('12.15 une liaison autre, une peinture libre, un indice absent de l\'origine ou aucune origine laissent le maître du nouveau glyphe', () => {
  const duGlyphe = [{ peinture: gris, liaison: null }];
  const origine = [{ peinture: gris, liaison: duMaitre }];
  assert.equal(peinturesAttenduesDeLaDependance([{ peinture: gris, liaison: dUnAutre }], duGlyphe, origine), duGlyphe);
  assert.equal(peinturesAttenduesDeLaDependance([{ peinture: gris, liaison: null }], duGlyphe, origine), duGlyphe);
  assert.equal(peinturesAttenduesDeLaDependance([{ peinture: { ...gris, indice: 1 }, liaison: duMaitre }], duGlyphe, origine), duGlyphe);
  assert.equal(peinturesAttenduesDeLaDependance([{ peinture: gris, liaison: duMaitre }], duGlyphe, null), duGlyphe);
  assert.equal(peinturesAttenduesDeLaDependance([{ peinture: gris, liaison: { ...duMaitre, illisible: true } }], duGlyphe, origine), duGlyphe);
});
