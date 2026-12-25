/**
 * Les props des instances exposées (P22, case 4.2, forme §2.5 et L6) : clés, source interne, projection 14.0 et pertes.
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, instancier, poserUnCalque, poserUnePropriete } from '../../plugin-socle/tests/generateur/capacites';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerEnVerifiant, assemblerLeDocument } from './aides/documentDuBanc';
import { refusDesPieces, resoudreSource } from '@ucm-kit/core/lecteurs';
import { finirLesSurfaces, lireLesExpositions } from 'ucm-plugin-socle/src/composant/contract/propertySurface';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';

const VOIR = 'Voir#1:0';
const ECHEC = /Renommez l’une des deux/;

async function analyser(doc: DocumentGenere) {
  const precedent = (globalThis as { figma?: unknown }).figma;
  (globalThis as { figma?: unknown }).figma = doubleDuDocument(doc).figma;
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant(async () => {}, {});
    assert.equal(resultat.etat, 'complete');
    if (resultat.etat !== 'complete' || !resultat.interne) throw new Error('analyse incomplète');
    return { interne: resultat.interne, contrat: JSON.parse(resultat.export.content) };
  } finally {
    (globalThis as { figma?: unknown }).figma = precedent;
    oublierLIndexDuDocument();
  }
}

/** Expose une seconde pose du même maître dans chaque variant (la fabrique n'en pose qu'une dans `v`). */
function exposerDeuxFoisPartout(dessin: DessinLaboratoire = 'deux-expositions'): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  instancier(doc, { id: 'pose-seconde-bis', parent: 'v-bis', maitre: 'cellule-0', name: '.Cellule', props: { isExposedInstance: true } });
  if (dessin !== 'trois-niveaux') poserUnePropriete(doc, 'pose-seconde-bis', VOIR, false);
  return doc;
}

const diagnostics = (contrat: any) => contrat.meta.diagnostics as { code: string; message: string; contractPath?: string }[];

test('un intermédiaire sans propriété propre expose la propriété terminale', async () => {
  const doc = dessinerLaboratoire('source-deux-niveaux');
  for (const id of ['pose', 'pose-bis']) calqueDe(doc, id).name = '.Pastille';
  const { contrat } = await assemblerEnVerifiant(doc, 'source-deux-niveaux');
  assert.deepEqual(contrat.props.format, { type: 'enum', values: ['court', 'long'], source: { slotPath: ['pastille'], prop: 'format' } });
  assert.deepEqual(contrat.pieces.Pastille.props.format.source, { slotPath: ['perle'], prop: 'format' });
  assert.equal(contrat.pieces.Perle.props.format.source, undefined);
  assert.equal(contrat.pieces.Perle.figmaVariantLabels.axes.format, 'Format');
  assert.deepEqual(contrat.pieces.Perle.figmaVariantLabels.values.format, { court: 'Court', long: 'Long' });
});

test('trois propriétaires exposent le booléen terminal', async () => {
  const { contrat } = await assemblerEnVerifiant(dessinerLaboratoire('trois-niveaux'), 'trois-niveaux');
  for (const [proprietaire, slot] of [[contrat, 'cellule'], [contrat.pieces.Cellule, 'pastille'], [contrat.pieces.Pastille, 'perle']] as const) {
    assert.deepEqual(proprietaire.props.voir.source, { slotPath: [slot], prop: 'voir' });
    assert.equal(proprietaire.props.voir.type, 'boolean');
  }
  assert.equal(contrat.pieces.Perle.props.voir.source, undefined);
  assert.equal(typeof contrat.pieces.Perle.props.voir.description, 'string');
  for (const proprietaire of [contrat, contrat.pieces.Cellule, contrat.pieces.Pastille]) assert.equal(proprietaire.props.voir.description, undefined);
});

test('un axe exposé traverse trois propriétaires', async () => {
  const { contrat } = await assemblerEnVerifiant(dessinerLaboratoire('axe-trois-niveaux'), 'axe-trois-niveaux');
  for (const [proprietaire, slot] of [[contrat, 'cellule'], [contrat.pieces.Cellule, 'pastille'], [contrat.pieces.Pastille, 'perle']] as const) {
    assert.deepEqual(proprietaire.props.format, { type: 'enum', values: ['court', 'long'], source: { slotPath: [slot], prop: 'format' } });
  }
});

test('les deux expositions gardent leurs clés distinctes sur plusieurs niveaux', async () => {
  const doc = exposerDeuxFoisPartout('trois-niveaux');
  instancier(doc, { id: 'pose-seconde', parent: 'v', maitre: 'cellule-0', name: '.Cellule', props: { isExposedInstance: true } });
  const definitions = calqueDe(doc, 'jeu').props.componentPropertyDefinitions;
  definitions['Cellule2 Voir#9:1'] = { type: 'BOOLEAN', defaultValue: false };
  const { contrat } = await assemblerEnVerifiant(doc, 'deux chaînes');
  assert.deepEqual(contrat.props.voir.source, { slotPath: ['cellule'], prop: 'voir' });
  assert.deepEqual(contrat.props.cellule2Voir2.source, { slotPath: ['cellule-2'], prop: 'voir' });
  assert.deepEqual(contrat.pieces.Cellule.props.voir.source, { slotPath: ['pastille'], prop: 'voir' });
  const collisionInterieure = dessinerLaboratoire('trois-niveaux');
  calqueDe(collisionInterieure, 'pastille-0').props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: true };
  for (const id of ['pastille-0', 'milieu', 'Ipose;milieu', 'Ipose-bis;milieu']) {
    poserUnCalque(collisionInterieure, id, { id: id === 'pastille-0' ? 'propre' : idDeCopie(id, 'propre'), type: 'RECTANGLE', name: 'Propre',
      props: { visible: true, componentPropertyReferences: { visible: VOIR } } });
    if (id !== 'pastille-0') (calqueDe(collisionInterieure, id).props.componentProperties ??= {})[VOIR] = { type: 'BOOLEAN', value: true };
  }
  const { contrat: interieur, interne } = await assemblerEnVerifiant(collisionInterieure, 'clé publique intérieure');
  assert.deepEqual(interieur.pieces.Pastille.props.perleVoir.source, { slotPath: ['perle'], prop: 'voir' });
  assert.deepEqual(interieur.pieces.Cellule.props.perleVoir.source, { slotPath: ['pastille'], prop: 'perleVoir' });
  assert.deepEqual(interieur.props.perleVoir.source, { slotPath: ['cellule'], prop: 'perleVoir' });
  assert.equal(interne.pourLaPublication.propertyBindings.find(({ nodeId }) => nodeId === 'Ipose;milieu;bas;perle-fond')?.prop, 'perleVoir');
});

test('la boucle de sources est refusée et la construction arrête un cycle de propriétaires', async () => {
  const { contrat } = await assemblerLeDocument(dessinerLaboratoire('deux-expositions'));
  const boucle = structuredClone(contrat);
  const vue = boucle.variantViews[boucle.pieces.Cellule.variants[0].view];
  boucle.viewStructures[vue.structure].children.push({ slot: 'boucle', piece: 'Cellule' });
  boucle.pieces.Cellule.props.voir.source = { slotPath: ['boucle'], prop: 'voir' };
  assert.equal(resoudreSource(boucle, 'voir').nonResolu, 'cycle-de-sources');
  assert.ok(refusDesPieces(boucle).some((refus: any) => refus.point === 7));
  const variant = { id: 'cycle', type: 'COMPONENT', name: '.Cycle', componentPropertyDefinitions: {}, children: [] } as unknown as ComponentNode;
  const instance = { id: 'retour', type: 'INSTANCE', name: '.Cycle', isExposedInstance: true, parent: variant } as unknown as InstanceNode;
  (variant as any).children = [instance];
  assert.throws(() => lireLesExpositions([variant], new Map([[instance.id, variant]])), /cycle/i);
  const second = { id: 'second', type: 'COMPONENT', name: '.Second', children: [] } as unknown as ComponentNode;
  const aller = { id: 'aller', type: 'INSTANCE', name: '.Second', isExposedInstance: true, parent: variant } as unknown as InstanceNode;
  (variant as any).children = [aller];
  (second as any).children = [instance];
  const maitres = new Map([[aller.id, second], [instance.id, variant]]);
  const calculer = async () => { throw new Error('calcul avant le refus du cycle'); };
  await assert.rejects(finirLesSurfaces(new Map([
    [variant.id, { variants: [variant], maitres, calculer }],
    [second.id, { variants: [second], maitres, calculer }],
  ]), new Map()), /cycle-de-sources/);
});

test('les lois de forme acceptent les chaînes publiées', async () => {
  for (const dessin of ['source-deux-niveaux', 'trois-niveaux', 'axe-trois-niveaux'] as const) {
    const { contrat } = await assemblerEnVerifiant(dessinerLaboratoire(dessin), dessin);
    assert.ok(contrat.props[dessin === 'trois-niveaux' ? 'voir' : 'format']);
  }
});

test('A11 : un hôte à axe size garde size, et l’axe exposé prend le préfixe de son slot', async () => {
  const { interne, contrat } = await analyser(dessinerLaboratoire('collision-axe'));
  assert.deepEqual(Object.keys(contrat.props).sort(), ['celluleSize', 'configuration', 'size']);
  assert.deepEqual(interne.props.size.source, undefined, 'la prop propre garde sa clé et n’a pas de source');
  assert.deepEqual(interne.props.celluleSize, {
    type: 'enum', values: ['small', 'large'], source: { slotPath: ['cellule'], prop: 'size' },
  });
  assert.equal(diagnostics(contrat).some((d) => ECHEC.test(d.message)), false, 'aucun « renommez » pour un axe exposé');
});

test('deux instances exposées du même set gardent chacune leur booléen', async () => {
  const { interne, contrat } = await analyser(exposerDeuxFoisPartout());
  assert.deepEqual(Object.keys(contrat.props).sort(), ['cellule2Voir', 'configuration', 'voir']);
  assert.deepEqual(interne.props.voir.source, { slotPath: ['cellule'], prop: 'voir' });
  assert.deepEqual(interne.props.cellule2Voir.source, { slotPath: ['cellule-2'], prop: 'voir' }, 'source.prop garde la clé publique du propriétaire');
  assert.equal(diagnostics(contrat).some((d) => ECHEC.test(d.message) || /n’est pas exposée/.test(d.message)), false);
});

test('le contrat publié porte la source des props exposées, sous la version 15.0 et les mêmes clés', async () => {
  const { contrat } = await analyser(exposerDeuxFoisPartout());
  assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION);
  assert.deepEqual(Object.keys(contrat.props).sort(), ['cellule2Voir', 'configuration', 'voir']);
  for (const [cle, prop] of Object.entries(contrat.props) as Array<[string, object]>) assert.equal('source' in prop, cle !== 'configuration', cle);
});

test('l’ordre de l’arbre publié désigne l’instance qui garde la clé, même si les données sont rangées autrement', async () => {
  const doc = exposerDeuxFoisPartout();
  doc.noeuds.reverse();
  const { interne } = await analyser(doc);
  assert.deepEqual(interne.props.voir.source?.slotPath, ['cellule']);
  assert.deepEqual(interne.props.cellule2Voir.source?.slotPath, ['cellule-2']);
});

test('une clé préfixée déjà prise reçoit le plus petit suffixe libre à partir de 2', async () => {
  const doc = exposerDeuxFoisPartout();
  const definitions = calqueDe(doc, 'jeu').props.componentPropertyDefinitions;
  for (const nom of ['Cellule2 Voir#9:1', 'Cellule2 Voir2#9:2', 'Cellule2 Voir4#9:3']) definitions[nom] = { type: 'BOOLEAN', defaultValue: false };
  const { contrat, interne } = await analyser(doc);
  assert.ok(contrat.props.cellule2Voir3, 'cellule2Voir et cellule2Voir2 sont pris par l’hôte : le suffixe 3 est le plus petit libre');
  assert.deepEqual(interne.props.cellule2Voir3.source, { slotPath: ['cellule-2'], prop: 'voir' });
  assert.equal(contrat.props.cellule2Voir4.default, false, 'la prop propre garde sa clé');
  assert.equal('source' in contrat.props.cellule2Voir4, false);
});

test('une instance exposée dans une partie des variants publie ses props et une perte L6', async () => {
  const doc = dessinerLaboratoire('exposition-partielle');
  const { interne, contrat } = await analyser(doc);
  const manquant = calqueDe(doc, 'v-bis').name;
  assert.deepEqual(contrat.props.format.values, ['court', 'long']);
  assert.deepEqual(interne.props.format.source?.prop, 'format');
  const pertes = diagnostics(contrat).filter((d) => d.contractPath === 'props.format');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].code, 'UCM_PORTABLE_PROJECTION_WARNING');
  assert.match(pertes[0].message, new RegExp(`^L’instance « \\.Cellule » n’est pas exposée dans les variants suivants : « ${manquant} »\\.`));
  assert.match(pertes[0].message, /La propriété « format » ne peut pas piloter cette instance dans ces variants\. Exposez cette instance dans chaque variant, puis réexportez\.$/);
  assert.equal(contrat.meta.coverage.portable, 'partial');
});

test('Q2 : deux poses du même maître qui changent de nom entre variants gardent la source du premier variant et signalent la perte', async () => {
  const doc = exposerDeuxFoisPartout();
  calqueDe(doc, 'pose-bis').name = 'Haut';
  calqueDe(doc, 'pose-seconde-bis').name = 'Bas';
  const { interne, contrat } = await analyser(doc);
  assert.deepEqual(Object.keys(contrat.props).sort(), ['cellule2Voir', 'configuration', 'voir'], 'aucun appariement par ordre : pas de prop en plus');
  assert.deepEqual(interne.props.voir.source?.slotPath, ['cellule']);
  const nom = calqueDe(doc, 'v-bis').name;
  const pertes = diagnostics(contrat).filter((d) => d.contractPath === 'props.voir' || d.contractPath === 'props.cellule2Voir');
  assert.deepEqual(pertes.map((d) => d.contractPath).sort(), ['props.cellule2Voir', 'props.voir']);
  for (const perte of pertes) assert.match(perte.message, new RegExp(`n’a pas la même place dans les variants suivants : « ${nom} »\\.`));
});

test('une même instance garde sa clé quand son nom change et qu’aucune autre pose ne se confond avec elle', async () => {
  const doc = dessinerLaboratoire('deux-expositions');
  calqueDe(doc, 'pose-bis').name = 'Autre nom';
  const { contrat } = await analyser(doc);
  assert.deepEqual(Object.keys(contrat.props).sort(), ['cellule2Voir', 'configuration', 'voir']);
  const pertes = diagnostics(contrat).filter((d) => d.contractPath === 'props.voir');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /n’a pas la même place/);
});

// Un `ComponentNode` de Figma ne porte pas `exposedInstances` (le champ est celui de `InstanceNode`), et la capture d'un vrai
// document ne le rend sur aucun composant : le drapeau `isExposedInstance` de l'instance suffit (case 5.14).
test('un variant sans exposedInstances publie les props de ses instances qui portent isExposedInstance', async () => {
  const doc = dessinerLaboratoire('deux-expositions');
  const double = doubleDuDocument(doc);
  for (const variant of doc.noeuds.filter((n) => n.type === 'COMPONENT')) {
    assert.equal('exposedInstances' in variant.props, false);
    assert.equal('exposedInstances' in double.calque(variant.id), false);
  }
  const { contrat } = await analyser(doc);
  assert.ok(Object.values(contrat.props).some((prop: any) => prop.source));
});

for (const nombre of [1, 2]) {
  test(`une instance absente de ${nombre} variant reçoit le texte complet accordé`, async () => {
    const doc = dessinerLaboratoire('exposition-partielle');
    const modele = calqueDe(doc, 'v-bis');
    modele.children = modele.children.filter((id) => id !== 'pose-bis');
    const noms = [modele.name];
    if (nombre === 2) {
      const axe = Object.keys(modele.props.variantProperties)[0];
      calqueDe(doc, 'jeu').props.componentPropertyDefinitions[axe].variantOptions.push('Troisieme');
      const nom = `${axe}=Troisieme`;
      poserUnCalque(doc, 'jeu', { id: 'v-absent', type: 'COMPONENT', name: nom, props: { ...structuredClone(modele.props), variantProperties: { ...modele.props.variantProperties, [axe]: 'Troisieme' } } });
      noms.push(nom);
    }
    const { interne, contrat } = await analyser(doc);
    const cible = nombre === 1 ? 'ce variant' : 'ces variants';
    const titre = `« .Cellule » n’est que dans 1 variant sur ${nombre + 1} : « ${calqueDe(doc, 'v').name} ».`;
    const elements = undefined;
    const absents = noms.map((nom) => `« ${nom} »`).join(' et ');
    const impact = `Dans ${absents}, la propriété exposée de « .Cellule » (« Format ») n’a donc aucun effet.`;
    const action = `Si c’est un oubli, ajoutez « .Cellule » dans ${cible}, puis réexportez.`;
    const point = [...interne.parties.values()].find((p) => p.titre === titre)!;
    assert.ok(point, 'le titre nomme les variants où l’instance manque');
    assert.deepEqual({ titre: point.titre, elements: point.elements, impact: point.impact, action: point.action }, { titre, elements, impact, action });
    assert.equal(diagnostics(contrat).find((d) => d.contractPath === 'props.format')!.message, `${titre} ${impact} ${action}`);
  });
}

test('une instance absente et une instance sans exposition produisent deux pertes distinctes', async () => {
  const doc = dessinerLaboratoire('exposition-partielle');
  const modele = calqueDe(doc, 'v-bis');
  const axe = Object.keys(modele.props.variantProperties)[0];
  calqueDe(doc, 'jeu').props.componentPropertyDefinitions[axe].variantOptions.push('Troisieme');
  poserUnCalque(doc, 'jeu', { id: 'v-absent', type: 'COMPONENT', name: `${axe}=Troisieme`, props: { ...structuredClone(modele.props), variantProperties: { ...modele.props.variantProperties, [axe]: 'Troisieme' } } });
  const { contrat } = await analyser(doc);
  const pertes = diagnostics(contrat).filter((d) => d.contractPath === 'props.format');
  assert.equal(pertes.length, 2);
  assert.equal(pertes.filter((d) => d.message.includes('n’est pas exposée')).length, 1);
  assert.equal(pertes.filter((d) => d.message.includes('n’est que dans')).length, 1);
});

for (const manquants of [1, 2]) for (const nombre of [1, 2, 3]) test(`une instance absente de ${manquants} variants regroupe ses ${nombre} propriétés`, async () => {
  const { poserLesProprietesExposees } = await import('ucm-plugin-socle/src/composant/contract/propertySurface');
  const { partiesDe, localisationsDe } = await import('ucm-plugin-socle/src/composant/contract/localisation');
  const v = { id: 'v', name: 'Size=Small' } as ComponentNode;
  const autre = { id: 'w', name: 'Size=Large' } as ComponentNode;
  const cles = ['a', 'b', 'c'].slice(0, nombre);
  const instance = { id: 'i', name: '.Cellule' } as InstanceNode;
  const occurrence = { id: 'o', calque: '.Cellule', composant: 'Cellule', modele: { props: Object.fromEntries(cles.map((c) => [c, { type: 'boolean' }])), origines: cles.map((cle) => ({ cle, figmaName: `${cle.toUpperCase()}#1:0` })), taillesDIcones: new Set() }, parVariant: new Map([['v', instance]]), presentes: new Set(['v']), ambigus: new Set(), identites: new Set() };
  const warnings: string[] = [];
  poserLesProprietesExposees({}, { variants: manquants === 1 ? [v, autre] : [v, autre, { id: 'z', name: 'Size=Medium' }], occurrences: [occurrence], parInstance: new Map() } as never, new Map([[v, new Map([['i', ['cellule']]])]]) as never, warnings).signalerLesPertes(new Set());
  assert.equal(warnings.length, 1);
  assert.deepEqual(localisationsDe(warnings).get(warnings[0]), ['i']);
  const cites = cles.map((c) => `« ${c.toUpperCase()} »`);
  const liste = cites.length === 1 ? cites[0] : `${cites.slice(0, -1).join(', ')} et ${cites.at(-1)}`;
  assert.equal([...partiesDe(warnings).values()][0].impact, `Dans ${manquants === 1 ? '« Size=Large »' : '« Size=Large » et « Size=Medium »'}, ${nombre === 1 ? 'la propriété exposée' : 'les propriétés exposées'} de « .Cellule » (${liste}) ${nombre === 1 ? 'n’a' : 'n’ont'} donc aucun effet.`);
});
