/**
 * Figma rend un alias de couleur porteur de sa propre opacité sous la forme
 * `{ color: VariableAlias, opacity: 0..100 }`, absente des typings de l'API.
 * Relevée sur un vrai fichier : 16 valeurs d'une collection de thème.
 *
 * L'export publie la couleur finale en `$value`, et la référence avec son
 * opacité dans `$extensions["com.ucm.aliasOpacity"]`, par nom de mode.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { cssDeStyleDictionary, defautsDuCss, refusDeLaCli } from './aides/acceptationDesTokens';
import { alias, collection, exporterLeFichier, fichierDeVariables, rgba, variable } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';

const CLE = 'com.ucm.aliasOpacity';

const aliasAvecOpacite = (id: string, opacity: number) =>
  ({ color: alias(id), opacity }) as unknown as VariableValue;

type Couleur = { colorSpace: string; components: number[]; alpha: number };
type Feuille = { $value: Couleur | null; $type: string; $extensions?: Record<string, Record<string, { opacity?: number }>> };

/** La feuille qu'un export écrit à ce chemin pointé. */
async function feuilleExportee(fichier: FichierDeVariables, chemin: string) {
  const exporte = await exporterLeFichier({ fichier });
  let noeud = JSON.parse(exporte.content);
  for (const segment of chemin.split('.')) noeud = noeud[segment];
  return { exporte, feuille: noeud as Feuille };
}

/** Compare deux alphas au produit flottant près. */
function assertAlpha(reel: number | undefined, attendu: number) {
  assert.ok(reel !== undefined && Math.abs(reel - attendu) < 1e-12, `alpha ${reel}, attendu ${attendu}`);
}

const GRIS = [0.9, 0.92, 0.95];

test('un alias de couleur avec opacité ne publie pas une couleur vide', async () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { exporte, feuille } = await feuilleExportee({
    collections: [primitives, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 1)]),
      variable(theme, 'fond', 'background/container', 'COLOR', [aliasAvecOpacite('gris', 70)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  assert.deepEqual(feuille.$value, { colorSpace: 'srgb', components: GRIS, alpha: 0.7 });
  assert.deepEqual(feuille.$extensions, { [CLE]: { 'mode-1': { reference: '{primitives.grey.50}', opacity: 0.7 } } });
  assert.deepEqual(exporte.warnings, []);
});

test('l’alpha de la couleur littérale se multiplie par l’opacité de l’alias', async () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { feuille } = await feuilleExportee({
    collections: [primitives, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 0.5)]),
      variable(theme, 'fond', 'background/container', 'COLOR', [aliasAvecOpacite('gris', 70)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  assert.deepEqual(feuille.$value?.components, GRIS);
  assertAlpha(feuille.$value?.alpha, 0.35);
  assert.equal(feuille.$extensions?.[CLE]['mode-1'].opacity, 0.7);
});

test('une chaîne multiplie les opacités rencontrées, et chaque feuille ne note que la sienne', async () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const fichier: FichierDeVariables = {
    collections: [primitives, semantique, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 0.8)]),
      variable(semantique, 'simple', 'surface/plain', 'COLOR', [alias('gris')]),
      variable(semantique, 'voile', 'surface/veil', 'COLOR', [aliasAvecOpacite('gris', 40)]),
      variable(theme, 'par-simple', 'background/by-plain', 'COLOR', [aliasAvecOpacite('simple', 50)]),
      variable(theme, 'par-voile', 'background/by-veil', 'COLOR', [aliasAvecOpacite('voile', 50)]),
    ],
    textStyles: [],
  };

  const parSimple = await feuilleExportee(fichier, 'theme.background.by-plain');
  assertAlpha(parSimple.feuille.$value?.alpha, 0.4);
  assert.deepEqual(parSimple.feuille.$extensions, {
    [CLE]: { 'mode-1': { reference: '{semantic.surface.plain}', opacity: 0.5 } },
  });

  const parVoile = await feuilleExportee(fichier, 'theme.background.by-veil');
  assertAlpha(parVoile.feuille.$value?.alpha, 0.8 * 0.4 * 0.5);
  assert.deepEqual(parVoile.feuille.$extensions, {
    [CLE]: { 'mode-1': { reference: '{semantic.surface.veil}', opacity: 0.5 } },
  });

  // L'alias simple garde sa référence, et l'alias avec opacité du milieu sa propre extension.
  const simple = await feuilleExportee(fichier, 'semantic.surface.plain');
  assert.equal(simple.feuille.$value, '{primitives.grey.50}');
  assert.equal(simple.feuille.$extensions, undefined);
  const voile = await feuilleExportee(fichier, 'semantic.surface.veil');
  assertAlpha(voile.feuille.$value?.alpha, 0.32);
  assert.equal(voile.feuille.$extensions?.[CLE]['mode-1'].opacity, 0.4);
});

/** Un thème Light/Dark dont chaque mode cite une même variable, avec deux opacités. */
function themeParModes(modesDeLaCible: string[], defautDeLaCible?: string): FichierDeVariables {
  const primitives = collection('primitives', 'Primitives', modesDeLaCible, defautDeLaCible);
  const theme = collection('theme', 'Theme', ['Light', 'Dark']);
  const teintes = [rgba(0.9, 0.92, 0.95, 1), rgba(0.1, 0.12, 0.15, 1)];
  return {
    collections: [primitives, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', teintes),
      variable(theme, 'fond', 'background/container', 'COLOR', [
        aliasAvecOpacite('gris', 70),
        aliasAvecOpacite('gris', 40),
      ]),
    ],
    textStyles: [],
  };
}

test('chaque mode d’un thème suit le mode homonyme de sa cible, avec sa propre opacité', async () => {
  const { exporte, feuille } = await feuilleExportee(themeParModes(['Light', 'Dark']), 'theme.background.container');

  const modes = feuille.$extensions?.['com.ucm.modes'] as unknown as Record<string, Couleur>;
  assert.deepEqual(modes.light.components, GRIS);
  assertAlpha(modes.light.alpha, 0.7);
  assert.deepEqual(modes.dark.components, [0.1, 0.12, 0.15]);
  assertAlpha(modes.dark.alpha, 0.4);
  assert.deepEqual(feuille.$value, modes.light);
  assert.deepEqual(feuille.$extensions?.[CLE], {
    light: { reference: '{primitives.grey.50}', opacity: 0.7 },
    dark: { reference: '{primitives.grey.50}', opacity: 0.4 },
  });
  assert.deepEqual(Object.keys(feuille.$extensions ?? {}).at(-1), CLE, 'la clé arrive en dernier');
  assert.deepEqual(exporte.warnings, []);
});

test('une cible sans mode homonyme donne son mode par défaut aux deux modes du thème', async () => {
  const { feuille } = await feuilleExportee(themeParModes(['Base', 'Accent'], 'Accent'), 'theme.background.container');

  const modes = feuille.$extensions?.['com.ucm.modes'] as unknown as Record<string, Couleur>;
  assert.deepEqual(modes.light.components, [0.1, 0.12, 0.15]);
  assertAlpha(modes.light.alpha, 0.7);
  assert.deepEqual(modes.dark.components, [0.1, 0.12, 0.15]);
  assertAlpha(modes.dark.alpha, 0.4);
});

test('le mode homonyme se compare sur le nom normalisé : « light mode » n’est pas « Light »', async () => {
  const { feuille } = await feuilleExportee(themeParModes(['light mode', 'Dark']), 'theme.background.container');

  // « Light » n'a pas d'homonyme dans « light mode » : mode par défaut, le premier.
  const modes = feuille.$extensions?.['com.ucm.modes'] as unknown as Record<string, Couleur>;
  assert.deepEqual(modes.light.components, GRIS);
  // « Dark » trouve son homonyme.
  assert.deepEqual(modes.dark.components, [0.1, 0.12, 0.15]);
});

test('une opacité de 0 donne un alpha de 0 et reste notée', async () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { feuille } = await feuilleExportee({
    collections: [primitives, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 1)]),
      variable(theme, 'fond', 'background/container', 'COLOR', [aliasAvecOpacite('gris', 0)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  assert.deepEqual(feuille.$value, { colorSpace: 'srgb', components: GRIS, alpha: 0 });
  assert.deepEqual(feuille.$extensions, { [CLE]: { 'mode-1': { reference: '{primitives.grey.50}', opacity: 0 } } });
});

test('une cible absente de l’export donne null, une référence nulle et un constat', async () => {
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { exporte, feuille } = await feuilleExportee({
    collections: [theme],
    variables: [
      variable(theme, 'fond', 'background/container', 'COLOR', [aliasAvecOpacite('de-la-library', 70)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  assert.equal(feuille.$value, null);
  assert.deepEqual(feuille.$extensions, { [CLE]: { 'mode-1': { reference: null, opacity: 0.7 } } });
  assert.equal(
    exporte.warnings.filter((message) => message.includes('background/container') && message.includes('introuvable')).length,
    1,
    exporte.warnings.join('\n'),
  );
});

test('un maillon de la chaîne absent de l’export donne null, et le maillon fautif est nommé', async () => {
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { exporte, feuille } = await feuilleExportee({
    collections: [semantique, theme],
    variables: [
      variable(semantique, 'simple', 'surface/plain', 'COLOR', [alias('de-la-library')]),
      variable(theme, 'fond', 'background/container', 'COLOR', [aliasAvecOpacite('simple', 70)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  assert.equal(feuille.$value, null);
  assert.deepEqual(feuille.$extensions, { [CLE]: { 'mode-1': { reference: '{semantic.surface.plain}', opacity: 0.7 } } });
  assert.ok(exporte.warnings.some((message) => message.includes('surface/plain') && message.includes('introuvable')), exporte.warnings.join('\n'));
});

test('un cycle d’alias avec opacité donne null sans boucler', async () => {
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const { feuille } = await feuilleExportee({
    collections: [theme],
    variables: [
      variable(theme, 'a', 'cycle/a', 'COLOR', [aliasAvecOpacite('b', 50)]),
      variable(theme, 'b', 'cycle/b', 'COLOR', [alias('a')]),
    ],
    textStyles: [],
  }, 'theme.cycle.a');

  assert.equal(feuille.$value, null);
});

test('une surcharge d’extension en alias avec opacité donne la couleur finale, sans entrée d’extension', async () => {
  const { extension } = await import('./fichierDeVariables');
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Light', 'Dark']);
  const marque = extension('marque', 'Marque', theme, theme, {
    fond: { 0: aliasAvecOpacite('gris', 30) },
  });
  const { feuille } = await feuilleExportee({
    collections: [primitives, theme, marque],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 1)]),
      variable(theme, 'fond', 'background/container', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)]),
    ],
    textStyles: [],
  }, 'theme.background.container');

  const surcharges = feuille.$extensions?.['com.ucm.extensions'] as unknown as Record<string, Record<string, Couleur>>;
  assert.deepEqual(surcharges.marque.light.components, GRIS);
  assertAlpha(surcharges.marque.light.alpha, 0.3);
  assert.equal(feuille.$extensions?.[CLE], undefined);
});

test('une feuille sans alias avec opacité ne porte pas la clé, et le fichier simulé ne la contient nulle part', async () => {
  const exporte = await exporterLeFichier();
  assert.ok(!exporte.content.includes(CLE), 'clé présente dans le fichier simulé');

  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const fichier: FichierDeVariables = {
    collections: [primitives, theme],
    variables: [
      variable(primitives, 'gris', 'grey/50', 'COLOR', [rgba(0.9, 0.92, 0.95, 1)]),
      variable(theme, 'simple', 'background/plain', 'COLOR', [alias('gris')]),
      variable(theme, 'voile', 'background/veil', 'COLOR', [aliasAvecOpacite('gris', 70)]),
    ],
    textStyles: [],
  };
  const { feuille } = await feuilleExportee(fichier, 'theme.background.plain');
  assert.equal(feuille.$value, '{primitives.grey.50}');
  assert.equal(feuille.$extensions, undefined);
  assert.equal((await feuilleExportee(fichier, 'primitives.grey.50')).feuille.$extensions, undefined);
});

test('le fichier d’un thème à deux modes passe la CLI et Style Dictionary sans défaut', async () => {
  const exporte = await exporterLeFichier({ fichier: themeParModes(['Light', 'Dark']) });
  assert.deepEqual(exporte.warnings, []);

  const document = JSON.parse(exporte.content);
  assert.deepEqual(await refusDeLaCli(document), []);

  const { css, erreur } = await cssDeStyleDictionary(exporte.content);
  assert.equal(erreur, null);
  assert.deepEqual(defautsDuCss(css!, document), []);
  assert.match(css!, /--theme-background-container:\s*rgba\(230, 235, 242, 0\.7\)/);
});

test('un fichier simulé n’est pas modifié par l’ajout d’un alias avec opacité sur une autre variable', async () => {
  const sans = await exporterLeFichier();
  const fichier = fichierDeVariables();
  const primitives = fichier.collections.find(({ id }) => id === 'primitives')!;
  fichier.variables.push(variable(primitives, 'voile', 'color/veil', 'COLOR', [aliasAvecOpacite('rouge', 50)]));
  const avec = JSON.parse((await exporterLeFichier({ fichier })).content);
  const avant = JSON.parse(sans.content);

  delete avec.primitives.color.veil;
  assert.deepEqual(avec, avant);
});
