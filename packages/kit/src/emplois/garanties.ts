/** Les neuf garanties de contraste du thème, jugées par palette : membres, fonds et seuils. */
import { ETATS, variablePresente, type ModeDuTheme, type SensDuTheme, type VariableDePalette } from './dossiers.js';

export type FondDeGarantie =
  | { readonly variable: VariableDePalette }
  | { readonly fondDeLaPage: true }
  | { readonly fondDeLaCarte: true };

export interface Garantie {
  readonly numero: number;
  readonly premier: { readonly variable: VariableDePalette };
  readonly fonds: readonly FondDeGarantie[];
  readonly seuil: 'texte' | 'nonTexte';
}

const FOND_DE_LA_PAGE = { fondDeLaPage: true } as const;
const FOND_DE_LA_CARTE = { fondDeLaCarte: true } as const;
const FONDS_DU_TEXTE_DE_SURFACE: readonly FondDeGarantie[] = [
  { variable: 'surface/subtle' }, { variable: 'surface/default' }, { variable: 'surface/hover' }, FOND_DE_LA_PAGE, FOND_DE_LA_CARTE,
];
const FONDS_DU_CONTOUR_DE_SURFACE: readonly FondDeGarantie[] = [
  { variable: 'surface/subtle' }, { variable: 'surface/default' }, { variable: 'surface/hover' }, { variable: 'surface/pressed' }, FOND_DE_LA_PAGE, FOND_DE_LA_CARTE,
];

export const GARANTIES: readonly Garantie[] = [
  { numero: 1, premier: { variable: 'solid/foreground' }, fonds: [{ variable: 'solid/default' }, { variable: 'solid/hover' }, { variable: 'solid/pressed' }], seuil: 'texte' },
  { numero: 2, premier: { variable: 'solid/default' }, fonds: [FOND_DE_LA_PAGE, FOND_DE_LA_CARTE], seuil: 'nonTexte' },
  { numero: 3, premier: { variable: 'surface/foreground' }, fonds: FONDS_DU_TEXTE_DE_SURFACE, seuil: 'texte' },
  { numero: 4, premier: { variable: 'surface/border' }, fonds: FONDS_DU_CONTOUR_DE_SURFACE, seuil: 'nonTexte' },
  { numero: 5, premier: { variable: 'page/foreground' }, fonds: [FOND_DE_LA_PAGE, FOND_DE_LA_CARTE], seuil: 'texte' },
  { numero: 6, premier: { variable: 'page/border' }, fonds: [FOND_DE_LA_PAGE, FOND_DE_LA_CARTE], seuil: 'nonTexte' },
  { numero: 7, premier: { variable: 'ring' }, fonds: [FOND_DE_LA_PAGE, FOND_DE_LA_CARTE], seuil: 'nonTexte' },
  { numero: 8, premier: { variable: 'surface/foreground' }, fonds: [{ variable: 'surface/pressed' }], seuil: 'nonTexte' },
  { numero: 9, premier: { variable: 'page/foreground' }, fonds: [{ variable: 'surface/default' }, { variable: 'surface/hover' }], seuil: 'texte' },
];

/** Ce qu'un fond désigne : la page, la carte, `subtle` pour `surface/subtle`, ou l'état que son nom porte (`surface/hover` : `hover`). */
export type EtatDuFond = (typeof ETATS)[number] | 'subtle' | 'page' | 'carte';

/** L'état d'un fond de garantie. Un fond dont le nom ne porte aucun état (`ring`) est une erreur de table. */
export function etatDuFond(fond: FondDeGarantie): EtatDuFond {
  if ('fondDeLaPage' in fond) return 'page';
  if ('fondDeLaCarte' in fond) return 'carte';
  if (fond.variable === 'surface/subtle') return 'subtle';
  const etat = ETATS.find((candidat) => fond.variable.endsWith(`/${candidat}`));
  if (!etat) throw new Error(`Le fond ${fond.variable} n'a pas d'état.`);
  return etat;
}

/** Une garantie se juge quand la liste porte le cran de chacun de ses membres. */
export function garantieJugeable(garantie: Garantie, crans: readonly number[], mode: ModeDuTheme, sens: SensDuTheme): boolean {
  if (!variablePresente(garantie.premier.variable, crans, mode, sens)) return false;
  return garantie.fonds.every((fond) => 'fondDeLaPage' in fond || 'fondDeLaCarte' in fond || variablePresente(fond.variable, crans, mode, sens));
}

/**
 * Le seuil de la garantie qui contient la paire (variable du thème au premier plan, fond), `null` quand aucune ne la contient. Une
 * paire figure dans une seule garantie : la 8 est la seule à juger `surface/foreground` sur `surface/pressed`, au seuil non-texte
 * (décision du mainteneur, « L'appui jugé à 3:1 »). Elle ne juge que des noms de dossier : la palette et le mode d'une paire se jugent
 * dans `seuilDuTexteGaranti`.
 */
export function seuilDeLaGarantie(
  premier: string, fond: { readonly variable: string } | { readonly fondDeLaPage: true } | { readonly fondDeLaCarte: true },
): 'texte' | 'nonTexte' | null {
  const correspond = (membre: FondDeGarantie): boolean => ('variable' in fond
    ? 'variable' in membre && membre.variable === fond.variable
    : 'fondDeLaPage' in fond ? 'fondDeLaPage' in membre : 'fondDeLaCarte' in membre);
  return GARANTIES.find((garantie) => garantie.premier.variable === premier && garantie.fonds.some(correspond))?.seuil ?? null;
}

/** Un membre d'une paire : sa variable de dossier (`surface/pressed`), la palette qui la porte et le mode du thème où sa couleur se mesure. */
export interface MembreDeLaPaire {
  readonly variable: string;
  readonly palette: string;
  readonly mode: string;
}

/**
 * Le seuil qu'un texte ou une icône de couleur `premier` doit tenir sur `fond`, ou `null`. Seule une variable qui porte du texte
 * (celle d'une garantie au seuil du texte) donne un seuil : `solid/default` sur la page garantit 3:1 à un aplat, jamais à un texte.
 * Une garantie se juge dans une palette et dans un mode : un fond du thème d'une autre palette ou d'un autre mode que `premier`
 * n'est dans aucune garantie. La page et la carte ne portent ni palette ni mode. C49, C59 (`gardeLeDessin`) et `ucm check` lisent ce seuil ici.
 */
export function seuilDuTexteGaranti(
  premier: MembreDeLaPaire, fond: MembreDeLaPaire | { readonly fondDeLaPage: true } | { readonly fondDeLaCarte: true },
): 'texte' | 'nonTexte' | null {
  if (!GARANTIES.some((garantie) => garantie.seuil === 'texte' && garantie.premier.variable === premier.variable)) return null;
  if ('palette' in fond && (fond.palette !== premier.palette || fond.mode !== premier.mode)) return null;
  return seuilDeLaGarantie(premier.variable, fond);
}
