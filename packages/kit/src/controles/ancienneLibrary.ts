/**
 * C86 : un layer lie une variable d'une library désactivée, ou retirée de la liste complète d'une collection encore activée.
 * Les variants des pièces internes de l'hôte suivent le même contrôle. Une variable retirée sans remplaçant de même nom passe aux tokens du composant.
 * Le designer modifie la library active, et le composant ne change pas.
 * En structure libre, seul le chemin littéral de même type dans la library retenue est candidat. Sa valeur doit garder le dessin du
 * calque. Plusieurs candidats donnent une question. Les replis et la contrainte de collection UCM ne s'appliquent pas.
 *
 * Une correction n'est proposée que sur une confiance complète : une seule variable des libraries actives, du type que le champ lié
 * reçoit, porte le même nom après la lecture de `nomSansCasseNiFamille` (casse et formes tolérées du vocabulaire du kit). Sans
 * candidat, avec deux candidats, ou quand Figma a refusé la liste d'une collection active, le constat reste sans correction.
 *
 * Sans candidat par le nom, une question à un candidat (jamais cochée) se pose quand une seule variable des libraries actives, du type
 * du champ, du même groupe (le nom lu sans son dernier segment), liée nulle part dans le composant, vaut ce que le layer rend dans le mode
 * du variant. Une valeur du layer ou d'un candidat qui ne se lit pas ne pose aucune question.
 *
 * Une épaisseur de contour lie souvent un nom ancien sans suffixe (`Stroke/Outline`) quand la référence UCM nomme `stroke/outline-weight` :
 * sans candidat de même nom, la variable active qui porte le nom ancien suivi de `-weight` reçoit la correction si elle est la seule, si son nom
 * est un chemin de `layout` dans la référence et si sa valeur égale celle du layer.
 *
 * Le relevé ne dit pas le type de la variable liée : un champ de peinture reçoit une COLOR, un champ numérique une FLOAT, et Figma
 * refuse tout autre type sur ce champ. Un champ de texte à valeur textuelle ou à valeur composée (`fontFamily`, `lineHeight`)
 * n'a pas de type de candidat : son constat reste sans correction.
 *
 * Un layer de composant ne se lie qu'aux tokens de son composant : un remplaçant qui vit dans une collection reconnue autre que `components`
 * (`layout`, le thème) n'est jamais proposé, sinon C80 accuserait aussitôt la liaison corrigée. Le constat garde alors la clé et le nom du
 * remplaçant (`cleCible`, `cibleNom`, `couche`) : `proposerLesCorrections` cherche le token du composant, et la préparation crée le token qui l'aliase.
 */
import { versOctet, versRgb8 } from '../emplois/couleur.js';
import { natureDuChamp, REGISTRES_ARCHITECTURE } from '../referentiel/architecture.js';
import { ECHELLES_DE_REFERENCE } from '../referentiel/reference.js';
import { IDENTIFIANT_DES_FORMES_TOLEREES } from '../referentiel/vocabulaire.js';
import { combinaisonDuLayer, couleurDeLiaison } from './accessibilite.js';
import { candidatDeLongueur, EGALITE_EN_PIXELS } from './candidatsDeLongueur.js';
import { collectionDuCatalogue, collectionParCle, variableDuCatalogue, variableRetireeDeLibrary, type CatalogueDeReference, type LibrariesActives, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction } from './constat.js';
import { liaisonSansEffet } from './liaisonsSansEffet.js';
import { constatDuComposant, estUnePieceInterne } from './nommage.js';
import { scopeAdmetLeChamp } from './portees.js';
import { variantsDuReleve, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from './releve.js';

const IDENTIFIANTS_LUS = new Map([
  ...REGISTRES_ARCHITECTURE.flatMap(registre => registre.termes.flatMap(terme => (terme.toleres ?? []).map(forme => [forme, terme.id] as const))),
  ...IDENTIFIANT_DES_FORMES_TOLEREES,
]);

/** Les formes tolérées, de la plus longue à la plus courte : `border-radius` se teste avant `border`. */
const FORMES_TOLEREES = [...IDENTIFIANTS_LUS.keys()].sort((a, b) => b.length - a.length);

/** Un segment lu : entier, une forme tolérée vaut son identifiant ; composé, une forme tolérée en tête suivie de `-` vaut aussi son identifiant. */
function segmentLu(segment: string): string {
  const bas = segment.toLowerCase();
  const entier = IDENTIFIANTS_LUS.get(bas);
  if (entier !== undefined) return entier;
  const tete = FORMES_TOLEREES.find((forme) => bas.startsWith(`${forme}-`));
  return tete === undefined ? bas : `${IDENTIFIANTS_LUS.get(tete)}${bas.slice(tete.length)}`;
}

/**
 * Le nom ramené à la forme qu'on compare : chaque segment en minuscules, puis lu comme l'identifiant des registres du vocabulaire et de l'architecture
 * dont il est une forme tolérée (`colors` → `color`, `error` → `danger`, `border-radius-tag` → `radius-tag`). Aucune autre équivalence :
 * ni synonyme non écrit, ni tiret, ni distance entre deux chaînes.
 */
export function nomSansCasseNiFamille(nom: string): string {
  return nom.split('/').map(segmentLu).join('/');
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
  /** Les variables actives par groupe : le nom lu sans son dernier segment. */
  readonly parGroupe: Map<string, VariableActive[]>;
  readonly cles: ReadonlySet<string>;
  readonly libraryDe: ReadonlyMap<string, string>;
  readonly toutesLues: boolean;
  /** Le nom de la library activée quand il n'y en a qu'une, sinon `null` : la phrase d'une carte sans correction n'a pas de nom à dire. */
  readonly uniqueLibrary: string | null;
}

const groupeDe = (nomLu: string): string => nomLu.split('/').slice(0, -1).join('/');

function indexer(actives: LibrariesActives, catalogue: CatalogueDeReference): Index {
  const libre = catalogue.architecture === 'libre';
  const collections = libre ? actives.collections.filter(({ library }) => library === catalogue.library?.nom) : actives.collections;
  const clesCibles = new Set(collections.map(({ cle }) => cle));
  const parNom = new Map<string, VariableActive[]>();
  const parGroupe = new Map<string, VariableActive[]>();
  const ranger = (carte: Map<string, VariableActive[]>, cle: string, variable: VariableActive): void => {
    const memes = carte.get(cle);
    if (memes) memes.push(variable); else carte.set(cle, [variable]);
  };
  for (const variable of actives.variables) {
    if (libre && !clesCibles.has(variable.collection)) continue;
    const lu = libre ? variable.nom : nomSansCasseNiFamille(variable.nom);
    ranger(parNom, lu, variable);
    ranger(parGroupe, groupeDe(lu), variable);
  }
  const libraries = new Set(collections.map((collection) => collection.library));
  return {
    parNom, parGroupe,
    cles: new Set(actives.collections.map((collection) => collection.cle)),
    libraryDe: new Map(actives.collections.map((collection) => [collection.cle, collection.library] as const)),
    toutesLues: (!libre || collections.length > 0) && collections.every((collection) => collection.lue),
    uniqueLibrary: libraries.size === 1 ? [...libraries][0] : null,
  };
}

/** La liaison d'une plage qui couvre tout le texte double la liaison directe du layer : une seule des deux compte. */
function doublonDePlage(layer: LayerLu, liaison: LiaisonLue, plageEntiere: { debut: number; fin: number } | undefined): boolean {
  return plageEntiere !== undefined && liaison.plage?.debut === 0 && liaison.plage.fin === plageEntiere.fin && !liaison.surcharge
    && layer.liaisons.some((directe) => !directe.plage && !directe.surcharge && estPoseeParLeLayer(directe)
      && directe.porteur === liaison.porteur && directe.champ === liaison.champ && directe.indice === liaison.indice
      && directe.variable.id === liaison.variable.id && directe.variable.cle === liaison.variable.cle);
}

/** Les clés de toutes les variables que le relevé lie, quel qu'en soit le layer : un candidat de repli n'en fait pas partie. */
function liaisonsDuReleve(releve: ReleveDeComposant): ReadonlySet<string> {
  const cles = new Set<string>();
  for (const variant of variantsDuReleve(releve)) {
    for (const layer of [...variant.layers, ...(variant.dansInstances ?? [])]) {
      for (const liaison of layer.liaisons) cles.add(liaison.variable.cle);
      for (const plage of layer.texte?.plages ?? []) for (const liaison of plage.liaisons) cles.add(liaison.variable.cle);
    }
  }
  return cles;
}

/** Les variables actives de même type, du même groupe que l'ancienne, liées nulle part dans le relevé. */
function candidatsDuGroupe(index: Index, utilisees: ReadonlySet<string>, ancienne: string, type: VariableDuCatalogue['type']): VariableActive[] {
  return (index.parGroupe.get(groupeDe(nomSansCasseNiFamille(ancienne))) ?? []).filter((candidat) => candidat.type === type && !utilisees.has(candidat.cle));
}

const memeCouleur = (a: { r: number; g: number; b: number; a?: number }, b: { r: number; g: number; b: number; a?: number }): boolean => {
  const [ar, ag, ab] = versRgb8(a);
  const [br, bg, bb] = versRgb8(b);
  return ar === br && ag === bg && ab === bb && versOctet(a.a ?? 1) === versOctet(b.a ?? 1);
};

/** La peinture que la liaison pose, lue sur le layer (ou sur le calque qu'une surcharge peint) ; `undefined` si elle ne se lit pas. */
function couleurDuLayer(layer: LayerLu, liaison: LiaisonLue): { r: number; g: number; b: number; a: number } | undefined {
  const champ = liaison.champ === 'strokes' ? 'strokes' : 'fills';
  const peintures = liaison.surcharge ? liaison.surcharge.peintures
    : liaison.plage ? layer.texte?.plages.find((plage) => plage.debut === liaison.plage?.debut && plage.fin === liaison.plage.fin)?.peintures : layer.peintures;
  const peinture = peintures?.find((entree) => entree.champ === champ && entree.indice === (liaison.indice ?? 0));
  return peinture && peinture.type === 'SOLID' && peinture.visible ? peinture.couleur : undefined;
}

/** La longueur que le champ porte sur le layer, `undefined` pour un champ que le relevé ne lit pas ou une surcharge dont il ne lit que la bordure. */
export function longueurDuLayer(layer: LayerLu, liaison: LiaisonLue): number | undefined {
  const { champ } = liaison;
  if (liaison.surcharge) return champ.startsWith('stroke') && champ.endsWith('Weight') ? liaison.surcharge.strokeWeight : undefined;
  const rayons = layer.rayons;
  switch (champ) {
    case 'width': return layer.dimensions.largeur;
    case 'height': return layer.dimensions.hauteur;
    // Figma lie les quatre côtés un par un ; le relevé ne garde `strokeWeight` que si les quatre côtés sont égaux.
    case 'strokeWeight': case 'strokeTopWeight': case 'strokeRightWeight': case 'strokeBottomWeight': case 'strokeLeftWeight': return layer.strokeWeight;
    case 'topLeftRadius': return rayons?.[0];
    case 'topRightRadius': return rayons?.[1];
    case 'bottomRightRadius': return rayons?.[2];
    case 'bottomLeftRadius': return rayons?.[3];
    case 'cornerRadius': return rayons && rayons.every((rayon) => rayon === rayons[0]) ? rayons[0] : undefined;
    case 'fontSize': case 'fontWeight': {
      const plage = liaison.plage ? layer.texte?.plages.find((entree) => entree.debut === liaison.plage?.debut && entree.fin === liaison.plage.fin) : layer.texte?.plages[0];
      return plage?.[champ];
    }
    default: return undefined;
  }
}

type Verdict = 'egale' | 'differe' | 'illisible';

/**
 * Ce candidat vaut-il ce que le layer rend ? Le mode d'une collection est celui que le layer subit (`combinaisonDuLayer` : les modes qu'il
 * pose ou que ses ancêtres posent), sinon celui du variant, sinon le premier, comme la mesure du contraste.
 */
export function verdictDeLaValeur(catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu, liaison: LiaisonLue, candidat: VariableActive): Verdict {
  const variable = variableDuCatalogue(catalogue, candidat.cle);
  if (variable === 'absente' || variable.etat !== 'presente' || variable.valeurs === undefined) return 'illisible';
  const combinaison = combinaisonDuLayer(variant, layer, { modes: new Map(), etiquette: '' }, catalogue);
  if (candidat.type === 'COLOR') {
    const vue = couleurDuLayer(layer, liaison);
    const proposee = couleurDeLiaison(catalogue, variant, combinaison, candidat.cle);
    if (!vue || proposee === 'mode-illisible') return 'illisible';
    return memeCouleur(vue, proposee) ? 'egale' : 'differe';
  }
  const vue = longueurDuLayer(layer, liaison);
  const collection = collectionDuCatalogue(catalogue, variable.collection);
  if (vue === undefined || collection === 'absente') return 'illisible';
  const brut = variant.modesEffectifs[collection.cle] ?? variant.modesEffectifs[collection.nom];
  const mode = combinaison.modes.get(collection.cle) ?? collection.modes.find((entree) => entree.id === brut || entree.nom === brut)?.id ?? collection.modes[0]?.id;
  const proposee = mode === undefined ? undefined : candidatDeLongueur(catalogue, variable).parMode[mode];
  if (proposee === undefined) return 'illisible';
  return Math.abs(proposee - vue) <= EGALITE_EN_PIXELS + 1e-9 ? 'egale' : 'differe';
}

const SUFFIXE_DE_POIDS = '-weight';

/** Les chemins de `layout` de la référence UCM, lus comme les noms de la library active. */
const CHEMINS_DE_LAYOUT: ReadonlySet<string> = new Set(ECHELLES_DE_REFERENCE.layout.map((entree) => nomSansCasseNiFamille(entree.chemin)));

/** Les variables actives du type du champ qui portent le nom ancien suivi de `-weight`, quand ce nom est un chemin de la référence. */
function candidatsAuSuffixe(index: Index, ancienne: string, type: VariableDuCatalogue['type']): VariableActive[] {
  const nom = `${nomSansCasseNiFamille(ancienne)}${SUFFIXE_DE_POIDS}`;
  return CHEMINS_DE_LAYOUT.has(nom) ? (index.parNom.get(nom) ?? []).filter((candidat) => candidat.type === type) : [];
}

/** Le seul candidat au suffixe `-weight` dont la valeur égale celle du layer, sinon `null`. */
function candidatAuSuffixe(index: Index, catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu, liaison: LiaisonLue, type: VariableDuCatalogue['type']): VariableActive | null {
  const seuls = candidatsAuSuffixe(index, liaison.variable.nom, type);
  return seuls.length === 1 && verdictDeLaValeur(catalogue, variant, layer, liaison, seuls[0]) === 'egale' ? seuls[0] : null;
}

/**
 * Le seul candidat de repli de cette liaison, sinon `null`. Un candidat dont la valeur ne se lit pas, ou une valeur du layer qui
 * ne se lit pas, retire la question : le plugin ne devine pas.
 */
function candidatDeRepli(
  index: Index, utilisees: ReadonlySet<string>, catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu, liaison: LiaisonLue, type: VariableDuCatalogue['type'],
): VariableActive | null {
  const egaux: VariableActive[] = [];
  for (const candidat of candidatsDuGroupe(index, utilisees, liaison.variable.nom, type)) {
    const verdict = verdictDeLaValeur(catalogue, variant, layer, liaison, candidat);
    if (verdict === 'illisible') return null;
    if (verdict === 'egale') egaux.push(candidat);
  }
  return egaux.length === 1 ? egaux[0] : null;
}

/**
 * Les clés des variables actives que C86 peut proposer en repli, ou par chemin littéral en structure libre, chargées ou non. Une analyse qui lit une library en charge
 * les valeurs avec celles des liaisons : sans elles, `candidatDeRepli` ne lit aucune valeur et ne pose aucune question.
 */
export function clesDesCandidatsDeRepliDeLAncienneLibrary(releve: ReleveDeComposant, catalogue: CatalogueDeReference): string[] {
  // Une pièce interne ne porte aucun constat C86 : ses clés se chargent pour rien, mais `estUnePieceInterne` lit `releve.jeu`, que la mesure d'analyse compte.
  const actives = catalogue.librariesActives;
  if (!actives) return [];
  const index = indexer(actives, catalogue);
  if (!index.toutesLues) return [];
  const cles = new Set<string>();
  let utilisees: ReadonlySet<string> | undefined;
  for (const { liaison: { variable, champ } } of liaisonsDistantesQuiDessinent(releve)) {
    if (index.cles.has(variable.collectionCle!) && (catalogue.architecture !== 'libre' || !variableRetireeDeLibrary(actives, { cle: variable.cle, collection: variable.collectionCle! }))) continue;
    const type = typeDuChamp(champ);
    if (type === null) continue;
    if (catalogue.architecture === 'libre') {
      for (const candidat of index.parNom.get(variable.nom) ?? []) if (candidat.type === type) cles.add(candidat.cle);
      continue;
    }
    if ((index.parNom.get(nomSansCasseNiFamille(variable.nom)) ?? []).some((candidat) => candidat.type === type)) continue;
    for (const candidat of candidatsAuSuffixe(index, variable.nom, type)) cles.add(candidat.cle);
    for (const candidat of candidatsDuGroupe(index, utilisees ??= liaisonsDuReleve(releve), variable.nom, type)) cles.add(candidat.cle);
  }
  return [...cles];
}

/** Les liaisons qu'un layer pose lui-même vers une variable distante de collection connue et qui dessinent, une fois par plage entière. */
function liaisonsDistantesQuiDessinent(releve: ReleveDeComposant): { variant: VariantLu; layer: LayerLu; liaison: LiaisonLue }[] {
  const liaisons: { variant: VariantLu; layer: LayerLu; liaison: LiaisonLue }[] = [];
  for (const variant of variantsDuReleve(releve)) {
    for (const layer of variant.layers) {
      const plages = layer.texte?.plages ?? [];
      const plageEntiere = plages.length === 1 && plages[0].debut === 0 ? plages[0] : undefined;
      for (const liaison of layer.liaisons) {
        const { variable } = liaison;
        if (doublonDePlage(layer, liaison, plageEntiere) || !estPoseeParLeLayer(liaison) || !variable.distante || !variable.collectionCle) continue;
        if (!liaisonSansEffet(releve, layer, liaison)) liaisons.push({ variant, layer, liaison });
      }
    }
  }
  return liaisons;
}

/**
 * Les liaisons de peinture que C86 peut reprendre par un token du composant de même valeur : une variable distante dont la collection n'est
 * pas celle du catalogue lu, et qui peint un calque visible. Un sur-ensemble des C86 sans remplaçant (le catalogue lu ne dit pas les libraries
 * actives) : `corrigerParUnTokenDuComposant` en cherche les candidats, donc `clesDesTokensDeCouleurAttendus` en charge les valeurs.
 */
export function liaisonsDePeintureDUneLibraryAbsente(releve: ReleveDeComposant, catalogue: CatalogueDeReference): { variant: VariantLu; layer: LayerLu; liaison: LiaisonLue }[] {
  const presentes = new Set(catalogue.collections.map((collection) => collection.cle));
  return liaisonsDistantesQuiDessinent(releve).filter(({ liaison }) => typeDuChamp(liaison.champ) === 'COLOR' && !presentes.has(liaison.variable.collectionCle!));
}

/** Ce remplaçant vit-il hors de `components` ? Une collection que le catalogue ne reconnaît pas (fichier libre) ne retient rien. */
function sortDuComposant(catalogue: CatalogueDeReference, candidat: VariableActive, champ: string): boolean {
  const role = collectionParCle(catalogue, candidat.collection)?.role;
  return role !== undefined && role !== null && role !== 'components' && natureDuChamp(champ, candidat.type) !== 'typographie';
}

function lieuDeLiaison(variant: VariantLu, layer: LayerLu, liaison: LiaisonLue): string {
  const plage = liaison.plage ? `${liaison.plage.debut}-${liaison.plage.fin}` : '';
  return `${variant.id}:${layer.id}${liaison.surcharge ? `>${liaison.surcharge.id}` : ''}:${liaison.champ}:${liaison.indice ?? ''}:${plage}`;
}

const REGLE_DU_MEME_NOM = 'La variable de même nom de la library active, sans tenir compte de la casse, du pluriel de Colors et Sizes ni des formes que le vocabulaire UCM tolère (Error pour Danger, Border-radius pour Radius).';
const REGLE_DU_CHEMIN_LITERAL = 'La variable de la library choisie porte le même chemin littéral et le même type. Sa valeur vérifiée garde le dessin du calque.';
const REGLE_DU_SUFFIXE = 'La variable de la library active qui porte le nom ancien suivi de -weight, chemin de la référence UCM, à la même valeur.';

function correctionDe(constat: Constat, variant: VariantLu, layer: LayerLu, liaison: LiaisonLue, cible: { cle: string; nom: string }, regle = REGLE_DU_MEME_NOM): Correction {
  return {
    id: constat.id, sorte: 'liaison',
    // Une liaison posée par une surcharge s'écrit sur le layer de l'instance qu'elle peint, comme les autres corrections de liaison.
    cible: { layer: liaison.surcharge?.id ?? layer.id, champ: liaison.champ, ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), ...(liaison.plage ? { plage: liaison.plage } : {}), variable: liaison.variable.cle },
    avant: liaison.variable.nom, apres: { cle: cible.cle, nom: cible.nom },
    // Aucune règle écrite à dire : l'écriture compare `avant` au nom de la variable encore liée.
    aRelire: { axes: { ...variant.valeurs }, regle, avant: liaison.variable.nom },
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
  const libre = catalogue.architecture === 'libre';
  const actives = catalogue.librariesActives;
  if (!actives || estUnePieceInterne(releve)) return [];
  const constats: Constat[] = [];
  let index: Index | undefined;
  let utilisees: ReadonlySet<string> | undefined;
  /** Le résultat par nom ancien et par type : un composant lie la même variable des centaines de fois. */
  const candidats = new Map<string, VariableActive[]>();
  for (const variant of variantsDuReleve(releve)) {
    yield;
    for (const layer of variant.layers) {
      const plages = layer.texte?.plages ?? [];
      const plageEntiere = plages.length === 1 && plages[0].debut === 0 ? plages[0] : undefined;
      for (const liaison of layer.liaisons) {
        yield;
        if (doublonDePlage(layer, liaison, plageEntiere)) continue;
        const { variable } = liaison;
        if (!estPoseeParLeLayer(liaison) || !variable.distante || !variable.collectionCle) continue;
        index ??= indexer(actives, catalogue);
        const liee = libre ? variableDuCatalogue(catalogue, variable.cle) : 'absente';
        if (libre && (collectionParCle(catalogue, variable.collectionCle)?.etat === 'inaccessible' || liee !== 'absente' && liee.etat === 'inaccessible')) continue;
        const retiree = variableRetireeDeLibrary(actives, { cle: variable.cle, collection: variable.collectionCle });
        if (index.cles.has(variable.collectionCle) && !retiree) continue;
        // C93 retire une épaisseur ou un rayon qui ne dessine rien : la library ancienne n'a rien à remplacer.
        if (liaisonSansEffet(releve, layer, liaison)) continue;
        const type = typeDuChamp(liaison.champ);
        let proposes: VariableActive[] = [];
        if (type !== null) {
          const memoire = `${type}\u0000${variable.nom}`;
          let connus = candidats.get(memoire);
          if (!connus) {
            connus = (index.parNom.get(libre ? variable.nom : nomSansCasseNiFamille(variable.nom)) ?? []).filter((candidat) => candidat.type === type);
            candidats.set(memoire, connus);
          }
          proposes = libre ? connus.filter((candidat) => {
            const lue = variableDuCatalogue(catalogue, candidat.cle);
            return lue !== 'absente' && scopeAdmetLeChamp(lue, layer, liaison);
          }) : connus;
        }
        const parNom = index.toutesLues && proposes.length === 1 && (!libre || verdictDeLaValeur(catalogue, variant, layer, liaison, proposes[0]) === 'egale') ? proposes[0] : null;
        const auSuffixe = !libre && !retiree && index.toutesLues && proposes.length === 0 && type !== null ? candidatAuSuffixe(index, catalogue, variant, layer, liaison, type) : null;
        const trouve = parNom ?? auSuffixe;
        const repliTrouve = !libre && !retiree && !trouve && index.toutesLues && proposes.length === 0 && type !== null
          ? candidatDeRepli(index, utilisees ??= liaisonsDuReleve(releve), catalogue, variant, layer, liaison, type) : null;
        // Un remplaçant hors de `components` n'est ni corrigé ni posé en question.
        const horsDuComposant = trouve ?? repliTrouve;
        const sort = !libre && horsDuComposant !== null && sortDuComposant(catalogue, horsDuComposant, liaison.champ);
        const candidat = sort ? null : trouve;
        const repli = sort ? null : repliTrouve;
        const retenu = candidat ?? (sort ? horsDuComposant : null);
        const library = retenu ? index.libraryDe.get(retenu.collection) ?? null : index.uniqueLibrary;
        const faits: Constat['faits'] = {
          ancienne: variable.nom, cleVariable: variable.cle, champ: liaison.champ, calque: (liaison.surcharge ?? layer).nom,
          ...(retiree ? { motif: 'retiree' } : {}),
          ...(sort && horsDuComposant ? { motifRemplacement: 'hors-du-composant', cleCible: horsDuComposant.cle, cibleNom: horsDuComposant.nom, couche: collectionParCle(catalogue, horsDuComposant.collection)?.nom ?? '' } : {}),
          ...(!candidat && !sort ? { motifRemplacement: !index.toutesLues ? 'inventaire-incomplet' : proposes.length > 1 ? 'plusieurs-candidats' : repli ? 'un-candidat-du-groupe' : 'aucun-candidat' } : {}),
          ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
          ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
          ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
          ...(library === null ? {} : { library }),
        };
        const constat = constatDuComposant('C86', 'liaisons', 'corriger', lieuDeLiaison(variant, layer, liaison), faits, [variant.id], [layer.id]);
        const choix = libre && index.toutesLues && proposes.length > 1 ? proposes.filter((propose) => verdictDeLaValeur(catalogue, variant, layer, liaison, propose) === 'egale') : [];
        constats.push(candidat ? { ...constat, correction: correctionDe(constat, variant, layer, liaison, candidat, libre ? REGLE_DU_CHEMIN_LITERAL : auSuffixe ? REGLE_DU_SUFFIXE : REGLE_DU_MEME_NOM) }
          : choix.length > 0 ? { ...constat, question: { id: constat.id, candidats: choix.map(({ cle, nom }) => ({ cle, nom })) } }
            : repli ? { ...constat, question: { id: constat.id, candidats: [{ cle: repli.cle, nom: repli.nom }] } } : constat);
      }
    }
  }
  return constats;
}
