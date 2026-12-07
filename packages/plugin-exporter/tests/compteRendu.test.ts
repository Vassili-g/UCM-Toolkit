/** Le compte rendu rend chaque constat par l'alerte du socle : l'icône et le mot du type, le titre, la suite et le bouton. */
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

test('un avertissement est une alerte à vérifier, avec son icône et son mot', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  const alerte = racine.querySelector('.section .alerte');
  assert.ok(alerte, 'l’avertissement est rendu par creerAlerte, dans sa section');
  assert.ok(alerte.classList.contains('ton-verifier'));
  assert.ok(alerte.querySelector('.ico.ton-verifier'), 'l’icône du type');
  assert.equal(alerte.querySelector('.alerte-titre strong')?.textContent, libelleDuType('verifier'));
  assert.match(alerte.querySelector('.alerte-titre')?.textContent ?? '', /la variable n’est pas reliée/u);
  assert.equal(racine.querySelectorAll('.groupe-liste .alerte').length, 0, 'aucun bloquant en tête');
});

test('un point bloquant est une alerte bloquante, en tête, hors de toute section', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  const alerte = racine.querySelector('.groupe-liste .alerte');
  assert.ok(alerte);
  assert.ok(alerte.classList.contains('ton-bloquant'));
  assert.ok(alerte.querySelector('.ico.ton-bloquant'));
  assert.equal(alerte.querySelector('.alerte-titre strong')?.textContent, libelleDuType('bloquant'));
  assert.equal(racine.querySelectorAll('.section .alerte').length, 0);
});

test('l’alerte garde la liste, la conséquence, le geste et le bouton vers les calques', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  const bloquant = comme(racine.querySelector('.groupe-liste .alerte'));
  assert.deepEqual(bloquant.querySelectorAll('.carte-liste li').map((ligne) => ligne.textContent), BLOQUANT.elements);
  const corps = comme(bloquant.querySelector('.alerte-corps'));
  assert.deepEqual(corps.children.map((enfant) => enfant.tagName), ['P', 'UL', 'P', 'P']);
  assert.equal(corps.children[2].textContent, BLOQUANT.impact);
  assert.equal(corps.children[3].textContent, BLOQUANT.action);

  const bouton = comme(racine.querySelector('.section .alerte .alerte-actions .btn'));
  assert.equal(bouton.textContent, 'Sélectionner le layer');
});

test('les sections par famille et leur total ne changent pas', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  compteRendu.ajouterDiagnostic({ ...AVERTISSEMENT, famille: 'styles' });
  assert.deepEqual(racine.querySelectorAll('.section').map((section) => section.dataset.famille), ['variables', 'styles']);
  assert.equal(racine.querySelector('.barre-du-total span')?.textContent, 'À corriger dans Figma, 2 points, 2 types');
  compteRendu.reinitialiser();
  assert.equal(racine.querySelectorAll('.alerte').length, 0);
});

test('plus aucune classe de carte propre à l’Exporter n’est posée', async () => {
  const { compteRendu, racine } = await creer();
  compteRendu.ajouterDiagnostic(BLOQUANT);
  compteRendu.ajouterDiagnostic(AVERTISSEMENT);
  for (const ancienne of ['exporter-carte-point', 'carte-avertissement', 'carte-danger', 'exporter-pastille-point']) {
    assert.equal(racine.querySelectorAll(`.${ancienne}`).length, 0, ancienne);
  }
});
