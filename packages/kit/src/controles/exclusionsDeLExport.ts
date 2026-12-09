/**
 * Les absences qu'un export filtré explique. `tokens.json` écrit son choix dans `com.ucm.selection` ; la projection le garde dans
 * `catalogue.exclusions`, et ce module dit si un constat d'absence tombe dans une collection, un dossier ou un mode exclu. Le
 * diagnostic d'architecture d'`ucm check` tait alors ce constat : le designer a écarté la cible, elle ne manque pas par erreur.
 *
 * Seuls quatre genres disent une absence : `alias-supprime` (cible hors du fichier), `variable-absente` (variable du thème),
 * `theme-non-reconnu` et `mode-du-theme`. Un autre genre juge une valeur présente, que l'exclusion ne change pas.
 */
import { modeDuThemeReconnu } from '../referentiel/theme.js';
import { collectionUcmReconnue } from '../referentiel/normalisation.js';
import { collectionDuCatalogue, variableParCle, type CatalogueDeReference } from './catalogue.js';
import type { Constat } from './constat.js';

const sousLe = (chemin: string, prefixe: string): boolean => chemin === prefixe || chemin.startsWith(`${prefixe}.`);

const enChemin = (nom: string): string => nom.split('/').join('.');

/** Le chemin complet que la clé `collection|nom` d'une variable donne dans le fichier de tokens. */
const cheminDeLaCle = (cle: string): string => enChemin(cle.replace('|', '.'));

/** Vrai quand le chemin (`collection.dossier.token`) tombe dans une collection exclue ou sous un dossier exclu. */
function cheminEcarte(catalogue: CatalogueDeReference, chemin: string): boolean {
  const { exclusions } = catalogue;
  return exclusions !== undefined && [...exclusions.collections, ...exclusions.dossiers].some((prefixe) => sousLe(chemin, prefixe));
}

/** Vrai quand l'exclusion explique ce constat d'absence ; faux pour tout autre constat, et sans sélection. */
export function constatExpliqueParLExport(catalogue: CatalogueDeReference, constat: Pick<Constat, 'id' | 'faits'>): boolean {
  const { exclusions } = catalogue;
  if (exclusions === undefined) return false;
  const { faits } = constat;
  switch (faits.genre) {
    case 'alias-supprime': {
      const variable = variableParCle(catalogue, String(faits.cle));
      const collection = variable && collectionDuCatalogue(catalogue, variable.collection);
      const mode = collection && collection !== 'absente' ? collection.modes.find(({ nom }) => nom === faits.mode) : undefined;
      const valeur = mode ? variable?.valeurs?.[mode.id] : undefined;
      return valeur !== undefined && 'alias' in valeur && cheminEcarte(catalogue, cheminDeLaCle(valeur.alias));
    }
    case 'theme-non-reconnu':
      return exclusions.collections.some((prefixe) => collectionUcmReconnue(prefixe) === 'theme');
    case 'mode-du-theme': {
      const ecartes = (exclusions.modes[String(faits.collection)] ?? []).flatMap((nom) => modeDuThemeReconnu(nom) ?? []);
      return faits.manque === 'les-deux' ? ecartes.includes('light') && ecartes.includes('dark') : ecartes.some((mode) => mode === faits.manque);
    }
    case 'variable-absente': {
      const theme = catalogue.collections.find(({ role, cle }) => role === 'theme' && constat.id.startsWith(`C82:variable-absente:${cle}:`));
      // Le chemin que la variable aurait dans le fichier : le thème, son groupe (vide pour `disabled` ou `elevation`), puis son nom.
      const chemin = [theme?.nom, faits.groupe, faits.variable].filter((segment) => segment !== undefined && segment !== '').map((segment) => enChemin(String(segment))).join('.');
      return theme !== undefined && cheminEcarte(catalogue, chemin);
    }
    default:
      return false;
  }
}
