/**
 * Le modèle de planche d'une palette (et donc
 * son empreinte, que la fraîcheur recalcule pour chaque palette) ne doit pas
 * comparer la palette à toutes les autres. Le cadre ne montre rien des autres
 * palettes : il ne devrait lire d'elles au plus que leur identifiant.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { nouvellePalette, ajouter } from '../src/edition';
import { empreinteDuModele } from '../src/planche/modele';

function recetteDe(n: number): Recette {
  let r = { ...recetteParDefaut(), palettes: [] as Recette['palettes'] };
  for (let i = 0; i < n; i++) {
    const h = ((i * 2654435761) >>> 0) & 0xffffff;
    const p = nouvellePalette(r, `p-${i.toString(16).padStart(8, '0')}`, '#' + h.toString(16).padStart(6, '0'), i % 2 ? 1 : 2);
    if (p) r = ajouter(r, { ...p, nom: `P${i}` });
  }
  return r;
}

/** Une palette espionnée : chaque propriété lue, sauf son identifiant, est notée. */
function espionnee(palette: Palette, lues: Set<string>): Palette {
  return new Proxy(palette, {
    get(cible, cle, recepteur) {
      if (typeof cle === 'string' && cle !== 'id') lues.add(cle);
      return Reflect.get(cible, cle, recepteur);
    },
  });
}

test("l'empreinte du modèle d'une palette ne lit pas les couleurs des autres palettes", () => {
  const r = recetteDe(4);
  const [cible, ...autres] = r.palettes;
  const lues = new Set<string>();
  const recette: Recette = { ...r, palettes: [cible, ...autres.map((autre) => espionnee(autre, lues))] };
  const avec = empreinteDuModele(recette, cible, 'SRGB');
  assert.deepEqual([...lues], [], `le modèle d'une palette a lu ${[...lues].join(', ')} sur les autres palettes`);
  // Le cadre ne dépend pas des autres palettes : l'empreinte est la même sans elles.
  assert.equal(avec, empreinteDuModele({ ...r, palettes: [cible] }, cible, 'SRGB'));
});
