import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';
// @ts-expect-error Les fabriques du kit sont un module JavaScript sans déclaration.
import { MUTATIONS } from '../../kit/tests/banc/mutations.mjs';
// @ts-expect-error Les fabriques du kit sont un module JavaScript sans déclaration.
import { perte, perteRegroupee } from '../../kit/tests/banc/contrats-15.mjs';
import { calqueDe, poserUnCalque, idDeCopie, instancier } from '../../plugin-socle/tests/generateur/capacites';
import { alias, ref } from '../../plugin-socle/tests/generateur/modele';
import { constatsNonCouverts } from './aides/constatsDuDessin';
import { dessinDeBase, temoinDeMutation, temoinDeSourceSuccessive } from './aides/temoinsDesMutations';
import { ecartsDeLaSortie } from './aides/banc';

const valider15 = new Ajv({ allErrors: true, strict: false }).compile<any>(JSON.parse(readFileSync(join(__dirname, '../../kit/schema/ucm-contract-15.0.schema.json'), 'utf8')));
const mutations = MUTATIONS.filter((m: any) => m.autorite === 'dessin');
test('les dix mutations de dessin gardent leurs identifiants et les deux verdicts admis', () => {
  assert.equal(mutations.length, 10);
  assert.deepEqual(mutations.filter((m: any) => m.verdict.admis).map((m: any) => m.id), ['nodeId-hors-instance-indecidable', 'collision-prop-exposee-hote-indecidable']);
});
for (const mutation of mutations) {
  test(`${mutation.id}, le témoin conforme passe et le mutant laisse un constat`, () => {
    const { doc, contrat } = temoinDeMutation(mutation.id);
    assert.ok(valider15(contrat), JSON.stringify(valider15.errors));
    assert.deepEqual(constatsNonCouverts(doc, contrat), [], 'témoin conforme');
    mutation.muter(contrat);
    const fautif = mutation.id === 'collision-prop-exposee-hote-indecidable' ? dessinDeBase(true) : doc;
    const objet = mutation.id.includes('mode-') ? 'explicitVariableModes' : mutation.id.startsWith('slot-') ? 'SLOT' : mutation.id.startsWith('echange-') ? 'INSTANCE_SWAP' : mutation.id.startsWith('perte-regroupee') ? 'strokeWeight' : mutation.id.startsWith('nodeId') ? 'nodeId' : mutation.id.startsWith('collision-') ? 'collision-prop-propre' : 'prop-exposee';
    assert.ok(constatsNonCouverts(fautif, contrat).some((c) => c.objet === objet), `mutation détectée sur ${objet}`);
  });
}
test('un mode inerte à la pose devient efficace dans une variante atteignable', () => {
  const { doc, contrat } = temoinDeMutation('mode-inerte-perte-ajoutee');
  calqueDe(doc, 'cadre-1').props.fills[0].boundVariables.color = alias('theme-fond');
  assert.ok(constatsNonCouverts(doc, contrat).some((c) => c.objet === 'explicitVariableModes'));
  contrat.meta.diagnostics = [perte('variants[1].pieces[0]', 'explicitVariableModes force un mode.')];
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
});
for (const [id, objet] of [['slot-rempli-perte-retiree', 'SLOT'], ['mode-force-perte-retiree', 'explicitVariableModes'], ['echange-perte-retiree', 'INSTANCE_SWAP'], ['perte-regroupee-retiree', 'strokeWeight']]) {
  test(`${id}, une perte au mauvais objet ou chemin ne couvre pas le constat`, () => {
    for (const champ of ['message', 'contractPath']) {
      const { doc, contrat } = temoinDeMutation(id);
      contrat.meta.diagnostics[0][champ] = champ === 'message' ? 'width absent.' : 'variants[99].pieces[0]';
      delete contrat.meta.diagnostics[0].figma;
      assert.ok(constatsNonCouverts(doc, contrat).some((c) => c.objet.includes(objet)));
    }
  });
}
test('les pertes individuelles couvrent les trois variantes du maître', () => {
  const { doc, contrat } = temoinDeMutation('perte-regroupee-retiree');
  contrat.meta.diagnostics = [0, 1, 2].map((i) => perte(`pieces.Cellule.variants[${i}]`, 'strokeWeight manque à l’adresse ["cadre"].'));
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
  contrat.meta.diagnostics.pop();
  assert.ok(constatsNonCouverts(doc, contrat).some((c) => c.chemin === 'pieces.Cellule.variants[2]'));
});
test('une occurrence qui garde le contour du maître ne reçoit aucune fausse perte', () => {
  const { doc, contrat } = temoinDeMutation('perte-regroupee-retiree');
  contrat.meta.diagnostics.push(perte('variants[0].pieces[0]', 'strokeWeight manque à l’adresse ["cadre"].'));
  assert.ok(constatsNonCouverts(doc, contrat).some((c) => c.chemin === 'variants[0].pieces[0]'));
});
test('la 14.0 ne réclame aucun constat de pièce', () => {
  const { doc, contrat } = temoinDeMutation('values-manquante');
  contrat.meta.contractVersion = '14.0'; delete contrat.props;
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
});
test('le parcours commun de la sortie exportée garde le constat et son chemin', () => {
  const { doc, contrat } = temoinDeMutation('values-manquante');
  delete contrat.props;
  const ecarts = ecartsDeLaSortie(doc, contrat);
  assert.ok(ecarts.some((e) => e.variant === 'props.visible' && e.identite.startsWith('prop-exposee ')));
});
test('une propriété propre conserve sa clé et la source exposée reçoit le préfixe', () => {
  const doc = dessinDeBase(true);
  const { contrat } = temoinDeMutation('values-manquante');
  contrat.props.voletVisible = contrat.props.visible;
  contrat.props.visible = { type: 'boolean', default: true };
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
});
test('une source au mauvais slot ne représente pas la seconde instance exposée', () => {
  const { doc, contrat } = temoinDeMutation('cles-prefixees-retirees');
  contrat.props.piece2Voir.source.slotPath = ['piece'];
  assert.ok(constatsNonCouverts(doc, contrat).some((c) => c.chemin === 'props.piece2Voir'));
});
test('les props TEXT, VARIANT et INSTANCE_SWAP exposées reçoivent toutes leur source', () => {
  const { doc, contrat } = temoinDeMutation('cles-prefixees-retirees');
  Object.assign(calqueDe(doc, 'cellule').props.componentPropertyDefinitions, {
    'Libelle#2:0': { type: 'TEXT', defaultValue: 'Texte' },
    Format: { type: 'VARIANT', defaultValue: 'Court', variantOptions: ['Court', 'Long'] },
    'Choix#2:1': { type: 'INSTANCE_SWAP', defaultValue: '' },
  });
  Object.assign(contrat.pieces.Cellule.props, { libelle: { type: 'string' }, format: { type: 'enum', values: ['court', 'long'] }, choix: { type: 'instance-swap' } });
  for (const [cle, prefixe, slot] of [['libelle', 'Libelle', 'string'], ['format', 'Format', 'enum'], ['choix', 'Choix', 'instance-swap']]) {
    contrat.props[cle] = { type: slot, source: { slotPath: ['piece'], prop: cle } };
    contrat.props[`piece2${prefixe}`] = { type: slot, source: { slotPath: ['piece-2'], prop: cle } };
  }
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
  for (const cle of ['libelle', 'format', 'choix']) {
    const mutant = structuredClone(contrat); delete mutant.props[cle];
    assert.ok(constatsNonCouverts(doc, mutant).some((c) => c.chemin === `props.${cle}`));
  }
});
test('le mode forcé sur un cadre vise seulement son sous-arbre dans une variante atteignable', () => {
  for (const dansLeCadre of [true, false]) {
    const { doc, contrat } = temoinDeMutation('mode-inerte-perte-ajoutee');
    delete calqueDe(doc, 'pose-bis').props.explicitVariableModes.t;
    calqueDe(doc, idDeCopie('pose-bis', 'cadre-0')).props.explicitVariableModes.t = 't:Dark';
    const parent = dansLeCadre ? 'cadre-1' : 'cellule-1';
    poserUnCalque(doc, parent, { id: 'liaison-hover', type: 'RECTANGLE', name: 'Liaison', props: { boundVariables: { opacity: alias('theme-fond') } } });
    const constats = constatsNonCouverts(doc, contrat).filter((c) => c.objet === 'explicitVariableModes');
    assert.equal(constats.length, dansLeCadre ? 1 : 0);
    if (dansLeCadre) {
      contrat.meta.diagnostics = [perte('variants[1].pieces[0]', 'explicitVariableModes force le cadre.')];
      assert.deepEqual(constatsNonCouverts(doc, contrat), []);
    }
  }
});
test('une perte de contour changé ne produit aucune fausse perte sur son frère inchangé', () => {
  const { doc, contrat } = temoinDeMutation('perte-regroupee-retiree');
  for (const rang of [0, 1, 2]) poserUnCalque(doc, `cellule-${rang}`, { id: `autre-${rang}`, type: 'RECTANGLE', name: 'Autre', props: { ...structuredClone(calqueDe(doc, `contour-${rang}`).props) } });
  for (const instance of ['pose', 'pose-bis']) poserUnCalque(doc, instance, { id: idDeCopie(instance, 'autre-0'), type: 'RECTANGLE', name: 'Autre', props: { ...structuredClone(calqueDe(doc, 'autre-0').props), strokeWeight: instance === 'pose' ? 5 : 3 } });
  contrat.viewStructures.p.children.push({ slot: 'autre', figmaLayer: 'Autre' });
  contrat.meta.diagnostics.push(perteRegroupee('pieces.Cellule.variants', ['autre'], 'strokeWeight', 'La largeur manque.', 3));
  contrat.meta.diagnostics.push(perte('variants[0].pieces[0]', 'strokeWeight manque à l’adresse ["autre"].'));
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
});
test('le dessin conserve la prop exposée quand le contrat omet l’hôte et l’intermédiaire', () => {
  const { doc, contrat } = temoinDeSourceSuccessive();
  assert.ok(valider15(contrat), JSON.stringify(valider15.errors));
  assert.deepEqual(constatsNonCouverts(doc, contrat), []);
  delete contrat.props.format; delete contrat.pieces.Pastille.props.format;
  const constats = constatsNonCouverts(doc, contrat);
  assert.ok(constats.some((c) => c.chemin === 'props.format'));
  assert.ok(constats.some((c) => c.chemin === 'pieces.Pastille.props.format'));
});
test('un frère masqué sans prop sort des candidats, un frère piloté par BOOLEAN reste publié', () => {
  for (const pilote of [false, true]) {
    const { doc, contrat } = temoinDeMutation('values-manquante');
    const premier = calqueDe(doc, '1:2');
    premier.props.visible = false;
    instancier(doc, { id: '1:3', parent: '1:1', maitre: '2:1', name: 'volet' });
    if (pilote) {
      premier.props.componentPropertyReferences = { visible: 'Afficher#1:0' };
      calqueDe(doc, '1:0').props.componentPropertyDefinitions['Afficher#1:0'] = { type: 'BOOLEAN', defaultValue: false };
      contrat.props.afficher = { type: 'boolean', default: false };
    } else {
      premier.props.isExposedInstance = false;
      calqueDe(doc, '1:3').props.isExposedInstance = true;
      calqueDe(doc, '1:1').props.exposedInstances = [ref('1:3')];
      contrat.variants[0].pieces[0].nodeId = '1:3';
    }
    assert.deepEqual(constatsNonCouverts(doc, contrat), [], pilote ? 'BOOLEAN conserve le premier calque' : 'le calque statique est écarté');
  }
});
