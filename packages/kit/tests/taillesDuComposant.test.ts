/**
 * P39, lot 2.1 : `Composant/Size/<cran>` est une longueur du composant (forme `components:size-du-composant`), les écritures entières
 * des crans (`Extra-Large`) valent leur identifiant, et `base` (Tailwind) vaut Medium pour la comparaison avec un variant, sans C10 ni
 * renommage. Les composants sont inventés (`Jauge`, `Balise`).
 * P39, lot 2.2 : les lecteurs du cran final (rôle d'un axe par la position, alias de layout, constats de taille), numérotés (L1) à (L11).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  axesDuReleve, clesDesVariablesDeLayoutDesAliasDeComposant, controlerCouches, controlerLaTypographie, controlerLesAliasDesComposants, controlerMapping,
  controlerNommage, controlerOublis, proposerLaPropagation, proposerLesCorrections, tokensDuComposant,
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

test('(6) les tailles tolérées reçoivent C10 et C32 vers sm et xl', () => {
  const { r, c } = jauge(['Small', 'md', 'lg', 'Extra-Large']);
  const c10 = dugCode(constatsDe(r, c), 'C10');
  assert.deepEqual(c10.map(({ faits }) => [faits.segment, faits.attendu]).sort(), [['Extra-Large', 'xl'], ['Small', 'sm']]);
  assert.deepEqual(dugCode(constatsDe(r, c), 'C32').map(({ faits }) => [faits.motif, faits.nomPropose]), [
    ['forme-a-remplacer', 'Jauge/Size/sm'], ['forme-a-remplacer', 'Jauge/Size/xl'],
  ]);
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

// ---------------------------------------------------------------------------------------------------------------------------
// P39, lot 2.2 : les lecteurs du cran final

test('(L1) un axe Type à valeurs Compact et Comfortable, écrites en dernier segment, prend le rôle taille', () => {
  const axes: Axe[] = [['Type', ['Compact', 'Comfortable']]];
  const r = releve('Jauge', axes);
  const c = catalogue(['Jauge/Size/Compact', 'Jauge/Size/Comfortable']);
  assert.equal(axesDuReleve(r, c).taille?.nom, 'Type');
  assert.equal(axesDuReleve(r, c).style, undefined);
  assert.deepEqual(tokensDuComposant(r, c).map((token) => token.lecture.map((segment) => segment.role)), [ROLES, ROLES]);
});

test('(L1) la même lecture ne prend pas le dernier segment pour une taille hors de la forme du cran final', () => {
  const r = releve('Jauge', [['Type', ['Compact', 'Comfortable']]]);
  const c = catalogue(['Jauge/Color/Compact', 'Jauge/Color/Comfortable']);
  assert.notEqual(axesDuReleve(r, c).taille?.nom, 'Type');
});

// Alias de layout : un token de `components` qui vise une primitive, la primitive de 16 et le cran Sizing/4 de layout.

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const MODE = 'clair';
const entree = (cle: string, nom: string, collection: string, valeurs?: Valeurs, plus: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', ...(valeurs ? { valeurs } : {}), ...plus });
const primitive = (cle: string, nom: string, px: number) => entree(cle, nom, 'primitives', { [MODE]: { valeur: px } });
const layout = (cle: string, nom: string, vise: string) => entree(cle, nom, 'layout', { [MODE]: { alias: vise } });
const tokenVers = (nom: string, vise: string) => entree(`t:${nom}`, nom, 'components', { [MODE]: { alias: vise } });

function catalogueDAlias(variables: VariableDuCatalogue[]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: MODE, nom: 'Light' }], etat: 'lue' as const })),
    variables,
  };
}

/** 16 px dans Sizing/4, 4 px dans Sizing/1 et dans Radius/sm. */
const echelle = (): VariableDuCatalogue[] => [
  primitive('p16', 'Dimension/16', 16), primitive('p17', 'Dimension/17', 17), primitive('p4', 'Dimension/4', 4),
  layout('s4', 'Sizing/4', 'p16'), layout('s1', 'Sizing/1', 'p4'), layout('r4', 'Radius/sm', 'p4'),
];

/** Une instance de `Jauge` dont la racine lie `champ` au token `nom` ; `valeurs` pilote l'axe Size, vide pour un composant sans axe. */
function jaugeLiee(nom: string, champ: string, valeurs: readonly string[] = ['Small']): ReleveDeComposant {
  return releve('Jauge', valeurs.length ? [['Size', valeurs]] : [], () => [layer('racine', 'Cadre', [liaison(`t:${nom}`, champ)])]);
}
const c20DeLAnalyse = (r: ReleveDeComposant, c: CatalogueDeReference): Constat[] => dugCode(controlerCouches(r, c), 'C20');

test('(L2) Jauge/Size/sm aliasé vers une primitive de 16 reçoit Sizing/4, dans l’analyse, dans le mode Tokens et dans le chargement', () => {
  const c = catalogueDAlias([...echelle(), tokenVers('Jauge/Size/sm', 'p16')]);
  const [analyse] = c20DeLAnalyse(jaugeLiee('Jauge/Size/sm', 'width'), c);
  assert.equal(analyse.faits.remplacant, 'Sizing/4');
  assert.equal(analyse.faits.enDur, undefined);
  const [modeTokens, ...autres] = controlerLesAliasDesComposants(c);
  assert.equal(autres.length, 0);
  assert.equal(modeTokens.faits.remplacant, 'Sizing/4');
  assert.deepEqual([modeTokens.correction?.sorte, modeTokens.correction?.apres], ['alias-de-mode', { cle: 's4', nom: 'Sizing/4' }]);
  const aCharger = catalogueDAlias([
    entree('s4', 'Sizing/4', 'layout', undefined, { etat: 'non-chargee' }), entree('r4', 'Radius/sm', 'layout', undefined, { etat: 'non-chargee' }),
    entree('t:Jauge/Size/sm', 'Jauge/Size/sm', 'components', undefined, { etat: 'non-chargee' }),
  ]);
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(jaugeLiee('Jauge/Size/sm', 'width'), aCharger), ['s4']);
});

test('(L3) à 17 px, Jauge/Size/sm ne reçoit aucun alias et garde sa valeur propre, comme width et height', () => {
  const c = catalogueDAlias([...echelle(), tokenVers('Jauge/Size/sm', 'p17')]);
  const [analyse] = c20DeLAnalyse(jaugeLiee('Jauge/Size/sm', 'width'), c);
  assert.deepEqual([analyse.faits.remplacant, analyse.faits.enDur], [undefined, 17]);
  const [modeTokens] = controlerLesAliasDesComposants(c);
  assert.deepEqual([modeTokens.faits.remplacant, modeTokens.faits.enDur], [undefined, 17]);
  assert.deepEqual(modeTokens.correction?.apres, { nom: '17 px', valeur: 17 });
});

test('(L4) Balise/Size/radius garde l’alias de la famille radius, avec ou sans lecture', () => {
  const c = catalogueDAlias([...echelle(), tokenVers('Balise/Size/radius', 'p4')]);
  const r = releve('Balise', [['Size', ['Small', 'radius']]], () => [layer('racine', 'Cadre', [liaison('t:Balise/Size/radius', 'cornerRadius')])]);
  assert.equal(c20DeLAnalyse(r, c)[0].faits.remplacant, 'Radius/sm');
  assert.equal(controlerLesAliasDesComposants(c)[0].faits.remplacant, 'Radius/sm');
});

test('(L5) Balise/Size/dense sans axe ne reçoit rien : ni alias, ni valeur propre, ni constat du mode Tokens', () => {
  const c = catalogueDAlias([...echelle(), tokenVers('Balise/Size/dense', 'p16')]);
  const r = releve('Balise', [], () => [layer('racine', 'Cadre', [liaison('t:Balise/Size/dense', 'width')])]);
  for (const constat of c20DeLAnalyse(r, c)) assert.deepEqual([constat.faits.remplacant, constat.faits.enDur], [undefined, undefined]);
  assert.deepEqual(controlerLesAliasDesComposants(c), []);
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(r, catalogueDAlias([
    entree('s4', 'Sizing/4', 'layout', undefined, { etat: 'non-chargee' }), entree('t:Balise/Size/dense', 'Balise/Size/dense', 'components', undefined, { etat: 'non-chargee' }),
  ])), []);
});

// Constats de taille : les noms se lisent, les contrôles de taille s'appliquent.

test('(L6) quatre variants dont seul Small lie largeur et hauteur rendent six C24 depuis Small, vers md, lg et xl', () => {
  const noms = ['sm', 'md', 'lg', 'xl'].map((cran) => `Jauge/Size/${cran}`);
  const r = releve('Jauge', [['Size', TAILLES]], (rang) => (rang === 0 ? [layer('racine', 'Cadre', ['width', 'height'].map((champ) => liaison(noms[0], champ)))] : [layer('racine', 'Cadre')]));
  const c24 = proposerLaPropagation(r, catalogue(noms), 'v0');
  assert.equal(c24.length, 6);
  assert.deepEqual([...new Set(c24.map(({ correction }) => correction?.apres.nom))].sort(), ['Jauge/Size/lg', 'Jauge/Size/md', 'Jauge/Size/xl']);
});

test('(L7) des tokens qui valent 16 en Light et 24 en Dark rendent quatre C63 de taille selon le mode', () => {
  const noms = ['sm', 'md', 'lg', 'xl'].map((cran) => `Jauge/Size/${cran}`);
  const c = catalogue(noms);
  c.collections[0].modes = [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }];
  c.variables = noms.map((nom) => ({ ...jeton(nom), valeurs: { l: { valeur: 16 }, d: { valeur: 24 } } }));
  const r = releve('Jauge', [['Size', TAILLES]]);
  const c63 = dugCode(proposerLesCorrections(r, c, []), 'C63').filter(({ faits }) => faits.genre === 'taille-selon-le-mode');
  assert.deepEqual(c63.map(({ faits }) => faits.variable).sort(), [...noms].sort());
});

test('(L8) un cran sans token rend C7 et C33', () => {
  const noms = ['sm', 'md', 'lg'].map((cran) => `Jauge/Size/${cran}`);
  const r = releve('Jauge', [['Size', TAILLES]], (rang) => (rang < 3 ? [layer('racine', 'Cadre', ['width', 'height'].map((champ) => liaison(noms[rang], champ)))] : []));
  const constats = constatsDe(r, catalogue(noms));
  assert.deepEqual(dugCode(constats, 'C7').map(({ faits }) => [faits.axe, faits.valeur]), [['Size', 'Extra Large']]);
  assert.deepEqual(dugCode(constats, 'C33').map(({ faits }) => [faits.variant, faits.famille]), [['Size=Extra Large', 'size']]);
});

test('(L9) des tokens sans liaison rendent C32 inutilise avec leurs identifiants', () => {
  const noms = ['sm', 'md', 'lg', 'xl'].map((cran) => `Jauge/Size/${cran}`);
  const c32 = dugCode(constatsDe(releve('Jauge', [['Size', TAILLES]]), catalogue(noms)), 'C32');
  assert.deepEqual(c32.map(({ faits }) => [faits.token, faits.motif]).sort(), noms.map((nom) => [nom, 'inutilise']).sort());
  assert.deepEqual(c32.map(({ id }) => id).sort(), noms.map((nom) => `C32:${nom}`).sort());
});

test('(L10) quatre instances d’icône dans un hôte gardent leurs quatre C66', () => {
  const icone = (nom: string): LayerLu => ({
    ...layer(nom, nom), type: 'INSTANCE', parent: 'racine',
    instanceDe: { cle: 'lib', nom: 'carre-pointille', distante: true, pilotee: 'Glyph#1:2' },
  });
  const noms = ['Icon 1', 'Icon 2', 'Icon 3', 'Icon 4'];
  const r = releve('Balise', [['Size', ['Small']]], () => [layer('racine', 'Cadre'), ...noms.map(icone)]);
  const c66 = dugCode(controlerLaTypographie(r, catalogue([])), 'C66').filter(({ faits }) => faits.motif === 'autre-composant');
  assert.deepEqual(c66.map(({ faits }) => faits.calque).sort(), noms);
});

test('(L11) aucun candidat C29 de largeur ou de hauteur n’apparaît, et le token du cran final n’est proposé ni pour un gap ni pour un radius', () => {
  const noms = ['Jauge/Size/sm', 'Jauge/Size/gap'];
  const r = releve('Jauge', [['Size', ['Small']]], () => [{
    ...layer('racine', 'Cadre'), valeursEnDur: [{ champ: 'width', valeur: 16 }, { champ: 'height', valeur: 16 }, { champ: 'itemSpacing', valeur: 16 }, { champ: 'cornerRadius', valeur: 16 }],
  }]);
  const c = catalogue(noms);
  c.variables = noms.map((nom) => ({ ...jeton(nom), valeurs: { l: { valeur: 16 } } }));
  const c29 = dugCode(proposerLesCorrections(r, c, []), 'C29');
  assert.deepEqual(c29.map(({ faits }) => faits.champ).sort(), ['cornerRadius', 'itemSpacing']);
  const candidats = c29.flatMap(({ correction, question }) => [correction?.apres.nom, ...(question?.candidats.map(({ nom }) => nom) ?? [])]);
  assert.deepEqual(candidats.filter((nom) => nom !== undefined), ['Jauge/Size/gap']);
});
