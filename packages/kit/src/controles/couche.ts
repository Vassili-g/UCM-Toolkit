/**
 * Couches de référence que les liaisons d'un composant peuvent viser.
 *
 * Un layer lié à une variable de `components` suit le chemin UCM : c'est la cible de ses alias qui se juge (C20). Une couleur
 * ou une taille liée directement à une variable d'une autre collection saute le token du composant : C80, sans autre constat.
 * Une liaison que l'instance tient sans changement de son composant principal n'est jamais jugée, quelle que soit la sorte de l'instance
 * (Q-F3-8) : le composant principal en répond. Une surcharge posée par l'hôte l'est.
 * La typographie reste hors de cette règle : sa variable se juge sur sa collection, comme un token de `components`.
 */
import { ciblesAdmises, natureDuChamp, type Collection, type NatureDeCible } from '../referentiel/architecture.js';
import type { SegmentReconnu } from '../referentiel/grammaire.js';
import { collectionDuChampDeTypographie } from '../referentiel/reference.js';
import { collectionParCle, variableDuCatalogue, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import type { Constat } from './constat.js';
import { constatsDesLiaisonsSansEffetParEtapes, liaisonSansEffet } from './liaisonsSansEffet.js';
import { constatDuComposant, estUnePieceInterne, tenueParLaDependance, tokensDuComposantParEtapes } from './nommage.js';
import { constatsDeModele } from './propagation.js';
import { cheminDuRemplacant, estDistante, leModeTokensCorrigera, libraryDuToken, remplacantDeLAlias, valeurHorsEchelle } from './remplacantDAlias.js';
import type { LayerLu, LiaisonLue, ReleveDeComposant } from './releve.js';
import { contournementsDuTheme } from './structure.js';

/** Les cibles distinctes des alias d'une variable, dans tous ses modes ; une cible absente du catalogue n'est pas jugée. */
function* ciblesDesAlias(catalogue: CatalogueDeReference, variable: VariableDuCatalogue): Generator<void, VariableDuCatalogue[]> {
  const cibles = new Map<string, VariableDuCatalogue>();
  for (const valeur of Object.values(variable.valeurs ?? {})) {
    yield;
    if (!('alias' in valeur)) continue;
    const cible = variableDuCatalogue(catalogue, valeur.alias);
    if (cible !== 'absente') cibles.set(cible.cle, cible);
  }
  return [...cibles.values()];
}

/** Une famille de police vise la collection que la référence lui donne (`primitives`) ; les autres champs suivent les cibles de `components`. */
function admisesPourLeChamp(nature: NatureDeCible, champ: string): readonly Collection[] {
  const attendue = nature === 'typographie' ? collectionDuChampDeTypographie(champ) : 'typography';
  return attendue === 'typography' ? ciblesAdmises('components', nature) : [attendue];
}

/**
 * Une liaison qui saute le token du composant : une couleur ou une taille liée directement à une variable d'une collection reconnue qui n'est pas
 * `components` (C80). Les corrections de C80 et de C86 et la préparation des tokens la lisent par cette fonction, pour qu'une seule règle dise ce qui
 * sort du composant. `sansEffet` : une épaisseur ou un rayon qui ne dessine rien, que C93 retire.
 */
export function liaisonHorsDuComposant(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference, layer: LayerLu, liaison: LiaisonLue,
): { variable: VariableDuCatalogue; collection: CollectionDuCatalogue; nature: NatureDeCible; sansEffet: boolean } | undefined {
  if (liaison.provenance === 'composant-principal' || liaison.provenance === 'style') return undefined;
  const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
  if (variable === 'absente' || tenueParLaDependance(layer, liaison, variable.nom)) return undefined;
  const collection = collectionParCle(catalogue, variable.collection);
  if (!collection?.role || collection.role === 'components') return undefined;
  const nature = natureDuChamp(liaison.champ, variable.type);
  if (nature === 'typographie' || (variable.type !== 'COLOR' && variable.type !== 'FLOAT')) return undefined;
  return { variable, collection, nature, sansEffet: liaisonSansEffet(releve, layer, liaison) };
}

export function controlerCouches(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Constat[] {
  const calcul = controlerCouchesParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède entre variants, layers, liaisons et cibles d'alias sans changer l'ordre des constats. */
export function* controlerCouchesParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  if (estUnePieceInterne(releve)) return [];
  const constats: Constat[] = [];
  const aliasAccuses = new Map<string, { constat: Constat; variants: Set<string>; layers: Set<string>; calques: Set<string> }>();
  const roleDe = (variable: VariableDuCatalogue) => collectionParCle(catalogue, variable.collection);
  // C63 `theme` accuse déjà l'alias d'un token vers un `brands` à segment de mode, et propose le cran du thème : C20 s'y tait. Lu au premier alias vers `brands`.
  let dejaAccuses: ReadonlySet<string> | undefined;
  // La lecture des tokens du composant donne la propriété d'un token (`gap`, `padding-x`) ; lue au premier alias de dimension vers une primitive.
  let lectures: ReadonlyMap<string, readonly SegmentReconnu[]> | undefined;
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      yield;
      for (const liaison of layer.liaisons) {
        yield;
        if (liaison.provenance === 'composant-principal' || liaison.provenance === 'style') continue;
        const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
        if (variable === 'absente' || tenueParLaDependance(layer, liaison, variable.nom)) continue;
        const collection = roleDe(variable);
        if (!collection?.role) continue;
        const nature = natureDuChamp(liaison.champ, variable.type);
        const lieuDeBase = `${variant.id}:${layer.id}${liaison.surcharge ? `>${liaison.surcharge.id}` : ''}:${liaison.champ}:${liaison.indice ?? ''}${liaison.plage ? `:p${liaison.plage.debut}-${liaison.plage.fin}` : ''}`;
        if (liaisonHorsDuComposant(releve, catalogue, layer, liaison)) {
          // Une épaisseur ou un rayon qui ne dessine rien se retire (C93) : le token qu'il lie ne change aucun rendu.
          if (liaisonSansEffet(releve, layer, liaison)) continue;
          // La correction retrouve la liaison par son indice, sa plage et sa surcharge : ces faits la désignent exactement.
          const faits = {
            token: variable.nom, couche: collection.nom, champ: liaison.champ, calque: (liaison.surcharge ?? layer).nom,
            ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
            ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
            ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
          };
          constats.push(constatDuComposant('C80', nature === 'couleur' ? 'liaisons' : 'tailles', 'corriger', lieuDeBase, faits, [variant.id], [layer.id]));
          continue;
        }
        const admises = admisesPourLeChamp(nature, liaison.champ);
        const cibles = collection.role === 'components' ? yield* ciblesDesAlias(catalogue, variable) : [null];
        for (const cible of cibles) {
          yield;
          const couche = cible ? roleDe(cible) : collection;
          if (!couche?.role || admises.includes(couche.role)) continue;
          if (cible && couche.role === 'brands') {
            dejaAccuses ??= new Set((yield* contournementsDuTheme(releve, catalogue)).map((entree) => `${entree.variable.cle}\u0000${entree.cible.cle}`));
            if (dejaAccuses.has(`${variable.cle}\u0000${cible.cle}`)) continue;
          }
          const faits: Constat['faits'] = { token: variable.nom, couche: couche.nom, nature, admises: admises.join(','), ...(cible ? { cible: cible.nom } : {}) };
          if (cible && nature === 'dimension') {
            lectures ??= new Map((yield* tokensDuComposantParEtapes(releve, catalogue)).map((token) => [token.variable.cle, token.lecture]));
            const remplacant = remplacantDeLAlias(catalogue, variable, cible, lectures.get(variable.cle));
            if (remplacant) faits.remplacant = cheminDuRemplacant(catalogue, remplacant);
            // Un width ou un height hors de l'échelle de sizing garde sa valeur, écrite en dur dans le token.
            const enDur = remplacant ? undefined : valeurHorsEchelle(catalogue, variable, cible, lectures.get(variable.cle));
            if (enDur !== undefined) faits.enDur = enDur;
            // Le mode Tokens lit le nom sans les axes : la carte d'un token distant ne renvoie à lui que s'il corrigera ce token.
            if ((remplacant || enDur !== undefined) && leModeTokensCorrigera(catalogue, variable, cible, remplacant, enDur)) faits.modeTokens = 1;
          }
          // Un token distant se corrige dans le fichier de sa library : le fichier du composant n'écrit pas une variable distante.
          if (cible && estDistante(catalogue, variable)) {
            faits.distant = 1;
            const library = libraryDuToken(catalogue, variable);
            if (library) faits.library = library;
          }
          if (!cible) {
            constats.push(constatDuComposant('C20', 'liaisons', 'corriger', lieuDeBase, faits, [variant.id], [layer.id]));
            continue;
          }
          // Un alias se corrige une fois, dans la fenêtre Variables : son identifiant ne dépend ni du variant ni du layer lu en premier.
          const cle = `alias:${variable.cle}:${cible.cle}:${nature}:${faits.admises}`;
          const constat = constatDuComposant('C20', 'liaisons', 'corriger', cle, faits, [variant.id], [layer.id]);
          const calque = liaison.surcharge?.id ?? layer.id;
          const groupe = aliasAccuses.get(cle);
          if (groupe) {
            groupe.variants.add(variant.id);
            groupe.layers.add(layer.id);
            groupe.calques.add(calque);
          } else {
            aliasAccuses.set(cle, { constat, variants: new Set([variant.id]), layers: new Set([layer.id]), calques: new Set([calque]) });
            constats.push(constat);
          }
        }
      }
    }
  }
  yield;
  for (const { constat, variants, layers, calques } of aliasAccuses.values()) {
    yield;
    constat.variants = [...variants];
    constat.layers = [...layers];
    if (calques.size > 1) constat.faits.nombreDeCalques = calques.size;
  }
  const sansEffet = yield* constatsDesLiaisonsSansEffetParEtapes(releve);
  constats.push(...sansEffet);
  constats.push(...constatsDeModele(releve, catalogue));
  return constats;
}
