/**
 * P45, lots 3.1 et 3.2 : la carte des couches groupées nomme ses modes dans un encart, et le geste « choisir la cible » ou « changer sa
 * cible » cite la variable du constat, avec son mode quand la ligne Où et la règle de `mentionDeMode` le permettent.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat, type Mention, type Morceau } from '@ucm-kit/core/referentiel';

import type { Constat } from '../src/messages/commun';
import { carteDeConstatDeStructure } from '../src/ui/structure/carte';
import { lireLesConstats, type Noms } from '../src/ui/structure/lecture';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };
const UN_SEUL_MODE: Noms = { ...SANS_NOMS, modesDe: () => 1 };

const c82 = (id: string, faits: Constat['faits'], plus: Partial<Constat> = {}): Constat => ({ id, code: 'C82', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits, ...plus });
const carteDe = (constat: Constat, noms: Noms = SANS_NOMS): CarteDeConstat => carteDeConstatDeStructure(lireLesConstats([constat], noms)[0], { inactif: false, question: constat.question !== undefined });
const texteDe = (morceaux: readonly Morceau[] | undefined): string => aplatirLesMorceaux(morceaux ?? []);
const mentionsDeMode = (morceaux: readonly Morceau[]): Mention[] => morceaux.flatMap((morceau) => ('mention' in morceau && morceau.mention.sorte === 'mode' ? [morceau.mention] : []));
const texteDuMode = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join(' ');

function valide(carte: CarteDeConstat): void {
  assert.deepEqual(erreursDeCarte(carte), [], carte.id);
  assert.deepEqual(objetsRepetes(carte).map(texteDuMode), [], `${carte.id} : un objet paraît une fois par carte`);
}

// ---------- Lot 3.1 : les modes de la carte des couches ----------

const couche = (variable: string, mode: string): Constat =>
  c82(`C82:couche:theme|${variable}:${mode}`, { genre: 'couche', variable, mode, cible: 'color/red/500', coucheCible: 'primitives', collection: 'theme' });

/** Les lignes de l'encart liste d'une carte groupée. */
const lignesDeLEncart = (carte: CarteDeConstat): readonly (readonly Morceau[])[] => (carte.encart?.forme === 'liste' ? carte.encart.lignes : []);

test('3.1 : un groupe sur les modes Light et Dark nomme les deux modes dans un encart, la phrase ne compte plus les modes', () => {
  const groupee = carteDeConstatDeStructure(lireLesConstats([couche('primary/page/border', 'light'), couche('primary/page/border', 'dark'), couche('primary/page/divider', 'light')], SANS_NOMS)[0], { inactif: false, question: false });
  valide(groupee);
  assert.equal(texteDe(groupee.quoi), '2 variables de `theme` sont liées à des variables de `primitives`.'.replace(/`/g, ''));
  const [ligneDesModes] = lignesDeLEncart(groupee);
  assert.equal(texteDe(ligneDesModes), 'Dans les modes Light et Dark.');
  assert.deepEqual(mentionsDeMode(ligneDesModes).map(texteDuMode), ['Light', 'Dark']);
  assert.equal(lignesDeLEncart(groupee).length, 3, 'la ligne des modes, puis une ligne par variable');
});

test('3.1 : un groupe sur un seul mode nomme ce mode', () => {
  const groupee = carteDeConstatDeStructure(lireLesConstats([couche('primary/ring', 'light')], SANS_NOMS)[0], { inactif: false, question: false });
  valide(groupee);
  assert.equal(texteDe(groupee.quoi), '1 variable de theme est liée à une variable de primitives.');
  const [lignedesModes] = lignesDeLEncart(groupee);
  assert.equal(texteDe(lignedesModes), 'Dans le mode Light.');
  assert.deepEqual(mentionsDeMode(lignedesModes).map(texteDuMode), ['Light']);
});

// ---------- Lot 3.2 : la variable et le mode dans le geste ----------

const lienACorriger = c82('C82:lien-a-corriger:brands|primary/light/300:m1', { genre: 'lien-a-corriger', variable: 'primary/light/300', collection: 'brands', mode: 'marque-1', attendu: 'light/300', avant: 'light/400' });

test('3.2 : un lien à corriger nomme sa variable et son mode dans le geste', () => {
  const carte = carteDe(lienACorriger);
  valide(carte);
  assert.equal(texteDe(carte.geste), 'Dans la fenêtre Variables, modifiez la liaison de brands primary/light/300 en mode marque-1.');
  assert.deepEqual(mentionsDeMode(carte.geste ?? []).map(texteDuMode), ['marque-1']);
});

test('3.2 : une variable à un seul mode ne cite pas son mode', () => {
  const carte = carteDe(lienACorriger, UN_SEUL_MODE);
  valide(carte);
  assert.equal(texteDe(carte.geste), 'Dans la fenêtre Variables, modifiez la liaison de brands primary/light/300.');
});

test('3.2 : une question sans candidat nomme la variable et son mode', () => {
  const constat = c82('C82:rampe-autre-palette:theme|secondary/solid/light/300:m-light', { genre: 'rampe-autre-palette', variable: 'secondary/solid/light/300', mode: 'light', rampe: 'color/ambre', rampeDeLaPalette: 'color/cobalt' }, { question: { id: 'q', candidats: [] } });
  const carte = carteDe(constat);
  valide(carte);
  assert.equal(texteDe(carte.geste), 'Dans la fenêtre Variables, choisissez à quelle variable lier theme secondary/solid/light/300 en mode Light.');
});

test('3.2 : la question du texte partagé d’une palette nomme la variable du texte des boutons, sans répéter le mode que la ligne Où cite', () => {
  const id = 'C82:sens-partage:theme:secondary:m-light';
  const carte = carteDe(c82(id, { genre: 'sens-partage', variable: 'secondary', groupe: 'secondary', mode: 'light' }, { question: { id, candidats: [{ cle: 'utility|neutral/light/white', nom: 'utility/neutral/light/white' }, { cle: 'utility|neutral/light/black', nom: 'utility/neutral/light/black' }] } }));
  valide(carte);
  assert.equal(carte.ou.filter((mention) => mention.sorte === 'mode').length, 1, 'la ligne Où cite le mode');
  assert.equal(texteDe(carte.geste), 'Dans la fenêtre Variables, choisissez à quelle variable lier theme secondary/solid/foreground.');
});

test('3.2 : un constat qui ne nomme aucune variable garde le geste sans citation', () => {
  const carte = carteDe(c82('C82:lien-a-corriger:x', { genre: 'lien-a-corriger', raison: 'autre-palette' }));
  assert.equal(texteDe(carte.geste), 'Dans la fenêtre Variables, modifiez la liaison de cette variable');
});
