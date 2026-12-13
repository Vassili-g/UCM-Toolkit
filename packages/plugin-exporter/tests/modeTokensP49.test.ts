/** Le choix de variables et la feuille de revue de P49, hors du runtime Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { createCarteTokens } from '../src/ui/components/CarteTokens';
import { createBandeDesChangements, nombreDeChangements } from '../src/ui/components/BandeDesChangements';
import { TEXTES } from '../src/ui/textes';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import type { ChangementDeToken } from '../src/tokens/changements';
import { completerLeDomDeRevue } from './aides/interfaceMontee';
import { svgDuSigne } from '@ucm-kit/core/referentiel';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const releve: ReleveDesCollections = {
  collections: [{ id: 'c1', key: 'k1', nom: 'Nuancier', prefixe: 'nuancier', nombreDeVariables: 9,
    modes: [{ modeId: 'm1', name: 'Clair' }], modeParDefaut: 'm1', extensions: [], dossiers: [] }],
  libraries: [{ key: 'l1', nom: 'Base', nomDeLibrary: 'Fondation', nombreDeVariables: 3, modes: [] }], constats: [],
};
const modifiee = (rang: number): ChangementDeToken => ({ nature: 'modifiee', modifiee: true, mode: 'Sombre',
  avant: { p: `nuancier.c${rang}`, t: 'color', v: { Sombre: 'a' }, h: { Sombre: '#112233FF' } },
  apres: { p: `nuancier.c${rang}`, t: 'color', v: { Sombre: 'b' }, h: { Sombre: '#445566FF' } } });
const changements = (entrees: ChangementsDuContenu['entrees']): ChangementsDuContenu => ({
  source: 'base', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees,
});
function dom() {
  poserLeDom();
  completerLeDomDeRevue();
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { body: new ElementDeTest('BODY'), addEventListener() {}, removeEventListener() {} });
}
function carte() {
  dom();
  const ui = createCarteTokens();
  ui.recevoirCollections(releve);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(releve, null), nonLu: false, source: 'poste' });
  return ui;
}
function ouvrir(entrees = [modifiee(1)] as ChangementsDuContenu['entrees']) {
  dom();
  const ui = createBandeDesChangements({ onActualiser() {} });
  ui.mettre(changements(entrees), [{ prefixe: 'nuancier', nom: 'Nuancier' }]);
  comme(ui.element.querySelector('.bande-element')).clic();
  return { ui, voile: comme(document.body.querySelector('.feuille-voile-haut')) };
}
test('J3 la bande ouvre une feuille haute et ne déplie aucun contenu sur place', () => {
  const { ui, voile } = ouvrir();
  const bande = comme(ui.element.querySelector('.bande-element'));
  assert.equal(bande.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(bande.getAttribute('aria-expanded'), null);
  assert.ok(bande.querySelector('.chevron-svg.suivant'));
  assert.equal(ui.element.querySelector('.sommaire-elements'), null);
  assert.equal(comme(voile.querySelector('[role="dialog"]')).getAttribute('aria-modal'), 'true');
});
test('J3 les filtres gardent la tête et son rang, le filtre vide utilise le socle', () => {
  const { voile } = ouvrir();
  const tete = comme(voile.querySelector('.tete-changements'));
  const parent = tete.parent;
  const rang = parent!.children.indexOf(tete);
  comme(voile.querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Retirées'))).clic();
  assert.equal(tete.parent, parent);
  assert.equal(parent!.children.indexOf(tete), rang);
  assert.ok(voile.classes.has('feuille-voile-haut'));
  assert.ok(voile.querySelector('.vc-vide'));
  const css = readFileSync(join(__dirname, '../../plugin-socle/src/ui/socle.css'), 'utf8');
  assert.match(css, /\.feuille-voile-haut\s*\{[^}]*align-items: flex-start/);
  assert.match(css, /\.feuille-voile-haut \.feuille\s*\{[^}]*height: calc\(100vh - 2 \* var\(--espace-page\)\)/);
});
test('J3 chaque filtre compte les variables selon leur nature', () => {
  const entrees: ChangementsDuContenu['entrees'] = [modifiee(1), { nature: 'collection-exclue', prefixe: 'autre', nombre: 8 }];
  const { voile } = ouvrir(entrees);
  const filtres = ['tout', 'modifiee', 'renommee', 'nouvelle', 'retiree'] as const;
  assert.deepEqual(voile.querySelectorAll('.puce-element .nombre').map(p => Number(p.textContent)), filtres.map(f => nombreDeChangements(entrees, f)));
});
test('J3 le tableau montre le type, les valeurs colorées et le mode', () => {
  const { voile } = ouvrir();
  const ligne = comme(voile.querySelector('.ligne-changement'));
  assert.equal(comme(ligne.querySelector('.signe')).innerHTML, svgDuSigne('type-color', 12));
  assert.equal(comme(ligne.querySelector('.seg-ancien')).textContent, '#112233');
  assert.equal(comme(ligne.querySelector('.seg-nouveau')).textContent, '#445566');
  assert.equal(ligne.querySelectorAll('.puce-couleur').length, 2);
  assert.equal(comme(ligne.querySelector('.chg-mode')).textContent, 'Sombre');
});
test('J3 le signe suit le type primitif, y compris une famille de caractères', () => {
  const types = ['color', 'number', 'string', 'boolean', 'fontFamily'] as const;
  const { voile } = ouvrir(types.map((t, i) => ({ nature: 'nouvelle', apres: { p: 'nuancier.v' + i, t, v: { '': 'a' }, a: { '': 'valeur' } } })));
  assert.deepEqual(voile.querySelectorAll('.ligne-changement .signe').map(s => s.innerHTML),
    ['type-color', 'type-number', 'type-string', 'type-boolean', 'type-string'].map(s => svgDuSigne(s, 12)));
});
test('J3 une collection décochée montre le retrait groupé et aucune variable', () => {
  const { voile } = ouvrir([{ nature: 'collection-exclue', prefixe: 'nuancier', nombre: 9 }]);
  assert.equal(voile.querySelectorAll('.ligne-changement').length, 0);
  assert.equal(comme(voile.querySelector('.chg-retrait-collection')).textContent, TEXTES.tokensP49.retrait(9));
  assert.match(comme(voile.querySelector('.groupe-changements')).textContent, /Nuancier/);
});
test('J3 le compte de la carte suit les relevés sans remplacer la carte et se tait à zéro', () => {
  const ui = carte();
  const collection = comme(ui.element.querySelector('.carte'));
  assert.equal(collection.querySelector('.compte-changements'), null);
  ui.recevoirChangements(changements(Array.from({ length: 7 }, (_, i) => modifiee(i))));
  assert.equal(ui.element.querySelector('.carte'), collection);
  assert.equal(comme(collection.querySelector('.compte-changements .nombre')).textContent, '7');
  assert.ok(comme(collection.querySelector('.droite')).childNodes.at(-1) !== collection.querySelector('.compte-changements'));
  ui.recevoirChangements(changements([{ nature: 'collection-exclue', prefixe: 'nuancier', nombre: 9 }]));
  assert.equal(comme(collection.querySelector('.compte-changements')).textContent, `9 ${TEXTES.tokensP49.compte(9, true)}`);
  ui.recevoirChangements(changements([]));
  assert.equal(collection.querySelector('.compte-changements'), null);
});
test('J3 un bloquant nommé vit dans la collection, un point global reste en tête', () => {
  const ui = carte();
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Une valeur manque.', elements: ['Nuancier / rouge'], impact: 'La valeur manque dans le code.', action: 'Donnez une valeur à la variable.' },
    { severite: 'danger', famille: 'fichier', titre: 'Le fichier est illisible.', impact: 'Les tokens ne partent pas.', action: 'Actualisez.' }]);
  const collection = comme(ui.element.querySelector('.carte'));
  assert.equal(comme(collection.querySelector('.pastille-compte')).textContent, '1');
  assert.match(comme(collection.querySelector('.noms-corps')).textContent, /Une valeur manque/);
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, false);
  const alertes = comme(ui.element.querySelector('.tokens-alertes'));
  assert.doesNotMatch(alertes.textContent, /Une valeur manque/);
  assert.match(alertes.textContent, /Le fichier est illisible/);
});
test('J3 le rappel ouvre et marque la première carte bloquante', () => {
  const ui = carte();
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Une valeur manque.', elements: ['Nuancier / rouge'], impact: 'La valeur manque dans le code.', action: 'Donnez une valeur à la variable.' }]);
  const collection = comme(ui.element.querySelector('.carte'));
  comme(collection.querySelector('.tete-bouton')).clic();
  let defilee = false;
  Object.assign(collection, { scrollIntoView() { defilee = true; } });
  (ui as typeof ui & { montrerPremierBloquant(): void }).montrerPremierBloquant();
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, false);
  assert.ok(collection.classes.has('carte-ciblee'));
  assert.equal(defilee, true);
});
test('J3 Variables contient les collections et libraries, Styles attend une carte', () => {
  const ui = carte();
  const liste = comme(ui.element.querySelector('.tokens-collections'));
  assert.deepEqual(liste.querySelectorAll('.intertitre h2').map(t => t.textContent), ['Variables']);
  assert.deepEqual(liste.querySelectorAll('.signe').map(s => s.innerHTML), ['variable', 'library'].map(s => svgDuSigne(s, 12)));
  assert.equal(liste.children[0].querySelector('input'), null);
  const style = document.createElement('div');
  (ui as typeof ui & { recevoirCartesDeStyles(cartes: readonly HTMLElement[]): void }).recevoirCartesDeStyles([style]);
  assert.deepEqual(liste.querySelectorAll('.intertitre h2').map(t => t.textContent), ['Variables', 'Styles']);
  assert.equal(liste.childNodes.at(-1), style);
});
test('J3 le pied de feuille nomme le dépôt et la branche reçus, même après un filtre', () => {
  const { ui, voile } = ouvrir();
  ui.recevoirBase('atelier/interface', 'livraison');
  assert.match(comme(voile.querySelector('.feuille-pied')).textContent, /atelier\/interface, branche livraison/);
  comme(voile.querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Retirées'))).clic();
  assert.match(comme(voile.querySelector('.feuille-pied')).textContent, /atelier\/interface, branche livraison/);
});
test('J3 les cibles illisibles se lisent dans la collection, sans alerte en tête', () => {
  const ui = carte();
  ui.recevoirVue({ libraries: [], conflits: [], blocages: [{ genre: 'variable-de-library-illisible', cibleId: 'v0', bloquant: true,
    variables: [{ id: 'v1', nom: 'surface', collectionId: 'c1', collectionNom: 'Nuancier' }] }] });
  assert.ok(ui.libraryIllisible());
  assert.equal(ui.element.querySelectorAll('.tokens-alertes .carte-constat').length, 0);
  assert.equal(comme(ui.element.querySelector('.carte .pastille-compte')).textContent, '1');
  assert.match(comme(ui.element.querySelector('.carte .noms-corps')).textContent, /surface/);
});
