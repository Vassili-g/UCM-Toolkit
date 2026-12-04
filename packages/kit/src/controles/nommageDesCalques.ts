/**
 * C89 : un calque propre au composant garde le nom par défaut de Figma (`Frame 12`, `Rectangle 3`). Le moteur de l'exporteur publie
 * les calques profonds comme slots imbriqués : leur nom devient une clé du contrat, d'où la famille `export`. La portée est celle de
 * `calquesPropresDuReleve` ; un tracé d'un dessin et les tracés d'un variant de composant d'icône ne sont pas jugés, la définition
 * du dessin vit dans `referentiel/layers.ts`. Un constat par propriétaire : une ligne par couple nom et type, avec ses variants.
 * Le constat ne porte ni correction ni question : la proposition de nom vient d'Architect.
 *
 * C90 (`verifier`) : un texte propre dont `autoRename` est lu vrai et que pilote une propriété (`references.characters`) : Figma
 * renomme le calque d'après le contenu, donc la clé publiée change avec le texte. Un champ absent veut dire « non lu » ; l'égalité
 * entre nom et contenu ne le remplace jamais. C91 (`verifier`, car un même booléen peut piloter exprès `Icon left` et `Icon right`) : une même référence de propriété (`characters`, `visible` ou
 * `mainComponent`, comparée entière, suffixe `#…` compris) qui pilote exactement un calque propre hors instance dans chaque variant
 * où elle apparaît, dans au moins deux variants, sous des noms différents. Jamais d'appariement par position. Un constat par
 * propriétaire pour chacun ; les variants d'une pièce ne se comparent pas à ceux de l'hôte.
 */
import { estUnTraceDeDessin, estUnVariantDeDessin, nomParDefautDeFigma } from '../referentiel/layers.js';
import type { Constat } from './constat.js';
import { constatDuComposant } from './nommage.js';
import { calquesPropresDuReleve, type LayerLu, type ReleveDeComposant } from './releve.js';

const CHAMPS_DE_REFERENCE = ['characters', 'visible', 'mainComponent'] as const;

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
  for (const { proprietaire, variants } of calquesPropresDuReleve(releve)) {
    const autoRenomme = new Map<string, { nom: string; reference: string; variants: string[] }>();
    const variantsC90 = new Set<string>();
    const layersC90 = new Set<string>();
    // reference -> variant -> calques propres hors instances qu'elle pilote
    const pilotes = new Map<string, Map<string, { variant: string; layer: LayerLu }[]>>();
    for (const variant of variants) {
      for (const layer of variant.layers) {
        const caracteres = layer.references?.characters;
        if (layer.type === 'TEXT' && layer.texte?.autoRename === true && caracteres !== undefined) {
          const ligne = autoRenomme.get(layer.nom + caracteres) ?? { nom: layer.nom, reference: caracteres, variants: [] };
          if (!ligne.variants.includes(variant.nom)) ligne.variants.push(variant.nom);
          autoRenomme.set(layer.nom + caracteres, ligne);
          variantsC90.add(variant.id);
          layersC90.add(layer.id);
        }
        if (layer.type === 'INSTANCE') continue;
        for (const champ of CHAMPS_DE_REFERENCE) {
          const reference = layer.references?.[champ];
          if (reference === undefined) continue;
          const parVariant = pilotes.get(reference) ?? new Map<string, { variant: string; layer: LayerLu }[]>();
          const liste = parVariant.get(variant.id) ?? [];
          if (!liste.some((p) => p.layer.id === layer.id)) liste.push({ variant: variant.nom, layer });
          parVariant.set(variant.id, liste);
          pilotes.set(reference, parVariant);
        }
      }
    }
    if (autoRenomme.size > 0) {
      const faits: Constat['faits'] = { proprietaire, textes: autoRenomme.size };
      let rang = 0;
      for (const ligne of autoRenomme.values()) {
        rang += 1;
        faits[`texte${rang}`] = `${ligne.nom || '(sans nom)'} (${ligne.reference})`;
        faits[`variants${rang}`] = ligne.variants.join(', ');
      }
      constats.push(constatDuComposant('C90', 'export', 'verifier', proprietaire, faits, [...variantsC90], [...layersC90]));
    }
    const lignes: { reference: string; noms: Map<string, string[]> }[] = [];
    const variantsC91 = new Set<string>();
    const layersC91 = new Set<string>();
    for (const [reference, parVariant] of pilotes) {
      if (parVariant.size < 2 || [...parVariant.values()].some((liste) => liste.length !== 1)) continue;
      const noms = new Map<string, string[]>();
      for (const [, [{ variant, layer }]] of parVariant) {
        noms.set(layer.nom, [...(noms.get(layer.nom) ?? []), variant]);
      }
      if (noms.size < 2) continue;
      lignes.push({ reference, noms });
      for (const [idVariant, [{ layer }]] of parVariant) { variantsC91.add(idVariant); layersC91.add(layer.id); }
    }
    if (lignes.length === 0) continue;
    const faits: Constat['faits'] = { proprietaire, references: lignes.length };
    lignes.forEach((ligne, i) => {
      faits[`reference${i + 1}`] = ligne.reference;
      faits[`noms${i + 1}`] = [...ligne.noms.entries()].map(([nom, vs]) => `${nom || '(sans nom)'} (${vs.join(', ')})`).join(' ; ');
    });
    constats.push(constatDuComposant('C91', 'export', 'verifier', proprietaire, faits, [...variantsC91], [...layersC91]));
  }
  return constats;
}
