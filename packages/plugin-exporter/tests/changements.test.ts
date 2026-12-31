/** Comparaison de publications inventées et mesure de l'aplati sur 3 000 variables. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS,
  EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SELECTION_TOKENS,
  EXTENSION_SURCHARGES_TOKENS, EXTENSION_VERSION_TOKENS, TOKENS_FORMAT_VERSION,
  type DocumentDeTokens, type TokenDeDocument, type SelectionDeTokens,
} from '@ucm-kit/core/format';
import { ecrireHexa, p3VersRgb8 } from 'ucm-couleur';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { fichierDeTaille } from './aides/fichierDeTaille';

const charger = () => import('../src/tokens/changements');
const couleur = (rouge: number) => ({ colorSpace: 'srgb' as const, components: [rouge, 0, 0] as [number, number, number], alpha: 1 });
function feuille(valeur: TokenDeDocument['$value'] = 8, id?: string, type: TokenDeDocument['$type'] = 'number'): TokenDeDocument {
  return { $type: type, $value: valeur, ...(id ? { $extensions: { [EXTENSION_ID_TOKENS]: id } } : {}) };
}
const document = (feuilles: Record<string, TokenDeDocument>): DocumentDeTokens => ({ theme: feuilles });
const typographieP47 = (taille: number | `{${string}}` = 18, graisse = 400) => ({
  fontFamily: 'Aurore', fontSize: typeof taille === 'number' ? { value: taille, unit: 'px' as const } : taille, fontWeight: graisse,
  lineHeight: 1.5, letterSpacing: { value: 0, unit: 'px' as const },
});
const texteP47 = (taille = 18, graisse = 400): DocumentDeTokens => ({ styles: { typography: {
  legende: feuille(typographieP47(taille, graisse), undefined, 'typography'),
} } });

test('P47 une taille changée garde le champ et les deux mesures', async () => {
  const lignes = await comparer(texteP47(), texteP47(20));
  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].champ, 'fontSize');
  assert.equal(lignes[0].avant?.c?.[''].fontSize.a, '18 px');
  assert.equal(lignes[0].apres?.c?.[''].fontSize.a, '20 px');
});

test('P47 deux champs changés donnent deux lignes', async () => {
  assert.deepEqual((await comparer(texteP47(), texteP47(20, 600))).map(l => l.champ), ['fontSize', 'fontWeight']);
});

test('P47 un style ajouté ou retiré garde sa nature', async () => {
  assert.deepEqual((await comparer({}, texteP47())).map(l => l.nature), ['nouvelle']);
  assert.deepEqual((await comparer(texteP47(), {})).map(l => l.nature), ['retiree']);
});

test('P47 un ancien aplati sans champs composés reste comparable', async () => {
  const { aplatirLesTokens, comparerLesTokens } = await charger();
  const ancien = aplatirLesTokens(texteP47());
  for (const feuille of ancien.f) delete feuille.c;
  assert.deepEqual(comparerLesTokens(ancien, aplatirLesTokens(texteP47())), []);
});

test('P47 seule la couleur changée de l’ombre produit une ligne', async () => {
  const ombre = (r: number): DocumentDeTokens => ({ styles: { shadow: { halo: feuille([{
    color: couleur(r), offsetX: { value: 0, unit: 'px' }, offsetY: { value: 2, unit: 'px' },
    blur: { value: 4, unit: 'px' }, spread: { value: 0, unit: 'px' }, inset: false,
  }], undefined, 'shadow') } } });
  const lignes = await comparer(ombre(0), ombre(1));
  assert.deepEqual(lignes.map(l => l.champ), ['0.color']);
});

test('P47 une variable citée change seule tant que le champ publié reste une référence', async () => {
  const doc = (valeur: number): DocumentDeTokens => ({
    ...texteP47(), theme: { taille: feuille(valeur) },
    styles: { typography: { legende: feuille(typographieP47('{theme.taille}'), undefined, 'typography') } },
  });
  assert.deepEqual((await comparer(doc(18), doc(20))).map(l => l.apres?.p), ['theme.taille']);
});

test('P47 une référence de champ garde le nom entier du token cité', async () => {
  const { aplatirLesTokens } = await charger();
  const doc: DocumentDeTokens = { styles: { typography: { legende: feuille(
    typographieP47('{mesures.typographie.legende.grande}'), undefined, 'typography',
  ) } } };
  assert.equal(aplatirLesTokens(doc).f[0].c?.[''].fontSize.a, '@mesures.typographie.legende.grande');
});

test('P47 chaque arrêt de dégradé et chaque ombre garde sa place', async () => {
  const doc = (position: number): DocumentDeTokens => ({ styles: { gradient: { aube: feuille([
    { color: couleur(0), position: 0 }, { color: couleur(1), position },
  ], undefined, 'gradient') } } });
  assert.deepEqual((await comparer(doc(0.8), doc(1))).map(l => l.champ), ['1.position']);
});
async function comparer(ancien: DocumentDeTokens, nouveau: DocumentDeTokens) {
  const { aplatirLesTokens, comparerLesTokens } = await charger();
  return comparerLesTokens(aplatirLesTokens(ancien), aplatirLesTokens(nouveau));
}

for (const [nom, avant, apres] of [
  ['type', feuille('Police inventée', undefined, 'string'), feuille('Police inventée', undefined, 'fontFamily')],
  ['valeur', feuille(8), feuille(12)],
] as const) {
  test(`une modification de ${nom} donne une feuille modifiée`, async () => {
    const changements = await comparer(document({ espace: avant }), document({ espace: apres }));
    assert.equal(changements.length, 1);
    assert.equal(changements[0].nature, 'modifiee');
  });
}

function avecModes(clair: number, sombre: number): TokenDeDocument {
  return { ...feuille(clair), $extensions: { [EXTENSION_MODES_TOKENS]: { clair, sombre } } };
}
test('la modification du seul mode par défaut nomme ce mode une fois', async () => {
  const changements = await comparer(document({ espace: avecModes(8, 16) }), document({ espace: avecModes(12, 16) }));
  assert.equal(changements.length, 1);
  assert.equal(changements[0].nature, 'modifiee');
  assert.equal(changements[0].mode, 'clair');
});
test('deux modes modifiés ne désignent pas un seul mode', async () => {
  const changements = await comparer(document({ espace: avecModes(8, 16) }), document({ espace: avecModes(12, 20) }));
  assert.equal(changements[0].mode, undefined);
});
for (const valeur of [8, 12]) {
  test(`le même identifiant reconnaît le renommage avec la valeur ${valeur}`, async () => {
    const changements = await comparer(document({ espace: feuille(8, 'stable') }), document({ marge: feuille(valeur, 'stable') }));
    assert.equal(changements.length, 1);
    assert.equal(changements[0].nature, 'renommee');
    assert.equal(changements[0].avant?.p, 'theme.espace');
    assert.equal(changements[0].apres?.p, 'theme.marge');
    assert.equal(changements[0].modifiee, valeur !== 8);
  });
}
test('un renommage sans ancien identifiant donne une retirée et une nouvelle', async () => {
  const changements = await comparer(document({ espace: feuille() }), document({ marge: feuille(8, 'stable') }));
  assert.deepEqual(changements.map(({ nature }) => nature).sort(), ['nouvelle', 'retiree']);
});
test('ajouter les identifiants à des chemins inchangés ne change rien', async () => {
  assert.deepEqual(await comparer(document({ espace: feuille() }), document({ espace: feuille(8, 'stable') })), []);
});
test('deux identifiants différents au même chemin donnent un retrait et un ajout', async () => {
  const changements = await comparer(document({ espace: feuille(8, 'ancien') }), document({ espace: feuille(8, 'nouveau') }));
  assert.deepEqual(changements.map(({ nature }) => nature).sort(), ['nouvelle', 'retiree']);
});
test('les retraits des collections et libraries exclues se regroupent par préfixe entier', async () => {
  const selection: SelectionDeTokens = {
    collections: [{ prefixe: 'theme.color', ids: ['collection'], exportee: false }],
    libraries: [{ prefixe: 'brands', key: 'library', exportee: false }],
  };
  const ancien: DocumentDeTokens = {
    theme: { color: { fond: feuille(), texte: feuille() }, colors: { bord: feuille() } },
    brands: { accent: feuille() },
  };
  const nouveau: DocumentDeTokens = { $extensions: {
    [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION, [EXTENSION_SELECTION_TOKENS]: selection,
  } };
  const changements = await comparer(ancien, nouveau);
  assert.deepEqual(changements.filter(({ nature }) => nature === 'collection-exclue').map(({ prefixe, nombre }) => [prefixe, nombre]).sort(), [
    ['brands', 1], ['theme.color', 2],
  ]);
  assert.equal(changements.find(({ nature }) => nature === 'retiree')?.avant?.p, 'theme.colors.bord');
});
test('seule la cible est modifiée quand la référence de son alias reste égale', async () => {
  const { aplatirLesTokens } = await charger();
  const avant = document({ fond: feuille(couleur(0), 'fond', 'color'), alias: feuille('{theme.fond}', 'alias', 'color') });
  const apres = document({ fond: feuille(couleur(1), 'fond', 'color'), alias: feuille('{theme.fond}', 'alias', 'color') });
  const changements = await comparer(avant, apres);
  assert.equal(changements.length, 1);
  assert.equal(changements[0].apres?.p, 'theme.fond');
  assert.equal(aplatirLesTokens(avant).f.find(({ p }) => p === 'theme.alias')?.h?.[''], '#000000FF');
  assert.equal(aplatirLesTokens(apres).f.find(({ p }) => p === 'theme.alias')?.h?.[''], '#FF0000FF');
});
test('une description changée modifie la feuille', async () => {
  const avant = { ...feuille(), $description: 'Espace entre les blocs.' };
  const apres = { ...feuille(), $description: 'Espace entre les lignes.' };
  assert.equal((await comparer(document({ espace: avant }), document({ espace: apres })))[0].nature, 'modifiee');
});
test('un aliasOpacity changé modifie la feuille malgré une couleur finale égale', async () => {
  const composee = (reference: string): TokenDeDocument => ({ ...feuille(couleur(1), undefined, 'color'), $extensions: {
    [EXTENSION_ALIAS_OPACITE_TOKENS]: { clair: { reference, opacity: 1 } },
  } });
  assert.equal((await comparer(document({ fond: composee('{primitives.a}') }), document({ fond: composee('{primitives.b}') })))[0].nature, 'modifiee');
});
test('une surcharge changée modifie la feuille', async () => {
  const surcharge = (valeur: number): TokenDeDocument => ({ ...avecModes(8, 16), $extensions: {
    ...avecModes(8, 16).$extensions, [EXTENSION_SURCHARGES_TOKENS]: { marque: { sombre: valeur } },
  } });
  assert.equal((await comparer(document({ espace: surcharge(20) }), document({ espace: surcharge(24) })))[0].nature, 'modifiee');
});
test('les couleurs illisibles et les cycles ne produisent aucune pastille', async () => {
  const { aplatirLesTokens } = await charger();
  const aplati = aplatirLesTokens(document({ absent: feuille('{theme.inconnue}', undefined, 'color'),
    vide: feuille(null, undefined, 'color'), boucle: feuille('{theme.boucle}', undefined, 'color') }));
  assert.ok(aplati.f.every(({ h }) => h === undefined));
});
test('la pastille résout chaque mode dans les axes du document', async () => {
  const { aplatirLesTokens } = await charger();
  const tokens: DocumentDeTokens = { ...document({
    fond: { ...feuille(couleur(0), undefined, 'color'), $extensions: {
      [EXTENSION_AXE_TOKENS]: 'theme', [EXTENSION_MODES_TOKENS]: { clair: couleur(0), sombre: couleur(1) },
    } },
    alias: { ...feuille('{theme.fond}', undefined, 'color'), $extensions: {
      [EXTENSION_AXE_TOKENS]: 'theme', [EXTENSION_MODES_TOKENS]: { clair: '{theme.fond}', sombre: '{theme.fond}' },
    } },
  }), $extensions: { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION,
    [EXTENSION_AXES_TOKENS]: { theme: { modes: ['clair', 'sombre'], default: 'clair' } },
  } };
  assert.deepEqual(aplatirLesTokens(tokens).f.find(({ p }) => p === 'theme.alias')?.h, { clair: '#000000FF', sombre: '#FF0000FF' });
});
test('l’empreinte ignore l’ordre des propriétés et conserve les valeurs brutes', async () => {
  const avant = feuille({ value: 8, unit: 'px' }, undefined, 'dimension');
  const apres = feuille({ unit: 'px', value: 8 }, undefined, 'dimension');
  assert.deepEqual(await comparer(document({ espace: avant }), document({ espace: apres })), []);
});
test('l’aplati de la fixture est sérialisable et identique à lui-même', async (contexte) => {
  const { aplatirLesTokens, comparerLesTokens } = await charger();
  const { fichier, collectionsDistantes, variablesDistantes } = fichierDeTaille();
  const sortie = construireLesTokens({
    collections: fichier.collections, variables: fichier.variables,
    document: { name: 'Fichier inventé', documentColorProfile: 'SRGB' },
    liaisonsDesTextStyles: { parFontFamily: new Set(), parAutreChampDeChaine: new Set() },
    stylesDeTexteIllisibles: false, variablesIllisibles: new Set(), collectionsDistantesIllisibles: new Set(),
    stylesDeTexte: [], stylesDEffet: [], stylesDePeinture: [], stylesDEffetIllisibles: false, stylesDePeintureIllisibles: false,
    collectionsDistantes, variablesDistantes,
  });
  const aplati = aplatirLesTokens(JSON.parse(sortie.content));
  const serialise = JSON.stringify(aplati);
  contexte.diagnostic(`Taille de l'aplati : ${Buffer.byteLength(serialise, 'utf8')} octets.`);
  assert.deepEqual(JSON.parse(serialise), aplati);
  assert.deepEqual(comparerLesTokens(aplati, aplati), []);
});

test('l’aplati garde la lecture des valeurs simples et des alias pour la liste (6.2), sans valeur composée ni couleur en dur', async () => {
  const { aplatirLesTokens, comparerLesTokens } = await charger();
  const tokens = document({
    nombre: feuille(8),
    dimension: feuille({ value: 12, unit: 'px' }, undefined, 'dimension'),
    duree: feuille({ value: 2, unit: 's' }, undefined, 'dimension'),
    mot: feuille('Police inventée', undefined, 'string'),
    liee: feuille('{theme.nombre}'),
    teinte: feuille(couleur(1), undefined, 'color'),
    teinteLiee: feuille('{theme.teinte}', undefined, 'color'),
    composee: feuille({ offsetX: 1 } as unknown as TokenDeDocument['$value'], undefined, 'string'),
  });
  const lecture = Object.fromEntries(aplatirLesTokens(tokens).f.map(({ p, a }) => [p, a]));
  assert.deepEqual(lecture, {
    'theme.nombre': { '': '8' }, 'theme.dimension': { '': '12' }, 'theme.duree': { '': '2s' }, 'theme.mot': { '': 'Police inventée' },
    'theme.liee': { '': '@theme.nombre' }, 'theme.teinte': undefined, 'theme.teinteLiee': { '': '@theme.teinte' }, 'theme.composee': undefined,
  });
  // Aucune comparaison ne lit cette lecture : un aplati rangé avant 6.2 reste égal au même document aplati aujourd'hui.
  const ancien = aplatirLesTokens(tokens);
  for (const feuilleAplatie of ancien.f) delete feuilleAplatie.a;
  assert.deepEqual(comparerLesTokens(ancien, aplatirLesTokens(tokens)), []);
});

test('un mode par défaut remplacé par un autre mode publié donne une ligne par collection, pas une par variable', async () => {
  const avecAxe = (modes: string[], defaut: string): DocumentDeTokens => ({
    ...document({ espace: avecModes(8, 16), marge: avecModes(4, 12) }),
    $extensions: { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION, [EXTENSION_AXES_TOKENS]: { theme: { modes, default: defaut } } },
  });
  assert.deepEqual(await comparer(avecAxe(['clair', 'sombre'], 'clair'), avecAxe(['clair', 'sombre'], 'sombre')),
    [{ nature: 'mode-par-defaut', prefixe: 'theme', defauts: { avant: 'clair', apres: 'sombre' } }]);
  // Un défaut renommé n'existait pas dans la publication : ses valeurs disent déjà le renommage.
  assert.deepEqual(await comparer(avecAxe(['jour', 'sombre'], 'jour'), avecAxe(['clair', 'sombre'], 'clair')), []);
  // Un envoi rangé avant ce champ ne connaît pas ses modes.
  const { aplatirLesTokens, comparerLesTokens } = await charger();
  const { m: _modes, ...ancien } = aplatirLesTokens(avecAxe(['clair', 'sombre'], 'clair'));
  assert.deepEqual(comparerLesTokens(ancien, aplatirLesTokens(avecAxe(['clair', 'sombre'], 'sombre'))), []);
});

test('exporter-tokens-changements-031 : la pastille d’une couleur Display P3 est son équivalent sRGB', async () => {
  const { aplatirLesTokens } = await charger();
  const p3 = (components: [number, number, number]) => ({
    primitives: { color: { red: { $type: 'color' as const, $value: { colorSpace: 'display-p3' as const, components, alpha: 1 } } } },
  }) as unknown as DocumentDeTokens;
  for (const composantes of [[0.8, 0.2, 0.2], [0.7, 0.3, 0.2]] as [number, number, number][]) {
    const pastille = aplatirLesTokens(p3(composantes)).f.find((f) => f.p === 'primitives.color.red')?.h?.[''];
    assert.equal(pastille, `${ecrireHexa(p3VersRgb8(composantes).couleur).toUpperCase()}FF`);
  }
  assert.equal(aplatirLesTokens(p3([0.8, 0.2, 0.2])).f[0].h?.[''], '#DE1829FF');
});
