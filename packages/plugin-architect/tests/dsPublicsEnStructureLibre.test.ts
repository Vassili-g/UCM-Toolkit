/**
 * P58 2.4 : le mode Tokens en structure libre sur deux design systems publics (Primer, Spectrum), montés en fixtures sous leur licence
 * (`tests/fixtures/ds-publics/`, reconstruites par `scripts/ds-publics/convertir.mjs`). Une library publique bien tenue sert de témoin :
 * chaque constat rendu est un vrai défaut de cette library ou un faux positif du moteur. Les constats figés ici sont jugés un à un ;
 * un genre marqué « faux positif, à corriger » attend une décision du moteur et n'est pas une valeur à garder.
 *
 * Le second test renomme chaque segment de chemin, chaque collection et chaque mode par un identifiant sans sens, en gardant la structure,
 * les valeurs et les alias : les constats ne bougent pas, donc aucune règle ne lit un mot d'un nom.
 *
 * Scopes : Primer publie les siens. Spectrum n'en publie pas ; le convertisseur pose `ALL_FILLS` et `STROKE_COLOR` aux couleurs,
 * `OPACITY` aux opacités et un scope de dimension selon le motif du nom (`SCOPES_SPECTRUM`). Aucun contrôle de ce chemin ne lit un scope.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { catalogueDepuisTokens, pairesDeGroupesAProposer, type CatalogueDeReference, type RegleDAlias } from '@ucm-kit/core/controles';

import { traiterAvec } from '../src/sandbox/structure';
import { accesDeStructure } from './outils/accesDeStructure';

const DOSSIER = path.join(__dirname, 'fixtures', 'ds-publics');
const OBJET = (valeur: unknown): valeur is Record<string, any> => valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);

interface Systeme {
  readonly cle: string;
  /** Les règles d'alias que le designer coche : la couche sémantique vers ses primitives. */
  readonly regles: readonly RegleDAlias[];
}

const SYSTEMES: readonly Systeme[] = [
  {
    cle: 'primer',
    // Le thème clair vise la collection des primitives claires, le thème sombre celle des primitives sombres : deux règles de même source.
    regles: [{ source: 'mode', cible: 'base/color/light', type: 'COLOR' }, { source: 'mode', cible: 'base/color/dark', type: 'COLOR' }],
  },
  {
    cle: 'spectrum',
    regles: [{ source: 'color-aliases', cible: 'color-palette', type: 'COLOR' }, { source: 'semantic-color-palette', cible: 'color-palette', type: 'COLOR' }],
  },
];

const lireLaFixture = (cle: string): any => JSON.parse(fs.readFileSync(path.join(DOSSIER, cle, 'tokens.json'), 'utf8'));

function catalogueDe(tokens: unknown): { catalogue: CatalogueDeReference; bilan: ReturnType<typeof catalogueDepuisTokens>['bilan'] } {
  const { catalogue, bilan } = catalogueDepuisTokens(tokens, 'libre');
  return { catalogue: { ...catalogue, architecture: 'libre' }, bilan };
}

/** Un `lire-structure` complet : le catalogue, les règles données, aucune paire, les espaces contrôlés quand des règles sont données. */
async function lireLaStructure(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]) {
  const messages: any[] = [];
  const acces = accesDeStructure({
    horsUcm: () => true,
    catalogueLibre: async () => catalogue,
    styles: async () => [],
    reglesDAlias: () => [...regles],
    choixDePaires: () => [],
    choixDesJeux: () => ({ champs: [], espaces: regles.length > 0, exceptions: [] }),
  });
  await traiterAvec(acces)({ type: 'lire-structure', demande: 1 } as any, { figma: {} as PluginAPI, envoyer: (m: unknown) => messages.push(m), surveillerLeDocument: () => {} } as any);
  const message = messages.filter((m) => m.type === 'structure').at(-1);
  assert.equal(message.echec ?? null, null);
  const constats: any[] = [...message.constats, ...(message.ignores?.gardes ?? [])];
  const parGenre: Record<string, number> = {};
  for (const c of constats) parGenre[`${c.code}:${c.faits?.genre ?? '-'}`] = (parGenre[`${c.code}:${c.faits?.genre ?? '-'}`] ?? 0) + 1;
  return { constats, parGenre, avecCandidats: constats.filter((c) => (c.faits?.candidats ?? 0) > 0).length };
}

/** Ce qu'un constat dit sans citer un nom : son genre et ses nombres. */
const empreinte = (constat: any): string => JSON.stringify([constat.code, ...Object.entries(constat.faits).filter(([, v]) => typeof v === 'number' || ['genre', 'sorte', 'nombreDeCibles'].includes(String(v))).map(([k, v]) => [k, v])]);

/** Même fichier de tokens, chaque nom de collection, de dossier, de variable et de mode remplacé par un identifiant sans sens ; les règles suivent. */
function renommer(tokens: any, regles: readonly RegleDAlias[]): { tokens: any; regles: RegleDAlias[] } {
  const table = new Map<string, string>();
  const nouveau = (nom: string): string => {
    if (!table.has(nom)) table.set(nom, `z${table.size.toString(36)}`);
    return table.get(nom)!;
  };
  const reference = (valeur: any): any => {
    if (typeof valeur !== 'string' || !/^\{.+\}$/.test(valeur)) return valeur;
    const [collection, ...segments] = valeur.slice(1, -1).split('.');
    return `{${[nouveau(collection), ...segments.map(nouveau)].join('.')}}`;
  };
  const extensions = (ext: any): any => {
    const sortie: any = { ...ext };
    if (OBJET(ext['com.ucm.modes'])) sortie['com.ucm.modes'] = Object.fromEntries(Object.entries(ext['com.ucm.modes']).map(([mode, v]) => [nouveau(mode), reference(v)]));
    if (OBJET(ext['com.ucm.aliasOpacity'])) {
      sortie['com.ucm.aliasOpacity'] = Object.fromEntries(Object.entries(ext['com.ucm.aliasOpacity']).map(([mode, v]: [string, any]) => [nouveau(mode), { ...v, reference: reference(v.reference) }]));
    }
    return sortie;
  };
  const visiter = (noeud: any): any => Object.fromEntries(Object.entries(noeud).map(([cle, valeur]: [string, any]) => {
    if ('$value' in valeur) return [nouveau(cle), { ...valeur, $value: reference(valeur.$value), $extensions: extensions(valeur.$extensions) }];
    return [nouveau(cle), visiter(valeur)];
  }));
  // Les modes s'enregistrent d'abord, dans l'ordre de l'axe, pour que `com.ucm.axes` et `com.ucm.modes` s'accordent.
  const axes = Object.fromEntries(Object.entries<any>(tokens.$extensions['com.ucm.axes']).map(([collection, { modes }]) => [nouveau(collection), { modes: modes.map(nouveau) }]));
  const racines = Object.fromEntries(Object.entries(tokens).filter(([cle]) => !cle.startsWith('$')).map(([cle, valeur]) => [nouveau(cle), visiter(valeur)]));
  return {
    tokens: { $extensions: { 'com.ucm.axes': axes }, ...racines },
    regles: regles.map((regle) => ({ ...regle, source: nouveau(regle.source), cible: nouveau(regle.cible) })),
  };
}

/** Ce que le rejeu rend, jugé constat par constat dans le test de chaque système. */
const ATTENDUS: Record<string, {
  variables: number; collections: number; sans: Record<string, number>; avec: Record<string, number>; candidatsAvec: number;
}> = {
  primer: {
    collections: 6, variables: 1711,
    sans: { 'C63:couleur-transparente': 37 },
    avec: { 'C63:alias-attendu': 59, 'C63:couleur-transparente': 37 },
    candidatsAvec: 1,
  },
  spectrum: {
    collections: 5, variables: 1266,
    sans: { 'C63:couleur-transparente': 6 },
    avec: { 'C63:alias-attendu': 14, 'C63:couleur-transparente': 6 },
    candidatsAvec: 9,
  },
};

for (const { cle, regles } of SYSTEMES) {
  test(`${cle} : la fixture se convertit sans alias cassé et ses constats sont ceux jugés`, async () => {
    const attendu = ATTENDUS[cle]!;
    const { catalogue, bilan } = catalogueDe(lireLaFixture(cle));
    assert.equal(bilan.collections, attendu.collections);
    assert.equal(bilan.variables, attendu.variables);
    assert.equal(bilan.aliasNonResolus, 0);
    assert.equal(bilan.valeursSautees, 0);
    assert.ok(fs.statSync(path.join(DOSSIER, cle, 'tokens.json')).size <= 500 * 1024);
    for (const fichier of ['LICENSE.txt', 'SOURCE.json']) assert.ok(fs.existsSync(path.join(DOSSIER, cle, fichier)));

    // Sans déclaration du designer : seules les couleurs entièrement transparentes se jugent.
    // C63:couleur-transparente est une question « à vérifier » sur un choix voulu (`transparent`, bordure absente) : faux positif probable
    // sur une library sans défaut, que le geste « Garder tel quel » ferme. Le moteur ne distingue pas une transparence voulue d'un oubli
    // (kit `controles/jeuxDeStyles.ts`, `controlerLesCouleursTransparentes`, test `a === 0` dans chaque mode).
    const sans = await lireLaStructure(catalogue, []);
    assert.deepEqual(sans.parGenre, attendu.sans);

    // Avec la règle d'alias de la couche sémantique vers ses primitives : les valeurs saisies de cette couche.
    // C63:alias-attendu : vrai défaut au regard de la règle posée (une valeur saisie dans la couche sémantique) ; les ombres à alpha ne
    // s'aliasent pas en Figma, donc une part vient d'une limite des variables, sans primitive équivalente (candidats 0). Les cartes
    // avec candidats (`aliasEntreCollections.ts`, `constatDeLaRegle`) ne portent que des valeurs égales à celle d'une primitive.
    const avec = await lireLaStructure(catalogue, regles);
    assert.deepEqual(avec.parGenre, attendu.avec);
    assert.equal(avec.avecCandidats, attendu.candidatsAvec);
  });

  test(`${cle} : renommer chaque nom en gardant la structure ne change aucun constat`, async () => {
    const original = catalogueDe(lireLaFixture(cle)).catalogue;
    const { tokens, regles: reglesRenommees } = renommer(lireLaFixture(cle), regles);
    const renomme = catalogueDe(tokens).catalogue;
    assert.equal(renomme.variables.length, original.variables.length);
    for (const [declarees, renommees] of [[[], []], [regles, reglesRenommees]] as const) {
      const avant = await lireLaStructure(original, declarees);
      const apres = await lireLaStructure(renomme, renommees);
      assert.deepEqual(apres.parGenre, avant.parGenre);
      assert.deepEqual(apres.constats.map(empreinte).sort(), avant.constats.map(empreinte).sort());
    }
  });
}

test('primer : la paire de groupes proposée relie deux groupes sans lien clair/sombre (faux positif, à corriger)', () => {
  // `pairesDeGroupesAProposer` juge la ressemblance des chemins (29 noms communs sur 34), pas le sens : le designer n'a aucune raison de la poser.
  const { catalogue } = catalogueDe(lireLaFixture('primer'));
  assert.deepEqual(pairesDeGroupesAProposer(catalogue).map(({ collection, a, b, communs, union }) => ({ collection, a, b, communs, union })), [
    { collection: 'mode', a: 'bgColor', b: 'borderColor', communs: 29, union: 34 },
  ]);
});

test('spectrum : aucune paire de groupes proposée sur des noms à plat', () => {
  assert.deepEqual(pairesDeGroupesAProposer(catalogueDe(lireLaFixture('spectrum')).catalogue), []);
});
