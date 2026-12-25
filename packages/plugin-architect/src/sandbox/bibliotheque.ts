/**
 * Le domaine `bibliotheque` : l'arbre d'une library lu depuis ses noms, puis les valeurs d'un groupe à son ouverture.
 * Les noms viennent de `teamLibrary` (rien n'est importé) ; les valeurs s'importent par clé, selon `IMPORTS_EN_VOL` dans `lecture.ts`.
 */
import { choixDeCollectionsApplicable, variablesDuComposantLibre } from '@ucm-kit/core/controles';
import { choisirLaLibrary, lireLesLibraries, type CollectionDeLibrary, type PortDeBibliotheque } from 'ucm-plugin-socle/src/bibliotheque';

import { rangerLaCleDuFichier } from '../ecriture/cleDuFichier';
import { lireLaLibraryRangee } from '../ecriture/configuration';
import { importerLesValeurs } from '../lecture';
import type { DemandeDeBibliotheque } from '../messages/bibliotheque';
import type { Contexte, Traiter } from './contexte';
import { portDeLecture } from './lectureDeFigma';

export const TYPES: readonly DemandeDeBibliotheque['type'][] = ['lire-bibliotheque', 'lire-valeurs'];

/** Le nombre de calques liés, par clé de variable, tel que les lectures de calques l'ont établi ; vide tant qu'aucune n'a eu lieu. */
let liaisonsConnues: ReadonlyMap<string, number> = new Map();
export function retenirLesLiaisons(liaisons: ReadonlyMap<string, number>): void { liaisonsConnues = liaisons; }
export function liaisonsRetenues(): ReadonlyMap<string, number> { return liaisonsConnues; }

/** Les libraries dont au moins une variable est un token du composant selon la reconnaissance libre du kit, avec les collections cochées quand il y en a. */
export function librariesDuComposant(collections: readonly CollectionDeLibrary[], nomDuJeu: string, choix?: readonly string[]): readonly string[] {
  const noms = collections.map(({ nom }) => nom);
  const applicable = choixDeCollectionsApplicable(choix, noms);
  return [...new Set(collections.filter((collection) => variablesDuComposantLibre(collection.nom, collection.variables, nomDuJeu, applicable, noms).length > 0).map(({ library }) => library))];
}

/** Sans `nomDuJeuLibre`, le choix UCM reste inchangé. En libre, le choix rangé prime, puis les liaisons, puis les tokens du composant, que les collections cochées (`choix`) restreignent. */
export function libraryDeReference(collections: readonly CollectionDeLibrary[], liaisons: ReadonlyMap<string, number>, rangee: string | null, nomDuJeuLibre?: string, choix?: readonly string[]): string | null {
  const libraries = [...new Set(collections.map((collection) => collection.library))];
  if (rangee !== null && libraries.includes(rangee)) return rangee;
  if (nomDuJeuLibre !== undefined) {
    const liee = choisirLaLibrary(collections, liaisons).choisie;
    if (liee !== null) return liee;
    const candidates = librariesDuComposant(collections, nomDuJeuLibre, choix);
    return candidates.length === 1 ? candidates[0] : null;
  }
  return libraries.length === 1 ? libraries[0] : choisirLaLibrary(collections, liaisons).choisie;
}

async function lireBibliotheque(demande: number, { figma, envoyer }: Contexte): Promise<void> {
  try {
    const lecture = await lireLesLibraries(figma as unknown as PortDeBibliotheque);
    if (lecture.etat === 'illisible') {
      envoyer({ type: 'bibliotheque-illisible', demande, motif: lecture.motif });
      return;
    }
    const cleDuFichierDesTokens = rangerLaCleDuFichier(figma);
    const choisie = libraryDeReference(lecture.collections, liaisonsConnues, lireLaLibraryRangee(figma));
    const collections = choisie === null ? [] : lecture.collections.filter((collection) => collection.library === choisie)
      .map((collection) => ({ nom: collection.nom, cle: collection.cle, variables: collection.variables.map(({ nom, cle, type }) => ({ nom, cle, type })) }));
    // Une library n'a pas de clé propre dans l'API : son nom l'identifie.
    envoyer({ type: 'bibliotheque', demande, library: choisie === null ? null : { nom: choisie, cle: choisie }, collections, cleDuFichierDesTokens });
  } catch (erreur) {
    envoyer({ type: 'bibliotheque-illisible', demande, motif: erreur instanceof Error ? erreur.message : String(erreur) });
  }
}

async function lireValeurs(demande: number, cles: readonly string[], { figma, envoyer }: Contexte): Promise<void> {
  try {
    envoyer({ type: 'valeurs', demande, valeurs: await importerLesValeurs(portDeLecture(figma), cles) });
  } catch (erreur) {
    envoyer({ type: 'bibliotheque-illisible', demande, motif: erreur instanceof Error ? erreur.message : String(erreur) });
  }
}

export const traiter: Traiter<DemandeDeBibliotheque> = async (demande, contexte) => {
  switch (demande.type) {
    case 'lire-bibliotheque':
      await lireBibliotheque(demande.demande, contexte);
      return;
    case 'lire-valeurs':
      await lireValeurs(demande.demande, demande.cles, contexte);
      return;
  }
};
