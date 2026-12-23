/**
 * L'ouverture du mode Tokens : les variables du fichier s'affichent avant les cibles de leurs alias, la demande des variables part avant
 * l'interface, et l'écran de chargement cède à la première vue du mode affiché.
 */
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';

import { DELAI_D_APPARITION_MS, DUREE_DU_FONDU_MS } from 'ucm-plugin-socle/src/ui/EcranDeChargement';
import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

import type { Disposition } from '../src/fenetre';
import { CONCURRENCE, lireLeReleveAcquis, type PhaseDeLecture, type VariableFigma } from '../src/lecture';
import type { PluginMessage, UiRequest } from '../src/messages';
import type { Releve } from '../src/modele';
import { oublierLAcquisition } from '../src/sandbox/acquisition';
import { annulees, traiter } from '../src/sandbox/arbre';
import type { Contexte } from '../src/sandbox/contexte';
import { avecLesLocalesDOuverture, demanderLesLocalesDOuverture } from '../src/sandbox/ouverture';
import { constatDeChaine } from '../src/ui/chaine';
import { etatInitial, poserReleve, retirerLeReleveProvisoire } from '../src/ui/etat';
import { creerOuverture } from '../src/ui/ouverture';
import { creerPied } from '../src/ui/pied';
import { TEXTES } from '../src/ui/textes';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

poserLeDom();

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

/** Un fichier de `nombre` variables, chacune alias d'une variable de library ; Figma met un tour à rendre chaque cible. */
function fichier(nombre: number) {
  const rangs = Array.from({ length: nombre }, (_, rang) => rang);
  return portDeTest(
    [collectionFigma('c', 'Interface', ['M'], rangs.map((rang) => `a${rang}`))],
    rangs.map((rang) => variableFigma(`a${rang}`, 'c', `fond/${rang}`, 'FLOAT', { 'c:M': alias(`d${rang}`) })),
    rangs.map((rang) => variableFigma(`d${rang}`, 'bib', `cran/${rang}`, 'FLOAT', { 'bib:M': rang }, true)),
    [collectionFigma('bib', 'Bibliothèque', ['M'], rangs.map((rang) => `d${rang}`), true)],
    { delai: 1 },
  );
}

const lire = (port: ReturnType<typeof fichier>['port'], options: Parameters<typeof lireLeReleveAcquis>[6], annulee = () => false) =>
  lireLeReleveAcquis(port, 'Fichier', 1, { annulee }, () => 1234, 'srgb', options);

test('le relevé provisoire porte les variables du fichier avant la lecture de la première cible, et laisse le relevé final inchangé', async () => {
  const nombre = CONCURRENCE + 1;
  const { port, appels } = fichier(nombre);
  const recus: { releve: Releve; ciblesLues: number }[] = [];
  const avec = await lire(port, { provisoire: (releve) => recus.push({ releve: structuredClone(releve), ciblesLues: [...appels.keys()].filter((cle) => cle.startsWith('d')).length }) });
  const sans = await lire(fichier(nombre).port, {});
  assert.equal(recus.length, 1);
  assert.equal(recus[0].ciblesLues, 0);
  assert.deepEqual(recus[0].releve.variables.map(({ id }) => id), Array.from({ length: nombre }, (_, rang) => `a${rang}`));
  assert.equal(recus[0].releve.collections[0].nom, 'Interface');
  assert.ok(avec.statut === 'lu' && sans.statut === 'lu');
  assert.deepEqual(avec.releve, sans.releve);
});

test('aucun relevé provisoire quand la lecture restante tient en un lot, ou sans variable', async () => {
  let recus = 0;
  await lire(fichier(CONCURRENCE).port, { provisoire: () => { recus += 1; } });
  await lire(fichier(0).port, { provisoire: () => { recus += 1; } });
  assert.equal(recus, 0);
});

test('la conversion des variables rend la main, donne son compte et s’arrête à l’annulation', async (t) => {
  // Chaque lecture d'horloge avance d'une seconde : le budget de copie s'épuise à chaque variable.
  let maintenant = 0;
  t.mock.method(Date, 'now', () => { maintenant += 1000; return maintenant; });
  const { port } = fichier(3);
  const comptes: string[] = [];
  let respirations = 0;
  const suivi = { annulee: () => respirations >= 2, progression: (phase: PhaseDeLecture, fait: number, total: number) => { comptes.push(`${phase} ${fait}/${total}`); } };
  const issue = await lireLeReleveAcquis(port, 'Fichier', 1, suivi, () => 1, 'srgb', { respirer: async () => { respirations += 1; } });
  assert.deepEqual(issue, { statut: 'annule' });
  assert.deepEqual(comptes, ['collections 0/1', 'variables 0/0', 'variables 1/3', 'variables 2/3']);
});

test('les listes demandées à l’ouverture servent une seule lecture, et leur refus attend cette lecture', async () => {
  const { port, appels } = fichier(1);
  demanderLesLocalesDOuverture(port);
  assert.deepEqual([appels.get('local:collections'), appels.get('local:variables')], [1, 1]);
  const premier = avecLesLocalesDOuverture(port);
  assert.equal((await lire(premier, {})).statut, 'lu');
  assert.deepEqual([appels.get('local:collections'), appels.get('local:variables')], [1, 1]);
  assert.equal(avecLesLocalesDOuverture(port), port, 'la seconde lecture demande Figma');

  const refus = { ...port, getLocalVariablesAsync: async (): Promise<readonly VariableFigma[]> => { throw new Error('Figma refuse'); } };
  demanderLesLocalesDOuverture(refus);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await assert.rejects(lire(avecLesLocalesDOuverture(refus), {}), /Figma refuse/);
});

test('le sandbox envoie le relevé provisoire à la seule demande qui le veut, avant le relevé', async () => {
  const contexte = () => {
    const { port } = fichier(CONCURRENCE + 1);
    const envoyes: PluginMessage[] = [];
    const root = { name: 'Fichier', documentColorProfile: 'SRGB', getSharedPluginData: () => '', getSharedPluginDataKeys: () => [] };
    return { envoyes, contexte: { figma: { root, variables: port } as unknown as PluginAPI, envoyer: (message: PluginMessage) => { envoyes.push(message); }, surveillerLeDocument: () => {} } as Contexte };
  };
  const types = (envoyes: readonly PluginMessage[]) => envoyes.map(({ type }) => type).filter((type) => type !== 'progression');
  const premiere = contexte();
  await traiter({ type: 'lire-releve', demande: 1, provisoire: true }, premiere.contexte);
  assert.deepEqual(types(premiere.envoyes), ['releve-provisoire', 'releve']);
  assert.equal((premiere.envoyes.find(({ type }) => type === 'releve-provisoire') as { demande: number }).demande, 1);
  const suivante = contexte();
  await traiter({ type: 'lire-releve', demande: 2 }, suivante.contexte);
  assert.deepEqual(types(suivante.envoyes), ['releve']);
  annulees.clear();
  oublierLAcquisition();
});

test('un relevé provisoire se retire entier, et un alias en attente ne se dit pas inaccessible', () => {
  const etat = etatInitial();
  const releve = { ...({} as Releve), format: 1, revision: 1, fichier: 'F', luA: 1, espace: 'srgb', manquees: [], capacites: { collectionsEtendues: false, variablesDistantes: false }, collections: [], variables: [] } as unknown as Releve;
  poserReleve(etat, releve);
  const app = { etat } as unknown as Parameters<typeof constatDeChaine>[0];
  const inaccessible = { statut: 'inaccessible', cible: 'd1', etapes: [] } as unknown as Parameters<typeof constatDeChaine>[1];
  assert.equal(constatDeChaine(app, inaccessible)?.titre, TEXTES.constat.inaccessible.titre);
  retirerLeReleveProvisoire(etat);
  assert.equal(etat.releve, releve, 'un relevé complet reste');
  etat.releveProvisoire = true;
  assert.equal(constatDeChaine(app, inaccessible), TEXTES.valeurEnLecture);
  retirerLeReleveProvisoire(etat);
  assert.deepEqual([etat.releve, etat.releveOriginal, etat.index, etat.resolveur, etat.arbres, etat.releveProvisoire], [null, null, null, null, [], false]);
});

test('le pied donne le compte de la lecture en cours à la place de l’heure, sur les variables déjà affichées', () => {
  const etat = etatInitial();
  const pied = creerPied({ etat });
  const element = comme(pied.element);
  const [perimetre, fraicheur, lecture] = ['.pied-perimetre', '.pied-fraicheur', '.pied-lecture'].map((classe) => element.querySelector(classe)!);
  etat.lecture = { statut: 'en-cours', demande: 1, phase: 'variables', fait: 1, total: 4 };
  pied.mettreAJour();
  assert.equal(lecture.hidden, true, 'sans variable affichée, l’écran de chargement donne le compte');
  poserReleve(etat, { format: 1, revision: 1, fichier: 'F', luA: 1, espace: 'srgb', manquees: [], capacites: { collectionsEtendues: false, variablesDistantes: false }, collections: [], variables: [] } as unknown as Releve);
  etat.lecture = { statut: 'en-cours', demande: 1, phase: 'references', fait: 12, total: 48 };
  pied.mettreAJour();
  assert.equal(perimetre.textContent, TEXTES.perimetre(0, 0));
  assert.deepEqual([fraicheur.hidden, lecture.hidden], [true, false]);
  assert.equal(lecture.children[0].textContent, 'Lecture des cibles des alias, 12 sur 48');
  assert.equal(element.querySelector('.jauge')?.getAttribute('aria-valuenow'), '0.25');
  etat.lecture = { statut: 'attente' };
  pied.mettreAJour();
  assert.deepEqual([fraicheur.hidden, lecture.hidden], [false, true]);
});

function fenetre(disposition: Disposition) {
  const racine = document.createElement('main');
  const envois: UiRequest[] = [];
  const mode = { courant: disposition };
  const ouverture = creerOuverture({ racine, logo: '<svg></svg>', disposition: () => mode.courant, envoyer: (message) => envois.push(message) });
  const contenu = document.createElement('div');
  ouverture.monter(contenu);
  const element = comme(racine);
  return { ouverture, envois, mode, racine: element, contenu, ecran: () => element.querySelector('.ecran-chargement'), texte: () => element.querySelector('.ecran-chargement-texte')?.textContent };
}

test('l’écran de chargement suit la lecture du mode affiché et cède à sa première vue, une seule fois', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const f = fenetre('large');
    assert.ok(f.racine.hasAttribute('data-chargement'));
    f.ouverture.suivre('large', { texte: 'Lecture des variables, 10 sur 40', fait: 10, total: 40 });
    f.ouverture.suivre('etroite', { texte: 'Lecture de la sélection…', fait: 0, total: 0 });
    assert.equal(f.texte(), 'Lecture des variables, 10 sur 40');
    f.ouverture.montrer('etroite');
    assert.ok(f.ouverture.enCours(), 'la sélection reçue ne montre rien dans le mode Tokens');
    // Le mode change pendant le chargement : l'écran reste au-dessus du nouveau contenu.
    f.mode.courant = 'etroite';
    f.ouverture.monter(document.createElement('div'));
    assert.ok(f.ecran());
    mock.timers.tick(DELAI_D_APPARITION_MS);
    f.ouverture.montrer('etroite');
    f.ouverture.montrer('etroite');
    assert.deepEqual(f.envois, [{ type: 'premiere-vue' }]);
    assert.equal(f.racine.hasAttribute('data-chargement'), false);
    mock.timers.tick(DUREE_DU_FONDU_MS);
    assert.equal(f.ecran(), null);
    f.ouverture.monter(f.contenu);
    assert.equal(f.ecran(), null, 'un changement de mode ne le ramène pas');
  } finally {
    mock.timers.reset();
  }
});
