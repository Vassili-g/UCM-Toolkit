/**
 * P60, lot 5.2 : la bascule « Voir la variable » des cartes du mode Tokens. Son libellé et son nom accessible suivent ce que la carte
 * désigne ; la carte montrée se marque sans se redessiner, et la désignation d'une carte se calcule quand elle est créée. Chaque variable
 * a une clé différente de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import type { DemandeDeStructure } from '../src/messages/structure';
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

/** Les images d'animation que la liste virtuelle demande : `defiler` les joue, comme un geste du designer. */
const images: (() => void)[] = [];
const DU_NAVIGATEUR: Record<string, unknown> = {
  CSS: { escape: (texte: string) => texte }, requestAnimationFrame: (image: () => void) => images.push(image),
  HTMLElement: comme(document.createElement('div')).constructor, MutationObserver: class { observe(): void {} },
};
for (const [nom, valeur] of Object.entries(DU_NAVIGATEUR)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import { creerApplication, type Zone } from '../src/ui/application';
import { etatInitial, poserReleve } from '../src/ui/etat';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import { monterStructure } from '../src/ui/structure';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import type { Designation, VariableDesignee } from '../src/ui/tokens/designation';
import { creerLienVersLeTableau, type LienVersLeTableau } from '../src/ui/tokens/lienVersLeTableau';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { constructeur, couleur } from './fixtures';

// ---------- Un relevé ----------

const MODES = ['Light', 'Dark'];

function releve(noms: readonly string[], revision = 1) {
  const c = constructeur('Lien');
  c.collection('C1', 'theme', MODES);
  noms.forEach((nom) => c.variable(`v:${nom}`, 'C1', nom, 'COLOR', Object.fromEntries(MODES.map((mode) => [mode, couleur('#FFFFFF')])), { cle: `cle:${nom}` }));
  return c.releve(revision);
}

const PRESENTES = ['primary/ring', 'primary/surface/default', 'tertiary/ring', 'Button/bg/default', 'Button/bg/hover', 'Button/bg/focus'];
/** Des dossiers qu'une variable absente peut viser : onze, chacun avec une variable. */
const DOSSIERS = ['primary/surface', ...Array.from({ length: 10 }, (_, rang) => `d${rang}`)];
const TOUTES = [...PRESENTES, ...DOSSIERS.slice(1).map((dossier) => `${dossier}/x`)];

const presente = (nom: string): VariableDesignee => ({ id: `v:${nom}`, collection: 'C1', nom, modes: [] });
const absente = (nom: string): VariableDesignee => ({ id: null, collection: 'C1', nom, modes: [] });
const de = (...variables: VariableDesignee[]): Designation => ({ sorte: 'variables', variables });

function banc(noms: readonly string[] = TOUTES) {
  const etat = etatInitial();
  poserReleve(etat, releve(noms));
  const branchements = { lien: null as null | { apresRendu(): void } };
  const app = creerApplication(etat, () => ({
    rendre: (_zones: readonly Zone[]) => branchements.lien?.apresRendu(),
    montrerDansLaTable: () => {},
    direAuLecteur: () => {},
  }) as never);
  const lien = creerLienVersLeTableau(app);
  branchements.lien = lien;
  return { etat, app, lien };
}

// ---------- Les textes du bouton ----------

const textesDe = (lien: LienVersLeTableau, designation: Designation): [string, string | undefined] => {
  const action = lien.action('constat:1', designation)!;
  return [action.libelle, action.nomAccessible];
};

test('une variable présente : « Voir la variable », son nom dans le nom accessible', () => {
  const { lien } = banc();
  assert.deepEqual(textesDe(lien, de(presente('primary/ring'))), ['Voir la variable', 'Voir la variable primary/ring dans le tableau']);
});

test('plusieurs variables : leur nombre, la première puis les autres, au singulier comme au pluriel', () => {
  const { lien } = banc();
  const six = PRESENTES.map(presente).sort((a, b) => Number(b.nom === 'Button/bg/default') - Number(a.nom === 'Button/bg/default'));
  assert.deepEqual(textesDe(lien, de(...six)), ['Voir les 6 variables', 'Voir les 6 variables dans le tableau : Button/bg/default et 5 autres']);
  assert.deepEqual(textesDe(lien, de(presente('primary/ring'), presente('tertiary/ring'))), ['Voir les 2 variables', 'Voir les 2 variables dans le tableau : primary/ring et 1 autre']);
  assert.deepEqual(textesDe(lien, de(presente('primary/ring'), absente('tertiary/bg'))), ['Voir les 2 variables', 'Voir les 2 variables dans le tableau : primary/ring et 1 autre']);
});

test('des variables absentes d’un même dossier, ou un dossier : « Voir le dossier »', () => {
  const { lien } = banc();
  const attendu = ['Voir le dossier', 'Voir le dossier tertiary dans le tableau'];
  assert.deepEqual(textesDe(lien, de(absente('tertiary/bg'))), attendu);
  assert.deepEqual(textesDe(lien, de(absente('tertiary/bg'), absente('tertiary/fg'))), attendu);
  assert.deepEqual(textesDe(lien, { sorte: 'dossier', collection: 'C1', groupe: ['tertiary'], modes: ['C1:Dark'] }), attendu);
});

test('des variables absentes de plusieurs dossiers : leur nombre et le premier', () => {
  const { lien } = banc();
  assert.deepEqual(textesDe(lien, de(...DOSSIERS.map((dossier) => absente(`${dossier}/neuve`)))), ['Voir les 11 dossiers', 'Voir les 11 dossiers dans le tableau : primary/surface et 10 autres']);
  assert.deepEqual(textesDe(lien, de(absente('primary/surface/neuve'), absente('d0/neuve'))), ['Voir les 2 dossiers', 'Voir les 2 dossiers dans le tableau : primary/surface et 1 autre']);
});

test('une collection, ou une variable absente dont aucun dossier n’existe : « Voir la collection »', () => {
  const { lien } = banc();
  const attendu = ['Voir la collection', 'Voir la collection theme dans le tableau'];
  assert.deepEqual(textesDe(lien, { sorte: 'dossier', collection: 'C1', groupe: [], modes: [] }), attendu);
  assert.deepEqual(textesDe(lien, de(absente('inconnu/bg'))), attendu);
});

test('les nombres à quatre chiffres prennent l’espace des milliers, dans le libellé et dans le reste', () => {
  const noms = Array.from({ length: 1002 }, (_, rang) => `n/${rang}`);
  const { lien } = banc(noms);
  assert.deepEqual(textesDe(lien, de(...noms.map(presente))), ['Voir les 1\u00a0002 variables', 'Voir les 1\u00a0002 variables dans le tableau : n/0 et 1\u00a0001 autres']);
});

test('sans désignation ou sans relevé, aucun bouton', () => {
  const { lien } = banc();
  assert.equal(lien.action('constat:1', { sorte: 'aucune', raison: 'introuvable' }), null);
  const vide = creerLienVersLeTableau({ etat: etatInitial(), voir: () => {}, completerLaVue: () => {} });
  assert.equal(vide.action('constat:1', de(presente('primary/ring'))), null);
});

test('le bouton est une bascule signée, enfoncée sur la carte montrée seulement, et l’appelant n’est prévenu que d’un changement', () => {
  const { app, lien } = banc();
  const designation = de(presente('primary/ring'));
  let appels = 0;
  const desabonner = lien.surChangement(() => { appels += 1; });
  assert.deepEqual(lien.action('constat:1', designation), { id: 'voir-dans-le-tableau', libelle: 'Voir la variable', nomAccessible: 'Voir la variable primary/ring dans le tableau', signe: 'voir-dans-le-tableau', enfoncee: false });
  lien.basculer('constat:1', designation);
  assert.equal(lien.ouverte(), 'constat:1');
  assert.equal(lien.action('constat:1', designation)!.enfoncee, true);
  assert.equal(lien.action('constat:2', designation)!.enfoncee, false);
  app.rendre(['table']);
  assert.equal(appels, 1, 'un rendu sans changement de vue ne prévient pas');
  lien.basculer('constat:1', designation);
  assert.equal(lien.ouverte(), null);
  assert.equal(appels, 2);
  desabonner();
  lien.basculer('constat:1', designation);
  assert.equal(appels, 2);
});

// ---------- Les cartes ----------

const constat = (id: string, faits: Constat['faits']): Constat => ({ id, code: 'C82', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits });
const duType = (nom: string): Constat => constat(`C82:type:cle:${nom}`, { genre: 'type', variable: nom, cle: `cle:${nom}` });
const A = duType('primary/ring');
const B = duType('tertiary/ring');

interface Lus { readonly constats?: readonly Constat[]; readonly ignores?: readonly Constat[]; readonly gardes?: readonly Constat[] }

/** La structure montée avec le lien du tableau, comme `ui/index.ts` la monte ; `actions` compte les boutons calculés. */
function monter(lus: Lus, noms: readonly string[] = TOUTES) {
  const monte = banc(noms);
  const actions: string[] = [];
  const lien: LienVersLeTableau = {
    ...monte.lien,
    action(carte, issue): ActionDeCarte | null {
      actions.push(carte);
      return monte.lien.action(carte, issue);
    },
  };
  const envoyes: DemandeDeStructure[] = [];
  const racine = document.createElement('div');
  const tokens = monterLePanneauDesTokens({ racine, nomenclature: { questions: document.createElement('div'), renommages: document.createElement('div'), remises: document.createElement('div') }, auChangement() {} });
  const coquille = { pied: document.createElement('div'), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille;
  const structure = monterStructure(coquille, {
    envoyer: (message) => envoyes.push(message),
    noms: { nom: () => null, cle: () => null },
    tableau: { lien, index: () => monte.etat.index },
  });
  structure.demander();
  structure.recevoir({ type: 'structure', demande: 1, constats: [...(lus.constats ?? [])], corrections: [], ignores: { constats: [...(lus.ignores ?? [])], roles: [], gardes: [...(lus.gardes ?? [])] } });
  const carte = (id: string): ElementDeTest => comme(racine).querySelectorAll('.carte-constat').find((element) => element.dataset.constat === id)!;
  const bascule = (id: string): ElementDeTest => comme(carte(id).querySelector('.carte-constat-bascule'));
  const montrees = (): string[] => comme(racine).querySelectorAll('.carte-constat-montree').map((element) => element.dataset.constat!);
  return { ...monte, structure, tokens, racine: comme(racine), actions, carte, bascule, montrees };
}

test('ouvrir A puis B marque B seule, et un second clic ferme', () => {
  const m = monter({ constats: [A, B] });
  const noeuds = [m.carte(A.id), m.carte(B.id)];
  m.bascule(A.id).clic();
  assert.deepEqual(m.montrees(), [A.id]);
  assert.equal(m.bascule(A.id).getAttribute('aria-pressed'), 'true');
  assert.equal(m.etat.vue?.carte, `constat:${A.id}`);
  m.bascule(B.id).clic();
  assert.deepEqual(m.montrees(), [B.id]);
  assert.equal(m.bascule(A.id).getAttribute('aria-pressed'), 'false');
  assert.deepEqual([m.carte(A.id), m.carte(B.id)], noeuds, 'le changement de vue ne redessine aucune carte');
  assert.equal(m.carte(A.id), noeuds[0]);
  m.bascule(B.id).clic();
  assert.deepEqual(m.montrees(), []);
  assert.equal(m.etat.vue, null);
});

test('la carte perd sa marque quand la vue se ferme sans elle : la croix, un dossier, une recherche, une relecture', () => {
  const gestes: ((m: ReturnType<typeof monter>) => void)[] = [
    (m) => m.app.fermerLaVue(),
    (m) => m.app.ouvrirGroupe('C1', ['primary']),
    (m) => m.app.rechercher('ring'),
    (m) => {
      poserReleve(m.etat, releve(TOUTES.filter((nom) => nom !== 'primary/ring'), 2));
      m.app.rendre();
    },
  ];
  for (const geste of gestes) {
    const m = monter({ constats: [A, B] });
    m.bascule(A.id).clic();
    geste(m);
    assert.equal(m.etat.vue, null);
    assert.deepEqual(m.montrees(), []);
    assert.equal(m.bascule(A.id).getAttribute('aria-pressed'), 'false');
  }
});

test('une carte ignorée et une carte gardée portent la bascule, sous la même clé `constat:<id>`', () => {
  const m = monter({ ignores: [A], gardes: [B] });
  m.bascule(A.id).clic();
  assert.equal(m.etat.vue?.carte, `constat:${A.id}`);
  assert.deepEqual(m.montrees(), [A.id]);
  const gardes = comme(m.racine.querySelector('.bande-element'));
  gardes.clic();
  assert.equal(m.bascule(B.id).textContent, 'Voir la variable');
  m.bascule(B.id).clic();
  assert.equal(m.etat.vue?.carte, `constat:${B.id}`);
  assert.deepEqual(m.montrees(), [B.id]);
});

test('une carte sans désignation n’a pas de bascule', () => {
  const m = monter({ constats: [constat('C82:type:cle:partie', { genre: 'type', variable: 'partie', cle: 'cle:partie' })] });
  assert.equal(m.carte('C82:type:cle:partie').querySelector('.carte-constat-bascule'), null);
});

test('une carte qui réunit des constats désigne les variables de tous', () => {
  const couche = (nom: string): Constat => constat(`C82:couche:cle:${nom}:C1:Light`, { genre: 'couche', variable: nom, cle: `cle:${nom}`, collection: 'theme', coucheCible: 'primitives', mode: 'Light' });
  const m = monter({ constats: [couche('primary/ring'), couche('tertiary/ring')] });
  const id = 'C82:couches:theme:primitives';
  assert.equal(m.bascule(id).textContent, 'Voir les 2 variables');
  m.bascule(id).clic();
  const { designation } = m.etat.vue!;
  assert.deepEqual(designation.sorte === 'variables' && designation.variables.map(({ nom }) => nom), ['primary/ring', 'tertiary/ring']);
});

test('figer grise les autres actions : la bascule reste active, la carte montrée garde sa marque et le focus', () => {
  const garde = constat('C82:couleur-transparente:cle:primary/ring', { genre: 'couleur-transparente', variable: 'primary/ring', cle: 'cle:primary/ring', nombreDeModes: 2 });
  const m = monter({ constats: [garde] });
  m.bascule(garde.id).clic();
  m.bascule(garde.id).focus();
  for (const perimee of [true, false]) {
    const avant = m.bascule(garde.id);
    m.tokens.poserLAttente(perimee ? { texte: '', enTete: false, structure: true, noms: false } : null);
    const nouvelle = m.bascule(garde.id);
    assert.notEqual(nouvelle, avant, 'la carte est redessinée');
    assert.equal(nouvelle.disabled, false);
    assert.equal(nouvelle.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(m.montrees(), [garde.id]);
    assert.equal(document.activeElement as unknown, nouvelle);
    assert.equal(m.carte(garde.id).querySelectorAll('.carte-constat-actions button').every((bouton) => bouton.disabled === perimee), true);
  }
});

const BEAUCOUP = Array.from({ length: 120 }, (_, rang) => `serie/${rang}`);

test('une liste virtuelle ne calcule que les boutons des cartes créées, et marque la carte montrée qu’elle crée plus tard', () => {
  const m = monter({ constats: BEAUCOUP.map(duType) }, BEAUCOUP);
  const liste = comme(m.racine.querySelector('.liste-de-cartes'));
  assert.ok(m.actions.length > 0 && m.actions.length < 60, `${m.actions.length} boutons pour 120 cartes`);
  assert.equal(m.actions.length, m.racine.querySelectorAll('.carte-constat').length);

  const defiler = (haut: number): void => {
    Object.assign(liste, { clientHeight: 400, scrollTop: haut });
    Object.assign(liste.children[0]!, { offsetTop: 0 });
    liste.dispatchEvent(new Event('scroll'));
    images.splice(0).forEach((image) => image());
  };
  const derniere = duType(BEAUCOUP.at(-1)!);
  const premiere = duType(BEAUCOUP[0]!);
  assert.equal(m.carte(derniere.id), undefined);
  m.app.voir(`constat:${derniere.id}`, de(presente(BEAUCOUP.at(-1)!)));
  defiler(72 * 120);
  assert.equal((liste as unknown as { scrollTop: number }).scrollTop, 72 * 120, 'la vue ne déplace pas le défilement des constats');
  assert.equal(m.carte(derniere.id).classList.contains('carte-constat-montree'), true);
  assert.equal(m.bascule(derniere.id).getAttribute('aria-pressed'), 'true');

  // La première carte, sortie de l'écran, garde son nœud : la vue qui se ferme la trouve à jour quand elle revient.
  m.app.voir(`constat:${premiere.id}`, de(presente(BEAUCOUP[0]!)));
  defiler(0);
  assert.deepEqual(m.montrees(), [premiere.id]);
  defiler(72 * 120);
  m.app.fermerLaVue();
  defiler(0);
  assert.equal(m.bascule(premiere.id).getAttribute('aria-pressed'), 'false');
  assert.deepEqual(m.montrees(), []);
});
