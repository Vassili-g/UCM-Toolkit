/**
 * La carte de C95 : un style local dont des champs sont en dur, avec les variables de même valeur (P47, 3.10). Le kit rend le constat
 * (`controlerLesStyles`), ce fichier en fait la `CarteDeConstat` que le socle dessine : le nom du style, la phrase, la conséquence pour
 * UCM Exporter, un encart par champ (une ligne par variable de même valeur, sans case ni bouton, les trois premières visibles et le reste
 * en repli), puis le geste dans Figma. La carte ne porte aucune action : la liaison se fait dans Figma, aucune correction n'est proposée.
 */
import { mentionDeVariable, morceauTexte, type CarteDeConstat, type ChampDeCarte, type Morceau, type Mention, type ReponseDeChoix } from '@ucm-kit/core/referentiel';
import type { CandidatDeStyle, ChampDeStyleEnDur, ValeurDeStyle } from '@ucm-kit/core/controles';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { Constat } from '../../messages/commun';
import { TEXTES } from '../textes';
import { TEXTES_STYLES as T } from '../textes/stylesEnDur';
import { creerHoteDeCartes } from '../virtualisation';

/** Le nombre de variables montrées avant le repli. */
export const VARIABLES_MONTREES = 3;

export type CategorieDeStyle = 'textes' | 'ombres';

/** Vrai pour un constat C95 : il porte ses champs en dur. */
export const estUnConstatDeStyle = (constat: Constat): boolean => constat.code === 'C95' && Array.isArray(constat.champsDeStyle);

export const categorieDuStyle = (constat: Constat): CategorieDeStyle => (constat.faits.sorte === 'ombre' ? 'ombres' : 'textes');

/** Vrai quand la publication des valeurs en dur est refusée : le fichier suit l'architecture UCM. */
const refuse = (constat: Constat): boolean => constat.faits.architecture !== 'libre';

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

export function carteDeStyle(constat: Constat): CarteDeConstat {
  const champs = constat.champsDeStyle ?? [];
  const geste: Morceau[] = [morceauTexte(`${T.geste} ${T.aideDuMode}`)];
  return {
    id: constat.id,
    tete: { gravite: constat.type },
    ou: [mentionDuStyle(constat)],
    quoi: [morceauTexte(T.quoi(champs.length))],
    consequence: [morceauTexte(refuse(constat) ? T.publicationRefusee : T.publicationPossible)],
    encart: { forme: 'champs', champs: champs.map(champDeCarte) },
    geste,
  };
}

/**
 * Range les cartes des styles dans le conteneur de leur catégorie (Textes, Ombres). Une carte se redessine à chaque lecture : elle ne porte
 * aucun état, et aucun geste ne part d'elle.
 */
export function monterLesStylesEnDur(hotes: Readonly<Record<CategorieDeStyle, HTMLElement>>, questionsSeules: () => boolean = () => false): { poser(constats: readonly Constat[]): void } {
  const lignes = { textes: creerHoteDeCartes(hotes.textes, questionsSeules), ombres: creerHoteDeCartes(hotes.ombres, questionsSeules) };
  return {
    poser(constats) {
      for (const categorie of ['textes', 'ombres'] as const) {
        const duGroupe = constats.filter((constat) => estUnConstatDeStyle(constat) && categorieDuStyle(constat) === categorie);
        lignes[categorie].poser(duGroupe.map((constat) => ({
          cle: constat.id,
          creer: () => {
            const element = creerCarteDeConstat(carteDeStyle(constat), {}, TEXTES.carteDeConstat);
            element.dataset.constat = constat.id;
            return element;
          },
        })), true);
      }
    },
  };
}
