/**
 * Tour 2, paquet C, lot T (tailles) : le kit tient quatre règles de plus. (1) Une collection de `layout` lue en partie ne prouve pas
 * qu'une valeur est hors de l'échelle de `sizing`. (2) C32 porte `taille: 1` pour un `FLOAT` de la famille `Size` du composant. (3) Le
 * mode Tokens lit la propriété d'un token comme la grammaire (`border-radius` donne `radius`). (4) C20 dit si le mode Tokens corrigera le
 * token. Les composants sont inventés (`Jauge`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { familleLueEnEntier } from '../src/controles/candidatsDeLongueur.js';
import { proprieteDuToken } from '../src/controles/remplacantDAlias.js';
import {
  controlerCouches, controlerLesAliasDesComposants, controlerOublis,
  type CatalogueDeReference, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';
import { jauge } from './outils/jaugeDeTest.js';

const lecture = { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] };
const roles = (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' as const }));
const flottant = (cle: string, nom: string, collection: string, valeurs: NonNullable<VariableDuCatalogue['valeurs']>): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', valeurs });


// --- C-T2-1 : une échelle lue en partie ---------------------------------------------------------------------------------------

function echelle(partie: 'entiere' | 'en-partie' | 'inaccessible'): CatalogueDeReference {
  const layout = roles[2];
  return {
    version: 1, library: null,
    collections: [roles[0], roles[1], { ...layout, ...(partie === 'en-partie' ? { lectureEnPartie: true as const } : {}), ...(partie === 'inaccessible' ? { etat: 'inaccessible' as const } : {}) }],
    variables: [
      flottant('t', 'Jauge/Size/sm', 'components', { m: { alias: 'p17' } }),
      flottant('p17', 'Dimension/17', 'primitives', { m: { valeur: 17 } }),
      flottant('s4', 'Sizing/4', 'layout', { m: { valeur: 16 } }),
    ],
  };
}

test('C-T2-1 : une échelle de sizing lue en entier garde l’écriture en dur d’une valeur hors échelle', () => {
  const [c20] = controlerLesAliasDesComposants(echelle('entiere'));
  assert.equal(familleLueEnEntier(echelle('entiere'), 'sizing'), true);
  assert.equal(c20.faits.enDur, 17);
});

test('C-T2-1 : une collection layout lue en partie ne prouve pas que 17 est hors échelle', () => {
  const catalogue = echelle('en-partie');
  assert.equal(familleLueEnEntier(catalogue, 'sizing'), false);
  const [c20] = controlerLesAliasDesComposants(catalogue);
  assert.equal(c20.faits.enDur, undefined);
  assert.equal(c20.correction, undefined);
});

test('C-T2-1 : une collection layout inaccessible ne prouve rien non plus', () => {
  assert.equal(familleLueEnEntier(echelle('inaccessible'), 'sizing'), false);
});

// --- C-T2-2 : C32 porte la sorte « taille » -----------------------------------------------------------------------------------

const sorteDeC32 = (nom: string, type: VariableDuCatalogue['type']) => {
  const catalogue: CatalogueDeReference = {
    version: 1, library: null, collections: [{ ...roles[0], modes: [{ id: 'm', nom: 'Light' }] }],
    variables: [
      flottant('sm', 'Jauge/Size/sm', 'components', { m: { valeur: 16 } }),
      { cle: 'x', nom, collection: 'components', type, etat: 'presente', valeurs: { m: { valeur: type === 'STRING' ? 'Envoyer' : 4 } } },
    ],
  };
  const faits = controlerOublis(jauge('Jauge/Size/sm'), catalogue).find((constat) => constat.code === 'C32' && constat.faits.token === nom)?.faits;
  return { couleur: faits?.couleur, taille: faits?.taille };
};

test('C-T2-2 : C32 marque taille 1 pour un FLOAT de la famille Size, rien pour un libellé ou une opacité', () => {
  assert.deepEqual(sorteDeC32('Jauge/Size/radius/lg', 'FLOAT'), { couleur: undefined, taille: 1 });
  assert.deepEqual(sorteDeC32('Jauge/Label/text', 'STRING'), { couleur: undefined, taille: undefined });
  assert.deepEqual(sorteDeC32('Jauge/Opacity/disabled', 'FLOAT'), { couleur: undefined, taille: undefined });
});

// --- C-T2-3 : la propriété écrite sous une forme tolérée -----------------------------------------------------------------------

function arrondi(nomDuToken: string): CatalogueDeReference {
  return {
    version: 1, library: null, collections: roles,
    variables: [
      flottant('t', nomDuToken, 'components', { m: { alias: 'p4' } }),
      flottant('p4', 'Dimension/4', 'primitives', { m: { valeur: 4 } }),
      flottant('r', 'Radius/sm', 'layout', { m: { valeur: 4 } }),
      flottant('s', 'Stroke/thick', 'layout', { m: { valeur: 4 } }),
    ],
  };
}

test('C-T2-3 : proprieteDuToken lit la forme tolérée de radius comme la grammaire, avec ou sans lecture du composant', () => {
  assert.equal(proprieteDuToken('Jauge/Size/border-radius'), 'radius');
  assert.equal(proprieteDuToken('Jauge/Size/radius'), 'radius');
  assert.equal(proprieteDuToken('Jauge/Size/border-width'), 'border-width', 'sans lecture, la grammaire garde le mot écrit ; la famille se lit par la forme tolérée');
  assert.equal(proprieteDuToken('Jauge/Size/stroke-weight'), 'stroke-weight');
  assert.equal(proprieteDuToken('Jauge/Size/gap'), 'gap');
});

test('C-T2-3 : le mode Tokens propose le cran d’arrondi pour `Jauge/Size/border-radius`, comme l’analyse du composant', () => {
  const [c20] = controlerLesAliasDesComposants(arrondi('Jauge/Size/border-radius'));
  assert.equal(c20.correction?.apres.nom, 'Radius/sm');
  const carte = controlerCouches(jauge('Jauge/Size/border-radius', 'Small', 'cornerRadius'), arrondi('Jauge/Size/border-radius')).find((constat) => constat.code === 'C20');
  assert.equal(carte?.faits.remplacant, 'Radius/sm');
});

test('C-T2-3 : `stroke-weight` et sa forme tolérée `border-width` gardent la famille du contour', () => {
  for (const nom of ['Jauge/Size/stroke-weight', 'Jauge/Size/border-width']) {
    const [c20] = controlerLesAliasDesComposants(arrondi(nom));
    assert.equal(c20.correction?.apres.nom, 'Stroke/thick', nom);
  }
});

// --- C-T2-4 : la carte C20 suit le mode Tokens ---------------------------------------------------------------------------------

function cranPersonnalise(cran: string): CatalogueDeReference {
  return {
    version: 1, library: null, collections: roles,
    variables: [
      { ...flottant('t', `Jauge/Size/${cran}`, 'components', { m: { alias: 'p' } }), distante: true },
      flottant('p', 'Dimension/16', 'primitives', { m: { valeur: 16 } }),
      flottant('s4', 'Sizing/4', 'layout', { m: { valeur: 16 } }),
    ],
  };
}

const c20DeLaCarte = (cran: string, axe: string) => controlerCouches(jauge(`Jauge/Size/${cran}`, axe), cranPersonnalise(cran)).find((constat) => constat.code === 'C20');

test('C-T2-4 : un cran final lu par le mode Tokens porte modeTokens 1, avec son remplaçant', () => {
  const c20 = c20DeLaCarte('sm', 'Small');
  assert.equal(c20?.faits.remplacant, 'Sizing/4');
  assert.equal(c20?.faits.modeTokens, 1);
});

test('C-T2-4 : un cran personnalisé garde son remplaçant et ne porte pas modeTokens, que le mode Tokens ne lit pas', () => {
  const c20 = c20DeLaCarte('Compact', 'Compact');
  assert.equal(c20?.faits.remplacant, 'Sizing/4');
  assert.equal(c20?.faits.modeTokens, undefined);
  assert.deepEqual(controlerLesAliasDesComposants({ ...cranPersonnalise('Compact'), variables: cranPersonnalise('Compact').variables.map(({ distante: _d, ...v }) => v) }), []);
});
