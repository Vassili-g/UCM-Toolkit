/** Les refus de Figma reviennent à la demande qui les a déclenchés dans le sandbox. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jsonCanonique, recetteParDefaut } from 'ucm-couleur';
import { entreeDeNommage } from '@ucm-kit/core/protocoles';
import { ajouter, nouvellePalette } from '../src/edition';
import { empreinteDuTexte } from '../src/lecture';
import type { PluginMessage, UiRequest } from '../src/messages';
import { FauxFigma } from './figmaDeTest';

test('[VAR-04] les lectures et mutations refusées rendent une réponse numérotée et libèrent la file du sandbox', async (t) => {
  const reponses: PluginMessage[] = [];
  const ui = { postMessage: (message: PluginMessage) => { reponses.push(message); }, resize: () => {}, onmessage: undefined as undefined | ((message: UiRequest) => Promise<void>) };
  const figma = Object.assign(new FauxFigma(), { ui, showUI: () => {}, clientStorage: { getAsync: async () => undefined, setAsync: async () => {} } });
  Object.assign(globalThis, { figma, __html__: '' });
  await import('../src/code');
  const recevoir = ui.onmessage!;
  const recette = ajouter(recetteParDefaut(), nouvellePalette(recetteParDefaut(), 'p-0000000a', '#1E6FD9', 1)!);
  const texte = jsonCanonique(recette);
  figma.root.setSharedPluginData('ucm_palettes', 'recette', texte);
  const lireVariables = figma.variables.getLocalVariablesAsync;
  const lireCollections = figma.variables.getLocalVariableCollectionsAsync;
  figma.variables.getLocalVariablesAsync = async () => { throw new Error('lecture refusée'); };
  figma.variables.getLocalVariableCollectionsAsync = async () => { throw new Error('collections refusées'); };
  await recevoir({ type: 'lire-etat', demande: 1 });
  await recevoir({ type: 'ecrire-variables', demande: 2, empreinteLue: empreinteDuTexte(texte), palettes: ['p-0000000a'], remettre: [], remplacer: [] });
  await recevoir({ type: 'ranger-destination', demande: 3, destination: { collection: { id: 'absente' }, groupe: '', themes: 'chemin' } });
  await recevoir({ type: 'reprendre-palette', demande: 4, empreinteLue: empreinteDuTexte(texte), recette, palette: 'p-0000000a', source: { collection: 'absente', chemin: 'bleu' } });
  await recevoir({ type: 'ranger-destination', demande: 5, destination: { collection: { nom: 'Nouvelle' }, groupe: '', themes: 'chemin' } });
  assert.deepEqual(reponses.map((reponse) => [reponse.type, 'demande' in reponse ? reponse.demande : null]), [['etat-refuse', 1], ['variables-ecrites', 2], ['destination-rangee', 3], ['reprise', 4], ['destination-rangee', 5]]);
  assert.ok(reponses.slice(1, 4).every((reponse) => ('issue' in reponse ? reponse.issue : 'resultat' in reponse ? reponse.resultat : null)?.issue === 'interrompue'));
  assert.equal(reponses[4].type === 'destination-rangee' ? reponses[4].issue.issue : null, 'rangee');

  figma.variables.getLocalVariablesAsync = lireVariables;
  figma.variables.getLocalVariableCollectionsAsync = lireCollections;
  const messages: string[] = [];
  t.mock.method(console, 'info', (...parties: unknown[]) => messages.push(parties.join(' ')));
  const cible = figma.variables.createVariableCollection('Primitives');
  const autre = figma.variables.createVariableCollection('Autre');
  await recevoir({ type: 'ranger-destination', demande: 6, destination: { collection: { id: cible.id }, groupe: 'colors', themes: 'chemin' } });
  await recevoir({ type: 'lire-etat', demande: 7 });
  await recevoir({ type: 'lire-etat', demande: 8 });
  assert.deepEqual(messages, ['[UCM Palettes] Nommage ignoré : aucune-ecriture']);

  for (const regle of [
    { type: 'ecriture', ecriture: { groupes: { casse: 'PascalCase', separateur: 'camelCase' }, variables: { casse: 'minuscules', separateur: 'tiret' } } } as const,
    { type: 'exclues', ids: [cible.id, autre.id] } as const,
  ]) {
    const { cle, texte } = entreeDeNommage(regle);
    figma.root.setSharedPluginData('ucm_architect', cle, texte);
  }
  await recevoir({ type: 'lire-etat', demande: 9 });
  await recevoir({ type: 'lire-etat', demande: 10 });
  assert.deepEqual(messages, ['[UCM Palettes] Nommage ignoré : aucune-ecriture', '[UCM Palettes] Nommage ignoré : collection-exclue']);

  // Un refus de Figma pendant un rangement, un dessin, un retrait ou un choix de page rend aussi sa réponse.
  reponses.length = 0;
  t.mock.method(figma.root, 'setSharedPluginData', () => { throw new Error('taille des données de plugin dépassée'); });
  await recevoir({ type: 'ranger-recette', demande: 11, recette: { ...recette, palettes: [{ ...recette.palettes[0], nom: 'Azur' }] }, empreinteLue: empreinteDuTexte(texte) });
  t.mock.method(figma.root, 'getSharedPluginData', () => { throw new Error('lecture refusée'); });
  await recevoir({ type: 'dessiner', demande: 12, palettes: ['p-0000000a'], empreinteLue: empreinteDuTexte(texte), etrangersConfirmes: [] });
  await recevoir({ type: 'retirer-cadre', demande: 13, palette: 'p-0000000a', cadre: '1:1' });
  await recevoir({ type: 'choisir-page', demande: 14, page: { nom: 'Planches' } });
  assert.deepEqual(reponses, [
    { type: 'rangement', demande: 11, issue: { issue: 'invalide', refus: [] } },
    { type: 'dessin', demande: 12, resultat: { issue: 'interrompue', palette: 'p-0000000a', message: 'lecture refusée', dessines: 0 } },
    { type: 'retrait', demande: 13, issue: { issue: 'refuse' } },
    { type: 'page-choisie', demande: 14, issue: { issue: 'interrompue', message: 'lecture refusée', deplaces: 0 } },
  ]);
});
