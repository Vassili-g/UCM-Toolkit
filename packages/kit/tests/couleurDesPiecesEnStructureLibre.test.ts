/**
 * P46, lot 5.15-F2 : en structure libre, le designer répond « Couleur de {composant} » ou « Sa couleur » pour chaque icône ou pièce placée,
 * et C92 (icône) et C88 (pièce) jugent sur cette réponse. Composant Bouton inventé (propriété Etat : repos, survol), son texte Libellé lié à
 * `bouton/texte/repos` et `bouton/texte/survol`, une icône icone-gauche (instance de Icone/fleche liée à `icone/neutre`), une pièce Roue
 * (composant du fichier) placée dans les deux variantes. La structure UCM ne lit pas la réponse.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSTATS_DE_LA_STRUCTURE_LIBRE, constatsDesCouleursDInstance, fonctionAConfigurer, fonctionAvecLaCouleur, lireLaFonction,
  type CatalogueDeReference, type FonctionDuComposant, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const peinture = (v: number): PeintureLue => ({ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(v) });
const lien = (nom: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'x', variable: { id: nom, cle: nom, nom, collection: 'tokens', distante: false } });
const ETATS = ['repos', 'survol'];
const TEXTE = { repos: 0.2, survol: 0.4 } as const;

const emplacement = (id: string, v: number, token: string | null, changee: boolean): PeintureDInstance => ({
  calque: { id, nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: peinture(v), liaison: token === null ? null : lien(token) },
  attendue: changee ? { peinture: peinture(0.5), liaison: lien('autre/ancien') } : { peinture: peinture(v), liaison: token === null ? null : lien(token) },
  ...(changee ? {} : { inchangee: true as const }),
});
const base = { visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, liaisons: [], valeursEnDur: [] };

function variant(etat: 'repos' | 'survol'): VariantLu {
  const nom = `Etat=${etat}`;
  const layers: LayerLu[] = [
    { ...base, id: `${etat}:r`, nom: 'Bouton', type: 'FRAME', parent: null, peintures: [] },
    {
      ...base, id: `${etat}:t`, nom: 'Libellé', type: 'TEXT', parent: `${etat}:r`, peintures: [],
      texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [peinture(TEXTE[etat])], liaisons: [lien(`bouton/texte/${etat}`)] }] },
    },
    {
      ...base, id: `${etat}:i`, nom: 'icone-gauche', type: 'INSTANCE', parent: `${etat}:r`, peintures: [], sorte: 'dependance',
      instanceDe: { cle: 'fleche', nom: 'Icone/fleche', distante: false, pilotee: null }, peinturesDInstance: [emplacement(`I${etat}:i;trace`, 0.9, 'icone/neutre', false)],
    },
    {
      ...base, id: `${etat}:roue`, nom: 'roue-avant', type: 'INSTANCE', parent: `${etat}:r`, peintures: [], sorte: 'piece-interne',
      instanceDe: { cle: 'roue', nom: 'Roue', distante: false, pilotee: null }, peinturesDInstance: [emplacement(`I${etat}:roue;disque`, 0.7, 'autre/fond', true)],
    },
  ];
  return { id: nom, nom, valeurs: { Etat: etat }, layers, modesEffectifs: {} };
}

const bouton = (): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'bouton', id: 'j', nom: 'Bouton' }, espaceDeCouleur: 'srgb',
  proprietes: [{ nom: 'Etat', type: 'VARIANT', valeurs: ETATS, defaut: 'repos' }],
  variants: [variant('repos'), variant('survol')],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] },
});

const jeton = (nom: string, v: number) => ({ cle: nom, nom, collection: 'tokens', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { m: { valeur: gris(v) } } });
function catalogue(libre: boolean, fonction?: FonctionDuComposant, ...autres: ReturnType<typeof jeton>[]): CatalogueDeReference {
  return {
    version: 1, library: null, ...(libre ? { architecture: 'libre' as const } : {}), ...(fonction ? { fonctionDuComposant: fonction } : {}),
    collections: [{ cle: 'tokens', nom: 'tokens', role: 'components', modes: [{ id: 'm', nom: 'Valeur' }], etat: 'lue' }],
    variables: [jeton('bouton/texte/repos', 0.2), jeton('bouton/texte/survol', 0.4), jeton('icone/neutre', 0.9), jeton('autre/fond', 0.7), ...autres],
  };
}
const juger = (c: CatalogueDeReference, releve = bouton()) => constatsDesCouleursDInstance(releve, undefined, undefined, c);
const duVariant = (constats: ReturnType<typeof juger>, code: string, etat: string) => constats.filter((c) => c.code === code && c.variants.includes(`Etat=${etat}`));

test('5.15-F2 : les codes C88 et C92 sont ouverts en structure libre, C87 reste fermé', () => {
  assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes('C88'));
  assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes('C92'));
  assert.ok(!CONSTATS_DE_LA_STRUCTURE_LIBRE.includes('C87'));
});

test('5.15-F2 : icone-gauche à « Couleur de Bouton » et un seul token de Bouton à la couleur du texte : C92 avec une correction décochée vers ce token', () => {
  const constats = juger(catalogue(true, { couleursDesPieces: { 'icone-gauche': 'composant' } }));
  const [c92, ...autres] = duVariant(constats, 'C92', 'repos');
  assert.equal(autres.length, 0);
  assert.equal(c92.question, undefined);
  assert.equal(c92.correction?.apres.nom, 'bouton/texte/repos');
  assert.equal(c92.correction?.avant, 'icone/neutre');
  assert.deepEqual(c92.correction?.cible, { layer: 'Irepos:i;trace', champ: 'fills', indice: 0, variable: 'icone/neutre' });
  assert.equal(c92.gardable, undefined, 'hors UCM, la réponse « Sa couleur » remplace Garder');
  assert.equal(c92.faits.hote, 'Bouton');
  assert.equal(c92.faits.declaree, 1);
  assert.equal(duVariant(constats, 'C92', 'survol')[0].correction?.apres.nom, 'bouton/texte/survol', 'le token suit la valeur du variant');
});

test('5.15-F2 : deux tokens de Bouton à la couleur du texte donnent une question qui les liste', () => {
  const constats = juger(catalogue(true, { couleursDesPieces: { 'icone-gauche': 'composant' } }, jeton('bouton/bordure/repos', 0.2)));
  const [c92] = duVariant(constats, 'C92', 'repos');
  assert.equal(c92.correction, undefined);
  assert.deepEqual(c92.question?.candidats.map(({ nom }) => nom).sort(), ['bouton/bordure/repos', 'bouton/texte/repos']);
});

test('5.15-F2 : sans token de Bouton à la couleur du texte, le constat reste seul, sans correction ni question', () => {
  const constats = juger(catalogue(true, { couleursDesPieces: { 'icone-gauche': 'composant' } }));
  const sans = juger({ ...catalogue(true, { couleursDesPieces: { 'icone-gauche': 'composant' } }), variables: catalogue(true).variables.filter(({ nom }) => !nom.startsWith('bouton/')) });
  assert.equal(duVariant(constats, 'C92', 'repos').length, 1);
  const [c92] = duVariant(sans, 'C92', 'repos');
  assert.ok(c92);
  assert.equal(c92.correction, undefined);
  assert.equal(c92.question, undefined);
});

test('5.15-F2 : « Sa couleur » ou sans réponse, rien ne se juge ; la ligne d’une autre icône ne répond pas pour celle-ci', () => {
  assert.deepEqual(juger(catalogue(true, { couleursDesPieces: { 'icone-gauche': 'sienne', Roue: 'sienne' } })), []);
  assert.deepEqual(juger(catalogue(true, { interactif: true })), []);
  assert.deepEqual(juger(catalogue(true)), []);
  assert.deepEqual(juger(catalogue(true, { couleursDesPieces: { 'icone-droite': 'composant' } })), []);
});

test('5.15-F2 : en structure UCM, la réponse n’est pas lue', () => {
  const avec = catalogue(false, { couleursDesPieces: { 'icone-gauche': 'composant', Roue: 'composant' } });
  assert.deepEqual(juger(avec), juger(catalogue(false)));
  assert.deepEqual(constatsDesCouleursDInstance(bouton(), 'components', undefined, avec), constatsDesCouleursDInstance(bouton(), 'components', undefined, catalogue(false)));
});

test('5.15-F2 : Roue à « Couleur de Bouton » donne C88 sur la même règle, à « Sa couleur » rien', () => {
  const constats = juger(catalogue(true, { couleursDesPieces: { Roue: 'composant' } }));
  assert.deepEqual(constats.map((c) => c.code), ['C88', 'C88'], 'une carte par variante, l’icône reste muette');
  const [c88] = duVariant(constats, 'C88', 'repos');
  assert.equal(c88.faits.origine, 'hors-composant');
  assert.equal(c88.faits.token, 'tokens.autre.fond');
  assert.equal(c88.gardable, undefined);
  assert.equal(c88.correction?.apres.nom, 'bouton/texte/repos');
  assert.equal(c88.question, undefined);
  assert.deepEqual(juger(catalogue(true, { couleursDesPieces: { Roue: 'sienne' } })), []);
});

test('5.15-F2 : un token de Bouton déjà lié ne donne aucun constat', () => {
  const releve = bouton();
  for (const v of releve.variants) {
    const roue = v.layers.find(({ nom }) => nom === 'roue-avant')!;
    roue.peinturesDInstance = [emplacement(`roue-${v.nom}`, 0.2, `bouton/texte/${v.valeurs.Etat}`, true)];
  }
  assert.deepEqual(juger(catalogue(true, { couleursDesPieces: { Roue: 'composant' } }), releve), []);
});

test('5.15-F2 : lireLaFonction garde les réponses valides et fonctionAvecLaCouleur les change sans toucher aux autres champs', () => {
  assert.deepEqual(lireLaFonction({ couleursDesPieces: { a: 'composant', b: 'sienne', c: 'autre', '': 'composant', d: 3 } }), { couleursDesPieces: { a: 'composant', b: 'sienne' } });
  assert.equal(lireLaFonction({ couleursDesPieces: { c: 'autre' } }), undefined);
  assert.equal(lireLaFonction({ couleursDesPieces: ['composant'] }), undefined);
  const depart: FonctionDuComposant = { interactif: true, proprieteDesEtats: 'Etat', couleursDesPieces: { a: 'composant' } };
  assert.deepEqual(fonctionAvecLaCouleur(depart, 'b', 'sienne'), { interactif: true, proprieteDesEtats: 'Etat', couleursDesPieces: { a: 'composant', b: 'sienne' } });
  assert.deepEqual(fonctionAvecLaCouleur(depart, 'a'), { interactif: true, proprieteDesEtats: 'Etat' });
  assert.equal(fonctionAvecLaCouleur({ couleursDesPieces: { a: 'composant' } }, 'a'), undefined);
  assert.deepEqual(fonctionAvecLaCouleur(depart, 'a', 'sienne')?.couleursDesPieces, { a: 'sienne' });
});

test('5.15-F2 : fonctionAConfigurer liste une ligne par icône (nom du layer) et par pièce (composant placé), avec leurs variantes', () => {
  const { placees } = fonctionAConfigurer(bouton(), undefined);
  assert.deepEqual(placees, [
    { cle: 'icone-gauche', sorte: 'icone', composants: ['Icone/fleche'], variantes: 2, distante: false },
    { cle: 'Roue', sorte: 'piece', composants: ['Roue'], variantes: 2, distante: false },
  ]);
  const echangee = bouton();
  echangee.variants[1].layers.find(({ nom }) => nom === 'icone-gauche')!.instanceDe = { cle: 'autre', nom: 'Icone/croix', distante: false, pilotee: null };
  assert.deepEqual(fonctionAConfigurer(echangee, undefined).placees[0], { cle: 'icone-gauche', sorte: 'icone', composants: ['Icone/fleche', 'Icone/croix'], variantes: 2, distante: false });
});
