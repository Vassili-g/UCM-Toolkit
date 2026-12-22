/** P58 8.8 et 8.9 : association des dossiers aux modes dès l'analyse, et départage par le dossier commun des candidates. Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLesJeuxDeStyles, controlerLesStyles, lireLeChoixDesJeux, modesDesDossiersProposes, SANS_CHOIX_DE_JEUX,
  type CatalogueDeReference, type ChoixDesJeux, type StyleDeTexteLu, type VariableDuCatalogue,
} from '../src/controles/index.js';

const DOSSIERS = ['Mobile', 'Tablette', 'Bureau'];
const MODES = [{ id: 'm', nom: 'Mobile' }, { id: 't', nom: 'Tablette' }, { id: 'b', nom: 'Bureau' }];
const TAILLES = [14, 16, 18];
const INTERLIGNES = [20, 24, 28];

const variable = (cle: string, nom: string, valeurs: readonly (number | string)[], scope?: string, collection = 'c'): VariableDuCatalogue => ({
  cle, nom, collection, type: typeof valeurs[0] === 'string' ? 'STRING' : 'FLOAT', etat: 'presente', ...(scope ? { scopes: [scope] } : {}),
  valeurs: Object.fromEntries(MODES.map(({ id }, i) => [id, { valeur: valeurs[i] }])),
});
const taille = (cle: string, nom: string) => variable(cle, nom, TAILLES, 'FONT_SIZE');
const interligne = (cle: string, nom: string) => variable(cle, nom, INTERLIGNES, 'LINE_HEIGHT');

const catalogue = (variables: VariableDuCatalogue[], collections: CatalogueDeReference['collections'] = []): CatalogueDeReference => ({
  version: 1, architecture: 'libre', library: null,
  collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: MODES }, ...collections], variables,
});
const styles = (plus: Partial<StyleDeTexteLu> = {}): StyleDeTexteLu[] => DOSSIERS.map((dossier, i) => ({
  sorte: 'texte', id: dossier, nom: `${dossier}/Titre/Grand`, taille: TAILLES[i], interligne: { unite: 'PIXELS', valeur: INTERLIGNES[i] }, liees: [], ...plus,
}));
const analyser = (variables: VariableDuCatalogue[], choixDesJeux: ChoixDesJeux = SANS_CHOIX_DE_JEUX, lus = styles()) =>
  controlerLesStyles({ styles: lus, catalogue: catalogue(variables), architecture: 'libre', choixDesJeux });
const duMode = (constats: ReturnType<typeof analyser>) => constats.filter(c => c.faits.genre === 'style-du-mode');
const citees = (constats: ReturnType<typeof analyser>, champ: string) => duMode(constats).filter(c => c.faits.champ === champ).map(c => c.correction?.apres.nom ?? null);
const UNE = [taille('s', 'Echelle/Grand/un'), interligne('l', 'Echelle/Grand/deux')];
const associations = DOSSIERS.map((dossier, i) => ({ dossier, collection: 'c', mode: MODES[i].id }));

// ---------- L'association ----------

test('sans association rangée, l’analyse associe les dossiers aux modes de même nom', () => {
  const constats = analyser(UNE);
  assert.equal(duMode(constats).filter(c => c.correction).length, 6);
  assert.equal(constats.filter(c => c.code === 'C95').length, 0);
});

test('une association vide s’applique telle quelle : aucune liaison proposée', () => {
  const constats = analyser(UNE, lireLeChoixDesJeux({ champs: [], espaces: false, exceptions: [], modesDesDossiers: [] }));
  assert.equal(duMode(constats).length, 0);
  assert.equal(constats.filter(c => c.code === 'C95').length, 3);
});

test('une association rangée à la main l’emporte sur les noms', () => {
  const inversee = lireLeChoixDesJeux({ champs: [], espaces: false, exceptions: [], modesDesDossiers: [
    { dossier: 'Mobile', collection: 'c', mode: 'b' }, { dossier: 'Tablette', collection: 'c', mode: 't' }, { dossier: 'Bureau', collection: 'c', mode: 'm' },
  ] });
  assert.equal(duMode(analyser(UNE, inversee)).length, 0);
  assert.equal(duMode(analyser(UNE, lireLeChoixDesJeux({ champs: [], espaces: false, exceptions: [], modesDesDossiers: associations }))).length, 6);
});

test('la proposition ignore la casse et les espaces de bord', () => {
  const collection = { cle: 'c', nom: 'Mise en page', role: null, etat: 'lue' as const, modes: [{ id: 'm', nom: ' mobile ' }, { id: 't', nom: 'TABLETTE' }, { id: 'b', nom: 'bureau' }] };
  assert.deepEqual(modesDesDossiersProposes({ ...catalogue([]), collections: [collection] }, DOSSIERS), associations);
});

test('la proposition retient la collection qui nomme le plus de dossiers, la première à égalité, et ignore une collection illisible', () => {
  const autre = (cle: string, noms: string[], etat: 'lue' | 'inaccessible' = 'lue') => ({ cle, nom: cle, role: null, etat, modes: noms.map(nom => ({ id: `${cle}:${nom}`, nom })) });
  const lu = (collections: CatalogueDeReference['collections']) => modesDesDossiersProposes({ ...catalogue([]), collections }, [...DOSSIERS, 'Mobile']);
  assert.deepEqual(lu([autre('a', ['Mobile']), autre('z', ['Mobile', 'Bureau'])]).map(a => `${a.collection}:${a.dossier}`), ['z:Mobile', 'z:Bureau']);
  assert.deepEqual(lu([autre('a', ['Mobile']), autre('z', ['Bureau'])]).map(a => a.collection), ['a']);
  assert.deepEqual(lu([autre('a', DOSSIERS, 'inaccessible'), autre('z', ['Mobile'])]).map(a => a.collection), ['z']);
  assert.deepEqual(lu([autre('a', ['Ailleurs'])]), []);
});

test('le dossier à garder des dossiers identiques suit la proposition quand aucune association n’est rangée', () => {
  const lies: StyleDeTexteLu[] = ['Bureau', 'Mobile'].flatMap(dossier => ['Titre', 'Corps'].map(nom => ({
    sorte: 'texte' as const, id: `${dossier}/${nom}`, nom: `${dossier}/${nom}`, liees: ['fontSize'],
    liaisons: [{ champ: 'fontSize', variable: { id: nom, cle: nom, nom, collection: 'Mise en page', type: 'FLOAT' as const, distante: false } }],
  })));
  const identiques = (choix: ChoixDesJeux) => controlerLesJeuxDeStyles(lies, choix, 'libre', { catalogue: catalogue([]) }).find(c => c.faits.genre === 'jeux-identiques')!.faits.aGarder;
  assert.equal(identiques({ champs: ['taille'], espaces: false, exceptions: [] }), 'Mobile');
  assert.equal(identiques({ champs: ['taille'], espaces: false, exceptions: [], modesDesDossiers: [] }), 'Bureau');
});

// ---------- Le dossier commun ----------

const DEUX_DOSSIERS = [
  taille('s1', 'astre/un'), taille('s2', 'galet/un'),
  interligne('l1', 'astre/deux'), interligne('l2', 'ruche/deux'),
];

test('une seule paire de taille et d’interligne sous le même dossier répond aux deux questions', () => {
  const constats = analyser(DEUX_DOSSIERS);
  assert.deepEqual(citees(constats, 'fontSize'), ['astre/un', 'astre/un', 'astre/un']);
  assert.deepEqual(citees(constats, 'lineHeight'), ['astre/deux', 'astre/deux', 'astre/deux']);
  assert.ok(duMode(constats).every(c => c.question === undefined && c.type === 'corriger'));
  assert.ok(duMode(constats).every(c => c.champsDeStyle![0].candidats.length === 1));
});

test('deux paires sous un dossier commun laissent la question', () => {
  const constats = analyser([...DEUX_DOSSIERS, taille('s3', 'ruche/un')]);
  assert.equal(duMode(constats).filter(c => c.question).length, 6);
  assert.equal(duMode(constats).filter(c => c.correction).length, 0);
});

test('aucun dossier commun laisse la question, et la racine n’est pas un dossier commun', () => {
  for (const variables of [
    [taille('s1', 'astre/un'), taille('s2', 'galet/un'), interligne('l1', 'ruche/deux'), interligne('l2', 'menhir/deux')],
    [taille('s1', 'un'), taille('s2', 'galet/un'), interligne('l1', 'deux'), interligne('l2', 'ruche/deux')],
  ]) {
    const constats = analyser(variables);
    assert.equal(duMode(constats).filter(c => c.question).length, 6);
  }
});

test('une seule taille désigne l’interligne de son dossier', () => {
  const constats = analyser([taille('s1', 'astre/un'), interligne('l1', 'ruche/deux'), interligne('l2', 'astre/deux')]);
  assert.deepEqual(citees(constats, 'lineHeight'), ['astre/deux', 'astre/deux', 'astre/deux']);
});

const FAMILLE = ['Inter', 'Inter', 'Inter'];
const avecFamille = () => styles({ famille: 'Inter' });

test('les autres champs suivent quand un seul dossier les réunit tous', () => {
  const variables = [...DEUX_DOSSIERS, taille('s3', 'ruche/un'), variable('f1', 'ruche/trois', FAMILLE, 'FONT_FAMILY'), variable('f2', 'menhir/trois', FAMILLE, 'FONT_FAMILY')];
  const constats = analyser(variables, SANS_CHOIX_DE_JEUX, avecFamille());
  assert.deepEqual(citees(constats, 'fontSize'), ['ruche/un', 'ruche/un', 'ruche/un']);
  assert.deepEqual(citees(constats, 'lineHeight'), ['ruche/deux', 'ruche/deux', 'ruche/deux']);
  assert.deepEqual(citees(constats, 'fontFamily'), ['ruche/trois', 'ruche/trois', 'ruche/trois']);
});

test('un champ à une seule variable ailleurs n’empêche pas la paire, et un autre champ garde sa question', () => {
  const variables = [...DEUX_DOSSIERS, variable('f1', 'menhir/trois', FAMILLE, 'FONT_FAMILY')];
  const constats = analyser(variables, SANS_CHOIX_DE_JEUX, avecFamille());
  assert.deepEqual(citees(constats, 'fontSize'), ['astre/un', 'astre/un', 'astre/un']);
  assert.deepEqual(citees(constats, 'fontFamily'), ['menhir/trois', 'menhir/trois', 'menhir/trois']);
  const deux = analyser([...variables, variable('f2', 'galet/trois', FAMILLE, 'FONT_FAMILY')], SANS_CHOIX_DE_JEUX, avecFamille());
  assert.equal(duMode(deux).filter(c => c.question && c.faits.champ === 'fontFamily').length, 3);
  assert.deepEqual(citees(deux, 'fontSize'), ['astre/un', 'astre/un', 'astre/un']);
});

test('un champ seul à plusieurs variables n’est pas départagé par la racine', () => {
  const constats = analyser([taille('s1', 'un'), taille('s2', 'galet/un')], SANS_CHOIX_DE_JEUX, styles({ interligne: undefined }));
  assert.equal(duMode(constats).filter(c => c.question).length, 3);
});
