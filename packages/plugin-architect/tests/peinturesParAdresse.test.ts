/**
 * Tour 2, lot K : le jugement des couleurs d'une pièce range chaque peinture à son adresse (calque peint, champ, indice), jamais par instance
 * d'icône ni par chemin publié seul. Chaque cas rejoue la preuve d'une faille du tour 2 (B2-1 à B2-3, E-1, E-2, E-3, E-4, E-5, F-T2-1) sur
 * les laboratoires du socle : hôte `Lanternon`, pièce `.Cellule`, icône `Icon`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLaTypographie } from '@ucm-kit/core/controles';
import { jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';

import { surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { analyserDocument } from './generateur/analyserDocument';

/* eslint-disable @typescript-eslint/no-explicit-any */
type ConstatDeTest = { code: string; id: string; layers: string[]; faits: Record<string, any> };

const aLHote = (doc: any): any => {
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  return doc;
};

/** L'icône du laboratoire s'appelle `Icon` et porte sa couleur propre `Icon/color/icon` sur chaque tracé. */
function dessinDIcone(propre: unknown, laboratoire: 'icones-bouton' | 'icone-hote' = 'icones-bouton'): any {
  const doc = aLHote(dessinerLaboratoire(laboratoire));
  doc.noeuds.find((n: any) => n.id === 'signe').name = 'Icon';
  for (const n of doc.noeuds) if (n.type === 'TEXT' && n.props.characters === 'Signe') n.props.characters = 'Icon';
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Icon/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  for (const n of doc.noeuds) if (n.type === 'VECTOR') { n.props.fills = [structuredClone(propre)]; n.props.boundVariables = {}; }
  for (const n of doc.noeuds) if (n.type === 'INSTANCE' && /(^|;)icone-(gauche|droite|v|v-bis)$/.test(n.id)) n.name = n.name.replace('icone', 'icon');
  return doc;
}
const liee = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias('signe-icon') } };
const noir = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0 } };
const tracesDeGauche = (doc: any) => doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(x.id));
const repeindreLeTrace = (doc: any) => { for (const n of tracesDeGauche(doc)) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose')]); };
const c92 = async (doc: any): Promise<string[]> => (await analyserDocument(doc, { hotes: true })).constats.filter(({ code }: ConstatDeTest) => code === 'C92').map(({ id }: ConstatDeTest) => id).sort();

test('B2-1 : le second tracé de l’icône, que chaque occurrence oublie de repeindre, garde le C92 du maître de la pièce', async () => {
  const doc = dessinDIcone(liee);
  // Un second tracé dans le glyphe, partout où le premier existe (maître et chaque copie d'instance).
  for (const n of [...doc.noeuds].filter((x: any) => /(^|;)lune-trace$/.test(x.id))) {
    const clone = structuredClone(n);
    clone.id = `${n.id}2`; clone.name = 'Tracé 2';
    doc.noeuds.push(clone);
    doc.noeuds.find((x: any) => x.id === n.parent).children.push(clone.id);
  }
  repeindreLeTrace(doc);
  doc.selection = ['jeu'];
  const hote = await c92(doc);
  assert.ok(hote.some((id) => /^C92:v:pose:Ipose;icone-gauche;glyphe-0;lune-trace2:/.test(id)), 'l’occurrence garde son C92 sur le second tracé');
  assert.ok(hote.includes('C92:cellule-0:icone-gauche:Iicone-gauche;glyphe-0;lune-trace2:fills:0'), 'le maître garde le sien : aucune occurrence ne repeint ce tracé');
  assert.ok(!hote.some((id) => id.startsWith('C92:cellule-0:icone-gauche:Iicone-gauche;glyphe-0;lune-trace:')), 'le premier tracé, repeint partout, se tait');
  doc.selection = ['cellule-0'];
  const piece = await c92(doc);
  assert.ok(piece.includes('C92:cellule-0:icone-gauche:Iicone-gauche;glyphe-0;lune-trace2:fills:0'), 'la pièce analysée seule garde le C92 du second tracé');
});

test('B2-2 : l’icône d’une pièce que l’hôte masque garde C92, comme l’icône masquée posée dans le variant', async () => {
  const masquer = (doc: any, laboratoire: string) => {
    if (laboratoire === 'icones-bouton') for (const [instance, cible] of [['pose', 'Ipose;icone-gauche'], ['pose-bis', 'Ipose-bis;icone-gauche']]) surcharger(doc, instance, cible, 'visible', false);
    else for (const id of ['icone-v', 'icone-v-bis']) doc.noeuds.find((n: any) => n.id === id).props.visible = false;
    doc.selection = ['jeu'];
    return doc;
  };
  const visibles = await c92(Object.assign(dessinDIcone(liee), { selection: ['jeu'] }));
  const masquees = await c92(masquer(dessinDIcone(liee), 'icones-bouton'));
  const gauche = (liste: string[]) => liste.filter((id) => /^C92:v(-bis)?:pose(-bis)?:Ipose(-bis)?;icone-gauche;/.test(id));
  assert.deepEqual(gauche(visibles), ['C92:v-bis:pose-bis:Ipose-bis;icone-gauche;glyphe-0;lune-trace:fills:0']);
  assert.deepEqual(gauche(masquees), gauche(visibles), 'l’icône masquée de la pièce garde le C92 de l’icône visible');
  const hoteVisible = await c92(Object.assign(dessinDIcone(liee, 'icone-hote'), { selection: ['jeu'] }));
  const hoteMasque = await c92(masquer(dessinDIcone(liee, 'icone-hote'), 'icone-hote'));
  assert.ok(hoteMasque.length > 0 && hoteMasque.length === hoteVisible.length, 'témoin : l’icône masquée posée dans le variant garde C92');
});

test('B2-3 : un tracé peint en dur et repeint dans chaque occurrence ne laisse aucun C92 sur le maître de la pièce', async () => {
  const doncMaitre = async (repeint: boolean) => {
    const doc = dessinDIcone(noir);
    if (repeint) repeindreLeTrace(doc);
    doc.selection = ['jeu'];
    return (await analyserDocument(doc, { hotes: true })).constats
      .filter(({ code, faits }: ConstatDeTest) => code === 'C92' && faits.piece === '.Cellule').map(({ id, faits }: ConstatDeTest) => `${id} ${faits.origine}`).sort();
  };
  assert.ok((await doncMaitre(false)).some((id) => id.includes('icone-gauche') && id.endsWith('en-dur')), 'témoin : sans repeint, le C92 en dur reste');
  assert.ok(!(await doncMaitre(true)).some((id) => id.includes('icone-gauche')), 'aperçu repeint partout : aucun C92');
});

test('E-1 : deux fills liés au même token se jugent chacun à leur indice, et C87 ne vise que celui que personne ne repeint', async () => {
  const gris = { ...peintureLaboratoire('depart'), boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'gris' } } };
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [gris, gris]);
  for (const instance of ['pose', 'pose-bis']) repeindre(doc, instance, 'fills', [peintureLaboratoire('impose'), gris]);
  const { interne } = await analyserLeDessin(doc);
  const couleurs = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' }).couleurs
    .filter((c) => c.variant === 'cellule-0' && c.noeuds.includes('halo-0') && c.champ === 'fills');
  assert.deepEqual(couleurs.map((c) => [c.indice, c.verdict]), [[0, 'apercu'], [1, 'anomalie']]);
  doc.selection = ['cellule'];
  const c87 = (await analyserDocument(doc, { hotes: true })).constats.filter((c: ConstatDeTest) => c.code === 'C87' && c.layers.includes('halo-0'));
  assert.deepEqual(c87.map((c: ConstatDeTest) => c.faits.indice), [1], 'le fill 0, repeint partout, n’a pas de C87');
});

test('E-2 : le texte uniforme dont chaque occurrence repeint la peinture n’a pas de C25 sur ses plages', async () => {
  const doc = enDur(dessinerLaboratoire('textes-differents'), 'fills', [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0.4, g: 0.4, b: 0.4 } }], ['titre']);
  aLHote(doc);
  for (const instance of ['pose', 'pose-bis']) repeindre(doc, instance, 'fills', [peintureLaboratoire('impose')], 'titre');
  for (const n of doc.noeuds.filter((x: any) => x.id === 'titre' || x.id.endsWith(';titre'))) for (const segment of n.props.segments ?? []) segment.fills = structuredClone(n.props.fills);
  const { interne } = await analyserLeDessin(doc);
  const couleur = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' }).couleurs.find((c) => c.noeuds.includes('titre') && c.enDur);
  assert.equal(couleur?.verdict, 'apercu', 'témoin : le jugement de l’hôte classe la peinture du texte en aperçu');
  doc.selection = ['cellule'];
  const { constats } = await analyserDocument(doc, { hotes: true });
  assert.deepEqual(constats.filter((c: ConstatDeTest) => c.code === 'C25' && c.layers.includes('titre')), []);
});

test('E-3 : le stroke propre de l’icône, repeint dans chaque occurrence, n’a plus de C66 sur la pièce', async () => {
  const doc = aLHote(dessinerLaboratoire('icones-bouton'));
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Signe/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  for (const n of doc.noeuds) {
    if (!/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) continue;
    n.props.fills = []; n.props.strokes = [structuredClone(liee)]; n.props.strokeWeight = 1; n.props.boundVariables = {};
  }
  for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'strokes' as any, [peintureLaboratoire('impose')]);
  doc.selection = ['cellule-0'];
  const messages: any[] = [];
  const { constats } = await analyserDocument(doc, { hotes: true, messages });
  assert.equal(messages.find((m) => m.type === 'analyse')?.hotes?.statut, 'unique');
  assert.deepEqual(constats.filter((c: ConstatDeTest) => c.code === 'C66' && String(c.faits.motif).startsWith('couleur') && c.layers.includes('icone-gauche')), []);
});

test('E-4 : un C30 regroupé que plusieurs C87 couvrent se retire', async () => {
  const doc = aLHote(enDur(dessinerLaboratoire('apercu-poses-separees'), 'fills', [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0.4, g: 0.4, b: 0.4 } }]));
  const { constats } = await analyserDocument(doc);
  assert.equal(constats.filter((c: ConstatDeTest) => c.code === 'C87' && ['halo-0', 'halo-1'].some((id) => c.layers.includes(id))).length, 2);
  assert.deepEqual(constats.filter((c: ConstatDeTest) => c.code === 'C30' && c.layers.some((id) => /;halo-[01]$/.test(id)) && /fill/.test(String(c.faits.titre))), []);
});

test('E-5 : la couleur propre que chaque occurrence laisse affichée garde son C66, celle qu’elle remplace le perd', async () => {
  const doc = aLHote(dessinerLaboratoire('icones-bouton'));
  for (const suffixe of ['a', 'b']) doc.variables.push({ id: `signe-${suffixe}`, key: `cle-signe-${suffixe}`, name: `Signe/color/${suffixe}`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  const propre = (suffixe: string) => ({ type: 'SOLID', visible: true, opacity: 0.5, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias(`signe-${suffixe}`) } });
  for (const n of doc.noeuds) if (/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) { n.props.fills = [propre('a'), propre('b')]; n.props.boundVariables = {}; }
  for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose'), propre('b')]);
  const { interne } = await analyserLeDessin(doc);
  const tenues = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' }).tenues.filter((c) => c.noeuds.includes('icone-gauche'));
  assert.deepEqual(tenues.map((c) => [c.indice, c.verdict]), [[0, 'apercu'], [1, 'anomalie']], 'le fill 0 est remplacé, le fill 1 reste affiché');
  doc.selection = ['cellule-0'];
  const { constats, releve, catalogue } = await analyserDocument(doc, { hotes: true });
  const contexte = { statut: 'unique' as const, hote: { id: 'jeu', nom: 'Lanternon' }, dossier: 'components', occurrences: [], correspondances: [], limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 2 } };
  const bruts = controlerLaTypographie(releve, catalogue, contexte).filter((c) => c.code === 'C66' && c.layers.includes('icone-gauche'));
  assert.equal(bruts.some((c) => c.faits.variable === 'Signe/color/b'), true, 'témoin : le kit juge la couleur b');
  const c66 = constats.filter((c: ConstatDeTest) => c.code === 'C66' && String(c.faits.motif).startsWith('couleur') && c.layers.includes('icone-gauche'));
  assert.equal(c66.some((c: ConstatDeTest) => c.faits.variable === 'Signe/color/b'), true, 'la peinture b est encore affichée par chaque occurrence');
  assert.equal(c66.some((c: ConstatDeTest) => c.faits.variable === 'Signe/color/a'), false, 'la peinture a est remplacée par chaque occurrence');
});

for (const fondDeLIcone of [false, true]) {
  test(`F-T2-1 : le repeint du tracé n’atteint pas le fond de l’instance d’icône (${fondDeLIcone ? 'avec' : 'sans'} fond propre)`, async () => {
    const solide = (v: number) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: v, g: v, b: v } });
    const doc: any = dessinerLaboratoire('icones-bouton');
    aLHote(doc);
    doc.noeuds.find((n: any) => n.id === 'signe').name = 'Icon';
    for (const n of doc.noeuds) if (n.type === 'TEXT' && n.props.characters === 'Signe') n.props.characters = 'SansRegles';
    for (const n of doc.noeuds) {
      if (['cellule-0', 'pose', 'pose-bis'].includes(n.id)) { n.props.fills = [solide(fondDeLIcone ? 0 : 1)]; n.props.boundVariables = {}; }
      if (n.type === 'VECTOR') { n.props.fills = [solide(n.id.startsWith('Ipose') ? 0 : 0.56)]; n.props.boundVariables = {}; }
      // Chaque instance d'icône, maître et copies, porte un fond blanc libre : le tracé noir des occurrences s'y pose, 21:1.
      if (fondDeLIcone && ['icone-gauche', 'icone-droite'].some((icone) => n.id === icone || n.id.endsWith(`;${icone}`))) { n.props.fills = [solide(1)]; n.props.boundVariables = {}; }
    }
    const traces = async (selection: string) => {
      doc.selection = [selection];
      const { constats } = await analyserDocument(doc, { hotes: true });
      return constats.filter((c: ConstatDeTest) => c.code === 'C49' && c.id === 'C49:Tracé:icone').map((c: ConstatDeTest) => c.faits);
    };
    assert.deepEqual(await traces('jeu'), [], 'depuis l’hôte, aucun C49 sur le tracé');
    assert.deepEqual(await traces('cellule-0'), [], 'depuis la pièce, aucun C49 sur le tracé : aucun fond noir fabriqué');
  });
}
