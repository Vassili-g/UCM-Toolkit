/**
 * P43, lot 4.2 : les corrections et la correction par modèle passent par la carte commune. L'archétype A3 (une correction sur un layer)
 * et A4 (une correction par modèle, une ligne par variante) de la maquette sont rendus sur des composants inventés (`Pastille`, `Jauge`),
 * comme `CarteDeConstat` du kit puis comme DOM du socle, avec les états décochée, appliquée et annulée. La case est dans la ligne de
 * l'encart, Appliquer ouvre la rangée d'actions et dit le nombre de liaisons, et Appliquer rejoué jusqu'à `src/ecriture` n'écrit que les
 * lignes cochées.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat, type Mention } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { monterLesCorrections } from '../src/ui/corrections';
import { ACTIONS_DE_CORRECTION, carteDeCorrection, type OptionsDeCorrection } from '../src/ui/corrections/carte';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { TEXTES } from '../src/ui/textes';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const IDENTITE = { sujet: 'Jauge', generation: 1 };
const OPTIONS: OptionsDeCorrection = { cochees: new Set(), selectionnes: [], inactif: false };
const texteDe = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join(' ');
const marquesDe = (mention: Mention): string[] => mention.segments.flatMap((segment) => (segment.parties ?? []).flatMap((partie) => (partie.marque === undefined ? [] : [`${partie.marque}:${partie.texte}`])));
const idsDActions = (carte: CarteDeConstat): string[] => (carte.actions ?? []).map(({ id }) => id);

/** Les propriétés communes à chaque carte de corrections : valide, sans objet cité deux fois. */
function verifier(carte: CarteDeConstat): void {
  assert.deepEqual(erreursDeCarte(carte), [], carte.id);
  assert.deepEqual(objetsRepetes(carte).map(texteDe), [], `${carte.id} : un objet paraît une fois par carte`);
}

// ---------- A3 : une correction sur un layer ----------

const PASTILLE = [{ id: 'info', nom: 'Severity=info' }, { id: 'error', nom: 'Severity=error' }];
const CONTEXTE_PASTILLE: ContexteDeCartes = { composant: 'Pastille', variants: PASTILLE, layers: new Map([['pastille:icon', 'icon']]), library: null, constats: [] };
const liaisonDeLIcone: Correction = {
  id: 'cor:icon', sorte: 'liaison', cible: { layer: 'pastille:icon', champ: 'fills' }, avant: 'Pastille/color/info/background',
  apres: { cle: 'k:icon', nom: 'Pastille/color/info/icon' }, aRelire: { regle: 'Une icône se lie à un token icon.', avant: 'Pastille/color/info/background' },
};
const A3: Constat = { id: 'C24:icon', code: 'C24', type: 'corriger', famille: 'liaisons', variants: ['info'], layers: ['pastille:icon'], faits: { calque: 'icon', champ: 'fills' }, correction: liaisonDeLIcone };

const carteA3 = () => cartesDeCorrections([A3], { ...CONTEXTE_PASTILLE, constats: [A3] })[0];

test('A3, correction sur un layer : gabarit Correction, ligne Où variante puis layer, encart aujourd’hui et après avec la case sur la ligne', () => {
  const { carte, idsDeLigne } = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, OPTIONS);
  verifier(carte);
  assert.deepEqual(carte.tete, { gabarit: 'correction' });
  assert.deepEqual(carte.ou.map(({ sorte }) => sorte), ['variante', 'layer']);
  assert.deepEqual(carte.actions?.filter(({ rare }) => rare !== true).map(({ id, principale }) => [id, principale === true]), [[ACTIONS_DE_CORRECTION.appliquer, true], [ACTIONS_DE_CORRECTION.selectionner, false]]);
  const { encart } = carte;
  assert.equal(encart?.forme, 'valeurs');
  if (encart?.forme !== 'valeurs') return;
  assert.equal(encart.cases, true, 'la case est sur la ligne de l’encart');
  assert.equal(encart.titreAvant, TEXTES.legendeAujourdhui);
  assert.equal(encart.titreApres, TEXTES.legendeApres);
  assert.equal(encart.lignes.length, 1);
  assert.equal(encart.lignes[0].cochee, false, 'une correction de couleur visible arrive décochée');
  assert.deepEqual([...idsDeLigne], [['cor:icon', ['cor:icon']]]);
  const [avant] = encart.lignes[0].avant, [apres] = encart.lignes[0].apres;
  assert.ok('mention' in avant && 'mention' in apres);
  if (!('mention' in avant) || !('mention' in apres)) return;
  assert.deepEqual(marquesDe(avant.mention), ['retire:background']);
  assert.deepEqual(marquesDe(apres.mention), ['retenu:icon']);
});

test('A3 rendue : la tête sans case, puis le quoi, l’encart avec sa case, la rangée d’actions en dernier', () => {
  const { carte } = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, OPTIONS);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.deepEqual(rendue.children.map((enfant) => enfant.className), ['carte-constat-contexte', 'carte-constat-quoi', 'carte-constat-encart carte-constat-valeurs', 'carte-constat-actions']);
  assert.equal(comme(rendue.querySelector('.carte-constat-tete')).querySelectorAll('input').length, 0, 'la case a quitté la tête');
  const cases = rendue.querySelectorAll('.carte-constat-case input');
  assert.equal(cases.length, 1);
  assert.equal(cases[0].checked, false);
  assert.deepEqual(rendue.querySelectorAll('.carte-constat-actions button').slice(0, 2).map((bouton) => bouton.textContent), ['Appliquer', 'Sélectionner']);
  assert.equal(comme(rendue.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'Correction');
});

test('A3 décochée puis cochée : Appliquer est inactif sans ligne cochée, actif avec', () => {
  const decochee = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, OPTIONS).carte;
  assert.equal(decochee.actions?.[0].inactive, true);
  const cochee = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, { ...OPTIONS, cochees: new Set(['cor:icon']) }).carte;
  assert.equal(cochee.actions?.[0].inactive, false);
  assert.equal(cochee.encart?.forme === 'valeurs' && cochee.encart.lignes[0].cochee, undefined, 'cochée : la ligne n’a pas de `cochee` fausse');
  const inactive = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, { ...OPTIONS, cochees: new Set(['cor:icon']), inactif: true }).carte;
  assert.equal(inactive.actions?.[0].inactive, true, 'une analyse périmée grise Appliquer');
  assert.equal(inactive.encart?.forme === 'valeurs' && inactive.encart.casesInactives, true, 'et les cases');
  const rendue = comme(creerCarteDeConstat(inactive, {}, TEXTES.carteDeConstat));
  assert.ok(rendue.querySelectorAll('.carte-constat-case input').every((caseACocher) => caseACocher.disabled));
});

test('la carte garde la propriété et la règle que la ligne de faits montrait, sans objet répété, et Ne plus proposer sous « ⋯ »', () => {
  const carte = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, OPTIONS).carte;
  verifier(carte);
  const dite = aplatirLesMorceaux(carte.consequence ?? []);
  assert.match(dite, /Propriété : /);
  assert.match(dite, /Propriété : Fill\. Règle : /);
  assert.deepEqual(carte.ou.map(({ sorte }) => sorte), ['variante', 'layer'], 'le layer reste dans la ligne Où, la propriété ne dit que le champ');
  assert.match(dite, /Règle : Une icône se lie à un token icon\./);
  assert.deepEqual(carte.actions?.filter(({ rare }) => rare === true).map(({ id }) => id), [ACTIONS_DE_CORRECTION.nePlusProposer]);
});

test('état appliquée : tête « Appliquée » au ton tenu, encart Avant et Maintenant, plus de case ni d’Appliquer', () => {
  const { carte } = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, { ...OPTIONS, etat: 'appliquee' });
  verifier(carte);
  assert.equal(carte.etat, 'appliquee');
  assert.equal(carte.encart?.forme === 'valeurs' && carte.encart.cases, undefined);
  assert.equal(carte.encart?.forme === 'valeurs' && carte.encart.titreAvant, 'Avant');
  assert.equal(carte.encart?.forme === 'valeurs' && carte.encart.titreApres, 'Maintenant');
  assert.deepEqual(idsDActions(carte), [ACTIONS_DE_CORRECTION.selectionner]);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(rendue.querySelectorAll('input').length, 0);
  assert.equal(comme(rendue.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'Appliquée');
  assert.ok(rendue.classes.has('ton-tenu'));
});

test('état annulée : « Appliquer de nouveau » à la place d’Appliquer, la ligne décochée', () => {
  const { carte } = carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, { ...OPTIONS, etat: 'annulee' });
  verifier(carte);
  assert.equal(carte.etat, 'annulee');
  assert.equal(carte.actions?.[0].libelle, 'Appliquer de nouveau');
  assert.equal(carte.encart?.forme === 'valeurs' && carte.encart.cases, true);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(comme(rendue.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'Annulée dans Figma');
  assert.equal(rendue.querySelectorAll('.carte-constat-case input').length, 1);
});

// ---------- A4 : une correction par modèle ----------

const JAUGE = [{ id: 'small', nom: 'Size=Small' }, { id: 'medium', nom: 'Size=Medium' }, { id: 'large', nom: 'Size=Large' }, { id: 'extra', nom: 'Size=Extra Large' }];
const TAILLES = [['medium', 'md'], ['large', 'lg'], ['extra', 'xl']] as const;
const CIBLES: Record<string, VariableDEcriture> = {
  medium: { id: 'V:md', key: 'k-md', name: 'layout/size/md' }, large: { id: 'V:lg', key: 'k-lg', name: 'layout/size/lg' }, extra: { id: 'V:xl', key: 'k-xl', name: 'layout/size/xl' },
};
const liaisonDeTaille = (variant: string, taille: string): Correction => ({
  id: `cor:${variant}`, sorte: 'liaison', cible: { layer: `${variant}:cadre`, champ: 'height' }, avant: null,
  apres: { cle: CIBLES[variant].key, nom: CIBLES[variant].name, collection: 'Layout', valeur: 40 }, aRelire: { regle: `La taille ${taille} se lie à son token.`, avant: null },
});
const A4 = TAILLES.map(([variant, taille]): Constat => ({
  id: `C24:${variant}`, code: 'C24', type: 'corriger', famille: 'liaisons', variants: [variant], layers: [`${variant}:cadre`],
  faits: { modele: 'small', calque: 'Cadre', champ: 'height' }, correction: liaisonDeTaille(variant, taille),
}));
const CONTEXTE_JAUGE: ContexteDeCartes = { composant: 'Jauge', variants: JAUGE, layers: new Map(), library: null, constats: A4 };
const carteA4 = () => cartesDeCorrections(A4, CONTEXTE_JAUGE)[0];

test('A4, correction par modèle : gabarit Correction par modèle, nombre de liaisons à droite, colonne Variante, une case par ligne', () => {
  const carte = carteA4();
  assert.equal(carte.origine, 'modele');
  const { carte: donnees, idsDeLigne } = carteDeCorrection(carte, CONTEXTE_JAUGE, { ...OPTIONS, cochees: new Set(['cor:medium', 'cor:large']) });
  verifier(donnees);
  assert.deepEqual(donnees.tete, { gabarit: 'modele' });
  assert.match(donnees.meta ?? '', /^3 liaisons/);
  assert.equal(donnees.consequence, undefined, 'le nombre de liaisons est dans la tête, pas deux fois');
  const { encart } = donnees;
  assert.equal(encart?.forme, 'valeurs');
  if (encart?.forme !== 'valeurs') return;
  assert.equal(encart.titreQui, 'Variante');
  assert.deepEqual(encart.lignes.map((ligne) => ligne.qui?.map((morceau) => ('mention' in morceau ? texteDe(morceau.mention) : '')).join('')), ['Jauge Medium', 'Jauge Large', 'Jauge Extra Large']);
  assert.deepEqual(encart.lignes.map((ligne) => ligne.cochee !== false), [true, true, false]);
  assert.deepEqual([...idsDeLigne.keys()], ['cor:medium', 'cor:large', 'cor:extra']);
  const apres = encart.lignes[0].apres[0];
  assert.ok('mention' in apres && apres.mention.sorte === 'variable', 'le token porte sa collection');
  assert.equal(donnees.actions?.[0].libelle, 'Appliquer 2 liaisons', 'Appliquer dit le nombre de liaisons cochées');
});

test('A4 rendue : la case d’en-tête est partielle, une case par ligne, Appliquer 2 liaisons puis Sélectionner', () => {
  const { carte } = carteDeCorrection(carteA4(), CONTEXTE_JAUGE, { ...OPTIONS, cochees: new Set(['cor:medium', 'cor:large']) });
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.equal(comme(rendue.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'Correction par modèle');
  const entete = comme(rendue.querySelector('.carte-constat-titres input'));
  assert.equal(entete.indeterminate, true);
  const lignes = rendue.querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres'));
  assert.deepEqual(lignes.map((ligne) => comme(ligne.querySelector('input')).checked), [true, true, false]);
  assert.deepEqual(rendue.querySelectorAll('.carte-constat-actions button').slice(0, 2).map((bouton) => bouton.textContent), ['Appliquer 2 liaisons', 'Sélectionner']);
});

test('Appliquer ne dit le nombre de liaisons que pour plusieurs lignes : une ligne garde « Appliquer », rien de coché aussi', () => {
  assert.equal(carteDeCorrection(carteA4(), CONTEXTE_JAUGE, OPTIONS).carte.actions?.[0].libelle, 'Appliquer');
  assert.equal(carteDeCorrection(carteA3(), CONTEXTE_PASTILLE, { ...OPTIONS, cochees: new Set(['cor:icon']) }).carte.actions?.[0].libelle, 'Appliquer');
});

// ---------- Les gestes jusqu'à l'écriture ----------

interface Banc {
  hote: ElementDeTest;
  envois: Array<{ ids: readonly string[]; liaisons: number }>;
}

/** Monte les corrections de A4 dans un hôte, comme le panneau : une case redessine la carte, qui se retrouve dans l'hôte. */
function monter(): Banc {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: A4, lecture: null, variants: JAUGE, sansTokens: false });
  const cartes = cartesDeCorrections(A4, CONTEXTE_JAUGE);
  const envois: Banc['envois'] = [];
  const corrections = monterLesCorrections({ appliquer: (ids, liaisons) => envois.push({ ids, liaisons }), selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse: etat.analyse!, contexte: CONTEXTE_JAUGE, cartes });
  corrections.commencer();
  const hote = comme(document.createElement('div'));
  hote.append(...(corrections.cartes(cartes) as never[]));
  return { hote, envois };
}

const carte = (banc: Banc): ElementDeTest => comme(banc.hote.children[0]);
const casesDeLignes = (banc: Banc): ElementDeTest[] => carte(banc).querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres')).map((ligne) => comme(ligne.querySelector('input')));
const appliquer = (banc: Banc): ElementDeTest => comme(carte(banc).querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent.startsWith('Appliquer')));

test('une carte arrive décochée ; la case d’une ligne coche sa correction, et le bouton dit le nombre de liaisons', () => {
  const banc = monter();
  assert.ok(casesDeLignes(banc).every((caseACocher) => !caseACocher.checked));
  assert.equal(appliquer(banc).disabled, true);
  casesDeLignes(banc)[0].clic();
  assert.equal(appliquer(banc).disabled, false);
  assert.equal(appliquer(banc).textContent, 'Appliquer 1 liaison');
  casesDeLignes(banc)[2].clic();
  assert.equal(appliquer(banc).textContent, 'Appliquer 2 liaisons');
  assert.deepEqual(casesDeLignes(banc).map((caseACocher) => caseACocher.checked), [true, false, true]);
});

test('la case d’en-tête coche et décoche toutes les lignes de la carte', () => {
  const banc = monter();
  comme(carte(banc).querySelector('.carte-constat-titres input')).clic();
  assert.ok(casesDeLignes(banc).every((caseACocher) => caseACocher.checked));
  assert.equal(appliquer(banc).textContent, 'Appliquer 3 liaisons');
  comme(carte(banc).querySelector('.carte-constat-titres input')).clic();
  assert.ok(casesDeLignes(banc).every((caseACocher) => !caseACocher.checked));
  assert.equal(appliquer(banc).disabled, true);
});

test('le clavier garde son focus sur la même case quand la carte se redessine', () => {
  const banc = monter();
  const avant = casesDeLignes(banc)[1];
  avant.focus();
  avant.clic();
  const apres = casesDeLignes(banc)[1];
  assert.notEqual(apres, avant, 'la carte est redessinée');
  assert.equal((globalThis as unknown as { document: { activeElement: ElementDeTest } }).document.activeElement, apres);
});

test('Appliquer rejoué jusqu’à src/ecriture : seules les lignes cochées lient leur layer, un seul point d’annulation', async () => {
  const banc = monter();
  casesDeLignes(banc)[0].clic();
  casesDeLignes(banc)[2].clic();
  appliquer(banc).clic();
  assert.deepEqual(banc.envois, [{ ids: ['cor:medium', 'cor:extra'], liaisons: 2 }]);

  const a = atelierDEcriture({ importables: Object.values(CIBLES) });
  const calques = new Map(TAILLES.map(([variant]) => [variant, a.layer(`${variant}:cadre`, 'FRAME', { height: 40 })]));
  const envoyees = A4.flatMap((constat) => (constat.correction !== undefined && banc.envois[0].ids.includes(constat.correction.id) ? [constat.correction] : []));
  const rendu = await ecrireLeLot(envoyees, {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu.ecrites.sort(), ['cor:extra', 'cor:medium']);
  assert.deepEqual(calques.get('medium')?.boundVariables, { height: { type: 'VARIABLE_ALIAS', id: 'V:md' } });
  assert.deepEqual(calques.get('extra')?.boundVariables, { height: { type: 'VARIABLE_ALIAS', id: 'V:xl' } });
  assert.deepEqual(calques.get('large')?.boundVariables ?? {}, {}, 'la ligne décochée n’est pas écrite');
  assert.equal(a.journal.filter((entree) => entree === 'commitUndo').length, 1);
});

test('Appliquer d’une analyse périmée ne part pas : la case et le bouton sont grisés', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: A4, lecture: null, variants: JAUGE, sansTokens: false });
  const cartes = cartesDeCorrections(A4, CONTEXTE_JAUGE);
  const envois: string[][] = [];
  const corrections = monterLesCorrections({ appliquer: (ids) => envois.push([...ids]), selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse: { ...etat.analyse!, perimee: true, cause: 'document' }, contexte: CONTEXTE_JAUGE, cartes });
  corrections.commencer();
  const rendue = comme(corrections.cartes(cartes)[0]);
  assert.ok(rendue.querySelectorAll('.carte-constat-case input').every((caseACocher) => caseACocher.disabled));
  assert.equal(comme(rendue.querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent.startsWith('Appliquer'))).disabled, true);
  assert.deepEqual(envois, []);
});

// ---------- Une carte de plus de genres : aucun objet cité deux fois ----------

test('chaque genre de carte de corrections est une carte valide, sans objet cité deux fois', () => {
  const contexte: ContexteDeCartes = { ...CONTEXTE_PASTILLE, constats: [] };
  const renommage: Constat = {
    id: 'C89:icon', code: 'C89', type: 'corriger', famille: 'export', variants: ['info', 'error'], layers: ['pastille:icon'], faits: { calque: 'Frame 12' },
    correction: { id: 'cor:nom', sorte: 'nom-de-calque', cible: { layer: 'pastille:icon', layers: ['pastille:icon', 'pastille:icon-2'] }, avant: 'Frame 12', apres: { nom: 'badge' }, aRelire: { regle: 'r', avant: 'Frame 12' } },
  };
  const taille: Constat = {
    id: 'C29:gap', code: 'C29', type: 'corriger', famille: 'tailles', variants: ['info'], layers: ['pastille:icon'], faits: { calque: 'icon', champ: 'itemSpacing', valeur: 8 },
    correction: { id: 'cor:gap', sorte: 'liaison', cible: { layer: 'pastille:icon', champ: 'itemSpacing' }, avant: null, apres: { cle: 'k', nom: 'Pastille/size/gap', collection: 'components', valeur: 8 }, aRelire: { regle: 'r', avant: null, valeur: 8 } },
  };
  const lier: Constat = {
    id: 'C15:icon', code: 'C15', type: 'corriger', famille: 'liaisons', variants: ['info'], layers: ['pastille:icon'], faits: { calque: 'icon', champ: 'fills' },
    correction: { id: 'cor:lier', sorte: 'liaison', cible: { layer: 'pastille:icon', champ: 'fills' }, avant: null, apres: { cle: 'k', nom: 'Pastille/color/info/icon' }, aRelire: { regle: 'r', avant: null } },
  };
  const cartes = cartesDeCorrections([A3, renommage, taille, lier], { ...contexte, constats: [A3, renommage, taille, lier] });
  assert.ok(cartes.length >= 4);
  for (const source of cartes) {
    const { carte: donnees } = carteDeCorrection(source, contexte, { ...OPTIONS, cochees: new Set(source.lignes.map(({ id }) => id)) });
    verifier(donnees);
    assert.ok(donnees.quoi !== undefined && donnees.quoi.length > 0, `${source.cle} : une phrase`);
    assert.ok(donnees.encart?.forme === 'valeurs', `${source.cle} : un encart de valeurs`);
  }
  const nom = cartes.find((candidate) => candidate.cle.startsWith('calque:'));
  assert.ok(nom);
  const { carte: renommee } = carteDeCorrection(nom, contexte, OPTIONS);
  assert.equal(renommee.quoi?.map((morceau) => ('texte' in morceau ? morceau.texte : '')).join(''), 'Le layer sera renommé', 'les deux noms sont dans l’encart, pas dans la phrase');
});

// ---------- Une valeur en dur dit sa valeur ; un layer vu une fois ne dit pas « ×1 » ----------

const VARIANTES_DE_TAILLE = [{ id: 'small', nom: 'Size=Small' }, { id: 'large', nom: 'Size=Large' }];
const liaisonDePadding = (variant: string, valeur?: number): Constat => ({
  id: `C30:${variant}`, code: 'C30', type: 'corriger', famille: 'tailles', variants: [variant], layers: [`${variant}:cadre`],
  faits: { calque: 'cadre' },
  correction: {
    id: `cor:${variant}`, sorte: 'liaison', cible: { layer: `${variant}:cadre`, champ: 'paddingLeft' }, avant: null,
    apres: { cle: 'k:padding', nom: 'Jauge/sizes/padding-x', collection: 'Layout', ...(valeur === undefined ? {} : { valeur }) },
    aRelire: { regle: 'Le padding se lie à son token.', avant: null, ...(valeur === undefined ? {} : { valeur }) },
  },
});
const contexteDePadding = (constats: Constat[]): ContexteDeCartes => ({ composant: 'Jauge', variants: VARIANTES_DE_TAILLE, layers: new Map(), library: null, constats });
const ligneDeLaCarte = (constats: Constat[]) => {
  const { carte } = carteDeCorrection(cartesDeCorrections(constats, contexteDePadding(constats))[0], contexteDePadding(constats), OPTIONS);
  verifier(carte);
  if (carte.encart?.forme !== 'valeurs') throw new Error('encart de valeurs attendu');
  return carte.encart.lignes;
};
const texteDesMorceauxDeCarte = aplatirLesMorceaux;

test('la colonne Aujourd’hui d’une ligne de taille dit la valeur lue (« 14 px ») ; sans valeur lue, elle garde « valeur en dur »', () => {
  const [avecValeur] = ligneDeLaCarte([liaisonDePadding('small', 14)]);
  assert.equal(texteDesMorceauxDeCarte(avecValeur.avant), '14 px');
  const [sansValeur] = ligneDeLaCarte([liaisonDePadding('small')]);
  assert.equal(texteDesMorceauxDeCarte(sansValeur.avant), 'valeur en dur');
});

test('une ligne de la galerie d’Alert (padding) porte sa valeur lue, comme le sandbox la donne', () => {
  const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs');
  const constats: Constat[] = constatsAlert.filter((constat: Constat) => constat.code === 'C30');
  const contexte: ContexteDeCartes = { composant: 'Alert', variants: alertCorrections.sujet.variants, layers: new Map(), library: null, constats };
  const [carte] = cartesDeCorrections(constats, contexte);
  const { carte: donnees } = carteDeCorrection(carte, contexte, OPTIONS);
  if (donnees.encart?.forme !== 'valeurs') throw new Error('encart de valeurs attendu');
  assert.deepEqual(donnees.encart.lignes.map((ligne) => texteDesMorceauxDeCarte(ligne.avant)), ['14 px', '8 px']);
});

test('le layer d’une ligne de taille ne dit « ×N » que s’il est vu dans plusieurs variants', () => {
  const [seul] = ligneDeLaCarte([liaisonDePadding('small', 14)]);
  assert.equal(texteDesMorceauxDeCarte(seul.qui ?? []), 'cadre');
  const [deux] = ligneDeLaCarte([liaisonDePadding('small', 14), liaisonDePadding('large', 14)]);
  assert.equal(texteDesMorceauxDeCarte(deux.qui ?? []), 'cadre ×2');
});

test('une liaison de taille hors de la carte des tailles (copie d’un modèle) dit aussi la valeur lue', () => {
  const copie = (valeur?: number): Constat => ({ ...liaisonDePadding('small', valeur), famille: 'liaisons', faits: { modele: 'large', calque: 'cadre' } });
  const [avecValeur] = ligneDeLaCarte([copie(40)]);
  assert.equal(texteDesMorceauxDeCarte(avecValeur.avant), '40 px');
  const [sansValeur] = ligneDeLaCarte([copie()]);
  assert.equal(texteDesMorceauxDeCarte(sansValeur.avant), 'valeur en dur');
});
