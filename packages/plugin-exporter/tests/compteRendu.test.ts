/** Le compte rendu rend chaque point par la carte commune du socle : la tête, la ligne Où, la phrase, l'encart, le geste et les actions. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { libelleDuType } from 'ucm-plugin-socle/src/ui/Alerte';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

/** Le double du socle n'a pas `insertBefore`, que le compte rendu emploie pour ranger ses sections. */
Object.assign(ElementDeTest.prototype, {
  insertBefore(this: ElementDeTest, enfant: ElementDeTest, repere: ElementDeTest | null) {
    if (repere === null) this.append(enfant);
    else repere.before(enfant);
    return enfant;
  },
});

async function creer() {
  const { createCompteRendu } = await import('../src/ui/components/CompteRendu');
  const compteRendu = createCompteRendu();
  return { compteRendu, racine: comme(compteRendu.element) };
}

const AVERTISSEMENT = {
  severite: 'avertissement' as const,
  famille: 'variables' as const,
  titre: 'Layer « Fond » : la variable n’est pas reliée.',
  impact: 'Le développeur recevra la valeur brute.',
  action: 'Reliez le remplissage à une variable.',
  nodeIds: ['1:2'],
};
const BLOQUANT = {
  severite: 'danger' as const,
  famille: 'fichier' as const,
  titre: 'Deux contrats portent le même nom.',
  elements: ['Button', 'Button copie'],
  impact: 'Le dépôt refuserait le second.',
  action: 'Renommez l’un des deux composants.',
};

test('un avertissement est une carte à vérifier, sous sa section', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  const carte = racine.querySelector('.section .carte-constat');
  assert.ok(carte, 'l’avertissement est rendu par creerCarteDeConstat, dans sa section');
  assert.ok(carte.classList.contains('ton-verifier'));
  assert.match(carte.textContent, /la variable n’est pas reliée/u);
  assert.equal(racine.querySelectorAll('.groupe-liste .carte-constat').length, 0, 'aucun bloquant en tête');
});

test('un point bloquant est une carte bloquante, en tête, hors de toute section', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  const carte = racine.querySelector('.groupe-liste .carte-constat');
  assert.ok(carte);
  assert.ok(carte.classList.contains('ton-bloquant'));
  assert.equal(racine.querySelectorAll('.section .carte-constat').length, 0);
});

test('la carte garde la liste en encart, la conséquence, le geste et l’action vers les calques', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  const bloquant = comme(racine.querySelector('.groupe-liste .carte-constat'));
  assert.deepEqual(bloquant.querySelectorAll('.carte-constat-liste-ligne').map((ligne) => ligne.textContent), BLOQUANT.elements);
  assert.match(bloquant.textContent, new RegExp(BLOQUANT.impact, 'u'));
  assert.match(bloquant.textContent, new RegExp(BLOQUANT.action, 'u'));

  const bouton = comme(racine.querySelector('.section .carte-constat .carte-constat-actions .btn'));
  assert.equal(bouton.textContent, 'Sélectionner le layer');
});

test('les sections par famille et leur total ne changent pas', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  compteRendu.ajouterDiagnostic({ ...AVERTISSEMENT, famille: 'styles' });
  assert.deepEqual(racine.querySelectorAll('.section').map((section) => section.dataset.famille), ['variables', 'styles']);
  assert.equal(racine.querySelector('.barre-du-total span')?.textContent, 'À corriger dans Figma, 2 points, 2 types');
  compteRendu.reinitialiser();
  assert.equal(racine.querySelectorAll('.carte-constat').length, 0);
});

test('plus aucune carte ni alerte propre à l’Exporter n’est posée pour un point', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  for (const ancienne of ['alerte', 'exporter-carte-point', 'carte-avertissement', 'carte-danger', 'exporter-pastille-point']) {
    assert.equal(racine.querySelectorAll(`.${ancienne}`).length, 0, ancienne);
  }
});
