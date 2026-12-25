/**
 * Le pied de la feuille Préparer compte les questions restantes. Le kit ne remet pas
 * dans le plan une question de dossier répondue (`packages/kit/src/controles/preparation.ts:634`) : après deux réponses sur trois,
 * le plan n'a plus qu'une question, et le pied doit dire 1.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { monterPreparation } from '../src/ui/preparation';
import { etatInitial } from '../src/ui/etat';

poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (message: { pluginMessage: unknown }) => envoyes.push(message.pluginMessage) } });

const DOSSIERS = ['primary', 'secondary', 'neutral'].map((nom) => ({ nom }));
const question = (valeur: string) => ({ id: `dossier:${valeur}`, candidats: DOSSIERS, indice: `Style=${valeur} : quel dossier ?` });
const variable = { nom: 'components/tag/fond', type: 'COLOR', vise: null, attend: ['dossier:A'] };

test('après deux réponses de dossier sur trois, le pied dit qu’une question reste', () => {
  const etat = etatInitial();
  const identite = { sujet: 'Tag', generation: 1 };
  etat.analyse = { statut: 'complete', identite, variants: [] } as never;
  etat.composant.lecture = { sujet: { nom: 'Tag' } } as never;
  const preparation = monterPreparation(etat);
  const voile = comme(preparation.element);
  const recevoirLePlan = (valeurs: string[]) => preparation.recevoir({
    type: 'plan-de-preparation', analyse: identite, refus: null, apercus: {}, mesures: {},
    plan: { composant: 'Tag', variables: [variable], questions: valeurs.map(question), sansCible: [] },
  } as never);
  const statut = () => voile.querySelector('.prep-pied')!.children[0].textContent;
  const repondre = (valeur: string) => {
    const radio = voile.querySelectorAll('input').find((champ) => (champ as unknown as { name: string }).name === `dossier:${valeur}` && champ.value === 'primary');
    assert.ok(radio, `la question dossier:${valeur} est affichée`);
    radio.checked = true;
    radio.dispatchEvent(new Event('change'));
  };

  recevoirLePlan(['A', 'B', 'C']);
  assert.equal(statut(), '3 questions restent');
  repondre('A');
  recevoirLePlan(['B', 'C']);
  assert.equal(statut(), '2 questions restent');
  repondre('B');
  recevoirLePlan(['C']);
  const preparer = voile.querySelector('.prep-pied .btn-primary')!;
  assert.equal(preparer.disabled, true, 'Préparer reste inactif : une question reste');
  assert.equal(statut(), '1 question reste');
});
