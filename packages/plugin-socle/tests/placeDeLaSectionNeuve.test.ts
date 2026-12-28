import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles } from '../src/composant/template/ecriture';
import type { SourcesDeCreation } from '../src/composant/template/sources';
import { atelierDesRegles } from './atelierDesReglesConcurrentes';

// Double partagé du paquet. Seuls les maîtres et l'ordre des sections varient.
for (const tag of ['boolean', 'prop'] as const) {
  for (const documentationAvecExemples of [false, true]) {
    test(`${tag} précède ICONES et DOCUMENTATION (exemples=${documentationAvecExemples})`, async (t) => {
      const precedent = (globalThis as any).figma;
      t.after(() => { (globalThis as any).figma = precedent; });
      const a = atelierDesRegles();
      (globalThis as any).figma = a.api;
      const noms = {
        usage: 'GÉNÉRAL', prop: 'PROPRIÉTÉS', boolean: 'OPTIONS', icons: 'ICONES',
      };
      const sections = new Map<string, any>();
      const regles = new Map<string, any>();
      for (const courant of ['usage', 'prop', 'boolean', 'icons'] as const) {
        sections.set(courant, a.maitre(noms[courant], [a.node('SLOT', 'Rules-Wrapper')]));
        regles.set(courant, a.maitre(`Type=@${courant}`, [
          a.texte('prop', 'Aide'), a.texte('content', 'Description du maître'),
        ]));
      }
      const documentation = a.maitre('DOCUMENTATION', [a.node('SLOT', 'Rules-Wrapper')]);
      sections.set('default', documentation);
      if (documentationAvecExemples) {
        for (const exemple of ['do', 'dont', 'pairs']) sections.set(exemple, documentation);
      }
      const sources = { ...a.sources, sections, regles } as unknown as SourcesDeCreation;
      const slot = a.conteneur.findOne((n: any) => n.name === 'Sections-Wrapper');
      const presents = tag === 'boolean' ? ['usage', 'prop', 'icons', 'default'] : ['usage', 'icons', 'default'];
      for (const courant of presents) slot.appendChild(sections.get(courant).createInstance());

      const resultat = await ajouterLesRegles(a.conteneur, {
        nom: 'Button',
        sections: [{ tag, elements: [{ genre: 'regle', tag, cible: tag === 'boolean' ? 'iconLeft' : 'size.small' }] }],
      }, sources, () => {});

      assert.equal(resultat.regles, 1);
      const attendu = tag === 'boolean'
        ? ['GÉNÉRAL', 'PROPRIÉTÉS', 'OPTIONS', 'ICONES', 'DOCUMENTATION']
        : ['GÉNÉRAL', 'PROPRIÉTÉS', 'ICONES', 'DOCUMENTATION'];
      assert.deepEqual(slot.children.map((n: any) => n.name), attendu);
    });
  }
}
