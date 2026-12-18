/**
 * Les couleurs du maître d'une pièce (forme 15.0, §2.7, décision D2 ; F13 à F15, F17, F30). Le cœur du verdict et le constat C87 y vivent :
 * l'Exporter et Architect jugent un emplacement par la même fonction.
 *
 * Un emplacement est le chemin d'un calque du maître, un champ (`fills` ou `strokes`) et l'indice de la peinture. Son verdict :
 * - réelle : le token est du composant hôte (`estUnTokenDuComposantHote`, dossier des composants désigné) ;
 * - aperçu : le token n'est pas du composant, au moins une occurrence montre la variante, et chacune repeint l'emplacement ;
 * - anomalie : tout autre cas, dans un dossier désigné. Sans dossier (F17), seul le remplacement compte : les autres emplacements
 *   restent réels, comme en 14.0.
 *
 * Qui montre une variante et qui repeint un emplacement se lit sur les occurrences, hors du relevé : le moteur de l'exporteur le sait
 * (`jugementDesCouleurs.ts` du socle). Architect lui demande les verdicts, puis `constatsDesCouleursDesPieces` les joint au relevé pour
 * dire le layer, le champ et l'indice. Seule l'anomalie reçoit un constat, un par emplacement et par variante : Architect est le seul
 * plugin à la signaler (P33).
 */
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import type { COLLECTIONS } from '../referentiel/architecture.js';
import type { Constat } from './constat.js';
import { contexteEtabli, couleursDeLaPieceSansHote, proprietaireDesTokens, type ContexteDHote } from './contexteDHote.js';
import { estUnePieceInterne, estUnTokenDuComposantHote } from './nommage.js';
import type { LayerLu, LiaisonLue, ReleveDeComposant } from './releve.js';

/** Le dossier des composants d'un fichier qui suit l'architecture UCM : la collection `components`. */
export const DOSSIER_DES_COMPOSANTS_UCM = 'components' satisfies (typeof COLLECTIONS)[number];

export type VerdictDeCouleur = 'reelle' | 'apercu' | 'anomalie';

/** Une occurrence qui peut montrer la variante, avec ce qu'elle repeint. */
export interface OccurrenceAffichante {
  /** Par emplacement (clé opaque du jugeur) où la feuille de l'occurrence diffère de celle du maître : les tokens que l'occurrence y pose. */
  readonly repeints: ReadonlyMap<string, ReadonlySet<string>>;
}

export interface QuestionDeVerdict {
  /** Le token de l'emplacement, sous sa forme publiée (`components.lanternon.color.fond`). */
  readonly token: string;
  /** Le nom du composant hôte, propriétaire des tokens de la pièce. */
  readonly hote: string;
  /** Le dossier des composants. Absent : fichier libre sans dossier désigné. */
  readonly dossier: string | undefined;
  /** La clé de l'emplacement, la même que celle des `repeints`. */
  readonly emplacement: string;
  /** Les occurrences qui peuvent montrer la variante de l'emplacement. */
  readonly affichantes: readonly OccurrenceAffichante[];
}

/** Le verdict d'une couleur à un emplacement du maître. L'Exporter et Architect n'en ont pas d'autre. */
export function verdictDeLaCouleur({ token, hote, dossier, emplacement, affichantes }: QuestionDeVerdict): VerdictDeCouleur {
  if (estUnTokenDuComposantHote(token, hote, dossier)) return 'reelle';
  const repeint = affichantes.length > 0 && affichantes.every(({ repeints }) => {
    const pose = repeints.get(emplacement);
    return pose !== undefined && !pose.has(token);
  });
  if (repeint) return 'apercu';
  return dossier === undefined ? 'reelle' : 'anomalie';
}

/** Le verdict d'une couleur d'une variante de pièce, tel que le moteur le rend. */
export interface CouleurDePieceJugee {
  /** `nodeId` de la variante du maître de la pièce. */
  readonly variant: string;
  /** Les identifiants des calques de cette variante qui portent la couleur, ou l'instance de dépendance à qui la feuille la rattache. */
  readonly noeuds: readonly string[];
  readonly champ: 'fills' | 'strokes';
  /** Nom nu du token, sans accolades. */
  readonly token: string;
  readonly verdict: VerdictDeCouleur;
  /** Une peinture libre du maître (un SOLID visible sans variable) : `token` est alors la signature de sa couleur, que le constat ne publie pas. */
  readonly enDur?: true;
  /**
   * Rang de la peinture dans `fills` ou `strokes` de son calque : le verdict est celui de cette peinture, jamais celui d'une autre du même
   * token. Absent d'une couleur que la pièce pose dans une dépendance, que le jugement réunit sous l'instance : C87 la retrouve alors par son token.
   */
  readonly indice?: number;
}

/** Vrai quand le chemin du token est dans le dossier des composants (`components.autre.color.fond`). */
export function estDansLeDossier(token: string, dossier: string): boolean {
  const segments = token.split('.');
  const dossiers = dossier.split(/[./]/);
  return segments.length > dossiers.length && dossiers.every((segment, rang) => segment.toLowerCase() === segments[rang].toLowerCase());
}

function origineDe(liaison: LiaisonLue, token: string, dossier: string): 'style' | 'autre-composant' | 'sans-token' {
  if (liaison.provenance === 'style') return 'style';
  return estDansLeDossier(token, dossier) ? 'autre-composant' : 'sans-token';
}

/**
 * Les constats C87 d'une pièce : un par variante, calque, champ et indice dont la couleur est jugée en anomalie. Le calque se retrouve
 * par son identifiant dans le maître relevé de la pièce, l'indice par la liaison dont le token est celui du verdict. Un calque ou une
 * liaison que le relevé n'a pas lus ne fabrique aucun constat. Sans dossier désigné, aucun constat : seul le remplacement compte (F17).
 *
 * Une peinture libre (`enDur`) n'a pas de liaison : le jugement donne son indice, et le constat d'origine `en-dur` se pose sur le calque
 * à condition que le relevé n'y lise aucune liaison au même champ et au même indice (le relevé et le jugement divergeraient). Une liaison
 * jugée à son indice (`indice`) ne vise que la liaison de ce rang : deux peintures du même token, dont une seule est un aperçu, ne se confondent pas.
 *
 * Un C87 lié à une variable est `gardable`, sauf quand la peinture vient d'un style : l'anomalie se publie comme une couleur réelle (FORMAT.md,
 * « Couleurs d'une pièce »), donc le designer peut dire qu'il la garde. Une peinture libre n'entre jamais dans le contrat : pas de geste.
 *
 * Une pièce interne analysée seule (D22) n'a pas de propriétaire de tokens : ses sous-pièces se jugeraient sur le nom de la pièce, qui
 * n'est pas celui du composant dont elles prennent les tokens. Sans contexte d'hôte établi (`contexteEtabli`), aucun constat ; avec lui,
 * `faits.hote` nomme l'hôte du contexte (P41, lot 2.2). La pièce analysée seule porte ses propres variantes dans `releve.variants`, pas dans
 * `releve.wrappers` : avec un contexte établi, elles se cherchent d'abord, avant celles de ses sous-pièces (P41, lot 3.2).
 */
export function constatsDesCouleursDesPieces(releve: ReleveDeComposant, couleurs: readonly CouleurDePieceJugee[], dossier: string | undefined, hote?: ContexteDHote): Constat[] {
  if (dossier === undefined || couleursDeLaPieceSansHote(releve, hote)) return [];
  const proprietaire = proprietaireDesTokens(releve, hote);
  const constats = new Map<string, Constat>();
  const pieces: ReadonlyArray<{ readonly nom: string; readonly variants: ReadonlyArray<{ readonly id: string; readonly nom: string; readonly layers?: readonly LayerLu[] }> }> = [
    ...(estUnePieceInterne(releve) && contexteEtabli(hote) ? [{ nom: releve.jeu.nom, variants: releve.variants }] : []),
    ...(releve.wrappers ?? []),
  ];
  for (const couleur of couleurs) {
    if (couleur.verdict !== 'anomalie') continue;
    const piece = pieces.find((candidate) => candidate.variants.some(({ id }) => id === couleur.variant));
    const variante = piece?.variants.find(({ id }) => id === couleur.variant);
    if (!piece || !variante) continue;
    const layers = new Map<string, LayerLu>((variante.layers ?? []).map((layer) => [layer.id, layer]));
    for (const noeud of couleur.noeuds) {
      const layer = layers.get(noeud);
      if (!layer) continue;
      if (couleur.enDur) {
        if (couleur.indice === undefined || layer.liaisons.some(({ champ, indice, surcharge }) => !surcharge && champ === couleur.champ && indice === couleur.indice)) continue;
        const identifiant = `C87:${variante.id}:${layer.id}:${couleur.champ}:${couleur.indice}`;
        if (!constats.has(identifiant)) {
          constats.set(identifiant, {
            id: identifiant, code: 'C87', type: 'corriger', famille: 'liaisons', variants: [], layers: [layer.id],
            faits: { piece: piece.nom, hote: proprietaire, variante: variante.nom, calque: layer.nom, champ: couleur.champ, indice: couleur.indice, origine: 'en-dur' },
          });
        }
        continue;
      }
      for (const liaison of layer.liaisons) {
        if (liaison.surcharge || liaison.champ !== couleur.champ || liaison.illisible || liaison.indice === undefined) continue;
        if (couleur.indice !== undefined && liaison.indice !== couleur.indice) continue;
        if (joinTokenPath(liaison.variable.collection, liaison.variable.nom) !== couleur.token) continue;
        const identifiant = `C87:${variante.id}:${layer.id}:${couleur.champ}:${liaison.indice}`;
        if (constats.has(identifiant)) continue;
        const origine = origineDe(liaison, couleur.token, dossier);
        constats.set(identifiant, {
          id: identifiant, code: 'C87', type: 'corriger', famille: 'liaisons', variants: [], layers: [layer.id],
          faits: {
            piece: piece.nom, hote: proprietaire, variante: variante.nom, calque: layer.nom, champ: couleur.champ, indice: liaison.indice,
            token: couleur.token, origine,
          },
          // Une anomalie liée à une variable se publie comme une couleur réelle : le designer peut la garder. Une peinture de style n'est pas prouvée.
          ...(origine === 'style' ? {} : { gardable: true as const }),
        });
      }
    }
  }
  return [...constats.values()];
}
