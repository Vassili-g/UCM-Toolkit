/** Le rangement du choix et des derniers envois sur le poste (P23, 5.4), hors du routeur. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import {
  ecrireLeReglageDesSorties, enregistrerDepot, lireLeChoixDuPoste, lireLeDernierEnvoi, lireLeReglageDesSorties, rangerLeChoixDuPoste, rangerLeDernierEnvoi,
} from '../src/config';
import { REGLAGE_DU_PLUGIN_PAR_DEFAUT } from '../src/tokens/sorties';
import type { DepotLu } from '../src/depot';
import { publishArtifact } from '../src/depot';
import type { TokensAplatis } from '../src/tokens/changements';
import {
  PLAFOND_DES_APLATIS, PLAFOND_D_UN_APLATI, cleDuDepot, cleDuFichier, resoudreLeChoix,
} from '../src/tokens/rangement';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const selection = (prefixe: string, exportee = true): SelectionDeTokens => ({
  collections: [{ prefixe, ids: [`k-${prefixe}`], exportee }], libraries: [],
});
const publie = (choix: SelectionDeTokens | null) => JSON.stringify({ theme: {}, ...(choix ? { $extensions: { 'com.ucm.selection': choix } } : {}) });

/** Un aplati d'environ `octets` octets sérialisés. */
function aplatiDe(octets: number): TokensAplatis {
  const f = Array.from({ length: Math.ceil(octets / 1037) }, (_, i) => ({ p: `${'x'.repeat(1000)}.${i}`, t: 'number' as const, v: { '': 'h' } }));
  return { f };
}

function depot(partie: Partial<DepotLu>): DepotLu {
  return {
    etat: 'lu', layout: {} as DepotLu['layout'], path: 'tokens.json', ouLaBase: 'branche main',
    surLaBase: null, enVol: [], historique: { etat: 'lu', derniereVersion: null }, ...partie,
  };
}
const version = (contenu: string, creeeLe: string | null) => ({ contenu, version: {}, creeeLe });

test('P47 3.7 le choix local des styles se retrouve dans un fichier sans collection', async () => {
  stockage();
  const cle = cleDuFichier('Atelier', [], ['style-orbe']);
  const choix: SelectionDeTokens = { collections: [], libraries: [], styles: [{ sorte: 'typography', exportee: true, dossiers: ['poche'] }] };
  await rangerLeChoixDuPoste(cle, choix);
  assert.deepEqual(await lireLeChoixDuPoste(cleDuFichier('Atelier', [], ['style-orbe', 'style-neuf'])), choix);
  assert.equal(await lireLeChoixDuPoste(cleDuFichier('Atelier', [], ['autre-style'])), null);
});

test('P47 3.7 un fichier avec collections garde exactement sa clé locale', () => {
  assert.deepEqual(cleDuFichier('Atelier', ['collection-orbe'], ['style-orbe']), cleDuFichier('Atelier', ['collection-orbe']));
});
const enVol = (contenu: string, creeeLe: string | null) => ({ contenu, ou: 'demande', url: null, branche: 'b', creeeLe });

function stockage(initial: Record<string, unknown> = {}, refuse: string[] = []) {
  const valeurs = new Map(Object.entries(initial));
  (globalThis as unknown as { figma: unknown }).figma = {
    clientStorage: {
      getAsync: async (cle: string) => valeurs.get(cle),
      setAsync: async (cle: string, valeur: unknown) => {
        if (refuse.includes(cle)) throw new Error('stockage plein');
        valeurs.set(cle, valeur);
      },
      deleteAsync: async (cle: string) => { valeurs.delete(cle); },
    },
  };
  return valeurs;
}

test('le choix vient du poste, puis de la dernière publication, puis de l’état par défaut', () => {
  const poste = selection('poste');
  const demande = enVol(publie(selection('demande')), '2026-12-02T00:00:00Z');
  assert.deepEqual(resoudreLeChoix(poste, depot({ enVol: [demande] })), { choix: poste, source: 'poste', nonLu: false });
  assert.deepEqual(resoudreLeChoix(null, depot({ enVol: [demande] })), { choix: selection('demande'), source: 'publication', nonLu: false });
  assert.deepEqual(resoudreLeChoix(null, depot({})), { choix: null, source: 'defaut', nonLu: false });
  assert.deepEqual(resoudreLeChoix(null, depot({ surLaBase: version(publie(null), null) })), { choix: null, source: 'defaut', nonLu: false });
});

test('la publication la plus récente donne le choix : demande ouverte ou dernière version de l’historique', () => {
  const ancienne = version(publie(selection('historique')), '2026-12-01T00:00:00Z');
  const recente = enVol(publie(selection('demande')), '2026-12-02T00:00:00Z');
  assert.equal(resoudreLeChoix(null, depot({ enVol: [recente], historique: { etat: 'lu', derniereVersion: ancienne } })).choix?.collections[0].prefixe, 'demande');
  const demandeAncienne = enVol(publie(selection('demande')), '2026-11-01T00:00:00Z');
  assert.equal(resoudreLeChoix(null, depot({ enVol: [demandeAncienne], historique: { etat: 'lu', derniereVersion: ancienne } })).choix?.collections[0].prefixe, 'historique');
});

test('un dépôt dont le fichier a été supprimé donne le choix de sa dernière version', () => {
  const supprime = depot({ surLaBase: null, historique: { etat: 'lu', derniereVersion: version(publie(selection('supprime')), '2026-12-01T00:00:00Z') } });
  assert.deepEqual(resoudreLeChoix(null, supprime), { choix: selection('supprime'), source: 'publication', nonLu: false });
});

test('un dépôt non lu rend le choix non lu, sauf quand le poste a un choix', () => {
  assert.deepEqual(resoudreLeChoix(null, { etat: 'non-lu', raison: 'refus' }), { choix: null, source: 'defaut', nonLu: true });
  assert.equal(resoudreLeChoix(selection('poste'), { etat: 'non-lu', raison: 'refus' }).nonLu, false);
});

test('l’export local n’est jamais non lu', () => {
  assert.deepEqual(resoudreLeChoix(null, { etat: 'local' }), { choix: null, source: 'defaut', nonLu: false });
  assert.deepEqual(resoudreLeChoix(selection('poste'), { etat: 'local' }), { choix: selection('poste'), source: 'poste', nonLu: false });
});

test('un fichier supprimé, sans demande ouverte, dont l’historique est refusé : non lu sur un poste sans choix', () => {
  const refuse = depot({ historique: { etat: 'non-lu', raison: 'refus' } });
  assert.equal(resoudreLeChoix(null, refuse).nonLu, true);
  assert.equal(resoudreLeChoix(selection('poste'), refuse).nonLu, false);
  // Un fichier sur la base, ou une demande ouverte, dit encore ce qui a été publié.
  assert.deepEqual(resoudreLeChoix(null, { ...refuse, surLaBase: version(publie(selection('base')), null) }), { choix: selection('base'), source: 'publication', nonLu: false });
  assert.equal(resoudreLeChoix(null, { ...refuse, enVol: [enVol(publie(null), '2026-12-01T00:00:00Z')] }).nonLu, false);
});

test('le choix rangé se relit tel quel, par dépôt', async () => {
  stockage();
  assert.equal(await lireLeChoixDuPoste(cleDuDepot('github:o/r')), null);
  assert.equal(await rangerLeChoixDuPoste(cleDuDepot('github:o/r'), selection('a')), true);
  await rangerLeChoixDuPoste(cleDuDepot('gitlab:g/p'), selection('b'));
  assert.deepEqual(await lireLeChoixDuPoste(cleDuDepot('github:o/r')), selection('a'));
  assert.deepEqual(await lireLeChoixDuPoste(cleDuDepot('gitlab:g/p')), selection('b'));
});

test('deux fichiers en export local ne partagent ni choix ni base', async () => {
  stockage();
  const a = cleDuFichier('Fichier A', ['ka1', 'ka2']);
  const b = cleDuFichier('Fichier B', ['kb1']);
  await rangerLeChoixDuPoste(a, selection('a'));
  await rangerLeChoixDuPoste(b, selection('b'));
  await rangerLeDernierEnvoi(a, aplatiDe(2000), selection('a'), '2026-12-01T00:00:00Z');
  assert.deepEqual(await lireLeChoixDuPoste(a), selection('a'));
  assert.deepEqual(await lireLeChoixDuPoste(b), selection('b'));
  assert.equal((await lireLeDernierEnvoi(a))?.date, '2026-12-01T00:00:00Z');
  assert.equal(await lireLeDernierEnvoi(b), null);
});

test('deux fichiers homonymes aux exclusions différentes gardent chacun leur choix et leur base', async () => {
  stockage();
  const original = cleDuFichier('Design system', ['k1', 'k2']);
  const homonyme = cleDuFichier('Design system', ['z1', 'z2']);
  await rangerLeChoixDuPoste(original, selection('original', true));
  await rangerLeChoixDuPoste(homonyme, selection('homonyme', false));
  await rangerLeDernierEnvoi(original, aplatiDe(2000), selection('original'), null);
  await rangerLeDernierEnvoi(homonyme, aplatiDe(3000), selection('homonyme', false), null);
  assert.deepEqual(await lireLeChoixDuPoste(original), selection('original', true));
  assert.deepEqual(await lireLeChoixDuPoste(homonyme), selection('homonyme', false));
  assert.equal((await lireLeDernierEnvoi(original))?.choix.collections[0].prefixe, 'original');
  assert.equal((await lireLeDernierEnvoi(homonyme))?.choix.collections[0].prefixe, 'homonyme');
  // Un fichier dont aucune `key` ne se retrouve est ignoré, même sous le même nom.
  assert.equal(await lireLeChoixDuPoste(cleDuFichier('Design system', ['autre'])), null);
});

test('un fichier renommé repart de l’état par défaut', async () => {
  stockage();
  const avant = cleDuFichier('Ancien nom', ['k1']);
  await rangerLeChoixDuPoste(avant, selection('a'));
  await rangerLeDernierEnvoi(avant, aplatiDe(2000), selection('a'), null);
  const apres = cleDuFichier('Nouveau nom', ['k1']);
  assert.equal(await lireLeChoixDuPoste(apres), null);
  assert.equal(await lireLeDernierEnvoi(apres), null);
});

test('un aplati de plus de 1 Mo ne se range pas, et l’envoi le dit', async () => {
  stockage();
  const cle = cleDuDepot('github:o/r');
  await rangerLeDernierEnvoi(cle, aplatiDe(2000), selection('a'), '2026-12-01T00:00:00Z');
  const resultat = await rangerLeDernierEnvoi(cle, aplatiDe(PLAFOND_D_UN_APLATI + 5000), selection('b'), '2026-12-02T00:00:00Z');
  assert.equal(resultat, 'trop-grand');
  const envoi = await lireLeDernierEnvoi(cle);
  assert.equal(envoi?.aplati, null);
  assert.equal(envoi?.tropGrand, true);
  assert.equal(envoi?.choix.collections[0].prefixe, 'b');
});

test('les aplatis rangés ne dépassent pas 2 Mo en tout : le plus ancien sort', async () => {
  const valeurs = stockage();
  const gros = () => aplatiDe(PLAFOND_D_UN_APLATI - 20000);
  await rangerLeDernierEnvoi(cleDuDepot('github:a/a'), gros(), selection('a'), null, 1);
  await rangerLeDernierEnvoi(cleDuDepot('github:b/b'), gros(), selection('b'), null, 2);
  assert.notEqual(await lireLeDernierEnvoi(cleDuDepot('github:a/a')), null);
  await rangerLeDernierEnvoi(cleDuDepot('github:c/c'), gros(), selection('c'), null, 3);
  assert.equal(await lireLeDernierEnvoi(cleDuDepot('github:a/a')), null);
  assert.notEqual(await lireLeDernierEnvoi(cleDuDepot('github:b/b')), null);
  assert.notEqual(await lireLeDernierEnvoi(cleDuDepot('github:c/c')), null);
  const table = valeurs.get('derniersEnvoisDesTokens') as Record<string, Array<{ taille: number }>>;
  const total = Object.values(table).flat().reduce((somme, { taille }) => somme + taille, 0);
  assert.ok(total <= PLAFOND_DES_APLATIS);
});

test('un stockage plein n’empêche pas d’enregistrer un dépôt', async () => {
  const valeurs = stockage({ depots: [] }, ['derniersEnvoisDesTokens', 'choixDesTokens']);
  assert.equal(await rangerLeDernierEnvoi(cleDuDepot('github:o/r'), aplatiDe(2000), selection('a'), null), 'plein');
  assert.equal(await rangerLeChoixDuPoste(cleDuDepot('github:o/r'), selection('a')), false);
  const { id } = await enregistrerDepot({ repoUrl: 'https://github.com/mon-org/design-system-v3', baseBranch: 'main', jeton: 'ghp_a' }, null);
  assert.equal(id, 'github:mon-org/design-system-v3');
  assert.equal((valeurs.get('depots') as unknown[]).length, 1);
});

test('une valeur de stockage illisible se lit comme un poste sans choix', async () => {
  stockage({ choixDesTokens: 'illisible', derniersEnvoisDesTokens: { 'github:o/r': [{ ecritLe: 1, collections: null, choix: 3 }] } });
  assert.equal(await lireLeChoixDuPoste(cleDuDepot('github:o/r')), null);
  assert.equal(await lireLeDernierEnvoi(cleDuDepot('github:o/r')), null);
});

test('la publication rend la date de création de la demande, ou rien quand la forge n’en rend pas', async () => {
  const forge = forgeEnMemoire({ main: {} });
  const artefact = { kind: 'tokens' as const, filename: 'tokens.json', content: publie(null), warnings: [] };
  forge.publier = async () => ({ url: 'https://exemple/1', creeeLe: '2026-12-03T10:00:00Z' });
  const avecDate = await publishArtifact(forge, artefact);
  assert.ok(avecDate.status === 'created');
  assert.equal(avecDate.creeeLe, '2026-12-03T10:00:00Z');
  forge.publier = async () => ({ url: 'https://exemple/2', creeeLe: null });
  const sansDate = await publishArtifact(forge, artefact);
  assert.ok(sansDate.status === 'created');
  assert.equal(sansDate.creeeLe, null);
});

test('une publication inchangée prend la date de la source identique', async () => {
  const contenu = publie(null);
  const demande = [{ branche: 'ucm-exporter/export-tokens-x', url: 'https://exemple/d', creeeLe: '2026-12-04T00:00:00Z' }];
  const surDemande = forgeEnMemoire({ main: {}, 'ucm-exporter/export-tokens-x': { 'tokens.json': contenu } }, demande);
  const identique = await publishArtifact(surDemande, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] });
  assert.ok(identique.status === 'unchanged');
  assert.equal(identique.creeeLe, '2026-12-04T00:00:00Z');
  const historique = { 'tokens.json': { contenu, version: {}, creeeLe: '2026-12-05T00:00:00Z' } };
  const surBase = forgeEnMemoire({ main: { 'tokens.json': contenu } }, [], undefined, historique);
  const base = await publishArtifact(surBase, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] });
  assert.ok(base.status === 'unchanged');
  assert.equal(base.creeeLe, '2026-12-05T00:00:00Z');
});

test('P52 4.2 le réglage des fichiers pour le code se range par dépôt, éteint tant qu’il n’est pas écrit', async () => {
  const valeurs = stockage();
  const a = cleDuDepot('github:acme/a');
  const b = cleDuDepot('github:acme/b');
  assert.deepEqual(await lireLeReglageDesSorties(a), REGLAGE_DU_PLUGIN_PAR_DEFAUT);
  assert.equal(REGLAGE_DU_PLUGIN_PAR_DEFAUT.actif, false);
  const reglage = { actif: true, format: 'json', decoupage: 'fichier-unique', dossier: 'src/valeurs' } as const;
  assert.deepEqual(await ecrireLeReglageDesSorties(a, reglage), { etat: 'range' });
  assert.deepEqual(await lireLeReglageDesSorties(a), reglage);
  assert.deepEqual(await lireLeReglageDesSorties(b), REGLAGE_DU_PLUGIN_PAR_DEFAUT, 'un autre dépôt garde le sien');
  await ecrireLeReglageDesSorties(b, { ...reglage, actif: false, format: 'typescript' });
  assert.equal((await lireLeReglageDesSorties(a)).format, 'json');
  assert.equal(JSON.stringify([...valeurs.keys()]).includes('sortiesDesTokens'), true);
});

test('P52 4.2 un réglage que le kit refuserait ne s’écrit pas et nomme ses champs', async () => {
  const valeurs = stockage();
  const cle = cleDuDepot('github:acme/a');
  const bon = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } as const;
  for (const [reglage, champs] of [
    [{ ...bon, dossier: '../dehors' }, ['dossier']],
    [{ ...bon, dossier: 'src/tokens/' }, ['dossier']],
    [{ ...bon, format: 'css' }, ['format']],
    [{ ...bon, decoupage: 'collection', dossier: '' }, ['decoupage', 'dossier']],
    [{ ...bon, actif: 'oui' }, ['actif']],
  ] as const) {
    assert.deepEqual(await ecrireLeReglageDesSorties(cle, reglage as never), { etat: 'invalide', champs });
  }
  assert.equal(valeurs.size, 0);
});

test('P52 4.2 un stockage qui refuse l’écriture ou rend une valeur illisible laisse le réglage éteint', async () => {
  const cle = cleDuDepot('github:acme/a');
  stockage({}, ['sortiesDesTokens']);
  assert.deepEqual(await ecrireLeReglageDesSorties(cle, { ...REGLAGE_DU_PLUGIN_PAR_DEFAUT, actif: true }), { etat: 'plein' });
  stockage({ sortiesDesTokens: { 'github:acme/a': [{ reglage: { actif: 'oui' }, collections: null, ecritLe: 1 }] } });
  assert.deepEqual(await lireLeReglageDesSorties(cle), REGLAGE_DU_PLUGIN_PAR_DEFAUT);
  stockage({ sortiesDesTokens: 'illisible' });
  assert.deepEqual(await lireLeReglageDesSorties(cle), REGLAGE_DU_PLUGIN_PAR_DEFAUT);
});

test('P52 4.2 le dernier envoi garde les fichiers sortis, et un envoi d’avant les sorties n’en a pas', async () => {
  stockage();
  const cle = cleDuDepot('github:acme/a');
  await rangerLeDernierEnvoi(cle, aplatiDe(2000), selection('a'), null, undefined, ['src/tokens/color.json']);
  assert.deepEqual((await lireLeDernierEnvoi(cle))?.sortis, ['src/tokens/color.json']);
  await rangerLeDernierEnvoi(cle, aplatiDe(2000), selection('a'), null);
  assert.equal((await lireLeDernierEnvoi(cle))?.sortis, undefined);
  stockage({ derniersEnvoisDesTokens: { 'github:acme/a': [{ choix: selection('a'), date: null, aplati: null, tropGrand: false, taille: 0, sortis: [1], collections: null, ecritLe: 1 }] } });
  assert.equal((await lireLeDernierEnvoi(cle))?.sortis, undefined, 'une liste illisible est ignorée');
});
