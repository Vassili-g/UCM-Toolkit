/**
 * C89 : un calque propre au composant garde le nom par défaut de Figma (`Frame 12`, `Rectangle 3`). Le moteur de l'exporteur publie
 * les calques profonds comme slots imbriqués : leur nom devient une clé du contrat, d'où la famille `export`. La portée est celle de
 * `calquesPropresDuReleve` ; un tracé d'un dessin et les tracés d'un variant de composant d'icône ne sont pas jugés (les autres calques
 * de ce variant, masqués compris, le sont), la définition du dessin vit dans `referentiel/layers.ts`. Un constat par propriétaire : une
 * ligne par couple nom et type, avec ses variants. L'identifiant du constat est celui du propriétaire (`CalquesPropres.identifiant`).
 *
 * Propositions (P37, section 6 de la recherche) : une correction `nom-de-calque` par cible dont une règle écrite donne un seul nom,
 * une question à champ libre (`question.saisie`) pour les autres, jamais une réponse retenue d'avance. Une cible est un calque et
 * ses homologues des autres variants : ceux que la même propriété pilote et dont les données donnent le même nom. C89 : le segment
 * d'élément commun des tokens du composant liés au calque, lu seulement quand l'appelant passe un catalogue (architecture UCM) et
 * pour l'hôte ; les tokens d'une pièce ne se lisent pas ici. C90 : le nom de la propriété sans son suffixe `#…` ; une propriété
 * qui pilote plusieurs textes d'un variant, ou un frère déjà nommé ainsi, donne une question. C91 : jamais de candidat. Un nom que
 * deux frères d'un variant recevraient ne se propose à aucun, que les deux le reçoivent d'un même constat ou de C89 et de C90. Un calque
 * qu'une règle `@icons` cite (`citeParUneRegleDIcone`) ne reçoit rien, ni proposition ni saisie, et `faits.reglesIcones` le dit : le relevé
 * ne porte pas ces règles, l'appelant passe leurs noms (`nomsDesIcones` pour l'hôte, `nomsDesIconesDesPieces` pour chaque pièce, dont les calques ont aussi les noms de l'hôte). Quand les règles ne sont pas lues (`'inconnus'`), tout calque qu'une
 * règle pourrait viser est traité de même, et `faits.reglesIconesNonLues` le dit. Une pièce interne analysée seule ne rend aucun de ces constats.
 * Les faits écrivent le nom et son complément à part (`calque1` et `type1`, `texte1` et `reference1`, `nom1-1` et `variants1-1`) : un nom peut finir par une parenthèse.
 *
 * C90 (`verifier`) : un texte propre dont `autoRename` est lu vrai et que pilote une propriété (`references.characters`) : Figma
 * renomme le calque d'après le contenu, donc la clé publiée change avec le texte. Un champ absent veut dire « non lu » ; l'égalité
 * entre nom et contenu ne le remplace jamais. C91 (`verifier`, car un même booléen peut piloter exprès `Icon left` et `Icon right`) : une même référence de propriété (`characters`, `visible` ou
 * `mainComponent`, comparée entière, suffixe `#…` compris) qui pilote exactement un calque propre hors instance dans chaque variant
 * où elle apparaît, dans au moins deux variants, sous des noms différents. Jamais d'appariement par position. Un constat par
 * propriétaire pour chacun ; les variants d'une pièce ne se comparent pas à ceux de l'hôte.
 *
 * Une lecture partielle ne prouve rien : une référence de propriété que le relevé n'a pas lue retire C91 du propriétaire et force la saisie de C90 ; un relevé
 * borné (`lectureComplete` faux) garde chaque constat, sans correction ni saisie, avec `faits.lectureIncomplete` : renommer les homologues lus laisserait
 * l'ancien nom aux variants non lus, donc deux clés pour un même calque.
 */
import { citeParUneRegleDIcone, estUnTraceDeDessin, estUnTypeDeTrace, estUnVariantDeDessin, nomParDefautDeFigma, type NomsDesIcones } from '../referentiel/layers.js';
import { formeReconnue } from '../referentiel/reconnaissance.js';
import type { CatalogueDeReference } from './catalogue.js';
import type { CibleDeSaisie, Constat, Correction } from './constat.js';
import { constatDuComposant, estUnePieceInterne, tokensDuComposant, type TokenDuComposant } from './nommage.js';
import { calquesPropresDuReleve, lectureComplete, lectureManquee, liaisonsPropres, type CalquesPropres, type LayerLu, type ReleveDeComposant } from './releve.js';

const CHAMPS_DE_REFERENCE = ['characters', 'visible', 'mainComponent'] as const;

const avecAutoLayout = (layer: LayerLu): boolean => layer.autoLayout === true;

export interface OptionsDuNommageDesCalques {
  /** Le catalogue de référence, passé en architecture UCM seulement : sans lui, aucun segment d'élément ne se lit. */
  readonly catalogue?: CatalogueDeReference;
  /** Les noms de calque que les règles `@icons` du composant citent ; `'inconnus'` quand les règles ne sont pas lues (`citeParUneRegleDIcone`). Absent : aucune règle. */
  readonly nomsDesIcones?: NomsDesIcones;
  /**
   * Les noms que les règles `@icons` de chaque pièce citent, par identifiant du maître de la pièce (`CalquesPropres.idDeLaPiece`). Les calques d'une
   * pièce sont protégés par ces noms et par ceux de l'hôte. Une pièce sans entrée, ou à `'inconnus'`, n'a pas eu ses règles lues : tous ses calques
   * qu'une règle pourrait viser sont protégés. Absent : les pièces ne sont protégées que par les noms de l'hôte.
   */
  readonly nomsDesIconesDesPieces?: ReadonlyMap<string, NomsDesIcones>;
}

export type RefusDeNom = 'vide' | 'barre-oblique' | 'nom-par-defaut';

/** Le verdict sur la saisie d'un nom de calque : le nom rogné quand il est admis, sinon la raison du refus. */
export type VerdictDeNom = { readonly valide: true; readonly nom: string } | { readonly valide: false; readonly raison: RefusDeNom };

/**
 * Admet un nom écrit par le designer pour un calque de ce type. Il refuse un nom vide après rognage, un nom qui contient `/` (le
 * contrat lit la barre comme un séparateur de chemin) et un nom que Figma donne par défaut à ce type.
 */
export function validerUnNomDeCalque(saisie: string, type: string): VerdictDeNom {
  const nom = saisie.trim();
  if (nom === '') return { valide: false, raison: 'vide' };
  if (nom.includes('/')) return { valide: false, raison: 'barre-oblique' };
  if (nomParDefautDeFigma(nom, type)) return { valide: false, raison: 'nom-par-defaut' };
  return { valide: true, nom };
}

interface EntreeDeCible {
  readonly variant: { readonly id: string; readonly tous: readonly LayerLu[] };
  readonly layer: LayerLu;
}

/** Les calques d'un même nom proposé : au plus un par variant. `question` force la saisie, même avec un candidat. */
interface GroupeDeCible {
  readonly entrees: EntreeDeCible[];
  readonly candidat?: string;
  readonly question?: true;
  readonly regle: string;
  readonly reference?: string;
}

const memeNom = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
const unique = <T>(valeurs: readonly T[]): T[] => [...new Set(valeurs)];

/** Le groupe passe en singletons quand un variant y a deux calques : un seul nom ne les nommerait pas tous les deux. */
function sansDoublonDeVariant(entrees: EntreeDeCible[]): EntreeDeCible[][] {
  const ids = entrees.map(({ variant }) => variant.id);
  return new Set(ids).size === ids.length ? [entrees] : entrees.map((entree) => [entree]);
}

function cibleDeSaisie(entrees: readonly EntreeDeCible[], propose: string | undefined, reference?: string): CibleDeSaisie {
  const type = entrees[0].layer.type;
  const noms = unique(entrees.map(({ layer }) => layer.nom));
  return {
    layers: entrees.map(({ layer }) => layer.id), variants: unique(entrees.map(({ variant }) => variant.id)), type, noms,
    presents: noms.filter((nom) => !nomParDefautDeFigma(nom, type)),
    ...(propose === undefined ? {} : { propose }),
    ...(reference === undefined ? {} : { reference }),
  };
}

const cleDeFrere = (entree: EntreeDeCible, nom: string): string => `${entree.variant.id}|${entree.layer.parent}|${nom.trim().toLowerCase()}`;

/** Combien de fois chaque nom (casse ignorée) est proposé à un même parent d'un même variant, par les groupes de tous les constats du propriétaire. */
function nomsRecus(...listes: readonly (readonly GroupeDeCible[])[]): Map<string, number> {
  const recus = new Map<string, number>();
  for (const groupe of listes.flat()) {
    if (groupe.candidat === undefined || groupe.question) continue;
    for (const entree of groupe.entrees) recus.set(cleDeFrere(entree, groupe.candidat), (recus.get(cleDeFrere(entree, groupe.candidat)) ?? 0) + 1);
  }
  return recus;
}

/**
 * Tranche chaque groupe : une correction quand le candidat est valable pour chaque type, n'est le nom d'aucun frère et n'est reçu
 * par aucun autre calque du même parent et du même variant, dans ce constat ou dans l'autre du propriétaire (`recus`) ; sinon une cible de la question à champ libre.
 */
function trancher(idDuConstat: string, groupes: readonly GroupeDeCible[], recus: ReadonlyMap<string, number>): { corrections: Correction[]; cibles: CibleDeSaisie[] } {
  const corrections: Correction[] = [];
  const cibles: CibleDeSaisie[] = [];
  for (const groupe of groupes) {
    const { candidat, entrees } = groupe;
    const valable = candidat !== undefined && entrees.every(({ layer }) => validerUnNomDeCalque(candidat, layer.type).valide);
    const libre = valable && !groupe.question && entrees.every((entree) => recus.get(cleDeFrere(entree, candidat)) === 1
      && !entree.variant.tous.some((autre) => autre.id !== entree.layer.id && autre.parent === entree.layer.parent && memeNom(autre.nom, candidat)));
    if (libre) {
      const ids = entrees.map(({ layer }) => layer.id);
      corrections.push({
        id: `${idDuConstat}:${ids[0]}`, sorte: 'nom-de-calque', cible: { layer: ids[0], layers: ids },
        avant: entrees[0].layer.nom, apres: { nom: candidat },
        aRelire: { regle: groupe.regle, avant: entrees[0].layer.nom, ...(groupe.reference === undefined ? {} : { reference: groupe.reference }) },
      });
    } else {
      cibles.push(cibleDeSaisie(entrees, valable ? candidat : undefined));
    }
  }
  return { corrections, cibles };
}

/** Joint le résultat de `trancher` au constat : les corrections exactes d'un côté, la question à champ libre de l'autre. */
function avecLesPropositions(constat: Constat, { corrections, cibles }: ReturnType<typeof trancher>): Constat {
  if (corrections.length > 0) constat.corrections = corrections;
  if (cibles.length > 0) constat.question = { id: constat.id, candidats: [], saisie: { cibles } };
  return constat;
}

const referenceDuCalque = (layer: LayerLu): string | undefined => layer.references?.visible ?? layer.references?.characters ?? layer.references?.mainComponent;

/**
 * Le segment d'élément que tous les tokens du composant liés au calque écrivent, ou `undefined` : aucun token lié, un token sans
 * élément, deux éléments différents, ou une liaison que le relevé n'a pas lue. L'élément est la position `element` que lit
 * `tokenVautPourLeLayer`, comparée par `formeReconnue` comme elle.
 */
function segmentDElementCommun(layer: LayerLu, parCle: ReadonlyMap<string, TokenDuComposant>): string | undefined {
  const liaisons = liaisonsPropres(layer);
  if (liaisons.some((liaison) => liaison.illisible)) return undefined;
  const tokens = liaisons.flatMap((liaison) => parCle.get(liaison.variable.cle) ?? []);
  if (tokens.length === 0) return undefined;
  const segments = tokens.map((token) => token.lecture.find((segment) => segment.role === 'element')?.segment);
  const premier = segments[0];
  if (premier === undefined || segments.some((segment) => segment === undefined || formeReconnue(segment) !== formeReconnue(premier))) return undefined;
  return premier;
}

const nomDeLaPropriete = (reference: string): string => reference.replace(/#[^#]*$/, '');

/** Ce que C90 et C91 lisent des calques d'un propriétaire : les textes qui suivent leur contenu, et les propriétés qui pilotent des calques de noms différents. */
interface LectureDuProprietaire {
  readonly c90: { readonly constat: Constat; readonly groupes: GroupeDeCible[] } | null;
  readonly lignesC91: { reference: string; noms: Map<string, string[]>; cible: EntreeDeCible[] }[];
  readonly variantsC91: Set<string>;
  readonly layersC91: Set<string>;
}

function lireLeProprietaire(releve: ReleveDeComposant, { identifiant, proprietaire, variants }: CalquesPropres): LectureDuProprietaire {
  // Une référence de propriété que Figma a refusé de lire ne dit pas que le calque n'est piloté par aucune propriété : il peut l'être par celle
  // d'un autre calque. Ni « un seul calque par variant » (C91), ni « un seul texte par variant » (C90) ne sont alors prouvés pour ce propriétaire.
  const referencesIncertaines = variants.some((variant) => variant.layers.some((layer) => layer.type !== 'INSTANCE' && lectureManquee(releve, layer.id, 'componentPropertyReferences')));
  const autoRenomme = new Map<string, { nom: string; reference: string; variants: string[] }>();
  const variantsC90 = new Set<string>();
  const layersC90 = new Set<string>();
  const textesC90: EntreeDeCible[] = [];
  // reference -> variant -> calques propres hors instances qu'elle pilote
  const pilotes = new Map<string, Map<string, { variant: string; layer: LayerLu }[]>>();
  // reference de texte -> variant -> nombre de calques qu'elle pilote
  const textesParVariant = new Map<string, Map<string, number>>();
  for (const variant of variants) {
    for (const layer of variant.layers) {
      const caracteres = layer.references?.characters;
      if (caracteres !== undefined) {
        const parVariant = textesParVariant.get(caracteres) ?? new Map<string, number>();
        parVariant.set(variant.id, (parVariant.get(variant.id) ?? 0) + 1);
        textesParVariant.set(caracteres, parVariant);
      }
      if (layer.type === 'TEXT' && layer.texte?.autoRename === true && caracteres !== undefined) {
        const ligne = autoRenomme.get(layer.nom + caracteres) ?? { nom: layer.nom, reference: caracteres, variants: [] };
        if (!ligne.variants.includes(variant.nom)) ligne.variants.push(variant.nom);
        autoRenomme.set(layer.nom + caracteres, ligne);
        variantsC90.add(variant.id);
        layersC90.add(layer.id);
        textesC90.push({ variant, layer });
      }
      if (layer.type === 'INSTANCE') continue;
      for (const champ of CHAMPS_DE_REFERENCE) {
        const reference = layer.references?.[champ];
        if (reference === undefined) continue;
        const parVariant = pilotes.get(reference) ?? new Map<string, { variant: string; layer: LayerLu }[]>();
        const liste = parVariant.get(variant.id) ?? [];
        if (!liste.some((p) => p.layer.id === layer.id)) liste.push({ variant: variant.nom, layer });
        parVariant.set(variant.id, liste);
        pilotes.set(reference, parVariant);
      }
    }
  }
  let c90: LectureDuProprietaire['c90'] = null;
  if (autoRenomme.size > 0) {
    const faits: Constat['faits'] = { proprietaire, textes: autoRenomme.size };
    let numero = 0;
    for (const ligne of autoRenomme.values()) {
      numero += 1;
      faits[`texte${numero}`] = ligne.nom || '(sans nom)';
      faits[`reference${numero}`] = ligne.reference;
      faits[`variants${numero}`] = ligne.variants.join(', ');
    }
    const constat = constatDuComposant('C90', 'export', 'verifier', identifiant, faits, [...variantsC90], [...layersC90]);
    const parReference = new Map<string, { entrees: EntreeDeCible[]; pluriel: boolean }>();
    for (const entree of textesC90) {
      const reference = entree.layer.references!.characters!;
      // Une propriété qui pilote deux textes d'un variant en nomme deux : leurs calques se rangent par nom, et la saisie tranche.
      const pluriel = referencesIncertaines || [...(textesParVariant.get(reference)?.values() ?? [])].some((nombre) => nombre > 1);
      const cle = `${reference}|${pluriel ? entree.layer.nom : ''}`;
      const rangee = parReference.get(cle) ?? { entrees: [], pluriel };
      rangee.entrees.push(entree);
      parReference.set(cle, rangee);
    }
    const groupes: GroupeDeCible[] = [];
    for (const { entrees, pluriel } of parReference.values()) {
      const reference = entrees[0].layer.references!.characters!;
      const candidat = nomDeLaPropriete(reference);
      const regle = `La propriété de texte « ${candidat} » pilote ce calque, dont le nom suit le texte.`;
      for (const groupe of sansDoublonDeVariant(entrees)) groupes.push({ entrees: groupe, candidat, regle, reference, ...(pluriel ? { question: true as const } : {}) });
    }
    c90 = { constat, groupes };
  }
  const lignesC91: LectureDuProprietaire['lignesC91'] = [];
  const variantsC91 = new Set<string>();
  const layersC91 = new Set<string>();
  for (const [reference, parVariant] of pilotes) {
    if (referencesIncertaines || parVariant.size < 2 || [...parVariant.values()].some((liste) => liste.length !== 1)) continue;
    const noms = new Map<string, string[]>();
    for (const [, [{ variant, layer }]] of parVariant) {
      noms.set(layer.nom, [...(noms.get(layer.nom) ?? []), variant]);
    }
    if (noms.size < 2) continue;
    const cible = variants.flatMap((variant) => (parVariant.has(variant.id) ? [{ variant, layer: parVariant.get(variant.id)![0].layer }] : []));
    lignesC91.push({ reference, noms, cible });
    for (const [idVariant, [{ layer }]] of parVariant) { variantsC91.add(idVariant); layersC91.add(layer.id); }
  }
  return { c90, lignesC91, variantsC91, layersC91 };
}

/** Les noms des calques que `icones` cite parmi ces calques, sans doublon, dans l'ordre. */
const nomsCites = (layers: readonly LayerLu[], icones: ReadonlySet<string> | 'inconnus'): string[] =>
  unique(layers.filter((layer) => citeParUneRegleDIcone(layer, icones)).map((layer) => layer.nom));

/** Pose `reglesIcones` (règles lues) ou `reglesIconesNonLues` (règles inconnues) : le constat dit pourquoi un calque ne reçoit aucune proposition. */
function direLesReglesDIcones(faits: Constat['faits'], noms: readonly string[], icones: ReadonlySet<string> | 'inconnus'): void {
  if (noms.length > 0) faits[icones === 'inconnus' ? 'reglesIconesNonLues' : 'reglesIcones'] = noms.join(', ');
}

export function controlerLeNommageDesCalques(releve: ReleveDeComposant, options: OptionsDuNommageDesCalques = {}): Constat[] {
  // Une pièce interne analysée seule ne rend que C85 : ses calques se jugent dans l'hôte qui la pose (D22).
  if (estUnePieceInterne(releve)) return [];
  const constats: Constat[] = [];
  const icones: ReadonlySet<string> | 'inconnus' = options.nomsDesIcones === 'inconnus' ? 'inconnus' : new Set(options.nomsDesIcones ?? []);
  // En structure libre, aucun token ne porte d'élément : le nom d'un calque ne se déduit d'aucun token (C89 pose alors une question).
  const parCle = options.catalogue && options.catalogue.architecture !== 'libre' ? new Map(tokensDuComposant(releve, options.catalogue).map((token) => [token.variable.cle, token])) : undefined;
  const proprietaires = calquesPropresDuReleve(releve);
  const lectures = new Map(proprietaires.map((proprietaire) => [proprietaire.identifiant, lireLeProprietaire(releve, proprietaire)]));
  // Un relevé borné ne montre qu'une partie des variants : renommer les homologues lus laisserait l'ancien nom aux autres, donc deux clés pour un même calque.
  const complete = lectureComplete(releve);
  const sansProposition = (constat: Constat): Constat => (complete ? constat : { ...constat, faits: { ...constat.faits, lectureIncomplete: 1 } });
  const iconesDe = (idDeLaPiece: string | undefined): ReadonlySet<string> | 'inconnus' => {
    if (idDeLaPiece === undefined || options.nomsDesIconesDesPieces === undefined) return icones;
    const siennes = options.nomsDesIconesDesPieces.get(idDeLaPiece);
    return icones === 'inconnus' || siennes === undefined || siennes === 'inconnus' ? 'inconnus' : new Set([...icones, ...siennes]);
  };
  // Un nom que deux frères d'un variant recevraient ne se propose à aucun, quel que soit le constat qui le propose : la table des noms reçus est celle du propriétaire.
  const recusDuProprietaire = new Map<string, Map<string, number>>();
  proprietaires.forEach(({ identifiant, proprietaire, variants, idDeLaPiece }, rang) => {
    const iciIcones = iconesDe(idDeLaPiece);
    const lignes = new Map<string, { nom: string; type: string; variants: string[] }>();
    const variantsTouches = new Set<string>();
    const layersTouches = new Set<string>();
    const proposables: EntreeDeCible[] = [];
    const cites: LayerLu[] = [];
    for (const variant of variants) {
      const variantDeDessin = estUnVariantDeDessin(variant.tous, avecAutoLayout);
      for (const layer of variant.layers) {
        // Dans un variant de dessin (composant d'icône), seuls les tracés ne sont pas jugés : un rectangle masqué reste un calque propre.
        if (!nomParDefautDeFigma(layer.nom, layer.type) || estUnTraceDeDessin(layer, variant.tous, avecAutoLayout) || (variantDeDessin && estUnTypeDeTrace(layer.type))) continue;
        const cle = `${layer.type}:${layer.nom}`;
        const ligne = lignes.get(cle) ?? { nom: layer.nom, type: layer.type, variants: [] };
        if (!ligne.variants.includes(variant.nom)) ligne.variants.push(variant.nom);
        lignes.set(cle, ligne);
        variantsTouches.add(variant.id);
        layersTouches.add(layer.id);
        if (citeParUneRegleDIcone(layer, iciIcones)) cites.push(layer);
        else proposables.push({ variant, layer });
      }
    }
    const lecture = lectures.get(identifiant)!;
    if (lignes.size === 0) return;
    const faits: Constat['faits'] = { proprietaire, calques: lignes.size };
    let numero = 0;
    for (const ligne of lignes.values()) {
      numero += 1;
      faits[`calque${numero}`] = ligne.nom || '(sans nom)';
      faits[`type${numero}`] = ligne.type;
      faits[`variants${numero}`] = ligne.variants.join(', ');
    }
    direLesReglesDIcones(faits, nomsCites(cites, iciIcones), iciIcones);
    const constat = constatDuComposant('C89', 'export', 'corriger', identifiant, faits, [...variantsTouches], [...layersTouches]);
    const candidats = new Map<EntreeDeCible, string | undefined>(proposables.map((entree) => [entree, rang === 0 && parCle ? segmentDElementCommun(entree.layer, parCle) : undefined]));
    const parPropriete = new Map<string, EntreeDeCible[]>();
    const groupes: GroupeDeCible[] = [];
    for (const entree of proposables) {
      const reference = referenceDuCalque(entree.layer);
      const candidat = candidats.get(entree);
      if (reference === undefined) { groupes.push({ entrees: [entree], candidat, regle: regleDElement(candidat) }); continue; }
      const cle = `${reference}|${candidat ?? ''}`;
      parPropriete.set(cle, [...(parPropriete.get(cle) ?? []), entree]);
    }
    for (const entrees of parPropriete.values()) {
      const candidat = candidats.get(entrees[0]);
      for (const groupe of sansDoublonDeVariant(entrees)) groupes.push({ entrees: groupe, candidat, regle: regleDElement(candidat), reference: referenceDuCalque(groupe[0].layer) });
    }
    const rangs = new Map(proposables.map((entree, i) => [entree, i]));
    groupes.sort((a, b) => rangs.get(a.entrees[0])! - rangs.get(b.entrees[0])!);
    const recus = nomsRecus(groupes, lecture.c90?.groupes ?? []);
    recusDuProprietaire.set(identifiant, recus);
    constats.push(complete ? avecLesPropositions(constat, trancher(constat.id, groupes, recus)) : sansProposition(constat));
  });
  for (const { identifiant, proprietaire, idDeLaPiece } of proprietaires) {
    const iciIcones = iconesDe(idDeLaPiece);
    const { c90, lignesC91, variantsC91, layersC91 } = lectures.get(identifiant)!;
    if (c90) constats.push(complete ? avecLesPropositions(c90.constat, trancher(c90.constat.id, c90.groupes, recusDuProprietaire.get(identifiant) ?? nomsRecus(c90.groupes))) : sansProposition(c90.constat));
    if (lignesC91.length === 0) continue;
    const faits: Constat['faits'] = { proprietaire, references: lignesC91.length };
    lignesC91.forEach((ligne, i) => {
      faits[`reference${i + 1}`] = ligne.reference;
      faits[`noms${i + 1}`] = ligne.noms.size;
      [...ligne.noms.entries()].forEach(([nom, vs], j) => {
        faits[`nom${i + 1}-${j + 1}`] = nom || '(sans nom)';
        faits[`variants${i + 1}-${j + 1}`] = vs.join(', ');
      });
    });
    // Une cible dont un calque est cité par une règle `@icons` ne reçoit pas la saisie : le renommage s'écrirait sur tous ses calques.
    const saisies = complete ? lignesC91.filter((ligne) => !ligne.cible.some(({ layer }) => citeParUneRegleDIcone(layer, iciIcones))) : [];
    direLesReglesDIcones(faits, nomsCites(lignesC91.flatMap(({ cible }) => cible.map(({ layer }) => layer)), iciIcones), iciIcones);
    const constat = sansProposition(constatDuComposant('C91', 'export', 'verifier', identifiant, faits, [...variantsC91], [...layersC91]));
    // Aucun candidat n'est exact : la question liste seulement les noms présents. Chaque cible garde sa référence : le rang d'une cible filtrée n'est plus celui de sa ligne.
    if (saisies.length > 0) constat.question = { id: constat.id, candidats: [], saisie: { cibles: saisies.map((ligne) => cibleDeSaisie(ligne.cible, undefined, ligne.reference)) } };
    constats.push(constat);
  }
  return constats;
}

const regleDElement = (candidat: string | undefined): string =>
  candidat === undefined ? '' : `Tous les tokens du composant liés à ce calque portent l'élément « ${candidat} ».`;
