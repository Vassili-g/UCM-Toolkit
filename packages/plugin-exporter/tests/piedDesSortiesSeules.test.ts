import assert from 'node:assert/strict';
import test from 'node:test';
import { servirLesCalculsDeTokens } from '../src/ui/calculDesTokensWorker';
import type { TravailleurDeTokens } from '../src/ui/calculDesTokens';
import type { PluginMessage, RequeteDeTokens } from '../src/messages';
import { monter } from './aides/interfaceMontee';
import { lecturePropre } from './aides/sortiesDesTokens';
import { instantaneDeLaLecture, serialiserLInstantane } from '../src/tokens/instantane';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLeContenu } from '../src/tokens/contenuConstruit';
import { publishArtifact } from '../src/depot';
import type { DepotLu } from '../src/depot';
import { forgeEnMemoire } from './aides/forgeEnMemoire';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';

const json = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur));
const REGLAGE = { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' } as const;
const PLUGIN = { actif: false, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } as const;

function workerDansLeProcessus() {
  const rappels: (() => void)[] = [];
  const travailleur: TravailleurDeTokens = {
    postMessage: (requete) => { portee.onmessage!({ data: json(requete) as RequeteDeTokens }); },
    terminate() {}, onmessage: null, onerror: null, onmessageerror: null,
  };
  const portee = { onmessage: null as null | ((e: { data: RequeteDeTokens }) => void),
    postMessage: (reponse: Parameters<NonNullable<TravailleurDeTokens['onmessage']>>[0]['data']) => { travailleur.onmessage?.({ data: json(reponse) }); } };
  servirLesCalculsDeTokens(portee, { differer: (rappel) => { rappels.push(rappel); } });
  return { travailleur, vider() { while (rappels.length) rappels.shift()!(); } };
}

test('tokens.json déjà publié, sorties réglées et absentes : le pied autorise Publier, comme publishArtifact écrit les fichiers', async () => {
  const lecture = instantaneDeLaLecture(lecturePropre());
  const choix = rapprocherLeChoix(releverLesCollections(lecture as never), null);
  const contenu = construireLeContenu(lecture as never, choix, { etat: 'local' }).contenu!;
  assert.ok(contenu);
  const depot: DepotLu = {
    etat: 'lu', layout: { components: 'c', tokens: 'tokens.json', source: 'les valeurs par défaut' }, path: 'tokens.json', ouLaBase: 'branche main',
    surLaBase: { contenu, version: {} as never }, enVol: [], historique: { etat: 'lu', derniereVersion: null },
    sorties: { provenance: 'depot', reglagePlugin: PLUGIN, reglages: [REGLAGE], champsInvalides: [], existants: [] },
  };

  // 1. Le moteur de publication écrit bien les fichiers TypeScript.
  const forge = forgeEnMemoire({ main: {} });
  const ecritures: { fichiers: { chemin: string }[] }[] = [];
  forge.publier = async (e) => { ecritures.push(e as never); return { url: 'u', creeeLe: null }; };
  const resultat = await publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date(), undefined, { depot });
  assert.equal(resultat.status, 'created');
  assert.deepEqual(ecritures[0].fichiers.map(({ chemin }) => chemin), ['src/tokens/color.ts', 'src/tokens/dimension.ts']);

  // 2. L'interface réelle, avec le même dépôt.
  const worker = workerDansLeProcessus();
  const t = monter('tokens', { fabriquer: () => worker.travailleur, planifier: () => () => {} });
  const reglages = t.reglages(true);
  const id = 'github:atelier/interface';
  t.recevoir({ ...reglages, settings: { ...reglages.settings, destination: id, actif: id,
    depots: [{ id, forge: 'github', projet: 'atelier/interface', nom: 'interface', repoUrl: 'https://github.com/atelier/interface', baseBranch: 'main', jeton: true }] } });
  const message: Extract<PluginMessage, { type: 'lecture-tokens' }> = { type: 'lecture-tokens', generation: 1, instantane: serialiserLInstantane(lecture), depot: json(depot) as never,
    envoi: null, choix: null, source: 'defaut', nonLu: false, publication: null };
  t.recevoir(message);
  worker.vider();
  const pied = comme(t.app.querySelector('.pied-de-publication'));
  const publier = pied.querySelectorAll('button').find((b) => b.textContent === 'Publier');
  assert.ok(publier, `pied : ${pied.textContent}`);
  assert.equal(publier.disabled, false, `Publier est désactivé ; pied : ${pied.textContent}`);
});
