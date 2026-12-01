/**
 * Les props des instances exposées (P22, case 4.2, forme §2.5 et L6) : clés, source interne, projection 14.0 et pertes.
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, instancier, poserUnePropriete } from '../../plugin-socle/tests/generateur/capacites';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { ref } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';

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
  (calqueDe(doc, 'v-bis').props.exposedInstances ??= []).push(ref('pose-seconde-bis'));
  poserUnePropriete(doc, 'pose-seconde-bis', VOIR, false);
  return doc;
}

const diagnostics = (contrat: any) => contrat.meta.diagnostics as { code: string; message: string; contractPath?: string }[];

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
  assert.equal(contrat.meta.contractVersion, '15.0');
  assert.deepEqual(Object.keys(contrat.props).sort(), ['cellule2Voir', 'configuration', 'voir']);
  for (const [cle, prop] of Object.entries(contrat.props) as Array<[string, object]>) assert.equal('source' in prop, cle !== 'configuration', cle);
});

test('l’ordre de l’arbre publié, pas celui de exposedInstances, désigne l’instance qui garde la clé', async () => {
  const doc = exposerDeuxFoisPartout();
  calqueDe(doc, 'v').props.exposedInstances.reverse();
  calqueDe(doc, 'v-bis').props.exposedInstances.reverse();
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
  const avecListe = (await analyser(dessinerLaboratoire('deux-expositions'))).contrat.props;
  const sansListe = dessinerLaboratoire('deux-expositions');
  for (const variant of ['v', 'v-bis']) if (sansListe.noeuds.some((n) => n.id === variant)) delete calqueDe(sansListe, variant).props.exposedInstances;
  assert.ok(Object.keys(avecListe).length > 1, 'le laboratoire publie bien des props exposées');
  assert.deepEqual((await analyser(sansListe)).contrat.props, avecListe);
});
