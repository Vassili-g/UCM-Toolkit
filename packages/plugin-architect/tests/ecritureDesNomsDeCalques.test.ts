/**
 * P37, lot 3b : Appliquer renomme les calques du composant analysé. Le chemin va de `sandbox/corrections.ts` à `src/ecriture/`, sur un
 * double qui écrit ; le moteur du socle exporte le composant avant et après pour prouver ce que le renommage change dans le contrat.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { ecrireLesNomsDeCalques, type ApiDeNomsDeCalques } from '../src/ecriture/noms-de-calques';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { resumeDuLot, traiterAvec } from '../src/sandbox/corrections';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { atelierDEcriture, type OptionsDeLEcriture } from './figmaDeTest';

type Atelier = Pick<ReturnType<typeof atelierDEcriture>, 'layer' | 'journal'>;

function expositionDeTuile() {
  const a = atelierDEcriture();
  const jeu = a.layer('tuile', 'COMPONENT_SET', { name: 'Tuile', remote: false });
  const cibles = ['a', 'b', 'c', 'd'].map((id) => {
    const hote = a.layer(id, 'COMPONENT', { name: `État=${id}`, remote: false }, jeu);
    const instance = a.layer(`icone-${id}`, 'INSTANCE', { name: 'icon', componentPropertyReferences: {}, getMainComponentAsync: async () => ({ key: 'fleche', parent: null, componentPropertyDefinitions: { 'Choix#1': { type: 'INSTANCE_SWAP' } } }) }, hote);
    let exposee = false;
    Object.defineProperty(instance, 'isExposedInstance', { get: () => exposee, set: (valeur: boolean) => { a.journal.push(`exposer:${instance.id}:${valeur}`); exposee = valeur; } });
    return instance;
  });
  const correction = {
    id: 'C67:tuile', sorte: 'exposition-instance', cible: { layer: 'icone-a', layers: cibles.map((c) => String(c.id)) },
    avant: 'icon', apres: { nom: 'icon' }, aRelire: { avant: 'icon', regle: '@icons modifiable',
      expositions: cibles.map((c, i) => ({ layer: String(c.id), parent: String((c.parent as { id: string }).id), variant: ['a', 'b', 'c', 'd'][i], maitre: 'fleche', nom: 'icon' })) },
  } as unknown as Correction;
  return { a, cibles, correction };
}

test('C67 : le lot expose les quatre instances de Tuile et ferme un seul point d’annulation', async () => {
  const { a, cibles, correction } = expositionDeTuile();
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, [correction.id]);
  assert.ok(cibles.every((c) => c.isExposedInstance === true));
  assert.deepEqual(a.journal, ['exposer:icone-a:true', 'exposer:icone-b:true', 'exposer:icone-c:true', 'exposer:icone-d:true', 'commitUndo']);
});

test('C67 : une instance changée fait sauter toute la correction sans écriture', async () => {
  const { a, cibles, correction } = expositionDeTuile();
  cibles[2].name = 'autre';
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.sautees, [{ id: correction.id, motif: 'objet-change' }]);
  assert.deepEqual(a.journal, []);
  assert.ok(cibles.every((c) => c.isExposedInstance === false));
});

/** Un layer de l'atelier dont chaque écriture de `name` (et d'`autoRename` pour un texte) entre dans le journal. */
function calque(a: Atelier, id: string, type: string, champs: Record<string, unknown>, parent: Record<string, unknown>, refusees: ReadonlySet<string> = new Set()): Record<string, unknown> {
  const layer = a.layer(id, type, champs, parent);
  let nom = String(layer.name);
  Object.defineProperty(layer, 'name', {
    enumerable: true,
    get: () => nom,
    set: (suivant: string) => {
      if (refusees.has(id)) throw new Error('Figma refuse');
      a.journal.push(`nom:${id}:${suivant}`);
      nom = suivant;
    },
  });
  if (type === 'TEXT') {
    let auto = champs.autoRename ?? true;
    Object.defineProperty(layer, 'autoRename', {
      enumerable: true,
      get: () => auto,
      set: (suivant: boolean) => {
        a.journal.push(`autoRename:${id}:${suivant}`);
        auto = suivant;
      },
    });
  }
  return layer;
}

/** Un composant inventé à deux variants : des frames aux noms par défaut, un texte qui suit son contenu, une icône pilotée par un booléen. */
function composant(options: OptionsDeLEcriture & { distant?: boolean } = {}) {
  const a = atelierDEcriture(options);
  const distant = options.distant === true ? { remote: true } : {};
  const jeu = a.layer('jeu', 'COMPONENT_SET', { name: 'x-badge', ...distant });
  const v1 = a.layer('v1', 'COMPONENT', { name: 'Size=sm', ...distant }, jeu);
  const v2 = a.layer('v2', 'COMPONENT', { name: 'Size=lg', ...distant }, jeu);
  const refusees = options.refusees ?? new Set<string>();
  const c = (id: string, type: string, champs: Record<string, unknown>, parent: Record<string, unknown>) => calque(a, id, type, champs, parent, refusees);
  const layers = {
    frame1: c('v1-frame', 'FRAME', { name: 'Frame 12' }, v1),
    frame2: c('v2-frame', 'FRAME', { name: 'Frame 12' }, v2),
    autre1: c('v1-autre', 'FRAME', { name: 'Frame 99' }, v1),
    autre2: c('v2-autre', 'FRAME', { name: 'Frame 98' }, v2),
    texte1: c('v1-texte', 'TEXT', { name: 'Click me', componentPropertyReferences: { characters: 'Label#234:0' } }, v1),
    icone1: c('v1-icone', 'INSTANCE', { name: 'Icon left', componentPropertyReferences: { visible: 'Show icon#9:0', mainComponent: 'Glyph#9:1' } }, v1),
  };
  return { ...a, layers, v1, v2, api: a.api as unknown as ApiDeLiaisons, noms: a.api as unknown as ApiDeNomsDeCalques };
}

const renommage = (id: string, layers: readonly string[], extras: Partial<Correction> = {}): Correction => ({
  id, sorte: 'nom-de-calque', cible: { layer: layers[0], layers }, avant: 'Frame 12', apres: { nom: 'badge' }, aRelire: { regle: 'Une règle', avant: 'Frame 12' }, ...extras,
});

const renommageDuTexte = (id = 'texte'): Correction => renommage(id, ['v1-texte'], { avant: 'Click me', apres: { nom: 'Label' }, aRelire: { regle: 'Le nom de la propriété', avant: 'Click me', reference: 'Label#234:0' } });

function banc() {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  return { contexte, envoyes };
}

const bilan = (envoyes: PluginMessage[]) => envoyes.find((m): m is Extract<PluginMessage, { type: 'corrections-appliquees' }> => m.type === 'corrections-appliquees')!;

beforeEach(() => reinitialiserLAnalyse());

test('(1) Appliquer, rejoué par sandbox/corrections.ts jusqu’à src/ecriture, renomme les trois calques cochés et laisse les autres', async () => {
  const a = composant();
  const b = banc();
  const cochees = [renommage('c-frames', ['v1-frame', 'v2-frame']), renommageDuTexte('c-texte')];
  const decochee = renommage('c-autre', ['v2-autre'], { avant: 'Frame 98' });
  const constat: Constat = { id: 'C89:x', code: 'C89', type: 'corriger', famille: 'export', variants: [], layers: [], faits: {}, corrections: [...cochees, decochee] };
  const analyse = commencerUneAnalyse('x-badge', ['jeu', 'v1', 'v2'], b.contexte);
  retenirLesCorrections(analyse, [constat]);
  await traiterAvec({ lot: (corrections) => ecrireLeLot(corrections, {}, a.api), selectionner: async () => {} })({ type: 'appliquer-corrections', analyse, ids: ['c-frames', 'c-texte'] }, b.contexte);
  assert.deepEqual(
    [a.layers.frame1.name, a.layers.frame2.name, a.layers.texte1.name, a.layers.autre1.name, a.layers.autre2.name, a.layers.icone1.name],
    ['badge', 'badge', 'Label', 'Frame 99', 'Frame 98', 'Icon left'],
  );
  assert.deepEqual(a.journal, ['nom:v1-frame:badge', 'nom:v2-frame:badge', 'nom:v1-texte:Label', 'autoRename:v1-texte:false', 'commitUndo']);
  const rendu = bilan(b.envoyes);
  assert.equal(rendu.ecrites, 2);
  assert.deepEqual(rendu.sautees, []);
  assert.equal(rendu.resume, '3 layers renommés');
  assert.deepEqual(b.envoyes.at(-1), { type: 'perime', analyse, cause: 'ecriture' });
});

test('(2) un maître distant est refusé, rien n’est écrit, et le résumé le dit', async () => {
  const a = composant({ distant: true });
  const b = banc();
  const correction = renommage('c-frames', ['v1-frame', 'v2-frame']);
  const analyse = commencerUneAnalyse('x-badge', ['jeu', 'v1', 'v2'], b.contexte);
  retenirLesCorrections(analyse, [{ id: 'C89:x', code: 'C89', type: 'corriger', famille: 'export', variants: [], layers: [], faits: {}, corrections: [correction] }]);
  await traiterAvec({ lot: (corrections) => ecrireLeLot(corrections, {}, a.api), selectionner: async () => {} })({ type: 'appliquer-corrections', analyse, ids: ['c-frames'] }, b.contexte);
  assert.deepEqual(a.journal, []);
  assert.equal(a.layers.frame1.name, 'Frame 12');
  const rendu = bilan(b.envoyes);
  assert.deepEqual(rendu.sautees, [{ id: 'c-frames', motif: 'maitre-distant' }]);
  assert.equal(rendu.resume, 'Aucune correction écrite. 1 correction sautée : 1 car le composant vient d’une library.');
  assert.equal(b.envoyes.some((m) => m.type === 'perime'), false);
});

test('(3) une cible dont la propriété a changé depuis l’analyse n’est pas renommée', async () => {
  const a = composant();
  a.layers.texte1.componentPropertyReferences = { characters: 'Titre#1:0' };
  const rendu = await ecrireLeLot([renommageDuTexte()], {}, a.api);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'texte', motif: 'objet-change' }] });
  assert.deepEqual(a.journal, []);
  a.layers.texte1.componentPropertyReferences = null;
  assert.deepEqual((await ecrireLeLot([renommageDuTexte()], {}, a.api)).sautees, [{ id: 'texte', motif: 'objet-change' }]);
});

test('(3) la propriété qui pilote le calque peut être sa visibilité ou son composant principal, et une cible sans référence n’en exige pas', async () => {
  const a = composant();
  const parVisible = renommage('visible', ['v1-icone'], { avant: 'Icon left', apres: { nom: 'icon' }, aRelire: { regle: 'r', avant: 'Icon left', reference: 'Show icon#9:0' } });
  const parComposant = renommage('composant', ['v1-icone'], { avant: 'Icon left', apres: { nom: 'icon' }, aRelire: { regle: 'r', avant: 'Icon left', reference: 'Glyph#9:1' } });
  const sansReference = renommage('sans', ['v1-frame']);
  const rendu = await ecrireLeLot([parVisible, sansReference], {}, a.api);
  assert.deepEqual(rendu.ecrites, ['visible', 'sans']);
  assert.deepEqual(rendu.sautees, []);
  const autre = composant();
  assert.deepEqual((await ecrireLeLot([parComposant], {}, autre.api)).ecrites, ['composant']);
});

test('(3) le nom du premier calque a changé depuis l’analyse : la correction est sautée, rien n’est écrit', async () => {
  const a = composant();
  a.layers.frame1.name = 'Carte';
  a.journal.length = 0;
  const rendu = await ecrireLeLot([renommage('c-frames', ['v1-frame', 'v2-frame'])], {}, a.api);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c-frames', motif: 'objet-change' }] });
  assert.deepEqual(a.journal, []);
});

test('(3) un layer disparu saute la correction entière : le second calque reste intact', async () => {
  const a = composant();
  const rendu = await ecrireLeLot([renommage('c', ['v1-frame', 'fantome'])], {}, a.api);
  assert.deepEqual(rendu.sautees, [{ id: 'c', motif: 'objet-change' }]);
  assert.deepEqual(a.journal, []);
  (a.layers.frame2 as { removed?: boolean }).removed = true;
  assert.deepEqual((await ecrireLeLot([renommage('d', ['v2-frame'])], {}, a.api)).sautees, [{ id: 'd', motif: 'objet-change' }]);
});

test('(5) un calque sous une instance n’est pas renommé, une instance du composant l’est', async () => {
  const a = composant();
  const sousInstance = calque(a, 'dedans', 'FRAME', { name: 'Frame 12' }, a.layers.icone1);
  const instanceImbriquee = calque(a, 'imbriquee', 'INSTANCE', { name: 'Frame 12' }, a.layers.icone1);
  const rendu = await ecrireLeLot([renommage('sous', ['dedans']), renommage('imbriquee', ['imbriquee']), renommage('propre', ['v1-icone'], { avant: 'Icon left', apres: { nom: 'icon' } })], {}, a.api);
  assert.deepEqual(rendu.sautees, [{ id: 'sous', motif: 'sous-instance' }, { id: 'imbriquee', motif: 'sous-instance' }]);
  assert.equal(sousInstance.name, 'Frame 12');
  assert.equal(instanceImbriquee.name, 'Frame 12');
  assert.deepEqual(rendu.ecrites, ['propre']);
  assert.deepEqual(a.journal, ['nom:v1-icone:icon', 'commitUndo']);
});

test('(6) un texte renommé a autoRename faux, même quand son nom ne change pas', async () => {
  const a = composant();
  const rendu = await ecrireLeLot([renommageDuTexte()], {}, a.api);
  assert.deepEqual(rendu.ecrites, ['texte']);
  assert.equal(a.layers.texte1.autoRename, false);
  assert.deepEqual(a.journal, ['nom:v1-texte:Label', 'autoRename:v1-texte:false', 'commitUndo']);
  const figee = composant();
  figee.layers.texte1.name = 'Label';
  figee.journal.length = 0;
  const gele = renommageDuTexte('fige');
  const rendu2 = await ecrireLeLot([{ ...gele, avant: 'Label', aRelire: { ...gele.aRelire, avant: 'Label' } }], {}, figee.api);
  assert.deepEqual(rendu2.ecrites, ['fige']);
  assert.equal(figee.layers.texte1.autoRename, false);
  assert.deepEqual(figee.journal, ['nom:v1-texte:Label', 'autoRename:v1-texte:false', 'commitUndo']);
});

test('(7) un lot de renommages pose un seul point d’annulation, après tous les noms, et aucun sans écriture', async () => {
  const a = composant();
  await ecrireLeLot([renommage('un', ['v1-frame']), renommage('deux', ['v2-frame']), renommageDuTexte()], {}, a.api);
  assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  assert.equal(a.journal.at(-1), 'commitUndo');
  const vide = composant({ distant: true });
  await ecrireLeLot([renommage('un', ['v1-frame'])], {}, vide.api);
  assert.deepEqual(vide.journal, []);
});

test('un renommage que Figma refuse saute la correction, garde ce qui est déjà écrit et déclare l’écriture possible', async () => {
  const a = composant({ refusees: new Set(['v2-frame']) });
  const rendu = await ecrireLeLot([renommage('c-frames', ['v1-frame', 'v2-frame'])], {}, a.api);
  assert.deepEqual(rendu.ecrites, []);
  assert.deepEqual(rendu.sautees, [{ id: 'c-frames', motif: 'erreur' }]);
  assert.equal(rendu.peutAvoirEcrit, true);
  assert.deepEqual(a.journal, ['nom:v1-frame:badge', 'commitUndo']);
});

test('hors UCM, un renommage coché est écrit et compté, et un rayon sans liaison est sauté objet-change', async () => {
  const a = composant({ declaration: texteDeLArchitectureDuFichier(false) });
  a.layer('1:1', 'FRAME', { cornerRadius: 8 });
  const delier: Correction = { id: 'd1', sorte: 'delier', cible: { layer: '1:1', champ: 'cornerRadius', variable: 'k' }, avant: 'rayon', apres: { nom: '', valeur: 0 }, aRelire: { regle: 'r', avant: 'rayon' } };
  const rendu = await ecrireLeLot([renommage('c', ['v1-frame', 'v2-frame']), delier], {}, a.api);
  assert.deepEqual(rendu, { ecrites: ['c'], sautees: [{ id: 'd1', motif: 'objet-change' }], calques: 2 });
  assert.deepEqual(a.journal, ['nom:v1-frame:badge', 'nom:v2-frame:badge', 'commitUndo']);
  const direct = composant({ declaration: texteDeLArchitectureDuFichier(false) });
  assert.deepEqual(await ecrireLesNomsDeCalques([renommage('c', ['v1-frame'])], direct.noms), { ecrites: ['c'], sautees: [], calques: 1 });
});

test('hors UCM, la correction de C90 désactive autoRename et pose le nom de la propriété ; regles, nom-de-valeur et exposition-instance restent refusées non-ucm (P46, 5.3)', async () => {
  const refusees: Correction[] = [
    { id: 'r1', sorte: 'regles', cible: { layer: 'jeu' }, avant: null, apres: { nom: 'x-badge' }, aRelire: { regle: 'r', avant: null } },
    { id: 'n1', sorte: 'nom-de-valeur', cible: { layer: 'jeu', champ: 'Size' }, avant: 'sm', apres: { nom: 'small' }, aRelire: { regle: 'v', avant: 'sm' } },
    { id: 'e1', sorte: 'exposition-instance', cible: { layer: 'v1-icone', layers: ['v1-icone'] }, avant: 'icon', apres: { nom: 'icon' }, aRelire: { regle: 'e', avant: 'icon' } },
  ] as unknown as Correction[];
  const libre = composant({ declaration: texteDeLArchitectureDuFichier(false) });
  const rendu = await ecrireLeLot([renommageDuTexte('c-texte'), ...refusees], {}, libre.api);
  assert.deepEqual(rendu.ecrites, ['c-texte']);
  assert.deepEqual(rendu.sautees, refusees.map(({ id }) => ({ id, motif: 'non-ucm' })));
  assert.equal(libre.layers.texte1.name, 'Label');
  assert.deepEqual(libre.journal, ['nom:v1-texte:Label', 'autoRename:v1-texte:false', 'commitUndo']);
  const ucm = composant({ declaration: texteDeLArchitectureDuFichier(true) });
  const enUcm = await ecrireLeLot([renommageDuTexte('c-texte')], {}, ucm.api);
  assert.deepEqual(enUcm.ecrites, ['c-texte']);
  assert.deepEqual(ucm.journal, libre.journal);
});

test('le résumé compte les layers renommés au singulier et au pluriel', () => {
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 1), '1 layer renommé');
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 3), '3 layers renommés');
  assert.equal(resumeDuLot(2, [], [{ motif: 'sous-instance' }], 0, 0, 0, 3), '2 layers liés, 3 layers renommés. 1 correction sautée : 1 car le layer est dans une instance.');
});

test('(4) le moteur du socle exporte le composant avant et après : seule la clé du calque renommé change, l’icône d’une règle @icons reste trouvée', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  for (const variant of ['v', 'v-bis']) poserUnCalque(doc, variant, { id: `${variant}-cadre`, type: 'FRAME', name: 'Frame 12', props: { fills: [peintureLaboratoire('depart')] } });
  const sansHeure = (contrat: { meta: { exportedAt?: string; diagnostics?: unknown } }) => {
    const { exportedAt: _heure, diagnostics: _diagnostics, ...meta } = contrat.meta;
    return JSON.stringify({ ...contrat, meta });
  };
  const { contrat: avant } = await analyserLeDessin(doc);
  assert.ok(sansHeure(avant).includes('frame-12'), 'le calque porte la clé frame-12 avant');

  // Les deux frames du dessin sont écrites par le chemin de l'écriture, sur un double qui écrit ; leur nom revient dans le dessin.
  const a = atelierDEcriture();
  const jeu = a.layer('jeu', 'COMPONENT_SET', { name: 'Lanternon' });
  const cadres = ['v', 'v-bis'].map((variant) => calque(a, `${variant}-cadre`, 'FRAME', { name: 'Frame 12' }, a.layer(variant, 'COMPONENT', { name: variant }, jeu)));
  const rendu = await ecrireLeLot([renommage('c', ['v-cadre', 'v-bis-cadre'], { apres: { nom: 'badge' } })], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu.ecrites, ['c']);
  for (const cadre of cadres) doc.noeuds.find((noeud) => noeud.id === cadre.id)!.name = String(cadre.name);

  const { contrat: apres } = await analyserLeDessin(doc);
  const attendu = sansHeure(avant).split('frame-12').join('badge').split('Frame 12').join('badge');
  assert.equal(sansHeure(apres), attendu);
  assert.equal(sansHeure(apres).includes('frame-12'), false);
  assert.deepEqual(apres.icons, avant.icons);
  assert.equal(apres.icons.iconeGauche.slot, 'icone-gauche');
  assert.equal(apres.icons.iconeGauche.figmaName, 'Etoile');
});
