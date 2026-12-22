/**
 * P58, la page Library hors du sandbox. Le sandbox lit le fichier, le Worker calcule la page : le message est le même par le Worker et par le
 * repli, la réponse d'une demande remplacée ne part pas à l'écran, et un choix rangé pendant le calcul n'est pas recouvert par l'ancien.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { PluginMessage } from '../src/messages';
import { creerControlesDistants, DEMANDES_DE_LIBRARY } from '../src/nomenclature/controlesDistants';
import type { IssueDuCalculDistant, PortDeCalculDistant } from '../src/nomenclature/distant';
import { calculerLaPageLibrary, type EntreeDeLaPageLibrary } from '../src/nomenclature/pageLibrary';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiterAvec } from '../src/sandbox/configuration';
import { oublierLaLectureGardee } from '../src/sandbox/structure';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { figmaLibre } from './outils/configurationDeTest';
import { verifierLesImportsDuWorker } from './outils/importsDuWorker';
import { chaineDuWorker, parLePont } from './outils/travailleurRelie';

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
type Page = Extract<PluginMessage, { type: 'regles-d-alias' }>;

/** Un fichier libre avec une règle cochée, un dossier hors règle et deux groupes aux mêmes noms. */
function fichier() {
  const noms = Array.from({ length: 20 }, (_, rang) => `n${rang}`);
  const tailles = [variableFigma('t12', 't', 'taille/12', 'FLOAT', { 't:v': 12 })];
  const reliees = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((n) => variableFigma(`ok-${n}`, 'm', `espace/${n}`, 'FLOAT', { 'm:v': alias('t12') }));
  const texte = ['x', 'y', 'z'].map((n) => variableFigma(`texte-${n}`, 'm', `texte/${n}`, 'FLOAT', { 'm:v': 12 }));
  const groupes = ['clair', 'sombre'].flatMap((groupe) => noms.map((n) => variableFigma(`${groupe}-${n}`, 'g', `${groupe}/${n}`, 'FLOAT', { 'g:v': 12 })));
  const { port } = portDeTest(
    [collectionFigma('t', 'Tailles', ['v'], ['t12']), collectionFigma('m', 'Mise en page', ['v'], [...reliees, ...texte].map((v) => v.id)), collectionFigma('g', 'Mode', ['v'], groupes.map((v) => v.id))],
    [...tailles, ...reliees, ...texte, ...groupes],
  );
  const { contexte, messages } = figmaLibre(port, new Map());
  const pages = (): Page[] => messages.filter((m): m is Page => m.type === 'regles-d-alias');
  return { contexte, pages };
}
const REGLE = { source: 'Mise en page', cible: 'Tailles', type: null };

/** Un port que le test fait répondre lui-même. */
function portManuel() {
  const demandes: { readonly demande: number; readonly entree: EntreeDeLaPageLibrary; repondre(issue: IssueDuCalculDistant): void }[] = [];
  const port: PortDeCalculDistant = {
    calculer({ demande, travail }) {
      assert.equal(travail.sorte, 'calculer-la-library');
      let repondre: (issue: IssueDuCalculDistant) => void = () => {};
      const issue = new Promise<IssueDuCalculDistant>((resoudre) => { repondre = resoudre; });
      demandes.push({ demande, entree: (travail as { entree: EntreeDeLaPageLibrary }).entree, repondre });
      return { issue, annuler() {} };
    },
  };
  // Borné par le temps : le code testé rend la main par des minuteries, et 1 000 tours de `setImmediate` durent 8 ms sur la CI.
  const attendre = async (nombre: number): Promise<void> => {
    const limite = Date.now() + 10_000;
    while (demandes.length < nombre && Date.now() < limite) await new Promise((suite) => setTimeout(suite, 1));
    assert.ok(demandes.length >= nombre, `${demandes.length} demande(s) reçue(s) sur ${nombre}`);
  };
  return { port, demandes, attendre };
}
const MESURE = { recuA: 1, demarrage: false, travailleurRecuA: 1, calculDebutA: 1, calculFinA: 2 };
const reponse = (entree: EntreeDeLaPageLibrary): IssueDuCalculDistant =>
  ({ type: 'calcule', resultat: { sorte: 'page-library', message: calculerLaPageLibrary(entree) }, mesure: MESURE, envoyeA: 1, recuA: 3 });
const avecPort = (port: PortDeCalculDistant | null) => traiterAvec(() => creerControlesDistants({ port, noter: () => {} }));

/** Les demandes, l'entrée et la page que le Worker d'un fichier reçoit et rend. */
async function entreeDuFichier() {
  const manuel = portManuel();
  const b = fichier();
  const lu = avecPort(manuel.port)({ type: 'ranger-regles-d-alias', regles: [REGLE] }, b.contexte);
  await manuel.attendre(1);
  manuel.demandes[0].repondre({ type: 'repli', cause: 'echec' });
  await lu;
  return manuel.demandes[0].entree;
}

test('le Worker et le sandbox rendent le même message', async () => {
  const parLeSandbox = fichier();
  await avecPort(null)({ type: 'ranger-regles-d-alias', regles: [REGLE] }, parLeSandbox.contexte);
  const attendu = parLeSandbox.pages().at(-1)!;
  assert.equal(attendu.dossiersHorsRegle?.[0].dossier, 'texte');
  assert.equal(attendu.paires?.[0].differences, 0);

  reinitialiserLAnalyse();
  const { port, envoyes } = chaineDuWorker();
  const parLeWorker = fichier();
  await avecPort(port)({ type: 'ranger-regles-d-alias', regles: [REGLE] }, parLeWorker.contexte);
  assert.deepEqual(envoyes.map(({ travail }) => travail.sorte), ['calculer-la-library']);
  assert.ok(envoyes[0].demande > DEMANDES_DE_LIBRARY);
  assert.deepEqual(parLeWorker.pages().at(-1), parLePont(attendu));
});

for (const cause of ['indisponible', 'demarrage', 'echec', 'delai'] as const) {
  test(`un repli « ${cause} » donne la même page, calculée dans le sandbox`, async () => {
    const entree = await entreeDuFichier();
    const port: PortDeCalculDistant = { calculer: () => ({ issue: Promise.resolve({ type: 'repli', cause }), annuler() {} }) };
    const issue = await creerControlesDistants({ port, noter: () => {} }).calculerLaLibrary(1, entree);
    assert.deepEqual(issue, { message: calculerLaPageLibrary(entree), voie: 'sandbox', repli: cause });
  });
}

test('sans Worker le sandbox calcule la page, et il ne calcule pas une page remplacée', async () => {
  const entree = await entreeDuFichier();
  const sansPort = creerControlesDistants({ port: null, noter: () => {} });
  assert.deepEqual(await sansPort.calculerLaLibrary(1, entree), { message: calculerLaPageLibrary(entree), voie: 'sandbox' });
  assert.equal(await sansPort.calculerLaLibrary(1, entree, () => true), null);
});

test('la réponse d’une demande remplacée ne part pas à l’écran', async () => {
  const manuel = portManuel();
  const traiter = avecPort(manuel.port);
  const b = fichier();
  const premiere = traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  await manuel.attendre(1);
  const seconde = traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  await manuel.attendre(2);
  manuel.demandes[1].repondre(reponse(manuel.demandes[1].entree));
  await seconde;
  manuel.demandes[0].repondre(reponse({ ...manuel.demandes[0].entree, catalogue: null }));
  await premiere;
  assert.equal(b.pages().length, 1);
  assert.equal(b.pages()[0].lectureEchouee, undefined);
});

test('un choix rangé pendant le calcul relance la page au lieu d’être recouvert', async () => {
  const manuel = portManuel();
  const traiter = avecPort(manuel.port);
  const b = fichier();
  const lecture = traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  await manuel.attendre(1);
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: true }, b.contexte);
  manuel.demandes[0].repondre(reponse(manuel.demandes[0].entree));
  await manuel.attendre(2);
  manuel.demandes[1].repondre(reponse(manuel.demandes[1].entree));
  await lecture;
  assert.deepEqual(b.pages().map((page) => page.choixDesJeux?.champs), [['graisse'], ['graisse']]);
  assert.equal(b.pages()[1].paires?.length, 1);
});

test('le calcul de la page et le Worker ne tirent ni figma, ni le socle d’interface, ni le journal', () => {
  for (const entree of ['src/nomenclature/pageLibrary.ts', 'src/ui/nomenclature/calculDesNomsWorker.ts']) verifierLesImportsDuWorker(entree, 'src/nomenclature/pageLibrary.ts');
});
