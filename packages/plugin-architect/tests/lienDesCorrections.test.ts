/**
 * P60, lot 5.3 : la bascule « Voir la variable » des cartes à cocher et des cartes de style du mode Tokens. Les constats et les
 * corrections viennent des contrôles du kit, montés par `monterStructure`. Chaque variable a une clé différente de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SANS_CHOIX_DE_JEUX, controlerLesStyles, controlerLIntegriteUcm, type CatalogueDeReference, type Constat, type StyleDeTexteLu,
  type StyleLocalLu,
} from '@ucm-kit/core/controles';
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

/** Les images d'animation que la liste virtuelle demande. */
const images: (() => void)[] = [];
const DU_NAVIGATEUR: Record<string, unknown> = {
  CSS: { escape: (t: string) => t }, requestAnimationFrame: (image: () => void) => images.push(image),
  HTMLElement: comme(document.createElement('div')).constructor, MutationObserver: class { observe(): void {} },
};
for (const [nom, valeur] of Object.entries(DU_NAVIGATEUR)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import type { DemandeDeStructure } from '../src/messages/structure';
import { creerApplication, type Zone } from '../src/ui/application';
import { etatInitial, poserReleve } from '../src/ui/etat';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import { monterStructure } from '../src/ui/structure';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import { creerLienVersLeTableau, type LienVersLeTableau } from '../src/ui/tokens/lienVersLeTableau';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { BLEU, CRANS, ECRITURE, horsDuGroupe, lire, poser, type Monde } from './aides/designations';
import { controlesLibres, correctionsDe, libre, ucm, unSeulRole } from './aides/mondesDesCorrections';
import { alias, constructeur, couleur, nombre, texte } from './fixtures';

// ---------- Le montage ----------

function monter(monde: Monde, constats: readonly Constat[]) {
  const etat = etatInitial();
  poserReleve(etat, monde.releve(1));
  const branchements = { lien: null as null | { apresRendu(): void } };
  const app = creerApplication(etat, () => ({
    rendre: (_zones: readonly Zone[]) => branchements.lien?.apresRendu(), montrerDansLaTable: () => {}, direAuLecteur: () => {},
  }) as never);
  const reel = creerLienVersLeTableau(app);
  branchements.lien = reel;
  const actions: string[] = [];
  const lien: LienVersLeTableau = { ...reel, action(carte, issue): ActionDeCarte | null { actions.push(carte); return reel.action(carte, issue); } };
  const envoyes: DemandeDeStructure[] = [];
  const racine = document.createElement('div');
  const tokens = monterLePanneauDesTokens({ racine, nomenclature: { questions: document.createElement('div'), renommages: document.createElement('div'), remises: document.createElement('div') }, auChangement() {} });
  const coquille = { pied: document.createElement('div'), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille;
  const structure = monterStructure(coquille, { envoyer: (m) => envoyes.push(m), noms: { nom: () => null, cle: () => null }, tableau: { lien, index: () => etat.index } });
  let demande = 0;
  const relire = (lus: readonly Constat[]): void => {
    structure.demander();
    structure.recevoir({ type: 'structure', demande: (demande = envoyes.filter((m) => m.type === 'lire-structure').at(-1)!.demande), constats: [...lus], corrections: correctionsDe(lus), ignores: { constats: [], roles: [], gardes: [] } });
  };
  relire(constats);
  const cartes = (): ElementDeTest[] => comme(racine).querySelectorAll('.carte-constat');
  const bascules = (): ElementDeTest[] => cartes().flatMap((carte) => carte.querySelectorAll('.carte-constat-bascule'));
  const montrees = (): ElementDeTest[] => comme(racine).querySelectorAll('.carte-constat-montree');
  return { etat, app, lien, structure, tokens, envoyes, racine: comme(racine), actions, cartes, bascules, montrees, relire };
}

/** Ouvre la vue de chaque carte à cocher ou de style (les cartes de constat sont testées dans `lienVersLeTableau.test.ts`) : son libellé, la sorte de sa clé, les variables désignées, `+` devant une variable à créer. */
function ouvertures(m: ReturnType<typeof monter>): string[] {
  return m.bascules().map((_, rang) => {
    const bascule = m.bascules()[rang]!;
    bascule.clic();
    const { carte, designation } = m.etat.vue!;
    assert.equal(m.montrees().length, 1);
    assert.equal(m.bascules()[rang]!.getAttribute('aria-pressed'), 'true');
    const cibles = designation.sorte === 'variables'
      ? designation.variables.map(({ id, collection, nom, modes }) => `${id === null ? '+' : ''}${collection}/${nom}${modes.length === 0 ? '' : ` [${modes.map((mode) => mode.split(':')[1]).join(',')}]`}`)
      : [`dossier ${designation.groupe.join('/')}`];
    return `${bascule.textContent} | ${carte.split(':')[0]} | ${cibles.join(' ; ')}`;
  }).filter((ligne) => !ligne.includes('| constat |')).sort();
}

/** Les cartes d'un genre de constat : chacune a une bascule. */
function duGenre(monde: Monde, architecture: 'ucm' | 'libre', controle: (catalogue: CatalogueDeReference) => readonly Constat[], genre: string): string[] {
  const constats = controle(lire(monde, architecture).catalogue).filter(({ faits }) => faits.genre === genre);
  assert.ok(correctionsDe(constats).length > 0, `aucune correction de ${genre}`);
  const m = monter(monde, constats);
  const avecCase = m.cartes().filter((carte) => carte.querySelector('input'));
  assert.ok(avecCase.length > 0);
  assert.deepEqual(avecCase.filter((carte) => !carte.querySelector('.carte-constat-bascule')), [], `une carte ${genre} sans bascule`);
  return ouvertures(m);
}

// ---------- Une carte par catégorie de correction ----------

const liens = (): Monde => {
  const c = constructeur('Liens');
  c.collection('B', 'brands', ['Marque A', 'Marque B']);
  c.collection('P', 'primitives', ['Mode']);
  for (const mode of ['light', 'dark']) {
    for (const cran of CRANS) poser(c, 'P', `color/cobalt/${mode}/${cran}`, { Mode: BLEU });
    for (const cran of CRANS.filter((n) => !(mode === 'dark' && n === 700))) {
      const vise = alias(`P/color/cobalt/${mode}/${mode === 'light' && cran === 100 ? 950 : cran}`);
      poser(c, 'B', `primary/${mode}/${cran}`, { 'Marque A': vise, 'Marque B': vise });
    }
  }
  return c;
};
const controlesDesLiens = (catalogue: CatalogueDeReference): Constat[] => controlerLIntegriteUcm(catalogue, { ecriture: ECRITURE });

const scopes = (): Monde => {
  const c = constructeur('Scopes');
  c.collection('T', 'theme', ['light', 'dark']);
  c.collection('P', 'primitives', ['Mode']);
  poser(c, 'P', 'color/cobalt/light/500', { Mode: BLEU });
  poser(c, 'T', 'primary/solid/default', { light: alias('P/color/cobalt/light/500'), dark: alias('P/color/cobalt/light/500') });
  return c;
};

const UN = (cible: string) => [`Voir la variable | correction | ${cible}`];
/** Une variable à créer n'existe pas encore : le bouton dit son dossier. */
const A_CREER = (cible: string) => [`Voir le dossier | correction | ${cible}`];
const ATTENDUES: readonly [string, () => string[], string[]][] = [
  ['variables manquantes', () => duGenre(ucm(), 'ucm', unSeulRole, 'variable-absente'), A_CREER('+T/primary/surface/hover')],
  ['cran', () => duGenre(ucm(), 'ucm', unSeulRole, 'cran'), UN('T/primary/solid/hover [light]')],
  ['vocabulaire', () => duGenre(ucm(), 'ucm', unSeulRole, 'vocabulaire-du-nom'), UN('P/colors/ambre/light/500')],
  ['alias de composant', () => duGenre(ucm(), 'ucm', unSeulRole, 'alias-de-composant'), UN('K/Button/size/height [Mode]')],
  ['lien manquant', () => duGenre(liens(), 'ucm', controlesDesLiens, 'lien-manquant'), A_CREER('+B/primary/dark/700')],
  ['lien à corriger', () => duGenre(liens(), 'ucm', controlesDesLiens, 'lien-a-corriger'), ['Voir la variable | correction | B/primary/light/100 [Marque A]', 'Voir la variable | correction | B/primary/light/100 [Marque B]']],
  ['scopes', () => duGenre(scopes(), 'ucm', (catalogue) => controlerLIntegriteUcm(catalogue), 'scopes'), UN('P/color/cobalt/light/500')],
  ['texte avec espace', () => duGenre(libre(), 'libre', controlesLibres, 'texte-avec-espace'), UN('X/envoyer [Fr,En]')],
  ['dossier d’un seul côté', () => duGenre(libre(), 'libre', controlesLibres, 'dossier-d-un-seul-cote'), ['Voir les 2 variables | correction | M/clair/bouton/a ; M/clair/bouton/b']],
  ['alias entre groupes', () => duGenre(libre(), 'libre', controlesLibres, 'alias-entre-groupes'), ['Voir la variable | alias | M/clair/fond', 'Voir la variable | alias | M/clair/texte [Light,Dark]']],
];

for (const [nom, rendre, attendu] of ATTENDUES) {
  test(`${nom} : la bascule de la carte ouvre les variables corrigées`, () => assert.deepEqual(rendre(), attendu));
}

test('une carte d’alias attendu, rangée sous son intertitre, ouvre ses variables', () => {
  const monde = libre();
  poser(monde, 'M', 'saisie', { Light: couleur('#336699'), Dark: couleur('#336699') });
  const rendu = duGenre(monde, 'libre', controlesLibres, 'alias-attendu');
  assert.ok(rendu.some((ligne) => ligne.includes('M/saisie [Light,Dark]')), rendu.join('\n'));
});

// ---------- Pendant la vue ----------

const cran = (): Constat[] => unSeulRole(lire(ucm()).catalogue).filter(({ faits }) => faits.genre === 'cran');

test('cocher une case laisse la vue ouverte : la carte redessinée garde sa marque et le focus, sans recalcul', () => {
  const m = monter(ucm(), cran());
  m.bascules()[0]!.clic();
  const vueAvant = m.etat.vue;
  const calculs = m.actions.length;
  const avant = m.cartes()[0]!;
  const caseDeLaLigne = comme(avant.querySelectorAll('input').at(-1)!);
  caseDeLaLigne.focus();
  caseDeLaLigne.clic();
  assert.notEqual(m.cartes()[0], avant, 'la carte est redessinée');
  assert.equal(m.etat.vue, vueAvant);
  assert.equal(m.montrees().length, 1);
  assert.equal(m.bascules()[0]!.getAttribute('aria-pressed'), 'true');
  assert.equal(document.activeElement as unknown, m.cartes()[0]!.querySelectorAll('input').at(-1));
  assert.equal(m.actions.length, calculs, 'la désignation se calcule une fois par carte créée');
});

test('figer redessine : la bascule reste active, enfoncée et garde le focus', () => {
  const m = monter(ucm(), cran());
  m.bascules()[0]!.clic();
  m.bascules()[0]!.focus();
  for (const perimee of [true, false]) {
    m.tokens.poserLAttente(perimee ? { texte: '', structure: true, noms: false } : null);
    assert.equal(m.bascules()[0]!.disabled, false);
    assert.equal(m.bascules()[0]!.getAttribute('aria-pressed'), 'true');
    assert.equal(m.montrees().length, 1);
    assert.equal(document.activeElement as unknown, m.bascules()[0]);
  }
});

test('après Appliquer, la vue reste ouverte et montre la variable créée, la carte partie', () => {
  const constats = unSeulRole(lire(ucm()).catalogue).filter(({ faits }) => faits.genre === 'variable-absente');
  const m = monter(ucm(), constats);
  m.bascules()[0]!.clic();
  const { carte } = m.etat.vue!;
  comme(m.cartes()[0]!.querySelectorAll('input').at(-1)!).clic();
  comme(m.tokens.pied.querySelector('.btn-primary')).clic();
  const application = m.envoyes.find((message) => message.type === 'appliquer-structure')!;
  m.structure.recevoir({ type: 'structure-appliquee', demande: application.demande, ecrites: 1, sautees: [], sansAnnulation: [] });
  poserReleve(m.etat, ucm({ cree: true }).releve(2));
  m.app.rendre();
  m.relire([]);
  assert.equal(m.cartes().length, 0);
  assert.equal(m.etat.vue?.carte, carte);
  const { designation } = m.etat.vue!;
  assert.deepEqual(designation.sorte === 'variables' && designation.variables.map(({ id }) => id), ['T/primary/surface/hover']);
});

// ---------- Les styles ----------

const DOSSIERS = ['Mobile', 'Bureau'];
const style = (nom: string, plus: Partial<StyleDeTexteLu>): StyleDeTexteLu => ({ sorte: 'texte', id: `S:${nom}`, nom, liees: [], ...plus });
function typo(): Monde {
  const c = constructeur('Styles');
  c.collection('Y', 'Typo', DOSSIERS);
  c.collection('V', 'Teinte', ['m']);
  poser(c, 'Y', 'titre/taille', { Mobile: nombre(14), Bureau: nombre(18) }, 'FLOAT', { portees: ['FONT_SIZE'] });
  poser(c, 'Y', 'ombre/y', { Mobile: nombre(4), Bureau: nombre(4) }, 'FLOAT', { portees: ['EFFECT_FLOAT'] });
  return c;
}
const stylesLus = (lus: readonly StyleLocalLu[], monde = typo()): Constat[] =>
  controlerLesStyles({ styles: lus, catalogue: lire(monde, 'libre').catalogue, architecture: 'libre', choixDesJeux: SANS_CHOIX_DE_JEUX });
const ombre = (nom: string): StyleLocalLu => ({
  sorte: 'ombre', id: `S:${nom}`, nom, effets: [{ type: 'DROP_SHADOW', couleur: { r: 0.1, g: 0.2, b: 0.3, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'radius', 'spread', 'color'] }],
});

test('un style en dur : une bascule quand une variable est proposée, aucune sinon', () => {
  const avec = monter(typo(), stylesLus([style('Titre', { taille: 14 })]));
  assert.deepEqual(ouvertures(avec), ['Voir la variable | style | Y/titre/taille']);
  assert.equal(avec.etat.vue!.carte, `style:${stylesLus([style('Titre', { taille: 14 })])[0]!.id}`);
  const sans = monter(typo(), stylesLus([style('Titre', { taille: 99 })]));
  assert.equal(sans.cartes().length, 1);
  assert.deepEqual(sans.bascules(), []);
});

test('deux styles d’ombre groupés : une carte, une bascule, la clé du premier constat', () => {
  const constats = stylesLus([ombre('Mobile/Douce'), ombre('Bureau/Douce')]).filter(({ code }) => code === 'C95');
  assert.equal(constats.length, 2);
  const m = monter(typo(), constats);
  assert.equal(m.cartes().length, 1);
  assert.deepEqual(ouvertures(m), ['Voir la variable | style | Y/ombre/y']);
  assert.equal(m.etat.vue!.carte, `style:${constats[0]!.id}`);
});

test('figer un style : la bascule reste active, la carte redessinée « Garder tel quel » garde marque et focus', () => {
  // Un champ sans variable de même valeur rend la carte « à vérifier » : elle porte Garder tel quel, que `figer` grise.
  const monde = typo();
  const constats = stylesLus([style('Titre', { taille: 14, interligne: { unite: 'PIXELS', valeur: 77 } })], monde).filter(({ code }) => code === 'C95');
  const m = monter(monde, constats);
  assert.equal(m.cartes().length, 1);
  m.bascules()[0]!.clic();
  m.bascules()[0]!.focus();
  for (const perimee of [true, false]) {
    const avant = m.cartes()[0];
    m.tokens.poserLAttente(perimee ? { texte: '', structure: true, noms: false } : null);
    assert.notEqual(m.cartes()[0], avant);
    assert.equal(m.bascules()[0]!.disabled, false);
    assert.equal(m.bascules()[0]!.getAttribute('aria-pressed'), 'true');
    assert.equal(m.montrees().length, 1);
    assert.equal(document.activeElement as unknown, m.bascules()[0]);
  }
});

test('un style lié à une variable absente (C96) ouvre la variable locale proposée', () => {
  const lie = { champ: 'fontSize', variable: { id: 'perdue', cle: 'cle-perdue', nom: 'titre/taille', collection: 'Typo', type: 'FLOAT' as const, distante: false } };
  const constats = stylesLus([style('Titre', { liees: ['fontSize'], taille: 14, liaisons: [lie] })]);
  const m = monter(typo(), constats);
  assert.deepEqual(ouvertures(m), ['Voir la variable | style | Y/titre/taille']);
  assert.equal(m.etat.vue!.carte, 'style:C96:S:Titre');
});

test('un style associé à un mode ouvre les variables proposées', () => {
  const constats = stylesLus(DOSSIERS.map((dossier, i) => style(`${dossier}/Titre`, { taille: [14, 18][i] })));
  const m = monter(typo(), constats.filter(({ faits }) => faits.genre === 'style-du-mode'));
  assert.deepEqual(ouvertures(m), ['Voir la variable | styles | Y/titre/taille [Mobile,Bureau]']);
});

test('un champ hors du groupe, sa correction choisie, ouvre la variable liée et la proposée', () => {
  const { constats } = horsDuGroupe();
  const c = constructeur('Library');
  c.collection('R', 'Relief', ['jour', 'nuit']);
  for (const niveau of ['n1', 'n4']) c.variable(`id-${niveau}-etalement`, 'R', `ombres/${niveau}/etalement`, 'FLOAT', { jour: nombre(2), nuit: nombre(2) }, { cle: `${niveau}-etalement` });
  const repondus = constats.map((constat) => ({ ...constat, correction: { id: `corr:${constat.id}`, sorte: 'liaison' as const, cible: { style: 'S' }, avant: 'ombres/n4/etalement', apres: { nom: 'ombres/n1/etalement', collection: 'Relief', cle: 'n1-etalement' }, aRelire: { regle: '', avant: null } } }));
  const m = monter(c, repondus);
  const aCocher = m.cartes().filter((carte) => carte.querySelector('input'));
  assert.equal(aCocher.length, repondus.length);
  comme(aCocher[0]!.querySelector('.carte-constat-bascule')).clic();
  assert.match(m.etat.vue!.carte, /^style:/);
  const { designation } = m.etat.vue!;
  assert.equal(designation.sorte === 'variables' && designation.variables.length, 2);
});

// ---------- La liste virtuelle ----------

test('une liste virtuelle ne calcule que les cartes créées', () => {
  const lus = Array.from({ length: 120 }, (_, rang) => style(`D${rang}/Titre${rang}`, { taille: 14 }));
  const m = monter(typo(), stylesLus(lus).filter(({ code }) => code === 'C95'));
  assert.ok(m.actions.length > 0 && m.actions.length < 60, `${m.actions.length} boutons pour 120 cartes`);
  assert.equal(m.actions.length, m.bascules().length);
});
