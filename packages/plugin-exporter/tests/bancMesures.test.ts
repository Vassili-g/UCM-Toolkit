/** Les sondes du banc ne rendent que des durées, comptes et empreintes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { collection, variable } from './fichierDeVariables';
import { buildSync } from 'esbuild';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

test('le faux Worker calcule les mêmes empreintes que le sandbox sans publier SECRET', async () => {
  const { mesurerDansLeTravailleur } = await import('../src/banc/travailleur');
  const { creerCalculateurDuBanc } = await import('../src/banc/clientTravailleur');
  const { creerCalculsTokens } = await import('../src/banc/calculTokens');
  const { serialiserLInstantane } = await import('../src/tokens/instantane');
  const { lectureDuFichier, avecDesCles } = await import('./aides/lectureDuFichier');
  const { fichierDeTaille } = await import('./aides/fichierDeTaille');
  const f = fichierDeTaille({ parCollection: 5 });
  const lecture = lectureDuFichier(avecDesCles(f.fichier), f);
  lecture.document.name = 'SECRET';
  const plan = creerCalculsTokens(lecture);
  for (const c of plan.calculs) c.retenir(c.calculer());
  let faux: any;
  const bilan: any = await new Promise(resolve => {
    const client = creerCalculateurDuBanc({ envoyer: resolve, fabriquer: () => {
      faux = { terminate() {}, postMessage(requete: any) {
        setTimeout(() => faux.onmessage({ data: mesurerDansLeTravailleur(requete) }), 0);
      } };
      setTimeout(() => faux.onmessage({ data: { type: 'demarre' } }), 0);
      return faux;
    } });
    client.demarrer();
    client.recevoir({ demande: 1, texte: JSON.stringify(serialiserLInstantane(lecture)), envoyeA: Date.now() });
  });
  assert.deepEqual(bilan.sorties, plan.sorties());
  assert.equal(Object.keys(bilan.etapes).length, plan.calculs.length);
  assert.ok(Object.values(bilan.etapes).every((m: any) => m.passages === 1));
  assert.ok(!JSON.stringify(bilan).includes('SECRET'));
});

test('un Worker muet donne demarrage sans publier la requête', async () => {
  const { creerCalculateurDuBanc } = await import('../src/banc/clientTravailleur');
  let rappel = () => {};
  let bilan: any;
  let termine = false;
  const client = creerCalculateurDuBanc({ envoyer: b => { bilan = b; },
    fabriquer: () => ({ postMessage() {}, terminate() { termine = true; }, onmessage: null, onerror: null, onmessageerror: null }),
    planifier: f => { rappel = f; return () => {}; } });
  client.demarrer();
  client.recevoir({ demande: 1, texte: 'SECRET', envoyeA: 0 });
  rappel();
  assert.equal(bilan.cause, 'demarrage');
  assert.equal(termine, true);
  assert.ok(!JSON.stringify(bilan).includes('SECRET'));
});

test('la lecture décomposée compte les quatre API et le parcours des valeurs hôtes', async () => {
  const { mesurerLaLecture } = await import('../src/banc/lecture');
  const c = collection('SECRET', 'SECRET', ['SECRET']);
  const v = variable(c, 'SECRET', 'SECRET', 'STRING', ['SECRET']);
  const appels = [0, 0, 0, 0];
  const api: any = {
    getLocalVariableCollectionsAsync: async () => { appels[0]++; return [c]; },
    getLocalVariablesAsync: async () => { appels[1]++; return [v]; },
    getVariableByIdAsync: async () => { appels[2]++; return v; },
    getVariableCollectionByIdAsync: async () => { appels[3]++; return c; },
  };
  const bilan = await mesurerLaLecture({ variablesDistantes: [v], collectionsDistantes: [c], variablesIllisibles: new Set(), collectionsDistantesIllisibles: new Set() } as any, api);
  assert.deepEqual(appels, [1, 1, 1, 1]);
  for (const [rang, nom] of ['getLocalVariableCollectionsAsync', 'getLocalVariablesAsync', 'getVariableByIdAsync', 'getVariableCollectionByIdAsync'].entries()) {
    assert.equal((bilan as any)[nom].appels, appels[rang]);
  }
  assert.equal(bilan.valuesByMode.valeurs, 1);
  assert.ok(!JSON.stringify(bilan).includes('SECRET'));
});

for (const methode of ['longtask', 'retard-setTimeout']) test(`l’écran mesure ses tâches par ${methode}`, () => {
  const source = buildSync({ entryPoints: [join(__dirname, '../src/banc/ecranClient.ts')], bundle: true, write: false, platform: 'browser' }).outputFiles[0].text;
  let recevoir: (e: any) => void = () => {};
  let temps = 0;
  let resultat: any;
  let observe = false;
  let deconnecte = false;
  const timers = new Map<number, { f: () => void; ms: number }>();
  let numero = 0;
  class Observer {
    static supportedEntryTypes = methode === 'longtask' ? ['longtask'] : [];
    observe() { observe = true; }
    takeRecords() { return [{ duration: 81 }, { duration: 22 }]; }
    disconnect() { deconnecte = true; }
  }
  runInNewContext(source, {
    parent: { postMessage: (m: any) => { resultat = m.pluginMessage; } },
    addEventListener: (_nom: string, f: (e: any) => void) => { recevoir = f; },
    performance: { now: () => temps }, PerformanceObserver: Observer,
    setTimeout: (f: () => void, ms: number) => { timers.set(++numero, { f, ms }); return numero; },
    clearTimeout: (id: number) => timers.delete(id),
  });
  if (methode !== 'longtask') {
    temps = 131;
    const [id, timer] = [...timers][0]; timers.delete(id); timer.f();
  }
  recevoir({ data: { pluginMessage: { type: 'taches-ecran' } } });
  for (let i = 0; i < 2; i++) {
    const [id, timer] = [...timers].find(([, t]) => t.ms === 0)!;
    timers.delete(id); timer.f();
  }
  assert.equal(resultat.type, 'taches-ecran-resultat');
  assert.equal(resultat.bilan.methode, methode);
  assert.equal(resultat.bilan.plusLongueMs, 81);
  assert.equal(resultat.bilan.plusDe50Ms, 1);
  assert.equal(timers.size, 0);
  assert.equal(observe, methode === 'longtask');
  assert.equal(deconnecte, methode === 'longtask');
});

for (const methode of ['longtask', 'retard-setTimeout']) test(`la fenêtre de signature isole ses tâches par ${methode}`, () => {
  const source = buildSync({ entryPoints: [join(__dirname, '../src/banc/ecranClient.ts')], bundle: true, write: false, platform: 'browser' }).outputFiles[0].text;
  let recevoir: (e: any) => void = () => {};
  const reponses: any[] = [];
  let temps = 0;
  let numero = 0;
  const timers = new Map<number, { f: () => void; ms: number }>();
  const observateurs: any[] = [];
  class Observer {
    static supportedEntryTypes = methode === 'longtask' ? ['longtask'] : [];
    entrees: { duration: number }[] = [];
    constructor() { observateurs.push(this); }
    observe() {}
    takeRecords() { return this.entrees.splice(0); }
    disconnect() {}
  }
  runInNewContext(source, {
    parent: { postMessage: (m: any) => reponses.push(m.pluginMessage) },
    addEventListener: (_nom: string, f: (e: any) => void) => { recevoir = f; },
    performance: { now: () => temps }, PerformanceObserver: Observer,
    setTimeout: (f: () => void, ms: number) => { timers.set(++numero, { f, ms }); return numero; },
    clearTimeout: (id: number) => timers.delete(id),
  });
  const avancer = (ms: number) => {
    temps += ms;
    for (const [id, timer] of [...timers]) if (timer.ms === 50) { timers.delete(id); timer.f(); }
  };
  const finirLesTours = () => {
    for (let i = 0; i < 2; i++) {
      const [id, timer] = [...timers].find(([, t]) => t.ms === 0)!;
      timers.delete(id); timer.f();
    }
  };
  if (methode === 'longtask') observateurs[0].entrees.push({ duration: 200 });
  else avancer(250);
  recevoir({ data: { pluginMessage: { type: 'taches-ecran', action: 'debut-signature' } } });
  assert.equal(reponses.at(-1)?.type, 'taches-ecran-resultat');
  if (methode === 'longtask') observateurs[1].entrees.push({ duration: 81 });
  else avancer(131);
  recevoir({ data: { pluginMessage: { type: 'taches-ecran', action: 'fin-signature' } } });
  finirLesTours();
  assert.equal(reponses.at(-1).bilan.methode, methode);
  assert.equal(reponses.at(-1).bilan.plusLongueMs, 81);
  assert.equal(reponses.at(-1).bilan.plusDe50Ms, 1);
  recevoir({ data: { pluginMessage: { type: 'taches-ecran' } } });
  finirLesTours();
  assert.equal(reponses.at(-1).bilan.plusLongueMs, 200);
  assert.equal(timers.size, 0);
});
