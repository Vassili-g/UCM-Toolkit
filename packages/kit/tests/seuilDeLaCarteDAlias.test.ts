/** La carte d'alias juge un contraste au même seuil que le reste du kit. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { atteintLeSeuil, contraste, ecrireContraste } from '../src/emplois/contraste.js';
import { SEUILS_PAR_USAGE } from '../src/referentiel/contraste.js';
import { controlerLesPairesDeGroupes, lireLesContrastes, poserLesEffetsDAlias, type CatalogueDeReference, type ChoixDePaire, type ValeurDeMode, type VariableDuCatalogue } from '../src/controles/index.js';

const rgb = (r: number, g: number, b: number) => ({ r: r / 255, g: g / 255, b: b / 255, a: 1 });
const BLEU = rgb(38, 113, 229);
const BRUN = rgb(6, 2, 1);
const BLANC = rgb(255, 255, 255);

const collection = (nom: string, modes: string[] = ['m']) =>
  ({ cle: nom, nom, role: null, etat: 'lue' as const, modes: modes.map((mode) => ({ id: `${nom}:${mode}`, nom: mode })) });
const variable = (source: string, nom: string, valeurs: Record<string, ValeurDeMode>, type: VariableDuCatalogue['type'] = 'COLOR'): VariableDuCatalogue =>
  ({ cle: `${source}/${nom}`, nom, collection: source, type, etat: 'presente', valeurs: Object.fromEntries(Object.entries(valeurs).map(([mode, entree]) => [`${source}:${mode}`, entree])) });
const valeur = (v: unknown): ValeurDeMode => ({ valeur: v as never });
const alias = (cle: string): ValeurDeMode => ({ alias: cle });

const paire: ChoixDePaire = { collection: 'Teinte', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };

/** nuit/bouton/texte vise jour/ton/craie ; la correction le renvoie vers nuit/ton/craie, de la couleur du fond : contraste 1 après. */
function fichier(craieDuJour: unknown): CatalogueDeReference {
  return {
    version: 1, architecture: 'libre', library: null, collections: [collection('Teinte')], variables: [
      variable('Teinte', 'jour/ton/craie', { m: valeur(craieDuJour) }), variable('Teinte', 'nuit/ton/craie', { m: valeur(BRUN) }),
      variable('Teinte', 'nuit/bouton/texte', { m: alias('Teinte/jour/ton/craie') }),
      variable('Teinte', 'nuit/bouton/fond', { m: valeur(BRUN) }),
    ],
  } as CatalogueDeReference;
}

function lignes(cat: CatalogueDeReference) {
  const constats = controlerLesPairesDeGroupes(cat, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  poserLesEffetsDAlias(cat, constats);
  return { nombre: constats.length, lignes: constats.flatMap(lireLesContrastes) };
}

test('la paire bleu sur brun atteint le seuil AA du texte selon la règle du kit', () => {
  const rapport = contraste([38, 113, 229], [6, 2, 1]);
  assert.ok(rapport < 4.5);
  assert.equal(ecrireContraste(rapport), '4,50');
  assert.equal(atteintLeSeuil(rapport, SEUILS_PAR_USAGE.texte), true);
});

test('le témoin blanc sur brun marque la ligne', () => {
  const { nombre, lignes: vues } = lignes(fichier(BLANC));
  assert.equal(nombre, 1);
  assert.equal(vues.length, 1);
  assert.deepEqual([vues[0].encre, vues[0].fond], ['Teinte/nuit/bouton/texte', 'Teinte/nuit/bouton/fond']);
});

test('une paire affichée 4,50 avant et 1 après marque la ligne comme une paire à 4,5 exact', () => {
  const { nombre, lignes: vues } = lignes(fichier(BLEU));
  assert.equal(nombre, 1);
  assert.deepEqual(vues[0].lignes.map(({ mode, etat, avant, apres }) => [mode, etat, avant.contraste, apres.contraste]), [['m', 'perte', 4.5, 1]]);
});
