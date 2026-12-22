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
function hoteALEchange(reglage: Record<string, unknown>, avecDefinitions = true, defautAutre = false, variantes: 1 | 2 = 1): DocumentGenere {
  const doc = composantDuBanc(['texte', 'dependance' as never], ['direct'], variantes);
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

/** Une troisième variante, copie de `v-bis`. */
function ajouterUneVariante(doc: DocumentGenere): void {
  const jeu = doc.noeuds.find((n) => n.id === 'jeu')!;
  const copier = (id: string, parent: string): string => {
    const source = doc.noeuds.find((n) => n.id === id)!;
    const copie = { ...structuredClone(source), id: `${id}-ter`, parent, name: source.name.replace('Configuration=B', 'Configuration=C') };
    doc.noeuds.push(copie);
    copie.children = source.children.map((enfant) => copier(enfant, copie.id));
    return copie.id;
  };
  jeu.children.push(copier('v-bis', 'jeu'));
  const axe = Object.entries(jeu.props.componentPropertyDefinitions as Record<string, { variantOptions?: string[] }>).find(([nom]) => nom === 'Configuration')!;
  axe[1].variantOptions!.push('C');
}

/** L'hôte à l'échange, dont le variant de référence n'a plus l'instance ; chaque autre variant porte son réglage. */
function hoteSansInstanceEnReference(reglages: Record<string, unknown>[]): DocumentGenere {
  const doc = hoteALEchange(REGLAGE, true, false, 2);
  ajouterUneVariante(doc);
  const jeu = doc.noeuds.find((n) => n.id === 'jeu')!;
  const instances = doc.noeuds.filter((n) => n.type === 'INSTANCE' && n.name === doc.noeuds.find((m) => m.type === 'INSTANCE')!.name);
  const variantDe = (id: string): string => { let n = doc.noeuds.find((m) => m.id === id)!; while (n.parent !== jeu.id) n = doc.noeuds.find((m) => m.id === n.parent)!; return n.id; };
  const parVariant = new Map(instances.map((n) => [variantDe(n.id), n]));
  const premier = parVariant.get(jeu.children[0])!;
  const parent = doc.noeuds.find((n) => n.id === premier.parent)!;
  parent.children = parent.children.filter((id) => id !== premier.id);
  doc.noeuds = doc.noeuds.filter((n) => n.id !== premier.id && n.parent !== premier.id);
  jeu.children.slice(1).forEach((id, rang) => {
    const instance = parVariant.get(id)!;
    Object.assign(instance.props, { isExposedInstance: false, componentPropertyReferences: { mainComponent: 'Badge#9:0' }, componentProperties: structuredClone(reglages[rang % reglages.length]) });
  });
  return doc;
}

test('D24. sans instance dans le variant de référence, le réglage vient des autres variants', async () => {
  const { contrat } = await exporterLeDocument(hoteSansInstanceEnReference([REGLAGE]));
  assert.equal(contrat.props.badge.default, 'ComposeAction');
  assert.deepEqual(contrat.props.badge.defaultArgs, { decoratif: true, libelle: 'Ajouter' });
});

test('D24. deux réglages différents hors du variant de référence ne donnent aucun réglage', async () => {
  const autre = { ...REGLAGE, 'Libelle#9:2': { type: 'TEXT', value: 'Retirer' } };
  const doc = hoteSansInstanceEnReference([REGLAGE, autre]);
  const { contrat } = await exporterLeDocument(doc);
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
