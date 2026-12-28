/** Un refus d'écriture ramène la case « Signaler les noms publiés » au dernier bilan et se dit sous elle. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();
Object.defineProperty(globalThis, 'MutationObserver', { configurable: true, value: class { observe(): void {} } });
Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: comme(document.createElement('div')).constructor });

import { creerCoquille } from '../src/ui/nomenclature/coquille';
import { monterRegles } from '../src/ui/nomenclature/regles';
import { TEXTES } from '../src/ui/textes/nomenclature';
import { TEXTES_TOKENS } from '../src/ui/textes/tokens';

test('refus regles-modifiees : la case des noms publiés ne reste pas cochée sur un bilan à false', () => {
  const hote = document.createElement('div');
  const envoyes: any[] = [];
  const coquille = creerCoquille(hote, (m) => { envoyes.push(m); }, { poignee: false });
  monterRegles(coquille);
  const { ETATS: noms } = require('../galerie/etats/nomenclature.cjs') as { ETATS: readonly any[] };
  const bilan = noms.find((e) => e.id === 'regles-noms-libres')?.atteinte.map((e: any) => e.message).find((m: any) => m?.type === 'bilan');
  assert.ok(bilan?.type === 'bilan');
  const demande = coquille.frontiere.analyser();
  coquille.frontiere.recevoir({ ...bilan, demande, bilan: { ...bilan.bilan, nomsPublies: [
    { id: 'a', nom: 'icone+texte/ecart', publie: '--icone-texte-ecart', sorte: 'caracteres' },
  ] } });
  coquille.poserArchitecture('libre');
  assert.equal(coquille.etat().bilan?.ecriture.signalerNomsPublies, false);

  const contenu = comme(coquille.panneaux.regles.contenu);
  const cases = contenu.querySelectorAll('input').filter((c: any) => c.getAttribute('aria-label') === TEXTES_TOKENS.signalerNomsPublies);
  assert.equal(cases.length, 1);
  const caseACocher = comme(cases[0]);
  assert.equal(caseACocher.checked, false);

  // Le designer coche.
  caseACocher.clic();
  assert.equal(caseACocher.checked, true);
  const regle = envoyes.filter((m) => m.type === 'regle').at(-1);
  assert.ok(regle, 'une demande regle est partie');
  assert.equal(regle.geste.ecriture.signalerNomsPublies, true);

  // Le sandbox refuse : les règles ont changé.
  coquille.frontiere.recevoir({ type: 'erreur', demande: regle.demande, code: 'regles-modifiees' } as any);

  assert.equal(coquille.etat().bilan?.ecriture.signalerNomsPublies, false, 'le bilan garde false');
  assert.equal(caseACocher.checked, false, 'la case doit reprendre la valeur du bilan');
  const alertes = () => contenu.querySelectorAll('.etat-erreur').map((alerte: any) => alerte.textContent);
  assert.deepEqual(alertes(), [TEXTES.erreur['regles-modifiees']]);

  // Une nouvelle demande retire le message.
  caseACocher.clic();
  assert.deepEqual(alertes(), []);

  // Un vocabulaire rangé déjà en conflit refuse le choix par un autre message.
  const seconde = envoyes.filter((m) => m.type === 'regle').at(-1);
  assert.notEqual(seconde.demande, regle.demande);
  coquille.frontiere.recevoir({ type: 'refus', demande: seconde.demande, conflits: [] } as any);
  assert.equal(caseACocher.checked, false);
  assert.deepEqual(alertes(), [TEXTES.erreur.echec]);
});
