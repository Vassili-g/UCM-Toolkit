/** D6 de P57 : une pièce que l'hôte étire dans les deux axes en position absolue n'avertit ni de sa taille ni de son gap (1.1). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { pertesDuContrat } from '../src/composant/contract/pertesDesPieces';
import type { Contract } from '@ucm-kit/core/format';

const TITRE_TAILLE = 'height : aucune variable associée sur des variants sans auto layout.';
const TITRE_GAP = 'gap et padding : aucun auto layout configuré.';
const MESSAGE_TAILLE = `${TITRE_TAILLE} Le contrat ne transmettra pas la hauteur des variants concernés.`;
const MESSAGE_GAP = `${TITRE_GAP} Le contrat ne transmettra aucune valeur de gap ou de padding pour ces variants.`;

const anneau = (contraintes?: { horizontal: string; vertical: string }) => ({
  slot: 'ring', piece: 'Ring', position: 'absolute', ...(contraintes ? { constraints: contraintes } : {}),
});

function diagnosticsDeRing(emplois: unknown[][], cible = '1:1'): string[] {
  const contrat = {
    variants: [], pieces: { Ring: { variants: [{ nodeId: '1:1' }], props: {} } },
    viewStructures: Object.fromEntries(emplois.map((children, rang) => [`st${rang}`, { children }])),
  } as unknown as Contract;
  const analyse = {
    warnings: [MESSAGE_TAILLE, MESSAGE_GAP],
    projectionWarnings: new Set([MESSAGE_TAILLE, MESSAGE_GAP]),
    parties: new Map([
      [MESSAGE_TAILLE, { famille: 'variables', titre: TITRE_TAILLE, sansAutoLayout: true }],
      [MESSAGE_GAP, { famille: 'disposition', titre: TITRE_GAP, sansAutoLayout: true }],
    ]),
    localisations: new Map([[MESSAGE_TAILLE, [cible]], [MESSAGE_GAP, [cible]]]),
    pourLaPublication: {
      matrix: { variants: [{ component: { id: '1:1' } }] },
      extracted: { cheminsParVariant: new Map(), vuesParVariant: new Map() },
      composed: {}, renvoisDesPieces: new Map(), mainByInstanceId: new Map(),
    },
  };
  const { diagnostics } = pertesDuContrat({
    contrat, tokensDApercu: new Map(), apercusEnDur: new Set(),
    proprietaires: [{ cle: 'Ring', analyse: analyse as never, conflitsDeRole: [] }],
  });
  return diagnostics.map(({ message }) => message);
}

const etire = { horizontal: 'stretch', vertical: 'stretch' };

test('une pièce étirée dans les deux axes dans tous ses emplois perd ses deux avertissements', () => {
  assert.deepEqual(diagnosticsDeRing([[anneau(etire)], [anneau(etire)]]), []);
});

test('un layer intérieur de la pièce étirée garde ses avertissements', () => {
  assert.equal(diagnosticsDeRing([[anneau(etire)]], '1:2').length, 2);
});

test('un emploi sans étirement garde les deux avertissements', () => {
  assert.equal(diagnosticsDeRing([[anneau(etire)], [anneau()]]).length, 2);
});

test('un emploi étiré sur un seul axe garde les deux avertissements', () => {
  assert.equal(diagnosticsDeRing([[anneau({ horizontal: 'stretch', vertical: 'min' })]]).length, 2);
});

test('une pièce posée nulle part garde les deux avertissements', () => {
  assert.equal(diagnosticsDeRing([[]]).length, 2);
});
