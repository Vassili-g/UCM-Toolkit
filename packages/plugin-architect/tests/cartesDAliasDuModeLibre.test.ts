/** P58, 9.2 à 9.4 : ce que les cartes d'alias disent et cochent, sur des collections et des noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesAliasAttendus, controlerLesModesCroises, type CatalogueDeReference, type Constat, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte } from '@ucm-kit/core/referentiel';

import type { Correction } from '../src/messages/commun';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { carteDeConstatDeStructure, carteDeModes } from '../src/ui/structure/carte';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { casesDeLignes } from './outils/casesDeLignes';
import { collection, modes, variable } from './outils/cataloguesDAlias';

poserLeDom();

const NOMS: Noms = { nom: () => null, cle: () => null };

/** Deux variables d'une même règle, dont la correction de la première fait perdre un contraste, sauf si `avertir` est faux. */
function aliasAvertis(avertir = true): Constat[] {
  return ['titre', 'texte'].map((nom, rang): Constat => {
    const id = `C63:${nom}:alias-attendu`;
    const correction: Correction = {
      id: `${id}:clair`, sorte: 'alias-de-mode', cible: { variable: nom, mode: 'clair' }, avant: null,
      apres: { cle: 'craie', nom: 'Couleurs/ton/craie', collection: 'Couleurs' }, aRelire: { axes: { mode: 'clair' }, avant: null, regle: 'r', valeurSaisie: 'x' },
    };
    return {
      id, code: 'C63', type: 'corriger', famille: 'liaisons', variants: [], layers: [], corrections: [correction],
      faits: {
        genre: 'alias-attendu', collection: 'Ambiance', sorte: 'couleur', cibles: 'Couleurs', variable: `bloc/${nom}`, cle: nom, modes: 'clair', modesAilleurs: '', renduIdentique: 'oui',
        ...(avertir && rang === 0 ? { contrastes: JSON.stringify({ [correction.id]: { cle: 'fond', avant: 14, apres: 1.2, mode: 'clair' } }) } : {}),
      },
    };
  });
}

function monter(constats: readonly Constat[]) {
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), alias: element() };
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {}, aliasARegrouper: false });
  rendu.poser(lireLesCorrections(constats.flatMap((constat) => constat.corrections ?? []), NOMS, constats, true));
  return { rendu, alias: comme(hotes.alias) };
}

test('la ligne qui fait perdre un contraste le dit et arrive décochée, sa voisine reste cochée', () => {
  const constats = aliasAvertis();
  const carte = carteDeModes(lireLesCorrections(constats.flatMap((c) => c.corrections!), NOMS, constats, true).modes[0], { cochees: new Set(), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'valeurs') return assert.fail('encart de valeurs attendu');
  assert.match(aplatirLesMorceaux(carte.encart.lignes[0].apres), /Le contraste avec .*fond.* passe de 14 à 1,2 \(clair\)\./);
  assert.doesNotMatch(aplatirLesMorceaux(carte.encart.lignes[1].apres), /Le contraste/);
  const { rendu } = monter(constats);
  assert.deepEqual(rendu.idsCoches(), [constats[1].corrections![0].id]);
});

test('une ligne cochée par défaut se décoche quand une relecture l’avertit d’un contraste perdu', () => {
  const { rendu } = monter(aliasAvertis(false));
  const [titre, texte] = aliasAvertis().map((constat) => constat.corrections![0].id);
  assert.deepEqual(rendu.idsCoches(), [titre, texte]);
  const constats = aliasAvertis();
  rendu.poser(lireLesCorrections(constats.flatMap((constat) => constat.corrections!), NOMS, constats, true));
  assert.deepEqual(rendu.idsCoches(), [texte]);
});

test('« Tout cocher », de l’écran et de la carte, laisse la ligne avertie décochée ; le designer la coche à la main', () => {
  const constats = aliasAvertis();
  const [avertie, sure] = constats.map((constat) => constat.corrections![0].id);
  const { rendu, alias } = monter(constats);
  rendu.toutDecocher();
  rendu.toutCocher();
  assert.deepEqual(rendu.idsCoches(), [sure]);
  const tete = () => alias.querySelectorAll('input')[0];
  rendu.toutDecocher();
  tete().clic();
  assert.deepEqual(rendu.idsCoches(), [sure]);
  tete().clic();
  assert.deepEqual(rendu.idsCoches(), [], 'les lignes sans avertissement étaient cochées : la case de tête décoche');
  casesDeLignes(alias)[0].clic();
  assert.deepEqual(rendu.idsCoches(), [avertie]);
});

test('la carte d’un mode croisé dit le mode, le dossier cité et la part des alias qui suivent leur mode', () => {
  const rangs = Array.from({ length: 11 }, (_, rang) => rang);
  const visee = (nom: string): VariableDuCatalogue => variable(nom, nom, 'Teintes', { m: { valeur: { r: 0.2, g: 0.4, b: 0.6, a: 1 } } });
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: null, collections: [collection('Ambiance', modes), collection('Teintes')],
    variables: [
      ...rangs.flatMap((rang) => [visee(`clair/ton-${rang}`), visee(`sombre/ton-${rang}`)]),
      ...rangs.map((rang) => variable(`bloc-${rang}`, `bloc/ton-${rang}`, 'Ambiance', { clair: { alias: `clair/ton-${rang}` }, sombre: { alias: `${rang === 0 ? 'clair' : 'sombre'}/ton-${rang}` } })),
    ],
  };
  const constats = controlerLesModesCroises(catalogue);
  const lecture = lireLesCorrections(constats.flatMap((c) => c.corrections!), NOMS, constats, true);
  assert.equal(lecture.modes.length, 1);
  const carte = carteDeModes(lecture.modes[0], { cochees: new Set(lecture.modes[0].lignes.map(({ id }) => id)), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Dans le mode sombre, cette variable cite le dossier clair. 21 alias sur 22 de cette collection citent le dossier de leur mode.');
  assert.deepEqual(lecture.modes[0].lignes.map(({ cocheeParDefaut }) => cocheeParDefaut), [true]);
});

test('une question à plus de 12 candidates sans indice ne les liste plus : la carte dit leur nombre, la valeur et le geste', () => {
  const bleu = { r: 0.2, g: 0.4, b: 0.6, a: 1 };
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: null, collections: [collection('Ambiance'), collection('Teintes')],
    variables: [
      ...Array.from({ length: 13 }, (_, i) => variable(`t${i}`, `brut/${i}`, 'Teintes', { m: { valeur: bleu } })),
      variable('lien', 'bloc/lien', 'Ambiance', { m: { valeur: bleu } }),
    ],
  };
  const constats = controlerLesAliasAttendus(catalogue, [{ source: 'Ambiance', cible: 'Teintes', type: 'COLOR' }]);
  const [lu] = lireLesConstats(constats, NOMS, true);
  assert.deepEqual(lu.choix, []);
  const carte = carteDeConstatDeStructure(lu, { inactif: false, question: false, horsUcm: true });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.match(aplatirLesMorceaux(carte.quoi ?? []), /13 variables de Teintes ont la valeur #336699\.$/);
  assert.match(aplatirLesMorceaux(carte.geste ?? []), /^Remplacez la valeur par un alias de Teintes/);
});
