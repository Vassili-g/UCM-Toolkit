/** `creerMention` dessine ce que le kit calcule : rôle, segments, signes, survol et liste dépliable, sans rien recalculer. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  mentionDeChamp,
  mentionDeCollection,
  mentionDeComposantImbrique,
  mentionDeFichier,
  mentionDeLayer,
  mentionDeMode,
  mentionDePalette,
  mentionDeRole,
  mentionDeScope,
  mentionDeToken,
  mentionDeValeurEnDur,
  mentionDeVariable,
  mentionDeVariantes,
  type JeuDeMention,
  type Mention,
} from '@ucm-kit/core/referentiel';
import type { LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { creerListeDeMention, creerMention } from '../src/ui/Mention';

import { avecClasse, descendants, Noeud } from './aides/noeudsDeMention';

const noeud = (element: unknown): Noeud => element as Noeud;
const classesDe = (element: unknown): string[] => [...noeud(element).classes].sort();
/** Les segments d'une mention : les `mention-seg` de ses enfants directs. */
const segmentsDe = (racine: Noeud): Noeud[] => racine.enfants.filter((enfant) => enfant.classes.has('mention-seg'));
const balises = (racine: Noeud): string[] => racine.enfants.map((enfant) => (enfant.classes.has('mention-seg') ? 'seg' : enfant.balise));
const signesDe = (racine: Noeud): Noeud[] => avecClasse(racine, 'mention-signe');

type Propriete = ReleveDeComposant['proprietes'][number];
const variante = (nom: string, valeurs: string[]): Propriete => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0]! });
const produit = (proprietes: readonly Propriete[]): Record<string, string>[] =>
  proprietes.reduce<Record<string, string>[]>((acc, p) => acc.flatMap((valeurs) => (p.valeurs ?? []).map((v) => ({ ...valeurs, [p.nom]: v }))), [{}]);
const jeuDe = (nom: string, proprietes: readonly Propriete[]): JeuDeMention => ({
  jeu: { nom },
  proprietes: [...proprietes],
  variants: produit(proprietes).map((valeurs, i) => ({ id: `${nom}:${i}`, valeurs })),
});
/** Pastille : quatre propriétés, aucune valeur n'y est écrite deux fois. Etiquette : `Default` dans Type et dans Size. */
const PASTILLE = jeuDe('Pastille', [variante('Teinte', ['Primaire', 'Neutre', 'Danger']), variante('Forme', ['Ronde', 'Carree']), variante('Etat', ['Repos', 'Survol', 'Inactif']), variante('Taille', ['Petite', 'Moyenne', 'Grande'])]);
const ETIQUETTE = jeuDe('Etiquette', [variante('Type', ['Default', 'Info']), variante('Size', ['Default', 'Large'])]);
const variantsOu = (jeu: JeuDeMention, filtre: Partial<Record<string, string[]>>) =>
  jeu.variants.filter((v) => Object.entries(filtre).every(([nom, valeurs]) => valeurs!.includes(v.valeurs[nom]!)));

const calque = (id: string, nom: string, type: string, parent: string | null, plus: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1,
  dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [], ...plus,
});
const instanceDe = (nom: string) => ({ cle: `cle-${nom}`, nom, distante: false, pilotee: null });
const piece = (nom: string, layers: LayerLu[], dansInstances: LayerLu[] = []) => ({
  id: `piece:${nom}`, cle: nom, nom, proprietes: [],
  variants: [{ id: `${nom}:v`, nom: 'v', valeurs: {}, liaisons: [], layers, dansInstances }],
});
const hote = (layers: LayerLu[], dansInstances: LayerLu[] = []) => ({ id: 'p1', nom: 'p1', valeurs: {}, layers, dansInstances, modesEffectifs: {} });
/** Trait dans Pictogramme dans .enveloppePastille, puis quatre porteurs pour l'abrégé. */
function layerADeuxPorteurs(): Mention {
  const racine = calque('w1', 'Racine', 'FRAME', null);
  const pictogramme = calque('w2', 'Picto', 'INSTANCE', 'w1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const trait = calque('w3', 'Trait', 'VECTOR', 'w2');
  return mentionDeLayer({ variants: [hote([calque('h1', 'Pastille', 'COMPONENT', null)])], wrappers: [piece('.enveloppePastille', [racine, pictogramme], [trait])] }, trait);
}
function layerAbrege(): Mention {
  const racine = calque('w1', 'Racine', 'FRAME', null);
  const a = calque('w2', 'A', 'INSTANCE', 'w1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const b = calque('w3', 'B', 'INSTANCE', 'w2', { sorte: 'dependance', instanceDe: instanceDe('Cadre') });
  const c = calque('w4', 'C', 'INSTANCE', 'w3', { sorte: 'dependance', instanceDe: instanceDe('Gabarit') });
  const trait = calque('w5', 'Trait', 'VECTOR', 'w4');
  return mentionDeLayer({ variants: [], wrappers: [piece('.enveloppePastille', [racine, a, b, c], [trait])] }, trait);
}
function layerSansPorteur(): Mention {
  const texte = calque('h3', 'Libelle', 'TEXT', 'h1');
  return mentionDeLayer({ variants: [hote([calque('h1', 'Pastille', 'COMPONENT', null), texte])] }, texte);
}
function dixHuitVariantes(): Mention {
  return mentionDeVariantes(PASTILLE, variantsOu(PASTILLE, { Forme: ['Ronde'], Etat: ['Repos', 'Survol'] }));
}

// Structure de chaque sorte

test('le composant analysé est un span violet à un segment, signe du composant, nom en gras', () => {
  const racine = noeud(creerMention(mentionDeVariantes(PASTILLE, [])));
  assert.equal(racine.balise, 'span');
  assert.deepEqual(classesDe(racine), ['mention', 'mention-sujet']);
  const [seg] = segmentsDe(racine);
  assert.equal(segmentsDe(racine).length, 1);
  assert.equal(signesDe(seg!).length, 1);
  assert.equal(avecClasse(seg!, 'mention-nom')[0]!.textContent, 'Pastille');
  assert.equal(racine.getAttribute('title'), null);
});

test('une variante seule : nom, une valeur par segment, la paire Figma au survol, et rien à cliquer', () => {
  const [une] = variantsOu(PASTILLE, { Teinte: ['Primaire'], Forme: ['Ronde'], Etat: ['Repos'], Taille: ['Petite'] });
  const racine = noeud(creerMention(mentionDeVariantes(PASTILLE, [une!])));
  assert.equal(racine.balise, 'span', 'une variante seule ne réagit pas au clic');
  assert.deepEqual(classesDe(racine), ['mention', 'mention-sujet']);
  assert.equal(racine.getAttribute('title'), 'Teinte=Primaire, Forme=Ronde, Etat=Repos, Taille=Petite');
  assert.equal(racine.getAttribute('aria-expanded'), null);
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['Pastille', 'Primaire', 'Ronde', 'Repos', 'Petite']);
  assert.equal(signesDe(racine).length, 1, 'le signe de la variante se pose une fois, devant le nom');
  assert.equal(avecClasse(racine, 'mention-compte').length, 0);
  assert.equal(creerListeDeMention(mentionDeVariantes(PASTILLE, [une!]), racine as unknown as HTMLElement), null);
});

test('plusieurs variantes : un bouton replié, le compte qui déplie, les valeurs communes devant', () => {
  const racine = noeud(creerMention(dixHuitVariantes()));
  assert.equal(racine.balise, 'button');
  assert.equal(racine.type, 'button');
  assert.deepEqual(classesDe(racine), ['mention', 'mention-sujet']);
  assert.equal(racine.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['Pastille', 'Ronde', '18 variantes']);
  const [compte] = avecClasse(racine, 'mention-compte');
  assert.ok(compte, 'le segment du nombre porte mention-compte');
  assert.equal(avecClasse(compte!, 'mention-deplier').length, 1, 'le chevron est dans le segment du compte');
  assert.equal(racine.getAttribute('title'), null);
});

test('toutes les variantes : un span sans chevron, rien à déplier', () => {
  const racine = noeud(creerMention(mentionDeVariantes(PASTILLE, PASTILLE.variants)));
  assert.equal(racine.balise, 'span');
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['Pastille', 'toutes les variantes']);
  assert.equal(avecClasse(racine, 'mention-deplier').length, 0);
});

test('une pièce interne et une dépendance : un seul segment, le rôle dans la racine, le signe de l’instance', () => {
  const unePiece = noeud(creerMention(mentionDeComposantImbrique('.enveloppePastille', 'piece-interne')));
  assert.deepEqual(classesDe(unePiece), ['mention', 'mention-piece']);
  assert.equal(segmentsDe(unePiece).length, 1);
  assert.equal(signesDe(unePiece).length, 1);
  assert.equal(unePiece.textContent, '.enveloppePastille');
  const uneDependance = noeud(creerMention(mentionDeComposantImbrique('Pictogramme', 'dependance')));
  assert.deepEqual(classesDe(uneDependance), ['mention', 'mention-dependance']);
  assert.equal(avecClasse(uneDependance, 'mention-nom')[0]!.textContent, 'Pictogramme');
});

test('un mode : un seul segment, le rôle mode, la collection au survol', () => {
  const mention = mentionDeMode([{ collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true }]);
  assert.ok(mention);
  const racine = noeud(creerMention(mention));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-mode']);
  assert.equal(racine.getAttribute('title'), 'Collection Theme');
  assert.equal(racine.textContent, 'Dark');
  assert.equal(signesDe(racine).length, 1);
});

test('deux modes : le signe du mode se pose une fois', () => {
  const mention = mentionDeMode([
    { collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true },
    { collection: 'Density', mode: 'Compact', modesDeLaCollection: 3, changeLeResultat: true },
  ]);
  const racine = noeud(creerMention(mention!));
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['Dark', 'Compact']);
  assert.equal(signesDe(racine).length, 1);
  assert.equal(racine.getAttribute('title'), 'Collections Theme, Density');
});

test('le préfixe d’Etiquette est rendu : Type=Default et Size=Default, jamais Default seul', () => {
  const [une] = variantsOu(ETIQUETTE, { Type: ['Default'], Size: ['Default'] });
  const racine = noeud(creerMention(mentionDeVariantes(ETIQUETTE, [une!])));
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['Etiquette', 'Type=Default', 'Size=Default']);
  assert.equal(racine.getAttribute('title'), 'Type=Default, Size=Default');
  assert.equal(avecClasse(racine, 'mention-propriete').map((p) => p.textContent).join('|'), 'Type=|Size=', 'le nom de la propriété se lit plus discret que sa valeur');
});

// Layers

test('un layer sans porteur : un segment, le signe de son type, son nom, aucun séparateur', () => {
  const racine = noeud(creerMention(layerSansPorteur()));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-layer']);
  assert.equal(avecClasse(racine, 'mention-sep').length, 0);
  assert.equal(signesDe(racine).length, 1);
  assert.equal(racine.textContent, 'Libelle');
});

test('un layer à deux porteurs : une seule pastille, l’encre de chaque rôle, un séparateur après chaque porteur', () => {
  const racine = noeud(creerMention(layerADeuxPorteurs()));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-layer']);
  assert.equal(segmentsDe(racine).length, 1, 'une pastille, pas une par porteur');
  const [pastille] = segmentsDe(racine);
  assert.equal(avecClasse(pastille!, 'mention-porteur-piece')[0]!.textContent, '.enveloppePastille');
  assert.equal(avecClasse(pastille!, 'mention-porteur-dependance')[0]!.textContent, 'Pictogramme');
  assert.deepEqual(avecClasse(pastille!, 'mention-sep').map((sep) => sep.textContent), ['›', '›'], 'un séparateur après chaque porteur, le dernier devant le nom');
  assert.equal(avecClasse(pastille!, 'mention-fin')[0]!.textContent, 'Trait');
  assert.equal(signesDe(pastille!).length, 3, 'un signe par porteur et un pour le layer');
  assert.deepEqual(pastille!.enfants.map((enfant) => enfant.balise === 'wbr' ? 'wbr' : [...enfant.classes][0]),
    ['mention-porteur-piece', 'mention-sep', 'wbr', 'mention-porteur-dependance', 'mention-sep', 'wbr', 'mention-fin']);
});

test('un layer abrégé : le premier porteur, « … », le dernier, et le chemin complet au survol', () => {
  const racine = noeud(creerMention(layerAbrege()));
  assert.equal(racine.getAttribute('title'), '.enveloppePastille › Pictogramme › Cadre › Gabarit › Trait');
  const [pastille] = segmentsDe(racine);
  assert.equal(avecClasse(pastille!, 'mention-ellipse')[0]!.textContent, '…');
  assert.equal(avecClasse(pastille!, 'mention-porteur-piece').length, 1);
  assert.equal(avecClasse(pastille!, 'mention-porteur-dependance')[0]!.textContent, 'Gabarit');
  assert.equal(signesDe(pastille!).length, 3, 'l’ellipse n’a pas de signe');
});

// Dépliage

test('un clic sur le bouton montre la liste, un second la cache, et aria-expanded suit', () => {
  const mention = dixHuitVariantes();
  const bouton = noeud(creerMention(mention));
  const liste = noeud(creerListeDeMention(mention, bouton as unknown as HTMLElement));
  assert.ok(liste.classes.has('mention-liste'));
  assert.equal(liste.hidden, true, 'la liste est repliée au départ');
  assert.equal(bouton.getAttribute('aria-controls'), liste.id);
  assert.ok(liste.id.length > 0);
  bouton.click();
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
  assert.equal(liste.hidden, false);
  bouton.click();
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  assert.equal(liste.hidden, true);
});

test('la liste montre les trois premières variantes, puis « Voir les 15 autres » découvre le reste', () => {
  const mention = dixHuitVariantes();
  const bouton = noeud(creerMention(mention));
  const liste = noeud(creerListeDeMention(mention, bouton as unknown as HTMLElement));
  const lignes = () => liste.enfants.filter((enfant) => enfant.classes.has('mention'));
  assert.equal(lignes().length, 3);
  assert.ok(lignes().every((ligne) => ligne.balise === 'span' && ligne.classes.has('mention-sujet')), 'chaque variante de la liste est une variante seule, au survol');
  assert.equal(lignes()[0]!.getAttribute('title'), 'Teinte=Primaire, Forme=Ronde, Etat=Repos, Taille=Petite');
  const [autres] = liste.enfants.filter((enfant) => enfant.balise === 'button');
  assert.ok(autres, 'le bouton des autres');
  assert.equal(autres!.textContent, 'Voir les 15 autres');
  assert.ok(autres!.classes.has('btn-texte'));
  autres!.click();
  assert.equal(lignes().length, 18);
  assert.equal(liste.enfants.some((enfant) => enfant.balise === 'button'), false, 'le bouton disparaît une fois le reste découvert');
});

test('sans variante en plus, la liste n’a pas de bouton « Voir les autres »', () => {
  const trois = variantsOu(PASTILLE, { Teinte: ['Primaire'], Forme: ['Ronde'], Etat: ['Repos'], Taille: ['Petite', 'Moyenne', 'Grande'] });
  const mention = mentionDeVariantes(PASTILLE, trois);
  const bouton = creerMention(mention);
  const liste = noeud(creerListeDeMention(mention, bouton as unknown as HTMLElement));
  assert.equal(liste.enfants.filter((enfant) => enfant.balise === 'button').length, 0);
});

test('deux mentions à liste ont deux listes d’identifiants différents', () => {
  const mention = dixHuitVariantes();
  const a = creerMention(mention);
  const b = creerMention(mention);
  const listeA = noeud(creerListeDeMention(mention, a as unknown as HTMLElement));
  const listeB = noeud(creerListeDeMention(mention, b as unknown as HTMLElement));
  assert.notEqual(listeA.id, listeB.id);
});

// Coupure de ligne

test('un <wbr> sépare deux segments, aucun ne coupe un segment', () => {
  const [une] = variantsOu(PASTILLE, { Teinte: ['Primaire'], Forme: ['Ronde'], Etat: ['Repos'], Taille: ['Petite'] });
  const racine = noeud(creerMention(mentionDeVariantes(PASTILLE, [une!])));
  assert.deepEqual(balises(racine), ['seg', 'wbr', 'seg', 'wbr', 'seg', 'wbr', 'seg', 'wbr', 'seg']);
  for (const seg of segmentsDe(racine)) assert.equal(descendants(seg).filter((enfant) => enfant.balise === 'wbr').length, 0, 'un segment ne se coupe pas');
  const unSeul = noeud(creerMention(mentionDeVariantes(PASTILLE, [])));
  assert.deepEqual(balises(unSeul), ['seg']);
});

test('dans un layer, la coupure se fait après le séparateur d’un porteur, jamais dans un porteur', () => {
  const [pastille] = segmentsDe(noeud(creerMention(layerADeuxPorteurs())));
  for (const porteur of pastille!.enfants.filter((enfant) => [...enfant.classes].some((classe) => classe.startsWith('mention-porteur-')))) {
    assert.equal(descendants(porteur).filter((enfant) => enfant.balise === 'wbr').length, 0);
  }
});

const langage = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'ui', 'langage.css'), 'utf8');
const regleDe = (selecteur: string): string => {
  const trouvee = new RegExp(`(?:^|\\n)\\s*${selecteur.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(langage);
  assert.ok(trouvee, `aucune règle pour ${selecteur}`);
  return trouvee![1]!;
};

test('langage.css : un segment ne se coupe pas, la liste dépliée se cache avec hidden, la pièce a un contour lilas sans fond', () => {
  assert.match(regleDe('.mention-seg'), /white-space:\s*nowrap/);
  assert.match(regleDe('.mention-liste[hidden]'), /display:\s*none/);
  assert.match(langage, /--teinte-piece:\s*#b9b2e8/);
  const piece = langage.slice(langage.indexOf('.mention-piece .mention-seg'));
  assert.match(piece, /background:\s*transparent/);
  assert.match(piece, /box-shadow:\s*inset 0 0 0 1px color-mix\(in srgb, var\(--teinte-piece\) 55%, transparent\)/);
});

test('langage.css : chaque rôle de porteur a son encre, et la teinte de la pièce est définie avec les autres teintes du langage', () => {
  for (const role of ['sujet', 'piece', 'dependance']) assert.match(langage, new RegExp(`\\.mention-layer \\.mention-porteur-${role}\\s*\\{`));
  const roles = langage.slice(langage.indexOf('/* roles:debut */'), langage.indexOf('/* roles:fin */'));
  assert.match(roles, /--teinte-piece:/);
});

// Les objets cités par la carte de constat (P43)

const classesDesParties = (seg: Noeud): string[][] => avecClasse(seg, 'mention-partie').map((partie) => [partie.textContent, ...classesDe(partie).filter((c) => c !== 'mention-partie')]);

test('un champ est un span sans fond : le signe de la propriété, puis le mot en gras', () => {
  const racine = noeud(creerMention(mentionDeChamp('radius')));
  assert.equal(racine.balise, 'span');
  assert.deepEqual(classesDe(racine), ['mention', 'mention-champ']);
  const [seg] = segmentsDe(racine);
  assert.equal(signesDe(seg!).length, 1);
  assert.equal(avecClasse(seg!, 'mention-nom')[0]!.textContent, 'radius');
});

test('un rôle de token est un segment seul, et « attendu » prend la classe de la bonne réponse', () => {
  const simple = noeud(creerMention(mentionDeRole('Button/Primary/background')));
  assert.deepEqual(classesDe(simple), ['mention', 'mention-role']);
  assert.deepEqual(segmentsDe(simple).map((seg) => seg.textContent), ['background']);
  const attendu = noeud(creerMention(mentionDeRole('Button/Primary/background', { attendu: true })));
  assert.deepEqual(classesDe(attendu), ['mention', 'mention-role', 'mention-role-attendu']);
});

test('un token écrit ses parties séparées par « / », avec une coupure après chaque barre, et la dernière en encre pleine', () => {
  const racine = noeud(creerMention(mentionDeToken('Button/Primary/background')));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-token']);
  const [seg] = segmentsDe(racine);
  assert.equal(signesDe(seg!).length, 1);
  assert.deepEqual(classesDesParties(seg!), [['Button'], ['Primary'], ['background', 'mention-partie-fin']]);
  assert.equal(seg!.textContent, 'Button/Primary/background');
  assert.equal(seg!.enfants.filter((enfant) => enfant.balise === 'wbr').length, 2, 'une coupure possible après chaque « / »');
  const apresBarre = seg!.enfants.map((enfant) => (enfant.balise === '#texte' ? enfant.texte : enfant.balise));
  assert.deepEqual(apresBarre.filter((x) => x === '/' || x === 'wbr'), ['/', 'wbr', '/', 'wbr']);
});

test('les marques d’un chemin deviennent des classes de partie : retiré, retenu, cause', () => {
  const racine = noeud(creerMention(mentionDeToken('Button/old/Primary/new/background', { retire: 'old', retenu: 'new', cause: 'Primary' })));
  assert.deepEqual(classesDesParties(segmentsDe(racine)[0]!), [
    ['Button'], ['old', 'mention-partie-retire'], ['Primary', 'mention-partie-cause'], ['new', 'mention-partie-retenu'], ['background', 'mention-partie-fin'],
  ]);
});

test('une variable écrit sa collection en segment, puis son chemin ; sans collection, le chemin garde le signe', () => {
  const entiere = noeud(creerMention(mentionDeVariable('Theme', 'primary/surface/default')));
  assert.deepEqual(classesDe(entiere), ['mention', 'mention-variable']);
  const [collection, chemin] = segmentsDe(entiere);
  assert.ok(collection!.classes.has('mention-collection-seg'));
  assert.equal(collection!.textContent, 'Theme');
  assert.equal(signesDe(collection!).length, 1);
  assert.equal(signesDe(chemin!).length, 0);
  assert.deepEqual(classesDesParties(chemin!).map(([texte]) => texte), ['primary', 'surface', 'default']);
  const seul = noeud(creerMention(mentionDeVariable('Theme', 'primary/surface/default', { sansCollection: true })));
  assert.equal(segmentsDe(seul).length, 1);
  assert.equal(signesDe(segmentsDe(seul)[0]!).length, 1);
});

test('une collection, un scope, une valeur en dur et un fichier : un segment, un signe, le texte', () => {
  const cas: [Mention, string, string][] = [
    [mentionDeCollection('Brands'), 'mention-collection', 'Brands'],
    [mentionDeScope('Corner radius'), 'mention-scope', 'Corner radius'],
    [mentionDeValeurEnDur('#1a73e8'), 'mention-en-dur', '#1a73e8'],
    [mentionDeFichier('ucm.config.json'), 'mention-fichier', 'ucm.config.json'],
  ];
  for (const [mention, classe, texte] of cas) {
    const racine = noeud(creerMention(mention));
    assert.deepEqual(classesDe(racine), ['mention', classe].sort());
    assert.equal(segmentsDe(racine).length, 1);
    assert.equal(signesDe(racine).length, 1);
    assert.equal(racine.textContent, texte);
  }
});

const RAMPE = ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554'];

test('une palette avec sa rampe pose son fond, son encre et son point en variables, devant le nom', () => {
  const mention = mentionDePalette('primary', { rampe: RAMPE, intensite: 'Soft' });
  const racine = noeud(creerMention(mention));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-palette']);
  assert.equal(racine.variables.get('--fond-de-mention'), mention.couleurs!.fond);
  assert.equal(racine.variables.get('--encre-de-mention'), mention.couleurs!.encre);
  assert.equal(racine.variables.get('--point-de-mention'), mention.couleurs!.point);
  const [nom, intensite] = segmentsDe(racine);
  assert.equal(avecClasse(nom!, 'mention-point').length, 1);
  assert.equal(nom!.enfants[0]!.classes.has('mention-point'), true, 'le point précède le nom');
  assert.equal(avecClasse(intensite!, 'mention-point').length, 0);
  assert.deepEqual(segmentsDe(racine).map((seg) => seg.textContent), ['primary', 'Soft']);
});

test('une palette sans rampe reste neutre : aucune variable posée, mais le point demeure', () => {
  const racine = noeud(creerMention(mentionDePalette('primary')));
  assert.deepEqual(classesDe(racine), ['mention', 'mention-palette']);
  assert.equal(racine.variables.size, 0);
  assert.equal(avecClasse(racine, 'mention-point').length, 1);
});

test('le panneau des variantes : replié au départ, déplié par le bouton, sans le composant dans ses lignes', () => {
  const mention = dixHuitVariantes();
  const bouton = noeud(creerMention(mention));
  const liste = noeud(creerListeDeMention(mention, bouton as unknown as HTMLElement));
  assert.ok(liste.classes.has('mention-liste'));
  assert.equal(liste.hidden, true);
  bouton.click();
  assert.equal(liste.hidden, false);
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
  const lignes = liste.enfants.filter((enfant) => enfant.classes.has('mention'));
  assert.equal(lignes.length, 3);
  for (const ligne of lignes) {
    assert.equal(avecClasse(ligne, 'mention-nom').length, 0, 'une ligne ne répète pas le composant');
    assert.ok(!ligne.textContent.includes('Pastille'));
  }
  const [autres] = liste.enfants.filter((enfant) => enfant.balise === 'button');
  assert.equal(autres!.textContent, 'Voir les 15 autres');
  bouton.click();
  assert.equal(liste.hidden, true);
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
});
