/**
 * P46, lot 5.14 : les jeux de styles de la déclaration E, de l'onglet Library aux cartes du mode Tokens et à leurs exceptions. Dossiers
 * Bureau, Tablette et Mobile, styles Titre/Grand, Titre/Moyen et Corps/Normal, variables Texte/graisse/bold, Texte/graisse/medium et
 * Contenu/bouton/envoyer : tous inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { SANS_CHOIX_DE_JEUX, type CatalogueDeReference, type ChoixDesJeux, type Constat, type StyleDeTexteLu, type StyleLocalLu } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, CLES_D_ARCHITECT, ESPACE_ARCHITECT, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { lireLeChoixDesJeuxRange } from '../src/ecriture/configuration';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, journalDesChangements, curseurDeLAnalyse, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { ACCES_DE_FIGMA, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure, carteDeModes } from '../src/ui/structure/carte';
import { lireLesConstats, lireLesCorrections } from '../src/ui/structure/lecture';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { bancDeLaConfiguration, envoyes, figmaLibre } from './outils/configurationDeTest';
import { lireLaStructureDeBoutEnBout } from './outils/structureDeBoutEnBout';

const CLE_DES_JEUX = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.jeuxDeStyles}`;

test('R6 range les modes des dossiers et périme seulement un changement effectif', async () => {
  const b = fichierLibre();
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  const modesDesDossiers = [{ dossier: 'A', collection: 'c', mode: 'petit' }];
  await traiter({ type: 'ranger-modes-des-jeux', modesDesDossiers }, b.contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).modesDesDossiers, modesDesDossiers);
  const compte = () => journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter(e => e.nature === 'ecriture').length;
  assert.equal(compte(), 1);
  await traiter({ type: 'ranger-modes-des-jeux', modesDesDossiers }, b.contexte);
  assert.equal(compte(), 1);
});
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const DOSSIERS = ['Bureau', 'Tablette', 'Mobile'];

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

// ---------- Le fichier : styles, variables de graisse et textes ----------

const styleFigma = (nom: string, plus: object = {}) => ({
  id: `S:${nom}`, name: nom, fontName: { family: 'Inter', style: 'Bold' }, fontSize: 16, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 },
  paragraphSpacing: 0, paragraphIndent: 0, boundVariables: {}, ...plus,
});
/** Trois jeux de trois styles : la graisse de Titre/Grand est liée à Texte/graisse/medium à Tablette, à Texte/graisse/bold ailleurs. */
const stylesFigma = () => [
  ...DOSSIERS.map((dossier) => styleFigma(`${dossier}/Titre/Grand`, { boundVariables: { fontStyle: alias(dossier === 'Tablette' ? 'medium' : 'bold') } })),
  ...DOSSIERS.map((dossier) => styleFigma(`${dossier}/Titre/Moyen`, { boundVariables: { fontStyle: alias('bold') } })),
  ...DOSSIERS.map((dossier) => styleFigma(`${dossier}/Corps/Normal`, { boundVariables: { fontStyle: alias('bold') } })),
];

/** Un fichier sans déclaration UCM : la collection Texte porte les graisses, Textes porte les libellés, dont « Envoyer  » (deux espaces) en mode Clair. */
function fichierLibre(donnees = new Map<string, string>()) {
  const { port } = portDeTest(
    [collectionFigma('g1', 'Texte', ['Valeur'], ['bold', 'medium']), collectionFigma('t1', 'Textes', ['Clair', 'Sombre'], ['envoyer', 'annuler'])],
    [
      variableFigma('bold', 'g1', 'graisse/bold', 'STRING', { 'g1:Valeur': 'Bold' }),
      variableFigma('medium', 'g1', 'graisse/medium', 'STRING', { 'g1:Valeur': 'Medium' }),
      variableFigma('envoyer', 't1', 'Contenu/bouton/envoyer', 'STRING', { 't1:Clair': 'Envoyer  ', 't1:Sombre': 'Envoyer' }),
      variableFigma('annuler', 't1', 'Contenu/bouton/annuler', 'STRING', { 't1:Clair': 'Annuler', 't1:Sombre': 'Annuler' }),
    ],
  );
  const { contexte, messages, figma } = figmaLibre(port, donnees);
  Object.assign(figma, { getLocalTextStylesAsync: async () => stylesFigma() });
  const derniere = () => messages.filter((message) => message.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  return { contexte, donnees, messages, derniere, figma };
}

type Structure = Extract<PluginMessage, { type: 'structure' }>;

// ---------- Le sandbox : proposer, ranger, périmer ----------

test('lire-regles-d-alias propose les jeux, le compte de chaque champ et les valeurs avec une espace, sans choix au départ', async () => {
  const b = fichierLibre();
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().jeux!.map(({ nom, dossiers, nombre, gardees }) => [nom, dossiers, nombre, gardees]), [['Titre/Grand', DOSSIERS, 3, 0], ['Titre/Moyen', DOSSIERS, 3, 0], ['Corps/Normal', DOSSIERS, 3, 0]]);
  const compte = (cle: string) => b.derniere().champsDesJeux!.find((champ) => champ.cle === cle);
  assert.deepEqual(compte('graisse'), { cle: 'graisse', identiques: 2, sur: 3 });
  assert.deepEqual(compte('famille'), { cle: 'famille', identiques: 3, sur: 3 });
  assert.equal(b.derniere().espaces, 1);
  assert.deepEqual(b.derniere().choixDesJeux, SANS_CHOIX_DE_JEUX);
});

test('ranger-champ-de-jeu et ranger-regle-des-espaces rangent le choix à la racine, et seul un changement effectif périme l’analyse', async () => {
  const b = fichierLibre();
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: true }, b.contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma), { champs: ['graisse'], espaces: false, exceptions: [] });
  assert.deepEqual(b.derniere().choixDesJeux, { champs: ['graisse'], espaces: false, exceptions: [] });
  assert.equal(b.derniere().jeux, undefined);
  const ecritures = () => journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine);
  assert.deepEqual(ecritures(), ['configuration']);
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: true }, b.contexte);
  assert.deepEqual(ecritures(), ['configuration']);
  await traiter({ type: 'ranger-regle-des-espaces', coche: true }, b.contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma), { champs: ['graisse'], espaces: true, exceptions: [] });
  assert.deepEqual(ecritures(), ['configuration', 'configuration']);
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: false }, b.contexte);
  await traiter({ type: 'ranger-regle-des-espaces', coche: false }, b.contexte);
  assert.equal(b.donnees.get(CLE_DES_JEUX), '');
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma), SANS_CHOIX_DE_JEUX);
});

test('les exceptions rangées restent quand un champ se décoche, et la lecture compte les différences gardées du jeu', async () => {
  const rangee = { champs: ['graisse'], espaces: true, exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }] };
  const b = fichierLibre(new Map([[CLE_DES_JEUX, JSON.stringify(rangee)]]));
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: false }, b.contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma), { ...rangee, champs: [] });
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().jeux!.map(({ nom, gardees }) => [nom, gardees]), [['Titre/Grand', 1], ['Titre/Moyen', 0], ['Corps/Normal', 0]]);
});

test('en structure UCM, la lecture ne propose aucun jeu et le choix ne se range pas', async () => {
  const b = fichierLibre(new Map([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, texteDeLArchitectureDuFichier(true)]]));
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().jeux, []);
  await traiter({ type: 'ranger-champ-de-jeu', champ: 'graisse', coche: true }, b.contexte);
  await traiter({ type: 'ranger-regle-des-espaces', coche: true }, b.contexte);
  assert.equal(b.donnees.get(CLE_DES_JEUX), undefined);
});

// ---------- Le mode Tokens : les constats et leurs exceptions ----------

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const style = (nom: string, graisse = 'Bold'): StyleDeTexteLu => ({ sorte: 'texte', id: `S:${nom}`, nom, famille: 'Inter', graisse, taille: 16, interligne: { unite: 'PIXELS', valeur: 24 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [] });
const stylesDuJeu = (): StyleLocalLu[] => DOSSIERS.map((dossier) => style(`${dossier}/Titre/Grand`, dossier === 'Tablette' ? 'Regular' : 'Bold'));
const catalogue = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [{ cle: 'Textes', nom: 'Textes', role: null, modes: [{ id: 'm1', nom: 'Clair' }, { id: 'm2', nom: 'Sombre' }], etat: 'lue' }],
  variables: [
    { cle: 'envoyer', nom: 'Contenu/bouton/envoyer', collection: 'Textes', type: 'STRING', etat: 'presente', valeurs: { m1: { valeur: 'Envoyer  ' }, m2: { valeur: 'Envoyer' } } },
    { cle: 'couleur', nom: 'Couleur/bleu', collection: 'Textes', type: 'COLOR', etat: 'presente', valeurs: { m1: { valeur: BLEU } } },
  ],
});
const choisi: ChoixDesJeux = { champs: ['graisse'], espaces: true, exceptions: [] };

async function lire(plus: Partial<Acces>, figma: PluginAPI = {} as PluginAPI) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue(), styles: async () => stylesDuJeu(), ...plus });
  await traiterAvec(acces)({ type: 'lire-structure', demande: 1 }, contexte);
  const message = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { message, traiter: async (demande: Parameters<ReturnType<typeof traiterAvec>>[0]) => { messages.length = 0; await traiterAvec(acces)(demande, contexte); return [...messages]; } };
}

const ecarts = (message: Structure): Constat[] => message.constats.filter(({ faits }) => faits.genre === 'style-hors-du-jeu' || faits.genre === 'texte-avec-espace');

test('D1 cliquer Garder sur la correction range le jeu dans Figma et retire sa carte', async () => {
  const { comme } = await import('../../plugin-socle/tests/aides/domDeTest');
  const { monterStructure } = await import('../src/ui/structure');
  const { monterLePanneauDesTokens } = await import('../src/ui/tokens/panneau');
  const { SANS_RENOMMAGES } = await import('../src/ui/tokens/cochage');
  const b = fichierLibre(new Map([[CLE_DES_JEUX, JSON.stringify({ champs: ['graisse'], espaces: false, exceptions: [] })]]));
  const lecture = await lireLaStructureDeBoutEnBout(b.contexte);
  const element = () => document.createElement('div');
  const racine = element();
  const tokens = monterLePanneauDesTokens({ racine, nomenclature: { questions: element(), renommages: element(), remises: element() }, auChangement() {} });
  const demandes: Promise<void>[] = [];
  const ecran = monterStructure({ pied: element(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as import('../src/ui/nomenclature/coquille').Coquille, {
    noms: { nom: () => null, cle: () => null }, ouvrirLaFiche() {}, horsUcm: () => true,
    envoyer: demande => { demandes.push(lecture.traiterLaStructure(demande, lecture.contexte)); },
  });
  ecran.demander();
  await Promise.all(demandes);
  ecran.recevoir(lecture.derniere());
  const bouton = comme(tokens.hote('textes')).querySelectorAll('button').find(b => b.textContent === 'Garder cette différence');
  assert.ok(bouton);
  bouton.clic();
  await Promise.all(demandes);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).exceptions, [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }]);
  assert.equal(ecarts(lecture.derniere()).length, 0);
  ecran.recevoir(lecture.derniere());
  assert.equal(comme(tokens.hote('textes')).querySelectorAll('button').some(b => b.textContent === 'Garder cette différence'), false);
});

test('sans case cochée, le mode Tokens ne dit rien ; cochées, seul le style reçoit une correction', async () => {
  assert.deepEqual(ecarts((await lire({ choixDesJeux: () => SANS_CHOIX_DE_JEUX })).message), []);
  const { message } = await lire({ choixDesJeux: () => choisi });
  assert.deepEqual(ecarts(message).map(({ faits }) => [faits.genre, faits.style ?? faits.chemin]), [['style-hors-du-jeu', 'Tablette/Titre/Grand'], ['texte-avec-espace', 'Textes/Contenu/bouton/envoyer']]);
  assert.equal(message.corrections.length, 2);
  assert.equal(ecarts(message)[0].correction?.id, message.corrections[0].id);
  assert.equal(ecarts(message)[1].correction, undefined);
  assert.equal(ecarts(message)[1].corrections?.[0].id, message.corrections[1].id);
  assert.equal(ecarts(message).every((constat) => constat.question === undefined), true);
});

test('en structure UCM, aucune carte de jeu ni de texte', async () => {
  const { message } = await lire({ horsUcm: () => false, catalogue: async () => null, choixDesJeux: () => choisi });
  assert.deepEqual(ecarts(message), []);
});

test('Garder range l’exception du style ou du texte par l’accès, relit la structure et la carte disparaît', async () => {
  let rangees: ChoixDesJeux = choisi;
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({
    choixDesJeux: () => rangees,
    garderUnEcartDeJeu: (_contexte, exception) => { demandes.push(exception); rangees = { ...rangees, exceptions: [...rangees.exceptions, exception] }; return true; },
  });
  const [style_, texte] = ecarts(message);
  const rendus = await relancer({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: style_.id });
  assert.deepEqual(demandes, [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }]);
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.equal(apres.demande, 2);
  assert.deepEqual(ecarts(apres).map(({ id }) => id), [texte.id]);
  await relancer({ type: 'garder-un-ecart-de-jeu', demande: 3, constat: texte.id });
  assert.deepEqual(demandes[1], { variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' });
});

test('Garder sur un constat inconnu ou qui n’est pas un écart de jeu ne range rien', async () => {
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({ choixDesJeux: () => choisi, garderUnEcartDeJeu: (_c, exception) => { demandes.push(exception); return true; } });
  await relancer({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: 'inconnu' });
  const autre = message.constats.find(({ faits }) => faits.genre !== 'style-hors-du-jeu' && faits.genre !== 'texte-avec-espace');
  if (autre) await relancer({ type: 'garder-un-ecart-de-jeu', demande: 3, constat: autre.id });
  assert.deepEqual(demandes, []);
});

test('de bout en bout, Garder se range dans le choix du document, qui compte la différence gardée, et la carte ne revient pas', async () => {
  const b = fichierLibre(new Map([[CLE_DES_JEUX, JSON.stringify({ champs: ['graisse'], espaces: true, exceptions: [] })]]));
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (message) => messages.push(message) };
  const traiterLaStructure = traiterAvec(ACCES_DE_FIGMA);
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const premiere = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const carte = ecarts(premiere).find(({ faits }) => faits.genre === 'style-hors-du-jeu');
  const texte = ecarts(premiere).find(({ faits }) => faits.genre === 'texte-avec-espace');
  assert.ok(carte && texte, 'le style et le texte donnent chacun leur carte');
  assert.deepEqual([carte.faits.style, carte.faits.valeur, carte.faits.valeurDesAutres, carte.faits.nature], ['Tablette/Titre/Grand', 'Texte/graisse/medium', 'Texte/graisse/bold', 'lie']);
  await traiterLaStructure({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: carte.id }, contexte);
  await traiterLaStructure({ type: 'garder-un-ecart-de-jeu', demande: 3, constat: texte.id }, contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma), {
    champs: ['graisse'], espaces: true, exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }, { variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' }],
  });
  const apres = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  assert.equal(apres.demande, 3);
  assert.deepEqual(ecarts(apres), []);
  await traiter({ type: 'lire-regles-d-alias' }, contexte);
  const lue = messages.filter((m) => m.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  assert.deepEqual(lue.jeux!.map(({ nom, gardees }) => [nom, gardees]), [['Titre/Grand', 1], ['Titre/Moyen', 0], ['Corps/Normal', 0]]);
});

test('Garder périme l’analyse du composant comme une règle d’alias', async () => {
  const b = fichierLibre(new Map([[CLE_DES_JEUX, JSON.stringify({ champs: ['graisse'], espaces: false, exceptions: [] })]]));
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { ...b.contexte, envoyer: (message) => messages.push(message) };
  const traiterLaStructure = traiterAvec(ACCES_DE_FIGMA);
  await traiterLaStructure({ type: 'lire-structure', demande: 1 }, contexte);
  const carte = ecarts(messages.filter((m): m is Structure => m.type === 'structure').at(-1)!)[0];
  await traiterLaStructure({ type: 'garder-un-ecart-de-jeu', demande: 2, constat: carte.id }, contexte);
  const ecritures = journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine);
  assert.deepEqual(ecritures, ['configuration']);
});

// ---------- Les cartes du mode Tokens ----------

const noms = { nom: () => null, cle: () => null };
const carteDe = async (constat: Constat, tous: readonly Constat[]) => {
  const lue = lireLesConstats(tous, noms).find(({ id }) => id === constat.id)!;
  const carte = carteDeConstatDeStructure(lue, { inactif: false, question: false, horsUcm: true });
  return { lue, carte, texte: JSON.stringify(carte) };
};

test('sans proposition retenue, la carte du style garde sa phrase et son bouton Garder dans Textes', async () => {
  const { message } = await lire({ choixDesJeux: () => ({ ...choisi, espaces: false }) });
  const constat = { ...ecarts(message)[0], correction: undefined };
  const { lue, carte, texte } = await carteDe(constat, [constat]);
  assert.equal(lue.groupe, 'textes');
  for (const phrase of ['La graisse de ce style est ', 'Regular', '. Les autres styles du jeu Titre/Grand ont la graisse ', 'Bold', '. Vous avez choisi une graisse identique dans chaque jeu.', 'Changez la graisse du style dans Figma ou cliquez sur « Garder cette différence » si elle est voulue']) {
    assert.ok(texte.includes(phrase), phrase);
  }
  assert.ok(texte.includes('Tablette / Titre / Grand'));
  assert.deepEqual(carte.actions!.map(({ id, libelle }) => [id, libelle]), [[ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder cette différence']]);
  assert.equal(/"signe":"(theme|primitives|brands|utility|components|layout)"/u.test(texte), false);
  assert.equal(carte.actions!.some(({ id }) => id === 'ignorer'), false);
  assert.equal(lue.constat, undefined);
});

test('une graisse liée se dit par sa variable, trois valeurs différentes ne désignent aucun côté juste', async () => {
  const styles: StyleLocalLu[] = [
    { ...style('Bureau/Titre/Grand'), liees: ['fontStyle'], liaisons: [{ champ: 'fontStyle', variable: { id: 'b', cle: 'b', nom: 'graisse/bold', collection: 'Texte', type: 'STRING', distante: false } }] },
    style('Tablette/Titre/Grand', 'Regular'), style('Mobile/Titre/Grand', 'Medium'),
  ];
  const { message } = await lire({ choixDesJeux: () => ({ ...choisi, espaces: false }), styles: async () => styles });
  assert.equal(ecarts(message).length, 3);
  const premiere = await carteDe(ecarts(message)[0], message.constats);
  for (const phrase of ['La graisse de ce style est ', 'liée à ', 'Texte/graisse/bold', '. Les styles du jeu Titre/Grand n’ont pas la même graisse. Vous avez choisi une graisse identique dans chaque jeu.']) assert.ok(premiere.texte.includes(phrase), phrase);
  assert.equal(premiere.texte.includes('Les autres styles'), false);
});

test('la carte du texte a sa phrase, son geste, sa ligne cochée et son bouton Garder, rangée dans Textes', async () => {
  const { message } = await lire({ choixDesJeux: () => ({ ...choisi, champs: [] }) });
  const lues = lireLesCorrections(message.corrections, noms, message.constats);
  assert.equal(lues.modes.length, 1);
  const [lue] = lues.modes;
  assert.equal(lue.groupe, 'textes');
  assert.equal(lue.cocheeParDefaut, true);
  assert.equal(lue.variable, 'Textes/Contenu/bouton/envoyer');
  const carte = carteDeModes(lue, { inactif: false, cochees: new Set(lue.lignes.map(({ id }) => id)) });
  const texte = JSON.stringify(carte);
  for (const phrase of ['Le texte de cette variable finit par une espace dans le mode Clair. Vous avez choisi des textes sans espace au début ni à la fin.', 'Cochez les modes où retirer l’espace, puis cliquez sur Appliquer, ou cliquez sur « Garder cette espace » si elle est voulue', '« Envoyer   »', '« Envoyer »']) assert.ok(texte.includes(phrase), phrase);
  assert.deepEqual(carte.actions!.map(({ id, libelle }) => [id, libelle]), [[ACTIONS_DE_STRUCTURE.garderUnEcart, 'Garder cette espace']]);
  assert.equal(/"signe":"(theme|primitives|brands|utility|components|layout)"/u.test(texte), false);
  assert.deepEqual(erreursDeCarte(carte), []);
});

test('les deux cartes comptent dans la catégorie Textes du mode Tokens', async () => {
  const { message } = await lire({ choixDesJeux: () => choisi });
  const textes = lireLesCategories({ nomenclature: null, constats: message.constats, corrections: message.corrections, noms, partielle: false, horsUcm: true }).filter(({ id }) => id === 'textes');
  assert.equal(textes.length, 1);
  // Les trois styles du fichier de test gardent des champs en dur : leurs C95 sont dans la même catégorie.
  // Le style et le texte à espace ont chacun une correction : plus aucune carte de constat sans proposition.
  assert.deepEqual(textes[0].cartes.filter((carte) => carte.sorte === 'constat').map((carte) => carte.sorte), []);
  assert.equal(textes[0].cartes.filter((carte) => carte.sorte === 'correction').length, 2);
  assert.equal(textes[0].nombre, 5);
});

// ---------- La Configuration : les sections « Jeux de styles » et « Textes des variables » ----------

const jeux = [
  { nom: 'Titre/Grand', dossiers: DOSSIERS, nombre: 3, gardees: 1 },
  { nom: 'Titre/Moyen', dossiers: DOSSIERS, nombre: 3, gardees: 0 },
  { nom: 'Corps/Normal', dossiers: ['Bureau', 'Tablette'], nombre: 2, gardees: 0 },
];
const champsDesJeux = [
  { cle: 'famille', identiques: 3, sur: 3 }, { cle: 'graisse', identiques: 2, sur: 3 }, { cle: 'taille', identiques: 0, sur: 3 }, { cle: 'interligne', identiques: 1, sur: 3 },
  { cle: 'espacement', identiques: 3, sur: 3 }, { cle: 'espacement-des-paragraphes', identiques: 3, sur: 3 }, { cle: 'retrait-des-paragraphes', identiques: 3, sur: 3 },
];

test('la section liste les jeux avec leur détail, sous « Comparer deux groupes »', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 4 });
  const lignes = b.panneau().querySelectorAll('.config-jeu');
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-phrase')!.textContent), ['Titre/Grand dans Bureau, Tablette et Mobile', 'Titre/Moyen dans Bureau, Tablette et Mobile', 'Corps/Normal dans Bureau et Tablette']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-detail')!.textContent), ['3 styles · 1 différence gardée', '3 styles', '2 styles']);
  assert.deepEqual(lignes[0].querySelectorAll('code').map((code) => code.textContent), ['Titre/Grand', 'Bureau', 'Tablette', 'Mobile']);
  const texte = b.panneau().textContent;
  assert.ok(texte.indexOf('Comparer deux groupes') < texte.indexOf('Jeux de styles'));
  assert.ok(texte.includes('Des styles comme Bureau/Titre/Grand et Mobile/Titre/Grand sont des versions d’un même style pour plusieurs écrans. Architect réunit en jeu les styles de texte qui portent le même nom dans des dossiers différents. Cochez les champs qui doivent rester identiques dans chaque jeu. Aucun champ n’est coché au départ. Le mode Tokens signalera chaque style dont un champ coché diffère des autres styles de son jeu.'));
  assert.ok(texte.includes('Champs identiques dans chaque jeu'));
});

test('les champs arrivent décochés avec leur compte ; cocher envoie la demande, décocher aussi', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 4 });
  const champs = b.panneau().querySelectorAll('.config-champ');
  assert.deepEqual(champs.map((ligne) => ligne.querySelector('.config-phrase')!.textContent), ['Police', 'Graisse', 'Taille', 'Interligne', 'Espacement des lettres', 'Espacement des paragraphes', 'Retrait des paragraphes']);
  assert.deepEqual(champs.map((ligne) => ligne.querySelector('.config-detail')!.textContent).slice(0, 4), ['identique dans 3 jeux sur 3', 'identique dans 2 jeux sur 3', 'identique dans 0 jeu sur 3', 'identique dans 1 jeu sur 3']);
  assert.deepEqual(champs.map((ligne) => ligne.querySelector('input')!.checked), champs.map(() => false));
  champs[1].querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-champ-de-jeu', champ: 'graisse', coche: true });
  b.recevoir({ choixDesJeux: { champs: ['graisse'], espaces: false, exceptions: [] } });
  const apres = b.panneau().querySelectorAll('.config-champ');
  assert.deepEqual(apres.map((ligne) => ligne.querySelector('input')!.checked), [false, true, false, false, false, false, false]);
  apres[1].querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-champ-de-jeu', champ: 'graisse', coche: false });
});

test('le détail d’un champ dit « 1 jeu » au singulier', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 4 });
  assert.equal(b.panneau().querySelectorAll('.config-champ')[3].querySelector('.config-detail')!.textContent, 'identique dans 1 jeu sur 3');
});

test('la section « Textes des variables » arrive décochée avec son compte ; cocher envoie la demande', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 4 });
  const [ligne] = b.panneau().querySelectorAll('.config-espaces');
  assert.equal(ligne.querySelector('.config-phrase')!.textContent, 'Les textes des variables ne commencent ni ne finissent par une espace');
  assert.equal(ligne.querySelector('.config-detail')!.textContent, '4 valeurs en ont une');
  assert.equal(ligne.querySelector('input')!.checked, false);
  const texte = b.panneau().textContent;
  assert.ok(texte.includes('Textes des variables'));
  assert.ok(texte.includes('Une espace au début ou à la fin d’un texte peut être voulue. Cochez cette règle si vos textes n’en ont jamais. Le mode Tokens signalera alors chaque texte qui en a une.'));
  ligne.querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regle-des-espaces', coche: true });
  b.recevoir({ choixDesJeux: { champs: [], espaces: true, exceptions: [] } });
  assert.equal(b.panneau().querySelectorAll('.config-espaces')[0].querySelector('input')!.checked, true);
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 1 });
  assert.equal(b.panneau().querySelectorAll('.config-espaces')[0].querySelector('.config-detail')!.textContent, '1 valeur en a une');
});

test('sans jeu, la section le dit et ne montre aucun champ ; la réponse d’une règle d’alias garde les jeux', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux: [], champsDesJeux: champsDesJeux.map((champ) => ({ ...champ, identiques: 0, sur: 0 })), choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 0 });
  assert.ok(b.panneau().textContent.includes('Aucun style de texte de ce fichier n’a le même nom dans des dossiers différents.'));
  assert.equal(b.panneau().querySelectorAll('.config-champ').length, 0);
  b.recevoir({ jeux, champsDesJeux, choixDesJeux: SANS_CHOIX_DE_JEUX, espaces: 4 });
  b.recevoir({ rangees: [] });
  assert.equal(b.panneau().querySelectorAll('.config-jeu').length, 3);
});

// ---------- 5.17 : « Ne plus garder » ----------

const gardesDeJeu = (message: Structure): Constat[] => [...(message.ignores.gardes ?? [])];
const exceptionsRangees: ChoixDesJeux = { ...choisi, exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }, { variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' }] };

test('5.17 : le style et le texte gardés sont dans les gardés du message, plus dans les constats à faire', async () => {
  const { message } = await lire({ choixDesJeux: () => exceptionsRangees });
  assert.deepEqual(ecarts(message), []);
  assert.deepEqual(gardesDeJeu(message).map(({ faits }) => [faits.genre, faits.style ?? faits.chemin, faits.garde]), [
    ['style-hors-du-jeu', 'Tablette/Titre/Grand', 'oui'], ['texte-avec-espace', 'Textes/Contenu/bouton/envoyer', 'oui'],
  ]);
});

test('5.17 : Ne plus garder retire l’exception du style ou du texte par l’accès, et la carte revient à faire', async () => {
  let rangees: ChoixDesJeux = exceptionsRangees;
  const demandes: unknown[] = [];
  const { message, traiter: relancer } = await lire({
    choixDesJeux: () => rangees,
    nePlusGarderUnEcartDeJeu: (_contexte, exception) => { demandes.push(exception); rangees = { ...rangees, exceptions: rangees.exceptions.filter((autre) => JSON.stringify(autre) !== JSON.stringify(exception)) }; return true; },
  });
  const [style_, texte] = gardesDeJeu(message);
  const rendus = await relancer({ type: 'ne-plus-garder-un-ecart', demande: 2, constat: style_.id });
  assert.deepEqual(demandes, [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }]);
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.deepEqual(ecarts(apres).map(({ id }) => id), [style_.id]);
  assert.deepEqual(gardesDeJeu(apres).map(({ id }) => id), [texte.id]);
  await relancer({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: texte.id });
  assert.deepEqual(demandes[1], { variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' });
});

test('5.17 : de bout en bout, Ne plus garder retire l’exception du choix du document, qui compte une différence gardée de moins', async () => {
  const b = fichierLibre(new Map([[CLE_DES_JEUX, JSON.stringify(exceptionsRangees)]]));
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  const { messages, contexte, traiterLaStructure, premiere } = await lireLaStructureDeBoutEnBout(b.contexte);
  const carte = gardesDeJeu(premiere).find(({ faits }) => faits.genre === 'style-hors-du-jeu');
  assert.ok(carte, 'le style gardé est rendu dans les gardés');
  const curseur = curseurDeLAnalyse(identite) as number;
  await traiterLaStructure({ type: 'ne-plus-garder-un-ecart', demande: 2, constat: carte.id }, contexte);
  assert.deepEqual(lireLeChoixDesJeuxRange(b.figma).exceptions, [{ variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' }]);
  const apres = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  assert.deepEqual(ecarts(apres).map(({ faits }) => faits.genre), ['style-hors-du-jeu']);
  assert.deepEqual(gardesDeJeu(apres).map(({ faits }) => faits.genre), ['texte-avec-espace']);
  assert.deepEqual(journalDesChangements()!.depuis(curseur).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine), ['configuration']);
  await traiter({ type: 'lire-regles-d-alias' }, contexte);
  const lue = messages.filter((m) => m.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  assert.deepEqual(lue.jeux!.map(({ nom, gardees }) => [nom, gardees]), [['Titre/Grand', 0], ['Titre/Moyen', 0], ['Corps/Normal', 0]]);
});
