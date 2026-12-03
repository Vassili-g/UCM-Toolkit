/** Le modèle réduit aux règles que l'instance ne porte pas encore. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe } from './generateur/capacites';
import type { DocumentGenere } from './generateur/types';

import {
  cibleCompacte,
  modeleDeRegles,
  piecesAPoser,
  reglesManquantes,
  type ElementDeModele,
} from '../src/composant/template/modele';

const modele = modeleDeRegles('Button', {
  props: {
    size: { type: 'enum', values: ['sm', 'md'] },
    disabled: { type: 'boolean' },
  },
  stateModel: { axis: 'state', states: { default: {}, hover: {}, focus: {} } },
} as never);

function cibles(elements: ElementDeModele[]): string[] {
  return elements.map((element) =>
    element.genre === 'separateur' ? '---' : (element.cible ?? element.tag));
}

const TOUTES = ['size.sm', 'size.md', 'state.default', 'state.hover', 'state.focus', 'disabled'];

function blocDe(doc: DocumentGenere, nom: string) {
  return doc.noeuds.find((n) => n.type === 'INSTANCE' && n.name === '.componentRules'
    && n.children.some((id) => calqueDe(doc, id).props.characters === nom))!;
}

function retirerLeBloc(doc: DocumentGenere, nom: string): void {
  const bloc = blocDe(doc, nom);
  calqueDe(doc, bloc.parent!).children = calqueDe(doc, bloc.parent!).children.filter((id) => id !== bloc.id);
}


test('une pièce à choix sans bloc reçoit son point propre sans perte portable', async () => {
  const doc = dessinerLaboratoire('contours');
  const avec = await analyserLeDessin(doc);
  retirerLeBloc(doc, '.Cellule');
  const { interne, contrat } = await analyserLeDessin(doc);
  const points = [...interne.parties].filter(([, p]) => p.titre.includes('composant interne « .Cellule »'));
  assert.equal(points.length, 1);
  const [message, point] = points[0];
  assert.ok(point.action.includes("Si ses règles sont déjà écrites sur une autre page, déplacez-les à côté du composant."));
  assert.equal(point.severite, 'danger');
  assert.deepEqual(point.elements, ['position']);
  assert.equal(interne.projectionWarnings.has(message), false);
  assert.deepEqual(contrat.meta.coverage, avec.contrat.meta.coverage);
  assert.ok(Object.values(contrat.pieces).some((p: any) => p.name === '.Cellule'));
});

test('deux poses du même maître ne doublent pas le point et gardent leurs localisations', async () => {
  const doc = dessinerLaboratoire('contours');
  retirerLeBloc(doc, '.Cellule');
  const { interne } = await analyserLeDessin(doc);
  const points = [...interne.parties].filter(([, p]) => p.titre.includes('composant interne « .Cellule »'));
  assert.equal(points.length, 1);
  assert.deepEqual(new Set(interne.localisations.get(points[0][0])), new Set(['pose', 'pose-bis', 'pose-seconde']));
});

test('une pièce sans choix garde property1 sans exiger de bloc', async () => {
  const { interne, contrat } = await analyserLeDessin(dessinerLaboratoire('sans-choix'));
  const piece: any = Object.values(contrat.pieces)[0];
  assert.deepEqual(piece.props.property1.values, ['default']);
  assert.equal(piece.intent, undefined);
  assert.equal([...interne.parties.values()].some((p) => p.titre.includes('composant interne')), false);
});

test('une règle d’hôte sans cible réelle nomme sa cible exacte et le composant contenant', async () => {
  const doc = dessinerLaboratoire('deux-tailles');
  const bloc = blocDe(doc, 'Lanternon');
  const cible = doc.noeuds.find((n) => n.name === 'prop' && n.props.characters === 'configuration.a'
    && bloc.children.includes(n.parent!))!;
  assert.ok(cible);
  cible.props.characters = 'Inconnue.Small';
  const { interne } = await analyserLeDessin(doc);
  assert.ok([...interne.parties.values()].some((p) => p.titre.includes('Inconnue.Small') && p.titre.includes('Lanternon')));
});

test('une règle d’hôte documente la clé exacte d’une prop exposée avec source', async () => {
  const doc = dessinerLaboratoire('deux-tailles');
  for (const [variant, pose] of [['v', 'pose'], ['v-bis', 'pose-bis']]) {
    calqueDe(doc, pose).props.isExposedInstance = true;
    calqueDe(doc, variant).props.exposedInstances = [{ ref: pose }];
  }
  const { contrat } = await analyserLeDessin(doc);
  const cle = Object.keys(contrat.props).find((cle) => contrat.props[cle].source && contrat.props[cle].type === 'enum')!;
  assert.ok(cle);
  const bloc = blocDe(doc, 'Lanternon');
  const cible = doc.noeuds.find((n) => n.name === 'prop' && n.props.characters === 'configuration.a'
    && bloc.children.includes(n.parent!))!;
  cible.props.characters = `${cle}.${contrat.props[cle].values[0]}`;
  const apres = await analyserLeDessin(doc);
  assert.equal(apres.contrat.props[cle].descriptions[contrat.props[cle].values[0]], 'Comportement de Lanternon');
  assert.equal(apres.interne.warnings.some((m) => m.includes(cle) && m.includes('aucune propriété de variante')), false);
});

test('rien de présent : toutes les sections prop et boolean, sans usage ni icons', () => {
  const rendu = reglesManquantes(modele, new Set());

  assert.deepEqual(rendu.sections.map((section) => section.tag), ['prop', 'boolean']);
  assert.equal(rendu.nom, 'Button');
  assert.deepEqual(cibles(rendu.sections[0].elements), ['size.sm', 'size.md', '---', 'state.default', 'state.hover', 'state.focus']);
});

test('tout présent : aucune section', () => {
  assert.deepEqual(reglesManquantes(modele, new Set(TOUTES)).sections, []);
});

test('un axe partiellement présent : ses règles manquantes sans séparateur', () => {
  const rendu = reglesManquantes(modele, new Set(['size.sm', 'size.md', 'state.default', 'disabled']));

  assert.equal(rendu.sections.length, 1);
  assert.equal(rendu.sections[0].tag, 'prop');
  assert.deepEqual(cibles(rendu.sections[0].elements), ['state.hover', 'state.focus']);
});

test('deux axes incomplets : un séparateur entre eux', () => {
  const rendu = reglesManquantes(modele, new Set(['size.md', 'state.default', 'disabled']));

  assert.deepEqual(cibles(rendu.sections[0].elements), ['size.sm', '---', 'state.hover', 'state.focus']);
});

test('la comparaison compacte la cible : State.Hover présent, state.hover non rendu', () => {
  const presentes = new Set(['size.sm', 'size.md', 'state.default', cibleCompacte('State.Hover'), 'disabled']);
  const rendu = reglesManquantes(modele, presentes);

  assert.deepEqual(cibles(rendu.sections[0].elements), ['state.focus']);
});

test('disabled absent, le reste présent : une seule section boolean', () => {
  const rendu = reglesManquantes(modele, new Set(TOUTES.filter((cible) => cible !== 'disabled')));

  assert.deepEqual(rendu.sections.map((section) => section.tag), ['boolean']);
  assert.deepEqual(cibles(rendu.sections[0].elements), ['disabled']);
});

test('cibleCompacte retire les espaces et passe en minuscules, le point reste', () => {
  assert.equal(cibleCompacte(' State . Hover '), 'state.hover');
});

test('cibleCompacte retire aussi tirets, soulignés et suffixe d’identifiant : une règle écrite autrement vise la même cible (Q-F89-1)', () => {
  for (const ecrite of ['Show Icon', 'show-icon', 'show_icon', 'showIcon', 'Show Icon#1:2']) assert.equal(cibleCompacte(ecrite), 'showicon', ecrite);
  assert.equal(cibleCompacte('Width.Extra-Large'), cibleCompacte('width.extra large'));
});

/** Les cibles `@prop` du modèle d'une pièce, avec le texte repris quand il y en a un. */
function reglesProp(piece: { modele: { sections: { tag: string; elements: ElementDeModele[] }[] } }) {
  return piece.modele.sections.filter((section) => section.tag === 'prop')
    .flatMap((section) => section.elements)
    .flatMap((element) => (element.genre === 'regle' ? [{ cible: element.cible, description: element.description }] : []));
}

/** `deux-tailles` dont la pose de `.Cellule` expose ses props, sans bloc pour `.Cellule`, et la règle `@prop` de l'hôte visant `cible(cle, valeur)`. */
async function celluleExposee(cible: (cle: string, valeur: string) => string) {
  const doc = dessinerLaboratoire('deux-tailles');
  for (const [variant, pose] of [['v', 'pose'], ['v-bis', 'pose-bis']]) {
    calqueDe(doc, pose).props.isExposedInstance = true;
    calqueDe(doc, variant).props.exposedInstances = [{ ref: pose }];
  }
  const { contrat } = await analyserLeDessin(doc);
  const cle = Object.keys(contrat.props).find((k) => contrat.props[k].source && contrat.props[k].type === 'enum')!;
  const { source, values } = contrat.props[cle];
  const bloc = blocDe(doc, 'Lanternon');
  const regle = doc.noeuds.find((n) => n.name === 'prop' && n.props.characters === 'configuration.a'
    && bloc.children.includes(n.parent!))!;
  regle.props.characters = cible(cle, values[0]);
  retirerLeBloc(doc, '.Cellule');
  return { ...(await analyserLeDessin(doc)), source, values: values as string[] };
}

test('une pièce à choix sans bloc reçoit un modèle sur sa page, sans texte repris', async () => {
  const doc = dessinerLaboratoire('contours');
  retirerLeBloc(doc, '.Cellule');
  const { interne } = await analyserLeDessin(doc);
  const pieces = piecesAPoser(interne);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].composant.name, '.Cellule');
  assert.equal(pieces[0].modele.nom, '.Cellule');
  assert.deepEqual(pieces[0].modele.sections.map((section) => section.tag), ['usage', 'prop', 'icons']);
  assert.deepEqual(reglesProp(pieces[0]).map((regle) => regle.cible), ['position.debut', 'position.fin']);
  assert.equal(reglesProp(pieces[0]).some((regle) => regle.description !== undefined), false);
});

test('une pièce dont le bloc existe ne reçoit rien', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('contours'));
  assert.deepEqual(piecesAPoser(interne), []);
});

test('une pièce dont tous les axes n’ont qu’une valeur ne reçoit pas de bloc, et garde property1 au contrat', async () => {
  const { interne, contrat } = await analyserLeDessin(dessinerLaboratoire('sans-choix'));
  assert.deepEqual(piecesAPoser(interne), []);
  assert.deepEqual((Object.values(contrat.pieces)[0] as any).props.property1.values, ['default']);
});

test('une pièce sans propriété ne reçoit pas de bloc', async () => {
  const doc = dessinerLaboratoire('sans-choix');
  const jeu = doc.noeuds.find((n) => n.name === '.Cellule' && n.type === 'COMPONENT_SET')!;
  jeu.props.componentPropertyDefinitions = {};
  const { interne } = await analyserLeDessin(doc);
  assert.deepEqual(piecesAPoser(interne), []);
});

test('la règle @prop de l’hôte de même clé exacte donne son texte à la pièce visée', async () => {
  const { interne, source, values } = await celluleExposee((cle, valeur) => `${cle}.${valeur}`);
  const [cellule] = piecesAPoser(interne).filter((piece) => piece.composant.name === '.Cellule');
  const regles = reglesProp(cellule);
  assert.deepEqual(regles.find((regle) => regle.cible === `${source.prop}.${values[0]}`)?.description, 'Comportement de Lanternon');
  assert.equal(regles.filter((regle) => regle.description !== undefined).length, 1);
});

for (const [nom, cible] of [
  ['une clé approchée', (cle: string, valeur: string) => `${cle}s.${valeur}`],
  ['une clé d’une autre casse', (cle: string, valeur: string) => `${cle.toUpperCase()}x.${valeur}`],
] as const) {
  test(`${nom} ne reprend aucun texte`, async () => {
    const { interne } = await celluleExposee(cible);
    const [cellule] = piecesAPoser(interne).filter((piece) => piece.composant.name === '.Cellule');
    assert.equal(reglesProp(cellule).some((regle) => regle.description !== undefined), false);
  });
}

test('une prop homonyme d’une autre pièce ne reçoit pas le texte de l’hôte', async () => {
  const doc = dessinerLaboratoire('deux-tailles');
  for (const [variant, pose] of [['v', 'pose'], ['v-bis', 'pose-bis'], ['v', 'voile-v'], ['v-bis', 'voile-v-bis']]) {
    calqueDe(doc, pose).props.isExposedInstance = true;
    const parent = calqueDe(doc, variant);
    parent.props.exposedInstances = [...(parent.props.exposedInstances ?? []), { ref: pose }];
  }
  const { contrat } = await analyserLeDessin(doc);
  assert.deepEqual(['size', 'voileSize'].map((cle) => contrat.props[cle].source.prop), ['size', 'size']);
  const bloc = blocDe(doc, 'Lanternon');
  doc.noeuds.find((n) => n.name === 'prop' && n.props.characters === 'configuration.a' && bloc.children.includes(n.parent!))!
    .props.characters = 'size.small';
  retirerLeBloc(doc, '.Cellule');
  retirerLeBloc(doc, '.Voile');
  const pieces = piecesAPoser((await analyserLeDessin(doc)).interne);
  const textes = (nom: string) => reglesProp(pieces.find((piece) => piece.composant.name === nom)!)
    .map((regle) => regle.description);
  assert.deepEqual(textes('.Cellule'), ['Comportement de Lanternon', undefined]);
  assert.deepEqual(textes('.Voile'), [undefined, undefined]);
});
