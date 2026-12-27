/** Diagnostics de contours par côté et cibles des calques de pièces (P22, 2.3). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { calquesDePublication, declarerLesRacinesDeVariants, localisationsDe, partiesDe, reporterLocalisations } from '../src/composant/contract/localisation';
import { cadre, feuilleDuContour, occurrence, pointsDuContour } from './aides/calquesDePiece';

test('2.3a, les épaisseurs par côté sans variable ont leur texte', async () => {
  const warnings = await pointsDuContour([cadre()]);
  const point = partiesDe(warnings).get(warnings[0]);
  assert.equal(point?.titre, 'Layer « Cadre », stroke weight : les côtés ont des épaisseurs différentes, et aucun n\'est relié à une variable.');
  assert.equal(point?.impact, "Le développeur n'aura pas ces épaisseurs.");
  assert.equal(point?.action, "Reliez chaque côté dont l'épaisseur n'est pas nulle à une variable, puis réexportez.");
});

test('2.3a, une épaisseur unique sans variable garde son texte', async () => {
  const warnings = await pointsDuContour([cadre('1:2', [1, 1, 1, 1])]);
  assert.equal(warnings[0], "Layer « Cadre », stroke weight : aucune variable Figma n'est reliée. Le développeur n'aura pas cette valeur. Reliez-la à une variable, puis réexportez.");
});

test('2.3a, les racines de variants gardent leur point commun sans nom de calque', async () => {
  const noeuds = [cadre('40:1'), Object.assign(cadre('40:2'), { name: 'Position=Last' })];
  const warnings: string[] = [];
  declarerLesRacinesDeVariants(warnings, noeuds);
  for (const noeud of noeuds) await pointsDuContour([noeud], warnings);
  assert.equal(new Set(warnings).size, 1);
  assert.equal(partiesDe(warnings).get(warnings[0])?.titre, 'stroke weight : aucune variable Figma n’est reliée à cette propriété.');
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['40:1', '40:2']);
});

test('2.3b, un calque non surchargé nomme son composant et vise le maître', async () => {
  const warnings = await pointsDuContour([occurrence()]);
  assert.match(warnings[0], /^Layer « Cadre » du composant « \.Segment », stroke weight/);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['1:2']);
  const copie: string[] = [...warnings];
  reporterLocalisations(warnings, copie);
  const localisations = new Map(localisationsDe(copie));
  assert.deepEqual(calquesDePublication(localisations.get(warnings[0])!), ['I20:1;1:2']);
});

test('2.3b, neuf calques d’instances donnent trois cibles du maître', async () => {
  const warnings: string[] = [];
  for (let rang = 1; rang <= 3; rang += 1) {
    for (const id of ['1:2', '1:3', '1:4']) {
      const noeud = Object.assign(occurrence(rang), { id: `I20:${rang};${id}` });
      await pointsDuContour([noeud], warnings);
    }
  }
  assert.equal(new Set(warnings).size, 1);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['1:2', '1:3', '1:4']);
});

test('2.3b, une épaisseur surchargée garde la cible de l’instance', async () => {
  for (const champ of ['strokeWeight', 'strokeTopWeight']) {
    const warnings = await pointsDuContour([occurrence(1, { surcharges: [champ] })]);
    assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['I20:1;1:2']);
  }
});

test('2.3b, une surcharge d’un autre champ laisse la cible du maître', async () => {
  const warnings = await pointsDuContour([occurrence(1, { surcharges: ['fills'] })]);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['1:2']);
});

test('2.3b, le maître d’une library garde la cible de l’instance', async () => {
  const warnings = await pointsDuContour([occurrence(1, { distant: true })]);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['I20:1;1:2']);
});

test('2.3b, la recherche traverse un frame et s’arrête à l’instance la plus proche', async () => {
  const noeud = occurrence();
  const instance = noeud.parent!;
  Object.assign(instance, { parent: { type: 'INSTANCE', getMainComponentAsync: () => { throw new Error('instance extérieure lue'); } } });
  Object.assign(noeud, { parent: { type: 'FRAME', parent: instance } });
  const warnings = await pointsDuContour([noeud]);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['1:2']);
});

test('2.3b, un maître inaccessible ou des surcharges illisibles gardent l’instance', async () => {
  const sansMaitre = occurrence();
  Object.assign(sansMaitre.parent!, { getMainComponentAsync: async () => { throw new Error('maître indisponible'); } });
  const sansSurcharges = occurrence(2);
  Object.assign(sansSurcharges.parent!, { overrides: undefined });
  for (const noeud of [sansMaitre, sansSurcharges]) {
    const warnings = await pointsDuContour([noeud]);
    assert.deepEqual(localisationsDe(warnings).get(warnings[0]), [noeud.id]);
  }
});

test('2.3c, le conflit cite les deux variantes sans changer l’impact ni l’action', async () => {
  const premier = occurrence(1);
  const dernier = Object.assign(occurrence(2, { variante: 'Position=Last' }), { strokeRightWeight: 1, strokeLeftWeight: 0 });
  const liaison = { type: 'VARIABLE_ALIAS', id: 'epaisseur' };
  const peinture = { strokes: [{ type: 'VARIABLE_ALIAS', id: 'contour' }] };
  Object.assign(premier, { boundVariables: { ...peinture, strokeTopWeight: liaison, strokeBottomWeight: liaison, strokeLeftWeight: liaison } });
  Object.assign(dernier, { boundVariables: { ...peinture, strokeTopWeight: liaison, strokeRightWeight: liaison, strokeBottomWeight: liaison } });
  const warnings = await pointsDuContour([premier, dernier]);
  const point = [...partiesDe(warnings).values()].find(point => point.titre.includes('autre épaisseur'));
  assert.equal(point?.titre, 'Layer « Cadre » du composant « .Segment » (Position=Last), stroke : le token {components.balise-action.colors.border} a une autre épaisseur ou un autre alignement que sur « Cadre » (Position=First).');
  assert.equal(point?.impact, "Le contrat ne garde que celui de « Cadre » : la stroke weight et l'alignement de ce layer manqueront au développeur.");
  assert.equal(point?.action, 'Réglez les deux strokes de la même façon, ou reliez-les à deux variables différentes, puis réexportez.');
});

for (const [ecart, geometrie] of [
  ['un autre alignement', { strokeAlign: 'CENTER' }],
  ['une autre place dans la mise en page', { strokesIncludedInLayout: true }],
  ['une autre épaisseur', { strokeWeight: 2, strokeTopWeight: 2, strokeRightWeight: 2, strokeBottomWeight: 2, strokeLeftWeight: 2 }],
] as const) {
  test(`un second layer du même token avec ${ecart} figure sous la clé du contour`, async () => {
    const noeuds = [cadre('1:2', [1, 1, 1, 1]), Object.assign(cadre('1:3', [1, 1, 1, 1]), geometrie)];
    const { strokes } = await feuilleDuContour(noeuds);
    assert.deepEqual(strokes.map(({ nodeIds }) => nodeIds), [['1:2', '1:3']]);
  });
}
