/**
 * Un height de `components` qui vise une primitive hors de l'échelle de sizing (640 px) : le mode Tokens propose d'écrire 640 en dur dans le token,
 * cochée. Le test suit le chemin réel : lecture de la structure, carte, Appliquer, écriture dans le double de Figma, relecture, annulation.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { CatalogueDeReference, VariableDuCatalogue } from '@ucm-kit/core/controles';
import type { Constat } from '../src/messages/commun';
import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { traiterAvec, oublierLaLectureGardee, type Acces } from '../src/sandbox/structure';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { atelierDEcriture } from './figmaDeTest';
import { poserLeDom, comme } from './domDeTest';
import { monterLesCorrections } from '../src/ui/structure/corrections';

const MODE = 'clair';
const variable = (cle: string, nom: string, collection: string, valeurs: NonNullable<VariableDuCatalogue['valeurs']>): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', valeurs });

/** `Panneau/Size/height` vise la primitive de 640 px ; l'échelle de Sizing s'arrête à 20 px. */
function catalogue(): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: MODE, nom: 'Light' }], etat: 'lue' as const })),
    variables: [
      variable('p20', 'Dimension/20', 'primitives', { [MODE]: { valeur: 20 } }),
      variable('p640', 'Dimension/640', 'primitives', { [MODE]: { valeur: 640 } }),
      variable('s5', 'Sizing/5', 'layout', { [MODE]: { alias: 'p20' } }),
      variable('hauteur', 'Panneau/Size/height', 'components', { [MODE]: { alias: 'p640' } }),
    ],
  };
}

const NOMS: Noms = { nom: (cle) => ({ hauteur: 'components/Panneau/Size/height', p640: 'Dimension/640', s5: 'layout/Sizing/5' } as Record<string, string>)[cle] ?? null, cle: () => null };

test('Appliquer écrit 640 en dur dans le height hors de l’échelle, la relecture le tait, l’annulation remet l’alias', async () => {
  poserLeDom();
  const initial = catalogue();
  const a = atelierDEcriture({ locales: initial.variables.map((v) => ({
    id: `id-${v.cle}`, key: v.cle, name: v.nom, collection: v.collection, type: v.type,
    valuesByMode: Object.fromEntries(Object.entries(v.valeurs ?? {}).map(([mode, valeur]) => [mode, 'alias' in valeur ? { type: 'VARIABLE_ALIAS', id: `id-${valeur.alias}` } : valeur.valeur])),
  })) });
  const options = { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) };
  const messages: PluginMessage[] = [];
  const acces: Acces = {
    // Le catalogue relu reflète le double après écriture : un alias redevient `{ alias }`, une valeur posée `{ valeur }`.
    catalogue: async () => ({ ...initial, variables: initial.variables.map((v) => ({ ...v, valeurs: Object.fromEntries(Object.entries(a.variable(`id-${v.cle}`)!.valuesByMode).map(([mode, valeur]) => {
      const alias = valeur as { type?: string; id?: string };
      return [mode, alias.type === 'VARIABLE_ALIAS' ? { alias: alias.id!.slice(3) } : { valeur: valeur as number }];
    })) })) }),
    reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...options, nomsLus }),
    rangement: () => { throw new Error('aucun rangement attendu'); },
  };
  const contexte = { figma: {}, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  oublierLaLectureGardee();
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lue = messages.at(-1);
  assert.equal(lue?.type, 'structure');
  if (lue?.type !== 'structure') return;
  const correction = lue.corrections.find(({ cible }) => cible.variable === 'hauteur')!;
  assert.deepEqual(correction.apres, { nom: '640 px', valeur: 640 });

  const hotes = { manquantes: document.createElement('div'), crans: document.createElement('div'), modes: document.createElement('div'), scopes: document.createElement('div') };
  const rendu = monterLesCorrections({ element: document.createElement('div'), hotes, auChangement() {} });
  rendu.poser(lireLesCorrections(lue.corrections, NOMS, lue.constats));
  assert.deepEqual(rendu.idsCoches(), [correction.id], 'la valeur est écrite par une règle, avec un seul candidat et le même rendu');
  assert.match(comme(hotes.modes).textContent ?? '', /Écrire 640 px dans/);
  assert.ok(!(comme(hotes.modes).textContent ?? '').includes('`'));

  await traiter({ type: 'appliquer-structure', demande: 2, ids: [correction.id] }, contexte);
  assert.equal(a.variable('id-hauteur')!.valuesByMode[MODE], 640);
  assert.deepEqual(lireLeJournalDeStructure(options.stockage)?.lignes.map(({ sorte }) => sorte), ['valeur-de-mode']);
  // L'interface redemande la lecture après « structure-appliquee ».
  await traiter({ type: 'lire-structure', demande: 3 }, contexte);
  const relue = messages.at(-1);
  assert.ok(relue?.type === 'structure' && !relue.constats.some(({ code, faits }) => code === 'C20' && faits.token === 'Panneau/Size/height'), 'le token ne vise plus de primitive');

  const annulation = await annulerLeDernierLotDeStructure(options);
  assert.equal(annulation.journal, 'lu');
  assert.deepEqual(a.variable('id-hauteur')!.valuesByMode[MODE], { type: 'VARIABLE_ALIAS', id: 'id-p640' });
});

test('la carte C20 du fichier du composant nomme la valeur à écrire, et renvoie à la library quand le token est distant', () => {
  const contexte: ContexteDAFaire = { composant: 'Panneau', variants: [{ id: 'v1', nom: 'Size=Large' }], layers: new Map([['v1', 'Size=Large']]) };
  const faits = { token: 'Panneau/Size/height', couche: 'primitives', nature: 'dimension', admises: 'theme,layout,typography', cible: 'Dimension/640', enDur: 640 };
  const carte = (extra: Constat['faits']): Constat => ({ id: 'C20:a', code: 'C20', type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['v1'], faits: { ...faits, ...extra } });
  const local = carteDAFaire(carte({}), contexte);
  assert.deepEqual(local.faits, [{ libelle: 'Alias à modifier', lignes: ['`Panneau/Size/height` → `Dimension/640`, à remplacer par la valeur 640 px'] }]);
  assert.equal(local.statut, 'Dans la fenêtre Variables, écrivez 640 px dans ce token, au lieu de viser une primitive');
  assert.match(carteDAFaire(carte({ distant: 1, library: 'Atlas' }), contexte).statut ?? '', /mode Tokens/);
});
