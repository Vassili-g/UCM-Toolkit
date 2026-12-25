/** Les étapes des galeries traduites : elles gardent leur attente et visent le libellé de leur langue. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { CATALOGUES } from '../src/i18n/index';

const requerir = createRequire(import.meta.url);
type Etape = { clic?: string; attendre?: string };
type Etat = { id: string; atteinte?: Etape[] };
const { GALERIES } = requerir('../galerie/build-galerie.cjs') as { GALERIES: { dossier?: string; etats: Etat[] }[] };
const { ETATS } = requerir('../galerie/etats.cjs') as { ETATS: Etat[] };

test('chaque clic qui attend un élément garde son attente dans les quatre galeries', () => {
  for (const { dossier, etats } of GALERIES) {
    for (const [rang, etat] of ETATS.entries()) {
      // La première étape de chaque état traduit pose la langue.
      assert.deepEqual(etats[rang].atteinte!.slice(1).map((etape) => etape.attendre), (etat.atteinte ?? []).map((etape) => etape.attendre), `${dossier ?? 'galerie'}, ${etat.id}`);
    }
  }
});

test('la confirmation du texte des boutons se clique par le libellé de la langue', () => {
  for (const { dossier, etats } of GALERIES) {
    const clic = etats.find(({ id }) => id === 'texte-des-boutons-confirmation')!.atteinte!.at(-1)!.clic!;
    const libelle = CATALOGUES[dossier?.startsWith('galerie-en') ? 'en' : 'fr'].TEXTES_DU_TEXTE_DES_BOUTONS.groupe('light');
    assert.ok(clic.includes(`aria-label="${libelle}"`), `${dossier ?? 'galerie'} : ${clic}`);
  }
});
