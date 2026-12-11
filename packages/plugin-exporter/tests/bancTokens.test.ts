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

test('un calcul dont le froid dépasse le seuil s’arrête à ce passage', async () => {
  const { creerMesures, FROID_D_UN_CALCUL_LOURD_MS, PASSAGES_DANS_FIGMA } = await import('../src/banc/mesures');
  let temps = 0;
  const mesures = creerMesures(() => temps, async () => {});
  let appels = 0;
  const lourd = await mesures.mesurer(() => { appels++; temps += FROID_D_UN_CALCUL_LOURD_MS + 1; });
  assert.equal(appels, 1);
  assert.equal(lourd.froid, FROID_D_UN_CALCUL_LOURD_MS + 1);
  assert.equal(lourd.passages, 0);
  appels = 0;
  const leger = await mesures.mesurer(() => { appels++; temps += 10; });
  assert.equal(appels, PASSAGES_DANS_FIGMA);
  assert.equal(leger.passages, PASSAGES_DANS_FIGMA - 1);
});

test('la taille comptée sans copie égale la taille UTF-8', async () => {
  const { tailleEnOctets } = await import('../src/banc/composant');
  for (const texte of ['', 'abc', 'é', '€', '😀', 'a😀é€\n', '\ud83d']) {
    assert.equal(tailleEnOctets(texte), Buffer.byteLength(texte, 'utf8'), JSON.stringify(texte));
  }
});

test('le calcul des tokens garde une empreinte de chaque sortie, pas son texte', async () => {
  const { creerCalculsTokens } = await import('../src/banc/calculTokens');
  const { fichierDeTaille } = await import('./aides/fichierDeTaille');
  const { avecDesCles, lectureDuFichier } = await import('./aides/lectureDuFichier');
  const f = fichierDeTaille({ parCollection: 20 });
  const plan = creerCalculsTokens(lectureDuFichier(avecDesCles(f.fichier), f));
  for (const calcul of plan.calculs) calcul.retenir(calcul.calculer());
  assert.ok(plan.sorties().every((sortie) => typeof sortie === 'string' && /^[0-9a-f]{8}$/.test(sortie)));
  assert.ok(plan.longueurs().some((longueur) => longueur > 0));
});

test('le jeu mesure chaque variante, reprend la plus lourde et isole les tâches de la signature sans SECRET', async () => {
  const { mesurerLeComposant, tailleEnOctets } = await import('../src/banc/composant');
  const { creerMesures, PASSAGES_DANS_FIGMA } = await import('../src/banc/mesures');
  let temps = 0;
  let signatureEnCours = false;
  const appels = [0, 0, 0];
  const valeurs = [{ name: 'SECRET' }, { name: 'SECRET', valeur: 'é'.repeat(60) }, { id: 'SECRET' }];
  const durees = [4, 8, 2];
  const enfants = valeurs.map((valeur, rang) => ({ type: 'COMPONENT', id: `SECRET-${rang}`, name: 'SECRET',
    async exportAsync(reglages: unknown) {
      assert.deepEqual(reglages, { format: 'JSON_REST_V1' });
      assert.equal(signatureEnCours, false);
      appels[rang]++; temps += durees[rang]; return valeur;
    } }));
  const composant: any = { type: 'COMPONENT_SET', id: 'SECRET-SET', children: enfants,
    getSharedPluginData: () => 'SECRET', async exportAsync() {
      assert.equal(signatureEnCours, true); temps += 100; return { name: 'SECRET' };
    } };
  const precedent = (globalThis as any).figma;
  (globalThis as any).figma = { root: { getSharedPluginData: () => 'SECRET' } };
  try {
    const bilan = await mesurerLeComposant(composant, creerMesures(() => temps, async () => {}), {
      horloge: () => temps, pause: async () => {}, tachesEcran: {
        async commencer() { signatureEnCours = true; },
        async terminer() { signatureEnCours = false; return { methode: 'longtask', plusLongueMs: 81, plusDe50Ms: 1 }; },
      },
    });
    assert.ok(bilan.variantesSeules);
    assert.ok(bilan.variantesSeules.plusLourde);
    assert.equal(bilan.variantesSeules.nombre, 3);
    assert.deepEqual(bilan.variantesSeules.exportAsync, { froid: 4, mediane: 5, minimum: 2, maximum: 8, passages: 2, erreurs: 0 });
    assert.equal(bilan.variantesSeules.tailleMedianeOctets, [...valeurs.map(v => tailleEnOctets(JSON.stringify(v)))].sort((a,b) => a-b)[1]);
    assert.equal(bilan.variantesSeules.plusLourde.rang, 1);
    assert.equal(bilan.variantesSeules.plusLourde.octets, tailleEnOctets(JSON.stringify(valeurs[1])));
    assert.equal(bilan.variantesSeules.plusLourde.exportAsync.froid, 8);
    assert.deepEqual(appels, [1, 1 + PASSAGES_DANS_FIGMA, 1]);
    assert.deepEqual(bilan.tachesEcranSignature, { methode: 'longtask', plusLongueMs: 81, plusDe50Ms: 1 });
    assert.ok(!JSON.stringify(bilan).includes('SECRET'));
  } finally { (globalThis as any).figma = precedent; }
});

test('une variante illisible ne publie pas son erreur et les autres variantes restent mesurées', async () => {
  const { mesurerLesVariantes } = await import('../src/banc/composant');
  const { creerMesures } = await import('../src/banc/mesures');
  const resultat = await mesurerLesVariantes([
    { exportAsync: async () => { throw new Error('SECRET'); } },
    { exportAsync: async () => ({ name: 'SECRET' }) },
  ], creerMesures(() => 0, async () => {}), () => 0, async () => {});
  assert.equal(resultat.nombre, 2);
  assert.equal(resultat.exportAsync.erreurs, 1);
  assert.ok(resultat.plusLourde);
  assert.equal(resultat.plusLourde.rang, 1);
  assert.ok(!JSON.stringify(resultat).includes('SECRET'));
});
