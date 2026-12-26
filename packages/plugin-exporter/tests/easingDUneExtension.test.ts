import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUnMode, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { collection, extension, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';

function exporter(valeur: { type: string; easingFunctionSpring?: { mass: number; stiffness: number; damping: number } }, racineInvalide = false, sansSombre = false) {
  const base = collection('mouvement', 'Mouvement', ['Clair', 'Sombre']);
  const courbe = variable(base, 'courbe', 'courbe', 'EASING', [
    { type: 'LINEAR' } as any,
    (racineInvalide ? valeur : { type: 'LINEAR' }) as any,
  ]);
  const duree = variable(base, 'duree', 'duree', 'TIMING', [0.2, 0.3]);
  const marque = extension('marque', 'Marque', base, base, { courbe: { '1': valeur as any } });
  const fichier = avecDesCles({ collections: [base, marque], variables: [courbe, duree], textStyles: [] });
  const lecture = lectureDuFichier(fichier);
  const releve = releverLesCollections(lecture);
  const choix = rapprocherLeChoix(releve, null);
  const sortie = construireLesTokens(lecture, sansSombre ? cocherUnMode(choix, 'mouvement', 'Sombre', false, releve) : choix);
  return { arbre: JSON.parse(sortie.content), warnings: sortie.warnings,
    bloquants: [...sortie.parties.values()].filter((point) => point.severite === 'danger') };
}

const valide = exporter({ type: 'LINEAR' });
test('témoin, une courbe valide conserve la surcharge du second mode', () => {
  assert.deepEqual(valide.arbre.mouvement.courbe.$extensions['com.ucm.extensions'], {
    marque: { sombre: [0, 0, 1, 1] },
  });
  assert.ok(valide.arbre.mouvement.duree);
});

for (const [nom, valeur, cause] of [
  ['ressort', { type: 'CUSTOM_SPRING', easingFunctionSpring: { mass: 1, stiffness: 100, damping: 10 } }, /ressort/i],
  ['HOLD', { type: 'HOLD' }, /hold/i],
] as const) {
  const sortie = exporter(valeur);
  test(`témoin, ${nom} dans la racine écarte la variable et nomme la cause`, () => {
    const racine = exporter(valeur, true);
    assert.equal(racine.arbre.mouvement.courbe, undefined);
    assert.match(racine.warnings.join('\n'), cause);
    assert.ok(racine.arbre.mouvement.duree);
  });
  test(`${nom} dans l'extension écarte la variable entière du fichier`, () => {
    assert.ok(sortie.arbre.mouvement.duree);
    assert.deepEqual(sortie.bloquants, [], 'La variable sort du fichier : rien ne bloque la publication.');
    assert.equal(sortie.arbre.mouvement.courbe, undefined,
      'La variable doit être exclue, au lieu de porter une surcharge null.');
  });
  test(`${nom} dans l'extension produit un constat qui nomme la cause et Marque`, () => {
    const diagnostic = sortie.warnings.join('\n');
    assert.match(diagnostic, cause);
    assert.match(diagnostic, /Marque/i);
  });
}

test('la surcharge sans courbe d’un mode décoché n’écarte pas la variable', () => {
  const { arbre, warnings } = exporter({ type: 'HOLD' }, false, true);
  assert.deepEqual(arbre.mouvement.courbe.$value, [0, 0, 1, 1]);
  assert.equal(warnings.some((phrase) => phrase.includes('Sombre')), false);
});
