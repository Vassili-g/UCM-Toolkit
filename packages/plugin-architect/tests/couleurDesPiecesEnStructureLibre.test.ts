/**
 * P46, lot 5.15-F2, de bout en bout : un fichier hors UCM range « Couleur de Lanternon » pour l'icône icone-gauche, l'analyse la lit, le mode
 * Composant rend C92 avec une correction décochée vers le token du texte, et Appliquer écrit la liaison dans le double de Figma. Sans
 * réponse ou à « Sa couleur », rien ne sort ; en structure UCM, la réponse n'est pas lue. Noms inventés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { calqueDe, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { ecrireLesLiaisons, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { carteDeCorrection } from '../src/ui/corrections/carte';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { atelierDEcriture } from './figmaDeTest';
import { analyserDocument } from './generateur/analyserDocument';

const TEXTES = { v: { r: 0.1, g: 0.3, b: 0.6 }, 'v-bis': { r: 0.3, g: 0.3, b: 0.6 } } as const;

/** Le composant Lanternon, hôte d'une icône icone-gauche, avec un texte par variante et un token de texte par valeur de Configuration. */
function composant() {
  const doc = dessinerLaboratoire('icone-hote');
  calqueDe(doc, 'jeu').name = 'Lanternon';
  const modele = doc.noeuds.find((n) => n.type === 'TEXT')!.props;
  for (const id of ['v', 'v-bis'] as const) {
    poserUnCalque(doc, id, {
      id: `texte-${id}`, type: 'TEXT', name: 'Libellé',
      props: { ...JSON.parse(JSON.stringify(modele)), characters: 'Ok', fills: [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: TEXTES[id] }] },
    });
  }
  const ref = doc.variables.find((v) => v.id === 'labo-depart')!;
  for (const [valeur, couleur] of [['A', TEXTES.v], ['B', TEXTES['v-bis']]] as const) {
    doc.variables.push({ ...ref, id: `texte-${valeur}`, key: `cle-texte-${valeur}`, name: `Lanternon/texte/${valeur}`, valuesByMode: { 'c:Valeur': { ...couleur, a: 1 } } });
    doc.collections.find((c) => c.id === ref.variableCollectionId)!.variableIds.push(`texte-${valeur}`);
  }
  return doc;
}
const declaration = texteDeLArchitectureDuFichier(false);
const reponses = (cle: string, couleursDesPieces: Record<string, string>) => [{ cle, nom: 'Lanternon', unites: [], fonction: { couleursDesPieces } }];
const c92 = (constats: readonly any[]) => constats.filter((c) => c.code === 'C92');

test('5.15-F2 : hors UCM, sans réponse ou à « Sa couleur », C92 ne sort pas', async () => {
  const sans = await analyserDocument(composant(), { declaration });
  assert.deepEqual(c92(sans.constats), []);
  const sienne = await analyserDocument(composant(), { declaration, choixDesComposants: reponses(sans.releve.jeu.cle, { 'icone-gauche': 'sienne' }) });
  assert.deepEqual(c92(sienne.constats), []);
});

test('5.15-F2 : hors UCM, « Couleur de Lanternon » fait sortir C92 avec une correction vers le token du texte, que Appliquer écrit', async () => {
  const cle = (await analyserDocument(composant(), { declaration })).releve.jeu.cle;
  const doc = composant();
  const resultat = await analyserDocument(doc, { declaration, choixDesComposants: reponses(cle, { 'icone-gauche': 'composant' }) });
  assert.deepEqual(resultat.catalogue.fonctionDuComposant, { couleursDesPieces: { 'icone-gauche': 'composant' } });
  const constats = c92(resultat.constats);
  assert.equal(constats.length, 2, 'une carte par variante');
  assert.ok(constats.every((c: any) => c.gardable === undefined && c.faits.hote === 'Lanternon'));
  const correction = constats.find((c: any) => c.variants.includes('v'))?.correction;
  assert.ok(correction, 'une correction exacte vers le token du texte');
  assert.equal(correction.apres.cle, 'cle-texte-A');
  const apres = atelierDEcriture({ importables: [{ id: 'texte-A', key: 'cle-texte-A', name: 'Lanternon/texte/A' }], lisibles: [{ id: 'labo-depart', key: 'cle-labo-depart', name: 'Laboratoire/depart' }] });
  const jeu = apres.layer('jeu', 'COMPONENT_SET');
  const variant = apres.layer('v', 'COMPONENT', { name: calqueDe(doc, 'v').name, variantProperties: resultat.releve.variants[0].valeurs }, jeu);
  const instance = apres.layer('icone-v', 'INSTANCE', {}, variant);
  const trace = apres.layer(correction.cible.layer, 'VECTOR', { fills: [{ type: 'SOLID', color: { r: 0, g: 0.3, b: 0.6 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'labo-depart' } } }] }, instance);
  const bilan = await ecrireLesLiaisons([correction], apres.api as unknown as ApiDeLiaisons);
  assert.deepEqual(bilan.ecrites, [correction.id]);
  assert.deepEqual((trace.fills as any[])[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'texte-A' });
});

test('5.15-F2 : en structure UCM, la réponse n’est pas lue', async () => {
  const sans = await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(true) });
  const avec = await analyserDocument(composant(), {
    declaration: texteDeLArchitectureDuFichier(true), choixDesComposants: reponses(sans.releve.jeu.cle, { 'icone-gauche': 'composant' }),
  });
  assert.deepEqual(c92(avec.constats).map((c: any) => [c.id, c.correction?.apres.cle]), c92(sans.constats).map((c: any) => [c.id, c.correction?.apres.cle]));
  assert.equal(avec.constats.some((c: any) => c.faits?.declaree !== undefined), false);
});

test('5.15-F2 : la carte de la correction dit le geste et le choix du designer, sans Garder ni règle de contraste', async () => {
  const cle = (await analyserDocument(composant(), { declaration })).releve.jeu.cle;
  const resultat = await analyserDocument(composant(), { declaration, choixDesComposants: reponses(cle, { 'icone-gauche': 'composant' }) });
  const constat = c92(resultat.constats).find((c: any) => c.variants.includes('v'));
  const contexte = { composant: 'Lanternon', variants: resultat.releve.variants.map((v: any) => ({ id: v.id, nom: v.nom })), layers: new Map<string, string>(), library: null, constats: [constat] };
  const cartes = cartesDeCorrections([constat], contexte);
  assert.equal(cartes.length, 1);
  const { carte } = carteDeCorrection(cartes[0], contexte, { cochees: new Set(), selectionnes: [], inactif: false });
  const texte = JSON.stringify(carte);
  assert.ok(texte.includes('Relier 1 icône au token du texte de Lanternon'));
  assert.ok(texte.includes('garde la couleur de Signe. Vous avez choisi que cette icône prenne la couleur de Lanternon.'));
  assert.equal(carte.actions?.some(({ id }) => id === 'garder'), false);
  assert.equal(carte.actions?.find(({ id }) => id === 'appliquer')?.principale, true);
});
