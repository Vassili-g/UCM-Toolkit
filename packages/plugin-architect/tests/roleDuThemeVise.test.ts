/** Le contrôle garde C17 et le panneau C24 quand un mode intermédiaire de la chaîne d'alias atteint un autre rôle. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, proposerLesCorrections, type CatalogueDeReference } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { catalogueDeFigma } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { lireLeReleve } from '../src/releveDuComposant';
import { cartesDAFaire } from '../src/ui/ignores/modele';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const GRIS = { r: 0.2, g: 0.2, b: 0.2, a: 1 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

for (const nom of ['Divider', 'Ring']) test(`${nom} garde C17 quand le second mode de l'alias intermédiaire vise background`, async () => {
  const role = nom.toLowerCase();
  const variables = [
    variableFigma('token', 'components', `Boite/Info/${nom}/Color/background`, 'COLOR', { 'components:Default': alias('intermediaire'), 'components:Second': alias('intermediaire') }),
    variableFigma('intermediaire', 'components', 'Boite/Color/partage', 'COLOR', { 'components:Default': alias('theme-role'), 'components:Second': alias('theme-fond') }),
    variableFigma('theme-role', 'theme', `Neutral/Page/${role}`, 'COLOR', { 'theme:Light': GRIS, 'theme:Dark': GRIS }),
    variableFigma('theme-fond', 'theme', 'Neutral/Page/background', 'COLOR', { 'theme:Light': GRIS, 'theme:Dark': GRIS }),
  ];
  const { port } = portDeTest([
    collectionFigma('components', 'Components', ['Default', 'Second'], ['token', 'intermediaire']),
    collectionFigma('theme', 'Theme', ['Light', 'Dark'], ['theme-role', 'theme-fond']),
  ], variables);
  const a = atelierDeCalques();
  const trait = a.calque('trait', 'RECTANGLE', { name: nom, fills: [{ type: 'SOLID', color: GRIS, boundVariables: { color: alias('token') } }] });
  const variant = a.calque('v1', 'COMPONENT', { name: 'Variant=Info', variantProperties: { Variant: 'Info' } }, [trait]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Boite', key: 'boite', componentPropertyDefinitions: { Variant: { type: 'VARIANT', defaultValue: 'Info', variantOptions: ['Info'] } } }, [variant]);
  const lue = await lireLeReleve(a.port(port), jeu);
  assert.equal(lue.statut, 'lu');
  if (lue.statut !== 'lu') return;
  const catalogue = await catalogueDeFigma(lue.releve, { leve: false }, { figma: { root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(true) }, variables: port } } as unknown as Contexte);
  assert.ok(catalogue.collections.some((c) => c.role === 'components'));
  const mapping = controlerMapping(lue.releve, catalogue);
  assert.equal(mapping.filter(({ code }) => code === 'C17').length, 1);
  const constats = proposerLesCorrections(lue.releve, catalogue, mapping);
  const cartes = cartesDAFaire(constats, { composant: 'Boite', variants: lue.releve.variants, layers: new Map([['trait', nom]]) });
  assert.ok(cartes.some(({ constat }) => constat.code === 'C24'));
  const tousDuRole: CatalogueDeReference = { ...catalogue, variables: catalogue.variables.map((v) => v.nom === 'Boite/Color/partage' ? { ...v, valeurs: Object.fromEntries(Object.keys(v.valeurs ?? {}).map((mode) => [mode, { alias: variables[2].key }])) } : v) };
  assert.deepEqual(controlerMapping(lue.releve, tousDuRole).filter(({ code }) => code === 'C17'), []);
});
