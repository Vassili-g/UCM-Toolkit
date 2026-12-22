/** Le token groupé non chargé passe du relevé et de C22 à la case du panneau, puis à l'import et à la liaison. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, proposerLesCorrections, type CatalogueDeReference } from '@ucm-kit/core/controles';
import { lireLeReleve } from '../src/releveDuComposant';
import { commencerUneAnalyse, retenirLesCorrections, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiterAvec } from '../src/sandbox/corrections';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { monterLesCorrections } from '../src/ui/corrections';
import { atelierDeCalques, atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

test('C22 relie par clé le token groupé de Success non chargé après le clic sur sa case et sur Appliquer', async () => {
  poserLeDom();
  reinitialiserLAnalyse();
  const nomAvant = 'Boite/Info/Cadre/Size/gap';
  const nomApres = 'Boite/Success/Cadre/Size/gap';
  const idAvant = 'VariableID:info/1:1';
  const ancienne = { ...variableFigma(idAvant, 'components', nomAvant, 'FLOAT', { 'components:Default': 8 }, true), key: 'info' };
  const { port } = portDeTest([], [], [ancienne], [collectionFigma('components', 'Components', ['Default'], [], true)]);
  const lecture = atelierDeCalques();
  const cadre = lecture.calque('cadre', 'FRAME', { name: 'Cadre', layoutMode: 'HORIZONTAL', itemSpacing: 8, boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: idAvant } } });
  const variant = lecture.calque('v-success', 'COMPONENT', { name: 'Variant=Success', variantProperties: { Variant: 'Success' } }, [cadre]);
  const jeu = lecture.calque('jeu', 'COMPONENT_SET', { name: 'Boite', key: 'boite', componentPropertyDefinitions: { Variant: { type: 'VARIANT', defaultValue: 'Info', variantOptions: ['Info', 'Success'] } } }, [variant]);
  const issue = await lireLeReleve(lecture.port(port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const releve = issue.releve;
  const catalogue: CatalogueDeReference = {
    version: 1, library: { cle: 'atlas', nom: 'Atlas' },
    collections: [{ cle: 'components', nom: 'Components', role: 'components', modes: [{ id: 'm', nom: 'Default' }], etat: 'lue' }],
    variables: [
      { cle: 'info', nom: nomAvant, collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 8 } } },
      { cle: 'success', nom: nomApres, collection: 'components', type: 'FLOAT', etat: 'non-chargee' },
    ],
  };
  const constater = (c: CatalogueDeReference) => proposerLesCorrections(releve, c, controlerMapping(releve, c)).filter(({ code }) => code === 'C22');
  assert.deepEqual(constater({ ...catalogue, variables: catalogue.variables.slice(0, 1) }), []);
  const [constat, ...autres] = constater(catalogue);
  assert.equal(autres.length, 0);
  assert.deepEqual(constat.correction?.apres, { cle: 'success', nom: nomApres });
  const a = atelierDEcriture({ lisibles: [{ id: idAvant, key: 'info', name: nomAvant }], importables: [{ id: 'id-success', key: 'success', name: nomApres }] });
  const jeuEcrit = a.jeuDeVariants('jeu', ['Variant=Success']);
  const ecrit = a.layer('cadre', 'FRAME', { itemSpacing: 8, boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: idAvant } } }, (jeuEcrit.children as Record<string, unknown>[])[0]);
  const messages: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('boite', ['jeu'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  const contexteDeCartes = { composant: 'Boite', variants: releve.variants, layers: new Map([['cadre', 'Cadre']]), constats: [constat] };
  const cartes = cartesDeCorrections([constat], contexteDeCartes);
  const demandes: (readonly string[])[] = [];
  const panneau = monterLesCorrections({ appliquer: (ids) => demandes.push(ids), selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  panneau.poser({ analyse: { identite: analyse, statut: 'complete', perimee: false, ecriture: null } as never, contexte: contexteDeCartes, cartes });
  panneau.commencer();
  // Une case redessine la carte : elle se retrouve dans son hôte, comme dans le panneau.
  const hote = comme(document.createElement('div'));
  hote.append(...(panneau.cartes(cartes) as never[]));
  const element = (): ElementDeTest => comme(hote.children[0]);
  const cases = (): ElementDeTest[] => element().querySelectorAll('.carte-constat-case input');
  const appliquer = (): ElementDeTest => comme(element().querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent === 'Appliquer'));
  assert.ok(cases().length > 0);
  assert.ok(cases().every(({ checked }) => !checked));
  assert.equal(appliquer().disabled, true);
  cases()[0].clic();
  assert.equal(appliquer().disabled, false);
  appliquer().clic();
  assert.deepEqual(demandes, [[constat.correction!.id]]);
  const traiter = traiterAvec({ lot: (corrections) => ecrireLeLot(corrections, {}, a.api as unknown as ApiDeLiaisons), selectionner: async () => {} });
  await traiter({ type: 'appliquer-corrections', analyse, ids: demandes[0] }, contexte);
  const resultat = messages.filter((m) => m.type === 'corrections-appliquees').at(-1);
  assert.ok(resultat?.type === 'corrections-appliquees');
  assert.deepEqual([resultat.ecrites, resultat.sautees], [1, []]);
  assert.deepEqual(ecrit.boundVariables, { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'id-success' } });
  assert.deepEqual(a.journal, ['locales', 'import:success', 'lier:cadre.itemSpacing:success', 'commitUndo']);
  assert.doesNotMatch(element().textContent, /`/);
  assert.ok(element().querySelectorAll('[aria-label]').every((e) => !e.getAttribute('aria-label')?.includes('`')));
});
