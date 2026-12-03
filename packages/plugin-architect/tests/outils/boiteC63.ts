/** Le composant `Boite` dont le token vise `brands` en Dark : le C63 le corrige vers `theme`. Partagé par les tests qui rejouent ce C63 jusqu'à l'écriture. */
import type { CatalogueDeReference, ReleveDeComposant } from '@ucm-kit/core/controles';

export const MODES = [{ id: 'light', nom: 'Light' }, { id: 'dark', nom: 'Dark' }];
export const TOKEN = 'Boite/color/secondary/contained/default/background';

/** Le catalogue que l'analyse lit ; `distante` range le token dans une library. */
export function catalogueDeLaBoite(distante = false): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'brands', 'theme'] as const).map((role) => ({ cle: role, nom: role, role, modes: MODES, etat: 'lue' as const })),
    variables: [
      { cle: 'token', nom: TOKEN, collection: 'components', type: 'COLOR', etat: 'presente', ...(distante ? { distante: true as const } : {}), valeurs: { dark: { alias: 'brand' } } },
      { cle: 'brand', nom: 'secondary/light/700', collection: 'brands', type: 'COLOR', etat: 'presente' },
      { cle: 'theme', nom: 'secondary/solid/default', collection: 'theme', type: 'COLOR', etat: 'presente' },
    ],
  };
}

export const RELEVE_DE_LA_BOITE: ReleveDeComposant = { version: 1, jeu: { cle: 'boite', id: 'boite', nom: 'Boite' }, proprietes: [
  { nom: 'Palette', type: 'VARIANT', valeurs: ['secondary'], defaut: 'secondary' },
  { nom: 'Style', type: 'VARIANT', valeurs: ['contained'], defaut: 'contained' },
  { nom: 'State', type: 'VARIANT', valeurs: ['default'], defaut: 'default' },
], variants: [], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
