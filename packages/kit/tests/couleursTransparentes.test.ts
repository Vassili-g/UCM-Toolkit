import assert from 'node:assert/strict';
import test from 'node:test';
import * as controles from '../src/controles/index.js';
import type { CatalogueDeReference, ValeurDeMode } from '../src/controles/catalogue.js';
const modes = ['marque-a', 'marque-b', 'marque-c', 'marque-d'];
const couleur = (a: number): ValeurDeMode => ({ valeur: { r: 0, g: 0, b: 1, a } });
const catalogue = (valeurs = modes.map(() => couleur(0))): CatalogueDeReference => ({ version: 1, library: null, architecture: 'libre', collections: [{ cle: 'mode', nom: 'Mode', role: null, etat: 'lue', modes: modes.map(id => ({ id, nom: id })) }], variables: [{ cle: 'bordure', nom: 'bordure/assistant', collection: 'mode', type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map((m, i) => [m, valeurs[i]])) }] });
const controler = (c: CatalogueDeReference, choix = controles.SANS_CHOIX_DE_JEUX, options = {}) => controles.controlerLesCouleursTransparentes(c, choix, options);
test('alpha nul dans quatre modes, sans correction ; trois modes ne suffisent pas', () => {
  const [constat] = controler(catalogue());
  assert.equal(constat.faits.genre, 'couleur-transparente'); assert.equal(constat.type, 'verifier'); assert.equal(constat.correction, undefined);
  assert.equal(controler(catalogue([couleur(0), couleur(0), couleur(0), couleur(1)])).length, 0);
});
test('alias avec opacité propre nulle, cible transparente ou opaque', () => {
  for (const [alpha, propre, attendu] of [[1, true, 1], [0, false, 0], [1, false, 0]] as const) {
    const c = catalogue(modes.map(() => ({ alias: 'bleu', ...(propre ? { opacite: { fraction: 0 } } : {}) })));
    c.variables.push({ cle: 'bleu', nom: 'bleu/500', collection: 'mode', type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map(m => [m, couleur(alpha)])) });
    assert.equal(controler(c).filter(x => x.faits.cle === 'bordure').length, attendu);
  }
});
test('UCM, FLOAT, STRING et mode illisible ne rendent rien', () => {
  const c = catalogue(); delete c.architecture; assert.deepEqual(controler(c), []);
  for (const type of ['FLOAT', 'STRING'] as const) { const c = catalogue(); c.variables[0].type = type; assert.deepEqual(controler(c), []); }
  const incomplet = catalogue(); delete incomplet.variables[0].valeurs![modes[0]]; assert.deepEqual(controler(incomplet), []);
});
test('garder puis retirer une exception transparente', () => {
  const exception = { transparente: 'Mode/bordure/assistant' };
  const choix = controles.ajouterUneExceptionDeJeu(controles.SANS_CHOIX_DE_JEUX, exception);
  assert.match(controles.texteDuChoixDesJeux(choix), /transparente/);
  assert.deepEqual(controler(catalogue(), choix), []);
  assert.equal(controler(catalogue(), choix, { gardes: true })[0].faits.garde, 'oui');
  assert.equal(controler(catalogue(), controles.retirerUneExceptionDeJeu(choix, exception)).length, 1);
});

const avecAlias = (chaines: Record<string, string>, saisie = false): CatalogueDeReference => {
  const c = catalogue();
  c.variables[0].nom = 'base/vide';
  for (const [cle, cible] of Object.entries(chaines)) c.variables.push({
    cle, nom: cle, collection: 'mode', type: 'COLOR', etat: 'presente',
    valeurs: Object.fromEntries(modes.map((mode, i) => [mode, saisie && i === 1 ? couleur(0) : { alias: cible }])),
  });
  return c;
};

test('deux alias transparents partagent la carte de leur origine', () => {
  const constats = controler(avecAlias({ 'fond/vide': 'bordure', 'bord/vide': 'bordure' }));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.cle, 'bordure');
  assert.equal(constats[0].faits.citee, 2);
});

test('une chaîne de deux alias compte chaque variable une fois', () => {
  const constats = controler(avecAlias({ b: 'bordure', c: 'b' }));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.citee, 2);
});

test('un mode saisi transparent conserve sa carte', () => {
  assert.equal(controler(avecAlias({ b: 'bordure' }, true)).length, 2);
});

test('garder une origine ne rétablit pas les cartes des alias', () => {
  const c = avecAlias({ b: 'bordure', c: 'b' });
  const choix = controles.ajouterUneExceptionDeJeu(controles.SANS_CHOIX_DE_JEUX, { transparente: 'Mode/base/vide' });
  assert.deepEqual(controler(c, choix), []);
  const [gardee] = controler(c, choix, { gardes: true });
  assert.equal(gardee.faits.garde, 'oui');
  assert.equal(gardee.faits.citee, 2);
});
