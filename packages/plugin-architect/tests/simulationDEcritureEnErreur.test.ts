/** Une simulation en erreur se dit dans la feuille : celle de l'écriture retire l'effet du choix précédent, celle d'un terme dit pourquoi Enregistrer reste grisé. */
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

/** La coquille avec un bilan, ses feuilles branchées, et ce que l'interface envoie. */
function monter() {
  const envoyes: any[] = [];
  const coquille = creerCoquille(document.createElement('div'), (m) => { envoyes.push(m); }, { poignee: false });
  const gestes: { ecriture(): void; terme(entree: object): void } = { ecriture() {}, terme() {} };
  monterFeuilles(coquille, { surModifierLEcriture: (rappel: () => void) => { gestes.ecriture = rappel; }, surChoisirUnTerme: (rappel: (entree: object) => void) => { gestes.terme = rappel; }, designerLeTerme() {} } as never);
  const { ETATS } = require('../galerie/etats/nomenclature.cjs') as { ETATS: readonly any[] };
  const bilan = ETATS.flatMap((etat) => etat.atteinte ?? []).map((etape: any) => etape.message).find((m: any) => m?.type === 'bilan');
  coquille.frontiere.recevoir({ ...bilan, demande: coquille.frontiere.analyser() });
  document.body.replaceChildren();
  return { envoyes, coquille, gestes, bilan, feuille: comme(document.body), derniere: (type: string): number => envoyes.filter((m) => m.type === type).at(-1).demande };
}

test('l’effet du premier choix ne reste pas sous un second choix dont la simulation échoue', () => {
  const { coquille, gestes, bilan, feuille, derniere } = monter();
  gestes.ecriture();
  const choisir = (rang: number): number => {
    const liste = feuille.querySelector('select') as any;
    liste.value = liste.children[rang].value;
    liste.dispatchEvent({ type: 'change' });
    return derniere('simuler');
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

test('un terme refusé à la simulation dit sa raison, et Enregistrer reste désactivé', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const { coquille, gestes, bilan, feuille, derniere } = monter();
  gestes.terme({ mot: 'radius', forme: 'radius', statut: 'sans-regle' });
  coquille.frontiere.recevoir({ type: 'fiche', demande: derniere('fiche'), generation: bilan.bilan.generation ?? 1, fiche: {
    mot: 'radius', forme: 'radius', nature: null, origine: null, categorieUcm: null, definition: null, remplace: [], emploi: { nombre: 3, exemples: [] },
    aRenommer: { nombre: 0, exemples: [] }, ecart: false, voulu: false, ordinaire: false, distincts: [], question: null,
  } } as never);
  const bouton = (libelle: string): any => feuille.querySelectorAll('button').find((b) => b.textContent === libelle);
  bouton(TEXTES.remplacerParPoints).clic();
  const saisie = feuille.querySelector('input') as any;
  saisie.value = 'a/b';
  saisie.dispatchEvent({ type: 'input' });
  contexte.mock.timers.tick(1_000);
  coquille.frontiere.recevoir({ type: 'erreur', demande: derniere('simuler'), code: 'mot-refuse' });
  assert.deepEqual(feuille.querySelectorAll('.etat-erreur').map((alerte: any) => alerte.textContent), [TEXTES.erreur['mot-refuse']]);
  assert.equal(bouton(TEXTES.enregistrer).disabled, true);
});

/** Audit architect-ui-nomenclature-gestes-015 : tant que la règle de l'étape « Remplace d'autres termes… » attend son bilan, aucun second Enregistrer n'est possible. */
test('une saisie corrigée pendant l’attente du bilan ne réactive pas Enregistrer et ne part pas en seconde règle', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const { envoyes, coquille, gestes, bilan, feuille, derniere } = monter();
  const generation = bilan.bilan.generation ?? 1;
  gestes.terme({ mot: 'radius', forme: 'radius', statut: 'sans-regle' });
  coquille.frontiere.recevoir({ type: 'fiche', demande: derniere('fiche'), generation, fiche: {
    mot: 'radius', forme: 'radius', nature: null, origine: null, categorieUcm: null, definition: null, remplace: [], emploi: { nombre: 3, exemples: [] },
    aRenommer: { nombre: 0, exemples: [] }, ecart: false, voulu: false, ordinaire: false, distincts: [], question: null,
  } } as never);
  const bouton = (libelle: string): any => feuille.querySelectorAll('button').find((b) => b.textContent === libelle);
  bouton(TEXTES.remplaceDAutresTermes).clic();
  const saisie = feuille.querySelector('input') as any;
  const effet = { sorte: 'terme', nombre: 0, avant: 'foo', apres: 'radius', exemple: null };

  saisie.value = 'foo';
  saisie.dispatchEvent({ type: 'input' });
  contexte.mock.timers.tick(1_000);
  coquille.frontiere.recevoir({ type: 'simulation', demande: derniere('simuler'), generation, conflit: null, effet } as never);
  assert.equal(bouton(TEXTES.enregistrer).disabled, false, 'la première simulation rend Enregistrer actif');

  bouton(TEXTES.enregistrer).clic();
  assert.equal(envoyes.filter((m) => m.type === 'regle').length, 1);
  assert.equal(bouton(TEXTES.enregistrer).disabled, true, 'figer(true) désactive Enregistrer');

  // Avant le bilan, le designer corrige la saisie ; la simulation répond sur la même génération.
  saisie.value = 'foo bar';
  saisie.dispatchEvent({ type: 'input' });
  contexte.mock.timers.tick(1_000);
  const simulations = envoyes.filter((m) => m.type === 'simuler');
  const derniereSimulation = simulations.at(-1).demande;
  coquille.frontiere.recevoir({ type: 'simulation', demande: derniereSimulation, generation, conflit: null, effet } as never);

  assert.equal(bouton(TEXTES.enregistrer).disabled, true, 'Enregistrer doit rester désactivé tant que la règle attend son bilan');
  bouton(TEXTES.enregistrer).clic();
  assert.equal(envoyes.filter((m) => m.type === 'regle').length, 1, 'aucune seconde règle ne doit partir');
});
