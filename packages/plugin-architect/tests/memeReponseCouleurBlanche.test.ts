/** « La même réponse » ne réunit pas une question de couleur blanche dans un seul mode avec une reprise ordinaire. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, VariableDuCatalogue } from '@ucm-kit/core/controles';

import { lireLesCartesDAlias } from '../src/ui/structure/alias';
import { lireLesMemesCas, reponseDonnee } from '../src/ui/structure/memeReponse';
import { constatsDAlias, nomsDuCatalogue } from './outils/ecranDesAlias';

const hexa = (h: string) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
const ent = (t: string) => (t.startsWith('#') ? { valeur: hexa(t) } : { alias: t });
const M = ['2:0', '2:1', '2:2'];
const v = (col: string, modes: string[], nom: string, valeurs: string[]): VariableDuCatalogue => ({ cle: `${col}:${nom}`, nom, collection: col, type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map((m, i) => [m, ent(valeurs[i])])) } as VariableDuCatalogue);
const p = (nom: string, h: string) => v('Primitives', ['1:0'], nom, [h]);
const catalogue = {
  version: 1, architecture: 'libre', library: null,
  collections: [
    { cle: 'Primitives', nom: 'Primitives', role: null, etat: 'lue', modes: [{ id: '1:0', nom: 'Value' }] },
    { cle: 'Theme', nom: 'Theme', role: null, etat: 'lue', modes: [{ id: '2:0', nom: 'Light' }, { id: '2:1', nom: 'Dark' }, { id: '2:2', nom: 'HC' }] },
  ],
  variables: [
    p('neutral/50', '#F9FAFB'), p('neutral/900', '#111827'), p('red/100', '#FDE2E2'), p('blue/500', '#1F63E0'),
    v('Theme', M, 'components/button/label', ['Primitives:neutral/900', 'Primitives:neutral/900', '#FFFFFF']),
    v('Theme', M, 'components/alert/title', ['Primitives:neutral/900', 'Primitives:neutral/900', '#2A0000']),
    v('Theme', M, 'components/badge/label', ['Primitives:neutral/900', 'Primitives:neutral/900', '#2B0000']),
  ],
} as unknown as CatalogueDeReference;
const dossiers = [{ collection: 'Theme', dossier: 'components' }];
const texte = (r: { texte: readonly unknown[] }) => (r.texte as { texte?: string }[]).map(m => m.texte ?? '').join('');

test('la réponse donnée sur alert ne s’étend pas à la question blanche de button', () => {
  const cartes = lireLesCartesDAlias(constatsDAlias(catalogue, [{ source: 'Theme', cible: 'Primitives', type: 'COLOR' }], [], dossiers), dossiers, nomsDuCatalogue(catalogue));
  const alert = cartes.find(c => c.composant?.nom === 'alert')!;
  const button = cartes.find(c => c.composant?.nom === 'button')!;
  assert.ok(alert && button, 'deux cartes de composant');
  assert.notEqual(texte(button.defauts[0].reponses.find(r => r.id === 'relier')!), texte(alert.defauts[0].reponses.find(r => r.id === 'relier')!), 'les réponses diffèrent');
  const donnee = reponseDonnee(alert, alert.defauts[0], alert.defauts[0].reponses.find(r => r.id === 'relier')!);
  const memes = lireLesMemesCas(donnee, cartes.filter(c => c !== alert));
  assert.ok(!(memes?.cas ?? []).some(({ nom }) => nom === 'button'), 'button est proposé avec « Lier la couleur » et son blanc HC serait remplacé');
});
