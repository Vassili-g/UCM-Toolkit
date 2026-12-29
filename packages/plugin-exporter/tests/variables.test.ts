/**
 * Tests du module de nommage commun aux deux commandes.
 *
 * L'enjeu central est ici : `normalizeName()` a plusieurs entrées pour une
 * sortie, donc deux variables Figma peuvent se disputer un nom de token. Si
 * les deux commandes ne tranchent pas de la même façon, un contrat cite un
 * token dont la valeur appartient à une autre variable : une couleur fausse
 * qui traverse tous les garde-fous, puisque le token existe bel et bien.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { localisationsDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import {
  collisionWarnings,
  firstVariableAlias,
  indexVariables,
  joinTokenPath,
  variableAliases,
  VariableNameResolver,
} from 'ucm-plugin-socle/src/composant/variables';

const collection = (id: string, name: string) =>
  ({ id, name }) as unknown as VariableCollection;
const variable = (id: string, name: string, collectionId: string) =>
  ({ id, name, variableCollectionId: collectionId }) as unknown as Variable;

/** Stub minimal de l'API Figma : le résolveur n'en utilise que ces deux appels. */
function stubFigma(variables: Variable[], collections: VariableCollection[]) {
  const previous = (globalThis as { figma?: unknown }).figma;
  const variableById = new Map(variables.map((entry) => [entry.id, entry]));
  const collectionById = new Map(collections.map((entry) => [entry.id, entry]));
  let appels = 0;
  (globalThis as { figma?: unknown }).figma = {
    variables: {
      getVariableByIdAsync: async (id: string) => {
        appels += 1;
        return variableById.get(id) ?? null;
      },
      getVariableCollectionByIdAsync: async (id: string) => collectionById.get(id) ?? null,
    },
  };
  return {
    appels: () => appels,
    restaurer: () => {
      (globalThis as { figma?: unknown }).figma = previous;
    },
  };
}

test('indexVariables départage deux collections qui donnent le même nom normalisé', () => {
  // Cas non évident : la collision ne vient pas des variables mais des
  // collections, « Brand Tokens » et « brand-tokens » donnant le même préfixe.
  const premiere = variable('v1', 'primary', 'c1');
  const seconde = variable('v2', 'primary', 'c2');

  const index = indexVariables(
    [premiere, seconde],
    new Map([
      ['c1', collection('c1', 'Brand Tokens')],
      ['c2', collection('c2', 'brand-tokens')],
    ]),
  );

  assert.deepEqual([...index.variableByPath.keys()], ['brand-tokens.primary']);
  assert.equal(index.ambiguous.get('v2')?.path, 'brand-tokens.primary');
});

test('indexVariables refuse une collision feuille/groupe quel que soit l’ordre Figma', () => {
  const feuille = variable('leaf', 'Foo', 'c');
  const enfant = variable('child', 'Foo/Bar', 'c');
  const collections = new Map([['c', collection('c', 'Brand')]]);

  const feuilleDabord = indexVariables([feuille, enfant], collections);
  assert.deepEqual([...feuilleDabord.variableByPath.keys()], ['brand.foo']);
  assert.equal(feuilleDabord.pathById.has('child'), false);
  assert.deepEqual(feuilleDabord.ambiguous.get('child'), {
    name: 'Foo/Bar',
    owner: 'Foo',
    path: 'brand.foo.bar',
    ownerPath: 'brand.foo',
    kind: 'leaf-group',
  });

  const enfantDabord = indexVariables([enfant, feuille], collections);
  assert.deepEqual([...enfantDabord.variableByPath.keys()], ['brand.foo.bar']);
  assert.equal(enfantDabord.pathById.has('leaf'), false);
  assert.deepEqual(enfantDabord.ambiguous.get('leaf'), {
    name: 'Foo',
    owner: 'Foo/Bar',
    path: 'brand.foo',
    ownerPath: 'brand.foo.bar',
    kind: 'leaf-group',
  });
});

test('le résolveur ne produit jamais un alias vers la variable écartée d’une collision feuille/groupe', async () => {
  const feuille = variable('leaf', 'Foo', 'c');
  const enfant = variable('child', 'Foo/Bar', 'c');
  const collections = [collection('c', 'Brand')];
  const figmaStub = stubFigma([feuille, enfant], collections);

  try {
    const index = indexVariables([feuille, enfant], new Map([['c', collections[0]]]));
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ index, warnings });

    assert.equal(
      await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'child' } as VariableAlias),
      null,
    );
    assert.equal(figmaStub.appels(), 0);
    assert.match(warnings[0], /ne peuvent pas coexister : l'un sert de groupe à l'autre/);
  } finally {
    figmaStub.restaurer();
  }
});

test('le résolveur refuse d’écrire une référence pour une variable ambiguë', async () => {
  const gagnante = variable('v1', 'Foo Bar', 'c');
  const perdante = variable('v2', 'foo-bar', 'c');
  const collections = [collection('c', 'Brand')];
  const figmaStub = stubFigma([gagnante, perdante], collections);

  try {
    const index = indexVariables([gagnante, perdante], new Map([['c', collections[0]]]));
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ index, warnings });

    const surLaGagnante = await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'v1' } as VariableAlias);
    const surLaPerdante = await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'v2' } as VariableAlias);

    // La gagnante garde son nom : c'est bien elle que porte `tokens.json`.
    assert.equal(surLaGagnante, 'brand.foo-bar');
    // La perdante n'en obtient aucun : écrire « brand.foo-bar » ici peindrait
    // le calque avec la valeur de sa rivale.
    assert.equal(surLaPerdante, null);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /« foo-bar » : son nom donne le même token « brand\.foo-bar » que la variable « Foo Bar »/);
  } finally {
    figmaStub.restaurer();
  }
});

test('le résolveur ne signale une variable ambiguë qu’une fois, même liée partout', async () => {
  const gagnante = variable('v1', 'Foo Bar', 'c');
  const perdante = variable('v2', 'foo-bar', 'c');
  const collections = [collection('c', 'Brand')];
  const figmaStub = stubFigma([gagnante, perdante], collections);

  try {
    const index = indexVariables([gagnante, perdante], new Map([['c', collections[0]]]));
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ index, warnings });
    const alias = { type: 'VARIABLE_ALIAS', id: 'v2' } as VariableAlias;

    await Promise.all([resolver.resolve(alias), resolver.resolve(alias), resolver.resolve(alias)]);

    // Un composant lie la même variable des dizaines de fois : le cache du
    // résolveur doit valoir aussi pour le message.
    assert.equal(warnings.length, 1);
  } finally {
    figmaStub.restaurer();
  }
});

test('le résolveur sert l’index sans appeler l’API, et garde l’API pour les bibliothèques', async () => {
  const locale = variable('v1', 'Primary/default', 'c');
  const collections = [collection('c', 'Brand')];
  const figmaStub = stubFigma([locale], collections);

  try {
    const index = indexVariables([locale], new Map([['c', collections[0]]]));
    const resolver = new VariableNameResolver({ index });

    assert.equal(
      await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'v1' } as VariableAlias),
      'brand.primary.default',
    );
    // Variable locale : lue dans l'index, sans aller-retour.
    assert.equal(figmaStub.appels(), 0);

    // Variable d'une bibliothèque partagée : absente de l'index, donc résolue
    // par l'API, ce chemin ne doit surtout pas disparaître.
    await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'distante' } as VariableAlias);
    assert.equal(figmaStub.appels(), 1);
  } finally {
    figmaStub.restaurer();
  }
});

test('le résolveur signale une variable liée introuvable une seule fois avec son contexte', async () => {
  const figmaStub = stubFigma([], []);

  try {
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ warnings });
    const missing = { type: 'VARIABLE_ALIAS', id: 'VariableID:deleted' } as VariableAlias;

    const resolved = await Promise.all([
      resolver.resolve(missing, { nodeName: 'Ancien fond', field: 'remplissage' }),
      resolver.resolve(missing, { nodeName: 'Autre calque', field: 'strokes' }),
      resolver.resolve(missing, { nodeName: 'Troisième calque', field: 'remplissage' }),
    ]);

    assert.deepEqual(resolved, [null, null, null]);
    assert.equal(figmaStub.appels(), 1);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Variable introuvable/);
    assert.match(warnings[0], /Ancien fond/);
    assert.match(warnings[0], /remplissage/);
    assert.match(warnings[0], /Reliez de nouveau une variable existante/);
  } finally {
    figmaStub.restaurer();
  }
});

test('le résolveur ne fabrique pas un chemin sans collection pour une variable distante', async () => {
  const distante = variable('remote', 'Primary/default', 'collection-missing');
  const figmaStub = stubFigma([distante], []);

  try {
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ warnings });

    const resolved = await resolver.resolve(
      { type: 'VARIABLE_ALIAS', id: 'remote' } as VariableAlias,
      { nodeName: 'Fond', field: 'remplissage' },
    );

    assert.equal(resolved, null);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /sa collection est introuvable/);
    assert.match(warnings[0], /Primary\/default/);
  } finally {
    figmaStub.restaurer();
  }
});

test('joinTokenPath ajoute la collection une seule fois', () => {
  assert.equal(joinTokenPath('Components', 'button/primary'), 'components.button.primary');
  assert.equal(
    joinTokenPath('Brand Tokens', 'Brand Tokens/Primary/default'),
    'brand-tokens.primary.default',
  );
});

/**
 * Figma accepte `$test` et `{test}` comme noms de collection. Tel quel, le
 * premier sort de l'index du kit, qui lit un `$` de tête comme une métadonnée
 * de groupe, et le second coupe la référence `{…}` qu'un contrat écrit.
 */
test('joinTokenPath retire d’un nom de collection les accolades et les $ de tête', () => {
  for (const nom of ['$Brand', '{Brand}', '{$Brand}', '$$Brand', 'Br{an}d', '.Brand', 'Brand.']) {
    assert.equal(joinTokenPath(nom, 'color/primary'), 'brand.color.primary', nom);
  }
  assert.equal(joinTokenPath('$', 'color/primary'), 'color.primary');
  assert.equal(joinTokenPath('$Brand', 'Brand/primary'), 'brand.primary');
});

test('joinTokenPath rend inchangé un nom déjà citable', () => {
  // Un `$` qui n'ouvre pas le segment ne masque rien, et la virgule d'un nom
  // réel reste au consommateur, qui la projette par `tokenCssVariable`.
  assert.equal(joinTokenPath('Brand$', 'color/primary'), 'brand$.color.primary');
  assert.equal(joinTokenPath('Layouts', 'sizing/0,5'), 'layouts.sizing.0,5');
});

test('l’index et le résolveur donnent le même chemin citable, variable locale ou distante', async () => {
  const locale = variable('locale', 'color/primary', 'dollar');
  const distante = variable('distante', 'color/secondary', 'accolades');
  const collections = [collection('dollar', '$Brand'), collection('accolades', '{Brand}')];
  const figmaStub = stubFigma([locale, distante], collections);

  try {
    const index = indexVariables([locale], new Map([['dollar', collections[0]]]));
    const resolver = new VariableNameResolver({ index });

    assert.equal(index.pathById.get('locale'), 'brand.color.primary');
    assert.equal(
      await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'locale' } as VariableAlias),
      'brand.color.primary',
    );
    // Absente de l'index : le résolveur passe par l'API, puis par le même assemblage.
    assert.equal(
      await resolver.resolve({ type: 'VARIABLE_ALIAS', id: 'distante' } as VariableAlias),
      'brand.color.secondary',
    );
  } finally {
    figmaStub.restaurer();
  }
});

test('deux collections que le nettoyage rejoint se disputent un token, et l’index le signale', () => {
  const premiere = variable('v1', 'color/primary', 'dollar');
  const seconde = variable('v2', 'color/primary', 'nue');

  const index = indexVariables(
    [premiere, seconde],
    new Map([
      ['dollar', collection('dollar', '$Brand')],
      ['nue', collection('nue', 'Brand')],
    ]),
  );

  assert.deepEqual([...index.variableByPath.keys()], ['brand.color.primary']);
  assert.equal(index.ambiguous.get('v2')?.path, 'brand.color.primary');
  assert.equal(collisionWarnings(index).length, 1);
});

test('variableAliases accepte les bindings scalaires et multiples', () => {
  const alias = { type: 'VARIABLE_ALIAS', id: 'VariableID:1' } as VariableAlias;
  assert.deepEqual(variableAliases(alias), [alias]);
  assert.deepEqual(variableAliases([alias]), [alias]);
  assert.equal(firstVariableAlias(undefined), null);
  assert.equal(firstVariableAlias([alias]), alias);
});

test('une variable du même nom que sa collection reçoit un point et aucune référence, locale ou de library', async () => {
  const locale = variable('v1', 'Brand', 'c');
  const distante = variable('v2', 'Brand', 'c');
  const collections = [collection('c', 'Brand')];
  const figmaStub = stubFigma([locale, distante], collections);
  try {
    const index = indexVariables([locale], new Map([['c', collections[0]]]));
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ index, warnings });
    for (const [rang, id] of ['v1', 'v2'].entries()) {
      assert.equal(await resolver.resolve({ type: 'VARIABLE_ALIAS', id } as VariableAlias), null);
      assert.equal(warnings.length, rang + 1);
      assert.match(warnings[rang], /« Brand » : son token « brand » n'a qu'un seul mot.*Ajoutez un mot au nom de la variable, par exemple « Brand\/default »/s);
    }
  } finally {
    figmaStub.restaurer();
  }
});

test('chaque refus du résolveur qui nomme un layer mène à ce layer', async () => {
  const collections = [collection('c', 'Brand')];
  const cas: { nom: string; variables: Variable[]; collections: VariableCollection[]; visee: string }[] = [
    { nom: 'variable introuvable', variables: [], collections: [], visee: 'absente' },
    { nom: 'deux variables du même chemin', variables: [variable('v1', 'Foo Bar', 'c'), variable('v2', 'foo-bar', 'c')], collections, visee: 'v2' },
    { nom: 'collection introuvable', variables: [variable('v3', 'Primary/default', 'collection-absente')], collections: [], visee: 'v3' },
    { nom: 'token d’un seul mot', variables: [variable('v4', 'Brand', 'c')], collections, visee: 'v4' },
  ];
  for (const { nom, variables, collections: lues, visee } of cas) {
    const { restaurer } = stubFigma(variables, lues);
    try {
      const warnings: string[] = [];
      const index = lues.length ? { index: indexVariables(variables, new Map(lues.map((lue) => [lue.id, lue]))) } : {};
      const resolu = await new VariableNameResolver({ ...index, warnings }).resolve({ type: 'VARIABLE_ALIAS', id: visee } as VariableAlias, { nodeName: 'Fond', nodeId: '1:2', field: 'fill' });
      assert.equal(resolu, null, nom);
      assert.equal(warnings.length, 1, nom);
      assert.match(warnings[0], /« Fond »/, nom);
      assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['1:2'], nom);
    } finally {
      restaurer();
    }
  }
});

// Régression de l'audit analyse-du-composant-socle-014 : l'index ne tient que les variables locales.
test('une variable de library au chemin d’une locale, ou de l’un de ses groupes, ne reçoit aucun token', async () => {
  const locale = variable('locale', 'surface/default', 'c-locale');
  const meme = variable('VariableID:cle/1', 'surface/default', 'c-distante');
  const groupe = variable('VariableID:cle/2', 'surface/default/hover', 'c-distante');
  const libre = variable('VariableID:cle/3', 'surface/raised', 'c-distante');
  const collections = [collection('c-locale', 'Brand'), collection('c-distante', 'Brand')];
  const figmaStub = stubFigma([locale, meme, groupe, libre], collections);
  try {
    const index = indexVariables([locale], new Map([['c-locale', collections[0]]]));
    const warnings: string[] = [];
    const resolver = new VariableNameResolver({ index, warnings });
    const resoudre = (id: string) => resolver.resolve({ type: 'VARIABLE_ALIAS', id } as VariableAlias, { nodeName: 'Fond', field: 'fills' });
    assert.equal(await resoudre(meme.id), null);
    assert.match(warnings[0], /même token « brand\.surface\.default » que la variable « surface\/default »/);
    assert.equal(await resoudre(groupe.id), null);
    assert.match(warnings[1], /l'un sert de groupe/);
    assert.equal(await resoudre(libre.id), 'brand.surface.raised');
    assert.equal(await resoudre(locale.id), 'brand.surface.default');
    assert.equal(warnings.length, 2);
  } finally {
    figmaStub.restaurer();
  }
});
