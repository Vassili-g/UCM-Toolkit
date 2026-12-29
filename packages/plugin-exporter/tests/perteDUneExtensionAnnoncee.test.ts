/** Régression de l'audit exporter-tokens-calcul-028. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alias, collection, extension, variable, rgba } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { releverLesCollections } from '../src/tokens/collections';
import { cocherUneExtension, rapprocherLeChoix } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';

for (const [cas, surcharge, perte] of [
  ['Dark surchargé égal à Light de base', rgba(1, 1, 1, 1), true],
  ['Dark surchargé différent de Light de base', rgba(0, 0, 1, 1), true],
  ['Dark surchargé égal à Dark de base', rgba(0.1, 0.1, 0.1, 1), false],
] as const) {
  test(`La perte d'extension est annoncée avant le clic (${cas})`, () => {
    const semantic = collection('semantic', 'Semantic', ['Light', 'Dark']);
    const components = collection('components', 'Components', ['Mode 1']);
    const variables = [
      variable(semantic, 'on-action', 'color/text/on-action', 'COLOR', [rgba(1, 1, 1, 1), rgba(0.1, 0.1, 0.1, 1)]),
      variable(components, 'foreground', 'button/color/primary/contained/default/foreground', 'COLOR', [alias('on-action')]),
    ];
    const brand = extension('brandb', 'Brand B', semantic, semantic, { 'on-action': { 1: surcharge } });
    const lecture = lectureDuFichier({ collections: [semantic, components, brand], variables, textStyles: [] });
    const releve = releverLesCollections(lecture);
    const complet = rapprocherLeChoix(releve, null);
    const avant = construireLeContenu(lecture, complet, { etat: 'local' });
    assert.equal(verifierLExport(lecture, complet, avant.empreinte).ok, true, 'tout coché passe');
    const choix = cocherUneExtension(complet, semantic.id, 'Brand B', false, releve);
    const contenu = construireLeContenu(lecture, choix, { etat: 'local' });
    const verdict = verifierLExport(lecture, choix, contenu.empreinte);
    assert.equal(verdict.ok, !perte, JSON.stringify(verdict));
    if (perte) {
      assert.ok(contenu.bloquants.some(point =>
        JSON.stringify(point).includes('Semantic') && JSON.stringify(point).includes('foreground')),
      `La perte doit nommer Semantic et foreground avant le clic. Contenu ${JSON.stringify(contenu.bloquants)}. Verdict ${JSON.stringify(verdict)}`);
    } else {
      assert.equal(contenu.bloquants.length, 0, 'aucune perte quand la surcharge est identique');
    }
  });
}
