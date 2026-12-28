/**
 * Les styles de texte rangés par écran (C63 `style-du-mode`, P58 11.6), sans DOM : une seule question pour tous, au lieu d'une carte par nom de
 * style. Lier garde les valeurs dans les modes associés ; dans un cadre sans mode, le style prend la valeur du mode par défaut, que chaque
 * ligne montre. Valider écrit toutes les liaisons, Garder range tous les constats.
 *
 * Un champ sans variable de même valeur ne se lie pas : une note le compte. Un nom de style qu'un champ à plusieurs variables laisse sans
 * réponse unique garde ses champs sans correction dans sa carte (`stylesLies.ts`).
 */
import type { Constat } from '../../messages/commun';
import { morceauMention, morceauTexte, type LigneDObjet } from '@ucm-kit/core/referentiel';
import { TEXTES_STYLES_LIES } from '../textes/stylesLies';
import type { CarteLue, DefautLu } from './alias';
import type { ConstatAFaire } from './lecture';
import { mentionDeStyle } from './stylesEnDur';
import { libelleDuChamp, valeurDite } from './stylesLies';

const T = TEXTES_STYLES_LIES.parEcran;
export const CARTE_DES_STYLES_PAR_ECRAN = 'styles-par-ecran';

export const estUnStyleParEcran = ({ faits }: Pick<Constat, 'faits'>): boolean => faits.genre === 'style-du-mode';
const estALier = (constat: Constat): boolean => estUnStyleParEcran(constat) && constat.correction !== undefined;
const uniques = <V>(valeurs: readonly V[]): V[] => [...new Set(valeurs)];

/** Les champs que la question règle ou laisse : tout, sauf les noms de style qui ont un champ à plusieurs variables et aucune correction pour lui. */
export function constatsParEcran(constats: readonly Constat[]): { readonly aLier: readonly Constat[]; readonly sansVariable: readonly Constat[]; readonly autres: readonly Constat[] } {
  const parEcran = constats.filter(estUnStyleParEcran);
  const enQuestion = new Set(parEcran.filter(({ faits }) => Number(faits.candidats) > 1).map(({ faits }) => faits.jeu));
  const restes = parEcran.filter((constat) => constat.correction === undefined);
  return { aLier: parEcran.filter(estALier), sansVariable: restes.filter(({ faits }) => !enQuestion.has(faits.jeu)), autres: restes.filter(({ faits }) => enQuestion.has(faits.jeu)) };
}

const nombreDe = (valeur: unknown): number => Number.parseFloat(String(valeur));
const libelle = (constat: Constat): string => libelleDuChamp('texte', String(constat.faits.champ));

/** « Les tailles de 36 styles sont écrites sans variable ». */
export function titreDesStylesParEcran(constats: readonly Constat[]): string {
  const deTaille = constats.every(({ faits }) => faits.champ === 'fontSize' || faits.champ === 'lineHeight');
  const styles = new Map(constats.map(({ faits }) => [String(faits.styleId ?? faits.style), String(faits.style)]));
  return T.titre([...styles.values()], deTaille);
}

/** Une ligne par valeur qui change dans un cadre sans mode, la taille d'abord, puis le plus grand écart. */
function lignes(constats: readonly Constat[], avecApres: boolean): LigneDObjet[] {
  const changes = constats.filter(({ faits }) => typeof faits.parDefaut === 'string' && faits.parDefaut !== faits.avant);
  const ecart = ({ faits }: Constat): number => Math.abs(nombreDe(faits.avant) - nombreDe(faits.parDefaut)) || 0;
  const rang = ({ faits }: Constat): number => (faits.champ === 'fontSize' ? 0 : 1);
  return [...changes].sort((a, b) => rang(a) - rang(b) || ecart(b) - ecart(a)).map((constat) => {
    const style = String(constat.faits.style);
    return {
      id: constat.id, nom: [morceauMention(mentionDeStyle(style, 'texte'))], nomAccessible: `${style}, ${libelle(constat)}`, detail: libelle(constat),
      avant: { texte: String(valeurDite(constat.faits.avant)) }, ...(avecApres ? { apres: { texte: String(valeurDite(constat.faits.parDefaut)) } } : {}),
    };
  });
}

/** La question, ou aucune carte. */
export function lireLesStylesParEcran(constats: readonly Constat[]): CarteLue[] {
  const { aLier, sansVariable } = constatsParEcran(constats);
  if (aLier.length === 0) return [];
  const concernes = [...aLier, ...sansVariable];
  const dossiers = uniques(aLier.map(({ faits }) => String(faits.style).slice(0, -String(faits.jeu).length - 1)));
  const parDefaut = uniques(aLier.flatMap(({ faits }) => (typeof faits.modeParDefaut === 'string' ? [faits.modeParDefaut] : [])));
  const defaut: DefautLu = {
    id: CARTE_DES_STYLES_PAR_ECRAN, etat: 'question', constats: concernes,
    titre: titreDesStylesParEcran(aLier),
    description: `${T.description(dossiers)}${lignes(aLier, true).length > 0 ? ` ${T.sansMode(parDefaut)}` : ''}`,
    reponses: [
      { id: 'lier', effet: 'apres', titreApres: T.lies, texte: [morceauTexte(T.lier)], geste: { sorte: 'ecrire', ids: aLier.map(({ correction }) => correction!.id), garder: [] } },
      { id: 'garder', effet: 'garder', texte: [morceauTexte(T.garder)], geste: { sorte: 'garder', constats: concernes.map(({ id }) => id) } },
    ],
    ...(sansVariable.length === 0 ? {} : { note: T.sansVariable(uniques(sansVariable.map(({ faits }) => faits.style)).length, uniques(sansVariable.map((constat) => libelle(constat)))) }),
    effetParDefaut: 'apres',
    lignes: (effet) => lignes(aLier, effet !== 'garder'),
  };
  return [{ id: CARTE_DES_STYLES_PAR_ECRAN, question: true, etat: 'question', constats: concernes, ou: [], defauts: [defaut] }];
}

/** La carte des styles gardés : une pour tous, car ils n'ont qu'une question. Le constat gardé n'a plus de correction. */
export function gardeDesStylesParEcran(gardes: readonly Constat[]): readonly ConstatAFaire[] {
  const styles = gardes.filter(({ faits }) => estUnStyleParEcran({ faits }) && Number(faits.candidats) === 1);
  if (styles.length === 0) return [];
  return [{ id: styles[0].id, type: 'verifier', groupe: 'textes', phrase: [titreDesStylesParEcran(styles)], lieu: [], statut: null, faits: [], variable: null, role: null, choix: [], variables: [] }];
}
