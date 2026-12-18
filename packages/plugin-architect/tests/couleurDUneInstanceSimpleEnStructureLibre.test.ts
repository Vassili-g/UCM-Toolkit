/**
 * P46, lot 5.15-F2b : le relevé lit la peinture d'une icône posée comme simple instance (ni dépendance à règles, ni pièce préfixée) quand
 * sa ligne est répondue « Couleur de Lanterne », et seulement alors. Un fichier hors UCM voit alors C92 sur un vrai fichier, pas seulement
 * sur le laboratoire qui pose l'icône en dépendance, et Appliquer écrit la liaison. Noms inventés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { appliquerLaCorrectionDIcone, composantAvecUneIcone, reponsesDeCouleur } from './outils/composantAvecUneIconeADeclarer';
import { analyserDocument } from './generateur/analyserDocument';

/** Le composant Lanterne : l'icône icone-gauche est une simple instance. */
const composant = () => composantAvecUneIcone('Lanterne', true);
const libre = texteDeLArchitectureDuFichier(false);
const reponses = (cle: string, couleursDesPieces: Record<string, string>) => reponsesDeCouleur(cle, 'Lanterne', couleursDesPieces);
const c92 = (constats: readonly any[]) => constats.filter((c) => c.code === 'C92');
const iconesDuReleve = (releve: any): any[] => releve.variants.flatMap((v: any) => v.layers).filter((l: any) => l.nom === 'icone-gauche');

test('5.15-F2b (1) : le relevé libre lit la peinture de l’icône simple répondue « Couleur de Lanterne », et d’elle seule', async () => {
  const sans = await analyserDocument(composant(), { declaration: libre });
  const cle = sans.releve.jeu.cle;
  const icones = iconesDuReleve(sans.releve);
  assert.equal(icones.length, 2);
  assert.ok(icones.every((l: any) => l.sorte !== 'dependance' && l.sorte !== 'piece-interne'), 'l’icône est une simple instance');
  assert.ok(icones.every((l: any) => l.peinturesDInstance === undefined), 'sans réponse, aucune peinture lue');
  const sienne = await analyserDocument(composant(), { declaration: libre, choixDesComposants: reponses(cle, { 'icone-gauche': 'sienne' }) });
  assert.ok(iconesDuReleve(sienne.releve).every((l: any) => l.peinturesDInstance === undefined), 'à « Sa couleur », aucune peinture lue');
  const autre = await analyserDocument(composant(), { declaration: libre, choixDesComposants: reponses(cle, { 'autre-ligne': 'composant' }) });
  assert.ok(iconesDuReleve(autre.releve).every((l: any) => l.peinturesDInstance === undefined), 'la réponse d’une autre ligne ne lit rien');
  const avec = await analyserDocument(composant(), { declaration: libre, choixDesComposants: reponses(cle, { 'icone-gauche': 'composant' }) });
  const lues = iconesDuReleve(avec.releve);
  assert.ok(lues.every((l: any) => l.sorte !== 'dependance' && l.sorte !== 'piece-interne'));
  assert.ok(lues.every((l: any) => (l.peinturesDInstance ?? []).length > 0), 'la peinture de chaque icône répondue est lue');
});

test('5.15-F2b (1) : en structure UCM, la réponse ne lit rien de plus', async () => {
  const ucm = texteDeLArchitectureDuFichier(true);
  const sans = await analyserDocument(composant(), { declaration: ucm });
  const avec = await analyserDocument(composant(), { declaration: ucm, choixDesComposants: reponses(sans.releve.jeu.cle, { 'icone-gauche': 'composant' }) });
  assert.deepEqual(iconesDuReleve(avec.releve).map((l: any) => l.peinturesDInstance), iconesDuReleve(sans.releve).map((l: any) => l.peinturesDInstance));
});

test('5.15-F2b (2) : hors UCM, « Couleur de Lanterne » sur une icône simple donne C92 avec la correction vers le token du texte, que Appliquer écrit', async () => {
  const cle = (await analyserDocument(composant(), { declaration: libre })).releve.jeu.cle;
  const doc = composant();
  const resultat = await analyserDocument(doc, { declaration: libre, choixDesComposants: reponses(cle, { 'icone-gauche': 'composant' }) });
  const constats = c92(resultat.constats);
  assert.equal(constats.length, 2, 'une carte par variante');
  assert.ok(constats.every((c: any) => c.gardable === undefined && c.faits.hote === 'Lanterne'));
  const correction = constats.find((c: any) => c.variants.includes('v'))?.correction;
  assert.ok(correction, 'une correction exacte vers le token du texte');
  assert.equal(correction.apres.cle, 'cle-texte-A');
  const { bilan, trace } = await appliquerLaCorrectionDIcone(doc, resultat, correction, 'Lanterne');
  assert.deepEqual(bilan.ecrites, [correction.id]);
  assert.deepEqual((trace.fills as any[])[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'texte-A' });
});

test('5.15-F2b (3) : une analyse relancée après la réponse ne reprend pas l’entrée lue sans elle', async () => {
  const cle = (await analyserDocument(composant(), { declaration: libre })).releve.jeu.cle;
  const avant = await analyserDocument(composant(), { declaration: libre });
  assert.deepEqual(c92(avant.constats), []);
  const apres = await analyserDocument(composant(), { declaration: libre, garderLaSession: true, choixDesComposants: reponses(cle, { 'icone-gauche': 'composant' }) });
  assert.equal(c92(apres.constats).length, 2, 'la session garde l’entrée d’avant, la relecture avec la réponse la remplace');
  assert.ok(iconesDuReleve(apres.releve).every((l: any) => (l.peinturesDInstance ?? []).length > 0));
});
