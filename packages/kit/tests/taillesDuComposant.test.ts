/**
 * P39, lot 2.1 : `Composant/Size/<cran>` est une longueur du composant (forme `components:size-du-composant`), les écritures entières
 * des crans (`Extra-Large`) valent leur identifiant, et `base` (Tailwind) vaut Medium pour la comparaison avec un variant, sans C10 ni
 * renommage. Les composants sont inventés (`Jauge`, `Balise`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  axesDuReleve, controlerLaTypographie, controlerMapping, controlerNommage, controlerOublis, proposerLesCorrections, tokensDuComposant,
  type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';
import { memeValeurDAxe } from '../src/controles/nommage.js';
import {
  commencerLexique, indexerVocabulaire, normaliserLeLexique, normaliserLesNoms, reconnaitreLeChemin,
  type ConventionsParCategorie, type Lexique, type NomLu,
} from '../src/referentiel/index.js';

type Axe = readonly [nom: string, valeurs: readonly string[]];

const FORME = 'components:size-du-composant';
const ROLES = ['composant', 'famille', 'taille'];

const produit = (axes: readonly Axe[]): Record<string, string>[] =>
  axes.reduce<Record<string, string>[]>((debut, [nom, valeurs]) => debut.flatMap((partiel) => valeurs.map((valeur) => ({ ...partiel, [nom]: valeur }))), [{}]);

const dimensions = { x: 0, y: 0, largeur: 100, hauteur: 40 };
const layer = (id: string, nom: string, liaisons: LiaisonLue[] = []): LayerLu => ({
  id, nom, type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions, peintures: [], liaisons, valeursEnDur: [],
});
const liaison = (variable: string, champ: string): LiaisonLue => ({
  champ, porteur: 'racine', variable: { id: variable, cle: variable, nom: variable, collection: 'components', distante: false },
});

function releve(nom: string, axes: readonly Axe[], layers: (rang: number) => LayerLu[] = () => []): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: nom.toLowerCase(), id: nom.toLowerCase(), nom },
    proprietes: axes.map(([axe, valeurs]) => ({ nom: axe, type: 'VARIANT' as const, valeurs: [...valeurs], defaut: valeurs[0] })),
    variants: produit(axes).map((valeurs, rang) => ({
      id: `v${rang}`, nom: Object.entries(valeurs).map(([axe, valeur]) => `${axe}=${valeur}`).join(', '), valeurs, modesEffectifs: {}, layers: layers(rang),
    })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const jeton = (nom: string): VariableDuCatalogue => ({ cle: nom, nom, collection: 'components', type: 'FLOAT', etat: 'presente' });
const catalogue = (noms: readonly string[]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }], etat: 'lue' }],
  variables: noms.map(jeton),
});

const TAILLES = ['Small', 'Medium', 'Large', 'Extra Large'];

/** Un variant par valeur de `Size`, qui lie sa largeur et sa hauteur au token `crans[(rang + decalage) % n]`. */
function jauge(crans: readonly string[], valeurs: readonly string[] = TAILLES, decalage = 0, axe = 'Size') {
  const noms = crans.map((cran) => `Jauge/Size/${cran}`);
  const axes: Axe[] = [[axe, valeurs]];
  const r = releve('Jauge', axes, (rang) => [layer(`racine${rang}`, 'Cadre', ['width', 'height'].map((champ) => liaison(noms[(rang + decalage) % noms.length], champ)))]);
  return { r, c: catalogue(noms) };
}

const constatsDe = (r: ReleveDeComposant, c: CatalogueDeReference): Constat[] =>
  [...controlerNommage(r, c), ...controlerMapping(r, c), ...controlerOublis(r, c), ...controlerLaTypographie(r, c)];
const dugCode = (constats: readonly Constat[], code: string): Constat[] => constats.filter((constat) => constat.code === code);

function lectureDe(nom: string, axes: readonly Axe[]) {
  const [composant] = nom.split('/');
  const r = releve(composant, axes);
  return tokensDuComposant(r, catalogue([nom])).find((token) => token.variable.nom === nom)?.lecture;
}

// ---------------------------------------------------------------------------------------------------------------------------
// (1) à (4) : la grammaire

test('(1) Jauge/Size/<cran> se lit par la forme à trois positions : abréviation, échelle, valeur numérique et valeur d’un autre axe', () => {
  for (const cran of ['sm', 'xl', '2xl']) {
    const lu = reconnaitreLeChemin('components', ['Jauge', 'Size', cran], { themes: 'chemin' });
    assert.ok(lu.conforme, cran);
    if (lu.conforme) {
      assert.equal(lu.forme, FORME, cran);
      assert.deepEqual(lu.segments.map((segment) => segment.role), ROLES, cran);
    }
  }
  const cas: [string, Axe[]][] = [
    ['Jauge/Size/sm', [['Size', TAILLES]]],
    ['Jauge/Size/xl', [['Size', TAILLES]]],
    ['Jauge/Size/2xl', [['Size', ['Large', '2XL']]]],
    ['Jauge/Size/1-5', [['Size', ['1.5', '2.5']]]],
    ['Jauge/Size/Compact', [['Density', ['Compact', 'Comfortable']]]],
  ];
  for (const [nom, axes] of cas) {
    const lecture = lectureDe(nom, axes);
    assert.deepEqual(lecture?.map((segment) => segment.role), ROLES, nom);
  }
});

test('(1) la forme à trois positions ne s’applique qu’à la famille size', () => {
  const lu = reconnaitreLeChemin('components', ['Jauge', 'Size', 'sm'], { themes: 'chemin' });
  assert.ok(lu.conforme && lu.forme === FORME);
  assert.equal(reconnaitreLeChemin('components', ['Jauge', 'Gap', 'sm'], { themes: 'chemin' }).conforme, false);
});

test('(2) Jauge/Size/base se lit avec l’axe Small, Medium, Large, Extra Large', () => {
  assert.deepEqual(lectureDe('Jauge/Size/base', [['Size', TAILLES]])?.map((segment) => segment.role), ROLES);
  assert.deepEqual(lectureDe('Jauge/Size/base', [['Size', ['Small', 'Base', 'Large']]])?.map((segment) => segment.role), ROLES);
});

test('(3) Balise/Size/radius et Balise/Size/Large/radius gardent leur lecture, même avec une valeur de variant radius ou width', () => {
  const axes: Axe[][] = [[['Size', ['Small', 'Large']]], [['Size', ['radius', 'width', 'Large']]]];
  for (const jeu of axes) {
    const court = lectureDe('Balise/Size/radius', jeu);
    assert.deepEqual(court?.map((segment) => segment.role), ['composant', 'famille', 'propriete']);
    const long = lectureDe('Balise/Size/Large/radius', jeu);
    assert.deepEqual(long?.map((segment) => segment.role), ['composant', 'famille', 'taille', 'propriete']);
    const largeur = lectureDe('Balise/Size/width', jeu);
    assert.deepEqual(largeur?.map((segment) => segment.role), ['composant', 'famille', 'propriete']);
  }
  const sansAxes = reconnaitreLeChemin('components', ['Balise', 'Size', 'radius'], { themes: 'chemin' });
  assert.ok(sansAxes.conforme);
  if (sansAxes.conforme) assert.deepEqual(sansAxes.segments.map((segment) => segment.role), ['composant', 'famille', 'propriete']);
});

test('(4) Balise/Size/lg/hover, label/sm, radius/lg et Balise/Size restent refusés', () => {
  const axes: Axe[] = [['Size', ['Small', 'Large']]];
  for (const nom of ['Balise/Size/lg/hover', 'Balise/Size/label/sm', 'Balise/Size/radius/lg', 'Balise/Size']) {
    assert.equal(lectureDe(nom, axes)?.length ?? 0, 0, nom);
    assert.equal(reconnaitreLeChemin('components', nom.split('/'), { themes: 'chemin' }).conforme, false, nom);
  }
});

// ---------------------------------------------------------------------------------------------------------------------------
// (5), (6), (8) : les contrôles

test('(5) quatre variants liés à sm, base, lg, xl ne rendent ni C32 ni C10 ni C15', () => {
  const { r, c } = jauge(['sm', 'base', 'lg', 'xl']);
  const constats = constatsDe(r, c);
  for (const code of ['C32', 'C10', 'C15', 'C21', 'C84']) assert.deepEqual(dugCode(constats, code), [], code);
  assert.deepEqual(proposerLesCorrections(r, c, constats).filter(({ code }) => ['C10', 'C15', 'C22'].includes(code)), []);
});

test('(6) Jauge/Size/Small reçoit C10 vers sm, Jauge/Size/Extra-Large reçoit C10 vers xl', () => {
  const { r, c } = jauge(['Small', 'md', 'lg', 'Extra-Large']);
  const c10 = dugCode(constatsDe(r, c), 'C10');
  assert.deepEqual(c10.map(({ faits }) => [faits.segment, faits.attendu]).sort(), [['Extra-Large', 'xl'], ['Small', 'sm']]);
  assert.deepEqual(dugCode(constatsDe(r, c), 'C32'), []);
});

test('(8) chaque variant lié au cran du suivant rend huit C15 sur huit liaisons fausses, dont deux vers xl, puis huit C22 corrigés', () => {
  const { r, c } = jauge(['sm', 'md', 'lg', 'xl'], TAILLES, 1);
  const bruts = controlerMapping(r, c);
  const c15 = dugCode(bruts, 'C15');
  assert.equal(c15.length, 8);
  assert.equal(c15.filter(({ faits }) => faits.segment === 'xl').length, 2);
  const c22 = dugCode(proposerLesCorrections(r, c, bruts), 'C22');
  assert.equal(c22.length, 8);
  assert.ok(c22.every(({ correction }) => correction !== undefined));
});

test('(8) l’écriture entière de l’axe vaut le cran dans les deux sens de la comparaison', () => {
  assert.equal(memeValeurDAxe('taille', 'xl', 'Extra Large'), true);
  assert.equal(memeValeurDAxe('taille', 'Extra Large', 'xl'), true);
  assert.equal(memeValeurDAxe('taille', 'xs', 'Extra Small'), true);
  assert.equal(memeValeurDAxe('taille', 'Extra Small', 'xs'), true);
  assert.equal(memeValeurDAxe('taille', 'xl', 'Large'), false);
});

// ---------------------------------------------------------------------------------------------------------------------------
// (7) : Nomenclature

const conventions: ConventionsParCategorie = {
  variables: { casse: 'minuscules', separateur: 'tiret' },
  groupes: { casse: 'initiale', separateur: 'espace' },
  collections: { casse: 'minuscules', separateur: 'tiret' },
};

function lexique(noms: readonly NomLu[]): Lexique {
  const preparation = commencerLexique();
  preparation.ajouter(noms);
  const calcul = preparation.terminer();
  for (let etape = calcul.next(); ; etape = calcul.next()) {
    if (etape.done) return etape.value;
  }
}

function renommagesParLeLexique(noms: readonly NomLu[]): [string, string][] {
  const index = indexerVocabulaire({ personnalises: [], ecartsUcm: [] }).index;
  return normaliserLeLexique(lexique(noms), conventions, index).renommages.map(({ ancienNom, nouveauNom }) => [ancienNom, nouveauNom]);
}

function renommagesParLaNormalisation(noms: readonly NomLu[]): [string, string][] {
  return normaliserLesNoms(noms, conventions, { termesUcm: true }).propositions.map(({ ancienNom, nouveauNom }) => [ancienNom, nouveauNom]);
}

const variable = (nom: string, portee: string, categoriesDesSegments?: NomLu['categoriesDesSegments']): NomLu =>
  ({ id: nom, nom, portee, categorie: 'variables', ...(categoriesDesSegments ? { categoriesDesSegments } : {}) });

test('(7) Nomenclature renomme Extra-Large en xl, Extra-Small en xs, et laisse base, en components comme en typographie', () => {
  const dossiers: NomLu['categoriesDesSegments'] = ['groupes', 'groupes', null];
  const noms = [
    variable('Jauge/Size/Extra-Large', 'components', dossiers),
    variable('Jauge/Size/Extra-Small', 'components', dossiers),
    variable('Jauge/Size/base', 'components', dossiers),
    variable('Jauge/Size/md', 'components', dossiers),
    variable('font-size/base', 'collection'),
    variable('font-size/xl', 'collection'),
  ];
  const attendu = [['Jauge/Size/Extra-Large', 'Jauge/Size/xl'], ['Jauge/Size/Extra-Small', 'Jauge/Size/xs']];
  assert.deepEqual(renommagesParLaNormalisation(noms), attendu);
  assert.deepEqual(renommagesParLeLexique(noms), attendu);
});

test('(7) le mot entier Extra-Large reste un dossier abrégé en xl, et Extra Large une valeur d’axe en mots', () => {
  assert.deepEqual(renommagesParLaNormalisation([variable('Jauge/Size/Extra Large', 'components', ['groupes', 'groupes', null])]), [['Jauge/Size/Extra Large', 'Jauge/Size/xl']]);
});

// ---------------------------------------------------------------------------------------------------------------------------
// (9) : base et md

test('(9) md et base valent tous deux Medium, sans renommage proposé', () => {
  for (const ecriture of ['md', 'base']) {
    assert.equal(memeValeurDAxe('taille', ecriture, 'Medium'), true, ecriture);
    assert.equal(memeValeurDAxe('taille', 'Medium', ecriture), true, ecriture);
    assert.equal(memeValeurDAxe('taille', ecriture, 'Large'), false, ecriture);
  }
  assert.equal(memeValeurDAxe('taille', 'base', 'md'), true);
  assert.equal(memeValeurDAxe('taille', 'md', 'base'), true);
  assert.equal(memeValeurDAxe('palette', 'base', 'Medium'), false);
  const noms = ['sm', 'md', 'base', 'lg'].map((cran) => `Jauge/Size/${cran}`);
  const liees = [['sm', 'sm'], ['md', 'base'], ['lg', 'lg']];
  const r = releve('Jauge', [['Size', ['Small', 'Medium', 'Large']]], (rang) => [
    layer(`racine${rang}`, 'Cadre', [liaison(`Jauge/Size/${liees[rang][0]}`, 'width'), liaison(`Jauge/Size/${liees[rang][1]}`, 'height')]),
  ]);
  const c = catalogue(noms);
  const constats = constatsDe(r, c);
  for (const code of ['C10', 'C32']) assert.deepEqual(dugCode(constats, code), [], code);
  assert.deepEqual(renommagesParLaNormalisation(c.variables.map(({ nom }) => variable(nom, 'components', ['groupes', 'groupes', null]))), []);
});

test('(9) les axes d’un composant avec base lisent la taille', () => {
  const { r, c } = jauge(['sm', 'base', 'lg', 'xl']);
  assert.equal(axesDuReleve(r, c).taille?.nom, 'Size');
});
