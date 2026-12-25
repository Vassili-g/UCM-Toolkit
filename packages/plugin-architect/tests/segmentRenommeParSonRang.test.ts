/** Un renommage coché marque le segment par son rang : un segment de même texte que Corrections ne change pas reste gris. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { creerApplication } from '../src/ui/application';
import { etatInitial, poserReleve } from '../src/ui/etat';
import { creerTable } from '../src/ui/table';
import { constructeur, couleur } from './fixtures';

poserLeDom();
// Ce que le DOM réduit ne connaît pas et que la table lit : la mise en page d'une liste virtuelle, `Element` et `closest`.
Object.assign(ElementDeTest.prototype, { scrollTop: 0, offsetTop: 0, clientHeight: 800, clientWidth: 800, getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) });
(ElementDeTest.prototype as unknown as { closest(selecteur: string): ElementDeTest | null }).closest = function closest(this: ElementDeTest, selecteur: string) {
  const classe = selecteur.replace(/^\./, '');
  for (let noeud: unknown = this; noeud instanceof ElementDeTest; noeud = (noeud as ElementDeTest).parent) if (noeud.classes.has(classe)) return noeud;
  return null;
};
Object.defineProperty(globalThis, 'Element', { configurable: true, value: ElementDeTest });
Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });

function monter() {
  const c = constructeur('Fichier');
  c.collection('C1', 'components', ['Défaut']);
  c.variable('v:1', 'C1', 'Btn/Button/bg', 'COLOR', { 'Défaut': couleur('#FFFFFF') }, { cle: 'cle:1' });
  const etat = etatInitial();
  poserReleve(etat, c.releve(1));
  const app = creerApplication(etat, () => ({ rendre: () => {}, montrerDansLaTable: () => {}, direAuLecteur: () => {} }) as never);
  const ouvertes: number[] = [];
  const inspectees: string[] = [];
  app.renommages = {
    de: (variable) => (variable === 'v:1' ? { nouveau: 'Button/Button/bg', cartes: new Map([[0, 'carte:btn']]) } : undefined),
    cible: () => null,
    ouvrir: (_variable, rang) => { ouvertes.push(rang); },
  };
  const inspecter = app.inspecter.bind(app);
  app.inspecter = (variable) => { inspectees.push(variable); inspecter(variable); };
  const table = creerTable(app);
  table.mettreAJour();
  const bouton = comme(table.element).querySelectorAll('button').find((candidat) => candidat.dataset.chaine === 'v:1')!;
  assert.ok(bouton, 'la ligne de la variable est rendue');
  const segments = comme(bouton).querySelector('.ch')!.children.filter((_, rang) => rang % 2 === 0);
  return { bouton, segments, ouvertes, inspectees };
}

test('seul le segment proposé par la carte est vert et cliquable', () => {
  const { segments } = monter();
  assert.deepEqual(segments.map((segment) => segment.textContent), ['Button', 'Button', 'bg']);
  assert.deepEqual(segments.map((segment) => segment.classes.has('ch-ajout')), [true, false, false]);
  assert.deepEqual(segments.map((segment) => segment.classes.has('ch-lien')), [true, false, false]);
});

test('un clic sur le second « Button » n’annonce pas une carte qu’il n’ouvre pas', () => {
  const { bouton, segments, ouvertes, inspectees } = monter();
  bouton.dispatchEvent({ type: 'click', target: segments[1] } as unknown as Event);
  assert.deepEqual(ouvertes, []);
  assert.deepEqual(inspectees, ['v:1']);
  assert.equal(segments[1].classes.has('ch-lien'), false, 'le segment montré comme lien vers la carte ouvre la fiche');
});
