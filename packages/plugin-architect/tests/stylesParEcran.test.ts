/**
 * P58, 11.6 et 8.8 : une seule question pour les styles rangés par écran, une carte pour les ombres sans variable sur les mêmes champs, et
 * leurs gestes jusqu'à l'écriture et au rangement. Styles et variables inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLesStyles, type CatalogueDeReference, type StyleDeTexteLu, type StyleDOmbreLu, type StyleLocalLu, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLesIgnores } from '../src/ecriture/ignores';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec } from '../src/sandbox/structure';
import { carteDeDefaut, type DefautLu } from '../src/ui/structure/alias';
import { carteDeStyleLie } from '../src/ui/structure/carte';
import { carteDesStylesEnDur, grouperLesStylesEnDur, monterLesStylesEnDur } from '../src/ui/structure/stylesEnDur';
import { lireLesStylesLies } from '../src/ui/structure/stylesLies';
import { lireLesStylesParEcran } from '../src/ui/structure/stylesParEcran';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { modeTokensDuFichier } from './outils/ecranDesAlias';

poserLeDom();
test('12.4.11 le titre compte chaque style Figma, même quand les noms sont réunis', () => {
  const constats = Array.from({ length: 108 }, (_, i) => ({ id: `c${i}`, faits: { genre: 'style-du-mode', jeu: `Titre/${i % 36}`, style: `Ecran${Math.floor(i / 36)}/Titre/${i % 36}`, champ: 'fontSize' }, correction: { id: `r${i}` } })) as unknown as Constat[];
  assert.match(lireLesStylesParEcran(constats)[0].defauts[0].titre, /108 styles/);
});
test('12.4.11 deux styles Figma de même nom comptent chacun une fois', () => {
  const constats = ['premier', 'second'].map(styleId => ({ id: styleId, faits: { genre: 'style-du-mode', jeu: 'Titre', style: 'Bureau/Titre', styleId, champ: 'fontSize' }, correction: { id: styleId } })) as unknown as Constat[];
  assert.match(lireLesStylesParEcran(constats)[0].defauts[0].titre, /2 styles/);
});
beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

const DOSSIERS = ['Mobile', 'Tablette', 'Bureau'];
const MODES = DOSSIERS.map((nom) => ({ id: nom, nom }));

const variable = (cle: string, nom: string, valeurs: readonly number[], scope: string): VariableDuCatalogue => ({
  cle, nom, collection: 'c', type: 'FLOAT', etat: 'presente', scopes: [scope], valeurs: Object.fromEntries(MODES.map(({ id }, i) => [id, { valeur: valeurs[i] }])),
});
const catalogue: CatalogueDeReference = {
  version: 1, architecture: 'libre', library: null,
  collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: MODES }],
  variables: [
    variable('t-titre', 'Titre/taille', [14, 16, 18], 'FONT_SIZE'), variable('i-titre', 'Titre/interligne', [20, 24, 28], 'LINE_HEIGHT'),
    variable('t-corps', 'Corps/taille', [11, 12, 13], 'FONT_SIZE'), variable('i-corps', 'Corps/interligne', [15, 17, 19], 'LINE_HEIGHT'),
  ],
};
const textes = (nom: string, tailles: readonly number[], lignes: readonly number[], plus: Partial<StyleDeTexteLu> = {}): StyleDeTexteLu[] => DOSSIERS.map((dossier, i) => ({
  sorte: 'texte', id: `${dossier}/${nom}`, nom: `${dossier}/${nom}`, taille: tailles[i], interligne: { unite: 'PIXELS', valeur: lignes[i] }, liees: [], ...plus,
}));
const GRAND = textes('Titre/Grand', [14, 16, 18], [20, 24, 28]);
const MOYEN = textes('Titre/Moyen', [14, 16, 18], [20, 24, 28]);
const CORPS = textes('Corps/Texte', [11, 12, 13], [15, 17, 19]);

const constatsDe = (styles: readonly StyleLocalLu[], base = catalogue): Constat[] => controlerLesStyles({ styles, catalogue: base, architecture: 'libre', choixDesJeux: { champs: [], espaces: false, exceptions: [] } });
const derniere = (messages: readonly PluginMessage[]) => messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!;
const texteDe = (element: HTMLElement): string => comme(element).textContent ?? '';
const INTERDITS = /(?<![\p{L}])(jeux?|champs?)(?![\p{L}])/iu;

const seule = (constats: readonly Constat[]): DefautLu => { const [carte] = lireLesStylesParEcran(constats); assert.equal(carte.defauts.length, 1); return carte.defauts[0]; };
const carteDe = (constats: readonly Constat[]) => carteDeDefaut(seule(constats), { cochees: new Set(), choisies: new Map(), inactif: false });

test('tous les noms de style font une seule question, qui dit les écrans et la valeur dans un cadre sans mode', () => {
  const constats = constatsDe([...GRAND, ...MOYEN, ...CORPS]);
  assert.equal(lireLesStylesParEcran(constats).length, 1);
  assert.deepEqual(lireLesStylesLies(constats), [], 'aucune carte par style');
  const carte = carteDe(constats);
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.titre ?? []), 'Les tailles de 9 styles sont écrites sans variable');
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Chaque style existe en Mobile, Tablette et Bureau. Des variables ont les mêmes valeurs dans les modes correspondants. Sans mode sur le frame, un style lié prend la valeur du mode par défaut Mobile.');
  assert.deepEqual(carte.encart?.forme === 'choix' ? carte.encart.reponses.map(({ texte }) => aplatirLesMorceaux(texte)) : [], ['Lier les styles aux variables', 'Garder les valeurs actuelles']);
  assert.deepEqual(carte.actions?.map(({ libelle, inactive }) => [libelle, inactive]), [['Valider', true]]);
  assert.equal(carte.objets?.titreApres, 'Liés aux variables');
  assert.doesNotMatch(JSON.stringify([carte.titre, carte.quoi, carte.objets?.lignes.map(({ detail }) => detail)]), INTERDITS);
});

test('les lignes montrent les seules valeurs qui changent dans un cadre sans mode : la taille d’abord, le plus grand écart en tête', () => {
  const lignes = seule(constatsDe([...GRAND, ...CORPS])).lignes('apres');
  assert.deepEqual(lignes.map(({ nomAccessible, avant, apres }) => [nomAccessible, avant, apres]).slice(0, 3), [
    ['Bureau/Titre/Grand, taille', { texte: '18 px' }, { texte: '14 px' }],
    ['Tablette/Titre/Grand, taille', { texte: '16 px' }, { texte: '14 px' }],
    ['Bureau/Corps/Texte, taille', { texte: '13 px' }, { texte: '11 px' }],
  ]);
  assert.equal(lignes.some(({ nomAccessible }) => nomAccessible.startsWith('Mobile/')), false, 'le mode par défaut ne change rien');
  assert.ok(seule(constatsDe(GRAND)).lignes('garder').every(({ apres }) => apres === undefined));
});

test('un seul nom de style se nomme ; une propriété autre que la taille change le titre', () => {
  assert.equal(seule(constatsDe(GRAND)).titre, 'Les tailles de 3 styles sont écrites sans variable');
  const avecEspacement: CatalogueDeReference = { ...catalogue, variables: [...catalogue.variables, variable('e-titre', 'Titre/espacement', [1, 2, 3], 'LETTER_SPACING')] };
  const espaces = GRAND.map((style, i): StyleDeTexteLu => ({ ...style, espacement: { unite: 'PIXELS', valeur: i + 1 } }));
  assert.equal(seule(constatsDe(espaces, avecEspacement)).titre, 'Les propriétés de 3 styles sont écrites sans variable');
});

test('une propriété sans variable de même valeur reste comptée dans la question, et Garder la garde aussi', () => {
  const espacees = textes('Titre/Grand', [14, 16, 18], [20, 24, 28], { espacement: { unite: 'PIXELS', valeur: 3 } });
  const constats = constatsDe([...espacees, ...MOYEN]);
  assert.equal(constats.filter(c => c.code === 'C95').length, 0);
  assert.deepEqual(lireLesStylesLies(constats), []);
  const defaut = seule(constats);
  assert.equal(defaut.note, 'Pour 3 styles, aucune variable n’a la même valeur (espacement des lettres). Ces valeurs restent identiques.');
  const [lier, garder] = defaut.reponses.map(({ geste }) => geste);
  assert.equal(lier.sorte === 'ecrire' && lier.ids.length, 12);
  assert.equal(garder.sorte === 'garder' && garder.constats.length, 15);
});

test('un style dont un champ a plusieurs variables garde sa carte à lui, à côté de la question', () => {
  const double: CatalogueDeReference = { ...catalogue, variables: [...catalogue.variables, variable('t-bis', 'Titre/autre taille', [14, 16, 18], 'FONT_SIZE')] };
  const constats = constatsDe([...GRAND, ...CORPS], double);
  const [carte, ...autres] = lireLesStylesLies(constats);
  assert.equal(autres.length, 0);
  assert.deepEqual(carte.modesDuJeu?.styles, GRAND.map(({ nom }) => nom));
  assert.equal(carteDeStyleLie(carte, { cochees: new Set(), inactif: false }).tete.gabarit, 'question');
  assert.equal(seule(constats).titre, 'Les tailles de 6 styles sont écrites sans variable');
});

/** Les styles du fichier, l'écran relié au sandbox, et ce que Figma a reçu. */
async function fichierDeStyles(styles: readonly StyleDeTexteLu[]) {
  const a = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(false),
    locales: catalogue.variables.map(v => ({ id: `V:${v.cle}`, key: v.cle, name: v.nom, type: 'FLOAT', collection: 'c', scopes: v.scopes, valuesByMode: {} })),
    collections: [{ id: 'c', name: 'Mise en page', modes: DOSSIERS }],
  });
  const ecritures: string[] = [];
  const duFichier = new Map(styles.map(style => [style.id, {
    id: style.id, name: style.nom, fontSize: style.taille, lineHeight: { unit: 'PIXELS', value: style.interligne!.valeur },
    fontName: { family: 'Inter', style: 'Regular' }, boundVariables: {} as Record<string, unknown>,
    setBoundVariable(champ: string, lue: { id: string } | null) {
      ecritures.push(`${style.id}:${champ}:${lue?.id}`);
      if (lue) this.boundVariables[champ] = { type: 'VARIABLE_ALIAS', id: lue.id }; else delete this.boundVariables[champ];
    },
  }]));
  const api = { ...a.api, getStyleByIdAsync: async (id: string) => duFichier.get(id) ?? null } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  const lie = (style: StyleDeTexteLu, champ: string): boolean => duFichier.get(style.id)!.boundVariables[champ] !== undefined;
  const b = await modeTokensDuFichier(catalogue, { acces: {
    catalogueLibre: async () => catalogue, choixDesJeux: () => ({ champs: [], espaces: false, exceptions: [] }),
    // Un champ lié n'a plus de valeur à lier : le style relu ne le rend plus.
    styles: async () => styles.map(style => ({ ...style, liees: ['fontSize', 'lineHeight'].filter(champ => lie(style, champ)) })),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { api, stockage, nomsLus }),
  } });
  return { ...b, ecritures, annuler: () => annulerLeDernierLotDeStructure({ api, stockage }) };
}

test('Valider lie chaque style dans Figma, et l’Historique retire les liaisons', async () => {
  const b = await fichierDeStyles([...GRAND, ...MOYEN]);
  const [carte] = b.cartes('textes');
  b.repondre(carte, 'Lier les styles aux variables');
  b.bouton(b.cartes('textes')[0], 'Valider').clic();
  await b.repartir();
  const bilan = b.messages.filter((m): m is Extract<PluginMessage, { type: 'structure-appliquee' }> => m.type === 'structure-appliquee').at(-1)!;
  assert.deepEqual([bilan.ecrites, bilan.sautees], [12, []]);
  assert.deepEqual([...b.ecritures].sort(), [...GRAND, ...MOYEN].flatMap(({ id }) => [`${id}:fontSize:V:t-titre`, `${id}:lineHeight:V:i-titre`]).sort());
  assert.equal(b.cartes('textes').length, 0);
  assert.equal((await b.annuler()).defaites, 12);
});

test('Garder range tous les styles en une fois, sous une seule carte gardée, que Ne plus garder rend entière', async () => {
  const b = await fichierDeStyles([...GRAND, ...MOYEN]);
  b.repondre(b.cartes('textes')[0], 'Garder les valeurs actuelles');
  b.bouton(b.cartes('textes')[0], 'Valider').clic();
  await b.repartir();
  assert.deepEqual(b.envoyes.map(({ type }) => type), ['garder-les-constats']);
  assert.equal(b.cartes('textes').length, 0);
  assert.deepEqual(b.ecritures, []);
  const gardes = comme(b.tokens.ignores);
  comme(gardes.querySelector('.bande-element')).clic();
  assert.deepEqual(gardes.querySelectorAll('.carte-constat-quoi').map(({ textContent }) => textContent), ['Les tailles de 6 styles sont écrites sans variable']);
  b.bouton(gardes, 'Ne plus garder').clic();
  await b.repartir();
  assert.equal(b.cartes('textes').length, 1);
  assert.equal(b.derniere().ignores.gardes, undefined);
});

// ---------- Les ombres en dur ----------

const NOIR = { r: 0, g: 0, b: 0, a: 1 };
const BLANC = { r: 1, g: 1, b: 1, a: 1 };
const ombre = (id: string, couleur: typeof NOIR, liees = ['offsetX', 'offsetY', 'radius', 'spread']): StyleDOmbreLu => ({
  sorte: 'ombre', id, nom: `Ombre/${id}`, effets: [{ type: 'DROP_SHADOW', couleur, x: 0, y: 4, flou: 8, etalement: 0, liees }],
});
const OMBRES = [ombre('Douce', NOIR), ombre('Forte', NOIR), ombre('Claire', BLANC), ombre('Portee', NOIR, ['color', 'offsetX', 'offsetY', 'spread'])];

test('les ombres en dur sur la même propriété font une carte, qui les nomme avec leurs valeurs', () => {
  const groupes = grouperLesStylesEnDur(constatsDe(OMBRES));
  assert.deepEqual(groupes.map(groupe => groupe.map(c => c.faits.style)), [['Ombre/Douce', 'Ombre/Forte', 'Ombre/Claire'], ['Ombre/Portee']]);
  const carte = carteDesStylesEnDur(groupes[0]);
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Aucune variable n’a ces couleurs. UCM Exporter peut publier ces styles ainsi.');
  assert.equal(aplatirLesMorceaux(carte.titre ?? []), '3 styles d’ombre ont une couleur sans variable');
  assert.deepEqual(carte.objets?.lignes.map(({ nom, avant }) => [aplatirLesMorceaux(nom), avant]), [['Ombre/Douce', { couleur: '#000000' }], ['Ombre/Forte', { couleur: '#000000' }], ['Ombre/Claire', { couleur: '#FFFFFF' }]]);
  for (const autre of groupes) {
    const element = document.createElement('div');
    monterLesStylesEnDur({ textes: document.createElement('div'), ombres: element }).poser(autre);
    assert.doesNotMatch(texteDe(element), INTERDITS);
  }
});

test('un texte en dur garde sa carte à lui', () => {
  const seuls: StyleLocalLu[] = [GRAND[0], MOYEN[0]].map(style => ({ ...style, taille: 99 }));
  const constats = controlerLesStyles({ styles: seuls, catalogue, architecture: 'libre' });
  assert.equal(grouperLesStylesEnDur(constats).length, 2);
});

test('« Garder les valeurs » sur la carte réunie range chacun de ses styles', async () => {
  const a = atelierDEcriture();
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const traiter = traiterAvec(accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => catalogue, styles: async () => OMBRES,
    reglages: async () => ({ ecriture: null, cles: lireLesIgnores(a.api as never) }), rangement: () => rangementDeFigma(a.api as never),
  }));
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lue = derniere(messages);
  const hotes = { textes: document.createElement('div'), ombres: document.createElement('div') };
  const demandes: string[] = [];
  const montage = monterLesStylesEnDur(hotes, () => false, { garder: (id) => demandes.push(id) });
  montage.poser(lue.constats);
  const boutons = comme(hotes.ombres).querySelectorAll('.carte-constat button');
  assert.equal(boutons.length, 2);
  boutons[0].clic();
  assert.deepEqual(demandes, ['C95:Douce', 'C95:Forte', 'C95:Claire']);
  await Promise.all(demandes.map((constat, rang) => traiter({ type: 'garder-un-ecart-de-paire', demande: rang + 2, constat }, contexte)));
  assert.deepEqual(lireLesIgnores(a.api as never).sort(), ['C95:Claire', 'C95:Douce', 'C95:Forte']);
  const relue = derniere(messages);
  assert.deepEqual(relue.constats.filter(c => c.code === 'C95').map(c => c.id), ['C95:Portee']);
});
