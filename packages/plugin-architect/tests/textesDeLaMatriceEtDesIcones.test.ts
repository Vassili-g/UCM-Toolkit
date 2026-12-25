/**
 * Les phrases de C31 (borne et « et N autres »), de C32 `nom-illisible` et de C66 (instance d'Icon, propriété Size, token de premier
 * plan du composant) telles que le designer les lit (E7.5, E7.6, E8.1). Un variant s'écrit en toutes lettres (`Size=Small`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { statutDe } from './outils/statutDeCarte';

const contexte: ContexteDAFaire = { composant: 'Button', variants: [{ id: 'v1', nom: 'Color=Primary, Size=Small' }], layers: new Map([['i', 'Icon']]) };

const constat = (plus: Partial<Constat> & Pick<Constat, 'code' | 'faits'>): Constat => ({
  id: `${plus.code}:x`, type: 'verifier', famille: 'typographie', variants: ['v1'], layers: ['i'], ...plus,
});

test('E7.5 : au-delà de la borne, l’information donne le nombre de variants et le total de combinaisons', () => {
  const borne = constat({ code: 'C31', type: 'info', famille: 'variants', faits: { genre: 'au-dela-de-la-borne', variants: 800, combinaisons: 4352 } });
  assert.equal(ligneDInformation(borne, contexte).phrase, '800 variantes donnent 4352 combinaisons. Le plugin ne cherche pas les variantes absentes au-delà de 4 096 combinaisons.');
});

test('E7.5 : après les 200 premiers constats, une ligne compte les variants absents restants', () => {
  const ligne = (autres: number) => ligneDInformation(constat({ code: 'C31', type: 'info', famille: 'variants', faits: { genre: 'et-autres', autres } }), contexte).phrase;
  assert.equal(ligne(1), 'Et 1 autre variante absente');
  assert.equal(ligne(3896), 'Et 3896 autres variantes absentes');
});

test('E7.5 : un variant absent dont un axe s’appelle genre garde sa phrase de variant absent', () => {
  const absent = constat({ code: 'C31', famille: 'variants', faits: { genre: 'Outline', Size: 'Small' } });
  assert.equal(carteDAFaire(absent, contexte).phrase, 'Button Small Outline n’existe pas.');
});

test('P39 : un token de couleur au nom illisible demande un nom qui finit par un rôle, avec un exemple du composant', () => {
  const carte = carteDAFaire(constat({ code: 'C32', famille: 'tokens', faits: { token: 'button/color/primary/sm/glow', motif: 'nom-illisible', couleur: 1 } }), contexte);
  assert.equal(carte.phrase, 'Le nom du token `color/primary/sm/glow` ne suit pas les règles de nommage UCM.');
  assert.equal(statutDe(carte), 'Terminez son nom par un rôle, comme `Button/Color/background`, `Button/Color/text` ou `Button/Color/icon`');
});

test('P39 : un token de taille au nom illisible donne les trois formes, avec le nom du composant', () => {
  const carte = carteDAFaire(constat({ code: 'C32', famille: 'tokens', faits: { token: 'Button/Size/label/sm', motif: 'nom-illisible', taille: 1 } }), contexte);
  assert.equal(carte.phrase, 'Le nom du token `Size/label/sm` ne suit pas les règles de nommage UCM.');
  assert.equal(statutDe(carte), 'Renommez-le selon l’une de ces formes : `Button/Size/sm`, `Button/Size/radius` ou `Button/Size/Large/radius`');
});

test('E8.1 : une icône qui n’est pas une instance d’Icon, d’un autre composant ou sans instance, reçoit la même phrase', () => {
  for (const motif of ['pas-une-instance', 'autre-composant']) {
    const carte = carteDAFaire(constat({ code: 'C66', faits: { calque: 'Icon', motif } }), contexte);
    assert.equal(carte.phrase, 'L’icône n’est pas une instance du composant Icon.', motif);
    assert.equal(statutDe(carte), 'Remplacez-la par une instance d’Icon', motif);
  }
});

test('E8.1 : la couleur de l’icône met la paire de tokens dans la carte, ou nomme deux tokens quand le variant en prévoit deux', () => {
  const lie = constat({ code: 'C66', faits: { calque: 'Icon', motif: 'couleur-hors-premier-plan', variable: 'neutral/surface/foreground', attendu: 'button/color/primary/sm/foreground' } });
  const carte = carteDAFaire(lie, contexte);
  assert.equal(carte.phrase, 'La couleur de l’icône est liée au mauvais token du composant.');
  assert.equal(statutDe(carte), 'Liez-la au token que le composant prévoit');
  const paire = carte.details.find((detail) => detail.sorte === 'paire');
  assert.deepEqual(paire && 'apres' in paire ? paire.apres.segments.map(({ texte }) => texte) : null, ['button/color/primary/sm/foreground']);
  const deux = carteDAFaire(constat({ code: 'C66', faits: { calque: 'Icon', motif: 'couleur-sans-variable', attendu: 'a/icon,a/foreground' } }), contexte);
  assert.equal(deux.phrase, 'La couleur de l’icône n’a pas de token.');
  assert.equal(statutDe(deux), 'Liez-la à `a/icon` ou `a/foreground`');
});

test('E8.1 : sans token prévu par le variant, la couleur de l’icône garde le statut « token icon ou foreground »', () => {
  const carte = carteDAFaire(constat({ code: 'C66', faits: { calque: 'Icon', motif: 'couleur-hors-premier-plan', variable: 'neutral/surface/foreground' } }), contexte);
  assert.equal(statutDe(carte), 'Liez-la à un token icon ou foreground');
});

test('E8.3 : un texte à plusieurs text styles dit son layer dans la section Informations', () => {
  const info = constat({ code: 'C64', type: 'info', faits: { calque: 'Label', motif: 'styles-mixtes' } });
  assert.equal(ligneDInformation(info, contexte).phrase, 'Le layer Label porte plusieurs text styles.');
});


test('P41 3.5 : chaque limite de couverture nomme sa variante, ses éléments et ses layers', () => {
  const causes = {
    'apercu-sans-repeint': 'Le plugin ne connaît pas la couleur qui remplace celle de l’aperçu.',
    'couleur-non-jugee': 'Le plugin n’a pas pu vérifier les couleurs.',
    'fond-externe-absent': 'Le plugin n’a pas lu le fond autour du composant interne.',
  };
  for (const code of ['C49', 'C50'] as const) {
    for (const [cause, explication] of Object.entries(causes)) {
      const info = constat({ id: `${code}:couverture:State=Hover:${cause}`, code, type: 'info', famille: 'contraste', layers: [], faits: { cause, variante: 'State=Hover', cibles: 2, calques: 2, calque1: 'Libellé', calque2: 'Signe' } });
      assert.equal(ligneDInformation(info, contexte).phrase, `Dans la variante Button Hover, le contraste de 2 éléments n’est pas mesuré. Les layers concernés sont Libellé et Signe. ${explication}`);
    }
  }
});

test('P41 3.5 : une limite de couverture conserve la raison du fond et le singulier', () => {
  const info = constat({ id: 'C49:couverture:State=Hover:fond-indetermine', code: 'C49', type: 'info', famille: 'contraste', layers: [], faits: { cause: 'fond-indetermine', variante: 'State=Hover', cibles: 1, calques: 1, calque1: 'Libellé', raison: 'fond-sans-opacite' } });
  assert.equal(ligneDInformation(info, contexte).phrase, 'Dans la variante Button Hover, le contraste de 1 élément n’est pas mesuré. Le layer concerné est Libellé. Le plugin n’a pas trouvé de fond opaque.');
});
