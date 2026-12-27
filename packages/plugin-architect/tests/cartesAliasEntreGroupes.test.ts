/** Un alias vers l'autre groupe d'une paire : sa correction s'écrit, et ses gestes de garde rangent leurs exceptions. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat, Correction } from '../src/messages/commun';
import type { CatalogueDeReference, ChoixDePaire, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { atelierDEcriture } from './figmaDeTest';
import { traiterAvec, oublierLaLectureGardee } from '../src/sandbox/structure';
import { accesDeStructure } from './outils/accesDeStructure';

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
test('chaque lien gardé garde sa carte, et une lecture sans gardés n’en rend aucune', () => {
  const gardes = constats().slice(0, 3).map(c => ({ ...c, corrections: undefined, faits: { ...c.faits, garde: 'oui' } }));
  assert.equal(lireLesConstats(gardes, noms, true).length, 3);
  assert.equal(lireLesConstats(constats(), noms).length, 0, 'les cartes d’alias sont dans alias.ts');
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
