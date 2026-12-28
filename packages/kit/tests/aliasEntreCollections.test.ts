/**
 * P46, lot 5.7-C : les règles d'alias entre collections d'un fichier en structure libre. Les règles se proposent d'après les alias du
 * fichier ; sans règle cochée rien ne se juge ; une règle cochée donne un constat C63 `alias-attendu` par variable visée, avec la correction
 * exacte quand une seule variable de la collection cible a la même valeur. Noms et valeurs inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PROFONDEUR_D_ALIAS, compterLesVariablesSignalees, constatPorteUneProposition, lireLesCiblesDAlias, controlerLesGenresPhysiques, corrigerLaQuestionDAlias, corrigerVersUneVariable, lireLesReglesDAlias, reglesDAliasProposees, texteDesReglesDAlias,
  type CatalogueDeReference, type RegleDAlias, type VariableDuCatalogue,
} from '../src/controles/index.js';

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const clair = { id: 'clair', nom: 'clair' };
const sombre = { id: 'sombre', nom: 'sombre' };
const unMode = [{ id: 'm', nom: 'Valeur' }];
const collection = (cle: string, modes = unMode, plus: object = {}) => ({ cle, nom: cle, role: null, modes, etat: 'lue' as const, ...plus });
const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs'], type: VariableDuCatalogue['type'] = 'COLOR'): VariableDuCatalogue =>
  ({ cle, nom, collection: collectionCle, type, etat: 'presente', valeurs });
const libre = (collections: CatalogueDeReference['collections'], variables: VariableDuCatalogue[]): CatalogueDeReference =>
  ({ version: 1, library: null, architecture: 'libre', collections, variables });
const regle: RegleDAlias = { source: 'Mode', cible: 'Couleurs', type: 'COLOR' };

const couleurs = () => [
  variable('b500', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }),
  variable('g100', 'gris/100', 'Couleurs', { m: { valeur: GRIS } }),
];
const fichier = (...variables: VariableDuCatalogue[]) => libre([collection('Couleurs'), collection('Mode', [clair, sombre])], [...couleurs(), ...variables]);
const modeDeBase = () => [
  variable('visite', 'lien/visite', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
  variable('fond', 'fond', 'Mode', { clair: { alias: 'g100' }, sombre: { alias: 'g100' } }),
];
const alias = (c: CatalogueDeReference, regles: readonly RegleDAlias[]) => controlerLesGenresPhysiques(c, regles).filter(({ faits }) => faits.genre === 'alias-attendu');

test('T1 seuls les types portés par une cible sont jugés', () => {
  const c = libre([collection('Source'), collection('Cible')], [
    variable('n', 'n', 'Cible', { m: { valeur: 12 } }, 'FLOAT'),
    variable('x', 'x', 'Source', { m: { valeur: 'abc' } }, 'STRING'),
    variable('y', 'y', 'Source', { m: { valeur: true } }, 'BOOLEAN'),
    variable('z', 'z', 'Source', { m: { valeur: 13 } }, 'FLOAT'),
  ]);
  const r: RegleDAlias[] = [{ source: 'Source', cible: 'Cible', type: null }];
  assert.deepEqual(alias(c, r).map(({ faits }) => faits.cle), ['z']);
  c.variables.push(variable('t', 't', 'Cible', { m: { valeur: 'def' } }, 'STRING'));
  assert.deepEqual(alias(c, r).map(({ faits }) => faits.cle), ['x', 'z']);
});

test('T2 les alias transitifs atteignent la cible dans la limite commune', () => {
  const c = fichier(variable('a', 'a', 'Mode', { clair: { alias: 'b' } }), variable('b', 'b', 'Mode', { clair: { alias: 'b500' } }));
  assert.deepEqual(alias(c, [regle]), []);
  c.variables[3].valeurs = { clair: { valeur: BLEU } };
  assert.equal(alias(c, [regle]).find(({ faits }) => faits.cle === 'a')?.faits.modesAilleurs, 'clair');
  c.variables[3].valeurs = { clair: { alias: 'a' } };
  assert.equal(alias(c, [regle]).length, 2);
  for (const longueur of [PROFONDEUR_D_ALIAS, PROFONDEUR_D_ALIAS + 1]) {
    const chaine = Array.from({ length: longueur }, (_, i) => variable(`v${i}`, `v${i}`, 'Mode', { clair: { alias: i === longueur - 1 ? 'b500' : `v${i + 1}` } }));
    assert.equal(alias(fichier(...chaine), [regle]).some(({ faits }) => faits.cle === 'v0'), longueur > PROFONDEUR_D_ALIAS);
  }
});

test('un alias transitif à rebours des règles cochées ne suit pas la règle', () => {
  const c = (...plus: CatalogueDeReference['collections']) => libre([collection('Couleurs'), collection('Marque'), collection('Mode', [clair, sombre]), ...plus], [
    ...couleurs(),
    variable('direct', 'accent', 'Marque', { m: { alias: 'b500' } }),
    variable('interne', 'accent-bis', 'Marque', { m: { alias: 'direct' } }),
    variable('fond', 'fond', 'Mode', { clair: { alias: 'direct' }, sombre: { alias: 'direct' } }),
    variable('rebours', 'surface', 'Marque', { m: { alias: 'fond' } }),
  ]);
  const versCouleurs: RegleDAlias = { source: 'Marque', cible: 'Couleurs', type: 'COLOR' };
  const versMarque: RegleDAlias = { source: 'Mode', cible: 'Marque', type: 'COLOR' };
  const signales = (catalogue: CatalogueDeReference, regles: RegleDAlias[]) => alias(catalogue, regles).map(({ faits }) => [faits.cle, faits.collectionsCitees]);
  // Sans règle qui range Mode après Marque, le détour par Mode reste un alias transitif admis.
  assert.deepEqual(signales(c(), [versCouleurs]), []);
  assert.deepEqual(signales(c(), [versCouleurs, versMarque]), [['rebours', 'Mode']]);
  assert.equal(compterLesVariablesSignalees(c(), [versCouleurs, versMarque]), 1);
  // Une règle pour tous les types range aussi les couleurs.
  assert.deepEqual(signales(c(), [versCouleurs, { ...versMarque, type: null }]), [['rebours', 'Mode']]);
  // L'ordre passe par une collection intermédiaire : Bouton cite Mode, qui cite Marque.
  const parBouton = c(collection('Bouton'));
  parBouton.variables.push(variable('bouton', 'bouton', 'Bouton', { m: { alias: 'fond' } }), variable('loin', 'voile', 'Marque', { m: { alias: 'bouton' } }));
  assert.deepEqual(signales(parBouton, [versCouleurs, versMarque, { source: 'Bouton', cible: 'Mode', type: 'COLOR' }]), [['rebours', 'Mode'], ['loin', 'Bouton']]);
  // Deux collections qui se citent l'une l'autre par leurs règles n'ont pas d'ordre ; une cible cochée reste admise.
  assert.deepEqual(signales(c(), [versCouleurs, versMarque, { source: 'Marque', cible: 'Mode', type: 'COLOR' }]), []);
});

test('T3 une cible interne se compare dans le même mode', () => {
  const c = fichier(variable('x', 'x', 'Mode', { clair: { alias: 'b500' }, sombre: { valeur: GRIS } }), variable('y', 'y', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: GRIS } }));
  c.variables = c.variables.filter(({ cle }) => cle !== 'g100');
  c.collections.push(collection('Autre'));
  c.variables[2].valeurs = { clair: { alias: 'hors-cible' }, sombre: { valeur: GRIS } };
  c.variables.push(variable('hors-cible', 'hors-cible', 'Autre', { m: { valeur: BLEU } }));
  const r = [regle, { ...regle, cible: 'Mode' }];
  assert.equal(alias(c, r).find(({ faits }) => faits.cle === 'x')?.corrections?.[0].apres.cle, 'y');
  c.variables[2].valeurs = { clair: { valeur: GRIS }, sombre: { valeur: BLEU } };
  assert.equal(alias(c, r).find(({ faits }) => faits.cle === 'x')?.corrections, undefined);
});

test('T4 les propositions et les alias existants ne ferment aucune boucle', () => {
  const r: RegleDAlias[] = [{ source: 'Mode', cible: 'Mode', type: 'COLOR' }];
  const c = fichier(variable('p', 'p', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }), variable('q', 'q', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }));
  for (const constat of alias(c, r)) {
    assert.equal(constat.corrections, undefined);
    assert.equal(constat.question, undefined);
  }
  c.variables[3].valeurs = { clair: { alias: 'p' }, sombre: { alias: 'p' } };
  assert.equal(alias(c, r)[0].corrections, undefined);
  c.variables.push(variable('relais', 'relais', 'Mode', { clair: { alias: 'p' }, sombre: { alias: 'p' } }));
  c.variables[3].valeurs = { clair: { alias: 'relais' }, sombre: { alias: 'relais' } };
  assert.equal(alias(c, r)[0].question, undefined);
});

test('T5 un candidat dans un seul mode saisi ne donne aucune correction', () => {
  const [constat] = alias(fichier(variable('p', 'p', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: { r: 1, g: 0, b: 0, a: 1 } } })), [regle]);
  assert.equal(constat.corrections, undefined);
  assert.equal(constat.question, undefined);
});

const reglesDesEtages: RegleDAlias[] = ['Socle', 'Usage'].map(cible => ({ source: 'Usage', cible, type: 'COLOR' }));
const ENCRE = { r: 17 / 255, g: 34 / 255, b: 51 / 255, a: 1 };
const etages = (deux = false) => libre([collection('Socle'), collection('Usage')], [
  variable('fond', 'fond', 'Usage', { m: { valeur: ENCRE } }),
  variable('surface', 'surface', 'Usage', { m: { alias: 'a' } }),
  variable('a', 'a', 'Socle', { m: { valeur: ENCRE } }),
  ...(deux ? [variable('b', 'b', 'Socle', { m: { valeur: ENCRE } })] : []),
]);

test('T6 le seul candidat du bas devient la correction', () => {
  const constat = alias(etages(), reglesDesEtages).find(({ faits }) => faits.cle === 'fond')!;
  assert.deepEqual(constat.corrections?.map(({ apres }) => apres.cle), ['a']);
  assert.equal(constat.question, undefined);
  assert.equal(constat.faits.candidats, undefined);
});

test('T11 une candidate de la collection qui cite, saisie dans le mode, passe après celle qui respecte la règle', () => {
  const c = libre([collection('Socle'), collection('Usage'), collection('Reserve')], [
    variable('fond', 'fond', 'Usage', { m: { valeur: ENCRE } }),
    variable('brut', 'brut', 'Usage', { m: { valeur: ENCRE } }),
    variable('a', 'a', 'Socle', { m: { alias: 't' } }),
    variable('t', 't', 'Reserve', { m: { valeur: ENCRE } }),
  ]);
  const constats = alias(c, reglesDesEtages);
  for (const cle of ['fond', 'brut']) {
    const constat = constats.find(({ faits }) => faits.cle === cle)!;
    assert.deepEqual(constat.corrections?.map(({ apres }) => apres.cle), ['a'], cle);
    assert.equal(constat.question, undefined, cle);
  }
});

test('T7 la question ne garde que les deux candidats du bas', () => {
  const c = etages(true);
  c.variables[1].collection = 'Autre';
  c.collections.push(collection('Autre'));
  const constat = alias(c, reglesDesEtages).find(({ faits }) => faits.cle === 'fond')!;
  assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle), ['a', 'b']);
  assert.equal(constat.faits.candidats, 2);
  assert.equal(constat.corrections, undefined);
});

const reglesExternes: RegleDAlias[] = ['Etage', 'Reserve'].map(cible => ({ source: 'Entree', cible, type: 'COLOR' }));
const sansCandidatDuBas = () => libre([
  collection('Entree'), collection('Etage', [clair, sombre], { modeParDefaut: 'clair' }),
  collection('Reserve', [clair, sombre], { modeParDefaut: 'sombre' }),
], [
  variable('x', 'x', 'Entree', { m: { valeur: BLEU } }),
  variable('a', 'a', 'Etage', { clair: { alias: 't' }, sombre: { valeur: GRIS } }),
  variable('b', 'b', 'Etage', { clair: { alias: 't' }, sombre: { valeur: GRIS } }),
  variable('t', 't', 'Reserve', { clair: { valeur: BLEU }, sombre: { valeur: GRIS } }),
]);

test('T8 sans candidat du bas la question conserve les alias du mode comparé', () => {
  const [constat] = alias(sansCandidatDuBas(), reglesExternes);
  assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle), ['a', 'b']);
  assert.equal(constat.faits.candidats, 2);
  assert.equal(corrigerLaQuestionDAlias(sansCandidatDuBas(), constat, 'a').length, 1);
});

test('T9 chaque mode filtre ses candidats et conserve les alias sans candidat du bas', () => {
  const c = sansCandidatDuBas();
  c.collections[0] = collection('Entree', [clair, sombre]);
  c.variables[0].valeurs = { clair: { valeur: GRIS }, sombre: { valeur: BLEU } };
  c.variables[2].valeurs = { clair: { alias: 'p' }, sombre: { valeur: BLEU } };
  c.variables.push(variable('p', 'p', 'Reserve', { clair: { valeur: GRIS }, sombre: { valeur: GRIS } }));
  const [constat] = alias(c, reglesExternes);
  assert.equal(constat.faits.candidats, 2);
  assert.equal(constat.corrections, undefined);
  assert.equal(constat.question, undefined);
  c.variables.pop();
  c.variables[2].valeurs = { clair: { alias: 't' }, sombre: { valeur: GRIS } };
  c.variables[0].valeurs = { clair: { valeur: BLEU }, sombre: { valeur: BLEU } };
  assert.deepEqual(alias(c, reglesExternes)[0].question?.candidats.map(({ cle }) => cle), ['a', 'b']);
});

test('T10 le choix filtré corrige et un ancien choix retiré ne corrige rien', () => {
  const c = etages(true);
  c.variables[1].collection = 'Autre';
  c.collections.push(collection('Autre'));
  const constat = alias(c, reglesDesEtages).find(({ faits }) => faits.cle === 'fond')!;
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'b').map(({ apres }) => apres.cle), ['b']);
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'surface'), []);
  const ancienne = { ...constat, question: { ...constat.question!, candidats: [...constat.question!.candidats, { cle: 'surface', nom: 'Usage/surface' }] } };
  assert.deepEqual(corrigerLaQuestionDAlias(c, ancienne, 'surface'), []);
});

test('un alias hors des collections cibles reste un candidat du bas', () => {
  const c = etages();
  c.collections.push(collection('Autre'));
  c.variables[2].valeurs = { m: { alias: 'externe' } };
  c.variables.push(variable('externe', 'externe', 'Autre', { m: { valeur: ENCRE } }));
  assert.deepEqual(alias(c, reglesDesEtages).find(({ faits }) => faits.cle === 'fond')?.corrections?.map(({ apres }) => apres.cle), ['a']);
});

const marques = ['marque-a', 'marque-b', 'marque-c', 'marque-d'].map((nom) => ({ id: nom, nom }));
const deuxCibles = [regle, { ...regle, cible: 'Mode' }];
const mixte = () => libre([collection('Couleurs'), collection('Mode', marques)], [
  ...couleurs(),
  variable('base', 'base', 'Mode', Object.fromEntries(marques.map(({ id }) => [id, { alias: 'g100' }]))),
  variable('mixte', 'mixte', 'Mode', Object.fromEntries(marques.map(({ id }, rang) => [id, { alias: rang < 2 ? 'b500' : 'base' }]))),
]);

test('L8 les cibles cochées forment une règle, y compris la même collection', () => {
  assert.deepEqual(alias(mixte(), deuxCibles), []);
  const c = mixte();
  c.variables[3].valeurs = { ...c.variables[3].valeurs, 'marque-d': { valeur: BLEU } };
  const constats = alias(c, deuxCibles);
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.cibles, 'Couleurs, Mode');
  assert.equal(constats[0].faits.nombreDeCibles, 2);
  assert.deepEqual(lireLesCiblesDAlias(constats[0]), ['Couleurs', 'Mode']);
});

test('L8 une cible non cochée reste un écart', () => {
  const c = mixte();
  c.variables[2].valeurs = Object.fromEntries(marques.map(({ id }) => [id, { valeur: GRIS }]));
  assert.equal(alias(c, [regle]).find(({ faits }) => faits.variable === 'mixte')?.faits.modesAilleurs, 'marque-c, marque-d');
});

test('L8 la même collection se range et se propose', () => {
  assert.deepEqual(lireLesReglesDAlias([deuxCibles[1]]), [deuxCibles[1]]);
  assert.ok(reglesDAliasProposees(mixte()).some(({ source, cible }) => source === 'Mode' && cible === 'Mode'));
});

test('L8 les candidates viennent de toutes les cibles sans proposer la variable elle-même', () => {
  const c = mixte();
  c.variables = c.variables.filter(({ cle }) => cle !== 'mixte');
  c.variables.push(variable('saisie', 'saisie', 'Mode', Object.fromEntries(marques.map(({ id }) => [id, { valeur: BLEU }]))));
  c.variables.push(variable('autre', 'autre', 'Mode', Object.fromEntries(marques.map(({ id }) => [id, { alias: 'b500' }]))));
  const constat = alias(c, deuxCibles).find(({ faits }) => faits.variable === 'saisie')!;
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.corrections?.map(({ apres }) => apres.cle), ['b500', 'b500', 'b500', 'b500']);
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'autre'), []);
  c.variables.pop();
  assert.equal(alias(c, deuxCibles).find(({ faits }) => faits.variable === 'saisie')?.corrections?.length, 4);
});

test('L8 ajouter une cible garde l’identifiant du constat', () => {
  const c = mixte();
  c.variables[3].valeurs = { 'marque-d': { valeur: BLEU } };
  assert.equal(alias(c, [regle])[0].id, alias(c, deuxCibles)[0].id);
});

test('une règle se propose pour un couple de collections où une variable est un alias, avec son détail', () => {
  const propositions = reglesDAliasProposees(fichier(...modeDeBase()));
  assert.deepEqual(propositions, [{ ...regle, alias: 1, sur: 2 }]);
});

test('une règle sur des variables de plusieurs types ne porte pas sur les seules couleurs, et le tri va du mieux suivi au moins suivi', () => {
  const c = libre([collection('Couleurs'), collection('Mode', [clair, sombre]), collection('Btn')], [
    ...couleurs(),
    variable('fond', 'fond', 'Mode', { clair: { alias: 'g100' }, sombre: { alias: 'g100' } }),
    variable('rayon', 'rayon', 'Mode', { clair: { valeur: 4 }, sombre: { valeur: 4 } }, 'FLOAT'),
    variable('btn', 'fond', 'Btn', { m: { alias: 'fond' } }),
    variable('btn2', 'bord', 'Btn', { m: { valeur: GRIS } }),
    variable('btn3', 'ombre', 'Btn', { m: { alias: 'rayon' } }, 'FLOAT'),
  ]);
  const propositions = reglesDAliasProposees(c);
  assert.deepEqual(propositions.map(({ source, cible, type, alias: n, sur }) => [source, cible, type, n, sur]), [
    ['Mode', 'Couleurs', 'COLOR', 1, 1],
    ['Btn', 'Mode', null, 2, 3],
  ]);
});

test('une collection hors de la liste donnée ne propose aucune règle', () => {
  assert.deepEqual(reglesDAliasProposees(fichier(...modeDeBase()), new Set(['Mode'])), []);
});

test('sans règle cochée, aucun constat ; hors structure libre, aucune règle ne s’applique', () => {
  const c = fichier(...modeDeBase());
  assert.deepEqual(alias(c, []), []);
  const ucm: CatalogueDeReference = { ...c };
  delete ucm.architecture;
  assert.deepEqual(alias(ucm, [regle]), []);
});

test('une règle cochée donne une carte avec les deux modes et une correction vers la seule variable de même valeur dans chaque mode', () => {
  const constats = alias(fichier(...modeDeBase()), [regle]);
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.deepEqual([constat.code, constat.type, constat.faits.variable, constat.faits.modes, constat.faits.nombreDeModes, constat.faits.cibles, constat.faits.sorte], ['C63', 'corriger', 'lien/visite', 'clair, sombre', 2, 'Couleurs', 'couleur']);
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.corrections?.map(({ cible, avant, apres, sorte }) => [sorte, cible.variable, cible.mode, avant, apres.cle, apres.nom]), [
    ['alias-de-mode', 'visite', 'clair', null, 'b500', 'Couleurs/bleu/500'],
    ['alias-de-mode', 'visite', 'sombre', null, 'b500', 'Couleurs/bleu/500'],
  ]);
});

test('deux candidats de même valeur ne donnent aucune correction mais une question, une valeur sans candidat ni l\'une ni l\'autre', () => {
  const deux = alias(fichier(...modeDeBase(), variable('b501', 'bleu/501', 'Couleurs', { m: { valeur: BLEU } })), [regle]);
  assert.equal(deux.length, 1);
  assert.equal(deux[0].corrections, undefined);
  assert.equal(deux[0].faits.candidats, 2);
  assert.ok(deux[0].question);
  const aucun = alias(fichier(variable('rose', 'lien/rose', 'Mode', { clair: { valeur: { r: 1, g: 0, b: 0.5, a: 1 } }, sombre: { valeur: { r: 1, g: 0, b: 0.5, a: 1 } } })), [regle]);
  assert.equal(aucun.length, 1);
  assert.equal(aucun[0].corrections, undefined);
  assert.equal(aucun[0].faits.candidats, undefined);
  assert.equal(aucun[0].question, undefined);
});

test('un alias vers une troisième collection donne la carte, sans correction', () => {
  const c = libre([collection('Couleurs'), collection('Mode', [clair, sombre]), collection('Autre')], [
    ...couleurs(),
    variable('x', 'x', 'Autre', { m: { valeur: BLEU } }),
    variable('fond', 'fond', 'Mode', { clair: { alias: 'g100' }, sombre: { alias: 'g100' } }),
    variable('visite', 'lien/visite', 'Mode', { clair: { alias: 'x' }, sombre: { alias: 'b500' } }),
  ]);
  const constats = alias(c, [regle]);
  assert.equal(constats.length, 1);
  assert.deepEqual([constats[0].faits.modes, constats[0].faits.modesAilleurs, constats[0].faits.nombreAilleurs], ['', 'clair', 1]);
  assert.equal(constats[0].faits.collectionsCitees, 'Autre', 'la collection que la variable cite aujourd’hui');
  assert.equal(constats[0].corrections, undefined);
});

test('une règle sur les couleurs laisse les autres types, une règle sans type les juge', () => {
  const c = fichier(variable('mesure', 'mesure', 'Couleurs', { m: { valeur: 9 } }, 'FLOAT'), ...modeDeBase(), variable('rayon', 'rayon', 'Mode', { clair: { valeur: 4 }, sombre: { valeur: 4 } }, 'FLOAT'));
  assert.deepEqual(alias(c, [regle]).map(({ faits }) => faits.variable), ['lien/visite']);
  assert.deepEqual(alias(c, [{ ...regle, type: null }]).map(({ faits }) => faits.variable), ['lien/visite', 'rayon']);
});

test('une règle dont une collection n’est plus lue ne donne rien, ni quand la collection est inaccessible', () => {
  const c = fichier(...modeDeBase());
  assert.deepEqual(alias(c, [{ ...regle, cible: 'Disparue' }]), []);
  assert.deepEqual(alias({ ...c, collections: c.collections.map((collectionDuCatalogue) => collectionDuCatalogue.cle === 'Couleurs' ? { ...collectionDuCatalogue, etat: 'inaccessible' as const } : collectionDuCatalogue) }, [regle]), []);
});

test('une collection de library lue en partie ne donne pas de correction : une autre variable pourrait avoir la même valeur', () => {
  const c = libre([collection('Couleurs', unMode, { lectureEnPartie: true }), collection('Mode', [clair, sombre])], [...couleurs(), ...modeDeBase()]);
  const [constat] = alias(c, [regle]);
  assert.equal(constat.faits.variable, 'lien/visite');
  assert.equal(constat.corrections, undefined);
});

test('les règles rangées se relisent : une forme invalide est écartée, un doublon ne compte qu’une fois, le texte est trié', () => {
  const brut = [{ source: 'B', cible: 'A', type: null }, { source: 'B', cible: 'A', type: null }, { source: 'A', cible: 'A', type: null }, { source: 'A', cible: 'B', type: 'FLOAT' }, { source: 'A', cible: 'B', type: 'COLOR' }, 4];
  assert.deepEqual(lireLesReglesDAlias(brut), [{ source: 'A', cible: 'A', type: null }, { source: 'A', cible: 'B', type: 'COLOR' }, { source: 'B', cible: 'A', type: null }]);
  assert.equal(texteDesReglesDAlias([]), '');
  assert.equal(texteDesReglesDAlias([{ source: 'B', cible: 'A', type: null }, { source: 'A', cible: 'B', type: 'COLOR' }]), JSON.stringify([{ source: 'A', cible: 'B', type: 'COLOR' }, { source: 'B', cible: 'A', type: null }]));
  assert.deepEqual(lireLesReglesDAlias('pas un tableau'), []);
});

// ---------- La question à plusieurs candidates (P46, 5.17) ----------

const teintes = () => [
  variable('azur', 'azur/500', 'Teintes', { m: { valeur: BLEU } }),
  variable('bleu', 'bleu/500', 'Teintes', { m: { valeur: BLEU } }),
  variable('gris', 'gris/100', 'Teintes', { m: { valeur: GRIS } }),
];
const interface_ = (...variables: VariableDuCatalogue[]) => libre([collection('Teintes'), collection('Interface', [clair, sombre])], [...teintes(), ...variables]);
const accent = (valeurs: VariableDuCatalogue['valeurs'] = { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }) => variable('accent', 'fond/accent', 'Interface', valeurs);
const reglePourInterface: RegleDAlias = { source: 'Interface', cible: 'Teintes', type: 'COLOR' };

test('deux candidates de même valeur dans les deux modes saisis donnent une question à deux candidates, au chemin complet', () => {
  const [constat] = alias(interface_(accent()), [reglePourInterface]);
  assert.equal(constat.faits.genre, 'alias-attendu');
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.corrections, undefined);
  assert.deepEqual(constat.question, { id: constat.id, candidats: [{ cle: 'azur', nom: 'Teintes/azur/500', raison: 'meme-valeur', valeur: '#3366CC' }, { cle: 'bleu', nom: 'Teintes/bleu/500', raison: 'meme-valeur', valeur: '#3366CC' }] });
});

test('une candidate commune à un seul mode ne donne pas de question', () => {
  // Les cibles se lisent dans leur mode par défaut : en clair la valeur saisie est le bleu (azur, bleu), en sombre le gris (gris).
  const [constat] = alias(interface_(accent({ clair: { valeur: BLEU }, sombre: { valeur: GRIS } })), [reglePourInterface]);
  assert.equal(constat.question, undefined);
  assert.equal(constat.corrections, undefined);
  assert.equal(constat.faits.candidats, 2);
});

test('une seule candidate garde la correction exacte, sans question', () => {
  const [constat] = alias(interface_(accent({ clair: { valeur: GRIS }, sombre: { valeur: GRIS } })), [reglePourInterface]);
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.corrections?.map(({ sorte, cible, apres }) => [sorte, cible.mode, apres?.cle]), [['alias-de-mode', 'clair', 'gris'], ['alias-de-mode', 'sombre', 'gris']]);
});

test('une cible lue en partie ne donne pas de question', () => {
  const c = libre([collection('Teintes', unMode, { lectureEnPartie: true }), collection('Interface', [clair, sombre])], [...teintes(), accent()]);
  const [constat] = alias(c, [reglePourInterface]);
  assert.equal(constat.question, undefined);
  assert.equal(constat.corrections, undefined);
});

test('un mode qui cite un alias ailleurs ne donne pas de question', () => {
  const c = libre([collection('Teintes'), collection('Interface', [clair, sombre]), collection('Autre')], [
    ...teintes(), variable('x', 'x', 'Autre', { m: { valeur: GRIS } }), accent({ clair: { valeur: BLEU }, sombre: { alias: 'x' } }),
  ]);
  const [constat] = alias(c, [reglePourInterface]);
  assert.equal(constat.question, undefined);
});

test('répondre à la question rend une correction par mode saisi, de la forme de la correction à une candidate', () => {
  const c = interface_(accent());
  const [constat] = alias(c, [reglePourInterface]);
  const reponse = corrigerLaQuestionDAlias(c, constat, 'azur');
  assert.deepEqual(reponse.map(({ id, sorte, cible, apres }) => [id, sorte, cible.variable, cible.mode, apres?.cle, apres?.nom, apres?.collection]), [
    [`${constat.id}:clair`, 'alias-de-mode', 'accent', 'clair', 'azur', 'Teintes/azur/500', 'Teintes'],
    [`${constat.id}:sombre`, 'alias-de-mode', 'accent', 'sombre', 'azur', 'Teintes/azur/500', 'Teintes'],
  ]);
  const [exacte] = alias(interface_(accent({ clair: { valeur: GRIS }, sombre: { valeur: GRIS } })), [reglePourInterface]);
  assert.deepEqual(Object.keys(reponse[0]).sort(), Object.keys(exacte.corrections![0]).sort());
  assert.deepEqual(Object.keys(reponse[0].aRelire!).sort(), Object.keys(exacte.corrections![0].aRelire!).sort());
});

test('sans variable proposée, celle que le designer cherche corrige chaque mode en écart', () => {
  const VERT = { r: 0, g: 1, b: 0, a: 1 };
  const c = interface_(accent({ clair: { valeur: VERT }, sombre: { valeur: VERT } }));
  c.collections.push(collection('Autre'));
  c.variables.push(variable('ailleurs', 'ailleurs', 'Autre', { m: { valeur: VERT } }), { ...variable('mesure', 'mesure', 'Teintes', { m: { valeur: 4 } }), type: 'FLOAT' }, variable('boucle', 'boucle', 'Teintes', { m: { alias: 'accent' } }));
  const [constat] = alias(c, [reglePourInterface]);
  assert.equal(constatPorteUneProposition(constat), false);
  const avant = JSON.stringify(constat);
  assert.deepEqual(corrigerVersUneVariable(c, constat, 'azur').map(({ cible, apres }) => [cible.mode, apres.cle, apres.nom]), [['clair', 'azur', 'Teintes/azur/500'], ['sombre', 'azur', 'Teintes/azur/500']]);
  assert.equal(JSON.stringify(constat), avant, 'le constat envoyé ne change pas');
  // Une collection que la règle ne demande pas, un autre type, une boucle, une variable inconnue, elle-même.
  for (const refusee of ['ailleurs', 'mesure', 'boucle', 'inconnue', 'accent']) assert.deepEqual(corrigerVersUneVariable(c, constat, refusee), [], refusee);
  const [question] = alias(interface_(accent()), [reglePourInterface]);
  assert.deepEqual(corrigerVersUneVariable(interface_(accent()), question, 'azur'), [], 'une question se répond par ses variables');
});

test('un choix hors de la question, ou un autre constat, ne rend aucune correction', () => {
  const c = interface_(accent());
  const [constat] = alias(c, [reglePourInterface]);
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'gris'), []);
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'inconnue'), []);
  assert.deepEqual(corrigerLaQuestionDAlias(c, { ...constat, faits: { ...constat.faits, genre: 'autre' } }, 'azur'), []);
  assert.deepEqual(corrigerLaQuestionDAlias(c, { ...constat, question: undefined }, 'azur'), []);
});
