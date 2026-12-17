/**
 * Le Worker des tokens rend ce que le sandbox calcule (P48, 2.2). Le test appelle le gestionnaire de messages du Worker dans le processus,
 * sans vrai Worker : chaque requête passe par JSON comme par `postMessage`, et la lecture par `serialiserLInstantane` puis
 * `rehydraterLInstantane`. La référence est la suite d'appels du sandbox avant P48 2.3 à chaque case,
 * puis à Publier (`lireEtVerifierLesTokens`), sur la lecture gardée : vue, contenu construit, changements, annonce, verdict.
 * Le démarrage dans Chromium est dans `tests/interface/calculDesTokens.test.mjs`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import type { EtatDuChoix } from '../src/tokens/choix';
import { cocherUneCollection, cocherUneLibrary, cocherUnMode, rangerLeChoix, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import type { ContratsCitantLesTokens } from '../src/tokens/contratsCitantLesTokens';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';
import { annonceDuFormat } from '../src/tokens/exportTokens';
import type { LectureDesVariables } from '../src/tokens/exportTokens';
import { instantaneDeLaLecture, rehydraterLInstantane, serialiserLInstantane } from '../src/tokens/instantane';
import { aplatirLeContenu } from '../src/tokens/rangement';
import type { EnvoiRange } from '../src/tokens/rangement';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import type { DepotLu, EtatDuDepot } from '../src/depot';
import type { SortiesDuDepot } from '../src/tokens/sorties';
import { ENTETE_ATTENDUE, lecturePropre } from './aides/sortiesDesTokens';
import type { RequeteDeTokens, ReponseDeTokens, ReponseDuTravailleurDeTokens } from '../src/messages';
import { creerAtelierDeTokens } from '../src/ui/calculDesTokensAtelier';
import { creerCalculateurDeTokens } from '../src/ui/calculDesTokens';
import { remplaceLaDemande } from '../src/ui/calculDesTokensRemplacement';
import { servirLesCalculsDeTokens } from '../src/ui/calculDesTokensWorker';
import { mulberry32 as generateur } from '../../kit/tests/stress/commun/prng';
import { fichierDeVariables, stylesLocaux } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { tiree } from './aides/equivalenceDeLExport';

/* ---------- La référence : ce que le sandbox calcule pour une case et pour Publier ---------- */

function calculDuSandbox(lecture: LectureDesVariables, choix: EtatDuChoix, depot: EtatDuDepot, envoi: EnvoiRange | null, contrats?: ContratsCitantLesTokens) {
  const vue = vueDuChoix(lecture, choix);
  const construit = construireLeContenu(lecture, choix, depot, envoi?.sortis);
  const aplati = construit.contenu === null ? null : aplatirLeContenu(construit.contenu);
  const base = aplati === null ? null : { aplati, jumeau: construit.verdict?.jumeau ?? null };
  const changements = base ? changementsDuContenu(base.aplati, depot, base.jumeau, envoi, contrats) : null;
  const annonce = construit.contenu === null ? null : annonceDuFormat(construit.contenu);
  return { vue, construit, changements, annonce, base };
}

/* ---------- Un Worker sans Worker : son gestionnaire de messages, appelé dans le processus ---------- */

type Horloge = 'demande' | 'generation' | 'recuA' | 'calculDebutA' | 'calculFinA';
const sansHorloge = <T extends object>(reponse: T): Omit<T, Horloge> => {
  const { demande: _d, generation: _g, recuA: _r, calculDebutA: _s, calculFinA: _f, ...reste } = reponse as T & Record<Horloge, unknown>;
  return reste as Omit<T, Horloge>;
};

function portee(options: Parameters<typeof servirLesCalculsDeTokens>[1] = {}) {
  const envoyees: ReponseDuTravailleurDeTokens[] = [];
  const objet = {
    postMessage: (message: ReponseDuTravailleurDeTokens) => { envoyees.push(JSON.parse(JSON.stringify(message))); },
    onmessage: null as null | ((evenement: { data: RequeteDeTokens }) => void),
  };
  servirLesCalculsDeTokens(objet, options);
  /** La requête passe par JSON, comme par `postMessage` ; rend les réponses que le Worker a envoyées depuis. */
  const envoyer = (requete: RequeteDeTokens): ReponseDuTravailleurDeTokens[] => {
    const avant = envoyees.length;
    objet.onmessage!({ data: JSON.parse(JSON.stringify(requete)) });
    return envoyees.slice(avant);
  };
  return { envoyees, envoyer };
}

type ReponseServie = Exclude<ReponseDuTravailleurDeTokens, { type: 'demarre' }>;
/** Les réponses du Worker à des requêtes, sans son annonce de démarrage, en couples (type, demande). */
const servies = (reponses: ReponseDuTravailleurDeTokens[]) => reponses.filter((reponse): reponse is ReponseServie => reponse.type !== 'demarre').map((reponse) => [reponse.type, reponse.demande] as const);

/** La réponse du Worker à une requête, sous la forme d'une seule réponse du type attendu. */
function repondre(worker: ReturnType<typeof portee>, requete: RequeteDeTokens, type: string) {
  const reponses = worker.envoyer(requete);
  assert.equal(reponses.length, 1, `une réponse à ${requete.type}`);
  const [reponse] = reponses;
  assert.equal(reponse.type, type, `la réponse à ${requete.type}`);
  if (reponse.type !== 'demarre') assert.deepEqual([reponse.demande, reponse.generation], [requete.demande, requete.generation]);
  return reponse as Exclude<ReponseDuTravailleurDeTokens, { type: 'demarre' }>;
}

/* ---------- Les fichiers, les dépôts, les choix ---------- */

type Cas = { nom: string; lecture: LectureDesVariables; choix: EtatDuChoix[]; allegee?: boolean };

function casDeFichier(nom: string, fichier: ReturnType<typeof fichierDeVariables>, distant: Partial<LectureDesVariables>, tirages: number, graine: number): Cas {
  avecDesCles(fichier);
  const lecture = instantaneDeLaLecture(lectureDuFichier(fichier, distant));
  const releve = releverLesCollections(lecture);
  const depart = rapprocherLeChoix(releve, null);
  const hasard = generateur(graine);
  const choix = [depart];
  const [premiere] = releve.collections;
  choix.push(cocherUneCollection(depart, premiere.id, false));
  const autreMode = premiere.modes.find(({ modeId }) => modeId !== premiere.modeParDefaut);
  if (autreMode) choix.push(cocherUnMode(depart, premiere.id, autreMode.name, false, releve));
  let cochee = depart;
  for (const { key } of depart.libraries) cochee = cocherUneLibrary(cochee, key, true);
  choix.push(cochee);
  for (let i = 0; i < tirages; i++) choix.push(tiree({ releve, depart }, hasard));
  return { nom, lecture, choix };
}

const petite = () => { const f = fichierDeTaille({ parCollection: 60 }); return casDeFichier('fichierDeTaille réduit', f.fichier, f, 8, 20261211); };
/** Les 3 000 variables : le premier choix et la library cochée, car chaque verdict relit tout le fichier. */
const grande = () => {
  const f = fichierDeTaille();
  const cas = casDeFichier('fichierDeTaille', f.fichier, f, 0, 20261212);
  return { ...cas, choix: [cas.choix[0], cas.choix[cas.choix.length - 1]], allegee: true };
};
const inventee = () => casDeFichier('fichierDeVariables', fichierDeVariables(), {}, 3, 20261213);

/** Un dépôt lu dont le fichier de base porte `contenu` : le contenu identique donne « rien à publier », un autre donne des changements. */
function depotLu(contenu: string | null, sorties?: SortiesDuDepot): DepotLu {
  return {
    etat: 'lu', layout: {} as DepotLu['layout'], path: 'tokens.json', ouLaBase: 'branche main',
    surLaBase: contenu === null ? null : { contenu, version: {} as never }, enVol: [], historique: { etat: 'lu', derniereVersion: null },
    ...(sorties ? { sorties } : {}),
  };
}

/** Les sorties réglées par le plugin, avec un fichier TypeScript marqué et un JSON que la dernière publication a sorti : deux retraits possibles. */
const SORTIES: SortiesDuDepot = {
  provenance: 'plugin',
  reglagePlugin: { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' },
  reglages: [{ format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' }],
  champsInvalides: [],
  existants: [
    { chemin: 'src/tokens/ancien.ts', contenu: `${ENTETE_ATTENDUE}\nexport const ancien = {} as const;\n`, version: { sha: 'a' } },
    { chemin: 'src/tokens/ancien.json', contenu: '{}\n', version: { sha: 'b' } },
  ],
};

/** Les dépôts et les derniers envois que chaque cas éprouve, construits d'après le contenu du premier et du dernier choix. */
function situations(cas: Cas): { nom: string; depot: EtatDuDepot; envoi: EnvoiRange | null }[] {
  const contenuDe = (choix: EtatDuChoix) => construireLeContenu(cas.lecture, choix, { etat: 'local' }).contenu;
  const premier = contenuDe(cas.choix[0]);
  const autre = contenuDe(cas.choix[cas.choix.length - 1]);
  const aplatiDeLAutre = autre === null ? null : aplatirLeContenu(autre);
  const envoi: EnvoiRange = { choix: rangerLeChoix(cas.choix[cas.choix.length - 1]), date: null, aplati: aplatiDeLAutre, tropGrand: false, taille: 10 };
  const toutes = [
    { nom: 'export local', depot: { etat: 'local' }, envoi: null },
    { nom: 'dépôt non lu', depot: { etat: 'non-lu', raison: 'refusé' }, envoi },
    { nom: 'dépôt sans fichier', depot: depotLu(null), envoi },
    { nom: 'base identique au premier choix', depot: depotLu(premier), envoi: null },
    { nom: 'base du dernier choix', depot: depotLu(autre), envoi },
    { nom: 'sorties réglées', depot: depotLu(autre, SORTIES), envoi: { ...envoi, sortis: ['src/tokens/ancien.json'] } },
  ] as { nom: string; depot: EtatDuDepot; envoi: EnvoiRange | null }[];
  return cas.allegee ? [toutes[0], toutes[4], toutes[5]] : toutes;
}

const CONTRATS: ContratsCitantLesTokens = { etat: 'arretee', cause: 'plafond' };

/* ---------- 1. Parité ---------- */

for (const faire of [petite, inventee, grande]) {
  const cas = faire();
  test(`parité : chaque réponse du Worker égale le calcul du sandbox sur ${cas.nom}`, () => {
    let demande = 0;
    let generation = 0;
    let comparees = 0;
    for (const { nom, depot, envoi } of situations(cas)) {
      const worker = portee();
      generation += 1;
      repondre(worker, { type: 'lecture', demande: ++demande, generation, instantane: serialiserLInstantane(cas.lecture), depot, envoi, contrats: undefined }, 'lue');
      for (const [rang, choix] of cas.choix.entries()) {
        const attendu = calculDuSandbox(cas.lecture, choix, depot, envoi);
        const contexte = `${nom}, choix ${rang}`;
        const vue = repondre(worker, { type: 'vue', demande: ++demande, generation, choix }, 'vue');
        assert.deepEqual(sansHorloge(vue), { type: 'vue', vue: attendu.vue }, `vue, ${contexte}`);
        const contenu = repondre(worker, { type: 'contenu', demande: ++demande, generation, choix }, 'contenu');
        assert.deepEqual(sansHorloge(contenu), { type: 'contenu', construit: attendu.construit, changements: attendu.changements, annonce: attendu.annonce }, `contenu, ${contexte}`);
        // Le verdict de Publier : l'empreinte du pied, puis une empreinte périmée, puis aucune.
        for (const empreinte of [attendu.construit.empreinte, 'empreinte-perimee', null]) {
          const verifie = repondre(worker, { type: 'verifier', demande: ++demande, generation, choix, empreinte }, 'verifie');
          assert.deepEqual(sansHorloge(verifie), { type: 'verifie', verdict: verifierLExport(cas.lecture, choix, empreinte, undefined, depot.etat === 'lu' ? depot.sorties : undefined) }, `verdict, ${contexte}, empreinte ${empreinte}`);
        }
        comparees += 1;
      }
    }
    assert.equal(comparees, situations(cas).length * cas.choix.length);
  });
}

/** Un fichier qui s'écrit, puis le même fichier refusé : le Worker rend ce que le sandbox calcule, sorties, points bloquants et constats à vérifier compris. */
for (const [nom, profil] of [['avec des fichiers de sortie', 'SRGB'], ['avec un refus du kit', 'DISPLAY_P3']] as const) {
  test(`parité : le contenu construit et le verdict du Worker égalent ceux du sandbox ${nom}`, () => {
    const lecture = lecturePropre(profil);
    const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
    const envoi: EnvoiRange = { choix: rangerLeChoix(choix), date: null, aplati: null, tropGrand: false, taille: 0, sortis: ['src/tokens/ancien.json'] };
    const worker = portee();
    repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(lecture), depot: depotLu(null, SORTIES), envoi }, 'lue');
    const attendu = calculDuSandbox(lecture, choix, depotLu(null, SORTIES), envoi);
    const contenu = repondre(worker, { type: 'contenu', demande: 2, generation: 1, choix }, 'contenu');
    assert.deepEqual(sansHorloge(contenu), { type: 'contenu', construit: attendu.construit, changements: attendu.changements, annonce: attendu.annonce });
    const { sorties, bloquants, aVerifier } = attendu.construit;
    if (profil === 'SRGB') {
      assert.deepEqual(sorties?.fichiers.map(({ chemin, etat }) => [chemin, etat]), [
        ['src/tokens/color.ts', 'nouveau'], ['src/tokens/dimension.ts', 'nouveau'], ['src/tokens/ancien.json', 'retrait'], ['src/tokens/ancien.ts', 'retrait'],
      ]);
      assert.deepEqual([bloquants, aVerifier], [[], []]);
    } else {
      assert.deepEqual(sorties?.fichiers, []);
      assert.deepEqual(bloquants, []);
      assert.equal(aVerifier.length, 2);
    }
    const verifie = repondre(worker, { type: 'verifier', demande: 3, generation: 1, choix, empreinte: attendu.construit.empreinte }, 'verifie');
    assert.deepEqual(sansHorloge(verifie), { type: 'verifie', verdict: verifierLExport(lecture, choix, attendu.construit.empreinte, undefined, SORTIES) });
    assert.equal((verifie as { verdict: { ok: boolean } }).verdict.ok, true, 'un refus du kit ne bloque pas Publier');
  });
}

test('parité : les changements se redessinent avec les contrats sans reconstruire le contenu', () => {
  const cas = petite();
  const { depot, envoi } = situations(cas)[4];
  const choix = cas.choix[0];
  const worker = portee();
  repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot, envoi }, 'lue');
  // Aucun contenu construit : rien à comparer, comme le sandbox sans `lu.base`.
  assert.deepEqual(sansHorloge(repondre(worker, { type: 'contrats', demande: 2, generation: 1, contrats: CONTRATS }, 'changements')), { type: 'changements', changements: null });
  repondre(worker, { type: 'contenu', demande: 3, generation: 1, choix }, 'contenu');
  const attendu = calculDuSandbox(cas.lecture, choix, depot, envoi, CONTRATS);
  assert.ok(attendu.changements?.contrats, 'la référence porte les contrats');
  assert.deepEqual(sansHorloge(repondre(worker, { type: 'contrats', demande: 4, generation: 1, contrats: CONTRATS }, 'changements')), { type: 'changements', changements: attendu.changements });
  // Une lecture portant déjà les contrats donne les mêmes changements à la construction.
  repondre(worker, { type: 'lecture', demande: 5, generation: 2, instantane: serialiserLInstantane(cas.lecture), depot, envoi, contrats: CONTRATS }, 'lue');
  const contenu = repondre(worker, { type: 'contenu', demande: 6, generation: 2, choix }, 'contenu');
  assert.deepEqual(sansHorloge(contenu), { type: 'contenu', construit: attendu.construit, changements: attendu.changements, annonce: attendu.annonce });
});

test('parité : un choix qui ne se construit pas rend un contenu nul, sans changements ni annonce', () => {
  const cas = petite();
  const toutDecoche = cas.choix[0].collections.reduce((etat, { id }) => cocherUneCollection(etat, id, false), cas.choix[0]);
  const attendu = calculDuSandbox(cas.lecture, toutDecoche, { etat: 'local' }, null);
  assert.equal(attendu.construit.contenu, null, 'la référence ne se construit pas');
  const worker = portee();
  repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'lue');
  const contenu = repondre(worker, { type: 'contenu', demande: 2, generation: 1, choix: toutDecoche }, 'contenu');
  assert.deepEqual(sansHorloge(contenu), { type: 'contenu', construit: attendu.construit, changements: null, annonce: null });
});

/* ---------- 2. Sérialisation ---------- */

test('sérialisation : la lecture rehydratée après JSON rend les mêmes résultats que la lecture du sandbox', () => {
  const cas = casDeFichier('styles locaux', { ...fichierDeVariables(), ...stylesLocaux() }, {}, 0, 20261214);
  const rehydratee = rehydraterLInstantane(JSON.parse(JSON.stringify(serialiserLInstantane(cas.lecture))));
  assert.deepEqual(rehydratee, cas.lecture);
  const worker = portee();
  repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'lue');
  assert.ok(rehydratee.variablesIllisibles instanceof Set && rehydratee.liaisonsDesTextStyles.parFontFamily instanceof Set, 'les quatre ensembles sont rendus');
  for (const choix of cas.choix) {
    const attendu = calculDuSandbox(cas.lecture, choix, { etat: 'local' }, null);
    const contenuWorker = repondre(worker, { type: 'contenu', demande: 2, generation: 1, choix }, 'contenu');
    assert.deepEqual(sansHorloge(contenuWorker), { type: 'contenu', construit: attendu.construit, changements: attendu.changements, annonce: attendu.annonce });
    assert.deepEqual(vueDuChoix(rehydratee, choix), vueDuChoix(cas.lecture, choix));
    const contenu = construireLeContenu(rehydratee, choix, { etat: 'local' });
    assert.deepEqual(contenu, construireLeContenu(cas.lecture, choix, { etat: 'local' }));
    assert.deepEqual(verifierLExport(rehydratee, choix, contenu.empreinte), verifierLExport(cas.lecture, choix, contenu.empreinte));
  }
});

test('les composés de format 4 rendent les mêmes octets dans le Worker et le sandbox', () => {
  const styles = stylesLocaux();
  Object.assign(styles.textStyles[0], { fontName: { family: 'Orbe', style: 'Bold ' }, boundVariables: {},
    lineHeight: { unit: 'PIXELS', value: 24 } });
  styles.effectStyles[0].effects = [styles.effectStyles[0].effects[0]];
  Object.assign(styles.effectStyles[0].effects[0], { boundVariables: {} });
  Object.assign(styles.paintStyles[0].paints[0], { opacity: 1 });
  Object.assign((styles.paintStyles[0].paints[0] as GradientPaint).gradientStops[0], { boundVariables: {} });
  const cas = casDeFichier('composés inventés', { ...fichierDeVariables(), ...styles }, {}, 0, 20261215);
  const choix = cas.choix[0];
  const attendu = construireLeContenu(cas.lecture, choix, { etat: 'local' });
  assert.ok(attendu.contenu);
  const document = JSON.parse(attendu.contenu);
  assert.equal(document.styles.typography.texte.corps.$value.fontWeight, 700);
  assert.ok(document.styles.shadow.effet.carte);
  assert.ok(document.styles.gradient.peinture.fond);
  const worker = portee();
  repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'lue');
  const reponse = repondre(worker, { type: 'contenu', demande: 2, generation: 1, choix }, 'contenu');
  assert.ok(reponse.type === 'contenu');
  assert.equal(reponse.construit.contenu, attendu.contenu);
  assert.deepEqual(reponse.construit, attendu);
});

test('sérialisation : chaque réponse du Worker passe par JSON sans perte', () => {
  const cas = petite();
  const { depot, envoi } = situations(cas)[4];
  const atelier = creerAtelierDeTokens();
  atelier.servir({ type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot, envoi });
  for (const choix of cas.choix) {
    for (const requete of [
      { type: 'vue', demande: 2, generation: 1, choix },
      { type: 'contenu', demande: 3, generation: 1, choix },
      { type: 'verifier', demande: 4, generation: 1, choix, empreinte: 'x' },
    ] as RequeteDeTokens[]) {
      const resultat = atelier.servir(requete);
      assert.deepEqual(JSON.parse(JSON.stringify(resultat)), resultat, requete.type);
    }
  }
});

/* ---------- 3. Génération et remplacement ---------- */

test(`génération : une requête d'une autre génération que la lecture gardée reçoit « perimee »`, () => {
  const cas = petite();
  const choix = cas.choix[0];
  const worker = portee();
  repondre(worker, { type: 'vue', demande: 1, generation: 1, choix }, 'perimee');
  repondre(worker, { type: 'lecture', demande: 2, generation: 2, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'lue');
  repondre(worker, { type: 'contenu', demande: 3, generation: 1, choix }, 'perimee');
  repondre(worker, { type: 'verifier', demande: 4, generation: 3, choix, empreinte: null }, 'perimee');
  repondre(worker, { type: 'contrats', demande: 5, generation: 1, contrats: CONTRATS }, 'perimee');
  repondre(worker, { type: 'vue', demande: 6, generation: 2, choix }, 'vue');
  // Une lecture plus ancienne que celle que le Worker garde ne la remplace pas.
  repondre(worker, { type: 'lecture', demande: 7, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'perimee');
  repondre(worker, { type: 'vue', demande: 8, generation: 2, choix }, 'vue');
});

test('génération : le Worker garde une seule lecture, la mémoire de la lecture sert d\'une requête à l\'autre', () => {
  const cas = petite();
  const choix = cas.choix[0];
  const atelier = creerAtelierDeTokens();
  atelier.servir({ type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null });
  const premiere = atelier.servir({ type: 'contenu', demande: 2, generation: 1, choix });
  const seconde = atelier.servir({ type: 'contenu', demande: 3, generation: 1, choix });
  assert.deepEqual(seconde, premiere);
  // Le verdict d'une même lecture, d'un même choix et d'une même empreinte est rendu par la mémoire : le même objet.
  const empreinte = premiere.type === 'contenu' ? premiere.construit.empreinte : null;
  const verifie = atelier.servir({ type: 'verifier', demande: 4, generation: 1, choix, empreinte });
  assert.equal(atelier.servir({ type: 'verifier', demande: 5, generation: 1, choix, empreinte }).type, 'verifie');
  assert.equal(verifie.type, 'verifie');
  // Une lecture de la génération suivante vide la lecture précédente.
  atelier.servir({ type: 'lecture', demande: 6, generation: 2, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null });
  assert.equal(atelier.servir({ type: 'vue', demande: 7, generation: 1, choix }).type, 'perimee');
});

test('remplacement : une nouvelle demande de même sorte remplace celle qui attend, une lecture remplace les générations plus anciennes', () => {
  const r = (type: RequeteDeTokens['type'], generation: number) => ({ type, generation });
  assert.equal(remplaceLaDemande(r('contenu', 1), r('contenu', 1)), true);
  assert.equal(remplaceLaDemande(r('vue', 1), r('vue', 1)), true);
  assert.equal(remplaceLaDemande(r('lecture', 2), r('contenu', 1)), true);
  assert.equal(remplaceLaDemande(r('lecture', 2), r('verifier', 1)), true);
  assert.equal(remplaceLaDemande(r('lecture', 2), r('lecture', 2)), true);
  assert.equal(remplaceLaDemande(r('lecture', 2), r('vue', 2)), false, 'une requête de la même génération ne perd pas sa lecture');
  assert.equal(remplaceLaDemande(r('contenu', 1), r('vue', 1)), false);
  assert.equal(remplaceLaDemande(r('contenu', 1), r('verifier', 1)), false, 'Publier n\'est jamais remplacé par une case');
  assert.equal(remplaceLaDemande(r('verifier', 1), r('verifier', 1)), false);
  assert.equal(remplaceLaDemande(r('contrats', 1), r('contenu', 1)), false);
});

test('file du Worker : la lecture passe avant le reste, la vue avant le contenu, un contenu plus récent remplace le contenu en attente', () => {
  const cas = petite();
  const [choix, autre] = cas.choix;
  const taches: (() => void)[] = [];
  const worker = portee({ differer: (rappel) => { taches.push(rappel); } });
  const vider = () => { while (taches.length > 0) taches.shift()!(); };
  const lecture = { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null } as const;
  // Le sandbox envoie le contenu avant que le Worker ait servi la lecture : l'ordre d'arrivée ne décide pas.
  worker.envoyer({ type: 'contenu', demande: 2, generation: 1, choix });
  worker.envoyer({ type: 'contenu', demande: 3, generation: 1, choix: autre });
  worker.envoyer({ type: 'vue', demande: 4, generation: 1, choix: autre });
  worker.envoyer(lecture);
  vider();
  const rendues = servies(worker.envoyees);
  assert.deepEqual(rendues, [['lue', 1], ['vue', 4], ['contenu', 3]]);
  // Une lecture plus récente retire du Worker les requêtes de la génération précédente qui attendent encore.
  worker.envoyer({ type: 'contenu', demande: 5, generation: 1, choix });
  worker.envoyer({ type: 'verifier', demande: 6, generation: 1, choix, empreinte: null });
  worker.envoyer({ ...lecture, demande: 7, generation: 2 });
  worker.envoyer({ type: 'vue', demande: 8, generation: 2, choix });
  vider();
  assert.deepEqual(servies(worker.envoyees).slice(rendues.length), [['lue', 7], ['vue', 8]]);
  // Publier (verifier) ne se perd pas pour un contenu plus récent de la même génération.
  worker.envoyer({ type: 'verifier', demande: 9, generation: 2, choix, empreinte: null });
  worker.envoyer({ type: 'contenu', demande: 10, generation: 2, choix });
  vider();
  assert.deepEqual(servies(worker.envoyees).slice(-2), [['verifie', 9], ['contenu', 10]]);
});

test('file du Worker : une erreur du calcul rend « echec » et le Worker répond encore ensuite', () => {
  const cas = petite();
  const worker = portee();
  repondre(worker, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(cas.lecture), depot: { etat: 'local' }, envoi: null }, 'lue');
  // Un choix illisible : le calcul lève, le Worker rend « echec ».
  repondre(worker, { type: 'vue', demande: 2, generation: 1, choix: {} as EtatDuChoix }, 'echec');
  repondre(worker, { type: 'vue', demande: 3, generation: 1, choix: cas.choix[0] }, 'vue');
});

/* ---------- Le client : générations, remplacement et replis, avec un faux Worker ---------- */

type Reponse = Exclude<ReponseDuTravailleurDeTokens, { type: 'demarre' }>;

function fauxTravailleur() {
  const recues: RequeteDeTokens[] = [];
  const faux = {
    postMessage: (message: RequeteDeTokens) => { recues.push(message); },
    terminate: () => {},
    onmessage: null as null | ((evenement: { data: Reponse | { type: 'demarre' } }) => void),
    onerror: null as null | ((evenement: unknown) => void),
    onmessageerror: null as null | ((evenement: unknown) => void),
  };
  const dire = (reponse: Reponse | { type: 'demarre' }) => faux.onmessage!({ data: reponse });
  return { faux, recues, dire };
}
const horloge = { recuA: 1, calculDebutA: 2, calculFinA: 3 };
const lectureDeClient = (demande: number, generation: number): RequeteDeTokens => ({ type: 'lecture', demande, generation, instantane: {} as never, depot: { etat: 'local' }, envoi: null });

function calculateur(fabriquer?: () => ReturnType<typeof fauxTravailleur>['faux'] | null) {
  const rendues: ReponseDeTokens[] = [];
  const client = creerCalculateurDeTokens({
    rendre: (reponse) => rendues.push(reponse),
    fabriquer: fabriquer as never,
    planifier: () => () => {},
  });
  return { client, rendues };
}

function clientDemarre() {
  const t = fauxTravailleur();
  const { client, rendues } = calculateur(() => t.faux);
  client.demarrer();
  t.dire({ type: 'demarre' });
  return { t, client, rendues };
}

test(`client : une réponse d'une génération périmée est ignorée, celle de la génération courante est rendue avec sa mesure`, () => {
  const cas = petite();
  const { t, client, rendues } = clientDemarre();
  client.recevoir(lectureDeClient(1, 1));
  client.recevoir({ type: 'contenu', demande: 2, generation: 1, choix: {} as never });
  // La lecture suivante rend la génération 1 périmée : sa réponse n'arrive jamais à l'appelant.
  client.recevoir(lectureDeClient(3, 2));
  t.dire({ type: 'contenu', demande: 2, generation: 1, construit: {} as never, changements: null, annonce: null, ...horloge });
  t.dire({ type: 'lue', demande: 1, generation: 1, releve: releverLesCollections(cas.lecture), etat: cas.choix[0], ...horloge });
  assert.deepEqual(rendues, []);
  t.dire({ type: 'lue', demande: 3, generation: 2, releve: releverLesCollections(cas.lecture), etat: cas.choix[0], ...horloge });
  assert.equal(rendues.length, 1);
  const [lue] = rendues as ReponseDeTokens[];
  assert.equal(lue.type, 'lue');
  assert.deepEqual([lue.demande, lue.generation], [3, 2]);
  assert.ok('mesure' in lue && lue.mesure.demarrage === false && lue.mesure.calculFinA === 3 && lue.mesure.travailleurRecuA === 1);
});

test('client : une demande « contenu » plus récente remplace celle qui attend, une vue et Publier se rendent', () => {
  const cas = petite();
  const { t, client, rendues } = clientDemarre();
  client.recevoir(lectureDeClient(1, 1));
  t.dire({ type: 'lue', demande: 1, generation: 1, releve: releverLesCollections(cas.lecture), etat: cas.choix[0], ...horloge });
  client.recevoir({ type: 'contenu', demande: 2, generation: 1, choix: {} as never });
  client.recevoir({ type: 'contenu', demande: 3, generation: 1, choix: {} as never });
  client.recevoir({ type: 'verifier', demande: 4, generation: 1, choix: {} as never, empreinte: null });
  t.dire({ type: 'contenu', demande: 2, generation: 1, construit: {} as never, changements: null, annonce: null, ...horloge });
  t.dire({ type: 'contenu', demande: 3, generation: 1, construit: {} as never, changements: null, annonce: 'DTCG', ...horloge });
  t.dire({ type: 'verifie', demande: 4, generation: 1, verdict: { ok: false, refus: 'x', points: [] }, ...horloge });
  assert.deepEqual(rendues.map((reponse) => [reponse.type, reponse.demande]), [['lue', 1], ['contenu', 3], ['verifie', 4]]);
  assert.equal(t.recues.length, 4, 'le Worker a reçu les quatre requêtes, la plus ancienne aussi');
  assert.ok('mesure' in rendues[0] && rendues[0].mesure.demarrage === true, 'la première requête a payé le démarrage');
});

test('client : « perimee » et « echec » du Worker pour la génération courante se rendent comme « non-calcule » (cause echec)', () => {
  const t = fauxTravailleur();
  const { client, rendues } = calculateur(() => t.faux);
  client.demarrer();
  t.dire({ type: 'demarre' });
  client.recevoir(lectureDeClient(1, 1));
  client.recevoir({ type: 'vue', demande: 2, generation: 1, choix: {} as never });
  client.recevoir({ type: 'contenu', demande: 3, generation: 1, choix: {} as never });
  t.dire({ type: 'perimee', demande: 2, generation: 1, ...horloge });
  t.dire({ type: 'echec', demande: 3, generation: 1, ...horloge });
  assert.deepEqual(rendues, [
    { type: 'non-calcule', demande: 2, generation: 1, requete: 'vue', cause: 'echec' },
    { type: 'non-calcule', demande: 3, generation: 1, requete: 'contenu', cause: 'echec' },
  ]);
});

test('client : sans Worker, chaque requête est rendue comme « non-calcule » avec sa cause (indisponible, demarrage, echec)', () => {
  const sans = calculateur(() => null);
  sans.client.recevoir({ type: 'contenu', demande: 1, generation: 1, choix: {} as never });
  assert.deepEqual(sans.rendues, [{ type: 'non-calcule', demande: 1, generation: 1, requete: 'contenu', cause: 'indisponible' }]);
  assert.equal(sans.client.disponible(), false);

  const t = fauxTravailleur();
  const plante = calculateur(() => t.faux);
  plante.client.demarrer();
  t.dire({ type: 'demarre' });
  plante.client.recevoir({ type: 'verifier', demande: 5, generation: 2, choix: {} as never, empreinte: 'a' });
  t.faux.onerror!(new Error('plantage'));
  assert.deepEqual(plante.rendues, [{ type: 'non-calcule', demande: 5, generation: 2, requete: 'verifier', cause: 'echec' }]);

  const muet = fauxTravailleur();
  const planifies: (() => void)[] = [];
  const rendues: ReponseDeTokens[] = [];
  const client = creerCalculateurDeTokens({ rendre: (r) => rendues.push(r), fabriquer: () => muet.faux as never, planifier: (rappel) => { planifies.push(rappel); return () => {}; } });
  client.recevoir({ type: 'vue', demande: 1, generation: 1, choix: {} as never });
  planifies.forEach((rappel) => rappel());
  assert.deepEqual(rendues, [{ type: 'non-calcule', demande: 1, generation: 1, requete: 'vue', cause: 'demarrage' }]);
});

/* ---------- 4. Le Worker n'appelle pas Figma ---------- */

test('le bundle du Worker ne contient ni l\'API figma ni le sandbox', async () => {
  const { metafile, outputFiles } = await build({
    entryPoints: ['src/ui/calculDesTokensWorker.ts'], bundle: true, format: 'iife', platform: 'browser', target: 'chrome80',
    write: false, minify: true, metafile: true, logLevel: 'silent', absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
  });
  const entrees = Object.keys(metafile.inputs);
  assert.ok(entrees.some((chemin) => chemin.endsWith('src/tokens/contenuConstruit.ts')), 'le bundle porte le calcul des tokens');
  for (const interdit of ['src/code.ts', 'src/entree.ts', 'src/banc/', 'composant/template/ecriture']) {
    assert.deepEqual(entrees.filter((chemin) => chemin.includes(interdit)), [], interdit);
  }
  const texte = outputFiles[0].text;
  assert.deepEqual(texte.match(/\bfigma\.(?!com)[a-zA-Z]+/g) ?? [], []);
});
