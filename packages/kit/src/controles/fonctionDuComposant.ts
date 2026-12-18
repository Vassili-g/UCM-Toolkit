/**
 * La fonction du composant que le designer déclare en structure libre (P46, 5.15) : clic, propriété des états, valeur du focus, valeur
 * désactivée et calque de l'anneau. Le kit lit, range et propose ces réponses ; Architect les écrit dans le document. Aucune réponse
 * ne se déduit d'un nom : un champ absent est « À choisir », `null` est « Aucune ». Les icônes et pièces placées répondent chacune « Couleur
 * de {composant} » ou « Sa couleur » (`couleursDesPieces`, 5.15-F2), par la clé de leur ligne (`cleDeLaPiecePlacee`).
 */
import { estUneIconeCertaine } from '../referentiel/layers.js';
import type { CouleurDeLaPiece, FonctionDuComposant } from './catalogue.js';
import type { LayerLu, ReleveDeComposant, VariantLu } from './releve.js';

export const CHAMPS_DE_LA_FONCTION = ['interactif', 'proprieteDesEtats', 'valeurDuFocus', 'valeurDesactivee', 'anneauDuFocus'] as const;
export type ChampDeFonction = typeof CHAMPS_DE_LA_FONCTION[number];

/** Une réponse de liste : un nom non vide, `null` pour « Aucune », `undefined` pour « À choisir » ou une valeur illisible. */
const reponseDeListe = (brut: unknown): string | null | undefined => (brut === null ? null : typeof brut === 'string' && brut !== '' ? brut : undefined);

/** Les réponses de couleur valides d'un contenu rangé : une clé non vide, `composant` ou `sienne`. */
function lireLesCouleursDesPieces(brut: unknown): Record<string, CouleurDeLaPiece> | undefined {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return undefined;
  const lues = Object.entries(brut as Record<string, unknown>).filter(([cle, reponse]) => cle !== '' && (reponse === 'composant' || reponse === 'sienne')) as [string, CouleurDeLaPiece][];
  return lues.length > 0 ? Object.fromEntries(lues) : undefined;
}

/**
 * La déclaration lue dans un contenu rangé ; `undefined` quand rien n'est lisible. Un champ illisible est ignoré, et un champ dont le parent
 * n'a pas de nom est perdu : les valeurs du focus et de la désactivation suivent la propriété des états, l'anneau suit la valeur du focus.
 */
export function lireLaFonction(brut: unknown): FonctionDuComposant | undefined {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return undefined;
  const { interactif, proprieteDesEtats, valeurDuFocus, valeurDesactivee, anneauDuFocus, couleursDesPieces } = brut as Record<string, unknown>;
  const couleurs = lireLesCouleursDesPieces(couleursDesPieces);
  const propriete = reponseDeListe(proprieteDesEtats);
  const focus = typeof propriete === 'string' ? reponseDeListe(valeurDuFocus) : undefined;
  const desactivee = typeof propriete === 'string' ? reponseDeListe(valeurDesactivee) : undefined;
  const anneau = typeof focus === 'string' ? reponseDeListe(anneauDuFocus) : undefined;
  const fonction: FonctionDuComposant = {
    ...(typeof interactif === 'boolean' ? { interactif } : {}),
    ...(propriete !== undefined ? { proprieteDesEtats: propriete } : {}),
    ...(focus !== undefined ? { valeurDuFocus: focus } : {}),
    ...(desactivee !== undefined ? { valeurDesactivee: desactivee } : {}),
    ...(anneau !== undefined ? { anneauDuFocus: anneau } : {}),
    ...(couleurs ? { couleursDesPieces: couleurs } : {}),
  };
  return Object.keys(fonction).length > 0 ? fonction : undefined;
}

/**
 * La déclaration après une réponse ; `reponse` absent remet le champ à « À choisir ». Changer la propriété des états efface le focus,
 * la valeur désactivée et l'anneau, changer la valeur du focus efface l'anneau : leurs listes dépendent de ce choix.
 */
export function fonctionAvecLaReponse(fonction: FonctionDuComposant | undefined, champ: ChampDeFonction, reponse?: boolean | string | null): FonctionDuComposant | undefined {
  const apres: Record<string, unknown> = { ...fonction };
  if (reponse === undefined) delete apres[champ]; else apres[champ] = reponse;
  if (champ === 'proprieteDesEtats' && reponse !== fonction?.proprieteDesEtats) { delete apres.valeurDuFocus; delete apres.valeurDesactivee; delete apres.anneauDuFocus; }
  if (champ === 'valeurDuFocus' && reponse !== fonction?.valeurDuFocus) delete apres.anneauDuFocus;
  return lireLaFonction(apres);
}

/** La déclaration après la réponse d'une ligne d'icône ou de pièce ; `reponse` absent remet la ligne à « À choisir ». Les autres champs restent. */
export function fonctionAvecLaCouleur(fonction: FonctionDuComposant | undefined, cle: string, reponse?: CouleurDeLaPiece): FonctionDuComposant | undefined {
  const couleurs: Record<string, CouleurDeLaPiece> = { ...fonction?.couleursDesPieces };
  if (reponse === undefined) delete couleurs[cle]; else couleurs[cle] = reponse;
  const apres: Record<string, unknown> = { ...fonction };
  if (Object.keys(couleurs).length > 0) apres.couleursDesPieces = couleurs; else delete apres.couleursDesPieces;
  return lireLaFonction(apres);
}

/**
 * La ligne qui répond pour un layer d'instance de l'hôte : le nom du layer pour une icône certaine (une icône échangée par une propriété
 * d'instance garde son nom), le nom du composant placé pour une pièce. `undefined` sans composant placé. Aucune réponse ne se déduit d'un nom.
 */
export function cleDeLaPiecePlacee(layer: Pick<LayerLu, 'nom' | 'type' | 'instanceDe'> & Partial<Pick<LayerLu, 'sorte'>>): string | undefined {
  if (layer.instanceDe === undefined) return undefined;
  return estUneIconeCertaine(layer as LayerLu) ? layer.nom : layer.instanceDe.nom;
}

/** Une ligne de la partie « Icônes et composants placés dans {composant} » : sa clé, ce qu'elle désigne, les composants placés et les variantes qui la contiennent. */
export interface PiecePlacee {
  readonly cle: string;
  readonly sorte: 'icone' | 'piece';
  readonly composants: readonly string[];
  readonly variantes: number;
  /** Vrai quand un des composants placés vient d'une library. */
  readonly distante: boolean;
}

/** Une ligne par icône (nom du layer) et par pièce (composant placé) que les variants de l'hôte posent, dans l'ordre où le relevé les rencontre. */
export function piecesPlacees(releve: Pick<ReleveDeComposant, 'variants'>): PiecePlacee[] {
  const lignes = new Map<string, { sorte: 'icone' | 'piece'; composants: Set<string>; variantes: Set<string>; distante: boolean }>();
  for (const variant of releve.variants) {
    for (const layer of variant.layers) {
      const cle = cleDeLaPiecePlacee(layer);
      if (cle === undefined || layer.instanceDe === undefined) continue;
      const ligne = lignes.get(cle) ?? { sorte: estUneIconeCertaine(layer) ? 'icone' as const : 'piece' as const, composants: new Set<string>(), variantes: new Set<string>(), distante: false };
      ligne.composants.add(layer.instanceDe.nom);
      ligne.variantes.add(variant.id);
      ligne.distante = ligne.distante || layer.instanceDe.distante === true;
      lignes.set(cle, ligne);
    }
  }
  return [...lignes].map(([cle, { sorte, composants, variantes, distante }]) => ({ cle, sorte, composants: [...composants], variantes: variantes.size, distante }));
}

/** Le variant porte la valeur choisie sur la propriété choisie. Sans l'une ou l'autre, aucun variant. */
function porteLaValeur(variant: Pick<VariantLu, 'valeurs'>, propriete: string | null | undefined, valeur: string | null | undefined): boolean {
  return typeof propriete === 'string' && typeof valeur === 'string' && variant.valeurs[propriete] === valeur;
}

/** Le variant du focus que le designer a désigné ; jamais un variant sans propriété ni valeur du focus choisies. */
export const estUnVariantDuFocusDeclare = (variant: Pick<VariantLu, 'valeurs'>, fonction: FonctionDuComposant | undefined): boolean =>
  porteLaValeur(variant, fonction?.proprieteDesEtats, fonction?.valeurDuFocus);

/** Comment le variant est désigné désactivé, écrit `Propriété=Valeur` comme dans son nom, ou `null` quand il ne l'est pas. */
export function ecritureDeLaDesactivationDeclaree(variant: Pick<VariantLu, 'valeurs'>, fonction: FonctionDuComposant | undefined): string | null {
  return porteLaValeur(variant, fonction?.proprieteDesEtats, fonction?.valeurDesactivee) ? `${fonction!.proprieteDesEtats}=${fonction!.valeurDesactivee}` : null;
}

/**
 * Ce que l'onglet Composants propose : les propriétés de variante du composant avec leurs valeurs, puis, une fois la valeur du focus
 * choisie, les calques de ses variantes (hors textes), ceux qu'aucune autre variante ne porte d'abord. Sans valeur du focus, aucun calque.
 * `placees` liste les icônes et pièces placées, que le designer fait répondre « Couleur de {composant} » ou « Sa couleur ».
 */
export function fonctionAConfigurer(releve: Pick<ReleveDeComposant, 'proprietes' | 'variants'>, fonction: FonctionDuComposant | undefined) {
  const proprietes = releve.proprietes.filter((propriete) => propriete.type === 'VARIANT').map((propriete) => ({ nom: propriete.nom, valeurs: [...(propriete.valeurs ?? [])] }));
  const duFocus = releve.variants.filter((variant) => estUnVariantDuFocusDeclare(variant, fonction));
  const ailleurs = new Set(releve.variants.filter((variant) => !duFocus.includes(variant)).flatMap((variant) => variant.layers.map(({ nom }) => nom)));
  const noms = [...new Set(duFocus.flatMap((variant) => variant.layers.filter((layer) => layer.type !== 'TEXT').map(({ nom }) => nom)))];
  const calques = [...noms.filter((nom) => !ailleurs.has(nom)), ...noms.filter((nom) => ailleurs.has(nom))];
  return { proprietes, calques, placees: piecesPlacees(releve) };
}
