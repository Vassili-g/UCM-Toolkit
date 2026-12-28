/** Feuille « Écriture des noms » : une simulation en erreur retire l'effet du choix précédent et dit l'erreur. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();
Object.assign(document, { body: document.createElement('div'), addEventListener() {}, removeEventListener() {} });
Object.defineProperty(globalThis, 'MutationObserver', { configurable: true, value: class { observe(): void {} } });
Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: comme(document.createElement('div')).constructor });

import { creerCoquille } from '../src/ui/nomenclature/coquille';
import { monterFeuilles } from '../src/ui/nomenclature/feuilles';
import { TEXTES } from '../src/ui/textes/nomenclature';

test('l’effet du premier choix ne reste pas sous un second choix dont la simulation échoue', () => {
  const envoyes: any[] = [];
  const coquille = creerCoquille(document.createElement('div'), (m) => { envoyes.push(m); }, { poignee: false });
  let ouvrir = (): void => {};
  monterFeuilles(coquille, { surModifierLEcriture: (rappel: () => void) => { ouvrir = rappel; }, surChoisirUnTerme() {} } as never);
  const { ETATS } = require('../galerie/etats/nomenclature.cjs') as { ETATS: readonly any[] };
  const bilan = ETATS.flatMap((etat) => etat.atteinte ?? []).map((etape: any) => etape.message).find((m: any) => m?.type === 'bilan');
  coquille.frontiere.recevoir({ ...bilan, demande: coquille.frontiere.analyser() });
  ouvrir();

  const feuille = comme(document.body);
  const choisir = (rang: number): number => {
    const liste = feuille.querySelector('select') as any;
    liste.value = liste.children[rang].value;
    liste.dispatchEvent({ type: 'change' });
    return envoyes.filter((m) => m.type === 'simuler').at(-1).demande;
  };
  const ligne = { convention: { casse: 'kebab', separateur: '-' }, suivent: 10, total: 10, exemple: null };
  coquille.frontiere.recevoir({ type: 'simulation', demande: choisir(1), generation: bilan.bilan.generation ?? 1, conflit: null,
    effet: { sorte: 'ecriture', groupes: ligne, variables: ligne, renommages: 5, exemple: { avant: 'Bouton/Fort', apres: 'bouton/fort' } } } as never);
  const effet = feuille.querySelector('.effet') as any;
  assert.equal(effet.hidden, false);
  assert.match(effet.textContent, new RegExp(TEXTES.rejoindrontAAppliquer(5)));

  coquille.frontiere.recevoir({ type: 'erreur', demande: choisir(2), code: 'echec' });
  assert.equal(effet.hidden, true);
  assert.deepEqual(feuille.querySelectorAll('.etat-erreur').map((alerte: any) => alerte.textContent), [TEXTES.erreur.echec]);
});
