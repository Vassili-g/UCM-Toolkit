/**
 * Un export filtré ne perd aucune valeur et n'en change aucune (P23, 1.7). Chaque feuille gardée rend, dans chaque contexte
 * où chaque axe prend le mode du même nom, la même valeur finale et le même `$type` que l'export complet du même fichier
 * avec la library cochée, lus par les lecteurs du kit ; le fichier n'a aucune référence absente et `ucm tokens css` l'accepte.
 * Un écart n'est permis que dans un export qui porte le constat bloquant des modes perdus, et chaque variable qui s'écarte y
 * est nommée ; chaque variable nommée s'écarte réellement. Les combinaisons d'exclusions viennent d'un générateur à graine
 * fixe : le test rejoue les mêmes à chaque lancement.
 *
 * Une library cochée publie ses variables atteintes (1.8) : l'export complet de référence la traite comme une collection
 * locale, et l'export filtré la publie cochée, ou la résout en valeurs décochée. Chaque tirage coche ou non chaque library ;
 * une library décochée ne publie aucune de ses variables.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cocherUnDossier, cocherUnMode, cocherUneCollection, cocherUneExtension, cocherUneLibrary, rapprocherLeChoix,
} from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { TokensExportError, construireLesTokens } from '../src/tokens/exportTokens';
import type { LectureDesVariables, TokensExport } from '../src/tokens/exportTokens';
import { fichierDeVariables } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { mulberry32 as generateur } from '../../kit/tests/stress/commun/prng';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { refusDeLaCli } from './aides/acceptationDesTokens';
import { cheminDeReference, collecterReferences } from '@ucm-kit/core/lecteurs';
import { ecartsAvecLaReference, feuillesParCle, referencesAbsentesDuFichier, tableDeReference } from './aides/equivalenceDeLExport';
import type { Ecart, TableDeReference } from './aides/equivalenceDeLExport';

type Arbre = Record<string, any>;

type Banc = {
  lecture: LectureDesVariables;
  releve: ReleveDesCollections;
  depart: EtatDuChoix;
  reference: TableDeReference;
  /** Le nom que le constat donne à la variable de cette clé : « Collection / variable ». */
  nomParCle: Map<string, string>;
};

/** Le fichier, sa lecture avec sa library, et l'export complet de référence où la library est une collection locale. */
function banc(fichier: FichierDeVariables, distant: Partial<LectureDesVariables> = {}): Banc {
  avecDesCles(fichier);
  const lecture = lectureDuFichier(fichier, distant);
  const collectionsDistantes = distant.collectionsDistantes ?? [];
  const variablesDistantes = distant.variablesDistantes ?? [];
  const locale: LectureDesVariables = {
    ...lecture, collections: [...fichier.collections, ...collectionsDistantes], variables: [...fichier.variables, ...variablesDistantes],
    collectionsDistantes: [], variablesDistantes: [],
  };
  const releve = releverLesCollections(lecture);
  const noms = new Map(fichier.collections.map((collection) => [collection.id, collection.name]));
  return {
    lecture, releve, depart: rapprocherLeChoix(releve, null),
    reference: tableDeReference(JSON.parse(construireLesTokens(locale).content)),
    nomParCle: new Map(fichier.variables.map((variable) => [`cle-${variable.id}`, `${noms.get(variable.variableCollectionId)} / ${variable.name}`])),
  };
}

type Verdict = { sortie: TokensExport; arbre: Arbre; ecarts: Ecart[]; gains: string[]; bloque: boolean };

/** Exporte avec ce choix et le juge contre la référence. Rend `null` quand le choix exclut tout. */
function juger(b: Banc, etat: EtatDuChoix, nom: string): Verdict | null {
  let sortie: TokensExport;
  try {
    sortie = construireLesTokens(b.lecture, etat);
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return null;
    throw erreur;
  }
  const arbre: Arbre = JSON.parse(sortie.content);
  const { ecarts, gains } = ecartsAvecLaReference(arbre, b.reference);

  assert.deepEqual(ecarts.filter(({ genre }) => genre === 'type'), [], `${nom} : un $type change`);
  assert.deepEqual(referencesAbsentesDuFichier(arbre), [], `${nom} : références absentes`);

  const points = sortie.warnings.map((phrase) => sortie.parties.get(phrase)).filter((point) => point?.severite === 'danger');
  const nommees = new Set(points.flatMap((point) => point?.elements ?? []));
  const parNom = new Map<string, Ecart[]>();
  for (const ecart of ecarts) {
    const variable = b.nomParCle.get(ecart.cle) ?? ecart.cle;
    parNom.set(variable, [...(parNom.get(variable) ?? []), ecart]);
  }
  // Aucune perte sans constat : chaque variable qui s'écarte est nommée par le constat bloquant, ou cite, par ses références,
  // une variable nommée : la cause est celle-là, et le constat la dit.
  const feuilles = feuillesParCle(arbre);
  const cleParChemin = new Map([...feuilles].map(([cle, { chemin }]) => [chemin, cle]));
  const nommeesParCle = new Set([...feuilles.keys()].filter((cle) => nommees.has(b.nomParCle.get(cle) ?? '')));
  const expliquee = (cle: string): boolean => {
    const vus = new Set<string>();
    const pile = [cle];
    while (pile.length > 0) {
      const courante = pile.pop() as string;
      if (nommeesParCle.has(courante)) return true;
      if (vus.has(courante)) continue;
      vus.add(courante);
      for (const reference of collecterReferences(feuilles.get(courante)?.feuille)) {
        const cible = cleParChemin.get(cheminDeReference(reference) ?? '');
        if (cible !== undefined) pile.push(cible);
      }
    }
    return false;
  };
  for (const [variable, liste] of parNom) {
    assert.ok(expliquee(liste[0].cle), `${nom} : « ${variable} » perd une valeur sans constat (${JSON.stringify(liste[0])})`);
  }
  // Aucun constat par précaution : chaque variable nommée s'écarte réellement de l'export complet.
  for (const variable of nommees) assert.ok(parNom.has(variable), `${nom} : « ${variable} » est nommée sans rien perdre`);
  return { sortie, arbre, ecarts, gains, bloque: points.length > 0 };
}

/** Les combinaisons que le critère énumère : chaque collection seule, chaque mode, chaque dossier, chaque rangée d'extension, la library cochée puis décochée. */
function enumerees(b: Banc): { nom: string; etat: EtatDuChoix }[] {
  const { depart: etat, releve } = b;
  const liste = [{ nom: 'tout coché', etat }];
  for (const collection of releve.collections) {
    liste.push({ nom: `collection ${collection.nom}`, etat: cocherUneCollection(etat, collection.id, false) });
    for (const mode of collection.modes.filter(({ modeId }) => modeId !== collection.modeParDefaut)) {
      liste.push({ nom: `mode ${collection.nom} ${mode.name}`, etat: cocherUnMode(etat, collection.id, mode.name, false, releve) });
    }
    for (const dossier of collection.dossiers) {
      liste.push({ nom: `dossier ${collection.nom} ${dossier.segment}`, etat: cocherUnDossier(etat, collection.id, dossier.segment, false) });
    }
    const rangees = (liste2: typeof collection.extensions): string[] => liste2.flatMap((rangee) => [rangee.nom, ...rangees(rangee.descendantes)]);
    for (const rangee of rangees(collection.extensions)) {
      liste.push({ nom: `rangée ${collection.nom} ${rangee}`, etat: cocherUneExtension(etat, collection.id, rangee, false, releve) });
    }
  }
  let cochee = etat;
  for (const { key } of etat.libraries) cochee = cocherUneLibrary(cochee, key, true);
  liste.push({ nom: 'library cochée', etat: cochee });
  let decochee = cochee;
  for (const { key } of etat.libraries) decochee = cocherUneLibrary(decochee, key, false);
  liste.push({ nom: 'library cochée puis décochée', etat: decochee });
  return liste;
}

/**
 * Une combinaison tirée au sort : chaque famille d'exclusion, des collections aux libraries, ensemble. Une combinaison sur
 * deux est légère : sans elle, presque tous les tirages perdraient un mode et le test n'éprouverait pas les exports sans constat.
 */
function tiree(b: Banc, hasard: () => number): EtatDuChoix {
  const { releve } = b;
  const poids = hasard() < 0.5 ? 0.15 : 1;
  let etat = b.depart;
  for (const collection of releve.collections) {
    if (hasard() < 0.15 * poids) etat = cocherUneCollection(etat, collection.id, false);
    for (const mode of collection.modes.filter(({ modeId }) => modeId !== collection.modeParDefaut)) {
      if (hasard() < 0.3 * poids) etat = cocherUnMode(etat, collection.id, mode.name, false, releve);
    }
    for (const dossier of collection.dossiers) {
      if (hasard() < 0.12 * poids) etat = cocherUnDossier(etat, collection.id, dossier.segment, false);
    }
    const rangees = (liste: typeof collection.extensions): string[] => liste.flatMap((rangee) => [rangee.nom, ...rangees(rangee.descendantes)]);
    for (const rangee of rangees(collection.extensions)) {
      if (hasard() < 0.2 * poids) etat = cocherUneExtension(etat, collection.id, rangee, false, releve);
    }
  }
  for (const { key } of etat.libraries) etat = cocherUneLibrary(etat, key, hasard() < 0.5);
  return etat;
}

const petit = () => { const f = fichierDeTaille({ parCollection: 60 }); return banc(f.fichier, f); };

test('200 combinaisons tirées au sort : aucune perte sans constat, aucun constat sans perte', (t) => {
  const b = petit();
  const hasard = generateur(20261209);
  const debut = performance.now();
  let jugees = 0;
  let bloquees = 0;
  let ecarts = 0;
  let tentatives = 0;
  let avecLibrary = 0;
  while (jugees < 200 && tentatives < 400) {
    tentatives++;
    const etat = tiree(b, hasard);
    const verdict = juger(b, etat, `combinaison ${tentatives}`);
    if (!verdict) continue;
    jugees++;
    if (verdict.bloque) bloquees++;
    ecarts += verdict.ecarts.length;
    const publiees = new Set([...feuillesParCle(verdict.arbre).keys()].filter((cle) => cle.startsWith('library-')));
    const cochees = etat.libraries.filter(({ exportee }) => exportee).map(({ key }) => key);
    if (publiees.size > 0) avecLibrary++;
    // Une variable de library ne sort que si sa library est cochée.
    if (!cochees.includes('socle-partage-key')) assert.equal([...publiees].some((cle) => cle.startsWith('library-chaine-')), false, `combinaison ${tentatives}`);
    if (!cochees.includes('design-system-v3-key')) assert.equal([...publiees].some((cle) => cle.startsWith('library-system-')), false, `combinaison ${tentatives}`);
  }
  t.diagnostic(`${jugees} combinaisons jugées, ${bloquees} bloquées, ${avecLibrary} avec une library publiée, ${ecarts} écarts nommés, ${(performance.now() - debut).toFixed(0)} ms`);
  assert.equal(jugees, 200);
  // Le tirage coche les libraries : sans cas où elles publient, le test ne les éprouverait pas.
  assert.ok(avecLibrary >= 40, `${avecLibrary} combinaisons publient une library`);
  // Le tirage rend les deux cas : sans lui, le test passerait sans rien éprouver.
  assert.ok(bloquees >= 20 && jugees - bloquees >= 20, `${bloquees} bloquées sur ${jugees}`);
});

test('les combinaisons du critère sur la petite fixture : chaque collection, chaque mode, chaque dossier, la library cochée puis décochée', () => {
  const b = petit();
  const liste = enumerees(b);
  assert.ok(liste.length > 40, `${liste.length} combinaisons`);
  for (const { nom, etat } of liste) assert.ok(juger(b, etat, nom), nom);
});

test('une combinaison de chaque famille sur la fixture de 3 000 variables', (t) => {
  const f = fichierDeTaille();
  const b = banc(f.fichier, f);
  const debut = performance.now();
  // Chaque contexte relit les 3 000 feuilles : une combinaison par famille d'exclusion suffit, la petite fixture porte le reste.
  const retenues = new Set(['tout coché', 'collection theme', 'mode theme sombre', 'dossier primitives surface', 'rangée theme theme doux', 'library cochée', 'library cochée puis décochée']);
  const liste = enumerees(b).filter(({ nom }) => retenues.has(nom));
  assert.equal(liste.length, retenues.size);
  let bloquees = 0;
  for (const { nom, etat } of liste) {
    const verdict = juger(b, etat, nom);
    assert.ok(verdict, nom);
    if (verdict.bloque) bloquees++;
  }
  t.diagnostic(`${liste.length} combinaisons, ${bloquees} bloquées, ${(performance.now() - debut).toFixed(0)} ms`);
});

test('les combinaisons du critère sur fichierDeVariables()', () => {
  const b = banc(fichierDeVariables());
  for (const { nom, etat } of enumerees(b)) assert.ok(juger(b, etat, nom), nom);
});

test('`ucm tokens css` accepte les fichiers filtrés que le constat des modes perdus ne bloque pas', async () => {
  const b = petit();
  const hasard = generateur(7);
  const reference = await refusDeLaCli(JSON.parse(JSON.stringify(b.reference.document)));
  let acceptees = 0;
  for (let tour = 0; tour < 60 && acceptees < 12; tour++) {
    const verdict = juger(b, tiree(b, hasard), `acceptation ${tour}`);
    if (!verdict || verdict.bloque) continue;
    acceptees++;
    const refus = await refusDeLaCli(verdict.arbre);
    // Les refus de la référence (noms CSS en collision, par exemple) sont ceux du fichier, pas du filtre.
    assert.deepEqual(refus.filter((motif) => !reference.includes(motif)), [], `acceptation ${tour}`);
  }
  assert.ok(acceptees >= 12, `${acceptees} fichiers acceptés`);
});
