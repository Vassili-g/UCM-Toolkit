/** Le domaine preparation du sandbox : le plan, le rangement, le texte échangé, la création des variables et le retour au composant. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import type { PluginMessage } from '../src/messages';
import type { PreparationVue } from '../src/messages/preparation';
import {
  CLE_DES_PREPARATIONS, lireLesPreparations, rangerUnePreparation, texteDeLaPreparation, type PreparationRangee,
} from '../src/preparations';
import {
  commencerUneAnalyse, correctionsDeLAnalyse, prendreLaPlaceDUneEcriture, reinitialiserLAnalyse, retenirLesCorrections,
} from '../src/sandbox/analyse';
import { couleursEnDur, demandeUneSaisie, detailDuCandidat, reponseSaisie } from '../src/ui/preparation';
import { TEXTES_PREPARATION } from '../src/ui/textes/preparation';
import type { Contexte } from '../src/sandbox/contexte';
import { TYPES, traiter, traiterAvec, variablesPubliees, type Acces } from '../src/sandbox/preparation';
import type { ResultatDeCreation } from '../src/ecriture/variables';

const FOND = 'components/alert/color/danger/soft/background';

function banc(options: { declaration?: boolean; catalogue?: CatalogueDeReference | null; publiees?: ReadonlyMap<string, readonly string[]> | null; creer?: Acces['creer'] } = {}) {
  const stockage = new Map<string, unknown>();
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: {
      async getAsync(cle: string) { return stockage.get(cle); },
      async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); },
    },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(options.declaration ?? true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  let rang = 0;
  const appels: PreparationRangee[] = [];
  const acces: Acces = {
    catalogue: async () => (options.catalogue === undefined ? catalogue() : options.catalogue),
    publiees: async () => (options.publiees === undefined ? new Map([[FOND, ['cle-1']]]) : options.publiees),
    creer: async (preparation, opts) => { appels.push(preparation); return (options.creer ?? (async () => resultat()))(preparation, opts); },
    renommer: async () => ({ ecrites: [], sautees: [] }),
    fichier: () => ({ nom: 'Composants', cle: 'abc' }),
    identifiant: () => `prep-${++rang}`,
    maintenant: () => '2026-10-23T10:00:00.000Z',
  };
  const traiter = traiterAvec(acces);
  return {
    contexte, envoyes, stockage, appels, traiter,
    dernier: <T extends PluginMessage['type']>(type: T) => envoyes.filter((m) => m.type === type).at(-1) as Extract<PluginMessage, { type: T }>,
  };
}

const resultat = (extras: Partial<ResultatDeCreation> = {}): ResultatDeCreation => ({
  refus: null, collections: [], etats: { [FOND]: 'creee' }, echecs: [], divergentes: [], creees: 1, remplacees: 0, gardees: 0, sautees: 0, journal: true, ...extras,
});

function catalogue(): CatalogueDeReference {
  const theme = ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/danger/soft/${fin}`);
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: theme.map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

const layer = (id: string, extras: Partial<LayerLu> = {}): LayerLu => ({
  id, nom: id, type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } }],
  liaisons: [], valeursEnDur: [], ...extras,
});
const releve = (cle = 'jeu-1'): ReleveDeComposant => ({
  version: 1, jeu: { cle, id: cle, nom: 'Alert' },
  proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
  variants: [{ id: 'danger', nom: 'danger', valeurs: { Palette: 'danger', Style: 'soft' }, modesEffectifs: {}, layers: [layer('container')] }],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

function analyse(b: ReturnType<typeof banc>, cle = 'jeu-1') {
  const identite = commencerUneAnalyse(cle, ['n'], b.contexte);
  retenirLesCorrections(identite, [], releve(cle));
  return identite;
}

const rangee = (id = 'prep-1', extras: Partial<PreparationRangee> = {}): PreparationRangee => ({
  id, creeLe: '2026-10-23T10:00:00.000Z', regles: [],
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu-1', nom: 'Alert' } },
  variables: [{ nom: FOND, type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }, layers: [{ id: 'container', variant: 'danger', champ: 'fills', indice: 0 }] }],
  ...extras,
});

test('le domaine traite les six demandes de la note N1 et la liaison du retour', () => {
  assert.deepEqual([...TYPES].sort(), ['abandonner-preparation', 'copier-preparation', 'creer-variables', 'lier-preparation', 'lire-preparations', 'lire-texte', 'preparer']);
});

test('preparer : une analyse périmée, un fichier hors UCM, une library illisible ou sans thème ne rendent aucun plan', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await b.traiter({ type: 'preparer', analyse: { sujet: 'jeu-1', generation: 99 }, reponses: {} }, b.contexte);
  assert.equal(b.dernier('plan-de-preparation').refus, 'analyse-perimee');

  const hors = banc({ declaration: false });
  await hors.traiter({ type: 'preparer', analyse: analyse(hors), reponses: {} }, hors.contexte);
  assert.equal(hors.dernier('plan-de-preparation').refus, 'hors-ucm');

  const illisible = banc({ catalogue: null });
  await illisible.traiter({ type: 'preparer', analyse: analyse(illisible), reponses: {} }, illisible.contexte);
  assert.equal(illisible.dernier('plan-de-preparation').refus, 'library-illisible');

  const sansTheme = banc({ catalogue: { ...catalogue(), collections: catalogue().collections.filter(({ role }) => role !== 'theme') } });
  await sansTheme.traiter({ type: 'preparer', analyse: analyse(sansTheme), reponses: {} }, sansTheme.contexte);
  assert.equal(sansTheme.dernier('plan-de-preparation').refus, 'sans-cibles');
  reinitialiserLAnalyse();
});

for (const [nom, teamLibrary, refus] of [
  ['Figma refuse la lecture des libraries', { getAvailableLibraryVariableCollectionsAsync: async () => { throw new Error('indisponible'); } }, 'library-illisible'],
  ['une collection de library ne se lit pas', { getAvailableLibraryVariableCollectionsAsync: async () => [{ key: 'k', name: 'theme', libraryName: 'Tokens' }], getVariablesInLibraryCollectionAsync: async () => { throw new Error('indisponible'); } }, 'library-illisible'],
  ['aucune library n’est activée', { getAvailableLibraryVariableCollectionsAsync: async () => [] }, 'sans-cibles'],
] as const) test(`preparer dans un fichier sans theme, quand ${nom}, refuse par ${refus}`, async () => {
  reinitialiserLAnalyse();
  const b = banc();
  Object.assign(b.contexte.figma, { teamLibrary, variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [] } });
  await traiter({ type: 'preparer', analyse: analyse(b), reponses: {} }, b.contexte);
  assert.equal(b.dernier('plan-de-preparation').refus, refus);
  reinitialiserLAnalyse();
});

test('preparer : sans réponse, le plan porte la question du dossier et rien ne se range ; avec réponse et ranger, la préparation est rangée', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const identite = analyse(b);
  await b.traiter({ type: 'preparer', analyse: identite, reponses: {} }, b.contexte);
  const ouvert = b.dernier('plan-de-preparation');
  assert.equal(ouvert.refus, null);
  assert.deepEqual(ouvert.plan?.questions.map(({ id }) => id), ['dossier:soft']);
  assert.equal(b.stockage.size, 0);

  await b.traiter({ type: 'preparer', analyse: identite, reponses: { 'dossier:soft': 'surface' }, ranger: true }, b.contexte);
  const rangees = b.dernier('preparations');
  assert.equal(rangees.nouvelle, 'prep-1');
  const vue: PreparationVue = rangees.preparations[0];
  assert.deepEqual(vue.source, { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu-1', nom: 'Alert' } });
  assert.deepEqual(vue.variables.map(({ nom, etat, layers }) => [nom, etat, layers]), [[FOND, 'a-creer', 1]]);
  assert.ok(b.stockage.has(CLE_DES_PREPARATIONS));

  const incomplet = banc();
  await incomplet.traiter({ type: 'preparer', analyse: analyse(incomplet), reponses: {}, ranger: true }, incomplet.contexte);
  assert.equal(incomplet.dernier('plan-de-preparation').refus, 'questions-ouvertes');
  assert.equal(incomplet.stockage.size, 0);
  reinitialiserLAnalyse();
});

test('preparer : chaque candidat d’une question montre la cible qu’il donnerait, la couleur seulement quand le catalogue la porte', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await b.traiter({ type: 'preparer', analyse: analyse(b), reponses: {} }, b.contexte);
  const { apercus } = b.dernier('plan-de-preparation');
  assert.deepEqual(Object.keys(apercus), ['dossier:soft']);
  const parDossier = apercus['dossier:soft'];
  assert.deepEqual(parDossier.surface.map(({ role, cible }) => [role, cible]), [['background', 'theme/danger/soft/surface/default']]);
  assert.deepEqual(parDossier.solid.map(({ role, cible }) => [role, cible]), [['background', 'theme/danger/soft/solid/default']]);
  assert.equal(parDossier.page, undefined);
  assert.equal(typeof parDossier.surface[0].crans?.light, 'number');
  assert.equal(parDossier.surface[0].couleur, undefined);

  const coloree = catalogue();
  coloree.collections = coloree.collections.map((collection) => (collection.role === 'theme' ? { ...collection, modes: [{ id: 'm-light', nom: 'Light' }, { id: 'm-dark', nom: 'Dark' }] } : collection));
  coloree.variables = coloree.variables.map((variable) => {
    if (variable.nom === 'theme/danger/soft/surface/default') return { ...variable, valeurs: { 'm-light': { alias: 'base' }, 'm-dark': { valeur: { r: 0, g: 0, b: 0, a: 1 } } } };
    if (variable.nom === 'theme/danger/soft/solid/default') return { ...variable, etat: 'non-chargee' as const };
    return variable;
  }).concat({ cle: 'base', nom: 'primitives/rouge/100', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { 'm-light': { valeur: { r: 1, g: 0.5, b: 0, a: 1 } } } });
  const avecCouleur = banc({ catalogue: coloree });
  await avecCouleur.traiter({ type: 'preparer', analyse: analyse(avecCouleur), reponses: {} }, avecCouleur.contexte);
  const avecValeurs = avecCouleur.dernier('plan-de-preparation').apercus['dossier:soft'];
  assert.equal(avecValeurs.surface[0].couleur, '#FF8000');
  assert.equal(avecValeurs.solid[0].couleur, undefined);

  // Une opacité posée sur l'alias et une autre sur la couleur visée se multiplient.
  const translucide = banc({ catalogue: { ...coloree, variables: coloree.variables.map((variable) => {
    if (variable.nom === 'theme/danger/soft/surface/default') return { ...variable, valeurs: { 'm-light': { alias: 'base', opacite: { fraction: 0.5 } } } };
    if (variable.cle === 'base') return { ...variable, valeurs: { 'm-light': { valeur: { r: 1, g: 0.5, b: 0, a: 1 }, opacite: { fraction: 0.4 } } } };
    return variable;
  }) } });
  await translucide.traiter({ type: 'preparer', analyse: analyse(translucide), reponses: {} }, translucide.contexte);
  assert.equal(translucide.dernier('plan-de-preparation').apercus['dossier:soft'].surface[0].couleur, '#FF800033');
  reinitialiserLAnalyse();
});

test('preparer : une taille en dur sans token exact reste en dur, sans variable ni question, et la préparation se range', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const identite = commencerUneAnalyse('jeu-1', ['n'], b.contexte);
  const arrondi = layer('container', { valeursEnDur: [{ champ: 'cornerRadius', valeur: 13 }] });
  retenirLesCorrections(identite, [], { ...releve(), variants: [{ ...releve().variants[0], layers: [arrondi] }] });
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { 'dossier:soft': 'surface' } }, b.contexte);
  const { plan, mesures, apercus } = b.dernier('plan-de-preparation');
  assert.equal(plan?.variables.some(({ type }) => type === 'FLOAT'), false);
  assert.equal(plan?.questions.some(({ id }) => id.startsWith('cible:')), false);
  assert.deepEqual(plan?.sansCible?.map(({ nom, champ, famille, valeur }) => [nom, champ, famille, valeur]), [['components/alert/size/radius', 'cornerRadius', 'radius', 13]]);
  assert.deepEqual(mesures, {});
  assert.deepEqual(apercus, {});
  reinitialiserLAnalyse();
});

test('lire-texte range la préparation reçue, envoie ses règles ; copier-preparation rend le même texte', async () => {
  const b = banc();
  const reglee = rangee('prep-7', { regles: [{ ancien: 'error', nouveau: 'danger', composant: 'alert' }] });
  await b.traiter({ type: 'lire-texte', texte: texteDeLaPreparation(reglee) }, b.contexte);
  assert.equal(b.dernier('preparations').nouvelle, 'prep-7');
  assert.deepEqual(b.dernier('regles-recues').regles.map(({ ancien, nouveau }) => [ancien, nouveau]), [['error', 'danger']]);
  await b.traiter({ type: 'copier-preparation', preparation: 'prep-7' }, b.contexte);
  assert.equal(b.dernier('preparation-texte').texte, texteDeLaPreparation(reglee));
});

test('lire-texte refuse un texte illisible, d’un autre format, d’une version future ou à champ faux, sans rien ranger', async () => {
  const b = banc();
  const valide = JSON.parse(texteDeLaPreparation(rangee()));
  const essais: [string, string, string?][] = [
    ['pas du json', 'illisible'],
    [JSON.stringify({ ...valide, format: 'autre' }), 'format'],
    [JSON.stringify({ ...valide, version: 2 }), 'future'],
    [JSON.stringify({ ...valide, id: undefined }), 'champ-faux', 'id'],
  ];
  for (const [texte, motif, champ] of essais) {
    await b.traiter({ type: 'lire-texte', texte }, b.contexte);
    assert.deepEqual(b.dernier('texte-refuse'), { type: 'texte-refuse', motif, ...(champ ? { champ } : {}) });
  }
  assert.equal(b.stockage.size, 0);
  assert.equal(b.envoyes.some(({ type }) => type === 'regles-recues'), false);
});

test('abandonner-preparation retire seulement la préparation nommée ; copier-preparation d’une absente renvoie la liste', async () => {
  const b = banc();
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee('prep-1'));
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee('prep-2'));
  await b.traiter({ type: 'abandonner-preparation', preparation: 'prep-1' }, b.contexte);
  assert.deepEqual(b.dernier('preparations').preparations.map(({ id }) => id), ['prep-2']);
  await b.traiter({ type: 'copier-preparation', preparation: 'prep-1' }, b.contexte);
  assert.equal(b.envoyes.some(({ type }) => type === 'preparation-texte'), false);
});

test('creer-variables : l’état de chaque variable est rangé, l’analyse se périme, les comptes sont rendus', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  const identite = analyse(b);
  await b.traiter({ type: 'creer-variables', preparation: 'prep-1' }, b.contexte);
  const rendu = b.dernier('variables-creees');
  assert.deepEqual([rendu.creees, rendu.gardees, rendu.sautees, rendu.refus], [1, 0, 0, null]);
  assert.equal((await lireLesPreparations(b.contexte.figma.clientStorage as never))[0].etats?.[FOND], 'creee');
  assert.equal(correctionsDeLAnalyse(identite), null);
  assert.deepEqual(b.envoyes.filter(({ type }) => type === 'perime').length, 1);
  reinitialiserLAnalyse();
});

test('creer-variables : une préparation absente, une autre opération en cours ou un refus de l’écriture ne rangent rien', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await b.traiter({ type: 'creer-variables', preparation: 'absente' }, b.contexte);
  assert.equal(b.dernier('variables-creees').refus, 'introuvable');

  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'autre', generation: 0 });
  await b.traiter({ type: 'creer-variables', preparation: 'prep-1' }, b.contexte);
  assert.equal(b.dernier('variables-creees').refus, 'occupe');
  assert.equal(b.appels.length, 0);
  if ('liberer' in place) place.liberer();

  const refuse = banc({ creer: async () => resultat({ refus: 'destination-ambigue', etats: {}, creees: 0, collections: [{ id: 'C:3', nom: 'components' }, { id: 'C:4', nom: 'Components' }] }) });
  await rangerUnePreparation(refuse.contexte.figma.clientStorage as never, rangee());
  await refuse.traiter({ type: 'creer-variables', preparation: 'prep-1' }, refuse.contexte);
  const message = refuse.dernier('variables-creees');
  assert.deepEqual([message.refus, message.collections.length], ['destination-ambigue', 2]);
  assert.equal((await lireLesPreparations(refuse.contexte.figma.clientStorage as never))[0].etats, undefined);
  assert.equal(refuse.envoyes.some(({ type }) => type === 'perime'), false);
  reinitialiserLAnalyse();
});

test('creer-variables : une écriture qui lève saute tout en lecture, périme l’analyse et libère la place', async () => {
  reinitialiserLAnalyse();
  const b = banc({ creer: async () => { throw new Error('Figma refuse'); } });
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  analyse(b);
  await b.traiter({ type: 'creer-variables', preparation: 'prep-1' }, b.contexte);
  assert.deepEqual([b.dernier('variables-creees').refus, b.dernier('variables-creees').sautees], ['lecture', 1]);
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'suite', generation: 0 });
  assert.ok('liberer' in place);
  if ('liberer' in place) place.liberer();
  reinitialiserLAnalyse();
});

test('lier-preparation : une variable publiée donne une liaison retenue, l’autre reste sans case', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  const identite = analyse(b);
  await b.traiter({ type: 'lier-preparation', analyse: identite, preparation: 'prep-1' }, b.contexte);
  const publiee = b.dernier('liaisons-preparees');
  assert.equal(publiee.refus, null);
  assert.deepEqual(publiee.corrections.map(({ id }) => id), ['preparation:prep-1:container:fills:0']);
  assert.ok(correctionsDeLAnalyse(identite)?.has('preparation:prep-1:container:fills:0'));

  const attente = banc({ publiees: new Map() });
  await rangerUnePreparation(attente.contexte.figma.clientStorage as never, rangee());
  await attente.traiter({ type: 'lier-preparation', analyse: analyse(attente), preparation: 'prep-1' }, attente.contexte);
  const sansCase = attente.dernier('liaisons-preparees');
  assert.deepEqual([sansCase.corrections.length, sansCase.enAttente.length], [0, 1]);
  reinitialiserLAnalyse();
});

test('lier-preparation : seulement sur la même clé de jeu, jamais hors UCM, jamais sur une analyse périmée ou une library illisible', async () => {
  reinitialiserLAnalyse();
  const autre = banc();
  await rangerUnePreparation(autre.contexte.figma.clientStorage as never, rangee());
  await autre.traiter({ type: 'lier-preparation', analyse: analyse(autre, 'jeu-2'), preparation: 'prep-1' }, autre.contexte);
  assert.equal(autre.dernier('liaisons-preparees').refus, 'autre-composant');

  await autre.traiter({ type: 'lier-preparation', analyse: analyse(autre), preparation: 'absente' }, autre.contexte);
  assert.equal(autre.dernier('liaisons-preparees').refus, 'introuvable');

  await autre.traiter({ type: 'lier-preparation', analyse: { sujet: 'jeu-1', generation: 999 }, preparation: 'prep-1' }, autre.contexte);
  assert.equal(autre.dernier('liaisons-preparees').refus, 'analyse-perimee');

  const hors = banc({ declaration: false });
  await rangerUnePreparation(hors.contexte.figma.clientStorage as never, rangee());
  await hors.traiter({ type: 'lier-preparation', analyse: analyse(hors), preparation: 'prep-1' }, hors.contexte);
  assert.equal(hors.dernier('liaisons-preparees').refus, 'hors-ucm');

  const illisible = banc({ publiees: null });
  await rangerUnePreparation(illisible.contexte.figma.clientStorage as never, rangee());
  await illisible.traiter({ type: 'lier-preparation', analyse: analyse(illisible), preparation: 'prep-1' }, illisible.contexte);
  assert.equal(illisible.dernier('liaisons-preparees').refus, 'library-illisible');
  reinitialiserLAnalyse();
});

test('une question de nom sans candidat demande une saisie, et un texte vide n’envoie rien', () => {
  assert.equal(demandeUneSaisie({ id: 'nom:Frame 12', candidats: [] }), true);
  assert.equal(demandeUneSaisie({ id: 'nom:badge', candidats: [{ nom: 'badge' }] }), false);
  assert.equal(demandeUneSaisie({ id: 'palette:-', candidats: [] }), false);
  assert.equal(reponseSaisie('   '), null);
  assert.equal(reponseSaisie(''), null);
  assert.equal(reponseSaisie(' carte '), 'carte');
});

test('les couleurs en dur se comptent une fois par nom et par hexadécimal', () => {
  const lieu = (layer: string) => ({ variant: 'v', layer, champ: 'fills' });
  const lignes = couleursEnDur([
    { nom: 'components/alert/color/background', champ: 'fills', hexa: '#FF0000', lieu: lieu('a'), raison: 'sans-regle' as const },
    { nom: 'components/alert/color/background', champ: 'fills', hexa: '#FF0000', lieu: lieu('b'), raison: 'sans-regle' as const },
    { nom: 'components/alert/color/foreground', champ: 'fills', hexa: '#00FF00', lieu: lieu('c'), raison: 'absente-du-theme' as const, cible: 'theme/primary/surface/subtle' },
  ]);
  assert.equal(lignes.length, 2);
  assert.equal(lignes[1].absente, 'theme/primary/surface/subtle');
  assert.equal(TEXTES_PREPARATION.preparationCouleurEnDur('#FF0000'), 'aucun token du thème ne vaut #FF0000 : reste en dur');
  assert.equal(TEXTES_PREPARATION.absenteDuTheme('theme/primary/surface/subtle'), '`theme/primary/surface/subtle` manque dans le thème.');
  assert.equal(TEXTES_PREPARATION.creerDepuisTokens, 'Créez-la depuis le mode Tokens.');
  assert.equal(TEXTES_PREPARATION.preparationResteEnDur(1), '1 valeur reste en dur : Architect ne crée pas de token dans theme ni dans layout. Elle reste dans À faire dans Figma.');
  assert.match(TEXTES_PREPARATION.preparationResteEnDur(3), /^3 valeurs restent en dur .* Elles restent/);
});

// Figma nomme une variable sans sa collection : `danger/soft/surface/default` dans `theme`, `alert/color/…` dans `components`.
const sansPrefixe = (library: CatalogueDeReference): CatalogueDeReference => ({
  ...library,
  variables: library.variables.map((variable) => ({ ...variable, nom: variable.nom.replace(new RegExp(`^${variable.collection}/`), '') })),
});

test('preparer : une library aux noms sans préfixe de collection donne les mêmes cibles, montrées avec leur collection', async () => {
  reinitialiserLAnalyse();
  const b = banc({ catalogue: sansPrefixe(catalogue()) });
  await b.traiter({ type: 'preparer', analyse: analyse(b), reponses: { 'dossier:soft': 'surface' }, ranger: true }, b.contexte);
  const rangee = b.dernier('preparations').preparations[0];
  assert.deepEqual(rangee.variables.map(({ nom, cibles }) => [nom, cibles]), [[FOND, { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }]]);

  const ouvert = banc({ catalogue: sansPrefixe(catalogue()) });
  await ouvert.traiter({ type: 'preparer', analyse: analyse(ouvert), reponses: {} }, ouvert.contexte);
  const { apercus } = ouvert.dernier('plan-de-preparation');
  assert.deepEqual(apercus['dossier:soft'].surface.map(({ cible }) => cible), ['theme/danger/soft/surface/default']);
  reinitialiserLAnalyse();
});

test('les variables publiées se retrouvent par chemin complet, que le nom redise ou non la collection', () => {
  const library: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'c', nom: 'components', role: 'components', modes: [], etat: 'lue' }, { cle: 't', nom: 'theme', role: 'theme', modes: [], etat: 'lue' }],
    variables: [
      { cle: 'k1', nom: 'alert/color/danger/soft/background', collection: 'c', type: 'COLOR', etat: 'presente' },
      { cle: 'k2', nom: 'components/alert/color/danger/soft/foreground', collection: 'c', type: 'COLOR', etat: 'presente' },
      { cle: 'k3', nom: 'alert/color/danger/soft/border', collection: 't', type: 'COLOR', etat: 'presente' },
    ],
  };
  assert.deepEqual([...variablesPubliees(library)], [[FOND, ['k1']], ['components/alert/color/danger/soft/foreground', ['k2']]]);
});

test('lier-preparation : une variable publiée sans préfixe de collection donne sa liaison', async () => {
  reinitialiserLAnalyse();
  const b = banc({ publiees: variablesPubliees({
    version: 1, library: null, collections: [{ cle: 'c', nom: 'components', role: 'components', modes: [], etat: 'lue' }],
    variables: [{ cle: 'cle-1', nom: 'alert/color/danger/soft/background', collection: 'c', type: 'COLOR', etat: 'presente' }],
  }) });
  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  await b.traiter({ type: 'lier-preparation', analyse: analyse(b), preparation: 'prep-1' }, b.contexte);
  const publiee = b.dernier('liaisons-preparees');
  assert.deepEqual([publiee.corrections.length, publiee.enAttente.length], [1, 0]);
  assert.equal(publiee.corrections[0].apres && 'cle' in publiee.corrections[0].apres ? publiee.corrections[0].apres.cle : null, 'cle-1');
  reinitialiserLAnalyse();
});

test('preparer : deux collections de thème bloquent la Préparation, le plan garde les deux clés candidates, et ranger ne range rien (P31, 3.31)', async () => {
  reinitialiserLAnalyse();
  const base = catalogue();
  const deuxThemes: CatalogueDeReference = {
    ...base,
    collections: [...base.collections, { cle: 'theme-2', nom: 'theme-2', role: 'theme', modes: [], etat: 'lue' }],
    variables: [...base.variables, { cle: 'z', nom: 'theme/danger/soft/surface/default', collection: 'theme-2', type: 'COLOR', etat: 'presente' }],
  };
  const b = banc({ catalogue: deuxThemes });
  await b.traiter({ type: 'preparer', analyse: analyse(b), reponses: { 'dossier:soft': 'surface' } }, b.contexte);
  const { plan, refus } = b.dernier('plan-de-preparation');
  assert.equal(refus, 'collections-en-double');
  assert.deepEqual(plan?.collectionsEnDouble, [{ role: 'theme', retenue: 'theme', ignoree: 'theme-2' }]);
  assert.equal(plan?.variables[0].vise, null);
  assert.deepEqual(plan?.questions.find(({ id }) => id.startsWith('cible:'))?.candidats.map(({ cle }) => cle), ['v0', 'z']);
  await b.traiter({ type: 'preparer', analyse: analyse(b), reponses: { 'dossier:soft': 'surface' }, ranger: true }, b.contexte);
  assert.equal(b.dernier('plan-de-preparation').refus, 'collections-en-double');
  assert.equal(b.envoyes.some((message) => message.type === 'preparations'), false, 'rien n’est rangé');
  reinitialiserLAnalyse();
});

test('le constat de deux collections nomme les deux collections entre accents graves et dit ce qui est bloqué', () => {
  const T = TEXTES_PREPARATION;
  assert.equal(T.preparationCollectionsEnDoubleTitre('theme', 'theme', 'theme-2'), 'Ce fichier a deux collections de thème : `theme` et `theme-2`.');
  assert.equal(T.preparationCollectionsEnDoubleTitre('layout', 'layout', 'sizes'), 'Ce fichier a deux collections de mise en page : `layout` et `sizes`.');
  assert.equal(T.preparationCollectionsEnDoubleTitre('components', 'components', 'components-2'), 'Ce fichier a deux collections de composants : `components` et `components-2`.');
  assert.match(T.preparationCollectionsEnDoubleTexte(), /ne prépare rien/);
});

/**
 * P31 3.24 (A4) : le plan et le retour portent les instances que la lecture n'a pas lues et la couverture partielle. Un relevé fabriqué qui
 * porte la preuve de lecture (`emplacementsLus`) et une instance non lue au plafond.
 */
function releveAvecUneInstanceNonLue(): ReleveDeComposant {
  const base = releve();
  const [variant] = base.variants;
  const pastille = layer('pastille', {
    nom: 'pastille', type: 'INSTANCE', parent: 'container', peintures: [], sorte: 'piece-interne',
    instanceDe: { cle: 'cle-Pastille', nom: 'Pastille', distante: false, pilotee: null },
    nonLuSousInstance: [{ cause: 'plafond-instance', motif: 'l’instance dépasse 500 calques comparés' }],
  });
  return { ...base, variants: [{ ...variant, layers: [...variant.layers, pastille] }], lecture: { ...base.lecture, emplacementsLus: true } };
}

test('P31 3.24 (4) : le plan et le message du retour portent l’instance non lue et la couverture partielle, jamais complète', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  const identite = commencerUneAnalyse('jeu-1', ['n'], b.contexte);
  retenirLesCorrections(identite, [], releveAvecUneInstanceNonLue());
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { 'dossier:soft': 'surface' } }, b.contexte);
  const attendue = {
    etat: 'partielle',
    nonLues: [{ variant: 'danger', occurrence: 'pastille', nom: 'pastille', piece: 'Pastille', causes: [{ cause: 'plafond-instance', motif: 'l’instance dépasse 500 calques comparés' }] }],
  };
  assert.deepEqual(b.dernier('plan-de-preparation').plan?.couverture, attendue);

  await rangerUnePreparation(b.contexte.figma.clientStorage as never, rangee());
  await b.traiter({ type: 'lier-preparation', analyse: identite, preparation: 'prep-1' }, b.contexte);
  const liaisons = b.dernier('liaisons-preparees');
  assert.equal(liaisons.refus, null);
  assert.deepEqual(liaisons.corrections.map(({ id }) => id), ['preparation:prep-1:container:fills:0'], 'les lignes lues se lient');
  assert.deepEqual(liaisons.couverture, attendue);

  // Un relevé qui porte la preuve et aucune instance non lue est complet ; un relevé sans preuve reste inconnu.
  const complet = commencerUneAnalyse('jeu-1', ['n'], b.contexte);
  retenirLesCorrections(complet, [], { ...releve(), lecture: { ...releve().lecture, emplacementsLus: true } });
  await b.traiter({ type: 'preparer', analyse: complet, reponses: { 'dossier:soft': 'surface' } }, b.contexte);
  assert.deepEqual(b.dernier('plan-de-preparation').plan?.couverture, { etat: 'complete', nonLues: [] });
  const ancien = commencerUneAnalyse('jeu-1', ['n'], b.contexte);
  retenirLesCorrections(ancien, [], releve());
  await b.traiter({ type: 'lier-preparation', analyse: ancien, preparation: 'prep-1' }, b.contexte);
  assert.deepEqual(b.dernier('liaisons-preparees').couverture, { etat: 'inconnue', nonLues: [] });
  reinitialiserLAnalyse();
});

test('P31 3.32 : deux candidats de même nom se montrent par leur collection, la référence seulement quand la collection est aussi la même', () => {
  const T = TEXTES_PREPARATION;
  const nom = 'components/Button/color/background';
  const deuxCollections = [{ cle: 'k-1', collection: 'components', nom }, { cle: 'k-2', collection: 'components 2', nom }];
  const details = deuxCollections.map((candidat) => detailDuCandidat(candidat, deuxCollections));
  assert.deepEqual(details, [T.preparationCandidatDeLaCollection('components'), T.preparationCandidatDeLaCollection('components 2')]);
  assert.ok(details.every((detail) => !detail.includes('k-1') && !detail.includes('k-2')), 'aucune référence quand la collection suffit');

  const memeCollection = [{ cle: 'k-1', collection: 'theme', nom: 'theme/Primary/solid' }, { cle: 'k-2', collection: 'theme', nom: 'theme/primary/solid' }];
  assert.deepEqual(memeCollection.map((candidat) => detailDuCandidat(candidat, memeCollection)), [T.preparationCandidatDeLaCle('k-1', 'theme'), T.preparationCandidatDeLaCle('k-2', 'theme')]);

  assert.equal(detailDuCandidat({ cle: 'k-3', nom }, [{ cle: 'k-3', nom }]), T.preparationCandidatDeLaCle('k-3'), 'sans collection connue, la référence reste le seul repère');
  assert.equal(detailDuCandidat({ nom: 'surface' }, [{ nom: 'surface' }]), T.preparationDescriptions.surface ?? '');
});
