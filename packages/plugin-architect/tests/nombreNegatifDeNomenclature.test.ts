/** Une variable `sizing/-4` : la Nomenclature la propose en `sizing/negative-4`, et l'écriture du nom dans Figma reçoit ce nom, jamais `sizing/4`. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ObjetModifiable, PortDeRegles, SessionEcriture, VariableModifiable } from '../src/ecriture/noms';
import { inventaireDeLectures, type PortDeLecture } from '../src/nomenclature/lecture';
import type { Bilan, DemandeDeNomenclature, MessageDeNomenclature } from '../src/messages/nomenclature';
import { creerSession } from '../src/nomenclature/session';

const minusculesTirets = { casse: 'minuscules', separateur: 'tiret' } as const;

/** Un fichier Figma factice : la collection et les variables, et la trace de chaque affectation de `name`. */
function banc(variables: readonly (readonly [id: string, nom: string])[]) {
  const noms = new Map<string, string>();
  const ecritures: string[] = [];
  const creer = <T extends object>(id: string, nom: string, extra: T) => {
    noms.set(id, nom);
    return { id, remote: false, ...extra, get name() { return noms.get(id)!; }, set name(valeur: string) { ecritures.push(`${id}=${valeur}`); noms.set(id, valeur); } };
  };
  const collection: ObjetModifiable = creer('c', 'Components', {});
  const objets = new Map<string, VariableModifiable>(variables.map(([id, nom]) => [id, creer(id, nom, { variableCollectionId: 'c' })]));
  const lues = () => [...objets.values()].map((objet) => ({ id: objet.id, name: objet.name, variableCollectionId: 'c', remote: false }));
  const lecture: PortDeLecture = {
    collections: async () => [{ id: 'c', name: collection.name, remote: false }],
    variables: async () => lues(),
    cibleAlias: () => undefined,
    protegee: () => false,
    palette: () => undefined,
  };
  const stock = new Map<string, string>();
  const regles: PortDeRegles = {
    cles: () => [...stock.keys()],
    lire: (cle) => stock.get(cle) ?? '',
    ecrire: (cle, texte) => { stock.set(cle, texte); },
    effacer: (cle) => { stock.delete(cle); },
  };
  const ecriture = async (): Promise<SessionEcriture> => ({
    inventaire: inventaireDeLectures([{ id: 'c', name: collection.name, remote: false }], lues(), { cibleAlias: () => undefined, protegee: () => false, palette: () => undefined }),
    collection: () => collection,
    variable: (id) => objets.get(id) ?? null,
    commitUndo: () => {},
  });
  const messages: MessageDeNomenclature[] = [];
  const session = creerSession({ port: { lecture, ecriture: { ouvrir: ecriture }, regles }, envoyer: (message) => { messages.push(message); }, tranches: { pause: async () => {} } });
  let numero = 0;
  type SansDemande<T> = T extends unknown ? Omit<T, 'demande'> : never;
  const envoyer = async (demande: SansDemande<DemandeDeNomenclature>) => { await session.recevoir({ ...demande, demande: ++numero } as DemandeDeNomenclature); };
  const bilan = (): Bilan => (messages.filter((m): m is Extract<MessageDeNomenclature, { type: 'bilan' }> => m.type === 'bilan').at(-1)!).bilan;
  return { noms, ecritures, messages, envoyer, bilan };
}

/** L'écran : analyser, choisir la règle d'écriture (et la structure), puis appliquer tous les groupes proposés. */
async function rejouer(variables: readonly (readonly [string, string])[], ucm: boolean) {
  const b = banc(variables);
  await b.envoyer({ type: 'noms-analyser' });
  await b.envoyer({ type: 'regle', geste: { type: 'architecture', ucm } });
  await b.envoyer({ type: 'regle', geste: { type: 'ecriture', ecriture: { groupes: minusculesTirets, variables: minusculesTirets } } });
  const travail = b.bilan();
  b.messages.length = 0;
  await b.envoyer({ type: 'appliquer', generation: travail.generation, selection: { groupes: travail.groupes.map((groupe) => groupe.cle), exclus: [], inclus: [] } });
  return { b, travail };
}

for (const ucm of [true, false]) {
  const structure = ucm ? 'en structure UCM' : 'en structure libre';

  test(`${structure} : sizing/-4 seule est proposée en sizing/negative-4 et l'écriture reçoit ce nom`, async () => {
    const { b, travail } = await rejouer([['v1', 'sizing/-4']], ucm);
    assert.ok(travail.groupes.length > 0, 'la Nomenclature propose un renommage');
    assert.deepEqual(b.ecritures, ['v1=sizing/negative-4']);
    assert.equal(b.noms.get('v1'), 'sizing/negative-4');
    const application = b.messages.find((message) => message.type === 'application');
    assert.ok(application && application.type === 'application' && application.resultat.statut === 'applique');
    assert.equal(b.bilan().groupes.length, 0, 'une fois écrit, le nom ne propose plus rien');
  });

  test(`${structure} : sizing/-4 à côté de sizing/4 reçoit sizing/negative-4, sizing/4 reste`, async () => {
    const { b } = await rejouer([['v1', 'sizing/-4'], ['v2', 'sizing/4']], ucm);
    assert.deepEqual(b.ecritures, ['v1=sizing/negative-4']);
    assert.equal(b.noms.get('v2'), 'sizing/4');
  });
}
