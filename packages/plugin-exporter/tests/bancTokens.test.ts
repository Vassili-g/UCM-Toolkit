/** Les chiffres du banc restent exploitables après une erreur et ne publient aucune donnée du fichier. */
import assert from 'node:assert/strict';
import test from 'node:test';

test('les statistiques séparent le froid des cinq passages', async () => {
  const { statistiques } = await import('../src/banc/mesures');
  assert.deepEqual(statistiques([90, 8, 2, 6, 4, 10]), { froid: 90, mediane: 6, minimum: 2, maximum: 10, passages: 5 });
});

test('une erreur de mesure reste anonyme et les passages suivants tournent', async () => {
  const { creerMesures, PASSAGES_DANS_FIGMA } = await import('../src/banc/mesures');
  const mesures = creerMesures(() => 0, async () => {});
  let appels = 0;
  const resultat = await mesures.mesurer(() => { if (++appels === 2) throw new Error('Nom client / identifiant / valeur'); return 3; });
  assert.equal(appels, PASSAGES_DANS_FIGMA);
  assert.equal(resultat.erreurs, 1);
  assert.ok(!JSON.stringify(resultat).includes('client'));
});

test('le bilan ne garde que les nombres et les égalités, sans le résultat mesuré', async () => {
  const { creerMesures } = await import('../src/banc/mesures');
  const mesures = creerMesures(() => 0, async () => {});
  const resultat = await mesures.mesurer(() => ({ name: 'SECRET', id: 'SECRET', value: 'SECRET' }));
  assert.ok(!JSON.stringify(resultat).includes('SECRET'));
  assert.deepEqual(mesures.taches(), { plusLongueMs: 0, plusDe50Ms: 0 });
});

test('un échec du traitement du résultat compte un seul passage en erreur', async () => {
  const { creerMesures, PASSAGES_DANS_FIGMA } = await import('../src/banc/mesures');
  const mesures = creerMesures(() => 0, async () => {});
  const resultat = await mesures.mesurer(() => 7, () => { throw new Error('SECRET'); });
  assert.equal(resultat.erreurs, PASSAGES_DANS_FIGMA);
  assert.equal(resultat.passages, 0);
});

test('la signature mesure les exports par rang et continue après un premier export en échec', async () => {
  const { node } = await import('./aides/figmaFaux');
  const { creerMesures, PASSAGES_DANS_FIGMA } = await import('../src/banc/mesures');
  const { mesurerLeComposant } = await import('../src/banc/composant');
  let appels = 0;
  const sujet = node('COMPONENT', 'SECRET', [], {
    getSharedPluginData: () => 'SECRET',
    exportAsync: async () => { if (++appels === 1) throw new Error('SECRET'); return { name: 'SECRET' }; },
  });
  const precedent = (globalThis as any).figma;
  (globalThis as any).figma = { root: { getSharedPluginData: () => 'SECRET' } };
  try {
    const bilan = await mesurerLeComposant(sujet, creerMesures(() => 0, async () => {}));
    assert.equal(bilan.signature.erreurs, 1);
    assert.equal(bilan.signature.froid, null);
    assert.equal(bilan.exports[0].exportAsync.froid, null);
    assert.equal(bilan.exports[0].exportAsync.passages, PASSAGES_DANS_FIGMA - 1);
    assert.ok(!JSON.stringify(bilan).includes('SECRET'));
  } finally { (globalThis as any).figma = precedent; }
});
