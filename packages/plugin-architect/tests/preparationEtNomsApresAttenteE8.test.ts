import assert from 'node:assert/strict';
import test from 'node:test';
import { traiterAvec } from '../src/sandbox/preparation';
import { creerLesVariables } from '../src/ecriture/variables';
import { lireLesPreparations, rangerUnePreparation } from '../src/preparations';
import { alias, variable, atelierDEcriture, stockageDe } from './preparationEtNomsApresAttenteAides';

for (const action of ['garder', 'abandonner', 'remplacer'] as const) test(action === 'remplacer' ? 'la création conserve la préparation remplacée pendant son attente' : action === 'abandonner' ? 'la création ne ressuscite pas la préparation abandonnée pendant son attente' : 'témoin : la préparation reçoit les états de création', async () => {
  const atelier = atelierDEcriture({ collections: [{ id: 'theme', name: 'theme', modes: ['Light'] }, { id: 'components', name: 'components', modes: ['Light'] }], locales: [variable('cible', 'primary/surface/default', { light: alias('origine') })] });
  const valeurs = new Map<string, unknown>();
  const stockage = { getAsync: async (cle: string) => structuredClone(valeurs.get(cle)), setAsync: async (cle: string, valeur: unknown) => { valeurs.set(cle, structuredClone(valeur)); } };
  const preparation: any = { id: 'preparation', creeLe: '2026-12-01T10:00:00.000Z', source: { fichier: 'Composants', cleDuFichier: 'fichier', jeu: { cle: 'jeu', nom: 'Medaille' } }, regles: [], variables: [{ nom: 'components/Medaille/Color/background', type: 'COLOR', cibles: { Light: 'theme/primary/surface/default' }, layers: [] }] };
  assert.equal(await rangerUnePreparation(stockage, preparation), true);
  const messages: any[] = [];
  const contexte: any = { figma: { ...atelier.api, clientStorage: stockage }, envoyer: (m: any) => messages.push(m), surveillerLeDocument() {} };
  let abandonEffectue = false;
  const api = { ...atelier.api, variables: { ...atelier.api.variables, getLocalVariableCollectionsAsync: async () => {
    await Promise.resolve();
    if (action === 'remplacer') await rangerUnePreparation(stockage, { ...preparation, creeLe: '2026-12-02T10:00:00.000Z' });
    if (action === 'abandonner') {
      await traiter({ type: 'abandonner-preparation', preparation: 'preparation' }, contexte);
      abandonEffectue = true;
      assert.equal((await lireLesPreparations(stockage)).length, 0);
    }
    return atelier.api.variables.getLocalVariableCollectionsAsync();
  } } };
  const traiter = traiterAvec({ creer: (p: any, options: any) => creerLesVariables(p, { ...options, api, stockage: stockageDe(atelier), heure: () => 'h', lot: () => 'creation' }) } as any);
  await traiter({ type: 'creer-variables', preparation: 'preparation' }, contexte);
  const finales = await lireLesPreparations(stockage);
  assert.ok(messages.some(m => m.type === 'variables-creees' && m.creees === 1), 'la vraie création de variable doit réussir');
  if (action === 'abandonner') assert.equal(abandonEffectue, true);
  if (action === 'remplacer') {
    assert.equal(finales[0].creeLe, '2026-12-02T10:00:00.000Z');
    assert.equal(finales[0].etats, undefined);
  } else if (action === 'garder') assert.equal(finales[0].etats?.[preparation.variables[0].nom], 'creee');
  assert.equal(finales.length, action === 'abandonner' ? 0 : 1);
});
