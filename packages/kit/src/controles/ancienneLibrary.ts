/**
 * C86 : un layer du composant est lié à une variable distante dont la collection n'appartient à aucune library activée dans le fichier.
 * Le designer modifie la library active, et le composant ne change pas.
 *
 * Une correction n'est proposée que sur une confiance complète : une seule variable des libraries actives, du type que le champ lié
 * reçoit, porte le même nom après deux lectures seulement (`nomSansCasseNiFamille`). Sans candidat, avec deux candidats, ou quand
 * Figma a refusé la liste d'une collection active, le constat reste sans correction.
 *
 * Le relevé ne dit pas le type de la variable liée : un champ de peinture reçoit une COLOR, un champ numérique une FLOAT, et Figma
 * refuse tout autre type sur ce champ. Un champ de texte à valeur textuelle ou à valeur composée (`fontFamily`, `lineHeight`)
 * n'a pas de type de candidat : son constat reste sans correction.
 */
import { natureDuChamp } from '../referentiel/architecture.js';
import type { CatalogueDeReference, LibrariesActives, VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction } from './constat.js';
import { constatDuComposant, estUnePieceInterne } from './nommage.js';
import type { LayerLu, LiaisonLue, ReleveDeComposant, VariantLu } from './releve.js';

/** Les segments de famille de couleurs ou de tailles que l'ancienne library écrit au pluriel et la nouvelle au singulier. */
const FAMILLES_AU_SINGULIER: Readonly<Record<string, string>> = { colors: 'color', sizes: 'size' };

/**
 * Le nom ramené à la forme qu'on compare : chaque segment en minuscules, puis `colors` lu `color` et `sizes` lu `size` quand le segment
 * entier est l'un d'eux. Aucune autre équivalence : ni synonyme, ni tiret, ni distance entre deux chaînes.
 */
export function nomSansCasseNiFamille(nom: string): string {
  return nom.split('/').map((segment) => {
    const bas = segment.toLowerCase();
    return FAMILLES_AU_SINGULIER[bas] ?? bas;
  }).join('/');
}

/** Les champs numériques que la réécriture sait lier : une dimension de layer, et la taille ou le poids de police. */
const CHAMPS_NUMERIQUES_DE_TEXTE: readonly string[] = ['fontSize', 'fontWeight', 'paragraphSpacing', 'paragraphIndent'];

/** Le type de la variable que ce champ reçoit, `null` quand l'écriture ne lie pas ce champ. */
function typeDuChamp(champ: string): VariableDuCatalogue['type'] | null {
  if (champ === 'fills' || champ === 'strokes') return 'COLOR';
  if (!/^[A-Za-z]+$/.test(champ)) return null;
  if (CHAMPS_NUMERIQUES_DE_TEXTE.includes(champ)) return 'FLOAT';
  return natureDuChamp(champ, '') === 'dimension' ? 'FLOAT' : null;
}

/** Une liaison que le layer pose lui-même, ou qu'une surcharge de l'hôte pose : ni celle qu'un composant principal ou un style porte. */
function estPoseeParLeLayer(liaison: LiaisonLue): boolean {
  return liaison.provenance !== 'composant-principal' && liaison.provenance !== 'style' && liaison.illisible !== true;
}

type VariableActive = LibrariesActives['variables'][number];

interface Index {
  readonly parNom: Map<string, VariableActive[]>;
  readonly cles: ReadonlySet<string>;
  readonly libraryDe: ReadonlyMap<string, string>;
  readonly toutesLues: boolean;
  /** Le nom de la library activée quand il n'y en a qu'une, sinon `null` : la phrase d'une carte sans correction n'a pas de nom à dire. */
  readonly uniqueLibrary: string | null;
}

function indexer(actives: LibrariesActives): Index {
  const parNom = new Map<string, VariableActive[]>();
  for (const variable of actives.variables) {
    const cle = nomSansCasseNiFamille(variable.nom);
    const memes = parNom.get(cle);
    if (memes) memes.push(variable); else parNom.set(cle, [variable]);
  }
  const libraries = new Set(actives.collections.map((collection) => collection.library));
  return {
    parNom,
    cles: new Set(actives.collections.map((collection) => collection.cle)),
    libraryDe: new Map(actives.collections.map((collection) => [collection.cle, collection.library] as const)),
    toutesLues: actives.collections.every((collection) => collection.lue),
    uniqueLibrary: libraries.size === 1 ? [...libraries][0] : null,
  };
}

function lieuDeLiaison(variant: VariantLu, layer: LayerLu, liaison: LiaisonLue): string {
  const plage = liaison.plage ? `${liaison.plage.debut}-${liaison.plage.fin}` : '';
  return `${variant.id}:${layer.id}${liaison.surcharge ? `>${liaison.surcharge.id}` : ''}:${liaison.champ}:${liaison.indice ?? ''}:${plage}`;
}

function correctionDe(constat: Constat, variant: VariantLu, layer: LayerLu, liaison: LiaisonLue, cible: { cle: string; nom: string }): Correction {
  return {
    id: constat.id, sorte: 'liaison',
    // Une liaison posée par une surcharge s'écrit sur le layer de l'instance qu'elle peint, comme les autres corrections de liaison.
    cible: { layer: liaison.surcharge?.id ?? layer.id, champ: liaison.champ, ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), ...(liaison.plage ? { plage: liaison.plage } : {}), variable: liaison.variable.cle },
    avant: liaison.variable.nom, apres: { cle: cible.cle, nom: cible.nom },
    // Aucune règle écrite à dire : l'écriture compare `avant` au nom de la variable encore liée.
    aRelire: { axes: { ...variant.valeurs }, regle: 'La variable de même nom de la library active, sans tenir compte de la casse ni du pluriel de Colors et Sizes.', avant: liaison.variable.nom },
  };
}

export function controlerLesLibrariesAnciennes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Constat[] {
  const calcul = controlerLesLibrariesAnciennesParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède après chaque liaison lue. */
export function* controlerLesLibrariesAnciennesParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  const actives = catalogue.librariesActives;
  if (!actives || estUnePieceInterne(releve)) return [];
  const constats: Constat[] = [];
  let index: Index | undefined;
  /** Le résultat par nom ancien et par type : un composant lie la même variable des centaines de fois. */
  const candidats = new Map<string, VariableActive[]>();
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      const plages = layer.texte?.plages ?? [];
      const plageEntiere = plages.length === 1 && plages[0].debut === 0 ? plages[0] : undefined;
      for (const liaison of layer.liaisons) {
        yield;
        if (plageEntiere && liaison.plage?.debut === 0 && liaison.plage.fin === plageEntiere.fin && !liaison.surcharge
          && layer.liaisons.some((directe) => !directe.plage && !directe.surcharge && estPoseeParLeLayer(directe)
            && directe.porteur === liaison.porteur && directe.champ === liaison.champ && directe.indice === liaison.indice
            && directe.variable.id === liaison.variable.id && directe.variable.cle === liaison.variable.cle)) continue;
        const { variable } = liaison;
        if (!estPoseeParLeLayer(liaison) || !variable.distante || !variable.collectionCle) continue;
        index ??= indexer(actives);
        if (index.cles.has(variable.collectionCle)) continue;
        const type = typeDuChamp(liaison.champ);
        let proposes: VariableActive[] = [];
        if (type !== null) {
          const memoire = `${type}\u0000${variable.nom}`;
          let connus = candidats.get(memoire);
          if (!connus) {
            connus = (index.parNom.get(nomSansCasseNiFamille(variable.nom)) ?? []).filter((candidat) => candidat.type === type);
            candidats.set(memoire, connus);
          }
          proposes = connus;
        }
        const candidat = index.toutesLues && proposes.length === 1 ? proposes[0] : null;
        const library = candidat ? index.libraryDe.get(candidat.collection) ?? null : index.uniqueLibrary;
        const faits: Constat['faits'] = {
          ancienne: variable.nom, cleVariable: variable.cle, champ: liaison.champ, calque: (liaison.surcharge ?? layer).nom,
          ...(!candidat ? { motifRemplacement: !index.toutesLues ? 'inventaire-incomplet' : proposes.length > 1 ? 'plusieurs-candidats' : 'aucun-candidat' } : {}),
          ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
          ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
          ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
          ...(library === null ? {} : { library }),
        };
        const constat = constatDuComposant('C86', 'liaisons', 'corriger', lieuDeLiaison(variant, layer, liaison), faits, [variant.id], [layer.id]);
        constats.push(candidat ? { ...constat, correction: correctionDe(constat, variant, layer, liaison, candidat) } : constat);
      }
    }
  }
  return constats;
}
