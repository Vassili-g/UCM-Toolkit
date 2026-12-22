/** Les lignes de l'arbre quand il ne montre que des collections : celles d'une recherche, ou celles d'une liste de constats, avec leur nombre. */
import type { LigneDArbre } from '../../groupes';
import { espaceDuReleve, texteDeValeur } from '../../modele';
import type { Application } from '../application';
import { variablesAffichees, type Etat } from '../etat';
import { lieuDeDesignation } from '../vueDuConstat';
import { comptesParCollection } from './resultats';

/** Le texte de la valeur terminale d'une variable dans le contexte actif, que la recherche de texte libre lit. */
export function valeurCherchee(app: Application): (id: string) => string {
  return (id) => {
    const resultat = app.resultat(id);
    return resultat.statut === 'resolu' ? texteDeValeur(resultat.valeur, app.etat.index ? espaceDuReleve(app.etat.index.releve) : 'srgb') : '';
  };
}

export function lignesDeRecherche(app: Application): LigneDArbre[] {
  const { etat } = app;
  if (!etat.index) return [];
  const trouvees = variablesAffichees(etat, valeurCherchee(app));
  return lignesDeCollections(etat, comptesParCollection(etat.index, trouvees));
}

/** Les collections d'une vue en liste, chacune avec le nombre de ses variables désignées, absentes comprises ; `null` hors d'une liste. */
export function lignesDeLaListe(etat: Etat): LigneDArbre[] | null {
  const { index, vue } = etat;
  if (!index || vue?.designation.sorte !== 'variables' || !lieuDeDesignation(vue.designation, index).liste) return null;
  const nombres = new Map<string, number>();
  for (const { collection } of vue.designation.variables) nombres.set(collection, (nombres.get(collection) ?? 0) + 1);
  return lignesDeCollections(etat, index.releve.collections.flatMap(({ id }) => (nombres.has(id) ? [{ collection: id, nombre: nombres.get(id)! }] : [])));
}

function lignesDeCollections(etat: Etat, comptes: ReadonlyArray<{ readonly collection: string; readonly nombre: number }>): LigneDArbre[] {
  return comptes.flatMap(({ collection, nombre }) => {
    const racine = etat.arbres.find((arbre) => arbre.collection === collection);
    return racine ? [{ noeud: { ...racine, enfants: [], total: nombre }, profondeur: 0, deplie: true, aDesEnfants: false }] : [];
  });
}
