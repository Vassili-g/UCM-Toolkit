/** La lecture des constats et des corrections de C82 par l'écran de structure : groupes, phrases, cartes de variables manquantes et de crans. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { INDICE_CRAN_SANS_SENS } from '@ucm-kit/core/controles';
import { SIGNES, TEXTE_DE_L_ANALYSE_PERIMEE } from '@ucm-kit/core/referentiel';

import type { Constat, Correction } from '../src/messages/commun';
import { TEXTES_ANALYSE } from '../src/ui/textes/analyse';
import { TEXTES_STRUCTURE } from '../src/ui/textes/structure';
import { indexer } from '../src/indexation';
import { GROUPES, lireLesConstats, lireLesCorrections, rampeDeLaPalette, type MorceauDeLieu, type Noms } from '../src/ui/structure/lecture';
import { constructeur } from './fixtures';
import { carteDeConstatDeStructure } from '../src/ui/structure/carte';

const connus = new Map([
  ['theme|primary/ring', 'theme/primary/ring'],
  ['theme|primary/page/border:m-light', 'theme/primary/page/border'],
  ['theme|primary/surface/default', 'theme/primary/surface/default'],
  ['brands|primary/dark/300', 'brands/primary/dark/300'],
  ['brands|primary/dark/200', 'brands/primary/dark/200'],
  ['brands|primary/light/50', 'brands/primary/light/50'],
  ['brands|primary/dark/100', 'brands/primary/dark/100'],
  ['theme|primary/page/border', 'theme/primary/page/border'],
]);
const noms: Noms = {
  nom: (cle) => connus.get(cle) ?? null,
  cle: (nom) => [...connus].find(([, valeur]) => valeur === nom)?.[0] ?? null,
};

const c82 = (id: string, faits: Constat['faits'], plus: Partial<Constat> = {}): Constat => ({ id, code: 'C82', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits, ...plus });
const texte = (morceaux: readonly MorceauDeLieu[]): string => morceaux.map((morceau) => (typeof morceau === 'string' ? morceau : 'chemin' in morceau ? `\`${morceau.chemin}\`` : 'mode' in morceau ? morceau.mode : 'style' in morceau ? morceau.style : morceau.valeur)).join('');

test('la question de vocabulaire paraît dans Rangement sans réponse cochée', () => {
  const constat: Constat = { id: 'C94:v:2', code: 'C94', type: 'verifier', famille: 'tokens', variants: [], layers: [],
    faits: { genre: 'vocabulaire-du-nom', cle: 'v', variable: 'Bouton/Size/mesure', segment: 'mesure', admis: 'radius, width' },
    question: { id: 'C94:v:2', candidats: [{ nom: 'Bouton/Size/radius' }, { nom: 'Bouton/Size/width' }] } };
  const [lecture] = lireLesConstats([constat], noms);
  assert.equal(lecture.groupe, 'rangement');
  assert.deepEqual(lecture.choix.map(({ lien }) => lien?.choix), ['Bouton/Size/radius', 'Bouton/Size/width']);
  const carte = carteDeConstatDeStructure(lecture, { question: true, inactif: false });
  assert.equal(carte.encart?.forme, 'choix');
  assert.equal(carte.encart && 'propose' in carte.encart ? carte.encart.propose : undefined, undefined);
});

test('les constats de C82 vont sous leurs intertitres, dans l’ordre de la maquette', () => {
  assert.deepEqual(GROUPES, ['manquantes', 'crans', 'alias', 'modes', 'valeurs', 'couches', 'types', 'rangement', 'scopes']);
  const lus = lireLesConstats([
    c82('C82:type:theme|primary/ring', { genre: 'type', variable: 'primary/ring', type: 'FLOAT' }),
    c82('C82:mal-rangee:brands|x', { genre: 'mal-rangee', variable: 'primary/surface/default', collection: 'brands' }),
    c82('C82:mode-du-theme:theme:dark', { genre: 'mode-du-theme', collection: 'theme', manque: 'dark' }),
    c82('C82:variable-absente:theme:tertiary/ring', { genre: 'variable-absente', variable: 'ring', groupe: 'tertiary', raison: 'sans-jumelle' }),
  ], noms);
  assert.deepEqual(lus.map(({ groupe }) => groupe), ['manquantes', 'modes', 'types', 'rangement']);
});

test('une variable absente dit pourquoi le plugin ne la crée pas', () => {
  const lire = (raison: string) => lireLesConstats([c82('C82:variable-absente:theme:tertiary/ring', { genre: 'variable-absente', variable: 'ring', groupe: 'tertiary', raison })], noms)[0];
  const sansJumelle = lire('sans-jumelle');
  assert.equal(texte(sansJumelle.phrase), 'Cette palette n’a pas `ring`. Aucune variable de cette palette n’est liée à une variable de brands ou utility.');
  assert.equal(sansJumelle.statut, 'Dans la fenêtre Variables, créez la variable ring');
  assert.deepEqual(sansJumelle.lieu, [{ chemin: 'theme/tertiary' }]);
  assert.equal(sansJumelle.variable, null);
  assert.equal(texte(lire('prefixes-multiples').phrase), 'Cette palette n’a pas `ring`. Les variables de cette palette sont liées à plusieurs groupes de nuances.');
  const sansEcriture = lire('sans-ecriture');
  assert.equal(texte(sansEcriture.phrase), 'Cette palette n’a pas `ring`.');
  assert.equal(sansEcriture.statut, 'Dans Nomenclature, choisissez comment écrire le nom de la variable à créer');
  assert.equal(texte(lire('cible-ambigue').phrase), 'Cette palette n’a pas `ring`.');
  assert.equal(lire('cible-ambigue').statut, 'Dans la fenêtre Variables, créez la variable ring');
});

test('un cran absent de la rampe renvoie à UCM Palettes', () => {
  const [lu] = lireLesConstats([c82('C82:cran-absent:primary/light/50', { genre: 'cran-absent', rampe: 'primary/light', cran: 50, variables: 'primary/surface/subtle, secondary/surface/subtle' })], noms);
  assert.equal(texte(lu.phrase), 'Le groupe de nuances `primary/light` n’a pas la nuance 50.');
  assert.equal(texte(lu.lieu), '`theme/primary/surface/subtle`, `theme/secondary/surface/subtle`');
  assert.equal(lu.statut, 'Dans UCM Palettes, ajoutez la nuance manquante à cette palette');
});

test('les modes de theme : un mode manquant, ou les deux', () => {
  const [un, deux] = lireLesConstats([
    c82('C82:mode-du-theme:theme:dark', { genre: 'mode-du-theme', collection: 'theme', manque: 'dark' }),
    c82('C82:mode-du-theme:theme:les-deux', { genre: 'mode-du-theme', collection: 'theme', manque: 'les-deux' }),
  ], noms);
  assert.equal(texte(un.phrase), 'La collection theme n’a pas de mode Dark.');
  assert.equal(un.statut, 'Dans la fenêtre Variables, ajoutez le mode Dark à la collection theme');
  assert.equal(texte(deux.phrase), 'La collection theme n’a ni mode Light ni mode Dark.');
  assert.equal(deux.statut, 'Dans la fenêtre Variables, nommez les modes de cette collection Light et Dark');
});

test('type et rangement citent la variable entière', () => {
  const [type, rangement] = lireLesConstats([
    c82('C82:type:theme|primary/ring', { genre: 'type', variable: 'primary/ring', type: 'FLOAT' }),
    c82('C82:mal-rangee:brands|inconnue', { genre: 'mal-rangee', variable: 'primary/surface/default', collection: 'brands' }),
  ], noms);
  assert.equal(texte(type.lieu), '`theme/primary/ring`');
  assert.deepEqual(type.variable, { nom: 'theme/primary/ring', cle: 'theme|primary/ring' });
  assert.equal(type.statut, 'Dans la fenêtre Variables, recréez cette variable avec le type Color');
  assert.equal(texte(rangement.phrase), 'Cette variable du thème est rangée dans brands.');
  assert.equal(texte(rangement.lieu), '`brands/primary/surface/default`');
  assert.equal(rangement.statut, 'Dans la fenêtre Variables, déplacez cette variable dans la collection theme');
});

test('une couche dit les collections attendues de la collection de la variable ; la clé se retrouve malgré les « : » du mode', () => {
  const [couche, directe] = lireLesConstats([
    c82('C82:couche:theme|primary/page/border:m-light', { genre: 'couche', variable: 'primary/page/border', mode: 'light', cible: 'color/red/500', coucheCible: 'primitives', collection: 'theme' }),
    c82('C82:valeur-directe:theme|primary/page/border:m-dark', { genre: 'valeur-directe', variable: 'primary/page/border', mode: 'dark' }),
  ], { ...noms, nom: (cle) => (cle === 'theme|primary/page/border' ? 'theme/primary/page/border' : null) });
  assert.equal(texte(couche.phrase), '1 variable de `theme` est liée à une variable de `primitives`.');
  assert.equal(couche.statut, 'Dans la fenêtre Variables, liez cette couleur à une variable de brands ou utility');
  assert.deepEqual(couche.variables, ['theme/primary/page/border']);
  assert.equal(directe.statut, 'Dans la fenêtre Variables, liez cette variable à une couleur de brands ou utility');
  assert.equal(texte(directe.phrase), 'Cette couleur n’est liée à aucune variable.');
});

test('des valeurs identiques dans une échelle gardent leur mesure et demandent une vérification', () => {
  const [lu] = lireLesConstats([{
    id: 'C63:layout|sizing', code: 'C63', type: 'verifier', famille: 'tokens', variants: [], layers: [],
    faits: { genre: 'doublons', variable: 'sizing', doublons: 2, valeur: '8' },
  }], noms);
  assert.equal(lu.groupe, 'valeurs');
  assert.equal(texte(lu.phrase), 'Deux variables de cette échelle valent 8 px. Vérifiez si ces variables doivent avoir la même valeur. Sinon, donnez-leur des valeurs différentes dans la fenêtre Variables.');
});

test('un cran à question devient une carte avec ses deux candidats, sous Crans', () => {
  const question = { id: 'C82:cran:theme|primary/surface/default:m-light', candidats: [{ cle: 'brands|primary/dark/200', nom: 'primary/dark/200' }, { cle: 'brands|primary/dark/300', nom: 'primary/dark/300' }] };
  const faits = { genre: 'cran', variable: 'primary/surface/default', mode: 'light', avant: 800, attendu: '200 ou 300' };
  const lus = lireLesConstats([c82(question.id, faits, { question })], noms);
  assert.equal(lus.length, 1);
  assert.equal(lus[0].groupe, 'crans');
  assert.equal(texte(lus[0].phrase), 'UCM ne sait pas si cette palette met un texte blanc ou noir sur ses boutons.');
  assert.equal(lus[0].faits[0].etiquette, 'En Light');
  assert.equal(texte(lus[0].faits[0].valeur), '`brands/primary/dark/200` ou `brands/primary/dark/300`');
  assert.equal(lus[0].statut, 'Dans la fenêtre Variables, choisissez à quelle variable lier cette couleur');
});

const creation = (palette: string, cran: number): { constat: Constat; correction: Correction } => {
  const id = `C82:variable-absente:theme:${palette}/surface/subtle`;
  const correction: Correction = {
    id, sorte: 'variable', cible: {}, avant: null, apres: { nom: `${palette}/surface/subtle`, collection: 'theme' }, aRelire: { regle: 'r', avant: null },
    creation: { collection: 'theme', nom: `${palette}/surface/subtle`, type: 'COLOR', scopes: ['FRAME_FILL', 'SHAPE_FILL'], alias: { 'm-light': { cle: 'brands|primary/light/50', nom: 'primary/light/50' }, 'm-dark': { cle: 'brands|primary/dark/100', nom: 'primary/dark/100' } } },
  };
  return { constat: c82(id, { genre: 'variable-absente', variable: 'surface/subtle', groupe: palette, 'cran:light': cran, 'cran:dark': 100 }, { correction }), correction };
};

test('les variables manquantes d’un rôle forment une carte, avec un cran par mode, Light avant Dark', () => {
  const [a, b] = [creation('primary', 50), creation('secondary', 50)];
  const lues = lireLesCorrections([a.correction, b.correction], noms, [a.constat, b.constat]);
  assert.equal(lues.variables.length, 1);
  const [carte] = lues.variables;
  assert.equal(carte.role, 'surface/subtle');
  assert.deepEqual(carte.crans, [{ mode: 'Light', valeur: 50 }, { mode: 'Dark', valeur: 100 }]);
  assert.deepEqual(carte.scopes, ['FRAME_FILL', 'SHAPE_FILL']);
  assert.deepEqual(carte.lignes.map(({ nom }) => nom), ['theme/primary/surface/subtle', 'theme/secondary/surface/subtle']);
  assert.deepEqual(carte.lignes[0].cibles, [{ mode: 'Light', cible: 'brands/primary/light/50' }, { mode: 'Dark', cible: 'brands/primary/dark/100' }]);
});

test('deux crans visés différents pour un même rôle font deux cartes ; une création sans son constat ne se montre pas', () => {
  const [a, b] = [creation('primary', 50), creation('secondary', 100)];
  assert.equal(lireLesCorrections([a.correction, b.correction], noms, [a.constat, b.constat]).variables.length, 2);
  assert.equal(lireLesCorrections([a.correction], noms).variables.length, 0);
});

test('les crans d’un rôle dans un mode forment une carte, et les lignes gardent la variable', () => {
  const ligne = (palette: string): { constat: Constat; correction: Correction } => {
    const id = `C82:cran:theme|${palette}/surface/default:m-dark`;
    const correction: Correction = {
      id, sorte: 'alias-de-mode', cible: { variable: 'theme|primary/surface/default', mode: 'm-dark' }, avant: 'brands|primary/dark/300',
      apres: { cle: 'brands|primary/dark/200', nom: 'primary/dark/200' }, aRelire: { axes: { mode: 'dark' }, regle: 'r', avant: 'brands|primary/dark/300' },
    };
    return { correction, constat: c82(id, { genre: 'cran', variable: `${palette}/surface/default`, mode: 'dark', avant: 300, attendu: 200 }, { correction }) };
  };
  const [a, b] = [ligne('primary'), ligne('primary')];
  const lues = lireLesCorrections([a.correction, b.correction], noms, [a.constat, b.constat]);
  assert.equal(lues.modes.length, 0);
  assert.equal(lues.crans.length, 1);
  const [carte] = lues.crans;
  assert.deepEqual([carte.role, carte.mode, carte.lu, carte.attendu], ['surface/default', 'Dark', 300, 200]);
  assert.deepEqual([carte.lignes[0].avant, carte.lignes[0].apres, carte.lignes[0].variable], ['brands/primary/dark/300', 'brands/primary/dark/200', 'theme/primary/surface/default']);
});

test('une correction d’alias de mode sans constat de cran reste une carte de modes', () => {
  const correction: Correction = {
    id: 'C60:x', sorte: 'alias-de-mode', cible: { variable: 'theme|primary/ring', mode: 'm-dark' }, avant: 'brands|primary/dark/300',
    apres: { cle: 'brands|primary/dark/200', nom: 'primary/dark/200' }, aRelire: { axes: { mode: 'Dark' }, regle: 'r', avant: 'brands|primary/dark/300' },
  };
  const lues = lireLesCorrections([correction], noms, []);
  assert.equal(lues.modes.length, 1);
  assert.equal(lues.crans.length, 0);
});

test('un cran sans correction ni question (cible de library) est une carte sous Crans', () => {
  const [lu] = lireLesConstats([c82('C82:cran:theme|primary/surface/default:m-dark', { genre: 'cran', variable: 'primary/surface/default', mode: 'dark', avant: 300, attendu: 200 })], noms);
  assert.equal(lu.groupe, 'crans');
  assert.equal(texte(lu.phrase), 'En Dark, cette variable est liée à la nuance 300. Il faut la lier à la nuance 200.');
  assert.equal(lu.statut, 'Dans la fenêtre Variables, modifiez la liaison de cette variable');
  assert.equal(texte(lu.lieu), '`theme/primary/surface/default`');
  assert.deepEqual(lu.variable, { nom: 'theme/primary/surface/default', cle: 'theme|primary/surface/default' });
});

test('seule la carte d’un rôle absent porte son rôle, pour Ignorer dans tout le fichier', () => {
  const lus = lireLesConstats([
    c82('C82:variable-absente:theme:primary/surface/subtle', { genre: 'variable-absente', variable: 'surface/subtle', groupe: 'primary', raison: 'sans-ecriture' }),
    c82('C82:type:theme|primary/ring', { genre: 'type', variable: 'primary/ring', type: 'FLOAT' }),
  ], noms);
  assert.deepEqual(lus.map(({ role }) => role), ['surface/subtle', null]);
});

test('retirer tous les scopes d’une collection est une carte de scopes sans scope après, qui nomme la collection', () => {
  const retrait = (cle: string): Correction => ({
    id: `C82:scopes:${cle}`, sorte: 'scope', cible: { variable: cle }, avant: 'ALL_SCOPES', apres: { nom: '' }, aRelire: { regle: 'r', avant: 'ALL_SCOPES' },
  });
  const lues = lireLesCorrections([retrait('brands|primary/dark/200'), retrait('brands|primary/dark/300')], noms);
  assert.equal(lues.scopes.length, 1);
  const [carte] = lues.scopes;
  assert.deepEqual([carte.collection, carte.apres, carte.avant, carte.lignes.length], ['brands', [], ['ALL_SCOPES'], 2]);
});

test('une variable à scope que rien ne vise garde une carte À faire qui dit pourquoi elle ne perd pas son scope', () => {
  const [lu] = lireLesConstats([c82('C82:scopes:brands|primary/light/50', { genre: 'scopes', variable: 'primary/light/50', scopes: 'ALL_SCOPES' })], noms);
  assert.equal(lu.groupe, 'scopes');
  assert.equal(texte(lu.phrase), 'Aucune variable n’est liée à `brands/primary/light/50`. Sans scope, cette variable n’apparaîtrait plus dans les sélecteurs de Figma.');
  assert.equal(lu.statut, 'Dans la fenêtre Variables, liez une variable d’une autre collection à cette variable. Relancez ensuite l’analyse.');
  assert.deepEqual(lu.lieu, []);
});

test('une variable à scope que le kit dit visée, sans sa correction, garde la phrase des scopes', () => {
  const [lu] = lireLesConstats([c82('C82:scopes:brands|primary/light/50', { genre: 'scopes', variable: 'primary/light/50', scopes: 'ALL_SCOPES', viseePar: 'theme/primary/surface/default', autresVisees: 0 })], noms);
  assert.equal(texte(lu.phrase), 'Aujourd’hui, son scope est Show in all.');
  assert.equal(lu.statut, 'Dans la fenêtre Variables, ouvrez l’onglet Scope de cette variable et réglez ses scopes');
});

test('un retrait de scopes porte la variable qui vise chaque variable, lue dans son constat', () => {
  const cle = 'brands|primary/dark/200';
  const retrait: Correction = { id: `C82:scopes:${cle}`, sorte: 'scope', cible: { variable: cle }, avant: 'ALL_SCOPES', apres: { nom: '' }, aRelire: { regle: 'r', avant: 'ALL_SCOPES' } };
  const constat = c82(retrait.id, { genre: 'scopes', variable: 'primary/dark/200', scopes: 'ALL_SCOPES', viseePar: 'theme/primary/surface/default', autresVisees: 2 }, { correction: retrait });
  assert.deepEqual(lireLesCorrections([retrait], noms, [constat]).scopes[0].lignes.map(({ viseePar }) => viseePar), ['theme/primary/surface/default']);
  assert.deepEqual(lireLesCorrections([retrait], noms, []).scopes[0].lignes.map(({ viseePar }) => viseePar), [null]);
});

test('[U3] le cran sans sens et l’analyse périmée reprennent les constantes du kit', () => {
  assert.equal(TEXTES_STRUCTURE.cranSansSens, INDICE_CRAN_SANS_SENS);
  assert.equal(TEXTES_ANALYSE.panneauDesConstats.perimeTitre, TEXTE_DE_L_ANALYSE_PERIMEE);
  assert.equal(SIGNES.find(({ id }) => id === 'perime')?.sens, TEXTE_DE_L_ANALYSE_PERIMEE);
});

test('la rampe d’une palette lit la branche Light de primitives, du cran le plus clair au plus foncé, et rien d’une autre collection', () => {
  const gris = (g: number) => ({ M: { nature: 'couleur' as const, couleur: { r: g, g, b: g, a: 1 } } });
  const c = constructeur('Rampes');
  c.collection('p', 'primitives', ['M']);
  c.collection('t', 'theme', ['M']);
  c.variable('a900', 'p', 'color/ambre/light/900', 'COLOR', gris(0));
  c.variable('a50', 'p', 'color/ambre/light/50', 'COLOR', gris(1));
  c.variable('d50', 'p', 'color/ambre/dark/50', 'COLOR', gris(0.5));
  c.variable('s100', 'p', 'color/sapin/100', 'COLOR', gris(0.5));
  c.variable('s50', 'p', 'color/sapin/50', 'COLOR', gris(1));
  c.variable('theme', 't', 'color/cobalt/light/50', 'COLOR', gris(1));
  const index = indexer(c.releve());
  assert.deepEqual(rampeDeLaPalette(index, 'ambre'), ['#FFFFFF', '#000000']);
  assert.deepEqual(rampeDeLaPalette(index, 'sapin'), ['#FFFFFF', '#808080']);
  assert.equal(rampeDeLaPalette(index, 'cobalt'), null);
  assert.equal(rampeDeLaPalette(null, 'ambre'), null);
});
