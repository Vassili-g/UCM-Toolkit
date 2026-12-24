/** Une retouche faite pendant le rangement d'une section reconstruite reste dans le document : l'ajout la refuse au lieu de l'effacer. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles } from '../src/composant/template/ecriture';
import type { SourcesDeCreation } from '../src/composant/template/sources';
import { atelierDesRegles, poserUneSection, CALQUES_DU_KIT_DE_REGLES } from './atelierDesReglesConcurrentes';

const modele = { nom: 'Banniere', sections: [{ tag: 'prop' as const, elements: [{ genre: 'regle' as const, tag: 'prop' as const, cible: 'Tone', description: 'Choisissez un ton.' }] }] };
const RETOUCHE = 'Texte retouché par le designer après insertion';

for (const lectureVisee of [0, 1, 2, 3, 4, 5]) test(lectureVisee === 0
  ? 'témoin : sans retouche, l’ajout réussit et garde Description initiale'
  : `une retouche pendant la lecture ${lectureVisee} du conteneur après insertion est conservée ou refusée`, async (t) => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  const { description } = poserUneSection(a);
  const slot = a.conteneur.findOne((n: any) => n.type === 'SLOT');
  let insere = false;
  const inserer = slot.insertChild;
  slot.insertChild = (rang: number, enfant: any) => { inserer(rang, enfant); insere = true; };
  let lectures = 0;
  let retouche = false;
  (globalThis as any).figma = { ...a.api, getNodeByIdAsync: async (id: string) => {
    if (insere && id === a.conteneur.id) {
      lectures += 1;
      await Promise.resolve();
      if (lectures === lectureVisee) { description.characters = RETOUCHE; retouche = true; }
    }
    return a.api.getNodeByIdAsync(id);
  } };

  let erreur: unknown = null;
  try {
    await ajouterLesRegles(a.conteneur, modele, a.sources as SourcesDeCreation, () => {});
  } catch (e) { erreur = e; }

  const descriptions = a.conteneur.findAll((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.contenu).map((n: any) => n.characters);
  if (lectureVisee === 0) {
    assert.equal(erreur, null);
    assert.ok(descriptions.includes('Description initiale'), descriptions.join(' | '));
    return;
  }
  assert.equal(retouche, true, 'la retouche doit avoir lieu après l’insertion');
  assert.ok(descriptions.includes(RETOUCHE),
    `la retouche du designer a disparu (erreur : ${erreur instanceof Error ? erreur.message : 'aucune'}) ; descriptions finales : ${descriptions.join(' | ')}`);
});
