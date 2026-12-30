/** Une opacité aliasée vers une autre collection doit faire juger chacun de ses modes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, lireLesContrastes, poserLesEffetsDAlias, type CatalogueDeReference, type ChoixDePaire, type VariableDuCatalogue } from '../src/controles/index.js';

const BLANC = { r: 1, g: 1, b: 1, a: 1 };
const NOIR = { r: 0, g: 0, b: 0, a: 1 };
const couleur = (nom: string, valeur: object, scopes?: string[]): VariableDuCatalogue => ({
  cle: nom, nom, collection: 'Couleurs', type: 'COLOR', etat: 'presente', ...(scopes ? { scopes } : {}), valeurs: { Unique: valeur as never },
});
const paire: ChoixDePaire = { collection: 'Couleurs', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };

function catalogue(defaut: 'Faible' | 'Forte'): CatalogueDeReference {
  return {
    version: 1, architecture: 'libre', library: null,
    collections: [
      { cle: 'Couleurs', nom: 'Couleurs', role: null, etat: 'lue', modes: [{ id: 'Unique', nom: 'Unique' }] },
      { cle: 'Opacites', nom: 'Opacites', role: null, etat: 'lue', modes: [{ id: 'Faible', nom: 'Faible' }, { id: 'Forte', nom: 'Forte' }], modeParDefaut: defaut },
    ],
    variables: [
      couleur('jour/ton/encre', { valeur: BLANC }),
      couleur('nuit/ton/encre', { valeur: NOIR }),
      couleur('nuit/bloc/texte', { alias: 'jour/ton/encre', opacite: { alias: 'alpha' } }, ['TEXT_FILL']),
      couleur('nuit/bloc/fond', { valeur: NOIR }, ['FRAME_FILL']),
      { cle: 'alpha', nom: 'alpha', collection: 'Opacites', type: 'FLOAT', etat: 'presente', valeurs: { Faible: { valeur: 50 }, Forte: { valeur: 100 } } },
    ],
  } as CatalogueDeReference;
}

function contrastes(defaut: 'Faible' | 'Forte') {
  const lu = catalogue(defaut);
  const constats = controlerLesPairesDeGroupes(lu, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  const texte = constats.find(({ faits }) => faits.cle === 'nuit/bloc/texte');
  assert.ok(texte, 'le constat du texte existe');
  assert.deepEqual(texte.corrections?.map(({ apres }) => apres.cle), ['nuit/ton/encre']);
  poserLesEffetsDAlias(lu, constats);
  return lireLesContrastes(constats[0]).flatMap(({ lignes }) => lignes.map(({ mode, etat, avant, apres }) => [mode, etat, avant.contraste, apres.contraste]));
}

test('témoin : Forte par défaut, la perte de 21 à 1 est publiée', () => {
  assert.ok(contrastes('Forte').some(([, etat, avant, apres]) => etat === 'perte' && avant === 21 && apres === 1));
});

test('Faible par défaut : la combinaison Unique, Forte est jugée et sa perte publiée', () => {
  const lignes = contrastes('Faible');
  assert.ok(lignes.some(([mode, etat, avant, apres]) => String(mode).includes('Forte') && etat === 'perte' && avant === 21 && apres === 1), JSON.stringify(lignes));
});
