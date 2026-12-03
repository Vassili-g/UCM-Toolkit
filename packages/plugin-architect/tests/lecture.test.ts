/** La lecture des variables : identité, cibles distantes, mutualisation, concurrence, annulation, lecture seule. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { indexer } from '../src/indexation';
import {
  CONCURRENCE, IMPORTS_EN_VOL, PASSAGES_RETENUS, cleDeBibliotheque, compterLesAppelsDuPort, convertirValeur, importerLesValeurs, lireLeReleve, mesurerUnePhaseDeTokens,
  oublierLesPassagesDuModeTokens, passagesDuModeTokens,
} from '../src/lecture';
import type { CollectionFigma, PortDeLecture, VariableFigma } from '../src/lecture';
import { resoudre } from '../src/resolution';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const sansAnnulation = { annulee: () => false };
const horloge = () => 1234;
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

test('les valeurs Figma se convertissent sans coercition : zéro, faux, texte vide, alpha, alias', () => {
  assert.deepEqual(convertirValeur(0), { nature: 'nombre', nombre: 0 });
  assert.deepEqual(convertirValeur(false), { nature: 'booleen', booleen: false });
  assert.deepEqual(convertirValeur(''), { nature: 'texte', texte: '' });
  assert.deepEqual(convertirValeur({ r: 1, g: 0.5, b: 0, a: 0.25 }), { nature: 'couleur', couleur: { r: 1, g: 0.5, b: 0, a: 0.25 } });
  assert.deepEqual(convertirValeur({ r: 1, g: 0.5, b: 0 }), { nature: 'couleur', couleur: { r: 1, g: 0.5, b: 0, a: 1 } });
  assert.deepEqual(convertirValeur(alias('x')), { nature: 'alias', cible: 'x' });
  assert.equal(convertirValeur({ type: 'EASE_IN' }).nature, 'courbe');
  // Une expression ou un alias augmenté d'un champ inconnu reste lisible, sans valeur inventée.
  assert.deepEqual(convertirValeur({ expressionFunction: 'ADDITION', expressionArguments: [] }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur({ type: 'VARIABLE_ALIAS', id: 'x', opacity: 0.5 }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur({ color: { type: 'VARIABLE_ALIAS', id: 'x' }, opacity: 0.5, blend: 'x' }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur({ color: { type: 'VARIABLE_ALIAS', id: 'x' } }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur(Number.NaN).nature, 'non-prise-en-charge');
});

test('une couleur composée se lit sous ses trois formes, avec une opacité de 0 à 100', () => {
  // Alias de couleur et opacité en nombre : Figma range 70 pour 70 %, la source garde la fraction.
  assert.deepEqual(convertirValeur({ color: alias('teinte'), opacity: 70 }), { nature: 'alias', cible: 'teinte', opacite: 0.7 });
  assert.deepEqual(convertirValeur({ color: alias('teinte'), opacity: 0 }), { nature: 'alias', cible: 'teinte', opacite: 0 });
  assert.deepEqual(convertirValeur({ color: alias('teinte'), opacity: 100 }), { nature: 'alias', cible: 'teinte', opacite: 1 });
  // Couleur brute et opacité aliasée.
  assert.deepEqual(convertirValeur({ color: { r: 1, g: 0, b: 0.5, a: 1 }, opacity: alias('niveau') }), { nature: 'couleur', couleur: { r: 1, g: 0, b: 0.5, a: 1 }, opaciteAlias: 'niveau' });
  // Alias de couleur et opacité aliasée.
  assert.deepEqual(convertirValeur({ color: alias('teinte'), opacity: alias('niveau') }), { nature: 'alias', cible: 'teinte', opaciteAlias: 'niveau' });
  // Une clé en plus, un nombre sans alias, une opacité absente restent illisibles, sans valeur inventée.
  assert.equal(convertirValeur({ color: alias('teinte'), opacity: 70, blend: 'x' }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur({ color: { r: 1, g: 0, b: 0 }, opacity: 70 }).nature, 'non-prise-en-charge');
  assert.equal(convertirValeur({ color: alias('teinte') }).nature, 'non-prise-en-charge');
});

test('les variables locales se lisent d’un appel, avec leurs modes, leur défaut et leur provenance', async () => {
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Couleurs', ['Jour', 'Nuit'], ['a', 'b'], false, 'Nuit')],
    [variableFigma('a', 'c', 'surface', 'COLOR', { 'c:Jour': alias('b'), 'c:Nuit': { r: 0, g: 0, b: 0, a: 1 } }), variableFigma('b', 'c', 'papier', 'COLOR', { 'c:Jour': { r: 1, g: 1, b: 1, a: 1 }, 'c:Nuit': { r: 1, g: 1, b: 1, a: 1 } })],
  );
  const issue = await lireLeReleve(port, 'Fichier', 3, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.revision, 3);
  assert.equal(issue.releve.luA, 1234);
  assert.equal(issue.releve.collections[0].modeParDefaut, 'c:Nuit');
  assert.deepEqual(issue.releve.variables.map((variable) => [variable.id, variable.distante]), [['a', false], ['b', false]]);
  assert.deepEqual(issue.releve.manquees, []);
  assert.equal(appels.get('local:collections'), 1);
  assert.equal(appels.get('local:variables'), 1);
});

test('une cible distante se lit par identifiant, sa collection aussi, une seule fois chacune', async () => {
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], ['a', 'b', 'c2'])],
    [variableFigma('a', 'c', 'a', 'COLOR', { 'c:M': alias('d1') }), variableFigma('b', 'c', 'b', 'COLOR', { 'c:M': alias('d1') }), variableFigma('c2', 'c', 'c', 'COLOR', { 'c:M': alias('d1') })],
    [variableFigma('d1', 'bib', 'primitive', 'COLOR', { 'bib:M': { r: 1, g: 0, b: 0, a: 1 } }, true)],
    [collectionFigma('bib', 'Bibliothèque', ['M'], ['d1'], true)],
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(appels.get('d1'), 1);
  assert.equal(appels.get('collection:bib'), 1);
  assert.equal(issue.releve.variables.find((variable) => variable.id === 'd1')?.distante, true);
  assert.equal(issue.releve.capacites.variablesDistantes, true);
});

test('une cible que Figma ne rend pas est introuvable, une lecture qui lève est refusée, chacune située', async () => {
  const { port } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], ['a', 'b'])],
    [variableFigma('a', 'c', 'a', 'COLOR', { 'c:M': alias('absente') }), variableFigma('b', 'c', 'b', 'COLOR', { 'c:M': alias('protegee') })],
    [],
    [],
    { refusees: new Set(['protegee']) },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.manquees.map((manquee) => [manquee.id, manquee.issue, manquee.depuis]), [['absente', 'introuvable', 'a'], ['protegee', 'refusee', 'b']]);
  assert.match(issue.releve.manquees[1].message, /refusé/);
});

test('seul un identifiant de bibliothèque porte une clé', () => {
  assert.equal(cleDeBibliotheque('VariableID:b528772e3235344399245a4c15577014785ba7b3/461:74'), 'b528772e3235344399245a4c15577014785ba7b3');
  assert.equal(cleDeBibliotheque('VariableID:461:74'), null);
  assert.equal(cleDeBibliotheque('absente'), null);
});

test('une cible de bibliothèque que Figma ne rend pas par identifiant s’importe par sa clé, une fois', async () => {
  const primitive = 'VariableID:abc123/461:74';
  const secondaire = 'VariableID:def456/461:75';
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], ['a', 'b'])],
    [variableFigma('a', 'c', 'a', 'COLOR', { 'c:M': alias(primitive) }), variableFigma('b', 'c', 'b', 'COLOR', { 'c:M': alias(primitive) })],
    [],
    [collectionFigma('bib', 'Bibliothèque', ['M'], [primitive, secondaire], true)],
    {
      importables: [
        { ...variableFigma(primitive, 'bib', 'blue/500', 'COLOR', { 'bib:M': alias(secondaire) }, true), key: 'abc123' },
        { ...variableFigma(secondaire, 'bib', 'blue/base', 'COLOR', { 'bib:M': { r: 0, g: 0, b: 1, a: 1 } }, true), key: 'def456' },
      ],
    },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.manquees, []);
  assert.deepEqual(issue.releve.variables.filter((variable) => variable.distante).map((variable) => [variable.id, variable.nom]), [[primitive, 'blue/500'], [secondaire, 'blue/base']]);
  assert.equal(issue.releve.collections.some((collection) => collection.id === 'bib' && collection.distante), true);
  assert.equal(appels.get('import:abc123'), 1);
  assert.equal(appels.get('import:def456'), 1);
});

test('un import qui lève laisse la cible introuvable, ou refusée avec le message de la lecture ; un identifiant sans clé ne s’importe pas', async () => {
  const perdue = 'VariableID:aaa111/1:2';
  const protegee = 'VariableID:bbb222/1:3';
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], ['a', 'b', 'l'])],
    [variableFigma('a', 'c', 'a', 'COLOR', { 'c:M': alias(perdue) }), variableFigma('b', 'c', 'b', 'COLOR', { 'c:M': alias(protegee) }), variableFigma('l', 'c', 'l', 'COLOR', { 'c:M': alias('VariableID:9:9') })],
    [],
    [],
    { refusees: new Set([protegee]) },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const issues = new Map(issue.releve.manquees.map((manquee) => [manquee.id, manquee]));
  assert.deepEqual([...issues.keys()].sort(), ['VariableID:9:9', perdue, protegee]);
  assert.deepEqual([issues.get(perdue)?.issue, issues.get(protegee)?.issue, issues.get('VariableID:9:9')?.issue], ['introuvable', 'refusee', 'introuvable']);
  assert.match(issues.get(protegee)?.message ?? '', /Accès refusé/);
  assert.deepEqual([...appels.keys()].filter((cle) => cle.startsWith('import:')).sort(), ['import:aaa111', 'import:bbb222']);
});

test('un mode de bibliothèque qui porte l’identifiant d’un mode local ne le lui prend pas', async () => {
  const blanc = { r: 1, g: 1, b: 1, a: 1 };
  const bleu = { r: 0, g: 0, b: 1, a: 1 };
  const avecMode = (collection: ReturnType<typeof collectionFigma>, mode: string) => ({ ...collection, modes: [{ modeId: mode, name: 'Valeur' }], defaultModeId: mode });
  const { port } = portDeTest(
    [avecMode(collectionFigma('semantique', 'Sémantique', [], ['fond', 'accent']), '2:0'), avecMode(collectionFigma('primitives', 'Primitives', [], ['blanc']), '1:0')],
    [
      variableFigma('fond', 'semantique', 'fond', 'COLOR', { '2:0': alias('blanc') }),
      variableFigma('accent', 'semantique', 'accent', 'COLOR', { '2:0': alias('distante') }),
      variableFigma('blanc', 'primitives', 'Greyscale/White', 'COLOR', { '1:0': blanc }),
    ],
    [variableFigma('distante', 'bib', 'blue/500', 'COLOR', { '1:0': bleu }, true)],
    [avecMode(collectionFigma('bib', 'Bibliothèque', [], ['distante'], true), '1:0')],
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const { releve } = issue;
  assert.deepEqual(releve.collections.map((collection) => [collection.id, collection.modes.map((mode) => mode.id), collection.modeParDefaut]), [['semantique', ['2:0'], '2:0'], ['primitives', ['1:0'], '1:0'], ['bib', ['bib/1:0'], 'bib/1:0']]);
  assert.deepEqual(Object.keys(releve.variables.find((variable) => variable.id === 'distante')?.valeurs ?? {}), ['bib/1:0']);
  const index = indexer(releve);
  const valeurDe = (id: string) => {
    const resultat = resoudre(index, id, {});
    return resultat.statut === 'resolu' ? resultat.valeur : resultat.statut;
  };
  assert.deepEqual(valeurDe('fond'), { nature: 'couleur', couleur: blanc });
  assert.deepEqual(valeurDe('accent'), { nature: 'couleur', couleur: bleu });
});

test(`au plus ${CONCURRENCE} lectures par identifiant sont en vol`, async () => {
  const cibles = Array.from({ length: 40 }, (_, rang) => `d${rang}`);
  const { port, maximumEnVol } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], cibles.map((_, rang) => `a${rang}`))],
    cibles.map((cible, rang) => variableFigma(`a${rang}`, 'c', `a${rang}`, 'FLOAT', { 'c:M': alias(cible) })),
    cibles.map((cible) => variableFigma(cible, 'bib', cible, 'FLOAT', { 'bib:M': 1 }, true)),
    [collectionFigma('bib', 'Bibliothèque', ['M'], cibles, true)],
    { delai: 2 },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  assert.ok(maximumEnVol() <= CONCURRENCE, `${maximumEnVol()} lectures en vol`);
  assert.ok(maximumEnVol() > 1, 'les lectures ne sont pas parallélisées');
});

test(`les imports par clé vont jusqu'à ${IMPORTS_EN_VOL} en vol, au-delà de ${CONCURRENCE}`, async () => {
  let enVol = 0;
  let pic = 0;
  const port = {
    importVariableByKeyAsync: async (cle: string) => {
      enVol += 1;
      pic = Math.max(pic, enVol);
      await new Promise((resolve) => setTimeout(resolve, 2));
      enVol -= 1;
      return variableFigma(cle, 'bib', cle, 'FLOAT', { 'bib:M': 1 }, true);
    },
  } as unknown as Parameters<typeof importerLesValeurs>[0];
  const rendues = await importerLesValeurs(port, Array.from({ length: 40 }, (_, rang) => `k${rang}`));
  assert.equal(Object.keys(rendues).length, 40);
  assert.equal(pic, IMPORTS_EN_VOL);
});

test('une annulation rend la main avant la fin et ne publie aucun relevé partiel', async () => {
  const cibles = Array.from({ length: 200 }, (_, rang) => `d${rang}`);
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], cibles.map((_, rang) => `a${rang}`))],
    cibles.map((cible, rang) => variableFigma(`a${rang}`, 'c', `a${rang}`, 'FLOAT', { 'c:M': alias(cible) })),
    cibles.map((cible) => variableFigma(cible, 'bib', cible, 'FLOAT', { 'bib:M': 1 }, true)),
    [collectionFigma('bib', 'Bibliothèque', ['M'], cibles, true)],
    { delai: 1 },
  );
  let faites = 0;
  const issue = await lireLeReleve(port, 'Fichier', 1, { annulee: () => faites >= 20, progression: (_phase, fait) => { faites = fait; } }, horloge);
  assert.deepEqual(issue, { statut: 'annule' });
  const lues = [...appels.keys()].filter((cle) => cle.startsWith('d')).length;
  assert.ok(lues < cibles.length, `${lues} lectures faites sur ${cibles.length}`);
});

test('une collection étendue garde son parent, ses modes parents et ses surcharges', async () => {
  const base = collectionFigma('base', 'Base', ['Light'], ['v']);
  const extension = { ...collectionFigma('ext', 'Marque B', ['Light B'], ['v']), isExtension: true, parentVariableCollectionId: 'base', rootVariableCollectionId: 'base', modes: [{ modeId: 'ext:Light B', name: 'Light B', parentModeId: 'base:Light' }], variableOverrides: { v: { 'ext:Light B': { r: 0, g: 1, b: 0, a: 1 } } } };
  const { port } = portDeTest([base, extension], [variableFigma('v', 'base', 'fond', 'COLOR', { 'base:Light': { r: 1, g: 1, b: 1, a: 1 } })]);
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const lue = issue.releve.collections.find((collection) => collection.id === 'ext');
  assert.equal(lue?.extension?.parent, 'base');
  assert.equal(lue?.modes[0].parent, 'base:Light');
  assert.deepEqual(lue?.extension?.surcharges.v['ext:Light B'], { nature: 'couleur', couleur: { r: 0, g: 1, b: 0, a: 1 } });
  assert.equal(issue.releve.capacites.collectionsEtendues, true);
});

test('un type de variable inconnu est écarté sans casser la lecture', async () => {
  const { port } = portDeTest([collectionFigma('c', 'X', ['M'], ['a', 'b'])], [variableFigma('a', 'c', 'a', 'FUTUR', { 'c:M': 1 }), variableFigma('b', 'c', 'b', 'FLOAT', { 'c:M': 1 })]);
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut === 'lu' && issue.releve.variables.length, 1);
});

test('le relevé porte l’espace du profil du document, sRGB sans autre précision', async () => {
  const { port } = portDeTest([collectionFigma('c', 'Couleurs', ['M'], ['a'])], [variableFigma('a', 'c', 'a', 'COLOR', { 'c:M': { r: 1, g: 0, b: 0, a: 1 } })]);
  const sansPrecision = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  const p3 = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge, 'display-p3');
  assert.deepEqual([sansPrecision, p3].map((issue) => (issue.statut === 'lu' ? issue.releve.espace : null)), ['srgb', 'display-p3']);
});

test('le sandbox lit le profil du document et le donne à la lecture', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'sandbox', 'arbre.ts'), 'utf8');
  assert.match(code, /lireLeReleveAcquis\([\s\S]*espaceDuProfil\(figma\.root\.documentColorProfile\)/);
});

test('mesurer une phase du mode Tokens range sa durée et ses appels, qu’elle rende une valeur, une promesse ou qu’elle lève', async () => {
  oublierLesPassagesDuModeTokens();
  let maintenant = 100;
  const horloge = () => maintenant;
  assert.equal(mesurerUnePhaseDeTokens('controler-le-catalogue', () => { maintenant += 7; return 'fait'; }, horloge), 'fait');
  const { port } = portDeTest([collectionFigma('c', 'Couleurs', ['Jour'], ['a'], false, 'Jour')], [variableFigma('a', 'c', 'surface', 'COLOR', { 'c:Jour': { r: 0, g: 0, b: 0, a: 1 } })]);
  const rendue = await mesurerUnePhaseDeTokens('lire-structure', async (appels) => {
    const compte = compterLesAppelsDuPort(port, appels);
    await compte.getLocalVariablesAsync();
    await compte.getVariableByIdAsync('a');
    await compte.getVariableByIdAsync('a');
    maintenant += 40;
    return 3;
  }, horloge);
  assert.equal(rendue, 3);
  assert.throws(() => mesurerUnePhaseDeTokens('controler-l-integrite', () => { throw new Error('boum'); }, horloge), /boum/u);
  const sansDemande = { demande: null, englobante: false };
  assert.deepEqual(passagesDuModeTokens(), [
    { phase: 'controler-le-catalogue', ms: 7, debut: 100, fin: 107, ...sansDemande, appels: {} },
    // Les appels locaux et les cibles de la phase deviennent leurs propres passages, du premier début au dernier retour.
    { phase: 'lire-structure', ms: 40, debut: 107, fin: 147, demande: null, englobante: true, appels: { getLocalVariablesAsync: 1, getVariableByIdAsync: 2 } },
    { phase: 'appels-locaux', ms: 0, debut: 107, fin: 107, ...sansDemande, appels: { appels: 1 } },
    { phase: 'cibles-et-imports', ms: 0, debut: 107, fin: 107, ...sansDemande, appels: { appels: 2 } },
    { phase: 'controler-l-integrite', ms: 0, debut: 147, fin: 147, ...sansDemande, appels: {} },
  ]);
  for (let i = 0; i < PASSAGES_RETENUS + 5; i++) mesurerUnePhaseDeTokens('rafraichir', () => i, horloge);
  assert.equal(passagesDuModeTokens().length, PASSAGES_RETENUS, 'le journal garde les derniers passages');
  oublierLesPassagesDuModeTokens();
});

// D2 : lectures groupées. Les compteurs du port rendent la parité et le gain vérifiables.

/** Un port à délais par identifiant, qui note l'ordre des appels et les lectures en vol. */
function portJournalise(collections: CollectionFigma[], distantes: Record<string, CollectionFigma | 'refusee'>, delais: Record<string, number> = {}, variables: VariableFigma[] = []) {
  const journal: string[] = [];
  const appels: Record<string, number> = {};
  let enVol = 0;
  let pic = 0;
  const vol = async (nom: string, delai: number) => {
    journal.push(nom);
    appels[nom.split(':')[0]] = (appels[nom.split(':')[0]] ?? 0) + 1;
    enVol += 1;
    pic = Math.max(pic, enVol);
    await new Promise((resolve) => setTimeout(resolve, delai));
    enVol -= 1;
  };
  const port: PortDeLecture = {
    async getLocalVariableCollectionsAsync() { await vol('collections', delais.collections ?? 0); return collections; },
    async getLocalVariablesAsync() { await vol('variables', delais.variables ?? 0); return variables; },
    async getVariableByIdAsync(id) { await vol(`id:${id}`, delais[id] ?? 0); return variables.find((variable) => variable.id === id) ?? null; },
    async getVariableCollectionByIdAsync(id) {
      await vol(`collection:${id}`, delais[id] ?? 0);
      const trouvee = distantes[id] ?? collections.find((collection) => collection.id === id);
      if (trouvee === 'refusee') throw new Error('Accès refusé');
      return trouvee ?? null;
    },
    async importVariableByKeyAsync(cle) { await vol(`import:${cle}`, 0); throw new Error('Clé absente'); },
  };
  return { port, journal, appels, pic: () => pic };
}

const extensionDe = (id: string, parent: string): CollectionFigma => ({
  ...collectionFigma(id, id, ['Mode'], []), isExtension: true, parentVariableCollectionId: parent, rootVariableCollectionId: parent, variableOverrides: {},
});

test('D2.1 les bases d’extension se lisent ensemble, rangées dans l’ordre des collections, refus compris', async () => {
  const extensions = [extensionDe('e1', 'p1'), extensionDe('e2', 'p2'), extensionDe('e3', 'p3'), extensionDe('e4', 'p1'), extensionDe('e5', 'p4')];
  const { port, journal, appels, pic } = portJournalise(
    [collectionFigma('c', 'Locale', ['M'], []), ...extensions],
    { p1: collectionFigma('p1', 'Base 1', ['M'], []), p3: 'refusee', p4: collectionFigma('p4', 'Base 4', ['M'], []) },
    { p1: 20, p4: 1 },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  // p1 répond après p4 : l'ordre du relevé reste celui des collections qui demandent, non celui des réponses.
  assert.deepEqual(issue.releve.collections.map((collection) => collection.id), ['c', 'e1', 'e2', 'e3', 'e4', 'e5', 'p1', 'p4']);
  assert.deepEqual(issue.releve.manquees.map((m) => [m.id, m.issue, m.depuis]), [['p2', 'introuvable', 'e2'], ['p3', 'refusee', 'e3']]);
  assert.equal(appels.collection, 4, 'une lecture par base distincte');
  const lecturesDeBases = journal.filter((nom) => /^collection:p/.test(nom));
  assert.deepEqual(lecturesDeBases, ['collection:p1', 'collection:p2', 'collection:p3', 'collection:p4']);
  console.log('D2.1 bases : lectures', appels.collection, 'en vol au plus', pic());
  assert.ok(pic() >= 2, 'les bases ne se lisent plus une à une');
});

test(`D2.1 au plus ${CONCURRENCE} bases d’extension sont en vol`, async () => {
  const extensions = Array.from({ length: 30 }, (_, rang) => extensionDe(`e${rang}`, `p${rang}`));
  const distantes = Object.fromEntries(extensions.map((_, rang) => [`p${rang}`, collectionFigma(`p${rang}`, `Base ${rang}`, ['M'], [])]));
  const { port, pic } = portJournalise(extensions, distantes, Object.fromEntries(extensions.map((_, rang) => [`p${rang}`, 2])));
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut === 'lu' && issue.releve.collections.length, 60);
  assert.ok(pic() <= CONCURRENCE, `${pic()} lectures en vol`);
  assert.ok(pic() > 1);
});

test('les collections et les variables locales partent ensemble, et le relevé garde leur ordre', async () => {
  const { port, journal, pic } = portJournalise(
    [collectionFigma('c', 'Locale', ['M'], ['a', 'b'])], {}, { collections: 5, variables: 1 },
    [variableFigma('a', 'c', 'a', 'FLOAT', { 'c:M': 1 }), variableFigma('b', 'c', 'b', 'FLOAT', { 'c:M': 2 })],
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.deepEqual(journal.slice(0, 2), ['collections', 'variables']);
  assert.equal(pic(), 2, 'les deux lectures sont en vol ensemble');
  assert.equal(issue.statut === 'lu' && issue.releve.variables.map((variable) => variable.id).join(), 'a,b');
});

test('une collection que plusieurs variables en vol demandent ne se lit qu’une fois', async () => {
  const cibles = Array.from({ length: 24 }, (_, rang) => `d${rang}`);
  const { port, appels } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], cibles.map((_, rang) => `a${rang}`))],
    cibles.map((cible, rang) => variableFigma(`a${rang}`, 'c', `a${rang}`, 'FLOAT', { 'c:M': alias(cible) })),
    cibles.map((cible) => variableFigma(cible, 'bib', cible, 'FLOAT', { 'bib:M': 1 }, true)),
    [collectionFigma('bib', 'Bibliothèque', ['M'], cibles, true)],
    { delai: 3 },
  );
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut === 'lu' && issue.releve.manquees.length, 0);
  console.log('D2 collection distante : lectures', appels.get('collection:bib'));
  assert.equal(appels.get('collection:bib'), 1);
});

test('D2.2 une cible de bibliothèque se lit par identifiant avant son import par clé, et chaque import suit sa lecture', async () => {
  const cibles = Array.from({ length: 12 }, (_, rang) => `VariableID:cle${rang}/1:1`);
  const importables = cibles.map((cible, rang) => ({ ...variableFigma(cible, 'bib', `v${rang}`, 'FLOAT', { 'bib:M': 1 }, true), key: `cle${rang}` }));
  const journal: string[] = [];
  const { port: base } = portDeTest(
    [collectionFigma('c', 'Interface', ['M'], cibles.map((_, rang) => `a${rang}`))],
    cibles.map((cible, rang) => variableFigma(`a${rang}`, 'c', `a${rang}`, 'FLOAT', { 'c:M': alias(cible) })),
    [], [collectionFigma('bib', 'Bibliothèque', ['M'], cibles, true)],
    { delai: 2, importables },
  );
  const port: PortDeLecture = {
    getLocalVariableCollectionsAsync: () => base.getLocalVariableCollectionsAsync(),
    getLocalVariablesAsync: () => base.getLocalVariablesAsync(),
    getVariableByIdAsync: (id) => { journal.push(`lire:${id}`); return base.getVariableByIdAsync(id); },
    getVariableCollectionByIdAsync: (id) => base.getVariableCollectionByIdAsync(id),
    importVariableByKeyAsync: (cle) => { journal.push(`import:${cle}`); return base.importVariableByKeyAsync(cle); },
  };
  const issue = await lireLeReleve(port, 'Fichier', 1, sansAnnulation, horloge);
  assert.equal(issue.statut === 'lu' && issue.releve.manquees.length, 0);
  for (const [rang, cible] of cibles.entries()) {
    const lecture = journal.indexOf(`lire:${cible}`);
    const importee = journal.indexOf(`import:cle${rang}`);
    assert.ok(lecture >= 0 && importee > lecture, `${cible} : lecture avant import`);
    assert.equal(journal.filter((entree) => entree === `lire:${cible}`).length, 1);
    assert.equal(journal.filter((entree) => entree === `import:cle${rang}`).length, 1);
  }
  let enVol = 0;
  let pic = 0;
  const lent = {
    importVariableByKeyAsync: async (cle: string) => { enVol += 1; pic = Math.max(pic, enVol); await new Promise((resolve) => setTimeout(resolve, 2)); enVol -= 1; return variableFigma(cle, 'bib', cle, 'FLOAT', { 'bib:M': 1 }, true); },
  } as unknown as Parameters<typeof importerLesValeurs>[0];
  await importerLesValeurs(lent, Array.from({ length: 50 }, (_, rang) => `k${rang}`));
  assert.ok(pic <= IMPORTS_EN_VOL, `${pic} imports en vol`);
});
