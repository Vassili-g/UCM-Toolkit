/**
 * Ranger une section dans le slot du conteneur laisse une coquille, qui répond `removed` sans lever, mais dont le nom des calques lève
 * « in get_name: The node (instance sublayer or table cell) with id … does not exist » (SPEC de l'exporteur, « Un ajout dans un slot
 * déjà imbriqué laisse une coquille » ; message vu dans Figma sur StressTest). L'ajout de règles relit le conteneur après chaque
 * insertion et saute les coquilles. Le double laisse une coquille dans le slot à chaque insertion, rend un conteneur neuf à chaque
 * lecture par id, et un conteneur lu avant une insertion lève dès qu'on le parcourt.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles } from '../src/composant/template/ecriture';
import type { SourcesDeCreation } from '../src/composant/template/sources';
import { atelierDesRegles, poserUneSection } from './atelierDesReglesConcurrentes';

const modele = { nom: 'Banniere', sections: [{ tag: 'prop' as const, elements: [{ genre: 'regle' as const, tag: 'prop' as const, cible: 'Tone' }] }] };

test('l’ajout de règles relit le conteneur après avoir rangé la section', async (t) => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  poserUneSection(a);
  const slot = a.conteneur.findOne((n: any) => n.type === 'SLOT');
  let generation = 0;
  const inserer = slot.insertChild;
  const coquille = (id: string) => {
    const mort = { id: `I${id};713:1219`, type: 'TEXT', removed: false, children: [], findAll: () => [], findOne: () => null,
      get name(): string { throw new Error(`in get_name: The node (instance sublayer or table cell) with id "I${id};713:1219" does not exist`); } };
    return { id, type: 'INSTANCE', name: '.rulesSection', removed: true, parent: slot, children: [mort], findAll: () => [], findOne: () => null };
  };
  slot.insertChild = (rang: number, enfant: any) => { inserer(rang, enfant); slot.children.splice(rang + 1, 0, coquille(enfant.id)); generation += 1; };
  const perime = (lu: number) => {
    if (lu !== generation) throw new Error('in get_name: The node (instance sublayer or table cell) with id "I1518:6532;713:1219" does not exist');
  };
  const vueDuConteneur = () => {
    const lu = generation;
    return new Proxy(a.conteneur, {
      get(cible, cle) {
        if (cle === 'children') { perime(lu); return cible.children; }
        const valeur = Reflect.get(cible, cle);
        return typeof valeur === 'function' ? (...args: unknown[]) => { perime(lu); return valeur(...args); } : valeur;
      },
    });
  };
  (globalThis as any).figma = { ...a.api, getNodeByIdAsync: async (id: string) => (id === a.conteneur.id ? vueDuConteneur() : a.api.getNodeByIdAsync(id)) };

  const resultat = await ajouterLesRegles(a.conteneur, modele, a.sources as SourcesDeCreation, () => {});

  assert.equal(resultat.regles, 1);
  const sections = slot.children.filter((n: any) => !n.removed);
  assert.equal(sections.length, 1, 'la section complétée remplace l’ancienne');
  const cibles = sections[0].findAll((n: any) => n.name === 'Cible' || n.characters === 'Tone' || n.characters === 'Size').map((n: any) => n.characters);
  assert.ok(cibles.includes('Tone') && cibles.includes('Size'), `la section porte Size et Tone : ${cibles.join(', ')}`);
});
