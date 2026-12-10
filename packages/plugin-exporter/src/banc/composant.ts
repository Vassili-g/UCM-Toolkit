/** Mesure la signature existante sur des façades, sans changer les nœuds de Figma. */
import { maitresLocauxDe, signatureDuDessin, type NoeudExportable } from '../sceau';
import { encodeBase64 } from '../base64';
import { creerMesures, maintenant, statistiques } from './mesures';

/** Taille UTF-8 calculée par l'encodeur que le sandbox utilise déjà pour les forges. */
export function tailleEnOctets(texte: string): number {
  const base64 = encodeBase64(texte);
  return base64.length / 4 * 3 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}

/** L'ordre des exports est numérique. Les noms, identifiants, signatures et valeurs sont écartés. */
export async function mesurerLeComposant(composant: ComponentNode | ComponentSetNode, mesures: ReturnType<typeof creerMesures>) {
  const debut = maintenant();
  const maitres = await maitresLocauxDe(composant);
  const lectureDesMaitresMs = maintenant() - debut;
  const noeuds = [composant, ...maitres];
  const durees = noeuds.map(() => [] as (number | null)[]);
  const tailles = noeuds.map(() => [] as (number | null)[]);
  let exports: { duree: number; valeur: unknown }[] = [];
  const facades = noeuds.map((noeud, rang): NoeudExportable => ({
    get removed() { return noeud.removed; },
    async exportAsync(reglages) {
      const depart = maintenant();
      const valeur = await noeud.exportAsync(reglages);
      exports[rang] = { duree: maintenant() - depart, valeur };
      return valeur;
    },
  }));
  const sujet = { ...facades[0], getSharedPluginData: (espace: string, cle: string) => composant.getSharedPluginData(espace, cle) };
  const signature = await mesures.mesurer(async () => {
    exports = [];
    return signatureDuDessin(figma.root, sujet, facades.slice(1));
  }, (valeur) => {
    for (let rang = 0; rang < noeuds.length; rang++) {
      durees[rang].push(exports[rang]?.duree ?? null);
      tailles[rang].push(exports[rang] ? tailleEnOctets(JSON.stringify(exports[rang].valeur)) : null);
    }
    if (valeur === null) throw new Error();
  });
  return { lectureDesMaitresMs, variantes: composant.type === 'COMPONENT_SET' ? composant.children.length : 1,
    maitresLocaux: maitres.length, signature,
    exports: noeuds.map((_, rang) => ({ rang, exportAsync: statistiques(durees[rang]), octets: statistiques(tailles[rang]) })),
  };
}
