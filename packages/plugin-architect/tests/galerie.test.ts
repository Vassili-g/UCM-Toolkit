/** L'inventaire des états de la galerie ne vieillit pas en silence. La loi est celle du socle. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { PluginMessage } from '../src/messages';

import {
  ecartsDesMessages,
  fautesDAttente,
  fautesDeScenario,
  fautesDIdentite,
  scriptsQuiNeCompilentPas,
  typesDeLUnion,
  variablesAbsentesDuDecalque,
  type EtatDeGalerie,
} from 'ucm-plugin-socle/lois/galerie';
import { feuilleDuSocle } from 'ucm-plugin-socle/lois/styles';

const racine = path.resolve(__dirname, '..');

/**
 * Les messages du sandbox que l'interface d'Architect reçoit, par domaine. Ceux de Nomenclature ont leurs états
 * dans `nomenclatureSocle.test.ts`. Les domaines construits par les lots suivants ajoutent ici leur fichier.
 */
const DOMAINES_DE_MESSAGES: readonly (readonly [string, string])[] = [['commun.ts', 'MessageDeCommun'], ['arbre.ts', 'MessageDArbre'], ['composant.ts', 'MessageDeComposant'], ['analyse.ts', 'MessageDAnalyse'], ['corrections.ts', 'MessageDeCorrections'], ['questions.ts', 'MessageDeQuestions'], ['ignores.ts', 'MessageDIgnores'], ['preparation.ts', 'MessageDePreparation'], ['configuration.ts', 'MessageDeConfiguration'], ['sceau.ts', 'MessageDuSceau']];
const { ETATS: TOUS } = require('../galerie/etats.cjs') as { ETATS: EtatDeGalerie[] };
/** Les états d'Architect ; ceux de Nomenclature sont jugés par `nomenclatureSocle.test.ts`. */
const ETATS = TOUS.filter((etat) => (etat as { domaine?: string }).domaine !== 'nomenclature');

const IDS_DES_STYLES = ['t-style-texte-libre', 't-style-texte-ucm', 't-style-ombre-ucm', 't-styles-dossiers', 't-styles-hors-ucm', 't-style-sans-candidat'];

test('les six écrans des styles ont un scénario dans la galerie', () => {
  assert.deepEqual(ETATS.filter(({ id }) => IDS_DES_STYLES.includes(id)).map(({ id }) => id), IDS_DES_STYLES);
});

test('la galerie joue trois champs de texte avec quatre candidats de taille puis un champ sans candidat', () => {
  const etat = TOUS.find(({ id }) => id === 't-style-texte-ucm');
  assert.ok(etat);
  const etapes = etat.atteinte as readonly { message?: PluginMessage }[];
  const reponse = etapes.find(({ message }) => message?.type === 'structure')?.message;
  assert.ok(reponse?.type === 'structure');
  const champs = reponse.constats[0].champsDeStyle;
  assert.ok(champs);
  assert.deepEqual(champs.map(({ cle, candidats }) => [cle, candidats.length]), [['taille', 4], ['interligne', 2], ['espacement', 0]]);
});

test('les styles libres gardent la déclaration libre et les dossiers de leurs deux sortes', () => {
  const etat = TOUS.find(({ id }) => id === 't-styles-dossiers');
  assert.ok(etat);
  const messages = etat.atteinte?.flatMap((etape) => 'message' in etape ? [etape.message] : []) as { type: string; architecture?: string; constats?: { faits: { style: string; sorte: string } }[] }[];
  assert.ok(messages.some((message) => message.type === 'declaration' && message.architecture === 'libre'));
  assert.deepEqual(messages.find((message) => message.type === 'structure')?.constats?.map(({ faits }) => [faits.style, faits.sorte]), [
    ['Bureau/Corps/Normal', 'texte'], ['Tablette/Titre/Grand', 'texte'], ['Mobile/Ombre/Douce', 'ombre'],
  ]);
});

test('chaque état porte son identité et sa situation', () => {
  assert.deepEqual(fautesDIdentite(ETATS), []);
});

test('un état absent nomme la case du plan qui le créera', () => {
  assert.deepEqual(fautesDAttente(ETATS, /^Lot [A-Z]?\d+$/), []);
});

test('un état atteignable dit ce qu’on regarde, et chaque étape porte un seul geste', () => {
  assert.deepEqual(fautesDeScenario(ETATS), []);
});

test('tout message que le sandbox peut envoyer a un état où le regarder', () => {
  const declares = new Set(DOMAINES_DE_MESSAGES.flatMap(([fichier, nom]) => [...typesDeLUnion(fs.readFileSync(path.join(racine, 'src', 'messages', fichier), 'utf8'), nom)]));
  // Les états de préparation et de Configuration jouent aussi le bilan de Nomenclature et la lecture de structure, dont les états sont jugés ailleurs.
  for (const type of ['initial', 'bilan', 'structure']) declares.add(type);
  assert.ok(declares.size > 0);
  // Les états de la recherche, de la fiche et de la vue d'un constat jouent des messages de Nomenclature, que ces domaines ne déclarent pas : ils n'ont aucun message propre.
  // Ceux de la library jouent aussi des messages de Nomenclature ; ses propres messages (`bibliotheque`, `valeurs`) entrent ici quand `bibliotheque-illisible` aura son état (e-biblio, lot U6).
  const avecMessages = ETATS.filter((etat) => !['recherche', 'fiche', 'vue', 'structure', 'bibliotheque'].includes((etat as { domaine?: string }).domaine ?? ''));
  assert.deepEqual(ecartsDesMessages(declares, avecMessages), { jamaisRegardes: [], inventes: [] });
});

test('le décalque sert toutes les variables de thème que les feuilles demandent', () => {
  const feuilles = feuilleDuSocle() + fs.readdirSync(path.join(racine, 'src', 'ui', 'styles')).map((nom) => fs.readFileSync(path.join(racine, 'src', 'ui', 'styles', nom), 'utf8')).join('\n');
  assert.deepEqual(variablesAbsentesDuDecalque(feuilles), []);
});

test('chaque script de la galerie se compile', () => {
  const dossier = path.join(racine, 'galerie');
  assert.ok(fs.readdirSync(dossier).includes('capturer.cjs'), 'capturer.cjs a quitté la galerie');
  for (const sous of ['', 'etats', 'nomenclature']) assert.deepEqual(scriptsQuiNeCompilentPas(path.join(dossier, sous)), []);
});

/** Les tests tournent en parallèle : un fichier de fixtures commun, réécrit par un processus pendant qu'un autre le lit, rendait un module tronqué. */
test('chaque processus compile les fixtures de la galerie dans son propre fichier', () => {
  const { compiler, fichierDuProcessus } = require(path.join(racine, 'galerie/etats/aide.cjs')) as { compiler: (entree: string, nom: string) => Record<string, unknown>; fichierDuProcessus: (nom: string) => string };
  const module = compiler(path.join(racine, 'tests/fixtures.ts'), 'galerie-fixtures-essai');
  assert.equal(typeof module.projetLibre, 'function');
  assert.ok(path.basename(fichierDuProcessus('galerie-fixtures-essai')).includes(String(process.pid)));
  assert.equal(fs.existsSync(fichierDuProcessus('galerie-fixtures-essai')), false, 'le fichier propre au processus reste dans dist/');
});

test('chaque message de structure de la galerie porte les corrections que le sandbox enverrait avec ses constats', () => {
  const ecarts = TOUS.flatMap(({ id, atteinte }) => ((atteinte ?? []) as readonly { message?: PluginMessage }[]).flatMap(({ message }) => {
    if (message?.type !== 'structure') return [];
    const envoyees = new Set(message.corrections.map((correction) => correction.id));
    return message.constats.flatMap((constat) => (constat.correction ? [constat.correction] : constat.corrections ?? []))
      .filter((correction) => !envoyees.has(correction.id)).map((correction) => `${id} : ${correction.id}`);
  }));
  assert.deepEqual(ecarts, []);
});

// Régression de l'audit galerie-architect-005 : sans `reglesDAlias`, l'interface masque la règle et son bouton Modifier.
test('chaque état d’une règle d’alias envoie ses règles avec le message de structure', () => {
  const sansRegle = TOUS.filter(({ id }) => id.startsWith('t-regle-d-alias-')).flatMap(({ id, atteinte }) => {
    const structure = ((atteinte ?? []) as readonly { message?: PluginMessage }[]).map(({ message }) => message).find((message) => message?.type === 'structure');
    return structure?.type === 'structure' && (structure.reglesDAlias?.length ?? 0) > 0 ? [] : [id];
  });
  assert.deepEqual(sansRegle, []);
});
