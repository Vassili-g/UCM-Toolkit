/**
 * Recette du Button (25 novembre), lot L4 : le constat C24 que le kit rend pour le calque peint d'une icône, dans chaque variant. Une carte
 * par icône (D6), dont Sélectionner vise les calques peints (D5) et dont Ignorer écarte tous les constats ; le lieu donne le chemin du calque
 * (D7) ; les phrases disent « fill » et « stroke ».
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { monterLePanneau, type PanneauDesConstats } from '../src/ui/analyse';
import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { carteDAFaire, cartesDAFaire, regrouperLesConstats, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { ignorerAvecJustification } from './outils/justifierUnIgnorer';
import { statutDe } from './outils/statutDeCarte';

const { alertCorrections } = require('../galerie/etats/corrections.cjs') as { alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const VARIANTS = alertCorrections.sujet.variants;
const [V1, V2, V3] = VARIANTS;

const contexte: ContexteDAFaire = { composant: 'Button', variants: VARIANTS, layers: new Map([['sizeWrapper', '.sizeWrapperButton']]) };

/** Le constat que le kit rend pour le remplissage de l'icône `icone`, dans le variant `variant`, avec le token propre à ce variant. */
function constatDIcone(icone: string, variant: { id: string }, rang: number, faits: Constat['faits'] = {}): Constat {
  const id = `C24:${icone}:${rang}`;
  return {
    id, code: 'C24', type: 'corriger', famille: 'liaisons', variants: [variant.id], layers: ['sizeWrapper'],
    faits: {
      token: `Button/Color/${rang}/foreground`, role: 'foreground', attendu: 'background', champ: 'fills',
      surcharge: `I${icone};3:429;1829:9613`, calque: 'Vector', chemin: `${icone} › Vector`, indice: 0, ...faits,
    },
    question: { id, candidats: [] },
  };
}

const gauche1 = constatDIcone('arrow-left-long', V1, 1);
const gauche2 = constatDIcone('arrow-left-long', V2, 2);
const droite1 = constatDIcone('arrow-right-long', V1, 3);

/** Le lieu en texte : ses morceaux, et le texte de chaque mention (« TileLink Default 2 variantes »). */
const textesDuLieu = (lieu: readonly unknown[]): string => lieu.map((morceau) => (typeof morceau === 'string' ? morceau : (morceau as { mention?: { segments: { texte: string }[] } }).mention?.segments.map(({ texte }) => texte).join(' ') ?? '')).join('');

test('deux constats C24 de deux variants pour la même icône forment une seule carte, une autre icône garde la sienne', () => {
  const groupes = regrouperLesConstats([gauche1, droite1, gauche2], contexte);
  assert.deepEqual(groupes.map((groupe) => groupe.map(({ id }) => id)), [[gauche1.id, gauche2.id], [droite1.id]]);
  const cartes = cartesDAFaire([gauche1, droite1, gauche2], contexte);
  assert.equal(cartes.length, 2);
  assert.deepEqual(cartes[0].groupe.map(({ id }) => id), [gauche1.id, gauche2.id]);
  assert.equal(cartes[0].constat, gauche1);
});

test('la carte d’un groupe compte les variants et ne nomme aucun token quand ils diffèrent', () => {
  const [carte] = cartesDAFaire([gauche1, gauche2], contexte);
  assert.match(textesDuLieu(carte.lieu), /2 variantes/);
  assert.doesNotMatch(carte.phrase, /Color\/\d/);
  assert.match(carte.phrase, /fill/);
  assert.equal(statutDe(carte), 'Créez le token background, puis liez-le');
});

test('un groupe dont tous les constats ont le même token garde la phrase d’un seul constat', () => {
  const memeToken = constatDIcone('arrow-left-long', V2, 1);
  const [carte] = cartesDAFaire([gauche1, memeToken], contexte);
  assert.equal(carte.phrase, 'Le fill est lié à un token foreground. Il faut un token background pour ce layer.');
  assert.match(textesDuLieu(carte.lieu), /2 variantes/);
});

test('le champ, le rôle attendu, le rôle lu et le chemin séparent les groupes ; un constat avec correction ou un modèle reste seul', () => {
  const contour = constatDIcone('arrow-left-long', V2, 2, { champ: 'strokes' });
  const autreRole = constatDIcone('arrow-left-long', V3, 3, { attendu: 'border' });
  const autreRoleLu = constatDIcone('arrow-left-long', V3, 4, { role: 'background' });
  const sansChemin = constatDIcone('arrow-left-long', V3, 5, { chemin: undefined as unknown as string });
  const avecCorrection: Constat = { ...constatDIcone('arrow-left-long', V3, 6), question: undefined, correction: { id: 'cor', sorte: 'liaison', cible: { layer: 'x', champ: 'fills' }, avant: null, apres: { nom: 'n' }, aRelire: { regle: 'r', avant: null } } as Constat['correction'] };
  const modele = constatDIcone('arrow-left-long', V3, 7, { modele: V1.nom });
  const tous = [gauche1, contour, autreRole, autreRoleLu, sansChemin, avecCorrection, modele];
  assert.equal(regrouperLesConstats(tous, contexte).length, tous.length);
});

test('un constat qui n’est ni C17 ni C24 ne se groupe pas, même identique', () => {
  const c20 = (id: string): Constat => ({ id, code: 'C20', type: 'corriger', famille: 'liaisons', variants: [V1.id], layers: ['sizeWrapper'], faits: { token: 't', couche: 'theme', admises: 'components' } });
  assert.equal(regrouperLesConstats([c20('a'), c20('b')], contexte).length, 2);
});

test('Sélectionner d’une carte vise les calques peints, un par constat du groupe, sans doublon', () => {
  const [carte] = cartesDAFaire([gauche1, gauche2, constatDIcone('arrow-left-long', V3, 9)], contexte);
  assert.deepEqual(carte.aSelectionner, ['Iarrow-left-long;3:429;1829:9613']);
  const autre = constatDIcone('arrow-left-long', V2, 8, { surcharge: 'I3:152;3:431;1829:9631', chemin: 'arrow-left-long › Vector' });
  assert.deepEqual(cartesDAFaire([gauche1, autre], contexte)[0].aSelectionner, ['Iarrow-left-long;3:429;1829:9613', 'I3:152;3:431;1829:9631']);
  const sansSurcharge: Constat = { ...gauche1, faits: { ...gauche1.faits, surcharge: undefined as unknown as string } };
  assert.deepEqual(carteDAFaire(sansSurcharge, contexte).aSelectionner, ['sizeWrapper']);
});

test('le lieu d’une surcharge donne le chemin du calque, sous la forme de chaîne comme sous celle de tableau, sinon le nom du calque', () => {
  assert.match(textesDuLieu(carteDAFaire(gauche1, contexte).lieu), /arrow-left-long › Vector$/);
  const enTableau: Constat = { ...gauche1, faits: { ...gauche1.faits, chemin: ['arrow-left-long', 'Vector'] as unknown as string } };
  assert.match(textesDuLieu(carteDAFaire(enTableau, contexte).lieu), /arrow-left-long › Vector$/);
  const sansChemin: Constat = { ...gauche1, faits: { ...gauche1.faits, chemin: undefined as unknown as string } };
  assert.match(textesDuLieu(carteDAFaire(sansChemin, contexte).lieu), /Vector$/);
});

test('les phrases de liaison disent fill et stroke', () => {
  assert.equal(carteDAFaire(gauche1, contexte).phrase, 'Le fill est lié à un token foreground. Il faut un token background pour ce layer.');
  const contour = constatDIcone('arrow-left-long', V2, 2, { champ: 'strokes', attendu: 'border' });
  assert.equal(carteDAFaire(contour, contexte).phrase, 'Le stroke est lié à un token foreground. Il faut un token border pour ce layer.');
  const sansToken: Constat = { id: 'C25:x', code: 'C25', type: 'corriger', famille: 'liaisons', variants: [V1.id], layers: ['sizeWrapper'], faits: { champ: 'fills', calque: 'container' } };
  assert.equal(carteDAFaire(sansToken, contexte).phrase, 'Le fill du layer container n’est lié à aucun token.');
});

interface Banc {
  racine: ElementDeTest;
  selections: Array<readonly string[]>;
  ignores: Constat[];
  nePlusIgnores: Constat[];
}

function monter(constats: readonly Constat[], ignoresRendus: readonly Constat[] = []): Banc {
  const selections: Banc['selections'] = [];
  const ignores: Constat[] = [];
  const nePlusIgnores: Constat[] = [];
  const analyse = {
    identite: { sujet: 'Button', generation: 1 }, statut: 'complete', constats, tous: [...constats, ...ignoresRendus], ignores: ignoresRendus.map(({ id }) => id), repondues: {}, variants: VARIANTS, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, selectionner: (layers: readonly string[]) => selections.push(layers),
    appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer: (constat: Constat, _justification: string) => ignores.push(constat), nePlusIgnorer: (constat: Constat) => nePlusIgnores.push(constat),
    ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau: PanneauDesConstats = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { racine: comme(panneau.element), selections, ignores, nePlusIgnores };
}

const cartes = (banc: Banc): ElementDeTest[] => banc.racine.querySelectorAll('.carte-constat').filter((carte) => !carte.classes.has('carte-constat-muette'));

test('le panneau montre une carte par icône, et Sélectionner envoie les calques peints, jamais le layer de l’instance', () => {
  const banc = monter([gauche1, droite1, gauche2]);
  assert.equal(cartes(banc).length, 2);
  comme(cartes(banc)[0].querySelector('.carte-constat-actions button')).clic();
  assert.deepEqual(banc.selections, [['Iarrow-left-long;3:429;1829:9613']]);
  comme(cartes(banc)[1].querySelector('.carte-constat-actions button')).clic();
  assert.deepEqual(banc.selections[1], ['Iarrow-right-long;3:429;1829:9613']);
  assert.ok(banc.selections.every((layers) => !layers.includes('sizeWrapper')));
});

test('Ignorer d’une carte de groupe ignore tous ses constats ; la carte d’un seul constat n’en ignore qu’un', () => {
  const banc = monter([gauche1, droite1, gauche2]);
  ignorerAvecJustification(cartes(banc)[0], comme(cartes(banc)[0].querySelector('.carte-constat-actions .btn-texte')));
  assert.deepEqual(banc.ignores.map(({ id }) => id), [gauche1.id, gauche2.id]);
});

test('une carte de groupe ignorée se rend d’un clic : Ne plus ignorer rend tous les constats du groupe', () => {
  const banc = monter([droite1], [gauche1, gauche2]);
  const muettes = banc.racine.querySelectorAll('.carte-constat-muette');
  assert.equal(muettes.length, 1);
  comme(muettes[0].querySelector('.btn-texte')).clic();
  assert.deepEqual(banc.nePlusIgnores.map(({ id }) => id), [gauche1.id, gauche2.id]);
});

// Case 3.1 de P39 : les C32 de même famille de tokens et de même motif forment une seule carte qui nomme chaque token.
const CONTEXTE_JAUGE: ContexteDAFaire = { composant: 'Jauge', variants: VARIANTS, layers: new Map() };
const c32 = (token: string, faits: Constat['faits'] = {}): Constat => ({ id: `C32:${token}`, code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token, motif: 'nom-illisible', ...faits } });
const taillesIllisibles = ['Jauge/Size/xx', 'Jauge/Size/yy', 'Jauge/Size/zz', 'Jauge/Size/ww'].map((nom) => c32(nom, { taille: 1 }));

test('quatre C32 nom-illisible de taille donnent une carte qui nomme les quatre tokens', () => {
  const cartes32 = cartesDAFaire(taillesIllisibles, CONTEXTE_JAUGE);
  assert.equal(cartes32.length, 1);
  assert.deepEqual(cartes32[0].groupe.map(({ id }) => id), taillesIllisibles.map(({ id }) => id));
  assert.equal(cartes32[0].phrase, 'Les noms des tokens `Size/xx`, `Size/yy`, `Size/zz` et `Size/ww` ne suivent pas les règles de nommage UCM.');
  assert.equal(statutDe(cartes32[0]), 'Renommez-les selon l’une de ces formes : `Jauge/Size/sm`, `Jauge/Size/radius` ou `Jauge/Size/Large/radius`');
});

test('un C32 de couleur forme sa propre carte, et un autre motif aussi', () => {
  const couleur = c32('Jauge/Color/xx', { couleur: 1 });
  const inutilise = c32('Jauge/Size/vv', { motif: 'inutilise' });
  const cartes32 = cartesDAFaire([...taillesIllisibles, couleur, inutilise], CONTEXTE_JAUGE);
  assert.deepEqual(cartes32.map((carte) => carte.groupe.length), [4, 1, 1]);
  assert.ok(cartes32[1].phrase.includes('Color/xx'));
});

test('avec un token ignoré, la carte nomme les trois autres', () => {
  const banc = monter(taillesIllisibles.slice(1), [taillesIllisibles[0]]);
  const [carte] = cartes(banc);
  const phrase = carte.textContent ?? '';
  assert.ok(!phrase.includes('Size/xx'));
  for (const nom of ['Size/yy', 'Size/zz', 'Size/ww']) assert.ok(phrase.includes(nom), nom);
});

test('Ignorer sur la carte regroupée, justifiée, enregistre quatre identifiants individuels', () => {
  const banc = monter(taillesIllisibles);
  assert.equal(cartes(banc).length, 1);
  const bouton = cartes(banc)[0].querySelector('.carte-constat-actions .btn-texte');
  comme(bouton).clic();
  // Tout Ignorer attend une justification écrite.
  assert.deepEqual(banc.ignores, []);
  const saisie = cartes(banc)[0].querySelector('textarea') as unknown as { value: string; dispatchEvent(evenement: Event): boolean };
  saisie.value = 'Noms hérités du fichier source.';
  saisie.dispatchEvent(new Event('input'));
  comme(cartes(banc)[0].querySelector('.carte-constat-actions .btn-texte')).clic();
  assert.deepEqual(banc.ignores.map(({ id }) => id), taillesIllisibles.map(({ id }) => id));
});

test('un C32 qui porte une correction ou une question reste seul', () => {
  const avecCorrection: Constat = { ...c32('Jauge/Size/cc'), correction: { id: 'cor', sorte: 'liaison', cible: { layer: 'x', champ: 'fills' }, avant: null, apres: { nom: 'n' }, aRelire: { regle: 'r', avant: null } } as Constat['correction'] };
  const avecQuestion: Constat = { ...c32('Jauge/Size/dd'), question: { id: 'q', candidats: [{ id: 'a' }] } as unknown as Constat['question'] };
  const groupes = regrouperLesConstats([taillesIllisibles[0], taillesIllisibles[1], avecCorrection, avecQuestion], CONTEXTE_JAUGE);
  assert.deepEqual(groupes.map((groupe) => groupe.length), [2, 1, 1]);
});

// Lot 3.1 de P40 : la racine d'un variant porte le nom du variant ; ses coins et ses variants ne font pas une carte chacun.
const VARIANTS_PASTILLE = Array.from({ length: 48 }, (_, rang) => ({ id: `v:${rang}`, nom: `Size=${rang}, State=Default` }));
const CONTEXTE_PASTILLE: ContexteDAFaire = { composant: 'Pastille', variants: VARIANTS_PASTILLE, layers: new Map([['racine', 'racine'], ['icone', 'icone'], ['fond', 'fond']]) };
const COINS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
const c80 = (variant: { id: string; nom: string }, champ: string, calque: string, token = 'Radius/md', layer = 'racine'): Constat => ({
  id: `C80:${variant.id}:${layer}:${champ}`, code: 'C80', type: 'corriger', famille: 'tailles', variants: [variant.id], layers: [layer],
  faits: { token, couche: 'layout', champ, calque },
});
const c86 = (variant: { id: string; nom: string }, calque: string): Constat => ({
  id: `C86:${variant.id}`, code: 'C86', type: 'corriger', famille: 'liaisons', variants: [variant.id], layers: ['racine'],
  faits: { ancienne: 'Old/Radius', library: 'Ancienne', calque },
});

test('192 C80 des quatre coins de la racine de 48 variants donnent une carte', () => {
  const constats = VARIANTS_PASTILLE.flatMap((variant) => COINS.map((champ) => c80(variant, champ, variant.nom)));
  assert.equal(constats.length, 192);
  const cartes80 = cartesDAFaire(constats, CONTEXTE_PASTILLE);
  assert.equal(cartes80.length, 1);
  assert.equal(cartes80[0].groupe.length, 192);
  assert.match(cartes80[0].phrase, /^Le radius de chaque coin de Pastille/);
  assert.doesNotMatch(cartes80[0].phrase, /topLeft|coin supérieur/i);
});

test('48 C86 de racine, même ancienne variable et même library, donnent une carte', () => {
  const constats = VARIANTS_PASTILLE.map((variant) => c86(variant, variant.nom));
  assert.equal(cartesDAFaire(constats, CONTEXTE_PASTILLE).length, 1);
});

test('un C80 sur deux calques non racines donne deux cartes', () => {
  const [v] = VARIANTS_PASTILLE;
  const constats = [c80(v, 'cornerRadius', 'icone', 'Radius/md', 'icone'), c80(v, 'cornerRadius', 'fond', 'Radius/md', 'fond')];
  assert.equal(cartesDAFaire(constats, CONTEXTE_PASTILLE).length, 2);
});

test('un C80 de rayon et un C80 d’épaisseur sur le même calque donnent deux cartes', () => {
  const [v] = VARIANTS_PASTILLE;
  const constats = [c80(v, 'cornerRadius', v.nom), c80(v, 'strokeTopWeight', v.nom)];
  assert.equal(cartesDAFaire(constats, CONTEXTE_PASTILLE).length, 2);
});

test('Ignorer sur une carte C80 groupée enregistre chaque identifiant du groupe', () => {
  const constats = VARIANTS.flatMap((variant) => COINS.map((champ) => c80(variant, champ, variant.nom)));
  const banc = monter(constats);
  assert.equal(cartes(banc).length, 1);
  ignorerAvecJustification(cartes(banc)[0], comme(cartes(banc)[0].querySelector('.carte-constat-actions .btn-texte')));
  assert.deepEqual(banc.ignores.map(({ id }) => id), constats.map(({ id }) => id));
});
