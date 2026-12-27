/**
 * C60, C63 et C82 publient l'identité de ce qu'ils désignent : `cle` pour la variable, `idDuMode` ou `idsDesModes` pour les modes,
 * `cles` pour les alias qui ne se lisent pas. Deux variables ou deux modes de même nom ne se distinguent que par elle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLaStructure, controlerLesAliasAttendus, controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesGenresPhysiques, controlerLeCatalogue,
  controlerLIntegriteUcm, type CatalogueDeReference, type CollectionDuCatalogue, type Constat, type ReleveDeComposant,
  type VariableDuCatalogue,
} from '../src/controles/index.js';
import type { Collection } from '../src/referentiel/architecture.js';
import { MODE_LIGHT, avecEcriture, catalogueDeStructure, cleDeLaFixture } from './fixtures/catalogueDeStructure.js';
import { catalogueDeLiens } from './fixtures/tokensDeLiens.js';

const ecriture = avecEcriture('minuscules', 'tiret');
type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;

const collection = (cle: string, role: Collection | null, modes = ['Light', 'Dark'], plus: Partial<CollectionDuCatalogue> = {}): CollectionDuCatalogue =>
  ({ cle, nom: cle, role, etat: 'lue', modes: modes.map((nom) => ({ id: `${cle}:${nom}`, nom })), ...plus });
const variable = (cle: string, nom: string, dans: string, valeurs?: Valeurs, plus: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle, nom, collection: dans, type: 'COLOR', etat: 'presente', valeurs, ...plus });
/** La même valeur dans les deux modes `Light` et `Dark` de la collection. */
const partout = (dans: string, valeur: Valeurs[string]): Valeurs => ({ [`${dans}:Light`]: valeur, [`${dans}:Dark`]: valeur });
const catalogue = (collections: CollectionDuCatalogue[], variables: VariableDuCatalogue[], plus: Partial<CatalogueDeReference> = {}): CatalogueDeReference =>
  ({ version: 1, library: null, collections, variables, ...plus });

const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 'Button', id: 'Button', nom: 'Button' }, proprietes: [
    { nom: 'Palette', type: 'VARIANT', valeurs: ['primary', 'secondary', 'tertiary'], defaut: 'primary' },
    { nom: 'Style', type: 'VARIANT', valeurs: ['contained'], defaut: 'contained' },
    { nom: 'State', type: 'VARIANT', valeurs: ['default'], defaut: 'default' },
  ], variants: [], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

interface Cas { readonly catalogue: CatalogueDeReference; readonly constats: readonly Constat[] }
const cas = (lu: CatalogueDeReference, constats: readonly Constat[]): Cas => ({ catalogue: lu, constats });
const duCatalogue = (lu: CatalogueDeReference): Cas => cas(lu, [...controlerLeCatalogue(lu), ...controlerLIntegriteUcm(lu, { ecriture })]);

const avecAlias = (lu: CatalogueDeReference, nom: string, cible: string): CatalogueDeReference => ({
  ...lu,
  variables: lu.variables.map((entree) => (entree.cle === cleDeLaFixture('theme', nom)
    ? { ...entree, valeurs: { ...entree.valeurs, [MODE_LIGHT]: { alias: cible } } } : entree)),
});

/** La fixture de l'intégrité et ses écarts : crans, rôle proche, rampe d'une autre palette, sens partagé. */
function casDeLIntegrite(): Cas[] {
  const base = catalogueDeStructure();
  const renommee = { ...base, variables: base.variables.map((entree) => (entree.cle === cleDeLaFixture('theme', 'primary/solid/default') ? { ...entree, nom: 'primary/solid/deault' } : entree)) };
  const etrangere = avecAlias(base, 'primary/surface/default', cleDeLaFixture('brands', 'secondary/light/100'));
  const partagee = avecAlias(avecAlias(base, 'primary/solid/hover', cleDeLaFixture('brands', 'primary/light/600')), 'primary/solid/pressed', cleDeLaFixture('brands', 'primary/light/500'));
  return [base, renommee, etrangere, partagee].map(duCatalogue);
}

/** La fixture des liens : un alias au mauvais cran, un mode sans lien, une charte absente. */
function casDesLiens(): Cas[] {
  const base = catalogueDeLiens();
  const changer = (cle: string, changement: (entree: VariableDuCatalogue) => VariableDuCatalogue): CatalogueDeReference =>
    ({ ...base, variables: base.variables.map((entree) => (entree.cle === cle ? changement(entree) : entree)) });
  const aCorriger = changer('utility|success/vivid/light/300', (entree) => ({ ...entree, valeurs: { base: { alias: 'primitives|color/prairie/vivid/light/400' } } }));
  const sansLien = changer('brands|secondary/dark/700', (entree) => ({ ...entree, valeurs: { 'marque-1': entree.valeurs!['marque-1'] } }));
  const sansCharte = changer('brands|identity/primary', (entree) => ({ ...entree, valeurs: {} }));
  return [aCorriger, sansLien, sansCharte].map(duCatalogue);
}

function casDeLaStructure(): Cas {
  const collections = [
    collection('theme', 'theme'), collection('components', 'components'), collection('brands', 'brands'),
    collection('primitives', 'primitives'), collection('typography', 'typography'),
  ];
  const vise = (cle: string): Valeurs[string] => ({ alias: cle });
  return duCatalogue(catalogue(collections, [
    variable('couche', 'button/bg', 'components', partout('components', vise('prim'))),
    variable('prim', 'color/blue/500', 'primitives', partout('primitives', { valeur: '#00f' }), { scopes: ['ALL_SCOPES'] }),
    variable('viseur', 'texte/couleur', 'typography', partout('typography', vise('prim'))),
    variable('directe', 'primary/light/100', 'brands', partout('brands', { valeur: '#fff' })),
    variable('type', 'primary/solid/default', 'theme', partout('theme', { valeur: 4 }), { type: 'FLOAT' }),
    variable('range', 'secondary/solid/default', 'brands', partout('brands', vise('prim'))),
  ]));
}

function casDesScopesEtDesModes(): Cas {
  const collections = [collection('theme', 'theme'), collection('brands', 'brands', ['Light', 'Dark'])];
  return duCatalogue(catalogue(collections, [
    variable('scopes', 'success/surface/default', 'theme', partout('theme', { alias: 'b' }), { scopes: ['TEXT_FILL'] }),
    // C60 : la cible porte le segment de l'autre mode ; une seule candidate donne la correction, aucune donne la question.
    variable('corrige', 'primary/solid/default', 'theme', { 'theme:Light': { alias: 'd700' } }),
    variable('d700', 'primary/dark/700', 'brands'),
    variable('l700', 'primary/light/700', 'brands'),
    variable('question', 'secondary/solid/foreground', 'theme', { 'theme:Light': { alias: 'dw' } }),
    variable('dw', 'secondary/dark/white', 'brands'),
    variable('b', 'secondary/light/100', 'brands'),
  ]));
}

function casDeLaValeurVide(): Cas {
  const collections = [collection('components', 'components'), collection('layout', 'layout')];
  const anneau = (palette: string) => `Button/color/${palette}/contained/default/ring`;
  const lu = catalogue(collections, [
    variable('p', anneau('primary'), 'components', { 'components:Dark': { valeur: null } }),
    variable('s', anneau('secondary'), 'components', { 'components:Dark': { valeur: '#111' } }),
    variable('t', anneau('tertiary'), 'components', { 'components:Dark': { valeur: '#222' } }),
    variable('md', 'radius/md', 'layout', partout('layout', { valeur: 8 }), { type: 'FLOAT' }),
    variable('lg', 'radius/lg', 'layout', partout('layout', { valeur: 8 }), { type: 'FLOAT' }),
  ]);
  return cas(lu, [...controlerLaStructure(releve, lu), ...controlerLeCatalogue(lu)]);
}

function casDuContournement(): Cas {
  const collections = [collection('components', 'components'), collection('brands', 'brands'), collection('theme', 'theme')];
  const lu = catalogue(collections, [
    variable('secondary', 'Button/color/secondary/contained/default/background', 'components', { 'components:Dark': { alias: 'brand' } }),
    variable('brand', 'secondary/light/700', 'brands'),
    variable('cible', 'secondary/solid/default', 'theme'),
  ]);
  return cas(lu, controlerLaStructure(releve, lu));
}

/** Les genres physiques d'un fichier : alias supprimé, mode sans valeur, couleur sans alias, library et cible inaccessible. */
function casDesGenresPhysiques(): Cas[] {
  const collections = [collection('components', 'components'), collection('remote', 'theme', ['Light', 'Dark'], { etat: 'inaccessible' })];
  const variables = [
    variable('supprime', 'Button/color/primary/border', 'components', partout('components', { alias: 'absent' })),
    variable('source', 'Button/color/primary/background', 'components', partout('components', { alias: 'loin' })),
    variable('autre', 'Button/color/primary/text', 'components', { 'components:Light': { alias: 'loin' } }),
    variable('dure', 'Button/color/primary/ring', 'components', { 'components:Light': { valeur: '#fff' } }),
    variable('loin', 'primary/solid/default', 'remote', undefined, { etat: 'inaccessible' }),
  ];
  return [
    duCatalogue(catalogue(collections, variables)),
    duCatalogue(catalogue(collections, variables, { library: { cle: 'lib', nom: 'Bibliothèque' } })),
  ];
}

function casDeLaStructureLibre(): Cas {
  const bleu = { r: 0, g: 0, b: 1, a: 1 };
  const collections = [collection('Couleurs', null, ['Valeur']), collection('Mode', null), collection('Textes', null)];
  const lu = catalogue(collections, [
    variable('b500', 'bleu/500', 'Couleurs', { 'Couleurs:Valeur': { valeur: bleu } }),
    variable('g100', 'gris/100', 'Couleurs', { 'Couleurs:Valeur': { valeur: { r: 0.9, g: 0.9, b: 0.9, a: 1 } } }),
    variable('lien', 'lien/visite', 'Mode', { 'Mode:Light': { valeur: bleu }, 'Mode:Dark': { alias: 'hors' } }),
    variable('hors', 'lien/hors', 'Textes', partout('Textes', { valeur: bleu })),
    variable('vide', 'bordure/vide', 'Mode', partout('Mode', { valeur: { r: 0, g: 0, b: 0, a: 0 } })),
    variable('texte', 'bouton/envoyer', 'Textes', { 'Textes:Light': { valeur: 'Envoyer ' }, 'Textes:Dark': { valeur: ' Envoyer' } }, { type: 'STRING' }),
  ], { architecture: 'libre' });
  return cas(lu, [
    ...controlerLesGenresPhysiques(lu, [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }]),
    ...controlerLesEspaces(lu, { champs: [], espaces: true, exceptions: [] }),
    ...controlerLesCouleursTransparentes(lu),
  ]);
}

function genreDe({ code, id, faits }: Constat): string {
  if (typeof faits.genre === 'string') return faits.genre;
  if (typeof faits.soeurs === 'number') return 'valeur-vide';
  if (typeof faits.doublons === 'number') return 'doublons';
  if (code === 'C63' && id.endsWith(':scopes')) return 'scopes';
  if (code === 'C63' && id.endsWith(':theme')) return 'contournement';
  return code;
}

/** Les genres dont le fait `variable` n'est pas le nom d'une variable : la clé s'y vérifie seulement si le constat la publie. */
const VARIABLE_QUI_NOMME_AUTRE_CHOSE: Record<string, string> = {
  'variable-absente': 'un rôle à créer',
  'role-en-double': 'un rôle que plusieurs variables jouent',
  'sens-partage': 'un groupe de palette',
  'charte-a-choisir': 'un chemin dans la collection, que la variable porte ou non',
};

const GENRES_ATTENDUS = [
  'couche', 'valeur-directe', 'type', 'mal-rangee', 'scopes', 'variable-inconnue', 'rampe-autre-palette', 'cran', 'lien-a-corriger',
  'lien-manquant', 'branche-de-mode', 'C60', 'valeur-vide', 'contournement', 'doublons', 'sens-partage', 'alias-supprime', 'library-inactive',
  'sans-valeur-en-mode', 'couleur-sans-alias', 'alias-attendu', 'texte-avec-espace', 'cible-inaccessible', 'couleur-transparente',
];

const tousLesCas = (): Cas[] => [
  ...casDeLIntegrite(), ...casDesLiens(), casDeLaStructure(), casDesScopesEtDesModes(), casDeLaValeurVide(), casDuContournement(),
  ...casDesGenresPhysiques(), casDeLaStructureLibre(),
];

const jugesIci = ({ code }: Constat): boolean => code === 'C60' || code === 'C63' || code === 'C82';
const collectionDe = (lu: CatalogueDeReference, cle: string): CollectionDuCatalogue => lu.collections.find((entree) => entree.cle === cle)!;
const nomme = (lu: CatalogueDeReference, entree: VariableDuCatalogue, nom: string): boolean =>
  entree.nom === nom || `${collectionDe(lu, entree.collection).nom}/${entree.nom}` === nom;

test('tous les genres qui désignent une variable ou un mode sont produits', () => {
  const rencontres = new Set(tousLesCas().flatMap(({ constats }) => constats.filter(jugesIci).map(genreDe)));
  assert.deepEqual(GENRES_ATTENDUS.filter((genre) => !rencontres.has(genre)), []);
});

test('un constat qui nomme une variable du catalogue publie sa clé', () => {
  for (const { catalogue: lu, constats } of tousLesCas()) {
    for (const constat of constats.filter(jugesIci)) {
      const { variable: nom, cle } = constat.faits;
      if (cle !== undefined) assert.ok(lu.variables.some((entree) => entree.cle === cle), `${constat.id} : clé inconnue`);
      if (typeof nom !== 'string') continue;
      const nommees = lu.variables.filter((entree) => entree.etat === 'presente' && nomme(lu, entree, nom));
      if (genreDe(constat) in VARIABLE_QUI_NOMME_AUTRE_CHOSE) {
        if (cle !== undefined) assert.ok(nommees.some((entree) => entree.cle === cle), constat.id);
        continue;
      }
      if (nommees.length === 0) {
        // Seul un lien à créer nomme une variable que le fichier ne porte pas.
        assert.equal(genreDe(constat), 'lien-manquant', constat.id);
        assert.equal(cle, undefined, constat.id);
        continue;
      }
      assert.ok(nommees.some((entree) => entree.cle === cle), `${constat.id} : cle ${String(cle)}`);
    }
  }
});

test('un constat qui nomme un mode publie son identifiant, dans la collection de la variable', () => {
  for (const { catalogue: lu, constats } of tousLesCas()) {
    for (const constat of constats.filter(jugesIci)) {
      const { mode, idDuMode, cle, cleDeCollection } = constat.faits;
      if (typeof mode !== 'string') continue;
      const porteuse = lu.variables.find((entree) => entree.cle === cle)?.collection ?? cleDeCollection;
      const modes = lu.collections.filter((entree) => porteuse === undefined || entree.cle === porteuse).flatMap((entree) => entree.modes);
      assert.ok(modes.some((entree) => entree.id === idDuMode && entree.nom === mode), `${constat.id} : idDuMode ${String(idDuMode)}`);
    }
  }
});

test('les genres à plusieurs modes publient un identifiant par ligne, dans l’ordre des noms', () => {
  const { catalogue: lu, constats } = casDeLaStructureLibre();
  for (const genre of ['alias-attendu', 'texte-avec-espace']) {
    const constat = constats.find((entree) => entree.faits.genre === genre && (genre !== 'alias-attendu' || entree.faits.cle === 'lien'))!;
    const modes = collectionDe(lu, lu.variables.find((entree) => entree.cle === constat.faits.cle)!.collection).modes;
    const noms = [constat.faits.modes, constat.faits.modesAilleurs].filter(Boolean).join(', ');
    assert.equal(String(constat.faits.idsDesModes).split('\n').map((id) => modes.find((entree) => entree.id === id)?.nom).join(', '), noms, genre);
    assert.equal(noms, 'Light, Dark', genre);
  }
});

test('cible-inaccessible publie les clés des variables dont l’alias ne se lit pas, sans doublon, dans l’ordre du catalogue', () => {
  const informations = casDesGenresPhysiques()[0].constats.filter((constat) => constat.faits.genre === 'cible-inaccessible');
  assert.deepEqual(informations.map(({ faits }) => [faits.cles, faits.cibles, faits.alias]), [['source\nautre', 1, 3]]);
});

test('un dossier hors règle publie les clés de ses variables, une par ligne, dans l’ordre du catalogue', () => {
  const texte = ['un', 'deux', 'trois'].map((nom) => variable(`texte-${nom}`, `texte/${nom}`, 'Mode', partout('Mode', { valeur: { r: 0.1, g: 0.2, b: 0.3, a: 1 } })));
  const reliees = Array.from({ length: 9 }, (_, rang) => variable(`lie-${rang}`, `lien/${rang}`, 'Mode', partout('Mode', { alias: 'bleu' })));
  const lu = catalogue([collection('Couleurs', null, ['Valeur']), collection('Mode', null)],
    [variable('bleu', 'bleu/500', 'Couleurs', { 'Couleurs:Valeur': { valeur: { r: 0, g: 0, b: 1, a: 1 } } }),
      // Sans une couleur de même valeur à relier, le dossier ne pose aucune question.
      variable('encre', 'encre/900', 'Couleurs', { 'Couleurs:Valeur': { valeur: { r: 0.1, g: 0.2, b: 0.3, a: 1 } } }), ...texte, ...reliees], { architecture: 'libre' });
  const [question] = controlerLesAliasAttendus(lu, [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }]).filter(({ faits }) => faits.genre === 'dossier-hors-regle');
  assert.deepEqual([question.faits.cles, question.faits.nombre, question.faits.variable], ['texte-un\ntexte-deux\ntexte-trois', 3, undefined]);
});
