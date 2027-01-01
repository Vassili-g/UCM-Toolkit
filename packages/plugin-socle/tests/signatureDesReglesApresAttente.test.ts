/** Les descriptions relues restent protégées pendant la préparation des sections. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles, CreationInterrompue, creerLesReglesEnUnGeste, ObjetChange } from '../src/composant/template/ecriture';
import type { SourcesDeCreation } from '../src/composant/template/sources';
import { atelierDesRegles, poserUneSection } from './atelierDesReglesConcurrentes';

const modele = { nom: 'Banniere', sections: [{ tag: 'prop' as const, elements: [{ genre: 'regle' as const, tag: 'prop' as const, cible: 'Tone', description: 'Choisissez un ton.' }] }] };

for (const creation of [false, true]) test(creation
  ? 'une signature vierge changée pendant la préparation reste intacte'
  : 'une description changée pendant la préparation saute avant tout remplacement', async t => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  const { section, description } = poserUneSection(a);
  const sources = a.sources as SourcesDeCreation;
  let preparation = false;
  const creer = a.section.createInstance;
  a.section.createInstance = () => { preparation = true; return creer(); };
  (globalThis as any).figma = { ...a.api, loadFontAsync: async () => {
    await Promise.resolve();
    if (preparation) description.characters = 'Description du designer';
  } };
  const action = creation
    ? creerLesReglesEnUnGeste([{ composant: a.node('COMPONENT_SET', 'Banniere'), modele, sources: { ...sources, aRemplir: a.conteneur } }], () => {})
    : ajouterLesRegles(a.conteneur, modele, sources, () => {});
  await assert.rejects(action, erreur => {
    if (creation) {
      assert.ok(erreur instanceof CreationInterrompue);
      assert.ok(erreur.cause instanceof ObjetChange);
      assert.equal(erreur.instancesRestantes, 0);
      assert.equal(erreur.instancesColleesTouchees, 0);
    } else assert.ok(erreur instanceof ObjetChange);
    return true;
  });
  assert.equal(description.characters, 'Description du designer');
  assert.deepEqual(a.conteneur.findOne((n: any) => n.type === 'SLOT').children, [section]);
});

test('une garde de l’appelant est relue après la dernière attente : un renommage refuse le remplacement et garde l’ancienne section', async (t) => {
  const avant = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = avant; });
  // `rang` : la relecture du conteneur pendant laquelle le composant est renommé ; 0 pour aucune.
  const jouer = async (rang: number) => {
    const a = atelierDesRegles();
    a.conteneur.findOne((n: any) => n.name === 'component-name').characters = 'Banniere';
    const { section } = poserUneSection(a);
    const composant = a.node('COMPONENT_SET', 'Banniere');
    const etat = { relectures: 0 };
    (globalThis as any).figma = {
      ...a.api,
      getNodeByIdAsync: async (id: string) => {
        await Promise.resolve();
        if (id === a.conteneur.id && ++etat.relectures === rang) composant.name = 'Alerte';
        return a.api.getNodeByIdAsync(id);
      },
    };
    const valider = (): void => {
      if (composant.removed || composant.name !== 'Banniere') throw new Error('objet-change');
    };
    const modele = { nom: 'Banniere', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Tone', description: 'Choisissez un ton.' }] }] } as any;
    const issue = await ajouterLesRegles(a.conteneur, modele, a.sources as any, () => {}, valider).then(() => 'succès', (e: Error) => e.message);
    return { issue, section, relectures: etat.relectures };
  };
  const temoin = await jouer(0);
  assert.equal(temoin.issue, 'succès');
  const renomme = await jouer(temoin.relectures);
  assert.match(renomme.issue, /objet-change/);
  assert.notEqual(renomme.section.removed, true, 'l’ancienne section reste');
});
