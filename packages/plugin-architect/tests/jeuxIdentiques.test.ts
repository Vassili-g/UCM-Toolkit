import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAMPS_DE_JEU, type StyleDeTexteLu } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';
import { GENRES_GARDES_TELS_QUELS, lireLesIgnores } from '../src/ecriture/ignores';
import type { PluginMessage } from '../src/messages';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec } from '../src/sandbox/structure';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure, carteDuConstatGarde } from '../src/ui/structure/carte';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { chaineDuWorker } from './outils/travailleurRelie';
import { creerControlesDistants } from '../src/nomenclature/controlesDistants';
import { controlerHorsUcm, type EntreeHorsUcm } from '../src/nomenclature/controlesHorsUcm';

const noms = { nom: () => null, cle: () => null };
const styles: StyleDeTexteLu[] = ['petit', 'moyen', 'grand'].flatMap(dossier => ['astre', 'galet'].map(nom => ({
  sorte: 'texte', id: `${dossier}/${nom}`, nom: `${dossier}/${nom}`, liees: [],
  liaisons: CHAMPS_DE_JEU.map(({ champ }) => ({ champ, variable: {
    id: `${nom}/${champ}`, cle: `${nom}/${champ}`, nom: `${nom}/${champ}`, collection: 'c', type: 'FLOAT', distante: false,
  } })),
})));

test('la liste des genres gardés possède une seule source exportée', () => {
  for (const genre of ['alias-attendu', 'style-en-dur', 'jeux-identiques']) assert.ok(GENRES_GARDES_TELS_QUELS.includes(genre));
});

test('le Worker et le repli rendent les mêmes jeux identiques et le même dossier à garder', async () => {
  const entree: EntreeHorsUcm = {
    catalogue: { version: 1, library: null, architecture: 'libre', variables: [], collections: [
      { cle: 'c', nom: 'Collection', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Mode' }], modeParDefaut: 'm' },
    ] },
    styles, regles: [], paires: [], jeux: { champs: ['taille'], espaces: false, exceptions: [], modesDesDossiers: [{ dossier: 'moyen', collection: 'c', mode: 'm' }] },
  };
  const worker = await creerControlesDistants({ port: chaineDuWorker().port }).controlerHorsUcm(1, entree);
  const repli = await creerControlesDistants({ port: null }).controlerHorsUcm(2, entree);
  assert.equal(worker.voie, 'worker');
  assert.equal(repli.voie, 'sandbox');
  assert.deepEqual(worker.constats, repli.constats);
  assert.deepEqual(worker.constats, controlerHorsUcm(entree).constats);
  assert.equal(worker.constats.find(c => c.faits.genre === 'jeux-identiques')?.faits.aGarder, 'moyen');
});

test('Tokens rend la carte des jeux identiques dans Textes, puis Garder et Ne plus garder rangent sa clé', async () => {
  oublierLaLectureGardee();
  const { api } = atelierDEcriture();
  const messages: PluginMessage[] = [];
  const contexte = { figma: api as unknown as PluginAPI, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} };
  const acces = accesDeStructure({
    horsUcm: () => true,
    styles: async () => styles,
    choixDesJeux: () => ({ champs: ['taille'], espaces: false, exceptions: [], modesDesDossiers: [{ dossier: 'moyen', collection: 'c', mode: 'm2' }] }),
    catalogueLibre: async () => ({ version: 1, library: null, architecture: 'libre', variables: [], collections: [
      { cle: 'c', nom: 'Collection', role: null, etat: 'lue', modes: [{ id: 'm1', nom: 'Un' }, { id: 'm2', nom: 'Deux' }], modeParDefaut: 'm2' },
    ] }),
    rangement: () => rangementDeFigma(api as never),
    reglages: async () => ({ ecriture: null, cles: lireLesIgnores(api as never) }),
  });
  const traiter = traiterAvec(acces);
  const derniere = () => messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!;
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const constat = derniere().constats.find(c => c.faits.genre === 'jeux-identiques');
  assert.ok(constat);
  assert.equal(constat.faits.aGarder, 'moyen', 'le contrôle reçoit le catalogue');
  const [lecture] = lireLesConstats([constat], noms);
  assert.equal(lecture.groupe, 'textes');
  const carte = carteDeConstatDeStructure(lecture, { inactif: false, question: false, horsUcm: true });
  assert.equal(carte.tete?.gravite, 'verifier');
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Les dossiers petit, moyen et grand contiennent des styles liés aux mêmes variables. Ces styles ont les mêmes valeurs.');
  assert.equal(aplatirLesMorceaux(carte.consequence ?? []), 'Le mode du cadre détermine la valeur des variables.');
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Gardez les styles du dossier moyen. Remplacez les styles des autres dossiers dans vos maquettes avant de les supprimer.');
  assert.deepEqual(carte.actions?.map(a => [a.id, a.libelle, a.principale, a.nomAccessible]), [
    [ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder tel quel', true, 'Garder tel quel : petit, moyen et grand'],
  ]);
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: constat.id }, contexte);
  assert.deepEqual(lireLesIgnores(api as never), [constat.id]);
  assert.deepEqual(lireLesGardes(api as never), [constat.id]);
  assert.equal(derniere().constats.some(c => c.id === constat.id), false);
  const [garde] = derniere().ignores.gardes ?? [];
  assert.equal(garde.id, constat.id);
  const [lu] = lireLesConstats([garde], noms);
  const rangee = carteDuConstatGarde(lu, { inactif: false });
  assert.deepEqual(rangee.actions?.map(a => a.libelle), ['Ne plus garder']);
  await traiter({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: constat.id }, contexte);
  assert.deepEqual(lireLesIgnores(api as never), []);
  assert.deepEqual(lireLesGardes(api as never), []);
  assert.ok(derniere().constats.some(c => c.id === constat.id));
});
