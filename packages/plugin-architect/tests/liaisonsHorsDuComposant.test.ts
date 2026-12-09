/**
 * R-5, R-6 côté Architect : un layer de composant ne se lie qu'aux tokens de son composant. La correction exacte de C80 s'écrit jusqu'à
 * `src/ecriture/` ; la préparation d'un token de taille garde la liaison à remplacer (`liee`) dans le texte échangé et la retrouve au retour ;
 * la carte de C80 dit la liaison hors du composant et le geste. Composant inventé : Pastille.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerCouches, proposerLesCorrections, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariableDuCatalogue,
} from '@ucm-kit/core/controles';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { liaisonsDeLaPreparation, lireLeTexte, texteDeLaPreparation, type PreparationRangee } from '../src/preparations';
import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { atelierDEcriture } from './figmaDeTest';
import { statutDe } from './outils/statutDeCarte';

const MODE = 'm';
const trait: VariableDuCatalogue = { cle: 'trait', nom: 'Stroke/outline-weight', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur: 1 } } };
const jeton: VariableDuCatalogue = { cle: 'k-bw', nom: 'Pastille/Size/stroke-weight', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { alias: 'trait' } } };
const catalogue = (...variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [
    { cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
    { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
  ],
  variables: [trait, ...variables],
});
const cadre: LayerLu = {
  id: 'cadre', nom: '.cadre', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 80, hauteur: 32 }, strokeWeight: 1,
  peintures: [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }],
  effetVisible: false, decoupe: false, valeursEnDur: [],
  liaisons: [{ champ: 'strokeWeight', porteur: 'cadre', provenance: 'instance', variable: { id: 'V:trait', cle: 'trait', nom: 'Stroke/outline-weight', collection: 'Layout', distante: false } }],
};
const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes: [],
  variants: [{ id: 'v0', nom: 'Variant=Outlined', valeurs: { Variant: 'Outlined' }, modesEffectifs: {}, layers: [cadre] }],
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

test('Appliquer relie le stroke weight lié à Layout au token du composant, et la liaison de Layout disparaît', async () => {
  const c = catalogue(jeton);
  const constats = proposerLesCorrections(releve, c, controlerCouches(releve, c)).filter((constat) => constat.code === 'C80');
  assert.deepEqual(constats.map((constat) => constat.correction?.apres.cle), ['k-bw']);
  const a = atelierDEcriture({ locales: [{ id: 'V:trait', key: 'trait', name: 'Stroke/outline-weight' }, { id: 'V:bw', key: 'k-bw', name: 'Pastille/Size/stroke-weight' }] });
  const jeu = a.layer('jeu', 'COMPONENT_SET', {});
  const frame = a.layer('cadre', 'FRAME', { strokeWeight: 1, boundVariables: { strokeWeight: { type: 'VARIABLE_ALIAS', id: 'V:trait' } } }, jeu);
  const rendu = await ecrireLeLot(constats.flatMap((constat) => (constat.correction ? [{ ...constat.correction, aRelire: { ...constat.correction.aRelire, axes: {} } }] : [])), {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual({ sautees: rendu.sautees.map((s: any) => s.motif), liees: frame.boundVariables }, { sautees: [], liees: { strokeWeight: { type: 'VARIABLE_ALIAS', id: 'V:bw' } } });
});

const rangee = (extras: Partial<PreparationRangee['variables'][number]['layers'][number]> = {}): PreparationRangee => ({
  id: 'prep-1', creeLe: '2026-12-05T10:00:00.000Z',
  source: { fichier: 'Composants', cleDuFichier: null, jeu: { cle: 'k', nom: 'Pastille' } },
  variables: [{ nom: 'components/pastille/size/stroke-weight', type: 'FLOAT', cibles: { Default: 'layout/Stroke/outline-weight' }, layers: [{ id: 'cadre', variant: 'v0', champ: 'strokeWeight', liee: 'trait', ...extras }] }],
  regles: [],
});

test('la liaison à remplacer survit au texte échangé et s’écrit avec le nom de la variable encore liée', () => {
  const lue = lireLeTexte(texteDeLaPreparation(rangee()));
  assert.ok(lue.lue);
  if (!lue.lue) return;
  const [variable] = lue.preparation.variables;
  assert.equal(variable.layers[0].liee, 'trait');
  const rendu = liaisonsDeLaPreparation(lue.preparation, releve, new Map([['components/pastille/size/stroke-weight', ['k-bw']]]));
  assert.deepEqual(rendu.corrections.map(({ sorte, cible, avant, apres, aRelire }) => ({ sorte, cible, avant, apres, regleAvant: aRelire.avant })), [{
    sorte: 'liaison', cible: { layer: 'cadre', champ: 'strokeWeight', variable: 'trait' }, avant: 'Stroke/outline-weight',
    apres: { cle: 'k-bw', nom: 'components/pastille/size/stroke-weight' }, regleAvant: 'Stroke/outline-weight',
  }]);
});

test('une liaison déjà remplacée, ou une clé liée qui n’est plus la bonne, n’est pas proposée de nouveau', () => {
  const autre: LayerLu = { ...cadre, liaisons: [{ ...cadre.liaisons[0], variable: { ...cadre.liaisons[0].variable, cle: 'k-bw', nom: 'Pastille/Size/stroke-weight' } }] };
  const relu: ReleveDeComposant = { ...releve, variants: [{ ...releve.variants[0], layers: [autre] }] };
  const rendu = liaisonsDeLaPreparation(rangee(), relu, new Map([['components/pastille/size/stroke-weight', ['k-bw']]]));
  assert.deepEqual([rendu.corrections.length, rendu.ecartees], [0, 1]);
});

test('un texte dont `liee` n’est pas un texte est refusé', () => {
  const brut = JSON.parse(texteDeLaPreparation(rangee()));
  brut.variables[0].layers[0].liee = 3;
  assert.equal(lireLeTexte(JSON.stringify(brut)).lue, false);
});

const contexte: ContexteDAFaire = { composant: 'Pastille', variants: [{ id: 'v0', nom: 'Variant=Outlined' }], layers: new Map([['v0', 'Variant=Outlined'], ['cadre', '.cadre']]) };
const c80 = (champ: string, extras: Record<string, string | number> = {}) => ({
  id: 'C80:x', code: 'C80', type: 'corriger' as const, famille: 'liaisons', variants: ['v0'], layers: ['cadre'],
  faits: { token: 'Stroke/outline-weight', couche: 'Layout', champ, ...extras },
});

test('C80 d’un stroke weight sans token du composant dit le geste de créer le token, sans « de chaque côté »', () => {
  const carte = carteDAFaire(c80('strokeTopWeight') as never, contexte);
  assert.match(carte.phrase, /stroke weight/);
  assert.doesNotMatch(carte.phrase, /de chaque côté|calque/);
  assert.equal(statutDe(carte), 'Créez un token Pastille pour ce stroke weight, puis liez-le');
});

test('C80 d’une couleur liée hors du composant garde le geste de lier', () => {
  assert.equal(statutDe(carteDAFaire(c80('fills') as never, contexte)), 'Liez-le à un token du composant');
});
