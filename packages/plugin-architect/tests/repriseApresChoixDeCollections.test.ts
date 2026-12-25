// changer seulement collectionsDuComposant doit rejouer les familles qui lisent les tokens du composant.
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerNommage, controlerMapping, controlerCouches, controlerOublis, controlerLaTypographie } from '@ucm-kit/core/controles';
import { creerLesRequetes } from '../src/sandbox/analyse';
import { structureLibre } from '../../kit/tests/aides/structuresLibres';

function jeu() {
  const j: any = structureLibre('A');
  j.catalogue.collections.push({ cle: 'Btn', nom: 'Btn', role: 'components', etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }, { id: 'sombre', nom: 'Sombre' }] });
  const v = { valeur: { r: 0.1, g: 0.2, b: 0.3, a: 1 } };
  j.catalogue.variables.push({ cle: 'btn-fond', nom: 'accent/survol/fond', collection: 'Btn', type: 'COLOR', etat: 'presente', valeurs: { clair: v, sombre: v } });
  j.catalogue.variables.push({ cle: 'btn-bord', nom: 'neutre/survol/bord', collection: 'Btn', type: 'COLOR', etat: 'presente', valeurs: { clair: v, sombre: v } });
  return j;
}

const familles: Record<string, (r: any, c: any) => any[]> = {
  'controle-nommage': controlerNommage,
  'controle-mapping': controlerMapping,
  'controle-couches': controlerCouches,
  'controle-oublis': controlerOublis,
  'controle-typographie': (r, c) => controlerLaTypographie(r, c),
};

test('changer seulement les collections du composant rejoue les familles dont le résultat change', async () => {
  const { releve, catalogue } = jeu();
  const avant = { ...catalogue };
  const apres = { ...catalogue, collectionsDuComposant: ['Btn'] };
  let differentes = 0;
  for (const [nom, controler] of Object.entries(familles)) {
    const ancien = controler(releve, avant);
    const frais = controler(releve, apres);
    if (JSON.stringify(ancien) === JSON.stringify(frais)) continue;
    differentes += 1;
    const entree: any = { sorties: { releve, catalogue: avant, niveau: 'AA' }, requetes: { [nom]: { resultat: ancien } } };
    const rendu = await creerLesRequetes(entree, new Map<any, unknown>([['releve', releve], ['catalogue', apres], ['niveau', 'AA']]))
      .famille(nom as any, async () => controler(releve, apres));
    assert.deepEqual(rendu, frais, nom + ' : la reprise rend le résultat calculé avec l’ancien choix de collections');
  }
  assert.ok(differentes > 0, 'témoin : le choix de collections change au moins une famille');
});
