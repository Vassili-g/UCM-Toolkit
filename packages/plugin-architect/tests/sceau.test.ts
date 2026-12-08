/**
 * P34, lot 3.2 : Architect pose le sceau de validation sur le jeu de variants quand l'analyse d'un fichier `ucm` n'a laissé aucun
 * constat ouvert. Les analyses sont celles du générateur commun sur `BaliseAction` et sa pièce `.anneau` ; un constat « ouvert » est un
 * constat de `BaliseAction` que les clés d'Ignorer du fichier n'écartent pas. Le rangement du sceau est celui du plugin sur un fichier de
 * test (`outils/sceauDeTest.ts`).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox et les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { constatPorteUneProposition } from '@ucm-kit/core/controles';
import { CLE_DU_SCEAU, empreinteDuContrat, lireLeSceau } from '@ucm-kit/core/protocoles';
import { ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyseCourante, contratDeLAnalyse, perimerApresUneEcriture, prendreLaPlaceDUneEcriture, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma as rangementDesIgnores, traiterAvec as traiterLesIgnores } from '../src/sandbox/ignores';
import { avecLaPoseDuSceau, constatsQuiRetiennentLeSceau, poserLeSceauSousVerrou, TYPES_QUI_RETIENNENT_LE_SCEAU } from '../src/sandbox/sceau';
import { analyserDocument } from './generateur/analyserDocument';
import { baliseAction } from './outils/baliseAction';
import { fichierDeTest } from './outils/sceauDeTest';

const UCM = texteDeLArchitectureDuFichier(true);
const LIBRE = texteDeLArchitectureDuFichier(false);
const ADRESSE = `${ESPACE_ARCHITECT}/${CLE_DU_SCEAU}`;

beforeEach(() => reinitialiserLAnalyse());

type Fichier = ReturnType<typeof fichierDeTest>;

/** Les identifiants des constats d'`BaliseAction` que l'analyse rend, sauf ceux de `gardes` : ce que le fichier ignore pour n'en laisser que ceux-là d'ouverts. */
async function constatsDeLAnalyse(): Promise<Constat[]> {
  return (await analyserDocument(baliseAction(), { declaration: UCM })).constats;
}
const sauf = (constats: readonly Constat[], ...gardes: readonly Constat[]): string[] => constats.map(({ id }) => id).filter((id) => !gardes.some((garde) => garde.id === id));
const unConstat = (constats: readonly Constat[], accepte: (constat: Constat) => boolean): Constat => {
  const trouve = constats.find((constat) => !constat.limite && accepte(constat));
  assert.ok(trouve, 'BaliseAction rend ce constat');
  return trouve;
};

interface OptionsDeLAnalyse { readonly declaration?: string; readonly ignores?: readonly string[]; readonly doc?: ReturnType<typeof baliseAction>; readonly hotes?: boolean }

/** Une analyse avec la pose du sceau : les messages `sceau` envoyés et l'identité de l'analyse. */
async function analyserEtPoser(fichier: Fichier, options: OptionsDeLAnalyse = {}) {
  const messages: any[] = [];
  if (options.ignores) fichier.rangerLesIgnores(options.ignores);
  await analyserDocument(options.doc ?? baliseAction(), {
    declaration: options.declaration ?? UCM, sceau: fichier.rangement, messages,
    ...(options.ignores ? { ignores: options.ignores } : {}), ...(options.hotes ? { hotes: true } : {}),
  });
  return { sceaux: messages.filter(({ type }) => type === 'sceau'), identite: analyseCourante()! };
}

/** Un Ignorer du designer sur l'analyse courante : les messages qu'il fait envoyer. */
async function ignorer(fichier: Fichier, constat: Constat, portee: 'constat' | 'proposition' = 'constat'): Promise<any[]> {
  const envoyes: any[] = [];
  const contexte: Contexte = { figma: {} as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  const traiter = traiterLesIgnores(() => rangementDesIgnores(fichier.api), fichier.rangement);
  await traiter({ type: 'ignorer', analyse: analyseCourante()!, constat: constat.id, portee }, contexte);
  return envoyes;
}

test('(1) une analyse sans constat ouvert pose le sceau sur le jeu de variants, avec l’empreinte du contrat', async () => {
  const ignores = sauf(await constatsDeLAnalyse());
  const fichier = fichierDeTest({ ignores });
  const { sceaux, identite } = await analyserEtPoser(fichier, { ignores });
  const contrat = contratDeLAnalyse(identite);
  assert.ok(contrat, 'l’analyse a assemblé le contrat');
  const lu = lireLeSceau(fichier.sceau());
  assert.equal(lu.etat, 'courant');
  if (lu.etat !== 'courant') return;
  assert.equal(lu.sceau.empreinte, empreinteDuContrat(contrat));
  assert.deepEqual(lu.sceau.ignores, [...ignores].sort());
  assert.deepEqual(fichier.demandes, [calqueDe(baliseAction(), 'jeu').id], 'le sceau se pose sur le jeu, pas sur un variant');
  assert.deepEqual(fichier.journal, [ADRESSE]);
  assert.deepEqual(sceaux, [{ type: 'sceau', analyse: identite, etat: 'pose', date: lu.sceau.date }]);
});

test('(2) un constat verifier ouvert retient la pose, et dit pourquoi', async () => {
  const constats = await constatsDeLAnalyse();
  const ouvert = unConstat(constats, ({ type }) => type === 'verifier');
  const fichier = fichierDeTest({ ignores: sauf(constats, ouvert) });
  const { sceaux, identite } = await analyserEtPoser(fichier, { ignores: sauf(constats, ouvert) });
  assert.deepEqual(sceaux, [{ type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 }]);
  assert.deepEqual(fichier.journal, []);
  assert.equal(fichier.sceau(), '');
});

test('(3) Ignorer le dernier constat ouvert pose le sceau, avec l’ignoré dans ignores', async () => {
  const constats = await constatsDeLAnalyse();
  const dernier = unConstat(constats, ({ type }) => type === 'corriger');
  const avant = sauf(constats, dernier);
  const fichier = fichierDeTest({ ignores: avant });
  const { sceaux } = await analyserEtPoser(fichier, { ignores: avant });
  assert.equal(sceaux[0].raison, 'constats-ouverts');
  assert.equal(fichier.sceau(), '');

  const envoyes = await ignorer(fichier, dernier);
  const lu = lireLeSceau(fichier.sceau());
  assert.equal(lu.etat, 'courant');
  if (lu.etat !== 'courant') return;
  assert.deepEqual(lu.sceau.ignores, [...avant, dernier.id].sort());
  assert.equal(lu.sceau.empreinte, empreinteDuContrat(contratDeLAnalyse(analyseCourante()!)!));
  assert.deepEqual(envoyes.map(({ type, etat }) => [type, etat]), [['ignores', undefined], ['sceau', 'pose']]);
});

test('« Ne plus proposer » ne compte pas comme Ignorer : le constat reste ouvert, le sceau reste non posé', async () => {
  const constats = await constatsDeLAnalyse();
  const avecProposition = unConstat(constats, (constat) => constat.type === 'corriger' && constatPorteUneProposition(constat));
  const avant = sauf(constats, avecProposition);
  const fichier = fichierDeTest({ ignores: avant });
  await analyserEtPoser(fichier, { ignores: avant });
  const envoyes = await ignorer(fichier, avecProposition, 'proposition');
  assert.deepEqual(envoyes.filter(({ type }) => type === 'sceau'), [{ type: 'sceau', analyse: analyseCourante(), etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 }]);
  assert.equal(fichier.sceau(), '');
});

test('(4) une correction écrite périme l’analyse : la pose attend la réanalyse, qui pose le sceau', async () => {
  const constats = await constatsDeLAnalyse();
  const aCorriger = unConstat(constats, ({ type }) => type === 'corriger');
  const fichier = fichierDeTest({ ignores: sauf(constats, aCorriger) });
  const { identite } = await analyserEtPoser(fichier, { ignores: sauf(constats, aCorriger) });
  assert.equal(fichier.sceau(), '');

  // Appliquer écrit la correction : l'analyse devient périmée, et la pose n'écrit rien sur elle.
  const envoyes: any[] = [];
  const contexte: Contexte = { figma: {} as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  perimerApresUneEcriture(contexte);
  envoyes.length = 0;
  await poserLeSceauSousVerrou(identite, contexte, fichier.rangement());
  assert.deepEqual(envoyes, []);
  assert.deepEqual(fichier.journal, []);

  // La réanalyse ne trouve plus le constat corrigé : le fichier n'a plus rien à ignorer pour lui.
  const { sceaux } = await analyserEtPoser(fichier, { ignores: sauf(constats) });
  assert.deepEqual(sceaux.map(({ etat }) => etat), ['pose']);
  assert.equal(lireLeSceau(fichier.sceau()).etat, 'courant');
});

test('(5) une seconde analyse identique n’écrit rien et garde la date du sceau', async () => {
  const ignores = sauf(await constatsDeLAnalyse());
  const fichier = fichierDeTest({ ignores });
  const premiere = await analyserEtPoser(fichier, { ignores });
  const seconde = await analyserEtPoser(fichier, { ignores });
  assert.equal(premiere.sceaux[0].etat, 'pose');
  assert.deepEqual(seconde.sceaux.map(({ etat, date }) => [etat, date]), [['deja-valide', premiere.sceaux[0].date]]);
  assert.deepEqual(fichier.journal, [ADRESSE], 'une seule écriture pour les deux analyses');
});

test('un nouveau constat ouvert ne retire pas le sceau posé : l’analyse dit « non posé » et le sceau reste', async () => {
  const constats = await constatsDeLAnalyse();
  const ignores = sauf(constats);
  const fichier = fichierDeTest({ ignores });
  await analyserEtPoser(fichier, { ignores });
  const pose = fichier.sceau();
  const nouveau = unConstat(constats, ({ type }) => type === 'corriger');
  const { sceaux } = await analyserEtPoser(fichier, { ignores: sauf(constats, nouveau) });
  assert.deepEqual(sceaux.map(({ etat, raison }) => [etat, raison]), [['non-pose', 'constats-ouverts']]);
  assert.equal(fichier.sceau(), pose);
  assert.deepEqual(fichier.journal, [ADRESSE]);
});

test('un ignoré de plus après la pose remplace le sceau : ses ignorés ne sont plus ceux du fichier', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = fichierDeTest({ ignores: sauf(constats) });
  await analyserEtPoser(fichier, { ignores: sauf(constats) });
  const { sceaux } = await analyserEtPoser(fichier, { ignores: [...sauf(constats), 'proposition:C0:ailleurs'] });
  assert.deepEqual(sceaux.map(({ etat }) => etat), ['pose']);
  assert.deepEqual(fichier.journal, [ADRESSE, ADRESSE]);
});

test('(6) une écriture refusée rend « sceau non posé » sans lever, un jeu introuvable aussi', async () => {
  const ignores = sauf(await constatsDeLAnalyse());
  for (const options of [{ refuser: true }, { introuvable: true }]) {
    const fichier = fichierDeTest({ ignores, ...options });
    const { sceaux, identite } = await analyserEtPoser(fichier, { ignores });
    assert.deepEqual(sceaux, [{ type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'ecriture-refusee' }], JSON.stringify(options));
    assert.equal(fichier.sceau(), '');
  }
});

for (const [fichierLabel, declaration] of [['libre', LIBRE], ['sans déclaration', '']] as const) {
  test(`(7) un fichier ${fichierLabel} ne reçoit aucun sceau et aucun message du sceau`, async () => {
    const constats = await constatsDeLAnalyse();
    // Sans constat ouvert, comme avec : la déclaration seule décide.
    for (const ignores of [sauf(constats), []]) {
      const fichier = fichierDeTest({ declaration, ignores });
      const { sceaux } = await analyserEtPoser(fichier, { declaration, ignores });
      assert.deepEqual(sceaux, []);
      assert.deepEqual(fichier.demandes, []);
      assert.deepEqual(fichier.journal, []);
    }
    const fichier = fichierDeTest({ declaration });
    await analyserEtPoser(fichier, { declaration });
    const envoyes = await ignorer(fichier, unConstat(constats, ({ type }) => type === 'corriger'));
    assert.deepEqual(envoyes.filter(({ type }) => type === 'sceau'), []);
    assert.deepEqual(fichier.journal, []);
  });
}

test('(8) une pièce interne analysée seule ne reçoit aucun sceau et aucun message du sceau', async () => {
  const doc = baliseAction();
  doc.selection = ['cellule'];
  const fichier = fichierDeTest();
  const { sceaux, identite } = await analyserEtPoser(fichier, { doc, hotes: true });
  assert.equal(contratDeLAnalyse(identite), null);
  assert.deepEqual(sceaux, []);
  assert.deepEqual(fichier.demandes, []);
  assert.deepEqual(fichier.journal, []);
});

test('une analyse partielle ne pose pas le sceau et dit pourquoi', async () => {
  const ignores = sauf(await constatsDeLAnalyse());
  const fichier = fichierDeTest({ ignores });
  const messages: any[] = [];
  // Les clés d'Ignorer ne se lisent pas : l'analyse est partielle, même si le fichier les rend à la pose.
  const lecteurs = { ignores: async () => { throw new Error('refusés'); } };
  const resultat = await analyserDocument(baliseAction(), { declaration: UCM, sceau: fichier.rangement, messages, lecteurs });
  assert.equal(resultat.statut, 'partielle');
  assert.deepEqual(messages.filter(({ type }) => type === 'sceau'), [{ type: 'sceau', analyse: analyseCourante(), etat: 'non-pose', raison: 'analyse-partielle' }]);
  assert.deepEqual(fichier.journal, []);
});

test('la pose attend une place d’écriture libre, et ne suit ni une prélecture ni une capture', async () => {
  const ignores = sauf(await constatsDeLAnalyse());
  const fichier = fichierDeTest({ ignores });
  await analyserDocument(baliseAction(), { declaration: UCM, ignores });
  const identite = analyseCourante()!;
  const envoyes: any[] = [];
  const contexte: Contexte = { figma: {} as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };

  const place = await prendreLaPlaceDUneEcriture(identite);
  assert.ok('liberer' in place);
  await poserLeSceauSousVerrou(identite, contexte, fichier.rangement());
  place.liberer();
  assert.deepEqual([envoyes, fichier.journal], [[], []], 'une écriture en cours : la pose passe son tour');

  const sansAnalyse = avecLaPoseDuSceau(async () => {}, fichier.rangement);
  for (const demande of [{ type: 'analyser', origine: 'prelecture' }, { type: 'analyser', capturer: true }, { type: 'annuler-analyse' }] as const) await sansAnalyse(demande, contexte);
  assert.deepEqual([envoyes, fichier.journal], [[], []], 'une prélecture, une capture et une annulation n’écrivent rien');

  await sansAnalyse({ type: 'analyser' }, contexte);
  assert.deepEqual(envoyes.map(({ etat }) => etat), ['pose']);
});

test('(P34, 3.3) le message non-pose / constats-ouverts porte le nombre de constats qui retiennent le sceau', async () => {
  const constats = await constatsDeLAnalyse();
  const retenants = constats.filter((constat) => !constat.limite && TYPES_QUI_RETIENNENT_LE_SCEAU.has(constat.type));
  assert.ok(retenants.length >= 3, 'BaliseAction rend au moins trois constats qui retiennent le sceau');
  for (const nombre of [1, 3]) {
    const gardes = retenants.slice(0, nombre);
    const ignores = sauf(constats, ...gardes);
    const { sceaux, identite } = await analyserEtPoser(fichierDeTest({ ignores }), { ignores });
    assert.equal(constatsQuiRetiennentLeSceau(constats, ignores).length, nombre);
    assert.deepEqual(sceaux, [{ type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'constats-ouverts', ouverts: nombre }]);
  }
});
