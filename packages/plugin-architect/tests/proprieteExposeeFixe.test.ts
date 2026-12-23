/** Une propriété exposée se décide par la question, puis par le même arbre Figma relu après Appliquer. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { phraseDeConstat } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import * as regles from '../src/regles';
import { ecrireLesRegles } from '../src/ecriture/regles';
import { carteDeQuestionCommune } from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes, reponseQuiGarde } from '../src/ui/questions/modele';
import { constatsDeLaStructureLibre, LECTEURS_DE_FIGMA, reinitialiserLAnalyse, traiterAvec } from '../src/sandbox/analyse';
import { traiter as repondre } from '../src/sandbox/questions';
import { resumeDuLot } from '../src/sandbox/corrections';
import { carteDeCorrection, nombreDeReglesAjoutees } from '../src/ui/corrections/carte';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { ignorerUnConstat, separerLesIgnores } from '../src/ecriture/ignores';
import { atelierDEcriture } from './figmaDeTest';
import { atelierDeVarianteFixe } from '../../plugin-socle/tests/atelierDeVarianteFixe';
import { analyserLeComposant } from '../../plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from '../../plugin-socle/src/composant/contract/composedComponents';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { dessinerLaboratoire, exposerLeSigne } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyserDocument } from './generateur/analyserDocument';
import { ajouterLesRegles, creerLesRegles } from '../../plugin-socle/src/composant/template/ecriture';

/** `axes-propres` pose les deux tailles de la pièce interne, donc sa taille se demande ; `deux-tailles` n'en pose qu'une. */
function dessinExpose(dessin: 'axes-propres' | 'deux-tailles') {
  const doc = dessinerLaboratoire(dessin);
  for (const [v, pose] of [['v', 'pose'], ['v-bis', 'pose-bis']]) {
    calqueDe(doc, pose).props.isExposedInstance = true;
    calqueDe(doc, v).props.exposedInstances = [{ ref: pose }];
  }
  return doc;
}

const contexte = { composant: 'Astre', variants: [{ id: 'a', nom: 'Tone=doux' }, { id: 'b', nom: 'Tone=fort' }], layers: new Map<string, string>() };
function donnees(valeurB = 'Medium') {
  const instance = (id: string, valeur: string): any => ({ id, nom: 'Signe', type: 'INSTANCE', parent: null, instanceDe: { nom: 'Icon', cle: 'icone', valeurs: { Mesure: valeur }, exposee: true, distante: false, pilotee: null } });
  const releve: any = { jeu: { id: 'hote', nom: 'Astre', cle: 'h' }, proprietes: [], wrappers: [], variants: [
    { id: 'a', nom: 'Tone=doux', valeurs: {}, layers: [instance('ia', 'Medium')] },
    { id: 'b', nom: 'Tone=fort', valeurs: {}, layers: [instance('ib', valeurB)] },
  ], lecture: { layersNonLus: 0, variantsNonLus: [], manquees: [] } };
  const interne: any = { props: { 'icon-left-size': { type: 'enum', values: ['medium', 'large'], source: { slotPath: ['signe'], prop: 'mesure' } } }, taillesDIconesExposees: ['icon-left-size'], couverture: { etat: 'complete' },
    rules: { sectionFound: true, homonymes: [], iconRules: [], fixedProps: [] }, pourLaPublication: { componentSet: { id: 'hote', name: 'Astre' }, pieces: new Map(),
      proprietesExposees: [{ cle: 'icon-left-size', figmaName: 'Mesure', instanceId: 'ia', variantId: 'a' }, { cle: 'icon-left-size', figmaName: 'Mesure', instanceId: 'ib', variantId: 'b' }],
      icons: {}, iconesEn15: { icons: {} }, appliedByVariant: new Map([['a', { 'icon-left-size': 'medium' }], ['b', { 'icon-left-size': valeurB.toLowerCase() }]]) } };
  return { releve, interne };
}
const questions = (d = donnees()): any[] => regles.constatsDesProprietesExposees(d.interne, d.releve);

/** Le catalogue inventé porte les deux lignes de choix du kit actuel. */
function atelierDesIcones() {
  const a = atelierDeVarianteFixe();
  const maitre = a.variante('icons', 180);
  for (const nom of ['icon', 'modifiable', 'strict', 'OR', 'size-modifiable', 'size-strict', 'size-OR']) {
    maitre.appendChild(a.texte(nom, nom === 'icon' ? '[À compléter]' : nom));
  }
  a.sources.regles.set('icons', maitre); a.sources.sections.set('icons', a.section);
  const exemple = a.section.createInstance(); exemple.children[0].appendChild(maitre.createInstance());
  a.maitre.children[1].appendChild(exemple);
  return { ...a, maitreIcone: maitre };
}

const portDesIcones = (a: ReturnType<typeof atelierDesIcones>, d: ReturnType<typeof donnees>): any => ({
  architectureUcm: () => true, composant: async () => ({ id: 'hote', name: 'Astre' }),
  releve: async () => d.interne.rules.releve, conteneur: async () => a.conteneur,
  presentes: async () => new Set(), resoudre: async () => ({ sources: a.sources, refus: null }), ajouter: ajouterLesRegles, creer: creerLesRegles,
});

test('@icons deux réponses créent une seule règle et le lecteur relit les deux choix', async (t) => {
  const a = atelierDesIcones(); const d = donnees();
  const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
  const editions = await regles.lireLesEditionsDesIcones(d.interne);
  const [c] = regles.constatsDesProprietesExposees(d.interne, d.releve, editions);
  assert.equal(c.faits.editionIcone, 1);
  const taille = regles.correctionDeProprieteFixe(c, d.releve, 'fixe')!;
  const glyphe = regles.correctionDeProprieteFixe({ ...c, question: { ...c.question!, id: 'glyphe' }, faits: { ...c.faits, nature: 'icone' } }, d.releve, 'modifiable')!;
  const resultat = await ecrireLesRegles([taille, glyphe], () => {}, new Map(), portDesIcones(a, d));
  assert.deepEqual(resultat.sautees, []);
  assert.equal(resultat.ecrites.length, 2);
  assert.equal(nombreDeReglesAjoutees([{ correction: taille }, { correction: glyphe }] as any), 1);
  const lu = await (await import('../../plugin-socle/src/composant/contract/extractRules')).extractRules({ id: 'hote', name: 'Astre' } as any, a.page);
  assert.deepEqual(lu.iconRules, [{ iconName: 'Signe', policy: 'modifiable' }]);
  assert.deepEqual(lu.iconSizeRules, [{ iconName: 'Signe', policy: 'strict' }]);
  assert.deepEqual(lu.fixedProps, []);
  assert.equal(a.conteneur.findAll((n: any) => n.name === 'icon').length, 1);
});

test('@icons la page se lit une fois pour l’hôte et ses pièces, et jamais sans prop exposée', async (t) => {
  const a = atelierDesIcones(); const d = donnees();
  const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
  let lectures = 0;
  for (const nom of ['findAll', 'findAllWithCriteria']) {
    const lire = a.page[nom];
    if (typeof lire !== 'function') continue;
    a.page[nom] = function (this: any, ...args: any[]) { lectures += 1; return lire.apply(this, args); };
  }
  const { pourLaPublication } = d.interne;
  await regles.lireLesEditionsDesIcones({ ...d.interne, pourLaPublication: { ...pourLaPublication, pieces: new Map() } } as any);
  const seul = lectures;
  assert.ok(seul > 0);
  const piece = (id: string, exposees: unknown[]): any => ({ rules: d.interne.rules,
    pourLaPublication: { componentSet: { ...pourLaPublication.componentSet, id, name: id }, proprietesExposees: exposees } });
  const pieces = new Map([['p1', piece('p1', pourLaPublication.proprietesExposees)], ['p2', piece('p2', pourLaPublication.proprietesExposees)], ['p3', piece('p3', [])]]);
  lectures = 0;
  const editions = await regles.lireLesEditionsDesIcones({ ...d.interne, pourLaPublication: { ...pourLaPublication, pieces } } as any);
  assert.equal(lectures, seul);
  assert.equal(editions.has('p1') && editions.has('p2'), true);
  assert.equal(editions.has('p3'), false);
  lectures = 0;
  await regles.lireLesEditionsDesIcones({ ...d.interne, pourLaPublication: { ...pourLaPublication, proprietesExposees: [], pieces: new Map() } } as any);
  assert.equal(lectures, 0);
});

test('@icons ancien kit garde fixed, kit actuel propose les deux écritures', async (t) => {
  const a = atelierDesIcones(); const d = donnees();
  const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
  for (const moderne of [true, false]) {
    if (!moderne) a.maitreIcone.findOne((n: any) => n.name === 'size-strict').remove();
    const editions = await regles.lireLesEditionsDesIcones(d.interne);
    const [c] = regles.constatsDesProprietesExposees(d.interne, d.releve, editions);
    assert.equal(c.faits.editionIcone === 1, moderne);
    assert.equal(reponseQuiGarde(c, 'modifiable'), !moderne);
    assert.equal(regles.correctionDeProprieteFixe(c, d.releve, 'fixe')?.apres.nom, moderne ? 'choix-icone' : 'ajouter');
    if (!moderne) {
      assert.equal(c.faits.ancienKit, 1);
      const carte = carteDeQuestionCommune(regrouperLesCartes([carteDeQuestion(c, contexte)!], {})[0], contexte, { selectionnes: [], inactif: false, plusTard: false });
      assert.match(JSON.stringify(carte), /Le kit de règles de ce fichier est ancien/);
    }
  }
});

test('@icons une réponse du designer pendant la préparation saute objet-change', async (t) => {
  const a = atelierDesIcones(); const d = donnees();
  const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
  const section = a.section.createInstance(); const r = a.maitreIcone.createInstance();
  r.findOne((n: any) => n.name === 'icon').characters = 'Signe';
  section.children[0].appendChild(r); a.conteneur.children[1].appendChild(section);
  const editions = await regles.lireLesEditionsDesIcones(d.interne);
  const [c] = regles.constatsDesProprietesExposees(d.interne, d.releve, editions);
  const correction = regles.correctionDeProprieteFixe(c, d.releve, 'fixe')!;
  r.findOne((n: any) => n.name === 'size-strict').visible = false;
  const resultat = await ecrireLesRegles([correction], () => {}, new Map(), portDesIcones(a, d));
  assert.deepEqual(resultat.sautees, [{ id: correction.id, motif: 'objet-change' }]);
});

for (const nature of ['taille', 'icone'] as const) for (const reponse of ['fixe', 'modifiable']) {
  test(`@icons ${nature} ${reponse} se relit après Appliquer sans changer l’autre ligne`, async (t) => {
    const a = atelierDesIcones(); const d = donnees();
    const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
    t.after(() => { (globalThis as any).figma = avant; });
    const section = a.section.createInstance(); const r = a.maitreIcone.createInstance();
    r.findOne((n: any) => n.name === 'icon').characters = 'Signe';
    section.children[0].appendChild(r); a.conteneur.children[1].appendChild(section);
    d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
    if (nature === 'taille') r.findOne((n: any) => n.name === 'modifiable').visible = false;
    const editions = await regles.lireLesEditionsDesIcones(d.interne);
    const [c] = regles.constatsDesProprietesExposees(d.interne, d.releve, editions);
    c.faits.nature = nature;
    const correction = regles.correctionDeProprieteFixe(c, d.releve, reponse)!;
    assert.ok(correction);
    assert.equal(reponseQuiGarde(c, reponse), false);
    const resultat = await ecrireLesRegles([correction], () => {}, new Map(), portDesIcones(a, d));
    assert.deepEqual(resultat.sautees, []);
    assert.match(resumeDuLot(0, resultat.blocs ?? [], []), /1 règle remplie/);
    const lu = await (await import('../../plugin-socle/src/composant/contract/extractRules')).extractRules({ id: 'hote', name: 'Astre' } as any, a.page);
    if (nature === 'taille') {
      assert.equal(lu.iconSizeRules[0]?.policy, reponse === 'fixe' ? 'strict' : 'modifiable');
      assert.equal(r.findOne((n: any) => n.name === 'strict').visible, undefined);
    } else assert.equal(lu.iconRules[0]?.policy, reponse === 'fixe' ? 'strict' : 'modifiable');
    assert.equal(r.findOne((n: any) => n.name === (nature === 'taille' ? 'size-OR' : 'OR')).visible, false);
    assert.deepEqual(lu.fixedProps, []);
    const [carte] = cartesDeCorrections([{ ...c, correction }], { ...contexte, constats: [c] });
    assert.equal(carte.lignes[0].avant, 'aucune réponse');
    assert.equal(carte.lignes[0].apres, `${nature === 'taille' ? 'taille' : 'icône'} ${reponse === 'fixe' ? 'fixe' : 'modifiable'}`);
  });
}

test('deux variants donnent une question par prop avec les textes et la valeur commune', () => {
  const [c] = questions();
  assert.equal(c.code, 'C105'); assert.equal(c.gardable, true);
  assert.deepEqual(c.layers, ['ia', 'ib']);
  assert.deepEqual(c.question.candidats.map((r: any) => r.nom), ['La taille de l’icône doit être modifiable', 'La taille de l’icône reste toujours la même']);
  const p = phraseDeConstat(c, contexte, [c])!;
  assert.equal(aplatirLesMorceaux(p.quoi), 'L’instance `Signe` d’Astre montre la propriété `Mesure` d’Icon.');
  assert.equal(aplatirLesMorceaux(p.consequence!), 'Sans règle, la taille de l’icône sera modifiable. Toutes les variantes d’Astre posent `Medium`.');
  assert.equal(aplatirLesMorceaux(p.geste!), 'Dites si la taille de l’icône peut changer');
  assert.equal(questions(donnees('Large'))[0].faits.valeurCommune, undefined);
});

test('une prop propre, un texte, une booléenne ou un échange runtime ne reçoit aucune question', () => {
  for (const type of ['string', 'boolean']) {
    const d = donnees(); d.interne.props['icon-left-size'].type = type;
    assert.deepEqual(questions(d), []);
  }
  const propre = donnees(); delete propre.interne.props['icon-left-size'].source;
  assert.deepEqual(questions(propre), []);
  const runtime = donnees(); runtime.interne.props['icon-left-size'].type = 'instance-swap';
  runtime.interne.pourLaPublication.icons = { x: { policy: 'modifiable', runtimeProp: 'icon-left-size' } };
  assert.deepEqual(questions(runtime), []);
});

test('un échange certain et une autre propriété gardent leurs textes propres, sans déduire une icône du nom de la prop', () => {
  const d = donnees();
  d.interne.props['icon-left-size'].type = 'instance-swap'; d.interne.taillesDIconesExposees = [];
  for (const v of d.releve.variants) Object.assign(v.layers[0].instanceDe, { dessin: true });
  d.interne.rules.iconRules = [{ iconName: 'Signe', policy: 'strict' }];
  const [c] = questions(d);
  assert.equal(c.faits.nature, 'icone');
  assert.deepEqual(c.question.candidats.map((r: any) => r.nom), ['L’icône doit être modifiable', 'L’icône de chaque variante reste toujours la même']);
  assert.match(aplatirLesMorceaux(phraseDeConstat(c, contexte)!.consequence!), /Les règles d’Astre fixent cette icône\./);
  for (const v of d.releve.variants) Object.assign(v.layers[0].instanceDe, { dessin: false, nom: 'Brume' });
  const [autre] = questions(d);
  assert.equal(autre.faits.nature, 'autre');
  assert.equal(autre.question.candidats[0].nom, 'Cette propriété doit être modifiable');
});

test('les props exposées d’une pièce utilisent son bloc et son propriétaire, sans lire Figma', () => {
  const d = donnees(); const piece = donnees();
  piece.interne.pourLaPublication.componentSet = { id: 'piece', name: '.Brume' };
  const wrapper = { id: 'piece', cle: 'piece', nom: '.Brume', distante: false, proprietes: [], variants: piece.releve.variants };
  d.releve.wrappers = [wrapper];
  d.interne.pourLaPublication.pieces.set('piece', piece.interne);
  const toutes = questions(d);
  assert.equal(toutes.length, 2);
  assert.equal(toutes[1].faits.proprietaireId, 'piece');
  const correction = regles.correctionDeProprieteFixe(toutes[1], d.releve)!;
  assert.equal(correction.cible.layer, 'piece');
});

/** L'hôte pose une pièce interne exposée qui a son propre axe « Taille » et remonte la mesure d'une icône ; ses deux variants posent `poses`. */
function hoteEtPiece(poses: readonly string[] = ['Medium', 'Medium']) {
  const d = donnees(); const piece = donnees();
  piece.interne.pourLaPublication.componentSet = { id: 'piece', name: '.Brume' };
  piece.interne.props.taille = { type: 'enum', values: ['medium', 'large'] };
  d.releve.wrappers = [{ id: 'piece', cle: 'cle-piece', nom: '.Brume', distante: false, proprietes: [], variants: piece.releve.variants }];
  d.interne.pourLaPublication.pieces.set('piece', piece.interne);
  for (const v of d.releve.variants) Object.assign(v.layers[0], { nom: '.Brume' }), Object.assign(v.layers[0].instanceDe, { nom: '.Brume', cle: 'cle-piece' });
  const origine = (cle: string, figmaName: string, profonde: boolean) => d.releve.variants.map((v: any, i: number) => ({ cle, figmaName, instanceId: v.layers[0].id, variantId: v.id, ...(profonde ? { instanceDeValeurId: `${v.layers[0].id};${i}` } : {}) }));
  d.interne.taillesDIconesExposees = ['icon-left-size'];
  d.interne.props = {
    taille: { type: 'enum', values: ['medium', 'large'], source: { slotPath: ['brume'], prop: 'taille' } },
    'icon-left-size': { type: 'enum', values: ['medium', 'large'], source: { slotPath: ['brume'], prop: 'icon-left-size' } },
  };
  d.interne.pourLaPublication.proprietesExposees = [...origine('taille', 'Taille', false), ...origine('icon-left-size', 'Mesure', true)];
  d.interne.pourLaPublication.appliedByVariant = new Map([['a', { taille: poses[0].toLowerCase() }], ['b', { taille: poses[1].toLowerCase() }]]);
  return { ...d, piece };
}
const cles = (d: any): string[] => questions(d).map((c) => `${c.faits.proprietaireId}:${c.faits.propriete}`);

test('l’axe propre d’une pièce interne ne pose aucune question quand l’hôte ne pose pas toutes ses valeurs', () => {
  assert.deepEqual(cles(hoteEtPiece()), ['piece:icon-left-size']);
});

test('l’axe propre d’une pièce interne garde sa question quand les variantes de l’hôte posent déjà toutes ses valeurs', () => {
  assert.deepEqual(cles(hoteEtPiece(['Medium', 'Large'])), ['hote:taille', 'piece:icon-left-size']);
});

test('l’axe d’un composant public exposé garde sa question', () => {
  const d = hoteEtPiece();
  d.releve.wrappers[0].nom = 'Brume'; for (const v of d.releve.variants) v.layers[0].instanceDe.nom = 'Brume';
  assert.ok(cles(d).includes('hote:taille'));
});

test('une propriété qui traverse la pièce se demande une seule fois, sur la pièce', () => {
  const d = hoteEtPiece();
  assert.equal(cles(d).filter((c) => c.endsWith('icon-left-size')).length, 1);
  // Une icône que la règle de la pièce déclare modifiable a déjà sa réponse : ni la pièce ni l'hôte ne la redemandent.
  d.piece.interne.props['icon-left-size'].type = 'instance-swap'; d.interne.props['icon-left-size'].type = 'instance-swap';
  d.piece.interne.pourLaPublication.icons = { x: { policy: 'modifiable', runtimeProp: 'icon-left-size' } };
  assert.deepEqual(cles(d), []);
});

test('une pièce sans bloc de règles laisse la question à l’hôte', () => {
  const d = hoteEtPiece();
  d.piece.interne.rules.sectionFound = false;
  assert.deepEqual(cles(d), ['hote:icon-left-size']);
});

test('sans bloc, homonyme ou analyse incomplète aucune question, et les règles inactives la filtrent', () => {
  for (const changer of [(d: any) => { d.interne.rules.sectionFound = false; }, (d: any) => { d.interne.rules.homonymes = ['autre']; }, (d: any) => { d.interne.couverture.etat = 'partielle'; }, (d: any) => { d.releve.lecture.layersNonLus = 1; }]) {
    const d = donnees(); changer(d); assert.deepEqual(questions(d), []);
  }
  const api: any = { root: { getSharedPluginData: () => '' } };
  assert.deepEqual(constatsDeLaStructureLibre(questions(), api), []);
});

test('la carte attend une réponse et la réponse fixe retient la clé publiée pour Appliquer', () => {
  const d = donnees(); const [c] = questions(d);
  const carte = carteDeQuestion(c, contexte)!;
  const groupe = regrouperLesCartes([carte], {})[0];
  const commune = carteDeQuestionCommune(groupe, contexte, { selectionnes: [], inactif: false, plusTard: false });
  assert.equal(commune.encart?.forme, 'choix');
  // Cocher répond : la carte n’a de bouton de réponse que pour la réponse qui garde le contrat.
  assert.equal(commune.actions?.some((a) => a.id === 'lier' || a.id === 'garder'), false);
  const gardee = carteDeQuestionCommune(groupe, contexte, { selectionnes: [], inactif: false, plusTard: false, choisie: 'modifiable' });
  assert.deepEqual(gardee.actions?.filter((a) => a.principale === true).map(({ id, libelle }) => [id, libelle]), [['garder', 'Garder tel quel']]);
  regles.retenirLesModeles(null, [c]);
  const correction = regles.correctionDeProprieteFixe(c, d.releve)!;
  assert.equal(correction.sorte, 'regles'); assert.equal(correction.apres.nom, 'ajouter');
  assert.deepEqual(regles.modelesDeLAnalyse().get(correction.id)?.sections, [{ tag: 'fixed', elements: [{ genre: 'regle', tag: 'fixed', cible: 'icon-left-size' }] }]);
  const [carteDeCorrection] = cartesDeCorrections([{ ...c, correction }], { ...contexte, constats: [c] });
  assert.equal(carteDeCorrection.phrase.join(''), 'La propriété ne sera plus modifiable');
  assert.equal(carteDeCorrection.lignes[0].avant, 'aucune réponse');
  assert.equal(carteDeCorrection.lignes[0].apres, 'taille fixe');
});

test('la réponse modifiable se range parmi les gardés et ne revient pas à l’analyse suivante, en structure UCM comme en structure libre', () => {
  const [c] = questions();
  assert.equal(reponseQuiGarde(c, 'modifiable'), true);
  assert.equal(reponseQuiGarde(c, 'fixe'), false);
  for (const enUcm of [true, false]) {
    const a = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(enUcm) });
    const resultat = ignorerUnConstat(a.api as never, c, 'garde');
    assert.equal(resultat.ecrit, true, String(enUcm));
    assert.deepEqual(separerLesIgnores(questions(), resultat.cles), { visibles: [], ignores: [c.id] });
  }
});

test('l’analyse complète pose la question, C43 seul prépare le bloc absent, et un moteur refusé ne pose rien', async () => {
  const doc = dessinExpose('axes-propres');
  const analyse = await analyserDocument(doc);
  assert.equal(analyse.constats.filter((c) => c.code === 'C105').length, 1, JSON.stringify({ statut: analyse.statut, lecture: analyse.lecture, layers: analyse.releve?.variants.map((v: any) => v.layers.filter((l: any) => l.type === 'INSTANCE').map((l: any) => [l.id, l.nom])), codes: analyse.constats.map((c) => [c.code,c.faits]) }));
  const inaccessible = await analyserDocument(dessinExpose('deux-tailles'));
  assert.equal(inaccessible.statut, 'complete');
  assert.equal(inaccessible.constats.some((c) => c.code === 'C105'), false);
  const sansRegles = await analyserDocument(doc, { declaration: '', reglesDUsage: false });
  assert.equal(sansRegles.constats.some((c) => c.code === 'C105'), false);
  const refus = await analyserDocument(doc, { lecteurs: { moteur: async () => { throw new Error('moteur refusé'); } } });
  assert.equal(refus.constats.some((c) => c.code === 'C105'), false);
  const partielle = await analyserDocument(doc, { lecteurs: { niveau: async () => { throw new Error('lecture refusée'); } } });
  assert.equal(partielle.statut, 'partielle');
  assert.equal(partielle.constats.some((c) => c.code === 'C105'), false);
  const bloc = doc.noeuds.find((n) => n.type === 'INSTANCE' && n.name === '.componentRules' && n.children.some((id) => calqueDe(doc, id).props.characters === 'Lanternon'))!;
  const page = calqueDe(doc, bloc.parent!); page.children = page.children.filter((id) => id !== bloc.id);
  const sansBloc = await analyserDocument(doc);
  assert.equal(sansBloc.constats.some((c) => c.code === 'C43'), true);
  assert.equal(sansBloc.constats.some((c) => c.code === 'C105'), false);
});

for (const tag of ['prop', 'default']) test(`deux réponses fixes s’écrivent ensemble malgré une règle ${tag} de même nom`, async (t) => {
  const a = atelierDeVarianteFixe(); const d = donnees();
  d.interne.props.ornement = { type: 'enum', values: ['a', 'b'], source: { slotPath: ['signe'], prop: 'autre' } };
  d.interne.pourLaPublication.proprietesExposees.push(...d.interne.pourLaPublication.proprietesExposees.map((o: any) => ({ ...o, cle: 'ornement' })));
  const constats = questions(d); regles.retenirLesModeles(null, constats);
  const corrections = constats.map((c) => regles.correctionDeProprieteFixe(c, d.releve)!);
  const initiale = a.poser(tag, 'icon-left-size');
  const precedent = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = precedent; });
  const resultat = await ecrireLesRegles(corrections, () => {}, regles.modelesDeLAnalyse(), {
    architectureUcm: () => true,
    composant: async () => ({ id: 'hote', name: 'Astre' } as any), releve: async () => ({ conteneurDuComposant: true } as any), conteneur: async () => a.conteneur,
    presentes: async () => new Set(regles.ciblesPresentes({ propDescriptions: {}, booleanDescriptions: {}, ciblesNonRedigees: ['icon-left-size'], fixedProps: [] })),
    resoudre: async () => ({ sources: a.sources, refus: null }), ajouter: ajouterLesRegles, creer: creerLesRegles,
  });
  assert.deepEqual(resultat.sautees, []); assert.equal(resultat.ecrites.length, 2);
  assert.equal(a.copies(), 1);
  const props = a.conteneur.findAll((n: any) => n.name === 'prop').map((n: any) => n.characters);
  assert.deepEqual(props, ['icon-left-size', 'icon-left-size', 'ornement']);
  assert.equal(a.conteneur.findAll((n: any) => n.name === 'content')[0].characters, initiale.findOne((n: any) => n.name === 'content').characters);
});

test('un catalogue distant saute la réponse fixe avec sa raison sans périmer l’analyse', async (t) => {
  const a = atelierDeVarianteFixe(); const d = donnees(); a.catalogue.remote = true;
  const [c] = questions(d); regles.retenirLesModeles(null, [c]);
  const correction = regles.correctionDeProprieteFixe(c, d.releve)!;
  const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  const resultat = await ecrireLesRegles([correction], () => {}, regles.modelesDeLAnalyse(), {
    architectureUcm: () => true, composant: async () => ({ id: 'hote', name: 'Astre' } as any), releve: async () => ({ conteneurDuComposant: true } as any), conteneur: async () => a.conteneur,
    presentes: async () => new Set(), resoudre: async () => ({ sources: a.sources, refus: null }), ajouter: ajouterLesRegles, creer: creerLesRegles,
  });
  assert.deepEqual(resultat.sautees, [{ id: correction.id, motif: 'erreur', cause: 'la library des règles n’a pas de variante @fixed' }]);
  assert.equal(resultat.peutAvoirEcrit, undefined);
  assert.equal(a.copies(), 0);
  assert.equal(a.conteneur.children[1].children.length, 0);
});

test('une règle fixed apparue depuis l’analyse saute la correction sans créer de variante', async () => {
  const d = donnees(); const [c] = questions(d); regles.retenirLesModeles(null, [c]);
  const correction = regles.correctionDeProprieteFixe(c, d.releve)!;
  const resultat = await ecrireLesRegles([correction], () => {}, regles.modelesDeLAnalyse(), {
    composant: async () => ({ id: 'hote', name: 'Astre' } as any), releve: async () => ({ conteneurDuComposant: true } as any), conteneur: async () => ({} as any),
    presentes: async () => new Set(regles.ciblesPresentes({ propDescriptions: {}, booleanDescriptions: {}, ciblesNonRedigees: [], fixedProps: ['iconLeftSize'] })),
    resoudre: async () => { throw new Error('résolution inattendue'); }, ajouter: ajouterLesRegles, creer: creerLesRegles,
  });
  assert.deepEqual(resultat.ecrites, []); assert.deepEqual(resultat.sautees, [{ id: correction.id, motif: 'objet-change' }]);
});

/** Le dessin de lecture reçoit les opérations mutables de l'atelier des règles. */
function dessinMutable(a: ReturnType<typeof atelierDeVarianteFixe>, doc = dessinExpose('axes-propres')) {
  const d = doubleDuDocument(doc); const nodes = new Map<string, any>();
  const fabriquer = (id: string): any => {
    if (nodes.has(id)) return nodes.get(id);
    const original = d.calque(id); const source = calqueDe(doc, id);
    const extra: any = {};
    for (const cle of Object.keys(original)) {
      if (cle === 'children' || cle === 'parent') continue;
      try { extra[cle] = original[cle]; } catch { /* Une définition propre à un jeu ne se lit pas sur son variant. */ }
    }
    const n = a.node(source.type, source.name, source.children.map(fabriquer), extra); nodes.set(id, n);
    n.findAllWithCriteria = ({ types }: any) => n.findAll((l: any) => types.includes(l.type));
    n.findChildren = (predicat: any) => n.children.filter(predicat);
    return n;
  };
  fabriquer(doc.noeuds.find((n) => n.type === 'DOCUMENT')!.id);
  for (const source of doc.noeuds) {
    const n = nodes.get(source.id); if (!n) continue;
    if (source.main) n.getMainComponentAsync = async () => nodes.get(source.main!);
    if (source.props.defaultVariant) n.defaultVariant = nodes.get(source.props.defaultVariant.ref);
    if (source.props.exposedInstances) n.exposedInstances = source.props.exposedInstances.map((r: any) => nodes.get(r.ref));
  }
  const page = nodes.get(doc.page); const hote = nodes.get('jeu');
  for (const bloc of page.children.filter((n: any) => n.type === 'INSTANCE' && n.name === '.componentRules')) {
    if (bloc.findOne((n: any) => n.name === 'component-name' && n.characters === hote.name)) bloc.remove();
  }
  a.conteneur.children[0].characters = hote.name; page.appendChild(a.conteneur);
  page.appendChild(a.maitre); page.appendChild(a.catalogue);
  page.selection = [hote];
  const api = { ...d.figma, loadFontAsync: async () => {}, root: nodes.get(doc.noeuds.find((n) => n.type === 'DOCUMENT')!.id), currentPage: page,
    getNodeByIdAsync: async (id: string) => [...nodes.values()].find((n) => n.id === id) ?? await a.api.getNodeByIdAsync(id) };
  return { api, hote, nodes };
}

function dessinIconeExposee() {
  const doc = dessinerLaboratoire('icone-hote');
  exposerLeSigne(doc, [['icone-v', 'v'], ['icone-v-bis', 'v-bis']]);
  for (const n of doc.noeuds) {
    for (const champ of ['componentPropertyDefinitions', 'componentProperties', 'variantProperties']) {
      const p = n.props[champ]; if (p && 'Taille' in p) { p.Size = p.Taille; delete p.Taille; }
    }
    n.name = n.name.replace(/^Taille=/, 'Size=');
  }
  return doc;
}

for (const nature of ['taille', 'icone'] as const) test(`@icons migre fixed ${nature} après remplissage et conserve le contrat publié`, async (t) => {
  const a = atelierDesIcones(); const doc = dessinIconeExposee();
  const d = dessinMutable(a, doc);
  const avant = (globalThis as any).figma; (globalThis as any).figma = d.api;
  t.after(() => { (globalThis as any).figma = avant; oublierLIndexDuDocument(); });
  const analyser = async () => {
    oublierLIndexDuDocument();
    const r = await analyserLeComposant(() => {}, { composant: d.hote, page: d.api.currentPage });
    assert.equal(r.etat, 'complete'); return r as any;
  };
  await ajouterLesRegles(a.conteneur, { nom: d.hote.name, sections: [{ tag: 'icons', elements: [{ genre: 'regle', tag: 'icons', icone: 'icone-gauche', ...(nature === 'icone' ? { choixIcone: { nature: 'icone' as const, reponse: 'strict' as const } } : {}) }] }] }, a.sources, () => {});
  const initial = await analyser();
  // La cible vient du moteur, avant que la règle fixe la retire de sa surface.
  const cible = nature === 'taille' ? Object.keys(initial.interne.props).find((cle) => initial.interne.props[cle].source?.prop === 'size') : 'glyphe'; assert.ok(cible, JSON.stringify({props: initial.interne.props, warnings: initial.interne.warnings}));
  await ajouterLesRegles(a.conteneur, { nom: d.hote.name, sections: [{ tag: 'fixed', elements: [{ genre: 'regle', tag: 'fixed', cible }] }] }, a.sources, () => {});
  const fixe = await analyser();
  const releve = donnees().releve;
  releve.jeu.id = d.hote.id;
  const editions = await regles.lireLesEditionsDesIcones(fixe.interne);
  const migrations = regles.constatsDesProprietesExposees(fixe.interne, releve, editions).filter((c: any) => c.code === 'C106');
  assert.equal(migrations.length, 1);
  const correction = migrations[0].correction!;
  const [carte] = cartesDeCorrections(migrations, { ...contexte, constats: migrations });
  const prete = carteDeCorrection(carte, { ...contexte, constats: migrations }, { cochees: new Set(), selectionnes: [], inactif: false });
  assert.equal((prete.carte.encart as any).lignes[0].cochee, false);
  const regle = a.conteneur.findOne((n: any) => n.id === correction.avant);
  const strict = regle.findOne((n: any) => n.name === (nature === 'taille' ? 'size-strict' : 'strict'));
  Object.defineProperty(strict, 'visible', { configurable: true, get: () => true, set: () => { throw new Error('Écriture inventée refusée'); } });
  const refuse = await ecrireLesRegles([correction]);
  assert.equal(refuse.ecrites.length, 0);
  assert.equal(refuse.peutAvoirEcrit, true);
  assert.deepEqual((await analyser()).interne.rules.fixedProps, [cible]);
  Object.defineProperty(strict, 'visible', { configurable: true, writable: true, value: true });
  regle.findOne((n: any) => n.name === (nature === 'taille' ? 'size-modifiable' : 'modifiable')).visible = nature === 'taille';
  const resultat = await ecrireLesRegles([correction]);
  assert.deepEqual(resultat.sautees, []);
  const suivant = await analyser();
  const apres = JSON.parse(suivant.export.content); const precedent = JSON.parse(fixe.export.content);
  delete apres.meta.exportedAt; delete precedent.meta.exportedAt;
  assert.deepEqual(apres, precedent);
  assert.deepEqual(suivant.interne.rules.fixedProps, []);
  assert.equal((nature === 'taille' ? suivant.interne.rules.iconSizeRules : suivant.interne.rules.iconRules)[0]?.policy, 'strict');
});

test('réponse fixe puis Appliquer sur le même double retire la prop du contrat et la question suivante', async (t) => {
  const a = atelierDeVarianteFixe(); const d = dessinMutable(a);
  const avant = (globalThis as any).figma; (globalThis as any).figma = d.api;
  t.after(() => { (globalThis as any).figma = avant; oublierLIndexDuDocument(); });
  const analyser = async () => { oublierLIndexDuDocument(); const r = await analyserLeComposant(async () => {}, { composant: d.hote, page: d.api.currentPage }); assert.equal(r.etat, 'complete'); return r as any; };
  const messages: any[] = []; let releve: any;
  const ctx: any = { figma: d.api, envoyer: (m: any) => messages.push(m), surveillerLeDocument: () => [] };
  reinitialiserLAnalyse(); oublierLIndexDuDocument();
  const analyseDuDouble = traiterAvec({ ...LECTEURS_DE_FIGMA, releve: async (...args) => { const r = await LECTEURS_DE_FIGMA.releve(...args); if (r.statut === 'lu') releve = r.releve; return r; } });
  await analyseDuDouble({ type: 'analyser', demande: 1 }, ctx);
  const analyse = messages.find((m) => m.type === 'analyse');
  const c = analyse?.constats.find((c: any) => c.code === 'C105');
  assert.ok(c, JSON.stringify(analyse?.constats));
  await repondre({ type: 'repondre', analyse: analyse.analyse, question: c.question.id, reponse: 'fixe' }, ctx);
  const correction = messages.find((m) => m.type === 'question-repondue')?.correction;
  assert.ok(correction);
  const resultat = await ecrireLesRegles([correction]);
  assert.deepEqual(resultat.sautees, []); assert.deepEqual(resultat.ecrites, [correction.id]);
  const reglesRelues = await (await import('../../plugin-socle/src/composant/contract/extractRules')).extractRules(d.hote, d.api.currentPage);
  assert.ok(reglesRelues.fixedProps.length > 0, JSON.stringify({ bloc: a.conteneur.children[0].characters, section: a.conteneur.children[1].children.map((n: any) => n.findAll((l: any) => l.type === 'TEXT').map((l: any) => [l.name, l.characters])), warnings: reglesRelues.warnings, releve: reglesRelues.releve.conteneurDuComposant }));
  const suivant = await analyser(); const contrat = JSON.parse(suivant.export.content);
  assert.equal(contrat.props?.[c.faits.propriete], undefined, JSON.stringify({ cible: c.faits.propriete, fixed: suivant.interne.rules.fixedProps, warnings: suivant.interne.warnings }));
  assert.equal(regles.constatsDesProprietesExposees(suivant.interne, releve).some((q) => q.faits.propriete === c.faits.propriete), false);
  assert.equal(suivant.interne.warnings.some((m: string) => /contradi/.test(m)), false);
  assert.equal(a.copies(), 1);
  reinitialiserLAnalyse(); messages.length = 0;
  await analyseDuDouble({ type: 'analyser', demande: 2 }, ctx);
  const nouvelleAnalyse = messages.find((m) => m.type === 'analyse');
  assert.ok(nouvelleAnalyse);
  assert.equal(nouvelleAnalyse.constats.some((q: any) => q.code === 'C105' && q.faits.propriete === c.faits.propriete), false);
});


test('@icons répondre seulement sur la taille crée une règle dont la taille fixe se publie', async (t) => {
  const a = atelierDesIcones(); const d = dessinMutable(a, dessinIconeExposee());
  const avant = (globalThis as any).figma; (globalThis as any).figma = d.api;
  t.after(() => { (globalThis as any).figma = avant; oublierLIndexDuDocument(); });
  const donne = donnees(); donne.releve.jeu.id = d.hote.id;
  const [question] = questions(donne);
  question.faits = { ...question.faits, proprietaireId: d.hote.id, editionIcone: 1, regleIcone: '', avantTaille: '', calque: 'icone-gauche' };
  const correction = regles.correctionDeProprieteFixe(question, donne.releve, 'fixe')!;
  const ecrit = await ecrireLesRegles([correction]); assert.deepEqual(ecrit.sautees, []);
  oublierLIndexDuDocument();
  const r = await analyserLeComposant(() => {}, { composant: d.hote, page: d.api.currentPage }) as any;
  assert.equal(Object.values(r.interne.props).some((p: any) => p.source?.prop === 'size'), false);
  assert.deepEqual(r.interne.rules.iconSizeRules, [{ iconName: 'icone-gauche', policy: 'strict' }]);
  assert.ok(r.interne.warnings.some((m: string) => /tous les deux visibles/.test(m)));
});
