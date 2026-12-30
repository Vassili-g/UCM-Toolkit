/** Hors composant, un constat `sansListe` (plus de 12 candidates) ne partage pas le défaut d'une couleur sans candidate. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesAliasAttendus, poserLesEffetsDAlias, rangerLesAlias, type CatalogueDeReference, type VariableDuCatalogue } from '@ucm-kit/core/controles';

import { lireLesCartesDAlias } from '../src/ui/structure/alias';
import { nomsDuCatalogue } from './outils/ecranDesAlias';

const hexa = (h: string) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
const ent = (t: string) => (t.startsWith('#') ? { valeur: hexa(t) } : { alias: t });
const v = (col: string, modes: string[], nom: string, valeurs: string[]): VariableDuCatalogue => ({ cle: `${col}:${nom}`, nom, collection: col, type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map((m, i) => [m, ent(valeurs[i])])) } as VariableDuCatalogue);
const L = ['2:0', '2:1'];
const blancs = ['surface/default', 'surface/raised', 'surface/overlay', 'text/inverse', 'text/on-accent', 'icon/inverse', 'icon/on-accent', 'border/inverse', 'background/default', 'background/subtle', 'action/secondary/bg', 'input/bg', 'card/bg'];

function catalogueDans(ordre: 'blanc' | 'autre'): CatalogueDeReference {
  const theme = [v('Theme', L, 'components/button/text', ['#FFFFFF', '#FFFFFF']), v('Theme', L, 'components/alert/border', ['#ABCDEF', '#ABCDEF'])];
  return {
    version: 1, architecture: 'libre', library: null,
    collections: [
      { cle: 'Core', nom: 'Core', role: null, etat: 'lue', modes: [{ id: '1:0', nom: 'Value' }] },
      { cle: 'Semantic', nom: 'Semantic', role: null, etat: 'lue', modes: [{ id: '3:0', nom: 'Value' }] },
      { cle: 'Theme', nom: 'Theme', role: null, etat: 'lue', modes: [{ id: '2:0', nom: 'Light' }, { id: '2:1', nom: 'Dark' }] },
    ],
    variables: [v('Core', ['1:0'], 'white', ['#FFFFFF']), ...blancs.map((nom) => v('Semantic', ['3:0'], nom, ['Core:white'])), ...(ordre === 'blanc' ? theme : [...theme].reverse())],
  } as unknown as CatalogueDeReference;
}

for (const ordre of ['blanc', 'autre'] as const) {
  test(`(${ordre} d'abord) un constat sansListe garde son défaut hors composant`, () => {
    const catalogue = catalogueDans(ordre);
    const constats = controlerLesAliasAttendus(catalogue, [{ source: 'Theme', cible: 'Semantic', type: 'COLOR' }]);
    poserLesEffetsDAlias(catalogue, constats, []);
    const blanc = constats.find(c => String(c.faits.variable).endsWith('button/text'));
    assert.equal(typeof blanc?.faits.sansListe, 'number', 'le scénario donne bien un constat sansListe');
    const defauts = rangerLesAlias(constats, []).flatMap(c => c.defauts);
    const avecLeBlanc = defauts.find(d => d.constats.includes(blanc!))!;
    assert.deepEqual(avecLeBlanc.constats.map(c => c.faits.variable), ['components/button/text'], 'le constat sansListe partage son défaut');
    // Le titre ne doit pas parler des 13 variables pour la bordure sans équivalent.
    const lus = lireLesCartesDAlias(constats as never, [], nomsDuCatalogue(catalogue)).flatMap(c => c.defauts);
    const duBord = lus.find(d => d.constats.some(c => String(c.faits.variable).endsWith('alert/border')))!;
    assert.doesNotMatch(duBord.titre, /13 variables/);
  });
}
