/** Un composant à trois tailles dont une icône à deux tracés est liée à deux tokens : la matière des tests de la fratrie de C21. */
import type {
  CatalogueDeReference, LayerLu, LiaisonLue, ReleveDeComposant, VariableDuCatalogue, VariantLu,
} from '../../src/controles/index.js';

const liaison = (instance: string, interne: string, nom: string, token: string, rang?: number): LiaisonLue => ({
  champ: 'fills', indice: 0, porteur: instance,
  variable: { id: `id:${token}`, cle: token, nom: token, collection: 'components', distante: false },
  surcharge: { id: `I${instance};${interne}`, nom, type: 'VECTOR', ...(rang === undefined ? {} : { rang }) },
});

export interface OptionsDeLIcone {
  /** Le nom du second tracé ; « Vector » par défaut, comme le premier. */
  nomDuSecond?: string;
  /** Le variant dont le premier tracé n'est pas lié. */
  sansPremier?: number | null;
  /** Un maître par taille de l'icône, au lieu d'un seul. */
  distincts?: boolean;
  /** Le rang de chaque tracé dans l'instance, que le relevé d'Architect lit. */
  avecRang?: boolean;
}

export function releveDeLIcone({ nomDuSecond = 'Vector', sansPremier = null, distincts = false, avecRang = false }: OptionsDeLIcone = {}): ReleveDeComposant {
  const variants: VariantLu[] = ['Small', 'Medium', 'Large'].map((taille, i) => {
    const racine: LayerLu = { id: `v${i}`, nom: `Size=${taille}`, type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], valeursEnDur: [], liaisons: [] };
    const base = distincts ? `${i + 10}` : '10';
    const icone: LayerLu = {
      id: `icone-${i}`, nom: 'Icon', type: 'INSTANCE', parent: `v${i}`, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 },
      peintures: [], valeursEnDur: [],
      liaisons: [
        ...(sansPremier === i ? [] : [liaison(`icone-${i}`, `${base}:1`, 'Vector', 'button/icon/primary', avecRang ? 0 : undefined)]),
        liaison(`icone-${i}`, `${base}:2`, nomDuSecond, 'button/icon/accent', avecRang ? (nomDuSecond === 'Vector' ? 1 : 0) : undefined),
      ],
      instanceDe: { cle: 'duo', nom: 'Duotone', distante: false, pilotee: null },
    };
    return { id: `v${i}`, nom: `Size=${taille}`, valeurs: { Size: taille }, layers: [racine, icone], modesEffectifs: {} };
  });
  return {
    version: 1, jeu: { cle: 'button', id: 'jeu', nom: 'Button' },
    proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Medium', 'Large'], defaut: 'Small' }], variants,
    lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as ReleveDeComposant;
}

export const catalogueDeLIcone: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' },
    { cle: 'theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
  ],
  variables: [
    ...['theme/primary', 'theme/accent'].map((nom): VariableDuCatalogue => ({ cle: nom, nom, collection: 'theme', type: 'COLOR', etat: 'presente' })),
    { cle: 'button/icon/primary', nom: 'button/icon/primary', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: 'theme/primary' } } },
    { cle: 'button/icon/accent', nom: 'button/icon/accent', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: 'theme/accent' } } },
  ],
} as CatalogueDeReference;
