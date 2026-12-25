/** Une prop que `@fixed` ne retire pas, car `@icons` la désigne, garde ses pertes d'exposition. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterUneRegleFixe, dessinerLaboratoire, exposerLeSigne } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { assemblerLeDocument } from './aides/documentDuBanc';

test('un @fixed refusé par @icons conserve la perte d’exposition du glyphe publié', async () => {
  async function exporter(avecRegle: boolean) {
    const doc = dessinerLaboratoire('icone-hote');
    exposerLeSigne(doc, [['icone-v', 'v']]);
    if (avecRegle) ajouterUneRegleFixe(doc, 'Lanternon', 'glyphe');
    return assemblerLeDocument(doc);
  }

  const temoin = await exporter(false);
  const resultat = await exporter(true);
  const sans = temoin.contrat15;
  const avec = resultat.contrat15;
  const perteDuGlyphe = (contrat: typeof avec) => (contrat.meta.diagnostics ?? []).filter(
    (diagnostic: { contractPath?: string }) => diagnostic.contractPath === 'props.glyphe'
      && JSON.stringify(diagnostic).includes('n’est pas exposée'),
  );

  assert.equal(sans.props.glyphe.type, 'instance-swap');
  assert.ok(sans.props.glyphe.source, 'le témoin publie une source');
  assert.equal(sans.icons.iconeGauche.runtimeProp, 'glyphe');
  assert.equal(perteDuGlyphe(sans).length, 1, 'le témoin signale l’exposition partielle du glyphe');
  assert.deepEqual(avec.props.glyphe, sans.props.glyphe, 'le refus laisse la même prop publiée');
  assert.equal(avec.icons.iconeGauche.runtimeProp, 'glyphe');
  assert.ok(resultat.interne.warnings.some((message: string) => /^Règle @fixed « glyphe » : une règle @icons la désigne/.test(message)), 'le refus provient de @icons');
  assert.equal(perteDuGlyphe(avec).length, 1, 'la prop conservée doit garder sa perte d’exposition');
});
