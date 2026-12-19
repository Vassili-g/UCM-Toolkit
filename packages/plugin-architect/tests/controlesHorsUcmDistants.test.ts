/**
 * P58 3.7, les contrôles d'un fichier hors UCM hors du sandbox. Sur une library inventée qui produit un constat de chaque contrôle (genres
 * physiques de C63, alias attendu, paires, couleur transparente, C95, style hors du jeu, texte avec espace), les constats que le Worker rend
 * égalent ceux des fonctions du kit appelées une à une, dans leur ordre : le travail passe par le port du sandbox, le client de l'écran et
 * `servirLesCalculs`, comme dans le plugin, avec une copie JSON à chaque pont. Le sandbox se replie sur son propre calcul sans Worker et après
 * chaque cause de repli, et `lire-structure` rend le même message des deux voies. Le journal note la voie, la cause du repli et les phases
 * `structure-*` que le lot 3.6 a ajoutées.
 */
import assert from 'node:assert/strict';
import { join, sep } from 'node:path';
import test from 'node:test';
import { buildSync } from 'esbuild';

import {
  controlerLesAliasAttendus, controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesGenresPhysiques, controlerLesJeuxDeStyles, controlerLesPairesDeGroupes, controlerLesStyles, styleADesChampsEnDur, styleADesLiaisonsAJuger,
  type CatalogueDeReference, type ChoixDePaire, type ChoixDesJeux, type Constat, type RegleDAlias, type StyleLocalLu, type VariableDuCatalogue,
} from '@ucm-kit/core/controles';

import { oublierLesPassagesDuModeTokens, passagesDuModeTokens, type PassageANoter } from '../src/lecture';
import type { PluginMessage } from '../src/messages';
import {
  estCalculDesNoms, estReponseDuCalculDesNoms, type MessageDeCalculDesNoms, type ReponseDuCalculDesNoms, type ResultatDuTravail,
} from '../src/messages/calculDesNoms';
import { creerAtelier } from '../src/nomenclature/atelier';
import { controlerHorsUcm, type EntreeHorsUcm } from '../src/nomenclature/controlesHorsUcm';
import { DELAI_DES_CONTROLES_DISTANTS, DEMANDES_DE_CONTROLE, creerControlesDistants } from '../src/nomenclature/controlesDistants';
import { creerPortDistant, type IssueDuCalculDistant, type PortDeCalculDistant } from '../src/nomenclature/distant';
import type { Contexte } from '../src/sandbox/contexte';
import { catalogueDeLaDerniereLectureLibre, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { creerCalculateurDeNoms, type TravailleurDeNoms } from '../src/ui/nomenclature/calculDesNoms';
import { servirLesCalculs, type ReponseDuTravailleur, type RequeteDuTravailleur } from '../src/ui/nomenclature/calculDesNomsWorker';
import { accesDeStructure } from './outils/accesDeStructure';

const parLePont = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur)) as T;
const texte = (valeur: unknown): string => JSON.stringify(valeur);

/** Un Worker relié à `servirLesCalculs` sans navigateur : chaque message traverse une copie JSON dans les deux sens. */
function travailleurRelie(): TravailleurDeNoms {
  const portee = {
    postMessage: (message: ReponseDuTravailleur) => { travailleur.onmessage?.({ data: parLePont(message) }); },
    onmessage: null as null | ((evenement: { data: RequeteDuTravailleur }) => void),
  };
  let demarre = false;
  const travailleur: TravailleurDeNoms = {
    postMessage(message) {
      if (!demarre) {
        demarre = true;
        servirLesCalculs(portee);
      }
      portee.onmessage?.({ data: parLePont(message) });
    },
    terminate() {},
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
  return travailleur;
}

/** Le sandbox, l'écran et le Worker reliés comme dans le plugin : le port envoie à l'écran, qui répond au port. */
function chaine() {
  const envoyes: MessageDeCalculDesNoms[] = [];
  const port = creerPortDistant({
    revision: () => 'r',
    envoyer: (message) => { envoyes.push(message); calculateur.recevoir(parLePont(message)); },
    planifier: () => () => {},
  });
  const calculateur = creerCalculateurDeNoms({
    envoyer: (reponse: ReponseDuCalculDesNoms) => { port.recevoir(parLePont(reponse)); },
    fabriquer: travailleurRelie,
  });
  return { port, envoyes };
}

// La library inventée

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const INVISIBLE = { r: 0, g: 0, b: 0, a: 0 };
type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const collection = (cle: string, modes: readonly { id: string; nom: string }[]) => ({ cle, nom: cle, role: null, modes: [...modes], etat: 'lue' as const });
const variable = (cle: string, nom: string, collectionCle: string, type: VariableDuCatalogue['type'], valeurs: Valeurs): VariableDuCatalogue =>
  ({ cle, nom, collection: collectionCle, type, etat: 'presente', valeurs });
const UN_MODE = [{ id: 'm', nom: 'Valeur' }];
const BUREAU_MOBILE = [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }];

const LIBRARY: CatalogueDeReference = {
  version: 1, library: null, architecture: 'libre',
  collections: [
    collection('Couleurs', UN_MODE), collection('Mode', [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }]), collection('Paires', UN_MODE),
    collection('mesures', BUREAU_MOBILE), collection('Textes', [{ id: 'm1', nom: 'Clair' }, { id: 'm2', nom: 'Sombre' }]),
  ],
  variables: [
    variable('b500', 'bleu/500', 'Couleurs', 'COLOR', { m: { valeur: BLEU } }),
    variable('azur', 'azur/500', 'Couleurs', 'COLOR', { m: { valeur: BLEU } }),
    variable('g100', 'gris/100', 'Couleurs', 'COLOR', { m: { valeur: GRIS } }),
    // couleur-transparente : invisible dans son seul mode.
    variable('vide', 'couleur/vide', 'Couleurs', 'COLOR', { m: { valeur: INVISIBLE } }),
    // alias-attendu : de même valeur que b500 et azur dans les deux modes, sans alias ; deux candidates posent la question.
    variable('visite', 'lien/visite', 'Mode', 'COLOR', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
    variable('fond', 'fond', 'Mode', 'COLOR', { clair: { alias: 'g100' }, sombre: { alias: 'g100' } }),
    // alias-entre-groupes et nom-d-un-seul-cote : la paire clair/sombre.
    variable('c-primaire', 'clair/primaire', 'Paires', 'COLOR', { m: { valeur: BLEU } }),
    variable('s-primaire', 'sombre/primaire', 'Paires', 'COLOR', { m: { valeur: BLEU } }),
    variable('c-debut', 'clair/degrade/debut', 'Paires', 'COLOR', { m: { valeur: BLEU } }),
    variable('s-debut', 'sombre/degrade/debut', 'Paires', 'COLOR', { m: { alias: 'c-primaire' } }),
    variable('c-puce', 'clair/puce/non-choisie', 'Paires', 'COLOR', { m: { valeur: BLEU } }),
    variable('s-puce', 'sombre/puce/inactive', 'Paires', 'COLOR', { m: { valeur: BLEU } }),
    // alias-supprime et sans-valeur-en-mode ; texte/a sert de candidate à C95.
    variable('a', 'texte/a', 'mesures', 'FLOAT', { bu: { valeur: 27 }, mo: { valeur: 27 } }),
    variable('lien', 'fonds/accent', 'mesures', 'FLOAT', { bu: { alias: 'disparue' }, mo: { alias: 'a' } }),
    variable('seule', 'espaces/large', 'mesures', 'FLOAT', { bu: { valeur: 4 } }),
    // texte-avec-espace.
    variable('envoyer', 'Contenu/bouton/envoyer', 'Textes', 'STRING', { m1: { valeur: 'Envoyer  ' }, m2: { valeur: 'Envoyer' } }),
  ],
};

const style = (nom: string, graisse = 'Bold'): StyleLocalLu => ({
  sorte: 'texte', id: `S:${nom}`, nom, famille: 'Inter', graisse, taille: 16, interligne: { unite: 'PIXELS', valeur: 24 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [],
});
const STYLES: StyleLocalLu[] = [
  // style-hors-du-jeu : Tablette n'a pas la graisse de ses deux voisins.
  ...['Bureau', 'Tablette', 'Mobile'].map((dossier) => style(`${dossier}/Titre/Grand`, dossier === 'Tablette' ? 'Regular' : 'Bold')),
  // C95 : une taille de 27 px en dur, que texte/a porte aussi.
  { sorte: 'texte', id: 'S:corps', nom: 'Bureau/Corps/Petit', famille: 'Famille X', graisse: 'Bold', taille: 27, interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 }, liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'] },
];
const REGLES: RegleDAlias[] = [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }];
const PAIRES: ChoixDePaire[] = [{ collection: 'Paires', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] }];
const JEUX: ChoixDesJeux = { champs: ['graisse'], espaces: true, exceptions: [] };

const ENTREE: EntreeHorsUcm = { catalogue: LIBRARY, regles: REGLES, paires: PAIRES, jeux: JEUX, styles: STYLES };
const SANS_CATALOGUE: EntreeHorsUcm = { catalogue: null, regles: [], paires: [], jeux: null, styles: STYLES };

/** La référence : les fonctions du kit appelées une à une, dans l'ordre où `constatsHorsUcm` les appelait avant 3.7. */
function direct({ catalogue, regles, paires, jeux, styles }: EntreeHorsUcm): Constat[] {
  return [
    ...(catalogue ? controlerLesGenresPhysiques(catalogue) : []),
    ...(catalogue ? controlerLesAliasAttendus(catalogue, regles) : []),
    ...(catalogue ? controlerLesCouleursTransparentes(catalogue, jeux ?? undefined, { gardes: true }) : []),
    ...(catalogue ? controlerLesPairesDeGroupes(catalogue, paires, { gardes: true }) : []),
    ...(styles.some((s) => styleADesChampsEnDur(s) || styleADesLiaisonsAJuger(s, catalogue)) ? controlerLesStyles({ styles, catalogue, architecture: 'libre' }) : []),
    ...(jeux === null ? [] : controlerLesJeuxDeStyles(styles, jeux, 'libre', { gardes: true })),
    ...(jeux === null || catalogue === null ? [] : controlerLesEspaces(catalogue, jeux, { gardes: true })),
  ];
}

const genres = (constats: readonly Constat[]): string[] => constats.map(({ code, faits }) => (faits.genre === undefined ? code : String(faits.genre)));

test('la library inventée produit un constat de chaque contrôle', () => {
  const rendus = new Set(genres(direct(ENTREE)));
  for (const attendu of ['alias-supprime', 'sans-valeur-en-mode', 'alias-attendu', 'couleur-transparente', 'alias-entre-groupes', 'nom-d-un-seul-cote', 'style-hors-du-jeu', 'texte-avec-espace', 'style-en-dur']) {
    assert.ok(rendus.has(attendu), `${attendu} manque : ${[...rendus].join(', ')}`);
  }
});

test('l\'entrée et les constats se copient sans perte, par structuredClone et par JSON', () => {
  assert.deepEqual(structuredClone(ENTREE), ENTREE);
  assert.equal(texte(parLePont(ENTREE)), texte(ENTREE));
  const { constats, heures } = controlerHorsUcm(ENTREE);
  assert.equal(texte(structuredClone({ constats, heures })), texte({ constats, heures }));
  assert.equal(texte(parLePont({ constats, heures })), texte({ constats, heures }));
});

// La parité

test('le module pur rend les constats du kit dans leur ordre', () => {
  assert.equal(texte(controlerHorsUcm(ENTREE).constats), texte(direct(ENTREE)));
  assert.equal(texte(controlerHorsUcm(SANS_CATALOGUE).constats), texte(direct(SANS_CATALOGUE)));
  assert.ok(controlerHorsUcm(SANS_CATALOGUE).constats.some(({ code }) => code === 'C95'), 'sans catalogue, les styles se jugent quand même');
});

test('chaque étape menée a ses heures, dans l\'ordre ; une étape sans objet n\'y figure pas', () => {
  const horloge = (() => { let t = 100; return () => (t += 5); })();
  assert.deepEqual(controlerHorsUcm(ENTREE, horloge).heures.map(({ phase, debut, fin }) => [phase, fin - debut]), [
    ['structure-genres', 5], ['structure-alias', 5], ['structure-jeux', 5], ['structure-paires', 5], ['structure-styles', 5], ['structure-jeux', 5], ['structure-jeux', 5],
  ]);
  assert.deepEqual(controlerHorsUcm(SANS_CATALOGUE).heures.map(({ phase }) => phase), ['structure-styles']);
});

async function parLeWorker(entree: EntreeHorsUcm, demande = 1) {
  const { port, envoyes } = chaine();
  const passages: PassageANoter[] = [];
  const controles = creerControlesDistants({ port, noter: (passage) => passages.push(passage) });
  return { issue: await controles.controlerHorsUcm(demande, entree), passages, envoyes };
}

for (const [nom, entree] of [['une library complète', ENTREE], ['des styles sans catalogue', SANS_CATALOGUE]] as const) {
  test(`le Worker rend les constats du kit, dans leur ordre : ${nom}`, async () => {
    const { issue, envoyes } = await parLeWorker(entree);
    assert.equal(issue.voie, 'worker');
    assert.equal(issue.repli, undefined);
    assert.equal(texte(issue.constats), texte(direct(entree)));
    assert.deepEqual(envoyes.map(({ travail }) => travail.sorte), ['controler-hors-ucm']);
    assert.deepEqual(structuredClone(envoyes[0]), envoyes[0], 'le message porte un objet que structuredClone copie sans perte');
  });
}

test('le journal des contrôles par le Worker note le transfert, le démarrage, chaque étape avec sa voie et le retour', async () => {
  const { passages } = await parLeWorker(ENTREE, 6);
  assert.deepEqual(passages.map((p) => [p.phase, p.voie ?? null, p.demande]), [
    ['worker-transfert', null, 6], ['worker-demarrage', null, 6],
    ['structure-genres', 'worker', 6], ['structure-alias', 'worker', 6], ['structure-jeux', 'worker', 6], ['structure-paires', 'worker', 6],
    ['structure-styles', 'worker', 6], ['structure-jeux', 'worker', 6], ['structure-jeux', 'worker', 6], ['worker-retour', null, 6],
  ]);
  for (const p of passages) assert.ok(p.fin >= p.debut, `${p.phase} : la fin suit le début`);
});

// La voie de repli

const MESURE = { recuA: 11, demarrage: true, travailleurRecuA: 14, calculDebutA: 14, calculFinA: 20 };
const portImpose = (reponse: () => IssueDuCalculDistant | Promise<IssueDuCalculDistant>, vus: { demande: number; generation: number; delai?: number }[] = []): PortDeCalculDistant => ({
  calculer: ({ demande, generation, delai }) => {
    vus.push({ demande, generation, delai });
    return { issue: Promise.resolve(reponse()), annuler() {} };
  },
});

test('sans port, le sandbox mène les contrôles lui-même, sans repli', async () => {
  const passages: PassageANoter[] = [];
  const issue = await creerControlesDistants({ port: null, noter: (p) => passages.push(p) }).controlerHorsUcm(4, ENTREE);
  assert.deepEqual([issue.voie, issue.repli], ['sandbox', undefined]);
  assert.equal(texte(issue.constats), texte(direct(ENTREE)));
  assert.deepEqual(passages.map((p) => [p.phase, p.voie, p.repli, p.demande]), controlerHorsUcm(ENTREE).heures.map(({ phase }) => [phase, 'sandbox', undefined, 4]));
});

for (const cause of ['indisponible', 'demarrage', 'echec', 'delai'] as const) {
  test(`une réponse de repli « ${cause} » donne les mêmes constats, calculés dans le sandbox`, async () => {
    const passages: PassageANoter[] = [];
    const issue = await creerControlesDistants({ port: portImpose(() => ({ type: 'repli', cause })), noter: (p) => passages.push(p) }).controlerHorsUcm(2, ENTREE);
    assert.deepEqual([issue.voie, issue.repli], ['sandbox', cause]);
    assert.equal(texte(issue.constats), texte(direct(ENTREE)));
    assert.ok(passages.length > 0);
    for (const p of passages) assert.deepEqual([p.voie, p.repli], ['sandbox', cause]);
  });
}

test('un port qui lève, une requête annulée et un résultat d\'une autre sorte se replient en `echec`', async () => {
  const autres: PortDeCalculDistant[] = [
    { calculer: () => { throw new Error('envoi impossible'); } },
    portImpose(() => ({ type: 'annule' })),
    portImpose(() => ({ type: 'calcule', resultat: { sorte: 'perimee' }, mesure: MESURE, envoyeA: 10, recuA: 21 })),
    portImpose(() => ({ type: 'calcule', resultat: { sorte: 'constats', catalogue: [], integrite: [], heures: { catalogue: { debut: 1, fin: 2 }, integrite: { debut: 2, fin: 3 } } }, mesure: MESURE, envoyeA: 10, recuA: 21 })),
    portImpose(() => Promise.reject(new Error('rejetée'))),
  ];
  for (const port of autres) {
    const issue = await creerControlesDistants({ port, noter: () => {} }).controlerHorsUcm(2, ENTREE);
    assert.deepEqual([issue.voie, issue.repli], ['sandbox', 'echec']);
    assert.equal(texte(issue.constats), texte(direct(ENTREE)));
  }
});

test('un Worker muet se replie au délai des contrôles', async () => {
  const planifies: { rappel: () => void; ms: number }[] = [];
  const muet = creerPortDistant({ envoyer: () => {}, revision: () => 'r', planifier: (rappel, ms) => { planifies.push({ rappel, ms }); return () => {}; } });
  const attente = creerControlesDistants({ port: muet, noter: () => {} }).controlerHorsUcm(1, ENTREE);
  assert.deepEqual(planifies.map((p) => p.ms), [DELAI_DES_CONTROLES_DISTANTS]);
  planifies[0].rappel();
  const issue = await attente;
  assert.deepEqual([issue.voie, issue.repli], ['sandbox', 'delai']);
  assert.equal(texte(issue.constats), texte(direct(ENTREE)));
});

test('la requête porte un numéro au-delà de ceux de Nomenclature et la génération de la demande de structure', async () => {
  const vus: { demande: number; generation: number; delai?: number }[] = [];
  await creerControlesDistants({ port: portImpose(() => ({ type: 'repli', cause: 'echec' }), vus), noter: () => {} }).controlerHorsUcm(9, ENTREE);
  assert.deepEqual(vus, [{ demande: DEMANDES_DE_CONTROLE + 9, generation: 9, delai: DELAI_DES_CONTROLES_DISTANTS }]);
});

// Le protocole et le Worker

test('le travail et la réponse passent les contrôles de forme du protocole', () => {
  const message: MessageDeCalculDesNoms = { type: 'calcul-des-noms', demande: 7, generation: 7, revision: 'r', envoyeA: 1, travail: { sorte: 'controler-hors-ucm', entree: ENTREE } };
  assert.equal(estCalculDesNoms(message), true);
  const resultat = creerAtelier().executer(message.travail, 7);
  assert.equal(resultat.sorte, 'constats-hors-ucm');
  const reponse = { type: 'noms-calcules' as const, demande: 7, generation: 7, revision: 'r', resultat, mesure: { recuA: 1, demarrage: false, travailleurRecuA: 2, calculDebutA: 2, calculFinA: 3 } };
  assert.equal(estReponseDuCalculDesNoms(reponse), true);
  const rendu = resultat as Extract<ResultatDuTravail, { sorte: 'constats-hors-ucm' }>;
  assert.equal(estReponseDuCalculDesNoms({ ...reponse, resultat: { sorte: 'constats-hors-ucm', constats: {}, heures: rendu.heures } }), false, 'une liste de constats est attendue');
  assert.equal(estReponseDuCalculDesNoms({ ...reponse, resultat: { sorte: 'constats-hors-ucm', constats: [] } }), false, 'les heures sont attendues');
  assert.equal(estReponseDuCalculDesNoms({ ...reponse, resultat: { sorte: 'constats-hors-ucm', constats: [], heures: [{ phase: 'structure-alias', debut: 'x', fin: 2 }] } }), false, 'des heures sont attendues');
});

test('un contrôle hors UCM passe avant un calcul des noms en attente dans la file du Worker', () => {
  const reponses: { demande: number }[] = [];
  const rappels: (() => void)[] = [];
  const portee = { postMessage: (message: ReponseDuTravailleur) => { if (message.type === 'resultat' || message.type === 'echec') reponses.push({ demande: message.demande }); }, onmessage: null as null | ((e: { data: RequeteDuTravailleur }) => void) };
  servirLesCalculs(portee, { differer: (rappel) => { rappels.push(rappel); } });
  portee.onmessage?.({ data: { type: 'travailler', demande: 1, generation: 1, revision: 'r', travail: { sorte: 'lire', lecture: { type: 'fiche', demande: 1, generation: 1, terme: 'x' } } } });
  portee.onmessage?.({ data: { type: 'travailler', demande: 2, generation: 2, revision: 'r', travail: { sorte: 'controler-hors-ucm', entree: ENTREE } } });
  while (rappels.length > 0) rappels.shift()!();
  assert.deepEqual(reponses.map(({ demande }) => demande), [2, 1]);
});

test('le module des contrôles hors UCM et le Worker ne tirent ni figma, ni le socle d\'interface, ni le journal du mode Tokens', () => {
  for (const [entree, attendu] of [['src/nomenclature/controlesHorsUcm.ts', 'src/nomenclature/controlesHorsUcm.ts'], ['src/ui/nomenclature/calculDesNomsWorker.ts', 'src/nomenclature/controlesHorsUcm.ts']]) {
    const { metafile, outputFiles } = buildSync({
      entryPoints: [join(__dirname, '..', entree)],
      bundle: true, write: false, metafile: true, platform: 'browser', target: 'chrome80', logLevel: 'silent',
    });
    const sources = Object.keys(metafile.inputs).map((chemin) => chemin.split(sep).join('/'));
    assert.ok(sources.some((chemin) => chemin.endsWith(attendu)), `${entree} tire ${attendu}`);
    const interdits = sources.filter((chemin) => /(^|\/)src\/(code\.ts$|lecture\.ts$|sandbox\/(?!acquisition\.ts)|ui\/(?!nomenclature\/calculDesNomsWorker\.ts))|plugin-socle\/src\/ui\//.test(chemin));
    assert.deepEqual(interdits, [], `${entree} : ni interface, ni journal, ni sandbox`);
    const code = outputFiles[0].text.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/\bfigma\./.test(code), false, `${entree} : aucun appel à l'objet figma`);
  }
});

// `lire-structure` de bout en bout

type Structure = Extract<PluginMessage, { type: 'structure' }>;

function contexteDeTest() {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  const structures = (): Structure[] => envoyes.filter((message): message is Structure => message.type === 'structure');
  return { contexte, structures };
}

const accesLibre = (controles?: Acces['controles']): Acces => accesDeStructure({
  horsUcm: () => true, catalogueLibre: async () => parLePont(LIBRARY), styles: async () => parLePont(STYLES),
  reglesDAlias: () => REGLES, choixDePaires: () => PAIRES, choixDesJeux: () => JEUX,
  ...(controles ? { controles } : {}),
});

test('lire-structure rend le même message par le Worker et par le sandbox, garde la lecture libre et note la voie', async () => {
  oublierLaLectureGardee();
  oublierLesPassagesDuModeTokens();
  const seul = contexteDeTest();
  await traiterAvec(accesLibre())({ type: 'lire-structure', demande: 4 }, seul.contexte);
  const voiesSeul = passagesDuModeTokens().filter(({ phase, voie }) => phase.startsWith('structure-') && voie !== undefined).map(({ voie }) => voie);
  assert.ok(voiesSeul.length > 0 && voiesSeul.every((voie) => voie === 'sandbox'), 'sans port, le sandbox mène les contrôles');
  const catalogueSeul = catalogueDeLaDerniereLectureLibre();
  assert.ok(catalogueSeul, 'la lecture libre est gardée');

  oublierLaLectureGardee();
  oublierLesPassagesDuModeTokens();
  const { port, envoyes } = chaine();
  const avecWorker = contexteDeTest();
  await traiterAvec(accesLibre(() => creerControlesDistants({ port })))({ type: 'lire-structure', demande: 4 }, avecWorker.contexte);
  assert.deepEqual(envoyes.map(({ travail }) => travail.sorte), ['controler-hors-ucm']);
  const passages = passagesDuModeTokens();
  const etapes = passages.filter(({ phase, voie }) => phase.startsWith('structure-') && voie !== undefined);
  assert.ok(etapes.length > 0 && etapes.every(({ voie }) => voie === 'worker'));
  for (const phase of ['structure-catalogue', 'structure-styles', 'structure-genres', 'structure-alias', 'structure-jeux', 'structure-paires', 'worker-transfert', 'worker-retour']) {
    assert.ok(passages.some((p) => p.phase === phase), `${phase} est noté`);
  }
  assert.ok(catalogueDeLaDerniereLectureLibre(), 'le Worker alimente la lecture libre comme le sandbox');

  assert.equal(avecWorker.structures().length, 1);
  assert.ok(avecWorker.structures()[0].constats.length > 5, 'le message porte les constats de la library');
  assert.equal(texte(avecWorker.structures()[0]), texte(seul.structures()[0]), 'mêmes constats, mêmes corrections, même ordre');
});

test('la réponse à une question d\'alias, qui reste dans le sandbox, rend les mêmes corrections après une lecture par le Worker', async () => {
  const reponseDe = async (controles?: Acces['controles']) => {
    oublierLaLectureGardee();
    const { contexte, structures } = contexteDeTest();
    const traiter = traiterAvec(accesLibre(controles));
    await traiter({ type: 'lire-structure', demande: 1 }, contexte);
    const question = structures()[0].constats.find(({ faits }) => faits.genre === 'alias-attendu');
    assert.ok(question, 'la lecture pose la question d\'un alias attendu');
    const candidat = question.question?.candidats?.[0]?.cle;
    assert.ok(candidat, 'la question a une candidate');
    await traiter({ type: 'repondre-au-lien', demande: 2, constat: question.id, choix: candidat }, contexte);
    return structures()[1];
  };
  const seul = await reponseDe();
  const { port } = chaine();
  const avecWorker = await reponseDe(() => creerControlesDistants({ port }));
  assert.ok(seul.corrections.length > 0, 'la réponse écrit des corrections');
  assert.equal(texte(avecWorker), texte(seul));
});
