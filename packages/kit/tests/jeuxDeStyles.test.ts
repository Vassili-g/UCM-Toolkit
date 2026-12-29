/**
 * P46, lot 5.14 : les jeux de styles de la déclaration E. Des styles de texte dont le nom ne diffère que par un dossier (`Bureau/Titre/Grand`,
 * `Tablette/Titre/Grand`) forment un jeu ; le designer coche les champs qui restent identiques dans chaque jeu, et la règle des espaces juge
 * les textes des variables. Dossiers, styles et variables inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CHAMPS_DES_STYLES } from '../src/referentiel/architecture.js';
import {
  ajouterUneExceptionDeJeu, CHAMPS_DE_JEU, estUnEcartGarde, retirerUneExceptionDeJeu, compterLesChamps, compterLesEspaces, controlerLesEspaces, controlerLesJeuxDeStyles, jeuxDeStyles, jeuxProposes,
  lireLeChoixDesJeux, texteDuChoixDesJeux, type CatalogueDeReference, type ChoixDesJeux, type LiaisonDeStyle, type StyleDeTexteLu, type StyleLocalLu,
} from '../src/controles/index.js';

const style = (nom: string, plus: Partial<StyleDeTexteLu> = {}): StyleDeTexteLu => ({
  sorte: 'texte', id: `S:${nom}`, nom, famille: 'Inter', graisse: 'Bold', taille: 16, interligne: { unite: 'PIXELS', valeur: 24 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [], ...plus,
});
const liaison = (champ: string, cle: string, nom: string): LiaisonDeStyle => ({ champ, variable: { id: `VariableID:${cle}`, cle, nom, collection: 'Texte', type: 'STRING', distante: false } });
const graisseLiee = (cle: string, nom: string): Partial<StyleDeTexteLu> => ({ liees: ['fontStyle'], liaisons: [liaison('fontStyle', cle, nom)] });
const ombre = (nom: string): StyleLocalLu => ({ sorte: 'ombre', id: `O:${nom}`, nom, effets: [] });

const DOSSIERS = ['Bureau', 'Tablette', 'Mobile'];
const dansChaqueDossier = (nom: string, plus: (dossier: string) => Partial<StyleDeTexteLu> = () => ({})): StyleDeTexteLu[] => DOSSIERS.map((dossier) => style(`${dossier}/${nom}`, plus(dossier)));
const choix = (plus: Partial<ChoixDesJeux> = {}): ChoixDesJeux => ({ champs: [], espaces: false, exceptions: [], ...plus });

// ---------- La formation ----------

test('trois dossiers de trois styles forment trois jeux de trois styles', () => {
  const jeux = jeuxDeStyles([...dansChaqueDossier('Titre/Grand'), ...dansChaqueDossier('Titre/Moyen'), ...dansChaqueDossier('Corps/Normal')]);
  assert.deepEqual(jeux.map(({ nom, dossiers, styles }) => [nom, dossiers, styles.length]), [
    ['Titre/Grand', DOSSIERS, 3], ['Titre/Moyen', DOSSIERS, 3], ['Corps/Normal', DOSSIERS, 3],
  ]);
});

test('un style présent dans deux dossiers seulement forme un jeu de deux, et un style seul ne forme aucun jeu', () => {
  const jeux = jeuxDeStyles([...dansChaqueDossier('Titre/Grand'), style('Bureau/Corps/Normal'), style('Tablette/Corps/Normal'), style('Legende')]);
  assert.deepEqual(jeux.map(({ nom, dossiers, styles }) => [nom, dossiers, styles.length]), [['Titre/Grand', DOSSIERS, 3], ['Corps/Normal', ['Bureau', 'Tablette'], 2]]);
  assert.deepEqual(jeuxDeStyles([style('Legende'), style('Bureau/Legende')]), []);
  assert.deepEqual(jeuxDeStyles([style('Legende')]), []);
});

test('deux rangs de dossier qui forment des jeux : celui qui couvre le plus de styles l’emporte, et un style n’entre que dans un jeu', () => {
  const jeux = jeuxDeStyles([...dansChaqueDossier('Titre/Grand'), style('Bureau/Corps/Grand')]);
  assert.deepEqual(jeux.map(({ nom, dossiers }) => [nom, dossiers]), [['Titre/Grand', DOSSIERS]]);
  const parRang = jeuxDeStyles([style('Titre/Bureau/Grand'), style('Titre/Mobile/Grand'), style('Titre/Tablette/Grand'), style('Corps/Bureau/Grand')]);
  assert.deepEqual(parRang.map(({ nom, dossiers }) => [nom, dossiers]), [['Titre/Grand', ['Bureau', 'Mobile', 'Tablette']]]);
});

test('un segment commun à tous les styles ne forme aucun jeu', () => {
  assert.deepEqual(jeuxDeStyles([style('Texte/Titre'), style('Texte/Corps'), style('Texte/Legende')]), []);
});

test('un style d’ombre n’entre dans aucun jeu', () => {
  const jeux = jeuxDeStyles([...dansChaqueDossier('Titre/Grand'), ombre('Bureau/Carte/Haute'), ombre('Tablette/Carte/Haute')]);
  assert.deepEqual(jeux.map(({ nom }) => nom), ['Titre/Grand']);
  assert.deepEqual(jeuxDeStyles([ombre('Bureau/Carte/Haute'), ombre('Tablette/Carte/Haute')]), []);
});

test('les champs de jeu sont ceux du référentiel pour un style de texte', () => {
  const du = (champ: string) => CHAMPS_DES_STYLES.texte.some((definition) => definition.champ === champ);
  assert.equal(CHAMPS_DE_JEU.length, CHAMPS_DES_STYLES.texte.length);
  assert.deepEqual(CHAMPS_DE_JEU.map(({ champ }) => du(champ)), CHAMPS_DE_JEU.map(() => true));
  assert.deepEqual(CHAMPS_DE_JEU.map(({ cle }) => cle), ['famille', 'graisse', 'taille', 'interligne', 'espacement', 'espacement-des-paragraphes', 'retrait-des-paragraphes']);
});

// ---------- Le compte ----------

/** Trois jeux : la graisse de Titre/Grand est liée à Texte/graisse/medium à Tablette, et à Texte/graisse/bold ailleurs ; la taille de Corps/Normal change à Mobile. */
const troisJeux = (): StyleDeTexteLu[] => [
  ...dansChaqueDossier('Titre/Grand', (dossier) => graisseLiee(dossier === 'Tablette' ? 'k-medium' : 'k-bold', dossier === 'Tablette' ? 'graisse/medium' : 'graisse/bold')),
  ...dansChaqueDossier('Titre/Moyen', () => graisseLiee('k-bold', 'graisse/bold')),
  ...dansChaqueDossier('Corps/Normal', (dossier) => ({ ...graisseLiee('k-bold', 'graisse/bold'), taille: dossier === 'Mobile' ? 14 : 16 })),
];

test('chaque champ compte les jeux où il est identique, un champ lié se comparant par sa variable', () => {
  const compte = (champ: string) => compterLesChamps(jeuxDeStyles(troisJeux())).find((entree) => entree.cle === champ);
  assert.deepEqual(compte('graisse'), { cle: 'graisse', identiques: 2, differents: 1, sur: 3 });
  assert.deepEqual(compte('famille'), { cle: 'famille', identiques: 3, differents: 0, sur: 3 });
  assert.deepEqual(compte('taille'), { cle: 'taille', identiques: 2, differents: 1, sur: 3 });
  assert.deepEqual(compterLesChamps(jeuxDeStyles(troisJeux())).map(({ cle }) => cle), CHAMPS_DE_JEU.map(({ cle }) => cle));
  assert.deepEqual(compterLesChamps([]).map(({ identiques, sur }) => [identiques, sur]), CHAMPS_DE_JEU.map(() => [0, 0]));
});

test('un champ lié dans un style et en dur dans un autre est différent ; deux styles liés à la même variable sont identiques', () => {
  const jeux = jeuxDeStyles([style('Bureau/Titre/Grand', graisseLiee('k-bold', 'graisse/bold')), style('Mobile/Titre/Grand')]);
  assert.equal(compterLesChamps(jeux).find(({ cle }) => cle === 'graisse')!.identiques, 0);
  const liees = jeuxDeStyles([style('Bureau/Titre/Grand', graisseLiee('k-bold', 'graisse/bold')), style('Mobile/Titre/Grand', graisseLiee('k-bold', 'graisse/bold'))]);
  assert.equal(compterLesChamps(liees).find(({ cle }) => cle === 'graisse')!.identiques, 1);
});

test('une valeur illisible ne compte ni identique ni différente, comme le contrôle qui ne la juge pas', () => {
  const jeux = jeuxDeStyles([style('Bureau/Titre/Grand'), style('Mobile/Titre/Grand', { taille: undefined })]);
  const compte = compterLesChamps(jeux).find(({ cle }) => cle === 'taille')!;
  assert.deepEqual([compte.identiques, compte.differents], [0, 0]);
});

test('les longueurs et les pourcentages se comparent comme C95 : par leur mesure en pixels', () => {
  const pixels = style('Bureau/Titre/Grand', { interligne: { unite: 'PIXELS', valeur: 24 } });
  const pourcent = style('Mobile/Titre/Grand', { interligne: { unite: 'PERCENT', valeur: 150 } });
  assert.equal(compterLesChamps(jeuxDeStyles([pixels, pourcent])).find(({ cle }) => cle === 'interligne')!.identiques, 1);
  const autre = style('Mobile/Titre/Grand', { interligne: { unite: 'PERCENT', valeur: 140 } });
  assert.equal(compterLesChamps(jeuxDeStyles([pixels, autre])).find(({ cle }) => cle === 'interligne')!.identiques, 0);
  const zero = style('Mobile/Titre/Grand', { espacement: { unite: 'PIXELS', valeur: -0.5 } });
  assert.equal(compterLesChamps(jeuxDeStyles([pixels, zero])).find(({ cle }) => cle === 'espacement')!.identiques, 0);
});

test('deux pourcentages se comparent en pourcentage, quelle que soit la taille de chaque style (P46 6.1, L6)', () => {
  const a2 = (nom: string, taille: number, valeur = -2): StyleDeTexteLu => style(nom, { taille, espacement: { unite: 'PERCENT', valeur } });
  const jeux = jeuxDeStyles([a2('Bureau/Titre/Grand', 40), a2('Tablette/Titre/Grand', 36), a2('Mobile/Titre/Grand', 32)]);
  assert.equal(compterLesChamps(jeux).find(({ cle }) => cle === 'espacement')!.identiques, 1);
  assert.equal(controlerLesJeuxDeStyles([a2('Bureau/Titre/Grand', 40), a2('Tablette/Titre/Grand', 36), a2('Mobile/Titre/Grand', 32)], choix({ champs: ['espacement'] })).length, 0);
  const ecart = controlerLesJeuxDeStyles([a2('Bureau/Titre/Grand', 40), a2('Tablette/Titre/Grand', 36), a2('Mobile/Titre/Grand', 32, 0)], choix({ champs: ['espacement'] }));
  assert.deepEqual(ecart.map(({ faits }) => [faits?.style, faits?.nature, faits?.valeur, faits?.natureDesAutres, faits?.valeurDesAutres]), [['Mobile/Titre/Grand', '%', 0, '%', -2]]);
});

test('un jeu propose son nom, ses dossiers, ses styles et ses différences gardées', () => {
  const exceptions = [{ style: 'Tablette/Titre/Grand', champ: 'graisse' as const }, { style: 'Bureau/Titre/Moyen', champ: 'taille' as const }, { variable: 'Textes/Contenu/bouton/envoyer', mode: 'Clair' }];
  assert.deepEqual(jeuxProposes(jeuxDeStyles(troisJeux()), choix({ exceptions })).map(({ nom, dossiers, nombre, gardees }) => [nom, dossiers.length, nombre, gardees]), [
    ['Titre/Grand', 3, 3, 1], ['Titre/Moyen', 3, 3, 1], ['Corps/Normal', 3, 3, 0],
  ]);
});

// ---------- Les constats d'un jeu ----------

const constatsDe = (styles: readonly StyleLocalLu[], plus: Partial<ChoixDesJeux>) => controlerLesJeuxDeStyles(styles, choix(plus));

const dossiersDuLot = ['Petit', 'Moyen', 'Grand'];
const jeuDuLot = (plus: (rang: number) => Partial<StyleDeTexteLu>) => dossiersDuLot.map((dossier, rang) => style(`${dossier}/Titre/Fort`, plus(rang)));

test('R10 propose la variable commune des deux autres styles sans changer le type verifier', () => {
  const [constat] = constatsDe(jeuDuLot(rang => graisseLiee(rang === 0 ? 'moyenne' : 'forte', `Graisses/${rang === 0 ? 'moyenne' : 'forte'}`)), { champs: ['graisse'] });
  assert.equal(constat.type, 'verifier');
  assert.equal(constat.correction?.sorte, 'liaison');
  assert.equal(constat.correction?.apres.cle, 'forte');
  assert.deepEqual(constat.correction?.cible, { style: 'S:Petit/Titre/Fort', champ: 'fontStyle' });
  assert.equal(constat.correction?.aRelire.avant, 'VariableID:moyenne');
  assert.notEqual(constat.faits.valeurs, 'egales');
});

test('R10 propose moins deux pour cent avec son unité', () => {
  const [constat] = constatsDe(jeuDuLot(rang => ({ espacement: { unite: rang === 0 ? 'PIXELS' : 'PERCENT', valeur: rang === 0 ? 0 : -2 } })), { champs: ['espacement'] });
  assert.deepEqual(constat.correction?.apres.valeurDeStyle, { unit: 'PERCENT', value: -2 });
  assert.deepEqual(constat.correction?.aRelire.valeurDeStyle, { unit: 'PIXELS', value: 0 });
  assert.equal(constat.correction?.aRelire.avant, null);
  assert.notEqual(constat.faits.valeurs, 'egales');
});

test('R10 propose une liaison quand le style divergent porte une valeur saisie', () => {
  const [constat] = constatsDe(jeuDuLot(rang => rang === 0 ? {} : { liees: ['letterSpacing'], liaisons: [{ champ: 'letterSpacing', variable: { id: 'V:serre', cle: 'serre', nom: 'Espacements/serré', collection: 'Texte', type: 'FLOAT', distante: false } }] }), { champs: ['espacement'] });
  assert.equal(constat.correction?.apres.cle, 'serre');
  assert.equal(constat.correction?.aRelire.avant, null);
  assert.deepEqual(constat.correction?.aRelire.valeurDeStyle, { unit: 'PIXELS', value: 0 });
});

test('R10 ne propose aucune correction quand les trois styles diffèrent', () => {
  const constats = constatsDe(jeuDuLot(rang => ({ taille: 12 + rang })), { champs: ['taille'] });
  assert.equal(constats.length, 3);
  assert.ok(constats.every(constat => constat.correction === undefined));
});

test('Graisse cochée : le style Medium reçoit la carte, les deux autres rien', () => {
  const [carte, ...autres] = constatsDe(troisJeux(), { champs: ['graisse'] });
  assert.equal(autres.length, 0);
  assert.deepEqual([carte.code, carte.type, carte.famille, carte.faits.genre, carte.faits.style, carte.faits.jeu, carte.faits.champ], ['C63', 'verifier', 'liaisons', 'style-hors-du-jeu', 'Tablette/Titre/Grand', 'Titre/Grand', 'graisse']);
  assert.deepEqual([carte.faits.nature, carte.faits.valeur, carte.faits.autresDAccord, carte.faits.natureDesAutres, carte.faits.valeurDesAutres], ['lie', 'Texte/graisse/medium', 'oui', 'lie', 'Texte/graisse/bold']);
  assert.equal(carte.correction?.apres.cle, 'k-bold');
  assert.equal(carte.question, undefined);
});

test('une valeur en dur dit sa valeur, son unité, et celle des autres styles', () => {
  const styles = dansChaqueDossier('Titre/Grand', (dossier) => ({ graisse: dossier === 'Tablette' ? 'Regular' : 'Bold' }));
  const [carte, ...autres] = constatsDe(styles, { champs: ['graisse'] });
  assert.equal(autres.length, 0);
  assert.deepEqual([carte.faits.nature, carte.faits.valeur, carte.faits.autresDAccord, carte.faits.natureDesAutres, carte.faits.valeurDesAutres], ['texte', 'Regular', 'oui', 'texte', 'Bold']);
  const tailles = constatsDe(dansChaqueDossier('Titre/Grand', (dossier) => ({ taille: dossier === 'Mobile' ? 14 : 16 })), { champs: ['taille'] });
  assert.deepEqual(tailles.map(({ faits }) => [faits.style, faits.nature, faits.valeur, faits.valeurDesAutres]), [['Mobile/Titre/Grand', 'px', 14, 16]]);
});

test('trois valeurs différentes dans un jeu donnent trois cartes, sans côté juste', () => {
  const graisses = ['Bold', 'Medium', 'Regular'];
  const styles = DOSSIERS.map((dossier, rang) => style(`${dossier}/Titre/Grand`, { graisse: graisses[rang] }));
  const constats = constatsDe(styles, { champs: ['graisse'] });
  assert.deepEqual(constats.map(({ faits }) => [faits.style, faits.valeur, faits.autresDAccord]), [['Bureau/Titre/Grand', 'Bold', 'non'], ['Tablette/Titre/Grand', 'Medium', 'non'], ['Mobile/Titre/Grand', 'Regular', 'non']]);
  assert.equal(constats.every(({ faits }) => faits.valeurDesAutres === undefined), true);
});

test('deux styles qui diffèrent reçoivent chacun leur carte', () => {
  const constats = constatsDe([style('Bureau/Titre/Grand'), style('Mobile/Titre/Grand', { graisse: 'Regular' })], { champs: ['graisse'] });
  assert.deepEqual(constats.map(({ faits }) => [faits.style, faits.valeur, faits.valeurDesAutres]), [['Bureau/Titre/Grand', 'Bold', 'Regular'], ['Mobile/Titre/Grand', 'Regular', 'Bold']]);
});

test('une exception rangée retire la carte, et sans case cochée aucun constat ne sort', () => {
  assert.deepEqual(constatsDe(troisJeux(), { champs: ['graisse'], exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }] }), []);
  assert.deepEqual(constatsDe(troisJeux(), { champs: [] }), []);
  assert.equal(constatsDe(troisJeux(), { champs: ['taille'] }).length, 1);
  assert.equal(constatsDe(troisJeux(), { champs: ['taille'], exceptions: [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }] }).length, 1);
});

test('un champ dont la variable ne se lit pas ne se juge pas', () => {
  const illisible = style('Tablette/Titre/Grand', { liees: ['fontStyle'], liaisons: [{ champ: 'fontStyle', variable: null }] });
  assert.deepEqual(constatsDe([style('Bureau/Titre/Grand'), illisible, style('Mobile/Titre/Grand')], { champs: ['graisse'] }), []);
});

test('un style d’ombre ne donne aucune carte de jeu', () => {
  assert.deepEqual(constatsDe([ombre('Bureau/Carte/Haute'), ombre('Mobile/Carte/Haute')], { champs: CHAMPS_DE_JEU.map(({ cle }) => cle) }), []);
});

// ---------- La règle des espaces ----------

const catalogue = (variables: CatalogueDeReference['variables']): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [{ cle: 'Textes', nom: 'Textes', role: null, modes: [{ id: 'm1', nom: 'Clair' }, { id: 'm2', nom: 'Sombre' }], etat: 'lue' }], variables,
});
const texte = (cle: string, nom: string, clair: string, sombre = clair, plus: object = {}) => ({ cle, nom, collection: 'Textes', type: 'STRING' as const, etat: 'presente' as const, valeurs: { m1: { valeur: clair }, m2: { valeur: sombre } }, ...plus });
const textes = [
  texte('t-envoyer', 'Contenu/bouton/envoyer', 'Envoyer  ', 'Envoyer'), texte('t-annuler', 'Contenu/bouton/annuler', 'Annuler'),
  texte('t-debut', 'Contenu/bouton/fermer', ' Fermer', ' Fermer'),
  { cle: 'c-bleu', nom: 'Couleur/bleu', collection: 'Textes', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { m1: { valeur: { r: 0, g: 0, b: 1, a: 1 } } } },
  { cle: 't-alias', nom: 'Contenu/bouton/autre', collection: 'Textes', type: 'STRING' as const, etat: 'presente' as const, valeurs: { m1: { alias: 't-envoyer' } } },
];

test('une variable avec une espace donne une carte et une correction par mode, et le compte compte les valeurs', () => {
  assert.equal(compterLesEspaces(catalogue(textes)), 3);
  const constats = controlerLesEspaces(catalogue(textes), choix({ espaces: true }));
  assert.deepEqual(constats.map(({ id, code, type, famille, faits }) => [id, code, type, famille, faits.genre, faits.chemin, faits.modes, faits.nombreDeModes, faits.debut, faits.fin]), [
    ['C63:t-envoyer:texte-avec-espace', 'C63', 'verifier', 'liaisons', 'texte-avec-espace', 'Textes/Contenu/bouton/envoyer', 'Clair', 1, 'non', 'oui'],
    ['C63:t-debut:texte-avec-espace', 'C63', 'verifier', 'liaisons', 'texte-avec-espace', 'Textes/Contenu/bouton/fermer', 'Clair, Sombre', 2, 'oui', 'non'],
  ]);
  assert.equal(constats[0].faits.cle, 't-envoyer');
  assert.equal(constats[0].faits.variable, 'Contenu/bouton/envoyer');
  assert.equal(constats[0].correction, undefined);
  assert.deepEqual(constats.flatMap(({ corrections }) => (corrections ?? []).map(({ sorte, cible, avant, apres, aRelire }) => [sorte, cible.variable, cible.mode, avant, apres.cle, apres.valeur, aRelire.valeurSaisie])), [
    ['alias-de-mode', 't-envoyer', 'm1', null, undefined, 'Envoyer', 'Envoyer  '],
    ['alias-de-mode', 't-debut', 'm1', null, undefined, 'Fermer', ' Fermer'],
    ['alias-de-mode', 't-debut', 'm2', null, undefined, 'Fermer', ' Fermer'],
  ]);
});

test('une exception retire un mode de sa variable seulement, et la règle décochée ne juge rien', () => {
  const exceptions = [{ variable: 'Textes/Contenu/bouton/fermer', mode: 'Clair' }];
  const constats = controlerLesEspaces(catalogue(textes), choix({ espaces: true, exceptions }));
  assert.deepEqual(constats.map(({ faits }) => [faits.chemin, faits.modes, faits.nombreDeModes]), [
    ['Textes/Contenu/bouton/envoyer', 'Clair', 1], ['Textes/Contenu/bouton/fermer', 'Sombre', 1],
  ]);
  assert.deepEqual(constats[1].corrections?.map(({ id, cible }) => [id, cible.mode]), [['C63:t-debut:texte-avec-espace:m2', 'm2']]);
  assert.deepEqual(controlerLesEspaces(catalogue(textes), choix({ espaces: false })), []);
});

test('les variables d’une library ne se jugent pas, et en structure UCM rien ne se juge', () => {
  const distante = [texte('t-lib', 'Contenu/lib', 'Texte ', 'Texte ', { distante: true })];
  assert.equal(compterLesEspaces(catalogue(distante)), 0);
  assert.deepEqual(controlerLesEspaces(catalogue(distante), choix({ espaces: true })), []);
  assert.deepEqual(controlerLesEspaces({ ...catalogue(textes), architecture: undefined }, choix({ espaces: true })), []);
  assert.deepEqual(controlerLesJeuxDeStyles(troisJeux(), choix({ champs: ['graisse'] }), 'ucm'), []);
});

// ---------- Le rangement ----------

test('le choix se lit, se trie et se range en JSON ; une forme invalide est écartée', () => {
  const brut = { champs: ['taille', 'graisse', 'graisse', 'inconnu', 3], espaces: true, exceptions: [{ style: 'B/T', champ: 'taille' }, { style: 'B/T', champ: 'taille' }, { style: 'B/T', champ: 'inconnu' }, { variable: 'C/v', mode: 'Clair' }, { variable: 'C/v' }, 'x'] };
  assert.deepEqual(lireLeChoixDesJeux(brut), { champs: ['graisse', 'taille'], espaces: true, exceptions: [{ style: 'B/T', champ: 'taille' }, { variable: 'C/v', mode: 'Clair' }] });
  assert.deepEqual(lireLeChoixDesJeux(null), choix());
  assert.deepEqual(lireLeChoixDesJeux('texte'), choix());
  assert.equal(texteDuChoixDesJeux(choix()), '');
  assert.deepEqual(JSON.parse(texteDuChoixDesJeux(lireLeChoixDesJeux(brut))), lireLeChoixDesJeux(brut));
});

test('une exception se range une fois, et seulement quand un choix existe', () => {
  const courant = choix({ champs: ['graisse'] });
  const une = ajouterUneExceptionDeJeu(courant, { style: 'Tablette/Titre/Grand', champ: 'graisse' });
  assert.deepEqual(une.exceptions, [{ style: 'Tablette/Titre/Grand', champ: 'graisse' }]);
  assert.deepEqual(ajouterUneExceptionDeJeu(une, { style: 'Tablette/Titre/Grand', champ: 'graisse' }), une);
  assert.deepEqual(ajouterUneExceptionDeJeu(choix(), { style: 'Tablette/Titre/Grand', champ: 'taille' }), choix());
  // Le style de police se juge aussi sans case cochée : son écart se garde donc sans elle.
  assert.deepEqual(ajouterUneExceptionDeJeu(choix(), { style: 'Tablette/Titre/Grand', champ: 'graisse' }).exceptions, une.exceptions);
  const espaces = ajouterUneExceptionDeJeu(choix({ espaces: true }), { variable: 'Textes/a', mode: 'Clair' });
  assert.equal(espaces.exceptions.length, 1);
});

// ---------- Un style isolé, sans case cochée ----------

/** `accordes` jeux d'accord, puis les styles d'un jeu `Pied/Gras`. */
const library = (accordes: number, pied: StyleDeTexteLu[]): StyleDeTexteLu[] => [...Array.from({ length: accordes }, (_, rang) => dansChaqueDossier(`Titre/${rang}`)).flat(), ...pied];
const PIED_ISOLE = dansChaqueDossier('Pied/Gras', (dossier) => graisseLiee(dossier === 'Bureau' ? 'moyen' : 'gras', dossier === 'Bureau' ? 'graisse/moyen' : 'graisse/gras'));
const sansCase = (styles: readonly StyleLocalLu[], c: ChoixDesJeux = choix(), gardes = false) => controlerLesJeuxDeStyles(styles, c, 'libre', { gardes }).map(({ faits, correction }) => [faits.style, faits.champ, correction?.apres.cle ?? correction?.apres.valeurDeStyle, faits.garde]);

test('sans case cochée, un style de police isolé reçoit un constat quand les autres jeux s’accordent', () => {
  assert.deepEqual(sansCase(library(10, PIED_ISOLE)), [['Bureau/Pied/Gras', 'graisse', 'gras', undefined]]);
  assert.deepEqual(sansCase(library(10, dansChaqueDossier('Pied/Gras', (dossier) => ({ famille: dossier === 'Mobile' ? 'Autre' : 'Inter' })))), [['Mobile/Pied/Gras', 'famille', 'Inter', undefined]]);
});

test('sans case cochée, rien ne sort sous dix jeux d’accord, sous 90 % des jeux, à deux styles ou sans style isolé', () => {
  assert.deepEqual(sansCase(library(9, PIED_ISOLE)), []);
  const autres = dansChaqueDossier('Note/Gras', (dossier) => ({ graisse: dossier === 'Mobile' ? 'Medium' : 'Bold' }));
  assert.deepEqual(sansCase(library(10, [...PIED_ISOLE, ...autres])), []);
  assert.deepEqual(sansCase(library(10, PIED_ISOLE.slice(0, 2))), []);
  assert.deepEqual(sansCase(library(10, dansChaqueDossier('Pied/Gras', (dossier) => ({ graisse: dossier })))), []);
});

test('sans case cochée, la taille et les autres champs ne se jugent pas, et la case garde sa règle', () => {
  assert.deepEqual(sansCase(library(10, dansChaqueDossier('Pied/Gras', (dossier) => ({ taille: dossier === 'Mobile' ? 12 : 16 })))), []);
  assert.deepEqual(sansCase(PIED_ISOLE, choix({ champs: ['graisse'] }))[0], ['Bureau/Pied/Gras', 'graisse', 'gras', undefined]);
});

test('un style isolé se garde sans case cochée, et reste jugé à côté d’un autre', () => {
  const garde = ajouterUneExceptionDeJeu(choix(), { style: 'Bureau/Pied/Gras', champ: 'graisse' });
  assert.deepEqual(sansCase(library(10, PIED_ISOLE), garde), []);
  assert.deepEqual(sansCase(library(10, PIED_ISOLE), garde, true), [['Bureau/Pied/Gras', 'graisse', 'gras', 'oui']]);
  const autres = dansChaqueDossier('Note/Gras', (dossier) => ({ graisse: dossier === 'Mobile' ? 'Medium' : 'Bold' }));
  assert.deepEqual(sansCase(library(10, [...PIED_ISOLE, ...autres]), garde).map(([nom]) => nom), ['Mobile/Note/Gras']);
});

// ---------- Les écarts gardés (5.17) ----------

test('avec « gardes », une exception de style et une exception d’espace rendent leur constat, marqué gardé', () => {
  const exceptions = [{ style: 'Tablette/Titre/Grand', champ: 'graisse' as const }];
  const sans = constatsDe(troisJeux(), { champs: ['graisse'], exceptions });
  assert.deepEqual(sans, []);
  const avec = controlerLesJeuxDeStyles(troisJeux(), choix({ champs: ['graisse'], exceptions }), 'libre', { gardes: true });
  assert.deepEqual(avec.map(({ faits }) => [faits.genre, faits.style, faits.champ, faits.garde]), [['style-hors-du-jeu', 'Tablette/Titre/Grand', 'graisse', 'oui']]);
  assert.equal(avec.every(estUnEcartGarde), true);
  const aFaire = controlerLesJeuxDeStyles(troisJeux(), choix({ champs: ['taille'] }), 'libre', { gardes: true });
  assert.equal(aFaire.some(estUnEcartGarde), false);

  const gardeeDEspace = [{ variable: 'Textes/Contenu/bouton/fermer', mode: 'Clair' }];
  const espaces = controlerLesEspaces(catalogue(textes), choix({ espaces: true, exceptions: gardeeDEspace }), { gardes: true });
  assert.deepEqual(espaces.map(({ id, faits }) => [id, faits.chemin, faits.modes, faits.garde]), [
    ['C63:t-envoyer:texte-avec-espace', 'Textes/Contenu/bouton/envoyer', 'Clair', undefined],
    ['C63:t-debut:texte-avec-espace', 'Textes/Contenu/bouton/fermer', 'Sombre', undefined],
    ['C63:t-debut:texte-avec-espace:garde', 'Textes/Contenu/bouton/fermer', 'Clair', 'oui'],
  ]);
  assert.equal(espaces[2].corrections, undefined);
});

test('une exception dont l’écart a disparu ne rend rien, même avec « gardes »', () => {
  const exceptions = [{ style: 'Tablette/Titre/Grand', champ: 'taille' as const }, { variable: 'Textes/Contenu/bouton/disparu', mode: 'Clair' }];
  assert.deepEqual(controlerLesJeuxDeStyles(troisJeux(), choix({ champs: ['taille'], exceptions }), 'libre', { gardes: true }).map(({ faits }) => faits.style), ['Mobile/Corps/Normal']);
  assert.deepEqual(controlerLesEspaces(catalogue(textes), choix({ espaces: true, exceptions }), { gardes: true }).filter(estUnEcartGarde), []);
});

test('retirer une exception la retire du choix, et la carte revient', () => {
  const exceptions = [{ style: 'Tablette/Titre/Grand', champ: 'graisse' as const }, { variable: 'Textes/a', mode: 'Clair' }];
  const base = choix({ champs: ['graisse'], espaces: true, exceptions });
  const apres = retirerUneExceptionDeJeu(base, { style: 'Tablette/Titre/Grand', champ: 'graisse' });
  assert.deepEqual(apres.exceptions, [{ variable: 'Textes/a', mode: 'Clair' }]);
  assert.equal(controlerLesJeuxDeStyles(troisJeux(), apres).length, 1);
  assert.deepEqual(retirerUneExceptionDeJeu(apres, { variable: 'Textes/a', mode: 'Clair' }).exceptions, []);
  assert.deepEqual(retirerUneExceptionDeJeu(base, { style: 'Inconnu/Style', champ: 'graisse' }), lireLeChoixDesJeux(base));
});

// Régression de l'audit controles-nommage-et-styles-011 : deux exceptions dont les noms contiennent « : » ne se confondent pas.
test('deux exceptions d’espace aux clés proches restent distinctes, et retirer l’une garde l’autre', () => {
  const premiere = { variable: 'Textes/a:B', mode: 'Clair' };
  const seconde = { variable: 'Textes/a', mode: 'B:Clair' };
  assert.equal(ajouterUneExceptionDeJeu(ajouterUneExceptionDeJeu(choix({ espaces: true }), premiere), seconde).exceptions.length, 2);
  assert.deepEqual(retirerUneExceptionDeJeu(lireLeChoixDesJeux({ espaces: true, exceptions: [premiere] }), seconde).exceptions, [premiere]);
  assert.deepEqual(retirerUneExceptionDeJeu(lireLeChoixDesJeux({ espaces: true, exceptions: [premiere, seconde] }), premiere).exceptions, [seconde]);
});

// Régression de l'audit controles-nommage-et-styles-012 : l'ordre des styles ne change pas le verdict d'un jeu.
test('-2 % et -1 % diffèrent quel que soit le style compté en premier', () => {
  const bureau = style('Bureau/Titre', { taille: 16, espacement: { unite: 'PIXELS', valeur: -0.8 } });
  const tablette = style('Tablette/Titre', { taille: 40, espacement: { unite: 'PERCENT', valeur: -2 } });
  const mobile = style('Mobile/Titre', { taille: 80, espacement: { unite: 'PERCENT', valeur: -1 } });
  for (const ordre of [[tablette, mobile, bureau], [bureau, tablette, mobile]]) {
    assert.equal(compterLesChamps(jeuxDeStyles(ordre)).find(({ cle }) => cle === 'espacement')!.differents, 1, ordre[0]!.nom);
    assert.ok(controlerLesJeuxDeStyles(ordre, choix({ champs: ['espacement'] })).length > 0, ordre[0]!.nom);
  }
});
