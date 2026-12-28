/**
 * Les cartes d'alias d'un fichier en structure libre (P58, étape 11) : ce que chaque défaut dit, montre et propose, sans DOM. Les constats
 * sortent des vrais contrôles du kit, sur des collections et des noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, ChoixDePaire, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, type CarteDeConstat } from '@ucm-kit/core/referentiel';

import { ACTIONS_D_ALIAS, carteDeDefaut, carteDuComposant, casesDesAlias, lireLesCartesDAlias, type CarteLue, type DefautLu, type EtatDesCartes } from '../src/ui/structure/alias';
import { collection, modes, variable } from './outils/cataloguesDAlias';
import { constatsDAlias, nomsDuCatalogue } from './outils/ecranDesAlias';
import { lireLesConstats } from '../src/ui/structure/lecture';
import type { Constat } from '../src/messages/commun';
import { TEXTES_ALIAS } from '../src/ui/textes/alias';

const teinte = (hexa: string) => ({ r: parseInt(hexa.slice(1, 3), 16) / 255, g: parseInt(hexa.slice(3, 5), 16) / 255, b: parseInt(hexa.slice(5, 7), 16) / 255, a: 1 });
const brute = (cle: string, hexa: string): VariableDuCatalogue => variable(cle, cle, 'Teintes', { m: { valeur: teinte(hexa) } });
/** Une valeur saisie (`#…`) ou un lien vers la variable de cette clé. */
const entree = (texte: string) => (texte.startsWith('#') ? { valeur: teinte(texte) } : { alias: texte });
const deuxModes = (nom: string, clair: string, sombre = clair): VariableDuCatalogue => variable(nom, nom, 'Ambiance', { clair: entree(clair), sombre: entree(sombre) });
const regle: RegleDAlias = { source: 'Ambiance', cible: 'Teintes', type: 'COLOR' };
const catalogueDe = (...variables: VariableDuCatalogue[]): CatalogueDeReference => ({ version: 1, architecture: 'libre', library: null, collections: [collection('Teintes'), collection('Ambiance', modes)], variables });
const etat = (choisies: Record<string, string> = {}, cochees: readonly string[] = [], inactif = false): EtatDesCartes => ({ cochees: new Set(cochees), choisies: new Map(Object.entries(choisies)), inactif });

function lire(catalogue: CatalogueDeReference, { regles = [regle], paires = [] as ChoixDePaire[], dossiers = [] as { collection: string; dossier: string }[] } = {}): CarteLue[] {
  return lireLesCartesDAlias(constatsDAlias(catalogue, regles, paires, dossiers), dossiers, nomsDuCatalogue(catalogue));
}
const seule = <V>(liste: readonly V[]): V => { assert.equal(liste.length, 1, `${liste.length} au lieu de 1`); return liste[0]; };
const dit = (morceaux: CarteDeConstat['quoi']): string => aplatirLesMorceaux(morceaux ?? []);
const reponses = (defaut: DefautLu): string[] => defaut.reponses.map(({ texte }) => aplatirLesMorceaux(texte));
const valide = (carte: CarteDeConstat): CarteDeConstat => { assert.deepEqual(erreursDeCarte(carte), []); return carte; };

test('12.4.12 un dossier de même structure dit les deux noms et ce que le renommage change', () => {
  const c: Constat = { id: 'd', code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits: {
    genre: 'dossier-d-un-seul-cote', collection: 'Bureau', groupe: 'clair', autreGroupe: 'sombre', dossiers: 'Bureau/clair/survol-fermable', candidats: 'Bureau/sombre/survol-action',
  } };
  c.question = { id: c.id, candidats: [{ cle: 'renommer', nom: 'survol-action' }] };
  const [lu] = lireLesConstats([c], { nom: () => null, cle: () => null });
  assert.equal(lu.titre, 'Un même dossier a deux noms dans clair et sombre');
  assert.match(JSON.stringify(lu.phrase), /clair dit survol-fermable, sombre dit survol-action/);
});

// ---------- Une correction, une ligne par variable ----------

test('des corrections de même valeur font une carte à cases, une par variable, et le disent', () => {
  const catalogue = catalogueDe(brute('ton/bleu', '#1f63e0'), brute('ton/vert', '#1f8040'), deuxModes('lien/a', '#1f63e0'), deuxModes('lien/b', '#1f8040'));
  const lues = lire(catalogue);
  const carte = seule(lues);
  assert.equal(carte.question, false);
  const cases = casesDesAlias(lues, nomsDuCatalogue(catalogue));
  assert.deepEqual(cases.map(({ variable: nom, cocheeParDefaut }) => [nom, cocheeParDefaut]), [['Ambiance/lien/a', true], ['Ambiance/lien/a', true], ['Ambiance/lien/b', true], ['Ambiance/lien/b', true]], 'une correction par mode');
  const [premiere, ...autres] = cases.map(({ id }) => id);
  const rendue = valide(carteDeDefaut(seule(carte.defauts), etat({}, [premiere, ...autres.slice(1)]), carte.ou));
  assert.equal(dit(rendue.titre), '2 couleurs à relier à Teintes');
  assert.equal(dit(rendue.quoi), 'Les couleurs restent identiques à l’écran.');
  assert.deepEqual(rendue.objets?.lignes.map(({ cochee }) => cochee), [false, true], 'une variable dont un mode est décoché n’est pas cochée');
  assert.deepEqual(rendue.objets?.lignes.map(({ nomAccessible }) => nomAccessible), ['a, clair et sombre → Teintes/ton/bleu', 'b, clair et sombre → Teintes/ton/vert']);
  assert.equal(rendue.actions, undefined);
});

test('une variable départagée par son dossier arrive décochée, et la note dit pourquoi', () => {
  const catalogue = catalogueDe(brute('ton/bleu', '#1f63e0'), brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'), deuxModes('lien/a', '#1f63e0'), deuxModes('lien/b', '#e04080'));
  const lues = lire(catalogue, { regles: [{ ...regle, modesDesDossiers: [{ dossier: 'jour', mode: 'clair' }, { dossier: 'nuit', mode: 'sombre' }] }] });
  assert.deepEqual(casesDesAlias(lues, nomsDuCatalogue(catalogue)).map(({ cocheeParDefaut }) => cocheeParDefaut), [true, true, false, false]);
  const defaut = lues.flatMap(({ defauts }) => defauts).find(({ note }) => note !== undefined)!;
  assert.match(defaut.note!, /^1 ligne arrive décochée : plusieurs variables ont cette couleur\./);
});

// ---------- Ce qui se corrige dans Figma ----------

test('des couleurs sans variable de même valeur font une carte, dont le bouton garde toutes les valeurs', () => {
  const catalogue = catalogueDe(brute('ton/bleu', '#1f63e0'), deuxModes('fond/a', '#e04080'), deuxModes('fond/b', '#e04081'), deuxModes('fond/c', '#e04082'), deuxModes('fond/d', '#e04083'));
  const carte = seule(lire(catalogue));
  const defaut = seule(carte.defauts);
  const rendue = valide(carteDeDefaut(defaut, etat(), carte.ou));
  assert.equal(rendue.tete.gravite, 'corriger');
  assert.equal(dit(rendue.titre), '4 couleurs sans variable correspondante dans Teintes');
  assert.equal(dit(rendue.quoi), 'Ces couleurs sont écrites en hexadécimal. Créez les variables dans Figma ou gardez ces valeurs.');
  assert.equal(rendue.objets?.lignes.length, 4);
  assert.deepEqual([rendue.objets?.visibles, rendue.objets?.suite], [3, 'Voir l’autre']);
  assert.deepEqual(rendue.actions?.map(({ id, libelle, principale }) => [id, libelle, principale]), [[ACTIONS_D_ALIAS.garder, 'Garder ces 4 variables', true]]);
  assert.deepEqual(defaut.garder?.geste, { sorte: 'garder', constats: carte.constats.map(({ id }) => id) });
});

test('plus de 12 variables de même couleur : la carte dit leur nombre sans les lister', () => {
  const catalogue = catalogueDe(...Array.from({ length: 13 }, (_, rang) => brute(`gris/${rang}`, '#777777')), deuxModes('trait/bord', '#777777'));
  const defaut = seule(seule(lire(catalogue)).defauts);
  assert.equal(defaut.titre, '13 variables ont la couleur de bord');
  assert.equal(defaut.description, 'La règle du fichier demande un lien vers Teintes. Choisissez la variable ou gardez la valeur.');
  assert.deepEqual(defaut.reponses, []);
});

test('deux règles de la même collection font un seul défaut, qui nomme les deux collections visées', () => {
  const catalogue = catalogueDe(brute('ton/bleu', '#1f63e0'), deuxModes('fond/a', '#e04080'));
  catalogue.collections.push(collection('Encres'));
  catalogue.variables.push(variable('noir', 'noir', 'Encres', { m: { valeur: teinte('#101010') } }));
  const cartes = lire(catalogue, { regles: [regle, { ...regle, cible: 'Encres' }] });
  assert.deepEqual(cartes.flatMap(({ defauts }) => defauts.map(({ titre }) => titre)), ['1 couleur sans variable correspondante dans Encres ou Teintes']);
});

// ---------- Les questions ----------

test('deux variables de même couleur : chaque réponse est une variable, et Valider attend un choix', () => {
  const catalogue = catalogueDe(brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'), deuxModes('accent/fond', '#e04080'));
  const carte = seule(lire(catalogue));
  const defaut = seule(carte.defauts);
  const rendue = valide(carteDeDefaut(defaut, etat(), carte.ou));
  assert.equal(rendue.tete.gabarit, 'question');
  assert.equal(dit(rendue.titre), '2 variables ont la couleur de fond');
  assert.deepEqual(reponses(defaut), ['#E04080 Teintes/jour/rose', '#E04080 Teintes/nuit/rose', 'Garder la valeur']);
  assert.deepEqual(rendue.actions?.map(({ libelle, inactive }) => [libelle, inactive]), [['Valider', true]]);
  assert.equal(rendue.encart?.forme === 'choix' ? rendue.encart.propose : 'autre', undefined, 'aucune réponse n’est cochée d’avance');
  assert.equal(carteDeDefaut(defaut, etat({ [defaut.id]: 'jour/rose' })).actions?.[0].inactive, false);
  assert.equal(carteDeDefaut(defaut, etat({ [defaut.id]: 'jour/rose' }, [], true)).actions?.[0].inactive, true, 'une lecture périmée n’écrit rien');
  assert.deepEqual(defaut.reponses[1].geste, { sorte: 'choisir', constat: carte.constats[0].id, choix: 'nuit/rose' });
});

/** Onze liens qui suivent leur mode, sauf dans `sombre` ceux dont le nom est donné, qui citent le dossier `clair`. */
function modesCroises(croises: Readonly<Record<string, string>>): CatalogueDeReference {
  const nuances = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'];
  return catalogueDe(
    ...nuances.flatMap((nuance, rang) => [brute(`clair/ton/${nuance}`, `#${(0x90 + rang * 8).toString(16)}b0f0`), brute(`sombre/ton/${nuance}`, `#0${rang.toString(16)}2040`)]),
    ...nuances.map((nuance) => deuxModes(`bloc/${nuance}`, `clair/ton/${nuance}`, `sombre/ton/${nuance}`)),
    ...Object.entries(croises).map(([nom, vise]) => deuxModes(nom, `clair/ton/${vise}`, `clair/ton/${vise}`)),
  );
}

test('un lien au dossier d’un autre mode : la question montre la couleur avant et après, et Garder n’a pas d’après', () => {
  const catalogue = modesCroises({ 'carte/bord': 'a' });
  const carte = seule(lire(catalogue));
  const defaut = seule(carte.defauts);
  assert.equal(defaut.titre, '1 couleur liée à clair dans sombre');
  assert.equal(defaut.description, 'Une variable du même nom existe dans sombre.');
  assert.deepEqual(reponses(defaut), ['Relier à sombre', 'Garder le lien vers clair']);
  const [ligne] = valide(carteDeDefaut(defaut, etat(), carte.ou)).objets!.lignes;
  assert.deepEqual([ligne.avant, ligne.apres, ligne.detail], [{ couleur: '#90B0F0' }, { couleur: '#002040' }, 'sombre → Teintes/sombre/ton/a']);
  const garde = carteDeDefaut(defaut, etat({ [defaut.id]: 'garder' })).objets!.lignes[0];
  assert.equal(garde.apres, undefined);
  assert.deepEqual(defaut.reponses.map(({ geste }) => geste), [
    { sorte: 'ecrire', ids: carte.constats[0].corrections!.map(({ id }) => id), garder: [] },
    { sorte: 'garder', constats: [carte.constats[0].id] },
  ]);
  assert.deepEqual(casesDesAlias([carte], nomsDuCatalogue(catalogue)), [], 'une question n’a pas de case');
});

test('une correction qui rend un texte illisible devient une question, dont Garder vient en premier, avec le contraste avant et après', () => {
  const catalogue = modesCroises({});
  // Le texte cite le dossier de l'autre mode, ce qui le rend lisible sur son fond : le relier à son mode efface le contraste.
  catalogue.variables.push(deuxModes('carte/fond', 'clair/ton/k', 'sombre/ton/a'), deuxModes('carte/texte', 'sombre/ton/a', 'clair/ton/a'));
  const cartes = lire(catalogue);
  const defaut = cartes.flatMap(({ defauts }) => defauts).find(({ constats }) => constats.some(({ faits }) => String(faits.variable).endsWith('carte/texte')))!;
  assert.match(defaut.titre, /Tout relier ferait passer le contraste sous 3/);
  assert.equal(reponses(defaut)[0].startsWith('Garder'), true, reponses(defaut).join(' | '));
  const lignes = defaut.lignes('apres');
  const perte = lignes.find(({ avant, apres }) => avant && apres && 'paire' in avant && 'paire' in apres)!;
  assert.ok(perte, 'une ligne montre le texte sur son fond');
  const lu = (valeur: unknown): number => Number((valeur as { paire: { contraste: string } }).paire.contraste.replace(',', '.'));
  assert.ok(lu(perte.avant) > lu(perte.apres));
});

test('un dossier sans aucun lien se demande une fois : ne plus le signaler, ou contrôler ses variables', () => {
  const reliees = Array.from({ length: 9 }, (_, rang) => deuxModes(`espace/${rang}`, 'ton/bleu'));
  const catalogue = catalogueDe(brute('ton/bleu', '#1f63e0'), ...reliees, deuxModes('reserve/x', '#1f63e0'), deuxModes('reserve/y', '#1f63e0'), deuxModes('reserve/z', '#1f63e0'));
  const defaut = seule(seule(lire(catalogue)).defauts);
  assert.equal(defaut.titre, 'Le dossier reserve n’est pas lié à Teintes');
  assert.equal(defaut.description, 'Aucune de ses 3 variables n’y est liée. Dans les autres dossiers, 9 variables sur 9 le sont.');
  assert.deepEqual(reponses(defaut), ['Ne plus signaler ce dossier', 'Contrôler les 3 variables']);
});

// ---------- Une carte de composant ----------

const DOSSIERS = [{ collection: 'Ambiance', dossier: 'composants' }];

test('un composant à deux défauts a une seule carte, la question en premier ; un composant à un défaut garde une carte simple', () => {
  const catalogue = catalogueDe(
    brute('ton/bleu', '#1f63e0'), brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'),
    deuxModes('composants/bouton/fond', '#1f63e0'), deuxModes('composants/bouton/trait', '#e04080'),
    deuxModes('composants/puce/fond', '#1f63e0'),
  );
  const cartes = lire(catalogue, { dossiers: DOSSIERS });
  const bouton = cartes.find(({ composant }) => composant?.nom === 'bouton')!;
  assert.deepEqual(bouton.defauts.map(({ etat: lu }) => lu), ['question', 'correction']);
  const rendue = carteDuComposant(bouton, etat(), null);
  assert.equal(rendue.genre, 'Composant dans Ambiance');
  assert.equal(rendue.nom, 'bouton');
  assert.equal(rendue.points[1].resume, 'La couleur reste identique à l’écran.');
  for (const { carte } of rendue.points) valide(carte);
  const puce = cartes.find(({ composant }) => composant?.nom === 'puce')!;
  assert.equal(puce.defauts.length, 1);
  assert.equal(carteDeDefaut(puce.defauts[0], etat(), puce.ou, true).signeDuLieu, 'component');
  assert.equal(lire(catalogue).some(({ composant }) => composant), false, 'sans dossier choisi, aucune carte de composant');
});


test('12.4.1 chaque valeur distincte a sa ligne, même sans correction, et un mode unique reste muet', () => {
  const sans = seule(seule(lire(catalogueDe(brute('ton/a', '#778899'), deuxModes('secondaire/clair', '#112233', '#445566')))).defauts);
  assert.equal(sans.lignes('apres').length, 2);
  assert.deepEqual(sans.lignes('apres').map(l => l.avant), [{ couleur: '#112233' }, { couleur: '#445566' }]);
  const mono = catalogueDe(brute('ton/a', '#112233'), { ...brute('x/a', '#112233'), collection: 'Ambiance' });
  mono.collections[1] = collection('Ambiance');
  assert.doesNotMatch(JSON.stringify(lire(mono)[0].defauts[0].lignes('apres')), /→.*m,|m →/);
  assert.equal(lire(mono)[0].defauts[0].lignes('apres')[0].detail, '→ Teintes/ton/a');
});

test('12.4.2 et 12.4.3 sans scopes, la paire dit et, le titre suit la première réponse et l’aperçu suit le choix', () => {
  const catalogue = modesCroises({});
  catalogue.variables.push(deuxModes('carte/fond', 'clair/ton/k', 'sombre/ton/a'), deuxModes('carte/texte', 'sombre/ton/a', 'clair/ton/a'));
  const defaut = lire(catalogue).flatMap(c => c.defauts).find(d => d.constats.some(c => String(c.faits.variable).endsWith('carte/texte')))!;
  assert.match(defaut.titre, /Tout relier ferait passer le contraste sous 3/);
  assert.ok(defaut.lignes('apres').every(l => !l.nomAccessible.includes(' sur ')));
  const avant = carteDeDefaut(defaut, etat());
  assert.equal(avant.objets, undefined);


  const apres = carteDeDefaut(defaut, etat({ [defaut.id]: 'relier' }));
  assert.equal((apres.objets as unknown as { titreApres: string }).titreApres, 'Relié au dossier du mode');
  assert.ok(apres.objets!.lignes.some(l => l.apres !== undefined));
});

test('l’en-tête de droite nomme le résultat de la réponse montrée, avant et après le choix, et disparaît avec Garder', () => {
  const titres = (defaut: DefautLu, choisies: Record<string, string> = {}) => { const { titreAvant, titreApres } = carteDeDefaut(defaut, etat(choisies)).objets!; return [titreAvant, titreApres]; };
  const lien = seule(seule(lire(modesCroises({ 'carte/bord': 'a' }))).defauts);
  assert.deepEqual(titres(lien), ['Aujourd’hui', 'Relié à sombre']);
  assert.deepEqual(titres(lien, { [lien.id]: 'relier' }), ['Aujourd’hui', 'Relié à sombre']);
  assert.deepEqual(titres(lien, { [lien.id]: 'garder' }), ['Aujourd’hui', undefined]);
  const choix = seule(seule(lire(catalogueDe(brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'), deuxModes('accent/fond', '#e04080')))).defauts);
  assert.deepEqual(titres(choix), ['Aujourd’hui', 'Relié à jour/rose']);
  assert.deepEqual(titres(choix, { [choix.id]: 'nuit/rose' }), ['Aujourd’hui', 'Relié à nuit/rose']);
});

test('12.4.4 les pertes À vérifier ont leur introduction, les deux noms et les deux contrastes', () => {
  const catalogue = modesCroises({ 'carte/texte': 'a' });
  const constats = constatsDAlias(catalogue, [regle]);
  constats[0].faits.pertesAVerifier = JSON.stringify(Array.from({ length: 5 }, (_, i) => ({ encre: 'carte/texte', fond: `fond/${i}`, lignes: [{ mode: 'sombre', etat: 'perte', avant: { encre: '#FFFFFF', fond: '#000000', contraste: 21 }, apres: { encre: '#000000', fond: '#000000', contraste: 1 } }] })));
  const defaut = lireLesCartesDAlias(constats, [], nomsDuCatalogue(catalogue))[0].defauts[0];
  const c = carteDeDefaut(defaut, etat());
  assert.match(JSON.stringify(c), /À vérifier si ces couleurs se superposent dans vos maquettes/);
  assert.match(JSON.stringify(c), /Voir les 2 autres/);
  assert.match(JSON.stringify(c), /21,0/);
  assert.match(JSON.stringify(c), /1,0/);
});

test('12.4.5 le blanc d’un seul mode forme son défaut hors composant', () => {
  const c = catalogueDe(brute('ton/a', '#112233'), deuxModes('carte/a', '#FFFFFF', 'ton/a'), deuxModes('carte/b', '#FFFFFF', 'ton/a'), deuxModes('carte/c', '#AABBCC', 'ton/a'));
  c.collections[1].modes.push({ id: 'bois', nom: 'Bois' });
  for (const v of c.variables.filter(v => v.collection === 'Ambiance')) v.valeurs!.bois = v.valeurs!.sombre;
  const d = lire(c).flatMap(carte => carte.defauts);
  assert.equal(d.length, 2, JSON.stringify(d.map(x => x.constats.map(c => c.faits))));
  assert.ok(d.some(defaut => defaut.titre === '2 couleurs sont blanches dans clair seulement'));
});

test('12.4.6 une question distingue la même couleur et le lien des autres modes, puis permet de garder', () => {
  const c = catalogueDe(brute('ton/a', '#112233'), brute('ton/b', '#112233'), brute('ton/c', '#445566'), deuxModes('secondaire/clair', '#112233', 'ton/c'));
  c.collections[1].modes.push({ id: 'bois', nom: 'Bois' });
  for (const v of c.variables.filter(v => v.collection === 'Ambiance')) v.valeurs!.bois = v.valeurs!.sombre;
  const defaut = seule(seule(lire(c)).defauts);
  assert.equal(defaut.titre, '2 variables ont la couleur de clair');
  assert.match(defaut.description, /Celle des autres modes change la couleur/);
  assert.match(reponses(defaut).join(' '), /comme les autres modes/);
  assert.equal(reponses(defaut).at(-1), 'Garder la valeur');
  assert.match(JSON.stringify(carteDeDefaut(defaut, etat())), /#112233/);
  assert.match(JSON.stringify(carteDeDefaut(defaut, etat())), /#445566/);
});

test('12.4.7 une absence dit la limite de lecture ou la variable écartée, et nomme la collection', () => {
  const c = catalogueDe(brute('ton/a', '#778899'), deuxModes('carte/a', '#112233'));
  const constats = constatsDAlias(c, [regle]);
  for (const [raison, attendu] of [['lecture-partielle', /déjà utilisées dans ce fichier/], ['ecartee', /ne peut pas la relier ici/]] as const) {
    constats[0].faits.sansCandidate = raison;
    const defaut = lireLesCartesDAlias(constats, [], nomsDuCatalogue(c))[0].defauts[0];
    assert.equal(defaut.titre, '1 couleur sans variable correspondante dans Teintes');
    assert.match(defaut.description, attendu);
  }
});

test('12.4.8 les corrections décochées précèdent les autres, avec leur raison sur la ligne', () => {
  const c = catalogueDe(brute('ton/a', '#112233'), brute('jour/b', '#445566'), brute('nuit/b', '#445566'), deuxModes('carte/a', '#112233'), deuxModes('carte/b', '#445566'));
  const cartes = lire(c, { regles: [{ ...regle, modesDesDossiers: [{ dossier: 'jour', mode: 'clair' }, { dossier: 'nuit', mode: 'sombre' }] }] });
  const defaut = cartes[0].defauts[0];
  assert.match(defaut.lignes('apres')[0].nomAccessible, /^b,/);
  assert.match(defaut.lignes('apres')[0].raison!, /Plusieurs variables ont cette couleur/);
});

test('12.4.9 une question entre dossiers dit le chemin complet de sa cible', () => {
  const c = modesCroises({ 'carte/bord': 'a' });
  const defaut = seule(seule(lire(c)).defauts);
  assert.match(defaut.lignes('apres')[0].detail!, /Teintes\/sombre\/ton\/a/);
});

test('12.4.2 le titre des liens reste quand la première réponse ne gagne pas le contraste', () => {
  const c = modesCroises({ 'carte/texte': 'a' });
  const constats = constatsDAlias(c, [regle]);
  const ligne = { mode: 'sombre', avant: { encre: '#FFFFFF', fond: '#FFFFFF', contraste: 1 }, apres: { encre: '#000000', fond: '#FFFFFF', contraste: 21 } };
  constats[0].faits.contrastes = JSON.stringify([{ encre: 'carte/texte', fond: 'carte/fond', lignes: [{ ...ligne, etat: 'gain' }, { ...ligne, mode: 'Bois', etat: 'perte', avant: ligne.apres, apres: ligne.avant }] }]);
  delete constats[0].faits.partielle;
  const defaut = lireLesCartesDAlias(constats, [], nomsDuCatalogue(c))[0].defauts[0];
  assert.equal(defaut.reponses[0].id, 'garder');
  assert.equal(defaut.titre, '1 couleur liée à clair dans sombre');
});

test('une réponse partielle vers le dossier du mode s’écrit « au dossier du mode »', () => {
  assert.equal(TEXTES_ALIAS.partielle.toutes(TEXTES_ALIAS.groupes.leDossierDuMode), 'Relier toutes les couleurs au dossier du mode');
  assert.equal(TEXTES_ALIAS.resultat.quelques(3, TEXTES_ALIAS.groupes.leDossierDuMode), '3 reliées au dossier du mode');
  assert.equal(TEXTES_ALIAS.resultat.toutes('dark'), 'Toutes reliées à dark');
});
