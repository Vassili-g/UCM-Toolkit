/** La garde refuse chaque altération du fichier filtré, sans lire Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_AXES_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_ID_TOKENS } from '@ucm-kit/core/format';
import { indexerTokensDtcg } from '@ucm-kit/core/lecteurs';
import { construireLesTokens, TokensExportError } from '../src/tokens/exportTokens';
import type { TokensExport } from '../src/tokens/exportTokens';
import { cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { tiree } from './aides/equivalenceDeLExport';
import { alias, collection, variable } from './fichierDeVariables';
import { mulberry32 } from '../../kit/tests/stress/commun/prng';

type Arbre = Record<string, any>;

function banc(parCollection = 60) {
  const f = fichierDeTaille({ parCollection });
  avecDesCles(f.fichier);
  const lecture = lectureDuFichier(f.fichier, f);
  const releve = releverLesCollections(lecture);
  const depart = rapprocherLeChoix(releve, null);
  let tout = depart;
  for (const { key } of tout.libraries) tout = cocherUneLibrary(tout, key, true);
  const complet: Arbre = JSON.parse(construireLesTokens(lecture, tout).content);
  // Components n'est citée par aucune autre collection de la fixture.
  const choix = cocherUneCollection(depart, 'components', false);
  const sortie = construireLesTokens(lecture, choix);
  const noms = new Map(lecture.collections.map((c) => [c.id, c.name]));
  const cleParNom = new Map(lecture.variables.map((v) => [`${noms.get(v.variableCollectionId)} / ${v.name}`, v.key]));
  const options = (exportation: TokensExport) => ({
    modesPerdus: new Set([...exportation.parties.values()].filter((p) => p.severite === 'danger')
      .flatMap((p) => p.elements ?? []).flatMap((nom) => cleParNom.has(nom) ? [cleParNom.get(nom)!] : [])),
  });
  return { lecture, releve, depart, complet, sortie, filtre: JSON.parse(sortie.content) as Arbre, options };
}

test('la fixture de 3 000 variables avec une collection exclue ne présente aucun écart', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc(600);
  assert.equal(b.filtre.$extensions['com.ucm.formatVersion'], 3);
  assert.deepEqual(garderLExportFiltre(b.filtre, b.complet), []);
});

test('une valeur modifiée dans un mode nomme la feuille et le mode', async () => {
  const { garderLExportFiltre, constatsDeLaGarde } = await import('../src/tokens/garde');
  const b = banc();
  b.filtre.theme.dimensions['valeur-1'].$extensions[EXTENSION_MODES_TOKENS].sombre.value = 9876;
  const ecarts = garderLExportFiltre(b.filtre, b.complet);
  assert.equal(ecarts.length, 1);
  assert.equal(ecarts[0].genre, 'valeur');
  assert.equal(ecarts[0].chemin, 'theme.dimensions.valeur-1');
  assert.equal(ecarts[0].contexte.theme, 'sombre');
  assert.deepEqual(ecarts[0].attendu, { value: 2, unit: 'px' });
  assert.deepEqual(ecarts[0].obtenu, { value: 9876, unit: 'px' });
  const [constat] = constatsDeLaGarde(ecarts);
  assert.equal(constat.severite, 'danger');
  assert.equal(constat.famille, 'fichier');
  assert.match(JSON.stringify(constat), /theme\.dimensions\.valeur-1/);
  assert.match(JSON.stringify(constat), /sombre/);
});

test('un type modifié produit un écart de type', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  b.filtre.theme.dimensions['valeur-1'].$type = 'number';
  const ecarts = garderLExportFiltre(b.filtre, b.complet);
  assert.equal(ecarts.length, 1);
  assert.equal(ecarts[0].genre, 'type');
  assert.equal(ecarts[0].attendu, 'dimension');
  assert.equal(ecarts[0].obtenu, 'number');
});

test('une référence absente nomme sa feuille et son mode', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  b.filtre.theme.dimensions['valeur-1'].$extensions[EXTENSION_MODES_TOKENS].sombre = '{absente.cible}';
  const ecarts = garderLExportFiltre(b.filtre, b.complet);
  assert.ok(ecarts.some((e) => e.genre === 'reference-absente' && e.chemin === 'theme.dimensions.valeur-1'
    && e.contexte.theme === 'sombre' && e.obtenu === '{absente.cible}'));
});

test('un mode supprimé après export reste comparé', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  b.filtre.$extensions[EXTENSION_AXES_TOKENS].theme.modes = ['clair', 'contraste', 'doux'];
  for (const feuille of (indexerTokensDtcg(b.filtre) as Map<string, Arbre>).values()) {
    if (feuille.$extensions?.[EXTENSION_MODES_TOKENS]) delete feuille.$extensions[EXTENSION_MODES_TOKENS].sombre;
  }
  assert.ok(garderLExportFiltre(b.filtre, b.complet).some((e) => e.genre === 'valeur'
    && e.chemin === 'theme.dimensions.valeur-1' && e.contexte.theme === 'sombre'));
});

test('une perte de modes déjà constatée ne produit pas un second constat', async () => {
  const { garderLExportFiltre, constatsDeLaGarde } = await import('../src/tokens/garde');
  const primitives = collection('primitives', 'Primitives', ['Clair', 'Sombre']);
  const composants = collection('composants', 'Composants', ['Mode 1']);
  const fichier = avecDesCles({ collections: [primitives, composants], variables: [
    variable(primitives, 'taille', 'taille', 'FLOAT', [8, 16]),
    variable(composants, 'bouton', 'button/size', 'FLOAT', [alias('taille')]),
  ], textStyles: [] });
  const lecture = lectureDuFichier(fichier);
  const depart = rapprocherLeChoix(releverLesCollections(lecture), null);
  const complet = JSON.parse(construireLesTokens(lecture, depart).content);
  const sortie = construireLesTokens(lecture, cocherUneCollection(depart, 'primitives', false));
  const filtre = JSON.parse(sortie.content);
  assert.ok(garderLExportFiltre(filtre, complet).some((e) => e.contexte.primitives === 'sombre'));
  const ecarts = garderLExportFiltre(filtre, complet, { modesPerdus: new Set(['cle-bouton']) });
  assert.deepEqual(ecarts, []);
  const existants = [...sortie.parties.values()].filter((p) => p.severite === 'danger');
  assert.equal(existants.length + constatsDeLaGarde(ecarts).length, 1);
  filtre.composants.button.size.$value = { value: 999, unit: 'px' };
  assert.ok(garderLExportFiltre(filtre, complet, { modesPerdus: new Set(['cle-bouton']) }).length > 0);
});

test('une library décochée puis cochée conserve les valeurs', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  let choix = b.depart;
  for (const exportee of [false, true]) {
    for (const { key } of choix.libraries) choix = cocherUneLibrary(choix, key, exportee);
    const sortie = construireLesTokens(b.lecture, choix);
    assert.deepEqual(garderLExportFiltre(JSON.parse(sortie.content), b.complet, b.options(sortie)), []);
  }
});

test('les 200 combinaisons de 1.7 passent la garde avec les pertes déjà constatées', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  assert.equal(b.complet.$extensions['com.ucm.formatVersion'], 3);
  const hasard = mulberry32(20261209);
  let jugees = 0;
  for (let tentative = 0; tentative < 400 && jugees < 200; tentative++) {
    let sortie: TokensExport;
    try { sortie = construireLesTokens(b.lecture, tiree(b, hasard)); }
    catch (erreur) { if (erreur instanceof TokensExportError) continue; throw erreur; }
    assert.deepEqual(garderLExportFiltre(JSON.parse(sortie.content), b.complet, b.options(sortie)), [], `combinaison ${tentative + 1}`);
    jugees++;
  }
  assert.equal(jugees, 200);
});

test('la durée de la garde est mesurée sur la fixture de 3 000 variables', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc(600);
  const debut = performance.now();
  const ecarts = garderLExportFiltre(b.filtre, b.complet);
  console.log(`Garde de 3 000 variables, ${(performance.now() - debut).toFixed(0)} ms`);
  assert.deepEqual(ecarts, []);
});

test('une feuille gardée par le choix et supprimée du contenu est signalée', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  delete b.filtre.theme.dimensions['valeur-1'];
  assert.ok(garderLExportFiltre(b.filtre, b.complet).some((e) => e.genre === 'feuille-absente'
    && e.chemin === 'theme.dimensions.valeur-1'));
});

test('deux appels voient une altération du même document sans modifier les entrées', async () => {
  const { garderLExportFiltre } = await import('../src/tokens/garde');
  const b = banc();
  const avant = JSON.stringify([b.filtre, b.complet]);
  assert.deepEqual(garderLExportFiltre(b.filtre, b.complet), []);
  assert.equal(JSON.stringify([b.filtre, b.complet]), avant);
  b.filtre.theme.dimensions['valeur-1'].$value = { value: -1, unit: 'px' };
  b.filtre.theme.dimensions['valeur-1'].$extensions[EXTENSION_MODES_TOKENS].clair = { value: -1, unit: 'px' };
  assert.ok(garderLExportFiltre(b.filtre, b.complet).length > 0);
  delete b.filtre.theme.dimensions['valeur-1'].$extensions[EXTENSION_ID_TOKENS];
  assert.ok(garderLExportFiltre(b.filtre, b.complet).length > 0);
});

test('deux cases cochées sur la même lecture construisent l’export complet des modes perdus une seule fois', async () => {
  const { compteursDeLaMemoire } = await import('../src/tokens/exportTokens');
  const b = banc();
  const lecture = { ...b.lecture };
  const avant = compteursDeLaMemoire.completsConstruits;
  construireLesTokens(lecture, cocherUneCollection(b.depart, 'components', false));
  assert.equal(compteursDeLaMemoire.completsConstruits - avant, 1);
  construireLesTokens(lecture, tiree(b, mulberry32(7)));
  construireLesTokens(lecture, tiree(b, mulberry32(8)));
  assert.equal(compteursDeLaMemoire.completsConstruits - avant, 1);
});

test('deux lectures ne partagent pas la mémoire des modes perdus', async () => {
  const { compteursDeLaMemoire } = await import('../src/tokens/exportTokens');
  const b = banc();
  const choix = cocherUneCollection(b.depart, 'components', false);
  const avant = compteursDeLaMemoire.completsConstruits;
  construireLesTokens({ ...b.lecture }, choix);
  construireLesTokens({ ...b.lecture }, choix);
  assert.equal(compteursDeLaMemoire.completsConstruits - avant, 2);
});

test('la mémoire ne change ni le contenu ni les constats des modes perdus', () => {
  const b = banc();
  const partagee = { ...b.lecture };
  for (const graine of [1, 2, 3, 4, 5, 6]) {
    const choix = graine === 1 ? cocherUneCollection(b.depart, 'components', false) : tiree(b, mulberry32(graine));
    const memorise = construireLesTokens(partagee, choix);
    const neuf = construireLesTokens({ ...b.lecture }, choix);
    assert.equal(memorise.content, neuf.content);
    assert.deepEqual([...memorise.parties], [...neuf.parties]);
    assert.deepEqual(memorise.warnings, neuf.warnings);
  }
});

test('la garde d’un export filtré calcule les valeurs des seules feuilles gardées', async () => {
  const { tableDeReference, ecartsAvecLaReference, feuillesParCle } = await import('../src/tokens/garde');
  const b = banc();
  const reference = tableDeReference(b.complet);
  const gardees = new Set([...feuillesParCle(b.filtre).keys()].filter((cle) => reference.feuilles.has(cle)));
  assert.ok(gardees.size < reference.feuilles.size, 'le filtre écarte des feuilles');
  assert.equal(reference.valeurs.calculees.size, 0, 'la table ne calcule rien avant la comparaison');
  assert.deepEqual(ecartsAvecLaReference(b.filtre, reference).ecarts, []);
  assert.deepEqual([...reference.valeurs.calculees].sort(), [...gardees].sort());
});

test('une feuille du complet absente de l’export filtré reste refusée sans calculer ses valeurs', async () => {
  const { tableDeReference, ecartsAvecLaReference } = await import('../src/tokens/garde');
  const b = banc();
  delete b.filtre.theme.dimensions['valeur-1'];
  const reference = tableDeReference(b.complet);
  const { ecarts } = ecartsAvecLaReference(b.filtre, reference);
  assert.ok(ecarts.some((e) => e.genre === 'feuille-absente' && e.chemin === 'theme.dimensions.valeur-1'));
  assert.ok(![...reference.valeurs.calculees].some((cle) => reference.feuilles.get(cle)?.chemin === 'theme.dimensions.valeur-1'));
});

test('une valeur altérée dans l’export filtré reste refusée avec une table paresseuse', async () => {
  const { tableDeReference, ecartsAvecLaReference } = await import('../src/tokens/garde');
  const b = banc();
  b.filtre.theme.dimensions['valeur-1'].$extensions[EXTENSION_MODES_TOKENS].sombre.value = 9876;
  const { ecarts } = ecartsAvecLaReference(b.filtre, tableDeReference(b.complet));
  assert.ok(ecarts.length > 0 && ecarts.every((e) => e.genre === 'valeur' && e.chemin === 'theme.dimensions.valeur-1' && e.contexte.theme === 'sombre'));
});

/** Deux axes : `taille` n'atteint que `primitives`, `bouton` n'atteint que `composants`. */
function deuxAxes() {
  const primitives = collection('primitives', 'Primitives', ['Clair', 'Sombre']);
  const composants = collection('composants', 'Composants', ['Standard', 'Dense']);
  const fichier = avecDesCles({ collections: [primitives, composants], variables: [
    variable(primitives, 'taille', 'taille', 'FLOAT', [8, 16]),
    variable(composants, 'bouton', 'button/size', 'FLOAT', [4, 6]),
  ], textStyles: [] });
  const lecture = lectureDuFichier(fichier);
  return { lecture, depart: rapprocherLeChoix(releverLesCollections(lecture), null) };
}

test('une feuille qui n’atteint qu’un axe est comparée dans les modes de cet axe seulement', async () => {
  const { compteursDeLaMemoire } = await import('../src/tokens/exportTokens');
  const { lecture, depart } = deuxAxes();
  const avant = compteursDeLaMemoire.contextesParcourus;
  construireLesTokens(lecture, depart);
  // Deux feuilles, chacune le contexte de base et ses deux modes : 6 contextes parcourus, non 2 feuilles × tous les contextes du fichier.
  assert.equal(compteursDeLaMemoire.contextesParcourus - avant, 6);
});

test('le contexte cité par un constat de mode perdu reste celui du mode perdu sur deux axes', () => {
  const primitives = collection('primitives', 'Primitives', ['Clair', 'Sombre']);
  const composants = collection('composants', 'Composants', ['Standard', 'Dense']);
  const fichier = avecDesCles({ collections: [primitives, composants], variables: [
    variable(primitives, 'taille', 'taille', 'FLOAT', [8, 16]),
    variable(composants, 'bouton', 'button/size', 'FLOAT', [alias('taille'), alias('taille')]),
  ], textStyles: [] });
  const l = lectureDuFichier(fichier);
  const sortie = construireLesTokens(l, cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'primitives', false));
  const dangers = [...sortie.parties.values()].filter((p) => p.severite === 'danger');
  assert.equal(dangers.length, 1);
  assert.deepEqual(dangers[0].elements, ['Composants / button/size']);
});

test('la liste des contextes utiles d’un jeu d’axes se calcule une fois par lecture', async () => {
  const { compteursDeLaMemoire } = await import('../src/tokens/exportTokens');
  const { lecture, depart } = deuxAxes();
  const partagee = { ...lecture };
  const avant = compteursDeLaMemoire.listesDeContextes;
  construireLesTokens(partagee, depart);
  assert.equal(compteursDeLaMemoire.listesDeContextes - avant, 2);
  construireLesTokens(partagee, cocherUneCollection(depart, 'primitives', false));
  assert.equal(compteursDeLaMemoire.listesDeContextes - avant, 2);
});
