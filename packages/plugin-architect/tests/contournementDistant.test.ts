/**
 * C63, le contournement du thème : un token de `components` vise `brands` par un segment de mode. Le token local reçoit sa correction,
 * qu'Appliquer écrit. Le token distant ne s'écrit pas d'ici : sa carte À faire renvoie au fichier de sa library, sans correction ni question.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLaStructure } from '@ucm-kit/core/controles';
import { commencerUneAnalyse, retenirLesCorrections, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiterAvec } from '../src/sandbox/corrections';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { carteDAFaire, estAFaire } from '../src/ui/ignores/modele';
import { atelierDEcriture } from './figmaDeTest';
import { catalogueDeLaBoite, RELEVE_DE_LA_BOITE, TOKEN } from './outils/boiteC63';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';
import { statutDe } from './outils/statutDeCarte';

const catalogue = catalogueDeLaBoite;
const releve = RELEVE_DE_LA_BOITE;

const c63 = (distante: boolean) => controlerLaStructure(releve, catalogue(distante)).find(({ code }) => code === 'C63')!;

test('le C63 d’un token local passe par Appliquer et écrit le token de theme', async () => {
  reinitialiserLAnalyse();
  const constat = c63(false);
  assert.ok(constat.correction);
  const a = atelierDEcriture({ locales: [
    { id: 'id-token', key: 'token', name: TOKEN, collection: 'components', type: 'COLOR', valuesByMode: { dark: { type: 'VARIABLE_ALIAS', id: 'id-brand' } } },
    { id: 'id-brand', key: 'brand', name: 'secondary/light/700', collection: 'brands', type: 'COLOR' },
    { id: 'id-theme', key: 'theme', name: 'secondary/solid/default', collection: 'theme', type: 'COLOR' },
  ] });
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('boite', ['boite'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  const traiter = traiterAvec({
    lot: async () => { throw new Error('alias attendu'); }, selectionner: async () => {},
    structure: (cs, nomsLus) => ecrireLaStructure(cs, { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI), nomsLus }),
  });
  await traiter({ type: 'appliquer-corrections', analyse, ids: [constat.correction.id] }, contexte);
  const resultat = messages.filter((m) => m.type === 'corrections-appliquees').at(-1);
  assert.ok(resultat?.type === 'corrections-appliquees');
  assert.equal(resultat.ecrites, 1, JSON.stringify(resultat));
  assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, { type: 'VARIABLE_ALIAS', id: 'id-theme' });
});

test('le C63 d’un token distant arrive en À faire et renvoie au fichier de sa library', () => {
  const constat = c63(true);
  assert.deepEqual([constat.correction, constat.question, estAFaire(constat)], [undefined, undefined, true]);
  const carte = carteDAFaire(constat, { composant: 'Boite', variants: [], layers: new Map() });
  assert.equal(carte.phrase, `En Dark, \`${TOKEN}\` est lié à \`secondary/light/700\` au lieu d’une variable de la collection theme.`);
  assert.equal(statutDe(carte), 'Ouvrez le fichier de sa library. Lancez UCM Architect sur ce composant pour remplacer ce lien.');
});
