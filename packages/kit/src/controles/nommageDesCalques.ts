/**
 * C89 : un calque propre au composant garde le nom par défaut de Figma (`Frame 12`, `Rectangle 3`). Le moteur de l'exporteur publie
 * les calques profonds comme slots imbriqués : leur nom devient une clé du contrat, d'où la famille `export`. La portée est celle de
 * `calquesPropresDuReleve` ; un tracé d'un dessin et les tracés d'un variant de composant d'icône ne sont pas jugés, la définition
 * du dessin vit dans `referentiel/layers.ts`. Un constat par propriétaire : une ligne par couple nom et type, avec ses variants.
 * Le constat ne porte ni correction ni question : la proposition de nom vient d'Architect.
 */
import { estUnTraceDeDessin, estUnVariantDeDessin, nomParDefautDeFigma } from '../referentiel/layers.js';
import type { Constat } from './constat.js';
import { constatDuComposant } from './nommage.js';
import { calquesPropresDuReleve, type LayerLu, type ReleveDeComposant } from './releve.js';

const avecAutoLayout = (layer: LayerLu): boolean => layer.autoLayout === true;

export function controlerLeNommageDesCalques(releve: ReleveDeComposant): Constat[] {
  const constats: Constat[] = [];
  for (const { proprietaire, variants } of calquesPropresDuReleve(releve)) {
    const lignes = new Map<string, { nom: string; type: string; variants: string[] }>();
    const variantsTouches = new Set<string>();
    const layersTouches = new Set<string>();
    for (const variant of variants) {
      if (estUnVariantDeDessin(variant.tous, avecAutoLayout)) continue;
      for (const layer of variant.layers) {
        if (!nomParDefautDeFigma(layer.nom, layer.type) || estUnTraceDeDessin(layer, variant.tous, avecAutoLayout)) continue;
        const cle = `${layer.type}:${layer.nom}`;
        const ligne = lignes.get(cle) ?? { nom: layer.nom, type: layer.type, variants: [] };
        if (!ligne.variants.includes(variant.nom)) ligne.variants.push(variant.nom);
        lignes.set(cle, ligne);
        variantsTouches.add(variant.id);
        layersTouches.add(layer.id);
      }
    }
    if (lignes.size === 0) continue;
    const faits: Constat['faits'] = { proprietaire, calques: lignes.size };
    let rang = 0;
    for (const ligne of lignes.values()) {
      rang += 1;
      faits[`calque${rang}`] = `${ligne.nom || '(sans nom)'} (${ligne.type})`;
      faits[`variants${rang}`] = ligne.variants.join(', ');
    }
    constats.push(constatDuComposant('C89', 'export', 'corriger', proprietaire, faits, [...variantsTouches], [...layersTouches]));
  }
  return constats;
}
