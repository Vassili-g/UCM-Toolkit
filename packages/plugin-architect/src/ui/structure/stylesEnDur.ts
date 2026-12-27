/**
 * La carte de C95 : un style local dont des champs sont en dur, avec les variables de même valeur (P47, 3.10). Le kit rend le constat
 * (`controlerLesStyles`), ce fichier en fait la `CarteDeConstat` que le socle dessine : le nom du style, le titre, la conséquence pour
 * UCM Exporter, un encart par champ (une ligne par variable de même valeur, sans case ni bouton, les trois premières visibles et le reste
 * en repli), puis le geste dans Figma. La carte « à corriger » ne porte aucune action : la liaison se fait dans Figma, aucune correction n'est
 * proposée. Un C95 « à vérifier » (structure libre, un champ sans variable de même valeur, P58 4.5) offre de garder ses valeurs : le sandbox le
 * range dans la liste d'Ignorer avec la marque « gardé », et la carte gardée passe sous « Gardés tels quels ».
 *
 * Les styles d'ombre en dur sur les mêmes champs partagent une carte (P58 8.8) : son geste vaut pour chacun. Sans aucune variable de même
 * valeur, la carte à garder liste seulement les valeurs, une ligne par style et par champ (P58, étape 11).
 *
 * Une carte qui propose une variable porte en tête la bascule du tableau (P60, `tokens/lienVersLeTableau.ts`) : ce n'est pas un geste sur
 * le fichier, elle reste active quand `figer` grise Garder tel quel, et la carte montrée se marque sans se redessiner.
 */
import { mentionDeVariable, morceauTexte, type ActionDeCarte, type CarteDeConstat, type ChampDeCarte, type Morceau, type LigneDObjet, type Mention, type ReponseDeChoix } from '@ucm-kit/core/referentiel';
import { enListe, type CandidatDeStyle, type ChampDeStyleEnDur, type ValeurDeStyle } from '@ucm-kit/core/controles';
import { creerCarteDeConstat, marquerLaCarteMontree } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { Constat } from '../../messages/commun';
import { TEXTES } from '../textes';
import { TEXTES_ALIAS } from '../textes/alias';
import { TEXTES_STYLES as T } from '../textes/stylesEnDur';
import { designationDuStyle } from '../tokens/designationDesCorrections';
import { ACTION_VOIR, relierUneCarte, type AccesAuTableau } from '../tokens/lienVersLeTableau';
import { creerHoteDeCartes } from '../virtualisation';
import { ACTIONS_DE_STRUCTURE } from './carte';
import type { ConstatAFaire } from './lecture';

/** Les valeurs montrées avant « Voir les N autres ». */
const VALEURS_MONTREES = 4;
/** Le nombre de variables montrées avant le repli. */
export const VARIABLES_MONTREES = 3;

export type CategorieDeStyle = 'textes' | 'ombres';

/** Vrai pour un constat C95 : il porte ses champs en dur. */
export const estUnConstatDeStyle = (constat: Constat): boolean => constat.code === 'C95' && Array.isArray(constat.champsDeStyle);

export const categorieDuStyle = (constat: Constat): CategorieDeStyle => (constat.faits.sorte === 'ombre' ? 'ombres' : 'textes');

/** Vrai quand la publication des valeurs en dur est refusée : le fichier suit l'architecture UCM. */
const refuse = (constat: Constat): boolean => constat.faits.architecture !== 'libre';

/** Vrai pour un C95 « à vérifier » : le kit le rend ainsi seulement en structure libre, quand un champ n'a aucune variable de même valeur. Il offre Garder tel quel. */
export const estAGarderTelQuel = (constat: Constat): boolean => estUnConstatDeStyle(constat) && constat.type === 'verifier' && constat.correction === undefined && constat.question === undefined;

/** Le style est le sujet de sa carte : un nom de dossiers (`Bureau / Titre / Grand`), avec le signe de sa sorte. Partagé avec la carte de C96. */
export function mentionDeStyle(nomDuStyle: string, sorte: 'texte' | 'ombre'): Mention {
  const nom = nomDuStyle.split('/').map((partie) => partie.trim()).join(' / ');
  return { sorte: 'composant', role: 'sujet', segments: [{ genre: 'nom', texte: nom, role: 'sujet', signe: sorte === 'ombre' ? 'usage-effet' : 'text-style' }] };
}

const mentionDuStyle = (constat: Constat): Mention => mentionDeStyle(String(constat.faits.style ?? ''), constat.faits.sorte === 'ombre' ? 'ombre' : 'texte');

/** Une valeur en pixels, en pourcentage (avec sa mesure en pixels), une couleur ou un texte. */
export function texteDeLaValeur(valeur: ValeurDeStyle, mesure?: number): string {
  if ('couleur' in valeur) return valeur.couleur;
  if ('texte' in valeur) return valeur.texte;
  return valeur.unite === '%' ? T.pourcentage(valeur.nombre, mesure) : T.pixels(valeur.nombre);
}

function ligneDeLaCandidate(champ: string, candidat: CandidatDeStyle, rang: number): ReponseDeChoix {
  return {
    id: `${champ}:${rang}:${candidat.cle}`,
    texte: [{ mention: mentionDeVariable(candidat.collection, candidat.nom) }],
    meta: T.valeurEtModes(texteDeLaValeur(candidat.valeur), candidat.modes.map(({ nom }) => nom)),
  };
}

const cleDuChamp = ({ cle, effet }: ChampDeStyleEnDur): string => (effet === undefined ? cle : `${cle}:${effet}`);

/** La ligne d'un champ pour les styles d'une carte : la valeur seule quand ils l'ont tous, sinon chaque valeur avec ses styles. */
function champDeCarte(champs: readonly { readonly style: string; readonly champ: ChampDeStyleEnDur }[], rang: number): ChampDeCarte {
  const [{ champ }] = champs;
  const id = `${rang}:${cleDuChamp(champ)}`;
  const stylesParValeur = new Map<string, string[]>();
  const candidats = new Map<string, CandidatDeStyle>();
  for (const { style, champ: lu } of champs) {
    const valeur = texteDeLaValeur(lu.valeur, lu.mesure);
    stylesParValeur.set(valeur, [...(stylesParValeur.get(valeur) ?? []), style]);
    for (const candidat of lu.candidats) candidats.set(JSON.stringify([candidat.cle, candidat.valeur]), candidat);
  }
  const nom = T.nomDuChamp(champ.cle, champ.effet);
  const lignes = [...candidats.values()].map((candidat, i) => ligneDeLaCandidate(id, candidat, i));
  const suivantes = lignes.slice(VARIABLES_MONTREES);
  return {
    id,
    ligne: [morceauTexte(stylesParValeur.size === 1 ? T.champEnDur(nom, [...stylesParValeur.keys()][0]) : T.champEnDurDesStyles(nom, [...stylesParValeur]))],
    titre: T.titreDesVariables,
    candidates: lignes.slice(0, VARIABLES_MONTREES),
    ...(suivantes.length > 0 ? { suite: { titre: T.voirLesSuivantes(suivantes.length), candidates: suivantes } } : {}),
    ...(lignes.length === 0 ? { vide: T.aucuneVariable } : {}),
  };
}

/** Les styles d'ombre en dur sur les mêmes champs, de même gravité, partagent une carte ; un style de texte garde la sienne. */
export function grouperLesStylesEnDur(constats: readonly Constat[]): Constat[][] {
  const groupes = new Map<string, Constat[]>();
  for (const constat of constats.filter(estUnConstatDeStyle)) {
    const cle = categorieDuStyle(constat) === 'ombres' ? JSON.stringify([constat.type, (constat.champsDeStyle ?? []).map(cleDuChamp).sort()]) : constat.id;
    groupes.set(cle, [...(groupes.get(cle) ?? []), constat]);
  }
  return [...groupes.values()];
}

const titreDesStyles = (constats: readonly Constat[]): string =>
  T.titre((constats[0].champsDeStyle ?? []).map(({ cle }) => cle), constats.length, categorieDuStyle(constats[0]) === 'ombres' ? 'ombre' : 'texte');

/** La valeur d'un champ que le designer peut garder : la ligne nomme le style quand la carte en réunit plusieurs, et le champ quand elle en a plusieurs. */
function ligneDUneValeur(constat: Constat, champ: ChampDeStyleEnDur, plusieursStyles: boolean, plusieursChamps: boolean): LigneDObjet {
  const style = String(constat.faits.style ?? '');
  const nom = T.nomDuChamp(champ.cle, champ.effet);
  const valeur = texteDeLaValeur(champ.valeur, champ.mesure);
  return {
    id: `${constat.id}:${cleDuChamp(champ)}`, nom: [morceauTexte(plusieursStyles ? style : nom)], nomAccessible: `${style}, ${nom}`, ...(plusieursStyles && plusieursChamps ? { detail: nom } : {}),
    avant: 'couleur' in champ.valeur ? { couleur: valeur } : { texte: valeur },
  };
}

export function carteDesStylesEnDur(constats: readonly Constat[], options: { readonly inactif?: boolean; readonly voir?: ActionDeCarte | null } = {}): CarteDeConstat {
  const [premier] = constats;
  const champs = premier.champsDeStyle ?? [];
  const noms = constats.map((constat) => String(constat.faits.style ?? ''));
  const garder = estAGarderTelQuel(premier);
  const valeurs = champs.length * constats.length;
  const trouvees = constats.flatMap(({ champsDeStyle }) => champsDeStyle ?? []).filter(({ candidats }) => candidats.length > 0).length;
  const geste: Morceau[] = [morceauTexte(garder ? T.creerOuGarder(valeurs) : `${T.geste} ${T.aideDuMode}`)];
  const actions: ActionDeCarte[] = [
    ...(garder ? [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: T.garder(valeurs), principale: true, inactive: options.inactif === true, nomAccessible: TEXTES.garderPour(T.garder(valeurs), enListe(noms)) }] : []),
    ...(options.voir ? [options.voir] : []),
  ];
  const commun = { id: premier.id, tete: { gravite: premier.type }, titre: [morceauTexte(titreDesStyles(constats))] };
  if (garder && trouvees === 0) {
    const lignes = constats.flatMap((constat) => (constat.champsDeStyle ?? []).map((champ) => ligneDUneValeur(constat, champ, constats.length > 1, champs.length > 1)));
    return {
      ...commun, ou: constats.length === 1 ? [mentionDuStyle(premier)] : [],
      quoi: [morceauTexte(`${T.variables(valeurs, 0, champs.every(({ valeur }) => 'couleur' in valeur))} ${T.publicationPossible(constats.length)}`)],
      objets: { forme: 'objets', visibles: VALEURS_MONTREES, ...(lignes.length > VALEURS_MONTREES ? { suite: TEXTES_ALIAS.voirLesAutres(lignes.length - VALEURS_MONTREES) } : {}), lignes },
      ...(actions.length > 0 ? { actions } : {}),
    };
  }
  return {
    ...commun,
    ou: constats.map(mentionDuStyle),
    quoi: [morceauTexte(T.variables(valeurs, trouvees))],
    consequence: [morceauTexte(refuse(premier) ? T.publicationRefusee(constats.length) : T.publicationPossible(constats.length))],
    encart: {
      forme: 'champs',
      champs: champs.map((champ, rang) => champDeCarte(constats.map((constat) => ({
        style: String(constat.faits.style ?? ''), champ: (constat.champsDeStyle ?? []).find((autre) => cleDuChamp(autre) === cleDuChamp(champ))!,
      })), rang)),
    },
    geste,
    ...(actions.length > 0 ? { actions } : {}),
  };
}

export const carteDeStyle = (constat: Constat, options: { readonly inactif?: boolean } = {}): CarteDeConstat => carteDesStylesEnDur([constat], options);

/** La carte gardée d'un C95 : son style en Où, ses champs sans variable en Quoi. Le sandbox envoie le constat sans proposition ; `lireLesConstats` ne lit pas C95. */
export function lireLesStylesGardes(constats: readonly Constat[]): readonly ConstatAFaire[] {
  return constats.filter(estUnConstatDeStyle).map((constat): ConstatAFaire => ({
    id: constat.id,
    type: constat.type,
    groupe: 'textes',
    phrase: [titreDesStyles([constat])],
    lieu: [{ style: String(constat.faits.style ?? ''), ...(constat.faits.sorte === 'ombre' ? { sorte: 'ombre' as const } : {}) }],
    statut: null,
    faits: [],
    variable: null,
    role: null,
    choix: [],
    variables: [],
  }));
}

/** Les gestes d'une carte de style : Garder tel quel envoie au sandbox l'identifiant de chaque C95 de la carte. */
export interface GestesDeStyle {
  readonly garder?: (constat: string) => void;
}

/**
 * Range les cartes des styles dans le conteneur de leur catégorie (Textes, Ombres). Une carte se redessine à chaque lecture ; `figer(true)` grise
 * Garder tel quel quand la lecture affichée est périmée, comme les cartes à faire.
 */
export function monterLesStylesEnDur(
  hotes: Readonly<Record<CategorieDeStyle, HTMLElement>>,
  questionsSeules: () => boolean = () => false,
  gestes: GestesDeStyle = {},
  /** `null` : aucune carte n'a de bouton vers le tableau. */
  tableau: AccesAuTableau | null = null,
): { poser(constats: readonly Constat[]): void; figer(perimee: boolean): void } {
  const lignes = { textes: creerHoteDeCartes(hotes.textes, questionsSeules), ombres: creerHoteDeCartes(hotes.ombres, questionsSeules) };
  let figees = false;
  interface CarteSuivie {
    element: HTMLElement;
    readonly cle: string;
    readonly groupe: readonly Constat[];
    readonly montrer: ReturnType<typeof relierUneCarte>;
  }
  let posees: CarteSuivie[] = [];
  tableau?.lien.surChangement(() => {
    const ouverte = tableau.lien.ouverte();
    for (const suivie of posees) marquerLaCarteMontree(suivie.element, suivie.cle === ouverte);
  });
  function dessiner({ cle, groupe, montrer }: Omit<CarteSuivie, 'element'>): HTMLElement {
    const element = creerCarteDeConstat(carteDesStylesEnDur(groupe, { inactif: figees, voir: montrer.voir }), {
      action(id) {
        if (id === ACTION_VOIR) montrer.basculer();
        else if (id === ACTIONS_DE_STRUCTURE.garderUnEcart && !figees) for (const constat of groupe) gestes.garder?.(constat.id);
      },
    }, TEXTES.carteDeConstat);
    element.dataset.constat = groupe[0].id;
    // `montrer.voir` date de la création de la carte : la marque dit la vue d'aujourd'hui.
    if (tableau) marquerLaCarteMontree(element, cle === tableau.lien.ouverte());
    return element;
  }
  return {
    poser(constats) {
      posees = [];
      for (const categorie of ['textes', 'ombres'] as const) {
        const duGroupe = grouperLesStylesEnDur(constats.filter((constat) => categorieDuStyle(constat) === categorie));
        lignes[categorie].poser(duGroupe.map((groupe) => ({
          cle: groupe[0].id,
          creer: () => {
            const cle = `style:${groupe[0].id}`;
            const carte = { cle, groupe, montrer: relierUneCarte(tableau, cle, (index) => designationDuStyle(groupe, index)) };
            const suivie = { ...carte, element: dessiner(carte) };
            posees.push(suivie);
            return suivie.element;
          },
        })), true);
      }
    },
    figer(perimee) {
      if (perimee === figees) return;
      figees = perimee;
      for (const suivie of posees) {
        if (!estAGarderTelQuel(suivie.groupe[0])) continue;
        const bascule = suivie.element.querySelector('.carte-constat-bascule');
        const avaitLeFocus = bascule !== null && bascule === document.activeElement;
        const element = dessiner(suivie);
        suivie.element.replaceWith(element);
        suivie.element = element;
        if (avaitLeFocus) element.querySelector<HTMLButtonElement>('.carte-constat-bascule')?.focus({ preventScroll: true });
      }
    },
  };
}
