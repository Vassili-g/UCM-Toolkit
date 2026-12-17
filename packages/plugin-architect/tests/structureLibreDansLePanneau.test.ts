/**
 * En structure libre (déclaration absente ou libre), le mode Composant montre Analyser et le panneau des constats au lieu de l'alerte
 * « hors UCM » : la ligne des collections qui portent les tokens, un message d'absence sans Préparation quand il n'y a aucun token,
 * ni ligne de sceau, ni Ignorer, ni « Ne plus proposer ». Le mode Tokens mentionne la structure.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, ReleveDeComposant } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { indexer } from '../src/indexation';
import { monterLePanneau } from '../src/ui/analyse';
import { creerApplication } from '../src/ui/application';
import { creerBarre } from '../src/ui/barre';
import { recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import { etatInitial, type Etat } from '../src/ui/etat';
import { TEXTES } from '../src/ui/textes';
import { TEXTES_PREPARATION } from '../src/ui/textes/preparation';
import { creerMentionDeStructure, estHorsUcm } from '../src/ui/vues/horsUcm';
import { creerCoquille } from '../src/ui/nomenclature/coquille';

const { alertCorrections, constatsAlert } = require('../galerie/etats/corrections.cjs') as {
  alertCorrections: { releve: Parameters<typeof indexer>[0]; sujet: { nom: string; variants: Array<{ id: string; nom: string }> } };
  constatsAlert: Constat[];
};

const IDENTITE = { sujet: 'alert-set', generation: 1 };
const parId = (id: string): Constat => constatsAlert.find((constat) => constat.id === id)!;
/** Deux corrections, une question à candidats : de quoi voir chaque menu « ⋯ » du panneau. */
const CONSTATS = [parId('C16:8'), parId('C16:9'), parId('C16:12')];

function monterLePanneauLibre(surcharge: Partial<AnalyseRecue> = {}, architecture: Etat['architecture'] = 'libre') {
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats: CONSTATS, tous: CONSTATS, ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, architecture: 'libre', ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections, index: indexer(alertCorrections.releve) }, analyse, architecture, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } } as unknown as Etat;
  const ouvertures = { configuration: 0, collections: 0 };
  const app = { etat, selectionner() {}, appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() { ouvertures.configuration += 1; }, ouvrirLesCollectionsDesTokens() { ouvertures.collections += 1; }, rendre() {}, annulerLaReponse() {}, servirDeModele() {} };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { etat, racine: comme(panneau.element), ouvertures };
}

const actions = (racine: ElementDeTest): string[] => racine.querySelectorAll('.carte-constat-actions button').map((bouton) => bouton.textContent);

test('5.7-B : la carte C22 libre cite positive et arrive décochée', () => {
  const source = parId('C16:8');
  const constat: Constat = { ...source, id: 'C22:libre', code: 'C22', faits: { champ: 'fills', axe: 'Severity', valeur: 'success', segment: 'error', token: 'feedback/danger/background', mot: 'positive' }, correction: { ...source.correction!, id: 'C22:libre', avant: 'feedback/danger/background', apres: { cle: 'positive', nom: 'feedback/positive/background' } } };
  const { racine } = monterLePanneauLibre({ constats: [constat], tous: [constat] });
  assert.ok(racine.textContent.includes('Dans la Configuration, success prend le mot positive.'), racine.textContent);
  const cases = racine.querySelectorAll('input').filter((e) => e.type === 'checkbox');
  assert.ok(cases.length > 0);
  assert.ok(cases.every((e) => !e.checked));
});

test('hors UCM sans constat, Constats reste ouvert et Règles quitte la navigation', () => {
  const hote = document.createElement('div');
  const coquille = creerCoquille(hote, () => {}, { poignee: false });
  const { bilans } = require('../galerie/nomenclature/donnees.cjs');
  const demande = coquille.frontiere.analyser();
  coquille.frontiere.recevoir({ type: 'bilan', demande, bilan: bilans.rienAFaire });
  coquille.tokens.poserLaStructure({ constats: [], corrections: [], noms: { nom: () => null, cle: () => null }, horsUcm: true });
  coquille.choisirOnglet('regles');
  for (const architecture of ['absente', 'libre']) {
    coquille.poserArchitecture(architecture);
    assert.equal(comme(hote).querySelector('[id="onglet-regles"]')?.hidden, true);
    assert.equal(comme(hote).querySelector('[id="onglet-regles"]')?.getAttribute('aria-disabled'), 'true');
    assert.equal(comme(hote).querySelector('[id="onglet-a-appliquer"]')?.getAttribute('aria-selected'), 'true');
    assert.equal(comme(coquille.panneaux.constats.element).hidden, false);
    assert.equal(coquille.etat().onglet, 'a-appliquer');
    assert.deepEqual(comme(coquille.panneaux.constats.element).querySelectorAll('.section-element').map((section) => section.dataset.element), ['textes', 'ombres']);
    assert.equal(coquille.tokens.total(), 0);
  }
  coquille.poserArchitecture('ucm');
  assert.equal(comme(hote).querySelector('[id="onglet-regles"]')?.hidden, false);
});

function monterLaBarre(architecture: Etat['architecture'], disposition: 'large' | 'etroite') {
  const etat = etatInitial();
  etat.disposition = disposition;
  etat.architecture = architecture;
  const app = creerApplication(etat, () => ({ rendre() {}, ouvrirLaConfiguration() {}, fermerLaConfiguration() {}, configurationOuverte: () => false }) as never);
  const barre = creerBarre(app);
  barre.mettreAJour?.();
  return comme(comme(barre.element).querySelector('.btn-compact'));
}

test('en mode Composant, Analyser reste visible hors UCM ; en mode Tokens, la barre ne le montre pas', () => {
  for (const architecture of ['absente', 'libre'] as const) {
    assert.equal(monterLaBarre(architecture, 'etroite').hidden, false, architecture);
    assert.equal(monterLaBarre(architecture, 'large').hidden, true, architecture);
  }
});

test('le mode Tokens garde la définition de « hors UCM »', () => {
  assert.deepEqual(['absente', 'libre', 'ucm', 'illisible', 'future', null].map(estHorsUcm), [true, true, false, false, false, false]);
});

for (const architecture of ['absente', 'libre', 'ucm'] as const) {
  test(`le mode Tokens mentionne la structure ${architecture} et ouvre la Configuration`, () => {
    let ouvertures = 0;
    const mention = creerMentionDeStructure({ ouvrirLaConfiguration() { ouvertures += 1; } } as never);
    mention.poser(architecture, false);
    const racine = comme(mention.element);
    assert.equal(racine.hidden, false);
    assert.ok(racine.className.includes('subtitle'));
    assert.ok(!racine.className.includes('container'));
    assert.ok(racine.textContent.includes(architecture === 'ucm' ? 'Structure UCM' : 'Structure libre'));
    assert.ok(!racine.textContent.includes('n’est pas déclaré UCM'));
    const bouton = racine.querySelector('button')!;
    assert.equal(bouton.textContent, 'Changer');
    assert.ok(bouton.className.includes('btn-texte'));
    assert.equal(bouton.getAttribute('aria-label'), 'Changer la structure dans la Configuration');
    bouton.clic();
    assert.equal(ouvertures, 1);
    mention.poser(architecture, true);
    assert.equal(racine.hidden, true);
  });
}

test('la mention reste absente pour null, illisible et future', () => {
  const mention = creerMentionDeStructure({ ouvrirLaConfiguration() {} } as never);
  for (const architecture of [null, 'illisible', 'future']) {
    mention.poser(architecture, false);
    assert.equal(comme(mention.element).hidden, true);
  }
});

test('le panneau montre l’analyse hors UCM au lieu de l’alerte', () => {
  for (const architecture of ['absente', 'libre'] as const) {
    const { racine } = monterLePanneauLibre({}, architecture);
    assert.ok(racine.querySelectorAll('.carte-constat').length >= 2, `${architecture} ${racine.querySelectorAll('.carte-constat').length} ${racine.textContent.slice(0, 200)}`);
    assert.ok(!racine.textContent.includes('n’est pas déclaré UCM'), architecture);
    assert.ok(actions(racine).some((libelle) => libelle.startsWith('Appliquer')));
    assert.ok(actions(racine).includes('Lier'));
  }
});

test('la ligne des collections nomme le composant et suit l’ordre du message', () => {
  const un = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs'] }).racine.textContent;
  assert.ok(un.includes('Tokens d’Alert lus dans Couleurs.'), un.slice(0, 300));
  const deux = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs', 'Mesures'] }).racine.textContent;
  assert.ok(deux.includes('Tokens d’Alert lus dans Couleurs, Mesures.'));
  const trois = monterLePanneauLibre({ collectionsDesTokens: ['A', 'B', 'C'] }).racine.textContent;
  assert.ok(trois.includes('lus dans A, B, C.'));
  assert.ok(!monterLePanneauLibre({}).racine.textContent.includes('Tokens d’Alert lus'), 'sans collections, aucune ligne');
});

test('la ligne des collections porte « Choisir les tokens d’Alert » dans la même alerte, et son clic ouvre le choix des collections dans la Configuration', () => {
  const { racine, ouvertures } = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs'] });
  const alertes = racine.querySelectorAll('.alerte').filter((alerte) => alerte.textContent.includes('Tokens d’Alert lus dans Couleurs.'));
  assert.equal(alertes.length, 1);
  const liens = alertes[0].querySelectorAll('button');
  assert.deepEqual(liens.map((lien) => lien.textContent), ['Choisir les tokens d’Alert']);
  liens[0].clic();
  assert.deepEqual(ouvertures, { configuration: 0, collections: 1 });
  assert.equal(monterLePanneauLibre({}).racine.querySelectorAll('button').some((lien) => lien.textContent === 'Choisir les tokens d’Alert'), false, 'sans ligne, pas de lien');
});

test('sans token et sans constat, l’alerte reste seule sans Préparation ni élément tenu', () => {
  const { racine } = monterLePanneauLibre({ sansTokens: true, constats: [], tous: [] });
  const texte = racine.textContent;
  assert.equal(racine.querySelectorAll('.alerte').length, 1);
  assert.equal(racine.querySelector('.alerte-titre')?.textContent, 'Aucune variable n’a « Alert » dans son nom');
  assert.ok(texte.includes('Architect ne propose donc aucun token pour les couleurs et les tailles de Alert. Si ses tokens portent un autre nom, choisissez leurs collections.'));
  assert.equal(racine.querySelector('.sommaire-elements'), null);
  assert.equal(racine.querySelectorAll('.section-element').length, 0);
  assert.equal(racine.querySelectorAll('.carte-constat').length, 0);
  assert.ok(!texte.includes(TEXTES_PREPARATION.preparationAlerteTexte('Alert')), 'la carte « sans token » de la Préparation n’y est plus');
  assert.equal(actions(racine).length, 0, 'aucun bouton');
});

test('sans token, les constats de deux éléments suivent l’alerte et comptent dans la pastille', () => {
  const constats = [parId('C16:8'), parId('C30:18')];
  const { racine, etat } = monterLePanneauLibre({ sansTokens: true, constats, tous: constats });
  assert.equal(racine.querySelectorAll('.alerte').length, 1);
  const puces = racine.querySelectorAll('.puce-element');
  assert.deepEqual(puces.map((puce) => [puce.dataset.element, puce.querySelector('.nombre')?.textContent]), [['tout', '2'], ['couleurs', '1'], ['tailles', '1']]);
  const sections = racine.querySelectorAll('.section-element');
  assert.equal(sections.length, 2);
  assert.ok(sections.every((section) => section.querySelectorAll('.carte-constat').length === 1));
  const texte = racine.textContent;
  assert.ok(texte.indexOf('Aucune variable') < texte.indexOf('Tout'));
  const etatDeBarre = Object.assign(etatInitial(), etat, { disposition: 'etroite' });
  const barre = creerBarre({ etat: etatDeBarre, configurationOuverte: () => false } as never);
  barre.mettreAJour?.();
  assert.equal(comme(barre.element).querySelector('.bouton-panneau .pastille-compte')?.textContent, '2');
});

test('sans token, un constat reste visible sans bouton Ignorer', () => {
  const constats = [parId('C16:8')];
  const { racine } = monterLePanneauLibre({ sansTokens: true, constats, tous: constats });
  assert.equal(racine.querySelectorAll('.carte-constat').length, 1);
  assert.deepEqual(racine.querySelectorAll('button').filter((bouton) => /Ignorer|Ne plus proposer/.test(bouton.textContent)), []);
});

test('sans token, l’alerte porte « Choisir les tokens d’Alert », qui ouvre le choix des collections', () => {
  const { racine, ouvertures } = monterLePanneauLibre({ sansTokens: true });
  const alertes = racine.querySelectorAll('.alerte').filter((alerte) => alerte.textContent.includes('Aucune variable n’a « Alert » dans son nom'));
  assert.equal(alertes.length, 1);
  const liens = alertes[0].querySelectorAll('button');
  assert.deepEqual(liens.map((lien) => [lien.textContent, lien.getAttribute('data-action')]), [['Choisir les tokens d’Alert', 'changer-les-collections']]);
  liens[0].clic();
  assert.deepEqual(ouvertures, { configuration: 0, collections: 1 });
  const { ETATS } = require('../galerie/etats/analyse.cjs') as { ETATS: Array<{ id: string; regarder: string }> };
  assert.ok(ETATS.find(({ id }) => id === 't-libre-sans-token')!.regarder.includes('Choisir les tokens de Carte'));
});

test('sans token en structure UCM, la carte de Préparation reste', () => {
  const { racine } = monterLePanneauLibre({ sansTokens: true, constats: [], tous: [], architecture: 'ucm' }, 'ucm');
  assert.ok(racine.textContent.includes(TEXTES_PREPARATION.preparationAlerteTexte('Alert')));
});

test('hors UCM, aucune carte ne propose Ignorer ni Ne plus proposer ; en structure UCM, elles les proposent', () => {
  const libre = actions(monterLePanneauLibre().racine);
  assert.ok(libre.length > 0);
  assert.deepEqual(libre.filter((libelle) => /Ignorer|Ne plus proposer/.test(libelle)), []);
  const ucm = actions(monterLePanneauLibre({ architecture: 'ucm' }, 'ucm').racine);
  assert.ok(ucm.some((libelle) => /Ne plus proposer/.test(libelle)), ucm.join('|'));
  assert.ok(ucm.some((libelle) => /Ignorer/.test(libelle)), ucm.join('|'));
});

test('hors UCM, ni ligne de sceau ni section Ignorés', () => {
  const sceau = { type: 'sceau', analyse: IDENTITE, etat: 'pose' } as never;
  const ignore = parId('C16:0');
  const { racine } = monterLePanneauLibre({ sceau, ignores: [ignore.id], tous: [...CONSTATS, ignore] });
  assert.ok(!racine.textContent.includes(TEXTES.panneauDesConstats.sceau.valide));
  assert.ok(!racine.textContent.includes(TEXTES.aFaireDuComposant.ignores));
  const ucm = monterLePanneauLibre({ architecture: 'ucm', sceau, collectionsDesTokens: ['Couleurs'] }, 'ucm').racine.textContent;
  assert.ok(ucm.includes(TEXTES.panneauDesConstats.sceau.valide));
  assert.ok(!ucm.includes('Tokens d’Alert lus'));
});

test('l’analyse retient l’architecture et les collections du message', () => {
  const etat = { analyse: null, composant: { selection: null } } as unknown as Etat;
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [], lecture: null, variants: [], sansTokens: false, architecture: 'libre', collectionsDesTokens: ['Couleurs'] });
  assert.equal(etat.analyse?.architecture, 'libre');
  assert.deepEqual(etat.analyse?.collectionsDesTokens, ['Couleurs']);
});

test('les états de la galerie rendent la ligne des collections, trois corrections et une question, sans Ignorer', () => {
  const { ETATS } = require('../galerie/etats/analyse.cjs') as { ETATS: Array<{ id: string; atteinte: Array<{ message?: { type: string; constats?: Constat[]; collectionsDesTokens?: string[]; sansTokens?: boolean } }> }> };
  const message = (id: string) => ETATS.find((etat) => etat.id === id)!.atteinte.map((etape) => etape.message).find((m) => m?.type === 'analyse')!;
  const avec = message('t-libre');
  const { racine } = monterLePanneauLibre({ constats: avec.constats, tous: avec.constats, collectionsDesTokens: avec.collectionsDesTokens });
  assert.ok(racine.textContent.includes('lus dans Couleurs, Mesures.'));
  assert.ok(racine.querySelectorAll('button').some((lien) => lien.textContent === 'Choisir les tokens d’Alert' && lien.getAttribute('data-action') === 'changer-les-collections'), 't-libre montre le lien Choisir les tokens d’Alert');
  assert.equal(avec.constats!.filter(({ correction }) => correction !== undefined).length, 3);
  assert.equal(racine.querySelectorAll('.carte-constat').length, 3);
  assert.equal(actions(racine).filter((libelle) => libelle.startsWith('Appliquer')).length, 2);
  assert.equal(actions(racine).filter((libelle) => libelle === 'Lier').length, 1);
  assert.deepEqual(actions(racine).filter((libelle) => /Ignorer|Ne plus proposer/.test(libelle)), []);
  const nouveau = message('t-libre-sans-token-constats');
  assert.equal(nouveau.sansTokens, true);
  assert.deepEqual(nouveau.constats!.map(({ code }) => code), ['C21', 'C93', 'C18', 'C86', 'C30', 'C31', 'C35', 'C83', 'C89', 'C90', 'C91', 'C49']);
  const natifs = monterLePanneauLibre({ constats: nouveau.constats, tous: nouveau.constats, sansTokens: true }).racine;
  assert.equal(natifs.querySelectorAll('.carte-constat').length, 12);
  assert.ok(!/Constat C\d+\.|«\s*»/.test(natifs.textContent), natifs.textContent);
  assert.ok(natifs.textContent.includes('Vérifiez la liaison'));
  assert.ok(!natifs.textContent.includes('ignorez ce constat'));
  const sans = message('t-libre-sans-token');
  assert.ok(monterLePanneauLibre({ constats: [], tous: [], sansTokens: sans.sansTokens }).racine.textContent.includes('Aucune variable n’a « Alert » dans son nom'));
});

test('la carte C41 libre nomme le layer et le champ et demande un remplacement', () => {
  const releve = { variants: [{ id: 'v', layers: [{ id: 'fond', nom: 'Fond de carte', liaisons: [{ champ: 'fills', porteur: 'fond', illisible: true, lecture: 'supprimee', variable: { id: 'retiree' } }] }] }] } as unknown as ReleveDeComposant;
  const [constat] = constatsDuMoteur({ warnings: [], parties: new Map(), localisations: new Map() }, new Set(['v']), { releve, architectureUcm: false });
  const { racine } = monterLePanneauLibre({ constats: [constat], tous: [constat] });
  const texte = racine.textContent;
  assert.match(texte, /Fond de carte/);
  assert.match(texte, /fill/);
  assert.match(texte, /Remplacez/);
  assert.ok(!texte.includes('Constat C41.') && !texte.includes('?  ?'));
  assert.ok(!actions(racine).some((action) => /Appliquer|Lier/.test(action)));
});

test('hors UCM, chaque carte de structure et de clés des calques rend une phrase entière, sans Ignorer (P46, 5.3)', () => {
  const { constatsDeStructureEtDeClesLibres: constats } = require('../galerie/etats/analyse.cjs') as { constatsDeStructureEtDeClesLibres: Constat[] };
  const phrases: Record<string, RegExp> = {
    C30: /Layer « Fond » : son fill n’est relié à aucune variable\./,
    C31: /Grande n’existe pas\./,
    C35: /Layer « Icône » : il est masqué/,
    C83: /La propriété Teinte de \.anneau ne se choisit pas depuis Carte\./,
    C89: /Frame 12/,
    C90: /Texte du message/,
    C91: /Icône gauche/,
  };
  for (const constat of constats) {
    const { racine } = monterLePanneauLibre({ constats: [constat], tous: [constat], sansTokens: true });
    const texte = racine.textContent;
    assert.equal(racine.querySelectorAll('.carte-constat').length, 1, constat.code);
    assert.match(texte, phrases[constat.code], constat.code);
    assert.ok(!/Constat C\d+\.|«\s*»/.test(texte), `${constat.code} ${texte}`);
    assert.deepEqual(racine.querySelectorAll('button').filter((bouton) => /Ignorer|Ne plus proposer/.test(bouton.textContent)), [], constat.code);
    assert.ok(!/ignorez ce constat/i.test(texte), constat.code);
  }
  const c31 = monterLePanneauLibre({ constats: [constats[1]], tous: [constats[1]], sansTokens: true }).racine.textContent;
  assert.ok(c31.includes('Créez la variante si le produit la prévoit'), c31);
  const c90 = monterLePanneauLibre({ constats: [constats[5]], tous: [constats[5]], sansTokens: true }).racine;
  assert.ok(actions(c90).some((libelle) => libelle.startsWith('Appliquer')), 'la correction exacte de C90 s’applique');
});

test('hors UCM, la carte du contraste d’un texte rend une phrase entière avec le ratio, le seuil et les variantes inactives, sans Ignorer (P46, 5.5)', () => {
  const { constatDeContrasteLibre: constat } = require('../galerie/etats/analyse.cjs') as { constatDeContrasteLibre: Constat };
  const { racine } = monterLePanneauLibre({ constats: [constat], tous: [constat], sansTokens: true });
  const texte = racine.textContent;
  assert.equal(racine.querySelectorAll('.carte-constat').length, 1);
  assert.match(texte, /Le texte a un contraste de 2,84:1 sur son fond, sous le seuil de 4,5:1\./);
  assert.match(texte, /Une variante inactive n’est pas tenue à ce seuil\./);
  assert.ok(texte.includes('Vérifiez les couleurs du texte et de son fond'), texte);
  assert.ok(!/Constat C\d+\.|«\s*»|sur la page|Palettes/.test(texte), texte);
  assert.deepEqual(racine.querySelectorAll('button').filter((bouton) => /Ignorer|Ne plus proposer|Appliquer/.test(bouton.textContent)), []);
  assert.ok(!/ignorez ce constat/i.test(texte));
});
