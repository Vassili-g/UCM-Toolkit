/**
 * P46, lot 5.7-D : comparer deux groupes d'une collection en structure libre, de la proposition de l'onglet Library aux cartes du mode
 * Tokens et à leurs exceptions. Collections Mode et Composants, groupes clair et sombre, noms et valeurs inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, ChoixDePaire, Constat, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { lireLesChoixDePairesRanges } from '../src/ecriture/configuration';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, journalDesChangements, curseurDeLAnalyse, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { ACCES_DE_FIGMA, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeConstatDeStructure, ACTIONS_DE_STRUCTURE } from '../src/ui/structure/carte';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { bancDeLaConfiguration, envoyes, figmaLibre } from './outils/configurationDeTest';
import { lireLaStructureDeBoutEnBout } from './outils/structureDeBoutEnBout';

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const CLE_DES_PAIRES = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.pairesDeGroupes}`;
const paire = { collection: 'Mode', a: 'clair', b: 'sombre' };
const comparer: ChoixDePaire = { ...paire, choix: 'comparer', exceptions: [] };

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

// ---------- Le sandbox : proposer, ranger, périmer ----------

const nomsDuGroupe = (groupe: string, nombre: number, ...plus: string[]) => [...Array.from({ length: nombre }, (_, rang) => `${groupe}/n${String(rang + 1).padStart(2, '0')}`), ...plus.map((nom) => `${groupe}/${nom}`)];

/** Un fichier sans déclaration UCM : Mode a 24 noms en commun sur 26 entre clair et sombre, et sombre/couleur est un alias de clair/n01. */
function fichierLibre(donnees = new Map<string, string>()) {
  const noms = [...nomsDuGroupe('clair', 25), ...nomsDuGroupe('sombre', 24, 'extra')];
  const { port } = portDeTest(
    [collectionFigma('m1', 'Mode', ['Valeur'], noms.map((nom) => `v:${nom}`))],
    noms.map((nom) => variableFigma(`v:${nom}`, 'm1', nom, 'COLOR', { 'm1:Valeur': nom === 'sombre/n02' ? alias('v:clair/n01') : BLEU })),
  );
  const { contexte, messages, figma } = figmaLibre(port, donnees);
  const derniere = () => messages.filter((message) => message.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  return { contexte, donnees, messages, derniere, figma };
}

test('lire-regles-d-alias propose la paire de groupes avec ses noms en commun, sans choix au départ', async () => {
  const b = fichierLibre();
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().paires, [{ ...paire, communs: 24, union: 26 }]);
  assert.deepEqual(b.derniere().choixDePaires, []);
});

test('ranger-choix-de-paire range le choix à la racine, garde les écarts déjà gardés, et seul un changement effectif périme l’analyse', async () => {
  const b = fichierLibre(new Map([[CLE_DES_PAIRES, JSON.stringify([{ ...comparer, exceptions: ['nom:sombre/extra'] }])]]));
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  await traiter({ type: 'ranger-choix-de-paire', ...paire, choix: 'independants' }, b.contexte);
  assert.deepEqual(lireLesChoixDePairesRanges(b.figma), [{ ...paire, choix: 'independants', exceptions: ['nom:sombre/extra'] }]);
  assert.deepEqual(b.derniere().choixDePaires, [{ ...paire, choix: 'independants', exceptions: ['nom:sombre/extra'] }]);
  assert.equal(b.derniere().paires, undefined);
  const ecritures = () => journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine);
  assert.deepEqual(ecritures(), ['configuration']);
  await traiter({ type: 'ranger-choix-de-paire', ...paire, choix: 'independants' }, b.contexte);
  assert.deepEqual(ecritures(), ['configuration']);
  await traiter({ type: 'ranger-choix-de-paire', collection: 'Mode', a: 'sombre', b: 'clair', choix: 'comparer' }, b.contexte);
  assert.equal(lireLesChoixDePairesRanges(b.figma)[0].choix, 'comparer');
  assert.deepEqual(ecritures(), ['configuration', 'configuration']);
});

test('un choix rangé dont un groupe n’existe plus reste rangé et ne propose rien', async () => {
  const rangee = { collection: 'Mode', a: 'clair', b: 'disparu', choix: 'comparer', exceptions: [] };
  const b = fichierLibre(new Map([[CLE_DES_PAIRES, JSON.stringify([rangee])]]));
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().choixDePaires, [rangee]);
  assert.deepEqual(b.derniere().paires!.map(({ b: groupe }) => groupe), ['sombre']);
});

test('en structure UCM, la lecture ne propose aucune paire et le choix ne se range pas', async () => {
  const b = fichierLibre(new Map([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, texteDeLArchitectureDuFichier(true)]]));
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().paires, []);
  await traiter({ type: 'ranger-choix-de-paire', ...paire, choix: 'comparer' }, b.contexte);
  assert.equal(b.donnees.get(CLE_DES_PAIRES), undefined);
});

// ---------- Le mode Tokens : les constats et leurs exceptions ----------

const unMode = [{ id: 'm', nom: 'Valeur' }];
const variable = (cle: string, nom: string, valeurs: VariableDuCatalogue['valeurs'] = { m: { valeur: BLEU } }): VariableDuCatalogue => ({ cle, nom, collection: 'Mode', type: 'COLOR', etat: 'presente', valeurs });
const catalogue = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [{ cle: 'Mode', nom: 'Mode', role: null, modes: unMode, etat: 'lue' }],
  variables: [
    variable('c-primaire', 'clair/primaire'), variable('s-primaire', 'sombre/primaire'),
    variable('c-debut', 'clair/degrade/debut'), variable('s-debut', 'sombre/degrade/debut', { m: { alias: 'c-primaire' } }),
    variable('c-puce', 'clair/puce/non-choisie'), variable('s-puce', 'sombre/puce/inactive'),
  ],
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;

async function lire(plus: Partial<Acces>, figma: PluginAPI = {} as PluginAPI) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue(), ...plus });
  await traiterAvec(acces)({ type: 'lire-structure', demande: 1 }, contexte);
  const message = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { message, traiter: async (demande: Parameters<ReturnType<typeof traiterAvec>>[0]) => { messages.length = 0; await traiterAvec(acces)(demande, contexte); return [...messages]; } };
}

const ecarts = (message: Structure): Constat[] => message.constats.filter(({ faits }) => faits.genre === 'alias-entre-groupes' || faits.genre === 'nom-d-un-seul-cote');

test('sans choix ou à « Indépendants », le mode Tokens ne dit rien ; à « Comparer », il corrige l’alias vers le chemin jumeau', async () => {
  assert.deepEqual(ecarts((await lire({ choixDePaires: () => [] })).message), []);
  assert.deepEqual(ecarts((await lire({ choixDePaires: () => [{ ...comparer, choix: 'independants' }] })).message), []);
  const { message } = await lire({ choixDePaires: () => [comparer] });
  assert.deepEqual(ecarts(message).map(({ faits }) => [faits.genre, faits.variable]).sort(), [
    ['alias-entre-groupes', 'Mode/sombre/degrade/debut'], ['nom-d-un-seul-cote', 'Mode/clair/puce/non-choisie'], ['nom-d-un-seul-cote', 'Mode/sombre/puce/inactive'],
  ]);
  assert.deepEqual(message.corrections.map(({ cible, apres }) => [cible, apres.cle]), [[{ variable: 's-debut', mode: 'm' }, 's-primaire']]);
});

test('Garder range l’exception de l’écart par l’accès, relit la structure et la carte disparaît', async () => {
  let rangees: readonly ChoixDePaire[] = [comparer];
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({
    choixDePaires: () => rangees,
    garderUnEcart: (_contexte, ecart) => { demandes.push(ecart); rangees = [{ ...comparer, exceptions: [ecart.exception] }]; return true; },
  });
  const alias_ = ecarts(message).find(({ faits }) => faits.genre === 'alias-entre-groupes')!;
  const rendus = await relancer({ type: 'garder-un-ecart-de-paire', demande: 2, constat: alias_.id });
  assert.deepEqual(demandes, [{ ...paire, exception: 'alias:sombre/degrade/debut' }]);
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.equal(apres.demande, 2);
  assert.equal(ecarts(apres).some(({ faits }) => faits.genre === 'alias-entre-groupes'), false);
  assert.equal(ecarts(apres).length, 2);
});

test('Garder sur un constat inconnu ou qui n’est pas un écart ne range rien', async () => {
  const demandes: unknown[] = [];
  const { traiter: relancer } = await lire({ choixDePaires: () => [comparer], garderUnEcart: (_c, ecart) => { demandes.push(ecart); return true; } });
  await relancer({ type: 'garder-un-ecart-de-paire', demande: 2, constat: 'inconnu' });
  assert.deepEqual(demandes, []);
});

test('de bout en bout, Garder se range dans la paire du document, qui compte la différence gardée, et la carte ne revient pas', async () => {
  const b = fichierLibre(new Map([[CLE_DES_PAIRES, JSON.stringify([comparer])]]));
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (message) => messages.push(message) };
  const traiterLaStructure = traiterAvec(ACCES_DE_FIGMA);
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const premiere = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const nom = ecarts(premiere).find(({ faits }) => faits.genre === 'nom-d-un-seul-cote' && faits.cle === 'cle-v:sombre/extra');
  assert.ok(nom, 'le nom présent d’un seul côté donne sa carte');
  assert.equal(nom.faits.nom, 'extra');
  await traiterLaStructure({ type: 'garder-un-ecart-de-paire', demande: 2, constat: nom.id }, contexte);
  assert.deepEqual(lireLesChoixDePairesRanges(b.figma), [{ ...comparer, exceptions: ['nom:sombre/extra'] }]);
  const apres = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  assert.equal(apres.demande, 2);
  assert.equal(ecarts(apres).some(({ faits }) => faits.cle === 'cle-v:sombre/extra'), false);
  await traiter({ type: 'lire-regles-d-alias' }, contexte);
  const lue = messages.filter((m) => m.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  assert.deepEqual(lue.choixDePaires, [{ ...comparer, exceptions: ['nom:sombre/extra'] }]);
});

test('les deux cartes du mode Tokens ont leur phrase, leur geste et leur bouton Garder, sans pastille', async () => {
  const { message } = await lire({ choixDePaires: () => [comparer] });
  const lus = lireLesConstats(message.constats.map(c => ({ ...c, correction: undefined, corrections: undefined })), { nom: () => null, cle: () => null });
  const rendue = (genre: string, cle: string) => {
    const constat = message.constats.find(({ faits }) => faits.genre === genre && faits.cle === cle)!;
    const carte = carteDeConstatDeStructure(lus.find(({ id }) => id === constat.id)!, { inactif: false, question: false, horsUcm: true });
    return { carte, texte: JSON.stringify(carte) };
  };
  const lien = rendue('alias-entre-groupes', 's-debut');
  for (const phrase of ['Cette variable du groupe sombre est un alias de ', '. Vous avez choisi de comparer les groupes clair et sombre.', 'Choisissez une variable du groupe sombre pour cet alias ou cliquez sur « Garder ce lien » si ce lien est voulu']) assert.ok(lien.texte.includes(phrase), phrase);
  assert.deepEqual(lien.carte.actions!.map(({ id, libelle }) => [id, libelle]), [[ACTIONS_DE_STRUCTURE.ouvrirLaFiche, 'Ouvrir la fiche'], [ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder ce lien']]);
  const nom = rendue('nom-d-un-seul-cote', 's-puce');
  for (const phrase of ['Le groupe clair ne contient pas de variable nommée puce/inactive.', 'Le nom le plus proche est ', 'Donnez le même nom aux deux variables si elles ont le même rôle ou cliquez sur « Garder cette différence »']) assert.ok(nom.texte.includes(phrase), phrase);
  assert.deepEqual(nom.carte.actions!.map(({ id, libelle }) => [id, libelle]), [[ACTIONS_DE_STRUCTURE.ouvrirLaFiche, 'Ouvrir la fiche'], [ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder cette différence']]);
  for (const { texte } of [lien, nom]) assert.equal(/"signe":"(theme|primitives|brands|utility|components|layout)"/u.test(texte), false);
  assert.equal(lien.carte.actions!.some(({ id }) => id === 'ignorer'), false);
  assert.equal(lus.find(({ id }) => id === message.constats.find(({ faits }) => faits.cle === 's-debut')!.id)!.groupe, 'alias');
  assert.equal(lus.find(({ id }) => id === message.constats.find(({ faits }) => faits.cle === 's-puce')!.id)!.groupe, 'modes');
});

// ---------- La Configuration : la section « Comparer deux groupes » ----------

const lignesDePaires = (panneau: ReturnType<Awaited<ReturnType<typeof bancDeLaConfiguration>>['panneau']>) => panneau.querySelectorAll('.config-paire');

test('la section liste les paires avec leur détail, sans choix au départ', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ paires: [{ ...paire, communs: 24, union: 26 }, { collection: 'Layout', a: 'desktop', b: 'mobile', communs: 40, union: 44 }], choixDePaires: [] });
  const lignes = lignesDePaires(b.panneau());
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-phrase')!.textContent), ['Mode/clair et Mode/sombre', 'Layout/desktop et Layout/mobile']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-detail')!.textContent), ['24 noms en commun sur 26', '40 noms en commun sur 44']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.bascule')!.getAttribute('aria-label')), ['Comparer les deux groupes', 'Comparer les deux groupes']);
  assert.deepEqual(lignes.flatMap((ligne) => ligne.querySelectorAll('.bascule-choix').map((bouton) => [bouton.textContent, bouton.getAttribute('aria-pressed')])), [['Comparer', null], ['Indépendants', null], ['Comparer', null], ['Indépendants', null]]);
  assert.ok(b.panneau().textContent.includes('Les modes Figma d’une même collection se comparent sans réglage.'));
});

test('choisir « Comparer » envoie la demande ; un choix rangé arrive pressé, avec ses différences gardées comptées', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ paires: [{ ...paire, communs: 24, union: 26 }], choixDePaires: [] });
  lignesDePaires(b.panneau())[0].querySelectorAll('.bascule-choix')[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-choix-de-paire', ...paire, choix: 'comparer' });
  b.recevoir({ choixDePaires: [{ ...comparer, exceptions: ['nom:sombre/extra'] }] });
  const [ligne] = lignesDePaires(b.panneau());
  assert.deepEqual(ligne.querySelectorAll('.bascule-choix').map((bouton) => bouton.getAttribute('aria-pressed')), ['true', 'false']);
  assert.equal(ligne.querySelector('.config-detail')!.textContent, '24 noms en commun sur 26 · 1 différence gardée');
  b.recevoir({ choixDePaires: [{ ...comparer, exceptions: ['nom:sombre/extra', 'alias:sombre/a'] }] });
  assert.equal(lignesDePaires(b.panneau())[0].querySelector('.config-detail')!.textContent, '24 noms en commun sur 26 · 2 différences gardées');
});

test('sans paire proposée, la section le dit ; la réponse d’une règle d’alias ne vide pas les paires', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ paires: [], choixDePaires: [] });
  assert.ok(b.panneau().textContent.includes('Aucun groupe de ce fichier n’a presque les mêmes noms de variables qu’un groupe voisin.'));
  b.recevoir({ paires: [{ ...paire, communs: 24, union: 26 }], choixDePaires: [] });
  b.recevoir({ rangees: [] });
  assert.equal(lignesDePaires(b.panneau()).length, 1);
});

// ---------- 5.17 : « Ne plus garder » ----------

const gardees = [{ ...comparer, exceptions: ['alias:sombre/degrade/debut', 'nom:sombre/puce/inactive'] }];
const gardesDe = (message: Structure): Constat[] => [...(message.ignores.gardes ?? [])];

test('5.17 : les écarts gardés ne sont plus dans les constats à faire, ils sont dans les gardés du message', async () => {
  const { message } = await lire({ choixDePaires: () => gardees });
  assert.deepEqual(ecarts(message).map(({ faits }) => faits.cle), ['c-puce']);
  assert.deepEqual(gardesDe(message).map(({ faits }) => [faits.genre, faits.cle, faits.garde]), [['alias-entre-groupes', 's-debut', 'oui'], ['nom-d-un-seul-cote', 's-puce', 'oui']]);
  assert.equal(message.constats.some(({ faits }) => faits.garde === 'oui'), false);
});

test('5.17 : Ne plus garder retire l’exception par l’accès, relit la structure, et la carte revient dans les constats à faire', async () => {
  let rangees: readonly ChoixDePaire[] = gardees;
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({
    choixDePaires: () => rangees,
    nePlusGarderUnEcart: (_contexte, ecart) => { demandes.push(ecart); rangees = [{ ...comparer, exceptions: rangees[0].exceptions.filter((autre) => autre !== ecart.exception) }]; return true; },
  });
  const garde = gardesDe(message).find(({ faits }) => faits.genre === 'alias-entre-groupes')!;
  const rendus = await relancer({ type: 'ne-plus-garder-un-ecart', demande: 2, constat: garde.id });
  assert.deepEqual(demandes, [{ ...paire, exception: 'alias:sombre/degrade/debut' }]);
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.equal(apres.demande, 2);
  assert.equal(ecarts(apres).some(({ faits }) => faits.genre === 'alias-entre-groupes'), true);
  assert.deepEqual(gardesDe(apres).map(({ faits }) => faits.cle), ['s-puce']);
});

test('5.17 : Ne plus garder sur un constat inconnu ou encore à faire ne retire rien', async () => {
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({ choixDePaires: () => gardees, nePlusGarderUnEcart: (_c, ecart) => { demandes.push(ecart); return true; } });
  await relancer({ type: 'ne-plus-garder-un-ecart', demande: 2, constat: 'inconnu' });
  await relancer({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: ecarts(message)[0].id });
  assert.deepEqual(demandes, []);
});

test('5.17 : de bout en bout, Ne plus garder retire l’exception de la paire du document, qui compte une différence gardée de moins', async () => {
  const b = fichierLibre(new Map([[CLE_DES_PAIRES, JSON.stringify([{ ...comparer, exceptions: ['nom:sombre/extra'] }])]]));
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  const { messages, contexte, traiterLaStructure, premiere } = await lireLaStructureDeBoutEnBout(b.contexte);
  const garde = gardesDe(premiere).find(({ faits }) => faits.cle === 'cle-v:sombre/extra');
  assert.ok(garde, 'le nom gardé est rendu dans les gardés');
  assert.equal(ecarts(premiere).some(({ faits }) => faits.cle === 'cle-v:sombre/extra'), false);
  const curseur = curseurDeLAnalyse(identite) as number;
  await traiterLaStructure({ type: 'ne-plus-garder-un-ecart', demande: 2, constat: garde.id }, contexte);
  assert.deepEqual(lireLesChoixDePairesRanges(b.figma), [comparer]);
  const apres = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  assert.equal(apres.demande, 2);
  assert.equal(ecarts(apres).some(({ faits }) => faits.cle === 'cle-v:sombre/extra'), true, 'la carte revient à faire');
  assert.deepEqual(gardesDe(apres), []);
  assert.deepEqual(journalDesChangements()!.depuis(curseur).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine), ['configuration']);
  await traiter({ type: 'lire-regles-d-alias' }, contexte);
  const lue = messages.filter((m) => m.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  assert.deepEqual(lue.choixDePaires, [comparer]);
});
