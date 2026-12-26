/** Le circuit réel de l'écran et l'attente de son contenu, avec la feuille de revue ouverte ou fermée, sur la file du Worker. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { servirLesCalculsDeTokens } from '../src/ui/calculDesTokensWorker';
import { creerAtelierDeTokens } from '../src/ui/calculDesTokensAtelier';
import type { TravailleurDeTokens } from '../src/ui/calculDesTokens';
import type { PluginMessage, UiRequest, RequeteDeTokens } from '../src/messages';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { collection, fichierDeVariables, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { instantaneDeLaLecture, serialiserLInstantane } from '../src/tokens/instantane';
import { releverLesCollections } from '../src/tokens/collections';
import { rapprocherLeChoix, rangerLeChoix } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { aplatirLeContenu } from '../src/tokens/rangement';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { annonceDuFormat } from '../src/tokens/exportTokens';
import { tiree } from './aides/equivalenceDeLExport';
import { mulberry32 } from '../../kit/tests/stress/commun/prng';
import { monter } from './aides/interfaceMontee';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';

test('P47 3.7 Publier attend le contenu du Worker après une case de dossier de styles', () => {
  const worker = workerDansLeProcessus();
  const t = monter('tokens', { fabriquer: () => worker.travailleur, planifier: () => () => {} });
  t.recevoir(reglagesDePublication(t));
  const c = collection('dimensions', 'Dimensions', ['Base']);
  const l = instantaneDeLaLecture(lectureDuFichier(avecDesCles({ collections: [c], variables: [variable(c, 'large', 'large', 'FLOAT', [8])], textStyles: [] })));
  l.stylesDEffet.push({ id: 'ombre', key: 'ko', name: 'Reliefs/Flottant', description: '', effects: [{
    type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.3 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0,
  }] });
  t.recevoir(messageDeLecture(l));
  worker.vider();
  const cartes = comme(t.vue('tokens')).querySelectorAll('.carte');
  const ombres = cartes.find(c => comme(c.querySelector('.nom')).textContent === 'Ombres');
  assert.ok(ombres);
  const caseDossier = comme(ombres.querySelector('.rang input'));
  caseDossier.checked = false;
  caseDossier.dispatchEvent(new Event('change'));
  const pied = () => comme(t.app.querySelector('.pied-de-publication'));
  assert.match(pied().textContent, /Vérification en cours/);
  assert.ok(pied().querySelectorAll('button').filter(b => b.textContent === 'Publier').every(b => b.disabled));
  assert.equal(t.envois.filter(m => m.type === 'calcul-tokens-repli').length, 0);
  worker.vider();
  assert.doesNotMatch(pied().textContent, /Vérification en cours/);
  assert.ok(pied().querySelectorAll('button').some(b => b.textContent === 'Publier' && !b.disabled));
});

test('Actualiser grise les cases jusqu’à la réponse du Worker : aucun clic ne se perd', () => {
  const worker = workerDansLeProcessus();
  const t = monter('tokens', { fabriquer: () => worker.travailleur, planifier: () => () => {} });
  t.recevoir(reglagesDePublication(t));
  const c = collection('dimensions', 'Dimensions', ['Base']);
  const message = messageDeLecture(instantaneDeLaLecture(lectureDuFichier(avecDesCles({ collections: [c], variables: [variable(c, 'large', 'large', 'FLOAT', [8])], textStyles: [] }))));
  const cases = () => t.vue('tokens').querySelectorAll('.case').map(comme);
  t.recevoir(message);
  worker.vider();
  assert.ok(cases().some((une) => !une.disabled));
  t.recevoir({ ...message, generation: message.generation + 1 });
  assert.ok(cases().length > 0 && cases().every((une) => une.disabled));
  worker.vider();
  assert.ok(cases().some((une) => !une.disabled));
});

const json = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur));

function reglagesDePublication(t: ReturnType<typeof monter>) {
  const reglages = t.reglages(true);
  const id = 'github:atelier/interface';
  return { ...reglages, settings: { ...reglages.settings, destination: id, actif: id,
    depots: [{ id, forge: 'github', projet: 'atelier/interface', nom: 'interface', repoUrl: 'https://github.com/atelier/interface', baseBranch: 'main', jeton: true }] } };
}

function lectureInventee(grande = false) {
  const f = grande ? fichierDeTaille() : { fichier: fichierDeVariables() };
  avecDesCles(f.fichier);
  return instantaneDeLaLecture(lectureDuFichier(f.fichier, 'collectionsDistantes' in f ? f : {}));
}

function messageDeLecture(lecture = lectureInventee(), generation = 1): Extract<PluginMessage, { type: 'lecture-tokens' }> {
  return { type: 'lecture-tokens', generation, instantane: serialiserLInstantane(lecture), depot: { etat: 'local' }, envoi: null,
    choix: null, source: 'defaut', nonLu: false, publication: null };
}

function workerDansLeProcessus() {
  const rappels: (() => void)[] = [];
  const requetes: RequeteDeTokens[] = [];
  const reponses: string[] = [];
  const travailleur: TravailleurDeTokens = {
    postMessage: (requete) => { requetes.push(json(requete)); portee.onmessage!({ data: json(requete) }); },
    terminate() {}, onmessage: null, onerror: null, onmessageerror: null,
  };
  const portee = { onmessage: null as null | ((e: { data: RequeteDeTokens }) => void),
    postMessage: (reponse: Parameters<NonNullable<TravailleurDeTokens['onmessage']>>[0]['data']) => {
      reponses.push(reponse.type);
      travailleur.onmessage?.({ data: json(reponse) });
    } };
  servirLesCalculsDeTokens(portee, { differer: (rappel) => { rappels.push(rappel); } });
  return { travailleur, requetes, reponses, avancer() { rappels.shift()?.(); }, vider() { while (rappels.length) rappels.shift()!(); } };
}

async function ecran(absent = false) {
  const { creerCircuitDesTokens } = await import('../src/ui/calculDesTokensEcran');
  const worker = workerDansLeProcessus();
  const messages: PluginMessage[] = [];
  const envois: UiRequest[] = [];
  const attentes: boolean[] = [];
  const traces: unknown[] = [];
  const circuit = creerCircuitDesTokens({ rendre: (m) => { messages.push(json(m)); }, versSandbox: (m) => { envois.push(json(m)); },
    attendre: (enCours) => { attentes.push(enCours); }, tracer: (trace) => { traces.push(trace); },
    calculateur: { fabriquer: () => absent ? null : worker.travailleur, planifier: () => () => {} } });
  return { circuit, worker, messages, envois, attentes, traces };
}

for (const grande of [false, true]) {
  test(`P48 2.3 écran : parité lecture et trois choix tirés sur ${grande ? 'fichierDeTaille' : 'fichierDeVariables'}`, async () => {
    const b = await ecran();
    const lecture = lectureInventee(grande);
    const message = messageDeLecture(lecture);
    b.circuit.recevoir(message);
    b.worker.vider();
    const releve = releverLesCollections(lecture);
    const depart = rapprocherLeChoix(releve, null);
    assert.deepEqual(b.messages.find((m) => m.type === 'collections'), { type: 'collections', releve });
    assert.deepEqual(b.messages.find((m) => m.type === 'choix'), { type: 'choix', etat: depart, source: 'defaut', nonLu: false, publication: null });
    const hasard = mulberry32(20261211);
    for (const choix of [depart, ...Array.from({ length: 3 }, () => tiree({ releve, depart }, hasard))]) {
      if (choix !== depart) { b.circuit.changer(rangerLeChoix(choix)); b.worker.vider(); }
      // Une case rangée est rapprochée par la même fonction que le circuit précédent.
      const etat = choix === depart ? depart : rapprocherLeChoix(releve, rangerLeChoix(choix));
      const requete = b.worker.requetes.filter((r) => r.type === 'vue').at(-1);
      assert.deepEqual(requete?.choix, etat);
      const construit = construireLeContenu(lecture, etat, message.depot);
      const aplati = construit.contenu === null ? null : aplatirLeContenu(construit.contenu);
      const changements = aplati === null ? null : changementsDuContenu(aplati, message.depot, construit.verdict?.jumeau ?? null, null);
      assert.deepEqual(b.messages.filter((m) => m.type === 'vue-du-choix').at(-1), { type: 'vue-du-choix', vue: vueDuChoix(lecture, etat) });
      assert.deepEqual(b.messages.filter((m) => m.type === 'contenu-construit').at(-1), { type: 'contenu-construit', ...construit });
      assert.deepEqual(b.messages.filter((m) => m.type === 'changements').at(-1), { type: 'changements', changements });
      if (construit.contenu !== null) assert.deepEqual(b.messages.filter((m) => m.type === 'format-tokens').at(-1), { type: 'format-tokens', texte: annonceDuFormat(construit.contenu) });
      const verifie = creerAtelierDeTokensAvecLecture(message).servir({ type: 'verifier', demande: 50, generation: 1, choix: etat, empreinte: construit.empreinte });
      assert.equal(verifie.type, 'verifie');
      if (verifie.type === 'verifie') assert.deepEqual(verifierLExport(lecture, etat, construit.empreinte), verifie.verdict);
    }
    assert.equal(b.worker.requetes.filter((r) => r.type === 'lecture').length, 1);
    assert.equal(b.envois.filter((r) => r.type === 'choix').length, 3);
    assert.equal(b.traces.length, b.worker.reponses.length - 1);
  });
}

function creerAtelierDeTokensAvecLecture(message: ReturnType<typeof messageDeLecture>) {
  const atelier = creerAtelierDeTokens();
  atelier.servir({ ...message, type: 'lecture', demande: 1 });
  return atelier;
}

test('P48 2.3 écran : trois cases rapprochées ne construisent que le dernier contenu', async () => {
  const b = await ecran();
  b.circuit.recevoir(messageDeLecture()); b.worker.vider();
  const releve = releverLesCollections(lectureInventee());
  const depart = rapprocherLeChoix(releve, null);
  const hasard = mulberry32(9);
  const avant = b.worker.reponses.filter((r) => r === 'contenu').length;
  for (let i = 0; i < 3; i++) b.circuit.changer(rangerLeChoix(tiree({ releve, depart }, hasard)));
  assert.equal(b.worker.reponses.filter((r) => r === 'contenu').length, avant);
  b.worker.vider();
  assert.equal(b.worker.reponses.filter((r) => r === 'contenu').length, avant + 1);
  const dernier = b.envois.filter((r) => r.type === 'choix').at(-1)!;
  const attendu = construireLeContenu(lectureInventee(), rapprocherLeChoix(releve, dernier.choix), { etat: 'local' });
  assert.deepEqual(b.messages.filter((m) => m.type === 'contenu-construit').at(-1), { type: 'contenu-construit', ...attendu });
});

test('P48 2.3 écran : Actualiser pendant le calcul ignore toute réponse de la génération précédente', async () => {
  const b = await ecran();
  b.circuit.recevoir(messageDeLecture()); b.worker.vider();
  b.circuit.changer(rangerLeChoix(rapprocherLeChoix(releverLesCollections(lectureInventee()), null)));
  b.circuit.recevoir(messageDeLecture(lectureInventee(), 2));
  b.messages.length = 0;
  b.worker.vider();
  assert.equal(b.messages.filter((m) => m.type === 'contenu-construit').length, 1);
  assert.equal(b.worker.requetes.filter((r) => r.type === 'contenu' && r.generation === 2).length, 1);
});

test('P48 2.3 écran : Worker absent, le sandbox reçoit les requêtes sans instantané et le contenu revient', async () => {
  const b = await ecran(true);
  const lecture = messageDeLecture();
  const atelier = creerAtelierDeTokensAvecLecture(lecture);
  b.circuit.recevoir(lecture);
  for (let rang = 0; rang < b.envois.length; rang++) {
    const envoi = b.envois[rang];
    if (envoi.type !== 'calcul-tokens-repli') continue;
    assert.equal('instantane' in envoi.requete, false);
    const resultat = envoi.requete.type === 'lecture' ? atelier.servir({ ...lecture, ...envoi.requete }) : atelier.servir(envoi.requete);
    b.circuit.recevoir({ type: 'reponse-tokens-repli', reponse: { ...resultat, demande: envoi.requete.demande, generation: 1 } });
  }
  assert.equal(b.messages.filter((m) => m.type === 'contenu-construit').length, 1);
  assert.deepEqual(b.attentes, [true, false]);
  const attendu = construireLeContenu(lectureInventee(), rapprocherLeChoix(releverLesCollections(lectureInventee()), null), { etat: 'local' });
  assert.deepEqual(b.messages.filter((m) => m.type === 'contenu-construit').at(-1), { type: 'contenu-construit', ...attendu });
});

for (const feuilleOuverte of [false, true]) for (const nonLu of [false, true]) test(`P48 2.3 pied ${feuilleOuverte ? 'avec feuille' : 'sans feuille'} : vérification en cours avant contenu, puis ${nonLu ? 'Télécharger' : 'Publier'} renvoie son empreinte`, async () => {
  const worker = workerDansLeProcessus();
  const t = monter('tokens', { fabriquer: () => worker.travailleur, planifier: () => () => {} });
  const collections = [collection('a', 'Tailles', ['Base']), collection('b', 'Espacements', ['Base'])];
  const fichier = avecDesCles({ collections, variables: collections.map((c, i) => variable(c, `v-${i}`, 'grand', 'FLOAT', [8])), textStyles: [] });
  const lecture = instantaneDeLaLecture(lectureDuFichier(fichier));
  const message = { ...messageDeLecture(lecture), nonLu };
  t.recevoir(reglagesDePublication(t));
  t.recevoir(message);
  worker.avancer();
  const pied = () => comme(t.app.querySelector('.pied-de-publication'));
  const verifierLAttente = () => {
    assert.ok(pied().textContent.includes('Vérification en cours'));
    assert.ok(pied().querySelectorAll('button').filter((b) => ['Publier', 'Télécharger'].includes(b.textContent)).every((b) => b.disabled));
  };
  verifierLAttente();
  worker.vider();
  if (feuilleOuverte) {
    t.recevoir({ type: 'changements', changements: { source: 'base', historiqueNonLu: false, posteTropGrand: false,
      identique: false, rienAPublier: false, entrees: [{ nature: 'nouvelle', apres: { p: 'tailles.grand', t: 'number', v: { '': 'a' }, a: { '': '8' } } }] } });
    comme(t.vue('tokens').querySelector('.chg-section .bande-element')).clic();
    assert.ok(document.body.querySelector('.feuille-voile-haut'));
  }
  if (!nonLu) {
    const caseACocher = comme(t.vue('tokens').querySelector('.case'));
    caseACocher.checked = false; caseACocher.dispatchEvent(new Event('change'));
    assert.equal(caseACocher.checked, false);
    verifierLAttente();
    if (feuilleOuverte) assert.ok(document.body.querySelector('.feuille-voile-haut'));
    worker.vider();
  }
  assert.equal(pied().textContent.includes('Vérification en cours'), false);
  const bouton = pied().querySelectorAll('button').find((b) => b.textContent === (nonLu ? 'Télécharger' : 'Publier') && !b.disabled)!;
  assert.ok(bouton);
  bouton.clic();
  const publication = t.envois.find((m) => m.type === (nonLu ? 'telecharger-tokens' : 'publier'));
  const choix = t.envois.filter((m) => m.type === 'choix').at(-1)?.choix as ReturnType<typeof rangerLeChoix> | undefined;
  const etat = rapprocherLeChoix(releverLesCollections(lecture), choix ?? null);
  assert.equal(publication?.empreinte, construireLeContenu(lecture, etat, message.depot).empreinte);
});

test('P48 2.4 pied : une génération reçue pendant Publier conserve l’étape et le bouton occupé', async () => {
  const worker = workerDansLeProcessus();
  const t = monter('tokens', { fabriquer: () => worker.travailleur, planifier: () => () => {} });
  t.recevoir(reglagesDePublication(t));
  const c = collection('dimensions', 'Dimensions', ['Base']);
  const fichier = avecDesCles({ collections: [c], variables: [variable(c, 'large', 'large', 'FLOAT', [8])], textStyles: [] });
  const lecture = messageDeLecture(instantaneDeLaLecture(lectureDuFichier(fichier)));
  t.recevoir(lecture);
  worker.vider();
  const pied = () => comme(t.app.querySelector('.pied-de-publication'));
  const bouton = pied().querySelectorAll('button').find((b) => b.textContent === 'Publier' && !b.disabled)!;
  assert.ok(bouton);
  bouton.clic();
  const operation = t.envois.find((m) => m.type === 'publier')!.operation;
  t.recevoir({ type: 'phase', texte: 'Étape inventée', operation });
  t.recevoir({ ...lecture, generation: 2 });
  worker.vider();
  assert.ok(pied().querySelectorAll('button').filter((b) => ['Publier', 'Télécharger'].includes(b.textContent)).every((b) => b.disabled));
  assert.ok(t.vue('tokens').textContent.includes('Étape inventée'));
  t.recevoir({ type: 'status', state: 'success', text: 'Publication inventée terminée', operation });
  assert.equal(comme(pied().querySelector('.etat-de-publication .ligne-fixe-texte')).title, 'Publication inventée terminée');
});

for (const panne of ['perimee', 'echec'] as const) test(`P48 2.5 écran : verifier rendu ${panne} demande le même verdict au sandbox`, async () => {
  const b = await ecran();
  const lecture = messageDeLecture();
  b.circuit.recevoir(lecture);
  b.worker.vider();
  const contenu = b.messages.find((m) => m.type === 'contenu-construit')!;
  assert.ok(contenu.type === 'contenu-construit');
  const etat = rapprocherLeChoix(releverLesCollections(lectureInventee()), null);
  b.worker.travailleur.postMessage = (requete) => b.worker.travailleur.onmessage!({ data: {
    type: panne, demande: requete.demande, generation: requete.generation, recuA: 0, calculDebutA: 0, calculFinA: 0,
  } });
  b.circuit.recevoir({ type: 'verification-tokens', operation: 9, generation: 1, empreinte: contenu.empreinte, choix: rangerLeChoix(etat) });
  const repli = b.envois.find((m) => m.type === 'calcul-tokens-repli');
  assert.ok(repli && repli.type === 'calcul-tokens-repli' && repli.requete.type === 'verifier');
  const resultat = creerAtelierDeTokensAvecLecture(lecture).servir(repli.requete);
  b.circuit.recevoir({ type: 'reponse-tokens-repli', reponse: { ...resultat, demande: repli.requete.demande, generation: 1 } });
  const retour = b.envois.find((m) => m.type === 'tokens-verifies');
  const rapproche = rapprocherLeChoix(releverLesCollections(lectureInventee()), rangerLeChoix(etat));
  assert.deepEqual(retour, { type: 'tokens-verifies', operation: 9, generation: 1, choix: rapproche,
    verdict: verifierLExport(lectureInventee(), rapproche, contenu.empreinte) });
});

const lectureProvisoire = () => ({ ...messageDeLecture(), depot: { etat: 'non-lu' as const, raison: 'Lecture en cours' }, provisoire: true as const });
const depotLu = (choix: ReturnType<typeof rangerLeChoix> | null = null): Extract<PluginMessage, { type: 'depot-des-tokens' }> =>
  ({ type: 'depot-des-tokens', generation: 1, depot: { etat: 'local' }, envoi: null, choix, source: choix ? 'publication' : 'defaut', nonLu: false, publication: choix });

test('P62 écran : une lecture provisoire montre les cartes sans construire de contenu, et ignore les cases', async () => {
  const b = await ecran();
  b.circuit.recevoir(lectureProvisoire());
  b.worker.vider();
  assert.deepEqual(b.worker.requetes.map(({ type }) => type), ['lecture', 'vue']);
  assert.deepEqual(b.messages.map(({ type }) => type), ['collections', 'choix', 'vue-du-choix']);
  assert.deepEqual(b.attentes, [true], 'le pied attend toujours');
  b.circuit.changer(rangerLeChoix(rapprocherLeChoix(releverLesCollections(lectureInventee()), null)));
  assert.equal(b.envois.length, 0);
});

test('P62 écran : le dépôt reçu ensuite rend le même contenu qu’une lecture entière, sans renvoyer les variables', async () => {
  const entiere = await ecran();
  entiere.circuit.recevoir(messageDeLecture());
  entiere.worker.vider();
  const b = await ecran();
  b.circuit.recevoir(lectureProvisoire());
  b.worker.vider();
  b.circuit.recevoir(depotLu());
  b.worker.vider();
  assert.equal(b.worker.requetes.filter(({ type }) => type === 'lecture').length, 1);
  for (const type of ['collections', 'choix', 'vue-du-choix', 'contenu-construit', 'changements'] as const) {
    assert.deepEqual(b.messages.filter((m) => m.type === type).at(-1), entiere.messages.filter((m) => m.type === type).at(-1), type);
  }
  assert.deepEqual(b.attentes, [true, true, false]);
});

test('P62 écran : un dépôt arrivé pendant le relevé des collections montre un seul choix, le sien', async () => {
  const b = await ecran();
  const releve = releverLesCollections(lectureInventee());
  const depart = rapprocherLeChoix(releve, null);
  const publie = rangerLeChoix({ ...depart, collections: depart.collections.map((c, rang) => ({ ...c, exportee: rang === 0 })) });
  b.circuit.recevoir(lectureProvisoire());
  b.circuit.recevoir(depotLu(publie));
  b.worker.vider();
  const choix = b.messages.filter((m) => m.type === 'choix');
  assert.equal(choix.length, 1);
  assert.deepEqual(choix[0], { type: 'choix', etat: rapprocherLeChoix(releve, publie), source: 'publication', nonLu: false, publication: publie });
  assert.equal(b.messages.filter((m) => m.type === 'contenu-construit').length, 1);
});

test('P62 écran : Worker absent, le dépôt se rejoue au sandbox comme une lecture, sans son contenu', async () => {
  const b = await ecran(true);
  b.circuit.recevoir(lectureProvisoire());
  b.circuit.recevoir(depotLu());
  assert.deepEqual(b.envois, [
    { type: 'calcul-tokens-repli', requete: { type: 'lecture', demande: 1, generation: 1 } },
    { type: 'calcul-tokens-repli', requete: { type: 'lecture', demande: 2, generation: 1 } },
  ]);
});
