/** Couleurs inventées en structure libre, du document aux cartes Tokens. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACCES_DE_FIGMA, oublierLaLectureGardee, traiterAvec } from '../src/sandbox/structure';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { figmaLibre } from './outils/configurationDeTest';
import { lireLeChoixDesJeuxRange } from '../src/ecriture/configuration';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { carteDeConstatDeStructure } from '../src/ui/structure/carte';
import { lireLesCategories } from '../src/ui/tokens/categories';
import type { PluginMessage } from '../src/messages';
const noms = { nom: () => null, cle: () => null };
async function banc() {
  reinitialiserLAnalyse(); oublierLaLectureGardee();
  const modes = ['marque-a', 'marque-b', 'marque-c', 'marque-d'];
  const { port } = portDeTest([collectionFigma('mode', 'Mode', modes, ['bordure'])], [variableFigma('bordure', 'mode', 'bordure/assistant', 'COLOR', Object.fromEntries(modes.map(m => [`mode:${m}`, { r: 0, g: 0, b: 1, a: 0 }])))]);
  const b = figmaLibre(port);
  const traiter = traiterAvec(ACCES_DE_FIGMA);
  const lire = async (demande: Parameters<typeof traiter>[0]) => { await traiter(demande, b.contexte); return b.messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!; };
  return { ...b, lire, premiere: await lire({ type: 'lire-structure', demande: 1 }) };
}
test('sans déclaration, Garder range dans le document et Ne plus garder ramène la couleur', async () => {
  const b = await banc();
  const carte = b.premiere.constats.find(c => c.faits.genre === 'couleur-transparente')!;
  assert.ok(carte);
  await b.lire({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: carte.id });
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).exceptions, [{ transparente: 'Mode/bordure/assistant' }]);
  const suivante = await b.lire({ type: 'lire-structure', demande: 3 });
  assert.ok(suivante.ignores.gardes!.some(c => c.id === carte.id));
  const retour = await b.lire({ type: 'ne-plus-garder-un-ecart', demande: 4, constat: carte.id });
  assert.ok(retour.constats.some(c => c.id === carte.id));
});
test('Valeurs paraît avec la carte, sa phrase, son geste et son bouton', async () => {
  const b = await banc();
  const options = { nomenclature: null, corrections: [], noms, partielle: false, horsUcm: true };
  assert.ok(lireLesCategories({ ...options, constats: b.premiere.constats }).some(c => c.id === 'valeurs'));
  assert.ok(!lireLesCategories({ ...options, constats: [] }).some(c => c.id === 'valeurs'));
  const lue = lireLesConstats(b.premiere.constats, noms).find(c => c.groupe === 'valeurs')!;
  const carte = carteDeConstatDeStructure(lue, { inactif: false, question: false, horsUcm: true });
  assert.match(JSON.stringify(carte), /Cette couleur est transparente dans les 4 modes/);
  assert.match(JSON.stringify(carte), /Donnez-lui une opacité dans Figma ou gardez la transparence\./);
  assert.deepEqual(carte.actions!.map(a => a.libelle), ['Garder la transparence']);
});
