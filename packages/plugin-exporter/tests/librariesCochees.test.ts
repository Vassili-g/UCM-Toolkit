/**
 * Une library cochée publie, sous le préfixe de sa collection, les variables que les valeurs exportées atteignent et toute
 * variable de la library que leurs chaînes traversent (P23, 1.8). Une library décochée donne ses valeurs et ne publie rien : son
 * fichier est celui de 1.7. Les cas se jouent sur la library simulée de 1.2 : trois variables en chaîne dans « Socle partagé »
 * (clé `socle-partage-key`), dix variables à deux modes dans `design-system-v3` (clé `design-system-v3-key`). L'équivalence avec
 * l'export complet, sur 200 combinaisons où la library est tirée cochée ou décochée, est dans `equivalenceDeLExportFiltre.test.ts`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SURCHARGES_TOKENS } from '@ucm-kit/core/format';
import { cheminDeReference } from '@ucm-kit/core/lecteurs';
import { cocherUnMode, cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { conflitsDePublication, construireLesTokens } from '../src/tokens/exportTokens';
import type { ConflitDePublication, LectureDesVariables, TokensExport } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, extension, rgba, variable, variableDistante } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { avecLaMarqueDuFormat3 } from './aides/marqueDuFormat3';
import { bloquantsAbsentsDe } from './aides/pointsBloquants';
import { feuillesParCle, referencesAbsentesDuFichier } from './aides/equivalenceDeLExport';

type Arbre = Record<string, any>;

const SOCLE = 'socle-partage-key';
const SYSTEME = 'design-system-v3-key';

/** La petite fixture de 1.2 et sa lecture : chaque appel en construit une neuve, un test peut la modifier. */
function petite() {
  const f = fichierDeTaille({ parCollection: 60 });
  avecDesCles(f.fichier);
  return { f, lecture: lectureDuFichier(f.fichier, f) };
}

/** Le choix par défaut (tout local coché, libraries décochées), puis les libraries que `cochees` nomme cochées. */
function choisir(lecture: LectureDesVariables, cochees: string[] = [], exclure: (etat: EtatDuChoix) => EtatDuChoix = (etat) => etat): EtatDuChoix {
  let etat = exclure(rapprocherLeChoix(releverLesCollections(lecture), null));
  for (const cle of cochees) etat = cocherUneLibrary(etat, cle, true);
  return etat;
}

function exporter(lecture: LectureDesVariables, cochees: string[] = [], exclure?: (etat: EtatDuChoix) => EtatDuChoix) {
  const sortie = construireLesTokens(lecture, choisir(lecture, cochees, exclure));
  return { sortie, arbre: JSON.parse(sortie.content) as Arbre };
}

/** Les chemins que le fichier publie, par `key` de variable. */
const cheminsParCle = (arbre: Arbre) => new Map([...feuillesParCle(arbre)].map(([cle, { chemin }]) => [cle, chemin]));

const empreinte = (contenu: string) => createHash('sha256').update(contenu).digest('hex');

test('une collection dont le préfixe normalisé commence par le groupe styles bloque la publication', () => {
  for (const nom of ['styles', 'STYLES', 'Styles / Textes', '{$Styles}/Ombres']) {
    const locale = collection('locale', nom, ['Unique']);
    const lecture = lectureDuFichier(avecDesCles({ collections: [locale], variables: [variable(locale, 'valeur', 'taille', 'FLOAT', [18])], textStyles: [] }));
    const choix = choisir(lecture);
    const [conflit] = conflitsDePublication(lecture, choix);
    assert.equal(conflit?.genre, 'prefixe-reserve', nom);
    const sortie = construireLesTokens(lecture, choix);
    const point = sortie.warnings.map(phrase => sortie.parties.get(phrase)).find(point => point?.titre.includes('nom réservé'));
    assert.equal(point?.severite, 'danger', nom);
    assert.equal(point?.titre, `La collection « ${nom} » utilise le nom réservé « styles ».`);
    assert.equal(point?.action, 'Renommez la collection dans Figma, puis actualisez.');
    assert.deepEqual(conflitsDePublication(lecture, cocherUneCollection(choix, 'locale', false)), [], nom);
  }
});

test('le préfixe stylesheet et un dossier styles sous une autre racine restent publiables', () => {
  for (const nom of ['Stylesheet', 'Styles-extra', 'Theme/Styles']) {
    const locale = collection('locale', nom, ['Unique']);
    const lecture = lectureDuFichier(avecDesCles({ collections: [locale], variables: [variable(locale, 'valeur', 'taille', 'FLOAT', [18])], textStyles: [] }));
    assert.deepEqual(conflitsDePublication(lecture, choisir(lecture)), [], nom);
  }
});

test('une library publiée sous la racine styles bloque, puis sa désélection retire le conflit', () => {
  const locale = collection('locale', 'Theme', ['Unique']);
  const distante = collectionDistante('distante', 'Styles/Ombres', ['Unique'], 'styles-key');
  const cible = variableDistante(distante, 'VariableID:ombre/1', 'taille', 'FLOAT', [18], 'ombre-key');
  const source = variable(locale, 'locale', 'taille', 'FLOAT', [alias(cible.id)]);
  const lecture = lectureDuFichier(avecDesCles({ collections: [locale], variables: [source], textStyles: [] }), {
    collectionsDistantes: [distante], variablesDistantes: [cible],
  });
  const choix = cocherUneLibrary(choisir(lecture), 'styles-key', true);
  const [conflit] = conflitsDePublication(lecture, choix);
  assert.equal(conflit?.genre, 'prefixe-reserve');
  assert.deepEqual(conflit?.porteurs, [{ sorte: 'library', id: 'styles-key', nom: 'Styles/Ombres' }]);
  const sortie = construireLesTokens(lecture, choix);
  assert.ok([...sortie.parties.values()].some(point => point.severite === 'danger' && point.titre === 'La collection « Styles/Ombres » utilise le nom réservé « styles ».'));
  assert.deepEqual(conflitsDePublication(lecture, cocherUneLibrary(choix, 'styles-key', false)), []);
});

test('une library cochée publie sous son préfixe les variables atteintes, et l’alias qui les vise reste une référence', () => {
  const { lecture } = petite();
  const { arbre, sortie } = exporter(lecture, [SOCLE]);
  const chemins = cheminsParCle(arbre);
  const chaine = chemins.get('library-chaine-key-0');
  assert.ok(chaine, 'la tête de la chaîne est publiée');
  assert.ok(chaine.startsWith('socle-partagé.'), chaine);
  const feuilles = feuillesParCle(arbre);
  // `theme-0` cite la tête de la chaîne : la référence se garde, elle ne devient pas la couleur finale.
  assert.equal(cheminDeReference(feuilles.get('cle-theme-0')!.feuille.$value), chaine);
  // La library décochée voisine ne publie rien.
  assert.equal(chemins.has('library-system-key-0'), false);
  assert.deepEqual(referencesAbsentesDuFichier(arbre), []);
  // Les points de la fixture (collision, easings sans courbe) sont ceux de 1.7 : la library n'en ajoute aucun.
  assert.deepEqual(sortie.warnings, exporter(lecture, []).sortie.warnings);
});

test('une chaîne de deux sauts dans la library publie aussi la variable intermédiaire', () => {
  const { lecture } = petite();
  const { arbre } = exporter(lecture, [SOCLE]);
  const chemins = cheminsParCle(arbre);
  const feuilles = feuillesParCle(arbre);
  for (const rang of [0, 1, 2]) assert.ok(chemins.get(`library-chaine-key-${rang}`), `maillon ${rang}`);
  assert.equal(cheminDeReference(feuilles.get('library-chaine-key-0')!.feuille.$value), chemins.get('library-chaine-key-1'));
  assert.equal(cheminDeReference(feuilles.get('library-chaine-key-1')!.feuille.$value), chemins.get('library-chaine-key-2'));
  assert.equal(cheminDeReference(feuilles.get('library-chaine-key-2')!.feuille.$value), null);
});

test('une collection de library à deux modes devient un axe, et ses feuilles portent leurs modes', () => {
  const { lecture } = petite();
  const { arbre } = exporter(lecture, [SYSTEME]);
  const axes = arbre.$extensions[EXTENSION_AXES_TOKENS];
  assert.deepEqual(axes['design-system-v3'], { modes: ['clair', 'sombre'], default: 'clair' });
  const feuille = feuillesParCle(arbre).get('library-system-key-0')!.feuille;
  assert.equal(feuille.$extensions?.[EXTENSION_AXE_TOKENS], 'design-system-v3');
  assert.deepEqual(Object.keys(feuille.$extensions?.[EXTENSION_MODES_TOKENS] ?? {}), ['clair', 'sombre']);
  // `theme` cite les dix variables du système ; l'easing Hold n'a pas de courbe, le moteur l'écarte comme celle d'une collection locale.
  const publiees = [...cheminsParCle(arbre).keys()].filter((cle) => cle.startsWith('library-system-key-'));
  assert.equal(publiees.length, 9);
  assert.equal(publiees.includes('library-system-key-7'), false);
  assert.equal(Object.keys(axes).includes('socle-partagé'), false);
});

test('une variable de library que seule une collection exclue cite ne sort pas', () => {
  const { lecture } = petite();
  // `theme` est la seule collection qui cite les deux libraries.
  const { arbre } = exporter(lecture, [SOCLE, SYSTEME], (etat) => cocherUneCollection(etat, 'theme', false));
  const chemins = cheminsParCle(arbre);
  assert.deepEqual([...chemins.keys()].filter((cle) => cle.startsWith('library-')), []);
  assert.equal(arbre['socle-partagé'], undefined);
  assert.equal(arbre['design-system-v3'], undefined);
  assert.equal(arbre.$extensions[EXTENSION_AXES_TOKENS]['design-system-v3'], undefined);
});

test('un mode écarté de la collection qui cite ne fait pas publier la variable que lui seul atteignait', () => {
  const locale = collection('locale', 'Theme', ['Clair', 'Sombre']);
  const distante = collectionDistante('distante', 'Socle', ['Clair'], 'socle-key');
  const claire = variableDistante(distante, 'VariableID:claire/1', 'Fond/clair', 'COLOR', [rgba(1, 1, 1, 1)], 'claire-key');
  const sombre = variableDistante(distante, 'VariableID:sombre/1', 'Fond/sombre', 'COLOR', [rgba(0, 0, 0, 1)], 'sombre-key');
  const fichier = {
    collections: [locale],
    variables: [variable(locale, 'fond', 'fond', 'COLOR', [alias(claire.id), alias(sombre.id)])], textStyles: [],
  };
  const lecture = lectureDuFichier(avecDesCles(fichier), { collectionsDistantes: [distante], variablesDistantes: [claire, sombre] });
  const releve = releverLesCollections(lecture);
  const { arbre } = exporter(lecture, ['socle-key'], (etat) => cocherUnMode(etat, 'locale', 'Sombre', false, releve));
  assert.deepEqual([...cheminsParCle(arbre).keys()].filter((cle) => cle.endsWith('-key')), ['claire-key']);
  assert.deepEqual(referencesAbsentesDuFichier(arbre), []);
});

/** Renomme une collection de la fixture : son préfixe, donc son chemin, change avec lui. */
const renommer = (collections: VariableCollection[], id: string, nom: string) => {
  (collections.find((candidate) => candidate.id === id) as { name: string }).name = nom;
};

const conflits = (lecture: LectureDesVariables, genre: ConflitDePublication['genre'], cochees: string[], exclure?: (etat: EtatDuChoix) => EtatDuChoix) =>
  conflitsDePublication(lecture, choisir(lecture, cochees, exclure)).filter((conflit) => conflit.genre === genre);

/** Les points bloquants que ce choix ajoute à l'export sans choix de la fixture, dont la collision de chemin (1.18). */
const bloquants = (lecture: LectureDesVariables, sortie: TokensExport) => bloquantsAbsentsDe(sortie, construireLesTokens(lecture));

const identifiants = (conflit: ConflitDePublication) => conflit.porteurs.map(({ id }) => id).sort();

test('une collection locale et une collection de library publiées au même préfixe : conflit des deux cartes et point bloquant', () => {
  const { f, lecture } = petite();
  renommer(f.fichier.collections, 'layout', 'Socle partagé');
  const [conflit, ...autres] = conflits(lecture, 'prefixe-partage', [SOCLE]);
  assert.equal(autres.length, 0);
  assert.equal(conflit.cibleId, 'socle-partagé');
  // La carte d'une collection locale se désigne par son identifiant, celle d'une library par sa key.
  assert.deepEqual(conflit.porteurs.map(({ sorte, id }) => [sorte, id]), [['collection', 'layout'], ['library', SOCLE]]);
  const [point, ...reste] = bloquants(lecture, exporter(lecture, [SOCLE]).sortie);
  assert.equal(reste.length, 0);
  assert.equal(point.titre, 'Des collections donnent le même début de nom « socle-partagé » à leurs variables :');
  assert.deepEqual(point.elements, ['Collection « Socle partagé »', 'Library « Socle partagé »']);
  // Décochée, la library ne publie rien : aucun conflit. Exclue du choix, la locale non plus.
  assert.deepEqual(conflits(lecture, 'prefixe-partage', []), []);
  assert.deepEqual(bloquants(lecture, exporter(lecture, []).sortie), []);
  assert.deepEqual(conflits(lecture, 'prefixe-partage', [SOCLE], (etat) => cocherUneCollection(etat, 'layout', false)), []);
});

test('deux libraries publiées au même préfixe : même conflit', () => {
  const { f, lecture } = petite();
  renommer(f.collectionsDistantes, 'library-system', 'Socle partagé');
  const [conflit, ...autres] = conflits(lecture, 'prefixe-partage', [SOCLE, SYSTEME]);
  assert.equal(autres.length, 0);
  assert.deepEqual(identifiants(conflit), [SOCLE, SYSTEME].sort());
  assert.equal(bloquants(lecture, exporter(lecture, [SOCLE, SYSTEME]).sortie).length, 1);
  // Une seule des deux cochée : pas de collision.
  assert.deepEqual(conflits(lecture, 'prefixe-partage', [SYSTEME]), []);
});

test('une library de même préfixe que deux collections locales les nomme toutes ; deux locales seules gardent leurs constats d’avant', () => {
  const { f, lecture } = petite();
  renommer(f.fichier.collections, 'layout', 'Components');
  assert.deepEqual(conflits(lecture, 'prefixe-partage', []), []);
  assert.deepEqual(bloquants(lecture, exporter(lecture, []).sortie), []);
  renommer(f.collectionsDistantes, 'library-socle', 'Components');
  const [conflit] = conflits(lecture, 'prefixe-partage', [SOCLE]);
  assert.deepEqual(identifiants(conflit), ['components', 'layout', SOCLE].sort());
});

/** Un fichier dont `theme` cite une variable de chacune des deux versions d'une collection de library, de même clé. */
function deuxVersions(modesA: string[], modesB: string[], nomB = 'Système') {
  const locale = collection('locale', 'Theme', ['Clair']);
  const versionA = collectionDistante('version-a', 'Système', modesA, 'systeme-key');
  const versionB = collectionDistante('version-b', nomB, modesB, 'systeme-key');
  const a = variableDistante(versionA, 'VariableID:a/1', 'Fond/a', 'COLOR', modesA.map(() => rgba(1, 0, 0, 1)), 'a-key');
  const b = variableDistante(versionB, 'VariableID:b/1', 'Fond/b', 'COLOR', modesB.map(() => rgba(0, 0, 1, 1)), 'b-key');
  const fichier = {
    collections: [locale],
    variables: [variable(locale, 'fond', 'fond', 'COLOR', [alias(a.id)]), variable(locale, 'bord', 'bord', 'COLOR', [alias(b.id)])],
    textStyles: [],
  };
  return lectureDuFichier(avecDesCles(fichier), { collectionsDistantes: [versionA, versionB], variablesDistantes: [a, b] });
}

test('deux versions d’une collection de library, de même clé, publient sous un seul préfixe, même sous un autre nom', () => {
  const lecture = deuxVersions(['Clair'], ['Clair'], 'Système v2');
  assert.equal(releverLesCollections(lecture).libraries.length, 1);
  const { arbre, sortie } = exporter(lecture, ['systeme-key']);
  const chemins = cheminsParCle(arbre);
  assert.equal(chemins.get('a-key'), 'système.fond.a');
  assert.equal(chemins.get('b-key'), 'système.fond.b');
  assert.deepEqual(conflitsDePublication(lecture, choisir(lecture, ['systeme-key'])), []);
  assert.deepEqual(sortie.warnings, []);
});

test('deux versions aux modes différents, dont l’une en a plusieurs : conflit de la carte de la library et point bloquant', () => {
  const lecture = deuxVersions(['Clair', 'Sombre'], ['Clair']);
  const [conflit, ...autres] = conflits(lecture, 'versions-de-library', ['systeme-key']);
  assert.equal(autres.length, 0);
  assert.equal(conflit.cibleId, 'systeme-key');
  assert.deepEqual(conflit.porteurs, [{ sorte: 'library', id: 'systeme-key', nom: 'Système' }]);
  const [point] = bloquants(lecture, exporter(lecture, ['systeme-key']).sortie);
  assert.equal(point.titre, 'Les versions de la library « Système » utilisent des modes différents :');
  assert.deepEqual(point.elements, ['« Système » : Clair, Sombre', '« Système » : Clair']);
  // Décochée, la library ne publie rien : aucun conflit de modes.
  assert.deepEqual(conflits(lecture, 'versions-de-library', []), []);
  assert.deepEqual(bloquants(lecture, exporter(lecture, []).sortie), []);
});

test('deux versions aux modes différents mais à un seul mode chacune : aucun conflit, un seul préfixe', () => {
  const lecture = deuxVersions(['Clair'], ['Light']);
  assert.deepEqual(conflits(lecture, 'versions-de-library', ['systeme-key']), []);
  const chemins = cheminsParCle(exporter(lecture, ['systeme-key']).arbre);
  assert.equal(chemins.get('a-key'), 'système.fond.a');
  assert.equal(chemins.get('b-key'), 'système.fond.b');
});

test('deux versions de mêmes modes à plusieurs modes donnent un seul axe, et chaque feuille le nomme', () => {
  const lecture = deuxVersions(['Clair', 'Sombre'], ['Sombre', 'Clair']);
  assert.deepEqual(conflits(lecture, 'versions-de-library', ['systeme-key']), []);
  const { arbre, sortie } = exporter(lecture, ['systeme-key']);
  assert.deepEqual(Object.keys(arbre.$extensions[EXTENSION_AXES_TOKENS]), ['système']);
  assert.deepEqual(sortie.warnings, []);
  for (const cle of ['a-key', 'b-key']) assert.equal(feuillesParCle(arbre).get(cle)!.feuille.$extensions?.[EXTENSION_AXE_TOKENS], 'système');
});

test('deux versions de mêmes modes mais de modes par défaut différents : `$value` de chaque feuille porte le mode par défaut de l’axe', () => {
  const locale = collection('locale', 'Theme', ['Clair']);
  const versionA = collectionDistante('version-a', 'Système', ['Clair', 'Sombre'], 'systeme-key');
  const versionB = collectionDistante('version-b', 'Système', ['Clair', 'Sombre'], 'systeme-key');
  Object.assign(versionB, { defaultModeId: versionB.modes.find((mode) => mode.name === 'Sombre')!.modeId });
  const a = variableDistante(versionA, 'VariableID:a/1', 'Fond/a', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)], 'a-key');
  const b = variableDistante(versionB, 'VariableID:b/1', 'Fond/b', 'COLOR', [rgba(0, 0, 1, 1), rgba(0, 0, 0.5, 1)], 'b-key');
  const fichier = {
    collections: [locale],
    variables: [variable(locale, 'fond', 'fond', 'COLOR', [alias(a.id)]), variable(locale, 'bord', 'bord', 'COLOR', [alias(b.id)])],
    textStyles: [],
  };
  const lecture = lectureDuFichier(avecDesCles(fichier), { collectionsDistantes: [versionA, versionB], variablesDistantes: [a, b] });
  const { arbre, sortie } = exporter(lecture, ['systeme-key']);
  const defaut = arbre.$extensions[EXTENSION_AXES_TOKENS]['système'].default;
  assert.equal(defaut, 'clair');
  for (const cle of ['a-key', 'b-key']) {
    const { feuille } = feuillesParCle(arbre).get(cle)!;
    assert.equal(feuille.$extensions?.[EXTENSION_AXE_TOKENS], 'système', cle);
    assert.deepEqual(feuille.$value, feuille.$extensions?.[EXTENSION_MODES_TOKENS][defaut], cle);
  }
  assert.deepEqual(sortie.warnings, []);
});

/**
 * Empreintes du format 3 pour la petite fixture, library décochée. La marque seule est ramenée à 3 avant comparaison.
 */
const EMPREINTES_DU_FORMAT_3: [string, string, (etat: EtatDuChoix, lecture: LectureDesVariables) => EtatDuChoix][] = [
  ['tout coché', 'a8cc1a8871127bde538f6490cf2d271deaa7708da7fbc859253504a76a93942c', (etat) => etat],
  ['collection theme écartée', 'ddc2ada0635d0a6c1260c7fe7b8855a0d5475306a88ce794dd655d889c9a5bec', (etat) => cocherUneCollection(etat, 'theme', false)],
  ['mode sombre de theme écarté', '55f1f24540cc239856a69f6563d488f8f36a413bb42c31d87a6611a7ca961f0b',
    (etat, lecture) => cocherUnMode(etat, 'theme', 'sombre', false, releverLesCollections(lecture))],
];

for (const [nom, attendue, exclure] of EMPREINTES_DU_FORMAT_3) {
  test(`une library décochée : le fichier « ${nom} » garde les octets du format 3 hors marque de version`, () => {
    const { lecture } = petite();
    const contenu = construireLesTokens(lecture, exclure(choisir(lecture), lecture)).content;
    assert.equal(empreinte(avecLaMarqueDuFormat3(contenu)), attendue);
  });
}

test('une extension locale d’une collection de library cochée s’écrit comme une extension de son axe, sans valeur perdue', () => {
  const locale = collection('locale', 'Theme', ['Clair']);
  const distante = collectionDistante('distante', 'Socle', ['Clair', 'Sombre'], 'socle-key');
  const base = variableDistante(distante, 'VariableID:base/1', 'Fond/base', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)], 'base-key');
  const etendue = extension('socle-etendu', 'Socle marque', distante, distante, { [base.id]: { 0: rgba(1, 0, 0, 1) } });
  const fichier = { collections: [locale, etendue], variables: [variable(locale, 'fond', 'fond', 'COLOR', [alias(base.id)])], textStyles: [] };
  const lecture = lectureDuFichier(avecDesCles(fichier), { collectionsDistantes: [distante], variablesDistantes: [base] });
  const { arbre, sortie } = exporter(lecture, ['socle-key']);
  const axe = arbre.$extensions[EXTENSION_AXES_TOKENS].socle;
  assert.deepEqual(axe.modes, ['clair', 'sombre']);
  assert.deepEqual(Object.keys(axe.extensions), ['socle-marque']);
  const feuille = feuillesParCle(arbre).get('base-key')!.feuille;
  assert.equal((feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS] as Arbre)['socle-marque'].clair.components[0], 1);
  assert.equal(((feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS] as Arbre)['socle-marque'].clair.components as number[])[1], 0);
  assert.deepEqual(bloquants(lecture, sortie), []);
});
