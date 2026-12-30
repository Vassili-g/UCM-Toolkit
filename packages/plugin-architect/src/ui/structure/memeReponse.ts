/**
 * La même réponse pour les cartes dans le même cas (P58, 11.10). Après Valider, une carte réunit les autres composants qui posent la même
 * question, avec leur liste. Une question dont une réponse rend un texte illisible n'y figure jamais : le designer la lit seule.
 */
import { blancheDansUnMode, lireLesContrastes } from '@ucm-kit/core/controles';
import { morceauTexte, type CarteDeConstat } from '@ucm-kit/core/referentiel';

import type { Constat } from '../../messages/commun';
import { TEXTES_ALIAS as T } from '../textes/alias';
import type { CarteLue, DefautLu, GesteDAlias, ReponseDAlias } from './alias';

/** La réponse que le designer vient de donner, et le cas de sa question. */
export interface ReponseDonnee {
  readonly cas: string;
  readonly reponse: string;
  readonly texte: string;
  readonly nom: string;
  readonly constats: readonly string[];
}

const FAITS_DU_CAS: Readonly<Record<string, readonly string[]>> = {
  'alias-entre-groupes': ['collection', 'groupe', 'autreGroupe', 'sorte'],
  'mode-croise': ['collection', 'cibles', 'sorte', 'dossiersAttendus'],
  'alias-attendu': ['collection', 'cibles', 'sorte', 'modes', 'modesAilleurs', 'memeQueLesAutresModes'],
};

/** Le cas d'une question : même règle, même effet sur les textes et mêmes réponses. `null` quand la question ne se répond qu'une par une. */
function casDe(carte: CarteLue, { etat, constats, reponses }: DefautLu): string | null {
  const [{ faits }] = constats;
  const cles = FAITS_DU_CAS[String(faits.genre)];
  if (etat !== 'question' || carte.composant === undefined || cles === undefined || constats.some(({ question }) => question !== undefined)) return null;
  const etats = lireLesContrastes(constats[0]).flatMap(({ lignes }) => lignes.map((ligne) => ligne.etat));
  if (etats.includes('perte')) return null;
  return JSON.stringify([faits.genre, cles.map((cle) => faits[cle] ?? null), etats.includes('gain'), constats.every(blancheDansUnMode), reponses.map(({ id }) => id)]);
}

const enClair = (reponse: ReponseDAlias): string => reponse.texte.map((morceau) => ('texte' in morceau ? morceau.texte : '')).join('');

export function reponseDonnee(carte: CarteLue, defaut: DefautLu, reponse: ReponseDAlias): ReponseDonnee | null {
  const cas = casDe(carte, defaut);
  return cas === null ? null : { cas, reponse: reponse.id, texte: enClair(reponse), nom: carte.composant!.nom, constats: defaut.constats.map(({ id }) => id) };
}

export interface MemesCas {
  readonly donnee: ReponseDonnee;
  readonly cas: readonly { readonly nom: string; readonly defaut: DefautLu; readonly geste: GesteDAlias }[];
  readonly constats: readonly Constat[];
}

/** Les autres questions dans le cas de la réponse donnée ; `null` tant que la question répondue est à l'écran, ou sans autre question. */
export function lireLesMemesCas(donnee: ReponseDonnee | null, cartes: readonly CarteLue[]): MemesCas | null {
  if (donnee === null || cartes.some(({ constats }) => constats.some(({ id }) => donnee.constats.includes(id)))) return null;
  const cas = cartes.flatMap((carte) => carte.defauts.flatMap((defaut) => {
    const reponse = casDe(carte, defaut) === donnee.cas ? defaut.reponses.find(({ id }) => id === donnee.reponse) : undefined;
    return reponse ? [{ nom: carte.composant!.nom, defaut, geste: reponse.geste }] : [];
  }));
  return cas.length === 0 ? null : { donnee, cas, constats: cas.flatMap(({ defaut }) => defaut.constats) };
}

/** Un seul geste pour tous les cas : une écriture, que l'Historique annule en une fois. */
export function gesteDesMemesCas({ cas }: MemesCas): GesteDAlias {
  const gestes = cas.map(({ geste }) => geste);
  const ecrits = gestes.filter((geste) => geste.sorte === 'ecrire');
  return ecrits.length > 0
    ? { sorte: 'ecrire', ids: ecrits.flatMap(({ ids }) => ids), garder: ecrits.flatMap(({ garder }) => garder) }
    : { sorte: 'garder', constats: gestes.flatMap((geste) => (geste.sorte === 'garder' ? geste.constats : [])) };
}

export const ACTIONS_DES_MEMES_CAS = { appliquer: 'appliquer', ici: 'ici' } as const;
/** Les composants montrés avant « Voir les N autres ». */
const COMPOSANTS_VISIBLES = 6;

export function carteDesMemesCas({ donnee, cas }: MemesCas, inactif: boolean): CarteDeConstat {
  const nombre = new Set(cas.map(({ nom }) => nom)).size;
  return {
    id: `meme-reponse:${donnee.constats[0]}`, tete: { gabarit: 'question' }, ou: [],
    titre: [morceauTexte(T.memeReponse.titre(nombre))], quoi: [morceauTexte(T.memeReponse.description(nombre, donnee.nom, donnee.texte))],
    objets: {
      forme: 'objets', visibles: COMPOSANTS_VISIBLES, ...(cas.length > COMPOSANTS_VISIBLES ? { suite: T.voirLesAutres(cas.length - COMPOSANTS_VISIBLES) } : {}),
      lignes: cas.map(({ nom, defaut }) => ({ id: defaut.id, nom: [morceauTexte(nom)], nomAccessible: `${nom}, ${defaut.titre}`, detail: defaut.titre })),
    },
    actions: [
      { id: ACTIONS_DES_MEMES_CAS.appliquer, libelle: T.memeReponse.appliquer(nombre), principale: true, inactive: inactif },
      { id: ACTIONS_DES_MEMES_CAS.ici, libelle: T.memeReponse.ici },
    ],
  };
}
