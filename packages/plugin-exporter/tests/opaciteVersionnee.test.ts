/** Le format 3 ne change que les opacités et conserve les couleurs finales du catalogue. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueDepuisTokens, fractionDeLOpacite } from '@ucm-kit/core/controles';
import { indexerTokensDtcg } from '@ucm-kit/core/lecteurs';
import { alias, collection, exporterLeFichier, fichierDeVariables, rgba, variable } from './fichierDeVariables';
import { garderLExportFiltre, valeurFinale } from '../src/tokens/garde';

for (const nom of ['opacity/forte', 'taux']) {
  test(`une opacité ALL_SCOPES nommée ${nom} sort en fraction`, async () => {
    const c = collection('c', 'Tokens', ['Clair']);
    const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
      variable(c, 'o', nom, 'FLOAT', [70]),
      variable(c, 'r', 'relais', 'FLOAT', [alias('o')]),
      variable(c, 'b', 'base', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8)]),
      variable(c, 'v', 'voile', 'COLOR', [{ color: alias('b'), opacity: alias('r') } as unknown as VariableValue]),
    ] } });
    const document = JSON.parse(sortie.content);
    const index = indexerTokensDtcg(document) as Map<string, Record<string, unknown>>;
    assert.equal(index.get(`tokens.${nom.split('/').join('.')}`)?.$value, 0.7);
    assert.equal(document.tokens.relais.$type, 'number');
    const { catalogue } = catalogueDepuisTokens(document);
    assert.equal(fractionDeLOpacite(catalogue, { alias: 'tokens|relais' }, () => 'base'), 0.7);
    assert.deepEqual(valeurFinale(document, 'tokens.voile', {}), document.tokens.voile.$value);
  });
}

test('une variable citée comme opacité avec un scope de dimension bloque l’export', async () => {
  const c = collection('c', 'Tokens', ['Clair']);
  const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
    variable(c, 'o', 'largeur', 'FLOAT', [70], ['WIDTH_HEIGHT']),
    variable(c, 'v', 'voile', 'COLOR', [{ color: rgba(0.2, 0.3, 0.4, 0.8), opacity: alias('o') } as unknown as VariableValue]),
  ] } });
  assert.ok([...sortie.parties.values()].some((point) => point.severite === 'danger' && point.famille === 'fichier'
    && JSON.stringify(point).includes('largeur')));
});

test('une cible d’opacité qui n’est pas FLOAT garde son type et sa valeur', async () => {
  const c = collection('c', 'Tokens', ['Clair']);
  const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
    variable(c, 'o', 'couleur', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8)]),
    variable(c, 'v', 'voile', 'COLOR', [{ color: rgba(0.2, 0.3, 0.4, 0.8), opacity: alias('o') } as unknown as VariableValue]),
  ] } });
  const document = JSON.parse(sortie.content);
  assert.equal(document.tokens.couleur.$type, 'color');
  assert.deepEqual(document.tokens.couleur.$value, { colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.8 });
  assert.equal(document.tokens.voile.$value, null);
});

test('70 avec le scope OPACITY sort à 0,7 dans le format 4, avec ses modes et alias', async () => {
  const c = collection('c', 'Tokens', ['Clair', 'Sombre']);
  const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
    variable(c, 'o', 'taux', 'FLOAT', [70, 40], ['OPACITY']),
    variable(c, 'r', 'relais', 'FLOAT', [alias('o'), alias('o')]),
    variable(c, 'b', 'base', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8), rgba(0.2, 0.3, 0.4, 0.8)]),
    variable(c, 'v', 'voile', 'COLOR', [
      { color: alias('b'), opacity: alias('r') } as unknown as VariableValue,
      { color: alias('b'), opacity: alias('r') } as unknown as VariableValue,
    ]),
  ] } });
  const document = JSON.parse(sortie.content);
  assert.equal(document.$extensions['com.ucm.formatVersion'], 4);
  assert.equal(document.tokens.taux.$value, 0.7);
  assert.deepEqual(document.tokens.taux.$extensions['com.ucm.modes'], { clair: 0.7, sombre: 0.4 });
  assert.equal(document.tokens.relais.$value, '{tokens.taux}');
  const { catalogue } = catalogueDepuisTokens(document);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'tokens|relais' }, () => 'clair'), 0.7);
  assert.equal(document.tokens.voile.$value.alpha, 0.8 * 0.7);
  assert.deepEqual(valeurFinale(document, 'tokens.voile', { tokens: 'clair' }), document.tokens.voile.$value);
  assert.deepEqual(garderLExportFiltre(document, document), []);
});

test('la garde lit la même couleur composée dans les formats 2 et 3', () => {
  const document = (version: number) => ({
    $extensions: { 'com.ucm.formatVersion': version },
    tokens: {
      base: { $type: 'color', $value: { colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.8 } },
      taux: { $type: 'number', $value: version === 3 ? 0.7 : 70 },
      voile: { $type: 'color', $value: { colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.8 * 0.7 },
        $extensions: { 'com.ucm.aliasOpacity': { unique: { reference: '{tokens.base}', opacity: 0.7, opacityReference: '{tokens.taux}' } } } },
    },
  });
  assert.deepEqual(valeurFinale(document(3), 'tokens.voile', {}), document(3).tokens.voile.$value);
  assert.deepEqual(valeurFinale(document(3), 'tokens.voile', {}), valeurFinale(document(2), 'tokens.voile', {}));
});

const avant = JSON.parse("{\"$extensions\":{\"com.ucm.formatVersion\":2,\"com.ucm.axes\":{\"brand-tokens\":{\"modes\":[\"marque1\",\"marque-2\"],\"default\":\"marque1\"},\"keys\":{\"modes\":[\"constructor\",\"__proto__\",\"prototype\"],\"default\":\"constructor\"}}},\"primitives\":{\"color\":{\"red\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"$type\":\"color\"},\"transparent\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[0,0,0],\"alpha\":0},\"$type\":\"color\"},\"half\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[1,1,1],\"alpha\":0.5},\"$type\":\"color\"},\"precise\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[0.123456789,0.987654321,0.3333333333333333],\"alpha\":1},\"$type\":\"color\"},\"green\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[0,1,0],\"alpha\":1},\"$type\":\"color\"}},\"dimensions\":{\"4\":{\"$value\":{\"value\":4,\"unit\":\"px\"},\"$type\":\"dimension\"},\"none\":{\"$value\":{\"value\":0,\"unit\":\"px\"},\"$type\":\"dimension\"},\"0,5\":{\"$value\":{\"value\":0.5,\"unit\":\"px\"},\"$type\":\"dimension\"},\"negative\":{\"$value\":{\"value\":-2,\"unit\":\"px\"},\"$type\":\"dimension\"}},\"fontfamily\":{\"base\":{\"$value\":\"Open Sans\",\"$type\":\"fontFamily\"},\"mono\":{\"$value\":\"Roboto Mono\",\"$type\":\"fontFamily\"},\"unbound\":{\"$value\":\"Inter\",\"$type\":\"string\"},\"conflit\":{\"$value\":\"Open Sans\",\"$type\":\"string\"}},\"fontweight\":{\"regular\":{\"$value\":400,\"$type\":\"number\"},\"bold\":{\"$value\":700,\"$type\":\"number\"},\"numeric\":{\"$value\":\"700\",\"$type\":\"string\"},\"free\":{\"$value\":\"Condensed\",\"$type\":\"string\"}},\"font-weight\":{\"semibold\":{\"$value\":600,\"$type\":\"number\"}},\"opacity\":{\"disabled\":{\"$value\":0.4,\"$type\":\"number\"}},\"graisse\":{\"$value\":600,\"$type\":\"number\"},\"flags\":{\"visible\":{\"$value\":true,\"$type\":\"boolean\"}},\"timing\":{\"fast\":{\"$value\":{\"value\":0.20000000298023224,\"unit\":\"s\"},\"$type\":\"duration\"},\"none\":{\"$value\":{\"value\":0,\"unit\":\"s\"},\"$type\":\"duration\"}},\"easing\":{\"linear\":{\"$value\":[0,0,1,1],\"$type\":\"cubicBezier\"},\"overshoot\":{\"$value\":[0.34,1.56,0.64,1],\"$type\":\"cubicBezier\"}}},\"brand-tokens\":{\"primary\":{\"default\":{\"$value\":\"{primitives.color.red}\",\"$type\":\"color\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.color.red}\",\"marque-2\":{\"colorSpace\":\"srgb\",\"components\":[0,0,1],\"alpha\":1}}}},\"chain\":{\"$value\":\"{brand-tokens.primary.default}\",\"$type\":\"color\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{brand-tokens.primary.default}\",\"marque-2\":\"{brand-tokens.primary.default}\"}}}},\"radius\":{\"base\":{\"$value\":\"{primitives.dimensions.4}\",\"$type\":\"dimension\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.dimensions.4}\",\"marque-2\":{\"value\":8,\"unit\":\"px\"}}}}},\"fontweight\":{\"heading\":{\"$value\":700,\"$type\":\"number\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":700,\"marque-2\":600}}},\"mixed\":{\"$value\":\"Bold\",\"$type\":\"string\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"Bold\",\"marque-2\":\"Condensed\"}}},\"body\":{\"$value\":\"{primitives.fontweight.regular}\",\"$type\":\"number\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.fontweight.regular}\",\"marque-2\":500}}},\"numeric\":{\"$value\":\"{primitives.fontweight.numeric}\",\"$type\":\"string\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.fontweight.numeric}\",\"marque-2\":\"{primitives.fontweight.numeric}\"}}},\"incomplete\":{\"$value\":\"Bold\",\"$type\":\"string\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"Bold\",\"marque-2\":null}}}},\"typography\":{\"heading-weight\":{\"$value\":\"{primitives.fontweight.bold}\",\"$type\":\"number\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.fontweight.bold}\",\"marque-2\":\"{primitives.font-weight.semibold}\"}}},\"family\":{\"$value\":\"{primitives.fontfamily.base}\",\"$type\":\"fontFamily\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"{primitives.fontfamily.base}\",\"marque-2\":\"{primitives.fontfamily.base}\"}}},\"family-multi\":{\"$value\":\"Open Sans\",\"$type\":\"fontFamily\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":\"Open Sans\",\"marque-2\":\"Roboto Mono\"}}}},\"easing\":{\"brand\":{\"$value\":[0,0,1,1],\"$type\":\"cubicBezier\",\"$extensions\":{\"com.ucm.axis\":\"brand-tokens\",\"com.ucm.modes\":{\"marque1\":[0,0,1,1],\"marque-2\":[0.4,0,0.2,1]}}}}},\"semantic\":{\"text\":{\"weight\":{\"$value\":\"{brand-tokens.typography.heading-weight}\",\"$type\":\"number\"}},\"broken\":{\"color\":{\"$value\":null,\"$type\":\"color\"}},\"fontweight\":{\"broken\":{\"$value\":null,\"$type\":\"string\"},\"loop-a\":{\"$value\":\"{semantic.fontweight.loop-b}\",\"$type\":\"string\"},\"loop-b\":{\"$value\":\"{semantic.fontweight.loop-a}\",\"$type\":\"string\"}},\"lineheight\":{\"base\":{\"$value\":\"{primitives.dimensions.4}\",\"$type\":\"dimension\"}},\"spacing\":{\"chain\":{\"$value\":\"{brand-tokens.radius.base}\",\"$type\":\"dimension\"}},\"motion\":{\"duration\":{\"$value\":\"{primitives.timing.fast}\",\"$type\":\"duration\"},\"easing\":{\"$value\":\"{primitives.easing.overshoot}\",\"$type\":\"cubicBezier\"},\"broken-easing\":{\"$value\":null,\"$type\":\"cubicBezier\"}}},\"keys\":{\"__proto__\":{\"primary\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"$type\":\"color\",\"$extensions\":{\"com.ucm.axis\":\"keys\",\"com.ucm.modes\":{\"constructor\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"__proto__\":{\"colorSpace\":\"srgb\",\"components\":[0,1,0],\"alpha\":1},\"prototype\":{\"colorSpace\":\"srgb\",\"components\":[0,0,1],\"alpha\":1}}}}},\"constructor\":{\"primary\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"$type\":\"color\",\"$extensions\":{\"com.ucm.axis\":\"keys\",\"com.ucm.modes\":{\"constructor\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"__proto__\":{\"colorSpace\":\"srgb\",\"components\":[0,1,0],\"alpha\":1},\"prototype\":{\"colorSpace\":\"srgb\",\"components\":[0,0,1],\"alpha\":1}}}}},\"prototype\":{\"primary\":{\"$value\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"$type\":\"color\",\"$extensions\":{\"com.ucm.axis\":\"keys\",\"com.ucm.modes\":{\"constructor\":{\"colorSpace\":\"srgb\",\"components\":[1,0,0],\"alpha\":1},\"__proto__\":{\"colorSpace\":\"srgb\",\"components\":[0,1,0],\"alpha\":1},\"prototype\":{\"colorSpace\":\"srgb\",\"components\":[0,0,1],\"alpha\":1}}}}},\"value\":{\"primary\":{\"$value\":{\"value\":1,\"unit\":\"px\"},\"$type\":\"dimension\",\"$extensions\":{\"com.ucm.axis\":\"keys\",\"com.ucm.modes\":{\"constructor\":{\"value\":1,\"unit\":\"px\"},\"__proto__\":{\"value\":2,\"unit\":\"px\"},\"prototype\":{\"value\":3,\"unit\":\"px\"}}}}},\"type\":{\"primary\":{\"$value\":{\"value\":1,\"unit\":\"px\"},\"$type\":\"dimension\",\"$extensions\":{\"com.ucm.axis\":\"keys\",\"com.ucm.modes\":{\"constructor\":{\"value\":1,\"unit\":\"px\"},\"__proto__\":{\"value\":2,\"unit\":\"px\"},\"prototype\":{\"value\":3,\"unit\":\"px\"}}}}}}}");

test('fichierDeVariables ne change que les opacités et la version, feuille par feuille', async () => {
  const fichier = fichierDeVariables();
  const apres = JSON.parse((await exporterLeFichier({ fichier })).content);
  assert.equal(avant.$extensions['com.ucm.formatVersion'], 2);
  assert.equal(apres.$extensions['com.ucm.formatVersion'], 4);
  const anciennes = indexerTokensDtcg(avant) as Map<string, Record<string, unknown>>;
  const nouvelles = indexerTokensDtcg(apres);
  assert.deepEqual([...nouvelles.keys()], [...anciennes.keys()]);
  for (const [chemin, feuille] of anciennes) {
    const attendue = chemin === 'primitives.opacity.disabled' ? { ...feuille, $value: 0.004 } : feuille;
    assert.deepEqual(nouvelles.get(chemin), attendue, chemin);
  }
  assert.deepEqual({ ...apres.$extensions, 'com.ucm.formatVersion': 2 }, avant.$extensions);
});

test('H9 : un axe écarté lit $value, pas l’unique entrée aliasOpacity d’un autre mode', () => {
  const vert = { colorSpace: 'srgb', components: [0, 1, 0], alpha: 1 };
  const document = {
    $extensions: { 'com.ucm.formatVersion': 4, 'com.ucm.axes': {} },
    tokens: {
      bleu: { $type: 'color', $value: { colorSpace: 'srgb', components: [0, 0, 1], alpha: 1 } },
      // Sans `com.ucm.axis`, comme après un axe écarté : `$value` est le mode par défaut, l'entrée décrit « dark ».
      teinte: { $type: 'color', $value: vert, $extensions: {
        'com.ucm.modes': { light: vert, dark: { colorSpace: 'srgb', components: [0, 0, 1], alpha: 0.3 } },
        'com.ucm.aliasOpacity': { dark: { reference: '{tokens.bleu}', opacity: 0.3 } },
      } },
    },
  };
  assert.deepEqual(valeurFinale(document, 'tokens.teinte', {}), vert);
});

