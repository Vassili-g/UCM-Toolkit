/**
 * P58 8.3 (écran) et 8.9 : la question d'un dossier hors règle, de sa carte du mode Tokens au rangement et à la nouvelle analyse, puis les
 * phrases du mode Tokens sur les styles par écran. Variables et styles inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, StyleDOmbreLu, StyleLocalLu, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLesIgnores } from '../src/ecriture/ignores';
import { lireLesReglesRangees } from '../src/ecriture/configuration';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, curseurDeLAnalyse, journalDesChangements, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from './outils/configurationSansWorker';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeConstatDeStructure, carteDeStyleLie } from '../src/ui/structure/carte';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesConstats, lireLesCorrections } from '../src/ui/structure/lecture';
import { lireLesStylesLies } from '../src/ui/structure/stylesLies';
import { TEXTES_STRUCTURE as TEXTES } from '../src/ui/textes/structure';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { figmaLibre } from './outils/configurationDeTest';

poserLeDom();
beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

const REGLE = { source: 'Mise en page', cible: 'Tailles', type: null } as const;
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const NOMS = { nom: () => null, cle: () => null };
type Structure = Extract<PluginMessage, { type: 'structure' }>;

/** Neuf variables reliées, trois du dossier `texte` sans alias : une seule question, aucune carte par variable. */
function fichier(donnees = new Map<string, string>([['ucm_architect/regles-d-alias', JSON.stringify([REGLE])]])) {
  const tailles = [variableFigma('t12', 't', 'taille/12', 'FLOAT', { 't:v': 12 })];
  const reliees = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((n) => variableFigma(`ok-${n}`, 'm', `espace/${n}`, 'FLOAT', { 'm:v': alias('t12') }));
  const texte = ['x', 'y', 'z'].map((n) => variableFigma(`texte-${n}`, 'm', `texte/${n}`, 'FLOAT', { 'm:v': 12 }));
  const { port } = portDeTest(
    [collectionFigma('t', 'Tailles', ['v'], ['t12']), collectionFigma('m', 'Mise en page', ['v'], [...reliees, ...texte].map((v) => v.id))],
    [...tailles, ...reliees, ...texte],
  );
  const { contexte, figma } = figmaLibre(port, donnees);
  return { contexte, figma, donnees };
}

/** Le fichier lu par le vrai domaine `structure` : la lecture du catalogue passe par le port de Figma. */
async function lire(b: ReturnType<typeof fichier>) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (message) => messages.push(message) };
  const { ACCES_DE_FIGMA } = await import('../src/sandbox/structure');
  const traiterLaStructure = traiterAvec(ACCES_DE_FIGMA);
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const derniere = (): Structure => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { messages, contexte, traiterLaStructure, derniere };
}

const dossierDe = (message: Structure): Constat => message.constats.find(({ faits }) => faits.genre === 'dossier-hors-regle')!;

async function monter(b: ReturnType<typeof fichier>) {
  const { monterStructure } = await import('../src/ui/structure');
  const { monterLePanneauDesTokens } = await import('../src/ui/tokens/panneau');
  const { SANS_RENOMMAGES } = await import('../src/ui/tokens/cochage');
  const lecture = await lire(b);
  const element = () => document.createElement('div');
  const tokens = monterLePanneauDesTokens({ racine: element(), nomenclature: { questions: element(), renommages: element(), remises: element() }, auChangement() {} });
  const envoyes: { type: string }[] = [];
  const demandes: Promise<void>[] = [];
  const porter = (demande: Parameters<typeof traiter>[0] | Parameters<typeof lecture.traiterLaStructure>[0]): void => {
    envoyes.push(demande);
    demandes.push(demande.type === 'ranger-regles-d-alias' ? traiter(demande, lecture.contexte) : lecture.traiterLaStructure(demande as never, lecture.contexte));
  };
  const ecran = monterStructure({ pied: element(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as import('../src/ui/nomenclature/coquille').Coquille, {
    noms: NOMS, ouvrirLaFiche() {}, horsUcm: () => true,
    envoyer: porter,
    rangerLesRegles: (regles) => porter({ type: 'ranger-regles-d-alias', regles }),
  });
  ecran.demander();
  await Promise.all(demandes);
  ecran.recevoir(lecture.derniere());
  return { lecture, tokens, ecran, envoyes, demandes, alias: () => comme(tokens.hote('alias')) };
}

test('le message de la structure porte la question du dossier et les règles rangées, sans carte par variable', async () => {
  const lecture = await lire(fichier());
  const message = lecture.derniere();
  assert.equal(dossierDe(message).faits.dossier, 'texte');
  assert.equal(message.constats.filter(({ faits }) => faits.genre === 'alias-attendu').length, 0);
  assert.deepEqual(message.reglesDAlias, [REGLE]);
});

test('la carte du dossier est une question avec ses deux réponses, Choisir inactif, sans Ignorer ni fiche', async () => {
  const message = (await lire(fichier())).derniere();
  const [constat] = lireLesConstats(message.constats, NOMS);
  const carte = carteDeConstatDeStructure(constat, { inactif: false, question: true });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.tete.gabarit, 'question');
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Les 3 variables du dossier `texte` n’ont aucun alias vers `Tailles`. Dans les autres dossiers, 9 variables sur 9 en ont un.');
  assert.deepEqual(carte.encart?.forme === 'choix' ? carte.encart.reponses.map(({ texte }) => aplatirLesMorceaux(texte)) : null, ['C’est voulu, ne pas les signaler', 'Signaler les 3 variables']);
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Choisissez une réponse');
  assert.deepEqual(carte.actions?.map(({ libelle, inactive }) => [libelle, inactive]), [['Choisir', true]]);
  const categories = lireLesCategories({ nomenclature: null, constats: message.constats, corrections: [], noms: NOMS, partielle: false, horsUcm: true });
  assert.deepEqual(categories.find(({ id }) => id === 'alias')!.cartes.map(({ estUneQuestion }) => estUneQuestion), [true]);
});

for (const [rang, choix, cartes] of [[0, 'voulu', 0], [1, 'signaler', 1]] as const) {
  test(`Choisir « ${choix} » range la réponse par ranger-regles-d-alias, périme, et la nouvelle analyse ne pose plus la question`, async () => {
    const b = fichier();
    const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
    const ecran = await monter(b);
    const boutonChoisir = () => ecran.alias().querySelectorAll('button').find((bouton) => bouton.textContent === 'Choisir')!;
    assert.equal(boutonChoisir().disabled, true);
    const reponses = ecran.alias().querySelectorAll('input');
    assert.equal(reponses.length, 2);
    reponses[rang].checked = true;
    reponses[rang].dispatchEvent(new Event('change', { bubbles: true }));
    assert.equal(boutonChoisir().disabled, false);
    const curseur = curseurDeLAnalyse(identite) as number;
    boutonChoisir().clic();
    await Promise.all(ecran.demandes);
    const [rangement, relecture] = ecran.envoyes.slice(-2);
    assert.deepEqual(rangement, { type: 'ranger-regles-d-alias', regles: [{ ...REGLE, dossiers: [{ dossier: 'texte', choix }] }] });
    assert.equal(relecture.type, 'lire-structure');
    assert.deepEqual(lireLesReglesRangees(b.figma), [{ ...REGLE, dossiers: [{ dossier: 'texte', choix }] }]);
    assert.deepEqual(journalDesChangements()!.depuis(curseur).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine), ['configuration']);
    await ecran.lecture.traiterLaStructure({ type: 'lire-structure', demande: 9 }, ecran.lecture.contexte);
    const relue = ecran.lecture.derniere();
    assert.equal(dossierDe(relue), undefined);
    assert.equal(relue.constats.filter(({ faits }) => faits.genre === 'alias-attendu').length > 0, cartes > 0);
  });
}

// ---------- Styles par écran : les phrases du mode Tokens ----------

const jeux = (dossiers: string): Constat => ({ id: 'C63:jeux-identiques:x', code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits: { genre: 'jeux-identiques', jeux: dossiers, nombreDeJeux: 3, nombreDeStyles: 4, aGarder: 'Mobile' } });

test('des dossiers de styles identiques disent leurs styles, puis la conséquence à part', () => {
  const [constat] = lireLesConstats([jeux('Mobile\nTablette\nBureau')], NOMS);
  const carte = carteDeConstatDeStructure(constat, { inactif: false, question: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Les dossiers Mobile, Tablette et Bureau contiennent des styles liés aux mêmes variables. Ces styles ont les mêmes valeurs.');
  assert.equal(aplatirLesMorceaux(carte.consequence ?? []), 'Le mode du cadre détermine la valeur des variables.');
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Gardez les styles du dossier Mobile. Remplacez les styles des autres dossiers dans vos maquettes avant de les supprimer.');
});

test('un style différent des autres dit leur valeur ou leur désaccord, sans « jeu »', () => {
  const ecart = (autresDAccord: 'oui' | 'non'): Constat => ({
    id: 'C63:s:style-hors-du-jeu:famille', code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
    faits: { genre: 'style-hors-du-jeu', style: 'Bureau/Titre/Grand', champ: 'famille', jeu: 'Titre/Grand', nature: 'texte', valeur: 'Arial', autresDAccord, natureDesAutres: 'texte', valeurDesAutres: 'Inter' },
  });
  const dire = (constat: Constat) => { const [lu] = lireLesConstats([constat], NOMS); return { phrase: lu.phrase.join(''), statut: lu.statut }; };
  assert.deepEqual(dire(ecart('oui')), {
    phrase: 'La police de ce style est Arial. Les autres styles nommés Titre/Grand ont la police Inter. Vous avez choisi de comparer la police entre dossiers.',
    statut: 'Changez la police du style dans Figma. Pour conserver cette différence, cliquez sur « Garder cette différence ».',
  });
  assert.equal(dire(ecart('non')).phrase, 'La police de ce style est Arial. Les styles nommés Titre/Grand n’ont pas la même police. Vous avez choisi de comparer la police entre dossiers.');
});

// ---------- Une carte réunie : la ligne sautée nomme son style ----------

const DOSSIERS = ['Mobile', 'Bureau'];
const MODES = DOSSIERS.map((nom) => ({ id: nom, nom }));
const variable = (cle: string, valeurs: readonly number[]): VariableDuCatalogue => ({
  cle, nom: `Titre/${cle}`, collection: 'c', type: 'FLOAT', etat: 'presente', scopes: ['FONT_SIZE'], valeurs: Object.fromEntries(MODES.map(({ id }, i) => [id, { valeur: valeurs[i] }])),
});

test('quand Appliquer saute une ligne d’une carte réunie, le message cite le style sauté et lui seul', async () => {
  const { controlerLesStyles } = await import('@ucm-kit/core/controles');
  const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null, collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: MODES }], variables: [variable('taille', [14, 18])] };
  const styles: StyleLocalLu[] = ['Titre/Grand', 'Titre/Moyen'].flatMap((nom) => DOSSIERS.map((dossier, i): StyleLocalLu => ({ sorte: 'texte', id: `${dossier}/${nom}`, nom: `${dossier}/${nom}`, taille: [14, 18][i], liees: [] })));
  const constats = controlerLesStyles({ styles, catalogue, architecture: 'libre', choixDesJeux: { champs: [], espaces: false, exceptions: [] } });
  const element = () => document.createElement('div');
  const resultat = element();
  const rendu = monterLesCorrections({ element: resultat, hotes: { manquantes: element(), crans: element(), modes: element(), scopes: element(), rangement: element(), alias: element(), textes: element(), ombres: element() }, auChangement() {} });
  const lues = lireLesCorrections(constats.flatMap((c) => c.correction ? [c.correction] : []), NOMS, constats);
  assert.equal(lireLesStylesLies(constats).length, 1);
  assert.deepEqual(erreursDeCarte(carteDeStyleLie(lireLesStylesLies(constats)[0], { cochees: new Set(), inactif: false })), []);
  rendu.poser(lues);
  const sautee = constats.find((c) => c.faits.style === 'Bureau/Titre/Moyen' && c.correction)!;
  rendu.appliquee([sautee.correction!.id], 0, [{ id: sautee.correction!.id, motif: 'fait-faux' }], []);
  const texte = comme(resultat).textContent;
  assert.ok(texte.includes('Bureau/Titre/Moyen'), texte);
  assert.equal(texte.includes('Titre/Grand'), false, texte);
  assert.ok(texte.includes(TEXTES.motifDeSaut['fait-faux']!), texte);
});

// ---------- Trois ombres gardées par un seul bouton ----------

const NOIR = { r: 0, g: 0, b: 0, a: 1 };
const ombre = (nom: string): StyleDOmbreLu => ({ sorte: 'ombre', id: nom, nom: `Ombre/${nom}`, effets: [{ type: 'DROP_SHADOW', couleur: NOIR, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }] });

test('« Garder tel quel » sur la carte de trois ombres, par ses vrais boutons : les trois se rangent, sans refus « occupé »', async () => {
  const a = atelierDEcriture();
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null, collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: MODES }], variables: [variable('taille', [14, 18])] };
  const acces: Partial<Acces> = {
    horsUcm: () => true, catalogueLibre: async () => catalogue, styles: async () => ['Douce', 'Forte', 'Claire'].map(ombre),
    reglages: async () => ({ ecriture: null, cles: lireLesIgnores(a.api as never) }), rangement: () => rangementDeFigma(a.api as never),
  };
  const traiterLaStructure = traiterAvec(accesDeStructure(acces));
  const { monterLesStylesEnDur } = await import('../src/ui/structure/stylesEnDur');
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const derniere = () => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const hotes = { textes: document.createElement('div'), ombres: document.createElement('div') };
  const demandes: Promise<void>[] = [];
  const montage = monterLesStylesEnDur(hotes, () => false, { garder: (constat) => { demandes.push(traiterLaStructure({ type: 'garder-un-ecart-de-paire', demande: demandes.length + 2, constat }, contexte)); } });
  montage.poser(derniere().constats);
  comme(hotes.ombres).querySelectorAll('.carte-constat button')[0].clic();
  assert.equal(demandes.length, 3);
  await Promise.all(demandes);
  assert.deepEqual(lireLesIgnores(a.api as never).sort(), ['C95:Claire', 'C95:Douce', 'C95:Forte']);
  assert.deepEqual(derniere().constats.filter((c) => c.code === 'C95'), []);
  assert.equal(JSON.stringify(messages).includes('occupe'), false);
});
