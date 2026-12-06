// Une reprise de controle-nommage suit les alias que C63 compare au style du token : un alias réparé seul retire le constat.
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerNommage } from '@ucm-kit/core/controles';
import { creerLesRequetes } from '../src/sandbox/analyse';

const releve: any = {
  version: 1, jeu: { cle: 'medaille', id: 'medaille', nom: 'Medaille' },
  proprietes: [{ nom: 'Style', type: 'VARIANT', valeurs: ['solid', 'subtle', 'outline'] }],
  variants: ['solid', 'subtle', 'outline'].map(style => ({ id: style, nom: `Style=${style}`, valeurs: { Style: style }, modesEffectifs: {}, layers: [] })),
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};
function catalogue(alias: 'surface' | 'solid'): any {
  return { version: 1, library: null,
    collections: ['components', 'theme'].map(role => ({ cle: role, nom: role, role, etat: 'lue', modes: [{ id: 'l', nom: 'Light' }] })),
    variables: [
      { cle: 'token', nom: 'Medaille/color/solid/background', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { l: { alias: `primary/${alias}/default` } } },
      ...['solid', 'surface'].map(dossier => ({ cle: `primary/${dossier}/default`, nom: `primary/${dossier}/default`, collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: { r: 0, g: 0, b: 0, a: 1 } } } })),
    ],
  };
}
const ecarts = (sortie: any) => sortie.filter((c: any) => c.faits.genre === 'style-et-dossier');
async function reprendre(avant: any, apres: any) {
  const resultat = controlerNommage(releve, avant);
  const entree: any = { sorties: { releve, catalogue: avant, niveau: 'AA' }, requetes: { 'controle-nommage': { resultat } } };
  let calculs = 0;
  const repris = await creerLesRequetes(entree, new Map<any, unknown>([['releve', releve], ['catalogue', apres], ['niveau', 'AA']]))
    .famille('controle-nommage', async () => { calculs++; return controlerNommage(releve, apres); });
  return { repris, calculs };
}
test('témoin : le calcul frais détecte seulement le dossier surface sous le style solid', () => {
  assert.equal(ecarts(controlerNommage(releve, catalogue('surface'))).length, 1);
  assert.equal(ecarts(controlerNommage(releve, catalogue('solid'))).length, 0);
});
test('la reprise retire C63 quand le designer répare seulement son alias', async () => {
  const avant = catalogue('surface'), apres = catalogue('solid');
  const { repris } = await reprendre(avant, apres);
  assert.deepEqual(repris, controlerNommage(releve, apres));
});
test('la reprise ajoute C63 quand le designer change seulement son alias vers surface', async () => {
  const avant = catalogue('solid'), apres = catalogue('surface');
  const { repris } = await reprendre(avant, apres);
  assert.deepEqual(repris, controlerNommage(releve, apres));
});
