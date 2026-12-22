/**
 * P58 5.4 (R14) : le mode Tokens pose la question d'un champ de style lié au même chemin dans le groupe voisin, la première réponse
 * prépare la liaison qu'Appliquer écrit et que l'Historique annule, la seconde garde l'écart. La library d'ombres est inventée.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, texteDeLArchitectureDuFichier, type CarteDeConstat } from '@ucm-kit/core/referentiel';
import { lireLesGardes, lireLesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';

import { catalogueDesNiveaux, ombresDesNiveaux } from '../../kit/tests/ombresDeQuatreNiveaux';
import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { creerPortDeRegles } from '../src/ecriture/noms';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { lireLesStylesLocaux, type PortDesStyles } from '../src/lectureDesStyles';
import type { PluginMessage } from '../src/messages';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec, type Acces } from '../src/sandbox/structure';
import { monterAFaire } from '../src/ui/structure/aFaire';
import { carteDeConstatDeStructure, carteDeStyleLie, carteDuConstatGarde } from '../src/ui/structure/carte';
import { GROUPES_DES_CARTES, lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { atelierDEcriture, collectionFigma, variableFigma, type VariableDEcriture } from './figmaDeTest';
import { casesDeLignes } from './outils/casesDeLignes';
import { monterLesCorrections } from '../src/ui/structure/corrections';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
type StructureRecue = Extract<PluginMessage, { type: 'structure' }>;

/** Un fichier hors UCM qui porte la library d'ombres : ses variables, ses quatre styles d'effet et l'écart demandé. */
function monde(ecarts?: Record<string, string>, valeurDeN4?: number) {
  const catalogue = catalogueDesNiveaux([], (variable) => (variable.cle === 'n4-etalement' && valeurDeN4 !== undefined
    ? { ...variable, valeurs: { jour: { valeur: valeurDeN4 }, nuit: { valeur: valeurDeN4 } } } : variable));
  const a = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(false),
    locales: catalogue.variables.map(({ cle, nom, collection, type, scopes }): VariableDEcriture => ({ id: `id-${cle}`, key: cle, name: nom, collection, type: type as 'FLOAT', scopes: [...scopes ?? []], valuesByMode: {} })),
    collections: catalogue.collections.map(({ cle, nom, modes }) => ({ id: cle, name: nom, modes: modes.map((mode) => mode.nom) })),
  });
  const styles = ombresDesNiveaux(catalogue, ecarts).map((style) => ({
    id: style.id, name: style.nom,
    effects: style.effets.map(({ type, couleur, x, y, flou, etalement, liaisons }): Record<string, unknown> => ({
      type, color: couleur, offset: { x: x!, y: y! }, radius: flou, spread: etalement,
      boundVariables: Object.fromEntries(liaisons!.map(({ champ, variable }) => [champ, alias(variable!.id)])),
    })),
  }));
  const port = {
    getLocalEffectStylesAsync: async () => styles,
    variables: {
      getVariableByIdAsync: async (id: string) => {
        const lue = catalogue.variables.find(({ cle }) => `id-${cle}` === id)!;
        return { ...variableFigma(id, lue.collection, lue.nom, lue.type as 'FLOAT', {}), key: lue.cle };
      },
      getVariableCollectionByIdAsync: async (id: string) => collectionFigma(id, catalogue.collections.find(({ cle }) => cle === id)!.nom, ['Jour'], []),
    },
  } as unknown as PortDesStyles;
  const api = { ...a.api, getStyleByIdAsync: async (id: string) => styles.find((style) => style.id === id) ?? null } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  const acces: Acces = {
    catalogue: async () => null,
    catalogueLibre: async () => catalogue,
    horsUcm: () => true,
    styles: () => lireLesStylesLocaux(port),
    reglages: async () => ({ ecriture: null, cles: lireLesIgnores(a.api as never) }),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { api, stockage, nomsLus }),
    rangement: () => rangementDeFigma(a.api as never),
  };
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const traiter = traiterAvec(acces);
  const structure = (): StructureRecue => messages.filter((m): m is StructureRecue => m.type === 'structure').at(-1)!;
  oublierLaLectureGardee();
  return {
    a, api, stockage, styles, messages, structure,
    envoyer: (demande: Parameters<typeof traiter>[0]) => traiter(demande, contexte),
    horsDuGroupe: (): Constat[] => structure().constats.filter(({ faits }) => faits.genre === 'style-hors-du-groupe'),
    /** La variable que l'étalement du style lie aujourd'hui. */
    lie: (niveau: string) => (styles.find((style) => style.id === `S:${niveau}`)!.effects[0].boundVariables as Record<string, { id: string }>).spread.id,
  };
}

const reponses = (carte: CarteDeConstat): string[] => (carte.encart?.forme === 'choix' ? carte.encart.reponses.map(({ texte }) => aplatirLesMorceaux(texte)) : []);

async function questionLue(m: ReturnType<typeof monde>) {
  await m.envoyer({ type: 'lire-structure', demande: 1 });
  const [constat] = m.horsDuGroupe();
  const [lu] = lireLesConstats([constat], SANS_NOMS);
  return { constat, lu, carte: carteDeConstatDeStructure(lu, { inactif: false, question: true, horsUcm: true }) };
}

test('la carte de la question rend les textes de la maquette, dans Ombres, sans « Ouvrir la fiche »', async () => {
  const m = monde();
  const { constat, lu, carte } = await questionLue(m);
  assert.equal(m.horsDuGroupe().length, 1);
  assert.equal(lu.groupe, 'ombres');
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(carte.tete, { gabarit: 'question' });
  assert.match(JSON.stringify(carte.ou), /Ombre \/ n4/);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'L’étalement de cette ombre est lié à ombres/n1/etalement. Ses trois autres champs sont liés à des variables de ombres/n4.');
  assert.deepEqual(reponses(carte), ['Lier l’étalement à `ombres/n4/etalement` (8 px au lieu de 2 px)', 'Garder `ombres/n1/etalement`, c’est voulu']);
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Choisissez la variable que l’étalement de cette ombre doit suivre');
  assert.deepEqual(carte.actions?.map(({ libelle }) => libelle), ['Choisir']);
  const categories = lireLesCategories({ nomenclature: null, constats: [constat], corrections: [], noms: SANS_NOMS, partielle: false, horsUcm: true });
  assert.deepEqual(categories.filter(({ nombre }) => nombre > 0).map(({ id, nombre }) => [id, nombre]), [['ombres', 1]]);
});

test('la carte se range dans Ombres et Choisir envoie la réponse cochée', async () => {
  const m = monde();
  const { constat, lu } = await questionLue(m);
  const hotes = Object.fromEntries(GROUPES_DES_CARTES.map((groupe) => [groupe, document.createElement('div')])) as unknown as Parameters<typeof monterAFaire>[0];
  const envois: [string, string][] = [];
  const aFaire = monterAFaire(hotes, document.createElement('div'), () => {}, {
    ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {},
    repondreAuLien: (id, choix) => envois.push([id, choix]),
  }, () => false, undefined, () => true);
  aFaire.poser([lu], undefined, new Set([constat.id]));
  const hote = (hotes as unknown as Record<string, HTMLElement>).ombres;
  const radio = hote.querySelectorAll<HTMLInputElement>('input')[1];
  radio.checked = true;
  radio.dispatchEvent(new Event('change', { bubbles: true }));
  const choisir = Array.from(hote.querySelectorAll('button')).find((bouton) => bouton.textContent === 'Choisir')!;
  choisir.dispatchEvent(new Event('click'));
  assert.deepEqual(envois, [[constat.id, 'n1-etalement']]);
});

test('la première réponse prépare la liaison, Appliquer l’écrit et l’Historique l’annule', async () => {
  const m = monde();
  const { constat } = await questionLue(m);
  await m.envoyer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'n4-etalement' });
  assert.equal(m.messages.some(({ type }) => type === 'structure-appliquee'), false, 'répondre n’écrit rien');
  const [repondu] = m.horsDuGroupe();
  assert.equal(repondu.question, undefined);
  assert.deepEqual(lireLesConstats([repondu], SANS_NOMS), []);
  const lecture = lireLesCorrections(m.structure().corrections, SANS_NOMS, m.structure().constats);
  const [carteLue] = lecture.styles;
  assert.equal(carteLue.categorie, 'ombres');
  const carte = carteDeStyleLie(carteLue, { cochees: new Set(), inactif: false });
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'L’étalement de cette ombre est lié à ombres/n1/etalement. Ses trois autres champs sont liés à des variables de ombres/n4.');
  assert.equal(carte.consequence, undefined);
  if (carte.encart?.forme !== 'valeurs') return assert.fail('encart de valeurs attendu');
  assert.deepEqual(carte.encart.lignes.map(({ avant, apres }) => [aplatirLesMorceaux(avant), aplatirLesMorceaux(apres)]), [['n1/etalement 2 px', 'n4/etalement 8 px']]);
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {} });
  rendu.poser(lecture);
  assert.deepEqual(rendu.idsCoches(), [], 'la valeur change : la case arrive décochée');
  assert.equal(casesDeLignes(hotes.ombres).length, 1);

  await m.envoyer({ type: 'appliquer-structure', demande: 3, ids: [constat.id] });
  const applique = m.messages.at(-1);
  assert.ok(applique?.type === 'structure-appliquee');
  assert.deepEqual([applique.ecrites, applique.sautees], [1, []]);
  assert.equal(m.lie('n4'), 'id-n4-etalement');
  await m.envoyer({ type: 'lire-structure', demande: 4 });
  assert.deepEqual(m.horsDuGroupe(), []);
  const annule = await annulerLeDernierLotDeStructure({ api: m.api, stockage: m.stockage });
  assert.deepEqual([annule.defaites, annule.sautees], [1, []]);
  assert.equal(m.lie('n4'), 'id-n1-etalement');
});

test('une valeur égale dans chaque mode donne une case cochée et une réponse sans parenthèse', async () => {
  const m = monde(undefined, 2);
  const { constat, carte } = await questionLue(m);
  assert.equal(reponses(carte)[0], 'Lier l’étalement à `ombres/n4/etalement`');
  await m.envoyer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'n4-etalement' });
  const element = () => document.createElement('div');
  const rendu = monterLesCorrections({ element: element(), hotes: { manquantes: element(), crans: element(), modes: element(), scopes: element(), ombres: element() }, auChangement() {} });
  rendu.poser(lireLesCorrections(m.structure().corrections, SANS_NOMS, m.structure().constats));
  assert.deepEqual(rendu.idsCoches(), [constat.id]);
});

test('Garder range l’écart parmi les gardés, sans question ni correction, et « Ne plus garder » le ramène', async () => {
  const m = monde();
  const { constat } = await questionLue(m);
  await m.envoyer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'n1-etalement' });
  assert.deepEqual([lireLesIgnores(m.a.api as never), lireLesGardes(m.a.api as never)], [[constat.id], [constat.id]]);
  assert.deepEqual(m.horsDuGroupe(), []);
  assert.deepEqual(m.structure().corrections, []);
  const [garde] = m.structure().ignores.gardes ?? [];
  assert.deepEqual([garde.id, garde.question, garde.correction], [constat.id, undefined, undefined]);
  const [lu] = lireLesConstats([garde], SANS_NOMS);
  const gardee = carteDuConstatGarde(lu, { inactif: false, horsUcm: true });
  assert.deepEqual(erreursDeCarte(gardee), []);
  assert.match(aplatirLesMorceaux(gardee.quoi ?? []), /^L’étalement de cette ombre est lié à /);
  await m.envoyer({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: constat.id });
  assert.deepEqual(lireLesIgnores(m.a.api as never), []);
  assert.equal(m.horsDuGroupe()[0]?.question?.candidats.length, 2);
});

test('répondre à une question ne ramène pas l’écart gardé d’une autre', async () => {
  const m = monde({ 'n4.spread': 'n1-etalement', 'n3.spread': 'n1-etalement' });
  await m.envoyer({ type: 'lire-structure', demande: 1 });
  const [troisieme, quatrieme] = m.horsDuGroupe();
  await m.envoyer({ type: 'repondre-au-lien', demande: 2, constat: troisieme.id, choix: 'n1-etalement' });
  await m.envoyer({ type: 'repondre-au-lien', demande: 3, constat: quatrieme.id, choix: 'n4-etalement' });
  assert.deepEqual(m.horsDuGroupe().map(({ id }) => id), [quatrieme.id]);
  assert.deepEqual((m.structure().ignores.gardes ?? []).map(({ id }) => id), [troisieme.id]);
});
