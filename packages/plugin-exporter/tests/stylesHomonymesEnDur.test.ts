import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { createCarteTokens } from '../src/ui/components/CarteTokens';
import { TEXTES } from '../src/ui/textes';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { sorteDuChampDeStyle } from '../src/tokens/stylesComposes';
import { collection, variable, texteInvente } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';

test('un style de texte et une ombre homonymes en dur gardent chacun une mention dans leur carte', () => {
  poserLeDom();
  const c = collection('mesures', 'Mesures', ['Base']);
  const l = lectureDuFichier({ collections: [c], variables: [variable(c, 'taille', 'taille', 'FLOAT', [16])],
    textStyles: [texteInvente({ name: 'Commun', paragraphSpacing: 8 })] });
  l.structure = 'libre';
  l.stylesDEffet = [{ id: 'ombre', key: 'ombre', name: 'Commun', description: '', boundVariables: {}, effects: [
    { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.3 }, offset: { x: 1, y: 4 }, radius: 8, spread: 2, visible: true, blendMode: 'NORMAL' } as DropShadowEffect] }];
  const exporte = construireLesTokens(l);
  const r = releverLesCollections(l);
  assert.deepEqual((r.styles ?? []).map(s => s.sorte).sort(), ['shadow', 'typography']);
  const ui = createCarteTokens();
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  ui.recevoirAvertissements(exporte.warnings);
  const cartes = comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte');
  const mentions = (nom: string) => comme(cartes.find(x => comme(x.querySelector('.nom')).textContent.startsWith(nom)))
    .querySelectorAll('.noms-corps .alerte').map(a => a.textContent.trim());
  assert.equal(mentions('Textes').length, 1);
  assert.deepEqual(mentions('Ombres'), [TEXTES.tokens.valeursEnDur(1)]);
});

test('le champ d’une phrase dit sa sorte de styles ; un champ commun à toutes ne la dit pas', () => {
  assert.deepEqual(['taille', 'espacement des lettres', 'effet 2, flou', 'arrêt 1, couleur', 'peinture', 'nom'].map(sorteDuChampDeStyle),
    ['typography', 'typography', 'shadow', 'gradient', 'gradient', null]);
});
