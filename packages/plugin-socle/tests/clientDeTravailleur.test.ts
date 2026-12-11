/**
 * Le client générique d'un Worker de l'interface, sur un faux Worker et un protocole minimal : démarrage et délai, requêtes numérotées,
 * réponse périmée ignorée, repli quand le Worker manque ou plante. Les messages d'Architect et le rapprochement de ses réponses se
 * jouent dans `plugin-architect/tests/calculDesNomsClient.test.ts`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  creerClientDeTravailleur,
  DELAI_DE_DEMARRAGE,
  travailleurDepuisSource,
  type Attendue,
  type CauseDeRepli,
  type ProtocoleDeTravailleur,
  type ReponseDeDemarrage,
  type Travailleur,
} from '../src/clientDeTravailleur';

interface Message { readonly demande: number; readonly genre: 'bilan' | 'lecture'; readonly version: string }
interface Requete { readonly demande: number; readonly genre: string }
type Reponse =
  | { readonly type: 'fin'; readonly demande: number; readonly version: string }
  | { readonly type: 'etape'; readonly demande: number; readonly version: string };
type Suivi = Message;

type Travail = Travailleur<Requete, Reponse>;

/** Un Worker de test : la page y lit les requêtes et y joue les réponses. */
function fauxTravailleur() {
  const travailleur = {
    requetes: [] as Requete[],
    ferme: false,
    postMessage(message: Requete) { travailleur.requetes.push(message); },
    terminate() { travailleur.ferme = true; },
    onmessage: null as Travail['onmessage'],
    onerror: null as Travail['onerror'],
    onmessageerror: null as Travail['onmessageerror'],
    repondre(reponse: Reponse | ReponseDeDemarrage) { travailleur.onmessage?.({ data: reponse }); },
  };
  return travailleur;
}

const message = (demande: number, genre: Message['genre'] = 'bilan', version = 'v1'): Message => ({ demande, genre, version });
const fin = (demande: number, version = 'v1'): Reponse => ({ type: 'fin', demande, version });
const etape = (demande: number, version = 'v1'): Reponse => ({ type: 'etape', demande, version });

function client(options: { travailleur?: ReturnType<typeof fauxTravailleur> | null; fabriquer?: () => Travail | null; delai?: number } = {}) {
  const recues: { reponse: Reponse; attendue: Attendue<Suivi> }[] = [];
  const replis: { demande: number; cause: CauseDeRepli }[] = [];
  const delais: { rappel: () => void; ms: number; annule: boolean }[] = [];
  let heure = 1000;
  const travailleur = options.travailleur === undefined ? fauxTravailleur() : options.travailleur;
  const protocole: ProtocoleDeTravailleur<Message, Requete, Reponse, Suivi> = {
    suivre: (courant) => courant,
    requete: (courant) => ({ demande: courant.demande, genre: courant.genre }),
    remplace: (nouvelle, ancienne) => nouvelle.genre === 'bilan' && ancienne.genre === 'bilan',
    correspond: (reponse, suivi) => reponse.version === suivi.version,
    intermediaire: (reponse) => reponse.type === 'etape',
    repondre: (reponse, attendue) => { recues.push({ reponse, attendue }); },
    replier: (suivi, cause) => { replis.push({ demande: suivi.demande, cause }); },
  };
  const calculateur = creerClientDeTravailleur({
    protocole,
    fabriquer: options.fabriquer ?? (() => travailleur),
    maintenant: () => (heure += 10),
    delaiDeDemarrage: options.delai,
    planifier: (rappel, ms) => { const delai = { rappel, ms, annule: false }; delais.push(delai); return () => { delai.annule = true; }; },
  });
  return { calculateur, recues, replis, travailleur, delais };
}

const causes = (replis: { cause: CauseDeRepli }[]) => replis.map(({ cause }) => cause);

test('le client passe la requête au Worker, arme le délai de démarrage et l\'annule au `demarre`', () => {
  const { calculateur, recues, travailleur, delais } = client();
  calculateur.recevoir(message(7));
  assert.deepEqual(travailleur!.requetes, [{ demande: 7, genre: 'bilan' }]);
  assert.equal(delais.length, 1);
  assert.equal(delais[0].ms, DELAI_DE_DEMARRAGE, 'le délai par défaut est celui du socle');
  travailleur!.repondre({ type: 'demarre' });
  assert.equal(delais[0].annule, true, 'un Worker démarré annule le délai');
  travailleur!.repondre(fin(7));
  assert.deepEqual(recues.map(({ reponse, attendue }) => [reponse.demande, attendue.recuA, attendue.demarrage]), [[7, 1010, true]]);
  // Le Worker vit encore : la requête suivante ne le recrée pas et ne compte pas de démarrage.
  calculateur.recevoir(message(8, 'bilan', 'v2'));
  travailleur!.repondre(fin(8, 'v2'));
  assert.deepEqual(recues.map(({ attendue }) => attendue.demarrage), [true, false]);
  assert.equal(delais.length, 1);
});

test('le client ignore la réponse d\'une requête remplacée, d\'une autre demande ou d\'une autre version, et n\'en rend qu\'une par requête', () => {
  const { calculateur, recues, travailleur } = client();
  calculateur.recevoir(message(1, 'bilan', 'v1'));
  calculateur.recevoir(message(2, 'bilan', 'v2'));
  travailleur!.repondre(fin(1, 'v1'));
  travailleur!.repondre(fin(2, 'v1'));
  travailleur!.repondre(fin(3, 'v2'));
  assert.equal(recues.length, 0);
  travailleur!.repondre(fin(2, 'v2'));
  assert.deepEqual(recues.map(({ reponse }) => reponse.demande), [2]);
  travailleur!.repondre(fin(2, 'v2'));
  assert.equal(recues.length, 1, 'une requête n\'a qu\'une réponse');
});

test('une réponse intermédiaire laisse la requête attendue ; celle d\'une autre version est ignorée', () => {
  const { calculateur, recues, travailleur } = client();
  calculateur.recevoir(message(7));
  travailleur!.repondre(etape(7, 'v0'));
  travailleur!.repondre(etape(8));
  travailleur!.repondre(etape(7));
  travailleur!.repondre(etape(7));
  travailleur!.repondre(fin(7));
  assert.deepEqual(recues.map(({ reponse }) => reponse.type), ['etape', 'etape', 'fin']);
  travailleur!.repondre(fin(7));
  assert.equal(recues.length, 3);
});

test('plusieurs requêtes attendent ensemble ; la règle du plugin ne remplace que les requêtes qu\'elle désigne', () => {
  const { calculateur, recues, travailleur } = client();
  calculateur.recevoir(message(1, 'bilan', 'v1'));
  calculateur.recevoir(message(2, 'lecture', 'v1'));
  calculateur.recevoir(message(3, 'lecture', 'v1'));
  calculateur.recevoir(message(4, 'bilan', 'v2'));
  travailleur!.repondre(fin(1));
  assert.equal(recues.length, 0, 'la requête 1 est remplacée par la 4');
  travailleur!.repondre(fin(3));
  travailleur!.repondre(fin(2));
  travailleur!.repondre(fin(4, 'v2'));
  assert.deepEqual(recues.map(({ reponse }) => reponse.demande), [3, 2, 4], 'chaque réponse arrive dans l\'ordre où le Worker les rend');
});

test('sans règle de remplacement, aucune requête n\'en remplace une autre', () => {
  const travailleur = fauxTravailleur();
  const recues: number[] = [];
  const calculateur = creerClientDeTravailleur<Message, Requete, Reponse, Suivi>({
    protocole: {
      suivre: (courant) => courant,
      requete: (courant) => ({ demande: courant.demande, genre: courant.genre }),
      correspond: () => true,
      repondre: (reponse) => { recues.push(reponse.demande); },
      replier: () => {},
    },
    fabriquer: () => travailleur,
  });
  calculateur.recevoir(message(1));
  calculateur.recevoir(message(2));
  travailleur.repondre(fin(1));
  travailleur.repondre(fin(2));
  assert.deepEqual(recues, [1, 2]);
});

test('un Worker impossible à créer replie chaque requête en `indisponible`, sans nouvelle tentative', () => {
  let tentatives = 0;
  for (const fabriquer of [() => { tentatives += 1; throw new Error('politique de contenu'); }, () => { tentatives += 1; return null; }]) {
    tentatives = 0;
    const { calculateur, replis } = client({ fabriquer });
    calculateur.recevoir(message(1));
    calculateur.recevoir(message(2));
    assert.deepEqual(replis, [{ demande: 1, cause: 'indisponible' }, { demande: 2, cause: 'indisponible' }]);
    assert.equal(tentatives, 1);
    assert.equal(calculateur.disponible(), false);
  }
});

test('un Worker muet au démarrage est jeté après le délai : `demarrage`, puis `indisponible`', () => {
  const { calculateur, replis, travailleur, delais } = client();
  calculateur.recevoir(message(1));
  delais[0].rappel();
  assert.deepEqual(replis, [{ demande: 1, cause: 'demarrage' }]);
  assert.equal(travailleur!.ferme, true);
  calculateur.recevoir(message(2));
  assert.deepEqual(causes(replis), ['demarrage', 'indisponible']);
  assert.equal(travailleur!.requetes.length, 1, 'le Worker jeté ne reçoit plus rien');
});

test('un délai échu après le `demarre` ne jette pas le Worker', () => {
  const { calculateur, replis, travailleur, delais } = client();
  calculateur.recevoir(message(1));
  travailleur!.repondre({ type: 'demarre' });
  delais[0].rappel();
  assert.deepEqual(replis, []);
  assert.equal(calculateur.disponible(), true);
  assert.equal(travailleur!.ferme, false);
});

test('un script qui ne charge pas, une erreur ou un message illisible jettent le Worker', () => {
  const avantLeDemarrage = client();
  avantLeDemarrage.calculateur.recevoir(message(1));
  avantLeDemarrage.travailleur!.onerror?.({});
  assert.deepEqual(causes(avantLeDemarrage.replis), ['demarrage']);
  assert.equal(avantLeDemarrage.travailleur!.ferme, true);

  const apres = client();
  apres.calculateur.recevoir(message(1));
  apres.travailleur!.repondre({ type: 'demarre' });
  apres.travailleur!.onerror?.({});
  assert.deepEqual(causes(apres.replis), ['echec']);
  assert.equal(apres.calculateur.disponible(), false);

  const illisible = client();
  illisible.calculateur.recevoir(message(1));
  illisible.travailleur!.repondre({ type: 'demarre' });
  illisible.travailleur!.onmessageerror?.({});
  assert.deepEqual(causes(illisible.replis), ['echec']);
});

test('un Worker qui refuse la requête est jeté et la requête se replie en `echec`', () => {
  const travailleur = fauxTravailleur();
  travailleur.postMessage = () => { throw new Error('clone impossible'); };
  const { calculateur, replis } = client({ travailleur });
  calculateur.recevoir(message(1));
  assert.deepEqual(replis, [{ demande: 1, cause: 'echec' }]);
  assert.equal(calculateur.disponible(), false);
});

test('un Worker jeté replie toutes les requêtes qu\'il laisse en attente, et ses réponses tardives sont ignorées', () => {
  const { calculateur, recues, replis, travailleur } = client();
  calculateur.recevoir(message(1));
  calculateur.recevoir(message(2, 'lecture'));
  travailleur!.repondre({ type: 'demarre' });
  travailleur!.onerror?.({});
  assert.deepEqual(replis, [{ demande: 1, cause: 'echec' }, { demande: 2, cause: 'echec' }]);
  travailleur!.repondre(fin(1));
  assert.deepEqual(recues, []);
});

test('`demarrer` crée le Worker au montage, une seule fois ; une requête avant `demarre` n\'en crée pas un second', () => {
  let creations = 0;
  const travailleur = fauxTravailleur();
  const { calculateur, recues, delais } = client({ fabriquer: () => { creations += 1; return travailleur; } });
  calculateur.demarrer();
  calculateur.demarrer();
  assert.equal(creations, 1, 'le Worker naît avant toute requête');
  assert.equal(delais.length, 1);
  calculateur.recevoir(message(1));
  assert.equal(creations, 1, 'la requête attend le démarrage en cours');
  assert.equal(delais.length, 1);
  assert.equal(travailleur.requetes.length, 1);
  travailleur.repondre({ type: 'demarre' });
  travailleur.repondre(fin(1));
  calculateur.recevoir(message(2, 'bilan', 'v2'));
  travailleur.repondre(fin(2, 'v2'));
  assert.deepEqual(recues.map(({ attendue }) => attendue.demarrage), [true, false], 'la première requête paie le démarrage');
  assert.equal(creations, 1);
});

test('un Worker jeté avant toute requête donne sa cause à la première requête, puis `indisponible`', () => {
  let tentatives = 0;
  const refus = client({ fabriquer: () => { tentatives += 1; return null; } });
  refus.calculateur.demarrer();
  assert.deepEqual(refus.replis, [], 'rien à replier au montage');
  refus.calculateur.recevoir(message(1));
  refus.calculateur.recevoir(message(2));
  assert.deepEqual(causes(refus.replis), ['indisponible', 'indisponible']);
  assert.equal(tentatives, 1);

  const muet = client();
  muet.calculateur.demarrer();
  muet.delais[0].rappel();
  muet.calculateur.recevoir(message(1));
  muet.calculateur.recevoir(message(2));
  assert.deepEqual(causes(muet.replis), ['demarrage', 'indisponible'], 'le Worker muet au montage replie la première requête en `demarrage`');
  assert.equal(muet.travailleur!.ferme, true);
});

test('sans source, le Worker de la source embarquée n\'existe pas', () => {
  assert.equal(travailleurDepuisSource(undefined), null);
  assert.equal(travailleurDepuisSource(''), null);
});
