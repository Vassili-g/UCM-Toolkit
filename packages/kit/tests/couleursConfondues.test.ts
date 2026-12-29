/** Les dossiers dont toutes les couleurs deviennent identiques dans un mode, sur des couleurs inventées en structure libre. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { CatalogueDeReference, CollectionDuCatalogue, ValeurDeMode, VariableDuCatalogue } from '../src/controles/catalogue.js';
import { controlerLesCouleursConfondues } from '../src/controles/couleursConfondues.js';
import { ajouterUneExceptionDeJeu, lireLeChoixDesJeux, retirerUneExceptionDeJeu, SANS_CHOIX_DE_JEUX, texteDuChoixDesJeux } from '../src/controles/jeuxDeStyles.js';

const gris = (v: number, a = 1): ValeurDeMode => ({ valeur: { r: v, g: v, b: v, a } });
const [NOIR, BLANC, PROCHE] = [gris(0), gris(1), gris(0.9)];
const collection = (nom: string, ...modes: string[]): CollectionDuCatalogue => ({ cle: nom, nom, role: null, etat: 'lue', modes: modes.map((mode) => ({ id: `${nom}:${mode}`, nom: mode })), modeParDefaut: `${nom}:${modes[0]}` });
const variable = (ou: string, nom: string, valeurs: Record<string, ValeurDeMode>, extra: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle: `${ou}/${nom}`, nom, collection: ou, type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [`${ou}:${mode}`, valeur])), ...extra });
const catalogue = (collections: CollectionDuCatalogue[], variables: VariableDuCatalogue[]): CatalogueDeReference => ({ version: 1, library: null, architecture: 'libre', collections, variables });
const MARQUES = collection('Marques', 'rouge', 'verte', 'neutre');
/** Un bandeau dont le texte et le fond se confondent dans les marques de `confondues`. */
const bandeau = (dossier: string, confondues: string[], extra: [Partial<VariableDuCatalogue>, Partial<VariableDuCatalogue>] = [{}, {}]): VariableDuCatalogue[] => [
  variable('Marques', `${dossier}/fond`, { rouge: BLANC, verte: BLANC, neutre: BLANC }, extra[0]),
  variable('Marques', `${dossier}/texte`, Object.fromEntries(['rouge', 'verte', 'neutre'].map((m) => [m, confondues.includes(m) ? BLANC : NOIR])), extra[1]),
];
const faits = (c: CatalogueDeReference, choix = SANS_CHOIX_DE_JEUX, gardes = false) => controlerLesCouleursConfondues(c, choix, { gardes }).map((constat) => constat.faits);

test('un texte de la couleur de son fond dans une marque reçoit un constat à vérifier, sans correction', () => {
  const [constat, ...autres] = controlerLesCouleursConfondues(catalogue([MARQUES], bandeau('bandeau', ['neutre'])));
  assert.equal(autres.length, 0);
  assert.deepEqual([constat.code, constat.type, constat.correction, constat.corrections], ['C63', 'verifier', undefined, undefined]);
  assert.deepEqual(constat.faits, {
    genre: 'couleurs-confondues', dossiers: 'Marques/bandeau', nombreDeDossiers: 1, nombre: 2, cles: 'Marques/bandeau/fond\nMarques/bandeau/texte',
    combinaisons: 'neutre', nombreDeCombinaisons: 1, couleur: '#FFFFFF',
  });
});

test('rien à dire : structure UCM, couleurs distinctes, confondues partout, jamais lisibles, transparentes ou seules', () => {
  const ucm = catalogue([MARQUES], bandeau('bandeau', ['neutre']));
  delete ucm.architecture;
  assert.deepEqual(faits(ucm), []);
  assert.deepEqual(faits(catalogue([MARQUES], bandeau('bandeau', []))), []);
  assert.deepEqual(faits(catalogue([MARQUES], bandeau('bandeau', ['rouge', 'verte', 'neutre']))), []);
  const sansContraste = [variable('Marques', 'fond/repos', { rouge: BLANC, verte: BLANC, neutre: BLANC }), variable('Marques', 'fond/survol', { rouge: PROCHE, verte: PROCHE, neutre: BLANC })];
  assert.deepEqual(faits(catalogue([MARQUES], sansContraste)), []);
  const vide = gris(1, 0);
  const transparentes = [variable('Marques', 'a/fond', { rouge: BLANC, verte: BLANC, neutre: vide }), variable('Marques', 'a/texte', { rouge: NOIR, verte: NOIR, neutre: vide })];
  assert.deepEqual(faits(catalogue([MARQUES], transparentes)), []);
  assert.deepEqual(faits(catalogue([MARQUES], bandeau('bandeau', ['neutre']).slice(1))), []);
});

test('les scopes de Figma écartent deux couleurs qui ne peuvent pas être un texte et son fond', () => {
  const lire = (fond: string[], texte: string[]) => faits(catalogue([MARQUES], bandeau('bandeau', ['neutre'], [{ scopes: fond }, { scopes: texte }]))).length;
  assert.equal(lire(['FRAME_FILL'], ['TEXT_FILL']), 1);
  assert.equal(lire(['STROKE_COLOR'], ['STROKE_COLOR']), 0);
});

test('une variable de library, une collection non lue ou une valeur absente ne se juge pas', () => {
  assert.deepEqual(faits(catalogue([MARQUES], bandeau('bandeau', ['neutre'], [{ distante: true }, {}]))), []);
  assert.deepEqual(faits(catalogue([{ ...MARQUES, etat: 'inaccessible' }], bandeau('bandeau', ['neutre']))), []);
  const variables = bandeau('bandeau', ['neutre']);
  delete variables[1]!.valeurs!['Marques:neutre'];
  assert.deepEqual(faits(catalogue([MARQUES], variables)), []);
});

test('les dossiers d’un même parent confondus dans les mêmes modes partagent un constat', () => {
  const lus = faits(catalogue([MARQUES], [...bandeau('alerte/info', ['neutre']), ...bandeau('alerte/erreur', ['neutre']), ...bandeau('alerte/succes', ['verte']), ...bandeau('carte/info', ['neutre'])]));
  assert.deepEqual(lus.map(({ dossiers, combinaisons }) => [dossiers, combinaisons]), [
    ['Marques/alerte/info\nMarques/alerte/erreur', 'neutre'], ['Marques/alerte/succes', 'verte'], ['Marques/carte/info', 'neutre'],
  ]);
});

const MODES = collection('Mode', 'clair', 'sombre');
const versLeTheme = (cible: string): Record<string, ValeurDeMode> => ({ clair: { alias: `Marques/clair/${cible}` }, sombre: { alias: `Marques/sombre/${cible}` } });
const lie = (): VariableDuCatalogue[] => [variable('Mode', 'bandeau/fond', versLeTheme('bandeau/fond')), variable('Mode', 'bandeau/texte', versLeTheme('bandeau/texte'))];

test('le dossier du bout de la chaîne porte seul le constat, et cite les seuls modes qui décident', () => {
  const partout = catalogue([MARQUES, MODES], [...bandeau('clair/bandeau', ['neutre']), ...bandeau('sombre/bandeau', ['neutre']), ...lie()]);
  assert.deepEqual(faits(partout).map(({ dossiers, combinaisons }) => [dossiers, combinaisons]), [['Mode/bandeau', 'neutre']]);
  const enSombre = catalogue([MARQUES, MODES], [...bandeau('clair/bandeau', []), ...bandeau('sombre/bandeau', ['neutre']), ...lie()]);
  assert.deepEqual(faits(enSombre).map(({ dossiers, combinaisons }) => [dossiers, combinaisons]), [['Mode/bandeau', 'sombre + neutre']]);
});

test('garder un mode laisse les autres à vérifier, et se défait', () => {
  const lu = catalogue([MARQUES], bandeau('bandeau', ['verte', 'neutre']));
  assert.equal(faits(lu)[0]!.combinaisons, 'verte\nneutre');
  const exception = { confondues: 'Marques/bandeau', mode: 'neutre' };
  const choix = ajouterUneExceptionDeJeu(SANS_CHOIX_DE_JEUX, exception);
  assert.deepEqual(lireLeChoixDesJeux(JSON.parse(texteDuChoixDesJeux(choix))).exceptions, [exception]);
  assert.deepEqual(faits(lu, choix).map(({ combinaisons, garde }) => [combinaisons, garde]), [['verte', undefined]]);
  assert.deepEqual(faits(lu, choix, true).map(({ combinaisons, garde }) => [combinaisons, garde]), [['verte', undefined], ['neutre', 'oui']]);
  const constats = controlerLesCouleursConfondues(lu, choix, { gardes: true });
  assert.equal(new Set(constats.map(({ id }) => id)).size, 2);
  assert.deepEqual(faits(lu, retirerUneExceptionDeJeu(choix, exception)), faits(lu));
});

// Régression de l'audit controles-couleurs-et-mapping-009 : la borne compte les combinaisons énumérées, pas le produit des modes.
test('deux collections de 17 modes de même nom donnent 17 combinaisons : le dossier se juge', () => {
  const modes = Array.from({ length: 17 }, (_, rang) => `mode${rang}`);
  const parMode = (valeur: (rang: number) => ValeurDeMode) => Object.fromEntries(modes.map((mode, rang) => [mode, valeur(rang)]));
  const lu = catalogue([collection('Source', ...modes), collection('Base', ...modes)], [
    variable('Source', 'bandeau/fond', parMode((rang) => ({ alias: 'Base/fond' }))),
    variable('Source', 'bandeau/texte', parMode((rang) => ({ alias: 'Base/texte' }))),
    variable('Base', 'fond', parMode(() => BLANC), { distante: true }),
    variable('Base', 'texte', parMode((rang) => (rang === 0 ? BLANC : NOIR)), { distante: true }),
  ]);
  assert.deepEqual(faits(lu).map(({ combinaisons }) => combinaisons), ['mode0']);
});
