/**
 * `creerCarteDeConstat` pose les six places de la carte dans l'ordre, sans écart pour une place vide, avec les cases dans l'encart, la
 * disposition mesurée de l'encart de valeurs et les actions rares sous « ⋯ ». Le DOM de test ne mesure rien : la mesure d'un encart
 * s'injecte, et `ResizeObserver` est un double qui rejoue les largeurs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  erreursDeCarte,
  mentionDeChamp,
  mentionDeCollection,
  mentionDeMode,
  mentionDePalette,
  mentionDeToken,
  mentionDeValeurEnDur,
  mentionDeVariable,
  mentionDeVariantes,
  morceauDiscret,
  morceauEmphase,
  morceauMention,
  morceauTexte,
  type CarteDeConstat,
  type EncartDeValeurs,
  type JeuDeMention,
  type Mention,
} from '@ucm-kit/core/referentiel';
import { TEXTES_DE_CARTE_FR } from '../src/ui/textesDeCarte';
import { boutonsDAction, creerCarteDeConstat, figerLesReponses, marquerLaCarteMontree, poserAvantLesActions, poserLaBascule, type GestesDeCarte, type TextesDeCarte } from '../src/ui/CarteDeConstat';
import { feuilleDuLangage } from '../lois/styles';
import { comme, poserLeDom, textes, type ElementDeTest } from './aides/domDeTest';

poserLeDom();

test('dans un encart d’objets à cases, une ligne `sansCase` garde sa place sans case, et ne compte pas pour « Tout cocher »', () => {
  const lignes = (sans: readonly string[]) => ['a', 'b', 'c'].map((id) => ({ id, nom: [morceauTexte(id)], nomAccessible: id, ...(sans.includes(id) ? { sansCase: true as const } : { cochee: true }) }));
  const cases = (sans: readonly string[]) => creer({ id: 'cases', tete: { gabarit: 'correction' }, ou: [], objets: { forme: 'objets', cases: true, lignes: lignes(sans) } }).querySelectorAll('input').length;
  assert.equal(cases([]), 4);
  assert.equal(cases(['b']), 3);
  assert.equal(cases(['b', 'c']), 1);
});

test('les objets ont des titres, une action par ligne et une liste secondaire dépliable', () => {
  const actions: string[] = [];
  const carte = creer({ id: 'contrastes', tete: { gabarit: 'question' }, ou: [],
    objets: { forme: 'objets', titreAvant: 'Aujourd’hui', titreApres: 'Avec cette réponse', lignes: [{ id: 'a', nom: [morceauTexte('carte/a')], nomAccessible: 'carte/a', avant: { couleur: '#000000' }, apres: { couleur: '#FFFFFF' }, action: { id: 'choisir:a', libelle: 'Choisir la variable' } }] },
    complement: { introduction: 'À vérifier.', objets: { forme: 'objets', visibles: 1, suite: 'Voir les 2 autres', lignes: ['a', 'b', 'c'].map(id => ({ id, nom: [morceauTexte(id)], nomAccessible: id })) } },
  }, { action: id => actions.push(id) });
  assert.match(carte.textContent, /Aujourd’huiAvec cette réponse/);
  carte.querySelectorAll('button').find(b => b.textContent === 'Choisir la variable')!.clic();
  assert.deepEqual(actions, ['choisir:a']);
  const encarts = carte.querySelectorAll('.carte-constat-encart');
  assert.equal(encarts.length, 2);
  assert.equal(encarts[1].querySelectorAll('.carte-constat-objet').filter(l => l.hidden).length, 2);
  encarts[1].querySelector('button')!.clic();
  assert.equal(encarts[1].querySelectorAll('.carte-constat-objet').filter(l => l.hidden).length, 0);
});

/** Les mots français du socle, sauf l'état périmé, écrit sans majuscule dans ce test. */
const TEXTES: TextesDeCarte = { ...TEXTES_DE_CARTE_FR, etats: { ...TEXTES_DE_CARTE_FR.etats, perimee: 'à relire' } };

test('la saisie commune attend un nom et envoie par Entrée ou par son action', () => {
  const saisies: string[] = [];
  const actions: string[] = [];
  const carte: CarteDeConstat = { id: 'nom:Jauge', tete: { gabarit: 'question' }, ou: [], encart: { forme: 'saisie', titre: 'Nouveau nom', nomAccessible: 'Nom du layer de Jauge', valeur: '', action: 'renommer' }, actions: [{ id: 'renommer', libelle: 'Renommer', principale: true }] };
  const racine = creer(carte, { saisieChangee: (nom) => saisies.push(nom), action: (id) => actions.push(id) });
  const champ = racine.querySelector('input')! as ElementDeTest & { value: string };
  const renommer = racine.querySelector('.btn-secondary')!;
  assert.ok(champ);
  assert.equal(champ.getAttribute('aria-label'), 'Nom du layer de Jauge');
  assert.equal(renommer.disabled, true);
  const entrer = () => champ.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter' }));
  entrer();
  assert.deepEqual(actions, []);
  champ.value = '   ';
  champ.dispatchEvent(new Event('input'));
  assert.equal(renommer.disabled, true);
  champ.value = '  contour  ';
  champ.dispatchEvent(new Event('input'));
  assert.deepEqual(saisies, ['   ', '  contour  ']);
  assert.equal(renommer.disabled, false);
  entrer();
  renommer.clic();
  assert.deepEqual(actions, ['renommer', 'renommer']);
});

test('la saisie conserve sa valeur, décrit son refus et reste verrouillée', () => {
  const actions: string[] = [];
  const racine = creer({ id: 'refus:Pastille', tete: { gabarit: 'question' }, ou: [], encart: { forme: 'saisie', titre: 'Nouveau nom', nomAccessible: 'Nom de Pastille', valeur: 'Frame 3', refus: 'Écrivez un nom.', inactive: true, action: 'renommer' }, actions: [{ id: 'renommer', libelle: 'Renommer', principale: true }] }, { action: (id) => actions.push(id) });
  const champ = racine.querySelector('input')! as ElementDeTest & { value: string };
  assert.ok(champ);
  assert.equal(champ.value, 'Frame 3');
  assert.equal(champ.disabled, true);
  assert.equal(champ.getAttribute('aria-invalid'), 'true');
  assert.ok(champ.getAttribute('aria-describedby'));
  assert.match(racine.textContent, /Écrivez un nom\./);
  champ.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter' }));
  racine.querySelector('.btn-secondary')!.clic();
  assert.deepEqual(actions, []);
});

const TAILLES = ['Small', 'Medium', 'Large', 'Huge'];
const JAUGE = {
  jeu: { nom: 'Jauge' },
  proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: TAILLES, defaut: 'Large' }],
  variants: TAILLES.map((taille) => ({ valeurs: { Size: taille } })),
} as unknown as JeuDeMention;
const TROIS = mentionDeVariantes(JAUGE, JAUGE.variants.slice(0, 3));
const UNE = mentionDeVariantes(JAUGE, [JAUGE.variants[1]!]);
const mots = morceauTexte;
const token = (chemin: string): Mention => mentionDeToken(chemin);

const classeDe = (element: ElementDeTest): string => [...element.classes].find((c) => c.startsWith('carte-constat-')) ?? [...element.classes][0] ?? '';
const classesDesEnfants = (element: ElementDeTest): string[] => element.children.map(classeDe);

function creer(carte: CarteDeConstat, gestes: GestesDeCarte = {}, mesure?: (encart: HTMLElement) => boolean): ElementDeTest {
  return comme(creerCarteDeConstat(carte, gestes, TEXTES, mesure));
}

const COMPLETE: CarteDeConstat = {
  id: 'complete',
  tete: { gravite: 'corriger' },
  ou: [TROIS, mentionDeCollection('Components')],
  quoi: [mots('Le '), morceauMention(mentionDeChamp('fill')), mots(' est lié à un autre token.')],
  consequence: [mots('Le contrat décrit la mauvaise valeur.')],
  encart: {
    forme: 'valeurs',
    titreAvant: 'Aujourd’hui',
    titreApres: 'À créer',
    lignes: [{ id: 'a', avant: [morceauMention(token('pastille/color/info/background'))], apres: [morceauMention(token('pastille/color/info/border'))] }],
  },
  geste: [mots('Créez ce token, puis liez-le.')],
  actions: [{ id: 'selectionner', libelle: 'Sélectionner', principale: true }, { id: 'ignorer', libelle: 'Ignorer' }],
};

/** Une correction à cases, deux lignes. */
const AVEC_CASES = (cochees: readonly boolean[], lignes = cochees.length): CarteDeConstat => ({
  id: 'cases',
  tete: { gabarit: 'correction' },
  ou: [UNE],
  encart: {
    forme: 'valeurs',
    titreAvant: 'Aujourd’hui',
    titreApres: 'Après',
    titreQui: 'Variante',
    cases: true,
    lignes: Array.from({ length: lignes }, (_, i) => ({
      id: `l${i}`,
      qui: [mots(`Taille ${i}`)],
      avant: [morceauMention(mentionDeValeurEnDur(`${40 + i} px`))],
      apres: [morceauMention(mentionDeVariable('Layout', `size/${i}`, { sansCollection: true }))],
      cochee: cochees[i]!,
    })),
  },
  actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }],
});

// 1. Les places.

test('les places se posent dans l’ordre : contexte, quoi, encart, geste, actions', () => {
  const racine = creer(COMPLETE);
  assert.ok(racine.classes.has('carte-constat'));
  assert.deepEqual(classesDesEnfants(racine), [
    'carte-constat-contexte', 'carte-constat-quoi', 'carte-constat-encart', 'carte-constat-geste', 'carte-constat-actions',
  ]);
  const [contexte, quoi, , geste] = racine.children;
  assert.deepEqual(classesDesEnfants(contexte!), ['carte-constat-tete', 'carte-constat-ou', 'mention-liste']);
  assert.deepEqual(classesDesEnfants(quoi!), ['carte-constat-phrase', 'carte-constat-consequence']);
  assert.equal(quoi!.children[1]!.textContent, 'Le contrat décrit la mauvaise valeur.');
  assert.equal(geste!.children[1]!.textContent, 'Créez ce token, puis liez-le.');
});

test('la ligne Où joint les mentions par un séparateur, du plus large au plus précis, et la liste des variantes se déplie sous elle', () => {
  const racine = creer(COMPLETE);
  const ou = racine.querySelector('.carte-constat-ou')!;
  assert.deepEqual(ou.children.map(classeDe), ['mention', 'carte-constat-chevron', 'mention']);
  assert.equal(ou.children[1]!.textContent, '›');
  const bouton = ou.children[0]!;
  const liste = racine.querySelector('.mention-liste')!;
  assert.equal(bouton.tagName, 'BUTTON');
  assert.equal(liste.hidden, true);
  bouton.clic();
  assert.equal(liste.hidden, false);
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
});

test('une place vide disparaît : aucun élément ni écart ne la remplace', () => {
  const seule = creer({ id: 'seule', tete: { gravite: 'info' }, ou: [] });
  assert.deepEqual(classesDesEnfants(seule), ['carte-constat-contexte']);
  assert.deepEqual(classesDesEnfants(seule.children[0]!), ['carte-constat-tete']);

  const sansQuoi = creer({ ...COMPLETE, quoi: undefined, consequence: undefined, geste: undefined, actions: [] });
  assert.deepEqual(classesDesEnfants(sansQuoi), ['carte-constat-contexte', 'carte-constat-encart']);

  const sansPhrase = creer({ ...COMPLETE, quoi: undefined });
  assert.deepEqual(classesDesEnfants(sansPhrase.children[1]!), ['carte-constat-consequence']);
  const sansListe = creer({ ...COMPLETE, ou: [UNE] });
  assert.deepEqual(classesDesEnfants(sansListe.children[0]!), ['carte-constat-tete', 'carte-constat-ou']);
});

test('les écarts sont ceux du socle : 4 px dans le contexte, 8 px avant la phrase, 12 px entre les blocs et au bord, 8 px dans l’encart', () => {
  const feuille = feuilleDuLangage();
  const regle = (selecteur: string): string => {
    const debut = feuille.indexOf(`${selecteur} {`);
    assert.ok(debut >= 0, `règle absente : ${selecteur}`);
    return feuille.slice(debut, feuille.indexOf('}', debut));
  };
  assert.match(regle('.carte-constat'), /padding: var\(--espace-bloc\)/);
  assert.match(regle('.carte-constat > * + *'), /margin-top: var\(--espace-bloc\)/);
  assert.match(regle('.carte-constat > .carte-constat-quoi'), /margin-top: var\(--espace-controle\)/);
  assert.match(regle('.carte-constat-contexte'), /gap: var\(--espace-serre\)/);
  assert.match(regle('.carte-constat-encart'), /padding: var\(--espace-controle\)/);
  assert.match(regle('.carte-constat-encart'), /gap: var\(--espace-controle\)/);
});

// 2. La tête.

test('la tête d’une gravité porte l’icône et le mot du kit, le liseré de son type ; un gabarit, le mot du plugin et un liseré gris', () => {
  const gravite = creer({ id: 'g', tete: { gravite: 'bloquant' }, ou: [UNE], meta: '3 variantes' });
  assert.ok(gravite.classes.has('a-ton') && gravite.classes.has('ton-bloquant'));
  const tete = gravite.querySelector('.carte-constat-tete')!;
  assert.deepEqual(tete.children.map(classeDe), ['gravite', 'carte-constat-meta']);
  assert.equal(tete.children[0]!.textContent, 'Bloquant');
  assert.ok(tete.children[0]!.classes.has('ton-bloquant'));
  assert.equal(tete.children[1]!.textContent, '3 variantes');

  for (const [gabarit, mot] of [['correction', 'Correction'], ['modele', 'Correction par modèle'], ['question', 'Question']] as const) {
    const carte = creer({ id: gabarit, tete: { gabarit }, ou: [UNE] });
    assert.ok(carte.classes.has('a-ton') && carte.classes.has('ton-neutre'), gabarit);
    // Le signe de la question est un `?` tracé en texte : le mot est le dernier nœud de la tête.
    assert.equal(carte.querySelector('.carte-constat-tete')!.children[0]!.childNodes.at(-1)!.textContent, mot);
  }
  const tenu = creer({ id: 't', tete: { gravite: 'tenu' }, ou: [UNE] });
  assert.ok(tenu.classes.has('ton-tenu'));
});

test('les mots de gravité du plugin remplacent ceux du kit ; sans eux, le mot français du kit reste', () => {
  const gravites = { bloquant: 'Blocking', corriger: 'To fix', verifier: 'To check', info: 'Information', tenu: 'Met' };
  const carte = comme(creerCarteDeConstat({ id: 'g', tete: { gravite: 'corriger' }, ou: [UNE] }, {}, { ...TEXTES, gravites }));
  assert.equal(carte.querySelector('.carte-constat-tete')!.children[0]!.textContent, 'To fix');
  assert.equal(creer({ id: 'g', tete: { gravite: 'corriger' }, ou: [UNE] }).querySelector('.carte-constat-tete')!.children[0]!.textContent, 'À corriger');
});

test('un état remplace le mot de la tête ou s’écrit à sa droite, et change le liseré ou la matière de la carte', () => {
  const base = { id: 'e', tete: { gabarit: 'correction' } as const, ou: [UNE] };
  const appliquee = creer({ ...base, etat: 'appliquee' });
  assert.ok(appliquee.classes.has('ton-tenu'));
  assert.equal(appliquee.querySelector('.carte-constat-tete')!.textContent, 'Appliquée');
  // Un constat gardé tel quel est tranché : sa tête et son liseré sont ceux d'une carte appliquée, sans sa gravité.
  const gardee = creer({ id: 'k', tete: { gravite: 'corriger' }, ou: [UNE], etat: 'gardee' });
  assert.ok(gardee.classes.has('ton-tenu') && !gardee.classes.has('ton-corriger'));
  assert.equal(gardee.querySelector('.carte-constat-tete')!.textContent, 'Gardé tel quel');
  const annulee = creer({ ...base, etat: 'annulee' });
  assert.ok(annulee.classes.has('ton-neutre'));
  assert.equal(annulee.querySelector('.carte-constat-tete')!.textContent, 'Annulée dans Figma');
  const plusTard = creer({ ...base, tete: { gabarit: 'question' }, etat: 'plus-tard' });
  assert.ok(plusTard.classes.has('carte-constat-muette'));
  assert.equal(plusTard.querySelector('.carte-constat-tete')!.textContent, 'Plus tard');
  const perimee = creer({ id: 'p', tete: { gravite: 'corriger' }, ou: [UNE], etat: 'perimee' });
  assert.ok(perimee.classes.has('carte-constat-perimee') && perimee.classes.has('ton-corriger'));
  assert.equal(perimee.querySelector('.carte-constat-tete')!.children[0]!.textContent, 'À corriger');
  assert.equal(perimee.querySelector('.carte-constat-meta')!.textContent, 'à relire');
  const ignoree = creer({ id: 'i', tete: { gravite: 'corriger' }, ou: [UNE], etat: 'ignoree', meta: 'Ignoré dans ce fichier' });
  assert.ok(ignoree.classes.has('carte-constat-muette'));
  assert.equal(ignoree.querySelector('.carte-constat-meta')!.textContent, 'Ignoré dans ce fichier');
});

// 3. Les morceaux.

test('un morceau est un texte, une mention ou un mot en gras ; une mention à liste se rend sans dépliage hors de la ligne Où', () => {
  const racine = creer({
    id: 'm',
    tete: { gravite: 'corriger' },
    ou: [UNE],
    quoi: [mots('UCM écrit '), morceauEmphase('medium'), mots(', pas '), morceauMention(TROIS), mots('.')],
  });
  const phrase = racine.querySelector('.carte-constat-phrase')!;
  assert.equal(phrase.textContent, 'UCM écrit medium, pas Jauge3 variantes.');
  assert.equal(phrase.children[0]!.tagName, 'B');
  assert.equal(phrase.children[0]!.textContent, 'medium');
  assert.equal(phrase.querySelectorAll('button').length, 0);
  assert.equal(racine.querySelectorAll('.mention-liste').length, 0);
});

// 4. L'encart de valeurs.

test('une correction a une case par ligne dans l’encart, jamais dans la tête, et une case d’en-tête quand il y a plusieurs lignes', () => {
  const racine = creer(AVEC_CASES([true, true]));
  assert.equal(racine.querySelector('.carte-constat-tete')!.querySelectorAll('input').length, 0);
  const encart = racine.querySelector('.carte-constat-encart')!;
  const cases = encart.querySelectorAll('.carte-constat-case input');
  assert.equal(cases.length, 3);
  assert.deepEqual(cases.map((c) => c.getAttribute('aria-label')), ['Tout cocher', 'Taille 0', 'Taille 1']);
  assert.ok(cases.every((c) => c.classes.has('case') && c.type === 'checkbox'));
  // Chaque case est la première cellule de sa ligne : elle est sur la ligne qui change.
  const lignes = encart.querySelectorAll('.carte-constat-ligne');
  assert.deepEqual(lignes.map((ligne) => classeDe(ligne.children[0]!)), ['carte-constat-case', 'carte-constat-case', 'carte-constat-case']);
  assert.equal(creer(AVEC_CASES([true])).querySelectorAll('.carte-constat-case input').length, 1);
  const deux = AVEC_CASES([true, true]);
  const sansCases = creer({ ...deux, encart: { ...(deux.encart as EncartDeValeurs), cases: false } });
  assert.equal(sansCases.querySelectorAll('input').length, 0);
});

test('la case d’en-tête est partielle quand les lignes diffèrent, cochée quand toutes le sont, vide quand aucune ne l’est', () => {
  const entete = (cochees: boolean[]) => creer(AVEC_CASES(cochees)).querySelector('.carte-constat-titres input')!;
  const partielle = entete([true, false]);
  assert.equal(partielle.indeterminate, true);
  assert.equal(partielle.checked, false);
  const toutes = entete([true, true]);
  assert.deepEqual([toutes.indeterminate, toutes.checked], [false, true]);
  const aucune = entete([false, false]);
  assert.deepEqual([aucune.indeterminate, aucune.checked], [false, false]);
});

test('une ligne sans case laisse sa cellule vide, et la case d’en-tête ne compte pas ses lignes', () => {
  const carte = AVEC_CASES([true, false]);
  const encart = carte.encart as EncartDeValeurs;
  const racine = creer({ ...carte, encart: { ...encart, lignes: [encart.lignes[0]!, { ...encart.lignes[1]!, sansCase: true }] } });
  assert.equal(racine.querySelector('.carte-constat-titres input'), null, 'une seule ligne a une case : pas d’en-tête');
  const lignes = racine.querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres'));
  assert.deepEqual(lignes.map((ligne) => ligne.querySelectorAll('input').length), [1, 0]);
  assert.equal(lignes[1]!.querySelectorAll('.carte-constat-case').length, 1, 'la cellule reste, pour que les colonnes s’alignent');
});

test('casesInactives grise la case d’en-tête et celle de chaque ligne', () => {
  const carte = AVEC_CASES([true, false]);
  const racine = creer({ ...carte, encart: { ...(carte.encart as EncartDeValeurs), casesInactives: true } });
  const cases = racine.querySelectorAll('.carte-constat-case input');
  assert.equal(cases.length, 3);
  assert.ok(cases.every((caseACocher) => caseACocher.disabled));
});

test('cocher une ligne rappelle son identifiant et fait suivre la case d’en-tête ; cocher l’en-tête pose toutes les lignes', () => {
  const lignes: [string, boolean][] = [];
  const toutes: boolean[] = [];
  const racine = creer(AVEC_CASES([true, false]), { ligneCochee: (id, cochee) => lignes.push([id, cochee]), toutesCochees: (cochee) => toutes.push(cochee) });
  const [entete, premiere, seconde] = racine.querySelectorAll('.carte-constat-case input');
  assert.equal(entete!.indeterminate, true);
  seconde!.clic();
  assert.deepEqual(lignes, [['l1', true]]);
  assert.deepEqual([entete!.indeterminate, entete!.checked], [false, true]);
  premiere!.clic();
  assert.deepEqual(lignes.at(-1), ['l0', false]);
  assert.equal(entete!.indeterminate, true);
  entete!.clic();
  assert.deepEqual(toutes, [true]);
  assert.deepEqual([premiere!.checked, seconde!.checked, entete!.indeterminate], [true, true, false]);
  entete!.clic();
  assert.deepEqual(toutes, [true, false]);
  assert.deepEqual([premiere!.checked, seconde!.checked], [false, false]);
});

test('les colonnes de l’encart suivent ce que les lignes portent : case, « qui », avant, flèche, après', () => {
  const encart = (carte: CarteDeConstat) => creer(carte).querySelector('.carte-constat-encart')!;
  const style = (e: ElementDeTest, nom: string): unknown => e.style[nom];
  const complet = encart(AVEC_CASES([true, true]));
  assert.ok(complet.classes.has('carte-constat-avec-qui'));
  assert.equal(style(complet, '--cols'), '16px max-content max-content 14px minmax(0,1fr)');
  assert.equal(style(complet, '--cols-etroit'), '16px fit-content(45%) minmax(0,1fr)');
  const nu = encart(COMPLETE);
  assert.ok(!nu.classes.has('carte-constat-avec-qui'));
  assert.equal(style(nu, '--cols'), 'max-content 14px minmax(0,1fr)');
  assert.equal(style(nu, '--cols-etroit'), '14px minmax(0,1fr)');
});

test('les lignes ont toutes les mêmes cellules dans le même ordre : les colonnes s’alignent d’une ligne à l’autre', () => {
  const encart = creer(AVEC_CASES([true, false, true])).querySelector('.carte-constat-encart')!;
  const lignes = encart.querySelectorAll('.carte-constat-ligne');
  assert.equal(lignes.length, 4);
  const cellules = (ligne: ElementDeTest): string[] => ligne.children.flatMap((c) => (classeDe(c) === 'carte-constat-paire' ? c.children.map(classeDe) : [classeDe(c)]));
  const attendu = cellules(lignes[0]!);
  assert.deepEqual(attendu, ['carte-constat-case', 'carte-constat-qui', 'carte-constat-avant', 'carte-constat-fleche', 'carte-constat-apres']);
  for (const ligne of lignes) assert.deepEqual(cellules(ligne), attendu);
  const titres = encart.querySelector('.carte-constat-titres')!;
  assert.deepEqual([titres.querySelector('.carte-constat-qui')!.textContent, titres.querySelector('.carte-constat-avant')!.textContent, titres.querySelector('.carte-constat-apres')!.textContent], ['Variante', 'Aujourd’hui', 'Après']);
  const feuille = feuilleDuLangage();
  assert.match(feuille, /\.carte-constat-valeurs:not\(\.carte-constat-empile\) \.carte-constat-ligne \{ display: contents; \}/);
  assert.match(feuille, /\.carte-constat-empile \.carte-constat-ligne \{[^}]*grid-template-columns: subgrid/);
});

// 5. La disposition mesurée.

class FauxObservateur {
  static dernier: FauxObservateur | undefined;
  cibles: unknown[] = [];
  constructor(readonly rappel: (entrees: { contentRect: { width: number } }[]) => void) {
    FauxObservateur.dernier = this;
  }
  observe(cible: unknown): void {
    this.cibles.push(cible);
  }
  disconnect(): void {}
  largeur(width: number): void {
    this.rappel([{ contentRect: { width } }]);
  }
}

test('l’encart passe en pile quand les valeurs ne tiennent plus, à 340 px, et revient en colonnes à 520 px', () => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = FauxObservateur;
  try {
    let largeur = 340;
    let mesures = 0;
    const racine = creer(AVEC_CASES([true, true]), {}, () => { mesures += 1; return largeur >= 400; });
    const encart = racine.querySelector('.carte-constat-encart')!;
    const observateur = FauxObservateur.dernier!;
    assert.deepEqual(observateur.cibles, [encart]);
    assert.ok(!encart.classes.has('carte-constat-empile'), 'la carte naît en colonnes, avant toute mesure');
    observateur.largeur(340);
    assert.ok(encart.classes.has('carte-constat-empile'));
    largeur = 520;
    observateur.largeur(520);
    assert.ok(!encart.classes.has('carte-constat-empile'));
    largeur = 399;
    observateur.largeur(399);
    assert.ok(encart.classes.has('carte-constat-empile'));
    const avant = mesures;
    observateur.largeur(399);
    assert.equal(mesures, avant, 'une largeur inchangée ne remesure pas');
    observateur.largeur(0);
    assert.equal(mesures, avant, 'un panneau masqué ne se mesure pas');
    assert.ok(encart.classes.has('carte-constat-empile'));
  } finally {
    delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
  }
});

test('seul l’encart de valeurs se mesure ; sans ResizeObserver, il reste en colonnes', () => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = FauxObservateur;
  try {
    FauxObservateur.dernier = undefined;
    creer({ id: 'c', tete: { gabarit: 'question' }, ou: [UNE], encart: { forme: 'choix', titre: 'Lier à', reponses: [{ id: 'a', texte: [mots('a')] }] } });
    assert.equal(FauxObservateur.dernier, undefined);
  } finally {
    delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
  }
  const sans = creer(AVEC_CASES([true]));
  assert.ok(!sans.querySelector('.carte-constat-encart')!.classes.has('carte-constat-empile'));
});

// 6. Les autres formes d'encart.

const REPONSES: CarteDeConstat = {
  id: 'choix',
  tete: { gabarit: 'question' },
  ou: [UNE],
  encart: {
    forme: 'choix',
    titre: 'Lier à',
    actuel: { titre: 'Aujourd’hui', valeur: [morceauMention(mentionDeValeurEnDur('#fdecec'))] },
    reponses: [
      { id: 'r1', texte: [morceauMention(token('pastille/color/error/outlined/background'))], meta: 'même valeur' },
      { id: 'r2', texte: [morceauMention(token('pastille/color/error/background'))], meta: 'même valeur' },
    ],
    propose: 'r1',
  },
  actions: [{ id: 'lier', libelle: 'Lier', principale: true }],
};

test('une liste à recherche filtre sans accents ni casse, garde la réponse choisie et dit quand rien ne correspond', () => {
  const saisies: string[] = [];
  const recherche = { valeur: '', nomAccessible: 'Rechercher une variable', vide: 'Aucune variable ne correspond à cette recherche.' };
  const reponses = ['Été/bleu/100', 'Été/bleu/200', 'Hiver/gris/100'].map((nom) => ({ id: nom, texte: [mots(nom)] }));
  const carte: CarteDeConstat = { id: 'r', tete: { gabarit: 'question' }, ou: [UNE], encart: { forme: 'choix', titre: 'Variables', recherche, reponses } };
  const vues = (racine: ElementDeTest) => racine.querySelectorAll('.carte-constat-reponse').filter(({ hidden }) => !hidden).map(({ textContent }) => textContent);
  const chercher = (racine: ElementDeTest, texte: string) => { const champ = racine.querySelector('.carte-constat-saisie')!; champ.value = texte; champ.dispatchEvent(new Event('input')); };
  const racine = creer(carte, { saisieChangee: (valeur) => saisies.push(valeur) });
  const vide = racine.querySelector('.carte-constat-recherche-vide')!;
  assert.equal(racine.querySelector('.carte-constat-saisie')!.getAttribute('aria-label'), 'Rechercher une variable');
  assert.equal(vues(racine).length, 3);
  assert.equal(vide.hidden, true);
  chercher(racine, '100 ETE');
  assert.deepEqual(vues(racine), ['Été/bleu/100']);
  chercher(racine, 'rouge');
  assert.deepEqual(vues(racine), []);
  assert.equal(vide.hidden, false);
  assert.deepEqual(saisies, ['100 ETE', 'rouge']);
  // Dessinée de nouveau, la carte garde le texte tapé, et la réponse choisie reste visible.
  const reprise = creer({ ...carte, encart: { ...carte.encart!, recherche: { ...recherche, valeur: 'été' }, propose: 'Hiver/gris/100' } as CarteDeConstat['encart'] });
  assert.deepEqual(vues(reprise), ['Été/bleu/100', 'Été/bleu/200', 'Hiver/gris/100']);
});

test('au-delà de `visibles`, les autres réponses attendent derrière la suite, sauf celle qui est choisie', () => {
  const reponses = ['a', 'b', 'c', 'd'].map((id) => ({ id, texte: [mots(id)] }));
  const racine = creer({ id: 's', tete: { gabarit: 'question' }, ou: [UNE], encart: { forme: 'choix', titre: 'Variables', reponses, visibles: 2, suite: 'Voir les autres', propose: 'd' } });
  const vues = () => racine.querySelectorAll('.carte-constat-reponse').filter(({ hidden }) => !hidden).map(({ textContent }) => textContent);
  assert.deepEqual(vues(), ['a', 'b', 'd']);
  racine.querySelectorAll('button').find(({ textContent }) => textContent.includes('Voir les autres'))!.clic();
  assert.deepEqual(vues(), ['a', 'b', 'c', 'd']);
});

test('une question montre la valeur d’aujourd’hui, puis une réponse par ligne, la proposée choisie d’avance', () => {
  const encart = creer(REPONSES).querySelector('.carte-constat-encart')!;
  assert.equal(encart.dataset['forme'], 'choix');
  assert.deepEqual(classesDesEnfants(encart), ['carte-constat-actuel', 'carte-constat-colonne', 'carte-constat-reponse', 'carte-constat-reponse']);
  assert.equal(encart.children[1]!.textContent, 'Lier à');
  const radios = encart.querySelectorAll('input');
  assert.deepEqual(radios.map((r) => r.type), ['radio', 'radio']);
  assert.equal(new Set(radios.map((r) => r.getAttribute('name'))).size, 1);
  assert.deepEqual(radios.map((r) => r.checked), [true, false]);
  assert.deepEqual(encart.querySelectorAll('.carte-constat-reponse').map((l) => l.classes.has('carte-constat-choisi')), [true, false]);
  assert.equal(encart.querySelectorAll('.carte-constat-reponse-meta')[1]!.textContent, 'même valeur');
});

test('choisir une réponse déplace la mise en avant et rappelle son identifiant', () => {
  const choix: string[] = [];
  const encart = creer(REPONSES, { reponseChoisie: (id) => choix.push(id) }).querySelector('.carte-constat-encart')!;
  const [premiere, seconde] = encart.querySelectorAll('input');
  seconde!.checked = true;
  premiere!.checked = false;
  seconde!.dispatchEvent(new Event('change'));
  assert.deepEqual(choix, ['r2']);
  assert.deepEqual(encart.querySelectorAll('.carte-constat-reponse').map((l) => l.classes.has('carte-constat-choisi')), [false, true]);
});

test('une réponse montre son aperçu : un bouton aux couleurs de l’exemple, ou une rampe', () => {
  const carte: CarteDeConstat = {
    id: 'apercus',
    tete: { gabarit: 'question' },
    ou: [UNE],
    encart: {
      forme: 'choix',
      titre: 'Réponses',
      reponses: [
        { id: 'noir', texte: [mots('Garder le texte noir')], meta: '5,7:1', apercu: { forme: 'exemple', fond: '#3b82f6', encre: '#000000' } },
        { id: 'palette', texte: [morceauMention(mentionDePalette('ambre'))], apercu: { forme: 'rampe', couleurs: ['#fffbeb', '#fef3c7', '#fde68a'] } },
        { id: 'sans', texte: [mots('Sans aperçu')] },
      ],
    },
  };
  const lignes = creer(carte).querySelectorAll('.carte-constat-reponse');
  const exemple = lignes[0]!.querySelector('.carte-constat-apercu-bouton')!;
  assert.equal(exemple.style['background'], '#3b82f6');
  assert.equal(exemple.style['color'], '#000000');
  assert.ok(lignes[0]!.classes.has('carte-constat-avec-apercu'));
  const rampe = lignes[1]!.querySelector('.carte-constat-rampe')!;
  assert.deepEqual(rampe.children.map((c) => c.style['background']), ['#fffbeb', '#fef3c7', '#fde68a']);
  assert.ok(!lignes[2]!.classes.has('carte-constat-avec-apercu'));
  assert.equal(erreursDeCarte(carte).length, 0);
});

test('une mesure a ses titres, une ligne par mode avec son aperçu, son contraste, son seuil et son état ; la ligne courante est mise en avant', () => {
  const dark = mentionDeMode([{ collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true }])!;
  const light = mentionDeMode([{ collection: 'Theme', mode: 'Light', modesDeLaCollection: 2, changeLeResultat: true }])!;
  const carte: CarteDeConstat = {
    id: 'mesure',
    tete: { gravite: 'verifier' },
    ou: [UNE, dark],
    encart: {
      forme: 'mesure',
      seuil: '4,5:1',
      titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
      lignes: [
        { gauche: light, fond: '#ffffff', encre: '#1a1a1a', ratio: '17,40:1', tenu: true },
        { gauche: dark, fond: '#000000', encre: '#1a1a1a', ratio: '1,20:1', tenu: false, courante: true },
      ],
    },
  };
  const encart = creer(carte).querySelector('.carte-constat-encart')!;
  assert.equal(encart.dataset['forme'], 'mesure');
  const lignes = encart.querySelectorAll('.carte-constat-mesure-ligne');
  assert.equal(lignes.length, 3);
  assert.deepEqual(textes(lignes[0]!.children.filter((c) => c.classes.has('carte-constat-colonne'))), ['Mode', 'Aperçu', 'Contraste', 'Seuil']);
  assert.deepEqual(lignes.map((l) => l.classes.has('carte-constat-courante')), [false, false, true]);
  const echantillon = lignes[2]!.querySelector('.carte-constat-echantillon')!;
  assert.equal(echantillon.style['background'], '#000000');
  assert.equal(echantillon.style['color'], '#1a1a1a');
  assert.equal(lignes[2]!.querySelector('.carte-constat-ratio')!.textContent, '1,20:1');
  assert.equal(lignes[2]!.querySelector('.carte-constat-seuil')!.textContent, '4,5:1');
  const etats = lignes.slice(1).map((l) => l.querySelector('.carte-constat-etat')!);
  assert.deepEqual(etats.map((e) => e.getAttribute('title')), ['seuil tenu', 'sous le seuil']);
  assert.ok(etats[0]!.classes.has('carte-constat-tenu') && etats[1]!.classes.has('carte-constat-sous-le-seuil'));
});

test('une liste montre son titre puis une ligne par élément ; une rampe montre ses couleurs, le rang manquant et le rang visé, puis sa légende', () => {
  const liste = creer({
    id: 'liste',
    tete: { gravite: 'verifier' },
    ou: [mentionDeCollection('Brands')],
    encart: { forme: 'liste', titre: 'Variables', lignes: [[morceauMention(token('a/b'))], [mots('Deux'), morceauEmphase('fois')]] },
  }).querySelector('.carte-constat-encart')!;
  assert.equal(liste.dataset['forme'], 'liste');
  assert.deepEqual(classesDesEnfants(liste), ['carte-constat-colonne', 'carte-constat-liste-ligne', 'carte-constat-liste-ligne']);
  assert.equal(liste.children[2]!.textContent, 'Deuxfois');
  const sansTitre = creer({ id: 'l2', tete: { gravite: 'info' }, ou: [], encart: { forme: 'liste', lignes: [[mots('x')]] } }).querySelector('.carte-constat-encart')!;
  assert.deepEqual(classesDesEnfants(sansTitre), ['carte-constat-liste-ligne']);

  const rampe = creer({
    id: 'rampe',
    tete: { gabarit: 'correction' },
    ou: [],
    encart: { forme: 'rampe', couleurs: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd'], manque: 0, cible: 2, legende: [mots('la nuance 50 manque')] },
  }).querySelector('.carte-constat-encart')!;
  assert.equal(rampe.dataset['forme'], 'rampe');
  const cases = rampe.querySelectorAll('.carte-constat-rampe')[0]!.children;
  assert.deepEqual(cases.map((c) => [c.classes.has('carte-constat-manque'), c.classes.has('carte-constat-cible')]), [[true, false], [false, false], [false, true], [false, false]]);
  assert.equal(cases[0]!.style['background'], undefined, 'le rang manquant n’a pas de couleur');
  assert.equal(cases[1]!.style['background'], '#dbeafe');
  assert.equal(rampe.querySelector('.carte-constat-legende')!.textContent, 'la nuance 50 manque');
});

// 7. Les actions.

const ACTIONS_VARIEES: CarteDeConstat['actions'] = [
  { id: 'sans-suite', libelle: 'Ne plus proposer', rare: true },
  { id: 'plus-tard', libelle: 'Plus tard' },
  { id: 'lier', libelle: 'Lier', principale: true },
  { id: 'ignorer', libelle: 'Ignorer', rare: true },
  { id: 'selectionner', libelle: 'Sélectionner' },
];

test('le bouton bordé vient d’abord, puis les boutons texte, puis « ⋯ » qui range les actions rares', () => {
  const actions: string[] = [];
  const racine = creer({
    ...REPONSES,
    actions: ACTIONS_VARIEES,
  }, { action: (id) => actions.push(id) });
  const rangee = racine.querySelector('.carte-constat-actions')!;
  assert.deepEqual(rangee.children.map((c) => c.textContent), ['Lier', 'Plus tard', 'Sélectionner', '⋯Ne plus proposerIgnorer']);
  const [principale, ...suite] = rangee.children;
  assert.ok(principale!.classes.has('btn') && principale!.classes.has('btn-secondary') && principale!.classes.has('btn-compact'));
  assert.ok(suite.slice(0, 2).every((b) => b.classes.has('btn-texte')));
  principale!.clic();
  suite[0]!.clic();
  assert.deepEqual(actions, ['lier', 'plus-tard']);
});

test('« ⋯ » s’ouvre en menu, rappelle l’action choisie, puis se referme ; Échap le referme aussi', () => {
  const actions: string[] = [];
  const racine = creer({ ...REPONSES, actions: [{ id: 'lier', libelle: 'Lier', principale: true }, { id: 'ignorer', libelle: 'Ignorer', rare: true }, { id: 'sans-suite', libelle: 'Ne plus proposer', rare: true }] }, { action: (id) => actions.push(id) });
  const plus = racine.querySelector('.carte-constat-plus')!;
  const menu = racine.querySelector('.carte-constat-menu')!;
  assert.equal(plus.getAttribute('aria-label'), 'Plus d’actions');
  assert.equal(plus.getAttribute('title'), 'Plus d’actions');
  assert.equal(plus.getAttribute('aria-haspopup'), 'menu');
  assert.equal(plus.getAttribute('aria-expanded'), 'false');
  assert.equal(menu.getAttribute('role'), 'menu');
  assert.equal(menu.hidden, true);
  plus.clic();
  assert.equal(menu.hidden, false);
  assert.equal(plus.getAttribute('aria-expanded'), 'true');
  assert.deepEqual(menu.children.map((m) => [m.getAttribute('role'), m.textContent]), [['menuitem', 'Ignorer'], ['menuitem', 'Ne plus proposer']]);
  menu.children[1]!.clic();
  assert.deepEqual(actions, ['sans-suite']);
  assert.equal(menu.hidden, true);
  assert.equal(plus.getAttribute('aria-expanded'), 'false');
  plus.clic();
  racine.querySelector('.carte-constat-plus-hote')!.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
  assert.equal(menu.hidden, true);
  plus.clic();
  plus.clic();
  assert.equal(menu.hidden, true, 'un second clic sur « ⋯ » referme le menu');
});

test('sans action rare il n’y a pas de « ⋯ » ; sans action il n’y a pas de rangée ; les rappels absents ne font rien', () => {
  const sansRare = creer(COMPLETE);
  assert.equal(sansRare.querySelectorAll('.carte-constat-plus').length, 0);
  assert.equal(creer({ ...COMPLETE, actions: undefined }).querySelectorAll('.carte-constat-actions').length, 0);
  const nu = creer({ ...AVEC_CASES([true, false]), actions: [{ id: 'a', libelle: 'A', principale: true }, { id: 'b', libelle: 'B', rare: true }] });
  nu.querySelector('.carte-constat-case input')!.clic();
  nu.querySelector('.btn')!.clic();
  nu.querySelector('.carte-constat-plus')!.clic();
  nu.querySelector('.carte-constat-menu')!.children[0]!.clic();
  assert.equal(nu.querySelector('.carte-constat-menu')!.hidden, true);
});

test('un morceau discret se pose dans un span gris, un texte simple reste un nœud de texte', () => {
  const carte: CarteDeConstat = {
    id: 'discret', tete: { gabarit: 'correction' }, ou: [],
    quoi: [morceauTexte('Après : '), morceauDiscret('aucun scope')],
  };
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES));
  const discrets = rendue.querySelectorAll('.carte-constat-discret');
  assert.deepEqual(discrets.map((noeud) => noeud.textContent), ['aucun scope']);
  assert.equal(comme(rendue.querySelector('.carte-constat-phrase')).textContent, 'Après : aucun scope');
  assert.match(feuilleDuLangage(), /\.carte-constat-discret \{[^}]*color: var\(--texte-second\)/);
});

// 8. Les lectures que les plugins font d'une carte dessinée.

test('figerLesReponses désactive chaque réponse de l’encart de choix, puis les réactive', () => {
  const racine = creer(REPONSES);
  const radios = racine.querySelectorAll('.carte-constat-reponse input');
  assert.equal(radios.length, 2);
  figerLesReponses(racine as unknown as HTMLElement, true);
  assert.deepEqual(radios.map((r) => r.disabled), [true, true]);
  figerLesReponses(racine as unknown as HTMLElement, false);
  assert.deepEqual(radios.map((r) => r.disabled), [false, false]);
});

test('figerLesReponses ne touche ni les boutons ni les cases d’une carte sans réponse', () => {
  const racine = creer({ ...COMPLETE, actions: [{ id: 'a', libelle: 'A', principale: true }] });
  const etats = (): boolean[] => [...racine.querySelectorAll('button'), ...racine.querySelectorAll('input')].map((e) => e.disabled);
  const avant = etats();
  assert.ok(avant.length > 0);
  figerLesReponses(racine as unknown as HTMLElement, true);
  assert.deepEqual(etats(), avant);
});

test('boutonsDAction rend les boutons visibles de la rangée dans l’ordre, sans « ⋯ » ni les actions rangées dessous', () => {
  const racine = creer({
    ...REPONSES,
    actions: ACTIONS_VARIEES,
  });
  assert.deepEqual(boutonsDAction(racine as unknown as HTMLElement).map((b) => b.textContent), ['Lier', 'Plus tard', 'Sélectionner']);
});

test('boutonsDAction rend une liste vide pour une carte sans action, et parcourt toutes les cartes d’un conteneur', () => {
  assert.deepEqual(boutonsDAction(creer({ ...COMPLETE, actions: undefined }) as unknown as HTMLElement), []);
  const conteneur = comme(document.createElement('div'));
  conteneur.append(creer({ ...REPONSES }), creer({ ...REPONSES, id: 'autre', actions: [{ id: 'a', libelle: 'A' }, { id: 'b', libelle: 'B', rare: true }] }));
  assert.deepEqual(boutonsDAction(conteneur as unknown as HTMLElement).map((b) => b.textContent), ['Lier', 'A']);
});

test('poserAvantLesActions place le nœud juste avant la rangée d’actions, ou en fin de carte sans rangée', () => {
  const avec = creer(REPONSES);
  const note = document.createElement('p');
  poserAvantLesActions(avec as unknown as HTMLElement, note);
  const enfants = avec.children;
  assert.equal(enfants[enfants.length - 2], note);
  assert.ok(enfants[enfants.length - 1]!.classes.has('carte-constat-actions'));
  const sans = creer({ ...REPONSES, actions: undefined });
  const autre = document.createElement('p');
  poserAvantLesActions(sans as unknown as HTMLElement, autre);
  assert.equal(sans.children[sans.children.length - 1], autre);
});

test('une réponse tirée dessine son encart de valeurs après les réponses, et figer les réponses laisse ses cases', () => {
  const cochees: Array<[string, boolean]> = [];
  const effet: EncartDeValeurs = { forme: 'valeurs', titreAvant: 'Aujourd’hui', titreApres: 'Après', cases: true, lignes: [{ id: 'l', avant: [mots('aucune règle')], apres: [mots('taille')] }] };
  const carte = creer(
    { id: 'q', tete: { gabarit: 'question' }, ou: [UNE], encart: { forme: 'choix', titre: 'Taille', reponses: [{ id: 'a', texte: [mots('A')] }, { id: 'b', texte: [mots('B')] }], propose: 'b', effet } },
    { ligneCochee: (id, coche) => cochees.push([id, coche]) },
  );
  const encarts = carte.querySelectorAll('.carte-constat-encart');
  assert.equal(encarts.length, 2);
  assert.equal(encarts[0]!.querySelectorAll('.carte-constat-reponse').length, 2);
  assert.ok(encarts[1]!.classes.has('carte-constat-valeurs'));
  figerLesReponses(carte as unknown as HTMLElement, true);
  assert.deepEqual(carte.querySelectorAll('.carte-constat-reponse input').map((entree) => entree.disabled), [true, true]);
  const caseDeLigne = encarts[1]!.querySelector('input')!;
  assert.equal(caseDeLigne.disabled, false);
  caseDeLigne.clic();
  assert.deepEqual(cochees, [['l', false]]);
});

// ---------- La bascule de la tête et la carte montrée (P60, lot 5.1) ----------

const VOIR = { id: 'voir', libelle: 'Voir', signe: 'voir-dans-le-tableau', nomAccessible: 'Voir primary/ring dans le tableau', enfoncee: false };
const AVEC_BASCULE: CarteDeConstat = { id: 'bascule', tete: { gravite: 'corriger' }, meta: '3 lignes', ou: [], quoi: [mots('Une phrase.')], actions: [VOIR] };

test('une bascule se pose au bout de la tête, sans rangée d’actions', () => {
  const appuis: string[] = [];
  const racine = creer(AVEC_BASCULE, { action: (id) => appuis.push(id) });
  const tete = racine.querySelector('.carte-constat-tete')!;
  assert.deepEqual(classesDesEnfants(tete), ['gravite', 'carte-constat-meta', 'carte-constat-bascule']);
  assert.equal(racine.querySelector('.carte-constat-actions'), null);
  const bascule = tete.querySelector('.carte-constat-bascule')!;
  assert.equal(bascule.getAttribute('aria-pressed'), 'false');
  assert.equal(bascule.getAttribute('aria-label'), 'Voir primary/ring dans le tableau');
  assert.equal(bascule.textContent, 'Voir');
  assert.equal(bascule.querySelector('svg')!.getAttribute('width'), '14');
  assert.equal(racine.classes.has('carte-constat-montree'), false);
  assert.deepEqual(boutonsDAction(racine as unknown as ParentNode), []);
  bascule.clic();
  assert.deepEqual(appuis, ['voir']);
  assert.equal(bascule.getAttribute('aria-pressed'), 'false', 'le plugin change l’état, pas l’appui');
});

test('les autres actions restent dans leur rangée, et une bascule inactive ne répond pas', () => {
  const appuis: string[] = [];
  const racine = creer({ ...AVEC_BASCULE, actions: [{ ...VOIR, inactive: true }, { id: 'ignorer', libelle: 'Ignorer' }] }, { action: (id) => appuis.push(id) });
  assert.deepEqual(textes(racine.querySelectorAll('.carte-constat-actions > button')), ['Ignorer']);
  const bascule = racine.querySelector('.carte-constat-bascule')!;
  assert.equal(bascule.disabled, true);
  bascule.clic();
  assert.deepEqual(appuis, []);
});

test('une carte dessinée enfoncée est montrée, et `marquerLaCarteMontree` la bascule sans la redessiner', () => {
  const racine = creer({ ...AVEC_BASCULE, actions: [{ ...VOIR, enfoncee: true }] });
  const bascule = racine.querySelector('.carte-constat-bascule')!;
  assert.equal(racine.classes.has('carte-constat-montree'), true);
  assert.equal(bascule.getAttribute('aria-pressed'), 'true');
  marquerLaCarteMontree(racine as unknown as HTMLElement, false);
  assert.equal(racine.classes.has('carte-constat-montree'), false);
  assert.equal(bascule.getAttribute('aria-pressed'), 'false');
  marquerLaCarteMontree(racine as unknown as HTMLElement, true);
  assert.equal(racine.classes.has('carte-constat-montree'), true);
  assert.equal(bascule.getAttribute('aria-pressed'), 'true');
  assert.equal(racine.querySelector('.carte-constat-bascule'), bascule, 'le même bouton');
});

test('une bascule passe avant la mention d’origine d’une tête', () => {
  const tete = comme(document.createElement('div'));
  const titre = comme(document.createElement('span'));
  const origine = comme(document.createElement('span'));
  origine.className = 'origine';
  tete.append(titre, origine);
  const bascule = comme(poserLaBascule(tete as unknown as HTMLElement, VOIR, () => {}));
  assert.deepEqual(tete.children, [titre, bascule, origine]);
});

test('la feuille du langage cerne la carte montrée sans toucher à son liseré gauche', () => {
  const regle = /\.carte-constat\.carte-constat-montree \{([^}]*)\}/.exec(feuilleDuLangage())?.[1] ?? '';
  assert.match(regle, /box-shadow: inset 0 0 0 1px var\(--texte-marque\)/);
  assert.match(regle, /border-top-color: var\(--texte-marque\)/);
  assert.doesNotMatch(regle, /border-color|border-left/);
});


test('les réponses permanentes restent visibles après les trois premières', () => {
  const a = creer({id:'reponses',tete:{gabarit:'question'},ou:[],encart:{forme:'choix',titre:'Réponses',visibles:3,suite:'Voir l’autre',reponses:Array.from({length:6},(_,i)=>({id:String(i),texte:[morceauTexte(String(i))],toujoursVisible:i>3}))}});
  const lignes=a.querySelectorAll('.carte-constat-reponse');
  assert.deepEqual(lignes.map(l=>l.hidden),[false,false,false,true,false,false]);
});
test('le bouton d’une ligne d’objet porte le nom accessible de son action (audit socle-interface-et-travailleurs-003)', () => {
  const a = creer({ id: 'lignes', tete: { gabarit: 'question' }, ou: [], objets: { forme: 'objets', lignes: ['a', 'b'].map((id) => ({ id, nom: [morceauTexte(id)], nomAccessible: id, action: { id, libelle: 'Choisir', nomAccessible: `Choisir : ${id}` } })) } });
  assert.deepEqual(a.querySelectorAll('button').filter((b) => b.textContent === 'Choisir').map((b) => b.getAttribute('aria-label')), ['Choisir : a', 'Choisir : b']);
});
test('une paire de pastilles ne dessine aucun échantillon de texte',()=>{
  const a=creer({id:'couleurs',tete:{gabarit:'question'},ou:[],objets:{forme:'objets',lignes:[{id:'p',nom:[morceauTexte('a et b')],nomAccessible:'a et b',avant:{paire:{couleurs:['#000000','#FFFFFF'],contraste:'21,0'}}}]}});
  assert.equal(a.querySelectorAll('.carte-constat-exemple').length,0);
  assert.match(a.textContent,/21,0/);
});
