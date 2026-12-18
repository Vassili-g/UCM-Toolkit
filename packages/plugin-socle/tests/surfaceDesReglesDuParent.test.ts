/** La surface des règles du parent : ce que l'hôte déclare et ce que ses pièces internes lui prêtent, jamais une prop exposée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { modeleDeRegles, restreindreAuParent, surfaceDesReglesDuParent, type ContratLu } from '../src/composant/template/modele';

const enumDe = (...values: string[]) => ({ type: 'enum', values, default: values[0] });
const contrat = {
  props: {
    variant: enumDe('solid', 'outline'),
    size: enumDe('sm', 'md'),
    color: enumDe('a', 'b', 'c', 'd', 'e', 'f'),
    iconLeftSize: enumDe('sm', 'md'),
    celluleSize: enumDe('small', 'large'),
  },
} as unknown as ContratLu;

test('la surface réunit les clés déclarées et celles que les pièces internes prêtent au parent', () => {
  assert.deepEqual([...surfaceDesReglesDuParent(new Set(['variant']), ['size'])!], ['variant', 'size']);
});

test('une prop exposée par une instance n’entre pas dans la surface', () => {
  const surface = surfaceDesReglesDuParent(new Set(['variant', 'size']), [])!;
  assert.ok(!surface.has('color') && !surface.has('celluleSize'));
  const modele = modeleDeRegles('Hote', restreindreAuParent(contrat, surface));
  const cibles = modele.sections.flatMap((section) => section.elements).flatMap((element) => (element.genre === 'regle' && element.cible ? [element.cible] : []));
  assert.ok(!cibles.some((cible) => /^(color|celluleSize)\./.test(cible)), cibles.join(', '));
});

test('la taille d’une icône exposée est écartée de la surface, même prêtée au parent', () => {
  const surface = surfaceDesReglesDuParent(new Set(['variant']), ['iconLeftSize', 'size'], ['iconLeftSize'])!;
  assert.deepEqual([...surface], ['variant', 'size']);
});

test('déclarations illisibles : pas de surface, l’appelant garde son repli', () => {
  assert.equal(surfaceDesReglesDuParent(null, ['size'], ['iconLeftSize']), null);
});
