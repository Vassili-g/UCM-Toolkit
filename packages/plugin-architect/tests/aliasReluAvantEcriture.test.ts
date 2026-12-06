import assert from 'node:assert/strict';
import test from 'node:test';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { atelierDEcriture } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

async function appliquer(composee: boolean, changement?: 'alias' | 'opacite' | 'nom' | 'suppression') {
  const ancienne = { id: 'ancien', key: 'cle-ancien', name: 'primary/light/600', remote: true };
  const cible = { id: 'cible', key: 'cle-cible', name: 'primary/surface/default' };
  const initiale = composee ? { color: alias(ancienne.id), opacity: 70 } : alias(ancienne.id);
  const token = { id: 'token', key: 'cle-token', name: 'Medaille/Color/background', collection: 'components', valuesByMode: { light: initiale } };
  const atelier = atelierDEcriture({ locales: [token, cible], lisibles: [ancienne] });
  const variable = atelier.variable(token.id)!;
  const choix = changement === 'opacite' ? { color: alias(ancienne.id), opacity: 35 } : alias('choix-designer');
  const api = { ...atelier.api, variables: { ...atelier.api.variables,
    getVariableByIdAsync: async (id: string) => {
      if (changement === 'alias' || changement === 'opacite') variable.setValueForMode('light', choix);
      if (changement === 'nom') (variable as { name: string }).name = 'Medaille/Color/foreground';
      if (changement === 'suppression') (variable as unknown as { remove(): void }).remove();
      return atelier.api.variables.getVariableByIdAsync(id);
    },
  } };
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const id = 'C63:token:light';
  const resultat = await ecrireLaStructure([{ id, sorte: 'alias-de-mode', cible: { variable: token.key, mode: 'light' }, avant: ancienne.key,
    apres: { cle: cible.key, nom: cible.name }, aRelire: { regle: 'viser le thème', avant: ancienne.key } }],
  { api: api as unknown as ApiDeStructure, stockage, nomsLus: new Map([[id, token.name]]), heure: () => 'h', lot: () => 'lot' });
  return { resultat, variable, choix, initiale, id, journal: atelier.journal };
}

for (const composee of [false, true]) {
  test(`témoin : l'alias ${composee ? 'composé' : 'simple'} inchangé reçoit la cible`, async () => {
    const { resultat, variable, id } = await appliquer(composee);
    assert.deepEqual(resultat.ecrites, [id]);
    assert.deepEqual(resultat.sautees, []);
    assert.deepEqual(variable.valuesByMode.light, composee ? { color: alias('cible'), opacity: 70 } : alias('cible'));
  });
}

for (const changement of ['alias', 'opacite', 'nom', 'suppression'] as const) {
  test(`R3-2 : le changement de ${changement} pendant la lecture reste intact`, async () => {
    const { resultat, variable, choix, initiale, id, journal } = await appliquer(changement === 'opacite', changement);
    assert.deepEqual(variable.valuesByMode.light, changement === 'alias' || changement === 'opacite' ? choix : initiale);
    assert.deepEqual(resultat.ecrites, []);
    assert.deepEqual(resultat.sautees, [{ id, motif: changement === 'nom' || changement === 'suppression' ? 'objet-change' : 'fait-faux' }]);
    assert.equal(journal.filter((ligne) => ligne.startsWith('mode:')).length, changement === 'alias' || changement === 'opacite' ? 1 : 0);
  });
}
