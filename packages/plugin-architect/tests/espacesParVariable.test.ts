/** Les retraits d'espaces passent par les cartes, l'écriture et l'historique ordinaires. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesEspaces, type CatalogueDeReference, type ChoixDesJeux, type ExceptionDeJeu } from '@ucm-kit/core/controles';
import { erreursDeCarte } from '@ucm-kit/core/referentiel';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { lireLesCorrections } from '../src/ui/structure/lecture';
import { carteDeModes } from '../src/ui/structure/carte';
import type { PluginMessage } from '../src/messages';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec } from '../src/sandbox/structure';
import { ACTIONS_DE_STRUCTURE } from '../src/ui/structure/carte';
import { lireLesConstats, textesDuTexteAvecEspace } from '../src/ui/structure/lecture';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

const valeurs = Object.fromEntries(['a', 'b', 'c', 'd'].map(mode => [mode, { valeur: 'Bold ' }]));
const catalogue: CatalogueDeReference = {
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'c', nom: 'Nuancier', role: null, etat: 'lue', modes: Object.keys(valeurs).map(id => ({ id, nom: id })) }],
  variables: [{ cle: 'v', nom: 'graisse/forte', collection: 'c', type: 'STRING', etat: 'presente', valeurs }],
};
const constats = () => controlerLesEspaces(catalogue, { champs: [], espaces: true, exceptions: [] });

test('Appliquer retire les espaces des quatre modes et Historique les remet', async () => {
  const corrections = constats().flatMap(c => c.corrections ?? []);
  assert.equal(corrections.length, 4);
  const atelier = atelierDEcriture({ locales: [{ id: 'v', key: 'v', name: 'graisse/forte', type: 'STRING', valuesByMode: Object.fromEntries(Object.keys(valeurs).map(m => [m, 'Bold '])) }] });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage };
  const resultat = await ecrireLaStructure(corrections, options);
  assert.deepEqual(resultat.sautees, []);
  assert.equal(resultat.ecrites.length, 4);
  assert.deepEqual(Object.values(atelier.variable('v')!.valuesByMode), ['Bold', 'Bold', 'Bold', 'Bold']);
  await annulerLeDernierLotDeStructure(options);
  assert.deepEqual(Object.values(atelier.variable('v')!.valuesByMode), ['Bold ', 'Bold ', 'Bold ', 'Bold ']);
});

test('une carte réunit les quatre corrections cochées et respecte la loi des cartes', () => {
  const cs = constats();
  const lecture = lireLesCorrections(cs.flatMap(c => c.corrections ?? []), { nom: () => null, cle: () => null }, cs);
  assert.equal(lecture.modes.length, 1);
  const [carte] = lecture.modes;
  assert.equal(carte.cocheeParDefaut, true);
  assert.equal(carte.lignes.length, 4);
  assert.deepEqual(erreursDeCarte(carteDeModes(carte, { inactif: false, cochees: new Set(carte.lignes.map(l => l.id)) })), []);
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;
const stockageDeTest = () => {
  const donnees = new Map<string, string>();
  return { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
};
const localeDeTest = (valeur: string) => ({ id: 'v', key: 'v', name: 'graisse/forte', type: 'STRING' as const, valuesByMode: Object.fromEntries(Object.keys(valeurs).map(m => [m, valeur])) });

test('l’écriture de l’écran relit le nom que le constat donne : la variable garde son nom de Figma, sans collection', async () => {
  const [constat] = constats();
  assert.equal(constat.faits.variable, 'graisse/forte');
  const atelier = atelierDEcriture({ locales: [localeDeTest('Bold ')] });
  const nomsLus = new Map((constat.corrections ?? []).map(({ id }) => [id, String(constat.faits.variable)] as const));
  const resultat = await ecrireLaStructure(constat.corrections ?? [], { api: atelier.api as unknown as ApiDeStructure, stockage: stockageDeTest(), nomsLus });
  assert.equal(resultat.ecrites.length, 4);
  assert.deepEqual(resultat.sautees, []);
});

test('un mode dont le texte a changé depuis l’analyse saute sa correction, les autres s’écrivent', async () => {
  const atelier = atelierDEcriture({ locales: [{ ...localeDeTest('Bold '), valuesByMode: { a: 'Bold ', b: 'Italic ', c: 'Bold ', d: 'Bold ' } }] });
  const resultat = await ecrireLaStructure(constats().flatMap(c => c.corrections ?? []), { api: atelier.api as unknown as ApiDeStructure, stockage: stockageDeTest() });
  assert.deepEqual(resultat.sautees.map(({ motif }) => motif), ['fait-faux']);
  assert.equal(resultat.ecrites.length, 3);
  assert.deepEqual(atelier.variable('v')!.valuesByMode, { a: 'Bold', b: 'Italic ', c: 'Bold', d: 'Bold' });
});

test('Historique ne touche pas un mode que le designer a retouché depuis l’écriture', async () => {
  const atelier = atelierDEcriture({ locales: [localeDeTest('Bold ')] });
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: stockageDeTest() };
  await ecrireLaStructure(constats().flatMap(c => c.corrections ?? []), options);
  atelier.variable('v')!.valuesByMode.b = 'Heavy';
  await annulerLeDernierLotDeStructure(options);
  assert.deepEqual(Object.values(atelier.variable('v')!.valuesByMode), ['Bold ', 'Heavy', 'Bold ', 'Bold ']);
});

/** Lit ce catalogue, garde la correction de ce rang du constat d'espace, puis relit. */
async function garderUneCorrection(lu: CatalogueDeReference, rang: number) {
  let choix: ChoixDesJeux = { champs: [], espaces: true, exceptions: [] };
  const gardees: ExceptionDeJeu[] = [];
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const traiter = traiterAvec(accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => lu, styles: async () => [], choixDesJeux: () => choix,
    garderUnEcartDeJeu: (_contexte, exception) => { gardees.push(exception); choix = { ...choix, exceptions: [...choix.exceptions, exception] }; return true; },
  }));
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const premiere = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const [constat] = premiere.constats.filter(({ faits }) => faits.genre === 'texte-avec-espace');
  await traiter({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: constat.corrections![rang].id }, contexte);
  const apres = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { constat, gardees, restants: apres.constats.filter(({ faits }) => faits.genre === 'texte-avec-espace') };
}

test('la carte offre Garder, et Garder range une exception par mode du constat', async () => {
  const cs = constats();
  const lecture = lireLesCorrections(cs.flatMap(c => c.corrections ?? []), { nom: () => null, cle: () => null }, cs);
  const carte = carteDeModes(lecture.modes[0], { inactif: false, cochees: new Set() });
  assert.deepEqual(carte.actions?.map(({ id, libelle }) => [id, libelle]), [[ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder cette espace']]);
  assert.equal(lecture.modes[0].jeu, true);
  const { constat, gardees, restants } = await garderUneCorrection(catalogue, 2);
  assert.equal(constat.corrections?.length, 4);
  assert.deepEqual(gardees.map((exception) => ('mode' in exception ? exception.mode : '')), ['a', 'b', 'c', 'd']);
  assert.deepEqual(gardees[0], { variable: 'Nuancier/graisse/forte', mode: 'a' });
  assert.deepEqual(restants, []);
});

test('Garder range chaque mode sous son nom entier, même quand ce nom contient une virgule', async () => {
  const lu: CatalogueDeReference = {
    ...catalogue, collections: [{ ...catalogue.collections[0], modes: [{ id: 'm1', nom: 'Clair, contrasté' }, { id: 'm2', nom: 'Sombre' }] }],
    variables: [{ ...catalogue.variables[0], valeurs: { m1: { valeur: ' Bold' }, m2: { valeur: ' Bold' } } }],
  };
  const { gardees, restants } = await garderUneCorrection(lu, 0);
  assert.deepEqual(gardees.map((exception) => ('mode' in exception ? exception.mode : '')), ['Clair, contrasté', 'Sombre']);
  assert.deepEqual(restants, []);
});

test('un texte fait d’espaces garde sa carte sans correction, avec son bouton Garder', () => {
  const vide: CatalogueDeReference = { ...catalogue, variables: [{ ...catalogue.variables[0], valeurs: { a: { valeur: ' ' }, b: { valeur: ' ' }, c: { valeur: ' ' }, d: { valeur: ' ' } } }] };
  const cs = controlerLesEspaces(vide, { champs: [], espaces: true, exceptions: [] });
  assert.equal(cs[0].corrections, undefined);
  const [carte] = lireLesConstats(cs, { nom: () => null, cle: () => null });
  assert.equal(carte.ecart, 'espace');
  assert.equal(carte.groupe, 'textes');
  assert.ok(carte.phrase.join('').includes('dans les modes a, b, c et d'));
});

test('un nom de mode qui porte une virgule reste entier dans la phrase', () => {
  const virgule: CatalogueDeReference = { ...catalogue, collections: [{ ...catalogue.collections[0], modes: [{ id: 'a', nom: 'Clair, contrasté' }, { id: 'b', nom: 'Sombre' }] }],
    variables: [{ ...catalogue.variables[0], valeurs: { a: { valeur: ' Fort' }, b: { valeur: 'Fort' } } }] };
  const [constat] = controlerLesEspaces(virgule, { champs: [], espaces: true, exceptions: [] });
  assert.match(textesDuTexteAvecEspace(constat).phrase, /dans le mode Clair, contrasté/);
});
