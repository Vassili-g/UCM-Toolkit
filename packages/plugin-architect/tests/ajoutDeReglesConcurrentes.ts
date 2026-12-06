/** Port d'ajout commun aux attentes sur les sources et sur les polices. */
import { releveVide } from '../../plugin-socle/src/composant/contract/extractRules';
import { ajouterLesRegles } from '../../plugin-socle/src/composant/template/ecriture';
import type { SourcesDeCreation } from '../../plugin-socle/src/composant/template/sources';
import type { TestContext } from 'node:test';
import { pageDesRegles, poserUneSection, CALQUES_DU_KIT_DE_REGLES } from '../../plugin-socle/tests/atelierDesReglesConcurrentes';
import type { PortDEcritureDesRegles } from '../src/ecriture/regles';

export function atelierDUnAjout(t: TestContext) {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = pageDesRegles();
  a.conteneur.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant).characters = 'Banniere';
  return { ...a, pose: poserUneSection(a), port: portDUnAjout(a) };
}

function portDUnAjout(a: ReturnType<typeof pageDesRegles>): PortDEcritureDesRegles {
  return {
    composant: async () => a.composant,
    releve: async () => ({ ...releveVide(), conteneurDuComposant: true }),
    resoudre: async () => ({ sources: a.sources as SourcesDeCreation, refus: null }),
    presentes: async () => new Set(['size']),
    conteneur: async () => a.conteneur,
    creer: async () => { throw new Error('inutile'); },
    ajouter: ajouterLesRegles,
  };
}
