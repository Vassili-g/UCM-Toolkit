/**
 * P46, lot 5.17 : la section « Gardés » du mode Tokens. Les écarts de paire et de jeu que le designer a gardés se rangent sous les constats à
 * faire et avant les Ignorés, avec la carte du mode Composant (tête « Gardé tel quel », seule action « Ne plus garder »). Le bouton Garder des
 * cartes de paire et de jeu est l'action principale de la carte. Collections, groupes et styles inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure } from '../src/ui/structure/carte';
import { monterAFaire, type GestesDIgnorer } from '../src/ui/structure/aFaire';
import { GROUPES, lireLesConstats, type Noms } from '../src/ui/structure/lecture';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };
const c63 = (id: string, faits: Constat['faits']): Constat => ({ id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits });
const enTete = { collection: 'Interface', groupeA: 'Clair', groupeB: 'Sombre', groupe: 'Sombre', autreGroupe: 'Clair' };
const alias = (garde = false): Constat => c63('C63:s-fond:alias-entre-groupes', { genre: 'alias-entre-groupes', variable: 'Interface/Sombre/fond', cle: 's-fond', cible: 'Interface/Clair/fond', exception: 'alias:Sombre/fond', ...enTete, ...(garde ? { garde: 'oui' } : {}) });
const nom = (garde = false): Constat => c63('C63:s-puce:nom-d-un-seul-cote', { genre: 'nom-d-un-seul-cote', variable: 'Interface/Sombre/puce', cle: 's-puce', nom: 'puce', exception: 'nom:Sombre/puce', ...enTete, ...(garde ? { garde: 'oui' } : {}) });
const style = (garde = false): Constat => c63('C63:S:Mobile/Titre/Grand:style-hors-du-jeu:graisse', { genre: 'style-hors-du-jeu', style: 'Mobile/Titre/Grand', jeu: 'Titre/Grand', champ: 'graisse', nature: 'texte', valeur: 'Regular', autresDAccord: 'oui', natureDesAutres: 'texte', valeurDesAutres: 'Bold', ...(garde ? { garde: 'oui' } : {}) });
const espace = (garde = false): Constat => c63('C63:t-envoyer:texte-avec-espace:Clair', { genre: 'texte-avec-espace', variable: 'Textes/Contenu/bouton/envoyer', cle: 't-envoyer', mode: 'Clair', debut: 'non', fin: 'oui', ...(garde ? { garde: 'oui' } : {}) });

const demandes: string[] = [];
const gestes: GestesDIgnorer = {
  ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat: (id) => demandes.push(`ignore:${id}`), nePlusIgnorerLeRole() {},
  nePlusGarderUnEcart: (id) => demandes.push(`garde:${id}`),
};

function monter() {
  const racine = document.createElement('div');
  const panneau = monterLePanneauDesTokens({ racine, nomenclature: { questions: document.createElement('div'), renommages: document.createElement('div'), remises: document.createElement('div') }, auChangement() {} });
  const hotes = Object.fromEntries(GROUPES.map((groupe) => [groupe, panneau.hote(groupe)])) as Record<(typeof GROUPES)[number], HTMLElement>;
  return { racine, panneau, aFaire: monterAFaire(hotes, panneau.ignores, () => {}, gestes) };
}

test('la section Gardés montre chaque écart gardé avec la tête « Gardé tel quel » et la seule action « Ne plus garder »', () => {
  demandes.length = 0;
  const { panneau, aFaire } = monter();
  const gardes = lireLesConstats([alias(true), nom(true), style(true), espace(true)], SANS_NOMS);
  aFaire.poser([], { constats: [], roles: [], gardes });
  assert.equal(panneau.ignores.hidden, false);
  const section = comme(panneau.ignores);
  assert.equal(section.querySelectorAll('.carte-constat').length, 0);
  comme(section.querySelector('.bande-element')).clic();
  const cartes = section.querySelectorAll('.carte-constat');
  assert.equal(cartes.length, 4);
  for (const carte of cartes) {
    assert.equal(comme(carte.querySelector('.carte-constat-tete')).textContent, 'Gardé tel quel');
    const boutons = carte.querySelectorAll('button');
    assert.deepEqual(boutons.map((bouton) => bouton.textContent), ['Ne plus garder']);
  }
  comme(cartes[1].querySelectorAll('button')[0]).clic();
  assert.deepEqual(demandes, ['garde:C63:s-puce:nom-d-un-seul-cote']);
});

test('les Gardés viennent sous les constats à faire et avant les Ignorés, dans le conteneur des ignorés de Tout', () => {
  const { racine, panneau, aFaire } = monter();
  const [gardee] = lireLesConstats([alias(true)], SANS_NOMS);
  const [ignoree] = lireLesConstats([nom()], SANS_NOMS);
  aFaire.poser([], { constats: [ignoree], roles: ['surface/subtle'], gardes: [gardee] });
  panneau.poserLaStructure({ constats: [], corrections: [], noms: SANS_NOMS });
  const liste = comme(comme(racine).querySelector('.liste-des-constats'));
  assert.equal(liste.children[liste.children.length - 1], comme(panneau.ignores), 'la section est le dernier enfant de la liste, sous les constats à faire');
  const intertitres = comme(panneau.ignores).querySelectorAll('.intertitre-structure').map((intertitre) => intertitre.textContent);
  assert.deepEqual(intertitres, ['Ignorés']);
  assert.ok(comme(panneau.ignores).querySelector('.bande-element'));
});

test('sans écart gardé ni ignoré, la section reste cachée', () => {
  const { panneau, aFaire } = monter();
  aFaire.poser([], { constats: [], roles: [], gardes: [] });
  assert.equal(panneau.ignores.hidden, true);
});

test('les cartes gardées ne comptent pas dans le total des constats, comme les gardés du mode Composant', () => {
  const { panneau, aFaire } = monter();
  const aFaireIci = lireLesConstats([nom()], SANS_NOMS);
  const gardes = lireLesConstats([alias(true)], SANS_NOMS);
  aFaire.poser(aFaireIci, { constats: [], roles: [], gardes });
  panneau.poserLaStructure({ constats: [nom()], corrections: [], noms: SANS_NOMS });
  assert.equal(panneau.total(), 1);
});

test('le bouton Garder d’une carte de paire ou de jeu est son action principale, avec le nom accessible d’avant', () => {
  const rendue = (constat: Constat) => carteDeConstatDeStructure(lireLesConstats([constat], SANS_NOMS)[0], { inactif: false, question: false, horsUcm: true });
  for (const [constat, libelle] of [[alias(), 'Garder ce lien'], [nom(), 'Garder cette différence'], [style(), 'Garder cette différence'], [espace(), 'Garder cette espace']] as const) {
    const carte = rendue(constat);
    const garder = carte.actions!.find(({ id }) => id === ACTIONS_DE_STRUCTURE.garderUnEcart)!;
    assert.equal(garder.libelle, libelle);
    assert.equal(garder.principale, true, libelle);
    assert.ok(garder.nomAccessible!.startsWith(libelle), 'le nom accessible garde sa forme');
    assert.deepEqual(carte.actions!.filter(({ principale }) => principale === true).map(({ id }) => id), [ACTIONS_DE_STRUCTURE.garderUnEcart], 'une seule action principale');
  }
});
