/**
 * Les couleurs d'une pièce dans l'analyse d'Architect (P22, case 8.2 ; forme 15.0, §2.7, D2, F13 à F15, F30).
 *
 * Les dessins sont ceux des laboratoires de 5.4 (`couleursDesPieces.test.ts` de l'Exporter), analysés par Architect : le moteur juge chaque
 * emplacement du maître de la pièce, le relevé de 8.1 dit le layer, le champ et l'indice. Une pièce entièrement d'aperçu n'a aucun
 * constat ; chaque emplacement en anomalie en a un (C87), sans correction.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { Constat } from '../src/messages/commun';
import { anomaliesDesPieces, constatsDesPieces } from '../src/couleursDesPieces';
import { carteDAFaire, cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { carteDeQuestion } from '../src/ui/questions/modele';
import { analyserDocument } from './generateur/analyserDocument';
import { statutDe } from './outils/statutDeCarte';

type ConstatDeTest = { code: string; id: string; type: string; layers: string[]; faits: Record<string, string | number>; correction?: unknown };

/** Les variables du laboratoire portent le nom `Laboratoire`, l'hôte s'appelle `Lanternon` : les tokens de l'hôte prennent son nom. Seul le gris reste hors du composant. */
function tokensDeLHote(doc: DocumentGenere): DocumentGenere {
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  return doc;
}

async function couleursDePiece(dessin: DessinLaboratoire): Promise<ConstatDeTest[]> {
  const resultat = await analyserDocument(tokensDeLHote(dessinerLaboratoire(dessin)));
  assert.equal(resultat.statut, 'complete', dessin);
  return (resultat.constats as ConstatDeTest[]).filter(({ code }) => code === 'C87');
}

const GRIS = 'primitives.grey.300';

test('T82-2 : trois variantes d’aperçu remplacées par toutes les occurrences ne reçoivent aucun constat', async () => {
  assert.deepEqual(await couleursDePiece('apercus-remplaces'), []);
});

test('T82-4 : une variante qu’aucune occurrence ne montre reçoit son constat, l’autre reste silencieuse (F15)', async () => {
  const constats = await couleursDePiece('apercu-sans-instance');
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.deepEqual(constat.layers, ['halo-1']);
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.correction, undefined);
  const { mentionDuLayer, ...faits } = constat.faits;
  assert.deepEqual(faits, { piece: '.Cellule', hote: 'Lanternon', variante: 'Format=Long', calque: 'Halo', champ: 'fills', indice: 0, token: GRIS, origine: 'sans-token' });
  assert.match(String(mentionDuLayer), /"texte":"\.Cellule".*"texte":"Halo"/, 'le calque est cité sous la pièce qui le porte');
});

test('A21 : une occurrence qui atteint Hover sans repeindre le halo laisse son constat sur le layer du maître', async () => {
  const constats = await couleursDePiece('apercu');
  assert.deepEqual(constats.map(({ layers }) => layers), [['halo']]);
  assert.equal(constats[0].faits.variante, 'État=Hover');
});

test('T82-5 : une occurrence inaccessible n’empêche pas l’aperçu d’une autre variante', async () => {
  const constats = await couleursDePiece('apercu-poses-separees');
  assert.deepEqual(constats.map(({ faits }) => faits.variante), ['Format=Long']);
});

test('T82-6 : un axe exposé rend l’autre variante atteignable, chacune garde son constat sans repeint', async () => {
  const constats = await couleursDePiece('apercu-axe-expose');
  assert.deepEqual(constats.map(({ faits }) => faits.variante).sort(), ['Format=Court', 'Format=Long']);
  assert.equal(new Set(constats.map(({ id }) => id)).size, 2);
});

test('F17 : un fichier qui ne suit pas l’architecture UCM n’a aucun C87, et un résultat sans pièce aucune anomalie', async () => {
  const { releve } = await analyserDocument(tokensDeLHote(dessinerLaboratoire('apercu-sans-instance')));
  const anomalies = [{ variant: 'cellule-1', noeuds: ['halo-1'], champ: 'fills' as const, token: GRIS, verdict: 'anomalie' as const }];
  assert.equal(constatsDesPieces(releve, anomalies, true).length, 1);
  assert.deepEqual(constatsDesPieces(releve, anomalies, false), []);
  assert.deepEqual(constatsDesPieces(releve, undefined, true), []);
  assert.deepEqual(anomaliesDesPieces({ pourLaPublication: undefined } as never), []);
});

const GRIS_EN_DUR = { type: 'SOLID', visible: true, opacity: 1, color: { r: 0.5, g: 0.5, b: 0.5 } };

test('P41 2.3 : un fond en dur que l’occurrence laisse visible reçoit C87, sans liaison (preuve du trou)', async () => {
  const doc = enDur(tokensDeLHote(dessinerLaboratoire('apercu-poses-separees')), 'fills', [GRIS_EN_DUR], ['halo-1']);
  const resultat = await analyserDocument(doc);
  assert.equal(resultat.statut, 'complete');
  const constats = (resultat.constats as ConstatDeTest[]).filter(({ code, layers }) => code === 'C87' && layers.includes('halo-1'));
  assert.equal(constats.length, 1, 'le fond en dur non remplacé doit recevoir C87');
  assert.equal(constats[0].faits.origine, 'en-dur');
  assert.equal(constats[0].faits.champ, 'fills');
  assert.equal(constats[0].faits.indice, 0);
});

test('P41 2.3 : le même fond en dur, repeint par chaque occurrence, ne reçoit aucun constat', async () => {
  const doc = enDur(tokensDeLHote(dessinerLaboratoire('apercus-remplaces')), 'fills', [GRIS_EN_DUR], ['halo-0', 'halo-1', 'halo-2']);
  repeindre(doc, 'pose', 'fills', [{ ...GRIS_EN_DUR, color: { r: 0.1, g: 0.5, b: 0.5 } }]);
  repeindre(doc, 'pose-bis', 'fills', [{ ...GRIS_EN_DUR, color: { r: 0.2, g: 0.5, b: 0.5 } }], 'halo-1');
  const resultat = await analyserDocument(doc);
  assert.equal(resultat.statut, 'complete');
  assert.deepEqual((resultat.constats as ConstatDeTest[]).filter(({ code }) => code === 'C87'), []);
});

const contexte: ContexteDAFaire = { composant: 'Lanternon', variants: [{ id: 'hote-0', nom: 'State=Default' }], layers: new Map() };
const constatDeCarte = (faits: Constat['faits']): Constat => ({
  id: 'C87:cellule-1:halo-1:fills:0', code: 'C87', type: 'corriger', famille: 'liaisons', variants: [], layers: ['halo-1'],
  faits: { piece: '.Cellule', hote: 'Lanternon', variante: 'Format=Long', calque: 'Halo', champ: 'fills', indice: 0, token: GRIS, origine: 'sans-token', ...faits },
});

test('8.2 : la carte nomme la pièce, la variante, le layer et le champ, puis demande de relier ou de remplacer', () => {
  const carte = carteDAFaire(constatDeCarte({}), contexte);
  assert.equal(carte.phrase, 'Une couleur du composant interne .Cellule reste sans token du composant contenant « Lanternon ». Dans la variante Lanternon Long, le remplissage du layer Halo garde une couleur qui n’est pas liée à un token de « Lanternon ».');
  assert.equal(statutDe(carte), 'Reliez cette couleur à un token de « Lanternon », ou remplacez-la dans chaque instance qui affiche cette variante');
  assert.deepEqual(carte.aSelectionner, ['halo-1']);
  assert.match(carteDAFaire(constatDeCarte({ champ: 'strokes' }), contexte).phrase, /le contour du layer Halo garde une couleur/);
});

test('8.2 : une couleur liée à un style ou au token d’un autre composant dit à quoi elle est liée', () => {
  assert.match(carteDAFaire(constatDeCarte({ origine: 'style' }), contexte).phrase, /le remplissage du layer Halo est lié à un style de couleur.$/);
  assert.match(carteDAFaire(constatDeCarte({ origine: 'autre-composant', token: 'components.autre.color.fond' }), contexte).phrase, /est lié à `components.autre.color.fond`, un token d’un autre composant.$/);
});

const constatDIcone = (faits: Constat['faits']): Constat => ({
  id: 'C92:hote-0:icone-1:trace-1:fills:0', code: 'C92', type: 'corriger', famille: 'liaisons', variants: ['hote-0'], layers: ['icone-1'],
  faits: { hote: 'Lanternon', variante: 'State=Default', instance: 'Icon', composant: 'Icon', calque: 'Vector', surcharge: 'trace-1', champ: 'fills', indice: 0, origine: 'autre-composant', token: 'components.icon.color.icon', ...faits },
});

test('P38 3.2 : la carte de C92 dit que l’icône garde la couleur de son composant, puis demande un token de l’hôte', () => {
  const carte = carteDAFaire(constatDIcone({}), contexte);
  assert.equal(carte.phrase, 'Dans la variante Lanternon Default, l’icône Icon garde la couleur de son composant. Le remplissage du layer Vector est lié à `components.icon.color.icon`.');
  assert.equal(statutDe(carte), 'Reliez cette couleur à un token de « Lanternon »');
  assert.deepEqual(carte.aSelectionner, ['trace-1'], 'Sélectionner vise le calque peint, non l’instance (P38, lot 3.2)');
});

test('P38 3.2 : une icône peinte à la main, ou posée dans un composant interne, garde la même forme de phrase', () => {
  const { token: _token, ...sansToken } = constatDIcone({}).faits;
  assert.match(carteDAFaire({ ...constatDIcone({}), faits: { ...sansToken, origine: 'en-dur' } }, contexte).phrase, /Le remplissage du layer Vector a une couleur peinte à la main.$/);
  assert.equal(carteDAFaire(constatDIcone({ piece: '.Cellule', variante: 'Format=Long' }), contexte).phrase, 'Dans la variante Lanternon Long du composant interne .Cellule, l’icône Icon garde la couleur de son composant. Le remplissage du layer Vector est lié à `components.icon.color.icon`.');
});

test('P41 3.6 : les C92 sans correction ni question d’une même icône dans 90 variants font une carte, et un tracé sous une pièce le dit', () => {
  const constats = Array.from({ length: 90 }, (_, rang): Constat => ({
    ...constatDIcone({ instance: 'pose', variante: `State=S${rang}`, sousInstance: 1 }), id: `C92:v${rang}:pose:trace:fills:0`, variants: [`v${rang}`], layers: [`pose-${rang}`],
    faits: { ...constatDIcone({ instance: 'pose', variante: `State=S${rang}`, sousInstance: 1 }).faits, surcharge: `trace-${rang}` },
  }));
  const autre: Constat = { ...constatDIcone({ instance: 'pose', calque: 'Autre tracé' }), id: 'C92:v0:pose:autre:fills:0' };
  const cartes = cartesDAFaire([...constats, autre], contexte);
  assert.equal(cartes.length, 2);
  assert.equal(cartes[0].groupe.length, 90);
  assert.equal(cartes[0].aSelectionner.length, 90);
  assert.equal(cartes[0].phrase, 'Dans 90 variantes, le layer pose contient une icône qui garde la couleur de son composant. Le remplissage du layer Vector est lié à `components.icon.color.icon`.');
  assert.equal(cartes[1].groupe.length, 1);
  assert.match(cartes[1].phrase, /^Dans la variante Lanternon Default, l’icône pose garde la couleur de son composant\./);
});


test('P41 3.5 : C87 en dur nomme la couleur sans variable et son absence de remplacement', () => {
  const carte = carteDAFaire(constatDeCarte({ origine: 'en-dur', token: '' }), contexte);
  assert.equal(carte.phrase, 'Dans la variante Lanternon Long du composant interne .Cellule, le remplissage du layer Halo n’est lié à aucune variable. Le composant « Lanternon » ne remplace pas cette couleur.');
  assert.equal(statutDe(carte), 'Reliez cette couleur à un token de « Lanternon », ou remplacez-la dans chaque instance qui affiche cette variante');
});

test('P41 3.5 : C92 sous une pièce nomme son layer et le contour du tracé', () => {
  const carte = carteDAFaire(constatDIcone({ sousInstance: 1, instance: 'Enveloppe', champ: 'strokes', token: '' }), contexte);
  assert.equal(carte.phrase, 'Dans la variante Lanternon Default, le layer Enveloppe contient une icône qui garde la couleur de son composant. Le contour du layer Vector a une couleur peinte à la main.');
  assert.equal(statutDe(carte), 'Reliez cette couleur à un token de « Lanternon »');
  assert.deepEqual(carte.aSelectionner, ['trace-1']);
});

test('P41 3.5 : plusieurs tokens pour C92 posent la question de la couleur du tracé', () => {
  const constat = { ...constatDIcone({ sousInstance: 1, instance: 'Enveloppe' }), question: { id: 'q', candidats: [{ cle: 'a', nom: 'Lanternon/color/icon' }, { cle: 'b', nom: 'Lanternon/color/foreground' }] } };
  const carte = carteDeQuestion(constat, contexte)!;
  assert.equal(carte.titreEnTexte, 'Quel token de « Lanternon » doit donner sa couleur à cette icône ?');
  assert.equal(carte.meta, 'Dans la variante Lanternon Default, le layer Enveloppe contient une icône qui garde la couleur de son composant. Le remplissage du layer Vector est lié à `components.icon.color.icon`.');
  assert.equal(carte.principal.reponse, 'a');
  assert.equal(carte.autres[0].reponse, 'b');
});

test('P41 3.5 : C92 sans candidat garde sa question dans À faire', () => {
  const constat = { ...constatDIcone({}), question: { id: 'q', candidats: [] } };
  assert.equal(carteDeQuestion(constat, contexte), null);
  assert.equal(carteDAFaire(constat, contexte).phrase, 'Dans la variante Lanternon Default, l’icône Icon garde la couleur de son composant. Le remplissage du layer Vector est lié à `components.icon.color.icon`. Le plugin ne trouve aucun token de « Lanternon » pour cette icône. Quel token doit lui donner sa couleur ?');
});
