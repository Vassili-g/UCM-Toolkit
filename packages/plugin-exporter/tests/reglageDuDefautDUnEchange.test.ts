/** D24 (P57 1.4) : le défaut d'un échange publie le réglage que l'instance par défaut porte dans le variant de référence. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { genererComposantAPieces } from '../../plugin-socle/tests/generateur/pieces';
import { tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';

const REGLAGE = {
  'Decoratif#9:1': { type: 'BOOLEAN', value: true },
  'Libelle#9:2': { type: 'TEXT', value: 'Ajouter' },
} as const;

/** Un hôte dont la prop d'échange `badge` désigne la dépendance posée dans son variant, réglée par `reglage`. */
function hoteALEchange(reglage: Record<string, unknown>, avecDefinitions = true, defautAutre = false): DocumentGenere {
  const doc = composantDuBanc(['texte', 'dependance' as never]);
  const maitre = doc.noeuds.find((n) => n.type === 'COMPONENT' && n.parent === 'bibliotheque')!;
  const instance = doc.noeuds.find((n) => n.type === 'INSTANCE')!;
  if (avecDefinitions) maitre.props.componentPropertyDefinitions = { 'Decoratif#9:1': { type: 'BOOLEAN', defaultValue: false }, 'Libelle#9:2': { type: 'TEXT', defaultValue: 'Texte' } };
  let defaut = maitre.id;
  if (defautAutre) {
    defaut = 'maitre-autre';
    doc.noeuds.push({ ...structuredClone(maitre), id: defaut, name: 'Autre', children: [], props: { ...structuredClone(maitre.props), key: 'cle-autre' } });
    doc.noeuds.find((n) => n.id === 'bibliotheque')!.children.push(defaut);
  }
  doc.noeuds.find((n) => n.id === 'jeu')!.props.componentPropertyDefinitions['Badge#9:0'] = { type: 'INSTANCE_SWAP', defaultValue: defaut, preferredValues: [] };
  instance.props.isExposedInstance = false;
  instance.props.componentPropertyReferences = { mainComponent: 'Badge#9:0' };
  instance.props.componentProperties = structuredClone(reglage);
  return doc;
}

test('D24. le défaut d’un échange publie le réglage de son instance, aux clés du contrat de la dépendance', async () => {
  const { contrat } = await exporterLeDocument(hoteALEchange(REGLAGE));
  assert.equal(contrat.props.badge.default, 'ComposeAction');
  assert.deepEqual(contrat.props.badge.defaultArgs, { decoratif: true, libelle: 'Ajouter' });
});

test('D24. une instance sans propriété publiée ne publie pas de réglage', async () => {
  const { contrat } = await exporterLeDocument(hoteALEchange({}, false));
  assert.equal(contrat.props.badge.default, 'ComposeAction');
  assert.equal('defaultArgs' in contrat.props.badge, false);
});

test('D24. une instance qui n’est pas le composant par défaut ne donne pas son réglage au défaut', async () => {
  const { contrat } = await exporterLeDocument(hoteALEchange(REGLAGE, true, true));
  assert.equal(contrat.props.badge.default, 'Autre');
  assert.equal('defaultArgs' in contrat.props.badge, false);
});

test('D24. un échange d’une pièce suit la même règle', async () => {
  const spec = { ...tirerSpec(1717, 1), anatomie: ['texte', 'piece-interne'], construction: ['direct'], variantes: 1, wrapperTaille: undefined };
  const doc = genererComposantAPieces(1717, spec, { famille: 'exposition' });
  const signe = doc.noeuds.find((n) => n.id === 'signe-a')!;
  signe.props.componentPropertyDefinitions = { 'Fort#9:1': { type: 'BOOLEAN', defaultValue: false } };
  for (const glyphe of doc.noeuds.filter((n) => n.name === 'Glyphe' && n.type === 'INSTANCE' && n.parent?.startsWith('cellule-'))) {
    glyphe.props.componentProperties = { 'Fort#9:1': { type: 'BOOLEAN', value: true } };
  }
  const { contrat } = await exporterLeDocument(doc);
  assert.equal(contrat.pieces.Cellule.props.glyphe.default, 'Signe');
  assert.deepEqual(contrat.pieces.Cellule.props.glyphe.defaultArgs, { fort: true });
});
