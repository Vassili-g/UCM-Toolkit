/** P58 4.4 (R12) : un nom publié de sorte « caractères » reçoit un nom compatible, renommé par l'écriture de Nomenclature puis annulé par l'Historique. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ObjetModifiable, PortDeRegles, SessionEcriture, VariableModifiable } from '../src/ecriture/noms';
import { inventaireDeLectures, type PortDeLecture } from '../src/nomenclature/lecture';
import type { Bilan, DemandeDeNomenclature, MessageDeNomenclature } from '../src/messages/nomenclature';
import { creerSession } from '../src/nomenclature/session';
import { cocherGroupe, creerSelection } from '../src/ui/nomenclature/selection';

const neutre = { casse: 'inchangee', separateur: 'inchange' } as const;

function banc(variables: readonly (readonly [id: string, nom: string])[], protegees: readonly string[] = []) {
  const noms = new Map<string, string>();
  const stock = new Map<string, string>([['architecture', JSON.stringify({ version: 1, ucm: false })]]);
  const messages: MessageDeNomenclature[] = [];
  const creer = <T extends object>(id: string, nom: string, extra: T) => {
    noms.set(id, nom);
    return { id, remote: false, ...extra, get name() { return noms.get(id)!; }, set name(valeur: string) { noms.set(id, valeur); } };
  };
  const collection: ObjetModifiable = creer('c', 'Primitives', {});
  const objets = new Map<string, VariableModifiable>(variables.map(([id, nom]) => [id, creer(id, nom, { variableCollectionId: 'c' })]));
  const lues = () => [...objets.values()].map((o) => ({ id: o.id, name: o.name, variableCollectionId: 'c', remote: false }));
  const lecture: PortDeLecture = {
    collections: async () => [{ id: 'c', name: collection.name, remote: false }],
    variables: async () => lues(),
    cibleAlias: () => undefined, protegee: (variable) => protegees.includes(variable.id), palette: () => undefined,
    indecidable: () => false, marqueDePalettes: () => 'absente',
  };
  const session = (): SessionEcriture => ({
    inventaire: inventaireDeLectures([{ id: 'c', name: collection.name, remote: false }], lues(), lecture),
    collection: () => collection, variable: (id) => objets.get(id) ?? null, commitUndo: () => {},
  });
  const regles: PortDeRegles = {
    cles: () => [...stock.keys()], lire: (cle) => stock.get(cle) ?? '', ecrire: (cle, texte) => { stock.set(cle, texte); }, effacer: (cle) => { stock.delete(cle); },
  };
  const instance = creerSession({
    port: { lecture, ecriture: { ouvrir: async () => session() }, regles },
    envoyer: (message) => { messages.push(message); }, heure: () => '2026-12-21T10:00:00.000Z', tranches: { pause: async () => {} },
  });
  let numero = 0;
  const envoyer = async (demande: DemandeSansNumero): Promise<void> => { numero++; await instance.recevoir({ ...demande, demande: numero } as DemandeDeNomenclature); };
  const dernierBilan = (): Bilan => messages.filter((m): m is Extract<MessageDeNomenclature, { type: 'bilan' }> => m.type === 'bilan').at(-1)!.bilan;
  return { noms, messages, envoyer, dernierBilan };
}
type DemandeSansNumero = DemandeDeNomenclature extends infer T ? T extends unknown ? Omit<T, 'demande'> : never : never;

const FICHIER = [['v1', 'actions-(bouton---puce)/fond'], ['v2', 'taille+grande'], ['v3', 'marge/petite'], ['v4', 'taille-grande']] as const;

async function preparer(variables: readonly (readonly [string, string])[] = FICHIER, signaler = true) {
  const b = banc(variables);
  await b.envoyer({ type: 'noms-analyser' });
  await b.envoyer({ type: 'regle', geste: { type: 'ecriture', ecriture: { groupes: neutre, variables: neutre, collections: neutre, signalerNomsPublies: signaler } } });
  return b;
}

test('P58 4.4 : le bilan porte le nom compatible et un groupe dont la case arrive décochée', async () => {
  const b = await preparer();
  const bilan = b.dernierBilan();
  assert.deepEqual(bilan.nomsPublies?.filter((nom) => nom.sorte === 'caracteres').map((nom) => [nom.nom, nom.propose]), [['actions-(bouton---puce)/fond', 'actions-bouton-puce/fond'], ['taille+grande', undefined]]);
  const groupe = bilan.groupes.find((autre) => autre.regle.sorte === 'nom-publie');
  assert.ok(groupe);
  assert.deepEqual(groupe.apercu.map((ligne) => [ligne.ancien, ligne.nouveau]), [['actions-(bouton---puce)/fond', 'actions-bouton-puce/fond']]);
  const modele = creerSelection(bilan.groupes);
  assert.equal(modele.coches.has(groupe.cle), false);
});

test('P58 4.4 : taille+grande reste sans proposition quand taille-grande existe déjà', async () => {
  const b = await preparer();
  assert.equal(b.dernierBilan().nomsPublies?.find((nom) => nom.nom === 'taille+grande')?.propose, undefined);
  assert.equal(b.dernierBilan().groupes.some((groupe) => groupe.apercu.some((ligne) => ligne.ancien === 'taille+grande')), false);
});

test('P58 4.4 : sans l’option Signaler, aucun groupe de noms compatibles', async () => {
  const b = await preparer(FICHIER, false);
  assert.equal(b.dernierBilan().groupes.some((groupe) => groupe.regle.sorte === 'nom-publie'), false);
});

test('P58 4.4 : cocher le groupe puis appliquer renomme la variable, et l’Historique remet l’ancien nom', async () => {
  const b = await preparer();
  const bilan = b.dernierBilan();
  const groupe = bilan.groupes.find((autre) => autre.regle.sorte === 'nom-publie')!;
  const modele = cocherGroupe(creerSelection(bilan.groupes), groupe.cle, true);
  b.messages.length = 0;
  await b.envoyer({ type: 'appliquer', generation: bilan.generation, selection: { groupes: [...modele.coches], exclus: [], inclus: [] } });
  const application = b.messages.find((m) => m.type === 'application');
  assert.ok(application && application.type === 'application');
  assert.equal(application.resultat.statut, 'applique');
  assert.equal(b.noms.get('v1'), 'actions-bouton-puce/fond');
  assert.equal(b.noms.get('v2'), 'taille+grande');
  b.messages.length = 0;
  await b.envoyer({ type: 'annuler-dernier' });
  assert.equal(b.noms.get('v1'), 'actions-(bouton---puce)/fond');
});
