/**
 * Les requêtes pures du modèle de propriétés et d'états : sur des entrées
 * fabriquées, sans double Figma, avec leurs points dans l'ordre, puis face à
 * l'ancien chemin sur les mêmes entrées.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import * as referentiel from '@ucm-kit/core/referentiel';

import {
  DEPENDANCES_DE_PROPRIETES_ET_ETATS,
  axeDEtatsDeclare,
  buildStateModel,
  extractContractPropertyModel,
  isStateProperty,
  lireLeModeleDEtats,
  lireLeModeleDeProprietes,
  normalizePropKey,
  pousserLesPoints,
  publierLesValeursPreferees,
  remplacerLesRequetesPourLeBanc,
  type DefinitionsDeProprietes,
} from '../src/composant/analyse/proprietesEtEtats';
import { collidingVariantAxes } from '../src/composant/contract/parsers';
import { buildVariantMatrix } from '../src/composant/contract/componentTree';
import { champsInvalidesDuContrat as champsInvalides } from '@ucm-kit/core/lecteurs';

/** La grammaire est un détail interne, absent du type public : la projection des props se lit en 10.3. */
const champsInvalidesDuContrat = champsInvalides as (contrat: unknown, grammaire: string) => string[];
import { partiesDe, phraseDe } from '../src/composant/contract/localisation';
import { modeleDEtatsAvant, modeleDeProprietesAvant } from './aides/cheminAvantLesRequetes';

/** Gèle l'entrée en profondeur : une requête qui l'écrirait lèverait en mode strict. */
function geler<T>(valeur: T): T {
  if (valeur && typeof valeur === 'object') {
    for (const enfant of Object.values(valeur)) geler(enfant);
    Object.freeze(valeur);
  }
  return valeur;
}

const definitions = (brut: unknown) => geler(brut) as DefinitionsDeProprietes;

/** Deux clés qui se confondent, un axe de tailles dont le nom est pris, une booléenne qui double « Disable ». */
const DEFINITIONS_EN_CONFLIT = definitions({
  'Icon Left#1:1': { type: 'TEXT', defaultValue: 'a' },
  'icon-left#1:2': { type: 'TEXT', defaultValue: 'b' },
  'Taille#1:3': { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Medium', 'Large'] },
  'size#1:4': { type: 'BOOLEAN', defaultValue: false },
  'State#1:5': { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Disable'] },
  'Disabled#1:6': { type: 'BOOLEAN', defaultValue: false },
});

test('le modèle de propriétés rend ses props et ses points dans l’ordre des déclarations', () => {
  const { modele, points } = lireLeModeleDeProprietes(DEFINITIONS_EN_CONFLIT);

  assert.deepEqual(Object.keys(modele.props), ['disabled', 'taille', 'iconLeft', 'size']);
  assert.deepEqual(modele.props.taille, { type: 'enum', values: ['small', 'medium', 'large'] });
  assert.deepEqual([...modele.publicVariantKeyByRawKey], [['taille', 'taille'], ['state', 'state']]);
  assert.deepEqual(points.map((point) => point.sujet), [
    'Propriété de variante « Taille »',
    'Propriétés de composant « Icon Left » et « icon-left »',
    'Propriété de composant « Disabled »',
  ]);
  assert.match(points[0].constat.manque, /ses valeurs sont des tailles, mais une autre propriété de composant porte déjà le nom « size »\./);
  assert.match(points[2].constat.manque, /« Disable », que le contrat publie sous le nom « disabled »/);
  assert.ok(points.every((point) => point.constat.famille === 'proprietes'));
});

test('le modèle d’états sépare les avertissements des termes tolérés, dans l’ordre des valeurs', () => {
  const { modele, points } = lireLeModeleDEtats(
    geler(['size', 'state']) as string[],
    geler([{ state: 'default' }, { state: 'loading' }, { state: 'hovered' }, { state: 'disabled' }]) as Array<Record<string, string>>,
  );

  assert.equal(modele?.axis, 'state');
  assert.deepEqual(Object.keys(modele?.states ?? {}), ['default', 'loading', 'hovered', 'disabled']);
  assert.deepEqual(modele?.states.loading, {});
  assert.deepEqual(modele?.precedence, ['disabled', 'hovered', 'default', 'loading']);
  assert.deepEqual(points.map((point) => [point.canal, point.constat.manque]), [
    ['avertissements', 'l\'état « loading » n\'est pas reconnu.'],
    ['notices', 'l’état « hovered » s’écrit « hover » dans le vocabulaire UCM.'],
  ]);
});

test('un axe État ou Etat est l’axe d’états : il quitte les props et le modèle d’états le publie ; Status reste une prop (E16.4)', () => {
  const { modele: statut } = lireLeModeleDeProprietes(definitions({
    'Status#1:1': { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] },
  }));
  assert.deepEqual(Object.keys(statut.props), ['status']);
  for (const nom of ['State', 'States', 'État', 'Etat']) {
    const { modele } = lireLeModeleDeProprietes(definitions({
      [`${nom}#1:1`]: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] },
    }));
    const cle = [...modele.publicVariantKeyByRawKey.keys()][0];
    assert.deepEqual(Object.keys(modele.props), [], nom);
    assert.equal(isStateProperty(cle), true, nom);

    const etats = lireLeModeleDEtats([cle], [{ [cle]: 'default' }, { [cle]: 'hover' }]);
    assert.deepEqual(etats.modele, { axis: cle, states: { default: {}, hover: { selector: ':hover' } }, precedence: ['hover', 'default'] }, nom);
  }
});

test('un jeu État=Défaut|Survol publie un modèle d’états, et signale ses valeurs inconnues', () => {
  const { modele } = lireLeModeleDeProprietes(definitions({
    'État#1:1': { type: 'VARIANT', defaultValue: 'Défaut', variantOptions: ['Défaut', 'Survol'] },
  }));
  const axe = [...modele.publicVariantKeyByRawKey.values()][0];
  const { modele: etats, points } = lireLeModeleDEtats([axe], [{ [axe]: 'défaut' }, { [axe]: 'survol' }]);

  assert.equal(etats?.axis, 'état');
  assert.deepEqual(Object.keys(etats?.states ?? {}), ['défaut', 'survol']);
  assert.deepEqual(points.map((point) => point.canal), ['avertissements', 'avertissements']);
});

test('sans axe d’états, le modèle d’états est nul et ne signale rien', () => {
  assert.deepEqual(lireLeModeleDEtats(['size'], [{ size: 'm' }]), { modele: null, points: [] });
});

test('pousserLesPoints écrit dans le canal reçu, un point à la fois, avec ses parties', () => {
  const { points } = lireLeModeleDeProprietes(DEFINITIONS_EN_CONFLIT);
  const canal: string[] = ['déjà là'];

  pousserLesPoints(canal, points);

  assert.equal(canal.length, 4);
  assert.equal(canal[0], 'déjà là');
  assert.deepEqual([...partiesDe(canal).keys()], canal.slice(1));
  assert.ok(canal[1].startsWith('Propriété de variante « Taille » : '));
  for (const [phrase, partie] of partiesDe(canal)) assert.equal(phraseDe(partie), phrase);
});

test('les dépendances déclarées nomment des constantes du référentiel qui existent', () => {
  for (const { referentiel: noms } of Object.values(DEPENDANCES_DE_PROPRIETES_ET_ETATS)) {
    for (const nom of noms) assert.ok(nom in referentiel, `${nom} n’est pas exporté par @ucm-kit/core/referentiel`);
  }
  assert.deepEqual(DEPENDANCES_DE_PROPRIETES_ET_ETATS.modeleDeProprietes.entrees, ['componentPropertyDefinitions']);
});

test('la même entrée donne le même résultat et les mêmes points, appel après appel', () => {
  assert.deepEqual(lireLeModeleDeProprietes(DEFINITIONS_EN_CONFLIT), lireLeModeleDeProprietes(DEFINITIONS_EN_CONFLIT));
});

/** Les entrées d'états de la comparaison : un axe reconnu, un axe inconnu, un terme toléré. */
const ENTREES_D_ETATS: Array<[string[], Array<Record<string, string>>]> = [
  [['state'], [{ state: 'default' }, { state: 'hover' }, { state: 'focus' }, { state: 'pressed' }, { state: 'disabled' }]],
  [['status', 'size'], [{ status: 'default', size: 's' }, { status: 'hovered', size: 'm' }, { status: 'constructor', size: 'l' }]],
  [['states'], [{ states: '__proto__' }, { states: 'press' }, { states: 'disable' }]],
  [['size'], [{ size: 's' }]],
  [['state'], []],
];

/** Les définitions de la comparaison : chaque type, chaque conflit, chaque ordre de déclaration. */
const DEFINITIONS_A_COMPARER: DefinitionsDeProprietes[] = [
  DEFINITIONS_EN_CONFLIT,
  definitions({}),
  definitions({
    kind: { type: 'BOOLEAN', defaultValue: true },
    Kind: { type: 'VARIANT', defaultValue: 'A', variantOptions: ['A', 'B'] },
  }),
  definitions({
    'State#1:1': { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] },
    'State#2:2': { type: 'BOOLEAN', defaultValue: true },
    'Label#3:3': { type: 'TEXT', defaultValue: 'Valider' },
    'Icon#3:4': { type: 'INSTANCE_SWAP', preferredValues: [{ type: 'COMPONENT', key: 'k' }] },
    'Contenu#3:5': { type: 'SLOT', defaultValue: true, preferredValues: [], description: 'zone', slotSettings: { orientation: 'row' } },
    'Taille#3:6': { type: 'VARIANT', defaultValue: 'S', variantOptions: ['Small', 'Medium'] },
    'Size#3:7': { type: 'VARIANT', defaultValue: 'x', variantOptions: ['x', 'y'] },
  }),
  definitions(JSON.parse(
    '{"constructor":{"type":"BOOLEAN","defaultValue":true},"__proto__":{"type":"TEXT","defaultValue":"x"}}',
  )),
];

test('le chemin d’avant et la requête rendent le même modèle, les mêmes messages et les mêmes parties dans le même ordre', () => {
  for (const entree of DEFINITIONS_A_COMPARER) {
    const avantCanal: string[] = [];
    const apresCanal: string[] = [];
    const avant = modeleDeProprietesAvant(entree, avantCanal);
    const apres = extractContractPropertyModel(entree, apresCanal);
    assert.deepEqual(apres, avant);
    assert.deepEqual(apresCanal, avantCanal);
    assert.deepEqual([...partiesDe(apresCanal)], [...partiesDe(avantCanal)]);
  }
  for (const [axes, valeurs] of ENTREES_D_ETATS) {
    const avant = { warnings: [] as string[], notices: [] as string[] };
    const apres = { warnings: [] as string[], notices: [] as string[] };
    const modeleAvant = modeleDEtatsAvant(axes, valeurs, avant.warnings, avant.notices);
    const modeleApres = buildStateModel(axes, valeurs, apres.warnings, apres.notices);
    assert.deepEqual(modeleApres, modeleAvant);
    assert.deepEqual(apres, avant);
    assert.deepEqual([...partiesDe(apres.warnings)], [...partiesDe(avant.warnings)]);
    assert.deepEqual([...partiesDe(apres.notices)], [...partiesDe(avant.notices)]);
  }
});

test('sans canal notices, les termes tolérés suivent les avertissements dans le même canal, dans l’ordre de la requête', () => {
  const valeurs = [{ state: 'hovered' }, { state: 'loading' }];
  const avant: string[] = [];
  const apres: string[] = [];
  modeleDEtatsAvant(['state'], valeurs, avant);
  buildStateModel(['state'], valeurs, apres);

  assert.equal(apres.length, 2);
  assert.deepEqual(apres, avant);
  assert.match(apres[0], /s’écrit « hover »/);
  assert.match(apres[1], /« loading » n'est pas reconnu/);
});

test('une remplaçante du banc prend la place de la requête jusqu’à son retrait', () => {
  const vue: string[] = [];
  remplacerLesRequetesPourLeBanc({
    modeleDeProprietes: (entree, canal) => {
      vue.push('proprietes');
      return modeleDeProprietesAvant(entree, canal);
    },
    modeleDEtats: (axes, valeurs, avertissements, notices) => {
      vue.push('etats');
      return modeleDEtatsAvant(axes, valeurs, avertissements, notices);
    },
  });
  try {
    extractContractPropertyModel(definitions({}));
    buildStateModel(['state'], [{ state: 'default' }], []);
  } finally {
    remplacerLesRequetesPourLeBanc({});
  }
  extractContractPropertyModel(definitions({}));
  assert.deepEqual(vue, ['proprietes', 'etats']);
});

/**
 * Un double de `figma` qui ne connaît que `getNodeByIdAsync`, sur des nœuds
 * fabriqués. Toute page autre que celle du composant lève au chargement : la
 * résolution des noms n'en charge aucune.
 */
async function nomsDesDefauts(
  noeuds: Record<string, unknown>,
  definitionsBrutes: unknown,
  lieux: { surLaPage?: unknown[]; maitresDesInstances?: unknown[] } = {},
) {
  const { nomsDesDefautsDInstanceSwap } = await import('../src/composant/analyse/resultat');
  const global = globalThis as { figma?: unknown };
  const avant = global.figma;
  const autrePage = {
    loadAsync: async () => { throw new Error('page chargée'); },
    findAllWithCriteria: () => { throw new Error('page balayée'); },
  };
  global.figma = { getNodeByIdAsync: async (id: string) => noeuds[id] ?? null, root: { children: [autrePage] } };
  const page = { findAllWithCriteria: () => lieux.surLaPage ?? [] };
  const composant = {
    findAllWithCriteria: () => (lieux.maitresDesInstances ?? []).map((maitre) => ({
      getMainComponentAsync: async () => maitre,
    })),
  };
  try {
    return await nomsDesDefautsDInstanceSwap(definitionsBrutes as never, { page, composant } as never);
  } finally {
    global.figma = avant;
  }
}

const SWAP = (defaultValue: string) => ({ 'Icône#1:1': { type: 'INSTANCE_SWAP', defaultValue } });

for (const type of ['INSTANCE_SWAP', 'SLOT']) {
  test(`les valeurs préférées de ${type} nomment le composant résolu et gardent les clés`, async () => {
    const preferredValues = [
      { type: 'COMPONENT', key: 'cle-variante' },
      { type: 'COMPONENT', key: 'cle-seule' },
      { type: 'COMPONENT_SET', key: 'cle-jeu' },
      { type: 'COMPONENT', key: 'cle-absente' },
    ];
    const brutes = { 'Contenu#1:1': { type, preferredValues } };
    const noms = await nomsDesDefauts({}, brutes, {
      surLaPage: [
        { type: 'COMPONENT', key: 'cle-seule', name: 'Marque' },
        { type: 'COMPONENT_SET', key: 'cle-jeu', name: 'Symbole' },
      ],
      maitresDesInstances: [
        { type: 'COMPONENT', key: 'cle-variante', name: 'Size=Small', parent: { type: 'COMPONENT_SET', name: 'Signe' } },
      ],
    });
    const { modele } = lireLeModeleDeProprietes(definitions(brutes), noms);
    assert.deepEqual((Object.values(modele.props)[0] as { preferredValues?: unknown }).preferredValues, [
      { ...preferredValues[0], name: 'Signe' },
      { ...preferredValues[1], name: 'Marque' },
      { ...preferredValues[2], name: 'Symbole' },
      preferredValues[3],
    ]);
    assert.equal('name' in preferredValues[0], false);
  });
}

test('une valeur préférée de library posée dans une instance prend le nom de son jeu, sans charger de page', async () => {
  const brutes = { 'Contenu#1:1': { type: 'SLOT', preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-jeu-distant' }] } };
  const noms = await nomsDesDefauts({}, brutes, {
    maitresDesInstances: [{
      type: 'COMPONENT', key: 'cle-variante-distante', name: 'Tone=Info',
      parent: { type: 'COMPONENT_SET', key: 'cle-jeu-distant', name: 'Pastille' },
    }],
  });
  assert.equal(noms.get('cle-jeu-distant'), 'Pastille');
});

test('une valeur préférée hors de la page et des instances garde sa clé seule, sans charger de page', async () => {
  const brutes = { 'Contenu#1:1': { type: 'INSTANCE_SWAP', preferredValues: [{ type: 'COMPONENT', key: 'cle-ailleurs' }] } };
  const noms = await nomsDesDefauts({}, brutes, {
    surLaPage: [{ type: 'COMPONENT', key: 'cle-voisine', name: 'Voisin' }],
  });
  assert.equal(noms.has('cle-ailleurs'), false);
  const { modele } = lireLeModeleDeProprietes(definitions(brutes), noms);
  assert.deepEqual((Object.values(modele.props)[0] as { preferredValues?: unknown }).preferredValues,
    [{ type: 'COMPONENT', key: 'cle-ailleurs' }]);
});

test('E1. le défaut qui désigne un variant d’un component set publie le nom du set', async () => {
  const noms = await nomsDesDefauts(
    { '12:345': { type: 'COMPONENT', name: 'Size=Small', parent: { type: 'COMPONENT_SET', name: 'Icon' } } },
    SWAP('12:345'),
  );
  const { modele } = lireLeModeleDeProprietes(definitions(SWAP('12:345')), noms);
  assert.equal((Object.values(modele.props)[0] as { default?: string }).default, 'Icon');
});

test('E2. le défaut qui désigne un composant seul publie son nom', async () => {
  const noms = await nomsDesDefauts(
    { '12:346': { type: 'COMPONENT', name: 'Logo', parent: { type: 'PAGE', name: 'Page' } } },
    SWAP('12:346'),
  );
  const { modele } = lireLeModeleDeProprietes(definitions(SWAP('12:346')), noms);
  assert.equal((Object.values(modele.props)[0] as { default?: string }).default, 'Logo');
});

test('E3. un identifiant qui ne se résout pas ne publie aucun défaut', async () => {
  const noms = await nomsDesDefauts({}, SWAP('9:9'));
  const { modele } = lireLeModeleDeProprietes(definitions(SWAP('9:9')), noms);
  assert.ok(!('default' in Object.values(modele.props)[0]));
  assert.ok(!('default' in Object.values(lireLeModeleDeProprietes(definitions(SWAP('9:9'))).modele.props)[0]));
});

const NOMMEE = { type: 'COMPONENT', key: 'cle-nommee', name: 'Signe' } as const;
const SANS_NOM = { type: 'COMPONENT', key: 'cle-sans-nom' } as const;
const AUTRE_SANS_NOM = { type: 'COMPONENT_SET', key: 'cle-autre-sans-nom' } as const;

for (const type of ['instance-swap', 'slot'] as const) {
  test(`12.3. une prop ${type} ne publie que ses valeurs préférées nommées, et dit combien le contrat en omet`, () => {
    const props = { choix: { type, preferredValues: [SANS_NOM, NOMMEE, AUTRE_SANS_NOM] } } as never;
    const publiees = publierLesValeursPreferees(geler(props)) as Record<string, Record<string, unknown>>;
    assert.deepEqual(publiees.choix.preferredValues, [NOMMEE]);
    assert.equal(publiees.choix.preferredValuesOmitted, 2);
  });

  test(`12.3. une prop ${type} dont aucune valeur préférée n'est nommée n'a plus de liste, seulement le compte`, () => {
    const props = { choix: { type, preferredValues: [SANS_NOM, AUTRE_SANS_NOM] } } as never;
    const prop = (publierLesValeursPreferees(geler(props)) as Record<string, Record<string, unknown>>).choix;
    assert.deepEqual(prop, { type, preferredValuesOmitted: 2 });
    assert.equal('preferredValues' in prop, false);
  });

  test(`12.3. une prop ${type} dont toutes les valeurs préférées sont nommées n'a aucun compte`, () => {
    const props = { choix: { type, preferredValues: [NOMMEE] } } as never;
    const prop = (publierLesValeursPreferees(geler(props)) as Record<string, Record<string, unknown>>).choix;
    assert.deepEqual(prop, { type, preferredValues: [NOMMEE] });
    assert.equal('preferredValuesOmitted' in prop, false);
  });

  test(`12.3. une liste vide de ${type} n'est pas publiée et ne compte rien`, () => {
    const props = { choix: { type, preferredValues: [] } } as never;
    const prop = (publierLesValeursPreferees(geler(props)) as Record<string, Record<string, unknown>>).choix;
    assert.deepEqual(prop, { type });
  });
}

test('12.3. le tri laisse l\'ordre des champs, les autres props et l\'entrée intacts', () => {
  const props = geler({
    avant: { type: 'string', default: 'x' },
    choix: { type: 'slot', default: true, preferredValues: [SANS_NOM, NOMMEE], description: 'zone', settings: { minChildren: 1 } },
    apres: { type: 'instance-swap', default: 'Signe' },
  }) as never;
  const publiees = publierLesValeursPreferees(props) as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(publiees), ['avant', 'choix', 'apres']);
  assert.deepEqual(Object.keys(publiees.choix), ['type', 'default', 'preferredValues', 'description', 'settings', 'preferredValuesOmitted']);
  assert.equal(publiees.avant, (props as Record<string, unknown>).avant);
  assert.deepEqual((props as Record<string, Record<string, unknown>>).choix.preferredValues, [SANS_NOM, NOMMEE]);
});

test('12.3. une clé « __proto__ » reste une prop après le tri', () => {
  const props: Record<string, never> = {};
  Object.defineProperty(props, '__proto__', { value: { type: 'instance-swap', preferredValues: [SANS_NOM] }, enumerable: true, configurable: true, writable: true });
  const publiees = publierLesValeursPreferees(props);
  assert.deepEqual(Object.keys(publiees), ['__proto__']);
  assert.deepEqual(Object.getOwnPropertyDescriptor(publiees, '__proto__')?.value, { type: 'instance-swap', preferredValuesOmitted: 1 });
});

test('deux axes VARIANT « Étape #1 » et « Étape #2 » gardent deux clés distinctes', () => {
  assert.notEqual(normalizePropKey('Étape #1'), normalizePropKey('Étape #2'));
  const definitions = {
    'Étape #1': { type: 'VARIANT', defaultValue: 'A', variantOptions: ['A', 'B'] },
    'Étape #2': { type: 'VARIANT', defaultValue: 'C', variantOptions: ['C', 'D'] },
  } as unknown as DefinitionsDeProprietes;
  assert.equal(collidingVariantAxes(definitions), null);
});

test('deux propriétés TEXT « Item #1#4:5 » et « Item #2#4:6 » sont publiées toutes les deux, sans conflit', () => {
  const definitions = {
    'Item #1#4:5': { type: 'TEXT', defaultValue: 'a' },
    'Item #2#4:6': { type: 'TEXT', defaultValue: 'b' },
  } as unknown as DefinitionsDeProprietes;
  const { modele, points } = lireLeModeleDeProprietes(definitions);
  assert.equal(
    Object.keys(modele.props).length,
    2,
    JSON.stringify({ props: Object.keys(modele.props), points: points.map((p) => p.sujet) }),
  );
  assert.deepEqual(points, []);
});

test('de deux axes d’états, celui qui porte Disabled fait `stateModel` et `disabled` ; l’autre reste une prop', () => {
  const definitions = {
    State: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] },
    Etat: { type: 'VARIANT', defaultValue: 'Normal', variantOptions: ['Normal', 'Disabled'] },
  } as unknown as DefinitionsDeProprietes;
  const valeurs = ['default', 'hover'].flatMap((state) => ['normal', 'disabled'].map((etat) => ({ state, etat })));
  const { modele, points } = lireLeModeleDeProprietes(definitions);
  assert.deepEqual(modele.props, { disabled: { type: 'boolean', default: false }, state: { type: 'enum', values: ['default', 'hover'] } });
  assert.deepEqual(points, []);
  assert.equal(lireLeModeleDEtats(['state', 'etat'], valeurs).modele?.axis, 'etat');
});

test('deux axes de tailles se publient tous les deux : le premier sous « size », le second sous sa clé brute, sans point', () => {
  const { modele, points } = lireLeModeleDeProprietes(definitions({
    'Avatar size#1:1': { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Medium', 'Large'] },
    'Badge size#1:2': { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] },
  }));
  assert.deepEqual([...modele.publicVariantKeyByRawKey], [['avatarSize', 'size'], ['badgeSize', 'badgeSize']]);
  assert.deepEqual(modele.props.badgeSize, { type: 'enum', values: ['small', 'large'] });
  assert.deepEqual(points, []);
});

// Un axe « Disabled » hors de l'axe d'états garde sa clé publique : les props restent cohérentes avec variantAxes.
const axeEtat = { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover', 'Disabled'] } as const;
const axeDisabled = { type: 'VARIANT', defaultValue: 'False', variantOptions: ['False', 'True'] } as const;

function analyserUnAxeDisabled(definitions: Record<string, any>) {
  const axes = Object.entries(definitions).filter(([, definition]) => definition.type === 'VARIANT');
  const combinaisons = axes.reduce<Array<Record<string, string>>>((precedentes, [nom, definition]) =>
    precedentes.flatMap((valeurs) => definition.variantOptions.map((valeur: string) => ({ ...valeurs, [nom]: valeur }))), [{}]);
  const children = combinaisons.map((variantProperties, index) => ({
    id: `1:${index + 10}`, type: 'COMPONENT', children: [], variantProperties,
    name: Object.entries(variantProperties).map(([cle, valeur]) => `${cle}=${valeur}`).join(', '),
  }));
  const composant = {
    id: '1:1', type: 'COMPONENT_SET', name: 'Toggle', componentPropertyDefinitions: definitions,
    children, defaultVariant: children[0],
  };
  const { modele, points } = lireLeModeleDeProprietes(definitions);
  const { matrix } = buildVariantMatrix(composant as any, modele.publicVariantKeyByRawKey);
  const { modele: stateModel } = lireLeModeleDEtats(matrix.axes, matrix.variants.map(({ values }) => values), axeDEtatsDeclare(definitions));
  const projection = { props: modele.props, structure: { variantAxes: matrix.axes }, stateModel };
  // La projection isole la cohérence des props ; les autres blocs ne sont pas assemblés par ces lecteurs.
  const erreursDeProps = champsInvalidesDuContrat(projection, '10.3').filter((chemin: string) => chemin.startsWith('props.'));
  return { modele, matrix, points, erreursDeProps };
}

test('témoin : State et une propriété BOOLEAN Disabled donnent des props cohérentes', () => {
  const resultat = analyserUnAxeDisabled({ State: axeEtat, 'Disabled#1:2': { type: 'BOOLEAN', defaultValue: false } });
  assert.equal(resultat.modele.props.disabled.type, 'boolean');
  assert.deepEqual(resultat.matrix.axes, ['state']);
  assert.deepEqual(resultat.erreursDeProps, []);
});

for (const [ordre, definitions] of [
  ['State puis Disabled', { State: axeEtat, Disabled: axeDisabled }],
  ['Disabled puis State', { Disabled: axeDisabled, State: axeEtat }],
] as const) {
  test(`${ordre} : un export admis conserve un enum pour chaque axe hors états`, () => {
    // Un refus explicite de la collision satisfait aussi la précondition de cohérence.
    if (collidingVariantAxes(definitions as any)) return;
    const resultat = analyserUnAxeDisabled(definitions);
    assert.equal(resultat.matrix.variants.length, 6);
    assert.ok(resultat.matrix.axes.includes('disabled'));
    assert.deepEqual(resultat.erreursDeProps, [],
      `L'axe Disabled accepté par le garde produit une prop refusée par le kit : ${JSON.stringify(resultat.modele.props)}`);
  });
}
