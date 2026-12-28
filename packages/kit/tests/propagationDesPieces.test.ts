/**
 * La propagation d'un variant modèle vers un calque qui pose une pièce de l'hôte : le token visé prend les valeurs que l'instance du variant
 * visé donne à la pièce, pas celles du modèle. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { candidatsDeModele, proposerLaPropagation, type CatalogueDeReference, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariableDuCatalogue } from '../src/controles/index.js';

const peinture: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } };
const nomDe = (variant: string, etat: string) => `Grille/${variant}/Case/Color/${etat}/background`;
const jeton = (nom: string): VariableDuCatalogue => ({ cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'theme/primary' } } });
const catalogue = (motFaux: string | null = 'Unselected'): CatalogueDeReference => ({
  version: 1, library: null,
  collections: (['components', 'theme'] as const).map((cle) => ({ cle, nom: cle, role: cle, modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' })),
  variables: [{ cle: 'theme/primary', nom: 'theme/primary', collection: 'theme', type: 'COLOR', etat: 'presente' },
    ...['Info', 'Warning'].flatMap((variant) => ['Selected', 'Unselected'].map((etat) => jeton(nomDe(variant, etat))))],
  motsDesVariants: { '.Case/Selected': { true: 'Selected', false: motFaux } },
});

/** Le calque `case` pose la pièce ; `valeurs` absent, sa lecture ne donne pas les réglages de l'instance. */
const calque = (lie: string | null, valeurs?: Record<string, string>): LayerLu => ({
  id: 'case', nom: 'Case', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 }, peintures: [peinture], valeursEnDur: [],
  instanceDe: { cle: 'cle-case', nom: '.Case', distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) },
  liaisons: lie ? [{ champ: 'fills', indice: 0, porteur: 'case', variable: { id: lie, cle: lie, nom: lie, collection: 'components', distante: false } }] : [],
});
const releve = (vise: LayerLu): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'Grille', id: 'Grille', nom: 'Grille' },
  proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Info', 'Warning'], defaut: 'Info' }],
  variants: [
    { id: 'info', nom: 'Variant=Info', valeurs: { Variant: 'Info' }, modesEffectifs: {}, layers: [calque(nomDe('Info', 'Selected'), { Selected: 'true' })] },
    { id: 'warning', nom: 'Variant=Warning', valeurs: { Variant: 'Warning' }, modesEffectifs: {}, layers: [vise] },
  ],
  wrappers: [{ id: 'w', cle: 'cle-case', nom: '.Case', proprietes: [{ nom: 'Selected', type: 'VARIANT', valeurs: ['false', 'true'], defaut: 'false' }],
    variants: [{ id: 'w-faux', nom: 'Selected=false', valeurs: { Selected: 'false' }, liaisons: [] }] }],
  lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const proposes = (vise: LayerLu, c = catalogue()) => proposerLaPropagation(releve(vise), c, 'info').map(({ correction, question }) => correction?.apres?.nom ?? question?.candidats);

test('le token proposé suit l’état de l’instance que le variant visé pose', () => {
  assert.deepEqual(proposes(calque(null, { Selected: 'false' })), [nomDe('Warning', 'Unselected')]);
  assert.deepEqual(proposes(calque(null, { Selected: 'true' })), [nomDe('Warning', 'Selected')]);
});

test('une instance dont les réglages ne sont pas lus pose une question, sans correction', () => {
  assert.deepEqual(proposes(calque(null)), [[]]);
  assert.deepEqual(candidatsDeModele(releve(calque(null)), catalogue()), []);
});

test('un état de pièce déclaré sans token ne reçoit aucune proposition', () => {
  assert.deepEqual(proposes(calque(null, { Selected: 'false' }), catalogue(null)), []);
});
