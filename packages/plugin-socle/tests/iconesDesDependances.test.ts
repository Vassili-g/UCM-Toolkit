/** Les règles d'icône restent chez le propriétaire de la dépendance. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDependencyIconLayers, releverLesIconesEn15 } from '../src/composant/contract/iconesDesDependances';
import { analyserLeDessin } from './generateur/analyse';
import { ajouterUneRegleIcone, dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe } from './generateur/capacites';

test('une règle empruntée décrit le glyphe échangé et sa prop dans la pièce', async () => {
  await analyserLeDessin(dessinerLaboratoire('icones-bouton'), async ({ interne }) => {
    const piece = [...interne.pourLaPublication.pieces.values()][0].pourLaPublication;
    const sortie = await releverLesIconesEn15({
      matrix: piece.matrix, composed: piece.composed, chemins: piece.extracted.cheminsParVariant,
      maitres: piece.mainByInstanceId, props: { iconLeft: { type: 'boolean', default: true } }, calquesOrdinaires: [], propres: [],
      empruntees: [{ iconName: 'icone-gauche', policy: 'modifiable' }], decrites: new Set(),
    });
    assert.equal(sortie.icons.iconeGauche.figmaName, 'Lune');
    assert.equal(sortie.icons.iconeGauche.slot, 'icone-gauche');
    assert.equal(sortie.icons.iconeGauche.size, undefined);
    assert.deepEqual(sortie.empruntees, ['iconeGauche']);
    assert.equal(Object.keys(sortie.props).length, 1);
  });
});

test('un maître de glyphe absent garde le calque sans inventer de glyphe', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  let changes = 0;
  for (const n of doc.noeuds) if (n.main === 'etoile-maitre') { n.main = 'absent'; changes += 1; }
  assert.ok(changes > 0);
  await analyserLeDessin(doc, async ({ interne }) => {
    const p = interne.pourLaPublication;
    const maitres = new Map<string, ComponentNode>();
    const resumes = await extractDependencyIconLayers(p.matrix, new Set(['icone-gauche']), p.composed, p.extracted.cheminsParVariant, maitres);
    assert.equal(resumes.length, 1);
    assert.equal(resumes[0].glyphes, undefined);
  });
});

test('une icône statiquement masquée ne fournit aucun résumé', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  for (const id of ['icone-v', 'icone-v-bis']) {
    const n = calqueDe(doc, id);
    n.props.visible = false;
    n.props.componentPropertyReferences = {};
  }
  await analyserLeDessin(doc, async ({ interne }) => {
    const p = interne.pourLaPublication;
    assert.deepEqual(await extractDependencyIconLayers(p.matrix, new Set(['icone-gauche']), p.composed, p.extracted.cheminsParVariant, p.mainByInstanceId), []);
  });
});

test('une règle propre prime sur le prêt et une règle déjà décrite reste absente', async () => {
  await analyserLeDessin(dessinerLaboratoire('icone-hote'), async ({ interne }) => {
    const p = interne.pourLaPublication;
    const entrees = { matrix: p.matrix, composed: p.composed, chemins: p.extracted.cheminsParVariant,
      maitres: p.mainByInstanceId, props: {}, calquesOrdinaires: [],
      propres: [{ iconName: 'icone-gauche', policy: 'modifiable' as const }],
      empruntees: [{ iconName: 'icone-gauche', policy: 'modifiable' as const }], decrites: new Set<string>() };
    const sortie = await releverLesIconesEn15(entrees);
    assert.equal(Object.keys(sortie.icons).length, 1);
    assert.deepEqual(sortie.empruntees, []);
    assert.deepEqual((await releverLesIconesEn15({ ...entrees, decrites: new Set(['iconeGauche']) })).icons, {});
  });
});

test('la règle transmise sur trois niveaux décrit seulement le calque terminal', async () => {
  const doc = dessinerLaboratoire('trois-niveaux');
  ajouterUneRegleIcone(doc, 'Lanternon', 'Pastille');
  await analyserLeDessin(doc, async ({ interne }) => {
    const analyses = [...interne.pourLaPublication.pieces.values()];
    const terminal = analyses.find((p) => p.pourLaPublication.componentSet.name === '.Perle')!;
    const p = terminal.pourLaPublication;
    const sortie = await releverLesIconesEn15({ matrix: p.matrix, composed: p.composed,
      chemins: p.extracted.cheminsParVariant, maitres: p.mainByInstanceId,
      props: { voir: { type: 'boolean', default: true } }, calquesOrdinaires: p.extracted.iconLayers,
      propres: [], empruntees: [{ iconName: 'Pastille', policy: 'modifiable' }], decrites: new Set() });
    assert.equal(sortie.icons.pastille.runtimeProp, 'voirName');
    assert.deepEqual(sortie.empruntees, ['pastille']);
    assert.deepEqual(interne.pourLaPublication.iconesEn15.props.voirName.source, { slotPath: ['cellule'], prop: 'voirName' });
  });
});

test("une règle qui nomme une instance de dépendance n'émet pas « aucun layer de ce nom » et décrit l'icône", async () => {
  const doc = dessinerLaboratoire('icone-hote');
  await analyserLeDessin(doc, async ({ interne, contrat }) => {
    assert.ok(interne.pourLaPublication.iconesEn15.icons.iconeGauche);
    assert.equal(interne.pourLaPublication.iconesEn15.icons.iconeGauche.figmaName, 'Etoile');
    const textes = JSON.stringify(contrat.meta?.diagnostics ?? []);
    assert.ok(!textes.includes('aucun layer de ce nom'), textes);
  });
});

test('une règle au nom introuvable garde son avertissement « aucun layer de ce nom »', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  ajouterUneRegleIcone(doc, 'Lanternon', 'icone-fantome');
  await analyserLeDessin(doc, async ({ interne, contrat }) => {
    const textes = JSON.stringify(contrat.meta?.diagnostics ?? []);
    assert.ok(textes.includes('aucun layer de ce nom'), textes);
    assert.ok(textes.includes('icone-fantome'), textes);
  });
});
