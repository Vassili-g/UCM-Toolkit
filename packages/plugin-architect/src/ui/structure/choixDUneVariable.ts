/**
 * Le choix d'une variable dans la carte d'un alias attendu (P58, 11.10), quand Architect ne propose aucune correction : le designer cherche
 * une variable dans les collections que la règle demande. Une carte qui porte plusieurs variables les traite une par une. Aucune réponse
 * n'est choisie d'avance. Le sandbox juge la réponse de nouveau (`corrigerVersUneVariable`) avant d'écrire.
 */
import { lireLesCiblesDAlias } from '@ucm-kit/core/controles';
import { morceauMention, morceauTexte, type CarteDeConstat } from '@ucm-kit/core/referentiel';

import type { Index } from '../../indexation';
import type { Constat } from '../../messages/commun';
import { espaceDuReleve, texteDeValeur } from '../../modele';
import { contexteDeColonne, resoudre } from '../../resolution';
import { TEXTES_ALIAS as T } from '../textes/alias';
import { variableDuNom } from './carte';
import type { DefautLu } from './alias';

export interface VariableAChoisir {
  readonly cle: string;
  /** Le chemin sous la collection quand la règle n'en demande qu'une, sinon le chemin entier. */
  readonly nom: string;
  /** La valeur dans le mode par défaut ; absente quand le relevé ne la donne pas. */
  readonly valeur?: string;
}

const COULEUR = /^#(?:[0-9A-F]{6}|[0-9A-F]{8})$/i;
const memeValeur = (a: string | undefined, b: unknown): boolean => a !== undefined && typeof b === 'string' && a.toUpperCase() === b.toUpperCase();

/** Les variables d'un défaut qui se cherchent : un alias attendu, sans correction ou dont la correction ne change rien. Un défaut peut réunir d'autres genres. */
export const constatsAChoisir = ({ etat, constats }: Pick<DefautLu, 'etat' | 'constats'>): readonly Constat[] =>
  (etat === 'corriger' || etat === 'correction' ? constats.filter(({ faits }) => faits.genre === 'alias-attendu') : []);

/** Les variables du même type que la règle admet, sans celles qui citent déjà la source dans un mode en écart (le lien ferait une boucle) : celles qui ont la valeur actuelle d'abord, puis dans l'ordre des chemins. */
export function variablesAChoisir(constat: Constat, index: Index): VariableAChoisir[] {
  const source = index.variables.get(index.parCle.get(String(constat.faits.cle)) ?? '');
  const cibles = lireLesCiblesDAlias(constat);
  if (!source) return [];
  const espace = espaceDuReleve(index.releve);
  const contextes = String(constat.faits.idsDesModes ?? '').split('\n').map((mode) => contexteDeColonne(index, {}, mode));
  const citeLaSource = (id: string): boolean => contextes.some((contexte) => resoudre(index, id, contexte).etapes.some(({ variable }) => variable === source.id));
  const lues = [...index.variables.values()].flatMap((variable): VariableAChoisir[] => {
    const collection = index.collections.get(variable.collection)?.nom;
    if (variable.cle === null || variable.id === source.id || variable.type !== source.type || collection === undefined || !cibles.includes(collection) || citeLaSource(variable.id)) return [];
    const resultat = resoudre(index, variable.id, {});
    return [{ cle: variable.cle, nom: cibles.length === 1 ? variable.nom : `${collection}/${variable.nom}`, ...(resultat.statut === 'resolu' ? { valeur: texteDeValeur(resultat.valeur, espace) } : {}) }];
  });
  const egale = ({ valeur }: VariableAChoisir): number => (memeValeur(valeur, constat.faits.apercu) ? 0 : 1);
  return lues.sort((a, b) => egale(a) - egale(b) || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}

export const ACTIONS_DU_CHOIX = { choisir: 'choisir', valider: 'valider', passer: 'passer', annuler: 'annuler' } as const;

export interface ChoixOuvert {
  readonly constat: Constat;
  readonly ligne?: string;
  readonly modes?: readonly string[];
  readonly variables: readonly VariableAChoisir[];
  readonly recherche: string;
  readonly choisie?: string;
  /** Les variables du défaut encore à voir, celle-ci comprise. */
  readonly restantes: number;
}

/** La carte d'un défaut pendant le choix : la variable traitée, le champ, les variables admises, et ce que la variable choisie change. */
export function carteDuChoix(carte: CarteDeConstat, defaut: DefautLu, { constat, ligne: idDeLigne, variables, recherche, choisie, restantes }: ChoixOuvert, inactif: boolean): CarteDeConstat {
  const cibles = lireLesCiblesDAlias(constat);
  const ligne = defaut.lignes(defaut.effetParDefaut).find(({ id }) => id === (idDeLigne ?? constat.id))!;
  const prise = variables.find(({ cle }) => cle === choisie);
  const actuelle = ligne.avant && 'couleur' in ligne.avant ? ligne.avant.couleur : ligne.avant && 'texte' in ligne.avant ? ligne.avant.texte : constat.faits.apercu;
  const change = prise?.valeur !== undefined && typeof actuelle === 'string' && !memeValeur(prise.valeur, actuelle);
  const { note: _note, ...reste } = carte;
  return {
    ...reste, quoi: [morceauTexte(T.choix.description(cibles, restantes))],
    objets: { forme: 'objets', lignes: [ligne] },
    encart: {
      forme: 'choix', titre: T.choix.titre(cibles),
      recherche: { valeur: recherche, nomAccessible: T.choix.rechercher(cibles), vide: T.choix.vide },
      reponses: variables.map(({ cle, nom, valeur }) => ({
        id: cle, texte: [morceauMention(variableDuNom(nom, { horsUcm: true }))],
        ...(valeur === undefined ? {} : COULEUR.test(valeur) ? { apercu: { forme: 'rampe' as const, couleurs: [valeur] } } : { meta: valeur.replace(/^(-?\d+)\.(\d+)$/, '$1,$2') }),
      })),
      ...(prise === undefined ? {} : { propose: prise.cle }),
    },
    ...(change ? { note: T.choix.differente(prise.nom, COULEUR.test(prise.valeur!)) } : {}),
    actions: [
      { id: ACTIONS_DU_CHOIX.valider, libelle: T.valider, principale: true, inactive: inactif || prise === undefined },
      ...(restantes > 1 ? [{ id: ACTIONS_DU_CHOIX.passer, libelle: T.choix.passer }] : []),
      { id: ACTIONS_DU_CHOIX.annuler, libelle: T.choix.annuler },
    ],
  };
}
