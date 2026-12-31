/** Expose les instances primaires d'une icône modifiable, après relecture de tous les variants. Le lot pose le point Ctrl+Z. */
import type { Correction } from '@ucm-kit/core/controles';
import { documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import type { ApiDeLiaisons, LayerEcrivable, LiaisonSautee } from './liaisons';

interface InstanceExposable extends LayerEcrivable {
  isExposedInstance: boolean;
  readonly componentPropertyReferences?: { readonly mainComponent?: string } | null;
  getMainComponentAsync(): Promise<MaitreDIcone | null>;
}

interface MaitreDIcone {
  readonly key: string;
  readonly parent?: MaitreDIcone & { readonly type: string } | null;
  readonly componentPropertyDefinitions: Record<string, { readonly type: string }>;
}

/** Aucun variant ne s'écrit si une instance a changé pendant les lectures asynchrones. Un refus après écriture périme l'analyse. */
export async function ecrireLesExpositions(corrections: readonly Correction[], api: ApiDeLiaisons) {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  let peutAvoirEcrit = false;
  for (const correction of corrections.filter(({ sorte }) => sorte === 'exposition-instance')) {
    let ecritureTentee = false;
    try {
      const attendues = correction.aRelire.expositions ?? [];
      const relues = [];
      for (const attendue of attendues) {
        const instance = await api.getNodeByIdAsync(attendue.layer) as InstanceExposable | null;
        const maitre = instance?.type === 'INSTANCE' && !instance.removed ? await instance.getMainComponentAsync() : null;
        relues.push({ attendue, instance, maitre });
      }
      const changee = attendues.length === 0 || relues.some(({ attendue, instance, maitre }) => {
        if (!instance || instance.removed || instance.name !== attendue.nom || instance.parent?.id !== attendue.parent
          || instance.isExposedInstance !== false || instance.componentPropertyReferences?.mainComponent) return true;
        let variant: LayerEcrivable | null = instance.parent;
        for (; variant && variant.type !== 'COMPONENT'; variant = variant.parent) {
          if (variant.type === 'INSTANCE' || variant.remote === true) return true;
        }
        const porteur = maitre?.parent?.type === 'COMPONENT_SET' ? maitre.parent : maitre;
        return !variant || variant.id !== attendue.variant || variant.remote !== false || variant.parent?.remote === true
          || !maitre || (maitre.parent?.type === 'COMPONENT_SET' ? maitre.parent.key : maitre.key) !== attendue.maitre
          || !Object.values(porteur?.componentPropertyDefinitions ?? {}).some(({ type }) => type === 'INSTANCE_SWAP');
      });
      if (changee) { sautees.push({ id: correction.id, motif: 'objet-change' }); continue; }
      // La déclaration se relit après la dernière attente, comme pour un nom de valeur.
      if (!documentEnUcmComplet(api.root)) { sautees.push({ id: correction.id, motif: 'non-ucm' }); continue; }
      for (const { instance } of relues) {
        ecritureTentee = true;
        instance!.isExposedInstance = true;
        if (instance!.isExposedInstance !== true) throw new Error('Exposition refusée');
      }
      ecrites.push(correction.id);
    } catch {
      if (ecritureTentee) peutAvoirEcrit = true;
      sautees.push({ id: correction.id, motif: ecritureTentee ? 'erreur' : 'objet-change' });
    }
  }
  return { ecrites, sautees, ...(peutAvoirEcrit ? { peutAvoirEcrit: true as const } : {}) };
}
