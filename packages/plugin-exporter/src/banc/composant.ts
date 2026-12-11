/** Mesure la signature existante sur des façades, sans changer les nœuds de Figma. */
import { maitresLocauxDe, signatureDuDessin, type NoeudExportable } from '../sceau';
import { creerMesures, maintenant, statistiques } from './mesures';

/**
 * Taille UTF-8 comptée sans copie : l'export JSON de Button pèse 40 Mo, et son encodage en Base64 doublait
 * la mémoire prise à chaque passage.
 */
export function tailleEnOctets(texte: string): number {
  let octets = 0;
  for (let i = 0; i < texte.length; i++) {
    const code = texte.charCodeAt(i);
    if (code < 0x80) octets += 1;
    else if (code < 0x800) octets += 2;
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < texte.length) { octets += 4; i++; }
    else octets += 3;
  }
  return octets;
}

/** L'ordre des exports est numérique. Les noms, identifiants, signatures et valeurs sont écartés. */
export async function mesurerLeComposant(composant: ComponentNode | ComponentSetNode, mesures: ReturnType<typeof creerMesures>) {
  const debut = maintenant();
  const maitres = await maitresLocauxDe(composant);
  const lectureDesMaitresMs = maintenant() - debut;
  const noeuds = [composant, ...maitres];
  const durees = noeuds.map(() => [] as (number | null)[]);
  // La taille d'un export ne change pas d'un passage à l'autre : elle se compte une fois.
  const tailles: (number | null)[] = noeuds.map(() => null);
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
      if (tailles[rang] === null && exports[rang]) tailles[rang] = tailleEnOctets(JSON.stringify(exports[rang].valeur));
    }
    if (valeur === null) throw new Error();
  });
  return { lectureDesMaitresMs, variantes: composant.type === 'COMPONENT_SET' ? composant.children.length : 1,
    maitresLocaux: maitres.length, signature,
    exports: noeuds.map((_, rang) => ({ rang, exportAsync: statistiques(durees[rang]), octets: tailles[rang] })),
  };
}
