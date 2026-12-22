/**
 * P58 8.8 : une carte pour les noms de style qui visent les mêmes variables, une carte pour les ombres en dur sur les mêmes champs, et
 * leurs gestes jusqu'à l'écriture et au rangement. Styles et variables inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLesStyles, type CatalogueDeReference, type StyleDeTexteLu, type StyleDOmbreLu, type StyleLocalLu, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLesIgnores } from '../src/ecriture/ignores';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeStyleLie } from '../src/ui/structure/carte';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesCorrections } from '../src/ui/structure/lecture';
import { carteDesStylesEnDur, grouperLesStylesEnDur, monterLesStylesEnDur } from '../src/ui/structure/stylesEnDur';
import { lireLesStylesLies } from '../src/ui/structure/stylesLies';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { casesDeLignes } from './outils/casesDeLignes';

poserLeDom();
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

function monter(constats: readonly Constat[]) {
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {} });
  rendu.poser(lireLesCorrections(constats.flatMap(c => c.correction ? [c.correction] : []), { nom: () => null, cle: () => null }, constats));
  return { rendu, hotes };
}

test('deux noms de style sur les mêmes variables font une carte, un autre nom en fait une seconde', () => {
  const cartes = lireLesStylesLies(constatsDe([...GRAND, ...MOYEN, ...CORPS]));
  assert.equal(cartes.length, 2);
  const [titres, corps] = cartes;
  assert.deepEqual(titres.modesDuJeu!.styles, [...GRAND, ...MOYEN].map(({ nom }) => nom).sort((a, b) => titres.modesDuJeu!.styles.indexOf(a) - titres.modesDuJeu!.styles.indexOf(b)));
  assert.equal(titres.modesDuJeu!.styles.length, 6);
  assert.equal(corps.modesDuJeu!.styles.length, 3);
  assert.equal(titres.champs.length, 2);
  assert.equal(titres.lignes.length, 12);
  assert.deepEqual(titres.lignes.map(({ cocheeParDefaut }) => cocheeParDefaut), Array(12).fill(false));
  assert.equal(new Set(cartes.map(({ cle }) => cle)).size, 2);
});

test('la carte réunie nomme ses styles, montre une fois chaque propriété avec ses valeurs par mode, sans « jeu » ni « champ »', () => {
  const [titres] = lireLesStylesLies(constatsDe([...GRAND, ...MOYEN]));
  const carte = carteDeStyleLie(titres, { cochees: new Set(), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.ou?.length, 6);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Les 6 styles nommés Titre/Grand et Titre/Moyen ont 2 propriétés sans variable. Une variable de Mise en page correspond à ces valeurs dans les modes indiqués.');
  assert.equal(titres.champs[0].saisieAvant, '14 px, mode Mobile ; 16 px, mode Tablette ; 18 px, mode Bureau');
  const { hotes } = monter(constatsDe([...GRAND, ...MOYEN]));
  assert.doesNotMatch(texteDe(hotes.textes), INTERDITS);
  assert.match(texteDe(hotes.textes), /Propriété/);
});

test('une case de la carte réunie coche les corrections de tous ses styles', () => {
  const { rendu, hotes } = monter(constatsDe([...GRAND, ...MOYEN]));
  const cases = casesDeLignes(hotes.textes);
  assert.equal(cases.length, 2);
  assert.deepEqual(rendu.idsCoches(), []);
  cases[0].checked = true; cases[0].dispatchEvent(new Event('change'));
  assert.deepEqual([...rendu.idsCoches()].sort(), [...GRAND, ...MOYEN].map(({ id }) => `C63:${id}:style-du-mode:taille`).sort());
});

test('une propriété sans variable le dit sur sa ligne, dans la même carte, et aucun C95 ne reste', () => {
  const espacees = textes('Titre/Grand', [14, 16, 18], [20, 24, 28], { espacement: { unite: 'PIXELS', valeur: 3 } });
  const constats = constatsDe([...espacees, ...MOYEN]);
  assert.equal(constats.filter(c => c.code === 'C95').length, 0);
  const cartes = lireLesStylesLies(constats);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].champs.length, 3);
  assert.equal(cartes[0].champs.find(c => c.proposee === undefined)!.saisieApres, 'Aucune variable ne correspond à cette valeur.');
  assert.equal(cartes[0].lignes.length, 12);
});

test('deux valeurs d’un même mode se distinguent par les noms des styles', () => {
  const a = textes('Titre/Grand', [14, 16, 18], [20, 24, 28], { espacement: { unite: 'PIXELS', valeur: 3 } });
  const b = textes('Titre/Moyen', [14, 16, 18], [20, 24, 28], { espacement: { unite: 'PIXELS', valeur: 4 } });
  const [carte] = lireLesStylesLies(constatsDe([...a, ...b]));
  assert.equal(carte.champs.find(c => c.proposee === undefined)!.saisieAvant, `3 px (${a.map(({ nom }) => nom).join(', ')}) ; 4 px (${b.map(({ nom }) => nom).join(', ')})`);
});

test('cocher la carte réunie puis Appliquer lie chaque style, vérifié sur les écritures de Figma', async () => {
  const styles = [...GRAND, ...MOYEN];
  const a = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(false),
    locales: catalogue.variables.map(v => ({ id: `V:${v.cle}`, key: v.cle, name: v.nom, type: 'FLOAT', collection: 'c', scopes: v.scopes, valuesByMode: {} })),
    collections: [{ id: 'c', name: 'Mise en page', modes: DOSSIERS }],
  });
  const ecritures: string[] = [];
  const duFichier = new Map(styles.map(style => [style.id, {
    id: style.id, name: style.nom, fontSize: style.taille, lineHeight: { unit: 'PIXELS', value: style.interligne!.valeur },
    fontName: { family: 'Inter', style: 'Regular' }, boundVariables: {} as Record<string, unknown>,
    setBoundVariable(champ: string, lue: { id: string } | null) { ecritures.push(`${style.id}:${champ}:${lue?.id}`); this.boundVariables[champ] = { type: 'VARIABLE_ALIAS', id: lue?.id }; },
  }]));
  const api = { ...a.api, getStyleByIdAsync: async (id: string) => duFichier.get(id) ?? null } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  const acces: Acces = accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => catalogue, styles: async () => styles,
    choixDesJeux: () => ({ champs: [], espaces: false, exceptions: [] }),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { api, stockage, nomsLus }),
  });
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lue = derniere(messages);
  const { rendu, hotes } = monter(lue.constats);
  const cases = casesDeLignes(hotes.textes);
  cases[0].checked = true; cases[0].dispatchEvent(new Event('change'));
  await traiter({ type: 'appliquer-structure', demande: 2, ids: [...rendu.idsCoches()] }, contexte);
  const bilan = messages.filter((m): m is Extract<PluginMessage, { type: 'structure-appliquee' }> => m.type === 'structure-appliquee').at(-1)!;
  assert.equal(bilan.ecrites, 6);
  assert.deepEqual(bilan.sautees, []);
  assert.deepEqual([...ecritures].sort(), styles.map(({ id }) => `${id}:fontSize:V:t-titre`).sort());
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
  assert.equal(carte.ou?.length, 3);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Ces 3 styles ont une propriété en dur.');
  assert.ok(carte.encart?.forme === 'champs');
  assert.equal(aplatirLesMorceaux(carte.encart.champs[0].ligne), 'Couleur en dur : #000000 (Ombre/Douce, Ombre/Forte) ; #FFFFFF (Ombre/Claire).');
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

test('« Garder tel quel » sur la carte réunie range chacun de ses styles', async () => {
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
