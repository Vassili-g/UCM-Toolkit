/**
 * P60, lot 5.4 : le bouton des cartes de noms (renommages, questions, noms publiés) vers le tableau des variables. L'écran est monté
 * avec sa vraie coquille et la vraie application ; le banc répond à la main aux demandes de pages de noms. Chaque variable a une clé
 * différente de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { DemandeDeNomenclature, Bilan, GroupeVue, LigneVue, QuestionVue, TermeVue } from '../src/messages/nomenclature';

import { comme, poserLeDom, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

const DU_NAVIGATEUR: Record<string, unknown> = {
  CSS: { escape: (texte: string) => texte }, requestAnimationFrame: () => 0,
  HTMLElement: comme(document.createElement('div')).constructor, MutationObserver: class { observe(): void {} },
};
for (const [nom, valeur] of Object.entries(DU_NAVIGATEUR)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import { creerApplication, type Zone } from '../src/ui/application';
import { etatInitial, poserReleve } from '../src/ui/etat';
import { monterAAppliquer } from '../src/ui/nomenclature/aAppliquer';
import { monterATrancher } from '../src/ui/nomenclature/aTrancher';
import { creerCoquille } from '../src/ui/nomenclature/coquille';
import { TEXTES as TEXTES_DE_NOMS } from '../src/ui/textes/nomenclature';
import { estDansLaCollection } from '../src/ui/tokens/designationDesNoms';
import { creerLienVersLeTableau } from '../src/ui/tokens/lienVersLeTableau';
import { constructeur, couleur } from './fixtures';

const { bilans } = require('../galerie/nomenclature/donnees.cjs') as { bilans: { travail: Bilan } };

// ---------- Le relevé et le bilan ----------

/** `theme` est analysée par Nomenclature, `primitives` non. */
const ANALYSEE = 'C1';
const ECARTEE = 'C2';

const gros = Array.from({ length: 212 }, (_vide, rang) => `gros/n${rang}`);
const petit = Array.from({ length: 10 }, (_vide, rang) => `petit/n${rang}`);
const DE_LA_QUESTION = ['a/gap', 'a/space', 'a/contrashovered', 'a/StressTest/fill', 'a/stress/fill', 'a/Rond é'];
const HORS_ANALYSE = ['b/gap', 'b/space'];

function releve(revision = 1) {
  const c = constructeur('Noms');
  c.collection(ANALYSEE, 'theme', ['m']);
  c.collection(ECARTEE, 'primitives', ['m']);
  const poser = (collection: string, nom: string) => c.variable(`v:${nom}`, collection, nom, 'COLOR', { m: couleur('#FFFFFF') }, { cle: `cle:${nom}` });
  [...gros, ...petit, ...DE_LA_QUESTION].forEach((nom) => poser(ANALYSEE, nom));
  HORS_ANALYSE.forEach((nom) => poser(ECARTEE, nom));
  return c.releve(revision);
}

const variable = (nom: string): string => JSON.stringify(['variable', `v:${nom}`]);
const laCollection = (id: string): string => JSON.stringify(['collection', id]);
const ligne = (nom: string, aussi: readonly string[] = []): LigneVue => ({ id: variable(nom), ancien: nom, nouveau: `x/${nom}`, marques: [0], aussi });

interface Groupe { readonly vue: GroupeVue; readonly lignes: readonly LigneVue[] }

function groupe(cle: string, lignes: readonly LigneVue[], plus: Partial<GroupeVue> = {}): Groupe {
  const collections = lignes.filter(({ id }) => id.startsWith('["collection"')).length;
  return { lignes, vue: { ...bilans.travail.groupes[0]!, cle, variables: lignes.length - collections, collections, aussiDEcriture: 0, apercu: lignes.slice(0, 3), ...plus } };
}

const terme = (mot: string, nombre: number): TermeVue => ({ mot, nombre, ucm: false, exemples: [] });
const PAIRE: QuestionVue = { type: 'paire', cle: 'paire:gap|space', indice: 'synonymes', termes: [terme('gap', 1), terme('space', 1)], propose: 0, cibleCommune: null, effet: null };
const FAUTE: QuestionVue = { type: 'ecriture-du-terme', cle: 'ecriture:contrashovered', indice: 'faute', terme: terme('contrashovered', 1), proposition: ['contrasthovered'], reference: null, effet: null };
const DEUX_MOTS: QuestionVue = { type: 'ecriture-du-terme', cle: 'ecriture:stress-test', indice: 'mots-colles', terme: terme('stress-test', 1), proposition: ['stress', 'test'], reference: null, effet: null };
const COLLECTION: QuestionVue = { type: 'collection', cle: `collection:${laCollection(ANALYSEE)}`, nom: 'theme', nombre: 1, proposee: null };

interface Fixture {
  readonly groupes?: readonly Groupe[];
  readonly questions?: readonly QuestionVue[];
  readonly nomsPublies?: Bilan['nomsPublies'];
}

function bilanDe({ groupes = [], questions = [], nomsPublies }: Fixture, generation: number): Bilan {
  return {
    ...bilans.travail, generation, architecture: 'ucm', groupes: groupes.map(({ vue }) => vue), questions, plusTard: [], autresPistes: 0,
    bloques: [], protections: [], proteges: 0, ecriture: { ...bilans.travail.ecriture, signalerNomsPublies: nomsPublies !== undefined }, nomsPublies,
    collections: [
      { id: ANALYSEE, nom: 'theme', nombre: 230, analysee: true, protegees: 0 },
      { id: ECARTEE, nom: 'primitives', nombre: 2, analysee: false, protegees: 0 },
    ],
  };
}

// ---------- Le banc ----------

type DemandeDeLignes = Extract<DemandeDeNomenclature, { type: 'lignes' }>;

function banc(fixture: Fixture, { avecReleve = true } = {}) {
  const etat = etatInitial();
  if (avecReleve) poserReleve(etat, releve());
  const annonces: string[] = [];
  const branchements = { lien: null as null | { apresRendu(): void } };
  const app = creerApplication(etat, () => ({
    rendre: (_zones: readonly Zone[]) => branchements.lien?.apresRendu(),
    montrerDansLaTable: () => {},
    direAuLecteur: (texte: string) => annonces.push(texte),
  }) as never);
  const lien = creerLienVersLeTableau(app);
  branchements.lien = lien;
  const tableau = { lien, index: () => etat.index };
  const envois: DemandeDeNomenclature[] = [];
  const coquille = creerCoquille(document.createElement('div'), (message) => envois.push(message as DemandeDeNomenclature), { poignee: false });
  coquille.tokens.lierLeTableau(tableau);
  const appartient = (identite: string, collection: string): boolean => estDansLaCollection(identite, collection, etat.index);
  const reserve = monterAAppliquer(coquille, { appartient, tableau });
  monterATrancher(coquille, tableau);
  const groupes = fixture.groupes ?? [];
  let generation = 0;

  function analyser(autre: Fixture = fixture): void {
    generation += 1;
    const demande = coquille.frontiere.analyser();
    coquille.frontiere.recevoir({ type: 'bilan', demande, bilan: bilanDe(autre, generation) });
  }
  analyser();

  const demandes = (): DemandeDeLignes[] => envois.filter((message): message is DemandeDeLignes => message.type === 'lignes');
  const servies = new Set<number>();
  /** Répond à la plus ancienne demande de page qui attend ; `false` quand aucune n'attend. */
  function servirUnePage(): boolean {
    const demande = demandes().find(({ demande: numero }) => !servies.has(numero));
    if (!demande) return false;
    servies.add(demande.demande);
    const lignes = groupes.find(({ vue }) => vue.cle === demande.groupe)!.lignes;
    coquille.frontiere.recevoir({ type: 'lignes', demande: demande.demande, generation: demande.generation, groupe: demande.groupe, debut: demande.debut, total: lignes.length, lignes: lignes.slice(demande.debut, demande.debut + 50) });
    return true;
  }
  function refuserLaPage(): void {
    const demande = demandes().find(({ demande: numero }) => !servies.has(numero))!;
    servies.add(demande.demande);
    coquille.frontiere.recevoir({ type: 'erreur', demande: demande.demande, code: 'echec' });
  }

  const renommages = (): ElementDeTest[] => comme(coquille.panneaux.aAppliquer.contenu).querySelectorAll('.carte');
  const questions = (): ElementDeTest[] => comme(coquille.panneaux.aTrancher.contenu).querySelectorAll('.carte.question');
  const designes = (): string[] => {
    const designation = etat.vue?.designation;
    return designation?.sorte === 'variables' ? designation.variables.map(({ nom }) => nom).sort() : [];
  };
  return { etat, app, lien, coquille, reserve, envois, annonces, analyser, demandes, servirUnePage, refuserLaPage, renommages, questions, designes };
}

const bascule = (carte: ElementDeTest): ElementDeTest | null => carte.querySelector('.carte-constat-bascule');
const libelle = (carte: ElementDeTest): string | null => bascule(carte)?.textContent ?? null;
const cliquer = (carte: ElementDeTest): void => bascule(carte)!.clic();
const montree = (carte: ElementDeTest): [boolean, string | null] => [carte.classList.contains('carte-constat-montree'), bascule(carte)!.getAttribute('aria-pressed')];

// ---------- Les renommages ----------

test('un renommage de 212 noms annonce son total dès la création de la carte, sans lire de page', () => {
  const { renommages, demandes } = banc({ groupes: [groupe('gros', gros.map((nom) => ligne(nom)))] });
  assert.equal(libelle(renommages()[0]!), 'Voir les 212 variables');
  assert.equal(bascule(renommages()[0]!)!.getAttribute('aria-label'), 'Voir les 212 variables dans le tableau : gros/n0 et 211 autres');
  assert.deepEqual(demandes(), []);
});

test('l’appui lit les pages de ce seul groupe, une seule fois, et le tableau se complète à chaque page sans nouvelle vue ni annonce', () => {
  const groupes = [groupe('gros', gros.map((nom) => ligne(nom))), groupe('petit', petit.map((nom) => ligne(nom)))];
  const { etat, renommages, demandes, servirUnePage, designes, annonces } = banc({ groupes });
  const carte = renommages()[0]!;
  const bouton = bascule(carte)!;
  cliquer(carte);
  assert.equal(etat.vue?.carte, 'nom:gros');
  assert.equal(designes().length, 3, 'les trois noms du bilan');
  assert.equal(annonces.length, 1);
  assert.match(annonces[0]!, /212/);

  cliquer(carte);
  cliquer(carte);
  assert.deepEqual(demandes().map(({ groupe: cle, debut }) => [cle, debut]), [['gros', 0]], 'un appui pendant la lecture n’en lance pas une autre');

  const vue = etat.vue;
  const annoncees = annonces.length;
  servirUnePage();
  assert.equal(designes().length, 50);
  assert.equal(etat.vue, vue, 'la vue reste le même objet : le tableau ne redéfile pas');
  assert.equal(libelle(renommages()[0]!), 'Voir les 212 variables');
  assert.equal(bascule(renommages()[0]!), bouton, 'le bouton garde son nœud');
  while (servirUnePage());
  assert.equal(designes().length, 212);
  assert.equal(libelle(carte), 'Voir les 212 variables');
  assert.equal(annonces.length, annoncees);
  assert.deepEqual(demandes().map(({ groupe: cle, debut }) => [cle, debut]), [['gros', 0], ['gros', 50], ['gros', 100], ['gros', 150], ['gros', 200]]);

  cliquer(carte);
  assert.equal(etat.vue, null);
  cliquer(carte);
  assert.equal(designes().length, 212);
  assert.equal(demandes().length, 5, 'le groupe est lu une fois');
});

test('une page qui échoue laisse dans la vue ce qui est lu', () => {
  const { etat, renommages, demandes, servirUnePage, refuserLaPage, designes } = banc({ groupes: [groupe('gros', gros.map((nom) => ligne(nom)))] });
  cliquer(renommages()[0]!);
  servirUnePage();
  refuserLaPage();
  assert.equal(etat.vue?.carte, 'nom:gros');
  assert.equal(designes().length, 50);
  assert.equal(libelle(renommages()[0]!), 'Voir les 212 variables');
  assert.equal(demandes().length, 2);
});

test('une vue ouverte sur une carte qu’un nouveau bilan recrée lit son groupe et se complète', () => {
  const groupes = [groupe('petit', petit.map((nom) => ligne(nom)))];
  const { etat, renommages, analyser, servirUnePage, designes } = banc({ groupes });
  cliquer(renommages()[0]!);
  while (servirUnePage());
  analyser();
  assert.deepEqual(montree(renommages()[0]!), [true, 'true']);
  assert.equal(designes().length, 10, 'la carte neuve ne réduit pas la vue à ses trois noms');
  while (servirUnePage());
  assert.equal(designes().length, 10);
  assert.equal(etat.vue?.carte, 'nom:petit');
});

test('un renommage de collection désigne la collection, et un nom que le relevé ignore n’est pas désigné', () => {
  const collectionSeule = groupe('col', [{ id: laCollection(ANALYSEE), ancien: 'theme', nouveau: 'themes', marques: [0], aussi: [] }]);
  const perimee = groupe('perime', [ligne('a/gap'), ligne('disparue')]);
  const { renommages } = banc({ groupes: [collectionSeule, perimee] });
  assert.equal(libelle(renommages()[0]!), 'Voir la collection');
  assert.equal(libelle(renommages()[1]!), 'Voir la variable', 'deux noms, une variable connue : le total des noms cède au compte lu');
});

test('un nom partagé ne compte que dans la carte qui décide sa case', () => {
  const groupes = [groupe('premier', [ligne('a/gap')]), groupe('second', [ligne('a/gap', ['premier']), ligne('a/space', ['premier'])])];
  const { renommages, etat } = banc({ groupes });
  assert.equal(libelle(renommages()[0]!), 'Voir la variable');
  assert.equal(bascule(renommages()[1]!), null, 'aucun nom ne lui revient : pas de bouton');
  assert.equal(etat.vue, null);
});

test('sous le filtre d’une collection, le bouton désigne les noms que la carte montre', () => {
  const noms = [...petit, ...HORS_ANALYSE];
  const { coquille, renommages, servirUnePage, designes } = banc({ groupes: [groupe('mixte', noms.map((nom) => ligne(nom)))] });
  assert.equal(libelle(renommages()[0]!), 'Voir les 12 variables');
  coquille.poserLeFiltre({ id: ECARTEE, nom: 'primitives' });
  while (servirUnePage());
  assert.equal(libelle(renommages()[0]!), 'Voir les 2 variables');
  cliquer(renommages()[0]!);
  assert.deepEqual(designes(), HORS_ANALYSE);
});

test('la carte montrée est cernée et sa bascule enfoncée ; un second appui ferme, et l’appui ne coche ni ne déplie', () => {
  const { etat, renommages } = banc({ groupes: [groupe('petit', petit.map((nom) => ligne(nom))), groupe('autre', [ligne('a/gap')])] });
  const [carte, autre] = renommages() as [ElementDeTest, ElementDeTest];
  const caseACocher = carte.querySelector('input')!;
  const tete = (): string | null => carte.querySelector('.tete-bouton')!.getAttribute('aria-expanded');
  const deplie = tete();
  cliquer(carte);
  assert.deepEqual(montree(carte), [true, 'true']);
  assert.deepEqual(montree(autre), [false, 'false']);
  assert.equal(caseACocher.checked, false);
  assert.equal(tete(), deplie);
  cliquer(autre);
  assert.deepEqual([montree(carte), montree(autre)], [[false, 'false'], [true, 'true']]);
  cliquer(autre);
  assert.equal(etat.vue, null);
  assert.deepEqual(montree(autre), [false, 'false']);
});

test('pendant une vue, un renommage coché garde son nom neuf et son lien vers la carte', () => {
  const { reserve, renommages, servirUnePage } = banc({ groupes: [groupe('petit', petit.map((nom) => ligne(nom)))] });
  renommages()[0]!.querySelector('input')!.clic();
  const affiche = () => reserve.de('v:petit/n0');
  cliquer(renommages()[0]!);
  while (servirUnePage());
  assert.equal(affiche()?.nouveau, 'x/petit/n0');
  assert.deepEqual([...affiche()!.cartes.values()], ['petit']);
});

test('le relevé qui arrive après le bilan donne leur bouton aux cartes déjà là', () => {
  const { etat, app, renommages, questions } = banc({ groupes: [groupe('petit', petit.map((nom) => ligne(nom)))], questions: [PAIRE] }, { avecReleve: false });
  assert.equal(bascule(renommages()[0]!), null);
  assert.equal(bascule(questions()[0]!), null);
  poserReleve(etat, releve());
  app.rendre(['table']);
  assert.equal(libelle(renommages()[0]!), 'Voir les 10 variables');
  assert.equal(libelle(questions()[0]!), 'Voir les 2 variables');
});

// ---------- La vue complétée ----------

test('`completer` ne touche ni une vue fermée ni la vue d’une autre carte', () => {
  const { etat, app, lien } = banc({});
  const designation = { sorte: 'variables', variables: [{ id: 'v:a/gap', collection: ANALYSEE, nom: 'a/gap', modes: [] }] } as const;
  const autre = { sorte: 'variables', variables: [{ id: 'v:a/space', collection: ANALYSEE, nom: 'a/space', modes: [] }] } as const;
  lien.completer('nom:x', autre);
  app.completerLaVue('nom:x', autre);
  assert.equal(etat.vue, null);
  lien.basculer('constat:1', designation);
  lien.completer('nom:x', autre);
  app.completerLaVue('nom:x', autre);
  assert.deepEqual(etat.vue!.designation, designation);
});

// ---------- Les questions ----------

test('une question désigne les variables de ses termes, des seules collections analysées', () => {
  const { etat, questions, designes } = banc({ questions: [PAIRE, FAUTE, DEUX_MOTS, COLLECTION] });
  const [paire, faute, deuxMots, collection] = questions() as [ElementDeTest, ElementDeTest, ElementDeTest, ElementDeTest];
  assert.deepEqual([libelle(paire), libelle(faute), libelle(deuxMots), libelle(collection)], ['Voir les 2 variables', 'Voir la variable', 'Voir la variable', 'Voir la collection']);
  cliquer(paire);
  assert.equal(etat.vue?.carte, `nom:${PAIRE.cle}`);
  assert.deepEqual(designes(), ['a/gap', 'a/space']);
  assert.deepEqual(montree(paire), [true, 'true']);
  cliquer(deuxMots);
  assert.deepEqual(designes(), ['a/StressTest/fill']);
  cliquer(deuxMots);
  assert.equal(etat.vue, null);
  assert.deepEqual(montree(deuxMots), [false, 'false']);
});

test('une question n’écrit plus de lien qui recherche un texte', () => {
  const { questions } = banc({ questions: [PAIRE, FAUTE] });
  for (const carte of questions()) assert.deepEqual(carte.querySelectorAll('.question-proposition .meta button'), []);
});

test('la saisie d’un autre terme garde le bouton de sa question et son état', () => {
  const { questions } = banc({ questions: [PAIRE] });
  cliquer(questions()[0]!);
  questions()[0]!.querySelectorAll('button').find((bouton) => bouton.textContent === TEXTES_DE_NOMS.autreTerme)!.clic();
  const saisie = questions()[0]!;
  assert.ok(saisie.querySelector('input'));
  assert.equal(libelle(saisie), 'Voir les 2 variables');
  assert.deepEqual(montree(saisie), [true, 'true']);
});

test('après un refus, le focus va à la première action de la carte, non au bouton du tableau', () => {
  const { coquille, envois, questions } = banc({ questions: [PAIRE] });
  questions()[0]!.querySelector('.question-pied button')!.clic();
  const reponse = envois.find((message) => message.type === 'noms-repondre')!;
  coquille.frontiere.recevoir({ type: 'refus', demande: reponse.demande, conflits: [] });
  const carte = questions()[0]!;
  assert.equal(document.activeElement, carte.querySelector('.question-pied button') as unknown as Element);
});

// ---------- Les noms publiés ----------

test('un nom publié désigne sa variable', () => {
  const nom = 'a/Rond é';
  const { etat, coquille, designes } = banc({ nomsPublies: [{ id: variable(nom), nom, publie: 'a/rond-', sorte: 'caracteres' }] });
  const carte = comme(coquille.panneaux.constats.contenu).querySelectorAll('.carte-constat').find((candidate) => candidate.textContent.includes(nom))!;
  assert.equal(libelle(carte), 'Voir la variable');
  cliquer(carte);
  assert.equal(etat.vue?.carte, `nom:nom-publie:${variable(nom)}`);
  assert.deepEqual(designes(), [nom]);
  assert.deepEqual(montree(carte), [true, 'true']);
  cliquer(carte);
  assert.equal(etat.vue, null);
});

test('le refus de « Ajouter la règle » dit pourquoi au designer', () => {
  const envois: DemandeDeNomenclature[] = [];
  const coquille = creerCoquille(document.createElement('div'), (message) => envois.push(message as DemandeDeNomenclature), { poignee: false });
  const aTrancher = monterATrancher(coquille, null);
  const demande = coquille.frontiere.analyser();
  coquille.frontiere.recevoir({ type: 'bilan', demande, bilan: { ...bilans.travail, generation: 1, questions: [], plusTard: [], autresPistes: 0 } });

  aTrancher.poserLesReglesRecues([{ ancien: 'gap', nouveau: 'space', composant: 'Bouton', exemple: { ancien: 'button/gap', nouveau: 'button/space' } }]);
  const contenu = comme(coquille.panneaux.aTrancher.contenu);
  const ajouter = contenu.querySelectorAll('button').find((bouton) => bouton.textContent === TEXTES_DE_NOMS.reglesRecues.ajouter);
  assert.ok(ajouter, 'la carte de la règle reçue porte « Ajouter la règle »');
  ajouter.clic();

  const geste = envois.filter((message) => message.type === 'regle').at(-1) as { demande: number } | undefined;
  assert.ok(geste, 'le clic envoie un geste regle');
  coquille.frontiere.recevoir({ type: 'refus', demande: geste.demande, conflits: [{ type: 'deja-remplace', remplace: 'gap', par: 'gutter' }] });

  const rendu = contenu.querySelectorAll('button').find((bouton) => bouton.textContent === TEXTES_DE_NOMS.reglesRecues.ajouter);
  assert.ok(rendu && !rendu.disabled, 'le refus a été traité : la carte revient, son bouton actif');
  const alertes = contenu.querySelectorAll('.etat-erreur').filter((element: ElementDeTest) => !element.hidden && element.textContent.trim() !== '');
  const cartesDeConflit = contenu.querySelectorAll('.question-alerte');
  assert.ok(alertes.length > 0 || cartesDeConflit.length > 0, 'le refus produit un message ou une carte de conflit visible');
});
