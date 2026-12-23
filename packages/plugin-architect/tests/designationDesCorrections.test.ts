/**
 * P60, lot 3.3 : la loi « chaque carte à cocher et chaque carte de style désigne l'endroit où le designer agit » (recherche, section 4).
 * Les corrections et les constats viennent des contrôles du kit, les cartes de `lireLesCorrections`. Chaque variable a une clé différente
 * de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SANS_CHOIX_DE_JEUX, controlerLeCatalogue, controlerLesAliasDesComposants, controlerLesEspaces, controlerLesGenresPhysiques,
  controlerLesJeuxDeStyles, controlerLesPairesDeGroupes, controlerLesStyles, controlerLIntegriteUcm, corrigerLaQuestionDeStyle,
  type CatalogueDeReference, type Constat, type Correction, type StyleDeTexteLu, type StyleLocalLu,
} from '@ucm-kit/core/controles';
import { cranDeLaVariable, type VariableDuTheme } from '@ucm-kit/core/emplois';
import type { ValeurSource } from '../src/modele';
import type { Index } from '../src/indexation';
import { grouperLesStylesEnDur } from '../src/ui/structure/stylesEnDur';
import { lireLesCorrections, type CorrectionsLues } from '../src/ui/structure/lecture';
import type { Issue } from '../src/ui/tokens/designation';
import { designationDesCorrections, designationDuStyle } from '../src/ui/tokens/designationDesCorrections';
import { BLEU, CRANS, ECRITURE, aucune, horsDuGroupe, lire, neuve, poser, variables, vue, type Monde } from './aides/designations';
import { alias, constructeur, couleur, nombre, texte } from './fixtures';

const NOMS = { nom: () => null, cle: () => null };

/** Ce que le sandbox envoie avec les constats : la correction de chacun, ou ses corrections. */
const correctionsDe = (constats: readonly Constat[]): Correction[] => constats.flatMap((constat) => (constat.correction ? [constat.correction] : constat.corrections ?? []));

const duGenre = (constats: readonly Constat[], genre: string): Constat[] => constats.filter(({ faits }) => faits.genre === genre);

// ---------- Le fichier UCM ----------

const ROLES: VariableDuTheme[] = ['solid/default', 'solid/hover', 'solid/pressed', 'surface/default'];

function rampe(c: Monde, collection: string, chemin: string, mode: string, sauf: number[] = []): void {
  for (const cran of CRANS.filter((candidat) => !sauf.includes(candidat))) poser(c, collection, `${chemin}/${cran}`, { [mode]: BLEU });
}

const visee = (role: VariableDuTheme, mode: 'light' | 'dark', cran?: number): ValeurSource =>
  alias(`B/primary/${mode}/${String(cran ?? cranDeLaVariable(role, mode, mode === 'light' ? 'normal' : 'inverse'))}`);

/**
 * Un fichier UCM qui appelle chaque carte : un rôle absent (`surface/hover`), une nuance absente (`primary/light/300`), un cran faux, un
 * segment mal écrit, un alias de composant hors de `layout`, des scopes sur une variable visée.
 */
function ucm(corrige: { cree?: boolean; sans?: string } = {}): Monde {
  const c = constructeur('Fichier UCM');
  c.collection('T', 'theme', ['light', 'dark']);
  c.collection('B', 'brands', ['Marque']);
  c.collection('P', 'primitives', ['Mode']);
  c.collection('K', 'components', ['Mode']);
  c.collection('L', 'layout', ['Mode']);
  rampe(c, 'B', 'primary/light', 'Marque', corrige.cree ? [] : [300]);
  rampe(c, 'B', 'primary/dark', 'Marque');
  const roles = corrige.cree ? [...ROLES, 'surface/hover' as const] : ROLES;
  for (const role of roles.filter((candidat) => `primary/${candidat}` !== corrige.sans)) {
    poser(c, 'T', `primary/${role}`, { light: visee(role, 'light', role === 'solid/hover' ? 500 : undefined), dark: visee(role, 'dark') });
  }
  poser(c, 'P', 'colors/ambre/light/500', { Mode: BLEU });
  poser(c, 'P', 'Dimension/20', { Mode: nombre(20) }, 'FLOAT');
  poser(c, 'L', 'Sizing/5', { Mode: alias('P/Dimension/20') }, 'FLOAT');
  poser(c, 'K', 'Button/size/height', { Mode: alias('P/Dimension/20') }, 'FLOAT');
  return c;
}

const controlesUcm = (catalogue: CatalogueDeReference): Constat[] => [
  ...controlerLeCatalogue(catalogue), ...controlerLIntegriteUcm(catalogue, { ecriture: ECRITURE }), ...controlerLesAliasDesComposants(catalogue),
];

/** Les mêmes, avec `surface/hover` pour seul rôle absent : le fichier en manque bien d'autres. */
const unSeulRole = (catalogue: CatalogueDeReference): Constat[] =>
  controlesUcm(catalogue).filter(({ faits }) => faits.genre !== 'variable-absente' || faits.variable === 'surface/hover');

/** Les liens de `brands` vers `primitives` : un lien faux, un mode sans lien, un lien à créer. */
function liens(sauf: { absente?: string } = { absente: 'dark/700' }): Monde {
  const c = constructeur('Liens');
  c.collection('B', 'brands', ['Marque A', 'Marque B']);
  c.collection('P', 'primitives', ['Mode']);
  for (const mode of ['light', 'dark']) {
    for (const cran of CRANS) poser(c, 'P', `color/cobalt/${mode}/${cran}`, { Mode: BLEU });
    for (const cran of CRANS) {
      const cellule = `${mode}/${cran}`;
      if (cellule === sauf.absente) continue;
      const vise = alias(`P/color/cobalt/${mode}/${cellule === 'light/100' ? 950 : cran}`);
      poser(c, 'B', `primary/${cellule}`, cellule === 'light/200' ? { 'Marque A': vise } : { 'Marque A': vise, 'Marque B': vise });
    }
  }
  return c;
}

// ---------- Le fichier libre ----------

const PAIRE = [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer' as const, exceptions: [] }];
const REGLES = [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' as const }];
const ESPACES = { champs: [], espaces: true, exceptions: [] };

function libre(): Monde {
  const c = constructeur('Fichier libre');
  c.collection('M', 'Mode', ['Light', 'Dark']);
  c.collection('Co', 'Couleurs', ['Valeur']);
  c.collection('X', 'Textes', ['Fr', 'En']);
  poser(c, 'Co', 'bleu', { Valeur: BLEU });
  poser(c, 'Co', 'rouge', { Valeur: couleur('#993333') });
  poser(c, 'M', 'lien', { Light: BLEU, Dark: BLEU });
  poser(c, 'M', 'clair/fond', { Light: alias('M/sombre/fond'), Dark: alias('M/sombre/fond') });
  poser(c, 'M', 'sombre/fond', { Light: alias('Co/bleu'), Dark: alias('Co/bleu') });
  poser(c, 'M', 'clair/texte', { Light: alias('M/sombre/fond'), Dark: alias('M/sombre/fond') });
  poser(c, 'M', 'sombre/texte', { Light: alias('Co/bleu'), Dark: alias('Co/bleu') });
  for (const nom of ['clair/bouton/a', 'clair/bouton/b', 'sombre/btn/a', 'sombre/btn/b']) poser(c, 'M', nom, { Light: alias('Co/rouge'), Dark: alias('Co/rouge') });
  poser(c, 'X', 'envoyer', { Fr: texte('Envoyer '), En: texte(' Send') }, 'STRING');
  return c;
}

const controlesLibres = (catalogue: CatalogueDeReference): Constat[] => [
  ...controlerLesGenresPhysiques(catalogue, REGLES), ...controlerLesPairesDeGroupes(catalogue, PAIRE), ...controlerLesEspaces(catalogue, ESPACES),
];

// ---------- Les styles ----------

const DOSSIERS = ['Mobile', 'Bureau'];
const lie = (champ: string, id: string, nom: string, collection = 'Typo') =>
  ({ champ, variable: { id, cle: `cle-${id}`, nom, collection, type: 'FLOAT' as const, distante: false } });
const style = (nom: string, plus: Partial<StyleDeTexteLu>): StyleDeTexteLu => ({ sorte: 'texte', id: `S:${nom}`, nom, liees: [], ...plus });

function typo(): Monde {
  const c = constructeur('Styles');
  c.collection('Y', 'Typo', DOSSIERS);
  poser(c, 'Y', 'titre/taille', { Mobile: nombre(14), Bureau: nombre(18) }, 'FLOAT', { portees: ['FONT_SIZE'] });
  poser(c, 'Y', 'titre/interligne', { Mobile: nombre(20), Bureau: nombre(28) }, 'FLOAT', { portees: ['LINE_HEIGHT'] });
  poser(c, 'Y', 'corps/taille', { Mobile: nombre(12), Bureau: nombre(12) }, 'FLOAT', { portees: ['FONT_SIZE'] });
  return c;
}

/** Deux styles de titre en dur, rangés par écran. */
const PAR_ECRAN = DOSSIERS.map((dossier, i) => style(`${dossier}/Titre`, { taille: [14, 18][i], interligne: { unite: 'PIXELS', valeur: [20, 28][i] } }));

function stylesLus(lus: readonly StyleLocalLu[], c = typo()): { index: Index; constats: Constat[] } {
  const { index, catalogue } = lire(c, 'libre');
  return { index, constats: controlerLesStyles({ styles: lus, catalogue, architecture: 'libre', choixDesJeux: SANS_CHOIX_DE_JEUX }) };
}

// ---------- La loi sur les cartes ----------

/** Les constats d'une carte de style, retrouvés comme `lireLesStylesLies` les réunit. */
function constatsDeLaCarte(carte: CorrectionsLues['styles'][number], constats: readonly Constat[]): Constat[] {
  if (carte.modesDuJeu) return duGenre(constats, 'style-du-mode').filter(({ faits }) => carte.modesDuJeu!.styles.includes(String(faits.style)));
  return constats.filter(({ id }) => id === carte.cle || id.startsWith(`${carte.cle}:`));
}

/** Chaque carte que `lireLesCorrections` rend, avec sa désignation. */
function designations(index: Index, constats: readonly Constat[]): { sorte: string; issue: Issue }[] {
  const corrections = correctionsDe(constats);
  const lues = lireLesCorrections(corrections, NOMS, constats, true);
  const parId = new Map(corrections.map((correction) => [correction.id, correction]));
  const aCocher = [...lues.variables, ...lues.crans, ...lues.modes, ...lues.scopes].map((carte) => ({
    sorte: carte.sorte,
    issue: designationDesCorrections(carte.lignes.map(({ id }) => parId.get(id)!), index),
  }));
  return [...aCocher, ...lues.styles.map((carte) => ({ sorte: 'styles', issue: designationDuStyle(constatsDeLaCarte(carte, constats), index) }))];
}

function sansDesignationVide(index: Index, constats: readonly Constat[]): Set<string> {
  const cartes = designations(index, constats);
  for (const { sorte, issue } of cartes) assert.equal(issue.sorte, 'variables', `la carte ${sorte} rend ${JSON.stringify(issue)}`);
  return new Set(cartes.map(({ sorte }) => sorte));
}

test('aucune carte à cocher ni carte de style ne désigne rien', () => {
  const sortes = new Set<string>();
  const genres = new Set<unknown>();
  for (const [c, architecture, controle] of [[ucm(), 'ucm', controlesUcm], [liens(), 'ucm', controlesUcm], [libre(), 'libre', controlesLibres]] as const) {
    const { index, catalogue } = lire(c, architecture);
    const constats = controle(catalogue);
    for (const sorte of sansDesignationVide(index, constats)) sortes.add(sorte);
    for (const constat of constats) if (correctionsDe([constat]).length > 0) genres.add(constat.faits.genre);
  }
  assert.deepEqual([
    'alias-attendu', 'alias-de-composant', 'alias-entre-groupes', 'cran', 'dossier-d-un-seul-cote', 'lien-a-corriger', 'lien-manquant', 'scopes',
    'texte-avec-espace', 'variable-absente', 'vocabulaire-du-nom',
  ].filter((genre) => !genres.has(genre)), []);
  const perime = style('Titre', { liees: ['fontSize'], taille: 14, liaisons: [lie('fontSize', 'perdue', 'titre/taille')] });
  for (const { index, constats } of [stylesLus([perime]), stylesLus(PAR_ECRAN)]) {
    for (const sorte of sansDesignationVide(index, constats)) sortes.add(sorte);
  }
  assert.deepEqual([...sortes].sort(), ['crans', 'modes', 'scopes', 'styles', 'variables']);
});

// ---------- Une désignation par sorte de correction ----------

/** Les corrections d'un genre de constat sur un fichier. */
function duFichier(c: Monde, genre: string, controle: (catalogue: CatalogueDeReference) => readonly Constat[], architecture: 'ucm' | 'libre' = 'ucm') {
  const { index, catalogue } = lire(c, architecture);
  const constats = controle(catalogue);
  const corrections = correctionsDe(duGenre(constats, genre));
  assert.ok(corrections.length > 0, `aucune correction de ${genre}`);
  return { index, constats, corrections, issue: designationDesCorrections(corrections, index) };
}

test('un cran faux désigne la variable et le mode, jamais la nouvelle cible', () => {
  assert.deepEqual(duFichier(ucm(), 'cran', controlesUcm).issue, variables(vue('T', 'primary/solid/hover', 'light')));
});

test('les modes d’une même variable se réunissent, dans l’ordre de la collection', () => {
  const { corrections, index } = duFichier(libre(), 'texte-avec-espace', controlesLibres, 'libre');
  assert.equal(corrections.length, 2);
  assert.deepEqual(designationDesCorrections([...corrections].reverse(), index), variables(vue('X', 'envoyer', 'Fr', 'En')));
});

test('un scope désigne la variable sans mode', () => {
  const controle = (catalogue: CatalogueDeReference) => controlerLIntegriteUcm(catalogue);
  const c = constructeur('Scopes');
  c.collection('T', 'theme', ['light', 'dark']);
  c.collection('P', 'primitives', ['Mode']);
  poser(c, 'P', 'color/cobalt/light/500', { Mode: BLEU });
  poser(c, 'T', 'primary/solid/default', { light: alias('P/color/cobalt/light/500'), dark: alias('P/color/cobalt/light/500') });
  const { corrections, issue } = duFichier(c, 'scopes', controle);
  assert.ok(corrections.every(({ sorte }) => sorte === 'scope'));
  assert.deepEqual(issue, variables(vue('P', 'color/cobalt/light/500')));
});

test('un renommage de vocabulaire désigne la variable à son nom actuel', () => {
  const { corrections, issue } = duFichier(ucm(), 'vocabulaire-du-nom', controlesUcm);
  assert.ok(corrections.every(({ sorte, creation }) => sorte === 'variable' && !creation));
  assert.deepEqual(issue, variables(vue('P', 'colors/ambre/light/500')));
});

test('un dossier d’un seul côté désigne toutes les variables renommées', () => {
  const { issue } = duFichier(libre(), 'dossier-d-un-seul-cote', controlesLibres, 'libre');
  assert.deepEqual(issue, variables(vue('M', 'clair/bouton/a'), vue('M', 'clair/bouton/b')));
});

test('une création désigne la variable absente, au nom et dans la collection que la correction écrirait', () => {
  assert.deepEqual(duFichier(ucm(), 'variable-absente', unSeulRole).issue, variables(neuve('T', 'primary/surface/hover')));
  assert.deepEqual(duFichier(liens(), 'lien-manquant', (catalogue) => controlerLIntegriteUcm(catalogue, { ecriture: ECRITURE }).filter(({ faits }) => faits.variable === 'primary/dark/700')).issue, variables(neuve('B', 'primary/dark/700')));
});

test('une variable créée depuis l’analyse prend son identifiant', () => {
  const { corrections } = duFichier(ucm(), 'variable-absente', unSeulRole);
  assert.deepEqual(designationDesCorrections(corrections, lire(ucm({ cree: true })).index), variables(vue('T', 'primary/surface/hover')));
});

test('une création sans collection connue est introuvable', () => {
  const { corrections, index } = duFichier(ucm(), 'variable-absente', unSeulRole);
  const [correction] = corrections;
  const ailleurs = { ...correction, creation: { ...correction.creation!, collection: 'inconnue' } };
  assert.deepEqual(designationDesCorrections([ailleurs], index), aucune('introuvable'));
});

test('les variables absentes suivent les présentes de leur collection', () => {
  const { constats, index } = duFichier(ucm(), 'cran', unSeulRole);
  const corrections = correctionsDe([...duGenre(constats, 'variable-absente'), ...duGenre(constats, 'cran')]);
  assert.deepEqual(designationDesCorrections(corrections, index), variables(vue('T', 'primary/solid/hover', 'light'), neuve('T', 'primary/surface/hover')));
});

const DU_COMPOSANT: readonly Correction['sorte'][] = ['liaison', 'nom-de-valeur', 'regles', 'nom-de-calque', 'delier', 'exposition-instance', 'mot-de-variante', 'texte-modifiable'];

test('une sorte du mode Composant, et une liaison de style, n’ont pas de carte à cocher', () => {
  const { index } = lire(libre(), 'libre');
  for (const sorte of DU_COMPOSANT) {
    const correction: Correction = { id: 'c', sorte, cible: { variable: 'cle-Co/bleu', style: 'S' }, avant: null, apres: { nom: '' }, aRelire: { regle: '', avant: null } };
    assert.deepEqual(designationDesCorrections([correction], index), aucune('sans-carte'), sorte);
  }
  assert.deepEqual(designationDesCorrections([], index), aucune('sans-carte'));
});

// ---------- Les cas limites ----------

test('une variable supprimée depuis l’analyse sort de la carte ; sans aucune, la désignation est introuvable', () => {
  const { corrections } = duFichier(libre(), 'dossier-d-un-seul-cote', controlesLibres, 'libre');
  const apres = constructeur('Après');
  apres.collection('M', 'Mode', ['Light', 'Dark']);
  poser(apres, 'M', 'clair/bouton/b', { Light: BLEU, Dark: BLEU });
  assert.deepEqual(designationDesCorrections(corrections, lire(apres, 'libre').index), variables(vue('M', 'clair/bouton/b')));
  assert.deepEqual(designationDesCorrections(corrections, lire(constructeur('Vide'), 'libre').index), aucune('introuvable'));
});

test('un mode supprimé depuis l’analyse laisse la variable sans mode', () => {
  const { corrections } = duFichier(ucm(), 'cran', controlesUcm);
  const apres = constructeur('Un mode de moins');
  apres.collection('T', 'theme', ['dark']);
  poser(apres, 'T', 'primary/solid/hover', { dark: BLEU });
  assert.deepEqual(designationDesCorrections(corrections, lire(apres).index), variables(vue('T', 'primary/solid/hover')));
});

test('deux variables de même nom dans deux collections : la clé désigne la bonne', () => {
  const c = libre();
  poser(c, 'Co', 'envoyer', { Valeur: texte('Envoyer') }, 'STRING');
  const { issue } = duFichier(c, 'texte-avec-espace', controlesLibres, 'libre');
  assert.deepEqual(issue, variables(vue('X', 'envoyer', 'Fr', 'En')));
});

// ---------- Les styles ----------

test('un style en dur désigne toutes les variables proposées, repli compris, sans doublon', () => {
  const c = typo();
  for (const rang of [1, 2, 3, 4]) poser(c, 'Y', `autre/${rang}`, { Mobile: nombre(14), Bureau: nombre(14) }, 'FLOAT', { portees: ['FONT_SIZE'] });
  const { index, constats } = stylesLus([style('Titre', { taille: 14 }), style('Autre', { taille: 14 })], c);
  const cartes = grouperLesStylesEnDur(constats);
  assert.equal(cartes.length, 2);
  const attendu = variables(...['titre/taille', 'autre/1', 'autre/2', 'autre/3', 'autre/4'].map((nom) => vue('Y', nom)));
  assert.deepEqual(designationDuStyle(cartes.flat(), index), attendu);
});

test('un style lié à une variable absente désigne la variable locale proposée, jamais la périmée', () => {
  const perime = style('Titre', { liees: ['fontSize'], taille: 14, liaisons: [lie('fontSize', 'perdue', 'titre/taille')] });
  const { index, constats } = stylesLus([perime]);
  assert.deepEqual(designationDuStyle(constats, index), variables(vue('Y', 'titre/taille')));
});

test('une liaison périmée que plusieurs variables de même nom peuvent reprendre les désigne toutes', () => {
  const c = typo();
  c.collection('Y2', 'Typo', ['Mobile']);
  poser(c, 'Y2', 'titre/taille', { Mobile: nombre(14) }, 'FLOAT', { portees: ['FONT_SIZE'] });
  const perime = style('Titre', { liees: ['fontSize'], taille: 14, liaisons: [lie('fontSize', 'perdue', 'titre/taille')] });
  const { index, constats } = stylesLus([perime], c);
  const perimes = duGenre(constats, 'style-lie-a-une-variable-perimee');
  assert.equal(perimes[0]?.correction, undefined);
  assert.deepEqual(designationDuStyle(perimes, index), variables(vue('Y', 'titre/taille'), vue('Y2', 'titre/taille')));
  const sansCles = perimes.map((constat) => { const { cles: _, ...faits } = constat.faits; return { ...constat, faits }; });
  assert.deepEqual(designationDuStyle(sansCles, index), aucune('style-sans-variable'));
});

test('un style associé à un mode désigne les variables proposées avec leur mode', () => {
  const { index, constats } = stylesLus(PAR_ECRAN);
  assert.deepEqual(designationDuStyle(duGenre(constats, 'style-du-mode'), index), variables(vue('Y', 'titre/taille', 'Mobile', 'Bureau'), vue('Y', 'titre/interligne', 'Mobile', 'Bureau')));
});

test('un style hors du jeu désigne la variable que sa correction lierait, rien quand elle écrit une valeur', () => {
  const lus = (liee: boolean) => ['A', 'B', 'C'].map((dossier, i) => style(`${dossier}/Titre`, {
    taille: i === 0 ? 12 : 14,
    ...(liee && i > 0 ? { liees: ['fontSize'], liaisons: [lie('fontSize', 'Y/titre/taille', 'titre/taille')] } : {}),
  }));
  const juger = (liee: boolean) => controlerLesJeuxDeStyles(lus(liee), { champs: ['taille'], espaces: false, exceptions: [] }, 'libre');
  const { index } = lire(typo(), 'libre');
  assert.ok(juger(true).some(({ correction }) => correction));
  assert.deepEqual(designationDuStyle(juger(true), index), variables(vue('Y', 'titre/taille')));
  assert.ok(juger(false).some(({ correction }) => correction));
  assert.deepEqual(designationDuStyle(juger(false), index), aucune('style-sans-variable'));
});

test('un champ hors du groupe désigne la variable liée et son homologue, avant et après la réponse', () => {
  const { index, constats, attendu } = horsDuGroupe();
  assert.deepEqual(designationDuStyle(constats, index), attendu);
  const repondus = constats.map((constat) => ({ ...constat, correction: corrigerLaQuestionDeStyle(constat, constat.question!.candidats[0].cle!)! }));
  assert.deepEqual(designationDuStyle(repondus, index), attendu);
});

test('un style sans proposition et un style dont les variables sont supprimées se distinguent', () => {
  const sans = stylesLus([style('Titre', { taille: 99 })]);
  assert.deepEqual(designationDuStyle(sans.constats, sans.index), aucune('style-sans-variable'));
  const avec = stylesLus([style('Titre', { taille: 14 })]);
  const vide = lire(constructeur('Vide'), 'libre').index;
  assert.deepEqual(designationDuStyle(avec.constats, vide), aucune('introuvable'));
  assert.deepEqual(designationDuStyle([...sans.constats, ...avec.constats], vide), aucune('introuvable'));
  assert.deepEqual(designationDuStyle([], vide), aucune('sans-carte'));
});
