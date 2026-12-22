/** Les cartes d’alias entre groupes réunissent les variables qui citent la même cible et leurs gestes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat, Correction } from '../src/messages/commun';
import type { CatalogueDeReference, ChoixDePaire, VariableDuCatalogue } from '@ucm-kit/core/controles';
import type { DemandeDeStructure } from '../src/messages/structure';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import { monterStructure } from '../src/ui/structure';
import { lireLesConstats, lireLesCorrections } from '../src/ui/structure/lecture';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { atelierDEcriture } from './figmaDeTest';
import { traiterAvec, oublierLaLectureGardee } from '../src/sandbox/structure';
import { accesDeStructure } from './outils/accesDeStructure';

poserLeDom();
const noms = { nom: (cle: string) => `Thème/${cle}`, cle: () => null };
function constat(nom: string, cible = 'clair/texte/principal'): Constat {
  const id = `C63:${nom}:paire`;
  const jumeau = cible.replace('clair/', 'sombre/');
  const corrections: Correction[] = ['Défaut', 'Contraste'].map(mode => ({
    id: `${id}:${mode}`, sorte: 'alias-de-mode', cible: { variable: nom, mode }, avant: cible,
    apres: { cle: jumeau, nom: `Thème/${jumeau}`, collection: 'Thème' },
    aRelire: { axes: { mode }, avant: cible, regle: 'Citer le même chemin dans son groupe.' },
  }));
  return { id, code: 'C63', type: 'verifier', famille: 'liaisons', layers: [], variants: [], corrections,
    faits: { genre: 'alias-entre-groupes', collection: 'Thème', groupeA: 'clair', groupeB: 'sombre', groupe: 'sombre', autreGroupe: 'clair',
      variable: `Thème/${nom}`, cle: nom, cible: `Thème/${cible}`, exception: `alias:${nom}` } };
}
const constats = () => ['sombre/texte/a', 'sombre/texte/b', 'sombre/texte/c'].map(nom => constat(nom))
  .concat(constat('sombre/fond/carte', 'clair/fond/surface'));
function ecran(liste = constats()) {
  const element = () => document.createElement('div');
  const racine = element();
  const tokens = monterLePanneauDesTokens({ racine, nomenclature: { questions: element(), renommages: element(), remises: element() }, auChangement() {} });
  const envoyes: DemandeDeStructure[] = [];
  const structure = monterStructure({ pied: element(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille,
    { envoyer: message => envoyes.push(message), noms, ouvrirLaFiche() {}, horsUcm: () => true });
  structure.demander();
  structure.recevoir({ type: 'structure', demande: 1, constats: liste, corrections: liste.flatMap(c => c.corrections ?? []), ignores: { constats: [], roles: [] } });
  envoyes.length = 0;
  const cartes = () => comme(tokens.hote('alias')).querySelectorAll('.carte-constat');
  return { racine: comme(racine), tokens, envoyes, cartes };
}

test('quatre variables de deux composants donnent deux cartes, une ligne et une case par variable', () => {
  const b = ecran();
  assert.equal(b.cartes().length, 2);
  const premiere = b.cartes()[0];
  for (const nom of ['a', 'b', 'c']) assert.ok(premiere.textContent.includes(nom));
  const lecture = lireLesCorrections(constats().flatMap(c => c.corrections!), noms, constats());
  assert.equal(lecture.modes.length, 2);
  assert.deepEqual(lecture.modes[0].aliasEntreGroupes?.constats.map(c => c.faits.variable), ['Thème/sombre/texte/a', 'Thème/sombre/texte/b', 'Thème/sombre/texte/c']);
  assert.equal(lecture.modes[0].aliasEntreGroupes?.dossier, 'Thème/sombre/texte');
  assert.equal(lireLesConstats(constats(), noms).length, 0, 'les corrections ne doublent pas les constats');
});

test('la case de tête d’une carte arrive décochée et coche tous les modes de ses lignes, sans cocher l’autre composant', () => {
  const b = ecran();
  const cases = b.cartes()[0].querySelectorAll('input');
  assert.equal(cases.length, 4, 'la case de tête, puis une par ligne');
  assert.deepEqual(Array.from(cases, c => c.checked), [false, false, false, false]);
  cases[0].clic();
  comme(tokensBoutonAppliquer(b.tokens.pied)).clic();
  const application = b.envoyes.find(m => m.type === 'appliquer-structure');
  assert.ok(application && application.type === 'appliquer-structure');
  assert.deepEqual(application.ids, constats().slice(0, 3).flatMap(c => c.corrections!.map(({ id }) => id)));
});

test('une ligne arrive cochée quand son rendu ne change pas, et sa voisine non', () => {
  const liste = constats().slice(0, 2).map((c, rang) => ({ ...c, faits: { ...c.faits, renduIdentique: rang === 0 ? 'oui' : 'non' } }));
  const b = ecran(liste);
  assert.deepEqual(Array.from(b.cartes()[0].querySelectorAll('input'), c => c.checked), [false, true, false]);
});
const tokensBoutonAppliquer = (pied: HTMLElement) => comme(pied).querySelectorAll('button').find(b => b.classList.contains('btn-primary'))!;

test('les écarts déjà gardés conservent leur carte individuelle et leur geste de rétablissement', () => {
  const gardes = constats().slice(0, 3).map(c => ({ ...c, corrections: undefined, faits: { ...c.faits, garde: 'oui' } }));
  assert.equal(lireLesConstats(gardes, noms).length, 3);
});

for (const corrigeable of [true, false]) test(`Garder ce lien envoie un geste pour chacune des trois variables, avec corrections ${corrigeable}`, () => {
  const b = ecran(constats().map(c => corrigeable ? c : { ...c, corrections: undefined }));
  const garder = b.cartes()[0].querySelectorAll('button').find(bouton => bouton.textContent === 'Garder ce lien');
  assert.ok(garder);
  garder.clic();
  assert.deepEqual(b.envoyes.filter(m => m.type === 'garder-un-ecart-de-paire').map(m => m.constat), constats().slice(0, 3).map(c => c.id));
});

test('Appliquer remplace un alias existant hors UCM par le chemin jumeau', async () => {
  const c = constat('sombre/texte/a');
  const b = atelierDEcriture({ declaration: '', collections: [{ id: 'theme', name: 'Thème', modes: ['Défaut', 'Contraste'] }], locales: [
    { id: 'source', key: 'sombre/texte/a', name: 'sombre/texte/a', collection: 'theme', valuesByMode: { 'theme:Défaut': { type: 'VARIABLE_ALIAS', id: 'clair' } } },
    { id: 'clair', key: 'clair/texte/principal', name: 'clair/texte/principal', collection: 'theme', valuesByMode: {} },
    { id: 'sombre', key: 'sombre/texte/principal', name: 'sombre/texte/principal', collection: 'theme', valuesByMode: {} },
  ] });
  const correction = { ...c.corrections![0], cible: { variable: 'sombre/texte/a', mode: 'theme:Défaut' } };
  const resultat = await ecrireLaStructure([correction], { api: b.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(b.api as unknown as PluginAPI) });
  assert.deepEqual(resultat.ecrites, [correction.id]);
  assert.ok(b.journal.includes('mode:source:theme:Défaut:sombre'));
});

test('trois gestes de garde reçus ensemble rangent les trois exceptions', async () => {
  oublierLaLectureGardee();
  const cibles = ['clair/texte/principal', 'sombre/texte/principal', 'clair/fond/surface', 'sombre/fond/surface'];
  const variable = (cle: string, alias?: string): VariableDuCatalogue => ({ cle, nom: cle, type: 'COLOR', etat: 'presente', collection: 'theme',
    valeurs: { m: alias ? { alias } : { valeur: { r: 0.3, g: 0.5, b: 0.7, a: 1 } } } });
  const catalogue: CatalogueDeReference = { version: 1, library: null, architecture: 'libre',
    collections: [{ cle: 'theme', nom: 'Thème', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Défaut' }] }],
    variables: [...cibles.map(cle => variable(cle)), ...constats().map(c => variable(String(c.faits.cle), c.corrections![0].avant!))] };
  let paire: ChoixDePaire = { collection: 'Thème', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };
  const traiter = traiterAvec(accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue, choixDePaires: () => [paire],
    garderUnEcart: (_contexte, ecart) => { paire = { ...paire, exceptions: [...paire.exceptions, ecart.exception] }; return true; } }));
  const messages: { type: string; constats?: readonly Constat[] }[] = [];
  const contexte = { figma: {} as PluginAPI, envoyer: (m: { type: string }) => messages.push(m), surveillerLeDocument() {} };
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const premiere = messages.find(m => m.type === 'structure')!;
  const liens = premiere.constats!.filter(c => c.faits.genre === 'alias-entre-groupes' && c.faits.cible === 'Thème/clair/texte/principal');
  assert.equal(liens.length, 3);
  await Promise.all(liens.map((c, i) => traiter({ type: 'garder-un-ecart-de-paire', demande: i + 2, constat: c.id }, contexte)));
  assert.deepEqual([...paire.exceptions].sort(), liens.map(c => String(c.faits.exception)).sort());
  oublierLaLectureGardee();
});
