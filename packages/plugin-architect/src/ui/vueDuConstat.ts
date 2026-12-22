/**
 * La vue d'un constat du mode Tokens (P60) : le lieu que le tableau ouvre pour une désignation, et ce qu'il en reste quand le relevé
 * change. Rien ne se rapproche par un nom ressemblant : une variable absente ne devient présente que sous son nom exact.
 */
import { cheminDeLaVariable } from '@ucm-kit/core/controles';
import { collectionUcmReconnue } from '@ucm-kit/core/referentiel';
import { cleDeGroupe, segmentsDeGroupe, variableDansLeGroupe } from '../groupes';
import type { Index } from '../indexation';
import { dossierLePlusProche, modesDansLOrdre, reperesDeCollection, reunirLesVariables, type Designation, type VariableDesignee } from './tokens/designation';

export interface LieuDUneDesignation {
  readonly collection: string;
  readonly groupe: readonly string[];
  /** Vrai quand aucun dossier ne réunit les variables désignées : le tableau les montre elles seules. */
  readonly liste: boolean;
}

/** Le chemin d'un nom dans sa collection, sans la collection que le nom redit. */
export function cheminDansLaCollection(index: Index, collection: string, nom: string): readonly string[] {
  const nomDeCollection = index.collections.get(collection)?.nom ?? '';
  return cheminDeLaVariable(nom, { nom: nomDeCollection, role: collectionUcmReconnue(nomDeCollection) ?? null });
}

/** Le dossier existant le plus proche d'une variable absente, par la règle qui désigne aussi le dossier d'un rôle sans nom. */
export function lieuDUneAbsente(index: Index, { collection, nom }: VariableDesignee): LieuDUneDesignation {
  const chemin = cheminDansLaCollection(index, collection, nom).slice(0, -1);
  const proche = dossierLePlusProche(index, collection, chemin);
  return { collection, groupe: proche.sorte === 'dossier' ? proche.groupe : [], liste: false };
}

export function lieuDeDesignation(designation: Designation, index: Index): LieuDUneDesignation {
  if (designation.sorte === 'dossier') return { collection: designation.collection, groupe: designation.groupe, liste: false };
  const { variables } = designation;
  const [premiere] = variables;
  if (variables.length === 1 && premiere.id !== null) return { collection: premiere.collection, groupe: segmentsDeGroupe(premiere.nom), liste: false };
  if (variables.every(({ id }) => id === null)) {
    const lieux = variables.map((variable) => lieuDUneAbsente(index, variable));
    if (new Set(lieux.map(({ collection, groupe }) => cleDeGroupe(collection, groupe))).size === 1) return lieux[0];
  }
  return { collection: premiere.collection, groupe: [], liste: true };
}

/** La désignation relue dans un nouveau relevé ; `null` quand elle ne montre plus rien. */
export function designationAJour(designation: Designation, index: Index): Designation | null {
  if (designation.sorte === 'dossier') {
    const { collection, groupe, modes } = designation;
    const existe = index.collections.get(collection)?.variables.some((id) => {
      const variable = index.variables.get(id);
      return variable !== undefined && variableDansLeGroupe(variable, groupe);
    });
    // Une collection vidée reste un dossier ; un groupe sans variable n'existe plus.
    if (!index.collections.has(collection) || (groupe.length > 0 && !existe)) return null;
    return { ...designation, modes: modesDansLOrdre(index, collection, new Set(modes)) };
  }
  const variables = designation.variables.flatMap((designee): VariableDesignee[] => {
    const id = designee.id ?? reperesDeCollection(index, designee.collection).parNom.get(designee.nom) ?? null;
    if (id === null) return index.collections.has(designee.collection) ? [designee] : [];
    const variable = index.variables.get(id);
    return variable ? [{ ...designee, id, collection: variable.collection, nom: variable.nom }] : [];
  });
  return variables.length === 0 ? null : { sorte: 'variables', variables: reunirLesVariables(index, variables) };
}
