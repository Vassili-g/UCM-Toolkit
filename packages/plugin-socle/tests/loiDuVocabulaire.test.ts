/** La loi couvre les modules qui portent les textes du designer. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fautes, occurrences, type Exception } from './aides/loiDuVocabulaire';
import { phraseDeLaPropriete } from '../src/composant/contract/pertesDesPieces';

const FICHIERS = [
  'src/composant/variables.ts', // Messages des commandes et de la publication.
  'src/composant/analyse/proprietesEtEtats.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/componentTree.ts', // Constats et actions de l’analyse du composant.
  'src/composant/analyse/resultat.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/composedComponents.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/effectStyles.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/exportableNodes.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractLayout.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractRules.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractSlotTokens.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractStructure.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractVariantTypography.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/extractVariantTokens.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/flexLayout.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/imbriques.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/localisation.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/mergeBooleanDescriptions.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/mergeEnumDefaults.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/mergeIconRules.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/mergePropDescriptions.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/mesure.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/modesForces.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/nodeBindings.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/pertesDesPieces.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/propertySurface.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/propertyBindings.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/renvoisDesPieces.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/rulesModel.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/structureTree.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/unsupportedProperties.ts', // Constats et actions de l’analyse du composant.
  'src/composant/contract/refusDePublication.ts', // Constats et actions de l’analyse du composant.
  'src/composant/template/ecriture.ts', // Annonces et erreurs de création des règles.
  'src/composant/template/sources.ts', // Annonces et erreurs de création des règles.
  'src/composant/template/modele.ts', // Annonces et erreurs de création des règles.
];

const EXCEPTIONS: readonly Exception[] = [
  // Noms API dans les critères du relevé et dans sa comparaison au maître, jamais des libellés affichés.
  { fichier: 'src/composant/contract/unsupportedProperties.ts', entree: 'propriete', mot: 'vectorPaths' },
  { fichier: 'src/composant/contract/unsupportedProperties.ts', entree: 'propriete', mot: 'TEXT_PATH' },
  { fichier: 'src/composant/contract/unsupportedProperties.ts', entree: '?', mot: 'layoutGrids' },
  { fichier: 'src/composant/contract/unsupportedProperties.ts', entree: '?', mot: 'textPathStartData' },
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/analyse/proprietesEtEtats.ts","entree":"entrees","mot":"componentPropertyDefinitions"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/analyse/proprietesEtEtats.ts","entree":"?","mot":"INSTANCE_SWAP"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/analyse/proprietesEtEtats.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/analyse/resultat.ts","entree":"definitions","mot":"componentPropertyDefinitions"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/analyse/resultat.ts","entree":"?","mot":"INSTANCE_SWAP"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/composedComponents.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/exportableNodes.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractLayout.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractSlotTokens.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture de la mise en page, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractSlotTokens.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractSlotTokens.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractVariantTypography.ts","entree":"contractField","mot":"fontSize"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractVariantTypography.ts","entree":"contractField","mot":"fontSize"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractVariantTypography.ts","entree":"contractField","mot":"lineHeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/extractVariantTypography.ts","entree":"contractField","mot":"lineHeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/flexLayout.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/flexLayout.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/flexLayout.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/flexLayout.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/imbriques.ts","entree":"?","mot":"componentPropertyDefinitions"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/imbriques.ts","entree":"?","mot":"componentPropertyDefinitions"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/modesForces.ts","entree":"?","mot":"explicitVariableModes"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/modesForces.ts","entree":"propriete","mot":"explicitVariableModes"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/modesForces.ts","entree":"?","mot":"explicitVariableModes"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"gap","mot":"itemSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"rowGap","mot":"counterAxisSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"cornerRadius"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"fontSize","mot":"fontSize"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"itemSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"counterAxisSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"layoutMode"},
  // Le champ sert à reconnaître une surcharge, sans être affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"layoutWrap"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"itemSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"counterAxisSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"counterAxisSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/pertesDesPieces.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/propertySurface.ts","entree":"?","mot":"componentPropertyDefinitions"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"INSTANCE_SWAP"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/renvoisDesPieces.ts","entree":"?","mot":"layoutGrids"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/structureTree.ts","entree":"?","mot":"itemSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/structureTree.ts","entree":"?","mot":"counterAxisSpacing"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/structureTree.ts","entree":"?","mot":"cornerRadius"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/structureTree.ts","entree":"?","mot":"strokeWeight"},
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"strokeWeight"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"propriete","mot":"strokeCap"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"propriete","mot":"strokeJoin"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"propriete","mot":"strokeMiterLimit"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"propriete","mot":"layoutGrids"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"transform3d"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"scene3d"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"transform3d"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"scene3d"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"layoutGrids"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"TEXT_PATH"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"vectorPaths"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/contract/unsupportedProperties.ts","entree":"?","mot":"transformModifiers"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/template/ecriture.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/template/ecriture.ts","entree":"?","mot":"SLOT"},
  // Champ de lecture, clé de diagnostic ou type de nœud de l’API, jamais un libellé affiché.
  {"fichier":"src/composant/template/ecriture.ts","entree":"?","mot":"layoutMode"},
  // Champ de lecture de la définition du composant, jamais un libellé affiché.
  {"fichier":"src/composant/contract/composedComponents.ts","entree":"?","mot":"componentPropertyDefinitions"},
  // Même champ, lu pour la surface d'une dépendance qui expose une pièce.
  {"fichier":"src/composant/contract/composedComponents.ts","entree":"?","mot":"componentPropertyDefinitions"},
  // Type de nœud de l’API : un texte sur tracé a la boîte de sa courbe (`resolveSlotSize`).
  {"fichier":"src/composant/contract/nodeBindings.ts","entree":"?","mot":"TEXT_PATH"},
];

test('les textes du designer respectent le vocabulaire de Figma et des composants internes', () => {
  const reperees = FICHIERS.flatMap(fichier => fautes(fichier, fs.readFileSync(path.resolve(__dirname, '..', fichier), 'utf8'), EXCEPTIONS));
  assert.deepEqual(reperees, []);
});

test('la loi distingue les champs API, les libellés de Figma et les expressions interpolées', () => {
  const source = "const T = { texte: `Le slot ${calque.name} porte ${n > 1 ? 'des contours' : 'un stroke'}.` }; // strokeCap\n"
    + "const champ = 'strokeCap'; const libelle = 'stroke cap';";
  assert.deepEqual(occurrences(source).map(({ mot }) => mot), ['contours', 'strokeCap']);
  assert.equal(fautes('essai.ts', "const T = { texte: 'stroke' };", [
    { fichier: 'essai.ts', entree: 'texte', mot: 'contour' },
  ]).length, 1);
});

test('les messages produits nomment le réglage de Figma au chemin du layer', () => {
  const reglages = [
    ['strokeCap', 'stroke cap'], ['strokeJoin', 'stroke join'], ['strokeWeight', 'stroke weight'],
    ['explicitVariableModes', 'mode de variables imposé'], ['layoutGrids', 'Layout grid'],
    ['vectorPaths', 'vector paths'], ['transformModifiers', 'répétition linéaire ou radiale'],
    ['transform3d', '3D transform'], ['scene3d', '3D scene'], ['manualKeyframeTracks', 'Motion'],
    ['numberOfFixedChildren', 'Scroll behavior'], ['overflowDirection', 'Scroll behavior'],
  ];
  for (const [propriete, libelle] of reglages) {
    for (const lectureRefusee of [false, true]) {
      const message = phraseDeLaPropriete(propriete, ['contenu'], false, undefined, lectureRefusee);
      assert.ok(message.startsWith(libelle), message);
      assert.ok(message.includes('chemin du layer ["contenu"]'), message);
      assert.deepEqual(occurrences(JSON.stringify(message)), [], message);
      assert.ok(!message.includes(propriete), message);
    }
  }
  const effet = phraseDeLaPropriete('noiseSizeVector', [], true, 'NOISE');
  assert.ok(effet.includes('la taille de son grain sur chaque axe'));
  assert.ok(effet.includes('Cette instance'));
  assert.ok(!effet.includes('noiseSizeVector'));
});
