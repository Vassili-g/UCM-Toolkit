/**
 * Passe de vérification T1-B (C92, icônes posées, y compris sous une pièce) : la réponse à une question vise le tracé et s'écrit sur lui ;
 * l'écriture refuse une autre variable de même nom ; le relevé garde le tracé d'une icône sous une pièce, changé ou non, et s'arrête à
 * une dépendance qui garde ses couleurs (Badge) ; Sélectionner vise le calque peint. Les noms sont inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import {
  constatsDesCouleursDInstance, type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant,
} from '@ucm-kit/core/controles';
import { creerMemoireDeChamps } from 'ucm-plugin-socle/src/composant/analyse/inventaires';

import type { NoeudLu } from '../src/consommateurs';
import { ecrireLesLiaisons, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { lireLeReleve } from '../src/releveDuComposant';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiter } from '../src/sandbox/questions';
import { layersASelectionner } from '../src/ui/ignores/modele';
import { atelierDeCalques, atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const APERCU = 'Icon/color/icon';
const PREMIER_PLAN = 'Pastille/color/foreground';
const AUTRE_PREMIER_PLAN = 'Pastille/color/default/foreground';
const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const lien = (nom: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: nom, cle: `cle-${nom}`, nom, collection: 'components', distante: false } });
const emplacement = (lie: boolean): PeintureDInstance => ({
  calque: { id: 'trace-p', nom: 'Vector', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: gris, liaison: lie ? lien(APERCU) : null }, attendue: { peinture: gris, liaison: lie ? lien(APERCU) : null }, inchangee: true,
});
const instanceDIcone = (lie: boolean): LayerLu => ({
  id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 }, peintures: [], liaisons: [], valeursEnDur: [],
  sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, peinturesDInstance: [emplacement(lie)],
});
const releveDeLHote = (lie: boolean): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'pastille', id: 'jeu', nom: 'Pastille' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{ id: 'v0', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [instanceDIcone(lie)] }],
});
const catalogue = (...noms: string[]): CatalogueDeReference => ({
  version: 1, library: null, collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: [APERCU, ...noms].map((nom) => ({ cle: `cle-${nom}`, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
});
const lie = (id: string) => [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } }];

beforeEach(() => reinitialiserLAnalyse());

for (const lieALAnalyse of [true, false]) {
  test(`B-1 : répondre à C92 (peinture ${lieALAnalyse ? 'liée' : 'en dur'}) vise le tracé et s'écrit sur lui, pas sur l'instance`, async () => {
    const releve = releveDeLHote(lieALAnalyse);
    const [constat] = constatsDesCouleursDInstance(releve, 'components', undefined, catalogue(PREMIER_PLAN, AUTRE_PREMIER_PLAN));
    assert.equal(constat.code, 'C92');
    assert.equal(constat.question?.candidats.length, 2, 'deux candidats de premier plan : une question');
    const envoyes: Array<{ type: string; correction?: Constat['correction'] | null }> = [];
    const contexte = { figma: {} as PluginAPI, envoyer: (message: { type: string }) => envoyes.push(message), surveillerLeDocument() {} } as unknown as Contexte;
    const analyse = commencerUneAnalyse('Pastille', ['jeu'], contexte);
    retenirLesCorrections(analyse, [constat], releve);
    await traiter({ type: 'repondre', analyse, question: constat.id, reponse: `cle-${PREMIER_PLAN}` }, contexte);
    const correction = envoyes.find(({ type }) => type === 'question-repondue')?.correction;
    assert.ok(correction);
    assert.equal(correction.cible.layer, 'trace-p');
    assert.equal(correction.avant, lieALAnalyse ? APERCU : null);
    assert.equal(correction.cible.variable, lieALAnalyse ? `cle-${APERCU}` : undefined);
    assert.deepEqual(correction.aRelire.axes, {});
    // La correction s'écrit sur le tracé : le document double du plugin ne touche pas l'instance.
    const a = atelierDEcriture({
      lisibles: [{ id: 'apercu', key: `cle-${APERCU}`, name: APERCU }],
      importables: [{ id: 'fg', key: `cle-${PREMIER_PLAN}`, name: PREMIER_PLAN }],
    });
    const trace = a.layer('trace-p', 'VECTOR', { fills: lieALAnalyse ? lie('apercu') : [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }] });
    const instance = a.layer('icone', 'INSTANCE', { fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }] });
    const resultat = await ecrireLesLiaisons([correction], a.api as unknown as ApiDeLiaisons);
    assert.deepEqual(resultat.ecrites, [correction.id]);
    assert.notDeepEqual(trace.fills, lieALAnalyse ? lie('apercu') : [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }], 'le tracé est relié');
    assert.deepEqual(instance.fills, [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }], 'l’instance n’est pas touchée');
  });
}

test('B-1 : la réponse à une question C92 du maître d’une pièce (constat sans variant) trouve son emplacement', async () => {
  const maitre: LayerLu = { ...instanceDIcone(true), id: 'icone-m', peinturesDInstance: [{ ...emplacement(true), calque: { id: 'trace-m', nom: 'Vector', type: 'VECTOR' } }] };
  const releve: ReleveDeComposant = { ...releveDeLHote(true), variants: [{ id: 'v0', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [] }],
    wrappers: [{ id: 'jeu-piece', nom: '.enveloppePastille', variants: [{ id: 'piece', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [maitre] }] } as NonNullable<ReleveDeComposant['wrappers']>[number]] };
  const [constat] = constatsDesCouleursDInstance(releve, 'components', undefined, catalogue(PREMIER_PLAN, AUTRE_PREMIER_PLAN));
  assert.equal(constat.variants.length, 0);
  const envoyes: Array<{ type: string; correction?: Constat['correction'] | null }> = [];
  const contexte = { figma: {} as PluginAPI, envoyer: (message: { type: string }) => envoyes.push(message), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('Pastille', ['jeu'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  await traiter({ type: 'repondre', analyse, question: constat.id, reponse: `cle-${PREMIER_PLAN}` }, contexte);
  assert.equal(envoyes.find(({ type }) => type === 'question-repondue')?.correction?.cible.layer, 'trace-m');
});

test('B-2 : une autre variable de même nom, liée depuis l’analyse, n’est pas écrasée ; la même clé s’écrit', async () => {
  const [constat] = constatsDesCouleursDInstance(releveDeLHote(true), 'components', undefined, catalogue(PREMIER_PLAN));
  assert.ok(constat.correction);
  const ecrire = async (lisible: { id: string; key?: string; name: string }) => {
    const a = atelierDEcriture({ lisibles: [lisible as { id: string; key: string; name: string }], importables: [{ id: 'fg', key: `cle-${PREMIER_PLAN}`, name: PREMIER_PLAN }] });
    a.layer('trace-p', 'VECTOR', { fills: lie(lisible.id) });
    return { resultat: await ecrireLesLiaisons([constat.correction!], a.api as unknown as ApiDeLiaisons), journal: a.journal };
  };
  const autre = await ecrire({ id: 'nouvelle', key: 'cle-autre-library', name: APERCU });
  assert.deepEqual(autre.resultat.ecrites, []);
  assert.deepEqual(autre.resultat.sautees, [{ id: constat.id, motif: 'fait-faux' }]);
  const sansCle = await ecrire({ id: 'ancienne', name: APERCU });
  assert.deepEqual(sansCle.resultat.ecrites, [], 'une clé qui ne se lit pas ne prouve pas l’identité');
  const meme = await ecrire({ id: 'ancienne', key: `cle-${APERCU}`, name: APERCU });
  assert.deepEqual(meme.resultat.ecrites, [constat.id]);
});

test('B-3 : Sélectionner vise le tracé peint, avec ou sans correction', () => {
  for (const avecCatalogue of [true, false]) {
    const [constat] = constatsDesCouleursDInstance(releveDeLHote(true), 'components', undefined, avecCatalogue ? catalogue(PREMIER_PLAN) : undefined);
    assert.equal(constat.code, 'C92');
    assert.equal(constat.correction === undefined, !avecCatalogue);
    assert.deepEqual(layersASelectionner(constat), ['trace-p']);
  }
});

/** Un document double : l'hôte Pastille pose la pièce `.enveloppePastille` ; chaque test y dessine les instances qu'il juge. */
function dessin() {
  const a = atelierDeCalques({ recherches: true });
  const variables = portDeTest([collectionFigma('c', 'components', ['Valeur'], ['apercu', 'fg', 'badge'])], [
    variableFigma('apercu', 'c', APERCU, 'COLOR', { 'c:Valeur': { r: 0.5, g: 0.5, b: 0.5, a: 1 } }),
    variableFigma('fg', 'c', PREMIER_PLAN, 'COLOR', { 'c:Valeur': { r: 0, g: 0, b: 0, a: 1 } }),
    variableFigma('badge', 'c', 'Badge/color/icon', 'COLOR', { 'c:Valeur': { r: 0, g: 0, b: 1, a: 1 } }),
  ]);
  const boite = { x: 0, y: 0, width: 24, height: 24 };
  const trace = (id: string, fills: unknown[] = lie('apercu')) => a.calque(id, 'VECTOR', { name: 'Vector', fills, absoluteBoundingBox: boite });
  const composant = (id: string, name: string, enfants: NoeudLu[]) => a.calque(id, 'COMPONENT', { name, key: `cle-${id}`, remote: false, absoluteBoundingBox: boite }, enfants);
  const instance = (id: string, maitre: NoeudLu, enfants: NoeudLu[]) => a.calque(id, 'INSTANCE', {
    name: id, overrides: [], absoluteBoundingBox: boite, getMainComponentAsync: async () => maitre,
  }, enfants);
  const hote = (enfants: NoeudLu[]) => a.calque('hote', 'COMPONENT_SET', { name: 'Pastille', key: 'pastille' }, [composant('v0', 'Default', enfants)]);
  const relever = async (noeud: NoeudLu) => {
    const issue = await lireLeReleve(a.port(variables.port), noeud, { champs: creerMemoireDeChamps(), reglesTrouvees: () => true });
    assert.equal(issue.statut, 'lu');
    if (issue.statut !== 'lu') throw Error('relevé absent');
    return issue.releve;
  };
  return { a, trace, composant, instance, hote, relever };
}

test('B-6 : le relevé s’arrête à une dépendance qui garde ses couleurs : Badge, posé dans la pièce, garde son token d’icône', async () => {
  const d = dessin();
  const icon = d.composant('icon', 'Icon', [d.trace('icon-trace')]);
  const signe = (id: string) => d.instance(`${id}-icon`, icon, [d.trace(`${id}-trace`, lie('badge'))]);
  const badge = d.composant('badge', 'Badge', [signe('badge-m')]);
  const badgePose = (id: string) => d.instance(id, badge, [signe(id)]);
  const piece = d.composant('piece', '.enveloppePastille', [badgePose('badge-dans-piece')]);
  const pose = d.instance('pose', piece, [badgePose('badge-dans-pose')]);
  const releve = await d.relever(d.hote([pose]));
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components', undefined, catalogue(PREMIER_PLAN, AUTRE_PREMIER_PLAN)).filter(({ layers }) => layers.includes('pose')), []);
});

test('B-5 : après un échange de glyphe sous une pièce, le token de l’icône reste un C92 vers le token de l’hôte', async () => {
  const d = dessin();
  const noir = () => [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
  const premier = d.composant('glyphe-a', 'Icon/A', [d.trace('a-trace', noir())]);
  const second = d.composant('glyphe-b', 'Icon/B', [d.trace('b-trace', noir())]);
  d.a.calque('jeu-icon', 'COMPONENT_SET', { name: 'Icon', key: 'icon' }, [premier, second]);
  const piece = d.composant('piece', '.enveloppePastille', [d.instance('icone-m', premier, [d.trace('trace-m')])]);
  const pose = d.instance('pose', piece, [d.instance('icone-p', second, [d.trace('trace-p')])]);
  const releve = await d.relever(d.hote([pose]));
  const emplacements = releve.variants[0].layers?.find(({ id }) => id === 'pose')?.peinturesDInstance ?? [];
  assert.deepEqual(emplacements.map(({ calque, icone, inchangee }) => [calque.id, icone, inchangee]), [['trace-p', 'Icon', undefined]]);
  const constats = constatsDesCouleursDInstance(releve, 'components', undefined, catalogue(PREMIER_PLAN, AUTRE_PREMIER_PLAN)).filter(({ layers }) => layers.includes('pose'));
  assert.deepEqual(constats.map(({ code, question }) => [code, question?.candidats.length]), [['C92', 2]]);
  assert.equal(constats[0].faits.surcharge, 'trace-p');
});
