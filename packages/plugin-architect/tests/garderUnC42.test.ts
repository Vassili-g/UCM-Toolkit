/**
 * « Garder » sur C42 « L’instance « X » est absente des variants suivants » : l'absence peut être voulue, et le contrat décrit chaque variant
 * exactement. Le constat vient du moteur de l'exporteur (clé `moteur:C42:…`) : il est `gardable`, sa clé survit à une nouvelle analyse, la
 * liste d'Ignorer la reçoit avec la marque « gardé », le sceau le compte comme ignoré, et « Gardés tels quels » l'affiche.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { ESPACE_ARCHITECT, CLES_D_ARCHITECT } from '@ucm-kit/core/referentiel';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';

import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { ignorerUnConstat, lireLesIgnores, nePlusIgnorer, separerLesIgnores } from '../src/ecriture/ignores';
import { constatsQuiRetiennentLeSceau } from '../src/sandbox/sceau';
import { monterAFaire } from '../src/ui/ignores';
import { carteDeConstat, libelleDeGarde } from '../src/ui/ignores/carte';
import { cartesDAFaire } from '../src/ui/ignores/modele';
import { TEXTES } from '../src/ui/textes';
import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { atelierDEcriture } from './figmaDeTest';
import { moteurAvec, point } from './outils/moteurDeTest';

const T = TEXTES.aFaireDuComposant;

const ABSENTE = point('proprietes', 'L’instance « .Cellule » est absente des variants suivants :', {
  impact: 'La propriété « format » n’agit pas dans ces variants.',
  action: 'Si la propriété doit y agir, ajoutez cette instance à ces variants et exposez-la, puis réexportez.',
  elements: ['« Size=Small »'],
});
const NON_EXPOSEE = point('proprietes', 'L’instance « .Cellule » n’est pas exposée dans les variants suivants :', { elements: ['« Size=Small »'] });
const LIMITE_D_EXPORT = point('non-exportes', 'Layer « Border » : l’alignement du stroke est illisible.');

const absente = (): Constat => constatsDuMoteur(moteurAvec([ABSENTE], { 0: ['v1'] }), new Set(['v1']))[0];

test('un C42 « absente des variants » est gardable ; les autres C42 du moteur ne le sont pas', () => {
  const [constat] = constatsDuMoteur(moteurAvec([ABSENTE], { 0: ['v1'] }), new Set(['v1']));
  assert.equal(constat.code, 'C42');
  assert.equal(constat.gardable, true);
  assert.equal(constat.type, 'verifier');
  for (const autre of [NON_EXPOSEE, LIMITE_D_EXPORT]) {
    const [constatAutre] = constatsDuMoteur(moteurAvec([autre], { 0: ['v1'] }), new Set(['v1']));
    assert.equal(constatAutre.code, 'C42');
    assert.equal(constatAutre.gardable, undefined, autre.titre);
  }
});

test('la clé « moteur:C42: » ne change ni avec l’ordre des phrases ni avec un autre point du moteur', () => {
  const seul = absente();
  assert.match(seul.id, /^moteur:C42:[0-9a-z]+$/);
  const avecAutres = constatsDuMoteur(moteurAvec([LIMITE_D_EXPORT, ABSENTE, NON_EXPOSEE], { 0: ['l1'], 1: ['v1'], 2: ['v1'] }), new Set(['v1']));
  assert.equal(avecAutres.find((constat) => constat.gardable === true)?.id, seul.id);
  const inversee = constatsDuMoteur(moteurAvec([NON_EXPOSEE, ABSENTE], { 0: ['v1'], 1: ['v1'] }), new Set(['v1']));
  assert.equal(inversee.find((constat) => constat.gardable === true)?.id, seul.id);
});

test('Garder range la clé du C42 dans la liste d’Ignorer avec la marque, Ne plus garder la retire, et la clé relue retrouve le constat', () => {
  const constat = absente();
  const a = atelierDEcriture();
  assert.equal(ignorerUnConstat(a.api as never, constat, 'garde').ecrit, true);
  assert.deepEqual(lireLesIgnores(a.api as never), [constat.id]);
  assert.deepEqual(lireLesGardes(a.api as never), [constat.id]);
  assert.equal(JSON.parse(a.donnees.get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.justificationsDesIgnores}`) ?? '{}')[constat.id].garde, true);
  // Une nouvelle analyse rend le même constat : il reste écarté.
  const reanalyse = absente();
  assert.deepEqual(separerLesIgnores([reanalyse], lireLesIgnores(a.api as never)), { visibles: [], ignores: [constat.id] });
  assert.equal(nePlusIgnorer(a.api as never, constat.id).ecrit, true);
  assert.deepEqual(lireLesGardes(a.api as never), []);
});

test('le sceau compte un C42 gardé comme un C42 ignoré', () => {
  const constat = absente();
  assert.deepEqual(constatsQuiRetiennentLeSceau([constat], []).map(({ id }) => id), [constat.id]);
  assert.deepEqual(constatsQuiRetiennentLeSceau([constat], [constat.id]), []);
});

const contexte = { composant: 'Table', variants: [{ id: 'v1', nom: 'Size=Small' }], layers: new Map<string, string>() };

test('la carte du C42 porte Garder en bouton principal avec son libellé, et Ignorer sous « ⋯ »', () => {
  const constat = absente();
  assert.equal(libelleDeGarde(constat), T.garderCesVariantsSansLInstance);
  assert.equal(T.garderCesVariantsSansLInstance, 'Garder ces variants sans l’instance');
  const [carte] = cartesDAFaire([constat], contexte);
  const { actions } = carteDeConstat(carte, contexte, { selectionnes: [], inactif: false });
  assert.deepEqual((actions ?? []).map(({ id, principale, rare }) => [id, principale === true, rare === true]), [['garder', true, false], ['selectionner', false, false], ['ignorer', false, true]]);
  assert.equal(actions?.[0].libelle, T.garderCesVariantsSansLInstance);
  const [autre] = cartesDAFaire(constatsDuMoteur(moteurAvec([NON_EXPOSEE], { 0: ['v1'] }), new Set(['v1'])), contexte);
  assert.equal((carteDeConstat(autre, contexte, { selectionnes: [], inactif: false }).actions ?? []).some(({ id }) => id === 'garder'), false);
});

test('le C42 gardé quitte les ouverts et se range sous « Gardés tels quels » avec Ne plus garder', () => {
  poserLeDom();
  const constat = absente();
  const demandes: string[] = [];
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer: (c) => demandes.push(c.id), redessiner() {} });
  panneau.poser({ analyse: { identite: { sujet: 'Table', generation: 1 }, statut: 'complete', perimee: false, ecriture: null, gardes: [constat.id] } as never, contexte });
  const elements = panneau.ignores([constat]);
  const textes = elements.map((element) => element.textContent ?? '');
  assert.ok(textes.includes(T.gardes), 'la section « Gardés tels quels » existe');
  assert.equal(textes.includes(T.ignores), false, 'aucun ignoré');
  const gardee = comme(elements[textes.indexOf(T.gardes) + 1]);
  assert.equal(gardee.querySelector('.carte-constat-tete')?.textContent, 'Gardé tel quel');
  gardee.querySelectorAll('button').find((bouton) => bouton.textContent === T.nePlusGarder)!.clic();
  assert.deepEqual(demandes, [constat.id]);
});
