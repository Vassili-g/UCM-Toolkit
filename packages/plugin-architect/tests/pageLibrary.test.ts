/**
 * La page Library de la Configuration (P58 8.9) : chaque ligne, ses singuliers et ses zéros, les sections absentes, ce que la page envoie et
 * ce qu'elle n'envoie pas, puis ce que le sandbox lui livre. Collections, dossiers et styles inventés.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test, { beforeEach } from 'node:test';
import ts from 'typescript';

import type { RegleDAlias } from '@ucm-kit/core/controles';

import type { PluginMessage } from '../src/messages';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from './outils/configurationSansWorker';
import { oublierLaLectureGardee } from '../src/sandbox/structure';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { bancDeLaConfiguration, envoyes, figmaLibre } from './outils/configurationDeTest';

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

// ---------- Données de l'interface ----------

const regleDe = (source: string, cible: string, type: 'COLOR' | null = 'COLOR'): RegleDAlias => ({ source, cible, type });
const COULEURS = regleDe('Mode', 'Couleurs');
const MODE_SUR_LUI = regleDe('Mode', 'Mode');
const TAILLES = regleDe('Mise en page', 'Tailles', null);
const PROPOSEES = [
  { ...COULEURS, alias: 412, sur: 499 }, { ...MODE_SUR_LUI, alias: 64, sur: 499 }, { ...regleDe('Mode', 'Marques'), alias: 3, sur: 499 },
  { ...regleDe('Btn', 'Mode'), alias: 36, sur: 40 }, { ...TAILLES, alias: 150, sur: 186 },
];
const VERIFICATIONS = [
  { source: 'Mode', type: 'COLOR' as const, variables: 23, aCocher: [COULEURS] },
  { source: 'Btn', type: 'COLOR' as const, variables: 1, aCocher: [regleDe('Btn', 'Mode')] },
  { source: 'Mise en page', type: null, variables: 0, aCocher: [TAILLES] },
];
const COLLECTIONS = [
  { cle: 'mode', nom: 'Mode', modes: [{ id: 'm1', nom: 'Atelier' }, { id: 'm2', nom: 'Boreal' }] },
  { cle: 'mise-en-page', nom: 'Mise en page', modes: [{ id: 'l1', nom: 'Mobile' }, { id: 'l2', nom: 'Tablette' }, { id: 'l3', nom: 'Bureau' }] },
];
const DOSSIERS = ['Mobile', 'Tablette', 'Bureau'];
const JEUX = [{ nom: 'Titre/Grand', dossiers: DOSSIERS, nombre: 3, gardees: 0 }, { nom: 'Titre/Moyen', dossiers: DOSSIERS, nombre: 3, gardees: 0 }];
const EXEMPLE = { nom: 'Titre/Grand', dossiers: DOSSIERS, styles: DOSSIERS.map((dossier) => `${dossier}/Titre/Grand`) };
const CHAMPS = ([['famille', 0], ['graisse', 1], ['taille', 12], ['interligne', 11], ['espacement', 0], ['espacement-des-paragraphes', 0], ['retrait-des-paragraphes', 0]] as const)
  .map(([cle, differents]) => ({ cle, differents, identiques: 12 - differents, sur: 12 }));
const PAIRE = { collection: 'Mode', a: 'clair', b: 'sombre', communs: 118, union: 121, differences: 3, gardees: 1 };
const SANS_CHOIX = { champs: [], espaces: false, exceptions: [] };
const ASSOCIATIONS = [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' as const, dossiers: ['atelier', 'boreal'], associations: [{ dossier: 'atelier', mode: 'm1' }, { dossier: 'boreal', mode: 'm2' }] }];
const HORS_REGLE = [{ source: 'Mise en page', type: null, dossier: 'texte', nombre: 24, ailleurs: 150, ailleursSur: 162 }];

const TOUT = {
  rangees: [COULEURS, MODE_SUR_LUI, TAILLES], proposees: PROPOSEES, verifications: VERIFICATIONS, dossiersDesAlias: ASSOCIATIONS, dossiersHorsRegle: HORS_REGLE,
  collectionsDesModes: COLLECTIONS, paires: [PAIRE], choixDePaires: [], jeux: JEUX, champsDesJeux: CHAMPS, exempleDeStyles: EXEMPLE, espaces: 4, choixDesJeux: SANS_CHOIX,
};

async function page(donnees: object = TOUT) {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir(donnees);
  return b;
}
type Banc = Awaited<ReturnType<typeof page>>;
type Element = ReturnType<Banc['panneau']>;

const visible = (element: Element): boolean => { for (let courant: Element | null = element; courant; courant = (courant as unknown as { parent: Element | null }).parent) if (courant.hidden) return false; return true; };
const lignes = (b: Banc): Element[] => b.panneau().querySelectorAll('.config-ligne').filter(visible);
const ligne = (b: Banc, motif: string): Element => {
  const trouvee = lignes(b).find((element) => element.textContent.includes(motif));
  assert.ok(trouvee, `aucune ligne « ${motif} » parmi ${JSON.stringify(lignes(b).map((element) => element.textContent))}`);
  return trouvee;
};
const phraseDe = (element: Element) => element.querySelector('.config-phrase')!.textContent;
const detailDe = (element: Element) => element.querySelector('.config-detail')!.textContent;
const titres = (b: Banc) => b.panneau().querySelectorAll('.config-titre').filter(visible).map((titre) => titre.textContent);
const phraseDeLOnglet = (b: Banc) => b.configuration.querySelector('.subtitle')!.textContent;
const envois = () => envoyes.filter((m) => (m as { type: string }).type !== 'lire-regles-d-alias');
const dernier = () => envois().at(-1) as { type: string; regles?: RegleDAlias[]; modesDesDossiers?: unknown[] };
const changer = (element: { value: string; dispatchEvent(e: Event): void }, valeur: string) => { element.value = valeur; element.dispatchEvent(new Event('change')); };
const basculer = (element: Element) => element.querySelector('.config-depliage')!.clic();

// ---------- La page, section par section ----------

test('la phrase en tête dit à quoi servent les cases, et l’ouverture de la page n’envoie rien', async () => {
  const b = await page();
  assert.equal(phraseDeLOnglet(b), 'Cochez ce qu’Architect doit vérifier. Il affiche les problèmes dans le mode Tokens.');
  assert.deepEqual(envois(), []);
  assert.deepEqual(titres(b), ['Alias entre collections', 'Comparer deux groupes', 'Styles par écran', 'Textes des variables']);
});

test('chaque vérification dit ses couleurs ou ses variables, ses cibles, et le nombre de variables signalées', async () => {
  const b = await page();
  assert.ok(b.panneau().textContent.includes('Un alias prend la valeur d’une autre variable. Une couleur ou une taille saisie à la main n’a pas d’alias.'));
  const mode = ligne(b, 'de Mode sans');
  assert.equal(phraseDe(mode), 'Signaler les couleurs de Mode sans alias vers les collections cochées');
  assert.equal(detailDe(mode), '23 variables');
  assert.equal(mode.querySelector('input')!.checked, true);
  const btn = ligne(b, 'de Btn');
  assert.equal(phraseDe(btn), 'Signaler les couleurs de Btn sans alias vers Mode');
  assert.equal(detailDe(btn), '1 variable');
  const mesures = ligne(b, 'de Mise en page sans');
  assert.equal(phraseDe(mesures), 'Signaler les variables de Mise en page sans alias vers Tailles');
  assert.equal(detailDe(mesures), 'aucune variable');
  assert.equal(detailDe(ligne(b, 'la même collection')), '64 alias');
});

test('cocher une vérification décochée range les collections que la case coche', async () => {
  const b = await page();
  ligne(b, 'de Btn').querySelector('input')!.clic();
  assert.deepEqual(dernier(), { type: 'ranger-regles-d-alias', regles: [COULEURS, MODE_SUR_LUI, TAILLES, regleDe('Btn', 'Mode')] });
});

// ---------- Les nuances selon le mode ----------

test('la ligne repliée des nuances dit les dossiers et leurs modes ; le chevron montre une ligne par dossier', async () => {
  const b = await page();
  const nuances = ligne(b, 'Proposer les nuances de');
  assert.equal(phraseDe(nuances), 'Proposer les nuances de Couleurs selon le mode');
  assert.equal(detailDe(nuances), 'Dossier atelier pour le mode Atelier, boreal pour le mode Boreal');
  const chevron = nuances.querySelector('.config-depliage')!;
  assert.equal(chevron.getAttribute('aria-expanded'), 'false');
  assert.equal(chevron.getAttribute('aria-label'), 'Modes des dossiers');
  assert.equal(chevron.tagName, 'BUTTON');
  assert.equal(lignes(b).filter((l) => l.textContent.startsWith('Dossier atelier')).length, 0);
  basculer(nuances);
  assert.equal(chevron.getAttribute('aria-expanded'), 'true');
  const selects = lignes(b).flatMap((l) => l.querySelectorAll('select'));
  assert.deepEqual(selects.map((s) => s.value), ['m1', 'm2']);
});

test('un dossier sans mode se dit dans le détail, et aucune ligne ne paraît sans dossier', async () => {
  const b = await page({ ...TOUT, dossiersDesAlias: [{ ...ASSOCIATIONS[0], associations: [{ dossier: 'atelier', mode: 'm1' }, { dossier: 'boreal', mode: null }] }] });
  assert.equal(detailDe(ligne(b, 'Proposer les nuances de')), 'Dossier atelier pour le mode Atelier, boreal sans mode');
  const sans = await page({ ...TOUT, dossiersDesAlias: [{ ...COULEURS, dossiers: [], associations: [] }] });
  assert.equal(lignes(sans).filter((l) => l.textContent.includes('nuances')).length, 0);
});

test('un mode changé range toute l’association affichée, et la bascule reste dépliée après la réponse', async () => {
  const b = await page();
  basculer(ligne(b, 'Proposer les nuances de'));
  const [atelier] = lignes(b).flatMap((l) => l.querySelectorAll('select'));
  changer(atelier, 'm2');
  assert.deepEqual(dernier().regles!.find((r) => r.cible === 'Couleurs')!.modesDesDossiers, [{ dossier: 'atelier', mode: 'm2' }, { dossier: 'boreal', mode: 'm2' }]);
  b.recevoir(TOUT);
  assert.equal(ligne(b, 'Proposer les nuances de').querySelector('.config-depliage')!.getAttribute('aria-expanded'), 'true');
});

// ---------- Le dossier hors règle ----------

test('un dossier hors règle pose sa question sous la vérification cochée, sans bouton enfoncé', async () => {
  const b = await page();
  const dossier = ligne(b, 'aucun alias vers');
  assert.equal(phraseDe(dossier), 'Les 24 variables du dossier texte n’ont aucun alias vers Tailles. Faut-il les signaler\u00a0?');
  assert.equal(detailDe(dossier), 'Dans les autres dossiers, 150 variables sur 162 en ont un.');
  assert.equal(dossier.querySelector('.bascule')!.getAttribute('aria-label'), 'Dossier texte');
  assert.deepEqual(dossier.querySelectorAll('.bascule-choix').map((bouton) => [bouton.textContent, bouton.getAttribute('aria-pressed')]), [['C’est voulu', 'false'], ['Signaler', 'false']]);
  const ordre = lignes(b).map((l) => l.textContent);
  assert.ok(ordre.findIndex((t) => t.includes('de Mise en page sans')) < ordre.findIndex((t) => t.includes('aucun alias vers')));
});

test('répondre range la réponse, un second clic sur le bouton enfoncé la retire', async () => {
  const b = await page();
  ligne(b, 'aucun alias vers').querySelectorAll('.bascule-choix')[0].clic();
  assert.deepEqual(dernier().regles!.find((r) => r.source === 'Mise en page')!.dossiers, [{ dossier: 'texte', choix: 'voulu' }]);
  const rangees = dernier().regles!;
  b.recevoir({ ...TOUT, rangees, dossiersHorsRegle: [{ ...HORS_REGLE[0], choix: 'voulu' }] });
  const boutons = () => ligne(b, 'aucun alias vers').querySelectorAll('.bascule-choix');
  assert.deepEqual(boutons().map((bouton) => bouton.getAttribute('aria-pressed')), ['true', 'false']);
  boutons()[0].clic();
  assert.equal(dernier().regles!.find((r) => r.source === 'Mise en page')!.dossiers, undefined);
});

test('une vérification décochée ne montre aucun dossier', async () => {
  const b = await page({ ...TOUT, rangees: [COULEURS], dossiersHorsRegle: HORS_REGLE });
  assert.equal(lignes(b).filter((l) => l.textContent.includes('aucun alias vers')).length, 0);
});

// ---------- Comparer deux groupes ----------

test('une paire compte toutes ses différences, avec les gardées', async () => {
  const detail = async (differences: number, gardees: number) => detailDe(ligne(await page({ ...TOUT, paires: [{ ...PAIRE, differences, gardees }] }), 'Mode/clair'));
  assert.equal(await detail(3, 1), '3 différences, dont 1 gardée');
  assert.equal(await detail(1, 0), '1 différence');
  assert.equal(await detail(0, 0), 'aucune différence');
  assert.equal(await detail(4, 2), '4 différences, dont 2 gardées');
  assert.ok((await page()).panneau().textContent.includes('« Comparer » signale les noms absents d’un des deux groupes. Architect signale aussi les alias d’un groupe vers l’autre.'));
});

// ---------- Styles par écran ----------

test('l’aide cite trois vrais styles, puis les propriétés disent leur nombre de noms différents', async () => {
  const b = await page();
  const texte = b.panneau().textContent;
  assert.ok(texte.includes('Mobile/Titre/Grand, Tablette/Titre/Grand et Bureau/Titre/Grand sont trois versions du style Titre/Grand.'), texte);
  assert.ok(texte.includes('Cochez les propriétés à comparer d’un écran à l’autre. Si Police est cochée, Architect signale un Titre/Grand en Inter dans Mobile et en Arial dans Bureau.'), texte);
  assert.deepEqual(lignes(b).filter((l) => l.className.includes('config-champ')).map(detailDe), ['aucun style', '1 style sur 12', '12 styles sur 12', '11 styles sur 12', 'aucun style', 'aucun style', 'aucun style']);
  assert.equal(lignes(b).filter((l) => l.className.includes('config-jeu')).length, 0);
});

test('avec deux versions seulement, l’aide dit deux et cite ces deux dossiers', async () => {
  const b = await page({ ...TOUT, exempleDeStyles: { nom: 'Corps/Normal', dossiers: ['Bureau', 'Tablette'], styles: ['Bureau/Corps/Normal', 'Tablette/Corps/Normal'] } });
  const texte = b.panneau().textContent;
  assert.ok(texte.includes('Bureau/Corps/Normal et Tablette/Corps/Normal sont deux versions du style Corps/Normal.'), texte);
  assert.ok(texte.includes('un Corps/Normal en Inter dans Bureau et en Arial dans Tablette.'), texte);
});

const ligneDesModes = (b: Banc) => ligne(b, 'pour les tailles');

test('des modes reconnus replient la ligne, cochée, avec chaque dossier et son mode, sans rien ranger', async () => {
  const b = await page();
  const modes = ligneDesModes(b);
  assert.equal(phraseDe(modes), 'Proposer des variables de Mise en page pour les tailles');
  assert.equal(detailDe(modes), 'Dossier Mobile pour le mode Mobile, Tablette pour le mode Tablette, Bureau pour le mode Bureau');
  assert.equal(modes.querySelector('input')!.checked, true);
  assert.equal(modes.querySelector('.config-depliage')!.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(envois(), []);
});

test('décocher range une liste vide, cocher range les propositions', async () => {
  const b = await page();
  ligneDesModes(b).querySelector('input')!.clic();
  assert.deepEqual(dernier(), { type: 'ranger-modes-des-jeux', modesDesDossiers: [] });
  assert.equal(ligneDesModes(b).querySelector('input')!.checked, false);
  ligneDesModes(b).querySelector('input')!.clic();
  assert.deepEqual(dernier().modesDesDossiers, [{ dossier: 'Mobile', collection: 'mise-en-page', mode: 'l1' }, { dossier: 'Tablette', collection: 'mise-en-page', mode: 'l2' }, { dossier: 'Bureau', collection: 'mise-en-page', mode: 'l3' }]);
});

test('dépliée, la ligne montre la collection puis chaque dossier ; un mode changé range toute la liste effective', async () => {
  const b = await page();
  basculer(ligneDesModes(b));
  assert.equal(ligneDesModes(b).querySelector('.config-depliage')!.getAttribute('aria-expanded'), 'true');
  assert.equal(phraseDe(ligne(b, 'Collection des variables')).startsWith('Collection des variables'), true);
  const selects = lignes(b).filter((l) => l.textContent.startsWith('Dossier ')).flatMap((l) => l.querySelectorAll('select'));
  assert.deepEqual(selects.map((s) => s.value), ['l1', 'l2', 'l3']);
  changer(selects[1], '');
  assert.deepEqual(dernier().modesDesDossiers, [{ dossier: 'Mobile', collection: 'mise-en-page', mode: 'l1' }, { dossier: 'Bureau', collection: 'mise-en-page', mode: 'l3' }]);
  assert.equal(detailDe(ligneDesModes(b)), 'Dossier Mobile pour le mode Mobile, Tablette sans mode, Bureau pour le mode Bureau');
});

test('sans aucun mode reconnu, la ligne arrive ouverte et décochée, avec « Choisir » et sans dossier', async () => {
  const b = await page({ ...TOUT, collectionsDesModes: [{ cle: 't', nom: 'Teintes', modes: [{ id: 'est', nom: 'est' }] }, { cle: 'u', nom: 'Unités', modes: [{ id: 'ouest', nom: 'ouest' }] }] });
  const modes = ligneDesModes(b);
  assert.equal(phraseDe(modes), 'Proposer des variables pour les tailles');
  assert.equal(detailDe(modes), 'Choisissez la collection qui a un mode par taille d’écran.');
  assert.equal(modes.querySelector('input')!.checked, false);
  assert.equal(modes.querySelector('.config-depliage')!.getAttribute('aria-expanded'), 'true');
  const collection = ligne(b, 'Collection des variables').querySelector('select')!;
  assert.deepEqual(collection.querySelectorAll('option').map((o) => o.textContent), ['Choisir', 'Teintes', 'Unités']);
  assert.equal(lignes(b).filter((l) => l.textContent.startsWith('Dossier ')).length, 0);
  changer(collection, 't');
  assert.deepEqual(dernier(), { type: 'ranger-modes-des-jeux', modesDesDossiers: [] });
  assert.equal(phraseDe(ligneDesModes(b)), 'Proposer des variables de Teintes pour les tailles');
  assert.equal(lignes(b).filter((l) => l.textContent.startsWith('Dossier ')).length, 3);
});

test('changer la collection refait les propositions', async () => {
  const b = await page({ ...TOUT, collectionsDesModes: [...COLLECTIONS, { cle: 'x', nom: 'Unités', modes: [{ id: 'x1', nom: 'bureau' }] }] });
  basculer(ligneDesModes(b));
  changer(ligne(b, 'Collection des variables').querySelector('select')!, 'x');
  assert.deepEqual(dernier().modesDesDossiers, [{ dossier: 'Bureau', collection: 'x', mode: 'x1' }]);
});

// ---------- Textes et sections absentes ----------

test('les textes des variables se cochent sans aide, avec leur nombre', async () => {
  const b = await page();
  const textes = ligne(b, 'espace');
  assert.equal(phraseDe(textes), 'Signaler les textes qui commencent ou finissent par une espace');
  assert.equal(detailDe(textes), '4 textes');
  textes.querySelector('input')!.clic();
  assert.deepEqual(dernier(), { type: 'ranger-regle-des-espaces', coche: true });
  assert.equal(detailDe(ligne(await page({ ...TOUT, espaces: 1 }), 'espace')), '1 texte');
});

test('une section sans rien à régler disparaît avec son titre', async () => {
  assert.deepEqual(titres(await page({ ...TOUT, proposees: [] })), ['Comparer deux groupes', 'Styles par écran', 'Textes des variables']);
  assert.deepEqual(titres(await page({ ...TOUT, paires: [] })), ['Alias entre collections', 'Styles par écran', 'Textes des variables']);
  assert.deepEqual(titres(await page({ ...TOUT, jeux: [], exempleDeStyles: null })), ['Alias entre collections', 'Comparer deux groupes', 'Textes des variables']);
  assert.deepEqual(titres(await page({ ...TOUT, espaces: 0 })), ['Alias entre collections', 'Comparer deux groupes', 'Styles par écran']);
});

test('sans aucune section, la page le dit ; une lecture qui a échoué ne le dit pas', async () => {
  const rien = { rangees: [], proposees: [], paires: [], choixDePaires: [], jeux: [], champsDesJeux: [], exempleDeStyles: null, espaces: 0, choixDesJeux: SANS_CHOIX };
  const b = await page(rien);
  assert.deepEqual(titres(b), []);
  assert.equal(phraseDeLOnglet(b), 'Architect ne trouve rien à régler dans cette library.');
  const echec = await page({ ...rien, lectureEchouee: true });
  assert.equal(phraseDeLOnglet(echec), 'Cochez ce qu’Architect doit vérifier. Il affiche les problèmes dans le mode Tokens.');
});

// ---------- Ce que le sandbox livre ----------

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

/** Un fichier libre avec une règle possible, un dossier hors règle et deux groupes à comparer. */
function fichier(donnees = new Map<string, string>()) {
  const tailles = [variableFigma('t12', 't', 'taille/12', 'FLOAT', { 't:v': 12 })];
  const reliees = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((n) => variableFigma(`ok-${n}`, 'm', `espace/${n}`, 'FLOAT', { 'm:v': alias('t12') }));
  const texte = ['x', 'y', 'z'].map((n) => variableFigma(`texte-${n}`, 'm', `texte/${n}`, 'FLOAT', { 'm:v': 12 }));
  const saisie = variableFigma('saisie', 'm', 'espace/saisie', 'FLOAT', { 'm:v': 12 });
  const { port } = portDeTest(
    [collectionFigma('t', 'Tailles', ['v'], ['t12']), collectionFigma('m', 'Mise en page', ['v'], [...reliees, ...texte, saisie].map((v) => v.id))],
    [...tailles, ...reliees, ...texte, saisie],
  );
  const { contexte, messages, figma } = figmaLibre(port, donnees);
  const derniere = () => messages.filter((m) => m.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  return { contexte, derniere, figma };
}

test('le sandbox compte ce qu’une vérification décochée ajouterait, puis pose la question du dossier une fois cochée', async () => {
  const b = fichier();
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  const regle = { source: 'Mise en page', cible: 'Tailles', type: null };
  assert.deepEqual(b.derniere().verifications, [{ source: 'Mise en page', type: null, variables: 1, aCocher: [regle] }]);
  assert.deepEqual(b.derniere().dossiersHorsRegle, []);
  await traiter({ type: 'ranger-regles-d-alias', regles: [regle] }, b.contexte);
  assert.equal(b.derniere().verifications![0].variables, 1);
  assert.deepEqual(b.derniere().dossiersHorsRegle, [{ source: 'Mise en page', type: null, dossier: 'texte', nombre: 3, ailleurs: 9, ailleursSur: 10 }]);
  await traiter({ type: 'ranger-regles-d-alias', regles: [{ ...regle, dossiers: [{ dossier: 'texte', choix: 'signaler' }] }] }, b.contexte);
  assert.equal(b.derniere().verifications![0].variables, 4);
  assert.equal(b.derniere().dossiersHorsRegle![0].choix, 'signaler');
});

test('les dossiers d’une règle qui ne porte pas sur les couleurs disent « variables », non « nuances »', async () => {
  const tailles = { ...ASSOCIATIONS[0], source: 'Mise en page', cible: 'Tailles', type: null };
  const b = await page({ ...TOUT, dossiersDesAlias: [tailles] });
  assert.equal(phraseDe(ligne(b, 'selon le mode')), 'Proposer les variables de Tailles selon le mode');
});

test('« Styles par écran » donne le vrai nombre de versions quand la phrase cite trois styles', async () => {
  const dossiers = [...DOSSIERS, 'Montre'];
  const b = await page({ ...TOUT, exempleDeStyles: { nom: 'Titre/Grand', dossiers, styles: dossiers.map((d) => `${d}/Titre/Grand`) } });
  assert.ok(b.panneau().textContent.includes('Le style Titre/Grand a quatre versions, dont Mobile/Titre/Grand, Tablette/Titre/Grand et Bureau/Titre/Grand.'));
});

test('un dossier répondu dont une variable a reçu un alias ne dit plus « aucun alias »', async () => {
  const b = await page({ ...TOUT, dossiersHorsRegle: [{ ...HORS_REGLE[0], choix: 'voulu' as const, avecAlias: true as const }] });
  const dossier = ligne(b, 'Dossier texte');
  assert.equal(phraseDe(dossier), 'Dossier texte, 24 variables.');
  assert.equal(detailDe(dossier), '');
  assert.deepEqual(dossier.querySelectorAll('.bascule-choix').map((bouton) => [bouton.textContent, bouton.getAttribute('aria-pressed')]), [['C’est voulu', 'true'], ['Signaler', 'false']]);
  assert.ok(!b.panneau().textContent.includes('aucun alias vers'));
});

test('la page ne dit aucun « jeu » : aucun texte affiché d’Architect ne l’emploie', () => {
  const dossier = join(__dirname, '../src/ui/textes');
  const trouves: string[] = [];
  for (const nom of readdirSync(dossier).filter((f) => f.endsWith('.ts'))) {
    const source = ts.createSourceFile(nom, readFileSync(join(dossier, nom), 'utf8'), ts.ScriptTarget.Latest, true);
    const visiter = (noeud: ts.Node): void => {
      const texte = ts.isStringLiteral(noeud) || ts.isNoSubstitutionTemplateLiteral(noeud) || ts.isTemplateHead(noeud) || ts.isTemplateMiddle(noeud) || ts.isTemplateTail(noeud) ? noeud.text : '';
      if (/(?<![\p{L}-])jeux?(?![\p{L}-])/iu.test(texte)) trouves.push(`${nom} : ${texte}`);
      ts.forEachChild(noeud, visiter);
    };
    visiter(source);
  }
  assert.deepEqual(trouves, []);
});

// ---------- Les dossiers de composants ----------

const PIECES = { collection: 'Mode', dossier: 'clair/pieces' };
const GABARITS = { collection: 'Mise en page', dossier: 'gabarits' };

test('« Dossiers de composants » montre les dossiers proposés et ceux que le designer a cochés, et range chaque case', async () => {
  const b = await page({ ...TOUT, dossiersDeComposants: { choisis: [{ collection: 'Mode', dossier: 'ancien' }], proposes: [{ ...PIECES, sousDossiers: 26 }, { ...GABARITS, sousDossiers: 1 }] } });
  assert.ok(titres(b).includes('Dossiers de composants'));
  const vue = () => lignes(b).filter(({ textContent }) => /pieces|gabarits|ancien/.test(textContent)).map((l) => [phraseDe(l), detailDe(l), l.querySelector('input')!.checked]);
  assert.deepEqual(vue(), [['Mode/clair/pieces', '26 dossiers', false], ['Mise en page/gabarits', '1 dossier', false], ['Mode/ancien', '', true]]);
  const cocher = (motif: string, coche: boolean) => { const case_ = ligne(b, motif).querySelector('input')!; case_.checked = coche; case_.dispatchEvent(new Event('change')); };
  cocher('clair/pieces', true);
  assert.deepEqual(dernier(), { type: 'ranger-dossiers-de-composants', dossiers: [{ collection: 'Mode', dossier: 'ancien' }, PIECES] });
  cocher('ancien', false);
  assert.deepEqual(dernier(), { type: 'ranger-dossiers-de-composants', dossiers: [PIECES] });
  // La réponse du sandbox ne redonne que les choix : les dossiers proposés restent, l'ancien part.
  b.recevoir({ dossiersDeComposants: { choisis: [PIECES] } });
  assert.deepEqual(vue(), [['Mode/clair/pieces', '26 dossiers', true], ['Mise en page/gabarits', '1 dossier', false]]);
});

test('sans dossier proposé ni coché, « Dossiers de composants » disparaît', async () => {
  const b = await page({ ...TOUT, dossiersDeComposants: { choisis: null, proposes: [] } });
  assert.ok(!titres(b).includes('Dossiers de composants'));
});

test('le sandbox range les dossiers cochés en structure libre, et rend le choix rangé', async () => {
  const b = fichier();
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.equal(b.derniere().dossiersDeComposants?.choisis, null, 'aucune réponse au départ');
  await traiter({ type: 'ranger-dossiers-de-composants', dossiers: [GABARITS] }, b.contexte);
  assert.deepEqual(b.derniere().dossiersDeComposants, { choisis: [GABARITS] });
  await traiter({ type: 'ranger-dossiers-de-composants', dossiers: [] }, b.contexte);
  assert.deepEqual(b.derniere().dossiersDeComposants, { choisis: [] }, 'une réponse vide reste une réponse');
});

test('en mode Tokens, aucun texte ne prête un choix au lecteur : un autre designer a pu le faire', () => {
  // Les phrases du mode Composant (`analyse.ts`, `corrections.ts`) rappellent le choix d'une carte : ce lot ne les juge pas.
  const DU_MODE_COMPOSANT = ['analyse.ts', 'corrections.ts'];
  const dossier = join(__dirname, '../src/ui/textes');
  const trouves = readdirSync(dossier).filter((nom) => nom.endsWith('.ts') && !DU_MODE_COMPOSANT.includes(nom) && /vous avez (?:choisi|coch[ée])/i.test(readFileSync(join(dossier, nom), 'utf8')));
  assert.deepEqual(trouves, []);
});
