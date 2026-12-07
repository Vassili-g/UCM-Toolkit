/**
 * La publication d'une analyse : le contrat 15.0 que `assemblerEn15` range, puis sa sérialisation.
 *
 * `publierLeContrat` ne lit que le `ResultatInterne` : les messages et les localisations sont décidés avant elle par
 * `calculerLAnalyse`, les pertes du contrat par `assemblerEn15`, et rien ici n'émet de message.
 */
import type { ComponentExport } from './exportComponent';
import { assemblerEn15 } from './assemblageDesPieces';
import { etape } from './mesure';
import { calculerParTranches } from './porteeDAnalyse';
import { serializeJsonParEtapes } from './serializeJson';
import { CONTRACT_VERSION, codeIdentifier } from '@ucm-kit/core/format';
import type { Annonce } from '../annonce';
import type { ContractMeta } from '@ucm-kit/core/format';
import type { ResultatInterne } from '../analyse/resultat';

/**
 * Construit les métadonnées de traçabilité vers Figma.
 * `url` reste optionnelle : la distribution Community n'expose généralement
 * pas `figma.fileKey`, réservé à `enablePrivatePluginApi`. `fileName` et
 * `nodeId` assurent alors la traçabilité ; une distribution privée peut encore
 * fournir le lien sans changer le format.
 */
export function buildMeta(
  componentSet: ComponentNode | ComponentSetNode,
): Omit<ContractMeta, 'diagnostics' | 'coverage'> {
  const fileKey = figma.fileKey ?? null;
  const fileName = figma.root.name;
  const nodeId = componentSet.id;
  // Format d'URL Figma : les « : » de l'id de nœud deviennent des « - ».
  const url = fileKey
    ? `https://www.figma.com/design/${fileKey}/${encodeURIComponent(fileName)}?node-id=${nodeId.replace(/:/g, '-')}`
    : undefined;

  return {
    contractVersion: CONTRACT_VERSION,
    exportedAt: new Date().toISOString(),
    figma: {
      fileName,
      nodeId,
      ...(componentSet.key ? { componentKey: componentSet.key } : {}),
      ...(url ? { url } : {}),
    },
  };
}

/** Le nom de fichier est l'identifiant de code canonique du composant. */
export function componentContractFilename(name: string): string {
  return `${codeIdentifier(name)}.contract.json`;
}

/**
 * Écrit le contrat du composant analysé : celui d'`assemblerEn15`, hôte et pièces. `annoncer` nomme les étapes
 * `echantillons`, `compaction` et `serialisation` ; `verifier` lève si l'analyse est annulée. L'Exporter ne désigne
 * aucun dossier de composants : les couleurs d'une pièce se jugent comme dans un fichier libre.
 */
export async function publierLeContrat(
  interne: ResultatInterne,
  annoncer: Annonce,
  verifier: () => void,
): Promise<ComponentExport> {
  const { componentSet } = interne.pourLaPublication;
  await annoncer('Préparation des exemples…');
  verifier();
  const contract = await assemblerEn15(interne, buildMeta(componentSet), { annoncer, verifier });

  etape('serialisation');
  const sortie: ComponentExport = {
    filename: componentContractFilename(contract.name),
    content: await calculerParTranches(serializeJsonParEtapes(contract)),
    warningCount: interne.warnings.length,
    warnings: interne.warnings,
    localisations: interne.localisations,
    parties: interne.parties,
    localisationsDeclarees: interne.localisationsDeclarees,
    imbriques: interne.imbriques,
  };
  verifier();
  return sortie;
}
