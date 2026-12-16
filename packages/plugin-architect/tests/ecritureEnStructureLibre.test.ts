/**
 * Hors structure UCM (déclaration absente ou libre), Appliquer écrit les corrections de sorte `liaison` et `delier`.
 * Le test rejoue la demande d'Appliquer du domaine corrections jusqu'à `src/ecriture/` : l'analyse courante porte les corrections, le lot
 * passe par `ecrituresDeFigma` et le double de Figma des écritures.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { ecrituresDeFigma, traiterAvec } from '../src/sandbox/corrections';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const couleur: VariableDEcriture = { id: 'V:2', key: 'k-couleur', name: 'carte/accent/fond' };

const liaison: Correction = {
  id: 'l1', sorte: 'liaison', cible: { layer: '1:1', champ: 'fills', indice: 0 }, avant: null, apres: { cle: couleur.key, nom: couleur.name }, aRelire: { regle: 'liaisons', avant: null },
};
const delier: Correction = {
  id: 'd1', sorte: 'delier', cible: { layer: '1:1', champ: 'cornerRadius', variable: 'k-rayon' }, avant: 'rayon', apres: { nom: '', valeur: 0 }, aRelire: { regle: 'r', avant: 'rayon' },
};
const nomDeValeur: Correction = {
  id: 'n1', sorte: 'nom-de-valeur', cible: { layer: 'jeu', champ: 'Size' }, avant: 'Medium', apres: { nom: 'md' }, aRelire: { regle: 'valeurs', avant: 'Medium' },
};
const constatDe = (c: Correction): Constat => ({ id: `constat:${c.id}`, code: 'C25', type: 'corriger', famille: 'liaisons', variants: [], layers: ['1:1'], faits: {}, correction: c });

beforeEach(() => reinitialiserLAnalyse());

for (const [nom, declaration] of [['déclaré libre', texteDeLArchitectureDuFichier(false)], ['sans déclaration', '']] as const) {
  test(`${nom} : Appliquer écrit la liaison, relue ensuite, et saute les autres sortes non-ucm`, async () => {
    const rayon: VariableDEcriture = { id: 'V:3', key: 'k-rayon', name: 'rayon' };
    const a = atelierDEcriture({ locales: [couleur, rayon], importables: [], declaration });
    const rectangle = a.layer('1:1', 'RECTANGLE', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] });
    const nu = a.layer('1:2', 'RECTANGLE', { cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: rayon.id } } });
    const retirer = { ...delier, cible: { ...delier.cible, layer: '1:2' } };
    const envoyes: PluginMessage[] = [];
    const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
    const analyse = commencerUneAnalyse('Carte', ['jeu', 'variant'], contexte);
    retenirLesCorrections(analyse, [liaison, retirer, nomDeValeur].map(constatDe));

    await traiterAvec(ecrituresDeFigma({ liaisons: a.api as unknown as ApiDeLiaisons }))({ type: 'appliquer-corrections', analyse, ids: ['l1', 'd1', 'n1'] }, contexte);

    const [rendu] = envoyes.filter((m) => m.type === 'corrections-appliquees') as Array<Extract<PluginMessage, { type: 'corrections-appliquees' }>>;
    assert.equal(rendu.ecrites, 2);
    assert.deepEqual(rendu.sautees, [{ id: 'n1', motif: 'non-ucm' }]);
    assert.deepEqual(nu.boundVariables, {});
    assert.equal(nu.cornerRadius, 0);
    const fills = rectangle.fills as Array<{ boundVariables: { color?: { type: string; id: string } } }>;
    assert.deepEqual(fills[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'V:2' }, 'la liaison se relit sur le calque');
    assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1, 'un point d’annulation pour le lot');
    assert.ok(envoyes.some((m) => m.type === 'perime'), 'l’analyse est périmée après l’écriture');
  });
}

test('une liaison dont la variable cible est introuvable est sautée comme en structure UCM', async () => {
  const a = atelierDEcriture({ locales: [], importables: [], declaration: texteDeLArchitectureDuFichier(false) });
  a.layer('1:1', 'RECTANGLE', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] });
  const rendu = await ecrireLeLot([liaison], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'l1', motif: 'cible-introuvable' }] });
});
