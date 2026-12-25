/**
 * Le calcul de renommage que partagent UCM Architect et UCM Palettes : pour un inventaire et les règles de nommage
 * du fichier, les noms que le lexique du kit donne, après le contrôle des chemins publiés. Les deux plugins l'appellent
 * avec les mêmes entrées (tous les noms locaux du fichier, les mêmes règles, les mêmes noms non renommables) et
 * obtiennent donc les mêmes noms. Le calcul est idempotent : appliqué à ses propres résultats, il ne renomme rien. Cela
 * tient à l'index du kit, qui résout la cible d'un terme personnalisé vers sa forme terminale et refuse les cycles
 * (`ConflitDeVocabulaire`) ; avec des conflits dans l'index, le calcul ne le promet plus.
 *
 * Les questions de vocabulaire et les collections que le fichier renomme restent à UCM Architect, qui s'insère
 * avant le contrôle des chemins par `ajuster`.
 *
 * Le moteur est celui du kit ; un test peut en passer un autre pour compter ses appels.
 *
 * Après une modification : relancer `npm test`, relancer les tests de Nomenclature et de Palettes, et changer la version du kit.
 */
import type { Convention, ConventionsParCategorie } from '../referentiel/conventions.js';
import type { ConflitDeVocabulaire, IndexDuVocabulaire, Lexique, ResultatDuLexique } from '../referentiel/harmonisation.js';
import { commencerLexique, normaliserParEtapes } from '../referentiel/lexique.js';
import { indexerVocabulaire } from '../referentiel/vocabulaire-du-fichier.js';
import type { EcritureChoisie, ReglesPourLeCalcul } from '../protocoles/nommage.js';
import { sansAccent, tokenCssVariable } from '../format/names.js';
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import { cheminsEnConflit, inventairePublie, type CollisionDeChemin } from './chemins-publies.js';
import { estProtegee, type Inventaire, type OptionsDeProtection } from './inventaire.js';

export interface MoteurDeNommage {
  readonly commencerLexique: typeof commencerLexique;
  readonly indexerVocabulaire: typeof indexerVocabulaire;
  readonly normaliserParEtapes: typeof normaliserParEtapes;
}
export const moteurDeNommageDuKit: MoteurDeNommage = { commencerLexique, indexerVocabulaire, normaliserParEtapes };

const CONVENTION_NEUTRE: Convention = { casse: 'inchangee', separateur: 'inchange' };

export const estHorsUcm = (architecture: string | null | undefined): boolean => architecture === 'libre' || architecture === 'absente';

/** L'écriture du fichier ; à défaut, celle que les noms du lexique emploient le plus, ou la neutre. */
export const ecritureEffective = (regles: Pick<ReglesPourLeCalcul, 'ecriture' | 'architecture'>, lexique: Lexique): EcritureChoisie =>
  regles.ecriture ?? {
    groupes: estHorsUcm(regles.architecture) ? CONVENTION_NEUTRE : lexique.detection.groupes.dominante ?? CONVENTION_NEUTRE,
    variables: estHorsUcm(regles.architecture) ? CONVENTION_NEUTRE : lexique.detection.variables.dominante ?? CONVENTION_NEUTRE,
  };
/** Décision UCM : les collections s'écrivent en PascalCase. */
export const CONVENTION_DES_COLLECTIONS: Convention = { casse: 'PascalCase', separateur: 'camelCase' };

export const conventionsDe = (ecriture: EcritureChoisie, libre = false): ConventionsParCategorie => ({
  groupes: ecriture.groupes,
  variables: ecriture.variables,
  collections: libre ? ecriture.collections ?? CONVENTION_NEUTRE : CONVENTION_DES_COLLECTIONS,
});

/** Les entrées que le calcul lit : celles des collections non exclues. */
export function entreesRetenues(inventaire: Inventaire, collectionsExclues: readonly string[]): Inventaire['entrees'] {
  const exclues = new Set(collectionsExclues);
  return inventaire.entrees.filter((entree) => !exclues.has(entree.cible.collectionId));
}

/**
 * Les identifiants des noms que le calcul ne renomme pas : les entrées non renommables et celles qu'UCM Palettes protège
 * (`estProtegee`). Sans `palettesLibres`, la protection de Palettes reste.
 */
export function idsNonRenommables(inventaire: Inventaire, collectionsExclues: readonly string[], protection: OptionsDeProtection = {}): string[] {
  return entreesRetenues(inventaire, collectionsExclues).filter((entree) => !entree.renommable || estProtegee(entree, protection)).map((entree) => entree.nom.id);
}

/**
 * Retire des renommages ceux qui feraient disparaître un token de `tokens.json` : un chemin égal à celui d'une autre variable,
 * ou le groupe d'un autre chemin. Le contrôle porte sur tout l'inventaire, collections exclues comprises. Chaque renommage retiré
 * devient une collision qui garde son motif ; les collisions du kit restent telles quelles.
 */
export function avecLesCheminsPublies(inventaire: Inventaire, resultat: ResultatDuLexique): ResultatDuLexique {
  if (resultat.renommages.length === 0) return resultat;
  const enCause = cheminsEnConflit(inventairePublie(inventaire, (entree) => entree.nom.id), new Map(resultat.renommages.map((renommage) => [renommage.id, renommage.nouveauNom])));
  if (enCause.length === 0) return resultat;
  const renommages = new Map(resultat.renommages.map((renommage) => [renommage.id, renommage]));
  const collisions: CollisionDeChemin[] = enCause.map(({ id, motif, apres, autre }) => {
    const renommage = renommages.get(id)!;
    return { categorie: renommage.categorie, portee: renommage.portee, nom: renommage.nouveauNom, ids: [id], motif, apres, autre };
  });
  const retires = new Set(enCause.map(({ id }) => id));
  return { renommages: resultat.renommages.filter((renommage) => !retires.has(renommage.id)), collisions: [...resultat.collisions, ...collisions] };
}

export interface OptionsDeNommage {
  readonly moteur?: MoteurDeNommage;
  /** Transforme le résultat du lexique avant le contrôle des chemins ; UCM Architect y ajoute les collections qu'il renomme. */
  readonly ajuster?: (lexique: Lexique, brut: ResultatDuLexique) => ResultatDuLexique;
}

export interface NomsSelonLesRegles {
  readonly nomsPublies: readonly NomPublie[];
  readonly lexique: Lexique;
  readonly indexation: { readonly index: IndexDuVocabulaire; readonly conflits: readonly ConflitDeVocabulaire[] };
  readonly ecriture: EcritureChoisie;
  /** Le résultat du lexique, avant `ajuster` et le contrôle des chemins. */
  readonly brut: ResultatDuLexique;
  /** Les renommages après `ajuster` et le contrôle des chemins publiés. */
  readonly resultat: ResultatDuLexique;
}

/**
 * Compose le calcul : le lexique des entrées non exclues, le vocabulaire indexé, l'écriture, la normalisation puis le contrôle
 * des chemins publiés. Le générateur cède à chaque tranche du kit, pour qu'un plugin puisse mener le calcul sans bloquer.
 *
 * @param nonRenommables les identifiants de noms que le calcul laisse tels quels ; ils figent aussi leurs dossiers.
 */
export function* nomsSelonLesRegles(
  inventaire: Inventaire,
  regles: ReglesPourLeCalcul,
  nonRenommables: readonly string[],
  options: OptionsDeNommage = {},
): Generator<void, NomsSelonLesRegles> {
  const moteur = options.moteur ?? moteurDeNommageDuKit;
  const preparation = moteur.commencerLexique({ ordinaires: new Set(regles.ordinaires) });
  preparation.ajouter(entreesRetenues(inventaire, regles.collectionsExclues).map((entree) => entree.nom));
  const lexique = yield* preparation.terminer();
  const libre = estHorsUcm(regles.architecture);
  const indexation = moteur.indexerVocabulaire({ ...regles.vocabulaire, ...(libre ? { sansUcm: true } : {}) });
  const ecriture = ecritureEffective(regles, lexique);
  const brut = yield* moteur.normaliserParEtapes(lexique, conventionsDe(ecriture, libre), indexation.index, { nonRenommables });
  const resultat = avecLesCheminsPublies(inventaire, options.ajuster ? options.ajuster(lexique, brut) : brut);
  const nomsPublies = libre && ecriture.signalerNomsPublies ? nomsChangesALaPublication(inventaire) : [];
  return { lexique, indexation, ecriture, brut, resultat, nomsPublies };
}

/**
 * Un nom que la publication change. `propose` est un nom que la publication laisse tel quel et qui garde le même nom CSS :
 * il n'existe que pour la sorte `caracteres`, seulement s'il est unique dans la collection, et jamais quand une lettre
 * publiée n'a pas d'équivalent dans `[a-z0-9]` (`œ`, une lettre non latine).
 */
export interface NomPublie { readonly id: string; readonly nom: string; readonly publie: string; readonly sorte: 'caracteres' | 'forme'; readonly propose?: string }

/**
 * Le nom sans caractère hors de `[a-z0-9_-]`, segment par segment (le `/` reste) : chaque suite de caractères refusés devient un
 * tiret, les tirets répétés se fusionnent, ceux de bord tombent. Les accents et les majuscules suivent la publication (`sansAccent`,
 * minuscules). Seule la classe de caractères compte, aucun mot n'est lu. `undefined` si un segment ne garde aucun caractère.
 */
export function nomCompatible(nom: string): string | undefined {
  const segments = nom.split('/').map((segment) => sansAccent(segment).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, ''));
  return segments.every((segment) => segment !== '') ? segments.join('/') : undefined;
}

/** Le nom CSS vient du même calcul que la feuille publiée. */
export function nomsChangesALaPublication(inventaire: Inventaire): NomPublie[] {
  const collections = new Map(inventaire.entrees.filter(entree => entree.cible.type === 'collection').map(entree => [entree.cible.collectionId, entree.nom.nom]));
  const occupes = new Set(inventaire.entrees.flatMap(({ nom, cible }) => cible.type === 'variable' ? [JSON.stringify([cible.collectionId, nom.nom])] : []));
  const changements = inventaire.entrees.flatMap(({ nom, cible }) => {
    if (cible.type !== 'variable') return [];
    const chemin = nom.nom.replace(/\//g, '-');
    const publie = tokenCssVariable(joinTokenPath(collections.get(cible.collectionId) ?? '', nom.nom));
    return tokenCssVariable(chemin) === `--${chemin.toLowerCase()}` ? [] : [{ id: nom.id, nom: nom.nom, collectionId: cible.collectionId, publie, sorte: nom.nom.split('/').some(segment => /[^A-Za-z0-9_-]/.test(segment)) ? 'caracteres' as const : 'forme' as const }];
  });
  const propositions = changements.map(({ nom, collectionId, publie, sorte }) => {
    const propose = sorte === 'caracteres' ? nomCompatible(nom) : undefined;
    return propose !== undefined && tokenCssVariable(joinTokenPath(collections.get(collectionId) ?? '', propose)) === publie ? propose : undefined;
  });
  const comptes = new Map<string, number>();
  changements.forEach(({ collectionId }, rang) => { const cle = JSON.stringify([collectionId, propositions[rang]]); comptes.set(cle, (comptes.get(cle) ?? 0) + 1); });
  const publies = changements.map(({ collectionId: _, ...nom }, rang): NomPublie => {
    const propose = propositions[rang];
    const cle = JSON.stringify([changements[rang].collectionId, propose]);
    return propose !== undefined && comptes.get(cle) === 1 && !occupes.has(cle) ? { ...nom, propose } : nom;
  });
  return [...publies.filter(nom => nom.sorte === 'caracteres'), ...publies.filter(nom => nom.sorte === 'forme')];
}

/** Le même calcul, mené d'une traite : UCM Palettes l'appelle au moment d'écrire, où aucune tranche n'est à céder. */
export function nomsSelonLesReglesSync(
  inventaire: Inventaire,
  regles: ReglesPourLeCalcul,
  nonRenommables: readonly string[],
  options: OptionsDeNommage = {},
): NomsSelonLesRegles {
  const calcul = nomsSelonLesRegles(inventaire, regles, nonRenommables, options);
  for (;;) {
    const etape = calcul.next();
    if (etape.done) return etape.value;
  }
}
