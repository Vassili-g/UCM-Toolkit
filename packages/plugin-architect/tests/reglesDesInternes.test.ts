/** La carte « Créer l'instance de règles » dit quels composants internes reçoivent aussi leur bloc, d'après la même définition que l'écriture. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { releveVide } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { modeleDeRegles, piecesAPoser } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ContratLu, PieceAPoser } from 'ucm-plugin-socle/src/composant/template/modele';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { SourcesDeCreation } from 'ucm-plugin-socle/src/composant/template/sources';
import type { Correction } from '@ucm-kit/core/controles';

import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { ecrireLesRegles } from '../src/ecriture/regles';
import type { PortDEcritureDesRegles } from '../src/ecriture/regles';
import { constatsDeRegles, internesAPoser, proprietesDuModele } from '../src/regles';
import type { ReleveDesRegles } from '../src/regles';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { carteDAFaire } from '../src/ui/ignores/modele';
import { statutDe } from './outils/statutDeCarte';

const contrat = { props: { severity: { type: 'enum', values: ['info', 'success'], default: 'info' }, dismissible: { type: 'boolean', default: false } } } as unknown as ContratLu;

function releve(): ReleveDesRegles {
  const modele = modeleDeRegles('Alert', contrat);
  return { composant: { id: '1:2', nom: 'Alert' }, instancePresente: false, modele, proprietes: proprietesDuModele(modele), documentees: [], presentes: [], manquantes: { nom: 'Alert', sections: [] } };
}

function metaDeLaCarte(internes?: readonly string[]): string {
  const constats = constatsDeRegles(releve(), internes);
  const cartes = cartesDeCorrections(constats, { composant: 'Alert', variants: [], layers: new Map<string, string>(), constats });
  assert.equal(cartes.length, 1);
  return cartes[0].meta.map((morceau) => (typeof morceau === 'string' ? morceau : '')).join('');
}

function sansLeBloc(doc: DocumentGenere, nom: string): void {
  const bloc = doc.noeuds.find((n) => n.type === 'INSTANCE' && n.name === '.componentRules' && n.children.some((id) => calqueDe(doc, id).props.characters === nom))!;
  calqueDe(doc, bloc.parent!).children = calqueDe(doc, bloc.parent!).children.filter((id) => id !== bloc.id);
}

test('un hôte à un composant interne à choix : la carte dit 1 et son nom', () => {
  assert.equal(
    metaDeLaCarte(['.Cellule']),
    '5 règles : severity, dismissible. Elles seront placées à côté du composant. 1 composant interne recevra aussi ses règles sur sa page : .Cellule.',
  );
});

test('plusieurs composants internes : le nombre et les noms, au pluriel', () => {
  assert.equal(
    metaDeLaCarte(['.Cellule', '.Voile']),
    '5 règles : severity, dismissible. Elles seront placées à côté du composant. 2 composants internes recevront aussi leurs règles sur leur page : .Cellule, .Voile.',
  );
});

test('un hôte sans composant interne à choix garde le texte sans phrase de plus', () => {
  assert.equal(metaDeLaCarte([]), '5 règles : severity, dismissible. Elles seront placées à côté du composant.');
});

test('un nombre inconnu garde la phrase générique', () => {
  assert.match(metaDeLaCarte(undefined), /Les composants internes qui proposent un choix recevront aussi leurs règles sur leur page\.$/);
});

test('le nombre de la carte égale ce que l’écriture pose sur le même document', async () => {
  const doc = dessinerLaboratoire('contours');
  sansLeBloc(doc, '.Cellule');
  const { interne } = await analyserLeDessin(doc);
  const noms = internesAPoser(interne);
  assert.deepEqual(noms, ['.Cellule']);

  const geste: CibleDeCreation[][] = [];
  const correction: Correction = { id: 'c1', sorte: 'regles', cible: { layer: '1:2' }, avant: null, apres: { nom: 'creer' }, aRelire: { regle: 'regles', avant: null } };
  const port: PortDEcritureDesRegles = {
    composant: async () => ({ id: '1:2' } as ComponentSetNode),
    releve: async () => releveVide(),
    resoudre: async () => ({ sources: {} as SourcesDeCreation, refus: null }),
    presentes: async () => new Set(),
    conteneur: async () => null,
    ajouter: async () => ({ conteneur: {} as InstanceNode, regles: 0 }),
    creer: async () => ({ conteneur: {} as InstanceNode, regles: 0 }),
    pieces: async (): Promise<readonly PieceAPoser[]> => piecesAPoser(interne),
    creerEnUnGeste: async (cibles) => { geste.push([...cibles]); return { conteneurs: cibles.map(() => ({}) as InstanceNode), regles: 0 }; },
  };
  await ecrireLesRegles([correction], () => {}, new Map([['c1', releve().modele]]), port);
  assert.equal(geste.length, 1);
  assert.deepEqual(geste[0].slice(1).map((cible) => cible.composant.name), noms);
  assert.ok(metaDeLaCarte(noms).includes(`${noms!.length} composant interne recevra`));
});

test('un composant interne qui a déjà son bloc n’est pas compté', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('contours'));
  assert.deepEqual(internesAPoser(interne), []);
});

test('un résultat sans pièces, comme celui d’un double de test, ne dit rien', () => {
  assert.equal(internesAPoser({ pourLaPublication: undefined } as never), undefined);
});

test('C43 propose les composants internes seuls quand l’hôte a ses règles', () => {
  const constats = constatsDeRegles({ ...releve(), instancePresente: true }, ['.Cellule']);
  const constat = constats.find(({ code }) => code === 'C43');
  assert.equal(constat?.faits.seulementInternes, 1);
  assert.equal(constat?.faits.nomsInternes, '.Cellule');
  assert.equal(constat?.correction?.apres.nom, 'creer-internes');
  assert.equal(constatsDeRegles({ ...releve(), instancePresente: true }, []).some(({ code }) => code === 'C43'), false);
});

for (const noms of [['.Cellule'], ['.Cellule', '.Voile']]) {
  test(`C43 nomme les ${noms.length} composants internes dans la correction et dans les ignorés`, () => {
    const constats = constatsDeRegles({ ...releve(), instancePresente: true }, noms);
    const constat = constats.find(({ code }) => code === 'C43')!;
    const contexte = { composant: 'Alert', variants: [], layers: new Map<string, string>(), constats };
    const carte = carteDAFaire(constat, contexte);
    assert.equal(carte.phrase, noms.length === 1 ? 'Le composant interne .Cellule n’a pas d’instance de règles.' : '2 composants internes n’ont pas d’instance de règles : .Cellule, .Voile.');
    assert.equal(statutDe(carte), noms.length === 1 ? 'Créez son instance de règles' : 'Créez leurs instances de règles');
    const correction = cartesDeCorrections([constat], contexte)[0];
    assert.deepEqual(correction.phrase, [statutDe(carte)]);
    assert.deepEqual(correction.meta, [carte.phrase]);
  });
}
