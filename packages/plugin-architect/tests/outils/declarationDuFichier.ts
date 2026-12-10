/**
 * Un double de Figma dont le fichier range une autre déclaration d'architecture : `''` sans déclaration, `texteDeLArchitectureDuFichier(false)`
 * pour un fichier libre. Les calques des doubles refusent qu'on redéfinisse leurs méthodes : la racine qui répond autrement est un mandataire.
 */
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

/** Le fichier range `texte` sous `cleRangee` de `ESPACE_ARCHITECT` à sa racine : la déclaration, ou les clés d'Ignorer. */
export function avecLaDonneeDeLaRacine<T extends { readonly root: unknown }>(figma: T, cleRangee: string, texte: string): T {
  return new Proxy(figma, {
    get: (cible, cle, recepteur) => {
      const valeur = Reflect.get(cible, cle, recepteur);
      if (cle !== 'root') return valeur;
      return new Proxy(valeur as { getSharedPluginData(espace: string, cle: string): string }, {
        get: (racine, methode) => methode === 'getSharedPluginData'
          ? (espace: string, nom: string) => (espace === ESPACE_ARCHITECT && nom === cleRangee ? texte : racine.getSharedPluginData(espace, nom))
          : Reflect.get(racine, methode),
      });
    },
  });
}

export const avecLaDeclaration = <T extends { readonly root: unknown }>(figma: T, declaration: string): T => avecLaDonneeDeLaRacine(figma, CLE_ARCHITECTURE_DU_FICHIER, declaration);

/**
 * La racine d'un fichier qui déclare la structure UCM, sans autre donnée partagée : les doubles d'analyse qui attendent l'analyse complète
 * la prennent, car hors UCM l'analyse ne garde que les constats de la structure libre.
 */
export const racineEnUcm = { getSharedPluginData: (_espace: string, cle: string) => (cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '') };
