import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens, type LectureDesVariables } from '../src/tokens/exportTokens';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { alias, collection, collectionDistante, rgba, texteInvente as texte, variable, variableDistante } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';

const cocher = (l: LectureDesVariables, cles: string[]) =>
  cles.reduce((etat, cle) => cocherUneLibrary(etat, cle, true), rapprocherLeChoix(releverLesCollections(l), null));

const publiees = (l: LectureDesVariables, choix: ReturnType<typeof cocher>, prefixe: string) =>
  Object.keys(JSON.parse(construireLesTokens(l, choix).content)[prefixe] ?? {}).length;

test('la carte d’une library que seul un style atteint compte les variables publiées', () => {
  const theme = collection('theme', 'Theme', ['Clair']);
  const fond = variable(theme, 'fond', 'fond', 'FLOAT', [4]);
  const l = lectureDuFichier({ collections: [theme], variables: [fond], textStyles: [texte({ boundVariables: { fontSize: alias('distante') } })] });
  const c = collectionDistante('library', 'Briques', ['Clair'], 'cle-briques');
  l.collectionsDistantes.push(c);
  l.variablesDistantes.push(variableDistante(c, 'distante', 'taille', 'FLOAT', [18], 'cle-distante'));
  const choix = cocher(l, ['cle-briques']);
  const publie = publiees(l, choix, 'briques');
  const carte = vueDuChoix(l, choix).libraries.find(({ key }) => key === 'cle-briques')!.nombreDeVariables;
  assert.equal(publie, 1);
  assert.equal(carte, publie);
});

test('la carte d’une library compte la variable que publie le mode Sombre d’une variable publiée', () => {
  const theme = collection('theme', 'Theme', ['Clair']);
  const socle = collectionDistante('socle', 'Socle', ['Clair', 'Sombre'], 'cle-socle');
  const primitive = variableDistante(socle, 'VariableID:p/1', 'primitive-sombre', 'COLOR', [rgba(0, 0, 0, 1), rgba(0, 0, 0, 1)], 'p-key');
  const brand = variableDistante(socle, 'VariableID:b/1', 'brand', 'COLOR', [rgba(1, 0, 0, 1), alias(primitive.id)], 'b-key');
  const fond = variable(theme, 'fond', 'fond', 'COLOR', [alias(brand.id)]);
  const l = lectureDuFichier({ collections: [theme], variables: [fond], textStyles: [] }, {
    collectionsDistantes: [socle], variablesDistantes: [brand, primitive],
  });
  const choix = cocher(l, ['cle-socle']);
  const publie = publiees(l, choix, 'socle');
  const carte = vueDuChoix(l, choix).libraries.find(({ key }) => key === 'cle-socle')!.nombreDeVariables;
  assert.equal(publie, 2);
  assert.equal(carte, publie);
});

test('la carte prend le nom de la version que le fichier publie', () => {
  const theme = collection('theme', 'Theme', ['Clair']);
  const ancienne = collectionDistante('socle-a', 'Socle', ['Clair'], 'cle-socle');
  const nouvelle = collectionDistante('socle-b', 'Socle Neuf', ['Clair'], 'cle-socle');
  const x = variableDistante(ancienne, 'VariableID:x/1', 'x', 'FLOAT', [1], 'x-key');
  const y = variableDistante(nouvelle, 'VariableID:y/1', 'y', 'FLOAT', [2], 'y-key');
  const z = variableDistante(nouvelle, 'VariableID:z/1', 'z', 'FLOAT', [3], 'z-key');
  const fond = variable(theme, 'fond', 'fond', 'FLOAT', [alias(x.id)]);
  const style = texte({ boundVariables: { fontSize: alias(y.id), paragraphSpacing: alias(z.id) } as TextStyle['boundVariables'] });
  const l = lectureDuFichier({ collections: [theme], variables: [fond], textStyles: [style] }, {
    collectionsDistantes: [ancienne, nouvelle], variablesDistantes: [x, y, z],
  });
  const choix = cocher(l, ['cle-socle']);
  const document = JSON.parse(construireLesTokens(l, choix).content);
  const prefixePublie = Object.keys(document).find((cle) => cle.startsWith('socle'));
  const carte = releverLesCollections(l, new Set(['fond'])).libraries.find(({ key }) => key === 'cle-socle')!;
  assert.equal(prefixePublie, 'socle-neuf');
  assert.equal(carte.nom, 'Socle Neuf');
});

// exporter-tokens-calcul-029
test('une ombre masquée liée à une variable de library ne publie pas la library', () => {
  const couleurs = collection('couleurs', 'Couleurs', ['Clair']);
  const locale = variable(couleurs, 'locale', 'locale', 'COLOR', [rgba(1, 0, 0, 1)]);
  const c = collectionDistante('couleurs-lib', 'Couleurs', ['Clair'], 'cle-couleurs');
  const v = variableDistante(c, 'remote-v', 'distante', 'COLOR', [rgba(0, 0, 1, 1)], 'cle-remote-v');
  const l = lectureDuFichier({ collections: [couleurs], variables: [locale], textStyles: [] }, { collectionsDistantes: [c], variablesDistantes: [v] });
  const ombre = (champs: Record<string, unknown>) => ({ type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.3), offset: { x: 1, y: 4 }, radius: 8, spread: 2, visible: true, blendMode: 'NORMAL', ...champs });
  l.stylesDEffet = [{ id: 'ombre', key: 'ombre', name: 'Ombre', description: '', boundVariables: {},
    effects: [ombre({}), ombre({ visible: false, boundVariables: { color: alias('remote-v') } })] }] as LectureDesVariables['stylesDEffet'];
  const sortie = construireLesTokens(l, cocher(l, ['cle-couleurs']));
  assert.equal(JSON.parse(sortie.content).couleurs.distante, undefined);
  assert.deepEqual([...sortie.parties.values()].filter((p) => p.severite === 'danger'), []);
});
