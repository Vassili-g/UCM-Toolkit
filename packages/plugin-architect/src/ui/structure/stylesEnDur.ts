/**
 * La carte de C95 : un style local dont des champs sont en dur, avec les variables de même valeur (P47, 3.10). Le kit rend le constat
 * (`controlerLesStyles`), ce fichier en fait la `CarteDeConstat` que le socle dessine : le nom du style, la phrase, la conséquence pour
 * UCM Exporter, un encart par champ (une ligne par variable de même valeur, sans case ni bouton, les trois premières visibles et le reste
 * en repli), puis le geste dans Figma. La carte « à corriger » ne porte aucune action : la liaison se fait dans Figma, aucune correction n'est
 * proposée. Un C95 « à vérifier » (structure libre, un champ sans variable de même valeur, P58 4.5) dit que la valeur peut rester en dur et offre
 * « Garder tel quel », qui le range dans la liste d'Ignorer avec la marque « gardé » (le sandbox) ; la carte gardée passe sous « Gardés tels quels ».
 */
import { mentionDeVariable, morceauTexte, type CarteDeConstat, type ChampDeCarte, type Morceau, type Mention, type ReponseDeChoix } from '@ucm-kit/core/referentiel';
import type { CandidatDeStyle, ChampDeStyleEnDur, ValeurDeStyle } from '@ucm-kit/core/controles';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { Constat } from '../../messages/commun';
import { TEXTES } from '../textes';
import { ACTION_DU_C30_LIBRE, TEXTES_STYLES as T } from '../textes/stylesEnDur';
import { creerHoteDeCartes } from '../virtualisation';
import { ACTIONS_DE_STRUCTURE } from './carte';
import type { ConstatAFaire } from './lecture';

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

function champDeCarte(champ: ChampDeStyleEnDur, rang: number): ChampDeCarte {
  const id = `${rang}:${champ.cle}${champ.effet === undefined ? '' : `:${champ.effet}`}`;
  const lignes = champ.candidats.map((candidat, i) => ligneDeLaCandidate(id, candidat, i));
  const suivantes = lignes.slice(VARIABLES_MONTREES);
  return {
    id,
    ligne: [morceauTexte(T.champEnDur(T.nomDuChamp(champ.cle, champ.effet), texteDeLaValeur(champ.valeur, champ.mesure)))],
    titre: T.titreDesVariables,
    candidates: lignes.slice(0, VARIABLES_MONTREES),
    ...(suivantes.length > 0 ? { suite: { titre: T.voirLesSuivantes(suivantes.length), candidates: suivantes } } : {}),
    ...(lignes.length === 0 ? { vide: T.aucuneVariable } : {}),
  };
}

export function carteDeStyle(constat: Constat, options: { readonly inactif?: boolean } = {}): CarteDeConstat {
  const champs = constat.champsDeStyle ?? [];
  const garder = estAGarderTelQuel(constat);
  // Une valeur en dur sans variable de même valeur peut rester ainsi : le texte est celui du C30 en structure libre.
  const geste: Morceau[] = [morceauTexte(garder ? ACTION_DU_C30_LIBRE : `${T.geste} ${T.aideDuMode}`)];
  const A = TEXTES.aliasAttendu;
  return {
    id: constat.id,
    tete: { gravite: constat.type },
    ou: [mentionDuStyle(constat)],
    quoi: [morceauTexte(T.quoi(champs.length))],
    consequence: [morceauTexte(refuse(constat) ? T.publicationRefusee : T.publicationPossible)],
    encart: { forme: 'champs', champs: champs.map(champDeCarte) },
    geste,
    ...(garder ? { actions: [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: A.garderTelQuel, principale: true, inactive: options.inactif === true, nomAccessible: A.garderTelQuelPour(String(constat.faits.style ?? '')) }] } : {}),
  };
}

/** La carte gardée d'un C95 : son style en Où, son nombre de champs en dur en Quoi. Le sandbox envoie le constat sans proposition ; `lireLesConstats` ne lit pas C95. */
export function lireLesStylesGardes(constats: readonly Constat[]): readonly ConstatAFaire[] {
  return constats.filter(estUnConstatDeStyle).map((constat): ConstatAFaire => ({
    id: constat.id,
    type: constat.type,
    groupe: 'textes',
    phrase: [T.quoi((constat.champsDeStyle ?? []).length)],
    lieu: [{ style: String(constat.faits.style ?? ''), ...(constat.faits.sorte === 'ombre' ? { sorte: 'ombre' as const } : {}) }],
    statut: null,
    faits: [],
    variable: null,
    role: null,
    choix: [],
    variables: [],
  }));
}

/** Les gestes d'une carte de style : Garder tel quel envoie l'identifiant du C95 au sandbox. */
export interface GestesDeStyle {
  readonly garder?: (constat: string) => void;
}

/**
 * Range les cartes des styles dans le conteneur de leur catégorie (Textes, Ombres). Une carte se redessine à chaque lecture ; `figer(true)` grise
 * Garder tel quel quand la lecture affichée est périmée, comme les cartes à faire.
 */
export function monterLesStylesEnDur(hotes: Readonly<Record<CategorieDeStyle, HTMLElement>>, questionsSeules: () => boolean = () => false, gestes: GestesDeStyle = {}): { poser(constats: readonly Constat[]): void; figer(perimee: boolean): void } {
  const lignes = { textes: creerHoteDeCartes(hotes.textes, questionsSeules), ombres: creerHoteDeCartes(hotes.ombres, questionsSeules) };
  let figees = false;
  let posees: { element: HTMLElement; constat: Constat }[] = [];
  function dessiner(constat: Constat): HTMLElement {
    const element = creerCarteDeConstat(carteDeStyle(constat, { inactif: figees }), {
      action: (id) => { if (id === ACTIONS_DE_STRUCTURE.garderUnEcart && !figees) gestes.garder?.(constat.id); },
    }, TEXTES.carteDeConstat);
    element.dataset.constat = constat.id;
    return element;
  }
  return {
    poser(constats) {
      posees = [];
      for (const categorie of ['textes', 'ombres'] as const) {
        const duGroupe = constats.filter((constat) => estUnConstatDeStyle(constat) && categorieDuStyle(constat) === categorie);
        lignes[categorie].poser(duGroupe.map((constat) => ({
          cle: constat.id,
          creer: () => {
            const suivie = { element: dessiner(constat), constat };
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
        if (!estAGarderTelQuel(suivie.constat)) continue;
        const element = dessiner(suivie.constat);
        suivie.element.replaceWith(element);
        suivie.element = element;
      }
    },
  };
}
