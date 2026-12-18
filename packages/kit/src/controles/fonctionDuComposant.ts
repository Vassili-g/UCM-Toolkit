/**
 * La fonction du composant que le designer déclare en structure libre (P46, 5.15) : clic, propriété des états, valeur du focus, valeur
 * désactivée et calque de l'anneau. Le kit lit, range et propose ces réponses ; Architect les écrit dans le document. Aucune réponse
 * ne se déduit d'un nom : un champ absent est « À choisir », `null` est « Aucune ».
 */
import type { FonctionDuComposant } from './catalogue.js';
import type { ReleveDeComposant, VariantLu } from './releve.js';

export const CHAMPS_DE_LA_FONCTION = ['interactif', 'proprieteDesEtats', 'valeurDuFocus', 'valeurDesactivee', 'anneauDuFocus'] as const;
export type ChampDeFonction = typeof CHAMPS_DE_LA_FONCTION[number];

/** Une réponse de liste : un nom non vide, `null` pour « Aucune », `undefined` pour « À choisir » ou une valeur illisible. */
const reponseDeListe = (brut: unknown): string | null | undefined => (brut === null ? null : typeof brut === 'string' && brut !== '' ? brut : undefined);

/**
 * La déclaration lue dans un contenu rangé ; `undefined` quand rien n'est lisible. Un champ illisible est ignoré, et un champ dont le parent
 * n'a pas de nom est perdu : les valeurs du focus et de la désactivation suivent la propriété des états, l'anneau suit la valeur du focus.
 */
export function lireLaFonction(brut: unknown): FonctionDuComposant | undefined {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return undefined;
  const { interactif, proprieteDesEtats, valeurDuFocus, valeurDesactivee, anneauDuFocus } = brut as Record<string, unknown>;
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
 */
export function fonctionAConfigurer(releve: Pick<ReleveDeComposant, 'proprietes' | 'variants'>, fonction: FonctionDuComposant | undefined) {
  const proprietes = releve.proprietes.filter((propriete) => propriete.type === 'VARIANT').map((propriete) => ({ nom: propriete.nom, valeurs: [...(propriete.valeurs ?? [])] }));
  const duFocus = releve.variants.filter((variant) => estUnVariantDuFocusDeclare(variant, fonction));
  const ailleurs = new Set(releve.variants.filter((variant) => !duFocus.includes(variant)).flatMap((variant) => variant.layers.map(({ nom }) => nom)));
  const noms = [...new Set(duFocus.flatMap((variant) => variant.layers.filter((layer) => layer.type !== 'TEXT').map(({ nom }) => nom)))];
  const calques = [...noms.filter((nom) => !ailleurs.has(nom)), ...noms.filter((nom) => ailleurs.has(nom))];
  return { proprietes, calques };
}
