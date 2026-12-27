/** P58, 9.1 à 9.5 : les constats d'alias d'un fichier en structure libre, sur des collections et des noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANDIDATES_LISTEES_AU_PLUS, controlerLesAliasAttendus, controlerLesModesCroises, controlerLesPairesDeGroupes, lireLesContrastes, poserLesEffetsDAlias, rangerLesAlias,
  type CatalogueDeReference, type ChoixDePaire, type Constat, type RegleDAlias, type ValeurDeMode, type VariableDuCatalogue,
} from '../src/controles/index.js';

const BLANC = { r: 1, g: 1, b: 1, a: 1 };
const NOIR = { r: 0, g: 0, b: 0, a: 1 };

const collection = (nom: string, modes: string[] = ['m'], plus: { lectureEnPartie?: true } = {}) =>
  ({ cle: nom, nom, role: null, etat: 'lue' as const, modes: modes.map((mode) => ({ id: `${nom}:${mode}`, nom: mode })), ...plus });
/** `valeurs` se donne par nom de mode ; la clé d'une variable est `<collection>/<nom>`. */
const variable = (source: string, nom: string, valeurs: Record<string, ValeurDeMode>, type: VariableDuCatalogue['type'] = 'FLOAT', plus: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle: `${source}/${nom}`, nom, collection: source, type, etat: 'presente', valeurs: Object.fromEntries(Object.entries(valeurs).map(([mode, entree]) => [`${source}:${mode}`, entree])), ...plus });
const catalogue = (collections: ReturnType<typeof collection>[], variables: VariableDuCatalogue[]): CatalogueDeReference =>
  ({ version: 1, architecture: 'libre', library: null, collections, variables });
const valeur = (v: unknown): ValeurDeMode => ({ valeur: v as never });
const alias = (cle: string): ValeurDeMode => ({ alias: cle });

// ---------- 9.1a ----------

for (const scopes of [['ALL_SCOPES'], [], undefined]) test(`un nombre aux scopes ${JSON.stringify(scopes)} visant une cible sans scope arrive décoché sans voisine en règle`, () => {
  const juger = (voisines: VariableDuCatalogue[], siens = scopes) => controlerLesAliasAttendus(catalogue([collection('Grille'), collection('Tailles')], [
    variable('Grille', 'mesure/colonnes', { m: valeur(4) }, 'FLOAT', { scopes: siens }),
    variable('Tailles', 'pas/4', { m: valeur(4) }, 'FLOAT', { scopes: [] }),
    ...voisines,
  ]), [{ source: 'Grille', cible: 'Tailles', type: null }])[0];
  assert.equal(juger([]).faits.sansVoisineEnRegle, 'oui');
  assert.equal(juger([variable('Grille', 'mesure/gouttiere', { m: alias('Tailles/pas/4') })]).faits.sansVoisineEnRegle, undefined);
  // Le scope de la variable dit son usage : la cible sans scope reste une preuve suffisante.
  assert.equal(juger([], ['WIDTH_HEIGHT']).faits.sansVoisineEnRegle, undefined);
});

// ---------- 9.1b ----------

for (const [majoritaire, minoritaire] of [['clair', 'sombre'], ['sombre', 'clair']]) test(`le renommage va vers le nom que les dossiers de même rang portent le plus, minoritaire côté ${minoritaire}`, () => {
  const feuilles = ['fond', 'texte', 'trait'];
  const dossier = (chemin: string) => feuilles.map((feuille) => variable('Nuage', `${chemin}/${feuille}`, { m: valeur(1) }));
  const fichier = catalogue([collection('Nuage')], [
    ...['clair', 'sombre'].flatMap((cote) => ['a', 'b'].flatMap((forme) => dossier(`${cote}/puce/${forme}/coche/survol-action`))),
    ...dossier(`${majoritaire}/puce/c/coche/survol-action`),
    ...dossier(`${minoritaire}/puce/c/coche/survol-clos`),
  ]);
  const choix: ChoixDePaire = { collection: 'Nuage', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };
  const [carte, ...autres] = controlerLesPairesDeGroupes(fichier, [choix]).filter(({ faits }) => faits.genre === 'dossier-d-un-seul-cote');
  assert.equal(autres.length, 0);
  assert.deepEqual(carte.corrections?.map(({ avant, apres }) => [avant, apres.nom]),
    feuilles.map((feuille) => [`${minoritaire}/puce/c/coche/survol-clos/${feuille}`, `${minoritaire}/puce/c/coche/survol-action/${feuille}`]));
});

// ---------- 9.2 ----------

const paire: ChoixDePaire = { collection: 'Teinte', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };
function fichierDeContraste(fondAussi: boolean): CatalogueDeReference {
  return catalogue([collection('Teinte')], [
    variable('Teinte', 'jour/ton/craie', { m: valeur(BLANC) }, 'COLOR'), variable('Teinte', 'nuit/ton/craie', { m: valeur(NOIR) }, 'COLOR'),
    variable('Teinte', 'jour/ton/encre', { m: valeur(NOIR) }, 'COLOR'), variable('Teinte', 'nuit/ton/encre', { m: valeur(BLANC) }, 'COLOR'),
    variable('Teinte', 'nuit/bouton/texte', { m: alias('Teinte/jour/ton/craie') }, 'COLOR'),
    variable('Teinte', 'nuit/bouton/fond', { m: fondAussi ? alias('Teinte/jour/ton/encre') : valeur(NOIR) }, 'COLOR'),
  ]);
}
const aliasEntreGroupes = (fichier: CatalogueDeReference) => controlerLesPairesDeGroupes(fichier, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');

test('une correction qui fait tomber une paire de 4,5 ou plus sous 3 porte la paire et ses couleurs', () => {
  const fichier = fichierDeContraste(false);
  const [constat] = aliasEntreGroupes(fichier);
  poserLesEffetsDAlias(fichier, [constat]);
  assert.deepEqual(lireLesContrastes(constat), [{ encre: 'Teinte/nuit/bouton/texte', fond: 'Teinte/nuit/bouton/fond', lignes: [
    { mode: 'm', etat: 'perte', avant: { encre: '#FFFFFF', fond: '#000000', contraste: 21 }, apres: { encre: '#000000', fond: '#000000', contraste: 1 } },
  ] }]);
});

test('les corrections d’un même défaut s’appliquent ensemble avant de comparer', () => {
  const fichier = fichierDeContraste(true);
  const constats = aliasEntreGroupes(fichier);
  assert.equal(constats.length, 2);
  poserLesEffetsDAlias(fichier, constats);
  assert.deepEqual(constats.map(lireLesContrastes), [[], []]);
});

// ---------- 9.3 ----------

function fichierCroise({ nombre = 11, croisees = 1, valeurDeNuit = 2, sansHomologue = false } = {}): CatalogueDeReference {
  const rangs = Array.from({ length: nombre }, (_, rang) => rang);
  return catalogue([collection('Ambiance', ['Jour', 'Nuit']), collection('Teintes')], [
    ...rangs.map((rang) => variable('Teintes', `jour/ton-${rang}`, { m: valeur(2) })),
    ...rangs.filter((rang) => !(sansHomologue && rang === 0)).map((rang) => variable('Teintes', `nuit/ton-${rang}`, { m: valeur(valeurDeNuit) })),
    ...rangs.map((rang) => variable('Ambiance', `bloc/ton-${rang}`, { Jour: alias(`Teintes/jour/ton-${rang}`), Nuit: alias(`Teintes/${rang < croisees ? 'jour' : 'nuit'}/ton-${rang}`) })),
  ]);
}

test('une valeur qui cite le dossier d’un autre mode est un constat, corrigé vers le même chemin dans le dossier de son mode', () => {
  const [constat, ...autres] = controlerLesModesCroises(fichierCroise());
  assert.equal(autres.length, 0);
  assert.equal(constat.id, 'C63:Ambiance/bloc/ton-0:mode-croise');
  const { genre, variable: nom, cle, collection: source, cibles, idsDesModes, citations, suivent, sur, renduIdentique } = constat.faits;
  assert.deepEqual({ genre, nom, cle, source, cibles, idsDesModes, citations, suivent, sur, renduIdentique }, {
    genre: 'mode-croise', nom: 'bloc/ton-0', cle: 'Ambiance/bloc/ton-0', source: 'Ambiance', cibles: 'Teintes', idsDesModes: 'Ambiance:Nuit',
    citations: 'Nuit\tjour', suivent: 21, sur: 22, renduIdentique: 'oui',
  });
  assert.deepEqual(constat.corrections?.map(({ cible, avant, apres }) => [cible.mode, avant, apres.cle]), [['Ambiance:Nuit', 'Teintes/jour/ton-0', 'Teintes/nuit/ton-0']]);
});

test('la valeur différente ou l’homologue absent se disent : rendu différent, ou constat sans correction', () => {
  assert.equal(controlerLesModesCroises(fichierCroise({ valeurDeNuit: 3 }))[0].faits.renduIdentique, 'non');
  const [sans] = controlerLesModesCroises(fichierCroise({ sansHomologue: true }));
  assert.deepEqual([sans.corrections, sans.faits.renduIdentique], [undefined, 'non']);
});

test('sous 90 % des alias ou sous 10 alias qui suivent leur mode, aucun constat', () => {
  assert.equal(controlerLesModesCroises(fichierCroise({ nombre: 11, croisees: 3 })).length, 0, '19 alias sur 22');
  assert.equal(controlerLesModesCroises(fichierCroise({ nombre: 5 })).length, 0, '9 alias');
});

test('un mode que juge un autre genre d’alias garde un seul constat', () => {
  const dejaJuge = { faits: { genre: 'alias-entre-groupes', cle: 'Ambiance/bloc/ton-0', idDuMode: 'Ambiance:Nuit' } } as unknown as Constat;
  assert.equal(controlerLesModesCroises(fichierCroise(), [dejaJuge]).length, 0);
});

// ---------- 9.4 ----------

const regle: RegleDAlias[] = [{ source: 'Source', cible: 'Cible', type: null }];
const juger = (variables: VariableDuCatalogue[], modes = ['jour', 'nuit'], plus: { lectureEnPartie?: true } = {}, nom = 'zone/fort') =>
  controlerLesAliasAttendus(catalogue([collection('Source', modes), collection('Cible', ['m'], plus)], variables), regle).find(({ faits }) => faits.variable === nom)!;
const visee = (nom: string, n = 8) => variable('Cible', nom, { m: valeur(n) });
const vises = (constat: Constat) => constat.corrections?.map(({ cible, apres }) => [cible.mode, apres.cle]);

test('le chemin relatif que les autres modes citent départage les candidates, dans le dossier de ce mode', () => {
  const constat = juger([variable('Source', 'zone/fort', { jour: valeur(8), nuit: alias('Cible/nuit/accent') }), visee('jour/accent'), visee('nuit/accent'), visee('autre')]);
  assert.equal(constat.question, undefined);
  assert.deepEqual(vises(constat), [['Source:jour', 'Cible/jour/accent']]);
  assert.equal(constat.faits.renduIdentique, 'oui');
});

test('deux modes qui citent le même chemin le désignent même d’une autre valeur, et le rendu se dit différent', () => {
  const constat = juger([variable('Source', 'zone/fort', { jour: valeur(8), nuit: alias('Cible/nuit/accent'), soir: alias('Cible/soir/accent') }),
    visee('jour/accent', 6), visee('nuit/accent'), visee('soir/accent'), visee('autre'), visee('voisin')], ['jour', 'nuit', 'soir']);
  assert.deepEqual(vises(constat), [['Source:jour', 'Cible/jour/accent']]);
  assert.equal(constat.faits.renduIdentique, 'non');
});

test('le même chemin que la variable dans le dossier du mode répond à la question, même d’une autre valeur', () => {
  const constat = juger([variable('Source', 'zone/fort', { jour: valeur(8) }), visee('jour/zone/fort', 6), visee('brut/a'), visee('brut/b')], ['jour']);
  assert.equal(constat.question, undefined);
  assert.deepEqual([vises(constat), constat.faits.renduIdentique], [[['Source:jour', 'Cible/jour/zone/fort']], 'non']);
});

test('le dossier que les voisines citent désigne la variable de même segment et de même valeur, même dans une collection lue en partie', () => {
  const variables = [
    variable('Source', 'zone/fort', { jour: valeur(8) }),
    ...['doux', 'pale'].map((nom) => variable('Source', `zone/${nom}`, { jour: alias(`Cible/chaud/${nom}`) })),
    visee('chaud/doux'), visee('chaud/pale'), visee('chaud/fort'), visee('froid/fort'),
  ];
  for (const plus of [{}, { lectureEnPartie: true as const }]) {
    const constat = juger(variables, ['jour'], plus);
    assert.equal(constat.question, undefined);
    assert.deepEqual(vises(constat), [['Source:jour', 'Cible/chaud/fort']]);
  }
});

test('la racine de la collection est un dossier comme un autre pour les voisines', () => {
  const constat = juger([
    variable('Source', 'fort', { jour: valeur(8) }),
    ...['doux', 'pale'].map((nom) => variable('Source', nom, { jour: alias(`Cible/${nom}`) })),
    visee('doux'), visee('pale'), visee('fort'), visee('froid/fort'),
  ], ['jour'], {}, 'fort');
  assert.equal(constat.question, undefined);
  assert.deepEqual(vises(constat), [['Source:jour', 'Cible/fort']]);
});

test('à valeur égale, la variable de la même collection que les autres modes citent passe devant une primitive, à rendu identique', () => {
  const fichier = catalogue([collection('Source', ['jour', 'nuit']), collection('Brut')], [
    variable('Brut', 'craie', { m: valeur(BLANC) }, 'COLOR'), variable('Brut', 'encre', { m: valeur(NOIR) }, 'COLOR'),
    variable('Source', 'neutre/clair', { jour: alias('Brut/craie'), nuit: alias('Brut/encre') }, 'COLOR'),
    variable('Source', 'zone/fort', { jour: valeur(BLANC), nuit: alias('Source/neutre/clair') }, 'COLOR'),
  ]);
  const regles: RegleDAlias[] = [{ source: 'Source', cible: 'Brut', type: null }, { source: 'Source', cible: 'Source', type: null }];
  const constat = controlerLesAliasAttendus(fichier, regles).find(({ faits }) => faits.variable === 'zone/fort')!;
  assert.deepEqual([vises(constat), constat.faits.renduIdentique], [[['Source:jour', 'Source/neutre/clair']], 'oui']);
});

test('à valeur égale, une variable qu’un seul mode sur trois cite ne remplace pas la candidate unique de la règle', () => {
  const fichier = catalogue([collection('Source', ['jour', 'nuit', 'soir', 'aube']), collection('Brut')], [
    ...['craie', 'encre', 'ambre'].map((nom, i) => variable('Brut', nom, { m: valeur([BLANC, NOIR, { r: 1, g: 0.5, b: 0, a: 1 }][i]) }, 'COLOR')),
    variable('Source', 'neutre/clair', { jour: alias('Brut/craie'), nuit: alias('Brut/encre'), soir: alias('Brut/encre'), aube: alias('Brut/encre') }, 'COLOR'),
    variable('Source', 'zone/fort', { jour: valeur(BLANC), nuit: alias('Source/neutre/clair'), soir: alias('Brut/ambre'), aube: alias('Brut/encre') }, 'COLOR'),
  ]);
  const regles: RegleDAlias[] = [{ source: 'Source', cible: 'Brut', type: null }, { source: 'Source', cible: 'Source', type: null }];
  const constat = controlerLesAliasAttendus(fichier, regles).find(({ faits }) => faits.variable === 'zone/fort')!;
  assert.deepEqual(vises(constat), [['Source:jour', 'Brut/craie']]);
});

test('une question sans indice liste ses candidates jusqu’à 12, puis dit seulement leur nombre et la valeur', () => {
  const avec = (nombre: number) => juger([variable('Source', 'zone/fort', { jour: valeur(8) }), ...Array.from({ length: nombre }, (_, i) => visee(`brut/${i}`))], ['jour']);
  assert.equal(avec(CANDIDATES_LISTEES_AU_PLUS).question?.candidats.length, 12);
  const longue = avec(CANDIDATES_LISTEES_AU_PLUS + 1);
  assert.deepEqual([longue.question, longue.corrections, longue.faits.sansListe, longue.faits.valeurPartagee], [undefined, undefined, 13, '8']);
});

// ---------- 9.5 ----------

const constatDeCarte = (id: string, faits: Constat['faits'], plus: Partial<Constat> = {}): Constat =>
  ({ id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits, ...plus });
const reunis = (constats: Constat[]) => rangerLesAlias(constats).map(({ defauts: [{ constats: membres }] }) => membres.map(({ id }) => id));

test('les alias entre groupes se réunissent par composant', () => {
  const entre = (chemin: string) => constatDeCarte(chemin, { genre: 'alias-entre-groupes', collection: 'Teinte', groupeA: 'jour', groupeB: 'nuit', variable: `Teinte/nuit/${chemin}`, exception: `alias:${chemin}` });
  assert.deepEqual(reunis(['carte/titre/fort', 'carte/titre/doux', 'carte/fond/fort', 'menu/fond'].map(entre)),
    [['carte/titre/fort', 'carte/titre/doux'], ['carte/fond/fort'], ['menu/fond']]);
});

test('les alias d’un dossier que seuls les modes ou la case séparent font une carte ; une question garde la sienne', () => {
  const attendu = (id: string, nom: string, modes: string, plus: Partial<Constat> = {}) =>
    constatDeCarte(id, { genre: 'alias-attendu', collection: 'Ambiance', sorte: 'couleur', cibles: 'Teintes', variable: nom, modes, renduIdentique: 'oui' }, plus);
  const question = { question: { id: 'q', candidats: [] } };
  assert.deepEqual(reunis([attendu('a', 'gris/1', 'Jour'), attendu('b', 'gris/2', 'Jour, Nuit'), attendu('c', 'gris/3', 'Jour', question), attendu('d', 'bleu/1', 'Soir')]),
    [['c'], ['a', 'b'], ['d']]);
});

test('les modes croisés se réunissent par dossier', () => {
  const croise = (nom: string) => constatDeCarte(nom, { genre: 'mode-croise', collection: 'Ambiance', cibles: 'Teintes', variable: nom });
  assert.deepEqual(reunis(['bloc/a', 'bloc/b', 'menu/a'].map(croise)), [['bloc/a', 'bloc/b'], ['menu/a']]);
});

test('une opacité aliasée vers 100 % se compare comme une opacité écrite à 1', () => {
  const contrastes = (opacite: { fraction: number } | { alias: string }) => {
    const fichier = fichierDeContraste(false);
    const avecOpacite = catalogue([...fichier.collections, collection('Opa')] as ReturnType<typeof collection>[], [
      variable('Opa', 'plein', { m: valeur(100) }),
      ...fichier.variables.map((entree) => entree.nom === 'nuit/bouton/texte'
        ? variable('Teinte', entree.nom, { m: { alias: 'Teinte/jour/ton/craie', opacite } as ValeurDeMode }, 'COLOR') : entree),
    ]);
    const constats = aliasEntreGroupes(avecOpacite);
    poserLesEffetsDAlias(avecOpacite, constats);
    return constats.flatMap(lireLesContrastes);
  };
  assert.deepEqual(contrastes({ fraction: 1 }).flatMap(({ lignes }) => lignes.map(({ etat, avant, apres }) => [etat, avant.contraste, apres.contraste])), [['perte', 21, 1]]);
  assert.deepEqual(contrastes({ alias: 'Opa/plein' }), contrastes({ fraction: 1 }));
});

// ---------- 11 : ce qu'une carte dit d'un alias vers l'autre mode ----------

test('un mode croisé dit le dossier cité, le dossier attendu et la collection citée', () => {
  const nuances = Array.from({ length: 12 }, (_, rang) => String(rang + 1));
  const fichier = catalogue([collection('Ambiance', ['Jour', 'Nuit']), collection('Teinte')], [
    ...['jour', 'nuit'].flatMap((cote) => nuances.map((n) => variable('Teinte', `${cote}/ton/${n}`, { m: valeur(4) }))),
    ...nuances.map((n) => variable('Ambiance', `fond/${n}`, { Jour: alias(`Teinte/jour/ton/${n}`), Nuit: alias(`Teinte/nuit/ton/${n}`) })),
    variable('Ambiance', 'lien/fond', { Jour: alias('Teinte/jour/ton/1'), Nuit: alias('Teinte/jour/ton/1') }),
  ]);
  const [{ faits }, ...autres] = controlerLesModesCroises(fichier);
  assert.equal(autres.length, 0);
  assert.deepEqual([faits.modes, faits.cibles, faits.dossiersAttendus], ['Nuit', 'Teinte', 'nuit']);
});
