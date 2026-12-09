/**
 * Les données de la page des constats : une carte du kit par entrée, rangée sous le plugin qui la dessine. Le navigateur rend chaque
 * `CarteDeConstat` par `creerCarteDeConstat` du socle ; ce fichier ne dit que ce que la page range et titre.
 */
import type { CarteDeConstat, TypeDAlerte } from '@ucm-kit/core/referentiel';
import type { TextesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

/** Ce qui a mené à la carte : la forme que le plugin lui donne (Architect), ou la sorte de message (Palettes, Exporter). */
export interface CarteDePage {
  /** Identifiant stable de la carte dans la page. */
  readonly cle: string;
  /** Le code du catalogue, pour une carte d'Architect issue d'un constat. */
  readonly code?: string;
  /** Le genre : le type d'alerte du constat. */
  readonly genre?: TypeDAlerte;
  /** La forme que le plugin donne à la carte : correction, question, constat à faire, information. */
  readonly forme?: string;
  /** Le titre de la carte dans la page : le code, le genre et la forme, ou la sorte du message. */
  readonly titre: string;
  /** D'où viennent les faits de la carte : l'instantané du kit ou le point écrit pour la page. */
  readonly origine: string;
  readonly carte: CarteDeConstat;
}

export type IdDePlugin = 'architect' | 'palettes' | 'exporter';

export interface PluginDePage {
  readonly id: IdDePlugin;
  readonly titre: string;
  readonly description: string;
  /** Les mots que le plugin donne à sa carte : Palettes est bilingue, les deux autres emploient les mots du socle. */
  readonly textes: TextesDeCarte;
  readonly cartes: readonly CarteDePage[];
}

/** Un code ou un genre du catalogue que la page ne montre pas, avec la raison. */
export interface ManqueDeLaPage {
  readonly code: string;
  /** Le genre manquant ; absent quand le code entier manque. */
  readonly genre?: TypeDAlerte;
  readonly raison: string;
}

/** Une carte dont le contrôle du kit n'est pas vide : un objet cité deux fois, ou un écart aux règles de la carte. */
export interface AnomalieDeCarte {
  readonly plugin: IdDePlugin;
  readonly cle: string;
  readonly titre: string;
  /** Un objet cité deux fois, ou une erreur de `erreursDeCarte`. */
  readonly nature: 'objet-repete' | 'erreur';
  readonly detail: string;
}

export interface DonneesDeLaPage {
  readonly plugins: readonly PluginDePage[];
  /** Les codes du catalogue sans aucune carte. */
  readonly sansCarte: readonly ManqueDeLaPage[];
  /** Les genres d'un code montré que la page ne montre pas. */
  readonly genresSansCarte: readonly ManqueDeLaPage[];
  readonly anomalies: readonly AnomalieDeCarte[];
}
