/** Le champ d'un refus de réglage ou de couleur figée est nommé en mots du designer, sans clé de données ni chemin JSON. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { validerRecette } from 'ucm-couleur';
import { paletteTailwind, recetteAvec } from '../../couleur/tests/fabrique';
import * as fr from '../src/i18n/fr';
import * as en from '../src/i18n/en';

function cheminsRefuses(palette: unknown): string[] {
  const lue = validerRecette(recetteAvec(palette as never));
  return 'refus' in lue ? lue.refus.map((r) => `${r.regle} ${r.chemin}`) : [];
}

test('le validateur émet bien le chemin d’un réglage hors bornes', () => {
  const chemins = cheminsRefuses(paletteTailwind('p-000000e5', '#1E6FD9', { originale: '#1E6FD9', reglages: { porteur: 'vivid', teinte: { soft: 45 } } } as never));
  assert.ok(chemins.includes('reglages-bornes palettes[0].reglages.teinte.soft'));
});

test('français : le champ d’un réglage hors bornes est en mots du designer', () => {
  const texte = fr.texteDuRefus({ regle: 'reglages-bornes', chemin: 'palettes[0].reglages.teinte.soft', valeur: 45 } as never);
  assert.doesNotMatch(texte, /\breglages\b/);
});

test('anglais : aucune clé de données française dans le champ', () => {
  const texte = en.texteDuRefus({ regle: 'reglages-bornes', chemin: 'palettes[0].reglages.teinte.soft', valeur: 45 } as never);
  assert.doesNotMatch(texte, /\breglages\b|\bteinte\b/);
});

test('couleur figée : pas de chemin JSON brut', () => {
  for (const module of [fr, en]) {
    const texte = module.texteDuRefus({ regle: 'hexa-invalide', chemin: 'palettes[0].figees.light[2]', valeur: 'zz' } as never);
    assert.doesNotMatch(texte, /palettes\[0\]|figees/);
  }
});
