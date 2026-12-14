/// <reference types="@figma/plugin-typings" />
/**
 * Une opacité de variable lue dans Figma se borne à [0, 100] puis se divise par 100, comme Figma borne l'opacité d'une couleur
 * composée à l'affichage : 150 donne 1 et -5 donne 0, chez l'Exporter, le socle, Architect et le catalogue du kit lu sans version.
 * Lue dans un `tokens.json` de version 3, la même valeur reste illisible. Chaque lecteur avait son calcul, et le catalogue ne
 * bornait pas : un fichier que l'Exporter publiait à 1 se lisait « illisible » dans Architect et dans `ucm check`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { catalogueDepuisTokens, fractionDeLOpacite, type CatalogueDeReference } from '@ucm-kit/core/controles';
import { fractionDOpaciteDeFigma } from '@ucm-kit/core/format';

import { couleurComposee } from '../packages/plugin-socle/src/composant/variables';
import { indexer } from '../packages/plugin-architect/src/indexation';
import { resoudre } from '../packages/plugin-architect/src/resolution';
import { constructeur, couleur, nombre } from '../packages/plugin-architect/tests/fixtures';
import { alias, collection, exporterLeFichier, rgba, variable } from '../packages/plugin-exporter/tests/fichierDeVariables';

const CAS = [[150, 1], [-5, 0], [40, 0.4]] as const;

const dansLExporter = async (pourcentage: number): Promise<unknown> => {
  const c = collection('c', 'Tokens', ['Clair']);
  const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
    variable(c, 'o', 'opacity/forte', 'FLOAT', [pourcentage]),
    variable(c, 'b', 'base', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8)]),
    variable(c, 'v', 'voile', 'COLOR', [{ color: alias('b'), opacity: alias('o') } as unknown as VariableValue]),
  ] } });
  return JSON.parse(sortie.content).tokens.opacity.forte.$value;
};

const dansLeSocle = (pourcentage: number): unknown => {
  const composee = couleurComposee({ color: alias('base'), opacity: pourcentage });
  return composee && 'fraction' in composee.opacite ? composee.opacite.fraction : null;
};

const dansArchitect = (pourcentage: number): unknown => {
  const c = constructeur();
  c.collection('c', 'Couleurs', ['M']);
  c.variable('encre', 'c', 'encre', 'COLOR', { M: couleur('#102030') });
  c.variable('niveau', 'c', 'niveau', 'FLOAT', { M: nombre(pourcentage) });
  c.variable('voile', 'c', 'voile', 'COLOR', { M: { nature: 'alias', cible: 'encre', opaciteAlias: 'niveau' } });
  const resultat = resoudre(indexer(c.releve()), 'voile', {});
  return resultat.statut === 'resolu' && resultat.valeur.nature === 'couleur' ? resultat.valeur.couleur.a : null;
};

const catalogueDe = (variables: CatalogueDeReference['variables'], version?: number): CatalogueDeReference => ({
  version: 1, library: null, ...(version !== undefined ? { versionDuFormatDeTokens: version } : {}),
  collections: [{ cle: 'c', nom: 'c', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'M' }] }],
  variables,
});
const flottant = (cle: string, valeur: number | { alias: string }): CatalogueDeReference['variables'][number] => ({
  cle, nom: cle, collection: 'c', type: 'FLOAT', etat: 'presente', valeurs: { m: typeof valeur === 'number' ? { valeur } : valeur },
});

const dansLeCatalogue = (pourcentage: number): unknown => fractionDeLOpacite(catalogueDe([flottant('a', pourcentage)]), { alias: 'a' }, () => 'm');

for (const [pourcentage, fraction] of CAS) {
  test(`une opacité de ${pourcentage} dans Figma se lit ${fraction} chez les cinq lecteurs`, async () => {
    assert.equal(fractionDOpaciteDeFigma(pourcentage), fraction, 'kit');
    assert.equal(await dansLExporter(pourcentage), fraction, 'Exporter');
    assert.equal(dansLeSocle(pourcentage), fraction, 'socle');
    assert.equal(dansArchitect(pourcentage), fraction, 'Architect');
    assert.equal(dansLeCatalogue(pourcentage), fraction, 'catalogue du kit');
  });
}

test('une valeur qui n’est pas un nombre fini ne se lit pas', () => {
  for (const valeur of [Number.NaN, Number.POSITIVE_INFINITY, '50', null, undefined]) assert.equal(fractionDOpaciteDeFigma(valeur), null);
});

test('la même opacité de 150 dans un tokens.json de version 3 reste illisible', () => {
  const { catalogue } = catalogueDepuisTokens({
    $extensions: { 'com.ucm.formatVersion': 3 },
    taux: { fort: { $type: 'number', $value: 150 }, doux: { $type: 'number', $value: 0.4 } },
  });
  assert.equal(catalogue.versionDuFormatDeTokens, 3);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'taux|fort' }, () => 'm'), null);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'taux|doux' }, () => 'm'), 0.4);
});
