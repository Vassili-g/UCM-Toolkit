/**
 * La carte de composant : un point par défaut, ouvert sur place, avec sa case quand ses objets en ont. Les champs neufs de la carte de
 * constat (titre, signe du lieu, objets, note) sont aussi vérifiés ici. Le DOM de test ne met rien en page : les largeurs se relisent
 * sur la galerie.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { mentionDeCollection, mentionDeToken, morceauMention, morceauTexte, type CarteDeComposant, type CarteDeConstat, type EncartDObjets } from '@ucm-kit/core/referentiel';
import { creerCarteDeComposant, type GestesDeComposant } from '../src/ui/CarteDeComposant';
import { creerCarteDeConstat, type GestesDeCarte } from '../src/ui/CarteDeConstat';
import { TEXTES_DE_CARTE_FR } from '../src/ui/textesDeCarte';
import { appuyer, comme, poserLeDom, textes, type ElementDeTest } from './aides/domDeTest';

poserLeDom();

const ligne = (id: string, cochee?: boolean): EncartDObjets['lignes'][number] => ({
  id, nom: [morceauMention(mentionDeToken(`banniere/${id}`))], nomAccessible: `banniere ${id}`, avant: { couleur: '#ffffff' }, apres: { texte: 'Teinte/100' }, cochee,
});

const objets = (extra: Partial<EncartDObjets> = {}): EncartDObjets => ({ forme: 'objets', cases: true, lignes: [ligne('fond'), ligne('texte', false), ligne('bordure')], ...extra });

const COMPOSANT: CarteDeComposant = {
  id: 'composant:banniere',
  genre: 'Composant dans Theme',
  nom: 'banniere',
  bascule: { id: 'voir', libelle: 'Voir', enfoncee: false },
  points: [
    {
      resume: '2 variables',
      carte: {
        id: 'question', tete: { gabarit: 'question' }, ou: [], titre: [morceauTexte('Le texte se lit mal.')], quoi: [morceauTexte('Le fond est clair.')],
        objets: { forme: 'objets', lignes: [{ id: 'exemple', nom: [morceauTexte('texte')], nomAccessible: 'texte', detail: 'Light', avant: { exemple: { encre: '#8ab4f8', fond: '#e8f0fe', contraste: '1,9:1' } } }] },
        note: 'La réponse vaut pour les deux modes.',
        actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }],
      },
    },
    { carte: { id: 'corriger', tete: { gravite: 'corriger' }, ou: [], titre: [morceauTexte('La bordure ne se voit pas.')], actions: [{ id: 'selectionner', libelle: 'Sélectionner' }] } },
    { carte: { id: 'cases', tete: { gabarit: 'correction' }, ou: [], titre: [morceauTexte('Des couleurs sont écrites à la main.')], objets: objets() } },
  ],
};

interface Journal { gestes: string[] }

function gestesQuiNotent(journal: Journal): GestesDeComposant {
  const duPoint = (id: string): GestesDeCarte => ({
    ligneCochee: (l, c) => journal.gestes.push(`${id} ligne ${l} ${c}`),
    toutesCochees: (c) => journal.gestes.push(`${id} toutes ${c}`),
    action: (a) => journal.gestes.push(`${id} action ${a}`),
  });
  return { duPoint, ouvert: (id, o) => journal.gestes.push(`${id} ouvert ${o}`), bascule: () => journal.gestes.push('bascule') };
}

function creer(ouverts: string[] = [], carte: CarteDeComposant = COMPOSANT): { racine: ElementDeTest; journal: Journal; points: ElementDeTest[] } {
  const journal: Journal = { gestes: [] };
  const racine = comme(creerCarteDeComposant(carte, new Set(ouverts), gestesQuiNotent(journal), TEXTES_DE_CARTE_FR));
  return { racine, journal, points: racine.querySelectorAll('.carte-composant-point') };
}

const boutonDe = (point: ElementDeTest): ElementDeTest => point.querySelector('.carte-composant-bouton')!;
const corpsDe = (point: ElementDeTest): ElementDeTest => point.querySelector('.carte-composant-corps')!;
const caseDe = (point: ElementDeTest): ElementDeTest => point.querySelector('.carte-composant-marque > input')!;
const casesDesLignes = (point: ElementDeTest): ElementDeTest[] => point.querySelectorAll('.carte-constat-objet-cochable input');

test('l’en-tête porte le signe violet du composant, le genre, le nom en h4 et la bascule', () => {
  const { racine, journal } = creer();
  const tete = racine.querySelector('.carte-composant-tete')!;
  assert.ok(tete.querySelector('.signe-24.signe-teinte-variants'));
  assert.equal(tete.querySelector('.carte-composant-genre')!.textContent, 'Composant dans Theme');
  assert.equal(tete.querySelector('h4')!.textContent, 'banniere');
  tete.querySelector('.carte-constat-bascule')!.clic();
  assert.deepEqual(journal.gestes, ['bascule']);
  assert.ok(!racine.classes.has('carte-constat-montree'));
  assert.ok(creer([], { ...COMPOSANT, bascule: { ...COMPOSANT.bascule!, enfoncee: true } }).racine.classes.has('carte-constat-montree'));
});

test('un point fermé garde son corps caché, s’ouvre par Entrée et par l’espace, et dit son état au plugin', () => {
  const { points, journal } = creer(['question']);
  assert.deepEqual(points.map((p) => boutonDe(p).getAttribute('aria-expanded')), ['true', 'false', 'false']);
  assert.deepEqual(points.map((p) => corpsDe(p).hidden), [false, true, true]);
  for (const point of points) assert.equal(boutonDe(point).getAttribute('aria-controls'), corpsDe(point).id);
  assert.equal(new Set(points.map((p) => corpsDe(p).id)).size, 3);
  assert.ok(boutonDe(points[0]!).querySelector('.chevron-svg'));
  boutonDe(points[1]!).focus();
  appuyer('Enter');
  assert.equal(corpsDe(points[1]!).hidden, false);
  assert.equal(boutonDe(points[1]!).getAttribute('aria-expanded'), 'true');
  assert.equal(corpsDe(points[0]!).hidden, false);
  appuyer(' ');
  assert.equal(corpsDe(points[1]!).hidden, true);
  assert.equal(boutonDe(points[1]!).getAttribute('aria-expanded'), 'false');
  assert.deepEqual(journal.gestes, ['corriger ouvert true', 'corriger ouvert false']);
});

test('le bouton d’un point porte son titre, son résumé et le mot de sa tête ; son corps ne redit ni le titre ni la tête', () => {
  const { points } = creer(['question']);
  assert.equal(boutonDe(points[0]!).querySelector('.carte-composant-resume')!.textContent, '2 variables');
  assert.equal(boutonDe(points[1]!).querySelector('.carte-composant-resume'), null);
  assert.deepEqual(points.map((p) => boutonDe(p).querySelector('.carte-composant-mot')!.textContent), ['Question', 'À corriger', 'Correction']);
  assert.deepEqual(points.map((p) => [...boutonDe(p).querySelector('.carte-composant-mot')!.classes].filter((c) => c.startsWith('ton-'))), [['ton-verifier'], ['ton-corriger'], []]);
  const corps = corpsDe(points[0]!);
  assert.equal(corps.querySelector('.carte-constat-titre'), null);
  assert.equal(corps.querySelector('.carte-constat-tete'), null);
  assert.equal(corps.querySelector('.carte-constat-ou'), null);
  assert.equal(corps.classes.has('a-ton'), false);
  assert.ok(corps.querySelector('.carte-constat-titree'));
});

test('le corps pose le quoi, les objets, la note puis les actions, et l’exemple porte ses couleurs et son contraste', () => {
  const corps = corpsDe(creer(['question']).points[0]!);
  assert.deepEqual(corps.children.map((e) => [...e.classes].find((c) => c.startsWith('carte-constat-'))), ['carte-constat-quoi', 'carte-constat-encart', 'carte-constat-note', 'carte-constat-actions']);
  assert.equal(corps.querySelector('.carte-constat-note')!.textContent, 'La réponse vaut pour les deux modes.');
  assert.equal(corps.querySelector('.carte-constat-objet-detail')!.textContent, 'Light');
  const exemple = corps.querySelector('.carte-constat-exemple')!;
  assert.equal(exemple.textContent, 'Texte');
  assert.equal(exemple.style.color, '#8ab4f8');
  assert.equal(exemple.style.background, '#e8f0fe');
  assert.equal(corps.querySelector('.carte-constat-valeur')!.textContent, 'Texte1,9:1');
  // Sans `apres`, pas de flèche.
  assert.equal(corps.querySelector('.carte-constat-fleche'), null);
});

test('un point à cases remplace son signe par une case, partielle quand les lignes diffèrent', () => {
  const { points, journal } = creer();
  assert.ok(points[0]!.querySelector('.carte-composant-marque .mention-signe'));
  assert.ok(points[1]!.querySelector('.carte-composant-marque .ico'));
  const point = points[2]!;
  const ensemble = caseDe(point);
  assert.equal(ensemble.getAttribute('aria-label'), 'Tout cocher');
  assert.equal(ensemble.getAttribute('aria-describedby'), point.querySelector('.carte-composant-titre')!.id);
  assert.equal(point.querySelector('.carte-constat-objets-ensemble'), null);
  assert.deepEqual([ensemble.checked, ensemble.indeterminate], [false, true]);
  const cases = casesDesLignes(point);
  assert.deepEqual(cases.map((c) => c.checked), [true, false, true]);
  assert.deepEqual(cases.map((c) => c.getAttribute('aria-label')), ['banniere fond', 'banniere texte', 'banniere bordure']);
  // Cocher une ligne suit sur la case du point, sans redessiner.
  cases[1]!.clic();
  assert.deepEqual([ensemble.checked, ensemble.indeterminate], [true, false]);
  // La case du point suit sur les lignes.
  ensemble.clic();
  assert.deepEqual(casesDesLignes(point), cases);
  assert.deepEqual(cases.map((c) => c.checked), [false, false, false]);
  assert.deepEqual(journal.gestes, ['cases ligne texte true', 'cases toutes false']);
  cases[0]!.clic();
  assert.deepEqual([ensemble.checked, ensemble.indeterminate], [false, true]);
});

test('des cases inactives grisent aussi la case du point', () => {
  const carte: CarteDeComposant = { ...COMPOSANT, points: [COMPOSANT.points[1]!, { carte: { ...COMPOSANT.points[2]!.carte, objets: objets({ casesInactives: true }) } }] };
  const point = creer([], carte).points[1]!;
  assert.equal(caseDe(point).disabled, true);
  assert.deepEqual(casesDesLignes(point).map((c) => c.disabled), [true, true, true]);
});

test('« Voir les N autres » découvre les lignes sur place, et la case du point coche aussi les lignes cachées', () => {
  const carte: CarteDeComposant = { ...COMPOSANT, points: [COMPOSANT.points[1]!, { carte: { ...COMPOSANT.points[2]!.carte, objets: objets({ visibles: 1, suite: 'Voir les 2 autres' }) } }] };
  const point = creer(['cases'], carte).points[1]!;
  const lignes = point.querySelectorAll('.carte-constat-objet');
  assert.deepEqual(lignes.map((l) => l.hidden), [false, true, true]);
  caseDe(point).clic();
  assert.deepEqual(casesDesLignes(point).map((c) => c.checked), [true, true, true]);
  const suite = point.querySelector('.carte-constat-objets-suite')!;
  assert.equal(suite.textContent, 'Voir les 2 autres');
  suite.clic();
  assert.deepEqual(lignes.map((l) => l.hidden), [false, false, false]);
  assert.equal(point.querySelector('.carte-constat-objets-suite'), null);
});

test('chaque action revient avec les gestes de son point', () => {
  const { points, journal } = creer(['question', 'corriger']);
  points[0]!.querySelector('.btn-secondary')!.clic();
  points[1]!.querySelector('.carte-constat-actions > .btn-texte')!.clic();
  assert.deepEqual(journal.gestes, ['question action appliquer', 'corriger action selectionner']);
});

test('une carte simple pose le titre, le signe du composant, les objets avant l’encart, puis la note', () => {
  const gestes: string[] = [];
  const carte: CarteDeConstat = {
    id: 'simple', tete: { gabarit: 'question' }, signeDuLieu: 'component', ou: [mentionDeCollection('Theme')],
    titre: [morceauTexte('Des couleurs sont écrites à la main.')],
    objets: objets(),
    encart: { forme: 'liste', lignes: [[morceauTexte('une ligne')]] },
    note: 'Les couleurs ne changent pas.',
    actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }],
  };
  const racine = comme(creerCarteDeConstat(carte, { toutesCochees: (c) => gestes.push(`toutes ${c}`), ligneCochee: (l, c) => gestes.push(`${l} ${c}`) }, TEXTES_DE_CARTE_FR));
  assert.equal(racine.querySelector('.carte-constat-titre')!.textContent, 'Des couleurs sont écrites à la main.');
  assert.ok(racine.querySelector('.carte-constat-ou')!.children[0]!.classes.has('carte-constat-signe-du-lieu'));
  assert.deepEqual(racine.querySelectorAll('.carte-constat-encart').map((e) => e.dataset.forme), ['objets', 'liste']);
  assert.deepEqual(racine.children.map((e) => [...e.classes].find((c) => c.startsWith('carte-constat-'))).slice(-2), ['carte-constat-note', 'carte-constat-actions']);
  const ensemble = racine.querySelector('.carte-constat-objets-ensemble input')!;
  assert.deepEqual(textes(racine.querySelectorAll('.carte-constat-objets-ensemble')), ['Tout cocher']);
  assert.equal(ensemble.indeterminate, true);
  ensemble.clic();
  assert.deepEqual(racine.querySelectorAll('.carte-constat-objet-cochable input').map((c) => c.checked), [true, true, true, true]);
  assert.deepEqual(gestes, ['toutes true']);
});
