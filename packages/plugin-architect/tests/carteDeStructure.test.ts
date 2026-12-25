/**
 * P43, lot 4.4 : les cartes de la structure du thème passent par la carte commune. Les archétypes A11 (un constat à faire dans Figma,
 * Ignorer sous « ⋯ »), A12 (une question à choix visuel), A13 (une correction de scopes sur deux variables) et A16 (le choix d'une
 * palette) sont rendus sur des fixtures de structure, comme `CarteDeConstat` du kit puis comme DOM du socle. Une correction de mode et
 * l'Ignorer d'une palette ont leur carte. Appliquer et Choisir rejoués ne font écrire que les lignes cochées et la réponse choisie.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat as ConstatDeMessage, Correction as CorrectionDeMessage } from '../src/messages/commun';
import type { DemandeDeStructure } from '../src/messages/structure';
import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat, type Mention } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

/** Ce que le panneau lit du navigateur : le faux DOM n'a ni `CSS.escape`, ni image d'animation, ni observateur. */
const DU_NAVIGATEUR: Record<string, unknown> = {
  CSS: { escape: (texte: string) => texte }, requestAnimationFrame: () => {}, HTMLElement: comme(document.createElement('div')).constructor, MutationObserver: class { observe(): void {} },
};
for (const [nom, valeur] of Object.entries(DU_NAVIGATEUR)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { PortDeRegles } from '../src/ecriture/journal';
import { monterStructure } from '../src/ui/structure';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure, carteDeModes, carteDeScopes, carteDuRoleIgnore } from '../src/ui/structure/carte';
import { lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { TEXTES } from '../src/ui/textes';
import { casesDeLignes } from './outils/casesDeLignes';
import { atelierDEcriture } from './figmaDeTest';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };
const AUJOURD_HUI = { cochees: new Set<string>(), inactif: false };
const element = (): HTMLElement => document.createElement('div');
const texteDe = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join(' ');
const idsDActions = (carte: CarteDeConstat): string[] => (carte.actions ?? []).map(({ id }) => id);

/** Les propriétés communes à chaque carte de structure : valide, sans objet cité deux fois. */
function verifier(carte: CarteDeConstat): void {
  assert.deepEqual(erreursDeCarte(carte), [], carte.id);
  assert.deepEqual(objetsRepetes(carte).map(texteDe), [], `${carte.id} : un objet paraît une fois par carte`);
}

const constatDe = (id: string, faits: ConstatDeMessage['faits'], plus: Partial<ConstatDeMessage> = {}): ConstatDeMessage => ({ id, code: 'C82', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits, ...plus });
const lu = (constat: ConstatDeMessage) => lireLesConstats([constat], SANS_NOMS)[0];

// ---------- A11 : un constat à faire dans Figma, Ignorer sous « ⋯ » ----------

const A11 = constatDe('C82:variable-absente:theme|primary/surface/subtle', { genre: 'variable-absente', variable: 'surface/subtle', groupe: 'primary' });

test('A11, un rôle absent d’une palette : gravité en tête, la palette dans Où, Ignorer rangé sous « ⋯ »', () => {
  const carte = carteDeConstatDeStructure(lu(A11), { inactif: false, question: false });
  verifier(carte);
  assert.deepEqual(carte.tete, { gravite: 'corriger' });
  assert.equal(carte.ou.length > 0, true, 'le lieu est dans la ligne Où');
  assert.deepEqual(idsDActions(carte), [ACTIONS_DE_STRUCTURE.ignorerPourLaPalette, ACTIONS_DE_STRUCTURE.ignorerDansLeFichier]);
  assert.deepEqual((carte.actions ?? []).map(({ rare }) => rare), [true, true], 'les deux Ignorer sont des actions rares');
});

test('A11 rendue : « ⋯ » ouvre Ignorer pour cette palette et Ignorer dans tout le fichier, chacun envoie son geste', () => {
  const envoyes: string[] = [];
  const carte = carteDeConstatDeStructure(lu(A11), { inactif: false, question: false });
  const rendue = comme(creerCarteDeConstat(carte, { action: (id) => envoyes.push(id) }, TEXTES.carteDeConstat));
  const plus = comme(rendue.querySelector('.carte-constat-plus'));
  assert.equal(comme(rendue.querySelector('.carte-constat-menu')).hidden, true, 'le menu arrive fermé');
  plus.clic();
  const menu = rendue.querySelectorAll('.carte-constat-menu button');
  assert.deepEqual(menu.map(({ textContent }) => textContent), [TEXTES.ignorerPourLaPalette, TEXTES.ignorerDansLeFichier]);
  menu.forEach((bouton) => bouton.clic());
  assert.deepEqual(envoyes, [ACTIONS_DE_STRUCTURE.ignorerPourLaPalette, ACTIONS_DE_STRUCTURE.ignorerDansLeFichier]);
});

test('une carte grisée, celle d’une lecture périmée, grise aussi les deux Ignorer', () => {
  const carte = carteDeConstatDeStructure(lu(A11), { inactif: true, question: false });
  assert.deepEqual((carte.actions ?? []).map(({ inactive }) => inactive), [true, true]);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(rendue.querySelectorAll('.carte-constat-menu button').every((bouton) => bouton.disabled), true);
});

test('un rôle ignoré dans tout le fichier a sa carte muette, avec Ne plus ignorer pour seule action', () => {
  const carte = carteDuRoleIgnore('surface/subtle', { inactif: false });
  verifier(carte);
  assert.equal(carte.etat, 'ignoree');
  assert.deepEqual(idsDActions(carte), [ACTIONS_DE_STRUCTURE.nePlusIgnorer]);
  assert.equal(comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat)).classes.has('carte-constat-muette'), true);
});

// ---------- A12 : une question à choix visuel ----------

const blanc = { cle: 'utility|neutral/light/white', nom: 'utility/neutral/light/white' };
const noir = { cle: 'utility|neutral/light/black', nom: 'utility/neutral/light/black' };
const idA12 = 'C82:cran:theme|primary/solid/foreground:m-light';
const A12 = constatDe(idA12, { genre: 'cran', variable: 'primary/solid/foreground', mode: 'light', avant: 'black', attendu: 'white' }, { question: { id: idA12, candidats: [blanc, noir] } });

test('A12, le texte des boutons : gabarit question, deux réponses avec un bouton d’exemple aux couleurs du texte, aucune choisie, aucun Choisir', () => {
  const carte = carteDeConstatDeStructure(lu(A12), { inactif: false, question: true });
  verifier(carte);
  assert.deepEqual(carte.tete, { gabarit: 'question' });
  const { encart } = carte;
  assert.equal(encart?.forme, 'choix');
  if (encart?.forme !== 'choix') return;
  assert.equal(encart.propose, undefined, 'la réponse ne s’écrit pas d’ici : aucune n’est choisie');
  assert.deepEqual(encart.reponses.map(({ texte }) => aplatirLesMorceaux(texte)), ['Garder le texte noir sur les boutons', 'Passer au texte blanc']);
  assert.deepEqual(encart.reponses.map(({ apercu }) => apercu?.forme), ['exemple', 'exemple']);
  assert.deepEqual(encart.reponses.map(({ apercu }) => (apercu?.forme === 'exemple' ? apercu.encre : null)), ['#111111', '#ffffff']);
  assert.equal(idsDActions(carte).includes(ACTIONS_DE_STRUCTURE.choisir), false, 'le designer répond dans la fenêtre Variables de Figma');
});

test('A12 rendue : les réponses sont des boutons radio grisés, chacune avec son aperçu', () => {
  const carte = carteDeConstatDeStructure(lu(A12), { inactif: false, question: true });
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(rendue.querySelectorAll('.carte-constat-apercu-bouton').length, 2);
  assert.equal(rendue.querySelectorAll('.carte-constat-reponse input').length, 2);
});

// ---------- A13 : une correction de scopes sur deux variables ----------

const retrait = (cle: string, nom: string): { constat: ConstatDeMessage; correction: CorrectionDeMessage } => {
  const correction: CorrectionDeMessage = { id: `C82:scopes:${cle}`, sorte: 'scope', cible: { variable: cle }, avant: 'ALL_SCOPES', apres: { nom: '' }, aRelire: { regle: 'r', avant: 'ALL_SCOPES' } };
  return { correction, constat: constatDe(correction.id, { genre: 'scopes', variable: nom, scopes: 'ALL_SCOPES', viseePar: 'theme/primary/surface/default', autresVisees: 0 }, { code: 'C82', correction }) };
};
const DEUX = [retrait('brands|k1', 'primary/light/100'), retrait('brands|k2', 'primary/light/200')];
const lesScopes = (cochees: ReadonlySet<string> = new Set()) => {
  const lues = lireLesCorrections(DEUX.map(({ correction }) => correction), SANS_NOMS, DEUX.map(({ constat }) => constat));
  assert.equal(lues.scopes.length, 1, 'les deux variables sont dans une seule carte');
  return carteDeScopes(lues.scopes[0], { cochees, inactif: false });
};

test('A13, un retrait de scopes sur deux variables : Où la collection, « 2 variables » en méta, une ligne par variable avec « aucun scope »', () => {
  const carte = lesScopes();
  verifier(carte);
  assert.deepEqual(carte.tete, { gabarit: 'correction' });
  assert.equal(carte.meta, '2 variables');
  assert.deepEqual(carte.ou.map(({ sorte }) => sorte), ['collection']);
  const { encart } = carte;
  assert.equal(encart?.forme, 'valeurs');
  if (encart?.forme !== 'valeurs') return;
  assert.equal(encart.cases, true);
  assert.equal(encart.lignes.length, 2);
  assert.deepEqual(encart.lignes.map(({ id }) => id), DEUX.map(({ correction }) => correction.id));
  // « aucun scope » est le seul morceau gris de la colonne Après : le morceau discret du kit.
  assert.deepEqual(encart.lignes.map(({ apres }) => apres.filter((morceau) => 'discret' in morceau).map((morceau) => ('texte' in morceau ? morceau.texte : ''))), [[TEXTES.aucunScope], [TEXTES.aucunScope]]);
  assert.deepEqual(encart.lignes.map(({ cochee }) => cochee), [false, false], 'une ligne ne se coche pas d’elle-même');
});

test('A13 rendue : « aucun scope » prend la classe grise du socle, et la ligne cochée est celle que le pied connaît', () => {
  const carte = lesScopes(new Set([DEUX[1].correction.id]));
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.deepEqual(rendue.querySelectorAll('.carte-constat-discret').map(({ textContent }) => textContent), [TEXTES.aucunScope, TEXTES.aucunScope]);
  assert.deepEqual(casesDeLignes(rendue).map(({ checked }) => checked), [false, true]);
});

// ---------- Une correction de mode ----------

test('une correction de mode : la variable dans Où, le mode dans la phrase, la cible en rouge puis en vert dans l’encart', () => {
  const lues = lireLesCorrections([{
    id: 'C82:lien-gap', sorte: 'alias-de-mode', cible: { variable: 'components:Info/Size/gap', mode: 'Mode 1' }, avant: 'layout:Sizing/1', apres: { cle: 'layout:Sizing/5', nom: 'Sizing/5' },
    aRelire: { axes: { mode: 'Mode 1' }, regle: 'r', avant: 'layout:Sizing/1' },
  }], { nom: (cle) => ({ 'layout:Sizing/1': 'Layout/Sizing/1', 'layout:Sizing/5': 'Layout/Sizing/5' } as Readonly<Record<string, string>>)[cle] ?? null, cle: () => null }, []);
  const carte = carteDeModes(lues.modes[0], AUJOURD_HUI);
  verifier(carte);
  assert.deepEqual(carte.tete, { gabarit: 'correction' });
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), TEXTES.viserLaVariable('Mode 1'));
  assert.deepEqual(carte.ou.map(({ sorte }) => sorte), ['variable']);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(rendue.querySelectorAll('.mention-partie-retire').length, 1);
  assert.equal(rendue.querySelectorAll('.mention-partie-retenu').length, 1);
});

// ---------- A16 : le choix d'une palette ----------

const idA16 = 'C82:palette-a-choisir:brands:marque-1:secondary';
const PALETTES = ['ambre', 'cobalt', 'granite'];
const A16 = constatDe(idA16, { genre: 'palette-a-choisir', collection: 'brands', groupe: 'secondary', mode: 'marque-1' }, {
  question: { id: idA16, candidats: PALETTES.map((nom) => ({ cle: nom, nom })) },
});
const RAMPES: Readonly<Record<string, readonly string[]>> = { ambre: ['#fff3d6', '#ffb020', '#7a4b00'], cobalt: ['#dfe8ff', '#2f5fd0', '#122a63'], granite: ['#ececec', '#8a8a8a', '#2a2a2a'] };

test('A16, le choix d’une palette : gabarit question, une réponse par palette avec sa rampe, aucune choisie, Choisir grisé', () => {
  const carte = carteDeConstatDeStructure(lu(A16), { inactif: false, question: true, rampe: (palette) => RAMPES[palette] ?? null });
  verifier(carte);
  assert.deepEqual(carte.tete, { gabarit: 'question' });
  const { encart } = carte;
  assert.equal(encart?.forme, 'choix');
  if (encart?.forme !== 'choix') return;
  assert.equal(encart.propose, undefined, 'aucune palette n’est choisie d’avance');
  assert.equal(encart.reponses.length, PALETTES.length);
  assert.deepEqual(encart.reponses.map(({ apercu }) => (apercu?.forme === 'rampe' ? apercu.couleurs : null)), PALETTES.map((nom) => RAMPES[nom]));
  const choisir = carte.actions?.find(({ id }) => id === ACTIONS_DE_STRUCTURE.choisir);
  assert.equal(choisir?.principale, true);
  assert.equal(choisir?.inactive, true, 'Choisir reste grisé tant que le designer n’a pas choisi');
  assert.equal(carteDeConstatDeStructure(lu(A16), { inactif: false, question: true, choisie: 'r1', rampe: (palette) => RAMPES[palette] ?? null }).actions?.find(({ id }) => id === ACTIONS_DE_STRUCTURE.choisir)?.inactive, false);
});

test('A16 : une palette sans rampe lue garde sa réponse, sans aperçu', () => {
  const carte = carteDeConstatDeStructure(lu(A16), { inactif: false, question: true, rampe: () => null });
  verifier(carte);
  assert.equal(carte.encart?.forme === 'choix' && carte.encart.reponses.every(({ apercu }) => apercu === undefined), true);
});

// ---------- Le geste rejoué jusqu'à `src/ecriture` ----------

function monterLaStructure(constats: readonly ConstatDeMessage[], corrections: readonly CorrectionDeMessage[]) {
  const envoyes: DemandeDeStructure[] = [];
  const racine = element();
  const nomenclature = { questions: element(), renommages: element(), remises: element() };
  const tokens = monterLePanneauDesTokens({ racine, nomenclature, auChangement() {} });
  const coquille = { pied: element(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille;
  const structure = monterStructure(coquille, { envoyer: (message) => envoyes.push(message), noms: SANS_NOMS });
  const lecture = { type: 'structure' as const, constats: [...constats], corrections: [...corrections], ignores: { constats: [], roles: [] } };
  structure.demander();
  structure.recevoir({ ...lecture, demande: 1 });
  return { racine: comme(racine), tokens, structure, envoyes, pied: comme(tokens.pied) };
}

function monde() {
  const variable = (id: string, cle: string, nom: string) => ({ id, key: cle, name: nom, scopes: ['ALL_SCOPES'], valuesByMode: {}, collection: 'C:1' });
  const a = atelierDEcriture({ locales: [variable('V:1', 'brands|k1', 'primary/light/100'), variable('V:2', 'brands|k2', 'primary/light/200')] });
  const donnees = new Map<string, string>();
  const port: PortDeRegles = { cles: () => [...donnees.keys()], lire: (cle) => donnees.get(cle) ?? '', ecrire: (cle, texte) => { donnees.set(cle, texte); }, effacer: (cle) => { donnees.delete(cle); } };
  const choix = { api: a.api as unknown as ApiDeStructure, stockage: port, heure: () => 'h', lot: () => 'lot' };
  return { a, choix };
}

test('Appliquer sur la carte A13 n’écrit que la ligne cochée : les ids partent du pied, et src/ecriture ne touche que cette variable', async () => {
  const banc = monterLaStructure([], DEUX.map(({ correction }) => correction));
  const cases = casesDeLignes(banc.racine);
  assert.equal(cases.length, 2);
  cases.forEach((caseACocher) => { if (caseACocher.checked) caseACocher.clic(); });
  cases[1].clic();
  comme(banc.pied.querySelector('.btn-primary')).clic();
  const envoi = banc.envoyes.find((message) => message.type === 'appliquer-structure') as Extract<DemandeDeStructure, { type: 'appliquer-structure' }>;
  assert.deepEqual(envoi.ids, [DEUX[1].correction.id], 'seule la ligne cochée part');
  const { a, choix } = monde();
  const corrections = DEUX.map(({ correction }) => correction).filter(({ id }) => envoi.ids.includes(id));
  const rendu = await ecrireLaStructure(corrections, choix);
  assert.deepEqual(rendu.ecrites, [DEUX[1].correction.id]);
  assert.deepEqual(a.variable('V:2')!.scopes, []);
  assert.deepEqual(a.variable('V:1')!.scopes, ['ALL_SCOPES'], 'la variable de la ligne décochée garde ses scopes');
  assert.equal((await annulerLeDernierLotDeStructure(choix)).defaites, 1, 'une ligne écrite, une ligne défaite');
  assert.deepEqual(a.variable('V:2')!.scopes, ['ALL_SCOPES'], 'l’annulation remet les scopes');
});

test('Choisir sur A16 envoie la palette choisie, pas la première', () => {
  const question = A16;
  const banc = monterLaStructure([question], []);
  const radios = banc.racine.querySelectorAll('.carte-constat-reponse input');
  assert.equal(radios.length, PALETTES.length);
  radios[2].checked = true;
  radios[2].dispatchEvent(new Event('change'));
  const choisir = comme(banc.racine.querySelectorAll('button').find((bouton) => bouton.dataset.action === ACTIONS_DE_STRUCTURE.choisir));
  choisir.clic();
  assert.deepEqual(banc.envoyes.at(-1), { type: 'repondre-au-lien', demande: 2, constat: idA16, choix: 'granite' });
});

test('une réponse choisie survit à la lecture suivante, et Choisir reste ouvert', () => {
  const banc = monterLaStructure([A16], []);
  const radios = banc.racine.querySelectorAll('.carte-constat-reponse input');
  radios[1].checked = true;
  radios[1].dispatchEvent(new Event('change'));
  banc.structure.demander();
  banc.structure.recevoir({ type: 'structure', demande: 2, constats: [A16], corrections: [], ignores: { constats: [], roles: [] } });
  assert.deepEqual(banc.racine.querySelectorAll('.carte-constat-reponse input').map(({ checked }) => checked), [false, true, false]);
  assert.equal(comme(banc.racine.querySelectorAll('button').find((bouton) => bouton.dataset.action === ACTIONS_DE_STRUCTURE.choisir)).disabled, false);
});

test('une réponse choisie suit sa variable quand la liste change, et s’efface avec elle', () => {
  const candidats = A16.question!.candidats;
  const avec = (gardes: typeof candidats): ConstatDeMessage => ({ ...A16, question: { ...A16.question!, candidats: gardes } });
  const banc = monterLaStructure([A16], []);
  const reponses = () => banc.racine.querySelectorAll('.carte-constat-reponse input');
  const choisir = () => comme(banc.racine.querySelectorAll('button').find((bouton) => bouton.dataset.action === ACTIONS_DE_STRUCTURE.choisir));
  const recevoir = (demande: number, constat: ConstatDeMessage) => {
    banc.structure.demander();
    banc.structure.recevoir({ type: 'structure', demande, constats: [constat], corrections: [], ignores: { constats: [], roles: [] } });
  };
  reponses()[1].checked = true;
  reponses()[1].dispatchEvent(new Event('change'));
  recevoir(2, avec(candidats.slice(1)));
  assert.deepEqual(reponses().map(({ checked }) => checked), candidats.slice(1).map((_, rang) => rang === 0));
  choisir().clic();
  assert.equal((banc.envoyes.at(-1) as { choix?: string }).choix, candidats[1].cle, 'le rang 1 désigne maintenant une autre réponse : c’est la variable choisie qui part');
  recevoir(4, avec([candidats[0], ...candidats.slice(2)]));
  assert.ok(reponses().every(({ checked }) => !checked));
  assert.equal(choisir().disabled, true);
});
