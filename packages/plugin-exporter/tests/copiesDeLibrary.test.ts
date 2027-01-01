/**
 * Deux copies d'une même variable de library dans un fichier : Figma garde, pour chaque lien, la version de la variable qu'il a reçue. Le
 * fichier de tokens n'a qu'un nom pour elles : une copie se publie, et un lien vers l'autre s'écrit par sa valeur (D2). Une valeur qui
 * change entre les modes ne tient pas dans un littéral : l'export reste bloqué. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_ID_TOKENS } from '@ucm-kit/core/format';
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { verifierLExport } from '../src/tokens/contenuConstruit';
import { reunirLesCopies } from '../src/tokens/copiesDeLibrary';
import { conflitsDePublication, construireLesTokens } from '../src/tokens/exportTokens';
import type { LectureDesVariables } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, extension, rgba, texteInvente, variable, variableDistante } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { bloquantsDe } from './aides/pointsBloquants';

const LIBRARY = 'socle-key';
const BLEU = rgba(0, 0, 1, 1);
const CIEL = rgba(0, 1, 1, 1);
const NOIR = rgba(0, 0, 0, 1);

type Distantes = Pick<LectureDesVariables, 'collectionsDistantes' | 'variablesDistantes'>;

function lire(collections: VariableCollection[], variables: Variable[], distantes: Distantes, textStyles: TextStyle[] = []): LectureDesVariables {
  return reunirLesCopies(lectureDuFichier(avecDesCles({ collections, variables, textStyles }), distantes));
}

function choisir(lecture: LectureDesVariables, changer: (etat: EtatDuChoix) => EtatDuChoix = (etat) => etat): EtatDuChoix {
  return changer(cocherUneLibrary(rapprocherLeChoix(releverLesCollections(lecture), null), LIBRARY, true));
}

function exporter(lecture: LectureDesVariables, changer?: (etat: EtatDuChoix) => EtatDuChoix) {
  const choix = choisir(lecture, changer);
  const sortie = construireLesTokens(lecture, choix);
  return { sortie, choix, arbre: JSON.parse(sortie.content) as Record<string, any>, points: [...sortie.parties.values()], bloquants: bloquantsDe(sortie) };
}

const publiable = (lecture: LectureDesVariables, choix: EtatDuChoix) => verifierLExport(lecture, choix, empreinteDuTexte(construireLesTokens(lecture, choix).content));

const couleur = (valeur: any) => valeur?.components;

/** Le cas du mainteneur : la même variable (même `key`, même collection) en deux versions, chacune citée par une marque. */
function deuxMarques(premiere = BLEU, seconde = CIEL, champs: { cle?: string; nom?: string } = {}) {
  const locale = collection('locale', 'Couleurs', ['Mode 1']);
  const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
  const a = variableDistante(socle, 'VariableID:a/2', 'Bleu/Accent', 'COLOR', [premiere], 'accent-key');
  const b = variableDistante(socle, 'VariableID:a/1', champs.nom ?? 'Bleu/Accent', 'COLOR', [seconde], champs.cle ?? 'accent-key');
  return lire([locale], [
    variable(locale, 'nord', 'Nord/accent', 'COLOR', [alias(a.id)]),
    variable(locale, 'sud', 'Sud/accent', 'COLOR', [alias(b.id)]),
  ], { collectionsDistantes: [socle], variablesDistantes: [a, b] });
}

test('deux versions d’une variable aux valeurs différentes : un token, un lien gardé, l’autre lien écrit par sa valeur, aucun blocage', () => {
  const lecture = deuxMarques();
  const { arbre, choix, points, bloquants } = exporter(lecture);
  assert.deepEqual(bloquants, []);
  assert.deepEqual(couleur(arbre.socle.bleu.accent.$value), [0, 0, 1]);
  assert.equal(arbre.couleurs.nord.accent.$value, '{socle.bleu.accent}');
  assert.deepEqual(couleur(arbre.couleurs.sud.accent.$value), [0, 1, 1]);
  assert.equal(points.length, 1);
  assert.equal(points[0].severite, undefined);
  assert.deepEqual(points[0].elements, ['Couleurs / Sud/accent (#00FFFF au lieu de #0000FF)']);
  assert.equal(publiable(lecture, choix).ok, true);
});

test('la carte de la library compte la variable une fois', () => {
  const lecture = deuxMarques();
  assert.equal(releverLesCollections(lecture).libraries[0].nombreDeVariables, 1);
});

test('la copie la plus citée donne la valeur du token, quel que soit l’ordre de lecture', () => {
  const locale = collection('locale', 'Couleurs', ['Mode 1']);
  const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
  const a = variableDistante(socle, 'VariableID:a/2', 'Bleu', 'COLOR', [BLEU], 'k');
  const b = variableDistante(socle, 'VariableID:a/1', 'Bleu', 'COLOR', [CIEL], 'k');
  const { arbre } = exporter(lire([locale], [
    variable(locale, 'un', 'un', 'COLOR', [alias(a.id)]),
    variable(locale, 'deux', 'deux', 'COLOR', [alias(b.id)]),
    variable(locale, 'trois', 'trois', 'COLOR', [alias(b.id)]),
  ], { collectionsDistantes: [socle], variablesDistantes: [a, b] }));
  assert.deepEqual(couleur(arbre.socle.bleu.$value), [0, 1, 1]);
  assert.deepEqual(couleur(arbre.couleurs.un.$value), [0, 0, 1]);
  assert.equal(arbre.couleurs.deux.$value, '{socle.bleu}');
});

test('deux versions de même valeur : tous les liens visent le token, sans message', () => {
  const lecture = deuxMarques(BLEU, BLEU);
  const { arbre, points } = exporter(lecture);
  assert.equal(arbre.couleurs.nord.accent.$value, '{socle.bleu.accent}');
  assert.equal(arbre.couleurs.sud.accent.$value, '{socle.bleu.accent}');
  assert.deepEqual(points, []);
});

test('deux versions égales par des alias vers deux copies égales se réunissent aussi', () => {
  const locale = collection('locale', 'Couleurs', ['Mode 1']);
  const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
  const p1 = variableDistante(socle, 'VariableID:p/1', 'Base', 'COLOR', [BLEU], 'p');
  const p2 = variableDistante(socle, 'VariableID:p/2', 'Base', 'COLOR', [BLEU], 'p');
  const a1 = variableDistante(socle, 'VariableID:a/1', 'Accent', 'COLOR', [alias(p1.id)], 'a');
  const a2 = variableDistante(socle, 'VariableID:a/2', 'Accent', 'COLOR', [alias(p2.id)], 'a');
  const { arbre, points } = exporter(lire([locale], [
    variable(locale, 'un', 'un', 'COLOR', [alias(a1.id)]), variable(locale, 'deux', 'deux', 'COLOR', [alias(a2.id)]),
  ], { collectionsDistantes: [socle], variablesDistantes: [a1, a2, p1, p2] }));
  assert.equal(arbre.couleurs.un.$value, '{socle.accent}');
  assert.equal(arbre.couleurs.deux.$value, '{socle.accent}');
  assert.equal(arbre.socle.accent.$value, '{socle.base}');
  assert.deepEqual(points, []);
});

test('une variable renommée dans la library : un seul token porte son identifiant', () => {
  const lecture = deuxMarques(BLEU, CIEL, { nom: 'Bleu/Ancien accent' });
  const { arbre, sortie, bloquants } = exporter(lecture);
  assert.deepEqual(bloquants, []);
  assert.deepEqual(Object.keys(arbre.socle.bleu), ['accent']);
  assert.equal(sortie.content.split(`"${EXTENSION_ID_TOKENS}":"accent-key"`).length - 1, 1);
  assert.deepEqual(couleur(arbre.couleurs.sud.accent.$value), [0, 1, 1]);
});

test('une variable supprimée puis recréée sous le même nom, avec une autre key : même règle', () => {
  const lecture = deuxMarques(BLEU, CIEL, { cle: 'accent-recree-key' });
  const { arbre, choix, bloquants } = exporter(lecture);
  assert.deepEqual(bloquants, []);
  assert.deepEqual(couleur(arbre.couleurs.sud.accent.$value), [0, 1, 1]);
  assert.equal(publiable(lecture, choix).ok, true);
});

test('deux variables de la library aux noms différents et au même token restent un point bloquant', () => {
  const { bloquants } = exporter(deuxMarques(BLEU, CIEL, { cle: 'autre-key', nom: 'bleu/accent' }));
  assert.equal(bloquants.length > 0, true);
  assert.match(bloquants[0].titre, /^Deux variables donnent le même nom/);
});

/** exporter-tokens-calcul-036 : un relais décoché qui ne cite l'autre copie que dans un mode non lu en premier nomme quand même ses lecteurs. */
for (const modes of [['Clair', 'Sombre'], ['Sombre', 'Clair']]) {
  test(`un relais décoché qui cite l’autre copie dans un seul mode nomme son lecteur, modes de Theme ${modes.join(' puis ')}`, () => {
    const theme = collection('theme', 'Theme', modes, 'Clair');
    const relais = collection('relais', 'Relais', ['Clair', 'Sombre']);
    const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
    const a2 = variableDistante(socle, 'VariableID:accent/2', 'color/accent', 'COLOR', [BLEU], 'accent-key');
    const a1 = variableDistante(socle, 'VariableID:accent/1', 'color/accent', 'COLOR', [CIEL], 'accent-key');
    const intermediaire = variable(relais, 'intermediaire', 'color/intermediaire', 'COLOR', [BLEU, alias(a1.id)]);
    const parMode = (id: string) => modes.map(() => alias(id));
    const lecture = lire([theme, relais], [
      variable(theme, 'source', 'color/source', 'COLOR', parMode(intermediaire.id)),
      variable(theme, 'temoin', 'color/temoin', 'COLOR', parMode(a2.id)),
      intermediaire,
    ], { collectionsDistantes: [socle], variablesDistantes: [a2, a1] });
    const { points } = exporter(lecture, (etat) => cocherUneCollection(etat, 'relais', false));
    assert.equal(points.some(({ titre, elements }) => /autre version/.test(titre ?? '') && (elements ?? []).some((element: string) => element.startsWith('Theme / color/source'))), true, JSON.stringify(points));
  });
}

/** Une variable locale à un mode qui cite l'autre copie d'une variable à deux modes. */
function copieADeuxModes(sombreDeLAutre: VariableValue, modesDeLaLocale = ['Clair'], styles = false) {
  const locale = collection('locale', 'Couleurs', modesDeLaLocale);
  const socle = collectionDistante('socle', 'Socle', ['Clair', 'Sombre'], LIBRARY);
  const a = variableDistante(socle, 'VariableID:a/2', 'Fond', 'COLOR', [BLEU, NOIR], 'fond-key');
  const b = variableDistante(socle, 'VariableID:a/1', 'Fond', 'COLOR', [CIEL, sombreDeLAutre], 'fond-key');
  const t1 = variableDistante(socle, 'VariableID:t/2', 'Taille', 'FLOAT', [16, 20], 'taille-key', ['FONT_SIZE']);
  const t2 = variableDistante(socle, 'VariableID:t/1', 'Taille', 'FLOAT', [18, 24], 'taille-key', ['FONT_SIZE']);
  const partout = (id: string) => modesDeLaLocale.map(() => alias(id));
  return lire([locale], [
    variable(locale, 'nord', 'nord', 'COLOR', partout(a.id)), variable(locale, 'nord2', 'nord2', 'COLOR', partout(a.id)),
    variable(locale, 'sud', 'sud', 'COLOR', partout(b.id)),
    ...(styles ? [variable(locale, 'taille', 'taille', 'FLOAT', partout(t1.id)), variable(locale, 'taille2', 'taille2', 'FLOAT', partout(t1.id))] : []),
  ], { collectionsDistantes: [socle], variablesDistantes: styles ? [a, b, t1, t2] : [a, b] },
  styles ? [texteInvente({ boundVariables: { fontSize: alias(t2.id) } as TextStyle['boundVariables'] })] : []);
}

test('l’autre copie change entre Clair et Sombre, et la variable qui la cite n’a qu’un mode : point bloquant qui dit la vraie cause', () => {
  const lecture = copieADeuxModes(rgba(1, 0, 0, 1));
  const { choix, bloquants } = exporter(lecture);
  assert.equal(bloquants.length, 1);
  assert.match(bloquants[0].titre, /autre version/);
  assert.deepEqual(bloquants[0].elements, ['Couleurs / sud : en Clair, cite Socle / Fond']);
  assert.equal(publiable(lecture, choix).ok, false);
});

test('l’autre copie change entre Clair et Sombre, et la variable qui la cite a les deux modes : chaque mode reçoit sa valeur', () => {
  const lecture = copieADeuxModes(rgba(1, 0, 0, 1), ['Clair', 'Sombre']);
  const { arbre, choix, bloquants } = exporter(lecture);
  assert.deepEqual(bloquants, []);
  const modes = arbre.couleurs.sud.$extensions['com.ucm.modes'];
  assert.deepEqual([couleur(modes.clair), couleur(modes.sombre)], [[0, 1, 1], [1, 0, 0]]);
  assert.equal(publiable(lecture, choix).ok, true);
});

test('un style lié à l’autre copie garde sa valeur, et bloque quand elle change entre les modes', () => {
  const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
  const locale = collection('locale', 'Tailles', ['Mode 1']);
  const t1 = variableDistante(socle, 'VariableID:t/2', 'Taille', 'FLOAT', [16], 'taille-key', ['FONT_SIZE']);
  const t2 = variableDistante(socle, 'VariableID:t/1', 'Taille', 'FLOAT', [18], 'taille-key', ['FONT_SIZE']);
  const lecture = lire([locale], [variable(locale, 'un', 'un', 'FLOAT', [alias(t1.id)]), variable(locale, 'deux', 'deux', 'FLOAT', [alias(t1.id)])],
    { collectionsDistantes: [socle], variablesDistantes: [t1, t2] },
    [texteInvente({ boundVariables: { fontSize: alias(t2.id) } as TextStyle['boundVariables'] })]);
  const { sortie, choix, points, bloquants } = exporter(lecture);
  assert.deepEqual(bloquants, []);
  assert.match(sortie.content, /"fontSize":\{"value":18/);
  assert.ok(points.some(({ elements }) => elements?.includes('Style « Écrans/Corps » (18 au lieu de 16)')));
  assert.equal(publiable(lecture, choix).ok, true);

  const { bloquants: refuses } = exporter(copieADeuxModes(rgba(1, 0, 0, 1), ['Clair', 'Sombre'], true));
  assert.ok(refuses.some(({ titre }) => titre.startsWith('Style « Écrans/Corps »')));
});

test('deux versions de la collection aux modes différents gardent leur point bloquant, même quand la seconde ne porte que l’autre copie', () => {
  const locale = collection('locale', 'Couleurs', ['Clair']);
  const v1 = collectionDistante('v1', 'Socle', ['Clair', 'Sombre'], LIBRARY);
  const v2 = collectionDistante('v2', 'Socle', ['Clair'], LIBRARY);
  const a = variableDistante(v2, 'VariableID:a/2', 'Fond', 'COLOR', [BLEU], 'fond-key');
  const b = variableDistante(v1, 'VariableID:a/1', 'Fond', 'COLOR', [CIEL, NOIR], 'fond-key');
  const lecture = lire([locale], [variable(locale, 'nord', 'nord', 'COLOR', [alias(a.id)]), variable(locale, 'sud', 'sud', 'COLOR', [alias(b.id)])],
    { collectionsDistantes: [v2, v1], variablesDistantes: [a, b] });
  assert.deepEqual(conflitsDePublication(lecture, choisir(lecture)).map(({ genre }) => genre), ['versions-de-library']);
  assert.equal(exporter(lecture).bloquants.length > 0, true);
});

test('une extension locale qui surcharge l’autre copie ne perd pas sa valeur en silence', () => {
  const locale = collection('locale', 'Couleurs', ['Clair']);
  const socle = collectionDistante('socle', 'Socle', ['Clair'], LIBRARY);
  const a = variableDistante(socle, 'VariableID:a/2', 'Fond', 'COLOR', [BLEU], 'fond-key');
  const b = variableDistante(socle, 'VariableID:a/1', 'Fond', 'COLOR', [BLEU], 'fond-key');
  const marque = extension('marque', 'Marque', socle, socle, { [b.id]: { 0: CIEL } });
  const lecture = lire([locale, marque], [variable(locale, 'nord', 'nord', 'COLOR', [alias(a.id)]), variable(locale, 'sud', 'sud', 'COLOR', [alias(b.id)])],
    { collectionsDistantes: [socle], variablesDistantes: [a, b] });
  assert.equal(exporter(lecture).bloquants.length > 0, true);
});

test('library décochée : les deux liens s’écrivent par leur valeur, sans message', () => {
  const lecture = deuxMarques();
  const { arbre, points } = exporter(lecture, (etat) => cocherUneLibrary(etat, LIBRARY, false));
  assert.deepEqual([couleur(arbre.couleurs.nord.accent.$value), couleur(arbre.couleurs.sud.accent.$value)], [[0, 0, 1], [0, 1, 1]]);
  assert.deepEqual(points, []);
});

test('un choix qui écarte tous les liens vers la copie publiée garde la valeur de l’autre et reste publiable', () => {
  const nord = collection('nord', 'Nord', ['Mode 1']);
  const sud = collection('sud', 'Sud', ['Mode 1']);
  const socle = collectionDistante('socle', 'Socle', ['Mode 1'], LIBRARY);
  const a = variableDistante(socle, 'VariableID:a/2', 'Fond', 'COLOR', [BLEU], 'k');
  const b = variableDistante(socle, 'VariableID:a/1', 'Fond', 'COLOR', [CIEL], 'k');
  const lecture = lire([nord, sud], [variable(nord, 'n', 'fond', 'COLOR', [alias(a.id)]), variable(sud, 's', 'fond', 'COLOR', [alias(b.id)])],
    { collectionsDistantes: [socle], variablesDistantes: [a, b] });
  const { arbre, choix, bloquants } = exporter(lecture, (etat) => cocherUneCollection(etat, 'nord', false));
  assert.deepEqual(bloquants, []);
  assert.equal(arbre.socle, undefined);
  assert.deepEqual(couleur(arbre.sud.fond.$value), [0, 1, 1]);
  assert.equal(publiable(lecture, choix).ok, true);
});

test('une lecture sans copie double est rendue telle quelle', () => {
  const locale = collection('locale', 'Couleurs', ['Mode 1']);
  const lecture = lectureDuFichier(avecDesCles({ collections: [locale], variables: [variable(locale, 'un', 'un', 'COLOR', [BLEU])], textStyles: [] }));
  assert.equal(reunirLesCopies(lecture), lecture);
});

/** Un tirage reproductible entre 0 et 1. */
function tirage(graine: number): () => number {
  let etat = graine;
  return () => {
    etat = (etat * 1664525 + 1013904223) % 4294967296;
    return etat / 4294967296;
  };
}

test('200 fichiers tirés au hasard : chaque variable publiée donne la couleur de Figma dans chaque mode, ou l’export est bloqué', () => {
  let publies = 0;
  let bloques = 0;
  let avecCopies = 0;
  for (let graine = 1; graine <= 200; graine++) {
    const hasard = tirage(graine);
    const entier = (borne: number) => Math.floor(hasard() * borne);
    const teinte = () => rgba(entier(3) / 2, entier(3) / 2, 0, 1);
    const modes = ['Clair', 'Sombre'];
    const versions = [0, 1].map((rang) => collectionDistante(`v${rang}`, 'Socle', modes.slice(0, graine % 3 === 0 ? 1 : 2), LIBRARY));
    const distantes: Variable[] = [];
    for (let rang = 0; rang < 10; rang++) {
      const version = versions[entier(2)];
      // Quatre identités pour dix variables : des copies de même key, et des variables recréées sous le même nom.
      const nom = `Ton ${entier(4)}`;
      const valeurs = version.modes.map(() => (distantes.length > 2 && hasard() < 0.4 ? alias(distantes[entier(distantes.length)].id) : teinte()));
      distantes.push(variableDistante(version, `VariableID:d/${rang}`, nom, 'COLOR', valeurs, `${nom}-${entier(4) === 0 ? 'recree' : 'key'}`));
    }
    const locales = ['Couleurs', 'Theme'].map((nom, rang) => collection(`l${rang}`, nom, modes.slice(0, 1 + entier(2))));
    const variables: Variable[] = [];
    for (let rang = 0; rang < 12; rang++) {
      const locale = locales[rang % 2];
      const valeurs = locale.modes.map(() => alias(rang % 2 === 1 && hasard() < 0.4 ? variables[rang - 1].id : distantes[entier(distantes.length)].id));
      variables.push(variable(locale, `x${rang}`, `x${rang}`, 'COLOR', valeurs));
    }
    const citees = new Set<string>();
    const suivre = (v: Variable): void => {
      for (const valeur of Object.values(v.valuesByMode) as any[]) {
        if (valeur.type !== 'VARIABLE_ALIAS' || citees.has(valeur.id)) continue;
        citees.add(valeur.id);
        suivre([...variables, ...distantes].find(({ id }) => id === valeur.id)!);
      }
    };
    variables.forEach(suivre);
    const atteintes = distantes.filter(({ id }) => citees.has(id));
    const toutes = new Map([...variables, ...distantes].map((v) => [v.id, v]));
    const collections = new Map([...locales, ...versions].map((c) => [c.id, c]));
    const deFigma = (v: Variable, mode: string): number[] => {
      const proprietaire = collections.get(v.variableCollectionId)!;
      const choisi = proprietaire.modes.find(({ name }) => name === mode) ?? proprietaire.modes[0];
      const valeur = v.valuesByMode[choisi.modeId] as any;
      return valeur.type === 'VARIABLE_ALIAS' ? deFigma(toutes.get(valeur.id)!, mode) : [valeur.r, valeur.g, valeur.b];
    };
    const lecture = lire(locales, variables, { collectionsDistantes: versions, variablesDistantes: atteintes });
    if (lecture.autresCopies) avecCopies += 1;
    const { arbre, choix, bloquants } = exporter(lecture);
    if (bloquants.length > 0) { bloques += 1; continue; }
    publies += 1;
    assert.equal(publiable(lecture, choix).ok, true, `graine ${graine}`);
    const duFichier = (chemin: string, mode: string): number[] => {
      const feuille = chemin.split('.').reduce((noeud, segment) => noeud[segment], arbre);
      const valeur = feuille.$extensions?.['com.ucm.modes']?.[mode.toLowerCase()] ?? feuille.$value;
      return typeof valeur === 'string' ? duFichier(valeur.slice(1, -1), mode) : valeur.components;
    };
    for (const v of variables) for (const mode of modes) {
      assert.deepEqual(duFichier(`${collections.get(v.variableCollectionId)!.name.toLowerCase()}.${v.name}`, mode), deFigma(v, mode), `graine ${graine}, ${v.name}, ${mode}`);
    }
  }
  assert.ok(avecCopies > 150, `${avecCopies} fichiers avec copies`);
  assert.ok(publies > 50 && bloques > 20, `${publies} publiés, ${bloques} bloqués`);
});
