/** Le domaine configuration : le niveau d'accessibilité, la library choisie, et ce que l'analyse en lit. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CLE_ARCHITECTURE_DU_FICHIER, CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { journaliserLesCreations } from '../src/ecriture/journal';
import { lireLesCollectionsRangees, lireLeChoixDuComposant, lireLesChoixDesComposants } from '../src/ecriture/configuration';
import { creerPortDeRegles } from '../src/ecriture/noms';
import type { PluginMessage } from '../src/messages';
import { retenirLesLiaisons } from '../src/sandbox/bibliotheque';
import { librariesDuComposant, libraryDeReference } from '../src/sandbox/bibliotheque';
import { CLE_DU_NIVEAU, lireLeNiveau, traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { catalogueDeFigma, commencerUneAnalyse, correctionsDeLAnalyse, curseurDeLAnalyse, journalDesChangements, prendreLaPlaceDUneEcriture, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { ReleveDeComposant } from '@ucm-kit/core/controles';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

interface Collection { key: string; name: string; libraryName: string; variables: { key: string; name: string; resolvedType: string }[] }

function banc(collections: Collection[], options: { donnees?: Map<string, string>; sansTeamLibrary?: boolean; stockageQuiLeve?: boolean; locales?: { name: string; remote?: boolean }[] } = {}) {
  const stockage = new Map<string, unknown>();
  const donnees = options.donnees ?? new Map<string, string>();
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: {
      async getAsync(cle: string) { if (options.stockageQuiLeve) throw new Error('stockage'); return stockage.get(cle); },
      async setAsync(cle: string, valeur: unknown) { if (options.stockageQuiLeve) throw new Error('stockage'); stockage.set(cle, valeur); },
    },
    root: {
      getSharedPluginData(espace: string, cle: string) { return donnees.get(`${espace}/${cle}`) ?? ''; },
      setSharedPluginData(espace: string, cle: string, valeur: string) { donnees.set(`${espace}/${cle}`, valeur); },
    },
    ...(options.locales ? { variables: { async getLocalVariableCollectionsAsync() { return options.locales!.map(({ name, remote }) => ({ name, remote: remote ?? false })); } } } : {}),
    ...(options.sansTeamLibrary ? {} : {
      teamLibrary: {
        async getAvailableLibraryVariableCollectionsAsync() { return collections.map(({ key, name, libraryName }) => ({ key, name, libraryName })); },
        async getVariablesInLibraryCollectionAsync(cle: string) { return collections.find((c) => c.key === cle)!.variables; },
      },
    }),
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const derniere = () => envoyes.filter((m) => m.type === 'configuration').at(-1) as Extract<PluginMessage, { type: 'configuration' }>;
  return { contexte, stockage, donnees, derniere, figma: figma as unknown as PluginAPI };
}

const deux: Collection[] = [
  { key: 'a1', name: 'theme', libraryName: 'Alpha', variables: [{ key: 'va', name: 'x', resolvedType: 'COLOR' }] },
  { key: 'b1', name: 'theme', libraryName: 'Beta', variables: [{ key: 'vb', name: 'x', resolvedType: 'COLOR' }] },
];
const CLE_RANGEE = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.libraryChoisie}`;

test('sans niveau rangé, la configuration dit AA ; un niveau rangé est relu', async () => {
  const b = banc(deux);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().niveau, 'AA');
  await traiter({ type: 'ranger-niveau', niveau: 'AAA' }, b.contexte);
  assert.equal(b.stockage.get(CLE_DU_NIVEAU), 'AAA');
  assert.equal(b.derniere().niveau, 'AAA');
  assert.equal(await lireLeNiveau(b.figma), 'AAA');
});

test('le niveau est une préférence : rien n’est écrit dans le document, et un stockage illisible rend AA', async () => {
  const b = banc(deux);
  await traiter({ type: 'ranger-niveau', niveau: 'AAA' }, b.contexte);
  assert.equal(b.donnees.size, 0);
  const casse = banc(deux, { stockageQuiLeve: true });
  await traiter({ type: 'ranger-niveau', niveau: 'AAA' }, casse.contexte);
  assert.equal(casse.derniere().niveau, 'AA');
  assert.equal(CLE_DU_NIVEAU, `${ESPACE_ARCHITECT}.${CLES_D_ARCHITECT.niveauDeContraste}`);
});

test('plusieurs libraries sans liaison : aucune choisie, chaque candidate à zéro liaison', async () => {
  retenirLesLiaisons(new Map());
  const b = banc(deux);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().library, null);
  assert.deepEqual(b.derniere().candidates, [{ cle: 'Alpha', nom: 'Alpha', liaisons: 0 }, { cle: 'Beta', nom: 'Beta', liaisons: 0 }]);
});

test('les liaisons de la dernière analyse désignent la library et ordonnent les candidates', async () => {
  retenirLesLiaisons(new Map([['va', 1], ['vb', 5]]));
  const b = banc(deux);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().library?.nom, 'Beta');
  assert.deepEqual(b.derniere().candidates.map((c) => [c.nom, c.liaisons]), [['Beta', 5], ['Alpha', 1]]);
  retenirLesLiaisons(new Map());
});

test('le choix rangé est écrit dans le document, partagé, et prime sur les liaisons', async () => {
  retenirLesLiaisons(new Map([['vb', 5]]));
  const b = banc(deux);
  await traiter({ type: 'ranger-library', cle: 'Alpha' }, b.contexte);
  assert.equal(b.donnees.get(CLE_RANGEE), 'Alpha');
  assert.equal(b.derniere().library?.nom, 'Alpha');
  assert.equal(b.stockage.size, 0);
  retenirLesLiaisons(new Map());
});

test('une library rangée qui n’est plus lisible : library null, aucune exception', async () => {
  const donnees = new Map([[CLE_RANGEE, 'Disparue']]);
  const b = banc(deux, { donnees });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().library, null);
  const sans = banc(deux, { donnees, sansTeamLibrary: true });
  await traiter({ type: 'lire-configuration' }, sans.contexte);
  assert.deepEqual([sans.derniere().library, sans.derniere().candidates], [null, []]);
});

test('une seule library lisible est celle de référence, une rangée lisible la remplace', () => {
  const collection = (library: string) => ({ cle: library, nom: 't', library, variables: [] });
  assert.equal(libraryDeReference([collection('Alpha')], new Map(), null), 'Alpha');
  assert.equal(libraryDeReference([collection('Alpha'), collection('Beta')], new Map(), 'Beta'), 'Beta');
  assert.equal(libraryDeReference([collection('Alpha')], new Map(), 'Disparue'), 'Alpha');
});

// L'annulation de la structure depuis l'Historique

const creee = (extras: Partial<VariableDEcriture> = {}): VariableDEcriture => ({ id: 'V:9', key: 'k-9', name: 'components/alert/size/padding-x', scopes: [], valuesByMode: {}, collection: 'C:3', type: 'FLOAT', ...extras });

function banqueDeStructure(options: { declaration?: string; locales?: VariableDEcriture[]; avecJournal?: boolean } = {}) {
  const a = atelierDEcriture({ locales: options.locales ?? [creee()], ...(options.declaration === undefined ? {} : { declaration: options.declaration }) });
  const envoyes: PluginMessage[] = [];
  const figma = a.api as unknown as PluginAPI;
  const contexte: Contexte = { figma, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  if (options.avecJournal !== false) {
    journaliserLesCreations(creerPortDeRegles(figma), [{ variable: 'V:9', nom: 'components/alert/size/padding-x', collection: 'C:3' }], { heure: () => 'h', lot: () => 'lot1' });
  }
  const annulee = () => envoyes.filter((m) => m.type === 'structure-annulee').at(-1) as Extract<PluginMessage, { type: 'structure-annulee' }>;
  return { a, contexte, envoyes, annulee };
}

test('annuler-structure défait le dernier lot, périme l’analyse et dit la limite des autres fichiers', async () => {
  reinitialiserLAnalyse();
  const b = banqueDeStructure();
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  await traiter({ type: 'annuler-structure', demande: 5 }, b.contexte);
  assert.deepEqual(b.annulee(), { type: 'structure-annulee', demande: 5, refus: null, journal: 'lu', defaites: 1, sautees: [], restantes: 0, limiteDesUsages: true });
  assert.deepEqual(b.a.locales(), []);
  assert.equal(correctionsDeLAnalyse(identite), null);
  assert.equal(b.envoyes.filter((m) => m.type === 'perime').length, 1);
  reinitialiserLAnalyse();
});

test('annuler-structure sans journal ne touche à rien et ne périme rien', async () => {
  reinitialiserLAnalyse();
  const b = banqueDeStructure({ avecJournal: false });
  commencerUneAnalyse('jeu', ['n'], b.contexte);
  await traiter({ type: 'annuler-structure', demande: 1 }, b.contexte);
  assert.deepEqual([b.annulee().journal, b.annulee().defaites, b.annulee().refus], ['absent', 0, null]);
  assert.equal(b.a.locales().length, 1);
  assert.equal(b.envoyes.some((m) => m.type === 'perime'), false);
  reinitialiserLAnalyse();
});

test('annuler-structure : une variable devenue la cible d’un alias est sautée en usage-ajoute et reste au journal', async () => {
  const utilisatrice: VariableDEcriture = { id: 'V:10', key: 'k-10', name: 'components/alert/size/autre', scopes: [], valuesByMode: { m: { type: 'VARIABLE_ALIAS', id: 'V:9' } }, collection: 'C:3', type: 'FLOAT' };
  const b = banqueDeStructure({ locales: [creee(), utilisatrice] });
  await traiter({ type: 'annuler-structure', demande: 2 }, b.contexte);
  assert.deepEqual(b.annulee().sautees, [{ variable: 'V:9', sorte: 'creation', motif: 'usage-ajoute' }]);
  assert.deepEqual([b.annulee().defaites, b.annulee().restantes], [0, 1]);
  assert.equal(b.a.locales().length, 2);
});

test('annuler-structure : un fichier qu’on ne peut pas parcourir saute usage-illisible', async () => {
  const b = banqueDeStructure();
  (b.a.api as unknown as { loadAllPagesAsync(): Promise<void> }).loadAllPagesAsync = async () => { throw new Error('page illisible'); };
  await traiter({ type: 'annuler-structure', demande: 3 }, b.contexte);
  assert.deepEqual(b.annulee().sautees.map(({ motif }) => motif), ['usage-illisible']);
  assert.equal(b.a.locales().length, 1);
});

test('annuler-structure : une autre opération en cours rend occupe, une déclaration illisible rend hors-ucm, rien n’est touché', async () => {
  const occupe = banqueDeStructure();
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'autre', generation: 0 });
  await traiter({ type: 'annuler-structure', demande: 1 }, occupe.contexte);
  assert.equal(occupe.annulee().refus, 'occupe');
  if ('liberer' in place) place.liberer();
  assert.equal(occupe.a.locales().length, 1);

  const illisible = banqueDeStructure({ declaration: 'pas une déclaration' });
  await traiter({ type: 'annuler-structure', demande: 2 }, illisible.contexte);
  assert.equal(illisible.annulee().refus, 'hors-ucm');
  assert.equal(illisible.a.locales().length, 1);

  // La place est rendue : une annulation suivante passe.
  await traiter({ type: 'annuler-structure', demande: 3 }, occupe.contexte);
  assert.equal(occupe.annulee().defaites, 1);
});

// 8.8 : seul un changement effectif de configuration invalide.

async function changements(b: ReturnType<typeof banc>, demande: Parameters<typeof traiter>[0]) {
  reinitialiserLAnalyse();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (m) => envoyes.push(m) };
  const identite = commencerUneAnalyse('jeu', ['n'], contexte);
  await traiter(demande, contexte);
  const entrees = journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture');
  return { perimes: envoyes.filter((m) => m.type === 'perime').length, entrees: entrees.map((entree) => entree.origine) };
}

test('une library différente, écrite, périme l’analyse et entre au journal ; la même ou un refus d’écriture ne change rien', async () => {
  assert.deepEqual(await changements(banc(deux), { type: 'ranger-library', cle: 'Alpha' }), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(banc(deux, { donnees: new Map([[CLE_RANGEE, 'Alpha']]) }), { type: 'ranger-library', cle: 'Alpha' }), { perimes: 0, entrees: [] });
  assert.deepEqual(await changements(banc(deux, { donnees: new Map([[CLE_RANGEE, 'Alpha']]) }), { type: 'ranger-library', cle: 'Beta' }), { perimes: 1, entrees: ['configuration'] });
  const refus = banc(deux);
  (refus.figma.root as unknown as { setSharedPluginData(): void }).setSharedPluginData = () => { throw new Error('refus'); };
  assert.deepEqual(await changements(refus, { type: 'ranger-library', cle: 'Alpha' }), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

test('un autre niveau périme l’analyse ; le même niveau ou un stockage qui lève ne change rien', async () => {
  assert.deepEqual(await changements(banc(deux), { type: 'ranger-niveau', niveau: 'AAA' }), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(banc(deux), { type: 'ranger-niveau', niveau: 'AA' }), { perimes: 0, entrees: [] });
  assert.deepEqual(await changements(banc(deux, { stockageQuiLeve: true }), { type: 'ranger-niveau', niveau: 'AAA' }), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

// P46 3.3 : les collections de tokens de composant que le designer coche en structure libre.

const CLE_COLLECTIONS = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.collectionsDuComposant}`;

test('5.7-B : les mots se rangent avec les unités, périment et se retirent', async () => {
  const b = banc([], { donnees: new Map([[CLE_COLLECTIONS, '["Btn"]']]) });
  const demande = { type: 'ranger-mot' as const, composant: 'cle-alert', nom: 'Alert', propriete: 'Severity', valeur: 'success', mot: 'positive' };
  await traiter({ ...demande, mot: '' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), []);
  assert.deepEqual(await changements(b, demande), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(b, demande), { perimes: 0, entrees: [] });
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{ cle: 'cle-alert', nom: 'Alert', unites: ['Btn'], mots: { Severity: { success: 'positive' } } }]);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-alert'), ['Btn']);
  await traiter({ type: 'ranger-collections', composant: 'cle-alert', nom: 'Alert', noms: ['Tokens/feedback'] }, b.contexte);
  assert.equal(lireLesChoixDesComposants(b.figma)[0].mots?.Severity.success, 'positive');
  await traiter({ ...demande, valeur: 'error', mot: null }, b.contexte);
  await traiter({ ...demande, mot: '' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Severity: { error: null } });
  await traiter({ type: 'retirer-choix-composant', composant: 'cle-alert' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), []);
  reinitialiserLAnalyse();
});

test('025 : la liste de Configuration remplace le premier mot de la valeur et garde les autres', async () => {
  const cle = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.collectionsParComposant}`;
  const demande = { type: 'ranger-mot' as const, composant: 'cle-tag', nom: 'Tag', propriete: 'Variant', valeur: 'Filled', mot: 'Bold' };
  const b = banc([], { donnees: new Map([[cle, JSON.stringify([{ cle: 'cle-tag', nom: 'Tag', unites: [], mots: { Variant: { Filled: ['Solid', 'Plain'], Outlined: 'Line' } } }])]]) });
  assert.deepEqual(await changements(b, demande), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Variant: { Filled: ['Bold', 'Plain'], Outlined: 'Line' } });
  await traiter({ ...demande, mot: 'Plain' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Variant: { Filled: 'Plain', Outlined: 'Line' } });
  await traiter({ ...demande, valeur: 'Outlined', mot: 'Edge' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Variant: { Filled: 'Plain', Outlined: 'Edge' } });
  await traiter({ ...demande, mot: null }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Variant: { Filled: null, Outlined: 'Edge' } });
  await traiter({ ...demande, mot: '' }, b.contexte);
  assert.deepEqual(lireLesChoixDesComposants(b.figma)[0].mots, { Variant: { Outlined: 'Edge' } });
  reinitialiserLAnalyse();
});

test('5.7-B : le catalogue et les listes ne portent que les mots du composant analysé', async () => {
  reinitialiserLAnalyse();
  const b = banc([]);
  Object.assign(b.figma, { currentPage: {}, variables: {
    getLocalVariableCollectionsAsync: async () => [{ id: 'tokens', key: 'tokens', name: 'Tokens', modes: [], remote: false }],
    getLocalVariablesAsync: async () => ['info', 'positive', 'caution', 'danger'].map((mot) => ({ id: mot, key: mot, name: `feedback/${mot}/background`, variableCollectionId: 'tokens', resolvedType: 'COLOR', valuesByMode: {} })),
  } });
  await traiter({ type: 'ranger-collections', composant: 'cle-alert', nom: 'Alert', noms: ['Tokens/feedback'] }, b.contexte);
  await traiter({ type: 'ranger-mot', composant: 'cle-alert', nom: 'Alert', propriete: 'Severity', valeur: 'success', mot: 'positive' }, b.contexte);
  const alert = { jeu: { cle: 'cle-alert', nom: 'Alert' }, variants: [], proprietes: [{ nom: 'Severity', type: 'VARIANT', valeurs: ['info', 'success', 'warning', 'error'] }] } as unknown as ReleveDeComposant;
  assert.deepEqual((await catalogueDeFigma(alert, { leve: false }, b.contexte)).motsDesVariants, { Severity: { success: 'positive' } });
  assert.equal((await catalogueDeFigma({ ...alert, jeu: { ...alert.jeu, cle: 'cle-carte' } }, { leve: false }, b.contexte)).motsDesVariants, undefined);
  const identite = commencerUneAnalyse('cle-alert', [], b.contexte); retenirLesCorrections(identite, [], alert);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().variantes?.[0], { nom: 'Severity', valeurs: [
    { nom: 'info', memeNom: true, mots: [] },
    { nom: 'success', memeNom: false, mots: ['positive', 'caution', 'danger'] },
    { nom: 'warning', memeNom: false, mots: ['caution', 'danger'] },
    { nom: 'error', memeNom: false, mots: ['caution', 'danger'] },
  ] });
  reinitialiserLAnalyse();
});

test('5.7-A : un choix propre vaut pour Alert seul, son retrait rend le choix du fichier', async () => {
  const b = banc([], { donnees: new Map([[CLE_COLLECTIONS, '["Btn"]']]) });
  await traiter({ type: 'ranger-collections', composant: 'cle-alert', nom: 'Alert', noms: ['Tokens/feedback'] }, b.contexte);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-alert'), ['Tokens/feedback']);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-carte'), ['Btn']);
  assert.deepEqual(lireLesChoixDesComposants(b.figma), [{ cle: 'cle-alert', nom: 'Alert', unites: ['Tokens/feedback'] }]);
  await traiter({ type: 'retirer-choix-composant', composant: 'cle-alert' }, b.contexte);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-alert'), ['Btn']);
});

test('5.7-A : changer le choix propre périme l’analyse, répéter le choix ne la périme pas', async () => {
  const b = banc([]);
  const demande = { type: 'ranger-collections' as const, composant: 'cle-alert', nom: 'Alert', noms: ['Tokens/feedback'] };
  assert.deepEqual(await changements(b, demande), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(b, demande), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

test('5.7-A R1 : un choix propre vide garde la recherche par nom jusqu’au retrait', async () => {
  const b = banc([], { donnees: new Map([[CLE_COLLECTIONS, '["Btn"]']]) });
  await traiter({ type: 'ranger-collections', composant: 'cle-alert', nom: 'Alert', noms: [] }, b.contexte);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-alert'), []);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-carte'), ['Btn']);
  await traiter({ type: 'retirer-choix-composant', composant: 'cle-alert' }, b.contexte);
  assert.deepEqual(lireLeChoixDuComposant(b.figma, 'cle-alert'), ['Btn']);
});

test('5.7-A : le catalogue lit le choix du jeu analysé et la Configuration rend ce jeu', async () => {
  reinitialiserLAnalyse();
  const b = banc([], { donnees: new Map([[CLE_COLLECTIONS, '["Btn"]']]) });
  Object.assign(b.figma, { currentPage: {}, variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [] } });
  const releve = (cle: string, nom: string) => ({ jeu: { cle, nom }, variants: [], proprietes: [] }) as unknown as ReleveDeComposant;
  await traiter({ type: 'ranger-collections', composant: 'cle-alert', nom: 'Alert', noms: ['Tokens/feedback'] }, b.contexte);
  const alert = releve('cle-alert', 'Alert');
  const carte = releve('cle-carte', 'Carte');
  assert.deepEqual((await catalogueDeFigma(alert, { leve: false }, b.contexte)).collectionsDuComposant, ['Tokens/feedback']);
  assert.deepEqual((await catalogueDeFigma(carte, { leve: false }, b.contexte)).collectionsDuComposant, ['Btn']);
  const identite = commencerUneAnalyse('cle-alert', [], b.contexte);
  retenirLesCorrections(identite, [], alert);
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().composant, { cle: 'cle-alert', nom: 'Alert', unites: ['Tokens/feedback'] });
  await traiter({ type: 'retirer-choix-composant', composant: 'cle-alert' }, b.contexte);
  assert.deepEqual((await catalogueDeFigma(alert, { leve: false }, b.contexte)).collectionsDuComposant, ['Btn']);
  reinitialiserLAnalyse();
});

test('5.7-A : une library candidate doit porter le groupe coché qui donne un token', () => {
  const collection = (library: string, nom: string) => ({ cle: library, library, nom: 'Tokens', variables: [{ cle: nom, nom, type: 'COLOR' as const }] });
  assert.deepEqual(librariesDuComposant([collection('Atelier', 'feedback/base'), collection('Btn', 'button/Alert')], 'Alert', ['Tokens/feedback']), ['Atelier']);
});

test('5.7-A : les groupes locaux comptent les descendants et écartent les variables sans groupe', async () => {
  const b = banc([], { locales: [] });
  Object.assign(b.figma.variables, {
    getLocalVariableCollectionsAsync: async () => [{ id: 't', name: 'Tokens', remote: false }],
    getLocalVariablesAsync: async () => ['feedback/base', 'feedback/button/base', 'button/base', 'base'].map((name) => ({ name, variableCollectionId: 't' })),
  });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().collections?.[0].groupes, [{ nom: 'feedback', nombre: 2 }, { nom: 'button', nombre: 1 }]);
});
const EN_UCM = new Map([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, texteDeLArchitectureDuFichier(true)]]);
const avecLibrary: Collection[] = [
  { key: 'a1', name: 'Tokens', libraryName: 'Alpha', variables: [{ key: 'va', name: 'accent/fond', resolvedType: 'COLOR' }] },
  { key: 'b1', name: 'Autre', libraryName: 'Beta', variables: [{ key: 'vb', name: 'accent/fond', resolvedType: 'COLOR' }] },
];
const locales = [{ name: 'Btn' }, { name: 'Couleurs' }, { name: 'Distante', remote: true }];

test('en structure libre, lire-configuration liste les collections du fichier et de la library retenue', async () => {
  retenirLesLiaisons(new Map([['va', 3]]));
  const b = banc(avecLibrary, { locales, donnees: new Map([[CLE_COLLECTIONS, JSON.stringify(['Btn', 'Tokens'])]]) });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.deepEqual(b.derniere().collections, [
    { nom: 'Btn', library: null, cochee: true, groupes: [] },
    { nom: 'Couleurs', library: null, cochee: false, groupes: [] },
    { nom: 'Tokens', library: 'Alpha', cochee: true, groupes: [{ nom: 'accent', nombre: 1 }] },
  ]);
  retenirLesLiaisons(new Map());
});

test('en structure libre sans library retenue, lire-configuration liste les collections du fichier, cochées d’après le choix rangé', async () => {
  retenirLesLiaisons(new Map());
  const b = banc(avecLibrary, { locales, donnees: new Map([[CLE_COLLECTIONS, JSON.stringify(['Btn', 'Tokens'])]]) });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal(b.derniere().library, null);
  assert.deepEqual(b.derniere().collections, [
    { nom: 'Btn', library: null, cochee: true, groupes: [] },
    { nom: 'Couleurs', library: null, cochee: false, groupes: [] },
  ]);
});

test('en structure UCM, lire-configuration n’envoie aucune liste de collections, même avec un choix rangé', async () => {
  const donnees = new Map([...EN_UCM, [CLE_COLLECTIONS, JSON.stringify(['Btn'])]]);
  const b = banc(avecLibrary, { locales, donnees });
  await traiter({ type: 'lire-configuration' }, b.contexte);
  assert.equal('collections' in b.derniere(), false);
});

test('une library illisible ou sans teamLibrary laisse les collections du fichier ; une lecture locale qui lève laisse la liste vide', async () => {
  const sans = banc(avecLibrary, { locales, sansTeamLibrary: true });
  await traiter({ type: 'lire-configuration' }, sans.contexte);
  assert.deepEqual(sans.derniere().collections?.map(({ nom }) => nom), ['Btn', 'Couleurs']);
  const aucune = banc([]);
  await traiter({ type: 'lire-configuration' }, aucune.contexte);
  assert.deepEqual(aucune.derniere().collections, []);
});

test('ranger-collections range les noms triés, sans doublon, dans le document ; la liste rangée se relit et se coche', async () => {
  const b = banc(avecLibrary, { locales });
  await traiter({ type: 'ranger-collections', noms: ['Couleurs', 'Btn', 'Btn'] }, b.contexte);
  assert.equal(b.donnees.get(CLE_COLLECTIONS), '["Btn","Couleurs"]');
  assert.deepEqual(lireLesCollectionsRangees(b.figma), ['Btn', 'Couleurs']);
  assert.deepEqual(b.derniere().collections?.filter(({ cochee }) => cochee).map(({ nom }) => nom), ['Btn', 'Couleurs']);
  assert.equal(b.stockage.size, 0, 'rien dans clientStorage : le choix est partagé par l’équipe');
});

test('une valeur rangée illisible vaut aucun choix', async () => {
  for (const illisible of ['{pas du json', '"Btn"', '{"a":1}', '[1,2]', '[null]']) {
    const b = banc(avecLibrary, { locales, donnees: new Map([[CLE_COLLECTIONS, illisible]]) });
    assert.deepEqual(lireLesCollectionsRangees(b.figma), [], illisible);
    await traiter({ type: 'lire-configuration' }, b.contexte);
    assert.deepEqual(b.derniere().collections?.filter(({ cochee }) => cochee), [], illisible);
  }
  const quiLeve = banc(avecLibrary);
  (quiLeve.figma.root as unknown as { getSharedPluginData(): string }).getSharedPluginData = () => { throw new Error('lecture refusée'); };
  assert.deepEqual(lireLesCollectionsRangees(quiLeve.figma), []);
});

test('un autre choix de collections périme l’analyse et entre au journal ; la même liste, un refus d’écriture ou l’effacement d’un choix absent ne changent rien', async () => {
  const rangee = () => new Map([[CLE_COLLECTIONS, '["Btn","Couleurs"]']]);
  assert.deepEqual(await changements(banc(avecLibrary, { locales }), { type: 'ranger-collections', noms: ['Btn'] }), { perimes: 1, entrees: ['configuration'] });
  assert.deepEqual(await changements(banc(avecLibrary, { locales, donnees: rangee() }), { type: 'ranger-collections', noms: ['Btn', 'Couleurs'] }), { perimes: 0, entrees: [] });
  assert.deepEqual(await changements(banc(avecLibrary, { locales, donnees: rangee() }), { type: 'ranger-collections', noms: ['Couleurs', 'Btn'] }), { perimes: 0, entrees: [] }, 'l’ordre des cases ne change pas le choix');
  assert.deepEqual(await changements(banc(avecLibrary, { locales }), { type: 'ranger-collections', noms: [] }), { perimes: 0, entrees: [] });
  const refus = banc(avecLibrary, { locales });
  (refus.figma.root as unknown as { setSharedPluginData(): void }).setSharedPluginData = () => { throw new Error('refus'); };
  assert.deepEqual(await changements(refus, { type: 'ranger-collections', noms: ['Btn'] }), { perimes: 0, entrees: [] });
  reinitialiserLAnalyse();
});

test('une liste vide efface le choix rangé et périme l’analyse', async () => {
  const b = banc(avecLibrary, { locales, donnees: new Map([[CLE_COLLECTIONS, '["Btn"]']]) });
  assert.deepEqual(await changements(b, { type: 'ranger-collections', noms: [] }), { perimes: 1, entrees: ['configuration'] });
  assert.equal(b.donnees.get(CLE_COLLECTIONS), '');
  assert.deepEqual(lireLesCollectionsRangees(b.figma), []);
  reinitialiserLAnalyse();
});

test('les libraries candidates d’un composant sont celles qui portent une collection cochée qui donne au moins un token', () => {
  const collections = [
    { cle: 'a1', nom: 'Tokens', library: 'Alpha', variables: [{ cle: 'va', nom: 'accent/fond', type: 'COLOR' as const }] },
    { cle: 'b1', nom: 'Btn', library: 'Beta', variables: [{ cle: 'vb', nom: 'accent/fond', type: 'COLOR' as const }, { cle: 'vc', nom: 'accent/bord', type: 'COLOR' as const }] },
    { cle: 'c1', nom: 'Carte', library: 'Gamma', variables: [{ cle: 'vd', nom: 'accent/fond', type: 'COLOR' as const }] },
  ];
  assert.deepEqual(librariesDuComposant(collections, 'Carte'), ['Gamma'], 'sans choix, la règle du nom du jeu');
  assert.deepEqual(librariesDuComposant(collections, 'Carte', ['Btn']), ['Beta'], 'une collection cochée sans nom de jeu tient lieu de collection du composant');
  assert.deepEqual(librariesDuComposant(collections, 'Carte', ['Tokens', 'Btn']), ['Alpha', 'Beta']);
  assert.deepEqual(librariesDuComposant(collections, 'Carte', ['Inconnue']), ['Gamma'], 'un choix dont aucun nom désigne une collection lue est ignoré');
  assert.deepEqual(librariesDuComposant(collections, 'Carte', ['Inconnue', 'Btn']), ['Beta'], 'un seul nom lu garde le choix');
  assert.equal(libraryDeReference(collections, new Map(), null, 'Carte', ['Inconnue']), 'Gamma');
  assert.equal(libraryDeReference(collections, new Map(), null, 'Carte'), 'Gamma');
  assert.equal(libraryDeReference(collections, new Map(), null, 'Carte', ['Btn']), 'Beta');
  assert.equal(libraryDeReference(collections, new Map(), null, 'Carte', ['Tokens', 'Btn']), null, 'deux libraries candidates : le choix reste à faire');
});
