/** Un fichier sans variable dont tous les styles sont masqués ne donne aucun token : l'export le refuse au lieu de livrer un fichier vide. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireLesTokens, TokensExportError, type LectureDesVariables } from '../src/tokens/exportTokens';
import { releverLesStyles } from '../src/tokens/choix';
import { rgba } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';

const ombre = (visible: boolean) => ({ type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.3), offset: { x: 1, y: 4 }, radius: 8, spread: 2, visible, blendMode: 'NORMAL' });
const degrade = (visible: boolean) => ({ type: 'GRADIENT_LINEAR', visible, gradientTransform: [[1, 0, 0], [0, 1, 0]],
  gradientStops: [{ position: 0, color: rgba(1, 0, 0, 1) }, { position: 1, color: rgba(0, 0, 1, 1) }] });
const style = (name: string, contenu: object) => ({ id: name, key: name, name, description: '', boundVariables: {}, ...contenu });

function fichier(champ: 'stylesDEffet' | 'stylesDePeinture', visible: boolean): LectureDesVariables {
  const lecture = lectureDuFichier({ collections: [], variables: [], textStyles: [] });
  const contenu = champ === 'stylesDEffet' ? style('Reliefs/Carte', { effects: [ombre(visible)] }) : style('Fonds/Aurore', { paints: [degrade(visible)] });
  return { ...lecture, [champ]: [contenu] } as unknown as LectureDesVariables;
}

for (const champ of ['stylesDEffet', 'stylesDePeinture'] as const) test(`${champ} : un seul style masqué refuse l'export, le même style visible donne un token`, () => {
  assert.throws(() => construireLesTokens(fichier(champ, false)), (erreur: unknown) => erreur instanceof TokensExportError && /aucune variable locale/.test(erreur.message));
  assert.deepEqual(releverLesStyles(fichier(champ, false)), []);
  assert.notEqual(construireLesTokens(fichier(champ, true)).content.trim(), '{}');
  assert.equal(releverLesStyles(fichier(champ, true)).length, 1);
});
