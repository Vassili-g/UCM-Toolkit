/** Les réglages perdus des peintures unies liées, dans les fills et les strokes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import { assemblerEnVerifiant } from './aides/documentDuBanc';

const REGLAGES = { opacity: 0.5, blendMode: 'MULTIPLY' };

test('chaque champ de peinture unie classé en perte est éprouvé', () => {
  const proprietes = TABLE.filter((entree) => entree.ligne === 'peinture' && entree.types.includes('SolidPaint'))
    .flatMap((entree) => entree.proprietes === '*' ? [] : [...entree.proprietes]);
  assert.deepEqual(Object.keys(REGLAGES).sort(), proprietes.sort());
});

for (const champ of ['fills', 'strokes'] as const) {
  for (const [propriete, valeur] of Object.entries(REGLAGES)) {
    test(`un ${champ} uni lié dont ${propriete} est altéré reçoit sa perte`, async () => {
      const doc = dessinerLaboratoire('contours');
      calqueDe(doc, 'cellule-0').props[champ] = [{ type: 'SOLID', boundVariables: { color: alias('labo-contour') }, [propriete]: valeur }];
      const { contrat15 } = await assemblerEnVerifiant(doc, `${champ} ${propriete}`);
      const pertes = (contrat15.meta.diagnostics ?? []).filter((perte: ContractDiagnostic) => perte.contractPath === 'pieces.Cellule.variants[0]' && perte.figma?.property === propriete);
      assert.equal(pertes.length, 1);
      assert.match(pertes[0].message, propriete === 'opacity' ? /pleine opacité/ : /blend mode/);
    });
  }
  // Une opacité nulle que la variable ne porte pas écarte la peinture comme un masque : le contrat ne publie pas sa couleur.
  for (const peinture of [{ opacity: 0.5, visible: false }, { opacity: 0 }, { opacity: 0, blendMode: 'MULTIPLY' }, { opacity: 1, blendMode: 'NORMAL' }, { blendMode: 'PASS_THROUGH' }, {}]) {
    test(`un ${champ} uni lié masqué ou neutre ne reçoit aucune perte (${JSON.stringify(peinture)})`, async () => {
      const doc = dessinerLaboratoire('contours');
      calqueDe(doc, 'cellule-0').props[champ] = [{ type: 'SOLID', boundVariables: { color: alias('labo-contour') }, ...peinture }];
      const { contrat15 } = await assemblerEnVerifiant(doc, `${champ} neutre`);
      assert.deepEqual((contrat15.meta.diagnostics ?? []).filter((perte: ContractDiagnostic) => perte.contractPath === 'pieces.Cellule.variants[0]' && Object.keys(REGLAGES).includes(perte.figma?.property ?? '')), []);
    });
  }
}
