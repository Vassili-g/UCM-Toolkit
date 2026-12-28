/**
 * P60, lot 3.2 : la loi « chaque genre de constat du mode Tokens désigne l'endroit où le designer agit » (recherche, section 4). Les constats
 * viennent des contrôles du kit, sur le catalogue que le sandbox tire du relevé. Chaque variable a une clé différente de son identifiant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GENRE_HORS_DU_GROUPE, controlerLaStructure, controlerLeCatalogue, controlerLesAliasDesComposants, controlerLesCouleursConfondues, controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesModesCroises,
  controlerLesGenresPhysiques, controlerLesJeuxDeStyles, controlerLesPairesDeGroupes, controlerLIntegriteUcm,
  type CatalogueDeReference, type Constat, type ReleveDeComposant, type StyleLocalLu,
} from '@ucm-kit/core/controles';
import { cranDeLaVariable, type VariableDuTheme } from '@ucm-kit/core/emplois';
import type { ValeurSource } from '../src/modele';
import { indexer, type Index } from '../src/indexation';
import { GENRES_DECLARES, genreDe, type GenreDeConstat } from '../src/ui/structure/lecture';
import { designationDesConstats, type Issue } from '../src/ui/tokens/designation';
import { BLEU, CRANS, ECRITURE, aucune, horsDuGroupe, lire, neuve, poser, variables, vue, type Monde } from './aides/designations';
import { alias, constructeur, couleur, nombre, texte } from './fixtures';

const dossier = (collection: string, groupe: string[], ...modes: string[]): Issue =>
  ({ sorte: 'dossier', collection, groupe, modes: modes.map((mode) => `${collection}:${mode}`) });

/** Les identifiants de collection portent des « : » et l'un est le début d'un autre, comme ceux de Figma. */
const THEME = 'C:1';
const BRANDS = 'C:10';

/** Un fichier en structure UCM, sans variable. */
function ucm(): Monde {
  const c = constructeur('Fichier UCM');
  c.collection(THEME, 'theme', ['light', 'dark']);
  c.collection(BRANDS, 'brands', ['Marque']);
  c.collection('U', 'utility', ['Mode']);
  c.collection('P', 'primitives', ['Mode']);
  c.collection('K', 'components', ['Mode']);
  c.collection('L', 'layout', ['Mode']);
  return c;
}

function rampe(c: Monde, collection: string, chemin: string, mode: string, sauf: number[] = []): void {
  for (const cran of CRANS.filter((candidat) => !sauf.includes(candidat))) poser(c, collection, `${chemin}/${cran}`, { [mode]: BLEU });
}

const ROLES: VariableDuTheme[] = ['solid/default', 'solid/hover', 'solid/pressed', 'surface/default'];

/** Le cran que la table donne à un rôle : sens normal en Light, inverse en Dark. */
const cible = (role: VariableDuTheme, mode: 'light' | 'dark', sens = mode === 'light' ? 'normal' as const : 'inverse' as const): ValeurSource =>
  alias(`${BRANDS}/primary/${mode}/${String(cranDeLaVariable(role, mode, sens))}`);

/** Un thème dont la palette `primary` suit la table, et ses rampes dans `brands`. `ecarts` remplace la valeur d'un rôle dans un mode. */
function theme(roles: VariableDuTheme[] = ROLES, ecarts: Partial<Record<VariableDuTheme, Record<string, ValeurSource>>> = {}, sauf: number[] = []): Monde {
  const c = ucm();
  for (const mode of ['light', 'dark']) rampe(c, BRANDS, `primary/${mode}`, 'Marque', mode === 'light' ? sauf : []);
  for (const role of roles) poser(c, THEME, `primary/${role}`, { light: cible(role, 'light'), dark: cible(role, 'dark'), ...ecarts[role] });
  return c;
}

/** Un fichier en structure libre : deux modes dans `Mode`. */
function libre(): Monde {
  const c = constructeur('Fichier libre');
  c.collection('M', 'Mode', ['Light', 'Dark']);
  c.collection('Co', 'Couleurs', ['Valeur']);
  c.collection('T', 'Textes', ['Fr', 'En']);
  return c;
}

/** Les constats d'un genre, ceux dont les faits portent `faits`. */
function choisis(constats: readonly Constat[], genre: GenreDeConstat, faits: Record<string, string> = {}): Constat[] {
  return constats.filter((constat) => genreDe(constat) === genre && Object.entries(faits).every(([nom, valeur]) => constat.faits[nom] === valeur));
}

interface Cas { readonly index: Index; readonly constats: readonly Constat[]; readonly attendu: Issue }

/** Les constats d'un genre sur un monde, et ce qu'ils désignent. */
function cas(
  c: Monde, genre: GenreDeConstat, controle: (catalogue: CatalogueDeReference) => readonly Constat[], attendu: Issue,
  faits: Record<string, string> = {}, architecture: 'ucm' | 'libre' = 'ucm',
): Cas {
  const { index, catalogue } = lire(c, architecture);
  return { index, constats: choisis(controle(catalogue), genre, faits), attendu };
}

const integrite = (catalogue: CatalogueDeReference): Constat[] => controlerLIntegriteUcm(catalogue, { ecriture: ECRITURE });

function paire(genre: GenreDeConstat, c: Monde, attendu: Issue): Cas {
  const choix = [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer' as const, exceptions: [] }];
  return cas(c, genre, (catalogue) => controlerLesPairesDeGroupes(catalogue, choix), attendu, {}, 'libre');
}

const styleDeTexte = (nom: string, plus: Partial<Extract<StyleLocalLu, { sorte: 'texte' }>>): StyleLocalLu => ({ sorte: 'texte', id: `S:${nom}`, nom, liees: [], ...plus });

function styles(genre: GenreDeConstat, lus: StyleLocalLu[]): Cas {
  const constats = controlerLesJeuxDeStyles(lus, { champs: ['taille'], espaces: false, exceptions: [] }, 'libre');
  return { index: lire(libre(), 'libre').index, constats: choisis(constats, genre), attendu: aucune('style-sans-variable') };
}

const COMPOSANT: ReleveDeComposant = {
  version: 1, jeu: { cle: 'Button', id: 'Button', nom: 'Button' }, proprietes: [
    { nom: 'Palette', type: 'VARIANT', valeurs: ['primary', 'secondary', 'tertiary'], defaut: 'primary' },
    { nom: 'Style', type: 'VARIANT', valeurs: ['contained'], defaut: 'contained' },
    { nom: 'State', type: 'VARIANT', valeurs: ['default'], defaut: 'default' },
  ], variants: [], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

/** Un fichier UCM dont `brands` lie `primary` à la palette `cobalt` de `primitives`, sauf les cellules de `sauf`. */
function liens(sauf: { absentes?: string[]; sansValeur?: string[]; fausse?: string; cobaltSans?: string } = {}): Monde {
  const c = constructeur('Liens');
  c.collection(BRANDS, 'brands', ['Marque A', 'Marque B']);
  c.collection('P', 'primitives', ['Mode']);
  for (const mode of ['light', 'dark']) {
    for (const cran of CRANS) {
      if (`${mode}/${cran}` !== sauf.cobaltSans) poser(c, 'P', `color/cobalt/${mode}/${cran}`, { Mode: BLEU });
    }
  }
  for (const mode of ['light', 'dark']) {
    for (const cran of CRANS) {
      const cellule = `${mode}/${cran}`;
      if (sauf.absentes?.includes(cellule) || cellule === sauf.cobaltSans) continue;
      const vise = alias(`P/color/cobalt/${mode}/${sauf.fausse === cellule ? 950 : cran}`);
      poser(c, BRANDS, `primary/${cellule}`, sauf.sansValeur?.includes(cellule) ? { 'Marque A': vise } : { 'Marque A': vise, 'Marque B': vise });
    }
  }
  return c;
}

const CAS: Readonly<Record<GenreDeConstat, () => Cas>> = {
  'jeux-identiques': () => {
    const liee = { champ: 'fontSize', variable: { id: 'v', cle: 'cle-v', nom: 'taille', collection: 'Mode', type: 'FLOAT' as const, distante: false } };
    return styles('jeux-identiques', ['A/titre', 'B/titre'].map((nom) => styleDeTexte(nom, { liees: ['fontSize'], liaisons: [liee], taille: 12, famille: 'Inter', graisse: 'Bold', interligne: { unite: 'AUTO' }, espacement: { unite: 'PERCENT', valeur: 0 }, espacementDesParagraphes: 0, retraitDesParagraphes: 0 })));
  },
  [GENRE_HORS_DU_GROUPE]: horsDuGroupe,
  'style-hors-du-jeu': () => styles('style-hors-du-jeu', [styleDeTexte('A/titre', { taille: 12 }), styleDeTexte('B/titre', { taille: 14 })]),
  'vocabulaire-du-nom': () => {
    const c = ucm();
    poser(c, THEME, 'primary/surfaces/default', { light: BLEU, dark: BLEU });
    return cas(c, 'vocabulaire-du-nom', controlerLeCatalogue, variables(vue(THEME, 'primary/surfaces/default')));
  },
  'alias-supprime': () => {
    const c = libre();
    poser(c, 'M', 'fond', { Light: alias('disparue'), Dark: BLEU });
    return cas(c, 'alias-supprime', controlerLesGenresPhysiques, variables(vue('M', 'fond', 'Light')), {}, 'libre');
  },
  'library-inactive': () => {
    const c = libre();
    poser(c, 'M', 'fond', { Light: BLEU, Dark: alias('loin') });
    c.manquee({ id: 'loin', genre: 'variable', issue: 'introuvable', message: '', depuis: 'M/fond' });
    const controle = (catalogue: CatalogueDeReference) => controlerLesGenresPhysiques({ ...catalogue, library: { cle: 'lib', nom: 'Bibliothèque' } });
    return cas(c, 'library-inactive', controle, variables(vue('M', 'fond', 'Dark')), {}, 'libre');
  },
  'sans-valeur-en-mode': () => {
    const c = libre();
    poser(c, 'M', 'fond', { Light: BLEU });
    return cas(c, 'sans-valeur-en-mode', controlerLesGenresPhysiques, variables(vue('M', 'fond', 'Dark')), {}, 'libre');
  },
  'valeur-vide': () => {
    const c = ucm();
    const anneau = (palette: string) => `Button/color/${palette}/contained/default/ring`;
    for (const palette of ['primary', 'secondary', 'tertiary']) poser(c, 'K', anneau(palette), { Mode: BLEU });
    const controle = (catalogue: CatalogueDeReference) => controlerLaStructure(COMPOSANT, {
      ...catalogue,
      variables: catalogue.variables.map((variable) => (variable.nom === anneau('primary') ? { ...variable, valeurs: { 'K:Mode': { valeur: null } } } : variable)),
    });
    return cas(c, 'valeur-vide', controle, variables(vue('K', anneau('primary'), 'Mode')));
  },
  doublons: () => {
    const c = ucm();
    for (const nom of ['radius/md', 'radius/lg']) poser(c, 'L', nom, { Mode: nombre(8) }, 'FLOAT');
    return cas(c, 'doublons', controlerLeCatalogue, variables(vue('L', 'radius/md', 'Mode'), vue('L', 'radius/lg', 'Mode')));
  },
  'couleur-sans-alias': () => {
    const c = ucm();
    poser(c, 'K', 'Button/color/primary/background', { Mode: BLEU });
    return cas(c, 'couleur-sans-alias', controlerLeCatalogue, variables(vue('K', 'Button/color/primary/background', 'Mode')));
  },
  'alias-attendu': () => {
    const c = libre();
    poser(c, 'Co', 'bleu', { Valeur: BLEU });
    poser(c, 'T', 'hors', { Fr: BLEU, En: BLEU });
    poser(c, 'M', 'lien', { Light: BLEU, Dark: alias('T/hors') });
    const controle = (catalogue: CatalogueDeReference) => controlerLesGenresPhysiques(catalogue, [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }]);
    return cas(c, 'alias-attendu', controle, variables(vue('M', 'lien', 'Light', 'Dark')), {}, 'libre');
  },
  'dossier-hors-regle': () => {
    const c = libre();
    poser(c, 'Co', 'bleu', { Valeur: BLEU });
    for (const rang of [1, 2, 3, 4]) poser(c, 'M', `fond/${rang}`, { Light: alias('Co/bleu'), Dark: alias('Co/bleu') });
    for (const rang of [1, 2, 3]) poser(c, 'M', `texte/${rang}`, { Light: BLEU, Dark: BLEU });
    const controle = (catalogue: CatalogueDeReference) => controlerLesGenresPhysiques(catalogue, [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }]);
    return cas(c, 'dossier-hors-regle', controle, variables(vue('M', 'texte/1'), vue('M', 'texte/2'), vue('M', 'texte/3')), {}, 'libre');
  },
  'mode-croise': () => {
    const c = libre();
    for (let rang = 1; rang <= 11; rang++) {
      for (const dossier of ['light', 'dark']) poser(c, 'Co', `${dossier}/ton-${rang}`, { Valeur: BLEU });
      poser(c, 'M', `bloc/ton-${rang}`, { Light: alias(`Co/light/ton-${rang}`), Dark: alias(`Co/${rang === 1 ? 'light' : 'dark'}/ton-${rang}`) });
    }
    return cas(c, 'mode-croise', controlerLesModesCroises, variables(vue('M', 'bloc/ton-1', 'Dark')), {}, 'libre');
  },
  'alias-entre-groupes': () => {
    const c = libre();
    poser(c, 'M', 'clair/fond', { Light: alias('M/sombre/fond'), Dark: BLEU });
    poser(c, 'M', 'sombre/fond', { Light: BLEU, Dark: BLEU });
    return paire('alias-entre-groupes', c, variables(vue('M', 'clair/fond')));
  },
  'nom-d-un-seul-cote': () => {
    const c = libre();
    for (const nom of ['clair/fond', 'clair/seul', 'sombre/fond']) poser(c, 'M', nom, { Light: BLEU, Dark: BLEU });
    return paire('nom-d-un-seul-cote', c, variables(vue('M', 'clair/seul')));
  },
  'dossier-d-un-seul-cote': () => {
    const c = libre();
    for (const nom of ['clair/fond', 'clair/bouton/a', 'clair/bouton/b', 'sombre/fond']) poser(c, 'M', nom, { Light: BLEU, Dark: BLEU });
    return paire('dossier-d-un-seul-cote', c, variables(vue('M', 'clair/bouton/a'), vue('M', 'clair/bouton/b')));
  },
  'texte-avec-espace': () => {
    const c = libre();
    poser(c, 'T', 'envoyer', { Fr: texte('Envoyer '), En: texte(' Send') }, 'STRING');
    const controle = (catalogue: CatalogueDeReference) => controlerLesEspaces(catalogue, { champs: [], espaces: true, exceptions: [] });
    return cas(c, 'texte-avec-espace', controle, variables(vue('T', 'envoyer', 'Fr', 'En')), {}, 'libre');
  },
  'couleur-transparente': () => {
    const c = libre();
    poser(c, 'M', 'bordure', { Light: couleur('#000000', 0), Dark: couleur('#000000', 0) });
    return cas(c, 'couleur-transparente', controlerLesCouleursTransparentes, variables(vue('M', 'bordure')), {}, 'libre');
  },
  'couleurs-confondues': () => {
    const c = libre();
    poser(c, 'M', 'carte/fond', { Light: couleur('#FFFFFF'), Dark: couleur('#000000') });
    poser(c, 'M', 'carte/texte', { Light: couleur('#000000'), Dark: couleur('#000000') });
    return cas(c, 'couleurs-confondues', controlerLesCouleursConfondues, variables(vue('M', 'carte/fond'), vue('M', 'carte/texte')), {}, 'libre');
  },
  'variable-absente': () => cas(theme(), 'variable-absente', integrite, variables(neuve(THEME, 'primary/surface/hover')), { variable: 'surface/hover' }),
  'cran-absent': () => cas(theme(ROLES, {}, [300]), 'cran-absent', integrite, variables(neuve(BRANDS, 'primary/light/300')), { rampe: 'primary/light' }),
  cran: () => {
    const c = theme(ROLES, { 'solid/hover': { light: alias(`${BRANDS}/primary/light/500`) } });
    return cas(c, 'cran', integrite, variables(vue(THEME, 'primary/solid/hover', 'light')));
  },
  couche: () => {
    const c = ucm();
    poser(c, 'P', 'color/cobalt/light/500', { Mode: BLEU });
    poser(c, 'K', 'Button/background', { Mode: alias('P/color/cobalt/light/500') });
    return cas(c, 'couche', integrite, variables(vue('K', 'Button/background', 'Mode')));
  },
  'valeur-directe': () => {
    const c = theme();
    return cas(c, 'valeur-directe', integrite, variables(vue(BRANDS, 'primary/light/100', 'Marque')), { variable: 'primary/light/100' });
  },
  'mode-du-theme': () => {
    const c = constructeur('Un mode');
    c.collection(THEME, 'theme', ['light']);
    poser(c, THEME, 'primary/solid/default', { light: BLEU });
    return cas(c, 'mode-du-theme', integrite, dossier(THEME, []));
  },
  type: () => {
    const c = ucm();
    poser(c, THEME, 'primary/solid/default', { light: nombre(4), dark: nombre(4) }, 'FLOAT');
    return cas(c, 'type', integrite, variables(vue(THEME, 'primary/solid/default')));
  },
  'mal-rangee': () => {
    const c = theme();
    poser(c, BRANDS, 'secondary/solid/default', { Marque: BLEU });
    return cas(c, 'mal-rangee', integrite, variables(vue(BRANDS, 'secondary/solid/default')));
  },
  'variable-inconnue': () => {
    const c = theme(['solid/hover', 'solid/pressed', 'surface/default']);
    poser(c, THEME, 'primary/solid/deault', { light: cible('solid/default', 'light'), dark: cible('solid/default', 'dark') });
    return cas(c, 'variable-inconnue', integrite, variables(vue(THEME, 'primary/solid/deault')));
  },
  'rampe-autre-palette': () => {
    const c = theme(ROLES, { 'surface/default': { light: alias(`${BRANDS}/secondary/light/100`) } });
    rampe(c, BRANDS, 'secondary/light', 'Marque');
    return cas(c, 'rampe-autre-palette', integrite, variables(vue(THEME, 'primary/surface/default', 'light')));
  },
  'branche-de-mode': () => {
    const c = ucm();
    poser(c, BRANDS, 'primary/dark/700', { Marque: BLEU });
    poser(c, THEME, 'primary/solid/default', { light: alias(`${BRANDS}/primary/dark/700`) });
    return cas(c, 'branche-de-mode', controlerLeCatalogue, variables(vue(THEME, 'primary/solid/default', 'light')));
  },
  'sens-partage': () => {
    const c = theme(ROLES, { 'solid/hover': { light: cible('solid/hover', 'light', 'inverse') } });
    return cas(c, 'sens-partage', integrite, dossier(THEME, ['primary'], 'light'), { mode: 'light' });
  },
  'theme-en-double': () => {
    const c = theme();
    c.collection('C:2', 'theme (2)', ['light', 'dark']);
    return cas(c, 'theme-en-double', integrite, dossier('C:2', []));
  },
  'role-en-double': () => {
    const c = theme();
    poser(c, THEME, 'primary/Solid/Default', { light: cible('solid/default', 'light'), dark: cible('solid/default', 'dark') });
    return cas(c, 'role-en-double', integrite, variables(vue(THEME, 'primary/solid/default'), vue(THEME, 'primary/Solid/Default')));
  },
  'cible-inaccessible': () => {
    const c = libre();
    c.collection('R', 'Distante', ['Valeur'], { distante: true });
    poser(c, 'R', 'loin', { Valeur: BLEU });
    poser(c, 'M', 'deux', { Light: alias('R/loin'), Dark: alias('R/loin') });
    poser(c, 'M', 'un', { Light: alias('R/loin'), Dark: BLEU });
    const controle = (catalogue: CatalogueDeReference) => controlerLesGenresPhysiques({
      ...catalogue, variables: catalogue.variables.map((variable) => (variable.nom === 'loin' ? { ...variable, etat: 'inaccessible' as const } : variable)),
    });
    return cas(c, 'cible-inaccessible', controle, variables(vue('M', 'deux', 'Light', 'Dark'), vue('M', 'un', 'Light')), {}, 'libre');
  },
  'theme-non-reconnu': () => {
    const c = constructeur('Sans thème');
    c.collection(BRANDS, 'brands', ['Marque']);
    return cas(c, 'theme-non-reconnu', integrite, aucune('sans-carte'));
  },
  scopes: () => {
    const c = ucm();
    poser(c, 'P', 'color/cobalt/light/500', { Mode: BLEU });
    poser(c, THEME, 'primary/solid/default', { light: BLEU, dark: BLEU });
    const controle = (catalogue: CatalogueDeReference) => [...controlerLeCatalogue(catalogue), ...integrite(catalogue)];
    return cas(c, 'scopes', controle, variables(vue(THEME, 'primary/solid/default'), vue('P', 'color/cobalt/light/500')));
  },
  'lien-manquant': () => cas(liens({ sansValeur: ['light/100'] }), 'lien-manquant', integrite, variables(vue(BRANDS, 'primary/light/100', 'Marque B')), { groupe: 'primary' }),
  'lien-a-corriger': () => cas(liens({ fausse: 'light/100' }), 'lien-a-corriger', integrite, variables(vue(BRANDS, 'primary/light/100', 'Marque A', 'Marque B'))),
  'palette-a-choisir': () => {
    const c = liens();
    poser(c, BRANDS, 'secondary/light/100', {});
    return cas(c, 'palette-a-choisir', integrite, dossier(BRANDS, ['secondary'], 'Marque A'), { groupe: 'secondary', mode: 'Marque A' });
  },
  'charte-a-choisir': () => {
    const c = liens();
    poser(c, BRANDS, 'identity/primary', { 'Marque B': alias('P/color/cobalt/light/600') });
    return cas(c, 'charte-a-choisir', integrite, variables(vue(BRANDS, 'identity/primary', 'Marque A')));
  },
  'rampe-a-completer': () => cas(liens({ cobaltSans: 'dark/700' }), 'rampe-a-completer', integrite, dossier('P', ['color', 'cobalt']), { palette: 'cobalt' }),
  'alias-de-composant': () => {
    const c = ucm();
    poser(c, 'P', 'Dimension/20', { Mode: nombre(20) }, 'FLOAT');
    poser(c, 'L', 'Sizing/5', { Mode: alias('P/Dimension/20') }, 'FLOAT');
    poser(c, 'K', 'Button/size/height', { Mode: alias('P/Dimension/20') }, 'FLOAT');
    return cas(c, 'alias-de-composant', controlerLesAliasDesComposants, variables(vue('K', 'Button/size/height', 'Mode')));
  },
};

test('chaque genre de constat a son cas', () => {
  assert.deepEqual([...GENRES_DECLARES, 'valeur-vide' as const, 'doublons' as const].filter((genre) => !(genre in CAS)), []);
});

for (const [genre, batir] of Object.entries(CAS)) {
  test(`${genre} désigne l’endroit où le designer agit`, () => {
    const { index, constats, attendu } = batir();
    assert.ok(constats.length > 0, 'le contrôle du kit ne rend aucun constat de ce genre');
    assert.deepEqual(designationDesConstats(constats, index), attendu);
  });
}

// ---------- Les formes que la section 4 distingue ----------

test('sans écriture choisie, un rôle absent désigne le dossier existant le plus proche', () => {
  const { index, catalogue } = lire(theme());
  const constats = controlerLIntegriteUcm(catalogue);
  assert.deepEqual(designationDesConstats(choisis(constats, 'variable-absente', { variable: 'surface/hover' }), index), dossier(THEME, ['primary', 'surface']));
  assert.deepEqual(designationDesConstats(choisis(constats, 'variable-absente', { variable: 'page/border' }), index), dossier(THEME, ['primary']));
});

test('un dossier que le fichier préfixe du nom de sa collection garde ce préfixe', () => {
  const c = ucm();
  rampe(c, BRANDS, 'brands/primary/light', 'Marque', [300]);
  rampe(c, BRANDS, 'brands/primary/dark', 'Marque');
  for (const role of ROLES) {
    const vise = (mode: 'light' | 'dark') => alias(`${BRANDS}/brands/primary/${mode}/${String(cranDeLaVariable(role, mode, mode === 'light' ? 'normal' : 'inverse'))}`);
    poser(c, THEME, `theme/primary/${role}`, { light: vise('light'), dark: vise('dark') });
  }
  const { index, catalogue } = lire(c);
  assert.deepEqual(designationDesConstats(choisis(integrite(catalogue), 'cran-absent'), index), variables(neuve(BRANDS, 'brands/primary/light/300')));
  assert.deepEqual(designationDesConstats(choisis(controlerLIntegriteUcm(catalogue), 'variable-absente', { variable: 'page/border' }), index), dossier(THEME, ['theme', 'primary']));
});

test('un lien à créer désigne la variable à son nom, et sans écriture son dossier', () => {
  const { index, catalogue } = lire(liens({ absentes: ['dark/700'] }));
  const faits = { variable: 'primary/dark/700' };
  assert.deepEqual(designationDesConstats(choisis(integrite(catalogue), 'lien-manquant', faits), index), variables(neuve(BRANDS, 'primary/dark/700')));
  assert.deepEqual(designationDesConstats(choisis(controlerLIntegriteUcm(catalogue), 'lien-manquant', faits), index), dossier(BRANDS, ['primary', 'dark']));
});

test('une variable créée depuis l’analyse prend son identifiant', () => {
  const { catalogue } = lire(liens({ absentes: ['dark/700'] }));
  const apres = lire(liens()).index;
  for (const constats of [integrite(catalogue), controlerLIntegriteUcm(catalogue)]) {
    assert.deepEqual(designationDesConstats(choisis(constats, 'lien-manquant', { variable: 'primary/dark/700' }), apres), variables(vue(BRANDS, 'primary/dark/700')));
  }
});

test('la couleur de charte absente désigne le dossier `identity` avec son mode, sinon la collection', () => {
  const sans = lire(liens());
  const constats = choisis(integrite(sans.catalogue), 'charte-a-choisir', { mode: 'Marque A' });
  assert.deepEqual(designationDesConstats(constats, sans.index), dossier(BRANDS, [], 'Marque A'));
  const c = liens();
  poser(c, BRANDS, 'identity/secondary', { 'Marque A': BLEU });
  assert.deepEqual(designationDesConstats(constats, lire(c).index), dossier(BRANDS, ['identity'], 'Marque A'));
});

test('une palette à créer désigne le dossier de son groupe dans la collection qui l’attend', () => {
  const c = liens();
  c.collection('U', 'utility', ['Mode']);
  poser(c, 'U', 'success/soft/light/100', {});
  const { index, catalogue } = lire(c);
  const constats = choisis(integrite(catalogue), 'rampe-a-completer', { groupe: 'success', manque: 'palette' });
  assert.deepEqual(designationDesConstats(constats, index), dossier('U', ['success'], 'Mode'));
});

test('une rampe portée par `brands` et `utility` désigne la collection que le constat nomme, sinon rien', () => {
  const c = theme(ROLES, {}, [300]);
  rampe(c, 'U', 'primary/light', 'Mode');
  const { index, catalogue } = lire(c);
  const constats = choisis(integrite(catalogue), 'cran-absent', { rampe: 'primary/light' });
  assert.deepEqual(designationDesConstats(constats, index), variables(neuve(BRANDS, 'primary/light/300')));
  const sansCollection = constats.map((constat) => { const { cleDeCollection: _, ...faits } = constat.faits; return { ...constat, faits }; });
  assert.deepEqual(designationDesConstats(sansCollection, index), aucune('introuvable'));
  assert.deepEqual(designationDesConstats(constats.map((constat) => ({ ...constat, faits: { ...constat.faits, cleDeCollection: 'disparue' } })), index), aucune('introuvable'));
});

test('le dossier des couleurs de `primitives` se reconnaît sous l’écriture du fichier', () => {
  const c = constructeur('Palettes en Colors');
  c.collection(BRANDS, 'brands', ['Marque']);
  c.collection('P', 'primitives', ['Mode']);
  for (const mode of ['light', 'dark']) {
    for (const cran of CRANS) {
      if (`${mode}/${cran}` !== 'dark/700') poser(c, 'P', `Colors/cobalt/${mode}/${cran}`, { Mode: BLEU });
      poser(c, BRANDS, `primary/${mode}/${cran}`, `${mode}/${cran}` === 'dark/700' ? {} : { Marque: alias(`P/Colors/cobalt/${mode}/${cran}`) });
    }
  }
  const { index, catalogue } = lire(c);
  const constats = choisis(integrite(catalogue), 'rampe-a-completer', { palette: 'cobalt' });
  assert.ok(constats.length > 0, 'le contrôle du kit ne rend aucune palette à compléter');
  assert.deepEqual(designationDesConstats(constats, index), dossier('P', ['Colors', 'cobalt']));
});

// ---------- La réunion et les cas limites ----------

const sansValeur = (c: Monde): Constat[] => choisis(controlerLesGenresPhysiques(lire(c, 'libre').catalogue), 'sans-valeur-en-mode');

test('une variable citée deux fois a une entrée, ses modes dans l’ordre de la collection, les variables dans l’ordre du relevé', () => {
  const c = libre();
  poser(c, 'M', 'a', {});
  poser(c, 'M', 'b', { Light: BLEU });
  const constats = sansValeur(c);
  assert.equal(constats.length, 3);
  assert.deepEqual(designationDesConstats([...constats].reverse(), lire(c, 'libre').index), variables(vue('M', 'a', 'Light', 'Dark'), vue('M', 'b', 'Dark')));
});

test('les variables absentes suivent les présentes de leur collection', () => {
  const c = theme(ROLES, { 'solid/hover': { light: alias(`${BRANDS}/primary/light/500`) } });
  const { index, catalogue } = lire(c);
  const lus = integrite(catalogue);
  const constats = [...choisis(lus, 'variable-absente', { variable: 'surface/hover' }), ...choisis(lus, 'cran')];
  assert.deepEqual(designationDesConstats(constats, index), variables(vue(THEME, 'primary/solid/hover', 'light'), neuve(THEME, 'primary/surface/hover')));
});

test('des variables et un dossier gardent les variables ; deux dossiers différents n’en désignent aucun', () => {
  const c = theme(ROLES, { 'solid/hover': { light: cible('solid/hover', 'light', 'inverse') } });
  c.collection('C:2', 'theme (2)', ['light', 'dark']);
  const { index, catalogue } = lire(c);
  const lus = integrite(catalogue);
  const sens = choisis(lus, 'sens-partage', { mode: 'light' });
  const copie = choisis(lus, 'theme-en-double');
  const absent = choisis(lus, 'variable-absente', { variable: 'surface/hover', groupe: 'primary' });
  assert.equal(designationDesConstats([...sens, ...absent], index).sorte, 'variables');
  assert.deepEqual(designationDesConstats([...sens, ...copie], index), aucune('introuvable'));
  assert.deepEqual(designationDesConstats([...sens, ...sens], index), dossier(THEME, ['primary'], 'light'));
  assert.deepEqual(designationDesConstats([], index), aucune('sans-carte'));
});

test('une variable supprimée depuis l’analyse sort de la carte ; sans aucune, la désignation est introuvable', () => {
  const avant = libre();
  poser(avant, 'M', 'a', { Light: BLEU });
  poser(avant, 'M', 'b', { Light: BLEU });
  const constats = sansValeur(avant);
  const apres = libre();
  poser(apres, 'M', 'b', { Light: BLEU });
  assert.deepEqual(designationDesConstats(constats, lire(apres, 'libre').index), variables(vue('M', 'b', 'Dark')));
  assert.deepEqual(designationDesConstats(constats, lire(libre(), 'libre').index), aucune('introuvable'));
});

test('un mode supprimé depuis l’analyse laisse la variable sans mode', () => {
  const avant = libre();
  poser(avant, 'M', 'a', { Light: BLEU });
  const apres = constructeur('Un mode de moins');
  apres.collection('M', 'Mode', ['Light']);
  poser(apres, 'M', 'a', { Light: BLEU });
  assert.deepEqual(designationDesConstats(sansValeur(avant), lire(apres, 'libre').index), variables(vue('M', 'a')));
});

test('deux variables de même nom : la clé désigne la bonne, un nom seul n’en désigne aucune', () => {
  const c = libre();
  poser(c, 'M', 'fond', { Light: BLEU });
  poser(c, 'Co', 'fond', { Valeur: BLEU });
  const [constat] = sansValeur(c);
  const { index } = lire(c, 'libre');
  assert.deepEqual(designationDesConstats([constat], index), variables(vue('M', 'fond', 'Dark')));
  const { cle: _, ...sansCle } = constat.faits;
  assert.deepEqual(designationDesConstats([{ ...constat, faits: sansCle }], index), aucune('introuvable'));
  assert.deepEqual(designationDesConstats([{ ...constat, faits: { ...sansCle, collection: 'Mode' } }], index), variables(vue('M', 'fond', 'Dark')));
});

test('sans identifiant, deux modes de même nom ne désignent aucun mode', () => {
  const c = constructeur('Modes homonymes');
  c.collection('M', 'Mode', ['Light', 'Dark']);
  poser(c, 'M', 'a', { Light: BLEU });
  const releve = c.releve();
  const homonymes = indexer({ ...releve, collections: releve.collections.map((collection) => ({ ...collection, modes: collection.modes.map((mode) => ({ ...mode, nom: 'Dark' })) })) });
  const [constat] = sansValeur(c);
  const { idDuMode: _, ...sansIdentifiant } = constat.faits;
  assert.deepEqual(designationDesConstats([constat], homonymes), variables(vue('M', 'a', 'Dark')));
  assert.deepEqual(designationDesConstats([{ ...constat, faits: sansIdentifiant }], homonymes), variables(vue('M', 'a')));
});

test('un alias de composant garde son mode quand deux modes portent le même nom', () => {
  const c = ucm();
  poser(c, 'P', 'Dimension/20', { Mode: nombre(20) }, 'FLOAT');
  poser(c, 'L', 'Sizing/5', { Mode: alias('P/Dimension/20') }, 'FLOAT');
  c.collection('K2', 'components', ['Compact', 'Large']);
  poser(c, 'K2', 'Button/size/height', { Compact: alias('P/Dimension/20'), Large: alias('L/Sizing/5') }, 'FLOAT');
  const { catalogue } = lire(c);
  const [constat] = controlerLesAliasDesComposants(catalogue);
  assert.ok(constat);
  const releve = c.releve();
  const homonymes = indexer({ ...releve, collections: releve.collections.map((collection) => (collection.id === 'K2'
    ? { ...collection, modes: collection.modes.map((mode) => ({ ...mode, nom: 'Compact' })) } : collection)) });
  const memeNom = { ...constat, faits: { ...constat.faits, mode: 'Compact' } };
  assert.deepEqual(designationDesConstats([memeNom], homonymes), variables(vue('K2', 'Button/size/height', 'Compact')));
});

test('la variable d’une library se désigne par sa clé', () => {
  const c = libre();
  c.collection('R', 'Distante', ['Valeur', 'Autre'], { distante: true });
  poser(c, 'R', 'loin', { Valeur: BLEU });
  assert.deepEqual(designationDesConstats(sansValeur(c), lire(c, 'libre').index), variables(vue('R', 'loin', 'Autre')));
});
