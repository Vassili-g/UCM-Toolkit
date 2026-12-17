/**
 * P47, lot 3.10 : UCM Architect lit les styles locaux de texte et d'ombre une fois, relève chaque champ en dur dans un constat C95 avec les
 * variables de même valeur, et en fait une carte sans geste. Les styles, collections et variables sont inventés pour ces cas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, StyleLocalLu, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte } from '@ucm-kit/core/referentiel';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { poserLeNavigateur } from './outils/navigateurDeTest';

poserLeNavigateur();

import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { lireLesStylesLocaux } from '../src/lectureDesStyles';
import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeStyle, estUnConstatDeStyle } from '../src/ui/structure/stylesEnDur';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { TEXTES } from '../src/ui/textes';
import { controlerLesStyles } from '@ucm-kit/core/controles';

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const variable = (cle: string, nom: string, valeurs: Valeurs): VariableDuCatalogue => ({ cle, nom, collection: 'mesures', type: 'FLOAT', etat: 'presente', valeurs });
const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'mesures', nom: 'Mesures', role: null, modes: [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }], etat: 'lue' }],
  variables,
});
const egale = (cle: string, nom: string, valeur: number): VariableDuCatalogue => variable(cle, nom, { bu: { valeur }, mo: { valeur } });

const style = (over: Partial<Extract<StyleLocalLu, { sorte: 'texte' }>> = {}): StyleLocalLu => ({
  sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 },
  liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'], ...over,
});

const constatsDe = (styles: StyleLocalLu[], cat: CatalogueDeReference | null, architecture: 'ucm' | 'libre' = 'ucm'): Constat[] => controlerLesStyles({ styles, catalogue: cat, architecture });

const texteDeCarte = (constat: Constat): string => {
  const carte = carteDeStyle(constat);
  return JSON.stringify(carte);
};

// ---------- La lecture : une passe ----------

test('la lecture des styles appelle chaque méthode de style une fois et copie ce que le kit juge', async () => {
  const appels: string[] = [];
  const port = {
    async getLocalTextStylesAsync() {
      appels.push('texte');
      return [{ id: 'S:1', name: 'Bureau/Titre', fontName: { family: 'Famille X', style: 'Bold' }, fontSize: 27, lineHeight: { unit: 'PERCENT' as const, value: 150 }, letterSpacing: { unit: 'PIXELS' as const, value: 0.7 }, boundVariables: { fontFamily: { type: 'VARIABLE_ALIAS', id: 'V:1' }, fontStyle: [] } }];
    },
    async getLocalEffectStylesAsync() {
      appels.push('effet');
      return [{ id: 'S:2', name: 'Ombre', effects: [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 4 }, radius: 8, spread: 0, boundVariables: { radius: { type: 'VARIABLE_ALIAS', id: 'V:2' } } }] }];
    },
    async getLocalPaintStylesAsync() { appels.push('peinture'); return []; },
  };
  const styles = await lireLesStylesLocaux(port);
  assert.deepEqual(appels, ['texte', 'effet']);
  assert.deepEqual(styles[0], {
    sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre', famille: 'Famille X', graisse: 'Bold', taille: 27,
    interligne: { unite: 'PERCENT', valeur: 150 }, espacement: { unite: 'PIXELS', valeur: 0.7 }, liees: ['fontFamily'],
  });
  assert.deepEqual(styles[1], { sorte: 'ombre', id: 'S:2', nom: 'Ombre', effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0, a: 0.2 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['radius'] }] });
});

test('une méthode de style absente ou qui lève ne rend aucun style de sa sorte', async () => {
  assert.deepEqual(await lireLesStylesLocaux({}), []);
  assert.deepEqual(await lireLesStylesLocaux({ getLocalTextStylesAsync: async () => { throw new Error('refus'); } }), []);
});

// ---------- La carte ----------

const lesVariables = [egale('a', 'texte/a', 27), egale('b', 'texte/b', 27), egale('c', 'texte/c', 27), egale('d', 'texte/d', 27)];

test('une taille en dur rend trois variables de même valeur puis un repli qui compte les suivantes', () => {
  const [constat] = constatsDe([style()], catalogue(lesVariables));
  const carte = carteDeStyle(constat);
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.encart?.forme, 'champs');
  const [champ] = carte.encart?.forme === 'champs' ? carte.encart.champs : [];
  assert.equal(champ.candidates.length, 3);
  assert.equal(champ.suite?.candidates.length, 1);
  assert.equal(champ.suite?.titre, 'Voir 1 autre variable');
  assert.equal(aplatirLesMorceaux(champ.ligne), 'Taille, 27 px en dur.');
  assert.equal(carte.actions, undefined);
});

test('un champ sans variable de même valeur le dit dans son encart', () => {
  const [constat] = constatsDe([style()], catalogue([egale('a', 'texte/a', 12)]));
  const carte = carteDeStyle(constat);
  const [champ] = carte.encart?.forme === 'champs' ? carte.encart.champs : [];
  assert.equal(champ.vide, 'Aucune variable de même valeur.');
  assert.deepEqual(champ.candidates, []);
  assert.equal(champ.suite, undefined);
});

test('un espacement des lettres en pourcentage garde son pourcentage et dit sa mesure en pixels', () => {
  const [constat] = constatsDe([style({ taille: 20, espacement: { unite: 'PERCENT', valeur: 5 }, liees: ['fontFamily', 'fontStyle', 'lineHeight', 'fontSize'] })], catalogue([egale('un', 'lettres/un', 1)]));
  const carte = carteDeStyle(constat);
  const [champ] = carte.encart?.forme === 'champs' ? carte.encart.champs : [];
  assert.equal(aplatirLesMorceaux(champ.ligne), 'Espacement des lettres, 5 % (1 px) en dur.');
  assert.equal(champ.candidates.length, 1);
});

test('une ombre dont seule la couleur est en dur rend ce seul champ', () => {
  const ombre: StyleLocalLu = { sorte: 'ombre', id: 'S:2', nom: 'Mobile/Ombre/Douce', effets: [{ type: 'DROP_SHADOW', couleur: { r: 0.14, g: 0.21, b: 0.29, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }] };
  const [constat] = constatsDe([ombre], catalogue([]));
  const carte = carteDeStyle(constat);
  assert.equal(carte.encart?.forme === 'champs' ? carte.encart.champs.length : 0, 1);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Un champ de ce style est en dur.');
  assert.match(texteDeCarte(constat), /Couleur, #24364A en dur/);
});

test('chaque variable de même valeur montre sa collection et ses modes', () => {
  const [constat] = constatsDe([style()], catalogue([variable('a', 'texte/a', { bu: { valeur: 27 }, mo: { valeur: 20 } }), egale('b', 'texte/b', 27)]));
  const carte = carteDeStyle(constat);
  const [champ] = carte.encart?.forme === 'champs' ? carte.encart.champs : [];
  const [a, b] = champ.candidates;
  assert.equal(a.meta, '27 px, mode Bureau');
  assert.equal(b.meta, '27 px, modes Bureau, Mobile');
  const mention = a.texte.find((morceau) => 'mention' in morceau);
  assert.ok(mention && 'mention' in mention);
  assert.deepEqual(mention.mention.segments.map(({ texte }) => texte), ['Mesures', 'texte/a']);
});

test('en structure UCM la carte dit que la publication sera refusée, en structure libre elle ne le dit pas, et le constat existe dans les deux', () => {
  const ucm = constatsDe([style()], catalogue([]), 'ucm');
  const libre = constatsDe([style()], catalogue([]), 'libre');
  assert.equal(ucm.length, 1);
  assert.equal(libre.length, 1);
  assert.equal(aplatirLesMorceaux(carteDeStyle(ucm[0]).consequence ?? []), 'UCM Exporter refusera de publier ce style tant qu’un champ reste en dur.');
  assert.equal(aplatirLesMorceaux(carteDeStyle(libre[0]).consequence ?? []), 'UCM Exporter peut publier ce style avec ses valeurs en dur.');
});

test('un style entièrement lié ne rend aucun constat ni aucune carte', () => {
  assert.deepEqual(constatsDe([style({ liees: ['fontFamily', 'fontStyle', 'fontSize', 'lineHeight', 'letterSpacing'] })], catalogue([])), []);
});

test('le socle dessine la carte sans case, sans bouton et avec un repli pour les suivantes', () => {
  const [constat] = constatsDe([style()], catalogue(lesVariables));
  const dom = comme(creerCarteDeConstat(carteDeStyle(constat), {}, TEXTES.carteDeConstat));
  assert.equal(dom.querySelectorAll('input').length, 0);
  assert.equal(dom.querySelectorAll('button').length, 0);
  assert.equal(dom.querySelectorAll('.carte-constat-reponse').length, 4);
  assert.equal(dom.querySelectorAll('details').length, 1);
});

// ---------- Le panneau et le sandbox ----------

test('les styles se rangent dans les catégories Textes et Ombres du mode Tokens', () => {
  const ombre: StyleLocalLu = { sorte: 'ombre', id: 'S:2', nom: 'Ombre', effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0 }, x: 0, y: 4, flou: 8, etalement: 0, liees: [] }] };
  const constats = constatsDe([style(), ombre], catalogue([]));
  assert.ok(constats.every(estUnConstatDeStyle));
  const categories = lireLesCategories({ nomenclature: null, constats, corrections: [], noms: { nom: () => null, cle: () => null }, partielle: false });
  const nombre = (id: string) => categories.find((categorie) => categorie.id === id)?.nombre;
  assert.equal(nombre('textes'), 1);
  assert.equal(nombre('ombres'), 1);
  assert.equal(categories.filter(({ id }) => id !== 'textes' && id !== 'ombres').every(({ nombre: n }) => n === 0), true);
});

function acces(plus: Partial<Acces>): Acces {
  return {
    catalogue: async () => null,
    reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: async () => ({ ecrites: [], sautees: [], sansAnnulation: [] }),
    rangement: () => { throw new Error('inutile'); },
    ...plus,
  };
}

async function lire(a: Acces): Promise<Extract<PluginMessage, { type: 'structure' }>> {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  oublierLaLectureGardee();
  await traiterAvec(a)({ type: 'lire-structure', demande: 1 }, contexte);
  return envoyes.at(-1) as Extract<PluginMessage, { type: 'structure' }>;
}

test('le sandbox joint les constats des styles à ceux de la structure UCM', async () => {
  const { architecture: _libre, ...cat } = catalogue(lesVariables);
  const message = await lire(acces({ catalogue: async () => cat, styles: async () => [style()] }));
  const styles = message.constats.filter(estUnConstatDeStyle);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].faits.architecture, 'ucm');
  assert.equal(styles[0].champsDeStyle?.[0].candidats.length, 4);
});

test('le sandbox juge aussi les styles d’un fichier hors UCM, avec le catalogue du fichier', async () => {
  let cataloguesLus = 0;
  const message = await lire(acces({
    horsUcm: () => true,
    styles: async () => [style()],
    catalogueLibre: async () => { cataloguesLus += 1; return catalogue(lesVariables); },
  }));
  const styles = message.constats.filter(estUnConstatDeStyle);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].faits.architecture, 'libre');
  assert.equal(styles[0].champsDeStyle?.[0].candidats.length, 4);
  assert.equal(cataloguesLus, 1);
  assert.equal(message.echec, undefined);
});

test('hors UCM, une liaison distante sans champ en dur fait lire le catalogue et rend C96', async () => {
  let cataloguesLus = 0;
  const message = await lire(acces({
    horsUcm: () => true,
    styles: async () => [{ sorte: 'texte', id: 'S:perime', nom: 'Libelle/Grand', taille: 27, liees: ['fontSize'], liaisons: [{ champ: 'fontSize', variable: {
      id: 'ancienne', cle: 'ancienne-cle', nom: 'texte/a', collection: 'Mesures', type: 'FLOAT', distante: true,
    } }] }],
    catalogueLibre: async () => { cataloguesLus += 1; return catalogue(lesVariables); },
  }));
  assert.equal(cataloguesLus, 1);
  assert.equal(message.constats.length, 1);
  assert.equal(message.constats[0].code, 'C96');
  assert.equal(message.constats[0].correction?.apres.cle, 'a');
});

test('hors UCM, des styles entièrement liés ne rendent aucun constat et le catalogue ne se lit qu’une fois', async () => {
  let cataloguesLus = 0;
  const message = await lire(acces({
    horsUcm: () => true,
    styles: async () => [style({ liees: ['fontFamily', 'fontStyle', 'fontSize', 'lineHeight', 'letterSpacing'] })],
    catalogueLibre: async () => { cataloguesLus += 1; return null; },
  }));
  assert.deepEqual(message.constats, []);
  assert.equal(cataloguesLus, 1);
});

test('une lecture des styles qui lève ne change pas les constats de la structure', async () => {
  const message = await lire(acces({ horsUcm: () => true, styles: async () => { throw new Error('refus'); } }));
  assert.deepEqual(message.constats, []);
});
