/** L'en-tête commun des catalogues de référence fabriqués : le thème Light et Dark (`ck`) et les composants à un mode (`cc`). */
import type { CatalogueDeReference } from '../../src/controles/index';

export function enTeteDuCatalogueDeTest(): Pick<CatalogueDeReference, 'version' | 'library' | 'collections'> {
  return {
    version: 1, library: null,
    collections: [
      { cle: 'ck', nom: 'theme', role: 'theme', etat: 'lue', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] },
      { cle: 'cc', nom: 'components', role: 'components', etat: 'lue', modes: [{ id: 'm', nom: 'Mode 1' }] },
    ],
  };
}
