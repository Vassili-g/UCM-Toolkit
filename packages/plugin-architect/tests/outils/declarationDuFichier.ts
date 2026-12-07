/**
 * Un double de Figma dont le fichier range une autre déclaration d'architecture : `''` sans déclaration, `texteDeLArchitectureDuFichier(false)`
 * pour un fichier libre. Les calques des doubles refusent qu'on redéfinisse leurs méthodes : la racine qui répond autrement est un mandataire.
 */
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

export function avecLaDeclaration<T extends { readonly root: unknown }>(figma: T, declaration: string): T {
  return new Proxy(figma, {
    get: (cible, cle, recepteur) => {
      const valeur = Reflect.get(cible, cle, recepteur);
      if (cle !== 'root') return valeur;
      return new Proxy(valeur as { getSharedPluginData(espace: string, cle: string): string }, {
        get: (racine, methode) => methode === 'getSharedPluginData'
          ? (espace: string, nom: string) => (espace === ESPACE_ARCHITECT && nom === CLE_ARCHITECTURE_DU_FICHIER ? declaration : racine.getSharedPluginData(espace, nom))
          : Reflect.get(racine, methode),
      });
    },
  });
}
