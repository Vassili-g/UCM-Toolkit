/** Une ligne de correction sans correction (mode resté saisi) ne doit pas porter une case cochée qu'Appliquer n'écrit pas. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, VariableDuCatalogue } from '@ucm-kit/core/controles';

import { carteDeDefaut, casesDesAlias, correctionsDeLaLigne, lireLesCartesDAlias, type EtatDesCartes } from '../src/ui/structure/alias';
import { constatsDAlias, nomsDuCatalogue } from './outils/ecranDesAlias';

const hexa = (h: string) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
const ent = (t: string) => (t.startsWith('#') ? { valeur: hexa(t) } : { alias: t });
const v = (col: string, modes: string[], nom: string, valeurs: string[]): VariableDuCatalogue => ({ cle: `${col}:${nom}`, nom, collection: col, type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map((m, i) => [m, ent(valeurs[i])])) } as VariableDuCatalogue);
const L = ['2:0', '2:1'];
const catalogue = {
  version: 1, architecture: 'libre', library: null,
  collections: [
    { cle: 'Core', nom: 'Core', role: null, etat: 'lue', modes: [{ id: '1:0', nom: 'Value' }] },
    { cle: 'Semantic', nom: 'Semantic', role: null, etat: 'lue', modes: [{ id: '3:0', nom: 'Value' }] },
    { cle: 'Theme', nom: 'Theme', role: null, etat: 'lue', modes: [{ id: '2:0', nom: 'Light' }, { id: '2:1', nom: 'Dark' }] },
  ],
  variables: [
    v('Core', ['1:0'], 'blue/500', ['#1F63E0']),
    v('Semantic', ['3:0'], 'accent', ['Core:blue/500']),
    v('Theme', L, 'components/button/bg', ['Core:blue/500', '#0B1E3F']),
    v('Theme', L, 'components/button/text', ['Core:blue/500', '#0C1E3F']),
  ],
} as unknown as CatalogueDeReference;
const dossiers = [{ collection: 'Theme', dossier: 'components' }];

test('une ligne cochée d’une carte de correction porte au moins une correction qu’Appliquer écrit', () => {
  const noms = nomsDuCatalogue(catalogue);
  const cartes = lireLesCartesDAlias(constatsDAlias(catalogue, [{ source: 'Theme', cible: 'Semantic', type: 'COLOR' }], [], dossiers), dossiers, noms);
  const cases = casesDesAlias(cartes, noms);
  const etat: EtatDesCartes = { cochees: new Set(cases.filter(c => c.cocheeParDefaut).map(c => c.id)), inactif: false, choisies: new Map() };
  const defaut = cartes.flatMap(c => c.defauts).find(d => d.etat === 'correction');
  assert.ok(defaut, 'une carte de correction');
  const lignes = carteDeDefaut(defaut, etat).objets?.lignes ?? [];
  const fausses = lignes.filter(l => l.cochee === true && correctionsDeLaLigne(defaut, l.id).length === 0).map(l => l.nomAccessible);
  assert.deepEqual(fausses, [], 'lignes cochées qu’Appliquer n’écrit pas');
  assert.deepEqual(lignes.map(({ detail, sansCase, cochee }) => [detail?.split(' ')[0], sansCase, cochee]).sort(), [['Dark', true, undefined], ['Dark', true, undefined], ['Light', undefined, true], ['Light', undefined, true]]);
});

test('une ligne décochée précède les lignes cochées malgré les lignes sans case', () => {
  const noms = nomsDuCatalogue(catalogue);
  const cartes = lireLesCartesDAlias(constatsDAlias(catalogue, [{ source: 'Theme', cible: 'Semantic', type: 'COLOR' }], [], dossiers), dossiers, noms);
  const cases = casesDesAlias(cartes, noms);
  const defaut = cartes.flatMap(c => c.defauts).find(d => d.etat === 'correction');
  assert.ok(defaut, 'une carte de correction');
  const dernier = defaut.constats[defaut.constats.length - 1];
  const aDecocher = new Set(correctionsDeLaLigne(defaut, dernier.id));
  assert.ok(aDecocher.size > 0, 'la ligne du dernier constat a une correction');
  const etat: EtatDesCartes = { cochees: new Set(cases.filter(c => c.cocheeParDefaut && !aDecocher.has(c.id)).map(c => c.id)), inactif: false, choisies: new Map() };
  const lignes = carteDeDefaut(defaut, etat).objets?.lignes ?? [];
  const premiereDecochee = lignes.findIndex(l => l.cochee === false);
  const premiereCochee = lignes.findIndex(l => l.cochee === true);
  assert.ok(premiereDecochee >= 0 && premiereCochee >= 0, 'une ligne cochée et une décochée');
  assert.ok(premiereDecochee < premiereCochee, `ordre obtenu : ${lignes.map(l => (l.sansCase ? 'sans' : String(l.cochee))).join(', ')}`);
});
