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
