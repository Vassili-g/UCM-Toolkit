/**
 * Les lignes du tableau des variables, et ce que la vue d'un constat en dit (P60) : son nom, ses comptes et les lieux qu'elle montre.
 * Aucun DOM : `table.ts`, `arbre.ts` et les annonces lisent le même calcul. Sans vue, chaque variable affichée est une ligne.
 */
import { cleDeGroupe, segmentsDeGroupe } from '../groupes';
import type { Index } from '../indexation';
import type { TypeDeVariable, VariableRelevee } from '../modele';
import { FILTRES_PAR_DEFAUT, passeLesFiltres, variablesAffichees, type Etat } from './etat';
import type { Designation, VariableDesignee } from './tokens/designation';
import { cheminDansLaCollection, lieuDeDesignation, lieuDUneAbsente } from './vueDuConstat';

export interface LigneDeVariable {
  readonly sorte: 'variable';
  readonly variable: VariableRelevee;
  /** Le nombre de segments du nom que le dossier ouvert, ou l'intertitre, dit déjà. */
  readonly debut: number;
  readonly designee: boolean;
  /** Vrai pour une variable désignée que le tableau montre parmi les autres variables de son dossier. */
  readonly montree: boolean;
  /** Les modes désignés de cette variable. */
  readonly modes: readonly string[];
}

export interface LigneDIntertitre {
  readonly sorte: 'intertitre';
  readonly collection: string;
  /** Vide : l'intertitre nomme la collection seule. */
  readonly groupe: readonly string[];
  readonly presentes: number;
  readonly aCreer: number;
}

export interface LigneAbsente {
  readonly sorte: 'absente';
  readonly nom: string;
  readonly debut: number;
  /** `undefined` quand la désignation ne le donne pas. */
  readonly type: TypeDeVariable | undefined;
}

export type LigneDuTableau = LigneDeVariable | LigneDIntertitre | LigneAbsente;

interface Lieu {
  readonly collection: string | null;
  readonly groupe: readonly string[];
}

const desDesignees = (designation: Designation): readonly VariableDesignee[] => (designation.sorte === 'variables' ? designation.variables : []);

/** Le nombre de segments que le dossier `groupe` couvre dans le nom d'une variable absente, que ce nom redise sa collection ou non. */
function debutDansLeDossier(index: Index, { collection, nom }: VariableDesignee, groupe: readonly string[]): number {
  if (groupe.length === 0) return 0;
  const sousLeDossier = cheminDansLaCollection(index, collection, nom).length - (cheminDansLaCollection(index, collection, [...groupe, '_'].join('/')).length - 1);
  return nom.split('/').length - sousLeDossier;
}

const ligneAbsente = (index: Index, absente: VariableDesignee, groupe: readonly string[]): LigneAbsente =>
  ({ sorte: 'absente', nom: absente.nom, debut: debutDansLeDossier(index, absente, groupe), type: absente.type });

type FaireUneLigne = (variable: VariableRelevee, debut: number, montrable?: boolean) => LigneDeVariable;

/**
 * Une liste qui contient une variable absente : un intertitre par dossier. Le dossier d'une absente montre toutes ses variables puis
 * les lignes à créer ; une variable n'apparaît qu'une fois, sous le dossier montré le plus profond qui la contient. Une désignée hors
 * de ces dossiers est seule sous le sien. Les dossiers suivent l'ordre de l'arbre.
 */
function lignesParDossier(etat: Etat, index: Index, designees: readonly VariableDesignee[], affichees: readonly VariableRelevee[], ligne: FaireUneLigne): LigneDuTableau[] {
  interface Dossier {
    readonly collection: string;
    readonly groupe: readonly string[];
    readonly variables: LigneDeVariable[];
    readonly absentes: VariableDesignee[];
  }
  const dossiers = new Map<string, Dossier>();
  const dossier = (collection: string, groupe: readonly string[]): Dossier => {
    const cle = cleDeGroupe(collection, groupe);
    let connu = dossiers.get(cle);
    if (!connu) {
      connu = { collection, groupe, variables: [], absentes: [] };
      dossiers.set(cle, connu);
    }
    return connu;
  };
  for (const absente of designees) {
    if (absente.id !== null) continue;
    const { collection, groupe } = lieuDUneAbsente(index, absente);
    dossier(collection, groupe).absentes.push(absente);
  }
  const montres = new Set(dossiers.keys());
  const collections = [...new Set(designees.map(({ collection }) => collection))];
  const placees = new Set<string>();
  /** Le premier rang de chaque dossier dans sa collection : l'ordre de l'arbre. */
  const rangs = new Map<string, number>();
  for (const collection of collections) {
    /** Le dossier montré qui accueille les variables d'un même dossier de Figma, `null` sans aucun. */
    const hotes = new Map<string | null, string | null>();
    index.collections.get(collection)?.variables.forEach((id, rang) => {
      const variable = index.variables.get(id);
      if (!variable) return;
      const fin = variable.nom.lastIndexOf('/');
      const dossierEcrit = fin < 0 ? null : variable.nom.slice(0, fin);
      let hote = hotes.get(dossierEcrit);
      if (hote === undefined) {
        const segments = segmentsDeGroupe(variable.nom);
        hote = null;
        for (let profondeur = 0; profondeur <= segments.length; profondeur += 1) {
          const cle = cleDeGroupe(collection, segments.slice(0, profondeur));
          if (!rangs.has(cle)) rangs.set(cle, rang);
          if (montres.has(cle)) hote = cle;
        }
        hotes.set(dossierEcrit, hote);
      }
      if (hote === null || placees.has(id) || !passeLesFiltres(etat, variable)) return;
      placees.add(id);
      const accueil = dossiers.get(hote)!;
      accueil.variables.push(ligne(variable, accueil.groupe.length, true));
    });
  }
  for (const variable of affichees) {
    if (placees.has(variable.id)) continue;
    const groupe = segmentsDeGroupe(variable.nom);
    dossier(variable.collection, groupe).variables.push(ligne(variable, groupe.length));
  }
  const ordre = ({ collection, groupe }: Dossier): number[] =>
    [collections.indexOf(collection), ...groupe.map((_, rang) => rangs.get(cleDeGroupe(collection, groupe.slice(0, rang + 1))) ?? 0)];
  const comparer = (a: number[], b: number[]): number => {
    for (let rang = 0; rang < Math.min(a.length, b.length); rang += 1) if (a[rang] !== b[rang]) return a[rang] - b[rang];
    return a.length - b.length;
  };
  return [...dossiers.values()]
    .filter(({ variables, absentes }) => variables.length + absentes.length > 0)
    .map((contenu) => ({ contenu, rangs: ordre(contenu) }))
    .sort((a, b) => comparer(a.rangs, b.rangs))
    .flatMap(({ contenu: { collection, groupe, variables, absentes } }): LigneDuTableau[] => [
      { sorte: 'intertitre', collection, groupe, presentes: variables.length, aCreer: absentes.length },
      ...variables,
      ...absentes.map((absente) => ligneAbsente(index, absente, groupe)),
    ]);
}

/** Les lignes du tableau, toutes de la même hauteur dans la liste virtuelle. `valeur` est le texte que la recherche libre lit. */
export function lignesDuTableau(etat: Etat, valeur: (id: string) => string): LigneDuTableau[] {
  const { index, position, vue } = etat;
  if (!index) return [];
  const affichees = variablesAffichees(etat, valeur);
  const designees = vue ? desDesignees(vue.designation) : [];
  const parId = new Map(designees.flatMap((designee) => (designee.id === null ? [] : [[designee.id, designee] as const])));
  const ligne: FaireUneLigne = (variable, debut, montrable = false) => {
    const designee = parId.get(variable.id);
    return { sorte: 'variable', variable, debut, designee: designee !== undefined, montree: montrable && designee !== undefined, modes: designee?.modes ?? [] };
  };
  const absentes = designees.filter(({ id }) => id === null);
  if (!vue || !lieuDeDesignation(vue.designation, index).liste) {
    const debut = position.recherche.trim() ? 0 : position.groupe.length;
    return [...affichees.map((variable) => ligne(variable, debut, true)), ...absentes.map((absente) => ligneAbsente(index, absente, position.groupe))];
  }
  if (absentes.length > 0) return lignesParDossier(etat, index, designees, affichees, ligne);
  if (new Set(designees.map(({ collection }) => collection)).size < 2) return affichees.map((variable) => ligne(variable, 0));
  const parCollection = new Map<string, VariableRelevee[]>(designees.map(({ collection }) => [collection, []]));
  for (const variable of affichees) parCollection.get(variable.collection)?.push(variable);
  return [...parCollection].flatMap(([collection, variables]): LigneDuTableau[] => (variables.length === 0 ? [] : [
    { sorte: 'intertitre', collection, groupe: [], presentes: variables.length, aCreer: 0 },
    ...variables.map((variable) => ligne(variable, 0)),
  ]));
}

/** La collection dont la vue montre les colonnes de mode : celle de toutes ses variables, absentes comprises ; `null` s'il y en a plusieurs. */
export function collectionDeLaVue(designation: Designation): string | null {
  if (designation.sorte === 'dossier') return designation.collection;
  const collections = new Set(designation.variables.map(({ collection }) => collection));
  return collections.size === 1 ? [...collections][0] : null;
}

/** Les modes que la désignation met en avant. */
export function modesDesignes(designation: Designation): ReadonlySet<string> {
  return new Set(designation.sorte === 'dossier' ? designation.modes : designation.variables.flatMap(({ modes }) => modes));
}

export interface ResumeDeVue {
  readonly liste: boolean;
  /** Les variables que la vue montre sans filtre : les désignées d'une liste, sinon celles du lieu. */
  readonly presentes: number;
  /** Celles que les filtres gardent. */
  readonly retenues: number;
  readonly aCreer: number;
  /** Les dossiers où créer les variables absentes. */
  readonly dossiers: number;
  readonly filtree: boolean;
}

export function resumeDeLaVue(etat: Etat, lignes: readonly LigneDuTableau[]): ResumeDeVue {
  const { position, vue } = etat;
  const index = etat.index!;
  const designation = vue!.designation;
  const { liste } = lieuDeDesignation(designation, index);
  const designees = desDesignees(designation);
  const absentes = designees.filter(({ id }) => id === null);
  const sansFiltre = { ...etat, position: { ...position, filtres: FILTRES_PAR_DEFAUT } };
  return {
    liste,
    presentes: liste ? designees.filter(({ id }) => id !== null && index.variables.has(id)).length : variablesAffichees(sansFiltre, () => '').length,
    retenues: lignes.filter((ligne) => ligne.sorte === 'variable' && (!liste || ligne.designee)).length,
    aCreer: absentes.length,
    dossiers: new Set(absentes.map((absente) => {
      const { collection, groupe } = lieuDUneAbsente(index, absente);
      return cleDeGroupe(collection, groupe);
    })).size,
    filtree: JSON.stringify(position.filtres) !== JSON.stringify(FILTRES_PAR_DEFAUT),
  };
}

/** Ce que la vue montre, tel que la puce et l'annonce le nomment. */
export type ObjetDeVue =
  | { readonly sorte: 'variable' | 'dossier' | 'collection'; readonly nom: string; readonly modes: readonly string[] }
  /** `premier` nomme la première variable, ou le premier dossier, que le compte réunit. */
  | { readonly sorte: 'variables' | 'dossiers'; readonly nombre: number; readonly premier: string };

export interface VueNommee {
  readonly objet: ObjetDeVue;
  /** Les noms des variables à créer : sous le dossier montré, ou entiers dans une liste. */
  readonly aCreer: readonly string[];
}

/** `segmentVide` nomme un segment de dossier sans nom. */
export function nommerLaVue(designation: Designation, index: Index, segmentVide: string): VueNommee {
  const nomDesModes = (collection: string, modes: ReadonlySet<string>): string[] =>
    (index.collections.get(collection)?.modes ?? []).flatMap(({ id, nom }) => (modes.has(id) ? [nom] : []));
  const nomDuLieu = (collection: string, groupe: readonly string[], modes: readonly string[]): Extract<ObjetDeVue, { readonly nom: string }> => ({
    sorte: groupe.length === 0 ? 'collection' : 'dossier',
    nom: groupe.length === 0 ? index.collections.get(collection)?.nom ?? '' : groupe.map((segment) => segment || segmentVide).join('/'),
    modes: nomDesModes(collection, new Set(modes)),
  });
  if (designation.sorte === 'dossier') return { objet: nomDuLieu(designation.collection, designation.groupe, designation.modes), aCreer: [] };
  const { variables } = designation;
  const [premiere] = variables;
  const absentes = variables.filter(({ id }) => id === null);
  const { liste, collection, groupe } = lieuDeDesignation(designation, index);
  const aCreer = absentes.map((absente) => (liste ? absente.nom : absente.nom.split('/').slice(debutDansLeDossier(index, absente, groupe)).join('/')));
  if (variables.length === 1 && premiere.id !== null) {
    return { objet: { sorte: 'variable', nom: premiere.nom, modes: nomDesModes(premiere.collection, new Set(premiere.modes)) }, aCreer };
  }
  if (absentes.length === variables.length) {
    if (!liste) return { objet: nomDuLieu(collection, groupe, []), aCreer };
    const dossiers = new Map(absentes.map((absente) => {
      const lieu = lieuDUneAbsente(index, absente);
      return [cleDeGroupe(lieu.collection, lieu.groupe), lieu] as const;
    }));
    const [lieu] = dossiers.values();
    return { objet: { sorte: 'dossiers', nombre: dossiers.size, premier: nomDuLieu(lieu.collection, lieu.groupe, []).nom }, aCreer };
  }
  return { objet: { sorte: 'variables', nombre: variables.length, premier: premiere.nom }, aCreer };
}

/**
 * Les lieux dont une library importe les valeurs : le lieu ouvert, ou, pour une liste, le dossier de chaque variable désignée et celui
 * qui doit recevoir chaque absente.
 */
export function lieuxALire(etat: Etat): readonly Lieu[] {
  const { index, position, vue } = etat;
  if (!index || vue?.designation.sorte !== 'variables' || !lieuDeDesignation(vue.designation, index).liste) return [position];
  const lieux = new Map<string, Lieu>();
  for (const designee of vue.designation.variables) {
    const { collection, groupe } = designee.id === null ? lieuDUneAbsente(index, designee) : { collection: designee.collection, groupe: segmentsDeGroupe(designee.nom) };
    lieux.set(cleDeGroupe(collection, groupe), { collection, groupe });
  }
  return [...lieux.values()];
}
