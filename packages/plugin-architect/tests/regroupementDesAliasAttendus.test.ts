/**
 * P58, lot 3.9 : les cartes `alias-attendu` d'une même règle et d'un même état de modes se regroupent en une carte qui liste leurs variables.
 * Sans correction, une carte liste les variables et son « Garder tel quel » range chaque constat. À corrections, une carte de modes a une ligne
 * par variable et par mode ; les corrections départagées par un dossier forment une carte décochée à part. Une question reste une carte par
 * variable. Collections, variables et couleurs inventées.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesAliasAttendus, type CatalogueDeReference, type Constat, type RegleDAlias, type VariableDuCatalogue } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { monterAFaire } from '../src/ui/structure/aFaire';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure, entreesDAliasAttendus, grouperLesAliasAttendus } from '../src/ui/structure/carte';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { GROUPES_DES_CARTES, lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { creerHoteDeCartes } from '../src/ui/virtualisation';
import { casesDeLignes } from './outils/casesDeLignes';
import { collection, modes, variable } from './outils/cataloguesDAlias';

poserLeDom();

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const VERT = { r: 0.2, g: 0.8, b: 0.4, a: 1 };
const ROSE = { r: 0.9, g: 0.3, b: 0.5, a: 1 };
const NOMS: Noms = { nom: () => null, cle: () => null };
const regle: RegleDAlias = { source: 'Mode', cible: 'Couleurs', type: 'COLOR' };

const dansLesDeuxModes = (cle: string, nom: string, couleur: typeof BLEU): VariableDuCatalogue => variable(cle, nom, 'Mode', { clair: { valeur: couleur }, sombre: { valeur: couleur } });
const catalogue = (variables: readonly VariableDuCatalogue[], cibles: readonly VariableDuCatalogue[] = [variable('b500', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }), variable('v500', 'vert/500', 'Couleurs', { m: { valeur: VERT } })]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Couleurs'), collection('Mode', modes)], variables: [...cibles, ...variables],
});

/** Les cartes d'alias comme l'écran les monte : celles de « À faire » et celles des corrections, rangées sous leurs intertitres. */
function monterLesAlias(constats: readonly Constat[]) {
  const corrections = constats.flatMap((constat) => constat.corrections ?? []);
  const demandes: string[] = [];
  const hotes = Object.fromEntries(GROUPES_DES_CARTES.map((groupe) => [groupe, document.createElement('div')])) as unknown as Parameters<typeof monterAFaire>[0];
  const aFaire = monterAFaire(hotes, document.createElement('div'), () => {}, {
    ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {}, garderUnEcart: (id) => demandes.push(id),
  }, () => false, undefined, () => true, true);
  const montees = monterLesCorrections({
    element: document.createElement('div'), auChangement() {}, aliasARegrouper: true,
    hotes: { manquantes: document.createElement('div'), crans: document.createElement('div'), modes: document.createElement('div'), scopes: document.createElement('div') },
  });
  aFaire.poser(lireLesConstats(constats, NOMS, true));
  montees.poser(lireLesCorrections(corrections, NOMS, constats, true));
  const hote = document.createElement('div');
  creerHoteDeCartes(hote).poser(grouperLesAliasAttendus(entreesDAliasAttendus(constats, [...aFaire.cartesDAlias(), ...montees.cartesDAlias()])), true);
  return { hote: comme(hote), demandes, corrections: montees, hotesDeLaPage: hotes };
}

const cartes = (hote: ElementDeTest): ElementDeTest[] => hote.querySelectorAll('.carte-constat');
const intertitres = (hote: ElementDeTest): string[] => hote.querySelectorAll('.intertitre-structure').map((intertitre) => intertitre.textContent);
const coches = (hote: ElementDeTest): boolean[] => casesDeLignes(hote).map((caseACocher) => caseACocher.checked);

test('trois constats sans correction de la même règle et des mêmes modes donnent une carte qui liste trois variables, et Garder tel quel envoie les trois identifiants', () => {
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), dansLesDeuxModes('b', 'fond/b', ROSE), dansLesDeuxModes('c', 'fond/c', ROSE)]), [regle]);
  assert.equal(constats.length, 3);
  assert.ok(constats.every((constat) => constat.corrections === undefined && constat.question === undefined));
  const { hote, demandes } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 1);
  const texte = cartes(hote)[0].textContent;
  for (const nom of ['Mode/fond/a', 'Mode/fond/b', 'Mode/fond/c']) assert.ok(texte.includes(nom), nom);
  assert.ok(texte.includes('Ces 3 couleurs ont une valeur saisie directement dans les modes clair et sombre.'), texte);
  assert.ok(texte.includes('Remplacez chaque valeur par un alias de Couleurs dans chacun de ces deux modes ou cliquez sur « Garder tel quel » si ces valeurs sont voulues'), texte);
  assert.deepEqual(intertitres(hote), ['Saisies dans clair et sombre (3 variables)']);
  const garder = cartes(hote)[0].querySelectorAll('button').filter((bouton) => bouton.textContent === 'Garder tel quel');
  assert.equal(garder.length, 1);
  garder[0].clic();
  assert.deepEqual(demandes, constats.map(({ id }) => id));
  const [lue] = lireLesConstats(constats, NOMS, true);
  const geste = carteDeConstatDeStructure(lue, { inactif: false, question: false, horsUcm: true }).actions!.find(({ id }) => id === ACTIONS_DE_STRUCTURE.garderUnEcart)!;
  assert.equal(geste.nomAccessible, 'Garder tel quel : 3 variables');
  assert.equal(geste.principale, true);
});

test('deux constats à corrections exactes donnent une carte cochée à quatre lignes ; décocher une ligne ne décoche pas les autres', () => {
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'lien/a', BLEU), dansLesDeuxModes('b', 'lien/b', VERT)]), [regle]);
  assert.equal(constats.length, 2);
  const { hote, corrections } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 1);
  assert.deepEqual(intertitres(hote), ['Saisies dans clair et sombre (2 variables)']);
  assert.ok(cartes(hote)[0].textContent.includes('Ces 2 couleurs ont une valeur saisie directement dans les modes clair et sombre.'));
  assert.deepEqual(coches(hote), [true, true, true, true]);
  assert.equal(corrections.idsCoches().length, 4);
  const lignes = cartes(hote)[0].querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres')).map((ligne) => ligne.querySelector('.carte-constat-qui')!.textContent);
  assert.equal(lignes.length, 4, 'deux variables dans deux modes');
  assert.deepEqual(lignes, ['Mode/lien/a, clair', 'Mode/lien/a, sombre', 'Mode/lien/b, clair', 'Mode/lien/b, sombre']);
  casesDeLignes(hote)[1].clic();
  assert.deepEqual(coches(hote), [true, false, true, true]);
  assert.equal(corrections.idsCoches().length, 3);
  assert.equal(cartes(hote).length, 1, 'la carte reste une seule carte');
  const entete = cartes(hote)[0].querySelectorAll('.carte-constat-titres input').filter((caseACocher) => caseACocher.type === 'checkbox');
  assert.equal(entete.length, 1, 'la case de la carte');
  entete[0].clic();
  assert.deepEqual(coches(hote), [true, true, true, true], 'la case de la carte coche toutes ses lignes');
});

test('une correction départagée par le dossier et une correction exacte, sous le même intertitre, donnent deux cartes : l’une décochée, l’autre cochée', () => {
  const cibles = [
    variable('b500', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }),
    variable('x500', 'p/x/500', 'Couleurs', { m: { valeur: ROSE } }), variable('y500', 'p/y/500', 'Couleurs', { m: { valeur: ROSE } }),
  ];
  const regleDeDossiers: RegleDAlias = { ...regle, modesDesDossiers: [{ dossier: 'p/x', mode: 'clair' }, { dossier: 'p/y', mode: 'sombre' }] };
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'lien/a', BLEU), dansLesDeuxModes('b', 'accent/b', ROSE)], cibles), [regleDeDossiers]);
  assert.deepEqual(constats.map((constat) => constat.faits.parDossierDeMode ?? 'non'), ['non', 'oui']);
  const { hote } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 2);
  assert.equal(intertitres(hote).length, 1);
  const parCarte = cartes(hote).map((carte) => coches(carte));
  assert.deepEqual(parCarte, [[true, true], [false, false]]);
});

test('deux questions donnent deux cartes, une par variable, sous un seul intertitre', () => {
  const cibles = [variable('x500', 'p/x/500', 'Couleurs', { m: { valeur: ROSE } }), variable('y500', 'p/y/500', 'Couleurs', { m: { valeur: ROSE } })];
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'accent/a', ROSE), dansLesDeuxModes('b', 'accent/b', ROSE)], cibles), [regle]);
  assert.ok(constats.every((constat) => constat.question !== undefined));
  const { hote } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 2);
  assert.deepEqual(intertitres(hote), ['Saisies dans clair et sombre (2 variables)']);
  assert.ok(cartes(hote).every((carte) => carte.querySelectorAll('button').every((bouton) => bouton.textContent !== 'Garder tel quel')));
});

test('deux ensembles de modes différents dans deux dossiers donnent deux cartes sous deux intertitres', () => {
  const seulementClair = variable('b', 'trait/b', 'Mode', { clair: { valeur: ROSE } });
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), seulementClair]), [regle]);
  const { hote } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 2);
  assert.deepEqual(intertitres(hote), ['Saisies dans clair (1 variable)', 'Saisies dans clair et sombre (1 variable)']);
});

test('les variables d’un dossier dont seuls les modes diffèrent donnent une carte, et son intertitre réunit leurs modes (P58, 9.5)', () => {
  const seulementClair = variable('b', 'fond/b', 'Mode', { clair: { valeur: ROSE } });
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), seulementClair]), [regle]);
  const { hote } = monterLesAlias(constats);
  assert.equal(cartes(hote).length, 1);
  assert.deepEqual(intertitres(hote), ['Saisies dans clair et sombre (2 variables)']);
  assert.match(cartes(hote)[0].textContent, /Ces 2 couleurs n’ont pas d’alias de .*dans certains de leurs modes\./);
});

test('un constat seul garde sa carte actuelle, avec ou sans correction', () => {
  const sans = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE)]), [regle]);
  assert.deepEqual(lireLesConstats(sans, NOMS, true), lireLesConstats(sans, NOMS));
  assert.equal(lireLesConstats(sans, NOMS, true)[0].variable?.nom, 'fond/a');
  const avec = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'lien/a', BLEU)]), [regle]);
  assert.deepEqual(lireLesCorrections(avec[0].corrections!, NOMS, avec, true), lireLesCorrections(avec[0].corrections!, NOMS, avec));
});

test('sans l’option de regroupement, une carte reste une carte par variable (les gardés tels quels ne se regroupent pas)', () => {
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), dansLesDeuxModes('b', 'fond/b', ROSE)]), [regle]);
  assert.equal(lireLesConstats(constats, NOMS).length, 2);
  assert.equal(lireLesConstats(constats, NOMS, true).length, 1);
});

test('deux règles différentes ne se regroupent pas, même avec les mêmes modes', () => {
  const regleSansType: RegleDAlias = { source: 'Mode', cible: 'Couleurs', type: null };
  const constats = controlerLesAliasAttendus(catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), dansLesDeuxModes('b', 'fond/b', ROSE)]), [regle, regleSansType]);
  assert.equal(constats.length, 4);
  assert.equal(lireLesConstats(constats, NOMS, true).length, 2, 'une carte par règle');
});

test('le nombre d’une catégorie est celui des cartes regroupées', () => {
  const lu = catalogue([dansLesDeuxModes('a', 'fond/a', ROSE), dansLesDeuxModes('b', 'fond/b', ROSE), dansLesDeuxModes('c', 'fond/c', BLEU), dansLesDeuxModes('d', 'fond/d', BLEU)]);
  const constats = controlerLesAliasAttendus(lu, [regle]);
  const categories = lireLesCategories({ nomenclature: null, constats, corrections: constats.flatMap((constat) => constat.corrections ?? []), noms: NOMS, partielle: false, horsUcm: true });
  assert.equal(constats.length, 4);
  assert.equal(categories.find(({ id }) => id === 'alias')!.nombre, 2, 'une carte sans correction pour deux variables, une carte de corrections pour deux autres');
});
