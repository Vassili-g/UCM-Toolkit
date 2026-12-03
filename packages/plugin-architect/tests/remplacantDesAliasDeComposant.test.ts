/**
 * C20, le remplaçant de l'alias d'un token de `components` vers une primitive. Le fichier du composant nomme le remplaçant et renvoie
 * à la library quand le token est distant ; le mode Tokens du fichier de la library propose la correction, que « Appliquer » écrit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, VariableDuCatalogue } from '@ucm-kit/core/controles';

import type { Constat } from '../src/messages/commun';
import { controlerLeCatalogueEtLIntegrite } from '../src/nomenclature/controlesDeStructure';
import { carteDAFaire, cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { traiterAvec, oublierLaLectureGardee, type Acces } from '../src/sandbox/structure';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';

const MODE = 'clair';
const variable = (cle: string, nom: string, collection: string, valeurs: NonNullable<VariableDuCatalogue['valeurs']>): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', valeurs });

/** Un fichier de library : `Tag/Size/gap` et `Tag/Size/icon-size` visent la primitive de 20 px, que `Sizing/5` vaut aussi ; `icon-size` n'a aucune famille de layout. */
function catalogue(): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: MODE, nom: 'Light' }], etat: 'lue' as const })),
    variables: [
      variable('p20', 'Dimension/20', 'primitives', { [MODE]: { valeur: 20 } }),
      variable('s5', 'Sizing/5', 'layout', { [MODE]: { alias: 'p20' } }),
      variable('gap', 'Tag/Size/gap', 'components', { [MODE]: { alias: 'p20' } }),
      variable('hauteur', 'Tag/Size/icon-size', 'components', { [MODE]: { alias: 'p20' } }),
    ],
  };
}

const NOMS: Noms = { nom: (cle) => ({ gap: 'components/Tag/Size/gap', s5: 'layout/Sizing/5', p20: 'Dimension/20' } as Record<string, string>)[cle] ?? null, cle: () => null };
const c20 = (constats: readonly Constat[]): Constat[] => constats.filter(({ code }) => code === 'C20');

test('les contrôles de structure du mode Tokens rendent C20 avec sa correction d’alias de mode', () => {
  const { catalogue: constats } = controlerLeCatalogueEtLIntegrite({ catalogue: catalogue(), ecriture: null, roles: [] });
  const [avecRemplacant, sansRemplacant] = c20(constats);
  assert.equal(c20(constats).length, 2);
  assert.deepEqual([avecRemplacant.correction?.sorte, avecRemplacant.correction?.apres, avecRemplacant.correction?.cible], ['alias-de-mode', { cle: 's5', nom: 'Sizing/5' }, { variable: 'gap', mode: MODE }]);
  assert.equal(sansRemplacant.correction, undefined);
});

test('l’écran du mode Tokens range la correction en carte de modes qui vise le remplaçant, et le constat sans remplaçant en carte à faire', () => {
  const { catalogue: constats } = controlerLeCatalogueEtLIntegrite({ catalogue: catalogue(), ecriture: null, roles: [] });
  const trouves = c20(constats) as Constat[];
  const corrections = trouves.flatMap(({ correction }) => (correction ? [correction] : []));
  const [carte, ...autres] = lireLesCorrections(corrections, NOMS, trouves).modes;
  assert.equal(autres.length, 0);
  assert.equal(carte.cocheeParDefaut, true);
  assert.deepEqual([carte.lien, carte.groupe, carte.variable, carte.mode, carte.lignes[0].avant, carte.lignes[0].apres], [true, undefined, 'components/Tag/Size/gap', 'Light', 'Dimension/20', 'layout/Sizing/5']);
  // Les deux valeurs en pixels s’affichent à droite des chemins, pour que le designer compare l’avant et l’après.
  assert.deepEqual([carte.lignes[0].valeurAvant, carte.lignes[0].valeurApres], [20, 20]);
  const [aFaire, ...reste] = lireLesConstats(trouves, NOMS);
  assert.equal(reste.length, 0);
  assert.deepEqual(aFaire.phrase, [{ chemin: 'Tag/Size/icon-size' }, ' vise ', { chemin: 'Dimension/20' }, ', de la collection ', { chemin: 'primitives' }, '.']);
  assert.equal(aFaire.statut, 'Dans la fenêtre Variables, faites-le viser un token de theme, layout ou typography');
});

const contexte: ContexteDAFaire = { composant: 'Tag', variants: [{ id: 'v1', nom: 'Size=Large' }], layers: new Map([['v1', 'Size=Large']]) };
const carteC20 = (id: string, faits: Constat['faits']): Constat => ({ id, code: 'C20', type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['v1'], faits });
const FAITS = { token: 'Tag/Size/gap', couche: 'primitives', nature: 'dimension', admises: 'theme,layout,typography', cible: 'Dimension/20' };

test('la carte C20 du composant nomme le remplaçant et renvoie à la library d’un token distant', () => {
  const distant = carteDAFaire(carteC20('C20:a', { ...FAITS, remplacant: 'Sizing/5', distant: 1, library: 'Atlas' }), contexte);
  assert.deepEqual(distant.faits, [{ libelle: 'Alias à modifier', lignes: ['`Tag/Size/gap` → `Dimension/20`, à remplacer par `Sizing/5`'] }]);
  assert.equal(distant.statut, 'Ouvrez le fichier de la library Atlas et lancez UCM Architect en mode Tokens : il propose le remplaçant de cet alias.');
  const sansLibrary = carteDAFaire(carteC20('C20:a', { ...FAITS, remplacant: 'Sizing/5', distant: 1 }), contexte);
  assert.equal(sansLibrary.statut, 'Ouvrez le fichier de sa library et lancez UCM Architect en mode Tokens : il propose le remplaçant de cet alias.');
  const local = carteDAFaire(carteC20('C20:a', { ...FAITS, remplacant: 'Sizing/5' }), contexte);
  assert.equal(local.statut, 'Dans la fenêtre Variables, faites-le viser un token de theme, layout ou typography');
  const sansRemplacant = carteDAFaire(carteC20('C20:a', { ...FAITS, distant: 1, library: 'Atlas' }), contexte);
  assert.equal(sansRemplacant.statut, 'Dans la fenêtre Variables, faites-le viser un token de theme, layout ou typography');
});

test('la carte groupée C20 écrit « à remplacer par » sur la ligne qui a un remplaçant et renvoie à la library', () => {
  const gap = carteC20('C20:a', { ...FAITS, remplacant: 'Sizing/5', distant: 1, library: 'Atlas', nombreDeCalques: 2 });
  const rayon = carteC20('C20:b', { ...FAITS, token: 'Tag/Size/radius', cible: 'Dimension/4', remplacant: 'Radius/sm', distant: 1, library: 'Atlas' });
  const [carte] = cartesDAFaire([gap, rayon], contexte);
  assert.deepEqual(carte.faits, [{ libelle: 'Alias à modifier', lignes: [
    '`Tag/Size/gap` → `Dimension/20`, à remplacer par `Sizing/5` (2 layers concernés)', '`Tag/Size/radius` → `Dimension/4`, à remplacer par `Radius/sm`',
  ] }]);
  assert.equal(carte.statut, 'Ouvrez le fichier de la library Atlas et lancez UCM Architect en mode Tokens : il propose le remplaçant de chaque alias.');
  const [autre] = cartesDAFaire([gap, { ...rayon, faits: { ...rayon.faits, library: 'Orion' } }], contexte);
  assert.equal(autre.statut, 'Ouvrez le fichier de leur library et lancez UCM Architect en mode Tokens : il propose le remplaçant de chaque alias.');
  const [melange] = cartesDAFaire([gap, { ...rayon, faits: { ...rayon.faits, remplacant: undefined as unknown as string } }], contexte);
  assert.equal(melange.statut, 'Dans la fenêtre Variables, faites-les viser des tokens de theme, layout ou typography');
  assert.deepEqual(melange.faits, [{ libelle: 'Alias à modifier', lignes: ['`Tag/Size/gap` → `Dimension/20`, à remplacer par `Sizing/5` (2 layers concernés)', '`Tag/Size/radius` → `Dimension/4`'] }]);
});

test('Appliquer dans le mode Tokens transmet à l’écriture le nom lu de chaque token C20 : sans lui, l’écriture saute la correction', async () => {
  const messages: PluginMessage[] = [];
  const nomsTransmis: (ReadonlyMap<string, string> | undefined)[] = [];
  const acces: Acces = {
    catalogue: async () => catalogue(), reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: async (corrections, nomsLus) => { nomsTransmis.push(nomsLus); return { ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }; },
    rangement: () => { throw new Error('aucun rangement attendu'); },
  };
  const contexte = { figma: {}, envoyer: (message: PluginMessage) => messages.push(message), surveillerLeDocument: () => {} } as unknown as Contexte;
  oublierLaLectureGardee();
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lue = messages.at(-1);
  assert.equal(lue?.type, 'structure');
  if (lue?.type !== 'structure') return;
  const id = lue.corrections.find(({ sorte, cible }) => sorte === 'alias-de-mode' && cible.variable === 'gap')!.id;
  await traiter({ type: 'appliquer-structure', demande: 2, ids: [id] }, contexte);
  assert.equal(nomsTransmis.at(-1)?.get(id), 'Tag/Size/gap');
});
