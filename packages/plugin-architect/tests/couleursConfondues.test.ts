/** Un dossier d'une seule couleur dans un mode, en structure libre : du document à la carte, puis Garder et Ne plus garder. Couleurs inventées. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACCES_DE_FIGMA, oublierLaLectureGardee, traiterAvec } from '../src/sandbox/structure';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { figmaLibre } from './outils/configurationDeTest';
import { lireLeChoixDesJeuxRange } from '../src/ecriture/configuration';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { carteDeConstatDeStructure } from '../src/ui/structure/carte';
import type { PluginMessage } from '../src/messages';

const MODES = ['rouge', 'verte', 'neutre'];
const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
async function banc(dossiers: string[]) {
  reinitialiserLAnalyse(); oublierLaLectureGardee();
  const variables = dossiers.flatMap((dossier) => [
    variableFigma(`${dossier}-fond`, 'marques', `message/${dossier}/fond`, 'COLOR', Object.fromEntries(MODES.map((m) => [`marques:${m}`, gris(1)]))),
    variableFigma(`${dossier}-texte`, 'marques', `message/${dossier}/texte`, 'COLOR', Object.fromEntries(MODES.map((m) => [`marques:${m}`, gris(m === 'neutre' ? 1 : 0)]))),
  ]);
  const { port } = portDeTest([collectionFigma('marques', 'Marques', MODES, dossiers.flatMap((d) => [`${d}-fond`, `${d}-texte`]))], variables);
  const b = figmaLibre(port);
  const traiter = traiterAvec(ACCES_DE_FIGMA);
  const lire = async (demande: Parameters<typeof traiter>[0]) => { await traiter(demande, b.contexte); return b.messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!; };
  const confondus = (message: Extract<PluginMessage, { type: 'structure' }>) => message.constats.filter((c) => c.faits.genre === 'couleurs-confondues');
  return { ...b, lire, confondus, premiere: await lire({ type: 'lire-structure', demande: 1 }) };
}
const carteDe = (constat: Parameters<typeof lireLesConstats>[0][number]) => {
  const [lue] = lireLesConstats([constat], { nom: () => null, cle: () => null });
  return { groupe: lue!.groupe, carte: carteDeConstatDeStructure(lue!, { inactif: false, question: false, horsUcm: true }) };
};

test('Garder range chaque dossier de la carte avec son mode, et Ne plus garder ramène la carte', async () => {
  const b = await banc(['info', 'erreur']);
  const [constat, ...autres] = b.confondus(b.premiere);
  assert.equal(autres.length, 0);
  const apres = await b.lire({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: constat!.id });
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).exceptions, [{ confondues: 'Marques/message/erreur', mode: 'neutre' }, { confondues: 'Marques/message/info', mode: 'neutre' }]);
  assert.equal(b.confondus(apres).length, 0);
  const garde = apres.ignores.gardes!.find((c) => c.faits.genre === 'couleurs-confondues')!;
  const retour = await b.lire({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: garde.id });
  assert.equal(b.confondus(retour).length, 1);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).exceptions, []);
});

test('la carte est dans Valeurs, dit le mode et la couleur, et Garder est sa première action', async () => {
  const b = await banc(['info']);
  const { groupe, carte } = carteDe(b.confondus(b.premiere)[0]!);
  assert.equal(groupe, 'valeurs');
  const texte = JSON.stringify(carte);
  assert.match(texte, /Ce dossier n’a qu’une seule couleur dans le mode neutre/);
  assert.match(texte, /Toutes ses variables ont la même couleur, #FFFFFF\. Un texte et un fond liés à ce dossier ne se distinguent pas\./);
  assert.match(texte, /Changez une couleur du dossier dans Figma ou gardez ces couleurs\./);
  assert.equal(carte.actions![0]!.libelle, 'Garder ces couleurs');
});

test('deux dossiers voisins partagent une carte, qui les liste', async () => {
  const b = await banc(['info', 'erreur']);
  const { carte } = carteDe(b.confondus(b.premiere)[0]!);
  assert.match(JSON.stringify(carte), /2 dossiers n’ont qu’une seule couleur dans le mode neutre/);
  assert.equal(carte.encart?.forme === 'liste' ? carte.encart.lignes.length : 0, 2);
});
