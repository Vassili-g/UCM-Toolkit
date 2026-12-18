/** Le choix des règles d’usage porte sur tout le fichier. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { traiter } from '../src/sandbox/configuration';
import { constatsDeLaStructureLibre, commencerUneAnalyse, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { analyserDocument } from './generateur/analyserDocument';
import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

function lanterne() {
 const doc = baliseAction(); const jeu = calqueDe(doc, 'jeu'); jeu.name = 'Lanterne';
 jeu.props.componentPropertyDefinitions = { Etat: { type: 'VARIANT', defaultValue: 'repos', variantOptions: ['repos', 'survol'] } };
 jeu.children.forEach((id, rang) => { const variant = calqueDe(doc, id); const Etat = rang === 0 ? 'repos' : 'survol'; variant.name = 'Etat=' + Etat; variant.props.variantProperties = { Etat }; });
 return doc;
}

test('la case est décochée, se range dans le document et périme seulement après changement', async () => {
  reinitialiserLAnalyse();
  const donnees = new Map<string, string>(); const messages: any[] = [];
  const contexte = { figma: { root: { getSharedPluginData: (e: string, c: string) => donnees.get(e + c) ?? '', setSharedPluginData: (e: string, c: string, v: string) => donnees.set(e + c, v) }, currentPage: {}, clientStorage: { getAsync: async () => undefined }, variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [] } }, envoyer: (m: any) => messages.push(m), surveillerLeDocument() {} } as any;
  await traiter({ type: 'lire-configuration' }, contexte);
  assert.equal(messages.at(-1).reglesDUsage, false);
  commencerUneAnalyse('Lanterne', [], contexte);
  for (const coche of [true, true, false]) { commencerUneAnalyse('Lanterne', [], contexte); await traiter({ type: 'ranger-regles-d-usage', coche } as any, contexte); }
  assert.equal(messages.filter(m => m.type === 'perime').length, 2);
  assert.equal(messages.at(-1).reglesDUsage, false);
  assert.ok(donnees.has('ucm_architectregles-d-usage'));
  reinitialiserLAnalyse();
});
for (const ucm of [false, true]) for (const coche of [false, true]) test(`Lanterne sans bloc, UCM ${ucm}, case ${coche}`, async () => {
  const doc = lanterne();
  const r = await analyserDocument(doc, { declaration: texteDeLArchitectureDuFichier(ucm), reglesDUsage: coche });
  const c = r.constats.find(c => c.code === 'C43');
  assert.equal(!!c, ucm || coche); if (c) assert.equal(c.correction?.sorte, 'regles');
});

test('Appliquer C43 écrit le bloc de Lanterne dans le double de Figma hors UCM', async t => {
 const { atelierDesRegles } = await import('../../plugin-socle/tests/atelierDesReglesConcurrentes');
 const { releveVide } = await import('../../plugin-socle/src/composant/contract/extractRules');
 const { creerLesRegles } = await import('../../plugin-socle/src/composant/template/ecriture');
 const { ecrireLeLot } = await import('../src/ecriture/liaisons');
 const a = atelierDesRegles();
 const page = a.node('PAGE', 'Documentation');
 const composant = a.node('COMPONENT_SET', 'Lanterne', [], { absoluteBoundingBox: null }); page.appendChild(composant);
 const avant = (globalThis as any).figma; t.after(() => { (globalThis as any).figma = avant; });
 const root = { getSharedPluginData: (_e: string, c: string) => c === 'regles-d-usage' ? 'true' : texteDeLArchitectureDuFichier(false) };
 (globalThis as any).figma = { ...a.api, root, currentPage: page };
 const doc = lanterne();
 const r = await analyserDocument(doc, { declaration: texteDeLArchitectureDuFichier(false), reglesDUsage: true });
 const correction = r.constats.find(c => c.code === 'C43')!.correction!;
 const { modelesDeLAnalyse } = await import('../src/regles');
 const modele = modelesDeLAnalyse().get(correction.id)!;
 assert.ok(modele); assert.match(JSON.stringify(modele), /repos/); assert.match(JSON.stringify(modele), /survol/);
 for (const section of modele.sections) { a.sources.sections.set(section.tag, a.section); a.sources.regles.set(section.tag, a.regle); }
 a.sources.maitre = a.maitre('Règles', a.conteneur.children);
 const creerInstance = a.sources.maitre.createInstance;
 a.sources.maitre.createInstance = () => { const n = creerInstance(); page.appendChild(n); return n; };
 const resultat = await ecrireLeLot([{ ...correction, cible: { layer: composant.id } }], { modeles: new Map([[correction.id, modele]]), portDeRegles: {
 composant: async () => composant, releve: async () => releveVide(), resoudre: async () => ({ sources: a.sources, refus: null }), presentes: async () => new Set(), conteneur: async () => null, creer: creerLesRegles,
 } } as any, { root, commitUndo() {} } as any);
 assert.deepEqual(resultat.ecrites, [correction.id], JSON.stringify(resultat));
 assert.ok(page.findAll((n: any) => n.type === 'INSTANCE').length > 0);
});

test('la case ouvre C43, C44, C45 et C67 et retire la correction d’exposition hors UCM', () => {
 const constats = ['C43', 'C44', 'C45', 'C67'].map(code => ({ code, id: code, correction: { id: code, sorte: code === 'C67' ? 'exposition-instance' : 'regles' } })) as any;
 const api = (coche: boolean) => ({ root: { getSharedPluginData: () => coche ? 'true' : '' } });
 assert.deepEqual(constatsDeLaStructureLibre(constats, api(false)), []);
 const ouverts = constatsDeLaStructureLibre(constats, api(true));
 assert.deepEqual(ouverts.map(c => c.code), ['C43', 'C44', 'C45', 'C67']);
 assert.ok(ouverts.slice(0, 3).every(c => c.correction?.sorte === 'regles'));
 assert.equal(ouverts[3].correction, undefined);
});
